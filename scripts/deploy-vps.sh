#!/usr/bin/env bash
# Sobe o app na VPS do Davi (Easypanel com Traefik), fora do Easypanel, no mesmo padrão do social-credit:
# imagem buildada na VPS a partir do commit atual (git archive), serviço Docker "desenrola_app" na rede
# "easypanel" e uma rota no Traefik com HTTPS (Let's Encrypt) em https://desenrola.daviduarte.com.br.
# As chaves saem do .env.local e ficam só em /root/desenrola/app.env na VPS (fora da imagem). FEITA_API_KEYS (o
# rodízio de lib/feita.ts) vem da linha FEITA_API_KEYS do .env.local; sem ela, de FEITA_API_KEY, _2, _3… em ordem.
# DEMO e RESERVA ficam de fora (mortas em 02/12/2026).
# Antes de tudo, confere o relógio da VPS: depois de um reinício ela já voltou 19 h atrasada, e o TLS com a feita
# falhou com "certificate is not yet valid".
# Uso: ./scripts/deploy-vps.sh   (sobe o HEAD commitado; mudança não commitada não vai)
# DNS público no serviço: com o DNS padrão do container, cada consulta à feita levava 4–11 s (o LLM ia de
# ~0,9 s para ~5 s por turno). Com 1.1.1.1, ~0,2 s.
# Para desfazer na VPS: docker service rm desenrola_app; rm /etc/easypanel/traefik/config/desenrola.yaml
set -euo pipefail
cd "$(dirname "$0")/.."
VPS=${VPS:-root@212.38.89.33}
DOMINIO=${DOMINIO:-desenrola.daviduarte.com.br}
TAG="desenrola:$(git rev-parse --short HEAD)"
remoto() { ssh -o ServerAliveInterval=60 -i "$HOME/.ssh/id_rsa" "$VPS" "$@"; }

echo "0/4 relógio da VPS"
diferenca() { echo $(( $(remoto date -u +%s) - $(date -u +%s) )); }
D=$(diferenca)
if [ "${D#-}" -gt 60 ]; then
  echo "  VPS está ${D}s fora do horário local; sincronizando (systemd-timesyncd)"
  remoto 'timedatectl set-ntp true; systemctl restart systemd-timesyncd'
  for _ in 1 2 3 4 5 6; do sleep 5; D=$(diferenca); [ "${D#-}" -le 60 ] && break; done
  [ "${D#-}" -le 60 ] || { echo "  relógio da VPS continua ${D}s errado: arrume antes de subir" >&2; exit 1; }
fi
echo "  ok (diferença ${D}s)"

echo "1/4 chaves → /root/desenrola/app.env"
valor() { grep -E "^$1=" .env.local | head -1 | cut -d= -f2- || true; }
CHAVES=$(valor FEITA_API_KEYS)
if [ -z "$CHAVES" ]; then
  CHAVES=$( { valor FEITA_API_KEY; grep -E '^FEITA_API_KEY_[0-9]+=' .env.local | sort -t_ -k4 -n | cut -d= -f2- || true; } |
    { grep -v '^$' || true; } | paste -sd, -)
fi
[ -n "$CHAVES" ] || { echo "  sem FEITA_API_KEYS nem FEITA_API_KEY no .env.local" >&2; exit 1; }
echo "  FEITA_API_KEYS: $(echo "$CHAVES" | tr ',' '\n' | cut -c1-8 | sed 's/$/…/' | paste -sd' ' -)"
{
  grep -E '^[A-Z_]+=' .env.local | grep -vE '^(CAMPO_DB|CAMPO_HTTPS|PUBLIC_URL|FEITA_API_KEYS|FEITA_API_KEY_DEMO|FEITA_API_KEY_RESERVA)='
  echo "FEITA_API_KEYS=$CHAVES"
  echo "PUBLIC_URL=https://$DOMINIO"
  # Painel de compras: o SQLite fica no volume /data, que sobrevive a cada deploy; o cookie sai Secure atrás do Traefik.
  echo "CAMPO_DB=/data/campo.sqlite"
  echo "CAMPO_HTTPS=1"
} |
  remoto 'mkdir -p /root/desenrola && umask 077 && cat > /root/desenrola/app.env'

echo "2/4 build da imagem $TAG na VPS"
git archive --format=tar HEAD | remoto "docker build -q -t $TAG -"

echo "3/4 serviço desenrola_app"
remoto bash -s <<REMOTO
set -e
docker service rm desenrola_app >/dev/null 2>&1 && sleep 3 || true
docker service create -q --name desenrola_app --network easypanel --replicas 1 \
  --mount type=volume,source=desenrola_campo,target=/data \
  --env-file /root/desenrola/app.env \
  --dns 1.1.1.1 --dns 8.8.8.8 \
  --label criado-por=claude-fora-do-easypanel --label projeto=desenrola-agro \
  $TAG
# A VPS está com o disco quase cheio: apaga as imagens antigas do desenrola.
docker image ls desenrola --format '{{.Repository}}:{{.Tag}}' | grep -vx "$TAG" | xargs -r docker image rm >/dev/null || true
REMOTO

echo "4/4 rota no Traefik"
remoto 'cat > /etc/easypanel/traefik/config/desenrola.yaml' <<YAML
# Desenrola Agro. Criado fora do Easypanel pelo scripts/deploy-vps.sh do repo leeunam/unmute.
# Para desfazer: apague este arquivo e rode "docker service rm desenrola_app".
http:
  routers:
    http-desenrola:
      rule: "Host(\`$DOMINIO\`)"
      service: desenrola
      entryPoints: [http]
      middlewares: [desenrola-https]
    https-desenrola:
      rule: "Host(\`$DOMINIO\`)"
      service: desenrola
      entryPoints: [https]
      tls:
        certResolver: letsencrypt
        domains:
          - main: $DOMINIO
  middlewares:
    desenrola-https:
      redirectScheme:
        scheme: https
        permanent: true
  services:
    desenrola:
      loadBalancer:
        passHostHeader: true
        servers:
          - url: "http://desenrola_app:3000/"
YAML

echo "pronto: https://$DOMINIO (o certificado pode levar alguns segundos na 1ª vez)"

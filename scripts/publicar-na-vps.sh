#!/usr/bin/env bash
# Execute no gerente do Swarm da VPS atual, a partir da pasta extraída.
# Usa o env de voz já instalado e mantém o serviço anterior para reversão.
set -euo pipefail
cd "$(dirname "$0")/.."
ROTA=${ROTA:-/etc/easypanel/traefik/config/desenrola.yaml}
ENV_VOZ=${ENV_VOZ:-/root/desenrola/app.env}
DOMINIO=${DOMINIO:-desenrola.daviduarte.com.br}
test -r "$ROTA" && test -s "$ENV_VOZ" || { echo 'Faltam a rota ou as configurações existentes da aplicação.' >&2; exit 1; }
STAMP=$(date -u +%Y%m%d%H%M%S)
SERVICO=desenrola_candidato_$STAMP
BACKUP="/root/desenrola/rota-$STAMP.bak"
NODE=$(docker info -f '{{.Name}}')
OLD=$(sed -nE 's|.*url: "(http://[^"]+:3000/)"|\1|p' "$ROTA")
[[ "$OLD" =~ ^http://desenrola_[a-zA-Z0-9_]+:3000/$ ]] || { echo 'Rota existente inesperada. Nada foi trocado.' >&2; exit 1; }
echo 'Compilando e testando a nova imagem. A rota atual permanece ativa.'
docker build -t "desenrola:$STAMP" .
docker run --rm --entrypoint node "desenrola:$STAMP" scripts/painel.test.mjs
docker service create -q --name "$SERVICO" --replicas 1 --network easypanel \
  --constraint "node.hostname==$NODE" --env-file "$ENV_VOZ" --env CAMPO_DB=/data/campo.sqlite --env CAMPO_HTTPS=1 \
  --env "PUBLIC_URL=https://$DOMINIO" --mount type=volume,source=desenrola_campo,target=/data \
  --dns 1.1.1.1 --dns 8.8.8.8 "desenrola:$STAMP"
pronto=''
for _ in $(seq 1 45); do
 id=$(docker ps -q --filter "label=com.docker.swarm.service.name=$SERVICO"|head -1)
 if [[ -n "$id" ]] && docker exec "$id" node -e '(async()=>{let base="http://127.0.0.1:3000";for(const p of ["/campo/index.html","/voz","/api/campo"]){let r=await fetch(base+p);if(!r.ok)throw Error(p)}let m=await import("./portal/store.mjs");if(m.one("PRAGMA quick_check").quick_check!=="ok")throw Error("banco")})().catch(()=>process.exit(1))' >/dev/null 2>&1; then pronto=1; break; fi
 sleep 2
done
if [[ -z "$pronto" ]]; then echo "Candidato não passou; rota antiga mantida. Inspecione docker service logs $SERVICO."; exit 1; fi
cp "$ROTA" "$BACKUP"
TMP=$(mktemp "$(dirname "$ROTA")/.desenrola-XXXXXX.tmp"); trap 'rm -f "$TMP"' EXIT
sed "s|$OLD|http://$SERVICO:3000/|" "$ROTA" > "$TMP"; chmod --reference="$ROTA" "$TMP"; mv "$TMP" "$ROTA"
ok=''
for _ in $(seq 1 12);do
 if curl --max-time 5 -fsS "https://$DOMINIO/campo/index.html" | grep -q 'Painel de compras' && curl --max-time 5 -fsS "https://$DOMINIO/api/campo"|grep -q '"usuario":null';then ok=1;break;fi
 sleep 2
done
if [[ -z "$ok" ]];then cp "$BACKUP" "$ROTA";echo 'Falha no HTTPS. Rota anterior restaurada.';exit 1;fi
printf 'Painel disponível em https://%s. Reversão: cp %q %q\n' "$DOMINIO" "$BACKUP" "$ROTA"

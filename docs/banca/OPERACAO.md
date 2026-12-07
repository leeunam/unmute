# Ensaio do painel de compras

A raiz do domínio é a página inicial, com o mapa do que testar. A demo de voz abre em `/voz`, com os celulares A e B, e o
painel de compras abre em `/painel`. Tudo fica no mesmo SQLite: contas, sessões, convites, contatos, pedidos, ofertas,
aprovação e a compra por voz. Em memória fica só a ligação em andamento (a conversa e as táticas do negociador).

## Ensaio local sem custo de API

Com Node 22.13 ou mais novo, rode `npm run painel`. Esse modo não precisa de pacotes instalados. Abra
http://127.0.0.1:3100/painel. Os dados ficam em `dados/campo.sqlite`, fora do Git. Use só dados fictícios. A voz
precisa do app completo (`npm start`), das dependências e das credenciais do projeto.

Os links da página inicial abrem direto no perfil: `/painel?perfil=produtor` e `/painel?perfil=cooperativa`. Quem já
está na demonstração com o outro perfil troca no mesmo espaço de teste.

1. Selecione **Sou produtor** e **Carregar exemplo de diesel**. As duas ofertas já incluem o frete. A de R$ 13.800
   chega depois da data máxima. Aprove a de R$ 14.200 e confirme. Atualize a página e abra a cotação de novo.
2. Dentro da cotação, **Buscar para esta cotação** mostra o diretório de exemplo da região. As empresas são
   fictícias. **Nova cotação** dispara a mesma busca sozinha. Sem a chave do Brave, o diretório cobre alguns
   municípios de MT. Se nada aparecer, o painel avisa. Nenhuma empresa é contatada.
3. Em **Fornecedores**, o produtor cadastra um fornecedor ou importa o modelo CSV. Até 200 registros por lote; as
   duplicatas são ignoradas. Em **Clientes**, a cooperativa faz o mesmo com os seus clientes, os produtores. Cada
   conta tem a sua base privada.
4. **Trocar perfil** só existe na demonstração. A cooperativa vê quantas cotações cada cooperado abriu e a última,
   com o produto e a situação, sem o teto e sem os preços. Ela também convida produtores. Na demo, use um endereço
   @example.org. Numa conta real, o convite vale uma vez, vence em 7 dias e é entregue em mãos, sem e-mail. Em
   **Ativar convite**, o produtor escolhe a senha e a conta fica ligada à cooperativa.
5. **Sair** encerra a sessão. Clicar de novo em **Sou produtor** abre outra organização fictícia. Os espaços de
   demo com mais de 48 h são apagados na criação da demo seguinte. Contas reais não são apagadas.

## A compra por voz no painel

Precisa do app completo. A voz compra para um produtor de demonstração fixo, a "Fazenda Ipê" da "Cooperativa
Horizonte", numa sala pública que a limpeza das demos não apaga. A sala abre em `/painel?voz` (o link **Painel de
compras** da tela de voz) ou pelo botão **Acompanhar a compra por voz**.

1. Faça o pedido em `/voz`. Quando a tarefa fica completa, a cotação aparece na sala com o selo **por voz**.
2. As propostas de A e B aparecem lado a lado desde o primeiro toque e mudam a cada oferta registrada. O cartão do
   fornecedor que ainda não tocou diz quando ele toca.
3. Com as duas ofertas, a cotação mostra as marcas da comparação e a frase que o agente recomendou. O "fecha" por voz e
   o botão **Aprovar** fecham a mesma compra.
4. Cada proposta mostra a última compra com aquele fornecedor e a variação. No início do painel do produtor, **O que
   você pagou** lista o histórico. Na demo, o histórico inicial é um exemplo marcado como tal: o A vendeu a R$ 5,89.
5. A sala só acompanha e aprova: cadastrar, cotar e propor à mão são recusados ali. Para isso, use **Sou produtor**.

Para começar um ensaio do zero, `curl -X POST <endereço>/api/tarefa`. Isso zera a tarefa e a compra e volta o
histórico de preços da demo ao exemplo. O `deploy-vps.sh` faz o mesmo no fim de cada deploy. Depois de um restart, a
compra que esperava o "fecha" há menos de 30 minutos é retomada. As outras compras por voz abertas ficam canceladas,
porque o agente da Agora cai junto.

## Conta real de cooperativa

Com `CAMPO_DB` apontando para o banco, rode `node scripts/criar-cooperativa.mjs 'Nome' 'compras@cooperativa.example'`
e passe a senha pelo stdin, para ela não ir para o histórico do terminal. Não existe senha padrão. Para desligar as
contas de demonstração, use `CAMPO_DEMO=0`.

## Na VPS

O `scripts/deploy-vps.sh` monta o volume `desenrola_campo` em `/data` e grava o banco em `/data/campo.sqlite`. Assim
o banco sobrevive a cada deploy. Antes de subir a imagem nova, com o serviço parado, o script copia o banco para
`/root/desenrola/backups/campo-<data>` e guarda só as 3 últimas cópias. O passo a passo da restauração está no começo
do script. O SQLite pede uma réplica só. Antes de usar dados reais, falta testar a restauração e definir backup fora da
VPS, recuperação de senha e retenção dos cadastros.

## Testes automáticos

`npm run test:painel` testa a API com bancos SQLite temporários, sem credenciais e sem rede. Cobre:

- os dois perfis e o controle de acesso;
- a base de cada perfil: clientes da cooperativa e fornecedores do produtor;
- a importação e a remoção de duplicatas;
- o isolamento entre contas;
- a busca;
- a aprovação, o login e a persistência em outro processo.

`node scripts/painel-browser.mjs`, com o app no ar, percorre os dois perfis no navegador a 390 e a 1440 px e confere
os links `/painel?perfil=`. `BASE_URL` troca o endereço (padrão `http://127.0.0.1:3000`) e `CHROME_PATH` o Chrome
(padrão `/usr/bin/google-chrome`).

A compra por voz no painel e a memória de preços têm testes sem LLM e sem rede:
`npx --yes tsx --test scripts/voz-painel.test.ts scripts/memoria-precos.test.ts`.

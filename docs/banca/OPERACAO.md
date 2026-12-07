# Ensaio do painel de compras

A raiz do domínio é a página inicial, com o mapa do que testar. A demo de voz abre em `/voz`, com os celulares A e B, e o
painel de compras abre em `/painel`. A voz guarda o
estado em memória. O painel usa SQLite para contas, sessões, convites, contatos, pedidos, ofertas e aprovação.

## Ensaio local sem custo de API

Com Node 22.13 ou mais novo, rode `npm run painel`. Esse modo não precisa de pacotes instalados. Abra
http://127.0.0.1:3100/painel. Os dados ficam em `dados/campo.sqlite`, fora do Git. Use só dados fictícios. A voz
precisa do app completo (`npm start`), das dependências e das credenciais do projeto.

1. Selecione **Sou produtor** e **Carregar exemplo de diesel**. As duas ofertas já incluem o frete. A de R$ 13.800
   chega depois da data máxima. Aprove a de R$ 14.200 e confirme. Atualize a página e abra a cotação de novo.
2. Dentro da cotação, **Buscar para esta cotação** mostra o diretório de exemplo da região. As empresas são
   fictícias. **Nova cotação** dispara a mesma busca sozinha. Sem a chave do Brave, o diretório cobre alguns
   municípios de MT. Se nada aparecer, o painel avisa. Nenhuma empresa é contatada.
3. Em **Fornecedores**, o produtor cadastra um fornecedor ou importa o modelo CSV. Até 200 registros por lote; as
   duplicatas são ignoradas. Em **Clientes**, a cooperativa faz o mesmo com os seus clientes, os produtores. Cada
   conta tem a sua base privada.
4. **Trocar perfil** só existe na demonstração. A cooperativa vê quantas cotações cada cooperado abriu, sem o teto
   e sem os preços. Ela também convida produtores. Na demo, use um endereço @example.org. Numa conta real, o
   convite vale uma vez, vence em 7 dias e é entregue em mãos, sem e-mail. Em **Ativar convite**, o produtor
   escolhe a senha e a conta fica ligada à cooperativa.
5. **Sair** encerra a sessão. Clicar de novo em **Sou produtor** abre outra organização fictícia. Os espaços de
   demo com mais de 48 h são apagados na criação da demo seguinte. Contas reais não são apagadas.

## Conta real de cooperativa

Com `CAMPO_DB` apontando para o banco, rode `node scripts/criar-cooperativa.mjs 'Nome' 'compras@cooperativa.example'`
e passe a senha pelo stdin, para ela não ir para o histórico do terminal. Não existe senha padrão. Para desligar as
contas de demonstração, use `CAMPO_DEMO=0`.

## Na VPS

O `scripts/deploy-vps.sh` monta o volume `desenrola_campo` em `/data` e grava o banco em `/data/campo.sqlite`. Assim
o banco sobrevive a cada deploy. O SQLite pede uma réplica só. Antes de usar dados reais, falta definir backup,
restauração testada, recuperação de senha e retenção dos cadastros.

## Testes automáticos

`npm run test:painel` testa a API com bancos SQLite temporários, sem credenciais e sem rede. Cobre:

- os dois perfis e o controle de acesso;
- a base de cada perfil: clientes da cooperativa e fornecedores do produtor;
- a importação e a remoção de duplicatas;
- o isolamento entre contas;
- a busca;
- a aprovação, o login e a persistência em outro processo.

`node scripts/painel-browser.mjs`, com o app no ar, percorre os dois perfis no navegador a 390 e a 1440 px.

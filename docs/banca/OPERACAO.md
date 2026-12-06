# Ensaio da banca e publicação na VPS do Davi

## Situação verificada em 06/12/2026

O domínio do QR code abriu a interface de voz do hackathon, com os celulares A e B. O código original usa estado em memória para a voz. O painel desta revisão usa SQLite para contas, sessões, convites, contatos, pedidos, ofertas e aprovação. O deploy da revisão precisa ser executado no gerente do Swarm com acesso à rede easypanel. Uma URL pública da versão antiga não comprova que o painel novo já esteja ali.

## Ensaio local sem custo de API

Na raiz extraída, com Node 22.13+ (recomendado 22.22 ou posterior), rode `npm run painel`. Não há instalação de pacotes para esse modo. Abra http://127.0.0.1:3100. Na mesma máquina, os dados ficam em dados/campo.sqlite fora do Git. Para a demonstração use só dados fictícios. A versão completa inclui a voz em /voz e requer dependências e credenciais do projeto. O ensaio local exibe um link para a sala no domínio existente.

1. Selecione **Sou produtor** e **Carregar exemplo de diesel**. As duas ofertas têm frete incluído. R$ 13.800 chega após a data máxima. Aprove a de R$ 14.200 e confirme a decisão. Atualize a página e reabra a cotação.
2. Dentro da cotação, **Buscar para esta cotação** exibe o diretório público da região. Confira a fonte antes de salvar na base. Uma cotação digitada por **Nova cotação** aciona a mesma busca automaticamente. Sem a chave do Brave, a cobertura inicial são duas empresas em municípios de MT. Se não houver resultado, o painel informa isso. Nenhuma empresa é acionada.
3. Em **Contatos**, cadastre um cliente ou fornecedor ou importe o modelo CSV (até 200 registros por lote, com duplicatas ignoradas). Na versão atual, cada conta possui sua base privada.
4. **Trocar perfil** funciona apenas na demonstração. A cooperativa vê a contagem de cotações por cooperado, sem o teto e os preços privados. A cooperativa também pode convidar um produtor. Na demo, use um endereço @example.org. Na conta real, o convite de uso único vence em 7 dias e é entregue manualmente pelo operador. **Ativar convite** permite escolher a senha e vincula a conta à cooperativa certa. Não há disparo de e-mail.
5. **Sair** encerra a sessão. Um novo botão “Sou produtor” abre outra organização fictícia. A limpeza de espaços de demo com mais de 48 h ocorre na criação da próxima demo. Contas reais não são limpas assim. Para repetir o exemplo em uma nova organização, saia e entre novamente pelo botão de demonstração.

## Instalação sem trocar a URL

- Pré-requisitos na VPS existente: gerente do Swarm com Docker e rede easypanel, rota Traefik original, o arquivo de ambiente de voz já em /root/desenrola/app.env e espaço para uma imagem adicional. Confirme espaço com `df -h` e `docker system df`. Não remova o contêiner da apresentação para liberar espaço. Se faltar disco, use o ensaio local até ter capacidade.
- A partir do pacote da revisão extraído na VPS, execute `bash scripts/publicar-na-vps.sh`. Ele constrói a imagem, roda os testes do painel numa base temporária, sobe um serviço candidato, verifica /voz, o HTML, a API e o banco, guarda a rota anterior e só então troca o destino HTTPS. Se o teste público falhar, restaura a rota. Mantém o serviço anterior para reversão. Não precisa copiar as chaves para o pacote. Para ampliar a busca ao vivo, configurar BRAVE_SEARCH_API_KEY no ambiente do serviço. Sem ela, a busca regional segue funcional. A faixa de API pode ser limitada na conta do provedor.
- No primeiro deploy, a versão nova usa uma única réplica e volume nomeado desenrola_campo no mesmo nó da VPS. O serviço de voz do hackathon mantém estado global e dados fictícios. O SQLite local não atende múltiplas réplicas distribuídas. Antes de dados reais, definir backup externo, restauração testada, procedimentos de convite expirado/recuperação de senha, retenção de cadastros e revisão de privacidade.
- Conta real de cooperativa: no diretório da aplicação com CAMPO_DB apontando para o volume publicado, executar `node scripts/criar-cooperativa.mjs 'Nome da cooperativa' 'compras@cooperativa.example'`, fornecendo a senha por stdin (não registrá-la no histórico). Na VPS, executar dentro do contêiner candidato com `docker exec -i`, alimentando stdin a partir de segredo local protegido. Não existe senha pública padrão. Desabilite contas de demonstração com CAMPO_DEMO=0 no ambiente quando forem desnecessárias.
- Verificação após publicação: abrir no celular e desktop, entrar em organização de teste, criar cotação e contato, atualizar a página, trocar de perfil. Reiniciar **o candidato** em janela combinada e repetir login de uma conta de teste para validar o volume. Confirmar a restauração de backup separadamente. A opção de rollback impressa pelo script apenas troca a rota; preserva o banco.
- Se a rede do jantar cair, iniciar o painel local previamente ensaiado. Para um dispositivo sem Node, usar a visita guiada HTML incluída no kit de apresentação. Ela reproduz estados fictícios e não se conecta ao banco nem faz chamadas.

## Ensaios automatizados

`npm run test:painel` roda testes da API com arquivos SQLite temporários, sem credenciais ou rede. A suíte cobre criação dos dois perfis, controle de acesso, importação e deduplicação, isolamento de contas, descoberta, aprovação, login e persistência em outro processo. O teste da busca web usa uma resposta controlada. O teste não reproduz uma chamada PSTN/SIP, nem mede a economia de um produtor. O build completo permanece `npm ci && npm run build`.

## Checklist da véspera

Carregar os arquivos de apoio em dois dispositivos. Ensaiar o clique de confirmação, preparar fones, conferir microfone e créditos se houver demo de voz. Não gravar conversa de convidado nem fazer contato externo durante a apresentação. Nenhuma inspeção visual em aparelho físico ou implantação remota é presumida apenas por passar a suíte.

// O que o Desenrola faz, em linguagem simples. A landing (app/page.tsx) desenha esta lista e o
// docs/CAPACIDADES.md repete o mesmo texto: mudou aqui, muda lá. Cada item foi conferido no código
// (o arquivo está no comentário); não entra capacidade que não existe.

export type Capacidade = {
  id: string;
  titulo: string;
  frase: string;
  /** Onde ver ou testar, quando dá. */
  onde?: { texto: string; href?: string };
};

export const CAPACIDADES: Capacidade[] = [
  {
    // lib/tarefa.ts: o código decide o que falta e monta a confirmação.
    id: "pedido",
    titulo: "Pedido por voz que pergunta só o que falta",
    frase:
      "O produtor fala como falaria com um funcionário. Se faltar a quantidade ou o prazo, o agente pergunta só isso e confirma em voz alta, com os números por extenso.",
    onde: { texto: "Demo de voz, cartão Pedido", href: "/voz" },
  },
  {
    // lib/negociacao.ts (saudação, táticas) e lib/agora.ts (filler_words).
    id: "ligacao",
    titulo: "Liga para os fornecedores e negocia",
    frase:
      "Abre dizendo que é uma inteligência artificial, pede o preço e tenta melhorar uma ou duas vezes, pelo volume, pelo pagamento à vista ou pelo frete. Se o fornecedor interrompe, ele para e escuta. Se o modelo demora, diz “hum, deixa eu ver” para não ficar mudo.",
    onde: { texto: "Celular do fornecedor A", href: "/fornecedor/a" },
  },
  {
    // lib/negociacao.ts: contexto sem o teto, meta 10% abaixo, resposta do código à pergunta do máximo.
    id: "teto",
    titulo: "O teto nunca vai para o negociador",
    frase:
      "O agente que liga recebe só uma meta de preço, nunca o limite do produtor. Se o fornecedor pergunta “qual o máximo que ele paga?”, quem responde é o código, e o número não vaza porque não está lá.",
    onde: { texto: "Pergunte o máximo no celular do fornecedor", href: "/fornecedor/a" },
  },
  {
    // lib/negociacao.ts: registrar_oferta calcula o total, encerrar_ligacao só com a oferta completa, filtro de frases.
    id: "codigo",
    titulo: "O código decide o fim da ligação e fala os números",
    frase:
      "A ligação só termina quando há preço, prazo, frete e pagamento, ou quando o fornecedor diz que não atende. O total é calculado em código e lido por extenso. Um filtro corta “fechado” e despedida antes da hora.",
  },
  {
    // lib/compra.ts: comparação sem LLM.
    id: "comparacao",
    titulo: "Compara pelo preço com frete e pelo prazo",
    frase:
      "Com as duas ofertas, o código descarta a que chega depois do prazo, a que passa do teto e a que ficou sem preço, e recomenda a mais barata com frete. O agente volta ao produtor e explica: “O A sai por tanto, com entrega na quarta. O B é mais barato, mas só entrega na sexta.”",
    onde: { texto: "Demo de voz, cartão Compra", href: "/voz" },
  },
  {
    // app/api/aprovacao e portal/voz.mjs (fecharPedidoVoz).
    id: "aprovacao",
    titulo: "Só o produtor fecha",
    frase:
      "O agente nunca fecha negócio com o fornecedor. A compra só fecha quando o produtor diz “fecha” na ligação de volta ou clica em Aprovar no painel, e os dois fecham a mesma compra.",
    onde: { texto: "Sala da voz no painel", href: "/painel?voz" },
  },
  {
    // portal/voz.mjs (preco_pago) e lib/negociacao.ts (a frase da lembrança).
    id: "memoria",
    titulo: "Lembra quanto o produtor pagou",
    frase:
      "Cada compra fechada fica guardada. Se o fornecedor pede mais caro, o agente lembra uma vez: “Da última vez o senhor fez cinco e oitenta e nove o litro. Consegue chegar perto disso?”. Na demo, o histórico inicial é um exemplo.",
    onde: { texto: "Peça mais de R$ 5,89 no celular do A", href: "/fornecedor/a" },
  },
  {
    // public/painel e portal/api.mjs.
    id: "painel",
    titulo: "Painel do produtor e da cooperativa",
    frase:
      "O produtor vê as cotações, as propostas lado a lado e o que pagou a cada fornecedor. A cooperativa vê os cooperados, a última cotação de cada um e convida novos. A compra por voz aparece no painel ao vivo.",
    onde: { texto: "Painel de compras", href: "/painel" },
  },
  {
    // public/painel/painel.js (cadastro, importar, modelos CSV).
    id: "cadastro",
    titulo: "Cadastro e importação de CSV",
    frase:
      "A cooperativa cadastra os produtores e o produtor cadastra os fornecedores, um a um ou de uma vez por planilha CSV, com um modelo pronto para baixar.",
    onde: { texto: "Painel do produtor, aba Fornecedores", href: "/painel?perfil=produtor" },
  },
  {
    // portal/busca.mjs: sem BRAVE_SEARCH_API_KEY (o caso do deploy), só o diretório fictício, com diesel em MT.
    id: "busca",
    titulo: "Busca fornecedores por região",
    frase:
      "O produtor informa a cidade, o estado e o produto e salva as empresas encontradas na sua base de fornecedores. Na demo, a busca acha diesel em cidades de Mato Grosso, como Sorriso, num diretório de empresas fictícias.",
    onde: { texto: "Painel do produtor, Buscar fornecedores", href: "/painel?perfil=produtor" },
  },
  {
    // lib/feita.ts (rodízio de chaves, comReserva).
    id: "reserva",
    titulo: "A demo não cai por falta de crédito",
    frase:
      "Se uma chave do modelo fica sem crédito ou é desativada, a próxima entra na hora. Se o modelo falha, tenta de novo com um modelo reserva. Se todas as chaves falham, o agente avisa que teve um problema técnico em vez de ficar mudo.",
  },
  {
    // components/produtor/cartao-latencia.tsx e app/api/latencia.
    id: "latencia",
    titulo: "Mede o próprio tempo de resposta",
    frase:
      "Ao encerrar a conversa, a tela mostra quanto o agente levou para responder, medido no navegador e pela Agora, turno a turno.",
    onde: { texto: "Demo de voz, cartão Latência", href: "/voz" },
  },
];

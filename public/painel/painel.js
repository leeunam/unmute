const $ = (q) => document.querySelector(q),
  app = $("#app"),
  account = $("#account"),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
const money = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  dt = (s) => s.split("-").reverse().join("/"),
  // "1 cotação", "3 cotações", "0 cotações": o singular só com 1.
  conta = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`,
  now = (n = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  };
let st = {},
  tab = "inicio",
  auth = "home",
  results = null,
  active = null,
  invite = "",
  timer,
  view = 0,
  busy = false,
  filtros = {},
  listas = {};
function say(t) {
  clearTimeout(timer);
  $("#notice").textContent = t;
  timer = setTimeout(() => ($("#notice").textContent = ""), 6500);
}
async function api(b) {
  const r = await fetch(
    "/api/campo",
    b
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }
      : { cache: "no-store" },
  );
  const j = await r.json();
  if (!r.ok) throw Error(j.erro || "Falha na solicitação.");
  return j;
}
async function refresh() {
  st = await api();
  draw();
}
const btn = (t, a, cl = "soft", attr = "") =>
  `<button type="button" class="${cl}" data-act="${a}" ${attr}>${t}</button>`;
const field = (l, n, extra = "", v = "", type = "text") =>
  `<label>${l}<input required type="${type}" name="${n}" value="${esc(v)}" ${extra}></label>`;
const states = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const uf = () =>
  `<label>Estado<select name="uf">${states.map((u) => `<option ${u === "MT" ? "selected" : ""}>${u}</option>`).join("")}</select></label>`;
const form = (a, body, label) =>
  `<form class="form" data-form="${a}">${body}<button>${label}</button></form>`;
const detail = (title, body, open = false) =>
  `<details class="block" ${open ? "open" : ""}><summary>${title}</summary>${body}</details>`;
const city = () => field("Município", "cidade", 'maxlength="70" placeholder="Ex. Sorriso"');
const escUrl = (u) => {
  try {
    const l = new URL(u);
    return l.protocol === "https:" ? esc(l.href) : "#";
  } catch {
    return "#";
  }
};
// As telas são montadas com pedaços em lista (.join("")) para não criar espaços entre os elementos.
const html = (...parts) => parts.flat().join("");
function login() {
  account.innerHTML = auth === "home" ? btn("Entrar", "login") : btn("Início", "home");
  if (auth === "login")
    return html(
      '<article class="card login">',
      '<p class="kicker">Acesso ao painel</p>',
      "<h1>Entre na sua conta</h1>",
      '<p class="muted">Use o e-mail cadastrado pela cooperativa.</p>',
      form(
        "entrar",
        field("E-mail", "email", 'autocomplete="username"', "", "email") +
          field("Senha", "senha", 'autocomplete="current-password" maxlength="128"', "", "password"),
        "Entrar",
      ),
      btn("Tenho um convite", "activate", "link"),
      "</article>",
    );
  if (auth !== "home")
    return html(
      '<article class="card login">',
      '<p class="kicker">Acesso ao painel</p>',
      "<h1>Ative seu convite</h1>",
      '<p class="muted">Use o código entregue pela cooperativa e escolha uma senha.</p>',
      form(
        "ativar",
        field("Código do convite", "codigo", 'autocomplete="off"') +
          field(
            "Crie uma senha de 10 caracteres ou mais",
            "senha",
            'minlength="10" maxlength="128" autocomplete="new-password"',
            "",
            "password",
          ),
        "Ativar acesso",
      ),
      "</article>",
    );
  return html(
    '<div class="hero">',
    '<div class="eyebrow">Desenrola Agro · Compras rurais</div>',
    "<h1>Seu próximo pedido começa no campo.</h1>",
    "<p>Reúna fornecedores, compare o valor entregue e decida com quem comprar.</p>",
    '<div class="bar">',
    btn("Entrar na minha conta", "login", ""),
    btn("Ativar convite", "activate", "soft"),
    "</div>",
    "</div>",
    '<div class="strip entry">',
    '<article class="card">',
    '<p class="kicker">Conheça a plataforma</p>',
    "<h2>Escolha seu perfil de demonstração</h2>",
    "<p>Explore um espaço de teste separado. Use apenas dados fictícios.</p>",
    '<div class="choices">',
    btn("Sou produtor", "demoP", ""),
    btn("Sou cooperativa", "demoC"),
    "</div>",
    "</article>",
    '<article class="card">',
    '<p class="kicker">Assistente de voz</p>',
    "<h2>Ouça uma negociação</h2>",
    "<p>Peça uma cotação em português. As ligações e as propostas aparecem aqui, ao vivo, numa sala compartilhada de teste.</p>",
    '<div class="choices">',
    btn("Acompanhar a compra por voz", "demoVoz", ""),
    '<a class="src" href="/voz">Abrir demonstração de voz</a>',
    "</div>",
    "</article>",
    "</div>",
  );
}
const pTab = () => st.usuario.papel === "produtor";
const hero = (title, sub, action = "") =>
  html(
    '<div class="hero short">',
    `<div class="eyebrow">${pTab() ? "Área do produtor" : "Área da cooperativa"} · ${esc(st.usuario.org)}</div>`,
    `<h1>${title}</h1>`,
    `<p>${sub}</p>`,
    action && `<div class="bar">${action}</div>`,
    "</div>",
  );
const supply = () => st.contatos.filter((x) => x.tipo === "fornecedor");
// ---------- cotação feita por voz (lib/compra.ts grava; aqui só se mostra) ----------
const ESTADOS = {
  CRIADA: "Pedido anotado",
  LIGANDO_A: "Ligando para o A",
  LIGANDO_B: "Ligando para o B",
  OFERTAS_COLETADAS: "Propostas prontas",
  AGUARDANDO_APROVACAO: "Esperando o seu “fecha”",
  FECHADA: "Fechada",
  CANCELADA: "Cancelada",
};
const LIGACAO = { tocando: "Chamando…", em_andamento: "Em ligação", encerrada: "Ligação encerrada", recusada: "Não atendeu" };
const MARCAS = {
  recomendada: ["Recomendada", "good"],
  fora_do_prazo: ["Fora do prazo", "warn"],
  acima_do_teto: ["Acima do teto", "warn"],
  sem_oferta: ["Sem oferta", "warn"],
};
const ETAPAS = [
  ["CRIADA", "Pedido"],
  ["LIGANDO_A", "Liga para A"],
  ["LIGANDO_B", "Liga para B"],
  ["OFERTAS_COLETADAS", "Compara"],
  ["FECHADA", "Fecha"],
];
const porVoz = (p) => p.origem === "voz";
const aberta = (p) => porVoz(p) && !["FECHADA", "CANCELADA"].includes(p.estado);
const decidindo = (p) => ["OFERTAS_COLETADAS", "AGUARDANDO_APROVACAO"].includes(p.estado);
const unidade = (p) => p.unidade || "litros";
// A quantidade com a unidade: "1 tonelada", "30 sacos". Nas listas (curto), litros vira "L": "180.000 L".
const quantidade = (x, curto = false) =>
  curto && /^litros?$/i.test(unidade(x))
    ? `${x.quant.toLocaleString("pt-BR")} L`
    : conta(x.quant, esc(unidade(x).replace(/s$/, "")), esc(unidade(x)));
const seloVoz = () => '<span class="pill voz">por voz</span>';
function estadoPill(p) {
  if (p.estado === "FECHADA") {
    const o = (p.ofertas || []).find((o) => o.id === p.aprovada);
    return `<span class="pill good">Fechada${o ? ` com ${esc(o.nome)}` : ""}</span>`;
  }
  const vivo = /^LIGANDO/.test(p.estado) ? " live" : p.estado === "CANCELADA" ? " off" : "";
  return `<span class="pill${vivo}">${ESTADOS[p.estado] || esc(p.estado)}</span>`;
}
const pedidoRow = (x) =>
  html(
    '<div class="row pair">',
    "<div>",
    `<h3>${esc(x.produto)}</h3>`,
    porVoz(x) ? `<div class="bar tags">${seloVoz()}${estadoPill(x)}</div>` : "",
    `<small>${quantidade(x, true)} · ${esc(x.cidade)}/${esc(x.uf)} · até ${dt(x.prazo)}</small>`,
    "</div>",
    btn(
      porVoz(x) ? (aberta(x) ? "Acompanhar" : "Ver cotação") : x.aprovada ? "Ver aprovada" : "Abrir cotação",
      "abrir",
      "soft",
      `data-id="${x.id}"`,
    ),
    "</div>",
  );
// Lista longa (1.000 cooperados, clientes ou fornecedores): busca por nome e os 50 primeiros, com "Mostrar mais".
// A busca aparece a partir de 10 itens; o filtro de cada lista fica em `filtros` até sair da conta. Cada tecla
// redesenha só os resultados (`resultados`), abaixo do campo: o campo é o mesmo, com o foco, o cursor e o acento
// que estiver sendo composto.
const POR_PAGINA = 50;
function listaLonga(chave, itens, textoDe, linha, vazio, rotulo) {
  if (!itens.length) return vazio;
  const f = (filtros[chave] ??= { q: "", n: POR_PAGINA });
  listas[chave] = { itens, textoDe, linha, rotulo };
  return html(
    itens.length >= 10
      ? `<label class="filtro">Buscar ${rotulo.um}<input type="search" data-filtro="${chave}" value="${esc(f.q)}" placeholder="${rotulo.dica}" autocomplete="off"></label>`
      : "",
    `<div data-resultados="${chave}">${resultados(chave)}</div>`,
  );
}
function resultados(chave) {
  const { itens, textoDe, linha, rotulo } = listas[chave],
    f = filtros[chave];
  // O acento da tecla morta (˜ ´ ^ ` ¨) aparece sozinho no campo enquanto a composição não termina: não conta.
  const q = semAcento(f.q).replace(/[~˜´`^ˆ¨]/g, "");
  const achados = q ? itens.filter((x) => semAcento(textoDe(x)).includes(q)) : itens;
  const resto = achados.length - f.n;
  return html(
    q && achados.length ? `<p class="muted">${conta(achados.length, rotulo.achado[0], rotulo.achado[1])} de ${itens.length.toLocaleString("pt-BR")}.</p>` : "",
    achados.slice(0, f.n).map(linha),
    q && !achados.length ? `<p class="empty">Nenhum resultado para «${esc(f.q)}».</p>` : "",
    resto > 0
      ? `<p class="mais">${btn(`Mostrar mais ${Math.min(resto, POR_PAGINA)}`, "mais", "soft", `data-lista="${chave}"`)} <small>${conta(resto, "outro", "outros")} na lista</small></p>`
      : "",
  );
}
const cooperadoRow = (c) =>
  html(
    '<div class="row">',
    `<b>${esc(c.nome)}</b>`,
    `<small>${esc(c.email || "Espaço de demonstração")} · ${conta(c.pedidos, "cotação", "cotações")}</small>`,
    c.ultimo && porVoz(c.ultimo)
      ? `<small>Última: ${esc(c.ultimo.produto)}</small><div class="bar tags">${seloVoz()}${estadoPill(c.ultimo)}</div>`
      : "",
    `<span class="pill">${c.ativo ? "Acesso ativo" : "Convite pendente"}</span>`,
    "</div>",
  );
function dashboard() {
  const prod = pTab(),
    p = st.pedidos,
    co = st.cooperados;
  let lista;
  if (prod)
    lista = listaLonga(
      "cotacoes",
      p,
      (x) => `${x.produto} ${x.cidade}`,
      pedidoRow,
      [
        '<p class="empty">Você ainda não abriu uma cotação.</p>',
        st.usuario.demo && !st.usuario.voz ? btn("Carregar exemplo de diesel", "exemplo") : "",
      ],
      { um: "cotação", dica: "Produto ou cidade", achado: ["cotação", "cotações"] },
    );
  else
    lista = listaLonga(
      "cooperados",
      co,
      (c) => `${c.nome} ${c.email || ""}`,
      cooperadoRow,
      '<p class="empty">Convide o primeiro cooperado para começar.</p>',
      { um: "cooperado", dica: "Nome ou e-mail", achado: ["cooperado", "cooperados"] },
    );
  const stats = prod
    ? [
        `<div><b>${p.length.toLocaleString("pt-BR")}</b>Cotações</div>`,
        `<div><b>${p.filter((x) => x.aprovada).length.toLocaleString("pt-BR")}</b>Aprovadas</div>`,
      ]
    : [
        `<div><b>${co.length.toLocaleString("pt-BR")}</b>Cooperados</div>`,
        `<div><b>${co.reduce((a, c) => a + c.pedidos, 0).toLocaleString("pt-BR")}</b>Cotações</div>`,
      ];
  return html(
    '<div class="strip">',
    '<article class="card">',
    `<p class="kicker">${prod ? "Minhas compras" : "Relacionamento"}</p>`,
    `<h2>${prod ? "Cotações recentes" : "Base de cooperados"}</h2>`,
    lista,
    invite
      ? `<p class="callout">Convite válido por 7 dias. Entregue diretamente ao cooperado. <b class="code">${esc(invite)}</b></p>`
      : "",
    "</article>",
    '<article class="card">',
    '<p class="kicker">Visão geral</p>',
    `<h2>${prod ? "Sua atividade" : "Adoção do serviço"}</h2>`,
    '<div class="stats">',
    stats,
    "</div>",
    prod
      ? st.usuario.voz
        ? '<p class="sep"><a class="src" href="/voz">Fazer um pedido por voz</a><small> · As ligações e as propostas aparecem aqui, ao vivo.</small></p>'
        : `<p class="sep"><a class="src" href="/voz">Testar a negociação por voz</a><small> · As cotações por voz ficam na sala da voz.</small> ${btn("Ver a sala da voz", "demoVoz", "link")}</p>`
      : '<p class="sep muted">Cada produtor mantém suas propostas e seu teto de compra em uma área privada.</p>',
    "</article>",
    prod ? historicoPrecos() : "",
    "</div>",
  );
}
const contatoRow = (c) =>
  html(
    '<div class="row">',
    `<div class="pair"><b>${esc(c.nome)}</b><span class="pill">${esc(c.tipo)}</span></div>`,
    `<small>${esc(c.cidade)}/${esc(c.uf)} · ${esc(c.canal)}</small>`,
    c.fonte ? `<a class="src" target="_blank" rel="noreferrer" href="${escUrl(c.fonte)}">Ver fonte</a>` : "",
    "</div>",
  );
function contatos() {
  // A cooperativa guarda clientes (os produtores); o produtor guarda fornecedores. O servidor confere.
  const prod = pTab(),
    tipo = prod ? "fornecedor" : "cliente",
    nome = prod ? "fornecedor" : "cliente",
    modelo = prod ? "/painel/modelo-fornecedores.csv" : "/painel/modelo-clientes.csv";
  const cadastro = form(
    "contato",
    html(
      `<input type="hidden" name="tipo" value="${tipo}">`,
      field("Nome ou razão social", "nome", 'maxlength="100"'),
      '<div class="grid">',
      city(),
      uf(),
      "</div>",
      field("Telefone ou e-mail", "canal", 'maxlength="160"'),
    ),
    `Salvar ${nome}`,
  );
  const importacao = form(
    "importar",
    html(
      `<p>Até 200 linhas por arquivo, no modelo abaixo, só com ${nome}s. Duplicatas são ignoradas.</p>`,
      `<a class="src" href="${modelo}" download>Baixar modelo CSV</a>`,
      '<label>Arquivo .csv<input required type="file" name="arquivo" accept=".csv,text/csv"></label>',
    ),
    "Importar base",
  );
  return html(
    '<article class="card">',
    '<p class="kicker">Minha base</p>',
    `<h2>${prod ? "Fornecedores" : "Clientes"}</h2>`,
    prod
      ? "<p>Guarde seus fornecedores e adicione empresas encontradas na busca.</p>"
      : "<p>Guarde os produtores que compram com a cooperativa.</p>",
    st.usuario.voz
      ? '<p class="muted">Na sala da voz, os fornecedores são os que o agente liga.</p>'
      : [detail(`Cadastrar ${nome}`, cadastro), " ", detail(`Importar ${nome}s de um CSV`, importacao), " "],
    listaLonga(
      "contatos",
      st.contatos,
      (c) => `${c.nome} ${c.cidade}`,
      contatoRow,
      `<p class="empty">Nenhum ${nome} cadastrado.</p>`,
      { um: nome, dica: "Nome ou cidade", achado: prod ? ["fornecedor", "fornecedores"] : ["cliente", "clientes"] },
    ),
    "</article>",
  );
}
const searchFields = () =>
  field("Insumo", "produto", 'maxlength="70"', "Diesel S10") +
  '<div class="grid">' +
  field("Município", "cidade", 'maxlength="70"', "Sorriso") +
  uf() +
  "</div>";
const resultadoRow = (x, i) =>
  html(
    '<div class="row">',
    `<h3>${esc(x.nome)}</h3>`,
    `<small>${esc(x.origem)} · ${esc(x.cidade)}/${esc(results.uf)}</small>`,
    '<div class="bar">',
    `<a class="src" href="${escUrl(x.fonte)}" rel="noreferrer" target="_blank">Conferir fonte</a>`,
    btn("Salvar na base", "salvarLead", "soft", `data-id="${i}"`),
    "</div>",
    "</div>",
  );
function found() {
  if (!results) return "";
  return html(
    '<div class="inset">',
    "<b>Potenciais fornecedores</b>",
    `<p>${esc(results.modo)}</p>`,
    "<small>Confirme estoque, entrega, autorização e condições com a empresa. Nenhuma ligação é feita aqui.</small>",
    results.lista.map(resultadoRow).join("") ||
      "<p>Nenhuma empresa encontrada neste recorte. Tente outro município ou cadastre seu fornecedor.</p>",
    "</div>",
  );
}
const localSearch = () =>
  html(
    '<article class="card">',
    '<p class="kicker">Descoberta</p>',
    "<h2>Encontrar fornecedores</h2>",
    form("busca", searchFields(), "Buscar empresas"),
    found(),
    "</article>",
  );
function newOrder() {
  const campos = html(
    field("Produto", "produto", 'maxlength="70"', "Diesel S10"),
    '<div class="grid">',
    field("Quantidade", "quant", 'min="1" max="10000000" step="1"', "", "number"),
    `<label>Unidade<select name="unidade">${["litros", "sacos", "toneladas"].map((u) => `<option>${u}</option>`).join("")}</select></label>`,
    field("Teto total com frete (R$)", "teto", 'min="0.01" step=".01"', "", "number"),
    city(),
    uf(),
    "</div>",
    field("Receber até", "prazo", `min="${now()}"`, now(3), "date"),
  );
  return html(
    '<article class="card">',
    '<p class="kicker">Compras</p>',
    "<h2>Nova cotação</h2>",
    "<p>Ao salvar, o painel procura potenciais fornecedores na região.</p>",
    form("pedido", campos, "Salvar e buscar fornecedores"),
    "</article>",
  );
}
const eligible = (p, o) => o.total <= p.teto && o.entrega <= p.prazo;
function situacao(p, o, best) {
  if (p.aprovada === o.id) return "Aprovada pelo produtor";
  if (!eligible(p, o))
    return [o.total > p.teto ? "Acima do teto" : "", o.entrega > p.prazo ? "Fora do prazo" : ""]
      .filter(Boolean)
      .join(" e ");
  return o.id === best?.id ? "Menor total elegível" : "Elegível";
}
const ofertaRow = (p, o, best) =>
  html(
    '<div class="row">',
    `<div class="pair valor"><b>${esc(o.nome)}</b><b class="valor">${money(o.total)}</b></div>`,
    `<small>Com frete · ${dt(o.entrega)} · ${esc(o.pagamento)}</small>`,
    `<span class="pill ${eligible(p, o) ? "" : "warn"}">${situacao(p, o, best)}</span>`,
    " ",
    !p.aprovada && eligible(p, o) ? btn("Aprovar proposta", "aprovar", "soft", `data-id="${o.id}"`) : "",
    "</div>",
  );
function registro(p, su) {
  if (p.aprovada)
    return '<p class="callout">Decisão registrada. Nenhum pagamento ou pedido externo foi enviado.</p>';
  if (!su.length)
    return '<p class="callout">Salve um fornecedor na busca ou cadastre um contato para registrar sua proposta.</p>';
  const campos = html(
    '<label>Fornecedor<select name="contato">',
    su.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`),
    "</select></label>",
    field("Total com frete (R$)", "total", 'min=".01" step=".01"', "", "number"),
    field("Data de entrega", "entrega", "", p.prazo, "date"),
    field("Condição de pagamento", "pagamento", 'maxlength="100"'),
  );
  return detail("Registrar proposta recebida", form("oferta", campos, "Salvar proposta"));
}
function etapas(p) {
  const atual = p.estado === "AGUARDANDO_APROVACAO" ? "OFERTAS_COLETADAS" : p.estado;
  const i = ETAPAS.findIndex(([e]) => e === atual);
  return html(
    '<ol class="etapas" aria-label="Andamento da compra">',
    ETAPAS.map(([, nome], k) => {
      const cls = p.estado === "CANCELADA" ? "" : k < i || p.estado === "FECHADA" ? "feita" : k === i ? "agora" : "";
      return `<li class="${cls}"${k === i ? ' aria-current="step"' : ""}>${nome}</li>`;
    }),
    "</ol>",
  );
}
// ---------- memória de preços (portal/voz.mjs grava ao fechar; aqui só se mostra) ----------
// "R$ 5,89/L": por litro abrevia; outra unidade vai no singular ("R$ 98,00/saco").
const porUnidade = (unidade) => (/^litros?$/i.test(unidade || "litros") ? "L" : esc(String(unidade).replace(/s$/, "")));
const diaMes = (iso) => iso.split("-").reverse().slice(0, 2).join("/");
/** "+4%" contra a última compra; arredondado, sem casas. */
function variacao(atual, antes) {
  const pct = Math.round(((atual - antes) / antes) * 100);
  return pct === 0 ? "mesmo preço" : `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`;
}
function ultimaCompra(p, o) {
  const u = o.ultima;
  if (!u) return "";
  const v = o.unitario !== null ? variacao(o.unitario, u.unitario) : "";
  const cls = o.unitario === null ? "" : o.unitario > u.unitario ? " sobe" : " desce";
  return html(
    `<p class="ultima${cls}">Última compra: <b>${money(u.unitario)}/${porUnidade(unidade(p))}</b> em ${diaMes(u.data)}`,
    v ? ` <span class="var">${v}</span>` : "",
    u.exemplo ? ' <span class="muted">(exemplo)</span>' : "",
    "</p>",
  );
}
function historicoPrecos() {
  if (!st.precos?.length) return "";
  const porFornecedor = {};
  for (const x of st.precos) (porFornecedor[x.fornecedor] ??= []).push(x);
  return html(
    '<article class="card historico">',
    '<p class="kicker">Memória de preços</p>',
    "<h2>O que você pagou</h2>",
    "<p>O agente lembra o último preço de cada fornecedor quando ele pede mais caro.</p>",
    listaLonga(
      "precos",
      Object.entries(porFornecedor),
      ([nome, linhas]) => `${nome} ${linhas.map((x) => x.produto).join(" ")}`,
      ([nome, linhas]) =>
        html(
          '<div class="row">',
          `<b>${esc(nome)}</b>`,
          '<ul class="precos">',
          linhas.map(
            (x) =>
              `<li><span>${esc(x.produto)} · ${quantidade(x, true)}</span><span><b>${money(x.unitario)}/${porUnidade(x.unidade)}</b> em ${dt(x.data)}${x.exemplo ? ' <span class="pill">exemplo</span>' : ""}</span></li>`,
          ),
          "</ul>",
          "</div>",
        ),
      "",
      { um: "fornecedor", dica: "Fornecedor ou produto", achado: ["fornecedor", "fornecedores"] },
    ),
    st.precos.some((x) => x.exemplo)
      ? '<p class="muted">Os marcados como exemplo são fictícios, para a demonstração.</p>'
      : "",
    "</article>",
  );
}
const dado = (rotulo, v) => `<div><dt>${rotulo}</dt><dd>${v ? esc(v) : '<span class="muted">aguardando</span>'}</dd></div>`;
function propostaVoz(p, o, i) {
  const marcas = o.marcas === null ? null : o.marcas.split(",").filter(Boolean);
  const podeAprovar =
    decidindo(p) && marcas && !o.motivo && o.total !== null && o.entrega && marcas.every((m) => m === "recomendada");
  const fechada = p.aprovada === o.id;
  // Depois da comparação, "acima_do_teto" já vem nas marcas: o selo do teto só aparece antes dela, ou quando diz "Dentro".
  const teto =
    o.dentro_teto === null || (!o.dentro_teto && marcas?.includes("acima_do_teto"))
      ? ""
      : `<span class="pill ${o.dentro_teto ? "" : "warn"}">${o.dentro_teto ? "Dentro do teto" : "Acima do teto"}</span>`;
  const status = o.status && !marcas ? `<span class="pill${o.status === "em_andamento" ? " live" : ""}">${LIGACAO[o.status] || ""}</span>` : "";
  return html(
    `<section class="proposta${marcas?.includes("recomendada") ? " rec" : ""}${fechada ? " fechada" : ""}" aria-label="Proposta de ${esc(o.nome)}">`,
    '<div class="pair">',
    `<div><span class="letra">${"AB"[i] || i + 1}</span><b>${esc(o.nome)}</b></div>`,
    status,
    "</div>",
    `<p class="total">${o.total !== null ? money(o.total) : "—"}</p>`,
    `<small>${o.unitario !== null ? `${money(o.unitario)} por ${esc(unidade(p).replace(/s$/, ""))} · ` : ""}${o.frete ? "total com frete" : "frete ainda não combinado"}</small>`,
    ultimaCompra(p, o),
    "<dl>",
    dado("Entrega", o.entrega && dt(o.entrega)),
    dado("Frete", o.frete),
    dado("Pagamento", o.pagamento),
    "</dl>",
    '<div class="bar tags">',
    teto,
    (marcas || []).filter((m) => MARCAS[m]).map((m) => `<span class="pill ${MARCAS[m][1]}">${MARCAS[m][0]}</span>`),
    "</div>",
    o.motivo ? `<small>Motivo: ${esc(o.motivo)}</small>` : "",
    fechada ? '<p class="callout">Compra fechada com este fornecedor.</p>' : "",
    podeAprovar ? btn("Aprovar proposta", "aprovar", "", `data-id="${o.id}"`) : "",
    "</section>",
  );
}
function orderVoz(p) {
  const fila =
    p.ofertas.length < 2 && aberta(p)
      ? html(
          '<section class="proposta fila">',
          `<div><span class="letra">${"AB"[p.ofertas.length]}</span><b>Próximo fornecedor</b></div>`,
          // Sem proposta ainda, ninguém ligou: o A toca quando o produtor disser «pode ligar».
          `<p class="muted">${p.ofertas.length ? "Toca quando a ligação com o A terminar." : "Toca quando o produtor disser “pode ligar”."}</p>`,
          "</section>",
        )
      : "";
  return html(
    '<article class="card">',
    '<div class="pair">',
    `<p class="kicker">Cotação #${p.id} · feita por voz</p>`,
    `<div class="bar tags">${seloVoz()}${estadoPill(p)}</div>`,
    "</div>",
    `<h2>${esc(p.produto)}</h2>`,
    `<p>${quantidade(p)} · ${esc(p.cidade)}/${esc(p.uf)}<br>`,
    `Entrega até ${dt(p.prazo)} · Teto de ${money(p.teto)} <small>(só você vê; o agente não sabe)</small></p>`,
    etapas(p),
    '<div class="propostas">',
    p.ofertas.map((o, i) => propostaVoz(p, o, i)),
    fila,
    "</div>",
    p.ofertas.length ? "" : '<p class="empty">Assim que o agente ligar, as propostas aparecem aqui.</p>',
    p.frase && p.estado !== "FECHADA"
      ? `<p class="callout"><b>O que o agente recomendou</b><br>“${esc(p.frase)}”</p>`
      : "",
    p.estado === "FECHADA"
      ? '<p class="callout">Decisão registrada pelo produtor, por voz ou aqui. Nenhum pagamento ou pedido externo foi enviado.</p>'
      : decidindo(p)
        ? '<p class="muted">Diga “fecha” na ligação de volta ou aprove aqui: os dois fecham a mesma compra.</p>'
        : "",
    "</article>",
  );
}
function order() {
  const p = st.pedidos.find((x) => x.id === active);
  if (!p) return dashboard();
  if (porVoz(p)) return orderVoz(p);
  const best = p.ofertas.filter((o) => eligible(p, o))[0];
  return html(
    '<div class="strip">',
    '<article class="card">',
    `<p class="kicker">Cotação #${p.id}</p>`,
    `<h2>${esc(p.produto)}</h2>`,
    `<p>${quantidade(p)} · ${esc(p.cidade)}/${esc(p.uf)}<br>`,
    `Entrega até ${dt(p.prazo)} · Teto de ${money(p.teto)}</p>`,
    '<h3 class="sep">Propostas recebidas</h3>',
    p.ofertas.map((o) => ofertaRow(p, o, best)).join("") ||
      '<p class="empty">Ainda não há propostas. Registre o total entregue pelo fornecedor.</p>',
    " ",
    registro(p, supply()),
    "</article>",
    '<article class="card">',
    '<p class="kicker">Fornecimento</p>',
    "<h2>Empresas na região</h2>",
    btn("Buscar para esta cotação", "buscarPedido"),
    found(),
    "</article>",
    "</div>",
  );
}
const convite = () =>
  html(
    '<article class="card">',
    "<h2>Convidar cooperado</h2>",
    "<p>A ativação cria um acesso individual de produtor vinculado à sua cooperativa.</p>",
    form(
      "cooperado",
      field("Nome do cooperado", "nome", 'maxlength="100"') +
        field(
          "E-mail de acesso",
          "email",
          st.usuario.demo ? 'placeholder="nome@example.org"' : "",
          "",
          "email",
        ),
      "Gerar convite",
    ),
    "</article>",
  );
const telas = { inicio: dashboard, contatos, busca: localSearch, nova: newOrder, order, convite };
function draw() {
  view++;
  // A busca não passa por aqui (troca só os resultados). Mas a consulta de 2 s e o «Mostrar mais» redesenham o
  // painel todo: quem estava com o cursor numa busca de lista continua no mesmo ponto.
  const foco = document.activeElement?.dataset?.filtro,
    cursor = document.activeElement?.selectionStart;
  queueMicrotask(() => {
    const i = foco && document.querySelector(`[data-filtro="${foco}"]`);
    if (i && document.activeElement !== i) {
      i.focus();
      i.setSelectionRange(cursor, cursor);
    }
  });
  if (!st.usuario) {
    app.innerHTML = login();
    return;
  }
  const prod = pTab();
  account.innerHTML = html(
    '<div class="badgebar">',
    `<small>${st.usuario.demo ? "Demonstração" : "Minha conta"}</small>`,
    st.usuario.demo ? btn("Trocar perfil", "trocar", "link") : "",
    btn("Sair", "sair", "link"),
    "</div>",
  );
  // Na sala da voz não se cadastra nada: quem grava é o fluxo de voz (o servidor também recusa).
  const mainBtn = st.usuario.voz
    ? ""
    : prod
      ? btn("Nova cotação", "nova", "")
      : btn("Convidar cooperado", "convidar", "");
  const abas = [
    ["inicio", prod ? "Cotações" : "Cooperados"],
    ["contatos", prod ? "Fornecedores" : "Clientes"],
    // A busca serve para achar fornecedores: só o produtor usa.
    ...(prod && !st.usuario.voz ? [["busca", "Buscar fornecedores"]] : []),
  ];
  const atual = (k) => tab === k || (k === "inicio" && ["nova", "order", "convite"].includes(tab));
  app.innerHTML = html(
    hero(
      prod ? "Minhas compras" : "Minha cooperativa",
      prod
        ? "Do pedido à melhor proposta entregue na fazenda."
        : "Acompanhe a adesão dos cooperados e organize sua base de contatos.",
      mainBtn,
    ),
    '<nav class="tabs" aria-label="Navegação do painel">',
    abas.map(([k, l]) => btn(l, "tab", "", `data-tab="${k}" ${atual(k) ? 'aria-current="page"' : ""}`)),
    "</nav>",
    `<div id="content">${(telas[tab] || convite)()}</div>`,
  );
}
function reset() {
  filtros = {};
  listas = {};
  results = null;
  active = null;
  invite = "";
  tab = "inicio";
  auth = "home";
}
async function search(v) {
  const marker = view;
  const j = await api({ acao: "buscar", ...v });
  if (marker !== view) return;
  results = { ...j, uf: v.uf };
  draw();
}
function confirmChoice(text) {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.innerHTML = `<h2>Confirmar aprovação</h2><p>${esc(text)}</p><form method="dialog" class="bar"><button value="voltar" class="soft" autofocus>Voltar</button><button value="ok">Confirmar</button></form>`;
    document.body.append(d);
    d.onclose = () => {
      resolve(d.returnValue === "ok");
      d.remove();
    };
    d.showModal();
  });
}
async function act(t) {
  const a = t.dataset.act;
  if (["login", "home", "activate"].includes(a)) {
    auth = a;
    draw();
    return;
  }
  if (a === "demoVoz") {
    await api({ acao: "demo", voz: true, papel: "produtor" });
    reset();
    await refresh();
    return;
  }
  if (a === "demoP" || a === "demoC") {
    await api({ acao: "demo", papel: a === "demoP" ? "produtor" : "cooperativa" });
    reset();
    await refresh();
    return;
  }
  if (a === "sair" || a === "trocar") {
    await api({ acao: a });
    reset();
    await refresh();
    return;
  }
  if (a === "tab" || a === "nova" || a === "convidar" || a === "abrir") {
    results = null;
    invite = "";
    tab = a === "tab" ? t.dataset.tab : a === "abrir" ? "order" : a === "convidar" ? "convite" : "nova";
    if (a === "abrir") active = Number(t.dataset.id);
    draw();
    $("#content").scrollIntoView({ block: "nearest" });
    return;
  }
  if (a === "mais") {
    filtros[t.dataset.lista].n += POR_PAGINA;
    draw();
    return;
  }
  if (a === "buscarPedido") {
    const { cidade, uf, produto } = st.pedidos.find((p) => p.id === active);
    await search({ cidade, uf, produto });
    return;
  }
  if (a === "salvarLead") {
    const x = results.lista[Number(t.dataset.id)];
    const r = await api({
      acao: "contatos",
      itens: [{ ...x, uf: results.uf, tipo: "fornecedor", canal: x.contato }],
    });
    await refresh();
    say(r.qtd ? "Fornecedor salvo na sua base." : "Este fornecedor já está na sua base.");
    return;
  }
  if (a === "aprovar") {
    const p = st.pedidos.find((p) => p.id === active),
      o = p.ofertas.find((o) => o.id === Number(t.dataset.id));
    if (
      !(await confirmChoice(
        `Registrar sua decisão por ${escText(o.nome)} por ${money(o.total)}, com frete e entrega em ${dt(o.entrega)}? A plataforma não envia a compra.`,
      ))
    )
      return;
    await api({ acao: "aprovar", id: active, oferta: o.id });
    await refresh();
    say("Aprovação registrada.");
    return;
  }
  if (a === "exemplo") {
    const r = await api({ acao: "exemplo" });
    active = r.id;
    tab = "order";
    await refresh();
    say("Exemplo fictício carregado.");
    return;
  }
}
const escText = (s) => String(s);
const LOTE = 200; // contatos por importação (portal/api.mjs)
// O Excel em português salva "CSV (separado por vírgulas)" em Windows-1252, não em UTF-8: lido como UTF-8,
// "São José" virava "S�o Jos�". Tenta UTF-8 estrito e, se não for, lê como Windows-1252.
async function textoDoArquivo(arquivo) {
  const bytes = await arquivo.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
// Cabeçalho do modelo, aceito do jeito que as planilhas costumam escrever ("Nome;Cidade;UF;Telefone").
const COLUNA = {
  nome: "nome",
  cidade: "cidade",
  municipio: "cidade",
  uf: "uf",
  estado: "uf",
  canal: "canal",
  telefone: "canal",
  email: "canal",
  "e-mail": "canal",
  contato: "canal",
  "telefone ou e-mail": "canal",
  tipo: "tipo",
};
const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const CAMPO = { nome: ["o nome", 100], cidade: ["a cidade", 70], canal: ["o telefone ou e-mail", 160] };
// Uma linha como objeto. Duas colunas que viram o mesmo campo: vale o primeiro valor que não estiver vazio. Com
// «Telefone» e «E-mail» preenchidos, o canal é o telefone em qualquer ordem de coluna: o agente liga.
const linhaDoCsv = (keys, r, tel) => {
  const x = keys.reduce((x, k, i) => ((x[k] ||= r[i]), x), {});
  if (r[tel]) x.canal = r[tel];
  return x;
};
// Tudo ou nada: com qualquer linha errada, nada entra, e a mensagem diz a linha e o campo.
function csv(str) {
  str = str.replace(/^\uFEFF/, "");
  const delim = str.split(/\r?\n/, 1)[0].includes(";") ? ";" : ",";
  let rows = [],
    row = [],
    v = "",
    quoted = false,
    linha = 1,
    inicio = 1;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === "\n") linha++;
    if (c === '"') {
      if (quoted && str[i + 1] === '"') {
        v += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === delim && !quoted) {
      row.push(v.trim());
      v = "";
    } else if (c === "\n" && !quoted) {
      row.push(v.trim());
      rows.push(Object.assign(row, { linha: inicio }));
      row = [];
      v = "";
      inicio = linha;
    } else v += c;
  }
  if (quoted) throw Error(`Linha ${inicio}: uma aspa abre e não fecha. Confira as aspas do CSV.`);
  row.push(v.trim());
  rows.push(Object.assign(row, { linha: inicio }));
  rows = rows.filter((r) => r.some(Boolean));
  let cab = rows.shift() || [];
  // O Excel salva as colunas vazias formatadas à direita como ";" a mais: coluna sem nome e sem dados é ignorada.
  const usada = cab.map((k, i) => Boolean(k) || rows.some((r) => r[i]));
  if (!usada.every(Boolean)) {
    const tira = (r) => Object.assign(r.filter((_, i) => usada[i] ?? true), { linha: r.linha });
    cab = tira(cab);
    rows = rows.map(tira);
  }
  const keys = cab.map((k) => COLUNA[semAcento(k)]);
  const tel = cab.findIndex((k) => semAcento(k) === "telefone");
  const faltam = ["nome", "cidade", "uf", "canal"].filter((k) => !keys.includes(k));
  const errada = keys.indexOf(undefined);
  if (faltam.length || errada >= 0)
    throw Error(
      `Confira o cabeçalho (linha ${cab.linha ?? 1}): o modelo tem as colunas nome, cidade, uf e canal` +
        (faltam.length
          ? `; falta ${faltam.join(", ")}.`
          : cab[errada]
            ? `; «${cab[errada]}» não é uma delas.`
            : `; a coluna ${errada + 1} está sem nome e tem dados (linha ${rows.find((r) => r[errada])?.linha}). Apague a coluna ou dê a ela um nome do modelo.`),
    );
  const erros = [];
  for (const r of rows) {
    if (r.length !== keys.length) {
      erros.push(
        `Linha ${r.linha}: ${r.length} ${r.length === 1 ? "coluna" : "colunas"} em vez de ${keys.length}. Confira se há um Enter ou um «${delim}» a mais dentro de um campo.`,
      );
      continue;
    }
    const x = linhaDoCsv(keys, r, tel);
    for (const [k, [nome, max]] of Object.entries(CAMPO)) {
      if (!x[k]) erros.push(`Linha ${r.linha}: falta ${nome}.`);
      else if (x[k].length > max) erros.push(`Linha ${r.linha}: ${nome} passa de ${max} caracteres.`);
    }
    if (!x.uf) erros.push(`Linha ${r.linha}: falta a UF.`);
    else if (!states.includes(x.uf.toUpperCase())) erros.push(`Linha ${r.linha}: a UF «${x.uf}» não existe.`);
  }
  if (erros.length)
    throw Error(
      `Nada foi importado. ${erros.slice(0, 3).join(" ")}${erros.length > 3 ? ` E mais ${erros.length - 3} ${erros.length - 3 === 1 ? "erro" : "erros"}.` : ""}`,
    );
  return rows.map((r) => linhaDoCsv(keys, r, tel));
}
async function submit(f) {
  const v = Object.fromEntries(new FormData(f)),
    a = f.dataset.form;
  if (a === "entrar" || a === "ativar") {
    await api({ acao: a, ...v });
    reset();
    await refresh();
    return;
  }
  if (a === "busca") {
    await search(v);
    return;
  }
  if (a === "cooperado") {
    invite = (await api({ acao: a, ...v })).codigo;
    tab = "inicio";
    await refresh();
    return;
  }
  if (a === "contato" || a === "importar") {
    const itens = a === "contato" ? [v] : csv(await textoDoArquivo(v.arquivo));
    // O servidor aceita até 200 por lote; antes, um arquivo de 1.000 linhas voltava só com "Lote muito grande.".
    if (itens.length > LOTE) {
      const partes = Math.ceil(itens.length / LOTE);
      throw Error(
        `O arquivo tem ${itens.length.toLocaleString("pt-BR")} linhas, e o limite é ${LOTE} por importação. ` +
          `Divida em ${partes} arquivos de até ${LOTE} linhas e importe um de cada vez.`,
      );
    }
    if (a === "importar" && v.arquivo.size > 90000)
      throw Error(`Arquivo muito grande para ${itens.length} linhas. Confira se há campos muito longos.`);
    const r = await api({ acao: "contatos", itens });
    await refresh();
    const dup = itens.length - r.qtd;
    say(
      `${conta(r.qtd, "cadastro incluído", "cadastros incluídos")}.` +
        (dup ? ` ${conta(dup, "duplicata ignorada", "duplicatas ignoradas")}.` : ""),
    );
    return;
  }
  if (a === "pedido") {
    const r = await api({ acao: a, ...v, quant: Number(v.quant), teto: Math.round(Number(v.teto) * 100) });
    active = r.id;
    results = null;
    tab = "order";
    await refresh();
    say("Cotação salva. Procurando fornecedores…");
    await search({ cidade: v.cidade, uf: v.uf, produto: v.produto });
    return;
  }
  if (a === "oferta") {
    await api({
      acao: a,
      ...v,
      id: active,
      contato: Number(v.contato),
      total: Math.round(Number(v.total) * 100),
    });
    await refresh();
    say("Proposta registrada.");
    return;
  }
}
async function work(target, fn) {
  if (busy) return;
  busy = true;
  target.disabled = true;
  try {
    await fn();
  } catch (e) {
    say(e.message || "Confira sua conexão.");
  } finally {
    target.disabled = false;
    busy = false;
  }
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]");
  if (t) work(t, () => act(t));
});
// A busca troca só os resultados, e o campo fica: filtra letra a letra, também no meio de uma composição (tecla
// morta no Mac, o Gboard compondo a palavra inteira). Só a consulta de 2 s, que redesenha o painel todo, espera a
// composição terminar (`compondo`).
let compondo = false;
const buscar = (i) => {
  const chave = i.dataset.filtro,
    alvo = document.querySelector(`[data-resultados="${chave}"]`);
  filtros[chave] = { q: i.value, n: POR_PAGINA };
  if (alvo && listas[chave]) alvo.innerHTML = resultados(chave);
  else draw();
};
document.addEventListener("compositionstart", (e) => {
  if (e.target.closest?.("[data-filtro]")) compondo = true;
});
document.addEventListener("compositionend", (e) => {
  const i = e.target.closest?.("[data-filtro]");
  if (!i) return;
  compondo = false;
  buscar(i);
});
document.addEventListener("input", (e) => {
  const i = e.target.closest?.("[data-filtro]");
  if (i) buscar(i);
});
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (!f.dataset.form) return;
  e.preventDefault();
  work(f.querySelector("button"), () => submit(f));
});
// Enquanto a voz liga, o painel consulta a cada 2 s e só redesenha quando algo mudou. Não redesenha com
// diálogo aberto, numa tela com formulário ou com outra ação em curso.
setInterval(async () => {
  if (busy || compondo || document.hidden || !st.usuario?.demo || document.querySelector("dialog[open]")) return;
  const p = tab === "order" && st.pedidos?.find((x) => x.id === active);
  if (tab !== "inicio" && !(p && porVoz(p))) return;
  try {
    const marker = view,
      novo = await api();
    if (marker !== view || busy || JSON.stringify(novo) === JSON.stringify(st)) return;
    st = novo;
    draw();
  } catch {}
}, 2000);
// /painel?voz (link da tela de voz): entra direto na sala da voz.
// /painel?perfil=produtor|cooperativa (links da página inicial): entra direto na demonstração desse perfil.
const params = new URLSearchParams(location.search);
const entrarNaVoz = params.has("voz");
const perfil = ["produtor", "cooperativa"].includes(params.get("perfil")) ? params.get("perfil") : null;
if (entrarNaVoz || perfil) history.replaceState(null, "", "/painel");
// Já na demonstração com o outro perfil: troca, e o espaço de teste continua o mesmo. Conta real: não mexe.
const entrarNoPerfil = (s) =>
  s.usuario && !s.usuario.demo
    ? null
    : s.usuario?.demo && !s.usuario.voz
      ? s.usuario.papel === perfil
        ? null
        : api({ acao: "trocar" })
      : api({ acao: "demo", papel: perfil });
(perfil
  ? api().then(entrarNoPerfil).then(refresh)
  : entrarNaVoz
    ? api()
        .then((s) => (s.usuario?.voz ? null : api({ acao: "demo", voz: true, papel: "produtor" })))
        .then(refresh)
        .then(() => {
          // Com uma compra por voz em andamento, abre direto nela.
          const p = st.pedidos?.find(aberta);
          if (!p) return;
          active = p.id;
          tab = "order";
          draw();
        })
    : refresh()
).catch(() => {
  app.innerHTML =
    '<article class="card"><h1>Painel indisponível</h1><p>Não foi possível carregar sua sessão.</p><a href="/painel">Tentar novamente</a></article>';
});

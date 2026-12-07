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
  busy = false;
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
function login() {
  account.innerHTML = auth === "home" ? btn("Entrar", "login") : btn("Início", "home");
  if (auth !== "home")
    return `<article class="card login"><p class="kicker">Acesso ao painel</p><h1>${auth === "login" ? "Entre na sua conta" : "Ative seu convite"}</h1><p class="muted">${auth === "login" ? "Use o e-mail cadastrado pela cooperativa." : "Use o código entregue pela cooperativa e escolha uma senha."}</p>${auth === "login" ? form("entrar", field("E-mail", "email", 'autocomplete="username"', "", "email") + field("Senha", "senha", 'autocomplete="current-password" maxlength="128"', "", "password"), "Entrar") + btn("Tenho um convite", "activate", "link") : form("ativar", field("Código do convite", "codigo", 'autocomplete="off"') + field("Crie uma senha de 10 caracteres ou mais", "senha", 'minlength="10" maxlength="128" autocomplete="new-password"', "", "password"), "Ativar acesso")}</article>`;
  return `<div class="hero"><div class="eyebrow">Desenrola Agro · Compras rurais</div><h1>Seu próximo pedido começa no campo.</h1><p>Reúna fornecedores, compare o valor entregue e decida com quem comprar.</p><div class="bar">${btn("Entrar na minha conta", "login", "")}${btn("Ativar convite", "activate", "soft")}</div></div><div class="strip entry"><article class="card"><p class="kicker">Conheça a plataforma</p><h2>Escolha seu perfil de demonstração</h2><p>Explore um espaço de teste separado. Use apenas dados fictícios.</p><div class="choices">${btn("Sou produtor", "demoP", "")}${btn("Sou cooperativa", "demoC")}</div></article><article class="card"><p class="kicker">Assistente de voz</p><h2>Ouça uma negociação</h2><p>Peça uma cotação em português e acompanhe as propostas em uma sala compartilhada de teste.</p><a class="src" href="/voz">Abrir demonstração de voz</a></article></div>`;
}
const pTab = () => st.usuario.papel === "produtor";
const hero = (title, sub, action = "") =>
  `<div class="hero short"><div class="eyebrow">${pTab() ? "Área do produtor" : "Área da cooperativa"} · ${esc(st.usuario.org)}</div><h1>${title}</h1><p>${sub}</p>${action && '<div class="bar">' + action + "</div>"}</div>`;
const supply = () => st.contatos.filter((x) => x.tipo === "fornecedor");
function dashboard() {
  const prod = pTab(),
    p = st.pedidos,
    co = st.cooperados;
  return `<div class="strip"><article class="card"><p class="kicker">${prod ? "Minhas compras" : "Relacionamento"}</p><h2>${prod ? "Cotações recentes" : "Base de cooperados"}</h2>${prod ? (p.length ? p.map((x) => `<div class="row pair"><div><h3>${esc(x.produto)}</h3><small>${x.quant.toLocaleString("pt-BR")} L · ${esc(x.cidade)}/${esc(x.uf)} · até ${dt(x.prazo)}</small></div>${btn(x.aprovada ? "Ver aprovada" : "Abrir cotação", "abrir", "soft", `data-id="${x.id}"`)}</div>`).join("") : `<p class="empty">Você ainda não abriu uma cotação.</p>${st.usuario.demo ? btn("Carregar exemplo de diesel", "exemplo") : ""}`) : co.length ? co.map((c) => `<div class="row"><b>${esc(c.nome)}</b><small>${esc(c.email || "Espaço de demonstração")} · ${c.pedidos} cotação(ões)</small><span class="pill">${c.ativo ? "Acesso ativo" : "Convite pendente"}</span></div>`).join("") : '<p class="empty">Convide o primeiro cooperado para começar.</p>'}${invite ? `<p class="callout">Convite válido por 7 dias. Entregue diretamente ao cooperado. <b class="code">${esc(invite)}</b></p>` : ""}</article><article class="card"><p class="kicker">Visão geral</p><h2>${prod ? "Sua atividade" : "Adoção do serviço"}</h2><div class="stats">${prod ? `<div><b>${p.length}</b>Cotações</div><div><b>${p.filter((x) => x.aprovada).length}</b>Aprovadas</div>` : `<div><b>${co.length}</b>Cooperados</div><div><b>${co.reduce((a, c) => a + c.pedidos, 0)}</b>Cotações</div>`}</div>${prod ? '<p class="sep"><a class="src" href="/voz">Testar a negociação por voz</a><small> · Sala fictícia, separada deste histórico.</small></p>' : '<p class="sep muted">Cada produtor mantém suas propostas e seu teto de compra em uma área privada.</p>'}</article></div>`;
}
function contatos() {
  return `<article class="card"><p class="kicker">Minha base</p><h2>Clientes e fornecedores</h2><p>Guarde contatos próprios e adicione empresas encontradas na busca.</p>${detail("Cadastrar contato", form("contato", '<label>Tipo<select name="tipo"><option value="fornecedor">Fornecedor</option><option value="cliente">Cliente</option></select></label>' + field("Nome ou razão social", "nome", 'maxlength="100"') + '<div class="grid">' + city() + uf() + "</div>" + field("Telefone ou e-mail", "canal", 'maxlength="160"'), "Salvar contato"))}
 ${detail("Importar contatos de um CSV", form("importar", '<p>Use até 200 linhas em UTF-8 e o modelo abaixo. Duplicatas são ignoradas.</p><a class="src" href="/campo/modelo.csv" download>Baixar modelo CSV</a><label>Arquivo .csv<input required type="file" name="arquivo" accept=".csv,text/csv"></label>', "Importar base"))}
 ${st.contatos.map((c) => `<div class="row"><div class="pair"><b>${esc(c.nome)}</b><span class="pill">${esc(c.tipo)}</span></div><small>${esc(c.cidade)}/${esc(c.uf)} · ${esc(c.canal)}</small>${c.fonte ? `<a class="src" target="_blank" rel="noreferrer" href="${escUrl(c.fonte)}">Ver fonte</a>` : ""}</div>`).join("") || '<p class="empty">Nenhum contato cadastrado.</p>'}</article>`;
}
const searchFields = () =>
  field("Insumo", "produto", 'maxlength="70"', "Diesel S10") +
  '<div class="grid">' +
  field("Município", "cidade", 'maxlength="70"', "Sorriso") +
  uf() +
  "</div>";
function found() {
  if (!results) return "";
  return `<div class="inset"><b>Potenciais fornecedores</b><p>${esc(results.modo)}</p><small>Confirme estoque, entrega, autorização e condições com a empresa. Nenhuma ligação é feita aqui.</small>${results.lista.map((x, i) => `<div class="row"><h3>${esc(x.nome)}</h3><small>${esc(x.origem)} · ${esc(x.cidade)}/${esc(results.uf)}</small><div class="bar"><a class="src" href="${escUrl(x.fonte)}" rel="noreferrer" target="_blank">Conferir fonte</a>${btn("Salvar na base", "salvarLead", "soft", `data-id="${i}"`)}</div></div>`).join("") || "<p>Nenhuma empresa encontrada neste recorte. Tente outro município ou cadastre seu fornecedor.</p>"}</div>`;
}
const localSearch = () =>
  `<article class="card"><p class="kicker">Descoberta</p><h2>Encontrar fornecedores</h2>${form("busca", searchFields(), "Buscar empresas")}${found()}</article>`;
function newOrder() {
  return `<article class="card"><p class="kicker">Compras</p><h2>Nova cotação de diesel</h2><p>Ao salvar, o painel procura potenciais fornecedores na região.</p>${form("pedido", field("Produto", "produto", 'maxlength="70"', "Diesel S10") + '<div class="grid">' + field("Quantidade em litros", "quant", 'min="1" max="10000000" step="1"', "", "number") + field("Teto total com frete (R$)", "teto", 'min="0.01" step=".01"', "", "number") + city() + uf() + "</div>" + field("Receber até", "prazo", `min="${now()}"`, now(3), "date"), "Salvar e buscar fornecedores")}</article>`;
}
const eligible = (p, o) => o.total <= p.teto && o.entrega <= p.prazo;
function order() {
  const p = st.pedidos.find((x) => x.id === active);
  if (!p) return dashboard();
  const valid = p.ofertas.filter((o) => eligible(p, o)),
    best = valid[0],
    su = supply();
  return `<div class="strip"><article class="card"><p class="kicker">Cotação #${p.id}</p><h2>${esc(p.produto)}</h2><p>${p.quant.toLocaleString("pt-BR")} litros · ${esc(p.cidade)}/${esc(p.uf)}<br>Entrega até ${dt(p.prazo)} · Teto de ${money(p.teto)}</p><h3 class="sep">Propostas recebidas</h3>${p.ofertas.map((o) => `<div class="row"><div class="pair"><b>${esc(o.nome)}</b><b>${money(o.total)}</b></div><small>Com frete · ${dt(o.entrega)} · ${esc(o.pagamento)}</small><span class="pill ${eligible(p, o) ? "" : "warn"}">${p.aprovada === o.id ? "Aprovada pelo produtor" : !eligible(p, o) ? [o.total > p.teto ? "Acima do teto" : "", o.entrega > p.prazo ? "Fora do prazo" : ""].filter(Boolean).join(" e ") : o.id === best?.id ? "Menor total elegível" : "Elegível"}</span> ${!p.aprovada && eligible(p, o) ? btn("Aprovar proposta", "aprovar", "soft", `data-id="${o.id}"`) : ""}</div>`).join("") || '<p class="empty">Ainda não há propostas. Registre o total entregue pelo fornecedor.</p>'}
 ${p.aprovada ? '<p class="callout">Decisão registrada. Nenhum pagamento ou pedido externo foi enviado.</p>' : su.length ? detail("Registrar proposta recebida", form("oferta", '<label>Fornecedor<select name="contato">' + su.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join("") + "</select></label>" + field("Total com frete (R$)", "total", 'min=".01" step=".01"', "", "number") + field("Data de entrega", "entrega", "", p.prazo, "date") + field("Condição de pagamento", "pagamento", 'maxlength="100"'), "Salvar proposta")) : '<p class="callout">Salve um fornecedor na busca ou cadastre um contato para registrar sua proposta.</p>'}</article><article class="card"><p class="kicker">Fornecimento</p><h2>Empresas na região</h2>${btn("Buscar para esta cotação", "buscarPedido")}${found()}</article></div>`;
}
function draw() {
  view++;
  if (!st.usuario) {
    app.innerHTML = login();
    return;
  }
  const prod = pTab();
  account.innerHTML = `<div class="badgebar"><small>${st.usuario.demo ? "Demonstração" : "Minha conta"}</small>${st.usuario.demo ? btn("Trocar perfil", "trocar", "link") : ""}${btn("Sair", "sair", "link")}</div>`;
  const mainBtn = prod ? btn("Nova cotação", "nova", "") : btn("Convidar cooperado", "convidar", "");
  app.innerHTML =
    hero(
      prod ? "Minhas compras" : "Minha cooperativa",
      prod
        ? "Do pedido à melhor proposta entregue na fazenda."
        : "Acompanhe a adesão dos cooperados e organize sua base de contatos.",
      mainBtn,
    ) +
    `<nav class="tabs" aria-label="Navegação do painel">${[
      ["inicio", prod ? "Cotações" : "Cooperados"],
      ["contatos", "Contatos"],
      ["busca", "Buscar fornecedores"],
    ]
      .map(([k, l]) =>
        btn(
          l,
          "tab",
          "",
          `data-tab="${k}" ${tab === k || (k === "inicio" && ["nova", "order", "convite"].includes(tab)) ? 'aria-current="page"' : ""}`,
        ),
      )
      .join(
        "",
      )}</nav><div id="content">${tab === "inicio" ? dashboard() : tab === "contatos" ? contatos() : tab === "busca" ? localSearch() : tab === "nova" ? newOrder() : tab === "order" ? order() : `<article class="card"><h2>Convidar cooperado</h2><p>A ativação cria um acesso individual de produtor vinculado à sua cooperativa.</p>${form("cooperado", field("Nome do cooperado", "nome", 'maxlength="100"') + field("E-mail de acesso", "email", st.usuario.demo ? 'placeholder="nome@example.org"' : "", "", "email"), "Gerar convite")}</article>`}</div>`;
}
function reset() {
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
function csv(str) {
  str = str.replace(/^\uFEFF/, "");
  const delim = str.split(/\r?\n/, 1)[0].includes(";") ? ";" : ",";
  let rows = [],
    row = [],
    v = "",
    quoted = false;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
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
      rows.push(row);
      row = [];
      v = "";
    } else v += c;
  }
  if (quoted) throw Error("Confira as aspas do CSV.");
  row.push(v.trim());
  rows.push(row);
  rows = rows.filter((r) => r.some(Boolean));
  const keys = rows.shift() || [];
  if (keys.join(",") !== "tipo,nome,cidade,uf,canal" || rows.some((r) => r.length !== 5))
    throw Error("Confira o cabeçalho e as cinco colunas do modelo.");
  return rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]])));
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
    if (a === "importar" && v.arquivo.size > 90000)
      throw Error("Arquivo muito grande. Divida em lotes de até 200 contatos.");
    const itens = a === "contato" ? [v] : csv(await v.arquivo.text());
    const r = await api({ acao: "contatos", itens });
    await refresh();
    say(`${r.qtd} cadastro(s) incluído(s). ${itens.length - r.qtd} duplicata(s).`);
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
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (!f.dataset.form) return;
  e.preventDefault();
  work(f.querySelector("button"), () => submit(f));
});
refresh().catch(() => {
  app.innerHTML =
    '<article class="card"><h1>Painel indisponível</h1><p>Não foi possível carregar sua sessão.</p><a href="/campo/index.html">Tentar novamente</a></article>';
});

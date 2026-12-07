// Pior caso do painel (/painel), semeado num SQLite DE TESTE. Nunca rode com o banco da demo ou da VPS:
//
//   CAMPO_DB=/tmp/desenrola-pior-caso.sqlite node scripts/pior-caso/painel.mjs
//
// O caminho precisa ter "pior-caso" no nome, senão o script para. Cada estado é uma conta própria (org com demo=0:
// uma conta de verdade, que a limpeza das demonstrações não apaga). O que o painel valida (contatos, pedido,
// proposta, convite) entra pela mesma API do painel (portal/api.mjs handle), com os mesmos limites; o que vem da
// voz (pedido e propostas por voz, memória de preços) entra como portal/voz.mjs grava, sem limite de tamanho.
// Em desenvolvimento, /dev/painel mostra cada estado com o toggle (app/dev/painel e app/api/dev/painel).
import { all, chaveProduto, criarOrg, hash, hojeSP, one, password, run, token, tx } from "../../portal/store.mjs";
import { handle } from "../../portal/api.mjs";

export const ESTADOS = ["pior", "vazio", "um", "mil"];
export const PERFIS = ["produtor", "cooperativa"];
const DOMINIO = "pior-caso.example.com";
const email = (estado, perfil) => `${perfil}.${estado}@${DOMINIO}`;

export function confereBanco() {
  if (!/pior-caso/.test(process.env.CAMPO_DB ?? ""))
    throw new Error("Use um banco de teste: CAMPO_DB=/caminho/desenrola-pior-caso.sqlite (com «pior-caso» no nome).");
}

const dia = 864e5;
const data = (n) => hojeSP(new Date(Date.now() + n * dia));
const cent = (x) => Math.round(x * 100);

async function api(conta, body) {
  const s = token();
  run("INSERT INTO sessao VALUES(?,?,?)", hash(s), conta, Date.now() + dia);
  const r = await handle(
    new Request("http://local/api/campo", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: `campo=${s}` },
      body: JSON.stringify(body),
    }),
  );
  run("DELETE FROM sessao WHERE chave=?", hash(s));
  const j = await r.json();
  if (!r.ok) throw new Error(`${body.acao}: ${j.erro}`);
  return j;
}
/** Contatos em lotes de 200, como a importação de CSV manda. */
async function contatos(conta, itens) {
  for (let i = 0; i < itens.length; i += 200) await api(conta, { acao: "contatos", itens: itens.slice(i, i + 200) });
}

function novaOrg(nome, perfil, estado) {
  // criarOrg cria a conta da cooperativa; o produtor da org entra à parte, com e-mail e senha (conta real).
  const coop = criarOrg(nome, perfil === "cooperativa" ? email(estado, perfil) : null, password("pior-caso-123"));
  if (perfil === "cooperativa") return coop;
  const org = one("SELECT org FROM conta WHERE id=?", coop).org;
  return Number(
    run(
      "INSERT INTO conta(org,nome,email,senha,papel) VALUES(?,?,?,?,'produtor')",
      org,
      nome,
      email(estado, perfil),
      password("pior-caso-123"),
    ).lastInsertRowid,
  );
}

// ---------- os valores (plausíveis ou no limite da API: nome 100, cidade 70, canal 160, produto 70) ----------

const FORNECEDORES = [
  ["Comercial de Combustíveis e Lubrificantes Irmãos Bortolotto Ltda.", "São José do Rio Claro", "MT", "(66) 3386-1200 ramal 214 / WhatsApp (66) 99123-4567"],
  ["Posto JL", "Sorriso", "MT", "(66) 3544-0101"],
  ["Auto Posto e Conveniência Santo Antônio do Leverger Ltda. – ME", "Santo Antônio do Leverger", "MT", "financeiro.postosantoantonio.leverger@example.com"],
  ["Silva & Souza Agropecuária", "Vila Bela da Santíssima Trindade", "MT", "vendas+cotacoes-insumos@silvaesouza-agropecuaria.example.com"],
  ["J", "Sinop", "MT", "(66) 9 9988-7766"],
  ["Cooperativa Mista Agropecuária dos Produtores do Vale do Teles Pires – Comercial de Insumos", "Nossa Senhora do Livramento", "MT", "+55 65 3341-2200 ramal 3021 (falar com Valdecir, das 7h às 11h)"],
  ["Distribuidora Boa Vista", "Lucas do Rio Verde", "MT", "compras@example.org"],
  ["Ólafur Agronegócios", "Primavera do Leste", "MT", "(66) 3498-0000"],
  ["Revenda de Defensivos e Fertilizantes Cerrado Verde do Centro-Oeste Brasileiro", "Rio Verde", "GO", "(64) 3620-4455 ramal 12"],
  ["Agro Diesel Cerrado", "Campo Novo do Parecis", "MT", "atendimento@agrodieselcerrado.example.com"],
  ["Transportadora e Revendedora de Combustíveis Nova Mutum Ltda.", "Nova Mutum", "MT", "(65) 3308-7000"],
  ["Posto Ipê", "Ipiranga do Norte", "MT", "(66) 3543-1111"],
];
const FONTE = "https://example.com/empresas/mato-grosso/sao-jose-do-rio-claro/comercial-de-combustiveis-e-lubrificantes-irmaos-bortolotto?ref=busca&utm_source=diretorio";

const COOPERADOS = [
  "Agropecuária Irmãos Bortolotto & Filhos Ltda. – Fazenda Santa Luzia do Rio Claro (matriz e filial)",
  "Jô",
  "Maria José de Fátima Wiśniewski dos Santos Bortolotto",
  "João Batista de Oliveira Neto",
  "Silva & Souza Agropecuária",
  "Fazenda São José do Rio Claro",
  "Ana",
  "Sítio Nossa Senhora Aparecida do Livramento",
];
const EMAILS = [
  "financeiro.fazendasantaluzia.saojosedorioclaro@example.com",
  "jo@example.org",
  "mariajose.wisniewski.bortolotto+cooperativa@example.com",
  "joao.neto@example.org",
  "contato@silvaesouza.example.com",
  "fazenda.saojose@example.org",
  "a@example.org",
  "sitio.aparecida.livramento.administracao@example.com",
];
const ESTADOS_VOZ = ["AGUARDANDO_APROVACAO", null, "LIGANDO_A", "FECHADA", "CANCELADA", "OFERTAS_COLETADAS", "LIGANDO_B", "CRIADA"];

// Produto de 78 caracteres: a voz não limita (lib/tarefa.ts), o painel limita a 70.
const PRODUTO_VOZ = "Óleo diesel B S10 aditivado com 15% de biodiesel (B15), para frota e gerador";
const PRODUTO_PAINEL = "Fertilizante NPK 04-14-08 + 0,3% Zn + 0,1% B, granulado, big bag 1 t"; // 69
const FRASE =
  "O A sai por um milhão e duzentos e trinta e quatro mil quinhentos e sessenta e sete reais e oitenta e nove, com entrega no dia dezesseis. O B só entrega no dia vinte e um, depois do prazo. Fecho com o A?";

// ---------- gravações como as da voz (portal/voz.mjs) ----------

function contato(dono, [nome, cidade, uf, canal], fonte = "") {
  run(
    "INSERT INTO contato(dono,tipo,nome,cidade,uf,canal,fonte) VALUES(?,'fornecedor',?,?,?,?,?) ON CONFLICT(dono,tipo,nome,cidade,uf) DO NOTHING",
    dono,
    nome,
    cidade,
    uf,
    canal,
    fonte,
  );
  return one("SELECT id FROM contato WHERE dono=? AND tipo='fornecedor' AND nome=? AND cidade=? AND uf=?", dono, nome, cidade, uf).id;
}
function pedidoVoz(dono, { produto = PRODUTO_VOZ, quant = 180000, unidade = "litros", cidade = "São José do Rio Claro", prazo = data(10), teto = 1250000, estado, frase }) {
  const hist = ["CRIADA", "LIGANDO_A", "LIGANDO_B", "OFERTAS_COLETADAS", "AGUARDANDO_APROVACAO"];
  const fim = estado === "FECHADA" || estado === "CANCELADA" ? [...hist, estado] : hist.slice(0, hist.indexOf(estado) + 1);
  return Number(
    run(
      "INSERT INTO pedido(dono,produto,quant,unidade,cidade,uf,prazo,teto,criado,origem,estado,historico,frase) VALUES(?,?,?,?,?,'MT',?,?,?,'voz',?,?,?)",
      dono,
      produto,
      quant,
      unidade,
      cidade,
      prazo,
      cent(teto),
      Date.now(),
      estado,
      JSON.stringify(fim.map((e, i) => ({ estado: e, em: Date.now() - (fim.length - i) * 6e4 }))),
      frase ?? null,
    ).lastInsertRowid,
  );
}
function propostaVoz(pedido, contatoId, x) {
  return Number(
    run(
      "INSERT INTO oferta(pedido,contato,total,entrega,pagamento,unitario,frete,dentro_teto,status,marcas,motivo) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      pedido,
      contatoId,
      x.total === undefined ? null : cent(x.total),
      x.entrega ?? null,
      x.pagamento ?? null,
      x.unitario === undefined ? null : cent(x.unitario),
      x.frete ?? null,
      x.dentro_teto === undefined ? null : x.dentro_teto ? 1 : 0,
      x.status ?? null,
      x.marcas ?? null,
      x.motivo ?? null,
    ).lastInsertRowid,
  );
}
function precoPago(dono, fornecedor, produto, unidade, unitario, quant, diasAtras, exemplo = 0) {
  run(
    "INSERT INTO preco_pago(dono,fornecedor,produto,chave,unidade,unitario,quant,data,exemplo) VALUES(?,?,?,?,?,?,?,?,?)",
    dono,
    fornecedor,
    produto,
    chaveProduto(produto),
    unidade,
    cent(unitario),
    quant,
    data(-diasAtras),
    exemplo,
  );
}

// ---------- produtor ----------

async function produtorPior() {
  const p = novaOrg("Agropecuária Irmãos Bortolotto & Filhos – Fazenda Santa Luzia do Rio Claro", "produtor", "pior");
  await contatos(
    p,
    FORNECEDORES.map(([nome, cidade, uf, canal], i) => ({ nome, cidade, uf, canal, fonte: i === 0 ? FONTE : i === 3 ? "https://example.com/a" : "" })),
  );
  const id = (i) => one("SELECT id FROM contato WHERE dono=? AND nome=?", p, FORNECEDORES[i][0]).id;
  const [A, B] = [FORNECEDORES[0], FORNECEDORES[1]];
  // Memória de preços: vários produtos e unidades, quantidades grandes, um exemplo.
  precoPago(p, A[0], "diesel S10", "litros", 5.89, 180000, 40);
  precoPago(p, A[0], "diesel S10", "litros", 6.97, 150000, 102);
  precoPago(p, A[0], "Óleo lubrificante para motor diesel 15W-40 API CI-4", "baldes", 489.9, 120, 75);
  precoPago(p, B[0], "diesel S10", "litros", 5.95, 2000, 68, 1);
  precoPago(p, FORNECEDORES[8][0], PRODUTO_PAINEL, "toneladas", 3489.5, 1250, 200);
  precoPago(p, FORNECEDORES[8][0], "Glifosato 480 g/L SL", "litros", 24.9, 30000, 31);
  precoPago(p, FORNECEDORES[3][0], "Farelo de soja 46% de proteína", "sacos", 98, 12000, 15);

  // Cotações por voz, uma em cada estado. Ordem: id DESC, então a última criada aparece primeiro.
  const cancelada = pedidoVoz(p, { estado: "CANCELADA", produto: "diesel", quant: 2000 });
  propostaVoz(cancelada, contato(p, A), { status: "recusada", marcas: "sem_oferta", motivo: "não atendeu" });
  const fechada = pedidoVoz(p, { estado: "FECHADA" });
  const fA = propostaVoz(fechada, contato(p, A), { total: 1234567.89, entrega: data(9), pagamento: "boleto 30/60/90 dias com entrada de 20% no pix", unitario: 6.85, frete: "CIF até a sede, mas a balsa do Rio Teles Pires é cobrada à parte", dentro_teto: true, status: "encerrada", marcas: "recomendada" });
  propostaVoz(fechada, contato(p, B), { total: 1262400, entrega: data(14), pagamento: "pix", unitario: 7.01, frete: "por conta do fornecedor", dentro_teto: false, status: "encerrada", marcas: "fora_do_prazo,acima_do_teto", motivo: "entrega depois do prazo e acima do teto" });
  run("UPDATE pedido SET aprovada=? WHERE id=?", fA, fechada);
  pedidoVoz(p, { estado: "LIGANDO_A", produto: "Farelo de soja 46% de proteína, ensacado", quant: 12000, unidade: "sacos" });
  // A cotação aberta, esperando o "fecha": é a primeira da lista.
  const aberta = pedidoVoz(p, { estado: "AGUARDANDO_APROVACAO", frase: FRASE });
  propostaVoz(aberta, contato(p, A), { total: 1234567.89, entrega: data(9), pagamento: "boleto 30/60/90 dias com entrada de 20% no pix", unitario: 6.85, frete: "CIF até a sede, mas a balsa do Rio Teles Pires é cobrada à parte (R$ 1.567,89)", dentro_teto: true, status: "encerrada", marcas: "recomendada" });
  propostaVoz(aberta, contato(p, B), { total: 1262400, entrega: data(14), pagamento: "pix", unitario: 7.01, frete: "por conta do fornecedor", dentro_teto: false, status: "encerrada", marcas: "fora_do_prazo,acima_do_teto", motivo: "entrega depois do prazo e acima do teto" });

  // Cotações do painel: uma com 12 propostas, uma sem nenhuma. Pela API, com os limites dela.
  await api(p, { acao: "pedido", produto: "Diesel S10", quant: 2000, cidade: "Sorriso", uf: "MT", prazo: data(3), teto: 1500000 });
  const { id: muitas } = await api(p, { acao: "pedido", produto: PRODUTO_PAINEL, quant: 1250, unidade: "toneladas", cidade: "Vila Bela da Santíssima Trindade", uf: "MT", prazo: data(12), teto: 123456789 });
  const pagamentos = [
    "à vista no pix",
    "boleto 30/60/90 dias, entrada de 20% no pix e o resto no cartão BNDES, sujeito à análise de crédito", // 100
    "pix",
    "safra: pagamento em 15/04 com juros de 1,2% ao mês",
  ];
  for (let i = 0; i < FORNECEDORES.length; i++)
    await api(p, { acao: "oferta", id: muitas, contato: id(i), total: 118000000 + i * 1234567 + (i % 3) * 89, entrega: data(8 + (i % 7)), pagamento: pagamentos[i % pagamentos.length] });
  return p;
}

async function produtorUm() {
  const p = novaOrg("Sítio Boa Esperança", "produtor", "um");
  await contatos(p, [{ nome: "Distribuidora Boa Vista", cidade: "Sorriso", uf: "MT", canal: "(66) 3544-0101" }]);
  const c = one("SELECT id FROM contato WHERE dono=?", p).id;
  const { id } = await api(p, { acao: "pedido", produto: "Diesel S10", quant: 1, cidade: "Sorriso", uf: "MT", prazo: data(3), teto: 800 });
  await api(p, { acao: "oferta", id, contato: c, total: 789, entrega: data(2), pagamento: "pix" });
  precoPago(p, "Distribuidora Boa Vista", "diesel S10", "litros", 7.1, 1, 30);
  return p;
}

async function produtorMil() {
  const p = novaOrg("Grupo Agrícola Mil Fornecedores", "produtor", "mil");
  const cidades = ["São José do Rio Claro", "Santo Antônio do Leverger", "Sorriso", "Vila Bela da Santíssima Trindade", "Nova Mutum"];
  await contatos(
    p,
    Array.from({ length: 1000 }, (_, i) => ({
      nome: `${FORNECEDORES[i % FORNECEDORES.length][0].slice(0, 80)} ${String(i + 1).padStart(4, "0")}`,
      cidade: cidades[i % cidades.length],
      uf: "MT",
      canal: i % 2 ? `(66) 3544-${String(1000 + i).slice(-4)} ramal ${i}` : `compras.filial${i}@example.com`,
    })),
  );
  const ids = all("SELECT id FROM contato WHERE dono=? ORDER BY id", p).map((x) => x.id);
  for (let i = 0; i < 200; i++)
    await api(p, { acao: "pedido", produto: i % 2 ? "Diesel S10" : PRODUTO_PAINEL, quant: 1000 + i * 37, cidade: cidades[i % 5], uf: "MT", prazo: data(1 + (i % 20)), teto: 2000000 + i * 1000 });
  const ultima = one("SELECT max(id) AS id FROM pedido WHERE dono=?", p).id;
  for (let i = 0; i < 60; i++)
    await api(p, { acao: "oferta", id: ultima, contato: ids[i], total: 1900000 + i * 4321, entrega: data(1 + (i % 25)), pagamento: "pix" });
  tx(() => {
    for (let i = 0; i < 300; i++) precoPago(p, `${FORNECEDORES[i % 12][0].slice(0, 80)} ${String((i % 40) + 1).padStart(4, "0")}`, "diesel S10", "litros", 5.5 + (i % 30) / 10, 1000 + i, 1 + i);
  });
  return p;
}

// ---------- cooperativa ----------

function cooperadoVoz(coop, nome, mail, estado, ativo) {
  const org = one("SELECT org FROM conta WHERE id=?", coop).org;
  const c = Number(
    run("INSERT INTO conta(org,nome,email,senha,papel,convite,vence) VALUES(?,?,?,?,'produtor',?,?)", org, nome, mail, ativo ? password("pior-caso-123") : null, ativo ? null : hash(token()), ativo ? null : Date.now() + 7 * dia).lastInsertRowid,
  );
  if (estado) {
    const ped = pedidoVoz(c, { estado, frase: estado === "AGUARDANDO_APROVACAO" ? FRASE : undefined });
    if (estado === "FECHADA") {
      const o = propostaVoz(ped, contato(c, FORNECEDORES[0]), { total: 1234567.89, entrega: data(9), pagamento: "pix", unitario: 6.85, frete: "CIF", dentro_teto: true, status: "encerrada", marcas: "recomendada" });
      run("UPDATE pedido SET aprovada=? WHERE id=?", o, ped);
    }
  }
  return c;
}

async function cooperativaPior() {
  const coop = novaOrg("Cooperativa Agroindustrial dos Produtores Rurais do Vale do Rio Claro e Região – Coopervale", "cooperativa", "pior");
  COOPERADOS.forEach((nome, i) => cooperadoVoz(coop, nome, EMAILS[i], ESTADOS_VOZ[i], i % 3 !== 2));
  // Um cooperado com várias cotações do painel (sem voz): a contagem e a última sem selo.
  const varios = one("SELECT id FROM conta WHERE email=?", EMAILS[3]).id;
  for (let i = 0; i < 12; i++)
    await api(varios, { acao: "pedido", produto: "Diesel S10", quant: 2000, cidade: "Sorriso", uf: "MT", prazo: data(5), teto: 1500000 });
  await contatos(
    coop,
    [
      ...COOPERADOS.slice(0, 6).map((nome, i) => ({ nome: nome.slice(0, 100), cidade: FORNECEDORES[i][1], uf: "MT", canal: EMAILS[i] })),
      { nome: "Fazenda Três Irmãos", cidade: "Santo Antônio do Leverger", uf: "MT", canal: "(65) 3341-2200 ramal 3021 / (65) 9 9988-7766 WhatsApp do gerente, Seu Valdecir" },
      { nome: "Granja Ki-Frango", cidade: "Nossa Senhora do Livramento", uf: "MT", canal: "a@b.example" },
    ],
  );
  return coop;
}
async function cooperativaUm() {
  const coop = novaOrg("Coopagril", "cooperativa", "um");
  const c = cooperadoVoz(coop, "Jô", "jo.coopagril@example.org", null, true);
  await api(c, { acao: "pedido", produto: "Diesel S10", quant: 2000, cidade: "Sorriso", uf: "MT", prazo: data(5), teto: 1500000 });
  await contatos(coop, [{ nome: "Jô", cidade: "Sorriso", uf: "MT", canal: "jo@example.org" }]);
  return coop;
}
async function cooperativaMil() {
  const coop = novaOrg("Cooperativa dos Mil Cooperados", "cooperativa", "mil");
  // Convites pela API, um a um (é o único caminho para criar cooperado: o CSV importa clientes, não cooperados).
  for (let i = 0; i < 1000; i++)
    await api(coop, { acao: "cooperado", nome: `${COOPERADOS[i % COOPERADOS.length].slice(0, 90)} ${i + 1}`, email: `cooperado${i + 1}.${EMAILS[i % EMAILS.length]}` });
  // Metade ativa, um quarto com cotação por voz.
  const org = one("SELECT org FROM conta WHERE id=?", coop).org;
  const membros = all("SELECT id FROM conta WHERE org=? AND papel='produtor' ORDER BY id", org).map((x) => x.id);
  tx(() => {
    membros.forEach((m, i) => {
      if (i % 2) run("UPDATE conta SET senha='x:00',convite=NULL,vence=NULL WHERE id=?", m);
      if (i % 4 === 1) pedidoVoz(m, { estado: ESTADOS_VOZ[i % ESTADOS_VOZ.length] ?? "CRIADA" });
    });
  });
  const cidades = ["São José do Rio Claro", "Santo Antônio do Leverger", "Vila Bela da Santíssima Trindade", "Sorriso"];
  await contatos(
    coop,
    Array.from({ length: 1000 }, (_, i) => ({ nome: `${COOPERADOS[i % 8].slice(0, 90)} ${i + 1}`, cidade: cidades[i % 4], uf: "MT", canal: i % 2 ? `(65) 3341-${String(2000 + i).slice(-4)} ramal ${i % 300}` : `cliente${i + 1}@example.com` })),
  );
  return coop;
}
async function cooperativaVazio() {
  return novaOrg("Coopernova", "cooperativa", "vazio");
}
async function produtorVazio() {
  return novaOrg("Fazenda Nova", "produtor", "vazio");
}

const SEMENTES = {
  "produtor-pior": produtorPior,
  "produtor-vazio": produtorVazio,
  "produtor-um": produtorUm,
  "produtor-mil": produtorMil,
  "cooperativa-pior": cooperativaPior,
  "cooperativa-vazio": cooperativaVazio,
  "cooperativa-um": cooperativaUm,
  "cooperativa-mil": cooperativaMil,
};

/** A conta do estado (semeia na primeira vez) e um token de sessão novo para ela. */
export async function entrar(estado, perfil) {
  confereBanco();
  if (!ESTADOS.includes(estado) || !PERFIS.includes(perfil)) throw new Error(`Estado desconhecido: ${perfil}-${estado}`);
  const conta = one("SELECT id FROM conta WHERE email=?", email(estado, perfil))?.id ?? (await SEMENTES[`${perfil}-${estado}`]());
  const s = token();
  run("INSERT INTO sessao VALUES(?,?,?)", hash(s), conta, Date.now() + dia);
  return s;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  confereBanco();
  for (const perfil of PERFIS) for (const estado of ESTADOS) await entrar(estado, perfil);
  console.log(`Pior caso semeado em ${process.env.CAMPO_DB}. Abra /dev/painel com o servidor de desenvolvimento.`);
}

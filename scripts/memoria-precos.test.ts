// Memória de preços, sem LLM e sem gastar crédito: o histórico gravado ao fechar, o argumento do código
// ("da última vez o senhor fez…") e o painel com a última compra.
// Uso: npx --yes tsx --test scripts/memoria-precos.test.ts
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { aprovarOferta, avancar, iniciarLigacoes, ligarPara, pedidoDaTarefa, produtorAtendeu, resetarCompra } from "../lib/compra";
import {
  contextoNegociador,
  finalizar,
  formasDoTeto,
  ligacao,
  novaLigacao,
  PROMPT_NEGOCIADOR,
  registrarOferta,
  type Ligacao,
  type UltimaCompra,
} from "../lib/negociacao";
import { aplicarCriarTarefa, resetar } from "../lib/tarefa";
import { POST as zerarDemo } from "../app/api/tarefa/route";
import { handle } from "../portal/api.mjs";
import { db, fechar } from "../portal/store.mjs";
import { contaVoz } from "../portal/voz.mjs";

process.env.CAMPO_DB = join(mkdtempSync(join(tmpdir(), "desenrola-precos-")), "campo.sqlite");

// Segunda, 07/12/2026. O exemplo do A fica 40 dias antes: 28/10.
const HOJE = new Date("2026-12-07T15:00:00Z").getTime();
const hoje = (t: TestContext) => t.mock.timers.enable({ apis: ["Date"], now: HOJE });
const LEMBRANCA = "Da última vez o senhor fez cinco e oitenta e nove o litro, em outubro. Consegue chegar perto disso?";

function disse(l: Ligacao, fala: string) {
  l.ultima_fala_fornecedor = fala;
  l.falas_fornecedor += ` ${fala}`;
}
/** Uma ligação avulsa (tarefa de exemplo: 2000 litros, teto R$ 15.000, meta R$ 6,75) com o histórico dado. */
function ligar(ultima?: UltimaCompra): Ligacao {
  resetar();
  return novaLigacao("a", "em_andamento", ultima ? () => ultima : undefined);
}
const A_589: UltimaCompra = { unitario: 5.89, data: "2026-10-28" };
/** O fornecedor fala um preço e o modelo registra: devolve o que o código fala. */
function preco(l: Ligacao, fala: string, valor: number) {
  disse(l, fala);
  return registrarOferta(l, { preco_unitario: valor }) as { acao: string; fala: string };
}

test("o fornecedor pede mais do que da última vez: o código lembra o preço, com o mês", (t) => {
  hoje(t);
  const l = ligar(A_589);
  const r = preco(l, "Faço a seis e dez o litro.", 6.1);
  assert.equal(r.acao, "ultima_compra");
  assert.equal(r.fala, `Seis reais e dez o litro, anotado. ${LEMBRANCA}`);
  assert.equal(l.taticas, 1, "a lembrança conta como uma das duas táticas");
});

test("oferta abaixo (ou igual) do último preço: não lembra, segue com a tática de volume", (t) => {
  hoje(t);
  for (const [fala, valor] of [["Cinco e oitenta o litro.", 5.8], ["Cinco e oitenta e nove o litro.", 5.89]] as const) {
    const l = ligar(A_589);
    const r = preco(l, fala, valor);
    assert.equal(r.acao, "tatica_1");
    assert.match(r.fala, /Pra esse volume/);
    assert.doesNotMatch(r.fala, /última vez/);
  }
});

test("a lembrança sai uma vez só; a 2ª tática é a de volume, e o limite de duas continua", (t) => {
  hoje(t);
  const l = ligar(A_589);
  const falas = [
    preco(l, "Sete e vinte o litro.", 7.2),
    preco(l, "Tá, faço sete o litro.", 7.0), // ainda acima da meta e do último preço
    preco(l, "Seis e noventa o litro.", 6.9),
  ];
  assert.deepEqual(
    falas.map((f) => f.acao),
    ["ultima_compra", "tatica_2", "pergunta_prazo_entrega"],
  );
  assert.match(falas[1].fala, /Pra esse volume o senhor não melhora/);
  assert.equal(falas.filter((f) => f.fala.includes("última vez")).length, 1);
});

test("se ele já disse que não baixa, a lembrança não sai", (t) => {
  hoje(t);
  const l = ligar(A_589);
  const r = preco(l, "Seis e dez o litro, não baixa, é o meu melhor.", 6.1);
  assert.equal(r.acao, "pergunta_prazo_entrega");
  assert.equal(l.usou_ultima_compra, false);
});

test("fornecedor sem histórico: a negociação segue igual a antes", () => {
  const l = ligar();
  assert.doesNotMatch(contextoNegociador(l), /ÚLTIMA COMPRA/);
  const r = preco(l, "Seis e vinte o litro.", 6.2);
  assert.equal(r.acao, "tatica_1");
  assert.match(r.fala, /É um pedido de dois mil litros/);
});

test("o contexto sabe que há última compra, mas sem o valor nem a data, e nunca o teto", () => {
  const l = ligar(A_589);
  const contexto = PROMPT_NEGOCIADOR + contextoNegociador(l);
  assert.match(contexto, /ÚLTIMA COMPRA: o sistema sabe quanto o produtor pagou/);
  assert.match(contexto, /Nunca diga valor de compra anterior/);
  // Quem fala o preço antigo é o código: o modelo não recebe o número para citar.
  for (const forma of ["5,89", "5.89", "cinco e oitenta e nove", "28/10"]) assert.ok(!contexto.toLowerCase().includes(forma), forma);
  for (const forma of formasDoTeto(l)) assert.ok(!contexto.toLowerCase().includes(forma), forma);
  preco(l, "Seis e dez o litro.", 6.1);
  assert.match(contextoNegociador(l), /já lembrou o fornecedor disso: não repita/);
});

test("último preço igual ao teto por litro (R$ 7,50): não entra nem no contexto nem na fala", (t) => {
  hoje(t);
  const l = ligar({ unitario: 7.5, data: "2026-10-28" });
  assert.equal(l.ultima_compra, undefined);
  assert.doesNotMatch(contextoNegociador(l), /ÚLTIMA COMPRA|7,50/);
  const r = preco(l, "Sete e oitenta o litro.", 7.8);
  assert.equal(r.acao, "tatica_1");
});

test("último preço perto do teto, acima dele ou igual à meta: a lembrança não sai", (t) => {
  hoje(t);
  // Teto R$ 7,50 por litro, meta R$ 6,75. R$ 7,10 é o caso dos ensaios na VPS.
  for (const [antigo, fala, valor] of [
    [6.75, "Sete reais o litro.", 7.0],
    [7.1, "Sete e vinte o litro.", 7.2],
    [7.49, "Sete e sessenta o litro.", 7.6],
    [8.0, "Oito e vinte o litro.", 8.2],
  ] as const) {
    const l = ligar({ unitario: antigo, data: "2026-10-28" });
    assert.equal(l.ultima_compra, undefined, `R$ ${antigo}`);
    assert.doesNotMatch(contextoNegociador(l), /ÚLTIMA COMPRA/);
    const r = preco(l, fala, valor);
    assert.equal(r.acao, "tatica_1", `R$ ${antigo}`);
    assert.doesNotMatch(r.fala, /última vez/);
  }
});

test("o histórico de exemplo é criado só com o produtor da demo sem histórico, marcado como exemplo", (t) => {
  hoje(t);
  const dono = contaVoz();
  contaVoz(); // de novo: não duplica
  const linhas = db().prepare("SELECT fornecedor,produto,unitario,data,exemplo FROM preco_pago ORDER BY id").all();
  assert.deepEqual(linhas.map((x) => ({ ...x })), [
    { fornecedor: "Distribuidora Boa Vista", produto: "diesel S10", unitario: 589, data: "2026-10-28", exemplo: 1 },
    { fornecedor: "Distribuidora Boa Vista", produto: "diesel S10", unitario: 597, data: "2026-08-27", exemplo: 1 },
    { fornecedor: "Agro Diesel Cerrado", produto: "diesel S10", unitario: 595, data: "2026-09-30", exemplo: 1 },
  ]);
  assert.ok(dono > 0);
});

test("a ligação da compra acha o histórico do fornecedor certo, com \"combustível\" valendo diesel S10", (t) => {
  hoje(t);
  resetar(); // sem tarefa: o pedido de exemplo é "combustível"
  assert.deepEqual(ligarPara("a", "em_andamento").ultima_compra, { unitario: 5.89, data: "2026-10-28", exemplo: true });
  assert.equal(ligarPara("b", "em_andamento").ultima_compra?.unitario, 5.95);
  aplicarCriarTarefa({ produto: "adubo", quantidade: 30, unidade: "toneladas", prazo_entrega: "até quinta", teto_total: 90000 });
  assert.equal(ligarPara("a", "em_andamento").ultima_compra, undefined, "outro produto: sem histórico");
});

test("fechar a compra grava o preço pago; o painel mostra a última compra anterior e a lista", async (t) => {
  hoje(t);
  resetar();
  resetarCompra();
  assert.equal(aplicarCriarTarefa({ produto: "diesel S10", quantidade: 2000, prazo_entrega: "até quinta", teto_total: 15000 }).ok, true);
  const id = pedidoDaTarefa()!;
  assert.equal(iniciarLigacoes().ok, true);
  const a = ligacao("a")!;
  a.status = "em_andamento";
  assert.equal(a.ultima_compra?.unitario, 5.89);
  disse(a, "Faço a seis e dez o litro, entrego na quarta, pode contar. Frete por minha conta, pix à vista.");
  registrarOferta(a, { preco_unitario: 6.1, prazo_entrega: "quarta", frete: "por minha conta", frete_valor: 0, pagamento: "pix à vista" });
  finalizar(a, "oferta coletada");
  avancar();
  const b = ligacao("b")!;
  b.status = "em_andamento";
  disse(b, "Ih, diesel tô sem.");
  b.indisponivel = { motivo: "sem estoque" };
  finalizar(b, "sem estoque");
  avancar();
  produtorAtendeu();
  assert.equal(aprovarOferta("a").ok, true);

  const gravado = { ...db().prepare("SELECT * FROM preco_pago WHERE pedido=?").get(id) };
  assert.deepEqual(
    { ...gravado, id: undefined, dono: undefined },
    { id: undefined, dono: undefined, fornecedor: "Distribuidora Boa Vista", produto: "diesel S10", chave: "diesel", unidade: "litros", unitario: 610, quant: 2000, data: "2026-12-07", pedido: id, exemplo: 0 },
  );
  assert.equal(gravado.dono, contaVoz());

  // A próxima ligação para o A lembra os R$ 6,10 de hoje, não os R$ 5,89 do exemplo.
  resetar();
  assert.equal(ligarPara("a", "em_andamento").ultima_compra?.unitario, 6.1);

  // Painel: a proposta do A nesta cotação compara com a compra ANTERIOR (5,89), não com ela mesma.
  const login = await handle(
    new Request("http://local/api/campo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: "demo", voz: true, papel: "produtor" }) }),
  );
  const cookie = login.headers.get("set-cookie")!.split(";")[0];
  const st = await (await handle(new Request("http://local/api/campo", { headers: { cookie } }))).json();
  const p = st.pedidos.find((x: { id: number }) => x.id === id);
  assert.deepEqual(p.ofertas[0].ultima, { unitario: 589, quant: 2000, data: "2026-10-28", exemplo: 1 });
  assert.equal(p.ofertas[1].ultima?.unitario, 595);
  assert.equal(st.precos.length, 4);
  assert.deepEqual({ ...st.precos[0] }, { fornecedor: "Agro Diesel Cerrado", produto: "diesel S10", unidade: "litros", unitario: 595, quant: 2000, data: "2026-09-30", exemplo: 1 });
  assert.equal(st.precos[1].unitario, 610, "o mais recente do A primeiro");
  assert.equal(JSON.stringify(st.precos).includes("1500000"), false, "o teto não vai na lista");
});

test("zerar a demo (POST /api/tarefa) volta o histórico ao exemplo: o ensaio seguinte lembra os R$ 5,89", async (t) => {
  hoje(t);
  const dono = contaVoz();
  // O teste anterior fechou com o A a R$ 6,10: a memória agora lembra o ensaio, não o exemplo.
  assert.equal(db().prepare("SELECT count(*) AS n FROM preco_pago WHERE dono=? AND exemplo=0").get(dono)!.n, 1);
  // Outro produtor (fora da demo) com histórico próprio: zerar a demo não mexe nele.
  db().exec("INSERT INTO org(nome,demo,criada) VALUES('Outra',0,0)");
  const org = db().prepare("SELECT max(id) AS id FROM org").get()!.id;
  const outro = Number(db().prepare("INSERT INTO conta(org,nome,papel) VALUES(?,'Fazenda X','produtor')").run(org).lastInsertRowid);
  db().prepare("INSERT INTO preco_pago(dono,fornecedor,produto,chave,unidade,unitario,quant,data) VALUES(?,'Posto','diesel','diesel','litros',600,1000,'2026-11-01')").run(outro);

  const r = await zerarDemo();
  assert.equal(r.status, 200);
  const linhas = db().prepare("SELECT fornecedor,unitario,data,exemplo FROM preco_pago WHERE dono=? ORDER BY id").all(dono);
  assert.deepEqual(linhas.map((x) => ({ ...x })), [
    { fornecedor: "Distribuidora Boa Vista", unitario: 589, data: "2026-10-28", exemplo: 1 },
    { fornecedor: "Distribuidora Boa Vista", unitario: 597, data: "2026-08-27", exemplo: 1 },
    { fornecedor: "Agro Diesel Cerrado", unitario: 595, data: "2026-09-30", exemplo: 1 },
  ]);
  assert.equal(db().prepare("SELECT count(*) AS n FROM preco_pago WHERE dono=?").get(outro)!.n, 1, "o outro produtor fica igual");
  assert.equal(db().prepare("SELECT count(*) AS n FROM pedido WHERE origem='voz' AND estado='FECHADA'").get()!.n, 1, "a cotação fechada continua no painel");

  const l = ligarPara("a", "em_andamento");
  assert.equal(l.ultima_compra?.unitario, 5.89);
  disse(l, "Faço a seis e dez o litro.");
  assert.equal((registrarOferta(l, { preco_unitario: 6.1 }) as { acao: string }).acao, "ultima_compra");

  await zerarDemo(); // de novo: continua só o exemplo
  assert.equal(db().prepare("SELECT count(*) AS n FROM preco_pago WHERE dono=?").get(dono)!.n, 3);
});

test("banco que já tinha compras fechadas por voz (a VPS): elas viram o histórico, sem exemplo", () => {
  const atual = process.env.CAMPO_DB;
  fechar();
  process.env.CAMPO_DB = join(mkdtempSync(join(tmpdir(), "desenrola-precos-antigo-")), "campo.sqlite");
  try {
    // O banco do PR #25: pedido e oferta de voz, sem a tabela da memória de preços.
    db().exec(`
      DROP TABLE preco_pago;
      INSERT INTO org VALUES(1,'Cooperativa Horizonte',2,0);
      INSERT INTO conta(id,org,nome,papel) VALUES(1,1,'Fazenda Ipê','produtor');
      INSERT INTO contato VALUES(1,1,'fornecedor','Distribuidora Boa Vista','Sorriso','MT','tel','');
      INSERT INTO pedido(id,dono,produto,quant,unidade,cidade,uf,prazo,teto,criado,origem,estado,historico,aprovada)
        VALUES(1,1,'diesel S10',2000,'litros','Sorriso','MT','2026-11-26',1500000,0,'voz','FECHADA','[{"estado":"FECHADA","em":1764000000000}]',1);
      INSERT INTO oferta(id,pedido,contato,total,entrega,pagamento,unitario) VALUES(1,1,1,1420000,'2026-11-25','pix',710);
    `);
    fechar();
    const linhas = db().prepare("SELECT fornecedor,unitario,quant,data,pedido,exemplo FROM preco_pago").all();
    assert.deepEqual(linhas.map((x) => ({ ...x })), [
      { fornecedor: "Distribuidora Boa Vista", unitario: 710, quant: 2000, data: "2025-11-24", pedido: 1, exemplo: 0 },
    ]);
    contaVoz();
    assert.equal(db().prepare("SELECT count(*) AS n FROM preco_pago").get()!.n, 1, "com histórico de verdade, não cria exemplo");
  } finally {
    fechar();
    process.env.CAMPO_DB = atual;
  }
});

// A compra por voz vira a cotação do painel (SQLite), sem LLM e sem gastar crédito.
// Uso: npx --yes tsx --test scripts/voz-painel.test.ts
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { aprovarOferta, avancar, compra, iniciarLigacoes, pedidoDaTarefa, produtorAtendeu, resetarCompra, visaoCompra } from "../lib/compra";
import { finalizar, ligacao, registrarOferta, type Ligacao } from "../lib/negociacao";
import { aplicarCriarTarefa, resetar } from "../lib/tarefa";
import { handle } from "../portal/api.mjs";
import { db, fechar } from "../portal/store.mjs";
import { ate, contaVoz, LIMITE_VOZ } from "../portal/voz.mjs";

// O banco é aberto na 1ª consulta: daqui em diante tudo grava num arquivo temporário.
process.env.CAMPO_DB = join(mkdtempSync(join(tmpdir(), "desenrola-voz-")), "campo.sqlite");

// Sábado, 21/11/2026: "até quinta" = 26/11, "quarta" = 25/11, "sexta" = 27/11.
const HOJE = new Date("2026-11-21T12:00:00Z").getTime();
const hoje = (t: TestContext) => t.mock.timers.enable({ apis: ["Date"], now: HOJE });

type Linha = Record<string, unknown>;
const pedido = (id: number) => db().prepare("SELECT * FROM pedido WHERE id=?").get(id) as Linha;
const ofertas = (id: number) =>
  db().prepare("SELECT o.*,c.nome FROM oferta o JOIN contato c ON c.id=o.contato WHERE o.pedido=? ORDER BY o.id").all(id) as Linha[];

function disse(l: Ligacao, fala: string) {
  l.ultima_fala_fornecedor = fala;
  l.falas_fornecedor += ` ${fala}`;
}

/** O pedido falado completo, como o agente do produtor anotaria. */
function pedirPorVoz(teto = 15000) {
  resetar();
  resetarCompra();
  const r = aplicarCriarTarefa({ produto: "diesel S10", quantidade: 2000, prazo_entrega: "até quinta", teto_total: teto });
  assert.equal(r.ok, true);
  return pedidoDaTarefa()!;
}

/** A atende e fecha 14.200 na quarta; B dá 13.000, mas só na sexta. */
function ligarParaAeB(jaTocando = false) {
  if (!jaTocando) assert.equal(iniciarLigacoes().ok, true);
  const a = ligacao("a")!;
  a.status = "em_andamento";
  disse(a, "Faço a sete e dez o litro, entrego na quarta, pode contar. Frete por minha conta, pix à vista.");
  registrarOferta(a, { preco_unitario: 7.1, prazo_entrega: "quarta", frete: "por minha conta", frete_valor: 0, pagamento: "pix à vista" });
  finalizar(a, "oferta coletada");
  avancar();
  const b = ligacao("b")!;
  b.status = "em_andamento";
  disse(b, "Seis e cinquenta o litro, entrego na sexta, pode contar. Frete por minha conta, boleto 28 dias.");
  registrarOferta(b, { preco_unitario: 6.5, prazo_entrega: "sexta", frete: "por minha conta", frete_valor: 0, pagamento: "boleto 28 dias" });
  finalizar(b, "oferta coletada");
  avancar();
}

/** Restart: fecha o banco e esquece tudo o que estava em memória. */
function reiniciar() {
  fechar();
  const g = globalThis as Record<string, unknown>;
  delete g.__compra;
  delete g.__ligacoes;
  delete g.__atual;
  delete g.__tarefa;
}

/** Uma sessão do painel na sala da voz, e as chamadas à API do painel com ela. */
async function painel(papel: "produtor" | "cooperativa" = "produtor") {
  const r = await handle(
    new Request("http://local/api/campo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acao: "demo", voz: true, papel }),
    }),
  );
  const cookie = r.headers.get("set-cookie")!.split(";")[0];
  return async (body?: object) => {
    const x = await handle(
      new Request(
        "http://local/api/campo",
        body
          ? { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify(body) }
          : { headers: { cookie } },
      ),
    );
    return { status: x.status, corpo: await x.json() };
  };
}

test("a tarefa de voz completa vira um pedido do produtor fixo; corrigir muda o mesmo pedido", (t) => {
  hoje(t);
  const id = pedirPorVoz();
  const p = pedido(id);
  assert.equal(p.origem, "voz");
  assert.equal(p.estado, "CRIADA");
  assert.equal(p.dono, contaVoz("produtor"));
  assert.equal(p.produto, "diesel S10");
  assert.equal(p.quant, 2000);
  assert.equal(p.unidade, "litros");
  assert.equal(p.prazo, "2026-11-26");
  assert.equal(p.teto, 1_500_000, "teto em centavos, como no painel");

  assert.equal(aplicarCriarTarefa({ teto_total: 14800 }).ok, true);
  assert.equal(pedidoDaTarefa(), id, "a correção não abre outro pedido");
  assert.equal(pedido(id).teto, 1_480_000);
});

test("o que a voz grava no painel respeita os limites do painel, cortado na palavra", (t) => {
  hoje(t);
  resetar();
  resetarCompra();
  const longo = "Óleo diesel B S10 aditivado com 15% de biodiesel (B15), para frota e gerador"; // 78 caracteres
  assert.equal(aplicarCriarTarefa({ produto: longo, quantidade: 180000, prazo_entrega: "até quinta", teto_total: 1250000 }).ok, true);
  const p = pedido(pedidoDaTarefa()!);
  assert.equal(p.produto, "Óleo diesel B S10 aditivado com 15% de biodiesel (B15), para frota e…");
  assert.ok(String(p.produto).length <= LIMITE_VOZ.produto);
  assert.equal(ate("pix à vista", LIMITE_VOZ.pagamento), "pix à vista", "texto curto passa igual");
  assert.equal(ate(undefined, 10), null);
});

test("produto longo cortado no painel: a próxima ligação ainda lembra o preço que ele fechou", (t) => {
  hoje(t);
  const longo = "Fertilizante NPK 04-14-08 granulado com micronutrientes, em big bag de uma tonelada"; // 84, não é diesel
  const pedir = () => {
    resetar();
    resetarCompra();
    assert.equal(aplicarCriarTarefa({ produto: longo, quantidade: 2000, unidade: "litros", prazo_entrega: "até quinta", teto_total: 20000 }).ok, true);
  };
  pedir();
  ligarParaAeB();
  produtorAtendeu();
  assert.equal(aprovarOferta("a").ok, true);
  pedir();
  assert.equal(iniciarLigacoes().ok, true);
  assert.equal(ligacao("a")!.ultima_compra?.unitario, 7.1);
});

test("cada registrar_oferta entra como proposta do pedido, com a marca de dentro ou acima do teto", (t) => {
  hoje(t);
  const id = pedirPorVoz(14000);
  iniciarLigacoes();
  assert.equal(pedido(id).estado, "LIGANDO_A");
  assert.equal(ofertas(id)[0].status, "tocando", "o celular de A tocando já aparece no painel");

  const a = ligacao("a")!;
  a.status = "em_andamento";
  disse(a, "Faço a sete e trinta o litro.");
  registrarOferta(a, { preco_unitario: 7.3 });
  avancar(); // fim do turno do negociador
  let o = ofertas(id)[0];
  assert.equal(o.nome, "Distribuidora Boa Vista");
  assert.equal(o.unitario, 730);
  assert.equal(o.total, 1_460_000);
  assert.equal(o.dentro_teto, 0, "R$ 14.600 passa do teto de R$ 14.000");
  assert.equal(o.entrega, null, "sem prazo ainda: não dá para aprovar");

  disse(a, "Pra dois mil litros faço sete, entrego na quarta, pode contar. Frete por minha conta, pix à vista.");
  registrarOferta(a, { preco_unitario: 7, prazo_entrega: "quarta", frete: "por minha conta", frete_valor: 0, pagamento: "pix à vista" });
  avancar();
  o = ofertas(id)[0];
  assert.equal(o.total, 1_400_000);
  assert.equal(o.dentro_teto, 1);
  assert.equal(o.entrega, "2026-11-25");
  assert.equal(o.frete, "por minha conta");
  assert.equal(o.pagamento, "pix à vista");
  assert.equal(o.status, "em_andamento");
});

test("a comparação fica gravada e o \"fecha\" por voz fecha o pedido do painel", (t) => {
  hoje(t);
  const id = pedirPorVoz();
  ligarParaAeB();
  const p = pedido(id);
  assert.equal(p.estado, "OFERTAS_COLETADAS");
  assert.match(String(p.frase), /^O A sai por catorze mil e duzentos reais, com entrega na quarta\. O B é mais barato, mas só entrega na sexta\. Fecho com o A\?$/);
  const [a, b] = ofertas(id);
  assert.equal(a.marcas, "recomendada");
  assert.equal(b.marcas, "fora_do_prazo");
  assert.equal(b.motivo, "entrega depois do prazo");

  produtorAtendeu();
  assert.equal(pedido(id).estado, "AGUARDANDO_APROVACAO");
  assert.equal(aprovarOferta("b").ok, false);
  assert.equal(aprovarOferta("a").ok, true);
  assert.equal(pedido(id).estado, "FECHADA");
  assert.equal(pedido(id).aprovada, a.id);
  assert.equal(compra().fechada_com, "a");
});

test("aprovar pelo painel fecha a mesma compra da voz, com a mesma regra", async (t) => {
  hoje(t);
  const id = pedirPorVoz();
  const api = await painel();
  assert.equal(iniciarLigacoes().ok, true);
  const cedo = ofertas(id)[0].id;
  assert.equal((await api({ acao: "aprovar", id, oferta: cedo })).status, 409, "não aprova durante as ligações");
  ligarParaAeB(true);

  const visto = (await api()).corpo.pedidos.find((p: { id: number }) => p.id === id);
  assert.equal(visto.origem, "voz");
  assert.equal(visto.estado, "OFERTAS_COLETADAS");
  assert.deepEqual(visto.ofertas.map((o: { nome: string }) => o.nome), ["Distribuidora Boa Vista", "Agro Diesel Cerrado"]);

  const [a, b] = ofertas(id);
  assert.equal((await api({ acao: "aprovar", id, oferta: b.id })).status, 409, "B entrega fora do prazo");
  assert.equal((await api({ acao: "oferta", id, contato: 1, total: 1, entrega: "2026-11-25", pagamento: "pix" })).status, 403);
  assert.equal((await api({ acao: "aprovar", id, oferta: a.id })).status, 200);
  assert.equal(compra().estado, "FECHADA", "a voz vê o pedido fechado pelo painel");
  assert.equal(compra().fechada_com, "a");

  const coop = await painel("cooperativa");
  const cooperado = (await coop()).corpo.cooperados.find((c: { ultimo?: { origem: string } }) => c.ultimo?.origem === "voz");
  assert.equal(cooperado.ultimo.estado, "FECHADA");
  assert.equal(cooperado.ultimo.teto, undefined, "o teto fica com o produtor");
});

// Disco cheio na VPS: o SQLite recusa escrita. Aqui, o banco vira só leitura (PRAGMA query_only).
const discoCheio = (cheio: boolean) => db().exec(`PRAGMA query_only = ${cheio ? "ON" : "OFF"}`);

test("disco cheio durante a ligação: a ligação segue, o log registra, a tela não quebra e grava quando voltar", (t) => {
  hoje(t);
  const erros = t.mock.method(console, "error", () => {});
  const id = pedirPorVoz();
  iniciarLigacoes();
  const a = ligacao("a")!;
  a.status = "em_andamento";

  discoCheio(true);
  try {
    disse(a, "Faço a sete e dez o litro, entrego na quarta, pode contar. Frete por minha conta, pix à vista.");
    const r = registrarOferta(a, { preco_unitario: 7.1, prazo_entrega: "quarta", frete: "por minha conta", frete_valor: 0, pagamento: "pix à vista" });
    assert.equal(r.ok, true, "o negociador segue falando");
    assert.doesNotThrow(() => avancar());
    assert.equal(visaoCompra().ligacoes[0].oferta.total_com_frete, 14200, "a tela de voz mostra a oferta da memória");
    assert.equal(ofertas(id)[0].unitario, null, "não gravou");
    finalizar(a, "oferta coletada");
    avancar();
    assert.equal(ligacao("b"), undefined, "B só toca quando a mudança de estado gravar");
    assert.equal(compra().estado, "LIGANDO_A");
    assert.ok(erros.mock.calls.some((c) => String(c.arguments[0]).includes("falha ao gravar no SQLite")));
  } finally {
    discoCheio(false);
  }
  avancar(); // próxima consulta das telas
  assert.equal(ofertas(id)[0].total, 1_420_000, "a proposta de A grava quando o disco volta");
  assert.equal(compra().estado, "LIGANDO_B");
  assert.equal(ligacao("b")!.status, "tocando");
});

test("disco cheio fora da ligação: pedido, começar a ligar e o fecha falham com fala, sem lançar", (t) => {
  hoje(t);
  t.mock.method(console, "error", () => {});
  resetar();
  resetarCompra();
  aplicarCriarTarefa({ produto: "diesel S10", quantidade: 2000, prazo_entrega: "até quinta", teto_total: 15000 });
  discoCheio(true);
  try {
    assert.equal(pedidoDaTarefa(), undefined);
    const r = iniciarLigacoes();
    assert.equal(r.ok, false);
    assert.equal(ligacao("a"), undefined, "A não toca sem a compra gravada");
  } finally {
    discoCheio(false);
  }
  const id = pedidoDaTarefa()!;
  ligarParaAeB();
  produtorAtendeu();
  discoCheio(true);
  try {
    const r = aprovarOferta("a");
    assert.equal(r.ok, false);
    assert.match(r.fala!, /não fechei ainda/);
  } finally {
    discoCheio(false);
  }
  assert.equal(aprovarOferta("a").ok, true, "o fecha de novo passa");
  assert.equal(pedido(id).estado, "FECHADA");
});

test("a sala da voz é pública, mas ninguém grava nela de fora do fluxo de voz", async () => {
  const contar = () =>
    db().prepare("SELECT (SELECT count(*) FROM conta)+(SELECT count(*) FROM contato)+(SELECT count(*) FROM pedido)+(SELECT count(*) FROM oferta) AS n").get() as { n: number };
  const antes = contar().n;
  const produtor = await painel("produtor");
  const coop = await painel("cooperativa");
  const tentativas: [typeof produtor, object][] = [
    [coop, { acao: "cooperado", nome: "Intruso", email: "intruso@example.org" }],
    [coop, { acao: "contatos", itens: [{ nome: "Cliente", cidade: "Sorriso", uf: "MT", canal: "x" }] }],
    [produtor, { acao: "contatos", itens: [{ nome: "Posto", cidade: "Sorriso", uf: "MT", canal: "x" }] }],
    [produtor, { acao: "pedido", produto: "Diesel", quant: 10, cidade: "Sorriso", uf: "MT", prazo: "2026-12-30", teto: 100 }],
    [produtor, { acao: "exemplo" }],
  ];
  for (const [api, corpo] of tentativas) assert.equal((await api(corpo)).status, 403, JSON.stringify(corpo));
  assert.equal(contar().n, antes, "nada foi gravado");
  assert.equal((await produtor({ acao: "trocar" })).status, 200, "trocar de perfil continua");
});

test("o estado sobrevive a reabrir o banco: a volta ao produtor e o \"fecha\" funcionam depois do restart", (t) => {
  hoje(t);
  const id = pedirPorVoz();
  ligarParaAeB();
  produtorAtendeu();

  reiniciar();

  const c = compra();
  assert.equal(c.pedido, id);
  assert.equal(c.estado, "AGUARDANDO_APROVACAO");
  assert.equal(c.comparacao?.recomendada, "a");
  assert.match(c.frase!, /Fecho com o A\?$/);
  assert.equal(aprovarOferta("a").ok, true);
  assert.equal(pedido(id).estado, "FECHADA");
});

test("depois de um restart, compra velha ou parada no meio das ligações não volta para a tela de voz", (t) => {
  hoje(t);
  const parada = pedirPorVoz();
  iniciarLigacoes(); // o servidor cai durante a ligação para A
  reiniciar();
  assert.equal(compra().estado, "CRIADA");
  assert.equal(pedido(parada).estado, "CANCELADA", "no painel ela não fica \"ligando\" para sempre");

  const velha = pedirPorVoz();
  ligarParaAeB();
  produtorAtendeu();
  t.mock.timers.setTime(HOJE + 2 * 3600e3); // ninguém disse "fecha" e o servidor reiniciou duas horas depois
  reiniciar();
  assert.equal(compra().estado, "CRIADA", "a tela de voz não toca com propostas velhas");
  assert.equal(pedido(velha).estado, "CANCELADA");
});

test("um pedido novo por voz deixa o anterior no painel, cancelado se ficou no meio", (t) => {
  hoje(t);
  const antes = pedirPorVoz();
  iniciarLigacoes();
  const depois = pedirPorVoz();
  assert.notEqual(depois, antes);
  assert.equal(pedido(antes).estado, "CANCELADA");
  assert.equal(pedido(depois).estado, "CRIADA");
});

test("banco antigo (o da VPS) ganha as colunas da voz sem perder as cotações do painel", () => {
  const atual = process.env.CAMPO_DB;
  fechar();
  process.env.CAMPO_DB = join(mkdtempSync(join(tmpdir(), "desenrola-antigo-")), "campo.sqlite");
  const velho = new DatabaseSync(process.env.CAMPO_DB);
  velho.exec(`
    CREATE TABLE org(id INTEGER PRIMARY KEY,nome TEXT NOT NULL,demo INTEGER NOT NULL DEFAULT 0,criada INTEGER NOT NULL);
    CREATE TABLE conta(id INTEGER PRIMARY KEY,org INTEGER NOT NULL REFERENCES org ON DELETE CASCADE,nome TEXT NOT NULL,email TEXT UNIQUE,senha TEXT,papel TEXT NOT NULL,convite TEXT UNIQUE,vence INTEGER);
    CREATE TABLE contato(id INTEGER PRIMARY KEY,dono INTEGER NOT NULL REFERENCES conta ON DELETE CASCADE,tipo TEXT NOT NULL,nome TEXT NOT NULL COLLATE NOCASE,cidade TEXT NOT NULL COLLATE NOCASE,uf TEXT NOT NULL,canal TEXT NOT NULL,fonte TEXT NOT NULL, UNIQUE(dono,tipo,nome,cidade,uf));
    CREATE TABLE pedido(id INTEGER PRIMARY KEY,dono INTEGER NOT NULL REFERENCES conta ON DELETE CASCADE,produto TEXT NOT NULL,quant INTEGER NOT NULL,cidade TEXT NOT NULL,uf TEXT NOT NULL,prazo TEXT NOT NULL,teto INTEGER NOT NULL,criado INTEGER NOT NULL,aprovada INTEGER);
    CREATE TABLE oferta(id INTEGER PRIMARY KEY,pedido INTEGER NOT NULL REFERENCES pedido ON DELETE CASCADE,contato INTEGER NOT NULL REFERENCES contato ON DELETE CASCADE,total INTEGER NOT NULL,entrega TEXT NOT NULL,pagamento TEXT NOT NULL,UNIQUE(pedido,contato));
    INSERT INTO org VALUES(1,'Coop',0,0);
    INSERT INTO conta(id,org,nome,papel) VALUES(1,1,'Fazenda','produtor');
    INSERT INTO contato VALUES(1,1,'fornecedor','Posto','Sorriso','MT','tel','');
    INSERT INTO pedido VALUES(1,1,'Diesel',2000,'Sorriso','MT','2026-11-26',1500000,0,1);
    INSERT INTO oferta VALUES(1,1,1,1420000,'2026-11-25','pix');
  `);
  velho.close();
  try {
    assert.equal(pedido(1).origem, "painel");
    assert.deepEqual({ ...ofertas(1)[0] }, {
      ...ofertas(1)[0],
      id: 1,
      total: 1_420_000,
      entrega: "2026-11-25",
      pagamento: "pix",
      marcas: null,
    });
    // A oferta de voz entra sem prazo ainda: a coluna aceita NULL depois da migração.
    db().prepare("INSERT INTO oferta(pedido,contato,total) VALUES(1,1,1) ON CONFLICT DO NOTHING").run();
    fechar();
    assert.equal(pedido(1).origem, "painel", "abrir de novo não migra outra vez");
  } finally {
    fechar();
    process.env.CAMPO_DB = atual;
  }
});

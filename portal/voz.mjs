// A compra por voz no mesmo SQLite do painel. lib/compra.ts decide (estado, comparação, frase); aqui só grava e lê.
// A voz é uma sala única de demonstração: ela compra para um produtor fixo, de uma organização fixa (demo=2),
// que a limpeza das demonstrações (demo=1, 2 dias) não apaga. Valores em centavos, como o resto do painel.
import { one, all, run, tx, criarOrg, chaveProduto, hojeSP } from "./store.mjs";

// Cadastro do produtor da demo (como o PERFIL de lib/tarefa.ts): o painel precisa de cidade e UF.
export const PERFIL_VOZ = { cooperativa: "Cooperativa Horizonte", cidade: "Sorriso", uf: "MT" };
const ABERTOS = ["CRIADA", "LIGANDO_A", "LIGANDO_B", "OFERTAS_COLETADAS", "AGUARDANDO_APROVACAO"];
const DECIDINDO = ["OFERTAS_COLETADAS", "AGUARDANDO_APROVACAO"];
const cent = (x) => (x === undefined || x === null ? null : Math.round(x * 100));

export function orgVoz() {
  const o = one("SELECT id FROM org WHERE demo=2 ORDER BY id LIMIT 1");
  if (o) return o.id;
  const coop = criarOrg(PERFIL_VOZ.cooperativa, null, null, 2);
  return one("SELECT org FROM conta WHERE id=?", coop).org;
}

/** A conta da organização da voz com esse papel (o produtor "Fazenda Ipê" ou a cooperativa). */
export function contaVoz(papel = "produtor") {
  const id = one("SELECT id FROM conta WHERE org=? AND papel=? ORDER BY id LIMIT 1", orgVoz(), papel).id;
  if (papel === "produtor") semearPrecosVoz(id);
  return id;
}

// Histórico FICTÍCIO da demonstração (exemplo=1), para o negociador ter o que lembrar já na 1ª compra.
// Os nomes são os de lib/fornecedores.ts. [fornecedor, produto, R$ por litro, litros, dias atrás]
const PRECOS_EXEMPLO = [
  ["Distribuidora Boa Vista", "diesel S10", 5.89, 2000, 40],
  ["Distribuidora Boa Vista", "diesel S10", 5.97, 1800, 102],
  ["Agro Diesel Cerrado", "diesel S10", 5.95, 2000, 68],
];
/** Só com o produtor da demo sem histórico: depois da 1ª compra (ou num banco que já tinha compras), não cria nada. */
function semearPrecosVoz(dono) {
  if (one("SELECT 1 AS x FROM preco_pago WHERE dono=? LIMIT 1", dono)) return;
  for (const [fornecedor, produto, preco, quant, dias] of PRECOS_EXEMPLO)
    run(
      "INSERT INTO preco_pago(dono,fornecedor,produto,chave,unidade,unitario,quant,data,exemplo) VALUES(?,?,?,?,'litros',?,?,?,1)",
      dono,
      fornecedor,
      produto,
      chaveProduto(produto),
      cent(preco),
      quant,
      hojeSP(new Date(Date.now() - dias * 864e5)),
    );
}

/**
 * Zerar a demo (POST /api/tarefa, e o deploy): o histórico do produtor da demo volta ao exemplo, e as compras dos
 * ensaios saem dele. Cada ensaio começa igual: o A fez R$ 5,89, e a lembrança aparece. Outro produtor não muda.
 * As cotações fechadas continuam no painel; só a memória de preços volta.
 */
export function restaurarPrecosExemplo() {
  const dono = contaVoz(); // fora da transação: pode criar a organização da voz
  tx(() => {
    run("DELETE FROM preco_pago WHERE dono=?", dono);
    semearPrecosVoz(dono);
  });
}

/**
 * O último preço que o produtor pagou a esse fornecedor por esse produto (centavos), ou undefined.
 * `antesDe`: um pedido; vale só o que foi fechado antes dele (no painel, a cotação não se compara com ela mesma).
 */
export function ultimoPreco(dono, fornecedor, produto, unidade, antesDe) {
  const filtro = antesDe
    ? "AND ((pedido IS NULL AND data<=(SELECT date(criado/1000,'unixepoch') FROM pedido WHERE id=?)) OR pedido<?)"
    : "";
  return (
    one(
      `SELECT unitario,quant,data,exemplo FROM preco_pago WHERE dono=? AND fornecedor=? AND chave=? AND unidade=? ${filtro} ORDER BY data DESC,id DESC LIMIT 1`,
      dono,
      fornecedor,
      chaveProduto(produto),
      (unidade || "litros").toLowerCase(),
      ...(antesDe ? [antesDe, antesDe] : []),
    ) ?? undefined
  );
}
/** Para o negociador da voz: o último preço pago ao fornecedor, em reais. */
export function ultimoPrecoVoz(fornecedor, produto, unidade) {
  // O pedido da voz grava produto e unidade cortados (ate, abaixo): a busca usa o mesmo corte, ou um produto
  // longo nunca acha o preço que ele mesmo gravou ao fechar.
  const u = ultimoPreco(contaVoz(), fornecedor, ate(produto, LIMITE_VOZ.produto), ate(unidade, LIMITE_VOZ.unidade));
  return u && { unitario: u.unitario / 100, data: u.data, exemplo: !!u.exemplo };
}
/** A lista do painel do produtor: por fornecedor, da compra mais recente para a mais antiga. */
export const precosPagos = (dono) =>
  all(
    "SELECT fornecedor,produto,unidade,unitario,quant,data,exemplo FROM preco_pago WHERE dono=? ORDER BY fornecedor,data DESC,id DESC",
    dono,
  );

function contatoVoz(dono, nome) {
  run(
    "INSERT INTO contato(dono,tipo,nome,cidade,uf,canal,fonte) VALUES(?,'fornecedor',?,?,?,'Telefone simulado da demonstração','') ON CONFLICT(dono,tipo,nome,cidade,uf) DO NOTHING",
    dono,
    nome,
    PERFIL_VOZ.cidade,
    PERFIL_VOZ.uf,
  );
  return one(
    "SELECT id FROM contato WHERE dono=? AND tipo='fornecedor' AND nome=? AND cidade=? AND uf=?",
    dono,
    nome,
    PERFIL_VOZ.cidade,
    PERFIL_VOZ.uf,
  ).id;
}

const marco = (estado) => ({ estado, em: Date.now() });

// O que a voz grava respeita os limites do painel (portal/api.mjs: produto 70, pagamento 100, canal 160):
// o modelo pode anotar mais longo, e o painel não deve receber da voz o que o próprio formulário recusa.
// Corta na última palavra que cabe e marca com "…"; a tela de voz continua com o texto inteiro.
export const LIMITE_VOZ = { produto: 70, unidade: 20, pagamento: 100, frete: 160, motivo: 160 };
export function ate(texto, max) {
  if (texto === undefined || texto === null) return null;
  const s = String(texto).trim();
  if (s.length <= max) return s;
  const corte = s.slice(0, max - 1);
  const espaco = corte.lastIndexOf(" ");
  return `${(espaco > max * 0.6 ? corte.slice(0, espaco) : corte).replace(/[\s,;:.(–-]+$/, "")}…`;
}

/** A tarefa de voz completa vira um pedido do produtor fixo. teto em reais. */
export function abrirPedidoVoz(t) {
  const dono = contaVoz();
  return Number(
    run(
      "INSERT INTO pedido(dono,produto,quant,unidade,cidade,uf,prazo,teto,criado,origem,estado,historico) VALUES(?,?,?,?,?,?,?,?,?,'voz','CRIADA',?)",
      dono,
      ate(t.produto, LIMITE_VOZ.produto),
      t.quantidade,
      ate(t.unidade, LIMITE_VOZ.unidade),
      PERFIL_VOZ.cidade,
      PERFIL_VOZ.uf,
      t.prazo,
      cent(t.teto),
      Date.now(),
      JSON.stringify([marco("CRIADA")]),
    ).lastInsertRowid,
  );
}

/** O produtor corrigiu a tarefa antes das ligações: o mesmo pedido muda. */
export function corrigirPedidoVoz(id, t) {
  run(
    "UPDATE pedido SET produto=?,quant=?,unidade=?,prazo=?,teto=? WHERE id=? AND origem='voz' AND estado='CRIADA'",
    ate(t.produto, LIMITE_VOZ.produto),
    t.quantidade,
    ate(t.unidade, LIMITE_VOZ.unidade),
    t.prazo,
    cent(t.teto),
    id,
  );
}

/** O pedido de voz com as propostas, na ordem em que os fornecedores foram chamados. */
export function pedidoVoz(id) {
  const p = one("SELECT * FROM pedido WHERE id=? AND origem='voz'", id);
  if (!p) return undefined;
  return { ...p, ofertas: ofertasVoz(id) };
}
const ofertasVoz = (id) =>
  all("SELECT o.*,c.nome FROM oferta o JOIN contato c ON c.id=o.contato WHERE o.pedido=? ORDER BY o.id", id);

export function mudarEstadoVoz(id, estado) {
  tx(() => {
    const p = one("SELECT historico FROM pedido WHERE id=?", id);
    if (!p) return;
    const h = JSON.parse(p.historico || "[]");
    h.push(marco(estado));
    run("UPDATE pedido SET estado=?,historico=? WHERE id=?", estado, JSON.stringify(h), id);
  });
}

/** Uma ligação (do primeiro toque ao fim) é uma proposta do pedido. Valores em reais. */
export function gravarPropostaVoz(id, nome, x) {
  const p = one("SELECT dono FROM pedido WHERE id=? AND origem='voz'", id);
  if (!p) return;
  run(
    `INSERT INTO oferta(pedido,contato,total,entrega,pagamento,unitario,frete,dentro_teto,status,motivo) VALUES(?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(pedido,contato) DO UPDATE SET total=excluded.total,entrega=excluded.entrega,pagamento=excluded.pagamento,
     unitario=excluded.unitario,frete=excluded.frete,dentro_teto=excluded.dentro_teto,status=excluded.status,motivo=excluded.motivo`,
    id,
    contatoVoz(p.dono, nome),
    cent(x.total),
    x.entrega ?? null,
    ate(x.pagamento, LIMITE_VOZ.pagamento),
    cent(x.unitario),
    ate(x.frete, LIMITE_VOZ.frete),
    x.dentro_teto === undefined || x.dentro_teto === null ? null : x.dentro_teto ? 1 : 0,
    x.status ?? null,
    ate(x.motivo, LIMITE_VOZ.motivo),
  );
}

/** A comparação do código: as marcas de cada proposta e a frase da recomendação. */
export function gravarComparacaoVoz(id, frase, avaliadas) {
  tx(() => {
    const p = one("SELECT dono FROM pedido WHERE id=? AND origem='voz'", id);
    if (!p) return;
    for (const a of avaliadas)
      run(
        "UPDATE oferta SET marcas=?,motivo=? WHERE pedido=? AND contato=?",
        a.marcas.join(","),
        a.motivo ?? null,
        id,
        contatoVoz(p.dono, a.nome),
      );
    run("UPDATE pedido SET frase=? WHERE id=?", frase, id);
  });
}

/**
 * Só o produtor fecha, pela voz ("fecha") ou pelo botão Aprovar do painel: os dois passam por aqui.
 * Só com a compra esperando decisão e uma proposta completa que a comparação não descartou.
 */
export function fecharPedidoVoz(id, ofertaId) {
  return tx(() => {
    const p = one("SELECT * FROM pedido WHERE id=? AND origem='voz'", id);
    if (!p) return { ok: false, erro: "Cotação não encontrada." };
    if (!DECIDINDO.includes(p.estado)) return { ok: false, erro: `Nada para aprovar: a compra está em ${p.estado}.` };
    const o = one("SELECT * FROM oferta WHERE id=? AND pedido=?", ofertaId, id);
    if (!o) return { ok: false, erro: "Proposta desconhecida." };
    // marcas NULL: a comparação ainda não rodou. "" é válida sem ser a recomendada.
    const marcas = (o.marcas ?? "x").split(",").filter(Boolean);
    const incompleta = o.total === null || o.entrega === null || o.pagamento === null;
    if (incompleta || o.motivo || marcas.some((m) => m !== "recomendada"))
      return { ok: false, erro: `Proposta descartada: ${o.motivo || "incompleta"}.` };
    const h = JSON.parse(p.historico || "[]");
    h.push(marco("FECHADA"));
    run("UPDATE pedido SET aprovada=?,estado='FECHADA',historico=? WHERE id=?", o.id, JSON.stringify(h), id);
    // A memória de preços, na mesma transação: a próxima ligação para esse fornecedor lembra deste preço.
    if (o.unitario !== null)
      run(
        "INSERT INTO preco_pago(dono,fornecedor,produto,chave,unidade,unitario,quant,data,pedido) VALUES(?,(SELECT nome FROM contato WHERE id=?),?,?,?,?,?,?,?)",
        p.dono,
        o.contato,
        p.produto,
        chaveProduto(p.produto),
        (p.unidade || "litros").toLowerCase(),
        o.unitario,
        p.quant,
        hojeSP(),
        id,
      );
    return { ok: true };
  });
}

/**
 * Primeira consulta depois de um restart. A compra que esperava o "fecha" há pouco tempo continua: a comparação e a
 * frase estão aqui, e a volta ao produtor não precisa das ligações. As outras compras abertas não têm como seguir
 * (o agente e a tarefa em memória caíram): ficam CANCELADAS no painel, em vez de parecer que ainda estão ligando.
 */
export function retomarPedidoVoz(janela = 30 * 60e3) {
  const p = one(
    "SELECT id,historico FROM pedido WHERE origem='voz' AND estado IN ('OFERTAS_COLETADAS','AGUARDANDO_APROVACAO') ORDER BY id DESC LIMIT 1",
  );
  const ultimo = p ? JSON.parse(p.historico || "[]").at(-1)?.em : undefined;
  const id = ultimo > Date.now() - janela ? p.id : undefined;
  interromperPedidosVoz(id);
  return id;
}

/** Uma sessão de voz nova começou: nenhuma compra por voz que ficou no meio espera mais decisão. */
export function interromperPedidosVoz(exceto) {
  const abertas = all(
    `SELECT id FROM pedido WHERE origem='voz' AND estado IN (${ABERTOS.map(() => "?").join(",")})`,
    ...ABERTOS,
  );
  for (const p of abertas) if (p.id !== exceto) mudarEstadoVoz(p.id, "CANCELADA");
}

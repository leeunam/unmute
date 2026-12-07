// A compra do produtor: liga para A, depois para B, compara e espera a aprovação.
// Quem anda com o estado e quem compara é este código, sem LLM.
//
//   CRIADA → LIGANDO_A → LIGANDO_B → OFERTAS_COLETADAS → AGUARDANDO_APROVACAO → FECHADA | CANCELADA
//
// OFERTAS_COLETADAS: a comparação está pronta e a tela do produtor toca.
// AGUARDANDO_APROVACAO: o produtor atendeu e ouviu a recomendação.
// avancar() é idempotente e roda a cada consulta das telas e no fim de cada turno do negociador.
//
// O estado da compra mora no SQLite do painel (portal/voz.mjs): é a mesma cotação que o /painel mostra, e o
// "fecha" por voz e o botão Aprovar gravam a mesma linha. A ligação em andamento (conversa, táticas) continua em
// memória: ela não sobrevive a um restart de qualquer jeito, porque o agente da Agora cai junto.
import {
  abrirPedidoVoz,
  corrigirPedidoVoz,
  fecharPedidoVoz,
  gravarComparacaoVoz,
  gravarPropostaVoz,
  interromperPedidosVoz,
  mudarEstadoVoz,
  pedidoVoz,
  retomarPedidoVoz,
  ultimoPrecoVoz,
  type PedidoVozRow,
  type PropostaVoz,
  type TarefaVoz,
} from "../portal/voz.mjs";
import { FORNECEDORES } from "./fornecedores";
import { ligacao, novaLigacao, reaisFalado, resetarLigacoes, visaoProdutor, type Ligacao, type Oferta, type Status } from "./negociacao";
import { estado as estadoTarefa, porExtenso } from "./tarefa";

export type EstadoCompra =
  | "CRIADA"
  | "LIGANDO_A"
  | "LIGANDO_B"
  | "OFERTAS_COLETADAS"
  | "AGUARDANDO_APROVACAO"
  | "FECHADA"
  | "CANCELADA";

export type Marca = "recomendada" | "fora_do_prazo" | "acima_do_teto" | "sem_oferta";

export type Avaliada = {
  id: string;
  nome: string;
  total?: number; // total com frete
  prazo?: string; // ISO
  marcas: Marca[];
  motivo?: string; // por que foi descartada
};

export type Comparacao = { recomendada?: string; avaliadas: Avaliada[] };

export type EntradaComparacao = {
  id: string;
  nome: string;
  oferta: Oferta;
  indisponivel?: { motivo: string };
  status: string;
};

type Marco = { estado: EstadoCompra; em: number };
type Compra = {
  pedido?: number; // id do pedido no SQLite do painel
  estado: EstadoCompra;
  historico: Marco[];
  comparacao?: Comparacao;
  frase?: string;
  fechada_com?: string;
};

// Em memória fica só qual pedido é o desta sessão de voz (e o estado antes de existir pedido).
// `gravado`: a última proposta escrita de cada ligação, para não regravar a cada consulta.
type Sessao = { pedido?: number; antes: Marco[]; gravado: Record<string, string> };
const g = globalThis as unknown as { __compra?: Sessao };
const nova = (pedido?: number): Sessao => ({ pedido, antes: [{ estado: "CRIADA", em: Date.now() }], gravado: {} });
// Primeira consulta depois de um restart: retoma a compra que esperava o "fecha" há pouco, se houver.
const sessao = () => (g.__compra ??= nova(semQuebrar("retomar a compra", retomarPedidoVoz)));

/**
 * O disco da VPS pode encher (SQLITE_FULL) ou o banco pode estar travado: uma gravação que falha vira log, e a
 * conversa segue. Quem chama faz a gravação ANTES de mudar a memória, para a próxima tentativa refazer o passo
 * sem estragar uma ligação em andamento.
 */
export function semQuebrar<T>(onde: string, f: () => T): T | undefined {
  try {
    return f();
  } catch (e) {
    falhaAoGravar(onde, e);
    return undefined;
  }
}
const falhaAoGravar = (onde: string, e: unknown) =>
  console.error(`[compra] falha ao gravar no SQLite (${onde}): ${e instanceof Error ? e.message : String(e)}`);

const idDoNome = (nome: string) => FORNECEDORES.find((f) => f.nome === nome)?.id ?? nome;
const reais = (c: number | null) => (c === null ? undefined : c / 100);

/** A linha do SQLite no formato que a voz usa. */
function daLinha(p: PedidoVozRow): Compra {
  const comparadas = p.ofertas.filter((o) => o.marcas !== null);
  const avaliadas: Avaliada[] = comparadas.map((o) => ({
    id: idDoNome(o.nome),
    nome: o.nome,
    total: reais(o.total),
    prazo: o.entrega ?? undefined,
    marcas: (o.marcas ?? "").split(",").filter(Boolean) as Marca[],
    motivo: o.motivo ?? undefined,
  }));
  const fechada = p.ofertas.find((o) => o.id === p.aprovada);
  return {
    pedido: p.id,
    estado: p.estado as EstadoCompra,
    historico: JSON.parse(p.historico ?? "[]"),
    comparacao: comparadas.length
      ? { recomendada: avaliadas.find((a) => a.marcas.includes("recomendada"))?.id, avaliadas }
      : undefined,
    frase: p.frase ?? undefined,
    fechada_com: fechada ? idDoNome(fechada.nome) : undefined,
  };
}

export function compra(): Compra {
  const s = sessao();
  const p = s.pedido !== undefined ? pedidoVoz(s.pedido) : undefined;
  if (p) return daLinha(p);
  return { estado: s.antes.at(-1)!.estado, historico: s.antes };
}

/** Sessão de voz nova: as compras anteriores ficam no painel (canceladas, se ficaram no meio). */
export function resetarCompra() {
  sessao();
  semQuebrar("interromper as compras anteriores", () => interromperPedidosVoz());
  g.__compra = nova();
  resetarLigacoes();
}
function mudar(estado: EstadoCompra) {
  const s = sessao();
  if (s.pedido !== undefined) mudarEstadoVoz(s.pedido, estado);
  else s.antes.push({ estado, em: Date.now() });
}

function abrirOuCorrigir(t: TarefaVoz) {
  const s = sessao();
  if (s.pedido === undefined) s.pedido = abrirPedidoVoz(t);
  else corrigirPedidoVoz(s.pedido, t);
  return s.pedido;
}

/**
 * A tarefa de voz ficou completa: vira (ou corrige) o pedido no painel. Idempotente.
 * Quem decide que está completa é lib/tarefa.ts; aqui só se copia.
 */
export function pedidoDaTarefa() {
  const t = estadoTarefa();
  if (!t.completa) return undefined;
  const x = t.tarefa;
  // Falhou: a conversa segue, e iniciarLigacoes() tenta de novo antes de ligar.
  return semQuebrar("pedido da tarefa", () => abrirOuCorrigir({ produto: x.produto!, quantidade: x.quantidade!, unidade: x.unidade!, prazo: x.prazo_entrega!, teto: x.teto_total! }));
}

/** O que o painel mostra de cada ligação: a oferta até aqui, com a marca de dentro ou acima do teto. */
function proposta(l: Ligacao): PropostaVoz {
  const o = l.oferta;
  const frete = o.frete ?? (o.frete_valor === undefined ? undefined : o.frete_valor === 0 ? "por conta do fornecedor" : `R$ ${o.frete_valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`);
  return {
    total: o.total_com_frete,
    entrega: o.prazo_entrega,
    pagamento: o.pagamento,
    unitario: o.preco_unitario,
    frete,
    dentro_teto: visaoProdutor(l).dentro_do_teto,
    status: l.status,
    motivo: l.indisponivel?.motivo,
  };
}

/** Grava no painel as ligações que mudaram desde a última vez (registrar_oferta, atendeu, encerrou). */
export function gravarLigacoes() {
  const s = sessao();
  if (s.pedido === undefined) return;
  for (const f of FORNECEDORES) {
    const l = ligacao(f.id);
    if (!l) continue;
    const p = proposta(l);
    const json = JSON.stringify(p);
    if (s.gravado[f.id] === json) continue;
    // Se falhar, não marca como gravada: a próxima consulta tenta de novo, e a ligação segue em memória.
    semQuebrar(`proposta de ${f.id}`, () => {
      gravarPropostaVoz(s.pedido!, f.nome, p);
      s.gravado[f.id] = json;
    });
  }
}

/**
 * O celular do fornecedor toca, com a memória de preços: o último preço que o produtor pagou a ele por este
 * produto. Se o banco falhar, a ligação segue sem histórico, como antes.
 */
export const ligarPara = (id: string, status: Status) =>
  novaLigacao(id, status, (f, p) => semQuebrar(`última compra de ${f.id}`, () => ultimoPrecoVoz(f.nome, p.produto, p.unidade)));

const letra = (id: string) => id.toUpperCase();
const ligandoPara = (id: string) => `LIGANDO_${letra(id)}` as EstadoCompra;

// ---------- comparação (pura) ----------

/** Descarta sem oferta, fora do prazo e acima do teto; ordena o resto pelo total com frete. */
export function comparar(entradas: EntradaComparacao[], prazoPedido: string, teto: number): Comparacao {
  const avaliadas: Avaliada[] = entradas.map((e) => {
    const o = e.oferta;
    const a: Avaliada = { id: e.id, nome: e.nome, total: o.total_com_frete, prazo: o.prazo_entrega, marcas: [] };
    if (e.indisponivel || !o.completa) {
      a.marcas.push("sem_oferta");
      // Vira frase: "O A não tem oferta: sem estoque." (o motivo vem do modelo, em qualquer forma).
      a.motivo = e.indisponivel
        ? `não tem oferta: ${e.indisponivel.motivo}`
        : e.status === "recusada"
          ? "não atendeu"
          : "não passou a oferta completa";
      return a;
    }
    const motivos: string[] = [];
    if (o.prazo_entrega! > prazoPedido) {
      a.marcas.push("fora_do_prazo");
      motivos.push("entrega depois do prazo");
    }
    if (o.total_com_frete! > teto) {
      a.marcas.push("acima_do_teto");
      motivos.push("acima do teto");
    }
    if (motivos.length) a.motivo = motivos.join(" e ");
    return a;
  });
  const validas = avaliadas
    .filter((a) => a.marcas.length === 0)
    .sort((x, y) => x.total! - y.total! || x.prazo!.localeCompare(y.prazo!));
  const melhor = validas[0];
  if (melhor) melhor.marcas.push("recomendada");
  return { recomendada: melhor?.id, avaliadas };
}

// ---------- a frase da recomendação (números por extenso) ----------

const DIAS = ["no domingo", "na segunda", "na terça", "na quarta", "na quinta", "na sexta", "no sábado"];
/** "na quarta" para os próximos 6 dias; depois, "no dia trinta". */
export function diaFalado(iso: string, hoje = new Date()) {
  const d = new Date(`${iso}T12:00:00Z`);
  const dias = (d.getTime() - hoje.getTime()) / 864e5;
  return dias < 6.5 ? DIAS[d.getUTCDay()] : `no dia ${porExtenso(d.getUTCDate())}`;
}
/** 14200 → "catorze mil e duzentos reais" (sem centavos quando redondo). */
const valor = (n: number) => reaisFalado(n).replace(/\bquatorze\b/g, "catorze");

export function fraseRecomendacao(c: Comparacao, hoje = new Date()): string {
  const rec = c.avaliadas.find((a) => a.id === c.recomendada);
  const outras = c.avaliadas.filter((a) => a.id !== c.recomendada);
  const partes: string[] = [];
  if (rec) partes.push(`O ${letra(rec.id)} sai por ${valor(rec.total!)}, com entrega ${diaFalado(rec.prazo!, hoje)}.`);
  for (const o of outras) {
    const nome = `O ${letra(o.id)}`;
    if (o.marcas.includes("sem_oferta")) partes.push(`${nome} ${o.motivo}.`);
    else if (o.marcas.includes("fora_do_prazo")) {
      const maisBarato = rec && o.total! < rec.total!;
      partes.push(
        maisBarato
          ? `${nome} é mais barato, mas só entrega ${diaFalado(o.prazo!, hoje)}.`
          : `${nome} só entrega ${diaFalado(o.prazo!, hoje)}, depois do prazo.`,
      );
    } else if (o.marcas.includes("acima_do_teto")) partes.push(`${nome} pediu ${valor(o.total!)}, acima do seu limite.`);
    else partes.push(`${nome} sai mais caro, por ${valor(o.total!)}.`);
  }
  partes.push(rec ? `Fecho com o ${letra(rec.id)}?` : "Nenhum serviu. Quer que eu cancele a compra?");
  return partes.join(" ");
}

// ---------- o andamento ----------

const terminou = (l?: Ligacao) => !!l && (l.status === "encerrada" || l.status === "recusada");

/** CRIADA → LIGANDO_A: o celular de A toca. */
export function iniciarLigacoes() {
  const c = compra();
  if (c.estado !== "CRIADA") return { ok: false, erro: `A compra já está em ${c.estado}.` };
  pedidoDaTarefa();
  const l = ligarPara(FORNECEDORES[0].id, "tocando");
  try {
    // Pelo botão de reserva, sem tarefa completa, a ligação usa o pedido de exemplo: ele também vira cotação.
    const p = l.pedido;
    if (sessao().pedido === undefined)
      abrirOuCorrigir({ produto: p.produto, quantidade: p.quantidade, unidade: p.unidade, prazo: p.prazo_entrega, teto: l.privado.teto_total });
    mudar(ligandoPara(FORNECEDORES[0].id));
  } catch (e) {
    // Sem o estado gravado, a compra não anda: A não toca, e o produtor pode pedir de novo.
    resetarLigacoes();
    falhaAoGravar("começar as ligações", e);
    return { ok: false, falha: true, erro: "Não consegui gravar a compra." };
  }
  gravarLigacoes();
  return { ok: true };
}

/** Anda a máquina quando a ligação da vez termina. Idempotente. */
export function avancar() {
  // Roda no fim de cada turno do negociador e a cada consulta das telas: nunca derruba a ligação nem a tela.
  semQuebrar("andar a compra", andar);
}
function andar() {
  const c = compra();
  const i = FORNECEDORES.findIndex((f) => c.estado === ligandoPara(f.id));
  if (i < 0) return;
  // Só durante as ligações: depois da comparação as propostas do painel ficam como foram comparadas.
  gravarLigacoes();
  if (!terminou(ligacao(FORNECEDORES[i].id))) return;
  const proximo = FORNECEDORES[i + 1];
  if (proximo) {
    // Grava primeiro: se falhar, B ainda não toca e a próxima consulta tenta de novo.
    mudar(ligandoPara(proximo.id));
    ligarPara(proximo.id, "tocando");
    gravarLigacoes();
    return;
  }
  const ls = FORNECEDORES.map((f) => ligacao(f.id)!);
  const comparacao = comparar(
    ls.map((l) => ({ id: l.fornecedor.id, nome: l.fornecedor.nome, oferta: l.oferta, indisponivel: l.indisponivel, status: l.status })),
    ls[0].pedido.prazo_entrega,
    ls[0].privado.teto_total,
  );
  gravarComparacaoVoz(
    c.pedido!,
    fraseRecomendacao(comparacao),
    comparacao.avaliadas.map((a) => ({ nome: a.nome, marcas: a.marcas, motivo: a.motivo })),
  );
  mudar("OFERTAS_COLETADAS");
}

/** O produtor atendeu a ligação de volta: o agente fala a recomendação. */
export function produtorAtendeu() {
  const c = compra();
  if (c.estado === "OFERTAS_COLETADAS") semQuebrar("produtor atendeu", () => mudar("AGUARDANDO_APROVACAO"));
  return c.frase;
}

const podeDecidir = () => ["OFERTAS_COLETADAS", "AGUARDANDO_APROVACAO"].includes(compra().estado);

/** Só passa com a compra esperando decisão e uma oferta que não foi descartada. */
export function aprovarOferta(ofertaId: string) {
  const c = compra();
  if (!podeDecidir()) return { ok: false, erro: `Nada para aprovar: a compra está em ${c.estado}.` };
  const id = ofertaId.trim().toLowerCase();
  const a = c.comparacao?.avaliadas.find((x) => x.id === id);
  if (!a) return { ok: false, erro: `Oferta desconhecida: ${ofertaId}.`, fala: c.frase };
  if (a.motivo) {
    const rec = c.comparacao?.recomendada;
    return {
      ok: false,
      erro: `A oferta ${letra(id)} foi descartada: ${a.motivo}.`,
      fala: `Com o ${letra(id)} não dá: ${a.motivo}.` + (rec ? ` Fecho com o ${letra(rec)}?` : " Quer que eu cancele?"),
    };
  }
  const linha = pedidoVoz(c.pedido!)?.ofertas.find((o) => o.nome === a.nome);
  const r = linha
    ? (semQuebrar("fechar a compra", () => fecharPedidoVoz(c.pedido!, linha.id)) ?? FALHA_AO_REGISTRAR)
    : { ok: false, erro: "Proposta não gravada." };
  if (!r.ok) return { ok: false, erro: r.erro, fala: r === FALHA_AO_REGISTRAR ? FALHA_AO_REGISTRAR.fala : c.frase };
  return { ok: true, fala: `Pronto, compra fechada com o ${letra(id)}, ${a.nome}, por ${valor(a.total!)}. Obrigado!` };
}

const FALHA_AO_REGISTRAR = {
  ok: false,
  erro: "Falha ao gravar no banco.",
  fala: "Tive um problema pra registrar agora, não fechei ainda. Pode falar de novo, por favor?",
};

// "fecha com o B", "o bê", "fornecedor A": o fornecedor que o produtor disse vale mais que o do modelo.
const NOMEADO = /(?:^|\s)(?:com|o|do|no|pro|fornecedor)\s+(?:o\s+)?(a|á|b|bê)(?=[\s.,!?]|$)/i;
export function fornecedorNomeado(fala: string): string | undefined {
  const m = fala.match(NOMEADO)?.[1].toLowerCase();
  return m ? (m.startsWith("b") ? "b" : "a") : undefined;
}

export function cancelarTarefa() {
  const c = compra();
  if (c.estado === "FECHADA" || c.estado === "CANCELADA") return { ok: false, erro: `A compra já está ${c.estado}.` };
  if (semQuebrar("cancelar", () => (mudar("CANCELADA"), true)) === undefined)
    return { ok: false, erro: "Falha ao gravar no banco.", fala: "Tive um problema pra registrar o cancelamento. Pode repetir?" };
  return { ok: true, fala: "Tudo bem, cancelei a compra. Não fechei com ninguém." };
}

/** Bloco do prompt do agente de aprovação: as ofertas e a recomendação, já decididas pelo código. */
export function contextoAprovacao() {
  const c = compra();
  // As propostas vêm do SQLite (a mesma linha do painel), não da ligação em memória.
  const ofertas = c.pedido !== undefined ? (pedidoVoz(c.pedido)?.ofertas ?? []) : [];
  const linhas = (c.comparacao?.avaliadas ?? []).map((a) => {
    const o = ofertas.find((x) => x.nome === a.nome);
    return `- oferta_id "${a.id}" (${letra(a.id)}, ${a.nome}): ${a.total !== undefined ? `total ${a.total} reais com frete` : "sem total"}, entrega ${o?.entrega ?? "–"}, frete ${o?.frete ?? "–"}, pagamento ${o?.pagamento ?? "–"}. ${a.motivo ? `DESCARTADA: ${a.motivo}.` : a.marcas.includes("recomendada") ? "RECOMENDADA." : "válida."}`;
  });
  return [
    `ESTADO DA COMPRA: ${c.estado}${c.fechada_com ? ` com ${letra(c.fechada_com)}` : ""}.`,
    "OFERTAS (do sistema, é a verdade):",
    ...linhas,
    `Você já disse ao produtor: "${c.frase}"`,
  ].join("\n");
}

/** Para a tela do produtor. */
export function visaoCompra() {
  avancar();
  const c = compra();
  return {
    pedido: c.pedido,
    estado: c.estado,
    historico: c.historico,
    comparacao: c.comparacao,
    frase: c.frase,
    fechada_com: c.fechada_com,
    ligacoes: FORNECEDORES.map((f) => ligacao(f.id)).filter((l): l is Ligacao => !!l).map(visaoProdutor),
  };
}

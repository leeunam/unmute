// Fixtures de pior caso da tela do produtor (/voz?data=…), no formato exato de GET /api/tarefa.
// Só carregados em desenvolvimento (import dinâmico em app/voz/page.tsx). Nada aqui chama LLM nem Agora.
// As falas do agente e a recomendação saíram do próprio código (lib/tarefa.ts aplicarCriarTarefa e lib/compra.ts
// fraseRecomendacao), com os valores abaixo. Datas relativas a 07/12/2026 (segunda).
import type { Compra, LigacaoCompra } from "@/components/produtor/cartao-compra";
import type { Resumo } from "@/lib/resumo";

type Fala = { quem: string; texto: string };
type Turno = { turno: number; inicio: string; fim: string; e2e_ms: number | null; segmentos: Record<string, number> };
export type FixtureVoz = {
  tarefa: {
    tarefa: Record<string, string | number | undefined>;
    faltando: string[];
    completa: boolean;
    conversa: Fala[];
    compra: Compra;
  };
  /** Medido no navegador (ms). */
  latencias: number[];
  /** Medido pela Agora, depois que a sessão encerra. */
  turnos: { turnos: Turno[]; resumo: Resumo } | null;
  status?: string;
  erro?: string;
};

// ---------- os valores ----------

// Produto técnico, 78 caracteres: o painel limita a 70 (portal/api.mjs), a voz não limita (lib/tarefa.ts, zod sem max).
const PRODUTO = "Óleo diesel B S10 aditivado com 15% de biodiesel (B15), para frota e gerador";
const LOCAL =
  "Fazenda Santa Luzia do Rio Claro, Rodovia MT-010, km 47, à esquerda depois da ponte do Rio Ferro, São José do Rio Claro/MT";
const OBS =
  "Descarregar no tanque aéreo de 30 mil litros; o portão fecha às 17h. Ligar antes para o Seu Valdecir: (66) 99123-4567 ramal 214.";
const NOME_LONGO = "Comercial de Combustíveis e Lubrificantes Irmãos Bortolotto Ltda.";
const NOME_LONGO_B = "Auto Posto e Conveniência Santo Antônio do Leverger Ltda. – ME";
const NOME_CURTO = "Posto JL";

const TAREFA_GRANDE = {
  produto: PRODUTO,
  quantidade: 180000,
  unidade: "litros",
  prazo_falado: "até a quinta-feira da semana que vem, antes da colheita",
  prazo_entrega: "2026-12-17",
  teto_total: 1250000,
  local_entrega: LOCAL,
  observacoes: OBS,
};

const CONFIRMACAO =
  "Então ficou assim: cento e oitenta mil litros de Óleo diesel B S10 aditivado com 15% de biodiesel (B15), para frota e gerador, entregue até quinta-feira, dia dezessete, Fazenda Santa Luzia do Rio Claro, Rodovia MT-010, km 47, à esquerda depois da ponte do Rio Ferro, São José do Rio Claro/MT, pagando no máximo um milhão e duzentos e cinquenta mil reais. Posso ligar pros fornecedores?";

const CONVERSA_PRODUTOR: Fala[] = [
  { quem: "produtor", texto: "Bom dia. Preciso de óleo diesel B S10 aditivado, com quinze por cento de biodiesel, pra frota e pro gerador." },
  { quem: "agente", texto: "Quantos litros?" },
  { quem: "produtor", texto: "Cento e oitenta mil litros." },
  { quem: "agente", texto: "Certo. E precisa até quando?" },
  { quem: "produtor", texto: "Até a quinta-feira da semana que vem, antes da colheita." },
  { quem: "agente", texto: "Até quanto o senhor topa pagar no total?" },
  { quem: "produtor", texto: "Um milhão e duzentos e cinquenta mil." },
  { quem: "agente", texto: CONFIRMACAO },
  {
    quem: "produtor",
    texto:
      "Isso. A nota sai no CNPJ da fazenda, 12.345.678/0001-90, e manda o boleto pro financeiro.fazendasantaluzia.saojosedorioclaro@example.com.",
  },
  { quem: "agente", texto: CONFIRMACAO },
  { quem: "produtor", texto: "Pode ligar." },
  { quem: "agente", texto: "Beleza, vou ligar pros fornecedores e já volto com as propostas." },
];

// Oferta completa do A, com centavos, frete cobrado à parte e preço que caiu duas vezes.
const LIGACAO_A: LigacaoCompra = {
  fornecedor: { id: "a", nome: NOME_LONGO },
  status: "encerrada",
  oferta: {
    preco_unitario: 6.85,
    total_com_frete: 1234567.89,
    frete: "CIF até a sede, mas a balsa do Rio Teles Pires é cobrada à parte",
    frete_valor: 1567.89,
    prazo_falado: "terça que vem, dia dezesseis",
    prazo_entrega: "2026-12-16",
    pagamento: "boleto 30/60/90 dias com entrada de 20% no pix",
  },
  precos: [7.12, 6.98, 6.85],
  conversa: [],
};

const LIGACAO_B_FORA: LigacaoCompra = {
  fornecedor: { id: "b", nome: NOME_CURTO },
  status: "encerrada",
  oferta: {
    preco_unitario: 7.01,
    total_com_frete: 1262400,
    frete: "por conta do fornecedor",
    frete_valor: 0,
    prazo_falado: "dia vinte e um",
    prazo_entrega: "2026-12-21",
    pagamento: "pix",
  },
  precos: [7.01],
  conversa: [],
};

const RECUSADA_B: LigacaoCompra = {
  fornecedor: { id: "b", nome: NOME_CURTO },
  status: "recusada",
  oferta: {},
  precos: [],
  conversa: [],
};

// ---------- a ligação em andamento: B no meio da negociação, com prazo vago ----------

const CONVERSA_B: Fala[] = [
  {
    quem: "agente",
    texto:
      "Alô, boa tarde! Aqui é o assistente de inteligência artificial do Desenrola Agro, ligando em nome de um produtor da região. Ele precisa de cento e oitenta mil litros de diesel S10, entregue até quinta-feira, dia dezessete. Quanto o senhor faz o litro?",
  },
  { quem: "fornecedor", texto: "Oi? Quem fala?" },
  { quem: "agente", texto: "É o assistente de inteligência artificial do Desenrola Agro, ligando por um produtor da região." },
  { quem: "fornecedor", texto: "Ah tá. Cento e oitenta mil? Isso é carreta pra mais de uma semana, hein." },
  { quem: "agente", texto: "É um pedido grande, sim. Quanto o senhor faz o litro nesse volume?" },
  { quem: "fornecedor", texto: "Olha, no S10 aditivado eu tô fazendo seis e noventa e nove." },
  { quem: "agente", texto: "Seis reais e noventa e nove o litro, anotado. Pelo volume, consegue melhorar?" },
  { quem: "fornecedor", texto: "Peraí que eu vou ver com o meu sócio." },
  { quem: "fornecedor", texto: "…" },
  { quem: "fornecedor", texto: "Ele falou que faz seis e setenta e nove se for à vista." },
  { quem: "agente", texto: "Seis reais e setenta e nove à vista, anotado. E pra quando o senhor consegue entregar?" },
  {
    quem: "fornecedor",
    texto: "Semana que vem, se o caminhão voltar de Sinop. Se não voltar, só depois do feriado, aí não tenho como te garantir.",
  },
  { quem: "agente", texto: "Entendi. O produtor precisa até quinta, dia dezessete. Dá pra cravar um dia?" },
  { quem: "fornecedor", texto: "Não dá pra cravar não. Depende do caminhão." },
  { quem: "agente", texto: "Tudo bem. E o frete, fica por conta de quem?" },
  { quem: "fornecedor", texto: "Me fala o endereço de novo?" },
  {
    quem: "agente",
    texto:
      "Fazenda Santa Luzia do Rio Claro, Rodovia MT-010, km 47, à esquerda depois da ponte do Rio Ferro, em São José do Rio Claro.",
  },
  { quem: "fornecedor", texto: "Ah, lá depois da balsa. Aí o frete eu cobro, uns dois mil e pouco." },
  { quem: "agente", texto: "Quanto exatamente de frete, pra eu anotar certinho?" },
];

const LIGACAO_B_ANDANDO: LigacaoCompra = {
  fornecedor: { id: "b", nome: NOME_LONGO_B },
  status: "em_andamento",
  oferta: {
    preco_unitario: 6.79,
    prazo_falado: "semana que vem, se o caminhão voltar de Sinop",
  },
  precos: [6.99, 6.79],
  conversa: CONVERSA_B,
};

// ---------- latência ----------

const LATENCIAS_LONGAS = [
  1420, 1630, 1890, 2210, 1540, 1780, 12345, 1660, 1910, 2480, 1710, 1590, 1830, 2050, 1470, 3920, 1690, 1750, 1880, 2140,
  1620, 1560, 1980,
];

const turnosLongos = (): Turno[] =>
  Array.from({ length: 37 }, (_, i) => {
    const e2e = i === 11 ? 12345 : i === 23 ? null : 1300 + ((i * 397) % 1900);
    return {
      turno: i + 1,
      inicio: `2026-12-07T14:${String(10 + Math.floor(i / 2)).padStart(2, "0")}:00Z`,
      fim: `2026-12-07T14:${String(10 + Math.floor(i / 2)).padStart(2, "0")}:30Z`,
      e2e_ms: e2e,
      segmentos:
        e2e === null
          ? ({} as Record<string, number>)
          : { asr_ttlw: 412 + i * 7, llm_ttfb: (e2e ?? 0) - 1100, llm_ttfs: (e2e ?? 0) - 820, tts_ttfb: 286 + i, transporte: 131 },
    };
  });
const resumoDe = (ms: number[]): Resumo => {
  const s = [...ms].sort((a, b) => a - b);
  const pct = (p: number) => s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
  return { n: s.length, media_ms: Math.round(s.reduce((a, b) => a + b, 0) / s.length), p50_ms: pct(50), p90_ms: pct(90), max_ms: s.at(-1)! };
};
const TURNOS = turnosLongos();
const TURNOS_LONGOS = {
  turnos: TURNOS,
  resumo: resumoDe(TURNOS.map((t) => t.e2e_ms).filter((x): x is number => x !== null)),
};

// ---------- os estados do toggle ----------

export const VOZ: Record<string, FixtureVoz> = {
  // Esperando o "fecha": nomes longos, total de R$ 1.234.567,89, os dois selos de descarte no B.
  pior: {
    tarefa: {
      tarefa: TAREFA_GRANDE,
      faltando: [],
      completa: true,
      conversa: CONVERSA_PRODUTOR,
      compra: {
        estado: "OFERTAS_COLETADAS",
        comparacao: {
          recomendada: "a",
          avaliadas: [
            { id: "a", nome: NOME_LONGO, total: 1234567.89, prazo: "2026-12-16", marcas: ["recomendada"] },
            {
              id: "b",
              nome: NOME_CURTO,
              total: 1262400,
              prazo: "2026-12-21",
              marcas: ["fora_do_prazo", "acima_do_teto"],
              motivo: "entrega depois do prazo e acima do teto",
            },
          ],
        },
        frase:
          "O A sai por um milhão e duzentos e trinta e quatro mil quinhentos e sessenta e sete reais e oitenta e nove, com entrega no dia dezesseis. O B só entrega no dia vinte e um, depois do prazo. Fecho com o A?",
        ligacoes: [LIGACAO_A, LIGACAO_B_FORA],
      },
    },
    latencias: LATENCIAS_LONGAS,
    turnos: null,
  },

  // B no meio da ligação, com prazo vago e frete por combinar; a latência da Agora com 37 turnos.
  ligando: {
    tarefa: {
      tarefa: TAREFA_GRANDE,
      faltando: [],
      completa: true,
      conversa: CONVERSA_PRODUTOR,
      compra: { estado: "LIGANDO_B", ligacoes: [LIGACAO_A, LIGACAO_B_ANDANDO] },
    },
    latencias: LATENCIAS_LONGAS,
    turnos: TURNOS_LONGOS,
    status: "Sessão encerrada. Agente A3F9C1E7B2D84F6A9C0E1B2D3F4A5B6C.",
  },

  // Pedido pela metade: produto técnico, local e observação longos, três campos faltando, e o erro da Agora.
  pedido: {
    tarefa: {
      tarefa: { produto: PRODUTO, prazo_falado: "lá pelo fim do mês, depois da colheita", local_entrega: LOCAL, observacoes: OBS },
      faltando: ["quantidade", "unidade", "prazo_entrega", "teto_total"],
      completa: false,
      conversa: CONVERSA_PRODUTOR.slice(0, 1),
      compra: { estado: "CRIADA", ligacoes: [] },
    },
    latencias: [],
    turnos: null,
    erro:
      'Falha ao iniciar o agente (502): {"detail":"upstream connect error or disconnect/reset before headers. reset reason: connection timeout","reason":"InternalServerError","request_id":"9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f"}',
  },

  // Nenhuma proposta: o A sem estoque, o B não atendeu. Conversa vazia, nada medido.
  nenhuma: {
    tarefa: {
      tarefa: TAREFA_GRANDE,
      faltando: [],
      completa: true,
      conversa: [],
      compra: {
        estado: "AGUARDANDO_APROVACAO",
        comparacao: {
          avaliadas: [
            {
              id: "a",
              nome: NOME_LONGO,
              marcas: ["sem_oferta"],
              motivo: "não tem oferta: o caminhão-tanque está parado na oficina em Sinop e só volta depois do dia vinte",
            },
            { id: "b", nome: NOME_CURTO, marcas: ["sem_oferta"], motivo: "não atendeu" },
          ],
        },
        frase:
          "O A não tem oferta: o caminhão-tanque está parado na oficina em Sinop e só volta depois do dia vinte. O B não atendeu. Nenhum serviu. Quer que eu cancele a compra?",
        ligacoes: [
          {
            ...LIGACAO_A,
            oferta: {},
            precos: [],
            indisponivel: { motivo: "o caminhão-tanque está parado na oficina em Sinop e só volta depois do dia vinte" },
          },
          RECUSADA_B,
        ],
      },
    },
    latencias: [],
    turnos: null,
  },

  // Uma proposta só, e cada contador em 1: 1 fala, 1 resposta medida, 1 turno. Teto e total com centavos.
  uma: {
    tarefa: {
      tarefa: { produto: "diesel", quantidade: 2000, unidade: "litros", prazo_falado: "amanhã", prazo_entrega: "2026-12-08", teto_total: 14999.9 },
      faltando: [],
      completa: true,
      conversa: [{ quem: "produtor", texto: "Fecha." }],
      compra: {
        estado: "AGUARDANDO_APROVACAO",
        comparacao: {
          recomendada: "a",
          avaliadas: [
            { id: "a", nome: "Distribuidora Boa Vista", total: 14287.5, prazo: "2026-12-08", marcas: ["recomendada"] },
            { id: "b", nome: NOME_CURTO, marcas: ["sem_oferta"], motivo: "não atendeu" },
          ],
        },
        frase: "O A sai por catorze mil duzentos e oitenta e sete reais e cinquenta, com entrega na terça. O B não atendeu. Fecho com o A?",
        ligacoes: [
          {
            fornecedor: { id: "a", nome: "Distribuidora Boa Vista" },
            status: "encerrada",
            oferta: { preco_unitario: 7.14375, total_com_frete: 14287.5, frete: "por conta do fornecedor", frete_valor: 0, prazo_entrega: "2026-12-08", pagamento: "pix" },
            precos: [7.14375],
            conversa: [],
          },
          RECUSADA_B,
        ],
      },
    },
    latencias: [1540],
    turnos: {
      turnos: [{ turno: 1, inicio: "2026-12-07T14:10:00Z", fim: "2026-12-07T14:10:04Z", e2e_ms: 1540, segmentos: { asr_ttlw: 410, llm_ttfb: 820 } }],
      resumo: { n: 1, media_ms: 1540, p50_ms: 1540, p90_ms: 1540, max_ms: 1540 },
    },
  },

  // Fechada com o nome longo e o total grande.
  fechada: {
    tarefa: {
      tarefa: TAREFA_GRANDE,
      faltando: [],
      completa: true,
      conversa: [...CONVERSA_PRODUTOR, { quem: "produtor", texto: "Fecha com o A." }],
      compra: {
        estado: "FECHADA",
        fechada_com: "a",
        comparacao: {
          recomendada: "a",
          avaliadas: [
            { id: "a", nome: NOME_LONGO, total: 1234567.89, prazo: "2026-12-16", marcas: ["recomendada"] },
            {
              id: "b",
              nome: NOME_CURTO,
              total: 1262400,
              prazo: "2026-12-21",
              marcas: ["fora_do_prazo", "acima_do_teto"],
              motivo: "entrega depois do prazo e acima do teto",
            },
          ],
        },
        ligacoes: [LIGACAO_A, LIGACAO_B_FORA],
      },
    },
    latencias: LATENCIAS_LONGAS,
    turnos: null,
  },
};

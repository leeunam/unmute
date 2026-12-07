// Fixtures de pior caso do celular do fornecedor (/fornecedor/a?data=…). Só em desenvolvimento (import dinâmico
// em app/fornecedor/[id]/page.tsx). O `visao` tem o formato de GET /api/chamada; o resto é o estado local da página.
import type { Resumo } from "@/lib/resumo";

type Turno = { turno: number; inicio: string; fim: string; e2e_ms: number | null; segmentos: Record<string, number> };
export type FixtureFornecedor = {
  visao: { status: "livre" | "tocando" | "em_andamento" | "encerrada" | "recusada"; chamador?: string; descricao?: string };
  fase: "espera" | "conectando" | "falando" | "desligando" | "fim";
  segundos: number;
  agenteFalando: boolean;
  status: string;
  erro: string;
  turnos: { turnos: Turno[]; resumo: Resumo } | null;
};

// O que GET /api/chamada manda hoje (lib/negociacao.ts visaoFornecedor): chamador e descrição fixos.
const QUEM = { chamador: "Desenrola Agro", descricao: "Assistente de inteligência artificial" };

// Uma ligação longa de verdade: 12 turnos, um travado em 12,3 s, um sem medida.
const TURNOS: Turno[] = Array.from({ length: 12 }, (_, i) => {
  const e2e = i === 4 ? 12345 : i === 9 ? null : 1400 + ((i * 433) % 1700);
  return {
    turno: i + 1,
    inicio: `2026-12-07T14:2${Math.floor(i / 6)}:00Z`,
    fim: `2026-12-07T14:2${Math.floor(i / 6)}:30Z`,
    e2e_ms: e2e,
    segmentos: e2e === null ? ({} as Record<string, number>) : { asr_ttlw: 430 + i * 9, llm_ttfb: e2e - 1150, llm_ttfs: e2e - 860, tts_ttfb: 290 + i, transporte: 128 },
  };
});
const medidos = TURNOS.map((t) => t.e2e_ms).filter((x): x is number => x !== null).sort((a, b) => a - b);

export const FORNECEDOR: Record<string, FixtureFornecedor> = {
  tocando: { visao: { status: "tocando", ...QUEM }, fase: "espera", segundos: 0, agenteFalando: false, status: "", erro: "", turnos: null },
  // Ligação de 12 min 47 s, o agente falando.
  ligacao: {
    visao: { status: "em_andamento", ...QUEM },
    fase: "falando",
    segundos: 767,
    agenteFalando: true,
    status: "",
    erro: "",
    turnos: null,
  },
  // Depois de desligar: a linha de situação com o id do agente e a latência da Agora.
  encerrada: {
    visao: { status: "encerrada", ...QUEM },
    fase: "fim",
    segundos: 767,
    agenteFalando: false,
    status: "Sessão encerrada. Agente A3F9C1E7B2D84F6A9C0E1B2D3F4A5B6C.",
    erro: "",
    turnos: {
      turnos: TURNOS,
      resumo: {
        n: medidos.length,
        media_ms: Math.round(medidos.reduce((a, b) => a + b, 0) / medidos.length),
        p50_ms: medidos[Math.floor(medidos.length / 2)],
        p90_ms: medidos[Math.floor(medidos.length * 0.9)],
        max_ms: medidos.at(-1)!,
      },
    },
  },
  recusada: { visao: { status: "recusada", ...QUEM }, fase: "espera", segundos: 0, agenteFalando: false, status: "", erro: "", turnos: null },
  // Atender falhou: o erro cru que /api/chamada devolve quando a Agora recusa.
  erro: {
    visao: { status: "tocando", ...QUEM },
    fase: "espera",
    segundos: 0,
    agenteFalando: false,
    status: "",
    erro:
      'Falha ao atender (502): Agora 409 {"detail":"task conflict: agent desenrola-negociador-a-1765117200000 already running in channel desenrola-forn-a-9f8e7d6c5b4a","reason":"TaskConflict"}',
    turnos: null,
  },
};

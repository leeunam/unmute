// LLM pelo gateway da feita.ai (compatível com OpenAI e Anthropic).
// Descoberto no próprio app: feita.ai/ai-gateway, base https://api.feita.ai/gateway/v1.
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export const FEITA_GATEWAY = "https://api.feita.ai/gateway/v1";

export function feitaModelId() {
  // Fase 2 (TESTES.md, seção 9): com a tool criar_tarefa, o Gemini Flash Lite acerta a
  // tarefa em todas as rodadas. O Nemotron é mais rápido, mas pula a tool, inventa o
  // produto e ignora tool_choice "required" no gateway da feita.
  return process.env.FEITA_MODEL || "google/gemini-3.5-flash-lite";
}

/** As chaves do gateway, na ordem: FEITA_API_KEYS (separadas por vírgula) ou só a FEITA_API_KEY. */
export function feitaChaves(): string[] {
  const lista = (process.env.FEITA_API_KEYS || process.env.FEITA_API_KEY || "").split(",").map((c) => c.trim()).filter(Boolean);
  return [...new Set(lista)];
}

/** Status de chave sem crédito (402), desativada (403) ou inválida (401): a chave fica fora e vai a próxima. */
const STATUS_DE_CHAVE = new Set([401, 402, 403]);
const FORA_MS = 60 * 60 * 1000;
// Até quando cada chave fica fora. No globalThis para todas as rotas verem o mesmo mapa.
const g = globalThis as { __feitaForaAte?: Map<string, number> };
const foraAte = (g.__feitaForaAte ??= new Map());
const prefixo = (chave: string) => `${chave.slice(0, 8)}…`;

/** Só para os testes. */
export function zerarChavesFora() {
  foraAte.clear();
}

/** A ordem de tentativa: as que não estão fora; se todas estiverem, todas mesmo assim, a que volta antes primeiro. */
function ordemDasChaves(): string[] {
  const agora = Date.now();
  const chaves = feitaChaves();
  const livres = chaves.filter((c) => (foraAte.get(c) ?? 0) <= agora);
  return livres.length ? livres : [...chaves].sort((a, b) => foraAte.get(a)! - foraAte.get(b)!);
}

/**
 * fetch do provedor: manda a requisição com a 1ª chave que não está fora. Se o gateway responder 401, 402 ou 403,
 * a chave fica fora por 1 hora e a mesma requisição sai de novo, na hora, com a próxima. Se todas falharem, devolve
 * a última resposta de erro: o AI SDK vira um erro com esse status, e comReserva fala do problema técnico.
 */
const fetchComRodizio: typeof fetch = async (url, init) => {
  const chaves = ordemDasChaves();
  let resposta: Response | undefined;
  for (const [i, chave] of chaves.entries()) {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${chave}`);
    resposta = await globalThis.fetch(url, { ...init, headers });
    if (!STATUS_DE_CHAVE.has(resposta.status)) return resposta;
    foraAte.set(chave, Date.now() + FORA_MS);
    const proxima = chaves[i + 1];
    console.error(
      `[feita] chave ${prefixo(chave)} deu ${resposta.status}, fora por 1 h; ${proxima ? `trocando para ${prefixo(proxima)}` : "não sobrou chave"}`,
    );
    if (proxima) await resposta.body?.cancel();
  }
  return resposta ?? globalThis.fetch(url, init);
};

export const feita = createOpenAICompatible({
  name: "feita",
  baseURL: FEITA_GATEWAY,
  fetch: fetchComRodizio,
});

/** O erro do AI SDK veio de chave (401, 402 ou 403)? Só chega aqui depois de todas as chaves falharem. */
export function erroDeChave(erro: unknown): boolean {
  for (let e = erro, i = 0; e && typeof e === "object" && i < 4; i++) {
    const { statusCode, lastError, cause } = e as { statusCode?: number; lastError?: unknown; cause?: unknown };
    if (statusCode !== undefined && STATUS_DE_CHAVE.has(statusCode)) return true;
    e = lastError ?? cause;
  }
  return false;
}

// Raciocínio custa latência na voz. Haiku 5.5 e Nemotron aceitam desligar;
// Sonnet/Opus/Fable 5.x e Gemini exigem raciocínio, então vai o mínimo.
// FEITA_REASONING (JSON) sobrescreve. Medições em TESTES.md.
export function feitaReasoning(modelo: string): Record<string, unknown> {
  if (process.env.FEITA_REASONING) return JSON.parse(process.env.FEITA_REASONING);
  const obrigatorio = /^google\/|claude-(sonnet|opus|fable)/.test(modelo);
  return obrigatorio ? { effort: "minimal" } : { enabled: false };
}

/** Modelo da 2ª tentativa, quando o gateway dá erro na 1ª: outro provedor, rápido e sem raciocínio. */
export function feitaModeloReserva() {
  return process.env.FEITA_MODELO_RESERVA || "nvidia/nemotron-3-super-120b-a12b";
}

/**
 * Rede de segurança das rotas de LLM: repassa as partes do stream da 1ª tentativa. Se ela der erro (ex.: 400 do
 * gateway, ou "Internal error" depois de texto degenerado) antes de a rota falar qualquer coisa e antes de
 * qualquer tool, tenta uma vez de novo com `segunda` (outro modelo). `recomecar` limpa o que a rota juntou da 1ª.
 * Se a 2ª também falhar, a rota cai na fala de reserva dela. Interrupção (abort) não tenta de novo.
 * Se o erro for de chave (todas as chaves falharam com 401/402/403), não tenta outro modelo: chama `semChave` e a
 * rota fala PROBLEMA_TECNICO em vez de perguntar de novo.
 */
export async function* comReserva<P extends { type: string }>(
  primeira: () => AsyncIterable<P>,
  segunda: () => AsyncIterable<P>,
  rotulo: string,
  op: { signal?: AbortSignal; falou: () => boolean; recomecar?: () => void; semChave?: () => void },
): AsyncGenerator<P> {
  let usouTool = false;
  let erro: unknown = undefined;
  const podeRepetir = () => !usouTool && !op.falou();
  try {
    for await (const p of primeira()) {
      if (p.type === "error" && podeRepetir()) {
        erro = (p as unknown as { error: unknown }).error;
        break;
      }
      if (p.type === "tool-call") usouTool = true;
      yield p;
    }
  } catch (e) {
    if (!podeRepetir()) throw e;
    erro = e;
  }
  if (erro === undefined || op.signal?.aborted) return;
  if (erroDeChave(erro)) {
    console.error(`[${rotulo}] todas as chaves da feita falharam; sem LLM neste turno`);
    op.semChave?.();
    return;
  }
  const motivo = erro instanceof Error ? erro.message : String(erro);
  console.error(`[${rotulo}] 1ª tentativa falhou (${motivo}); 2ª com ${feitaModeloReserva()}`);
  op.recomecar?.();
  for await (const p of segunda()) {
    if (p.type === "error" && erroDeChave((p as unknown as { error: unknown }).error)) {
      op.semChave?.();
      continue;
    }
    yield p;
  }
}

/** A fala quando nenhuma chave da feita funciona: melhor do que perguntar em círculo. */
export const PROBLEMA_TECNICO = "Desculpa, tô com um problema técnico aqui, já já volto.";

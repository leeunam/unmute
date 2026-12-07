// Rodízio das chaves da feita.ai (lib/feita.ts), sem LLM: o fetch é falso e responde pelo Authorization.
// Uso: npx --yes tsx --test scripts/rotacao-chaves.test.ts
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { feitaChaves, PROBLEMA_TECNICO, zerarChavesFora } from "../lib/feita";
import { resetarCompra } from "../lib/compra";
import { resetar } from "../lib/tarefa";
import { POST } from "../app/api/llm/chat/completions/route";

// resetarCompra() abre o SQLite do painel (onde mora a compra): aqui, num arquivo temporário.
process.env.CAMPO_DB ??= join(mkdtempSync(join(tmpdir(), "desenrola-chaves-")), "campo.sqlite");

const fetchOriginal = globalThis.fetch;
type Chamada = { chave: string; modelo: string };
let chamadas: Chamada[] = [];

// Resposta mínima de chat completions em SSE: o modelo chama criar_tarefa com o produto, como no gateway de verdade.
const sse = () =>
  [
    {
      choices: [
        {
          index: 0,
          delta: {
            role: "assistant",
            tool_calls: [{ index: 0, id: "c1", type: "function", function: { name: "criar_tarefa", arguments: '{"produto":"diesel"}' } }],
          },
          finish_reason: null,
        },
      ],
    },
    { choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] },
  ]
    .map((c) => `data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", created: 1, model: "m", ...c })}\n\n`)
    .join("") + "data: [DONE]\n\n";

/** O gateway falso: `status[chave]` diz o que cada chave recebe; a que não está no mapa responde 200. */
function gateway(status: Record<string, number>) {
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const chave = new Headers(init?.headers).get("authorization")!.replace("Bearer ", "");
    chamadas.push({ chave, modelo: JSON.parse(String(init?.body)).model });
    const s = status[chave];
    if (s) return new Response(JSON.stringify({ error: { message: "insufficient_credits" } }), { status: s });
    return new Response(sse(), { headers: { "Content-Type": "text/event-stream" } });
  }) as typeof fetch;
}

/** Um turno da rota do produtor; devolve o texto que iria para a voz. */
async function turno(fala: string) {
  const req = new Request("http://localhost/api/llm/chat/completions", {
    method: "POST",
    body: JSON.stringify({
      messages: [
        { role: "system", content: "sistema" },
        { role: "assistant", content: "Oi! O que o senhor precisa?" },
        { role: "user", content: fala },
      ],
    }),
  });
  const corpo = await (await POST(req as never)).text();
  return corpo
    .split("\n")
    .filter((l) => l.startsWith("data: {"))
    .map((l) => JSON.parse(l.slice(6)).choices[0].delta.content ?? "")
    .join("");
}

beforeEach(() => {
  delete process.env.LLM_PROXY_SECRET;
  zerarChavesFora();
  resetar();
  resetarCompra();
  chamadas = [];
});
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

test("FEITA_API_KEYS separa por vírgula; sem ela vale a FEITA_API_KEY", () => {
  process.env.FEITA_API_KEYS = " k1 , k2,,k3 ";
  assert.deepEqual(feitaChaves(), ["k1", "k2", "k3"]);
  delete process.env.FEITA_API_KEYS;
  process.env.FEITA_API_KEY = "so-uma";
  assert.deepEqual(feitaChaves(), ["so-uma"]);
});

test("402 na 1ª chave: a mesma chamada sai na hora com a 2ª, e a 1ª fica fora", async () => {
  process.env.FEITA_API_KEYS = "chave-um-402,chave-dois-ok,chave-tres-ok";
  gateway({ "chave-um-402": 402 });
  const fala = await turno("Quero encomendar diesel.");
  assert.deepEqual(
    chamadas.map((c) => c.chave),
    ["chave-um-402", "chave-dois-ok"],
  );
  assert.equal(chamadas[0].modelo, chamadas[1].modelo, "troca de chave antes de trocar de modelo");
  assert.equal(fala, "Quantos litros?");

  // No turno seguinte, a 1ª nem é tentada (fora por 1 hora).
  chamadas = [];
  await turno("Quero encomendar diesel.");
  assert.equal(chamadas[0].chave, "chave-dois-ok");
});

test("403 (chave desativada) também troca", async () => {
  process.env.FEITA_API_KEYS = "chave-desativada,chave-boa";
  gateway({ "chave-desativada": 403 });
  await turno("Quero encomendar diesel.");
  assert.deepEqual(
    chamadas.map((c) => c.chave),
    ["chave-desativada", "chave-boa"],
  );
});

test("todas as chaves falham: fala do problema técnico, sem tentar o Nemotron", async () => {
  process.env.FEITA_API_KEYS = "morta-1,morta-2,morta-3";
  gateway({ "morta-1": 402, "morta-2": 403, "morta-3": 401 });
  const fala = await turno("Quero encomendar diesel.");
  assert.equal(fala, PROBLEMA_TECNICO);
  assert.deepEqual(
    chamadas.map((c) => c.chave),
    ["morta-1", "morta-2", "morta-3"],
  );
  assert.equal(new Set(chamadas.map((c) => c.modelo)).size, 1, "não troca de modelo quando o problema é chave");
});

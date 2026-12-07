// O que a pessoa lê quando algo falha na chamada. Mensagem técnica (JSON da Agora, status HTTP, nome de
// variável) vira uma frase do produto, e o detalhe vai para o console de quem depura. As mensagens que o
// próprio app escreve para a pessoa (curtas, sem JSON) passam como estão.

const TECNICA = /[{}[\]]|→|\bAgora\b|\(\d{3}\)|\.env|https?:\/\//;

export function paraAPessoa(e: unknown, frase: string): string {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  if (!msg) return "";
  if (/NotAllowedError|Permission denied|permission/i.test(msg)) {
    console.error("[chamada]", msg);
    return "O navegador não liberou o microfone. Libere o microfone para este site e tente de novo.";
  }
  if (TECNICA.test(msg) || msg.length > 160) {
    console.error("[chamada]", msg);
    return frase;
  }
  return msg;
}

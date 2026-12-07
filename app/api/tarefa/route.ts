import { NextResponse } from "next/server";
import { resetarCompra, semQuebrar, visaoCompra } from "@/lib/compra";
import { estado, resetar } from "@/lib/tarefa";
import { restaurarPrecosExemplo } from "@/portal/voz.mjs";

// GET: a tarefa em memória, a conversa e a compra com as ligações (a página consulta a cada 500 ms).
// POST: zera a demo: tarefa, compra e a memória de preços, que volta ao exemplo (o A fez R$ 5,89). É o que os testes
// em texto, o demo-voz.sh e o deploy chamam antes de cada ensaio. /api/sessao zera tarefa e compra, mas não a
// memória: comprar de novo na mesma demo lembra o preço que acabou de fechar.
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ...estado(), compra: visaoCompra() });
}

export async function POST() {
  resetar();
  resetarCompra();
  semQuebrar("voltar a memória de preços ao exemplo", restaurarPrecosExemplo);
  return NextResponse.json(estado());
}

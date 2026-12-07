// Protótipo só de desenvolvimento: o painel real (/painel) num quadro do tamanho da tela, com o toggle de pior caso.
// Cada posição entra numa conta semeada no SQLite de teste (scripts/pior-caso/painel.mjs). Em produção, 404.
import { notFound } from "next/navigation";
import dynamic from "next/dynamic";

const AlternarPainel =
  process.env.NODE_ENV !== "production" ? dynamic(() => import("@/components/dev/alternar-dados").then((m) => m.AlternarPainel)) : null;

type Busca = Promise<Record<string, string | string[] | undefined>>;

export default async function PainelPiorCaso({ searchParams }: { searchParams: Busca }) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const data = typeof q.data === "string" ? q.data : "pior";
  const perfil = q.perfil === "cooperativa" ? "cooperativa" : "produtor";
  return (
    <main style={{ position: "fixed", inset: 0 }}>
      <iframe
        title="Painel com dados de pior caso"
        src={`/api/dev/painel?data=${encodeURIComponent(data)}&perfil=${perfil}`}
        style={{ width: "100%", height: "100%", border: 0 }}
      />
      {AlternarPainel && <AlternarPainel />}
    </main>
  );
}

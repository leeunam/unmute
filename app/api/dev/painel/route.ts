// Só em desenvolvimento: entra no painel com a conta de um estado de pior caso (scripts/pior-caso/painel.mjs) e
// redireciona para /painel. Em produção, 404. Recusa qualquer banco que não seja o de teste (CAMPO_DB com «pior-caso»).
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // Em produção o bloco some (e a semente nem entra no bundle): 404.
  if (process.env.NODE_ENV !== "production") {
    const q = req.nextUrl.searchParams;
    try {
      const { entrar } = await import("../../../../scripts/pior-caso/painel.mjs");
      const s = await entrar(q.get("data") ?? "pior", q.get("perfil") ?? "produtor");
      const r = NextResponse.redirect(new URL("/painel", req.url));
      r.headers.set("Set-Cookie", `campo=${s}; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400`);
      return r;
    } catch (e) {
      return new NextResponse(e instanceof Error ? e.message : String(e), { status: 409 });
    }
  }
  return new NextResponse(null, { status: 404 });
}

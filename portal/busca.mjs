// Contatos institucionais conferidos em 06/12/2026. Não implicam parceria nem autorização para ligar.
const catalogo = [
  {
    nome: "TRR Rio Bonito",
    cidades: ["Sorriso", "Rondonópolis", "Nova Ubiratã", "Porto dos Gaúchos"],
    fonte: "https://linktr.ee/trrriobonito",
    contato: "Canal de vendas no site",
  },
  {
    nome: "Ecodiesel TRR",
    cidades: ["Lucas do Rio Verde", "Rondonópolis", "Campo Verde", "Matupá", "Barra do Garças"],
    fonte: "https://www.ecodieseltrr.com.br/fale-conosco/",
    contato: "(65) 3549-1777",
  },
];
export const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
export async function buscar(cidade, uf, produto, key = process.env.BRAVE_SEARCH_API_KEY, fetcher = fetch) {
  const locais =
    uf === "MT" && /diesel/.test(norm(produto))
      ? catalogo
          .filter((x) => x.cidades.some((c) => norm(c) === norm(cidade)))
          .map(({ nome, fonte, contato }) => ({ nome, fonte, contato, cidade, origem: "Diretório regional" }))
      : [];
  let modo = "Diretório regional consultado. A busca na web está desativada.";
  const lista = [...locais];
  if (key) {
    try {
      const url = new URL("https://api.search.brave.com/res/v1/web/search");
      url.search = new URLSearchParams({
        q: `fornecedor ${produto} entrega fazenda "${cidade}" ${uf} contato`,
        count: "6",
        country: "BR",
      }).toString();
      const res = await fetcher(url, {
        headers: { "X-Subscription-Token": key, Accept: "application/json" },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) throw Error();
      const { web } = await res.json();
      for (const r of web?.results ?? []) {
        if (typeof r.url !== "string" || !r.url.startsWith("https://") || typeof r.title !== "string")
          continue;
        const host = new URL(r.url).hostname.replace(/^www\./, "");
        if (lista.some((x) => new URL(x.fonte).hostname.replace(/^www\./, "") === host)) continue;
        lista.push({
          nome: r.title.replace(/<[^>]+>/g, "").slice(0, 100),
          cidade,
          fonte: r.url,
          contato: "Conferir no site",
          origem: "Resultado web a verificar",
        });
      }
      modo = "Busca na web e no diretório regional concluída.";
    } catch {
      modo = "Web indisponível. Exibindo apenas o diretório regional.";
    }
  }
  return { modo, lista };
}

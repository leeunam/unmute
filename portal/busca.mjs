// Diretório de exemplo: empresas FICTÍCIAS, só para a demonstração. O repositório é público, então
// nada de empresa, telefone ou pessoa real aqui. Uma lista real precisa de autorização de cada empresa.
const catalogo = [
  {
    nome: "Revenda Exemplo Norte (fictícia)",
    cidades: ["Sorriso", "Rondonópolis", "Nova Ubiratã", "Porto dos Gaúchos"],
    fonte: "https://example.com/revenda-exemplo-norte",
    contato: "Contato fictício",
  },
  {
    nome: "Distribuidora Exemplo Sul (fictícia)",
    cidades: ["Lucas do Rio Verde", "Rondonópolis", "Campo Verde", "Matupá", "Barra do Garças"],
    fonte: "https://example.com/distribuidora-exemplo-sul",
    contato: "Contato fictício",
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
          .map(({ nome, fonte, contato, cidades }) => ({
            nome,
            fonte,
            contato,
            // A grafia do diretório ("Rondonópolis"), não a digitada ("rondonopolis"): salvar duas vezes o mesmo
            // fornecedor, com e sem acento, criaria dois cadastros (a chave única não ignora acento).
            cidade: cidades.find((c) => norm(c) === norm(cidade)),
            origem: "Diretório de exemplo (fictício)",
          }))
      : [];
  let modo = "Diretório de exemplo consultado: as empresas são fictícias. A busca na web está desativada.";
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
      modo = "Busca na web e no diretório de exemplo concluída.";
    } catch {
      modo = "Web indisponível. Exibindo apenas o diretório de exemplo.";
    }
  }
  return { modo, lista };
}

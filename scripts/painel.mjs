// Modo sem dependências para ensaio. No deploy completo, o Next serve o mesmo HTML e a mesma API.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { handle } from "../portal/api.mjs";
const host = process.env.HOST || "127.0.0.1",
  port = Number(process.env.PORT || 3100);
const files = {
  "/painel": "index.html",
  "/painel/index.html": "index.html",
  "/painel/painel.js": "painel.js",
  "/painel/painel.css": "painel.css",
  "/painel/modelo-fornecedores.csv": "modelo-fornecedores.csv",
  "/painel/modelo-clientes.csv": "modelo-clientes.csv",
};
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://local").pathname;
    if (path === "/api/campo") {
      let bytes = 0,
        chunks = [];
      for await (const c of req) {
        bytes += c.length;
        if (bytes > 100000) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(c);
      }
      const r = await handle(
        new Request("http://" + req.headers.host + req.url, {
          method: req.method,
          headers: req.headers,
          ...(req.method === "POST" ? { body: Buffer.concat(chunks) } : {}),
        }),
      );
      res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
      return;
    }
    // A voz precisa do app completo (npm start): aqui a raiz só explica isso e leva ao painel.
    if (path === "/") {
      res
        .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        .end(
          [
            '<html lang="pt-BR"><meta name="viewport" content="width=device-width,initial-scale=1">',
            '<title>Demonstração de voz</title><link rel="stylesheet" href="/painel/painel.css">',
            '<main class="shell"><article class="card login"><h1>Demonstração de voz</h1>',
            "<p>Este ensaio local roda só o painel. A negociação por voz precisa do app completo",
            " (<code>npm start</code>), de microfone e dos serviços externos.</p>",
            '<a href="/painel">Abrir o painel de compras</a></article></main></html>',
          ].join(""),
        );
      return;
    }
    if (!Object.hasOwn(files, path)) {
      res.writeHead(404).end();
      return;
    }
    const name = files[path],
      ext = name.split(".").pop(),
      types = { js: "text/javascript", css: "text/css", html: "text/html", csv: "text/csv" };
    res
      .writeHead(200, { "Content-Type": types[ext] + "; charset=utf-8" })
      .end(await readFile(new URL("../public/painel/" + name, import.meta.url)));
  } catch {
    res.writeHead(500).end("Falha no painel.");
  }
}).listen(port, host, () => console.log(`Painel em http://${host}:${port}`));

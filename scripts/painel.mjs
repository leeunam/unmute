// Modo sem dependências para ensaio. No deploy completo, o Next serve o mesmo HTML e a mesma API.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { handle } from "../portal/api.mjs";
const host = process.env.HOST || "127.0.0.1",
  port = Number(process.env.PORT || 3100);
const files = {
  "/": "index.html",
  "/campo/index.html": "index.html",
  "/campo/painel.js": "painel.js",
  "/campo/painel.css": "painel.css",
  "/campo/modelo.csv": "modelo.csv",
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
    if (path === "/voz") {
      res
        .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        .end(
          '<html lang="pt-BR"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demonstração de voz</title><link rel="stylesheet" href="/campo/painel.css"><main class="shell"><article class="card login"><h1>Demonstração de voz</h1><p>O ensaio local funciona sem internet. A negociação por voz precisa da versão completa, de microfone e dos serviços externos.</p><p><a href="https://desenrola.daviduarte.com.br">Abrir o domínio da demonstração</a></p><a href="/">Voltar ao painel</a></article></main></html>',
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
      .end(await readFile(new URL("../public/campo/" + name, import.meta.url)));
  } catch {
    res.writeHead(500).end("Falha no painel.");
  }
}).listen(port, host, () => console.log(`Painel em http://${host}:${port}`));

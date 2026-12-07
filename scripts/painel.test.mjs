import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
const dir = mkdtempSync(join(tmpdir(), "desenrola-"));
process.env.CAMPO_DB = join(dir, "campo.db");
delete process.env.BRAVE_SEARCH_API_KEY;
const { handle } = await import("../portal/api.mjs");
const { criarOrg, password } = await import("../portal/store.mjs");
const { buscar } = await import("../portal/busca.mjs");
async function call(body, cookie = "", extra = {}) {
  const r = await handle(
    new Request(
      "http://local/api/campo",
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json", cookie, ...extra },
            body: JSON.stringify(body),
          }
        : { headers: { cookie } },
    ),
  );
  return { s: r.status, b: await r.json(), c: r.headers.get("set-cookie")?.split(";")[0] };
}
let p, c, other, pid, offer, late, real, inv, member, contact;
const cont = {
  tipo: "fornecedor",
  nome: "Fornecedor teste",
  cidade: "Sorriso",
  uf: "MT",
  canal: "teste@example.org",
};
await test("visitante não vê registros ou grava pedidos", async () => {
  assert.equal((await call()).b.usuario, null);
  assert.equal((await call({ acao: "pedido" })).s, 401);
});
await test("demo cria sessão isolada e cooperativas diferentes", async () => {
  p = (await call({ acao: "demo", papel: "produtor" })).c;
  other = (await call({ acao: "demo", papel: "produtor" })).c;
  assert.equal((await call(null, p)).b.usuario.papel, "produtor");
});
await test("lote de contatos idempotente e transacional", async () => {
  assert.equal((await call({ acao: "contatos", itens: [cont, cont] }, p)).b.qtd, 1);
  assert.equal(
    (
      await call(
        {
          acao: "contatos",
          itens: [
            { ...cont, nome: "Outro" },
            { ...cont, uf: "XX" },
          ],
        },
        p,
      )
    ).s,
    400,
  );
  assert.equal((await call(null, p)).b.contatos.length, 1);
  assert.equal((await call(null, other)).b.contatos.length, 0);
  contact = (await call(null, p)).b.contatos[0].id;
});
await test("busca regional filtra insumo, cidade e estado, com origem", async () => {
  const b = await buscar("Rondonopolis", "MT", "diesel S10");
  assert.equal(b.lista.length, 2);
  assert.ok(b.lista.every((x) => x.fonte.startsWith("https:")));
  assert.ok(b.lista.every((x) => x.cidade === "Rondonópolis"), "a cidade sai com a grafia do diretório, não a digitada");
  assert.equal((await buscar("Sorriso", "SP", "Diesel")).lista.length, 0);
  assert.equal((await buscar("Sorriso", "MT", "Farelo")).lista.length, 0);
});
await test("busca web usa consulta, identifica origem e preserva diretório em falha", async () => {
  const b = await buscar("Sorriso", "MT", "diesel", "teste", async (u) => {
    assert.match(u.searchParams.get("q"), /Sorriso/);
    return Response.json({ web: { results: [{ url: "https://example.org", title: "Revenda" }] } });
  });
  assert.equal(b.lista.length, 2);
  const f = await buscar("Sorriso", "MT", "diesel", "teste", async () => new Response(null, { status: 503 }));
  assert.equal(f.lista.length, 1);
  assert.match(f.modo, /indisponível/);
});
await test("exemplo reprodutível inclui uma opção barata inelegível", async () => {
  pid = (await call({ acao: "exemplo" }, p)).b.id;
  const pedido = (await call(null, p)).b.pedidos[0];
  late = pedido.ofertas[0].id;
  offer = pedido.ofertas[1].id;
  assert.ok(pedido.ofertas[0].total < pedido.ofertas[1].total && pedido.ofertas[0].entrega > pedido.prazo);
});
await test("aprovação exige dono, prazo, teto e decisão única", async () => {
  assert.equal((await call({ acao: "aprovar", id: pid, oferta: offer }, other)).s, 404);
  assert.equal((await call({ acao: "aprovar", id: pid, oferta: late }, p)).s, 400);
  const o = (await call(null, p)).b.pedidos[0];
  assert.equal(
    (
      await call(
        { acao: "oferta", id: pid, contato: contact, total: o.teto + 1, entrega: o.prazo, pagamento: "PIX" },
        p,
      )
    ).s,
    200,
  );
  const bad = (await call(null, p)).b.pedidos[0].ofertas.find((x) => x.contato === contact);
  assert.equal((await call({ acao: "aprovar", id: pid, oferta: bad.id }, p)).s, 400);
  assert.equal((await call({ acao: "aprovar", id: pid, oferta: offer }, p)).s, 200);
  assert.equal((await call({ acao: "aprovar", id: pid, oferta: offer }, p)).s, 409);
});
await test("coop enxerga adoção, sem preços nem histórico privado", async () => {
  c = (await call({ acao: "trocar" }, p)).c;
  const b = (await call(null, c)).b;
  assert.equal(b.cooperados[0].pedidos, 1);
  assert.deepEqual(b.pedidos, []);
  assert.deepEqual(b.contatos, []);
  assert.equal((await call({ acao: "pedido" }, c)).s, 403);
  assert.equal((await call(null, p)).b.usuario, null);
});
await test("cooperativa cadastra clientes e produtor cadastra fornecedores", async () => {
  const cliente = { nome: "Fazenda Exemplo", cidade: "Sorriso", uf: "MT", canal: "compras@example.org" };
  const semTipo = await call({ acao: "contatos", itens: [cliente] }, c);
  assert.equal(semTipo.b.qtd, 1);
  assert.equal((await call(null, c)).b.contatos[0].tipo, "cliente");
  const errado = await call({ acao: "contatos", itens: [{ ...cliente, tipo: "fornecedor" }] }, c);
  assert.equal(errado.s, 400);
  assert.match(errado.b.erro, /cooperativa cadastra só clientes/);
  assert.equal((await call({ acao: "buscar", cidade: "Sorriso", uf: "MT", produto: "Diesel" }, c)).s, 403);
  const prod = (await call({ acao: "demo", papel: "produtor" })).c;
  const lote = [
    { ...cliente, nome: "Revenda A" },
    { ...cliente, nome: "Cliente B", tipo: "cliente" },
  ];
  const recusado = await call({ acao: "contatos", itens: lote }, prod);
  assert.equal(recusado.s, 400);
  assert.match(recusado.b.erro, /^Registro 2 do lote: O produtor cadastra só fornecedores/);
  assert.equal((await call({ acao: "contatos", itens: [lote[0]] }, prod)).b.qtd, 1);
  assert.equal((await call(null, prod)).b.contatos[0].tipo, "fornecedor");
});
await test("conta real, convite de uso único e nova autenticação", async () => {
  criarOrg("Real", "coop@example.org", password("segredo-de-teste"));
  real = (await call({ acao: "entrar", email: "coop@example.org", senha: "segredo-de-teste" })).c;
  assert.ok(real);
  inv = (await call({ acao: "cooperado", email: "prod@example.org", nome: "Produtor" }, real)).b.codigo;
  const b = { acao: "ativar", codigo: inv, senha: "outra-senha-teste" };
  member = (await call(b)).c;
  assert.equal((await call(b)).s, 400);
  assert.equal((await call({ acao: "trocar" }, member)).s, 404);
  assert.equal((await call({ acao: "exemplo" }, member)).s, 403);
  assert.equal((await call(null, real)).b.cooperados[0].ativo, 1);
  assert.equal((await call({ acao: "sair" }, member)).s, 200);
  assert.equal((await call(null, member)).b.usuario, null);
  member = (await call({ acao: "entrar", email: "prod@example.org", senha: "outra-senha-teste" })).c;
  assert.ok(member);
});
await test("cotação digitada, validação de data e total em centavos", async () => {
  const b = {
    acao: "pedido",
    produto: "Diesel",
    quant: 2000,
    cidade: "Sorriso",
    uf: "MT",
    prazo: "2027-03-15",
    teto: 1400000,
  };
  assert.equal((await call({ ...b, prazo: "2027-02-31" }, member)).s, 400);
  assert.equal((await call(b, member)).s, 200);
  assert.equal((await call(null, member)).b.pedidos[0].teto, 1400000);
  assert.equal((await call(null, member)).b.pedidos[0].unidade, "litros", "sem unidade, litros");
  assert.equal((await call({ ...b, unidade: "galões" }, member)).s, 400);
});
await test("persistência e sessão sobrevivem em outro processo", () => {
  const cmd = `import {handle} from './portal/api.mjs';const r=await handle(new Request('http://local/api/campo',{headers:{cookie:process.env.TEST_COOKIE}})); if((await r.json()).pedidos[0].teto!==1400000)process.exit(2); const fs=await import('node:fs');fs.writeFileSync(process.env.TEST_MARK,'ok')`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", cmd], {
    env: { ...process.env, TEST_COOKIE: member, TEST_MARK: join(dir, "verificado") },
    encoding: "utf8",
  });
  assert.equal(r.status, 0);
  assert.ok(existsSync(join(dir, "verificado")));
});
await test("a cotação do painel grava a unidade (litros, sacos ou toneladas)", async () => {
  const r = await call({ acao: "pedido", produto: "Adubo NPK 04-14-08", quant: 30, unidade: "toneladas", cidade: "Sorriso", uf: "MT", prazo: "2027-03-20", teto: 9000000 }, member);
  assert.equal(r.s, 200);
  const p = (await call(null, member)).b.pedidos.find((x) => x.id === r.b.id);
  assert.equal(p.unidade, "toneladas");
});
await test("CSV aceita UF minúscula e o erro aponta o registro", async () => {
  const ok = await call(
    { acao: "contatos", itens: [{ ...cont, nome: "Posto minúsculo", uf: "mt" }] },
    member,
  );
  assert.equal(ok.b.qtd, 1);
  assert.equal((await call(null, member)).b.contatos.find((x) => x.nome === "Posto minúsculo").uf, "MT");
  const bad = await call(
    {
      acao: "contatos",
      itens: [
        { ...cont, nome: "Linha boa" },
        { ...cont, nome: "Linha ruim", uf: "XX" },
      ],
    },
    member,
  );
  assert.equal(bad.s, 400);
  assert.match(bad.b.erro, /^Registro 2 do lote: /);
  assert.ok(
    !(await call(null, member)).b.contatos.some((x) => x.nome === "Linha boa"),
    "lote com erro não grava nada",
  );
});
await test("requisição do mesmo domínio atrás do proxy do Next", async () => {
  assert.equal(
    (
      await call({ acao: "buscar", cidade: "Sorriso", uf: "MT", produto: "Diesel" }, member, {
        origin: "https://campo.example.org",
        host: "campo.example.org",
      })
    ).s,
    200,
  );
});
await test("origem externa recusada e custeio da demo desligável", async () => {
  assert.equal((await call({ acao: "sair" }, real, { origin: "https://outro.invalid" })).s, 403);
  process.env.CAMPO_DEMO = "0";
  assert.equal((await call({ acao: "demo" })).s, 403);
});
await test("importação CSV: com Telefone e E-mail preenchidos, o canal é o telefone em qualquer ordem", async () => {
  // csv() vive no painel do navegador (public/painel/painel.js, um módulo sem export): o teste pega o trecho dele.
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../public/painel/painel.js", import.meta.url), "utf8");
  const trecho = src.slice(src.indexOf("const COLUNA = {"), src.indexOf("async function submit"));
  const csv = new Function(`${src.match(/^const states = .*$/m)[0]}\n${trecho}\nreturn csv;`)();
  const tel = "(65) 9 9988-7766",
    email = "jo@example.com";
  for (const cab of ["Nome;Cidade;UF;Telefone;E-mail", "Nome;Cidade;UF;E-mail;Telefone"]) {
    const valor = (k) => (k === "Telefone" ? tel : email);
    const [, , , a, b] = cab.split(";");
    const linhas = csv(`${cab}\nJô;Sorriso;MT;${valor(a)};${valor(b)}\nSó e-mail;Sorriso;MT;${a === "E-mail" ? email : ""};${b === "E-mail" ? email : ""}\n`);
    assert.equal(linhas[0].canal, tel, cab);
    assert.equal(linhas[1].canal, email, cab);
  }
  const arquivo = (n) => readFileSync(new URL(`./pior-caso/csv/${n}`, import.meta.url), "utf8");
  assert.equal(csv(arquivo("6-excel-colunas-vazias.csv")).length, 3);
  assert.deepEqual(
    csv(arquivo("7-telefone-e-email.csv")).map((x) => x.canal),
    ["(66) 3386-1200 ramal 214", "financeiro.fazendasantaluzia@example.com", tel],
  );
});
rmSync(dir, { recursive: true, force: true });

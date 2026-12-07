import { all, one, run, tx, token, hash, password, matches, criarOrg } from "./store.mjs";
import { buscar } from "./busca.mjs";
import { contaVoz, fecharPedidoVoz, precosPagos, ultimoPreco } from "./voz.mjs";
const day = 86400000;
const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};
const txt = (val, max = 100, min = 1) => {
  if (typeof val !== "string" || val.trim().length < min || val.trim().length > max)
    fail("Confira os campos e os limites de tamanho.");
  return val.trim();
};
// Unidade da cotação feita no painel (a da voz vem da fala). Sem unidade, litros, como era antes.
const UNIDADES = ["litros", "sacos", "toneladas"];
const unidadeOk = (u) => {
  if (u === undefined || u === null || u === "") return "litros";
  if (!UNIDADES.includes(u)) fail("Escolha a unidade: litros, sacos ou toneladas.");
  return u;
};
const integer = (n, max) => {
  if (!Number.isSafeInteger(n) || n < 1 || n > max) fail("Informe um valor positivo dentro do limite.");
  return n;
};
const ufOk = (s) => {
  const uf = txt(s, 2, 2).toUpperCase();
  if (
    !" AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO ".includes(
      " " + uf + " ",
    )
  )
    fail("Selecione uma UF brasileira.");
  return uf;
};
const iso = (s) => {
  if (
    !/^\d{4}-\d\d-\d\d$/.test(s) ||
    !Number.isFinite(Date.parse(s)) ||
    new Date(s).toISOString().slice(0, 10) !== s
  )
    fail("Data inválida.");
  return s;
};
const email = (v) => {
  const s = txt(v, 180).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) fail("Confira seu e-mail.");
  return s;
};
const role = (u, p) => {
  if (u.papel !== p) fail("Função indisponível para este perfil.", 403);
};
const attempts = new Map();
function limit(k, max, window = 60000) {
  const now = Date.now();
  if (attempts.size > 1500) for (const [a, b] of attempts) if (b.end < now) attempts.delete(a);
  const b = attempts.get(k);
  if (b && b.end > now) {
    if (b.n >= max) fail("Aguarde um pouco antes de tentar de novo.", 429);
    b.n++;
  } else attempts.set(k, { n: 1, end: now + window });
}
function sessao(id, old) {
  const s = token();
  if (old) run("DELETE FROM sessao WHERE chave=?", old);
  run("DELETE FROM sessao WHERE vence<=?", Date.now());
  run("INSERT INTO sessao VALUES(?,?,?)", hash(s), id, Date.now() + day);
  return s;
}
const overview = (u) => ({
  usuario: { nome: u.nome, papel: u.papel, org: u.orgnome, demo: !!u.demo, voz: u.demo === 2 },
  contatos: all("SELECT id,tipo,nome,cidade,uf,canal,fonte FROM contato WHERE dono=? ORDER BY nome", u.id),
  cooperados:
    u.papel === "cooperativa"
      ? all(
          // A última cotação de cada cooperado aparece com produto e situação; teto e propostas ficam com o produtor.
          "SELECT c.id,c.nome,c.email,(c.senha IS NOT NULL OR (?>=1 AND c.email IS NULL)) AS ativo,count(p.id) AS pedidos,(SELECT json_object('produto',u.produto,'origem',u.origem,'estado',u.estado,'aprovada',u.aprovada) FROM pedido u WHERE u.dono=c.id ORDER BY u.id DESC LIMIT 1) AS ultimo FROM conta c LEFT JOIN pedido p ON p.dono=c.id WHERE c.org=? AND c.papel='produtor' GROUP BY c.id ORDER BY c.nome",
          u.demo,
          u.org,
        ).map((c) => ({ ...c, ultimo: c.ultimo ? JSON.parse(c.ultimo) : null }))
      : [],
  pedidos:
    u.papel === "produtor"
      ? all("SELECT * FROM pedido WHERE dono=? ORDER BY id DESC", u.id).map((p) => ({
          ...p,
          ofertas: all(
            // Na cotação por voz, as propostas ficam na ordem das ligações (A, depois B), lado a lado.
            p.origem === "voz"
              ? "SELECT o.*,c.nome FROM oferta o JOIN contato c ON c.id=o.contato WHERE o.pedido=? ORDER BY o.id"
              : "SELECT o.*,c.nome FROM oferta o JOIN contato c ON c.id=o.contato WHERE o.pedido=? ORDER BY o.total,o.entrega,o.id",
            p.id,
          ).map((o) =>
            // Memória de preços: o último preço pago a esse fornecedor por esse produto, antes desta cotação.
            p.origem === "voz" ? { ...o, ultima: ultimoPreco(u.id, o.nome, p.produto, p.unidade, p.id) ?? null } : o,
          ),
        }))
      : [],
  precos: u.papel === "produtor" ? precosPagos(u.id) : [],
});
export async function handle(req) {
  let cookie;
  const reply = (data, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) },
    });
  try {
    const url = new URL(req.url),
      cook = (req.headers.get("cookie") || "").match(/(?:^|;\s*)campo=([\w-]+)/)?.[1],
      old = cook ? hash(cook) : null;
    const setCookie = (v, age = 86400) => {
      cookie =
        "campo=" +
        v +
        "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
        age +
        (process.env.CAMPO_HTTPS === "1" || url.protocol === "https:" ? "; Secure" : "");
    };
    const u =
      old &&
      one(
        "SELECT c.id,c.nome,c.papel,c.org,o.nome AS orgnome,o.demo FROM sessao s JOIN conta c ON c.id=s.conta JOIN org o ON o.id=c.org WHERE s.chave=? AND s.vence>?",
        old,
        Date.now(),
      );
    if (req.method === "GET") return u ? reply(overview(u)) : reply({ usuario: null });
    if (req.method !== "POST") return reply({ erro: "Método inválido." }, 405);
    const origin = req.headers.get("origin");
    if (
      origin &&
      new URL(origin).host !== (req.headers.get("host") || url.host) &&
      origin !== process.env.PUBLIC_URL
    )
      fail("Origem inválida.", 403);
    if (!req.headers.get("content-type")?.startsWith("application/json")) fail("Envie JSON.", 415);
    const raw = await req.text();
    if (raw.length > 100000) fail("Lote muito grande.", 413);
    let b;
    try {
      b = JSON.parse(raw);
    } catch {
      fail("JSON inválido.");
    }
    if (!b || typeof b !== "object") fail("Pedido inválido.");
    const ac = b.acao;
    if (ac === "demo") {
      if (process.env.CAMPO_DEMO === "0") fail("Demonstração desativada.", 403);
      limit("demo", 30);
      // A sala da voz: a cooperativa e o produtor fixos para quem a compra por voz é feita (portal/voz.mjs).
      if (b.voz === true) {
        setCookie(sessao(contaVoz(b.papel === "cooperativa" ? "cooperativa" : "produtor"), old));
        return reply({ ok: true });
      }
      run("DELETE FROM org WHERE demo=1 AND criada<?", Date.now() - 2 * day);
      const coop = criarOrg("Cooperativa Horizonte", null, null, 1),
        prod = one(
          "SELECT id FROM conta WHERE org=(SELECT org FROM conta WHERE id=?) AND papel='produtor'",
          coop,
        ).id;
      setCookie(sessao(b.papel === "cooperativa" ? coop : prod, old));
      return reply({ ok: true });
    }
    if (ac === "entrar") {
      const e = email(b.email);
      limit("login:" + e, 12);
      limit("login", 120);
      const a = one("SELECT id,senha FROM conta WHERE email=?", e);
      if (!a?.senha || !matches(txt(b.senha, 128), a.senha)) fail("E-mail ou senha inválidos.", 401);
      setCookie(sessao(a.id, old));
      return reply({ ok: true });
    }
    if (ac === "ativar") {
      limit("ativar", 60);
      const code = hash(txt(b.codigo, 128));
      const a = one("SELECT id FROM conta WHERE convite=? AND vence>?", code, Date.now());
      if (!a) fail("Convite inválido ou expirado.");
      run(
        "UPDATE conta SET senha=?,convite=NULL,vence=NULL WHERE id=?",
        password(txt(b.senha, 128, 10)),
        a.id,
      );
      setCookie(sessao(a.id, old));
      return reply({ ok: true });
    }
    if (!u) fail("Entre para continuar.", 401);
    // A sala da voz (demo=2) é pública e permanente: lá só se acompanha a compra por voz e se aprova. Quem grava
    // pedido e propostas é o fluxo de voz (portal/voz.mjs), nunca uma ação do painel.
    if (u.demo === 2 && !["sair", "trocar", "aprovar", "buscar"].includes(ac))
      fail("A sala da voz só acompanha a compra por voz. Para cadastrar, use a demonstração de produtor.", 403);
    if (ac === "sair") {
      run("DELETE FROM sessao WHERE chave=?", old);
      setCookie("", 0);
      return reply({ ok: true });
    }
    if (ac === "trocar" && u.demo) {
      const a = one("SELECT id FROM conta WHERE org=? AND papel<>? ORDER BY id LIMIT 1", u.org, u.papel);
      setCookie(sessao(a.id, old));
      return reply({ ok: true });
    }
    if (ac === "cooperado") {
      role(u, "cooperativa");
      const e = email(b.email),
        nome = txt(b.nome);
      if (u.demo && !/@example\.(org|com|net)$/.test(e))
        fail("Na demonstração, use um e-mail fictício @example.org.");
      if (one("SELECT id FROM conta WHERE email=?", e)) fail("Este e-mail já está cadastrado.", 409);
      const c = token();
      run(
        "INSERT INTO conta(org,nome,email,papel,convite,vence)VALUES(?,?,?,'produtor',?,?)",
        u.org,
        nome,
        e,
        hash(c),
        Date.now() + 7 * day,
      );
      return reply({ codigo: c });
    }
    if (ac === "contatos") {
      if (!Array.isArray(b.itens) || b.itens.length < 1 || b.itens.length > 200)
        fail("Use até 200 contatos por lote.");
      // Cada perfil tem a sua base: a cooperativa guarda clientes (produtores) e o produtor, fornecedores.
      const tipo = u.papel === "cooperativa" ? "cliente" : "fornecedor";
      const qtd = tx(() =>
        b.itens.reduce((sum, x, i) => {
          try {
            if (!x || typeof x !== "object") fail("Contato inválido.");
            if (x.tipo !== undefined && x.tipo !== "" && x.tipo !== tipo)
              fail(
                tipo === "cliente"
                  ? "A cooperativa cadastra só clientes."
                  : "O produtor cadastra só fornecedores.",
              );
            const f = x.fonte ? txt(x.fonte, 1200) : "";
            if (f && !/^https:\/\//i.test(f)) fail("Fonte inválida.");
            return (
              sum +
              Number(
                run(
                  "INSERT INTO contato(dono,tipo,nome,cidade,uf,canal,fonte)VALUES(?,?,?,?,?,?,?) ON CONFLICT(dono,tipo,nome,cidade,uf) DO NOTHING",
                  u.id,
                  tipo,
                  txt(x.nome),
                  txt(x.cidade, 70),
                  ufOk(x.uf),
                  txt(x.canal, 160),
                  f,
                ).changes,
              )
            );
          } catch (e) {
            if (e.status && b.itens.length > 1) e.message = `Registro ${i + 1} do lote: ${e.message}`;
            throw e;
          }
        }, 0),
      );
      return reply({ qtd });
    }
    if (ac === "buscar") {
      role(u, "produtor");
      limit("busca:" + u.id, 15);
      limit("busca-geral", 100);
      return reply(await buscar(txt(b.cidade, 70), ufOk(b.uf), txt(b.produto, 70)));
    }
    if (ac === "exemplo") {
      role(u, "produtor");
      if (!u.demo) fail("Disponível apenas na demonstração.", 403);
      const id = tx(() => {
        const dt = (n) => new Date(Date.now() + n * day).toISOString().slice(0, 10);
        const id = Number(
          run(
            "INSERT INTO pedido(dono,produto,quant,cidade,uf,prazo,teto,criado)VALUES(?,?,?,?,?,?,?,?)",
            u.id,
            "Diesel S10 · exemplo",
            2000,
            "Sorriso",
            "MT",
            dt(3),
            1500000,
            Date.now(),
          ).lastInsertRowid,
        );
        for (const [nome, preco, d] of [
          ["Boa Vista (fictícia)", 1420000, 2],
          ["Cerrado (fictícia)", 1380000, 5],
        ]) {
          run(
            "INSERT OR IGNORE INTO contato(dono,tipo,nome,cidade,uf,canal,fonte)VALUES(?,'fornecedor',?,'Sorriso','MT','Contato fictício','')",
            u.id,
            nome,
          );
          const c = one(
            "SELECT id FROM contato WHERE dono=? AND nome=? AND cidade='Sorriso' AND uf='MT' AND tipo='fornecedor'",
            u.id,
            nome,
          );
          run(
            "INSERT INTO oferta(pedido,contato,total,entrega,pagamento)VALUES(?,?,?,?,?)",
            id,
            c.id,
            preco,
            dt(d),
            "À vista",
          );
        }
        return id;
      });
      return reply({ id });
    }
    if (ac === "pedido") {
      role(u, "produtor");
      const id = Number(
        run(
          "INSERT INTO pedido(dono,produto,quant,unidade,cidade,uf,prazo,teto,criado)VALUES(?,?,?,?,?,?,?,?,?)",
          u.id,
          txt(b.produto, 70),
          integer(b.quant, 10000000),
          unidadeOk(b.unidade),
          txt(b.cidade, 70),
          ufOk(b.uf),
          iso(b.prazo),
          integer(b.teto, 100000000000),
          Date.now(),
        ).lastInsertRowid,
      );
      return reply({ id });
    }
    if (ac === "oferta" || ac === "aprovar") {
      role(u, "produtor");
      const p = one("SELECT * FROM pedido WHERE id=? AND dono=?", integer(b.id, 1e10), u.id);
      if (!p) fail("Cotação não encontrada.", 404);
      if (p.aprovada) fail("Esta cotação já foi aprovada.", 409);
      if (p.origem === "voz") {
        // As propostas da voz vêm das ligações; aprovar passa pela mesma regra do "fecha" por voz.
        if (ac === "oferta") fail("Nesta cotação por voz, as propostas chegam pelas ligações.");
        const r = fecharPedidoVoz(p.id, integer(b.oferta, 1e10));
        if (!r.ok) fail(r.erro, 409);
        return reply({ ok: true });
      }
      if (ac === "oferta") {
        const c = one(
          "SELECT id FROM contato WHERE id=? AND dono=? AND tipo='fornecedor'",
          integer(b.contato, 1e10),
          u.id,
        );
        if (!c) fail("Selecione um fornecedor da sua base.");
        run(
          "INSERT INTO oferta(pedido,contato,total,entrega,pagamento)VALUES(?,?,?,?,?) ON CONFLICT(pedido,contato) DO UPDATE SET total=excluded.total,entrega=excluded.entrega,pagamento=excluded.pagamento",
          p.id,
          c.id,
          integer(b.total, 1e11),
          iso(b.entrega),
          txt(b.pagamento, 100),
        );
        return reply({ ok: true });
      }
      const o = one("SELECT * FROM oferta WHERE id=? AND pedido=?", integer(b.oferta, 1e10), p.id);
      if (!o || o.total === null || o.entrega === null || o.total > p.teto || o.entrega > p.prazo)
        fail("Proposta fora do teto ou prazo.");
      run("UPDATE pedido SET aprovada=? WHERE id=?", o.id, p.id);
      return reply({ ok: true });
    }
    fail("Ação desconhecida.", 404);
  } catch (e) {
    if (!e.status) console.error("Falha interna no painel:", e.name);
    return reply(
      { erro: e.status ? e.message : "Não foi possível concluir. Tente novamente." },
      e.status || 500,
    );
  }
}

import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
export const token = () => randomBytes(24).toString("base64url");
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export const password = (s) => {
  const salt = token();
  return salt + ":" + scryptSync(s, salt, 32).toString("hex");
};
export const matches = (s, v) => {
  const [salt, h] = v.split(":");
  return timingSafeEqual(scryptSync(s, salt, 32), Buffer.from(h, "hex"));
};
let conn;
export function db() {
  if (conn) return conn;
  const path = process.env.CAMPO_DB || "./dados/campo.sqlite";
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const d = new DatabaseSync(path);
  d.exec(`
 PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS org(id INTEGER PRIMARY KEY,nome TEXT NOT NULL,demo INTEGER NOT NULL DEFAULT 0,criada INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS conta(id INTEGER PRIMARY KEY,org INTEGER NOT NULL REFERENCES org ON DELETE CASCADE,nome TEXT NOT NULL,email TEXT UNIQUE,senha TEXT,papel TEXT NOT NULL CHECK(papel IN ('produtor','cooperativa')),convite TEXT UNIQUE,vence INTEGER);
 CREATE TABLE IF NOT EXISTS sessao(chave TEXT PRIMARY KEY,conta INTEGER NOT NULL REFERENCES conta ON DELETE CASCADE,vence INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS contato(id INTEGER PRIMARY KEY,dono INTEGER NOT NULL REFERENCES conta ON DELETE CASCADE,tipo TEXT NOT NULL,nome TEXT NOT NULL COLLATE NOCASE,cidade TEXT NOT NULL COLLATE NOCASE,uf TEXT NOT NULL,canal TEXT NOT NULL,fonte TEXT NOT NULL, UNIQUE(dono,tipo,nome,cidade,uf));
 CREATE TABLE IF NOT EXISTS pedido(id INTEGER PRIMARY KEY,dono INTEGER NOT NULL REFERENCES conta ON DELETE CASCADE,produto TEXT NOT NULL,quant INTEGER NOT NULL,cidade TEXT NOT NULL,uf TEXT NOT NULL,prazo TEXT NOT NULL,teto INTEGER NOT NULL,criado INTEGER NOT NULL,aprovada INTEGER);
 `);
  migrar(d);
  conn = d;
  return d;
}
// A compra por voz grava no mesmo pedido/oferta do painel. Bancos antigos (a VPS) ganham as colunas uma vez.
// A oferta de voz entra já na 1ª fala de preço, ainda sem prazo ou pagamento: por isso essas colunas aceitam
// NULL, e quem aprova confere que estão preenchidas.
const OFERTA = `CREATE TABLE oferta(id INTEGER PRIMARY KEY,pedido INTEGER NOT NULL REFERENCES pedido ON DELETE CASCADE,contato INTEGER NOT NULL REFERENCES contato ON DELETE CASCADE,total INTEGER,entrega TEXT,pagamento TEXT,unitario INTEGER,frete TEXT,dentro_teto INTEGER,status TEXT,marcas TEXT,motivo TEXT,UNIQUE(pedido,contato))`;
function migrar(d) {
  const cols = (t) => d.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  d.exec("BEGIN IMMEDIATE");
  try {
    const ped = cols("pedido");
    // origem: 'painel' ou 'voz'; estado, historico (JSON) e frase: a máquina de lib/compra.ts.
    for (const [c, tipo] of [
      ["origem", "TEXT NOT NULL DEFAULT 'painel'"],
      ["unidade", "TEXT"],
      ["estado", "TEXT"],
      ["historico", "TEXT"],
      ["frase", "TEXT"],
    ])
      if (!ped.includes(c)) d.exec(`ALTER TABLE pedido ADD COLUMN ${c} ${tipo}`);
    const of = cols("oferta");
    if (!of.length) d.exec(OFERTA);
    else if (!of.includes("marcas")) {
      d.exec(OFERTA.replace("CREATE TABLE oferta", "CREATE TABLE oferta_nova"));
      d.exec(
        "INSERT INTO oferta_nova(id,pedido,contato,total,entrega,pagamento) SELECT id,pedido,contato,total,entrega,pagamento FROM oferta",
      );
      d.exec("DROP TABLE oferta");
      d.exec("ALTER TABLE oferta_nova RENAME TO oferta");
    }
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
/** Fecha a conexão (os testes reabrem o banco para provar que o estado sobrevive ao restart). */
export function fechar() {
  conn?.close();
  conn = undefined;
}
export const one = (sql, ...args) =>
  db()
    .prepare(sql)
    .get(...args);
export const all = (sql, ...args) =>
  db()
    .prepare(sql)
    .all(...args);
export const run = (sql, ...args) =>
  db()
    .prepare(sql)
    .run(...args);
export const tx = (f) => {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const result = f();
    d.exec("COMMIT");
    return result;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
};
export function criarOrg(nome, email, senha, demo = 0) {
  return tx(() => {
    const id = Number(
      run("INSERT INTO org(nome,demo,criada) VALUES(?,?,?)", nome, demo, Date.now()).lastInsertRowid,
    );
    const conta = Number(
      run(
        "INSERT INTO conta(org,nome,email,senha,papel) VALUES(?,?,?,?,'cooperativa')",
        id,
        nome,
        email,
        senha,
      ).lastInsertRowid,
    );
    if (demo) run("INSERT INTO conta(org,nome,papel) VALUES(?,?,'produtor')", id, "Fazenda Ipê");
    return conta;
  });
}

import { criarOrg, password } from "../portal/store.mjs";
import { readFileSync } from "node:fs";
const [nome, email] = process.argv.slice(2);
const senha = readFileSync(0, "utf8").trim();
if (!nome || !email || !/^\S+@\S+\.\S+$/.test(email) || senha.length < 10 || senha.length > 128)
  throw Error("Informe nome, e-mail e senha de 10 a 128 caracteres via stdin.");
criarOrg(nome, email.toLowerCase(), password(senha));
console.log("Cooperativa cadastrada.");

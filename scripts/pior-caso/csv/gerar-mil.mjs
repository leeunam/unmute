// Gera os CSVs de 1.000 clientes (um arquivo só e 5 lotes de 200), para importar no painel da cooperativa:
//   node scripts/pior-caso/csv/gerar-mil.mjs /tmp/csv-mil
// O arquivo de 1.000 linhas tem 88 KB: passa da conferência do navegador (90 KB) e o servidor recusa com
// «Lote muito grande.». Os 5 lotes entram.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? "/tmp/desenrola-csv-mil";
mkdirSync(dir, { recursive: true });
const cidades = ["São José do Rio Claro", "Santo Antônio do Leverger", "Vila Bela da Santíssima Trindade", "Sorriso"];
const nomes = ["Agropecuária Bortolotto", "Sítio Boa Esperança", "Fazenda Três Irmãos", "Jô"];
const linhas = Array.from(
  { length: 1000 },
  (_, i) => `Cooperado ${i + 1} – ${nomes[i % 4]};${cidades[i % 4]};MT;(65) 3341-${String(2000 + (i % 8000)).padStart(4, "0")} ramal ${i % 300}`,
);
const csv = (ls) => ["nome;cidade;uf;canal", ...ls].join("\r\n") + "\r\n";
writeFileSync(join(dir, "6-mil-linhas.csv"), csv(linhas));
for (let k = 0; k < 5; k++) writeFileSync(join(dir, `7-lote-${k + 1}-de-5.csv`), csv(linhas.slice(k * 200, (k + 1) * 200)));
console.log(`CSVs de 1.000 clientes em ${dir}`);

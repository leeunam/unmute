// Só o que o TypeScript usa de portal/store.mjs (testes e lib/compra.ts).
export function db(): import("node:sqlite").DatabaseSync;
export function fechar(): void;
export function chaveProduto(produto: string): string;
export function hojeSP(agora?: Date): string;

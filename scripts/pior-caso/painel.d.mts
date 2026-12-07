export const ESTADOS: string[];
export const PERFIS: string[];
export function confereBanco(): void;
export function entrar(estado: string, perfil: string): Promise<string>;

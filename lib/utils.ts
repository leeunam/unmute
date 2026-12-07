import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Junta classes e resolve conflitos do Tailwind (convenção do shadcn). */
export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));

/** "1 fala", "12 falas", "0 falas": a contagem com a palavra no singular só quando é 1. */
export const contagem = (n: number, um: string, varios: string): string => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

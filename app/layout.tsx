import type { Metadata } from "next";
import { Bebas_Neue, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex" });
// A letra dos títulos do deck. Só a landing usa (classe font-display).
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });

export const metadata: Metadata = {
  title: "Desenrola Agro",
  description: "O agente de voz que liga para os fornecedores, negocia e traz a melhor proposta para o produtor aprovar.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${plex.variable} ${bebas.variable}`}>
      <body>{children}</body>
    </html>
  );
}

"use client";

// Só em desenvolvimento. As telas importam este arquivo com next/dynamic dentro de process.env.NODE_ENV !== "production":
// em produção o import some do bundle. Troca os dados da tela pelos fixtures de pior caso (lib/pior-caso) com ?data=…;
// a escolha fica na URL, e recarregar mantém.
// É cromo de teste, não design: cinza, pílula branca, fonte do sistema, sem animação.
import { useEffect, useState } from "react";

export type OpcaoDados = { valor: string; rotulo: string };

export function AlternarDados({ opcoes, param = "data", padrao = "demo", topo = false }: { opcoes: OpcaoDados[]; param?: string; padrao?: string; topo?: boolean }) {
  const [atual, setAtual] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setAtual(p.get(param) ?? padrao);
    setBusca(location.search);
  }, [param, padrao]);
  const href = (valor: string) => {
    const p = new URLSearchParams(busca);
    p.set(param, valor);
    return `?${p}`;
  };
  return (
    <nav
      aria-label="Dados de teste"
      style={{
        position: "fixed",
        ...(topo ? { top: 12 } : { bottom: 12 }),
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 2147483647,
        display: "flex",
        gap: 2,
        padding: 3,
        maxWidth: "calc(100vw - 16px)",
        overflowX: "auto",
        borderRadius: 999,
        background: "#e5e5e5",
        boxShadow: "0 1px 3px rgb(0 0 0 / 0.2)",
        font: "500 12px/1 system-ui, sans-serif",
      }}
    >
      {opcoes.map((o) => (
        <a
          key={o.valor}
          href={href(o.valor)}
          aria-current={atual === o.valor ? "page" : undefined}
          style={{
            padding: "6px 10px",
            borderRadius: 999,
            whiteSpace: "nowrap",
            textDecoration: "none",
            color: atual === o.valor ? "#111" : "#555",
            background: atual === o.valor ? "#fff" : "transparent",
            boxShadow: atual === o.valor ? "0 1px 2px rgb(0 0 0 / 0.15)" : "none",
          }}
        >
          {o.rotulo}
        </a>
      ))}
    </nav>
  );
}

// ---------- as posições de cada tela ----------

const OPCOES_VOZ: OpcaoDados[] = [
  { valor: "demo", rotulo: "Demo" },
  { valor: "pior", rotulo: "Pior caso" },
  { valor: "ligando", rotulo: "Ligando" },
  { valor: "pedido", rotulo: "Pedido" },
  { valor: "nenhuma", rotulo: "Nenhuma" },
  { valor: "uma", rotulo: "Uma" },
  { valor: "fechada", rotulo: "Fechada" },
];

const OPCOES_FORNECEDOR: OpcaoDados[] = [
  { valor: "demo", rotulo: "Demo" },
  { valor: "tocando", rotulo: "Tocando" },
  { valor: "ligacao", rotulo: "Em ligação" },
  { valor: "encerrada", rotulo: "Encerrada" },
  { valor: "recusada", rotulo: "Recusada" },
  { valor: "erro", rotulo: "Erro" },
];

const OPCOES_LANDING: OpcaoDados[] = [
  { valor: "demo", rotulo: "Demo" },
  { valor: "pior", rotulo: "Pior caso" },
];

const OPCOES_PAINEL: OpcaoDados[] = [
  { valor: "pior", rotulo: "Pior caso" },
  { valor: "vazio", rotulo: "Vazio" },
  { valor: "um", rotulo: "Um" },
  { valor: "mil", rotulo: "1.000" },
];

export const AlternarVoz = () => <AlternarDados opcoes={OPCOES_VOZ} />;
export const AlternarFornecedor = () => <AlternarDados opcoes={OPCOES_FORNECEDOR} />;
export const AlternarLanding = () => <AlternarDados opcoes={OPCOES_LANDING} />;
export const AlternarPainel = () => (
  <>
    <AlternarDados topo param="perfil" padrao="produtor" opcoes={[{ valor: "produtor", rotulo: "Produtor" }, { valor: "cooperativa", rotulo: "Cooperativa" }]} />
    <AlternarDados opcoes={OPCOES_PAINEL} padrao="pior" />
  </>
);

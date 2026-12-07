import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { cn } from "@/lib/utils";

export type MarcaOferta = "recomendada" | "fora_do_prazo" | "acima_do_teto" | "sem_oferta";
export type SituacaoLigacao = "aguardando" | "tocando" | "em_andamento" | "encerrada" | "recusada";

export type OfertaVisual = {
  id: string;
  nome: string;
  situacao: SituacaoLigacao;
  /** Total com frete, em reais. */
  total?: number;
  precoUnitario?: string;
  /** "começou em R$ 6,10", quando o preço caiu na negociação. */
  precoInicial?: string;
  entrega?: string;
  frete?: string;
  pagamento?: string;
  marcas: MarcaOferta[];
  /** Por que ficou sem oferta ("não atendeu"); os outros descartes já falam pelo selo. */
  motivo?: string;
};

type Props = {
  oferta: OfertaVisual;
  fechada?: boolean;
  onAprovar?: () => void;
};

const SITUACAO: Record<SituacaoLigacao, { rotulo: string; tone: "info" | "neutral" | "success" | "danger" }> = {
  aguardando: { rotulo: "Na fila", tone: "neutral" },
  tocando: { rotulo: "Tocando", tone: "info" },
  em_andamento: { rotulo: "Em ligação", tone: "info" },
  encerrada: { rotulo: "Ligação encerrada", tone: "neutral" },
  recusada: { rotulo: "Não atendeu", tone: "neutral" },
};

const SELO: Record<MarcaOferta, { rotulo: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  recomendada: { rotulo: "Recomendada", tone: "success" },
  fora_do_prazo: { rotulo: "Fora do prazo", tone: "warning" },
  acima_do_teto: { rotulo: "Acima do teto", tone: "danger" },
  sem_oferta: { rotulo: "Sem oferta", tone: "neutral" },
};

// ~0,52 em por caractere nesta fonte, com tracking -0,02em: o total ocupa a largura do cartão no máximo.
const tamanhoDoTotal = (n?: number) => {
  const texto = n === undefined ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });
  return `min(30px, calc(100cqi / ${(texto.length * 0.52).toFixed(2)}))`;
};

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/gi, "")
    .trim()
    .toLowerCase();

/** Uma oferta como cartão: total grande, as condições e os selos da comparação. */
export function CartaoOferta({ oferta: o, fechada, onAprovar }: Props) {
  const recomendada = o.marcas.includes("recomendada");
  const descartada = o.marcas.some((m) => m !== "recomendada");
  const s = SITUACAO[o.situacao];
  const semOferta = o.marcas.includes("sem_oferta");
  // O motivo só aparece quando diz algo além do selo de situação ("não atendeu" ao lado de "Não atendeu" não).
  const motivo = o.motivo && semOferta && ![s.rotulo, SELO.sem_oferta.rotulo].some((r) => normal(r) === normal(o.motivo!)) ? o.motivo : undefined;
  const linhas: [string, string | undefined][] = [
    ["Preço por unidade", o.precoUnitario],
    ["Entrega", o.entrega],
    ["Frete", o.frete],
    ["Pagamento", o.pagamento],
  ];
  return (
    <article
      data-slot="card"
      className={cn(
        "m-fade @container flex flex-col rounded-2xl bg-card p-4 shadow-2",
        recomendada && "shadow-none ring-2 ring-primary",
        fechada && "bg-surface-accent",
      )}
    >
      <header className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold",
            recomendada ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          {o.id.toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-tight font-semibold text-balance">{o.nome}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            Fornecedor {o.id.toUpperCase()}
            {o.situacao !== "encerrada" && (
              <Badge variant="status" tone={s.tone} icon={s.tone !== "neutral"}>
                {s.rotulo}
              </Badge>
            )}
          </p>
        </div>
      </header>

      {/* O total nunca quebra nem trunca: quando não cabe ao lado, "com frete" desce para a linha de baixo, e
          quando nem o número cabe (R$ 1.234.567,89 num cartão de 192 px), a fonte diminui até caber. */}
      {/* Sem oferta, não há total: o "—" grande só repetia o selo. */}
      {semOferta && o.total === undefined ? null : (
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn("leading-[1.1] font-semibold tracking-[-0.02em] whitespace-nowrap", descartada && "text-muted-foreground")}
            style={{ fontSize: tamanhoDoTotal(o.total) }}
          >
            {o.total !== undefined ? <AnimatedNumber value={o.total} money duration={0.8} /> : <span className="text-muted-foreground">—</span>}
          </span>
          <span className="text-[13px] whitespace-nowrap text-muted-foreground">{o.total !== undefined ? "com frete" : ""}</span>
        </div>
      )}
      {o.precoInicial ? <p className="mt-1 text-[13px] text-muted-foreground tabular-nums">{o.precoInicial}</p> : null}

      {o.marcas.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {fechada ? (
            <Badge variant="status" tone="success" size="md">
              Fechada
            </Badge>
          ) : (
            o.marcas.map((m) => (
              <Badge key={m} variant="status" tone={SELO[m].tone} size="md" className="m-enter">
                {SELO[m].rotulo}
              </Badge>
            ))
          )}
        </div>
      )}
      {motivo ? <p className="mt-2 text-[13px] text-muted-foreground">{motivo}</p> : null}

      <dl className="mt-3 text-sm">
        {linhas.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-t border-border-muted py-1.5">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-right font-medium tabular-nums">
              {v !== undefined ? (
                <span key={v} className="m-chegou -mx-1 inline-block rounded-md px-1">
                  {v}
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">—</span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      {onAprovar && recomendada && !fechada ? (
        <Button size="lg" className="mt-3 w-full" onClick={onAprovar}>
          Fechar com o {o.id.toUpperCase()}
        </Button>
      ) : null}
    </article>
  );
}

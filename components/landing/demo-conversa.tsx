"use client";

// O topo da landing mostra a demo andando sozinha, com os componentes da tela de voz: o pedido, as duas
// ligações (no celular do fornecedor, ao lado) e o "fecha". Os números são os do caso da demo
// (scripts/compra.test.ts): 2.000 litros, A a R$ 14.200 na quarta, B mais barato na sexta, teto de 15 mil.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PhoneCall, Plant, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Celular, type ModoCelular } from "@/components/fornecedor/celular";
import { EtapasCompra, type EtapaCompra } from "@/components/produtor/etapas-compra";
import { Recomendacao } from "@/components/produtor/recomendacao";
import { ChatBubble } from "@/components/ui/chat-bubble";
import { cn } from "@/lib/utils";

const FRASE =
  "O A sai por catorze mil e duzentos reais, com entrega na quarta. O B é mais barato, mas só entrega na sexta. Fecho com o A?";

export type Item = { tipo: "fala"; quem: "produtor" | "agente"; texto: string } | { tipo: "nota" | "recomendacao" | "fechou" };
/** O que a conversa mostra. As falas seguem a ordem de ITENS: os quadros abaixo contam por posição. */
export type Roteiro = { itens: Item[]; frase: string; fechou: { com: string; total: string } };

const ITENS: Item[] = [
  { tipo: "fala", quem: "produtor", texto: "Oi, preciso de diesel pra reabastecer até quinta. Desenrola um preço de até quinze mil." },
  { tipo: "fala", quem: "agente", texto: "Quantos litros?" },
  { tipo: "fala", quem: "produtor", texto: "Dois mil litros." },
  {
    tipo: "fala",
    quem: "agente",
    // A confirmação que lib/tarefa.ts monta, com o dia e o local.
    texto:
      "Então ficou assim: dois mil litros de diesel, entregue até quinta-feira, dia vinte e seis, na sede da fazenda, pagando no máximo quinze mil reais. Posso ligar pros fornecedores?",
  },
  { tipo: "fala", quem: "produtor", texto: "Pode ligar." },
  { tipo: "nota" },
  { tipo: "recomendacao" },
  { tipo: "fala", quem: "produtor", texto: "Fecha." },
  { tipo: "fechou" },
];

type Celulares = { modo: ModoCelular; fornecedor: "A" | "B"; parado?: string };
// nota: a linha da ligação na conversa, que anda junto com o celular (abaixo de 1280 px é ela que mostra a ligação).
type Quadro = { itens: number; etapa: EtapaCompra; celular: Celulares; ms: number; nota?: string };

const QUADROS: Quadro[] = [
  { itens: 1, etapa: "pedido", celular: { modo: "parado", fornecedor: "A", parado: "Sem chamadas" }, ms: 1900 },
  { itens: 2, etapa: "pedido", celular: { modo: "parado", fornecedor: "A", parado: "Sem chamadas" }, ms: 1300 },
  { itens: 3, etapa: "pedido", celular: { modo: "parado", fornecedor: "A", parado: "Sem chamadas" }, ms: 1500 },
  { itens: 4, etapa: "pedido", celular: { modo: "parado", fornecedor: "A", parado: "Sem chamadas" }, ms: 3000 },
  { itens: 6, etapa: "ligando_a", celular: { modo: "tocando", fornecedor: "A" }, ms: 1500, nota: "Ligando para o A…" },
  { itens: 6, etapa: "ligando_a", celular: { modo: "em_ligacao", fornecedor: "A" }, ms: 2600, nota: "Negociando com o A" },
  { itens: 6, etapa: "ligando_b", celular: { modo: "tocando", fornecedor: "B" }, ms: 1500, nota: "Ligando para o B…" },
  { itens: 6, etapa: "ligando_b", celular: { modo: "em_ligacao", fornecedor: "B" }, ms: 2600, nota: "Negociando com o B" },
  { itens: 7, etapa: "aprovacao", celular: { modo: "parado", fornecedor: "B", parado: "Ligação encerrada" }, ms: 3600 },
  { itens: 8, etapa: "aprovacao", celular: { modo: "parado", fornecedor: "B", parado: "Ligação encerrada" }, ms: 900 },
  { itens: 9, etapa: "fechada", celular: { modo: "parado", fornecedor: "B", parado: "Ligação encerrada" }, ms: 4200 },
];
const FINAL = QUADROS.length - 1;

const ROTEIRO: Roteiro = { itens: ITENS, frase: FRASE, fechou: { com: "A", total: "R$ 14.200" } };

const nada = () => {};

function Conteudo({ item, nota, roteiro }: { item: Item; nota?: string; roteiro: Roteiro }) {
  if (item.tipo === "fala")
    return (
      <ChatBubble direction={item.quem === "produtor" ? "outbound" : "inbound"} signature={item.quem === "produtor" ? "Você" : "Agente"}>
        {item.texto}
      </ChatBubble>
    );
  if (item.tipo === "nota")
    return (
      <p
        className={cn(
          "m-fade flex items-center gap-1.5 self-center rounded-full px-3 py-1 text-xs font-medium",
          nota ? "bg-surface-accent-hover text-primary-ink" : "bg-muted text-muted-foreground",
        )}
      >
        <PhoneCall weight={nota ? "fill" : "regular"} className="size-3.5" />
        {nota ?? "Ligou para o A e para o B"}
      </p>
    );
  if (item.tipo === "recomendacao") return <Recomendacao frase={roteiro.frase} />;
  return (
    <div className="flex items-center gap-2.5 self-stretch rounded-2xl bg-status-success-bg px-4 py-3 text-status-success-ink">
      <SealCheck weight="fill" className="size-6 shrink-0" />
      <p className="text-[15px] font-semibold">
        Fechada com o {roteiro.fechou.com} · <span className="whitespace-nowrap tabular-nums">{roteiro.fechou.total}</span>
      </p>
    </div>
  );
}

/** A conversa do produtor com o agente, tocando em loop; o celular do fornecedor ao lado, nas telas largas (a partir de 1280 px). */
export function DemoConversa({ roteiro = ROTEIRO }: { roteiro?: Roteiro }) {
  const [q, setQ] = useState(0);
  const [sumindo, setSumindo] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const janela = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [desce, setDesce] = useState(0);
  const quadro = QUADROS[q];

  // Toca só quando aparece na tela e a aba está aberta. Com "reduzir movimento", fica parado no fim.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setQ(FINAL);
      return;
    }
    let visivel = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // O recomeço tem timer próprio: se a conversa sai da tela no meio do apagar, ele termina assim mesmo e ela
    // não volta invisível.
    let recomeco: ReturnType<typeof setTimeout> | undefined;
    let atual = 0;
    const proximo = () => {
      clearTimeout(timer);
      if (recomeco || !visivel || document.hidden) return;
      timer = setTimeout(() => {
        if (atual === FINAL) {
          // Recomeça: apaga a conversa, volta ao primeiro quadro e acende de novo.
          setSumindo(true);
          recomeco = setTimeout(() => {
            recomeco = undefined;
            atual = 0;
            setQ(0);
            setSumindo(false);
            proximo();
          }, 450);
          return;
        }
        atual += 1;
        setQ(atual);
        proximo();
      }, QUADROS[atual].ms);
    };
    const io = new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      proximo();
    });
    if (raiz.current) io.observe(raiz.current);
    const aba = () => proximo();
    document.addEventListener("visibilitychange", aba);
    return () => {
      clearTimeout(timer);
      clearTimeout(recomeco);
      io.disconnect();
      document.removeEventListener("visibilitychange", aba);
    };
  }, []);

  // A conversa sobe para a última fala caber: só transform, nada na página se mexe.
  useLayoutEffect(() => {
    const medir = () => {
      const j = janela.current;
      const ultimo = lista.current?.children[quadro.itens - 1] as HTMLElement | undefined;
      if (!j || !ultimo) return;
      const fundo = ultimo.offsetTop + ultimo.offsetHeight + 16;
      setDesce(Math.max(0, fundo - j.clientHeight));
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (janela.current) ro.observe(janela.current);
    return () => ro.disconnect();
  }, [quadro.itens]);

  const c = quadro.celular;
  return (
    <div ref={raiz} className="relative" role="img" aria-label="Exemplo da demo: o produtor pede diesel por voz, o agente liga para dois fornecedores e o produtor fecha com o A por R$ 14.200.">
      <div aria-hidden className="relative rounded-3xl bg-card text-card-foreground shadow-float xl:mr-[118px]">
        <div className="flex items-center gap-3 px-5 pt-4 pb-3">
          <span className="grid size-9 place-items-center rounded-full bg-gradient-to-b from-[#86a896] to-[#537162] text-white">
            <Plant weight="duotone" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] leading-tight font-semibold">Desenrola Agro</p>
            <p className="text-xs text-muted-foreground">Assistente de compras por voz</p>
          </div>
          {/* Abaixo de 420 px a pílula fica só com a onda: com o texto, o nome e a descrição iam para 5 linhas. */}
          <span className="flex shrink-0 items-center gap-2 rounded-full bg-surface-accent-hover px-3 py-1 text-xs font-medium text-primary-ink">
            <span className="onda" data-ativa={quadro.etapa !== "fechada"}>
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="max-[419px]:hidden">Na linha</span>
          </span>
        </div>

        <div ref={janela} className="some-no-topo relative mx-3 h-[340px] overflow-hidden rounded-2xl bg-background sm:h-[360px]">
          <div
            ref={lista}
            className={cn("rola-mock flex flex-col gap-2.5 p-4", sumindo && "opacity-0")}
            style={{ transform: `translateY(${-desce}px)` }}
          >
            {roteiro.itens.map((item, i) => (
              <div key={i} data-on={i < quadro.itens} className="passo-mock flex flex-col">
                <Conteudo item={item} nota={quadro.nota} roteiro={roteiro} />
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 pt-3 pb-5 xl:pr-[60px] [&_ol>li>span:last-child]:sr-only">
          <EtapasCompra atual={quadro.etapa} />
        </div>
      </div>

      {/* O celular do fornecedor, no tamanho real da tela /fornecedor, reduzido: a caixa tem o tamanho final. */}
      {/* Tela escura enquanto não há ligação: acende quando o agente liga, junto com a linha da conversa. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -right-6 bottom-6 hidden w-[166px] transition-[filter] duration-500 xl:block",
          c.modo === "parado" && "brightness-[0.6]",
        )}
      >
        <div className="relative h-[338px]">
          <div className="absolute top-0 left-0 origin-top-left scale-[0.4545]">
          <Celular
            modo={c.modo}
            fornecedor={c.fornecedor}
            descricao="Assistente de inteligência artificial"
            rotuloParado={c.parado ?? "Sem chamadas"}
            duracao={c.fornecedor === "A" ? "00:42" : "00:37"}
            agenteFalando={c.modo === "em_ligacao"}
            onAtender={nada}
            onRecusar={nada}
            onDesligar={nada}
          />
          </div>
        </div>
      </div>
    </div>
  );
}

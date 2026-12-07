"use client";

// A história em três tempos, contada pela rolagem: o produtor pede, o agente liga e negocia, o produtor fecha.
// Cada passo é um estado de verdade dos componentes de /voz e /fornecedor (o cartão do pedido com "Falta
// quantidade" que vira "Completo", o celular que toca e atende, a oferta que enche durante a ligação), com os
// números do caso da demo (scripts/compra.test.ts, TESTES.md: A de R$ 7,30 para R$ 7,10, R$ 14.200 na quarta).
//
// Telas largas e altas: um quadro fica preso (sticky) enquanto o trilho rola; à esquerda o título, o indicador
// 1·2·3 e o texto do tempo; à direita a tela do tempo. Celular e telas baixas: os tempos um embaixo do outro, com
// o indicador preso no topo. Em ambos, marcadores invisíveis no trilho dizem, por IntersectionObserver, em que
// passo a pessoa está; a linha do indicador anda presa à rolagem por CSS (animation-timeline) onde houver.
// Movimento reduzido: tudo empilhado, cada tempo parado no seu fim.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Celular, type ModoCelular } from "@/components/fornecedor/celular";
import { CartaoOferta, type OfertaVisual } from "@/components/produtor/cartao-oferta";
import { CartaoPedido, type CampoPedido } from "@/components/produtor/cartao-pedido";
import { Recomendacao } from "@/components/produtor/recomendacao";
import { ChatBubble } from "@/components/ui/chat-bubble";
import { cn } from "@/lib/utils";

const nada = () => {};

// ---------- os passos ----------
// Onde cada passo começa, em svh de rolagem do quadro preso (cada tempo tem 80 svh).
const INICIO = [0, 22, 44, 80, 95, 110, 125, 140, 160, 182, 204] as const;
const TRILHO_SVH = 240;
const FIM = INICIO.length - 1;
// O primeiro e o último passo de cada tempo.
const TEMPOS_PASSOS: [number, number][] = [
  [0, 2],
  [3, 7],
  [8, 10],
];
const tempoDo = (p: number) => TEMPOS_PASSOS.findIndex(([a, b]) => p >= a && p <= b);
const limita = (p: number, t: number) => Math.min(Math.max(p, TEMPOS_PASSOS[t][0]), TEMPOS_PASSOS[t][1]);

// ---------- tempo 1: o pedido ----------
const pedido = (quantidade: boolean): CampoPedido[] => [
  { chave: "produto", rotulo: "Produto", valor: "diesel", faltando: false },
  quantidade
    ? { chave: "quantidade", rotulo: "Quantidade", valor: "2.000", faltando: false }
    : { chave: "quantidade", rotulo: "Quantidade", faltando: true },
  { chave: "unidade", rotulo: "Unidade", valor: "litros", faltando: false },
  { chave: "teto_total", rotulo: "Teto total", valor: "R$ 15.000", faltando: false },
  { chave: "prazo_entrega", rotulo: "Entrega até", valor: "quinta-feira, 26/11", faltando: false, largo: true },
  { chave: "local_entrega", rotulo: "Local", valor: "na sede da fazenda", faltando: false, largo: true },
];

// ---------- tempo 2: a ligação ----------
// As falas do agente são as que o código monta (lib/negociacao.ts: a saudação, "… o litro, anotado." e a lembrança
// do preço pago, sem o mês, que muda com a data). Quem faz o fornecedor é uma pessoa: as falas dele são um exemplo.
const LIGACAO: { quem: "agente" | "fornecedor"; texto: string; passo: number }[] = [
  {
    quem: "agente",
    passo: 4,
    texto:
      "Alô, bom dia! Aqui é o assistente de inteligência artificial do Desenrola Agro, ligando em nome de um produtor da região. Ele precisa de dois mil litros de diesel, entregue até quinta-feira, dia vinte e seis. Quanto o senhor faz o litro?",
  },
  { quem: "fornecedor", passo: 5, texto: "Sete e trinta." },
  {
    quem: "agente",
    passo: 5,
    texto: "Sete reais e trinta o litro, anotado. Da última vez o senhor fez cinco e oitenta e nove o litro. Consegue chegar perto disso?",
  },
  // "Não consigo" casa com RECUSOU_BAIXAR: o código não insiste e pergunta o que falta, a entrega.
  { quem: "fornecedor", passo: 6, texto: "Cinco e oitenta e nove não consigo. Faço sete e dez." },
  { quem: "agente", passo: 6, texto: "Sete reais e dez o litro, anotado. E pra entregar, qual dia o senhor garante?" },
  { quem: "fornecedor", passo: 7, texto: "Entrego na quarta, o frete é por minha conta, e é no pix." },
];

function celularNoPasso(p: number): { modo: ModoCelular; falando: boolean } {
  if (p === 3) return { modo: "tocando", falando: false };
  // O agente fala quando a última fala que apareceu é dele.
  const ultima = [...LIGACAO].reverse().find((l) => l.passo <= p);
  return { modo: "em_ligacao", falando: ultima?.quem === "agente" };
}

// A oferta como o painel a mostra durante a ligação: os valores chegam conforme o fornecedor fala.
function ofertaNoPasso(p: number): OfertaVisual {
  const preco = p >= 6 ? 7.1 : p >= 5 ? 7.3 : undefined;
  return {
    id: "a",
    nome: "Distribuidora Boa Vista",
    situacao: p === 3 ? "tocando" : "em_andamento",
    total: preco === undefined ? undefined : Math.round(preco * 2000),
    precoUnitario: preco === undefined ? undefined : preco === 7.3 ? "R$ 7,30" : "R$ 7,10",
    entrega: p >= 7 ? "quarta-feira, 25/11" : undefined,
    frete: p >= 7 ? "por conta do fornecedor" : undefined,
    pagamento: p >= 7 ? "pix" : undefined,
    marcas: [],
  };
}

// ---------- tempo 3: a decisão ----------
const OFERTA_A: OfertaVisual = {
  id: "a",
  nome: "Distribuidora Boa Vista",
  situacao: "encerrada",
  total: 14200,
  precoUnitario: "R$ 7,10",
  precoInicial: "Começou em R$ 7,30 por unidade",
  entrega: "quarta-feira, 25/11",
  frete: "por conta do fornecedor",
  pagamento: "pix",
  marcas: ["recomendada"],
};
const OFERTA_B: OfertaVisual = {
  id: "b",
  nome: "Agro Diesel Cerrado",
  situacao: "encerrada",
  total: 13000,
  precoUnitario: "R$ 6,50",
  entrega: "sexta-feira, 27/11",
  frete: "por conta do fornecedor",
  pagamento: "pix",
  marcas: ["fora_do_prazo"],
};
const FRASE =
  "O A sai por catorze mil e duzentos reais, com entrega na quarta. O B é mais barato, mas só entrega na sexta. Fecho com o A?";

/** Uma peça que aparece no seu passo e some ao voltar: só opacidade e transform. O lugar fica guardado. */
function Surge({ on, children, className }: { on: boolean; children: ReactNode; className?: string }) {
  return (
    <div data-on={on} className={cn("historia-surge flex flex-col", className)}>
      {children}
    </div>
  );
}

/** A conversa que rola sozinha quando a fala nova não cabe: sobe por transform, a página não se mexe. */
function Janela({ visiveis, children, className }: { visiveis: number; children: ReactNode; className?: string }) {
  const janela = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [desce, setDesce] = useState(0);
  useLayoutEffect(() => {
    const medir = () => {
      const j = janela.current;
      const ultimo = lista.current?.children[visiveis - 1] as HTMLElement | undefined;
      if (!j || !ultimo) return setDesce(0);
      setDesce(Math.max(0, ultimo.offsetTop + ultimo.offsetHeight + 4 - j.clientHeight));
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (janela.current) ro.observe(janela.current);
    return () => ro.disconnect();
  }, [visiveis]);
  return (
    <div ref={janela} className={cn("some-no-topo relative overflow-hidden", className)}>
      <div ref={lista} className="historia-rola flex flex-col gap-2.5 pt-1" style={{ transform: `translateY(${-desce}px)` }}>
        {children}
      </div>
    </div>
  );
}

function TelaPedido({ p }: { p: number }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        <ChatBubble direction="outbound" signature="Você" className="max-w-[92%]">
          Preciso de diesel pra reabastecer até quinta. Desenrola um preço de até quinze mil.
        </ChatBubble>
        <Surge on={p >= 1}>
          <ChatBubble direction="inbound" signature="Agente">
            Quantos litros?
          </ChatBubble>
        </Surge>
        <Surge on={p >= 2}>
          <ChatBubble direction="outbound" signature="Você">
            Dois mil litros.
          </ChatBubble>
        </Surge>
      </div>
      <CartaoPedido campos={pedido(p >= 2)} completa={p >= 2} />
    </div>
  );
}

function TelaLigacao({ p }: { p: number }) {
  const cel = celularNoPasso(p);
  const visiveis = LIGACAO.filter((l) => l.passo <= p).length;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
      {/* O celular de /fornecedor no tamanho real, reduzido: a caixa tem o tamanho final. */}
      <div className="relative h-[338px] w-[166px] shrink-0">
        <div className="absolute top-0 left-0 origin-top-left scale-[0.4545]">
          <Celular
            modo={cel.modo}
            fornecedor="A"
            descricao="Assistente de inteligência artificial"
            rotuloParado="Sem chamadas"
            duracao="00:42"
            agenteFalando={cel.falando}
            onAtender={nada}
            onRecusar={nada}
            onDesligar={nada}
          />
        </div>
      </div>
      <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
        <Janela visiveis={visiveis} className="h-[236px]">
          {LIGACAO.map((l, i) => (
            <Surge key={i} on={l.passo <= p}>
              <ChatBubble
                direction={l.quem === "agente" ? "inbound" : "outbound"}
                signature={l.quem === "agente" ? "Agente" : "Fornecedor A"}
                className="max-w-[92%]"
              >
                {l.texto}
              </ChatBubble>
            </Surge>
          ))}
        </Janela>
        <CartaoOferta oferta={ofertaNoPasso(p)} />
      </div>
    </div>
  );
}

function TelaDecisao({ p }: { p: number }) {
  const fechada = p >= 10;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <CartaoOferta oferta={OFERTA_A} fechada={fechada} />
        <CartaoOferta oferta={OFERTA_B} />
      </div>
      <Recomendacao frase={FRASE} />
      <Surge on={p >= 9}>
        <ChatBubble direction="outbound" signature="Você">
          Fecha.
        </ChatBubble>
      </Surge>
      {/* O fecho que o cartão da compra mostra (components/produtor/cartao-compra.tsx). */}
      <Surge on={fechada}>
        <div className="flex items-center gap-3 rounded-2xl bg-status-success-bg px-5 py-3.5 text-status-success-ink">
          <SealCheck weight="fill" className="size-7 shrink-0" />
          <p className="text-[16px] font-semibold">
            Fechada com o A · Distribuidora Boa Vista · <span className="whitespace-nowrap tabular-nums">R$ 14.200</span>
          </p>
        </div>
      </Surge>
    </div>
  );
}

const TEMPOS: { curto: string; titulo: string; texto: ReactNode; tela: (p: number) => ReactNode }[] = [
  {
    curto: "Você pede",
    titulo: "Você pede, do jeito que fala",
    texto: (
      <>
        Fala o pedido como falaria com um funcionário. Se faltar a quantidade ou o prazo, o agente pergunta só isso. Depois
        repete tudo em voz alta, com os números por extenso, antes de ligar.
      </>
    ),
    tela: (p) => <TelaPedido p={p} />,
  },
  {
    curto: "Ele negocia",
    titulo: "O agente liga e negocia",
    texto: (
      <>
        Liga para um fornecedor, depois para o outro, e já abre dizendo que é uma inteligência artificial. Pede o preço e tenta
        melhorar: lembra quanto você pagou da última vez ou pede desconto pelo volume, pelo pagamento à vista ou pelo frete. O
        seu teto não vai junto: ele não tem como deixar escapar.
      </>
    ),
    tela: (p) => <TelaLigacao p={p} />,
  },
  {
    curto: "Você fecha",
    titulo: "Você aprova com um “fecha”",
    texto: (
      <>
        O código compara as propostas pelo total com frete e descarta a que chega depois do prazo. O agente liga de volta,
        explica e pergunta. A compra só fecha com o seu “fecha”, na ligação ou no painel.
      </>
    ),
    tela: (p) => <TelaDecisao p={p} />,
  },
];

// Marcadores do celular (tempos empilhados): onde cada passo começa, em % da altura da tela do tempo. O último de
// cada tempo vai além da tela, até o próximo tempo: vale o maior passo que a linha do meio da janela cruza.
const PASSO_NA_TELA = (n: number, j: number) => (n === 1 ? 0 : -25 + (j * 65) / (n - 1));

/** O indicador 1·2·3: preso no topo no celular, abaixo do título nas telas largas. Toque leva ao começo do tempo. */
function Indicador({ tempo, passo, onIr }: { tempo: number; passo: number; onIr: (t: number) => void }) {
  return (
    <nav aria-label="Os três tempos" className="historia-indicador">
      <ol className="grid grid-cols-3">
        {TEMPOS.map((t, i) => (
          <li key={t.curto}>
            <button
              type="button"
              data-slot="button"
              aria-current={i === tempo ? "step" : undefined}
              onClick={() => onIr(i)}
              className="historia-indicador-botao m-press m-focus"
            >
              <span className="historia-indicador-numero">{i + 1}</span>
              <span className="historia-indicador-rotulo">{t.curto}</span>
            </button>
          </li>
        ))}
      </ol>
      <div aria-hidden className="historia-linha">
        {/* Presa à rolagem por CSS onde houver; senão, anda com o passo. */}
        <div className="historia-linha-cheia" style={{ transform: `scaleX(${passo / FIM})` }} />
      </div>
    </nav>
  );
}

/** Os três tempos da compra, contados pela rolagem. */
export function TresTempos({ titulo }: { titulo: ReactNode }) {
  // Sem JavaScript, cada tempo fica no seu fim. Com movimento reduzido, as telas ficam no fim e só o indicador anda.
  const [passo, setPasso] = useState<number>(FIM);
  const [parado, setParado] = useState(false);
  const trilho = useRef<HTMLDivElement>(null);
  const tempo = Math.max(0, tempoDo(passo));

  useEffect(() => {
    const raiz = trilho.current;
    if (!raiz) return;
    setParado(matchMedia("(prefers-reduced-motion: reduce)").matches);
    setPasso(0);
    // Uma faixa fina no meio da janela: o passo é o maior marcador que ela cruza. Os marcadores do modo que não
    // está na tela ficam com display: none e nunca cruzam.
    const cruzando = new Set<number>();
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          const j = Number((e.target as HTMLElement).dataset.passo);
          if (e.isIntersecting) cruzando.add(j);
          else cruzando.delete(j);
        }
        if (!cruzando.size) return;
        setPasso(Math.max(...cruzando));
      },
      { rootMargin: "-50% 0px -49% 0px" },
    );
    raiz.querySelectorAll("[data-passo]").forEach((m) => io.observe(m));
    return () => io.disconnect();
  }, []);

  // Leva a linha do meio da janela ao começo do tempo, no marcador que está valendo (o do quadro ou o do celular).
  const ir = (t: number) => {
    const alvo = [...(trilho.current?.querySelectorAll<HTMLElement>(`[data-passo="${TEMPOS_PASSOS[t][0]}"]`) ?? [])].find(
      (m) => m.offsetParent !== null,
    );
    if (!alvo) return;
    const y = alvo.getBoundingClientRect().top + scrollY - innerHeight / 2 + 2;
    scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div
      ref={trilho}
      className="historia-trilho"
      style={{ "--trilho": `${TRILHO_SVH}svh` } as CSSProperties}
    >
      <div className="historia-quadro">
        <div className="historia-titulo">{titulo}</div>
        <Indicador tempo={tempo} passo={passo} onIr={ir} />
        <div aria-hidden className="historia-fundo" />
        <ol className="historia-tempos">
          {TEMPOS.map((t, i) => (
            <li key={t.curto} className="historia-tempo" data-lado={i < tempo ? "antes" : i > tempo ? "depois" : "agora"}>
              <div className="historia-texto">
                <span className="historia-texto-numero font-display text-[64px] leading-[0.8] text-campo">{i + 1}</span>
                <h3 className="font-display text-[34px] leading-[0.95] tracking-[0.01em] text-tinta sm:text-[44px]">{t.titulo}</h3>
                <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-palha sm:text-[17px]">{t.texto}</p>
              </div>
              {/* A tela é ilustração: fora da leitura e do Tab (o celular tem botões de verdade). */}
              <div className="historia-palco" aria-hidden inert>
                {t.tela(limita(parado ? FIM : passo, i))}
                {/* Marcadores do celular, dentro da tela do tempo. */}
                {Array.from({ length: TEMPOS_PASSOS[i][1] - TEMPOS_PASSOS[i][0] + 1 }, (_, j) => {
                  const n = TEMPOS_PASSOS[i][1] - TEMPOS_PASSOS[i][0] + 1;
                  const topo = PASSO_NA_TELA(n, j);
                  const fim = j === n - 1 ? 160 : PASSO_NA_TELA(n, j + 1);
                  return (
                    <span
                      key={j}
                      data-passo={TEMPOS_PASSOS[i][0] + j}
                      className="historia-marca-celular"
                      style={{ top: `${topo}%`, height: `${fim - topo}%` }}
                    />
                  );
                })}
              </div>
            </li>
          ))}
        </ol>
      </div>
      {/* Marcadores do quadro preso: a linha do meio da janela começa 50 svh abaixo do topo do trilho. */}
      {INICIO.map((inicio, j) => (
        <span
          key={j}
          aria-hidden
          data-passo={j}
          className="historia-marca-quadro"
          style={{ top: `calc(50svh + ${inicio}svh)`, height: `${(INICIO[j + 1] ?? TRILHO_SVH) - inicio}svh` }}
        />
      ))}
    </div>
  );
}

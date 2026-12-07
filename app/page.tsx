// A landing: quem chega pelo QR, pelo post da NewHack ou por um link do time descobre aqui o que testar
// e o que o Desenrola faz. A demo de voz mora em /voz (links antigos /?auto=N vão para lá: next.config.ts).
import type { ComponentType, ReactNode } from "react";
import {
  ArrowRight,
  ArrowsClockwise,
  ArrowSquareOut,
  ChatCircleText,
  CheckCircle,
  ClockCounterClockwise,
  DeviceMobile,
  FileCsv,
  GithubLogo,
  Headphones,
  LockKey,
  MapPin,
  Microphone,
  PhoneCall,
  Plant,
  Scales,
  SquaresFour,
  Storefront,
  Timer,
  Trophy,
  UsersThree,
  Calculator,
} from "@phosphor-icons/react/dist/ssr";
import type { IconProps } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ChatBubble } from "@/components/ui/chat-bubble";
import { CAPACIDADES } from "@/lib/capacidades";
import { cn } from "@/lib/utils";

type Icone = ComponentType<IconProps>;

const REPO = "https://github.com/leeunam/unmute";
const POST = "https://newhack.vc/blog/quando-a-voz-encontra-um-problema-real-unmute";

const ICONE_CAPACIDADE: Record<string, Icone> = {
  pedido: ChatCircleText,
  ligacao: PhoneCall,
  teto: LockKey,
  codigo: Calculator,
  comparacao: Scales,
  aprovacao: CheckCircle,
  memoria: ClockCounterClockwise,
  painel: SquaresFour,
  cadastro: FileCsv,
  busca: MapPin,
  reserva: ArrowsClockwise,
  latencia: Timer,
};

// Medidos e registrados em TESTES.md e no README.
const NUMEROS: { valor: string; rotulo: string }[] = [
  { valor: "1,54 s", rotulo: "até a resposta começar, numa conversa simples" },
  { valor: "1,8 a 2,0 s", rotulo: "no fluxo completo, com o pedido e as ligações" },
  { valor: "14 de 14", rotulo: "negociações em texto, e o teto nunca apareceu na fala" },
  { valor: "71", rotulo: "testes automáticos das regras e do painel, sem LLM" },
];

// Os celulares abrem em outra aba: quem faz o fornecedor fica com a sua tela aberta.
const novaAba = { target: "_blank", rel: "noreferrer" } as const;

function Botao({
  href,
  icone: I,
  children,
  variante = "tertiary",
  tamanho = "default",
  aba,
}: {
  href: string;
  icone: Icone;
  children: ReactNode;
  variante?: "primary" | "tertiary";
  tamanho?: "default" | "lg";
  aba?: boolean;
}) {
  return (
    <a href={href} {...(aba ? novaAba : {})} className={cn(buttonVariants({ variant: variante, size: tamanho }), "w-full sm:w-auto")}>
      <I weight="duotone" />
      {children}
    </a>
  );
}

function Selo({ icone: I }: { icone: Icone }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-surface-accent text-primary-ink">
      <I weight="duotone" className="size-5" />
    </span>
  );
}

function Secao({ id, titulo, sub, children }: { id: string; titulo: string; sub?: string; children: ReactNode }) {
  return (
    // data-slot: sem ele, o estilo antigo de <section> (globals.css) transformaria a seção num cartão.
    <section data-slot="secao" aria-labelledby={id} className="mt-14 sm:mt-16">
      <h2 id={id} className="text-[22px] leading-tight font-semibold tracking-[-0.015em]">
        {titulo}
      </h2>
      {sub ? <p className="mt-1.5 max-w-[62ch] text-[15px] text-muted-foreground">{sub}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

const PASSOS: { titulo: string; texto: ReactNode; botoes: ReactNode }[] = [
  {
    titulo: "Faça o pedido",
    texto: (
      <>
        Toque no microfone e peça, por exemplo: <i>“Preciso de diesel S10 pra reabastecer até quinta, desenrola um preço de até
        15 mil.”</i> Responda o que o agente perguntar e diga “pode ligar”.
      </>
    ),
    botoes: (
      <Botao href="/voz" icone={Microphone} variante="primary">
        Demo de voz
      </Botao>
    ),
  },
  {
    titulo: "Atenda os celulares",
    texto: (
      <>
        Alguém atende o celular do A e negocia como fornecedor. Quando a ligação acaba, o do B toca sozinho. O ideal é cada
        celular num computador diferente, para não dar eco.
      </>
    ),
    botoes: (
      <>
        <Botao href="/fornecedor/a" icone={DeviceMobile} aba>
          Celular do fornecedor A
        </Botao>
        <Botao href="/fornecedor/b" icone={DeviceMobile} aba>
          Celular do fornecedor B
        </Botao>
      </>
    ),
  },
  {
    titulo: "Diga “fecha”",
    texto: (
      <>
        A tela do produtor toca com as duas propostas e a recomendação. Atenda e diga “fecha”, ou aprove a proposta no painel.
        Nada é comprado sem isso.
      </>
    ),
    botoes: (
      <Botao href="/painel?voz" icone={CheckCircle}>
        Aprovar no painel
      </Botao>
    ),
  },
];

const CAMINHOS: { titulo: string; texto: string; icone: Icone; botoes: ReactNode }[] = [
  {
    titulo: "Painel do produtor",
    texto:
      "As cotações, as propostas lado a lado com frete e prazo, o que você pagou a cada fornecedor e a busca de fornecedores por região.",
    icone: Storefront,
    botoes: (
      <Botao href="/painel?perfil=produtor" icone={ArrowRight}>
        Abrir o painel do produtor
      </Botao>
    ),
  },
  {
    titulo: "Painel da cooperativa",
    texto:
      "Os cooperados, a última cotação de cada um, o convite para novos e a importação da base por CSV.",
    icone: UsersThree,
    botoes: (
      <Botao href="/painel?perfil=cooperativa" icone={ArrowRight}>
        Abrir o painel da cooperativa
      </Botao>
    ),
  },
  {
    titulo: "Celular do fornecedor",
    texto:
      "A tela que imita o telefone de quem vende. Toca quando o agente liga, e quem atende faz o papel do fornecedor. Nenhuma empresa real é chamada.",
    icone: DeviceMobile,
    botoes: (
      <>
        <Botao href="/fornecedor/a" icone={DeviceMobile} aba>
          Celular do A
        </Botao>
        <Botao href="/fornecedor/b" icone={DeviceMobile} aba>
          Celular do B
        </Botao>
      </>
    ),
  },
];

export default function Landing() {
  return (
    <main className="tela mx-auto max-w-[1120px] px-5 pt-8 pb-12 sm:px-8 sm:pt-12">
      {/* Topo: o que é, e o botão para testar. */}
      <div className="grid items-center gap-10 sm:mt-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <span className="mb-5 grid size-11 place-items-center rounded-xl bg-surface-accent text-primary-ink">
            <Plant weight="duotone" className="size-6" />
          </span>
          <h1 className="text-[32px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[44px]">Desenrola Agro</h1>
          <p className="mt-4 max-w-[34ch] text-[19px] leading-snug text-foreground/85 sm:text-[22px]">
            O agente de voz que liga para os fornecedores, negocia e traz a melhor proposta para o produtor aprovar.
          </p>
          <div className="mt-8">
            <Botao href="/voz" icone={Microphone} variante="primary" tamanho="lg">
              Testar a demo de voz
            </Botao>
          </div>
          <p className="mt-4 max-w-[56ch] text-sm text-muted-foreground">
            Você pede um insumo falando, o agente confirma o pedido e liga para dois fornecedores simulados.
          </p>
          <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
            <Headphones weight="duotone" className="mt-0.5 size-4 shrink-0 text-primary-ink" />
            Use fone de ouvido: sem ele, o agente escuta a própria voz.
          </p>
        </div>

        {/* O pedido e a volta do agente, como aparecem na demo. */}
        <Card className="flex flex-col gap-3 rounded-3xl bg-surface-2 p-5 sm:p-6" aria-label="Exemplo de conversa">
          <ChatBubble direction="outbound" signature="Produtor">
            Oi, preciso falar com meu fornecedor de combustível, pra reabastecer até quinta. Desenrola um preço de até 15 mil.
          </ChatBubble>
          <ChatBubble direction="inbound" signature="Agente">
            Quantos litros?
          </ChatBubble>
          <ChatBubble direction="inbound" signature="Agente, depois das ligações">
            O A sai por catorze mil e duzentos, com entrega na quarta. O B é mais barato, mas só entrega na sexta. Fecho com o A?
          </ChatBubble>
          <ChatBubble direction="outbound" signature="Produtor">
            Fecha.
          </ChatBubble>
        </Card>
      </div>

      <Secao id="como-testar" titulo="Como testar" sub="Três passos. Dá para fazer sozinho, mas fica melhor com alguém atendendo os celulares.">
        <ol className="grid gap-4 md:grid-cols-3">
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <Card className="flex h-full flex-col p-6">
                <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground tabular-nums">
                  {i + 1}
                </span>
                <CardTitle as="h3" className="mt-4">
                  {p.titulo}
                </CardTitle>
                <CardDescription className="mt-2 flex-1 text-[15px] leading-relaxed">{p.texto}</CardDescription>
                <div className="mt-5 flex flex-wrap gap-2">{p.botoes}</div>
              </Card>
            </li>
          ))}
        </ol>
      </Secao>

      <Secao id="outros-caminhos" titulo="Outros caminhos" sub="O painel de compras e os celulares abrem sem microfone.">
        <div className="grid gap-4 md:grid-cols-3">
          {CAMINHOS.map((c) => (
            <Card key={c.titulo} className="flex h-full flex-col p-6">
              <div className="flex items-center gap-3">
                <Selo icone={c.icone} />
                <CardTitle as="h3">{c.titulo}</CardTitle>
              </div>
              <CardDescription className="mt-3 flex-1 text-[15px] leading-relaxed">{c.texto}</CardDescription>
              <div className="mt-5 flex flex-wrap gap-2">{c.botoes}</div>
            </Card>
          ))}
        </div>
      </Secao>

      <Secao
        id="o-que-faz"
        titulo="O que o Desenrola faz"
        sub="O modelo conversa; as regras que não podem falhar moram no código."
      >
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPACIDADES.map((c) => {
            const I = ICONE_CAPACIDADE[c.id] ?? Plant;
            return (
              <li key={c.id}>
                <Card className="flex h-full flex-col p-6">
                  <Selo icone={I} />
                  <CardTitle as="h3" className="mt-4">
                    {c.titulo}
                  </CardTitle>
                  <CardDescription className="mt-2 flex-1 text-[15px] leading-relaxed">{c.frase}</CardDescription>
                  {c.onde ? (
                    <p className="mt-4 text-[13px] text-muted-foreground">
                      Onde ver:{" "}
                      {c.onde.href ? (
                        <a href={c.onde.href} className="font-medium underline-offset-4 hover:underline">
                          {c.onde.texto}
                        </a>
                      ) : (
                        c.onde.texto
                      )}
                    </p>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      </Secao>

      <footer className="mt-16 border-t border-border pt-10">
        <h2 className="text-sm font-medium text-muted-foreground">O que medimos</h2>
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
          {NUMEROS.map((n) => (
            <p key={n.valor} className="m-0">
              <span className="block text-[26px] leading-none font-semibold tracking-[-0.02em] tabular-nums">{n.valor}</span>
              <span className="mt-2 block text-[13px] leading-snug text-muted-foreground">{n.rotulo}</span>
            </p>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <a href={POST} {...novaAba} className="inline-flex items-center gap-2 no-underline">
            <Badge variant="status" tone="success" size="lg" icon={false}>
              <Trophy weight="duotone" />
              1º lugar no UNMUTE by Agora, 2026
            </Badge>
            <ArrowSquareOut className="size-4 text-muted-foreground" />
          </a>
          <a href={REPO} {...novaAba} className="inline-flex items-center gap-2 text-sm font-medium underline-offset-4 hover:underline">
            <GithubLogo weight="duotone" className="size-[18px]" />
            Código no GitHub
          </a>
        </div>
        <p className="mt-6 text-[13px] text-muted-foreground">
          Na demo, os fornecedores são pessoas numa tela que imita o celular. Nenhuma empresa real é chamada.
        </p>
      </footer>
    </main>
  );
}

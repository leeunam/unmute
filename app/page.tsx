// A landing: quem chega pelo QR, pelo post da NewHack ou por um link do time entende o Desenrola, testa a demo
// de voz a um clique e acha cada tela. A demo mora em /voz (links antigos /?auto=N vão para lá: next.config.ts).
import type { ComponentType, ReactNode } from "react";
import {
  ArrowRight,
  ArrowsClockwise,
  ArrowSquareOut,
  ArrowUpRight,
  Calculator,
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
} from "@phosphor-icons/react/dist/ssr";
import type { IconProps } from "@phosphor-icons/react";
import { Bebas_Neue } from "next/font/google";
import { buttonVariants } from "@/components/ui/button";
import { DemoConversa } from "@/components/landing/demo-conversa";
import { Grama } from "@/components/landing/grama";
import { TresTempos } from "@/components/landing/tres-tempos";
import { CAPACIDADES } from "@/lib/capacidades";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";

type Icone = ComponentType<IconProps>;

// A letra dos títulos do deck. Carregada aqui, e não no layout: /voz, /fornecedor e o painel não a baixam.
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });

const REPO = "https://github.com/leeunam/unmute";
const POST = "https://newhack.vc/blog/quando-a-voz-encontra-um-problema-real-unmute";
// Fontes do problema (docs/negocio/SPREAD-DIESEL-ANP.md e RELATORIO-ECONOMIA.md).
const ANP =
  "https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/arquivos-precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas";
const UNICAFES = "https://www.unicafes.org.br/upload/download/1027.pdf";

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
const NUMEROS: { valor: string; unidade?: string; rotulo: string }[] = [
  { valor: "1,54", unidade: "s", rotulo: "até a resposta começar, numa conversa simples" },
  { valor: "1,8–2,1", unidade: "s", rotulo: "no fluxo completo, com o pedido e as ligações" },
  { valor: "14/14", rotulo: "negociações em texto, e o teto nunca apareceu na fala" },
  { valor: "71", rotulo: "testes automáticos das regras e do painel, sem LLM" },
];

// As regras que o código garante, na voz do produtor (lib/negociacao.ts, lib/compra.ts).
const REGRAS = [
  "Diz que é uma inteligência artificial logo no alô.",
  "Não sabe o seu teto: leva só uma meta de preço.",
  "Só desliga com preço, prazo, frete e pagamento, ou quando o fornecedor não pode atender.",
  "Não compra nada sem o seu “fecha”.",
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
  className,
}: {
  href: string;
  icone: Icone;
  children: ReactNode;
  variante?: "primary" | "tertiary";
  tamanho?: "default" | "lg";
  aba?: boolean;
  className?: string;
}) {
  return (
    <a
      href={href}
      {...(aba ? novaAba : {})}
      className={cn(buttonVariants({ variant: variante, size: tamanho }), "w-full sm:w-auto", className)}
    >
      <I weight="duotone" />
      {children}
    </a>
  );
}

/** O botão da demo sobre o fundo escuro: broto com tinta, contraste alto. */
function BotaoDemo({ className, children = "Testar a demo de voz" }: { className?: string; children?: ReactNode }) {
  return (
    <a
      href="/voz"
      className={cn(
        "m-press m-focus inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-broto px-6 text-[16px] font-semibold whitespace-nowrap text-tinta shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_8px_24px_-8px_rgb(159_211_139/0.55)] hover:bg-[#b2dea0] sm:w-auto",
        className,
      )}
    >
      <Microphone weight="fill" className="size-5" />
      {children}
    </a>
  );
}

function AvisoFone({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 text-sm text-white/70", className)}>
      <Headphones weight="duotone" className="mt-0.5 size-4 shrink-0 text-broto" />
      Use fone de ouvido: sem ele, o agente escuta a própria voz.
    </p>
  );
}

function Titulo({ id, sobre, children, className }: { id: string; sobre?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      {sobre ? <p className="font-display text-[22px] tracking-[0.06em] text-campo-2">{sobre}</p> : null}
      <h2 id={id} className="mt-1 max-w-[18ch] font-display text-[44px] leading-[0.92] tracking-[0.005em] text-tinta sm:text-[64px]">
        {children}
      </h2>
    </div>
  );
}

/** Linhas de plantio fugindo para o horizonte, no pé do painel do topo. */
function Lavoura() {
  const linhas = Array.from({ length: 25 }, (_, i) => -600 + i * 100);
  return (
    <svg aria-hidden viewBox="0 0 1200 400" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[42%] w-full">
      <g stroke="#9fd38b" strokeOpacity="0.09" strokeWidth="1.5" vectorEffect="non-scaling-stroke">
        {linhas.map((x) => (
          <line key={x} x1="600" y1="-240" x2={x} y2="400" vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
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
        Abrir a demo de voz
      </Botao>
    ),
  },
  {
    titulo: "Atenda os celulares",
    texto: (
      <>
        Alguém atende o celular do A e faz o papel do fornecedor. Quando a ligação acaba, o do B toca sozinho. Melhor cada
        celular num computador, para não dar eco.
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
        A sua tela toca de volta com as duas propostas e a recomendação. Atenda e diga “fecha”, ou aprove no painel. Sem isso,
        nada é comprado.
      </>
    ),
    botoes: (
      <Botao href="/painel?voz" icone={CheckCircle}>
        Aprovar no painel
      </Botao>
    ),
  },
];

const CAMINHOS: { titulo: string; texto: string; icone: Icone; links: { href: string; rotulo: string; aba?: boolean }[] }[] = [
  {
    titulo: "Painel do produtor",
    texto: "As cotações, as propostas lado a lado com frete e prazo, o que você pagou a cada fornecedor e a busca por região.",
    icone: Storefront,
    links: [{ href: "/painel?perfil=produtor", rotulo: "Abrir o painel do produtor" }],
  },
  {
    titulo: "Painel da cooperativa",
    texto: "Os cooperados, a última cotação de cada um, o convite para novos e a importação da base por CSV.",
    icone: UsersThree,
    links: [{ href: "/painel?perfil=cooperativa", rotulo: "Abrir o painel da cooperativa" }],
  },
  {
    titulo: "Celular do fornecedor",
    texto: "A tela que imita o telefone de quem vende. Toca quando o agente liga. Nenhuma empresa real é chamada.",
    icone: DeviceMobile,
    links: [
      { href: "/fornecedor/a", rotulo: "Celular do A", aba: true },
      { href: "/fornecedor/b", rotulo: "Celular do B", aba: true },
    ],
  },
];

type Busca = Promise<Record<string, string | string[] | undefined>>;

// O toggle de dados de pior caso: só em desenvolvimento (em produção, nem entra no bundle).
const AlternarLanding =
  process.env.NODE_ENV !== "production" ? dynamic(() => import("@/components/dev/alternar-dados").then((m) => m.AlternarLanding)) : null;

/**
 * Em desenvolvimento, /?data=pior troca as constantes pelo fixture (lib/pior-caso/landing.ts). Em produção o bloco some:
 * a página não lê a URL e continua estática.
 */
async function dadosDaLanding(searchParams: Busca) {
  if (process.env.NODE_ENV !== "production") {
    if ((await searchParams).data !== "pior") return null;
    const f = await import("@/lib/pior-caso/landing");
    return { capacidades: f.CAPACIDADES_PIOR, numeros: f.NUMEROS_PIOR, roteiro: f.ROTEIRO_PIOR };
  }
  return null;
}

export default async function Landing({ searchParams }: { searchParams: Busca }) {
  const pior = await dadosDaLanding(searchParams);
  const capacidades = pior?.capacidades ?? CAPACIDADES;
  const numeros = pior?.numeros ?? NUMEROS;
  return (
    <main className={`${bebas.variable} tela overflow-x-clip bg-[#fbfcfa] text-tinta`}>
      {/* Topo: o painel escuro com o campo ao fundo, a frase, a demo a um clique e a conversa tocando. */}
      <div className="p-2 sm:p-3">
        <header className="lavoura relative isolate overflow-hidden rounded-[24px] text-white sm:rounded-[32px]">
          <Lavoura />
          <nav aria-label="Principal" className="relative mx-auto flex max-w-[1200px] items-center gap-6 px-5 pt-5 sm:px-10 sm:pt-7">
            <a href="/" className="flex items-center gap-2 text-white no-underline">
              <Plant weight="duotone" className="size-7 text-broto" />
              <span className="font-display text-[28px] leading-none tracking-[0.02em]">Desenrola Agro</span>
            </a>
            <div className="ml-auto hidden items-center gap-7 text-[15px] text-white/75 md:flex">
              <a href="#como-funciona" className="text-inherit no-underline hover:text-white">
                Como funciona
              </a>
              <a href="#como-testar" className="text-inherit no-underline hover:text-white">
                Como testar
              </a>
              <a href="#o-que-faz" className="text-inherit no-underline hover:text-white">
                O que já faz
              </a>
            </div>
            <a
              href={REPO}
              {...novaAba}
              aria-label="Código no GitHub"
              className="m-fade ml-auto grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white md:ml-0"
            >
              <GithubLogo weight="duotone" className="size-6" />
            </a>
          </nav>

          <div className="relative mx-auto grid max-w-[1200px] items-center gap-12 px-5 pt-10 pb-12 sm:px-10 sm:pt-16 sm:pb-20 lg:grid-cols-[minmax(0,13fr)_minmax(0,11fr)] lg:gap-12 lg:pt-14 lg:pb-12">
            <div>
              <a
                href={POST}
                {...novaAba}
                className="m-fade inline-flex items-center gap-2 rounded-full bg-white/10 py-1.5 pr-3 pl-2 text-[13px] font-medium text-white no-underline ring-1 ring-white/15 hover:bg-white/15"
              >
                <span className="grid size-6 place-items-center rounded-full bg-broto text-tinta">
                  <Trophy weight="fill" className="size-3.5" />
                </span>
                1º lugar no UNMUTE by Agora, 2026
                <ArrowUpRight className="size-3.5 text-white/60" />
              </a>
              <h1 className="mt-6 font-display text-[60px] leading-[0.88] tracking-[0.005em] sm:text-[80px] xl:text-[88px]">
                Fala o que precisa.
                <span className="block text-broto">O agente desenrola o preço.</span>
              </h1>
              <p className="mt-6 max-w-[46ch] text-[17px] leading-relaxed text-white/80 sm:text-[19px]">
                Um agente de voz para o produtor rural. Ele liga para os seus fornecedores, negocia dentro do limite que você deu
                e volta com a melhor proposta. Nada é comprado sem o seu “fecha”.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <BotaoDemo />
                <a
                  href="#como-testar"
                  className="m-fade inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium text-white no-underline ring-1 ring-white/25 hover:bg-white/10"
                >
                  Como testar
                  <ArrowRight className="size-4" />
                </a>
              </div>
              <AvisoFone className="mt-4" />
            </div>

            <DemoConversa roteiro={pior?.roteiro} />
          </div>
          <Grama className="relative -mb-px text-broto/25" />
        </header>
      </div>

      <div className="mx-auto max-w-[1200px] px-5 sm:px-10">
        {/* O problema, com os números e as fontes. */}
        <section data-slot="secao" aria-labelledby="problema" className="pt-20 sm:pt-28">
          <Titulo id="problema" sobre="O problema">
            Pra pagar menos, hoje é preciso ligar pra todo mundo.
          </Titulo>
          <div className="mt-12 grid border-y border-border sm:grid-cols-2">
            <div className="py-8 sm:pr-10">
              <p className="font-display text-[96px] leading-[0.8] text-campo sm:text-[128px]">14%</p>
              <p className="mt-4 max-w-[38ch] text-[17px] leading-relaxed">
                de diferença no litro do diesel S10 entre postos de Sorriso (MT), no mesmo dia: de R$ 7,09 a R$ 8,09. Numa compra de
                2.000 litros, são R$ 2.000.
              </p>
              <a href={ANP} {...novaAba} className="mt-3 inline-flex items-center gap-1 text-[13px] text-palha underline-offset-4 hover:underline">
                Fonte: ANP, Levantamento de Preços de Combustíveis, coleta de 10/11/2026
                <ArrowSquareOut className="size-3.5" />
              </a>
            </div>
            <div className="border-t border-border py-8 sm:border-t-0 sm:border-l sm:pl-10">
              <p className="font-display text-[96px] leading-[0.8] text-campo sm:text-[128px]">8</p>
              <p className="mt-4 max-w-[38ch] text-[17px] leading-relaxed">
                fornecedores consultados numa cotação real de 15 mil litros de diesel em Feliz Natal (MT).
              </p>
              <a href={UNICAFES} {...novaAba} className="mt-3 inline-flex items-center gap-1 text-[13px] text-palha underline-offset-4 hover:underline">
                Fonte: Unicafes, cotação de janeiro de 2025
                <ArrowSquareOut className="size-3.5" />
              </a>
            </div>
          </div>
          <p className="mt-8 max-w-[62ch] text-[17px] leading-relaxed text-palha">
            Quem não tem tempo de ligar para todo mundo paga a diferença. E no interior a cotação não vai virar formulário tão cedo:
            o fornecedor resolve por telefone, e o produtor está no campo, com as mãos ocupadas.
          </p>
        </section>

        {/* A história em três tempos. */}
        <section data-slot="secao" aria-labelledby="como-funciona" className="pt-24 sm:pt-32">
          <Titulo id="como-funciona" sobre="Como funciona" className="mb-12 sm:mb-16">
            Três tempos, e a compra está feita.
          </Titulo>
          <TresTempos />
        </section>
      </div>

      {/* As regras que não dependem do modelo. */}
      <section data-slot="secao" aria-labelledby="regras" className="px-2 pt-16 sm:px-3 sm:pt-24">
        <div className="lavoura relative overflow-hidden rounded-[24px] px-5 py-16 text-white sm:rounded-[32px] sm:px-10 sm:py-24">
          <div className="relative mx-auto grid max-w-[1200px] gap-12 lg:grid-cols-2 lg:items-end">
            <div>
              <p className="font-display text-[22px] tracking-[0.06em] text-broto">Regras de negociação</p>
              <h2 id="regras" className="mt-1 font-display text-[52px] leading-[0.9] sm:text-[80px]">
                O agente negocia.
                <span className="block text-broto">Quem fecha é você.</span>
              </h2>
              <p className="mt-6 max-w-[46ch] text-[17px] leading-relaxed text-white/75">
                O modelo conversa. As regras que não podem falhar moram no código, e valem em toda ligação.
              </p>
            </div>
            <ul className="divide-y divide-white/15 border-y border-white/15">
              {REGRAS.map((r) => (
                <li key={r} className="flex items-start gap-4 py-5 text-[18px] leading-snug sm:text-[20px]">
                  <CheckCircle weight="fill" className="mt-0.5 size-6 shrink-0 text-broto" />
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-5 sm:px-10">
        {/* Como testar: os três passos e os outros caminhos. */}
        <section data-slot="secao" aria-labelledby="como-testar" className="pt-24 sm:pt-32">
          <Titulo id="como-testar" sobre="Como testar">
            Teste agora, em três passos.
          </Titulo>
          <p className="mt-5 max-w-[56ch] text-[17px] leading-relaxed text-palha">
            Dá para fazer sozinho, mas fica melhor com alguém atendendo os celulares. Use fone de ouvido: sem ele, o agente escuta a
            própria voz.
          </p>
          <ol className="mt-12 grid border-t border-border md:grid-cols-3">
            {PASSOS.map((p, i) => (
              <li
                key={p.titulo}
                className="flex flex-col border-b border-border py-8 md:border-b-0 md:px-8 md:first:pl-0 md:last:pr-0 md:[&+li]:border-l"
              >
                <span className="font-display text-[56px] leading-[0.8] text-campo">{i + 1}</span>
                <h3 className="mt-4 text-[19px] font-semibold tracking-[-0.01em]">{p.titulo}</h3>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-palha">{p.texto}</p>
                <div className="mt-6 flex flex-wrap gap-2">{p.botoes}</div>
              </li>
            ))}
          </ol>

          <h3 className="mt-16 text-[13px] font-semibold tracking-[0.08em] text-palha uppercase">Outros caminhos, sem microfone</h3>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {CAMINHOS.map((c) => (
              <li key={c.titulo} className="flex flex-col rounded-[20px] bg-nevoa p-6">
                <c.icone weight="duotone" className="size-7 text-campo-2" />
                <p className="mt-4 text-[17px] font-semibold">{c.titulo}</p>
                <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-palha">{c.texto}</p>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                  {c.links.map((l) => (
                    <a
                      key={l.href}
                      href={l.href}
                      {...(l.aba ? novaAba : {})}
                      className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-campo-2 underline-offset-4 hover:underline"
                    >
                      {l.rotulo}
                      <ArrowRight className="size-4" />
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* O que já funciona: a lista de lib/capacidades.ts, sem tirar nem pôr. */}
        <section data-slot="secao" aria-labelledby="o-que-faz" className="pt-24 sm:pt-32">
          <Titulo id="o-que-faz" sobre="O que já faz">
            Tudo aqui roda na demo hoje.
          </Titulo>
          <ul className="mt-12 grid border-t border-border sm:grid-cols-2 lg:grid-cols-3">
            {capacidades.map((c) => {
              const I = ICONE_CAPACIDADE[c.id] ?? Plant;
              return (
                <li key={c.id} className="flex flex-col border-b border-border py-8 sm:px-6 sm:odd:pl-0 lg:px-8 lg:odd:pl-8 lg:[&:nth-child(3n+1)]:pl-0 lg:[&:nth-child(3n)]:pr-0">
                  <I weight="duotone" className="size-7 text-campo-2" />
                  <h3 className="mt-4 text-[17px] leading-snug font-semibold">{c.titulo}</h3>
                  <p className="mt-2 flex-1 text-[15px] leading-relaxed text-palha">{c.frase}</p>
                  {c.onde ? (
                    <p className="mt-4 text-[13px] text-palha">
                      Onde ver:{" "}
                      {c.onde.href ? (
                        <a href={c.onde.href} className="font-medium text-campo-2 underline-offset-4 hover:underline">
                          {c.onde.texto}
                        </a>
                      ) : (
                        c.onde.texto
                      )}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        {/* Os números medidos. */}
        <section data-slot="secao" aria-labelledby="medido" className="pt-24 sm:pt-32">
          <Titulo id="medido" sobre="Medido, não prometido">
            O que a gente mediu.
          </Titulo>
          <dl className="mt-12 grid grid-cols-2 gap-y-10 border-t border-border pt-10 lg:grid-cols-4">
            {numeros.map((n) => (
              <div key={n.valor} className="pr-4">
                <dt className="sr-only">{n.rotulo}</dt>
                <dd className="m-0">
                  <span className="block font-display text-[48px] leading-[0.85] text-tinta tabular-nums sm:text-[64px]">
                    {n.valor}
                    {n.unidade ? <span className="ml-1 font-sans text-[22px] font-medium text-palha sm:text-[26px]">{n.unidade}</span> : null}
                  </span>
                  <span className="mt-3 block max-w-[24ch] text-[14px] leading-snug text-palha">{n.rotulo}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* Fecho: a demo de novo, o prêmio, o código e a grama do deck. */}
      <footer className="px-2 pt-24 pb-2 sm:px-3 sm:pt-32 sm:pb-3">
        <div className="relative overflow-hidden rounded-[24px] bg-campo-2 text-white sm:rounded-[32px]">
          <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-8 px-5 pt-16 pb-10 sm:px-10 sm:pt-24 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-display text-[56px] leading-[0.88] sm:text-[96px]">
                Pede o diesel.
                <span className="block text-tinta">A gente desenrola.</span>
              </h2>
              <p className="mt-5 max-w-[44ch] text-[17px] leading-relaxed text-white">
                Você faz o pedido, alguém atende os celulares e você ouve a proposta.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto">
              <BotaoDemo className="bg-white hover:bg-white/90" />
              <AvisoFone className="text-white [&_svg]:text-white" />
            </div>
          </div>
          <div className="mx-auto flex max-w-[1200px] flex-col gap-4 border-t border-white/20 px-5 py-6 text-[14px] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-10">
            <a href={POST} {...novaAba} className="inline-flex items-center gap-2 font-medium text-white no-underline hover:underline">
              <Trophy weight="duotone" className="size-[18px]" />
              1º lugar no UNMUTE by Agora, 2026: leia o post
              <ArrowSquareOut className="size-4 text-white/70" />
            </a>
            <a href={REPO} {...novaAba} className="inline-flex items-center gap-2 font-medium text-white no-underline hover:underline">
              <GithubLogo weight="duotone" className="size-[18px]" />
              Código no GitHub
            </a>
            <p className="m-0 text-white">Na demo, os fornecedores são pessoas numa tela que imita o celular. Nenhuma empresa real é chamada.</p>
          </div>
          <Grama className="-mb-px text-tinta/60" />
        </div>
      </footer>
      {AlternarLanding && <AlternarLanding />}
    </main>
  );
}

"use client";

// "Outros caminhos, sem microfone": cada cartão abre com uma prévia viva do que tem lá dentro.
// Os painéis são HTML estático (public/painel), então as miniaturas copiam a marcação e as cores de painel.js e
// painel.css, com o estado depois de uma compra por voz da demo. O celular é o componente de /fornecedor, tocando.
// Os números vêm do código: A a R$ 7,10 e B a R$ 6,50 (scripts/compra.test.ts); a última compra é o histórico de
// exemplo de portal/voz.mjs (A R$ 5,89, B R$ 5,95), com a variação de variacao() em painel.js (+21% e +9%).
// A data da última compra ("em DD/MM") fica de fora: ela muda com o dia, e a página é estática.
//
// Movimento (só transform e opacidade): a prévia se monta uma vez quando o cartão entra na tela, e o cartão
// reage ao mouse. Com movimento reduzido, tudo aparece pronto e parado.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Celular } from "@/components/fornecedor/celular";
import { cn } from "@/lib/utils";

const nada = () => {};
const novaAba = { target: "_blank", rel: "noreferrer" } as const;

type Link = { href: string; rotulo: string; aba?: boolean };

function Pilula({ tom, children, className }: { tom?: "voz" | "good" | "warn"; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full px-[7px] py-[2px] text-[10px] leading-[1.35] font-[650] whitespace-nowrap",
        tom === "voz"
          ? "bg-[#173f32] text-[#e4f3c8]"
          : tom === "good"
            ? "bg-[#cfe8b0] text-[#1f4a1f]"
            : tom === "warn"
              ? "bg-[#f8e6c6] text-[#714810]"
              : "bg-[#e6efd9] text-[#305037]",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A proposta como o painel desenha (propostaVoz em painel.js), em miniatura. */
function Proposta({
  letra,
  nome,
  total,
  unitario,
  ultima,
  variacao,
  marca,
  className,
}: {
  letra: string;
  nome: string;
  total: string;
  unitario: string;
  ultima: string;
  variacao: string;
  marca: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 rounded-[10px] bg-white p-2.5", className)}>
      <p className="flex min-w-0 items-start gap-1.5 text-[11px] font-semibold text-[#24362d]">
        <span className="grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-[#d9edb3] text-[10px] font-[750] text-[#173f32]">
          {letra}
        </span>
        <span className="line-clamp-2 min-h-[2lh] pt-[2px] leading-tight">{nome}</span>
      </p>
      <p className="mt-2 font-[Georgia,serif] text-[21px] leading-none whitespace-nowrap max-[359px]:text-[17px] font-semibold text-[#16382c] tabular-nums">
        {total}
      </p>
      <p className="mt-1 text-[10px] text-[#4e6255]">{unitario} por litro · total com frete</p>
      <p className="mt-1.5 rounded-[6px] bg-[#f5f6ee] px-1.5 py-1 text-[10px] leading-snug text-[#24362d] tabular-nums">
        Última compra: <b className="whitespace-nowrap">{ultima}/L</b>{" "}
        <b className="whitespace-nowrap text-[#8a4b12]">{variacao}</b>
      </p>
      <div className="caminho-marca mt-2">{marca}</div>
    </div>
  );
}

function PreviaProdutor() {
  return (
    <div className="caminho-previa-painel">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[9.5px] font-bold tracking-[0.1em] text-[#476357] uppercase">Cotação · feita por voz</p>
        <Pilula tom="voz">por voz</Pilula>
      </div>
      <p className="mt-1 text-[15px] font-bold tracking-[-0.03em] text-[#16382c]">diesel</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Proposta
          className="caminho-lider ring-2 ring-[#94b677]"
          letra="A"
          nome="Distribuidora Boa Vista"
          total="R$ 14.200"
          unitario="R$ 7,10"
          ultima="R$ 5,89"
          variacao="+21%"
          marca={<Pilula tom="good">Recomendada</Pilula>}
        />
        <Proposta
          className="caminho-apoio ring-1 ring-[#d6dfd0]"
          letra="B"
          nome="Agro Diesel Cerrado"
          total="R$ 13.000"
          unitario="R$ 6,50"
          ultima="R$ 5,95"
          variacao="+9%"
          marca={<Pilula tom="warn">Fora do prazo</Pilula>}
        />
      </div>
    </div>
  );
}

/** A linha do cooperado (cooperadoRow em painel.js): a última cotação sai de "esperando" para "fechada". */
function PreviaCooperativa() {
  return (
    <div className="caminho-previa-painel">
      <div className="rounded-[10px] bg-[#173f32] px-3 py-2.5 text-[#f8fbed]">
        <p className="text-[8.5px] font-bold tracking-[0.1em] text-[#cce79d] uppercase">
          Área da cooperativa · Cooperativa Horizonte
        </p>
        <p className="mt-0.5 font-[Georgia,serif] text-[19px] leading-tight font-semibold tracking-[-0.02em]">
          Minha cooperativa
        </p>
      </div>
      <div className="caminho-lider mt-2 rounded-[10px] bg-white px-3 py-2.5 ring-1 ring-[#d6dfd0]">
        <p className="text-[9.5px] font-bold tracking-[0.1em] text-[#476357] uppercase">Base de cooperados</p>
        <p className="mt-1.5 text-[13px] font-bold text-[#24362d]">Fazenda Ipê</p>
        <p className="text-[10px] text-[#4e6255]">Espaço de demonstração · 1 cotação(ões)</p>
        <p className="mt-0.5 text-[10px] text-[#4e6255]">Última: diesel</p>
        <div className="mt-1.5 flex items-center gap-1.5">
          <Pilula tom="voz">por voz</Pilula>
          {/* As duas pílulas no mesmo lugar: uma sai enquanto a outra entra. */}
          <span className="grid min-w-0 [&>*]:col-start-1 [&>*]:row-start-1">
            <Pilula className="caminho-antes">Esperando o seu “fecha”</Pilula>
            <Pilula tom="good" className="caminho-depois truncate">
              Fechada com Distribuidora Boa Vista
            </Pilula>
          </span>
        </div>
        <Pilula className="mt-1.5">Acesso ativo</Pilula>
      </div>
    </div>
  );
}

function PreviaCelular() {
  return (
    <div className="caminho-celular">
      {/* O celular de /fornecedor (364 × 744) reduzido; a caixa tem o tamanho final. */}
      {/* Dois balanços em camadas separadas: o da entrada e o do mouse não se atropelam. */}
      <div className="caminho-toca">
        <div className="caminho-toca-mouse relative h-[223px] w-[109px]">
          <div className="absolute top-0 left-0 origin-top-left scale-[0.3]">
            <Celular
              modo="tocando"
              descricao="Assistente de inteligência artificial"
              rotuloParado="Sem chamadas"
              fornecedor="A"
              duracao="00:00"
              agenteFalando={false}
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

const CAMINHOS: { id: string; titulo: string; texto: string; links: Link[]; previa: ReactNode }[] = [
  {
    id: "produtor",
    titulo: "Painel do produtor",
    texto:
      "As cotações, as propostas lado a lado com frete e prazo, o que você pagou a cada fornecedor e a busca por região. Na demo, a última compra é um exemplo.",
    links: [{ href: "/painel?perfil=produtor", rotulo: "Abrir o painel do produtor" }],
    previa: <PreviaProdutor />,
  },
  {
    id: "cooperativa",
    titulo: "Painel da cooperativa",
    texto: "Os cooperados, a última cotação de cada um, o convite para novos e a importação da base por CSV.",
    links: [{ href: "/painel?perfil=cooperativa", rotulo: "Abrir o painel da cooperativa" }],
    previa: <PreviaCooperativa />,
  },
  {
    id: "celular",
    titulo: "Celular do fornecedor",
    texto: "A tela que imita o telefone de quem vende. Toca quando o agente liga. Nenhuma empresa real é chamada.",
    links: [
      { href: "/fornecedor/a", rotulo: "Celular do A", aba: true },
      { href: "/fornecedor/b", rotulo: "Celular do B", aba: true },
    ],
    previa: <PreviaCelular />,
  },
];

/**
 * Um cartão: a prévia em cima, o texto e os links embaixo. O primeiro link cobre o cartão inteiro (::after);
 * os outros ficam por cima dele e continuam clicáveis.
 */
function Cartao({ c }: { c: (typeof CAMINHOS)[number] }) {
  const ref = useRef<HTMLLIElement>(null);
  // "pronto": sem JavaScript ou com movimento reduzido, a prévia já está montada. "espera": fora da tela, ainda
  // não montada. "vai": entrou na tela e se montou (uma vez só).
  const [estado, setEstado] = useState<"pronto" | "espera" | "vai">("pronto");
  // Na tela agora: o celular só toca enquanto aparece.
  const [visivel, setVisivel] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const r = el.getBoundingClientRect();
    const jaNaTela = r.top < innerHeight && r.bottom > 0;
    if (!reduzido && !jaNaTela) setEstado("espera");
    setVisivel(jaNaTela);
    const io = new IntersectionObserver(
      ([e]) => {
        setVisivel(e.isIntersecting);
        if (e.isIntersecting && e.intersectionRatio >= 0.35) setEstado((s) => (s === "espera" ? "vai" : s));
      },
      { threshold: [0, 0.35] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <li
      ref={ref}
      data-caminho={c.id}
      data-estado={estado}
      data-visivel={visivel}
      className="caminho group relative flex flex-col overflow-hidden rounded-[20px] bg-nevoa"
    >
      {/* A prévia é ilustração: fora da leitura e do Tab (o celular tem botões de verdade). */}
      <div aria-hidden inert className="caminho-palco">
        {c.previa}
      </div>
      <div className="flex flex-1 flex-col p-6 pt-5">
        <p className="text-[17px] font-semibold">{c.titulo}</p>
        <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-palha">{c.texto}</p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
          {c.links.map((l, i) => (
            <a
              key={l.href}
              href={l.href}
              {...(l.aba ? novaAba : {})}
              className={cn(
                "caminho-link inline-flex items-center gap-1.5 text-[15px] font-semibold text-campo-2 underline-offset-4 hover:underline focus-visible:outline-none",
                i === 0 ? "caminho-link-principal" : "relative z-[1]",
              )}
            >
              {l.rotulo}
              <ArrowRight className="caminho-seta size-4" />
            </a>
          ))}
        </div>
      </div>
    </li>
  );
}

export function Caminhos() {
  return (
    <ul className="mt-4 grid gap-3 lg:grid-cols-3">
      {CAMINHOS.map((c) => (
        <Cartao key={c.id} c={c} />
      ))}
    </ul>
  );
}

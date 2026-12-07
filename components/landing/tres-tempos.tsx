"use client";

// A história em três tempos: o produtor pede, o agente liga e negocia, o produtor aprova. Cada tempo mostra
// a tela de verdade (os mesmos componentes de /voz e /fornecedor), com os números do caso da demo.
import type { ReactNode } from "react";
import { MotionConfig, motion } from "motion/react";
import { Celular } from "@/components/fornecedor/celular";
import { CartaoOferta, type OfertaVisual } from "@/components/produtor/cartao-oferta";
import { CartaoPedido, type CampoPedido } from "@/components/produtor/cartao-pedido";
import { Recomendacao } from "@/components/produtor/recomendacao";
import { ChatBubble } from "@/components/ui/chat-bubble";

const nada = () => {};

const PEDIDO: CampoPedido[] = [
  { chave: "produto", rotulo: "Produto", valor: "diesel", faltando: false },
  { chave: "quantidade", rotulo: "Quantidade", valor: "2.000", faltando: false },
  { chave: "unidade", rotulo: "Unidade", valor: "litros", faltando: false },
  { chave: "teto_total", rotulo: "Teto total", valor: "R$ 15.000", faltando: false },
  { chave: "prazo_entrega", rotulo: "Entrega até", valor: "quinta-feira, 26/11", faltando: false, largo: true },
  { chave: "local_entrega", rotulo: "Local", valor: "na sede da fazenda", faltando: false, largo: true },
];

const OFERTA_A: OfertaVisual = {
  id: "a",
  nome: "Distribuidora Boa Vista",
  situacao: "encerrada",
  total: 14200,
  precoUnitario: "R$ 7,10",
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

const TEMPOS: { titulo: string; texto: ReactNode; tela: ReactNode }[] = [
  {
    titulo: "Você pede, do jeito que fala",
    texto: (
      <>
        Fala o pedido como falaria com um funcionário. Se faltar a quantidade ou o prazo, o agente pergunta só isso. Depois
        repete tudo em voz alta, com os números por extenso, antes de ligar.
      </>
    ),
    tela: (
      <div className="flex flex-col gap-3">
        <ChatBubble direction="outbound" signature="Você" className="max-w-[92%]">
          Preciso de diesel pra reabastecer até quinta. Desenrola um preço de até quinze mil.
        </ChatBubble>
        <ChatBubble direction="inbound" signature="Agente">
          Quantos litros?
        </ChatBubble>
        <CartaoPedido campos={PEDIDO} completa />
      </div>
    ),
  },
  {
    titulo: "O agente liga e negocia",
    texto: (
      <>
        Liga para um fornecedor, depois para o outro, e já abre dizendo que é uma inteligência artificial. Pede o preço e tenta
        melhorar: lembra quanto você pagou da última vez ou pede desconto pelo volume, pelo pagamento à vista ou pelo frete. O seu teto não vai junto: ele não tem como deixar escapar.
      </>
    ),
    tela: (
      <div className="flex items-end justify-center gap-4 sm:gap-6">
        <div className="relative h-[372px] w-[182px] shrink-0">
          <div className="absolute top-0 left-0 origin-top-left scale-50">
            <Celular
              modo="em_ligacao"
              fornecedor="A"
              descricao="Assistente de inteligência artificial"
              rotuloParado="Sem chamadas"
              duracao="00:42"
              agenteFalando
              onAtender={nada}
              onRecusar={nada}
              onDesligar={nada}
            />
          </div>
        </div>
        <div className="hidden min-w-0 flex-1 flex-col gap-2.5 sm:flex">
          {/* As falas que o código monta (lib/negociacao.ts: saudacao, a oferta anotada e a lembrança do preço pago; o mês
              falado sai, porque o exemplo é de 40 dias atrás e muda com a data). */}
          <ChatBubble direction="inbound" signature="Agente">
            Alô, bom dia! Aqui é o assistente de inteligência artificial do Desenrola Agro, ligando em nome de um produtor da
            região. Ele precisa de dois mil litros de diesel, entregue até quinta-feira, dia vinte e seis. Quanto o senhor faz o
            litro?
          </ChatBubble>
          <ChatBubble direction="outbound" signature="Fornecedor A">
            Sete e trinta.
          </ChatBubble>
          <ChatBubble direction="inbound" signature="Agente">
            Sete reais e trinta o litro, anotado. Da última vez o senhor fez cinco e oitenta e nove o litro. Consegue
            chegar perto disso?
          </ChatBubble>
        </div>
      </div>
    ),
  },
  {
    titulo: "Você aprova com um “fecha”",
    texto: (
      <>
        O código compara as propostas pelo total com frete e descarta a que chega depois do prazo. O agente liga de volta,
        explica e pergunta. A compra só fecha com o seu “fecha”, na ligação ou no painel.
      </>
    ),
    tela: (
      <div className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <CartaoOferta oferta={OFERTA_A} />
          <CartaoOferta oferta={OFERTA_B} />
        </div>
        <Recomendacao frase="O A sai por catorze mil e duzentos reais, com entrega na quarta. O B é mais barato, mas só entrega na sexta. Fecho com o A?" />
      </div>
    ),
  },
];

/** Os três tempos da compra, um embaixo do outro; cada um entra de leve quando chega na tela. */
export function TresTempos() {
  return (
    <MotionConfig reducedMotion="user">
      <ol className="flex flex-col">
        {TEMPOS.map((t, i) => (
          <li
            key={t.titulo}
            className="grid gap-8 border-t border-border py-12 first:border-t-0 first:pt-0 sm:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16"
          >
            <motion.div
              initial={{ opacity: 0.2, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="lg:pt-2"
            >
              <span className="font-display text-[64px] leading-[0.8] text-campo sm:text-[88px]">{i + 1}</span>
              <h3 className="mt-4 font-display text-[34px] leading-[0.95] tracking-[0.01em] text-tinta sm:text-[44px]">{t.titulo}</h3>
              <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-palha sm:text-[17px]">{t.texto}</p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0.2, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              aria-hidden
              className="rounded-[32px] bg-nevoa p-4 sm:p-6"
            >
              {t.tela}
            </motion.div>
          </li>
        ))}
      </ol>
    </MotionConfig>
  );
}

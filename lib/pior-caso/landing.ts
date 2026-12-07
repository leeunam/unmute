// Fixture de pior caso da landing (/?data=pior). Só em desenvolvimento (import dinâmico em app/page.tsx).
// A landing desenha constantes; aqui estão as mesmas constantes com o texto que um dia pode chegar nelas:
// uma 13ª capacidade (o grid é de 3), um título longo, um número em reais, e a conversa do topo com nomes e valores
// grandes. O Como funciona e os Outros caminhos desenham o texto fixo da demo (não recebem dados): foram conferidos
// a 320, 390 e 1440 px com este fixture na página.
import type { Item, Roteiro } from "@/components/landing/demo-conversa";
import { CAPACIDADES, type Capacidade } from "@/lib/capacidades";

export const CAPACIDADES_PIOR: Capacidade[] = [
  ...CAPACIDADES,
  {
    id: "sip",
    titulo: "Liga para o telefone de verdade do fornecedor, por um tronco SIP com número brasileiro e identificação de chamada",
    frase:
      "Quando o fornecedor não tem o celular simulado, o agente liga para o número cadastrado, com DDD e ramal, por exemplo (66) 3544-1234 ramal 214, e segue a mesma negociação. Só liga para quem o produtor autorizou.",
    onde: { texto: "Painel do produtor, aba Fornecedores, botão Ligar agora para o fornecedor", href: "/painel?perfil=produtor" },
  },
];

export const NUMEROS_PIOR: { valor: string; unidade?: string; rotulo: string }[] = [
  { valor: "1,54", unidade: "s", rotulo: "até a resposta começar, numa conversa simples" },
  { valor: "1,8–2,1", unidade: "s", rotulo: "no fluxo completo, com o pedido e as ligações" },
  { valor: "1.284", rotulo: "ligações de teste com pessoas diferentes, em 11 cidades de Mato Grosso e Goiás" },
  { valor: "R$ 1.234.567,89", rotulo: "negociados na maior cotação do piloto, 180 mil litros de diesel S10" },
  { valor: "99,7%", rotulo: "das ofertas registradas sem erro de valor, prazo, frete ou pagamento" },
];

const NOME = "Comercial de Combustíveis e Lubrificantes Irmãos Bortolotto Ltda.";

// As falas que lib/tarefa.ts e lib/compra.ts montariam com estes valores (geradas com o próprio código).
const ITENS: Item[] = [
  {
    tipo: "fala",
    quem: "produtor",
    texto:
      "Bom dia. Preciso de óleo diesel B S10 aditivado, com quinze por cento de biodiesel, pra frota e pro gerador, até a quinta da semana que vem. Desenrola até um milhão e duzentos e cinquenta mil.",
  },
  { tipo: "fala", quem: "agente", texto: "Quantos litros?" },
  { tipo: "fala", quem: "produtor", texto: "Cento e oitenta mil litros." },
  {
    tipo: "fala",
    quem: "agente",
    texto:
      "Então ficou assim: cento e oitenta mil litros de Óleo diesel B S10 aditivado com 15% de biodiesel (B15), para frota e gerador, entregue até quinta-feira, dia dezessete, Fazenda Santa Luzia do Rio Claro, Rodovia MT-010, km 47, à esquerda depois da ponte do Rio Ferro, São José do Rio Claro/MT, pagando no máximo um milhão e duzentos e cinquenta mil reais. Posso ligar pros fornecedores?",
  },
  { tipo: "fala", quem: "produtor", texto: "Pode ligar." },
  { tipo: "nota" },
  { tipo: "recomendacao" },
  { tipo: "fala", quem: "produtor", texto: "Fecha." },
  { tipo: "fechou" },
];

export const ROTEIRO_PIOR: Roteiro = {
  itens: ITENS,
  frase:
    "O A sai por um milhão e duzentos e trinta e quatro mil quinhentos e sessenta e sete reais e oitenta e nove, com entrega no dia dezesseis. O B só entrega no dia vinte e um, depois do prazo. Fecho com o A?",
  fechou: { com: `A · ${NOME}`, total: "R$ 1.234.567,89" },
};

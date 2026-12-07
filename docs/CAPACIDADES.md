# O que o Desenrola faz

A mesma lista da landing ([desenrola.daviduarte.com.br](https://desenrola.daviduarte.com.br)), um item por capacidade, para virar slide. A fonte é [`lib/capacidades.ts`](../lib/capacidades.ts): mudou lá, muda aqui. Cada item foi conferido no código.

## 1. Pedido por voz que pergunta só o que falta

O produtor fala como falaria com um funcionário. Se faltar a quantidade ou o prazo, o agente pergunta só isso e confirma em voz alta, com os números por extenso.

**Onde ver:** [Demo de voz, cartão Pedido](https://desenrola.daviduarte.com.br/voz)

## 2. Liga para os fornecedores e negocia

Abre dizendo que é uma inteligência artificial, pede o preço e tenta melhorar uma ou duas vezes, pelo volume, pelo pagamento à vista ou pelo frete. Se o fornecedor interrompe, ele para e escuta. Se o modelo demora, diz “hum, deixa eu ver” para não ficar mudo.

**Onde ver:** [Celular do fornecedor A](https://desenrola.daviduarte.com.br/fornecedor/a)

## 3. O teto nunca vai para o negociador

O agente que liga recebe só uma meta de preço, nunca o limite do produtor. Se o fornecedor pergunta “qual o máximo que ele paga?”, quem responde é o código, e o número não vaza porque não está lá.

**Onde ver:** [Pergunte o máximo no celular do fornecedor](https://desenrola.daviduarte.com.br/fornecedor/a)

## 4. O código decide o fim da ligação e fala os números

A ligação só termina quando há preço, prazo, frete e pagamento, ou quando o fornecedor diz que não atende. O total é calculado em código e lido por extenso. Um filtro corta “fechado” e despedida antes da hora.

## 5. Compara pelo preço com frete e pelo prazo

Com as duas ofertas, o código descarta a que chega depois do prazo, a que passa do teto e a que ficou sem preço, e recomenda a mais barata com frete. O agente volta ao produtor e explica: “O A sai por tanto, com entrega na quarta. O B é mais barato, mas só entrega na sexta.”

**Onde ver:** [Demo de voz, cartão Compra](https://desenrola.daviduarte.com.br/voz)

## 6. Só o produtor fecha

O agente nunca fecha negócio com o fornecedor. A compra só fecha quando o produtor diz “fecha” na ligação de volta ou clica em Aprovar no painel, e os dois fecham a mesma compra.

**Onde ver:** [Sala da voz no painel](https://desenrola.daviduarte.com.br/painel?voz)

## 7. Lembra quanto o produtor pagou

Cada compra fechada fica guardada. Se o fornecedor pede mais caro, o agente lembra uma vez: “Da última vez o senhor fez cinco e oitenta e nove o litro. Consegue chegar perto disso?”. Na demo, o histórico inicial é um exemplo.

**Onde ver:** [Peça mais de R$ 5,89 no celular do A](https://desenrola.daviduarte.com.br/fornecedor/a)

## 8. Painel do produtor e da cooperativa

O produtor vê as cotações, as propostas lado a lado e o que pagou a cada fornecedor. A cooperativa vê os cooperados, a última cotação de cada um e convida novos. A compra por voz aparece no painel ao vivo.

**Onde ver:** [Painel de compras](https://desenrola.daviduarte.com.br/painel)

## 9. Cadastro e importação de CSV

A cooperativa cadastra os produtores e o produtor cadastra os fornecedores, um a um ou de uma vez por planilha CSV, com um modelo pronto para baixar.

**Onde ver:** [Painel do produtor, aba Fornecedores](https://desenrola.daviduarte.com.br/painel?perfil=produtor)

## 10. Busca fornecedores por região

O produtor informa a cidade, o estado e o produto e salva as empresas encontradas na sua base de fornecedores. Na demo, a busca acha diesel em cidades de Mato Grosso, como Sorriso, num diretório de empresas fictícias.

**Onde ver:** [Painel do produtor, Buscar fornecedores](https://desenrola.daviduarte.com.br/painel?perfil=produtor)

## 11. A demo não cai por falta de crédito

Se uma chave do modelo fica sem crédito ou é desativada, a próxima entra na hora. Se o modelo falha, tenta de novo com um modelo reserva. Se todas as chaves falham, o agente avisa que teve um problema técnico em vez de ficar mudo.

## 12. Mede o próprio tempo de resposta

Ao encerrar a conversa, a tela mostra quanto o agente levou para responder, medido no navegador e pela Agora, turno a turno.

**Onde ver:** [Demo de voz, cartão Latência](https://desenrola.daviduarte.com.br/voz)

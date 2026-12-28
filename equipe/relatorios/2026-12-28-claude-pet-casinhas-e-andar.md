# Pet: casinhas assentadas na grama, andar e corrida firmes, perna sob o moletom e X nas gavetas (28/12/2026, Claude)

![Quintal, Bosque, Cabana e Luar: a casinha como estava na 1.12.414 e como fica](2026-12-28-claude-pet-casinhas-e-andar.webp)

Pacote `AgendaPersonal-1.12.415-Pet-Casinhas-E-Andar-Para-Revisar.agenda.json`, SHA-256 `ac8a731739e9b103fcc9a2d0ecb5f1538d3ffb3bf557c3c78197b6baea299fe5`, 24.846.257 bytes (limite 25.165.824; folga de 0,32 MB). PR #392, mesclado e assinado em 28/12/2026; instalação ainda não confirmada.

## O que o Tiago pediu
Com três capturas e um vídeo: “essas casinhas […] algumas delas tão torta algumas dessas flutuando encaixe […] direito no cenário” e “observe o jeito que o animalzinho tá andando olha a bunda dele tá toda doida tem que arrumar esse quadro”.

No mesmo dia, testando este rascunho, com uma captura marcada: “embaixo das placas não tem pato [pata]”, “colocar um x para quando a pessoa clicar no x e fechar essa opção de ser janela” e “quando ele corre a bunda dele fica fazendo movimento tá muito estranho […] entortando e levantando como se tivesse trocando”. Os três ajustes entraram na mesma 1.12.415: ela não foi aprovada nem publicada, e tudo mora no mesmo bloco.

Depois, com duas capturas: no Quintal, a casinha “tá meio inclinada para frente […] deixasse ela mais alinhadinho para ficar reta com quintal”; no Luar, com um risco no canto do fundo, “um pouco mais para trás para ocupar menos espaço”; e “só fazer esses ajustes e o resto tá tudo aprovado”.

## Casinhas: por que flutuavam
- A porta ficava em cima da linha em que o gramado acaba. Dali para trás não há chão na ilustração, então metade da casinha e a sombra dela não tinham onde cair. Foi uma escolha minha na 1.12.413, para não tirar lugar do pet.
- Viradas só 10 graus, não mostravam parede do lado e a base saía inclinada em relação à grama.
- No Quintal, a comprada é mais larga que a pintada e parava antes da pedra, com uma tira verde embaixo.

**Agora:** o piso inteiro fica na grama nos cinco ambientes, com a casinha virada 30 graus (26 no Luar) para o meio do gramado, a parede do lado à vista e a sombra no chão. No Quintal, a base fica em cima da pedra. O piso acompanha a inclinação do gramado pintado. As ilustrações não mudaram.

**O preço:** ela ocupa parte do gramado. Com o celular em pé (390 × 844), no ambiente mais apertado de cada pet (a Cabana), de 14% a 19% (antes, até 14%). Na tela deitada mais baixa testada (800 × 280), mais da metade nos adultos.

### Quintal reto e Luar mais ao fundo
![Antes e agora, nas cinco casinhas](2026-12-28-claude-pet-quintal-e-luar.webp)

- **Quintal:** a casinha pintada foi desenhada de um ponto de vista mais baixo que o da câmera do jogo. A comprada, no mesmo lugar, mostrava o telhado de cima e parecia tombar para a frente. Agora o fundo do piso desce e o lado direito sobe um pouco (`PRUMO`, em `lugar.js`): na tela, a base da fachada passa de 7,6 para 4,9 graus de inclinação, paralela à pedra do degrau, e a quina do lado, de 56 para 37. A pintada não mudou.
- **Luar:** a porta recuou para o canto do fundo, até onde o piso das cinco casinhas ainda cabe inteiro na grama. O que ela tira do gramado, com o celular em pé, cai de 16% a 23% para 5% a 9%, conforme o pet. Mais que isso, o fundo dela entraria nas flores e ela voltaria a parecer solta.
- Bosque, Lago, Bambu e Cabana ficaram onde estavam.

## Andar: por que a traseira ficava estranha
O corpo virava em torno do meio, e o quadril girava contra o peito. Na curva, a garupa era jogada para fora e as patas de trás caíam na mesma linha ou cruzadas.

**Agora** a frente puxa a curva e a garupa segue: o corpo vira em torno de um ponto perto das patas de trás, o quadril vai junto do peito, cada pata de trás pousa do seu lado e o peso passa para a perna que apoia.

| 150 passeios por pet adulto | Capivara | Lobo | Gato |
|---|---|---|---|
| Distância entre as patas de trás no pior momento (1 = parado; negativo = cruzadas) | 0,10 → 0,58 | −0,50 → 0,36 | −0,64 → 0,25 |
| Garupa varrendo para o lado, unidades por segundo | 1,28 → 0,53 | 1,51 → 0,58 | 2,22 → 0,71 |
| Dobra entre peito e quadril | 17° → 12° | 21° → 15° | 24° → 17° |

## Corrida: por que a garupa subia e entortava
O tronco fazia movimento de galope (sobe, empina e dobra uma vez por passada) numa corrida de pouco mais de uma passada por segundo. Na capivara era pior: as pernas trotavam e o corpo galopava. As minhas provas mediam a traseira de lado, na curva, e não a altura dela na corrida; por isso passou.

**Agora** os três trotam: as patas cruzadas pisam juntas, o tronco fica firme e quem trabalha são as pernas.

| Pior caso, do passo à corrida, reto e em curva | Capivara | Lobo | Gato |
|---|---|---|---|
| Garupa subindo e descendo numa passada, em relação à altura da perna | 45% → 11% | 39% → 7% | 41% → 7% |
| Garupa empinando | 27° → 2° | 36° → 2° | 38° → 2° |

O lobo e o gato perderam o galope. No tamanho do gramado, ele nunca chegava a uma velocidade em que parecesse natural.

## Perna que sumia entre a manga e a meia
![Antes e agora: a canela entre o moletom e a meia, e o X da gaveta](2026-12-28-claude-pet-perna-e-x.webp)

Para o pelo não furar a roupa, a pele escondida não é desenhada. Na perna curta da capivara, um mesmo pedaço de pele vai de dentro da manga até dentro da meia: as pontas estavam escondidas, o meio não, e ele era apagado inteiro. Agora só sai o que está todo embaixo da mesma peça, e a canela à vista mantém a cor e a grossura. Conferido nos nove corpos, com moletom, camiseta e regata, parado, andando e correndo.

Com o pescoço mais firme na corrida, a ponta de um tufo do gato adulto passava 0,1 pela regata num instante da passada. Cinco tufos do pescoço (três no gato, dois no lobo, adultos) agora ficam guardados embaixo dela.

## X das gavetas
Comida, Brinquedos, Roupas e Casinha têm um X no canto de cima à direita, com 44 pontos de área de toque. Fecha só a gaveta; o que estava sendo provado sem comprar sai, como já saía. Para ele não cobrir as cartas, as três que não tinham linha de nome em cima ganharam uma (“Comidas”, “Brinquedos”, “Casinhas”), e ficaram cerca de 24 pontos mais altas. Tocar de novo no botão de baixo continua fechando.

## O que mais mudou por causa disso
- **Prato:** na tela deitada mais baixa, com casinha, podia não haver volta em torno dele, e o pet passava por cima. Agora, só nesse caso, o prato cai um pouco ao lado, onde haja caminho.
- **Bola:** quicando baixo e devagar na hora de pegar, podia ficar um instante dentro da cabeça (2 vezes em cerca de 15 mil jogadas, só com o andar novo). Nenhuma em 23.500 depois da correção.
- **Bola de praia num canto apertado:** sem espaço para recuar, ele insistia do mesmo ponto até desistir (1 vez em 4.320, na tela de 800 × 280 com casinha). Agora dá um toque de pata, a bola sai para onde ele a alcança, e ele pega.
- **Atendendo um pedido, comendo, na porta da casinha ou rente à beira,** ele ainda vira em torno do meio, para não sair do lugar.

## O que não mudou
Corpos, pelagens, modelos das roupas, cartão da tela inicial, ilustrações, loja, preços, moedas, dado salvo, `index.html`, `professor.html`, `avaliacoes.html` e tudo fora do pet.

## Prova que mudou de exigência
`prova/casinha.cjs` exigia a casinha fora do gramado (perda de até 14%). O pedido de agora é o contrário, então ela passou a exigir: três cantos do piso dentro da grama, em medidas tiradas de cada ilustração; casinha virada entre 24 e 36 graus; Quintal no lugar da pintada; pet a pelo menos 2,8 unidades da fachada; perda de no máximo 30% com o celular em pé; e o mesmo ponto dar sempre o mesmo lugar. Com o último pedido, passou a exigir também: no Quintal, base da fachada entre 2 e 6 graus e quina do lado abaixo de 45; no Luar, perda de no máximo 15%. As outras exigências (entrar, dormir, sair, não atravessar parede, pata parada) são as mesmas. `prova/quadril.cjs` é nova; ela passou a medir também quanto a garupa sobe, empina, balança e torce do passo à corrida. `prova/roupa.cjs` passou a cortar a canela no vão entre a manga e a meia. As duas reprovam o motor de antes deste ajuste e aprovam o de agora. `prova/fechar.cjs` é nova: o X nas quatro gavetas, em 11 telas.

## Testes simulados
Dados fictícios, sem rede. **Nenhum aparelho físico.**

Todas no pacote final deste rascunho (SHA-256 no alto).

| Prova | Vezes | Resultado |
|---|---|---|
| Motor: 17 provas em cada um dos nove corpos, com e sem casinha, mais as medidas do corpo e do andar (155 por rodada) | 3, com sorteios diferentes | 155, 155 e 154 de 155; a exceção é o gato comendo de lado, nos limites abaixo |
| Pet 3D dentro do aplicativo, no Chrome (180 por rodada) | 3 | 180, 180 e 180 |
| Roupas: 17 peças nos nove corpos, com a canela no vão | 1 | 1.859 de 1.859 |
| X das gavetas: quatro gavetas em 11 telas | 1 | 132 de 132 |
| Aplicativo no motor do Safari: três pets e cartão | 1 | 56 de 56 |
| Cartão, conta, carinho, versão anterior e poses no aplicativo | 1 | 40 de 40 e 57 de 57 |
| Saltos na tela, quadro a quadro | 4 sessões | 52 de 52 |
| Encaixe em 16 telas, 9 corpos, 6 ambientes e 4 gavetas | 1 | 5.390 de 5.408; as 18 são da tela de 800 × 280, nos limites abaixo |
| Demonstração completa (bola, comida, roupas, loja, casinhas, giro de tela) | 1 | **Reprovou:** 748 certas e 2 falhas, as duas no mesmo toque na casinha, explicado abaixo |
| Só a parte das casinhas da demonstração, repetida sem mudar a prova | 3, com os três pets | 183 de 183 |
| Obrigatórias do repositório | 1 | verificador aprovado, 46 de 46, mecanismo real aprovado, 18 de 18, funcionalidades sem falha |

### A reprovação da demonstração
Lobo adulto, Bosque, iglu: a prova tocou na casinha e, em 30 segundos, ele não entrou. A segunda falha é consequência: sem ele lá dentro, a prova parou.

A prova escolhe um ponto livre da casinha e só depois toca, com o pet andando solto. Se ele entra na frente nesse meio-tempo, o dedo cai nele, e o jogo trata como toque no pet, que é o certo.

- **Repetindo com registro de cada toque:** 60 de 60 sem falha, 48 delas com a máquina mais carregada.
- **Com um intervalo forçado de 0,4 a 4 segundos entre escolher e tocar:** 10 falhas em 16. Nas 10, o dedo caiu no lobo; nas 6 em que caiu na casinha, ele entrou e dormiu.
- **Só no motor, sem navegador:** 18.000 entradas sorteadas, nos nove corpos, cinco ambientes e cinco casinhas. Todas terminaram com ele dormindo lá dentro, a mais lenta em 26,1 segundos.

A falha original não tinha esse registro, então a causa dela é a explicação que a repetição sustenta, não uma observação direta. A prova não foi alterada.

`index.html` é o mesmo da 1.12.414, byte a byte; por isso o cartão foi conferido uma vez, não três.

## Limites conhecidos
- Na tela de 800 × 280, com a gaveta de casinhas aberta, a casinha não cabe inteira: no Quintal passa 10 pontos em cima e 3 embaixo, e na Cabana, 5 em cima. Fechando a gaveta, aparece inteira.
- Raramente (1 em cerca de 600 pratos, no gato adulto) ele come virado 90 graus, um pouco além do limite da prova (86). A versão 1.12.414 faz igual, com a mesma frequência. Não mexi.
- A capa, andando, continua com pouco balanço; não foi pedida e não mexi nela.
- No Xiaomi e no iPhone, falta ver a fluidez e se o andar agrada.

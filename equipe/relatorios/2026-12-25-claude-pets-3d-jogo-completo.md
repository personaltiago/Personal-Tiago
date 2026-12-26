# Pets 3D: o jogo completo, com abajur, setinha e círculo (1.12.413, para revisar)

25/12/2026. O Tiago aprovou corpos, movimento, ambientes e bola na demonstração (“Nossa ficou perfeito”) e pediu para completar: “colocar as roupinha comida as outras coisas que tinha no outro”. Depois, pediu para tirar os botões com texto da demonstração e disfarçar os comandos na cena. **Está pronto para ele ver, na demonstração e no pacote 1.12.413 do PR #388, em rascunho. Nada foi mesclado, assinado, instalado ou publicado para alunos.**

![Telas dentro do aplicativo, com aluno fictício: os três chamados, a noite do abajur, a atenção e o dedo no gramado; embaixo, provador, comida, bola e carinho](2026-12-25-claude-pets-3d-jogo-completo.webp)

## O que o jogo anterior tinha e como ficou

| | 1.12.412 | Agora |
|---|---|---|
| Fases | Um recorte por fase; o filhote de capivara usava o da adolescente | Nove corpos esculpidos: três bichos como filhote, adolescente e adulto |
| Pelagens | 16 | As mesmas 16, nas três fases: 48 combinações pintadas no corpo novo |
| Roupas | 11 peças, recortadas sobre o desenho | As mesmas 11, em 3D nos nove corpos; no provador, o dedo gira o pet até as costas |
| Comidas | 6 | As mesmas 6, em 3D; ele vai até o prato, come mastigando e o prato esvazia |
| Brinquedos | Bola de tênis, basquete, bola de praia e novelo | Os mesmos 4. Tênis e novelo ele morde e traz; basquete e praia, grandes demais para a boca, ele traz empurrando com o focinho |
| Moedas, preços e compras | Loja do aplicativo | Os mesmos números e o mesmo dado; provar não gasta |
| Fome e alegria | No aparelho | Igual |
| Carinho, toque e chamado | Sim | Carinho fecha os olhos e solta corações; toque rápido irrita e passa; toque no gramado chama |
| Ambientes | 6 | Os mesmos 6, com a ilustração igual byte por byte |
| Painel do professor | Mesmo jogo | Igual |
| Cartão da tela inicial | Ilustração com a pose e a roupa | Não muda |

## Abajur, setinha e círculo

Pedido de 25/12: “pode deixar esses botões fora do aplicativo […] vamos disfarçar”. Os botões Sentar, Dormir, Esticar e Segue o dedo só existiam na demonstração e saíram dela. No lugar, no aplicativo e na demonstração, três chamados sem texto nos cantos da cena:

| Chamado | Canto | O que acontece | Como termina |
|---|---|---|---|
| Abajur, sobre um toco de árvore | Embaixo, à esquerda | Acende, anoitece aos poucos, ele se vira para a luz, deita, boceja e dorme | Apagado, ele acorda, se espreguiça e o dia volta. Tocar nele, servir comida, pegar a bola ou abrir uma gaveta também acorda, e o abajur apaga junto. Carinho não acorda |
| Setinha para baixo | Em cima, à direita | Ele larga o que estava fazendo, vira de frente, senta e acompanha a pessoa com os olhos | Tocar de novo (ela vira para cima) ou 40 segundos |
| Círculo | Embaixo, à direita | Puxado para o gramado, ele segue o dedo, e um anel de luz mostra o ponto. Chegou, senta; se o dedo parou ao fundo, vira para a pessoa. Só tocado, qualquer dedo no gramado passa a conduzi-lo | Soltar o dedo; se foi só tocado, tocar de novo |

- O que ele não larga no meio, como a comida, ele termina antes: o pior caso foi de 11 segundos.
- Nada é gravado: ao sair e voltar, é dia e ele está acordado.
- A ilustração dos ambientes continua a mesma. Anoitecer é luz por cima dela, e com o abajur apagado a cena volta idêntica, pixel a pixel.
- Os três têm pelo menos 48 pontos de área de toque e somem com a gaveta aberta ou quando a bola para embaixo deles. O círculo fica com o centro a 46 pontos da borda, porque arrastar da borda é o gesto de voltar do Android.

## O que muda no aplicativo

Dois blocos alterados, `ap-pet-jogo` (`index.html`) e `ap-pet-jogo-runtime` (`cadastro.html`), e um novo, `ap-pet-corpos` (`cadastro.html`). `professor.html` e `avaliacoes.html` são idênticas. Não há campo novo no dado do pet, nem mudança em regra do Firestore, conta, sincronização, descanso, cronômetros, alarmes, notificações, Financeiro ou link de aluno. Só o corpo que vai entrar em cena é aberto.

O jogo da 1.12.412 (`tools/pet-jogavel/`) está igual ao da `main`: este PR não mexe mais nele, e a camada de roupa do cartão usa exatamente aquele código.

## Defeitos achados nos testes e corrigidos

| Defeito | Causa | Correção |
|---|---|---|
| A pata “saltava” na beira do gramado | A distância até a borda era medida em degraus: ele ia de 1,66 a 0 num quadro só | Medida contínua e freada gradual |
| Na beira, às vezes desistia de ir aonde foi chamado (11 de 12.987 verificações) | Andava antes de terminar de virar, batia na borda e gastava as três tentativas em 2 segundos | Vira no lugar; se encostar, recua e termina o caminho |
| Com o celular girado, o pet ou o prato podia ficar fora da parte visível | A câmera se ajustava, o pet não | Os dois entram na área visível, e a gaveta aberta chama o pet para a parte livre |
| Chamado perdido quando ele estava bravo ou recebendo carinho | O toque era ignorado | Vale assim que terminar |
| O destino do toque saía do lugar com a câmera em movimento | Era calculado depois do toque | Usa o ponto que estava sob o dedo |
| Comida solta bem na frente do pet não era servida | A gaveta ficava quase invisível durante o arrasto, mas soltar em cima dela cancelava | Ela encolhe até a borda do gramado e diz onde servir e onde desistir |
| A cena pulava um quarto da tela ao fechar uma gaveta | O limite da câmera mudava de uma vez | A câmera desliza de volta em meio segundo |
| Quando o celular tomava a imagem do jogo, a tela ficava vazia até o pet voltar | O aviso de espera saía antes do primeiro desenho | Só sai com o pet já desenhado |
| Com a bola parada na beira ou no canto do gramado, ele às vezes abaixava e travava até desistir (131 em 57.528 posições e saídas: 96 nas duas telas deitadas e 35 na tela em pé) | Uma conta dizia que cabia recuar e a outra impedia; no canto, a bola parava mais longe do que a boca alcança | A mesma conta nas duas, a bola não para onde ele não alcança e, sem conseguir, ele tenta por outro lado em 1 segundo |
| O gato adolescente e o adulto torciam o pescoço para o lado com a bola embaixo do queixo | O que estava embaixo da cabeça contava como atrás dele | Olha para baixo, sem torcer |
| Com o celular girado enquanto ele trazia a bola para a beira de baixo, ele empurrava a borda sem parar | O lugar combinado tinha saído da área visível | O lugar entra na área nova |
| No celular menor (320 pontos), a gaveta de roupas cobria a ponta das patas | A gaveta cresce com a descrição da peça e a câmera não acompanhava | A câmera segue a altura da gaveta e enquadra do gorro às patas |
| Com a gaveta aberta no celular deitado, no tablet ou no computador, o pet podia ficar atrás dela: na beira de baixo, ou quando uma roupa era tocada antes de ele chegar à parte livre | Nessas telas a câmera não tem para onde ir, porque a ilustração acaba; e a alegria com a roupa cancelava a caminhada | Antes de parar, ele confere se está à vista e, se não estiver, vai para a parte livre |
| Se o dedo chamava no meio de um passeio, ele parava em vez de seguir | O fim do passeio antigo ainda estava marcado | Seguir o dedo cancela o passeio |
| Chamado pela setinha logo depois de um toque ou carinho deitado, ele deitava de novo | Voltava à pose de antes sem ver que havia um chamado | O chamado vale mais que a pose de antes |
| O círculo era ignorado enquanto ele buscava a bola | A busca tinha preferência | O dedo tem; solto, ele volta para a bola |
| Chamado enquanto girava, sentava até 37° fora da direção da pessoa | O ângulo era medido antes de ele parar | Conta o que ele ainda vai girar |
| Levado com o dedo para o fundo do gramado, ele se sentava de costas para a pessoa (até 179°) | Virava sempre para o dedo, que estava atrás dele | Com o dedo parado, vira quase de frente e olha para a pessoa; com o dedo andando, segue sem ficar se virando |
| Deitado de frente na beira de baixo, a ponta das patas ficava atrás da barra: até 7 pontos com o celular deitado (844 × 390) e 2 com ele em pé (390 × 844) | O limite do gramado foi calculado com ele de pé; deitado ou se espreguiçando, as patas avançam mais | O limite e a câmera contam a pose deitada, e as provas medem até a ponta dos dedos, com o celular em pé, deitado e girado por cima dele |
| No iPhone, com a faixa do sistema (simulada), deitado na beira de baixo ele ficava com as patas atrás da barra: de 23 a 29 pontos com o celular em pé e até 12 com ele deitado | A altura das barras era um número fixo, e a faixa do iPhone as empurra 34 pontos para dentro da tela | As barras são medidas na tela, e de novo a cada mudança, mesmo quando só a faixa muda |
| Com o celular deitado e a barra do navegador à vista, a barra de cima cobria as orelhas (até 19 pontos em 740 × 304), e em 568 × 320 a gaveta tapava o gramado inteiro, com o pet atrás | As chapas foram desenhadas para telas de 375 pontos de altura ou mais | Na tela baixa as chapas encolhem, a gaveta abre ao lado e ele só anda até onde cabe inteiro entre as barras |
| Nessas telas, com a bola na boca, ele empurrava a beira sem chegar e largava a bola 24 segundos depois (1 vez em 27 simulações longas) | O lugar combinado para entregar a bola ficava atrás da barra | O lugar de entrega fica sempre no gramado à vista |
| Na Cabana e na Floresta, com o dedo, a bola ou o lugar de entregá-la do outro lado de um canto do gramado, filhotes e adolescentes às vezes ficavam encostados na beira: até o dedo sair, ou por 16 segundos, e então desistiam da bola | O gramado desses ambientes tem um canto para dentro. O caminho reto passa por fora da grama, e só o toque no gramado, sem bola, sabia contornar. Apareceu como 1 falha em 62.884 posições da bola; de propósito, nesse canto, 64 em 9.000 | Dedo e bola também contornam, por um ponto mais para o meio. Prova nova só para esses cantos, e as outras passam a reprovar quem fica mais de 1,5 segundo encostado |
| Em tablet, computador e celular deitado, com a gaveta aberta, ele podia ficar atrás dela: até 40 segundos, se ela abria enquanto ele acordava, comemorava, trazia a bola ou recebia carinho, ou se o celular girava logo depois de um toque nele; e até ela fechar, depois de cinco idas à parte livre | Só quem estava parado ou andando conferia se a gaveta o cobria. Quem terminava outra coisa voltava à pose de antes, e o limite de cinco tentativas nunca recomeçava | Uma regra só: sempre que termina alguma coisa, ele confere e, se estiver coberto, sai. Aparece em até 11,3 segundos, ou 23,5 se ainda tem de comer ou entregar a bola. Duas provas novas: gaveta aberta num momento qualquer e tudo misturado |
| Solta com o dedo fora do gramado (no céu, na água, nas pedras), a bola aparecia na beira de um quadro para o outro, até 239 pontos adiante | O dedo alcança a tela toda, mas a bola solta só podia existir no gramado | Ela volta em curva, cai na beira e rola para dentro, em menos de 2 segundos. Com o pet parado no caminho, encosta nele e passa entre as patas |
| Com o dedo no alto da tela, a bola do filhote ficava até 233 pontos abaixo dele (300 no estúdio da demonstração) | A altura da bola tinha um teto fixo, baixo demais para a escala do filhote | A bola fica no dedo na tela toda; só não entra atrás da barra nem da gaveta |
| No pulo de alegria, a cabeça andava até 27 pontos num quadro só, na saída e na chegada | Agachar, subir e cair eram poses trocadas de uma vez | Uma passa à outra em um décimo de segundo |
| O corpo dava trancos de um quadro: caía até 13 pontos quando uma pata saía do chão, e a pata mudava de rumo até 28 pontos no meio do passo | O corpo descia para alcançar a pata que já estava no ar, e o lugar do pouso era recalculado de uma vez quando o compasso mudava | Pata no ar não puxa mais o corpo, e o lugar do pouso fica preso ao chão e muda aos poucos. A passada de cada bicho é a mesma |
| Ao dormir com o abajur, a cauda do gato pulava 38 pontos; tocado deitado, ela passava por baixo do corpo e voltava (até 72 pontos num quadro). No lobo, até 46 | Dormir ligava a pose de uma vez, e com a cauda apontada para o chão o lado dela trocava de um quadro para o outro | A cauda tem peso: acompanha a pose com um pouco de atraso e, encostada no chão, fica sempre para trás |
| Do sentado para o deitado, o joelho virava de lado; com a bola na boca, era o cotovelo (até 42 pontos num quadro) | Com a perna toda dobrada, o lado da dobra ficava indefinido | A dobra gira em torno da perna, e a garupa sobe um pouco no meio do movimento, como num cachorro |
| Sentar, deitar, abaixar a cabeça e largar a comida começavam com um tranco | A pose partia já na velocidade máxima | Tudo começa e termina devagar; os tempos dos chamados são os mesmos |
| Bola grande tocada ainda no ar ia ao chão de uma vez (56 pontos); solta em cima dele, aparecia ao lado (20 pontos) | O lugar certo era aplicado num quadro só | Termina de cair, ou escorrega pelo corpo |
| Com o pet trazendo a bola, o dedo muitas vezes não a tirava da boca dele: nos dois lugares medidos, escapava em 4 de cada 6 toques mirados onde ela estava um quarto de segundo antes | Só valia o lugar da bola no instante do toque, e o dedo chega depois do olho | Vale também por onde ela passou no último terço de segundo: 1.134 de 1.134, nos nove corpos |
| Ao ser pega, a bola pulava até o dedo num quadro só (até 34 pontos) | O lugar do dedo era aplicado de uma vez | Ela desliza até ele em um quinto de segundo |
| A capivara filhote enterrava a bola ao entregar: ela afundava até 6 pontos na grama e subia num quadro só | A cabeça abaixava a mesma medida nos nove corpos, e a dela, de pernas curtas, passava do chão | Abaixa só até a bola encostar na grama |
| Com ele na beira do gramado, a bola que caía em cima dele podia ficar parada no ar: 29 em 5.040 soltas, por até 21 segundos | A linha do gramado valia em qualquer altura, como uma parede, e a bola entalava entre ela e o corpo dele | A linha cede até a bola escorregar para o chão, e a volta desvia dele. No ar, sem descer, ela fica agora no máximo 0,4 s |
| A bola passava por dentro do rosto dele em 18 de cada 100 jogadas perto dele, por até 0,8 segundo, e às vezes parava encostada no peito, atrás do focinho | Só o tronco e as patas seguravam a bola; a cabeça, não | Crânio, focinho e, na capivara adulta, a nuca seguram a bola, encaixados na malha dos nove corpos. Ela quica no rosto e sai para o lado livre, e ele espera que ela caia antes de ir buscá-la |
| Encostada em duas partes do corpo ao mesmo tempo, a bola andava até 15 pontos num quadro | Cada parte tinha o próprio limite, e eles se somavam | O limite é um só para o empurrão inteiro |
| Dormindo ou comendo, a gravata da capivara sumia na dobra entre o pescoço e o peito: na adulta, inteira por cima da camiseta ou do moletom; na adolescente, até 69%; no gato adulto com roupa, 32%. No meio do caminho ela virava 55° num quadro só | O laço ficava preso ao pescoço, e a dobra o engolia | Com o pescoço dobrado, o laço escorrega para o peito e volta quando ele levanta a cabeça. Nos nove corpos, com ou sem roupa por baixo, fica à vista: o pior caso é o lobo adulto de camiseta, com 15% do laço coberto |
| A medalha dos filhotes virava até 19° num quadro ao encostar no chão | A inclinação começava só no toque | Começa um pouco antes: no máximo 10° |
| Com o lobo adulto de cabeça baixa, a ponta do capuz subia em gancho | Ela estava presa ao pescoço, e nos outros corpos, às costas | Apoia nas costas também nele |
| Com o celular deitado, abrir a gaveta cortava a câmera (62 pontos) e, no estúdio da demonstração, mudava o pet de lugar (216 pontos) | O enquadramento novo valia na hora | A câmera desliza; só corta quando o celular é girado |
| O anel de luz se afastava do dedo | A câmera acompanha o pet, e o ponto era calculado uma vez só | O ponto é refeito a cada quadro |
| No estúdio da demonstração, com o celular deitado, as barras cobriam a cabeça e as patas | O zoom não olhava a área livre | A câmera se afasta até ele caber, e a prova de encaixe passou a conferir o estúdio |
| Só na demonstração, com o celular deitado e a tela entre 640 e 779 pontos de largura, “Trocar pet” ficava 34 pontos em cima das moedas | A barra de cima era centralizada, e o botão, que subiu para o canto nesta versão, não cabia ao lado | Nessas larguras a barra encosta à esquerda, e a prova de encaixe compara também esses botões entre si |

## Testes simulados

Dados fictícios, placa de vídeo simulada por programa. Versão entregue: motor `aea870f549a1f145`, pacote SHA-256 `911e51ac78062831f6280d39df6b6556952d9cfc732101db9bc50e06c3e18d58`, demonstração SHA-256 `8413ed10c0f2fa94fbc3112ebd8d9882e6abfd974ae88bd9a1e351b14e8527b8`.

As provas de tela, de roupas, de dentro do aplicativo e as obrigatórias rodaram nela. **As simulações sem tela, marcadas com “sim.” na tabela, rodaram no motor imediatamente anterior (`3efe4b725a0e47e9`).** O que mudou depois foi só o caimento da gravata, da medalha e do capuz (`traje.js`), que elas não executam. Para confirmar, repeti na versão entregue seis arquivos delas (cantos, beira, bola no ar, cabeça, gaveta e misturada), cada um com um corpo diferente e o mesmo sorteio: a saída foi idêntica, palavra por palavra.

| Bateria | O que confere | Resultado |
|---|---|---|
| Abajur, setinha e círculo (sim.) | 9 corpos × 3 sorteios: chamado de 28 situações em 7 lugares, tudo o que pode acontecer no meio, e 21 minutos ao acaso por corpo | 141.051 de 141.051 |
| Comportamento (sim.) | 9 corpos × 12 sorteios: estados, patas imóveis quando parado, limites do gramado, chamado, humor, gaveta aberta | 136.944 de 136.944 |
| Comida (sim.) | 9 corpos × 3 sorteios, as 6 comidas, do prato servido ao prato vazio | 3.213 de 3.213 |
| Prato em todo o gramado (sim.) | 9 corpos × 6 ambientes × 5 telas | 48.534 pratos, todos comidos; o mais demorado, 20 s |
| Brinquedos (sim.) | 9 corpos × 4 brinquedos × 3 sorteios, e a bola de tênis em sequência longa | 8.127 de 8.127; na sequência longa, 7.560 arremessos, todos entregues |
| Bola parada em todo o gramado (sim.) | Beiras e cantos, celular em pé e deitado, 9 corpos × 4 brinquedos | 546.296 de 546.296; a mais demorada, 27 s |
| Celular girado com a bola na boca (sim.) | 9 corpos × 6 ambientes | 864 de 864 |
| Cantos para dentro do gramado (sim.) | 9 corpos × 3 sorteios, nos 3 cantos e no gramado inteiro: dedo parado e passeando, toque, bola na boca e os 4 brinquedos do outro lado | 233.280 de 233.280; encostado na beira, no máximo 0,5 s |
| Beira do gramado (sim.) | 9 corpos × 3 sorteios, nos 6 ambientes e no estúdio: chamado de um lado para o outro sem tempo de chegar | 189 de 189, em 68.040 chamados; na freada, passa da linha em até 0,3 da medida do jogo (uns 11 pontos) |
| Bola caindo em cima dele (sim.) | 9 corpos × 3 sorteios, nos 6 ambientes e no estúdio, com ele quase sempre na beira: parado, sentado, deitado, dormindo, andando ou buscando | 378 de 378, em 15.120 soltas; parada no ar, no máximo 0,4 s; de volta ao gramado em até 3,2 s |
| A cabeça para a bola (sim.) | 9 corpos × 3 sorteios, nos 6 ambientes e no estúdio, com a bola jogada perto dele: quica no rosto em vez de passar por dentro, e as esferas do motor acompanham a malha de cada corpo | 81 de 81, em 7.560 jogadas; quicou nele em 1.697, e em nenhuma passou por dentro |
| Gaveta aberta num momento qualquer (sim.) | 9 corpos × 6 ambientes × 3 sorteios, depois de jogadas ao acaso, e celular girado com ela aberta: ele aparece na parte livre e fica ali | 35.341 de 35.341, em 19.440 vezes; aparece em até 11,3 s, ou 23,5 s se ainda tem de comer, trazer a bola ou ir aonde foi chamado |
| Tudo misturado (sim.) | 9 corpos × 6 ambientes × 3 sorteios, com chamados, dedo, bola, prato, carinho, gavetas e celular girado em qualquer ordem: não fica preso, não some, dorme, senta, come e entrega a bola quando deve, e nenhuma das 26 pontas do corpo salta de um quadro para o outro | 10.966 de 10.966, em 10.769 jogadas e 1.620 minutos de jogo, quadro a quadro |
| Jogadas ao acaso na tela, toque de verdade | 6 sorteios × 9 partidas de 60 jogadas, em 9 telas: o que está aceso é o que ele faz, ele está à vista, e a moeda só sai pelo preço do botão | 4.875 de 4.875, em 3.240 jogadas |
| Nada pula, quadro a quadro | 3 bichos × 3 sorteios × 7 sessões em 4 telas, com dedo, gavetas, comida, chamados e celular girado ao acaso: câmera, pet, cabeça, virada e bola, com limite para cada um | 117 de 117, em 1.749 jogadas e 442.718 quadros |
| A bola na mão | 9 corpos × 7 lugares × 3 telas, em 147 pontos de cada tela: desliza até o dedo, fica nele, sai sem pular e volta para o gramado em 2 segundos; e o dedo a tira da boca com o pet correndo | 1.701 de 1.701, em 29.295 pegadas; da boca, 1.134 de 1.134 |
| Encaixe | 16 telas, de 320 × 568 a 1536 × 730, com celular deitado mostrando a barra do navegador e com a faixa do iPhone (simulada): 9 corpos × 6 ambientes × gramado, 3 gavetas e deitado na beira de baixo, o estúdio da demonstração e os três chamados com as mensagens mais longas | 4.528 de 4.528; menor folga do pet, 1 ponto |
| Roupas | 11 peças nos 9 corpos, nas posições do jogo; gravata e medalha também por cima de camiseta e moletom, quadro a quadro, com ele deitando, dormindo, acordando e comendo | 855 de 855 |
| Demonstração, Chromium, toque de verdade | Gestos, chamados, noite, bola, comida, roupas, loja, trocas, casas, telas, quedas, sem rede | Três vezes: 689, 685 e 687 verificações, nenhuma falha |
| Dentro do aplicativo, Chromium | Tudo uma vez; cenas críticas mais duas | 176 de 176; 160 de 160; 160 de 160 |
| Motor do Safari (WebKitGTK) | No aplicativo e na demonstração | Três vezes cada: 42 de 42 no aplicativo e 42 de 42 na demonstração, em todas |
| Testes da 1.12.412 no pacote novo | Cartão, compras, conta, professor, poses e os 148 desenhos; a cena de brincar foi refeita na bateria nova | 78 de 78 |

**O que as repetições acharam.** A cada correção do motor, tudo foi refeito desde o começo; a tabela traz só a versão entregue. Foram as repetições nas versões anteriores que mostraram os defeitos da lista acima.

**Provas que mudaram, e por quê.** Nenhuma foi desligada. Seis limites ficaram mais largos, porque reprovavam o que estava certo, e a medida que justifica cada um está abaixo: a linha do gramado na freada (de 0,05 para 0,25), a bola que volta rolando (de meio segundo para um), a bola encostada no pet (de 9 para cerca de 11 pontos numa das provas), a maior travessia na prova dos cantos (de 16 segundos para o tempo da distância mais 8 ou 10), a espera da imagem perdida (de 5 para 20 segundos) e o passeio sozinho (de 8 unidades em 90 segundos para 20 em 5 minutos).

- **Botões que saíram.** Onde a prova tocava em Sentar, Dormir ou Segue o dedo, agora toca na setinha, no abajur e no círculo, com as mesmas exigências. Entraram as que faltavam: acordar só quando apagam, o dia voltar igual, nenhuma sobreposição em 16 telas e nunca sentar de costas para a pessoa.
- **Tema claro.** A prova nova dos chamados pedia o tema por um nome que o aplicativo não conhece e abria no escuro. Agora confere na tela o tema que pediu.
- **Deitado na beira.** A prova de girar o celular só pegava o pet deitado por acaso, e foi assim, numa rodada, que apareceram as patas atrás da barra. Agora ela o põe deitado de frente na linha mais baixa do gramado e mede até a ponta dos dedos; o motor anterior reprova.
- **Telas baixas e iPhone.** A prova de encaixe usava dez telas e aceitava a altura da barra que o próprio jogo supunha. Entraram seis: quatro de celular deitado com a barra do navegador (740 × 304, 800 × 280, 667 × 331 e 568 × 320) e duas com a faixa do iPhone, que o navegador simula. Ela compara a ponta das orelhas e das patas com a posição real das chapas na tela, e o motor anterior reprova. As provas da bola e do prato em todo o gramado ganharam duas dessas telas, e a de girar, dentro do aplicativo, uma de cada tipo.
- **Encostado na beira.** As provas da bola, da vida e dos chamados só cobravam o fim: chegou, entregou. Quem ficasse segundos empurrando a beira e depois chegasse passava. Agora medem isso, e o limite é 1,5 segundo. A prova dos cantos (`prova/quina.cjs`) é nova; o motor anterior falha nela em 76 de 129.600.
- **Linha do gramado.** Numa repetição, o gato adulto passou 0,21 da linha (uns 8 pontos) ao mudar de direção, e a prova, escrita antes dos ambientes, aceitava 0,05. A linha tem sobra para a freada, 0,25, e é com esse tanto a mais que a prova de encaixe mede as patas acima da barra; na cena reprovada, a folga até a barra e os lados era de 40 pontos. O motor anterior faz igual. O limite passou a ser o da freada, e a cena agora cobra também cabeça e patas à vista. Desliguei o freio da beira de propósito e essa cena não percebia, nem antes nem depois; por isso nasceu `prova/borda.cjs`, que percebe.
- **Comida em cima de comida.** A refeição dura uns 5 segundos, e com a máquina cheia o toque da prova chegava com o prato já vazio: ela reprovou uma compra legítima. Agora segura o relógio do jogo enquanto ele mastiga, escolhe outra comida e confere que nada foi gasto e que a primeira continua lá. Sem essa regra no aplicativo, ela reprova.
- **Gaveta aberta.** A prova só abria a gaveta de comida e de brinquedos com ele parado, dormindo, correndo, bravo ou recebendo carinho, e nunca com uma bola em jogo. Entraram esses casos e uma prova que a abre num momento qualquer e depois, com ela aberta, mexe nele e gira o celular (`prova/gaveta.cjs`). O motor anterior reprova nas duas. Essa prova foi acertada uma vez: contava como chegada ele passar correndo pela parte livre e reprovava a freada; agora chegar é estar parado ali, no mesmo prazo.
- **Combinações que ninguém imaginou.** Duas provas novas jogam ao acaso: `prova/mistura.cjs`, em simulação, e `prova/acaso.cjs`, na tela, com toque de verdade. Para saber se enxergam, rodaram com jogos quebrados de propósito (compra cobrada em dobro, abajur que não apaga, pet que não senta quando chamado, que trava na beira ou que nunca chega ao destino) e com motores antigos: reprovaram todos. A misturada reprovava 26 segundos seguidos andando, o que o filhote de capivara leva para cruzar o quintal por três destinos; o critério passou a ser andar, buscar a bola ou trazê-la por 5 segundos sem sair do lugar.
- **Nada pula.** Nenhuma prova olhava o jogo quadro a quadro: a bola que sumia de um lugar e aparecia em outro chegava ao pet do mesmo jeito, e passava. Entraram `prova/salto.cjs`, que mede câmera, pet, cabeça, virada e bola a cada 1/60 de segundo, com um limite para cada um, e `prova/mao.cjs`, que leva a bola com o dedo a 147 pontos da tela em cada lugar. A prova da bola só a soltava dentro do gramado; agora metade dos arremessos sai de fora. O motor anterior reprova nas três.
- **Rápido não é salto.** Duas dessas medidas foram refinadas depois de reprovar o que estava certo. A da cabeça contava o tamanho do passo e reprovava o susto, que é rápido e contínuo; agora procura o quadro que destoa do anterior e do seguinte, e o pulo de alegria antigo continua reprovado. A da volta ao gramado exigia que a bola estivesse dentro meio segundo depois de tocar o chão; agora pode vir rolando rente à beira, a menos de meia unidade dela, e tem de estar dentro em um segundo. O motor anterior continua reprovado nas duas.
- **A bola, com direção.** A medida da bola solta reprovou empurrões normais do corpo do pet, de 3,6 pontos no celular e de 16 a 18 no tablet, onde a cena é maior. Em vez de afrouxar o limite, refiz a medida: conta na unidade do jogo, igual em toda tela, olha também a direção, e separa a bola livre da que está encostada no pet, no prato ou na beira. Livre, ela não pode sair do caminho da própria velocidade mais que 0,05 (2 pontos no celular; antes, 9 numa prova e 16 na outra); encostada, 0,30. Conferi com saltos falsos plantados no jogo: pega a partir desse tamanho. O jogo anterior reprova em 7 das 13 verificações. Foi essa medida que mostrou a capivara filhote enterrando a bola.
- **Tirar a bola da boca.** Com a máquina cheia, essa prova reprovou uma vez: o toque chegou 0,2 a 0,3 segundo depois de a bola ter sido vista, e a cabeça do gato já tinha andado mais que a tolerância. Num celular o atraso do sistema é menor, mas o do dedo existe; virou correção no jogo, e a `prova/mao.cjs` passou a mirar de propósito onde a bola estava um quarto de segundo antes.
- **Parada no ar.** A `prova/mao.cjs` exige que a bola volte ao gramado em 2 segundos. Num tablet, reprovou 1 de 155 pontos, e não era demora: a bola estava entalada no ar, entre o corpo da capivara e a beira. Nenhuma prova a soltava em cima dele de propósito; `prova/noar.cjs` faz isso, e o motor anterior reprova em 39 de 126.
- **Por dentro do rosto.** A mesma `prova/mao.cjs` reprovou outro ponto, por uma volta de 2,02 segundos. Fotografado, o lance mostrou a bola atravessando a cabeça, o que nenhuma prova olhava. `prova/cabeca.cjs` joga a bola perto dele e mede na malha do corpo: o motor anterior reprova nos 27 arquivos, com a bola por dentro em 1.349 de 7.560 jogadas. A primeira forma dessa prova só comparava a frente e os lados da cabeça e não via a nuca da capivara adulta; agora dá a volta inteira.
- **Encostada ou livre.** `prova/mao.cjs` e `prova/salto.cjs` decidiam se a bola estava encostada nele olhando o fim do quadro. Numa batida rápida, ela encosta e se afasta no mesmo quadro, e o empurrão era cobrado como salto. Agora perguntam ao motor se houve contato. Os limites são os mesmos: 0,05 livre e 0,30 encostada. Com saltos falsos de 0,08 plantados no jogo, as duas continuam reprovando.
- **Peça que some.** A prova das roupas só contava o que ficava a menos de 0,10 abaixo da pele: a gravata que afundava inteira na dobra do pescoço passava, e quem mostrou o defeito foi a fotografia. Agora a gravata e a medalha são olhadas de frente e de lado, sem roupa e por cima de camiseta e moletom, e reprovam se o corpo ou o pano esconde 20% delas, em qualquer profundidade; e se viram mais de 15° ou andam mais de 0,07 num quadro com ele deitando, dormindo, acordando e comendo. O capuz tem de se apoiar nas costas. O motor anterior reprova em 22 pontos, em sete dos nove corpos.
- **Prazo dos cantos.** Num sorteio novo, a `prova/quina.cjs` reprovou a capivara filhote sem haver defeito: o prazo era de 16 segundos para qualquer distância, e a maior travessia do gramado leva até 16,3 com ela correndo o tempo todo. Agora é o tempo de correr a distância, mais 8 segundos com o dedo ou 10 com o toque (medido: até 6,1 e 7,9). Ficou mais curto nos trajetos comuns e justo no maior.
- **Arremesso no motor do Safari.** A prova olhava onde a bola estava 0,3 segundo depois de solta. Com o gato na ponta esquerda do gramado, ela já tinha batido na beira e voltava: ele a trouxe, e a prova reprovou. Agora o arremesso sai do meio da tela, e vale a direção da saída e o ponto mais longe a que a bola chegou.
- **O corpo também não.** Nenhuma prova olhava as juntas quadro a quadro. A misturada passou a medir, 60 vezes por segundo, a ponta da pele de cada um dos 26 ossos, com um limite para o tranco e outro para o passo. O motor anterior reprova 314 vezes em 108 minutos de jogo; o entregue, nenhuma em 27 horas. Conferi também, junta por junta, que as poses paradas e a mordida ficaram iguais às que o Tiago aprovou.
- **Cartão da 1.12.412.** Não mudei essa prova. Rodando junto com as simulações, ela reprovou uma vez o chapéu do gato: leu a pose 4,6 segundos depois do toque, e o movimento dura 1,7. Em máquina livre lê em 1,2 a 1,4 segundo e passa, também com o pacote 1.12.412; por isso agora roda sozinha, no fim.
- **Balão da loja.** Com a máquina cheia, a prova lia “está com fome”, da etapa anterior, antes de o balão virar “quer brincar”. Agora espera o balão certo, pelo mesmo prazo.
- **Nada gravado.** A primeira forma da prova estranhava o horário que o próprio jogo já anotava ao abrir. Agora compara moedas, compras, fome, alegria e tudo o que está guardado no aparelho, byte a byte, e exige que não apareça campo novo.

Já tinham mudado na rodada anterior, e continuam assim:

- **Passeio sozinho.** Deu 136 de 137 numa vez: a prova observava 90 segundos e exigia 8 unidades de caminhada, e a capivara adulta andou 6. Em 300 sorteios isso acontece em 6% a 7%, igual no motor anterior: ela é calma. A prova passou a observar 5 minutos e a exigir 20 unidades; em 1.200 sorteios, o que menos andou fez 29. Refeita: 36 de 36, três vezes, e a bateria inteira deu 137 de 137.
- **Motor do Safari.** Numa repetição, um toque e um arremesso falharam. Era a máquina: cheia, ela esticava o toque simulado para 0,4 a 1 segundo, e o jogo só aceita como toque o que dura menos de 0,3; o arremesso chegava como um movimento só. A prova passou a controlar o ritmo do próprio dedo. Refeita com cinco jogos ao mesmo tempo e depois três vezes: tudo certo. Para saber se um celular lento sofreria o mesmo, medi com toque de verdade: a 14 quadros por segundo o arremesso ainda sai com mais de 60% da força.
- **Tempo.** Carinho, chegada ao toque e arremesso com o celular deitado são medidos pelo relógio do jogo: sem placa de vídeo, ele anda mais devagar que o da parede. O destino do toque é lido quando o jogo o atende, porque a câmera acompanha o pet.
- **Imagem perdida.** A espera máxima para a tela voltar passou de 5 para 20 segundos, porque remontar depende da placa simulada; em troca, a prova confere que o pet já está desenhado quando o aviso sai.
- **Memória.** A contagem começa depois de uma volta pelos sete lugares, quando o que fica guardado de propósito já existe.

## Aparelho físico

- **Android do Tiago, na versão anterior da demonstração:** 120 FPS, pior quadro de 8 ms, 55 MB de vídeo estimados. O retorno dele foi “ficou perfeito”.
- **Esta versão, com roupas, comidas, brinquedos e fases, não foi testada em aparelho nenhum.** iPhone, Safari e site instalado na tela de início continuam sem teste em todas as versões.

## Números

- **Triângulos na tela:** de 22.154 (gato filhote) a 25.304 (lobo filhote), dos quais 6.844 são do abajur; com boné e camiseta, de 27.358 a 30.498.
- **Memória de vídeo estimada** em 412 × 915 com densidade 2,625: cerca de 85 MB na melhor qualidade e 17 MB na menor, sem contar a malha das roupas.
- **Páginas:** `cadastro.html` vai de 9.027.705 para 10.710.019 bytes (comprimida, de 7,22 para 8,58 MB); `index.html`, de 4.101.387 para 4.101.829. `professor.html` e `avaliacoes.html` não mudam.
- **Carga dos mascotes ao abrir o aplicativo do aluno** (a etapa que lê `cadastro.html`, a página que cresceu), com o processador 4 vezes mais lento: de 1.345 para 1.435 ms (mediana de 7), 7% a mais.

## Limites conhecidos

- Os modelos foram esculpidos por código a partir das ilustrações, que só mostram um ângulo: costas e topo são interpretação, coerente com a pelagem. Pelo fino e expressão mais sutil pedem um escultor no Blender; o caminho está pronto e testado (`tools/pets-3d/LEIA-ME.md`).
- As poses especiais compradas continuam só no cartão da tela inicial.
- **Tamanho do pacote:** o limite que vale é 24 MiB, do fluxo que assina e da tela “Publicar para os alunos”. A folga cai de 2,76 para 1,08 MB. No ritmo normal (cerca de 7 KB por versão) sobra muito; um quarto bicho completo (ilustrações e corpos, cerca de 2,8 MB) não cabe sem recomprimir as ilustrações ou rever o limite.
- Nos ambientes a câmera não dá a volta, porque a ilustração tem um ângulo só; quem se vira é o pet.

## Correções ao relatório de 24/12

- Onde se lia 378 arremessos para as bolas grandes e o novelo, eram 378 por brinquedo, 1.134 nos três.
- “O pulo da capivara abre a junta da perna em 0,097 da cabeça” estava errado. A medida é o quanto a pata fica aquém do ponto pedido, com a perna toda esticada na saída do pulo. As juntas não se separam: 0,0000 nos nove corpos, no pulo do jogo, a 30, 60 e 120 quadros por segundo.

## Instalar e reverter

- **Instalar, depois de aprovado, mesclado e assinado:** no aplicativo do professor, backup com senha; Mais → Atualizações → “Importar pacote completo”; conferir 1.12.413.
- **Alunos:** só recebem quando o site for publicado com a 1.12.413; hoje está na 1.12.402.
- **Reverter:** “Restaurar versão anterior”; no site, publicar de novo a anterior. Moedas, compras e roupas ficam: o dado é o mesmo. A 1.12.411 e as anteriores mantêm moedas e casas, mas descartam ao gravar as roupas e bolas; o aparelho em que foram compradas as devolve, sem cobrar, quando atualiza de novo.

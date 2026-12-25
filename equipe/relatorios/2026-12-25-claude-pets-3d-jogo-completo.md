# Pets 3D: o jogo completo nos corpos aprovados (1.12.413, para revisar)

25/12/2026. O Tiago aprovou corpos, movimento, ambientes e bola na demonstração (“Nossa ficou perfeito”) e pediu para completar: “colocar as roupinha comida as outras coisas que tinha no outro”. **Está pronto para ele ver, na demonstração e no pacote 1.12.413 do PR #388, em rascunho. Nada foi mesclado, assinado, instalado ou publicado para alunos.**

![Telas dentro do aplicativo, com aluno fictício: provador, comida, bola, carinho e brinquedos](2026-12-25-claude-pets-3d-jogo-completo.webp)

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

## Testes simulados

Dados fictícios, placa de vídeo simulada por programa. Rodados na versão entregue: motor `cb6d6c25a776847e`, pacote SHA-256 `23acab8543fddcf387fa63cb99d963447917dc02a067f593616d570d4a590fba`, demonstração SHA-256 `6eef30f49f1398c2c55645e54e589ed6f3abe95c369507bf1649d3d3f6f909aa`.

| Bateria | O que confere | Resultado |
|---|---|---|
| Comportamento, sem tela | 9 corpos × 12 sorteios: estados, patas imóveis quando parado, limites do gramado, chamado, humor, gaveta aberta | 84.996 de 84.996 |
| Comida, sem tela | 9 corpos × 3 sorteios, as 6 comidas, do prato servido ao prato vazio | 3.213 de 3.213 |
| Prato em todo o gramado | 9 corpos × 6 ambientes × 3 telas | 31.485 pratos, todos comidos; o mais demorado, 20 s |
| Brinquedos, sem tela | 9 corpos × 4 brinquedos × 3 sorteios, e a bola de tênis em sequência longa | 5.292 de 5.292; na sequência longa, 7.560 arremessos, todos entregues |
| Bola parada em todo o gramado | Beiras e cantos, celular em pé e deitado, 9 corpos × 4 brinquedos | 304.028 de 304.028; a mais demorada, 27 s |
| Celular girado com a bola na boca | 9 corpos × 6 ambientes | 864 de 864 |
| Encaixe | 10 telas, de 320 × 568 a 1536 × 730, × 9 corpos × 6 ambientes × gramado e 3 gavetas | 2.160 de 2.160; menor folga, 6 pontos |
| Roupas | 11 peças nos 9 corpos | 738 de 738 |
| Demonstração, Chromium, toque de verdade | Gestos, bola, comida, roupas, loja, trocas, casas, telas, quedas, sem rede | Três vezes: 590, 586 e 594 verificações, nenhuma falha |
| Dentro do aplicativo, Chromium | Tudo uma vez; cenas críticas mais duas | 137 de 137; 121 de 121; 121 de 121 |
| Motor do Safari (WebKitGTK) | No aplicativo e na demonstração | Três vezes cada: 30 de 30 em todas |
| Testes da 1.12.412 no pacote novo | Cartão, compras, conta, professor, poses e os 148 desenhos; a cena de brincar foi refeita na bateria nova | 78 de 78 |

**O que as repetições acharam.** A cada correção do motor, tudo foi refeito desde o começo; a tabela traz só a versão entregue. Foram as repetições nas versões anteriores que mostraram os defeitos da lista acima.

**Provas que mudaram, e por quê.** Nenhuma foi desligada, e nenhuma exigência caiu para passar:

- **Passeio sozinho.** Na primeira rodada desta versão deu 136 de 137: a prova observava 90 segundos e exigia 8 unidades de caminhada, e a capivara adulta andou 6. Em 300 sorteios isso acontece em 6% a 7%, igual no motor anterior: ela é calma. A prova passou a observar 5 minutos e a exigir 20 unidades; em 1.200 sorteios, o que menos andou fez 29. Refeita: 36 de 36, três vezes, e a bateria inteira deu 137 de 137.
- **Motor do Safari.** Na terceira repetição, um toque e um arremesso falharam. Era a máquina: cheia, ela esticava o toque simulado para 0,4 a 1 segundo, e o jogo só aceita como toque o que dura menos de 0,3; o arremesso chegava como um movimento só. A prova passou a controlar o ritmo do próprio dedo. Refeita com cinco jogos ao mesmo tempo e depois três vezes: tudo certo. Para saber se um celular lento sofreria o mesmo, medi com toque de verdade: a 14 quadros por segundo o arremesso ainda sai com mais de 60% da força.
- **Tempo.** Carinho, chegada ao toque e arremesso com o celular deitado são medidos pelo relógio do jogo: sem placa de vídeo, ele anda mais devagar que o da parede. O destino do toque é lido quando o jogo o atende, porque a câmera acompanha o pet.
- **Imagem perdida.** A espera máxima para a tela voltar passou de 5 para 20 segundos, porque remontar depende da placa simulada; em troca, a prova confere que o pet já está desenhado quando o aviso sai.
- **Memória.** A contagem começa depois de uma volta pelos sete lugares, quando o que fica guardado de propósito já existe.

## Aparelho físico

- **Android do Tiago, na versão anterior da demonstração:** 120 FPS, pior quadro de 8 ms, 55 MB de vídeo estimados. O retorno dele foi “ficou perfeito”.
- **Esta versão, com roupas, comidas, brinquedos e fases, não foi testada em aparelho nenhum.** iPhone, Safari e site instalado na tela de início continuam sem teste em todas as versões.

## Números

- **Triângulos na tela:** de 15.310 (gato filhote) a 18.460 (lobo filhote); com boné e camiseta, de 20.514 a 23.654.
- **Memória de vídeo estimada** em 412 × 915 com densidade 2,625: cerca de 85 MB na melhor qualidade e 17 MB na menor, sem contar a malha das roupas.
- **Páginas:** `cadastro.html` vai de 9.027.705 para 10.691.204 bytes (comprimida, de 7,22 para 8,57 MB); `index.html`, de 4.101.387 para 4.101.829. `professor.html` e `avaliacoes.html` não mudam.
- **Abertura do aplicativo do aluno**, com o processador 4 vezes mais lento: de 1.795 para 1.884 ms (mediana de 7), 5% a mais.

## Limites conhecidos

- Os modelos foram esculpidos por código a partir das ilustrações, que só mostram um ângulo: costas e topo são interpretação, coerente com a pelagem. Pelo fino e expressão mais sutil pedem um escultor no Blender; o caminho está pronto e testado (`tools/pets-3d/LEIA-ME.md`).
- As poses especiais compradas continuam só no cartão da tela inicial.
- **Tamanho do pacote:** o limite que vale é 24 MiB, do fluxo que assina e da tela “Publicar para os alunos”. A folga cai de 2,76 para 1,10 MB. No ritmo normal (cerca de 7 KB por versão) sobra muito; um quarto bicho completo (ilustrações e corpos, cerca de 2,8 MB) não cabe sem recomprimir as ilustrações ou rever o limite.
- Nos ambientes a câmera não dá a volta, porque a ilustração tem um ângulo só; quem se vira é o pet.

## Correções ao relatório de 24/12

- Onde se lia 378 arremessos para as bolas grandes e o novelo, eram 378 por brinquedo, 1.134 nos três.
- “O pulo da capivara abre a junta da perna em 0,097 da cabeça” estava errado. A medida é o quanto a pata fica aquém do ponto pedido, com a perna toda esticada na saída do pulo. As juntas não se separam: 0,0000 nos nove corpos, no pulo do jogo, a 30, 60 e 120 quadros por segundo.

## Instalar e reverter

- **Instalar, depois de aprovado, mesclado e assinado:** no aplicativo do professor, backup com senha; Mais → Atualizações → “Importar pacote completo”; conferir 1.12.413.
- **Alunos:** só recebem quando o site for publicado com a 1.12.413; hoje está na 1.12.402.
- **Reverter:** “Restaurar versão anterior”; no site, publicar de novo a anterior. Moedas, compras e roupas ficam: o dado é o mesmo. A 1.12.411 e as anteriores mantêm moedas e casas, mas descartam ao gravar as roupas e bolas; o aparelho em que foram compradas as devolve, sem cobrar, quando atualiza de novo.

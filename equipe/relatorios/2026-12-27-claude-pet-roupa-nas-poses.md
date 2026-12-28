# Pet: roupa em todas as poses e óculos da capivara pela referência (27 e 28/12/2026, Claude)

![As três cenas que o Tiago mandou, com o pacote novo: capivara adulta em pé, lobo preto sentado e capivara adulta sentada](2026-12-27-claude-pet-roupa-nas-poses.webp)

Pacote `AgendaPersonal-1.12.414-Pet-Roupa-Nas-Poses-Para-Revisar.agenda.json`, SHA-256 `30865cdda19bb0b59522d31b4b474c8b48f2a7273c045381d7d4ec50a823059b`, 24.842.708 bytes (limite 25.165.824; folga de 0,32 MB). Rascunho: não mesclado, não assinado, não instalado.

## O que o Tiago pediu e o que mudou
| Pedido | O que mudou |
|---|---|
| “o óculos não encaixa direito na cara dela”; depois, três imagens de referência | Os dois óculos da capivara foram refeitos, com um desenho para cada uma das 12 ilustrações dela. Na adulta em pé, sentada e deitada, a armação é o contorno da imagem do Tiago, traçado ponto a ponto, com o reflexo recortado da própria imagem. Nas outras nove, a lente é a da imagem com as três fases espreguiçando. O rosto foi medido nas 60 combinações de desenho e pelagem. |
| “as outras poses […] não tá ficando com roupinha” | As 17 peças aparecem nas 19 outras poses e nos 12 desenhos que o lobo e o gato sentados usam por instantes no carinho e no toque: 31 desenhos, 166 variações de pelagem, cada uma com o próprio molde. |
| “fazer as pose com roupinha” | Vestir não devolve mais o pet à pose original. A frase da loja que dizia isso saiu. |

Como na referência, a haste entra por baixo da faixa, as lentes passam na frente dela, a lente de lá fica atrás do focinho e a faixa da adulta sobe em arco, com pelo à vista entre as duas. A sombra dos óculos é calculada só onde existe pelo. A cor e o tecido da faixa continuam os do aplicativo, porque ela muda de tom no painel de cores.

## O que não mudou
As ilustrações, a tela de brincar em 3D, preços, moedas, dado salvo, `professor.html`, `avaliacoes.html` e tudo fora do pet. Na pose original, de 576 camadas de roupa comparadas ponto a ponto com as da 1.12.413, mudam só as 35 da capivara com óculos ou, na adulta, com faixa. Os óculos do lobo e do gato são os mesmos.

## Carinho e toque
Quando o lobo ou o gato **sentado** recebe um carinho ou um toque, o aplicativo troca a ilustração por instantes (1,5 e 1 segundo). A roupa troca junto. O carinho entra e sai esmaecendo, e o relógio dessa animação no Safari não coincide com o da página: com tempos iguais, a roupa chegava 26 ms atrasada. Por isso ela copia, a cada quadro, a opacidade do próprio desenho. Numa gravação da tela do motor do Safari, feita com um pacote anterior deste mesmo rascunho (esse trecho não mudou), a roupa mais apagada no meio da troca fica entre 51% e 55% (43% com 26 ms de lentidão simulada): não há quadro sem roupa.

## Defeitos achados e corrigidos na auditoria
As 17 peças foram vistas, ampliadas, nos 31 desenhos.
- **Medalha, lenço e cachecol** sumiam atrás da perna da frente nas poses de lado: agora caem por cima dela. A ponta do cachecol acaba no contorno do peito, sem lasca na bochecha.
- **Halter da camiseta e da regata** saía cortado: agora aparece inteiro ou não aparece (capivara filhote espreguiçando e gato enrolado, em que o peito não se vê). A regata ganhou cava.
- **Chapéus:** a orelha só os esconde onde existe orelha, então sumiu a fresta de fundo entre ela e o gorro; saíram as pontas de aba e as pérolas que sobravam soltas do outro lado.
- **Sombras** do chapéu, dos óculos e do cachecol se desfazem em vez de acabar em linha reta, o que aparecia no pelo branco.
- **Gravata** da capivara adulta sem a alça que aparecia acima do laço; **laço** da orelha sem tampar o olho dela espreguiçando; **faixa** do lobo adulto sentado sem tampar as lentes.
- **Lobo nas outras poses:** ao olhar para um ponto, a cabeça girava e o chapéu ficava. Agora o giro é lido do desenho de cada quadro.
- **Roupa refeita no meio do movimento** (raro, existe desde a 1.12.412): o chapéu ficava parado até o movimento acabar.
- **Capa:** sobrava uma faixa de pelo entre ela e o lombo (capivara deitada e espreguiçando, gato enrolado); no lobo ela saía num espinho fino acima da cauda, solta do cordão; no gato de pata erguida era um triângulo pequeno. Agora vai até o contorno, começa no cordão e cobre a anca.
- **Sombra dos chapéus:** virava uma mancha preta na testa das pelagens claras. Nas poses novas ficou 42% mais leve.
- **Balão de fala** descia sobre o chapéu depois de um carinho.
- **Gato sentado:** saiu a ponta de tecido sobre o rabo. Quatro pelagens do gato jovem de pata erguida foram desenhadas com o rabo na frente e ganharam medida própria.

## Testes simulados
Chromium com placa de vídeo simulada e motor do Safari no Linux, dados fictícios, sem rede. **Nenhum aparelho físico.** Todos com o pacote acima.

| Prova | Rodada 1 | Rodada 2 | Rodada 3 |
|---|---|---|---|
| 19 poses vestidas, alinhadas e com a ilustração intacta (`pet-poses-414`, `poses`) | 57 de 57 | 57 de 57 | 57 de 57 |
| Carinho e toque do lobo e do gato sentados, com dedo de verdade: vestidos em todos os quadros (`gestos`) | 78 de 78 | 78 de 78 | 78 de 78 |
| Chapéu e óculos seguem a cabeça em todos os quadros, mesmo com a roupa refeita no meio (`toque`) | 33 de 33 | 33 de 33 | 33 de 33 |
| Movimento reduzido, aplicativo reaberto, roupa trocada no jogo, aparelho sem espaço, professor (`cerca`) | 14 de 14 | 14 de 14 | 14 de 14 |
| Vestir mantém a pose, tirar limpa, painel do professor (`manter,professor`) | 10 de 10 | 10 de 10 | 10 de 10 |
| 166 moldes: roupa sobre o corpo, sem tecido solto, tamanho parecido entre pelagens (`moldes`) | 12 de 12 | 12 de 12 | 12 de 12 |
| 166 moldes: medalha e halter inteiros, ponta do cachecol (`pecas`) | 18 de 18 | 18 de 18 | 18 de 18 |
| 166 moldes, quatro chapéus e óculos: sem pedaço solto nem sombra cortada (`acabamento`) | 6 de 6 | 6 de 6 | 6 de 6 |
| Lentes no olho, encostadas no focinho e nunca em cima dele (`lentes`) | 8 de 8 | 8 de 8 | 8 de 8 |
| Capa até o contorno do lombo: capivara nas três poses e gato deitado, 57 variações (`capa`) | 2 de 2 | 2 de 2 | 2 de 2 |
| Pose original igual à da 1.12.413, menos os óculos da capivara e a faixa da adulta (`igual`) | 3 de 3 | 3 de 3 | 3 de 3 |
| Cartão, contas, versão anterior, carinho e aparelho sem WebGL (`pet-jogavel-412`) | 40 de 40 | 40 de 40 | 40 de 40 |
| Jogo em 3D: pose, roupas, camada e professor (`pet-3d-413`) | 22 de 22 | 22 de 22 | 22 de 22 |
| Motor do Safari: jogo inteiro nos três pets | 42 de 42 | 42 de 42 | 42 de 42 |
| Motor do Safari: cartão vestido nas poses, no carinho e no toque | 14 de 14 | 14 de 14 | 14 de 14 |

O restante do jogo em 3D, que não muda nesta versão, rodou uma vez: 180 de 180 (com as 22 da tabela, 202 de 202).

Obrigatórios do `CLAUDE.md` e do CI: verificador (só os três blocos autorizados mudam), autoteste 46 de 46, mecanismo real 298 verificações, oficiais Android 18 de 18, sincronização 33 de 33, funcionalidades (0 falhas, 2 avisos que já existiam), inicialização do aluno, raiz, manifesto e inventário, todos aprovados.

São 359 verificações por rodada. Na rodada 1, a prova `acabamento` reprovou a capivara e o lobo na primeira passada: contava como corte reto o ponto em que a sombra dos óculos acaba no focinho. Vi os pontos ampliados, a sombra estava certa e a prova foi corrigida (ver “Provas que mudaram”). O pacote não mudou, e `acabamento` foi refeita nas três espécies. As rodadas 2 e 3 correram inteiras com a prova final.

A capa do lobo, a do gato nas outras poses e a do carinho foram conferidas só no olho, nas folhas com as 166 variações.

## O que ficou
1. Nos primeiros 2 a 3 segundos depois de vestir uma peça, um carinho no lobo ou no gato sentado ainda pode mostrar o desenho sem ela: as camadas do gesto são feitas depois da camada da pose.
2. No Safari a camada é guardada em PNG, 3 a 4 vezes mais pesada. Com muitas peças e o espaço do aparelho quase cheio, ela é refeita a cada abertura em vez de guardada.
3. As miniaturas de pose da loja continuam mostrando o pet sem roupa.
4. O gato tricolor filhote deitado já vem com a orelha de lá cortada na ilustração original. Com chapéu, o corte continua lá.
5. **Na pose original, aprovada na 1.12.413 e mantida igual**, há acabamentos que as poses novas já não têm: o halter da regata da capivara filhote sai cortado pela cava, sobra uma lasca de aba do chapéu de palha ao lado da orelha em alguns pets, a sombra dos óculos redondos do gato e do lobo acaba num risco fraco e a dos chapéus pesa no pelo branco. Só mudam se o Tiago pedir.
6. No gato jovem rajado, laranja e tricolor de pata erguida, a cauda foi desenhada na frente do corpo: da capa só aparece um pedaço.
7. Uma leitura do teste antigo do carinho falhou uma vez, numa rodada com o primeiro pacote deste rascunho: o chapéu do gato filhote estava sem giro naquele instante. Mais de 70 repetições não reproduziram, e a causa **não foi provada**. A busca achou o defeito da roupa refeita no meio do movimento, que pode ou não ser a origem. O teste passou a ler todos os quadros.

## Provas que mudaram
- `pet-jogavel-412`, cena `pose`: a regra antiga (vestir volta à pose original) vale até a 1.12.413; da 1.12.414 em diante, exige a roupa na pose e a pose mantida, que é o pedido. Cada pacote responde pela regra dele.
- `pet-jogavel-412`, cena `carinho`: de uma leitura só, 600 ms depois do toque, para todos os quadros do movimento. Ficou mais rígida.
- `pet-poses-414`, cena `acabamento`: a sombra dos óculos da capivara agora para no contorno do focinho, que passa na frente dela, e a prova contava esse contorno como corte reto. Ele deixou de contar; em troca, a tolerância maior que o lobo tinha no carinho saiu (de 30 para 22). O pacote antigo continua reprovando nas três espécies.
- `pet-3d-413`, cena `camada`: exige que os óculos da capivara e a faixa da adulta mudem e que as outras camadas continuem idênticas.
- `pet-3d-webkit.py`: opção `poses`.
- Nova: `pet-poses-414`. Contra os pacotes anteriores deste rascunho ela reprova o que tinha de reprovar: roupa refeita no meio do movimento (`toque`), medalha e halter cortados (`pecas`), lente fora do olho ou em cima do focinho (`lentes`), pelo por cima da capa (`capa`), pedaço solto e sombra cortada (`acabamento`, nas três espécies).

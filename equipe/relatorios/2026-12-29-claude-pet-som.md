# Pet com som no Brincar, e toques seguidos corrigidos (29/12/2026, Claude)

Pacote `AgendaPersonal-1.12.419-Pet-Com-Som-Para-Revisar.agenda.json`, versão 1.12.419, sequência 525, SHA-256 `ed515cb388d26e14176c2a7d8baac456f5f66d5aca79ae44885ba94f8f2048c7`, 25.099.917 bytes (limite 25.165.824; folga de 66 mil). Gerado por `tools/gerar-419.cjs` sobre a referência 1.12.418/524.

## O que o Tiago pediu
“O pessoal tá pedindo som barulho ambiente colocar um botão pra desligar” e “E o pet fazer som”. Ele ouviu quatro versões na demonstração e respondeu: “Pode mesclar e pode mandar para os alunos tá tudo aprovado só uma coisa quando a gente fica batendo nela ela meio que faz o barulho de bravo e depois ela para mente buga pode dar uma olhada nesse tipo enquanto fica dando toque bater nela tem que comprar fazer no som de bravo enquanto ficar fazendo carinho um barulho de carinho”.

## O defeito dos toques
Com o pet já bravo, o toque seguinte não gerava nada: nem voz, nem cara. A cara de bravo terminava pelo relógio do **primeiro** toque, com o dedo ainda batendo. Ele ficava parado, mudo e com a cara normal: “buga”. A 1.12.418, no ar, faz o mesmo com a cara (não tinha som).

Outros quatro toques também se perdiam: o que escorregava alguns pontos (virava carinho), o de 0,34 s, o de dois polegares se revezando e o de quem batia depressa com a bola na boca dele. Sentado ou deitado, ele se levantava no segundo toque.

| Capivara adulta, 4 a 5 s de toques | Antes: maior silêncio | Antes: cara de bravo | Agora: maior silêncio | Agora: cara de bravo |
|---|---|---|---|---|
| a cada 0,24 s | 2,51 s | 30% do tempo | 0,15 s | 100% |
| a cada 0,75 s | 2,30 s | 27% | 0,14 s | 100% |
| escorregando 18 pontos | não reconhecia | 0% (virava carinho) | 0,33 s | 100% |
| de 0,34 s cada | não reconhecia | 0% | 0,14 s | 100% |
| dois polegares se revezando | não reconhecia | 0% | 0,14 s | 100% |

No lobo e no gato, o maior silêncio foi de 0,31 s. No carinho, a voz também continua enquanto dura: o gato ronrona direto, a capivara respira entre um ronco e outro (0,5 a 0,8 s) e o lobo late baixinho a cada segundo e meio. Um toque só continua praticamente como o que o Tiago aprovou: a cabeça faz o mesmo movimento, e a sobrancelha difere em até 10% por um instante.

A saída do jogo foi gravada nos três bichos, com sete segundos de toques e de carinho. No espectro não há estalo nas junções, e o classificador continua a ouvir porco, gato bravo e rosnado.

## O aviso para os alunos
O site só mostra “Nova versão do aplicativo” quando o `index.html` muda (`indice`, em `site-aluno/montar.cjs`): foi feito assim para não avisar o aluno de mudança que é só do professor. O motor do pet mora em `cadastro.html`, então este pacote chegaria **sem aviso**, na próxima vez que cada um abrisse o app. O comentário do bloco `ap-pet-jogo` lista o que fica guardado no aparelho e estava desatualizado; corrigido, o `index.html` muda e o aviso aparece. Nenhuma linha de código mudou nele, e a regra do site ficou como estava. Quem fizer um pacote que mexa só em `cadastro.html` ou `avaliacoes.html` precisa lembrar disso.

## Blocos
| Página | Bloco | O quê |
|---|---|---|
| `cadastro.html` | `ap-pet-jogo-runtime` | motor do pet: som, botão e toques |
| `index.html` | `ap-pet-jogo` | só o comentário do alto |

`professor.html` e `avaliacoes.html` são os da referência, byte a byte. Nenhum bloco removido. Nada em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos ou Financeiro.

## Testes
Tudo em navegador, com dados fictícios, placa de vídeo e dedo simulados. **Nenhum em aparelho.**

| Prova | Resultado |
|---|---|
| Obrigatórias: verificador do pacote, funcionalidades, raiz classificada (131 arquivos) | aprovadas |
| Autoteste do verificador | 47 de 47 |
| Mecanismo real de atualização do aplicativo | 302 verificações, aprovado |
| Testes oficiais do Android | 18 de 18 |
| Som, toques e botão no aplicativo real, aluno e professor (`pet-som-419/`; o controle é a 1.12.418, que reprova) | 76 de 76 |
| Site do aluno saindo da 1.12.418 com dados guardados: aviso, pet, moedas, treinos e cuidados mantidos | 19 de 19 |
| Batendo e afagando sem parar, sem navegador, nos nove corpos, em cinco ritmos (`toques.cjs`) | 1.521 de 1.521 |
| O som que sai enquanto o dedo bate ou afaga, medido na saída, três bichos | 60 de 60 |
| Som: silêncio entre os pássaros, vozes, dentadas, bocejos e botão | 59 de 59 |
| Vozes aprovadas contra as desta versão, amostra por amostra | 245 comparações, todas iguais |
| Classificador de sons | 23 de 23 |
| Comportamento sem navegador: vida própria 15.948, comandos 67.287, comida 1.530, bola 720, gaveta 5.896, tudo misturado 1.773, cantos do gramado 40.320 | todas certas |
| Casinhas sem navegador | 11.690 de 11.691 |
| Motor do Safari na demonstração, três pets | 78 de 78 (a capivara, só na terceira tentativa; abaixo) |
| Gestos na demonstração, sete partes, três pets: toque, carinho, comandos, vida própria, abajur, bola, comida, casinhas e roupas | 347 de 349 (abaixo) |
| Demonstração: loja, roupas, casinhas, telas, trocas de pet, quedas, celular girado e sem internet | 346 de 346 |
| Bola na mão e arremesso, três pets (`mao.cjs`) | 270 de 270 |
| Nada pula de um quadro para o outro, três pets, dez partidas cada (`salto.cjs`) | 39 de 39 |
| Jogadas ao acaso, nove partidas de sessenta (`acaso.cjs`) | 909 de 909 |
| O X de cada gaveta, em onze telas (`fechar.cjs`) | 132 de 132 |
| Pet no aplicativo: corpos, passeio, Brincar, chamados, roupas, memória e professor (`pet-3d-413/`) | 202 de 202 |
| Pet no aplicativo, motor do Safari, três pets (`pet-3d-webkit.py`) | 42 de 42 |
| Praia, Neve, Outono, sol, loja e volta para a versão anterior, no aplicativo (`pet-cenarios-418/`) | 111 de 112 (abaixo) |
| Poses e roupas do cartão, toque e carinho nele (`pet-poses-414/`) | 192 de 192 |
| Primeira prova do Brincar (`pet-jogavel-412/`) | 77 de 79 (abaixo) |

### O que reprovou, e por quê
Nenhuma prova foi afrouxada. Quatro delas conheciam quatro botões na cena e agora exigem também o quinto, o do som: presente, sem texto e sem nada por cima.
- **Casinhas sem navegador (uma).** É conhecida desde a 1.12.418 e se repete igual com o motor dela: depois de comer, num dos sorteios, a capivara filhote emenda 14 descansos (deita, dorme, senta, olha, se espreguiça) e só volta a andar aos 224 segundos; a prova espera até 140. Não é o travamento que o Tiago relatou.
- **Gestos (duas, da mesma causa).** No Quintal, “toque no gramado chama” e “segue o dedo” com a capivara adolescente. A prova escolhe o ponto com a câmera ainda andando atrás do pet; às vezes a casinha pintada desliza para baixo do dedo antes do toque, e ele entra nela, que é o certo. Flagrado com um diário dos toques. A 1.12.418 reprova igual, no mesmo ponto: 1 em 4 voltas, contra 3 em 5 aqui, na mesma máquina ocupada. Falta corrigir a prova para esperar a câmera.
- **Motor do Safari, capivara.** Passou do limite de 70 segundos do passo da casinha nas duas vezes em que dividiu a máquina com outros navegadores. Sozinha, 26 de 26; nesse passo, o pet entra e dorme em 21 segundos.
- **Neve no aplicativo (uma).** “Tocou de novo no sol: volta ao dia”. Com três navegadores dividindo a máquina, a luz ainda estava voltando na hora da medida. Sozinha, 18 de 18 nas três repetições, e a 1.12.418 também. Como o som nasce no primeiro toque, medi o quanto ele pesa ali: 30 a 46 ms a mais, uma vez a cada abertura do Brincar (média de quatro aberturas: 334 ms contra 305 ms da 1.12.418 com a CPU quatro vezes mais devagar; 435 contra 389 ms sem freio). Não se percebe, e não explica esta falha, que foi de meio segundo para cima.
- **Primeira prova do Brincar (duas).** A 1.12.418 reprova nas mesmas. Uma mede campos do registro e não conhece `dyes`, a cor das roupas, que existe desde a 1.12.413. A outra é da cena do motor antigo, aposentado na mesma versão.

## O que não foi testado
- Nenhum aparelho: nem o Xiaomi do Tiago, nem iPhone. O Tiago ouviu as vozes na demonstração, no aparelho dele, mas não a emenda de uma na outra, que veio depois.
- O pet com música tocando, ou com o som do descanso ao mesmo tempo. No teste, o sinal do treino toca com o Brincar aberto e nenhum dos dois áudios para o outro; como os dois soam juntos, só no aparelho.
- O tráfego do Firebase: cada aluno baixa uns 12 MB, uma vez. O limite gratuito é de 10 GB por mês, e o uso atual só aparece no console.

## Voltar atrás
Alunos: Actions → “Publicar site do aluno” com `1.12.418`. Aparelho do Tiago: “Restaurar versão anterior”. A escolha do som fica guardada e não atrapalha a versão anterior (testado).

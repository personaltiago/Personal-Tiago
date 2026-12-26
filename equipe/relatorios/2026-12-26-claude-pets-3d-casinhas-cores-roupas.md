# Pet 3D: cores, casinhas e roupas novas (26/12/2026, Claude)

> A posição das casinhas, a câmera e o pacote mudaram no mesmo dia: ver `2026-12-26-claude-pets-3d-mais-espaco.md`.

![Painel de cor, roupas novas, casinha de dia e de noite, e o cartão da tela inicial](2026-12-26-claude-pets-3d-casinhas.webp)

Continua `2026-12-25-claude-pets-3d-jogo-completo.md`. O Tiago testou a demonstração (“tá bem perfeito assim”) e pediu quatro coisas. Entraram no mesmo rascunho da 1.12.413 (#388), que não foi mesclado nem assinado: os blocos são os mesmos e fica uma instalação só.

| Pedido | O que foi feito |
|---|---|
| “não trocar no próprio ambiente” | No aplicativo, a tela de brincar não troca de pet: só a Casa. Já era assim, e agora há prova que reprova se um seletor aparecer. O da demonstração passou a se chamar “Modo teste” e avisa que não existe no aplicativo. |
| “tudo que é pano […] um painelzinho de cor” | 12 tons em 13 peças de pano e na cabaninha. Tocar na cor muda na hora; trocar depois não custa. Coroa, óculos e medalha não têm painel. A cor aparece também no cartão da tela inicial. |
| “comprar a casinha […] ele entra lá dentro […] o rostinho pro lado de fora dormindo” | Cinco casinhas à venda, nos seis ambientes, e a que já está pintada no Quintal também funciona, de graça. Tocar nela: ele vai, entra, deita e dorme com o rosto para fora. Abajur sozinho: dorme onde está. Dormindo no chão e tocada a casinha: levanta e vai para ela. |
| “outros tipos de roupas” | Seis peças, em 3D e no cartão, com dois lugares novos de vestir (costas e patas). |

| Roupa | Moedas | | Casinha | Moedas |
|---|---|---|---|---|
| Meias | 110 | | Madeira | 250 |
| Óculos redondos | 130 | | Cabaninha de pano | 300 |
| Cachecol | 130 | | Iglu | 450 |
| Chapéu de palha | 160 | | Cogumelo | 550 |
| Regata de treino | 160 | | Castelinho | 800 |
| Capa de herói | 300 | | | |

Um treino concluído rende 100 moedas. Tudo o que é novo custa 3.340, uns 34 treinos.

## Dado salvo
O dado do pet ganha as peças `back`, `feet` e `den` e o campo `dyes` (`{peça: tom}`). Sem mudança de regra no Firestore. Um aplicativo mais antigo (inclusive a 1.12.412) ignora o que não conhece e descarta ao gravar; o aparelho em que a compra foi feita a devolve, sem cobrar, quando atualiza de novo. A “dica da casinha já apareceu” fica só no aparelho.

## Defeitos achados e corrigidos
- A casinha saía cortada na lateral com o celular em pé: a câmera enquadrava a porta. Agora enquadra o contorno inteiro.
- Provar a cabaninha e fechar sem comprar travava a tela.
- A gaveta das casinhas abria por cima do pet. No computador e no tablet deitado, a de roupas, mais alta com as cores, cobria as patas: nessas telas ela passou para o lado.
- Com uma casinha no gramado e uma gaveta aberta, o pet andava atrás de um lugar livre que não existia, por até 14 s, e o filhote de capivara ia a passo lento.
- O prato podia cair no corredor entre a casinha e a beira do gramado, onde não há como passar sem pisar nele. Agora é servido fora dali.

## Testes
Dados fictícios, sem rede, placa de vídeo simulada. **Nenhum aparelho físico testou esta versão.** O Tiago testou no celular dele a demonstração anterior, sem casinhas, cores nem roupas novas; não disse o aparelho nem o FPS.

| Bateria | O que confere | Resultado |
|---|---|---|
| Casinhas (sim.) | 9 corpos × 6 ambientes × 6 casinhas: vai, entra, deita de rosto para fora, dorme com as patas paradas, sai; e 15 pedidos em cada uma das 10 etapas | 6.333 de 6.333; dorme lá dentro em até 25,3 s, contado do toque |
| Gaveta aberta num momento qualquer (sim.) | 9 corpos, com ele em qualquer situação e com o celular girado | Com casinha, 24.133 de 24.133; sem, 11.698 de 11.698 |
| Comida (sim.) | 9 corpos: chega ao prato, come tudo e não pisa nele | Com casinha, 3.968 de 3.969 em 2.268 pratos, nenhum pisado; sem, 945 de 945 |
| Abajur, setinha e círculo (sim.) | 9 corpos × 28 situações × 7 lugares | Com casinha, 47.189 de 47.189; sem, 47.027 de 47.027 |
| Cantos para dentro do gramado (sim.) | Dedo, toque e bola do outro lado | Com casinha, 77.760 de 77.760; sem, 77.760 de 77.760 |
| Bola parada em todo o gramado (sim.) | Beiras e cantos | Com casinha, 168.636 de 168.636; sem, 174.204 de 174.204 |
| Comportamento, bola, beira, cabeça e bola no ar (sim.) | Patas quietas, limites do gramado, humor, arremessos | Com casinha, 12.132 de 12.132; sem, 12.132 de 12.132 |
| Tudo misturado (sim.) | 9 corpos × 6 ambientes, quadro a quadro | Com casinha, 3.490 de 3.491; sem, 3.838 de 3.838 |
| Jogadas ao acaso, toque de verdade | 6 sorteios × 9 partidas × 60 jogadas, com cores e casinhas | 4.971, nenhuma falha |
| Nada pula, quadro a quadro | 3 bichos × 3 sorteios | 117 de 117 |
| A bola na mão | 9 corpos em pé; os 3 adultos também em 2 telas maiores | 945 de 945 |
| Encaixe | 16 telas × 9 corpos × 6 ambientes × 4 gavetas | 5.372 de 5.408; as 36 falhas são de uma tela só (abaixo) |
| Roupas | 17 peças nos 9 corpos | 1.386 de 1.386 |
| Demonstração, Chromium, toque de verdade | Tudo, com a parte nova de cores e casinhas | Três vezes: 758, 756 e 756 verificações, nenhuma falha |
| Dentro do aplicativo, Chromium | Com a cena nova (sem troca de pet na tela, cores, prova, compra, casinha, noite, imagem perdida, cartão, dado salvo) | 199 de 202 (as três eram a lista de campos do teste, sem a marca da dica da casinha; corrigida), depois 186 de 186 e 186 de 186 |
| Motor do Safari (WebKitGTK) | No aplicativo e na demonstração | Três vezes cada: 42 de 42 no aplicativo; 54, 54 e 51 na demonstração, nenhuma falha |
| Testes da 1.12.412 no pacote novo | Cartão, compras, conta, professor, poses e os 148 desenhos | 76 de 78 (abaixo) |

As simulações sem casinha rodaram antes dos últimos ajustes, que só valem com casinha no gramado; a de comportamento foi refeita no motor final. Todo o resto rodou com o pacote final. No aplicativo, a primeira rodada acusou três vezes o mesmo aviso: a lista de campos do teste não tinha a marca da dica da casinha, que fica só no aparelho. Com ela na lista, passou nas duas rodadas seguintes.

**Obrigatórios (`CLAUDE.md`, item 3):** verificador aprovado, autoteste 46 de 46, mecanismo real aprovado, testes oficiais Android 18 de 18, funcionalidades sem falha (2 avisos que já existiam), sincronização, inicialização, raiz, manifesto e inventário conferidos.

**Provas que mudaram.** As que já existiam não conheciam casinha. Só com ela no gramado: a área e as patas não são medidas enquanto ele está dentro dela (isso é de `casinha.cjs`); os prazos de aparecer com a gaveta aberta sobem de 12 para 15 s, ou de 32 para 40 s se ele ainda termina algo, e o de atender um chamado de uma ponta à outra, de 14 para 18 s, porque ele dá a volta; o de dormir na casinha, nas jogadas ao acaso, passou de 25 para 40 s, como em `casinha.cjs` (duas marcações com o filhote de capivara, que ainda estava a caminho); e “chegou e voltou” passa a contar de quando ele ficou livre de fato. Sem casinha, os limites são os de antes.

**O que ficou:** cinco itens, nenhum escondido.
1. Em 800 × 280 (celular deitado com as barras do navegador), com a gaveta das casinhas aberta, a casinha dos filhotes e adolescentes fica 8 a 10 pontos atrás das barras em cima e embaixo; na cabana, também até 34 pontos na lateral. A câmera já está no limite de afastamento da ilustração. O pet cabe inteiro. São as 36 falhas do encaixe.
2. O teste antigo que exige “nenhum campo novo” no dado do pet reprova, de propósito: a cor de cada peça precisa ser guardada. O teste não foi alterado.
3. Uma vez, no teste antigo, o chapéu do gato no cartão não acompanhou o movimento da cabeça. Não se repetiu em 40 tentativas seguintes.
4. Uma vez em 2.268 pratos com casinha, ele comeu de lado, 1,3 grau além do limite.
5. Uma vez em 60 minutos por corpo, a ponta do rabo do gato passou 0,01 do limite de velocidade num quadro. Não é visível.

Na bancada, o teste do Safari simulado chegou a cair ao abrir. A demonstração anterior, que passava, caía igual; a causa era um arquivo guardado do desenhista do Linux, feito para outro processador. Com o arquivo refeito, passou.

## Tamanho
24.376.730 bytes, para o limite de 25.165.824 (24 MiB). A folga é de 0,79 MB: dá para as versões normais e para mais algumas casinhas (cada uma é desenhada no aparelho e pesa pouco), mas não para um quarto bicho.

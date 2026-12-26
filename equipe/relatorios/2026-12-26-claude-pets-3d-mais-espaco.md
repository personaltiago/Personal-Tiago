# Pet 3D: casinha no canto e mais espaço (26/12/2026, Claude)

![Os seis ambientes com a casinha no canto, na abertura da câmera em que o jogo começa](2026-12-26-claude-pets-3d-mais-espaco.webp)

Pacote `AgendaPersonal-1.12.413-Pet-3D-Para-Revisar.agenda.json`, SHA-256 `5d6f48428a50e52b56342921f3d572ecd91baad4b4780779b4a3895fa92b002d`, 24.523.118 bytes (limite 25.165.824; folga de 0,64 MB). Rascunho: não mesclado, não assinado, não instalado.

## O que o Tiago pediu e o que mudou
| Pedido | O que mudou |
|---|---|
| “consegue dar zoom pra ficar mais perto, mas não consegue ficar um pouco mais longe” | Em pé, a cena abre a 80% (era 100%) e dois dedos a levam a 70%. A ilustração ganhou gramado embaixo; de longe, o céu se estica um pouco em cima. |
| “encaixar a casinha […] num canto que fica fora da movimentação” | Nos seis ambientes ela fica no fundo, atrás da linha em que o gramado acaba. O pet nunca passa por trás nem dá a volta nela. |
| “quando eu trocar essa casinha tinha que mudar essa casinha não adicionar outra” | No Quintal, a comprada entra no lugar exato da pintada, com as hortênsias na frente. Guardada, a pintada volta. |
| “nunca interação da casinha é dar o click” | Ele só entra com o toque. Antes, às vezes entrava por conta própria. |

**Espaço para andar com casinha** (capivara adulta, celular em pé, unidades do jogo): Quintal 62 → 166, Bambuzal 57 → 154, Floresta 72 → 131, Lago 51 → 134, Cabana 34 → 126, Luar 50 → 109. Parte do ganho vem da câmera, e vale também sem casinha.

**A ilustração:** o arquivo de cada ambiente não mudou. De perto, até 93,5% da altura, o desenho é igual ao original (diferença máxima de 2 em 255); dali para baixo ele se emenda com o gramado novo.

## Defeitos corrigidos no caminho
- Celular deitado, no Quintal: a gaveta tampava a casinha à venda. Agora abre do lado oposto.
- Ao arrastar comida, a gaveta cobria parte do gramado novo e a comida solta ali não era servida.
- A câmera dava um tranco de 4,64% da tela num quadro (limite 4,6%) ao fechar a gaveta em 360 × 640.
- No gramado novo do Quintal, as mesmas flores se repetiam.

## Testes simulados
Dados fictícios, placa de vídeo simulada. **Nenhum aparelho físico.** As simulações sem tela usam o cérebro e as medidas do pet (`alma.js`, `lugar.js`), iguais aos do pacote final.

| Prova | Resultado |
|---|---|
| Casinha: 9 corpos × 6 ambientes, 15 pedidos em cada uma das 10 etapas; fora do gramado; nunca entra sozinho | 7.263 de 7.263 |
| Gaveta aberta num momento qualquer | Com casinha 8.883 de 8.883; sem, 8.888 de 8.888 |
| Abajur, setinha e círculo | 47.077 de 47.077; 47.027 de 47.027 |
| Cantos para dentro do gramado | 77.760 de 77.760 nas duas |
| Bola parada em todo o gramado | 174.560 de 174.560; 174.204 de 174.204 |
| Tudo misturado, quadro a quadro | 3.889 de 3.889; 3.838 de 3.838 |
| Comportamento, comida, bola, beira, cabeça e bola no ar | 13.077 de 13.077 nas duas |
| Nada pula, quadro a quadro (3 bichos × 3 sorteios) | 117 de 117 |
| A bola na mão | 945 de 945 |
| Encaixe em 16 telas | 5.399 de 5.408 (item 1) |
| Roupas | 1.386 de 1.386 |
| Demonstração, três vezes | 753 de 753; 750 de 752 (item 2); 755 de 755 |
| Dentro do aplicativo, três vezes | 202 de 202; 186 de 186; 186 de 186 |
| Motor do Safari, três vezes | Aplicativo 42 de 42 nas três; demonstração 54, 54 e 51, sem falha |
| Jogadas ao acaso, 6 sorteios | 4.970 de 4.971 (item 3) |
| Testes da 1.12.412 no pacote novo | Uma reprovação esperada (item 4) |

Obrigatórios do `CLAUDE.md`: verificador, autoteste 46 de 46, mecanismo real, oficiais Android 18 de 18, funcionalidades (0 falhas, 2 avisos que já existiam), sincronização, inicialização, raiz, manifesto e inventário, todos aprovados.

## O que ficou
1. Em 800 × 280 (celular baixo, deitado, com as barras do navegador), a casinha do Quintal na loja fica 18 a 20 pontos coberta em cima e embaixo. São as 9 falhas do encaixe; antes eram 36.
2. Uma vez em nove, o toque da prova no gramado não chamou o gato. Provável causa: a câmera ainda andava e o dedo caiu na casinha pintada. Três repetições passaram.
3. Uma vez, em 740 × 304, o lobo dormia com o abajur aceso atrás da gaveta das casinhas. É a regra do jogo: com o abajur aceso, abrir essa gaveta não o acorda.
4. O teste antigo exige “nenhum campo novo” no dado do pet; a cor das peças precisa ser guardada. A cena do carinho estourou o prazo com a máquina cheia e, sozinha, passou nas três vezes.
5. Em rodadas anteriores, duas vezes, a bola solta fora do gramado esbarrou no pet e levou mais de 2 s para voltar (1 em 155 arremessos cada). Não trava, e não se repetiu na rodada final.
6. Com o celular deitado não dá para ir mais longe: a largura da ilustração já é o limite.

## Provas que mudaram
- Voltaram aos prazos de antes das casinhas, mais rígidos: gaveta, comida, chamados, cantos, comportamento e mistura.
- “Fora da ilustração” passou a contar o gramado a mais. A comparação com a ilustração original vale até a emenda, com a mesma tolerância.
- `casinha.cjs`: o filhote de capivara, o mais lento, ganhou 6 s em dois pedidos feitos bem na hora em que ele entra. Entraram as conferências de canto, de troca no Quintal e de não entrar sozinho.
- O toque no gramado não escolhe mais um ponto em cima da casinha.
- `webkit.py`: dormir na casinha passou de 40 s do relógio da máquina para 30 s do relógio do jogo.

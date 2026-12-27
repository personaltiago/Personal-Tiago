# Pet: roupa em todas as poses e óculos da capivara adulta (27/12/2026, Claude)

![As três cenas que o Tiago mandou, com o pacote novo: capivara adulta em pé, lobo preto sentado e capivara adulta sentada](2026-12-27-claude-pet-roupa-nas-poses.webp)

Pacote `AgendaPersonal-1.12.414-Pet-Roupa-Nas-Poses-Para-Revisar.agenda.json`, SHA-256 `21a7d188be90fe1d9dc7e1370c13b29e5ee6559e17829aedbbb321a0dd7ce230`, 24.607.250 bytes (limite 25.165.824; folga de 0,56 MB). Rascunho: não mesclado, não assinado, não instalado.

## O que o Tiago pediu e o que mudou
| Pedido | O que mudou |
|---|---|
| “o óculos não encaixa direito na cara dela” (capivara adulta) | Os dois óculos ganharam uma vista própria para o focinho largo: a lente de cá fica em cima do olho e a de lá, mais estreita, inteira na beira do rosto. Vale nas quatro ilustrações e nas cinco pelagens da adulta. |
| “as outras poses […] não tá ficando com roupinha” | As 17 peças aparecem nas 19 outras poses, em 100 variações de pelagem. |
| “fazer as pose com roupinha” | Vestir não devolve mais o pet à pose original. A frase da loja que dizia isso saiu. |

A faixa da capivara passou a sair de baixo da orelha e a acompanhar a testa, medida em cada desenho; antes ela passava por cima da testa em algumas poses. Junto com óculos, nada da armação aparece acima dela.

## O que não mudou
As ilustrações, a tela de brincar em 3D, preços, moedas, dado salvo, `professor.html`, `avaliacoes.html` e tudo fora do pet. Na pose original, de 384 camadas de roupa comparadas com as da 1.12.413, mudam só as 10 da capivara adulta com óculos.

## Defeitos corrigidos no caminho
- **Lobo nas outras poses:** ao olhar para um ponto, a cabeça girava e o chapéu ficava. Agora o giro é lido do desenho de cada quadro.
- **Roupa refeita no meio do movimento** (raro, existe desde a 1.12.412): se o cartão refazia a roupa enquanto o pet olhava para um ponto, o chapéu ficava parado até o movimento acabar.
- **Laço da orelha** tampava metade do olho da capivara adulta espreguiçando; **faixa do lobo adulto sentado** tampava metade das lentes.

## Testes simulados
Chromium com placa de vídeo simulada e motor do Safari no Linux, dados fictícios, sem rede. **Nenhum aparelho físico.** Todos com o pacote acima.

| Prova | Rodada 1 | Rodada 2 | Rodada 3 |
|---|---|---|---|
| 19 poses vestidas, alinhadas e com a ilustração intacta (`pet-poses-414`, `poses`) | 57 de 57 | 57 de 57 | 57 de 57 |
| Vestir mantém a pose, tirar limpa, painel do professor (`manter,professor`) | 10 de 10 | 10 de 10 | 10 de 10 |
| Chapéu e óculos seguem a cabeça em todos os quadros, mesmo com a roupa refeita no meio (`toque`) | 28 de 28 | 28 de 28 | 28 de 28 |
| Pose original igual à da 1.12.413, menos o óculos da adulta (`igual`) | 3 de 3 | 3 de 3 | 3 de 3 |
| Cartão, contas, versão anterior, carinho e aparelho sem WebGL (`pet-jogavel-412`) | 40 de 40 | 40 de 40 | 40 de 40 |
| Jogo em 3D: pose, roupas, camada e professor (`pet-3d-413`) | 22 de 22 | 22 de 22 | 22 de 22 |
| Motor do Safari: jogo inteiro nos três pets | 42 de 42 | 42 de 42 | 42 de 42 |
| Motor do Safari: cartão vestido em quatro poses | 4 de 4 | 4 de 4 | 4 de 4 |

O restante do jogo em 3D, que não muda nesta versão, rodou uma vez: SUITE.

Obrigatórios do `CLAUDE.md` e do CI: verificador (só os três blocos autorizados mudam), autoteste 46 de 46, mecanismo real 298 verificações, oficiais Android 18 de 18, sincronização 33 de 33, funcionalidades (0 falhas, 2 avisos que já existiam), inicialização do aluno, raiz, manifesto e inventário, todos aprovados.

## O que ficou
1. No instante do carinho e do bravo, o cartão usa outros desenhos do pet, que não têm molde de roupa. Ela some e volta com a pose, em cerca de 2 segundos.
2. O gato tricolor filhote deitado já vem com a orelha de lá cortada na ilustração original. Com chapéu, o corte continua lá.
3. Uma leitura do teste antigo do carinho falhou uma vez, numa rodada com o pacote anterior deste rascunho: o chapéu do gato filhote estava sem giro naquele instante. Mais de 70 repetições não reproduziram, e a causa **não foi provada**. A busca achou o defeito da roupa refeita no meio do movimento, que pode ou não ser a origem. O teste passou a ler todos os quadros.

## Provas que mudaram
- `pet-jogavel-412`, cena `pose`: a regra antiga (vestir volta à pose original) vale até a 1.12.413; da 1.12.414 em diante, exige a roupa na pose e a pose mantida, que é o pedido. Cada pacote responde pela regra dele.
- `pet-jogavel-412`, cena `carinho`: de uma leitura só, 600 ms depois do toque, para todos os quadros do movimento. Ficou mais rígida.
- `pet-3d-413`, cena `camada`: exige que o óculos e a faixa da capivara adulta mudem e que as outras camadas continuem idênticas.
- `pet-3d-webkit.py`: opção `poses`.
- Nova: `pet-poses-414`. Rodada contra o pacote anterior deste rascunho, ela acusa o defeito da roupa refeita no meio do movimento, como deve.

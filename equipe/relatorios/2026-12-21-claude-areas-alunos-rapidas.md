# Volta ao app mais rápida com vários alunos (correção B), 21/12/2026 (Claude)

Passo seguinte ao #341. Nada mesclado, assinado, publicado nem testado no Xiaomi.

## Pedido
- Tiago (21/12): cerca de **10 alunos com ficha**, fichas de **10 treinos com 5 a 7 exercícios**. Depois da medição desse formato e da
  recomendação de não remontar sem necessidade as áreas online dos alunos: “Em faz arrumar”. Lido como autorização para preparar o
  passo em rascunho; mesclagem, assinatura e publicação continuam dependendo da aprovação final dele.

## Causa (o que sobra depois do #341)
Depois de cada `renderAll`, `save` ou `commitWorkoutChange` (a volta ao app inclui), o bloco `<script data-ap-student-area>` chama, 350 ms
depois, `APStudentModel.makeArea` para **todos** os alunos (o que vai para o celular de cada um). Para cada exercício de cada ficha,
`withWorkoutGuidance` e `workoutExerciseVideoUrl` chamam `workoutCatalogItems()`, que recopia os 714 itens do catálogo do app
(`workoutAppCatalogExercise`) e os compara pelo nome (`workoutCatalogSameName`). Com 10 alunos × 70 exercícios: 1.400 cópias do catálogo e
cerca de 2 milhões de comparações a cada volta ao app. O #341 tornou cada comparação barata; o volume continuou.

## A correção
- **Arquivo:** `AgendaPersonal-Professor-Areas-Alunos-Rapidas-Para-Revisar.agenda.json` (`agenda-patch/2`, id
  `professor-areas-alunos-rapidas`, área professor, módulo exercicios), 8.579 bytes, SHA-256
  `fdfcac623ab455177fe9ca3072760d30543aafdc94b45d5a91756c9091ff56d7`. Gerador `tools/areas-alunos-rapidas/gerar.cjs` (fixa a
  referência 1.12.390/496 e o canônico 1.12.390).
- **Bloco:** só `professor.html / ap-workout-timed-series` (sem dono), antes `80985fe1…03c8` → depois `4026e232…98ab`. O código das séries
  por tempo fica intacto no início; o trecho entra no fim. O bloco do envio (`data-ap-student-area`) não tem id `ap-*` e não é tocado.
- **O que faz:** enquanto a área de **um** aluno é montada, `workoutAppCatalogExercise` devolve o mesmo item já montado e
  `workoutCatalogSameName` usa as chaves de nome do item calculadas uma vez. A memória nasce no começo de `makeArea` e é descartada no fim:
  nada fica guardado entre um aluno e outro nem entre um envio e outro. Fora da montagem, as duas funções chamam as originais.
- **Por que é seguro:** a montagem é síncrona (nenhum toque ou gravação muda o estado no meio dela), e nenhuma função desse caminho escreve
  num item do catálogo (`withWorkoutGuidance` devolve uma cópia; os embrulhos de `ap-workout-previous-series` só filtram). O teste prova
  as duas coisas: com os itens congelados, as áreas saem iguais; com a memória mantida de propósito entre envios, o teste reprova.
- **O que não faz:** não grava nada; não muda o que vai para os alunos, dados, alarmes, descansos, cronômetros, notificações nem Firebase.
- **Alternativa descartada por enquanto:** guardar a área pronta de cada aluno e só refazer quando algo dele mudar. Ganharia mais, mas
  depende de uma “impressão” de tudo o que entra na área (cadastro, fichas, catálogo, cobrança que muda com a data, perfil do professor,
  símbolo do feedback); se faltasse uma entrada, um aluno receberia ficha desatualizada. Também não foi feita a troca do `renderAll` no
  desbloqueio sem alterações nem a divisão do envio em pedaços (fatiar o envio pode deixar um aluno com a ficha meio atualizada).

## Medição (Chromium, CPU 4× mais lenta, fichas de 10 treinos × 7 exercícios; correções aplicadas no bloco)
Maior tarefa depois da volta ao app (tela Mais), mediana de 3:

| | 1 aluno com ficha | 10 alunos com ficha |
|---|---|---|
| 1.12.390 | 5,28 s | 53,4 s |
| só #341 | 0,31 s | 2,69 s |
| só B | 1,17 s | 11,95 s |
| **#341 + B** | **0,20 s** | **0,77 s** |

- B sozinha rende pouco: sem o #341, cada comparação de nome ainda normaliza o texto. **Instalar B depois do #341.**
- Iniciar o treino (10 alunos): 2,0 s → 0,61 s (só #341) → 0,59 s (#341 + B). Iniciar é dominado pelo desenho da ficha (3 vezes), que o B
  não toca; o envio que vem 350 ms depois do início passa a custar o mesmo que a volta ao app (0,77 s em vez de 2,7 s).
- Esta máquina é mais lenta que a das medições anteriores (as contagens de chamadas são idênticas): compare só dentro da mesma tabela.
  O tempo no Xiaomi não foi medido.
- O que sobra (perfil): o desenho geral do `renderAll` (consultas ao DOM) e a coleta de memória das cópias do catálogo que ainda são
  feitas por consulta (o embrulho que filtra itens apagados copia a lista). Resultados brutos em
  `equipe/testes/desempenho-treino/resultados/areas/` e, do formato do Tiago, em `resultados/perfil-tiago/`.

## Testes (base 1.12.390/496)
- `equivalencia-areas.cjs` (novo): **137 verificações**. As áreas de 7 alunos fictícios (bi-set, técnica com séries próprias, cardio,
  vídeo próprio, vínculo pelo id e pelo nome, id inexistente, nome vazio, cobrança, ficha oculta e arquivada) idênticas byte a byte, pelo
  envio e por `makeArea` direto, em 10 passos (ajuste e remoção de item, apelido novo, vídeo novo, item do meu catálogo, nome trocado,
  aluno arquivado por mensalidade e treino inativo, perfil do professor, desfazer, mudança sem gravar), com B aplicada e injetada, sobre a
  1.12.390 e sobre a 1.12.390 + #341. Controles: execução repetida idêntica, itens congelados idênticos, memória mantida reprovada.
- `duas-correcoes/rodar.py` (novo, mecanismo Java real): A e B nas duas ordens dão o mesmo `professor.html` (`79671dc2…`); A + B =
  1.12.392/498; reimportar qualquer uma é recusado; desinstalar A deixa só B, desinstalar B deixa só A, desinstalar as duas volta às
  páginas da 1.12.390.
- `equivalencia-treino.cjs --pagina` com A + B aplicadas: 51 verificações (ficha desenhada, orientações, catálogo, chaves, áreas).
- Bateria do CLAUDE.md: ZIP 167 arquivos; `verificar-pacote --modo pr` aprovado (“alterado (autorizado)”); autoteste 45/45; mecanismo
  real aprovado para B e para A; 18/18 oficiais na 1.12.390; funcionalidades aprovadas com os 2 avisos já existentes; raiz 105 arquivos;
  os dois geradores `--conferir`.

## Numeração no aparelho
Sobre a 1.12.390/496: #341 → 1.12.391/497 → B → 1.12.392/498 (ou B primeiro: 391, depois o #341: 392). Cada desinstalação soma mais 1.
Depois de as duas serem assinadas e instaladas, entram em `COMPLEMENTOS` e a próxima versão livre de pacote completo passa a 1.12.393/499;
até lá, nenhum pacote completo deve sair com número que o aparelho já tenha usado, e o próximo tem de conter os dois trechos.

## Instalar e reverter (só depois de aprovada e assinada)
Central de atualizações → importar primeiro a do #341, depois esta. Reverter: desinstalar só esta na Central; a do #341 continua.

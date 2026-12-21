# Desempenho da ficha de treino (testes isolados, 21/12/2026)

Relatório e decisões: [`equipe/relatorios/2026-12-21-claude-travamento-ficha-treino.md`](../../relatorios/2026-12-21-claude-travamento-ficha-treino.md).

Tudo aqui usa o `professor.html` do pacote 1.12.390 da raiz (idêntico ao da 1.12.389), dados fictícios e uma ponte Android falsa. Nada é
gravado no repositório além dos resultados, nenhum `.agenda.json` é criado aqui e nada é assinado.

| Arquivo | Para quê |
|---|---|
| `prototipos/a-chave-de-busca.js` | Correção A: memoriza `workoutSearchKey` (função pura). |
| `correcao-a.cjs` | Monta a correção por área (`ap-cardio-teacher`) **fora do repositório** e a aplica como o `UpdateAreaPatch` (confere antes/depois). |
| `testar-chave-de-busca.cjs` | Teste rápido, sem navegador: chave idêntica em 4.376 entradas, só o bloco do cardio muda, idempotência. |
| `equivalencia-treino.cjs` | Chromium: 9 passos com mudanças nos dados; ficha, orientações, catálogo, chaves e **áreas online de 3 alunos** idênticos. `--correcao` usa a página corrigida; `--pagina <pacote>` usa o professor de outro pacote (ex.: a proposta do #340). |
| `medir-treino.cjs` | Chromium com CPU 4× mais lenta: volta ao app em cada tela, início do treino e intervalo. `--correcao` ou `--trocar <js>`; `--fichas N` dá ficha a N alunos (3 × 10 exercícios, ou `--dias D --exercicios E`); `--correcao-b` aplica também a B; `--janela ms`; `--telas more,treino`. |
| `prototipos/b-catalogo-por-area.js` | Correção B: durante cada `APStudentModel.makeArea`, monta os itens do catálogo e as chaves de nome uma vez só (memória descartada no fim da montagem). |
| `correcao-b.cjs` | Monta a correção B (`ap-workout-timed-series`) fora do repositório, como a `correcao-a.cjs`; o oficial sai de `tools/areas-alunos-rapidas/gerar.cjs`. |
| `equivalencia-areas.cjs` | Chromium: as áreas online de 7 alunos (bi-set, técnica, cardio, vídeo, cobrança, arquivado, inativo) idênticas com e sem B, aplicada e injetada, sobre a 1.12.390 e sobre a 1.12.390 + #341, em 10 passos com mudanças; itens congelados; controle errado reprovado; trecho sem armazenamento, alarmes, cronômetros ou rede. |
| `duas-correcoes/rodar.py` | Mecanismo Java real: A e B nas duas ordens, numeração (1.12.392/498 com as duas), reimportação recusada, desinstalação de cada uma. Precisa do ZIP de `tools/montar-zip-android.py`. |
| `modelo-alarmes/ModeloPreferenciasAlarmes.java` | Modelo do custo das leituras de preferências por sincronização de alarmes (proposta D, só APK). |
| `resultados/rodada-1`, `rodada-2` | Saídas das medições antes e depois (30 e 150 alunos, ficha para um aluno). |
| `prototipos/c-foco-no-treino.js` | Correção C: com a ficha do dia aberta e o treino presencial ativo, a publicação das áreas reaproveita a última área montada (nada novo sobe até o treino acabar). |
| `correcao-c.cjs` | Monta a correção C (`ap-student-archive`) fora do repositório; o oficial sai de `tools/foco-no-treino/gerar.cjs`. `medir-treino.cjs --correcao-c` aplica também a C. |
| `foco-no-treino.cjs` | Chromium: 13 passos (sessão, desbloqueio, mudanças, finalizar, parar, fechar sem finalizar, reabrir), área de cada aluno byte a byte contra a 392 sem C, adiamento só no treino, controle errado reprovado. |
| `tres-correcoes/rodar.py` | Mecanismo Java real: #341, #344 e C nas seis ordens (1.12.393/499), reimportação recusada, desinstalação de cada uma. |
| `resultados/foco` | Volta do desbloqueio na ficha e no treino ativo: 1.12.392 e 1.12.392 + C. |
| `resultados/fichas` | 10 e 30 alunos com ficha: 1.12.390, correção A, proposta do #340 e as duas juntas. |
| `resultados/perfil-tiago` | Fichas do formato do Tiago (10 treinos × 5 e × 7 exercícios), 1, 5 e 10 alunos com ficha, sem e com a A. |
| `resultados/areas` | 10 treinos × 7 exercícios, 1 e 10 alunos com ficha: 1.12.390, só A, só B, A + B (aplicadas). |

Rode da raiz do repositório. Não rode dois testes de Chromium ao mesmo tempo: os números se contaminam.

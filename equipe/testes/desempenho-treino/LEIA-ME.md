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
| `medir-treino.cjs` | Chromium com CPU 4× mais lenta: volta ao app em cada tela, início do treino e intervalo. `--correcao` ou `--trocar <js>`; `--fichas N` dá ficha (3 × 10 exercícios) a N alunos; `--janela ms`; `--telas more,treino`. |
| `modelo-alarmes/ModeloPreferenciasAlarmes.java` | Modelo do custo das leituras de preferências por sincronização de alarmes (proposta D, só APK). |
| `resultados/rodada-1`, `rodada-2` | Saídas das medições antes e depois (30 e 150 alunos, ficha para um aluno). |
| `resultados/fichas` | 10 e 30 alunos com ficha: 1.12.390, correção A, proposta do #340 e as duas juntas. |

Rode da raiz do repositório. Não rode dois testes de Chromium ao mesmo tempo: os números se contaminam.

# Revisão cruzada do PR #340 e a causa maior do travamento — Claude — 21/12/2026

**Base:** `professor.html` da 1.12.390/496 (`a3f8f662…`, idêntico ao da 1.12.389 instalada). **Escopo:** revisão do
[#340](https://github.com/personaltiago/Personal-Tiago/pull/340) (ChatGPT) e da correção A do
[#334](https://github.com/personaltiago/Personal-Tiago/pull/334) (Claude), com testes cruzados. **Nada instalado, assinado, mesclado ou
publicado.** Nenhum APK. Nenhuma mudança em alarmes, descansos, cronômetros, Firebase ou dados.
**Confiança:** alta nos fatos de código e na equivalência; média nos números absolutos (Chromium em computador, CPU 4× mais lenta, ponte e
Firebase simulados); média na ligação entre o que medi e os 2 a 3 s do Xiaomi, que depende de quantos alunos têm ficha na sua agenda.

---

## 1. Resposta direta

1. **O maior custo depois do desbloqueio não é desenhar a ficha. É remontar a área online de todos os alunos.** O bloco
   `<script data-ap-student-area>` embrulha `renderAll`, `save` e `commitWorkoutChange`: 350 ms depois de cada um, `publish()` percorre
   **todos** os alunos e chama `APStudentModel.makeArea` para cada um. Para **cada exercício de cada ficha**, isso chama
   `withWorkoutGuidance` e `workoutExerciseVideoUrl`, e cada chamada remonta o catálogo de 714 exercícios e compara os nomes. O desbloqueio
   chama `renderAll` (por `refreshAgendaState`), então isso roda **em qualquer tela**, inclusive offline (basta a conta do professor aberta).
2. **Esse custo cresce com o número de alunos que têm ficha, não com quantos você atende ao mesmo tempo.** Com 30 alunos cadastrados e
   fichas de 3 treinos × 10 exercícios (CPU 4×):

   | Alunos com ficha | Exercícios em fichas | Maior travamento contínuo, 1.12.390 | Com a correção A |
   |---|---|---|---|
   | 1 (só a ficha aberta, 12 exercícios) | 12 | 0,6 s | 0,1 s |
   | 10 | 282 | **13,8 s** | **0,86 s** |
   | 30 | 882 | **42,7 a 56,3 s** (duas rodadas) | **2,4 s** |

   No celular os números absolutos serão outros; a proporção vale, porque o que sai é trabalho repetido.
3. **Correções de afirmações minhas.**
   - Eu disse que o travamento “não depende de quantos alunos você tem”. **Está errado para esta parte:** desenhar a ficha não depende, mas
     remontar as áreas online depende do número de alunos com ficha. Meu teste anterior só dava ficha a um aluno, e por isso não viu.
   - Eu disse que a página do aluno “não está rodando” quando você usa o professor. **Também está errado:** o professor abre **dentro** da
     página do aluno (`index.html`, bloco `ap-embedded-professor`), que cuida do login e do Firebase (`APaccounts`). Mesmo assim, tirar a parte
     do aluno do pacote não resolveria: o app exige essa página em todo pacote (`UpdateManager`), ela é a porta de entrada do app, e o custo
     está no código do professor.
   - No relatório de 21/12 do #334 chamei esse trabalho de “tarefa periódica do painel”. Não é periódica: é a remontagem 350 ms depois de cada
     desenho geral. Com uma ficha só, ela parecia pequena.
4. **A Mais e a ficha.** O seu teste (primeiro gesto da Mais responde) é compatível: a remontagem começa 350 ms depois do desbloqueio, e na
   ficha o redesenho dos cartões (~0,8 s) vem antes. **Hipótese a testar no Xiaomi:** na Mais, um segundo toque 1 a 2 s depois do desbloqueio
   também demora, se vários alunos tiverem ficha.

---

## 2. Revisão do #340 (ChatGPT)

**O que a proposta faz:** cria, a cada desenho da ficha, uma consulta local (`createWorkoutDayLookup`) com a lista do catálogo montada uma vez
e um índice por nome e apelidos, e a passa como parâmetro a `withWorkoutGuidance` e `workoutExerciseVideoUrl` só nos cartões da ficha.

**Correção lógica: confirmada.**
- O índice é equivalente a `workoutCatalogSameName(ex, item)`, que compara `workoutSearchKey(ex.name)` com a chave do nome e de cada apelido
  do item. A ordem do catálogo é mantida e cada item entra uma vez por chave.
- Os embrulhos `withRemoved` de `ap-workout-previous-series` e `ap-workout-corrections` repassam todos os argumentos (`...args`), então a
  consulta chega à função original, e a primeira leitura acontece dentro deles (inclui os itens retirados da vitrine).
- Rodei os testes do #340 contra a correção A (`mudancas.cjs` com a página corrigida): **17 de 17 estados equivalentes**, controle negativo
  detectado. Rodei o meu teste contra a proposta do #340 (`equivalencia-treino.cjs --pagina`): **aprovado**, 51 verificações, com a ficha, as orientações, o catálogo, as chaves e as áreas online idênticas.

**Limites encontrados:**
1. **Não alcança a remontagem das áreas online.** Ela usa `withWorkoutGuidance` e `helpers.video` sem a consulta. Medido com 10 alunos com
   ficha: 13,8 s sem nada, **14,0 s com o #340**, 0,86 s com A, 0,83 s com as duas.
2. **Com A presente, o #340 não acrescenta ganho mensurável:** ficha 234 → 201 ms e início do treino 572 → 698 ms (dentro do ruído).
3. **Exige pacote completo** com mudança no script principal, fora dos blocos `ap-*` (`#fora-dos-blocos`), e acrescenta um parâmetro a três funções
   que outros blocos embrulham. A correção A cabe numa correção por área e não muda assinatura nenhuma.
4. O cenário de teste do #340 tem o mesmo ponto cego que o meu tinha: 30 alunos, mas ficha só para um.

**Nota da proposta do #340: 7/10.** Correta e bem testada, mas mira a parte menor do custo. **Recomendo não incluí-la na 1.12.391**: o
ganho dela é coberto por A, e ela acrescenta risco (pacote completo, assinaturas alteradas) sem benefício medido.

---

## 3. O que proponho

| # | Mudança | Ganho medido | Entrega | Toca em | Recomendação |
|---|---|---|---|---|---|
| **A** | Memorizar `workoutSearchKey` (já testada no #334) | 10 fichas: 13,8 → 0,86 s; 30 fichas: 42,7–56,3 → 2,4 s; ficha aberta −71% a −81%; início do treino −76% a −82% | Correção por área (`ap-cardio-teacher`) **ou** dentro de um pacote completo 1.12.391, ao lado de `workoutSearchKey` | Só a busca do catálogo | **Fazer** |
| P | Remontar só as áreas online que mudaram (ou não remontar quando o desbloqueio não mudou dados) | Deve eliminar quase todo o restante (2,4 s com 30 fichas); não medido | Pacote completo (`data-ap-student-area` não é bloco `ap-*`) | **Publicação para o Firebase** (protegida) | Só com a sua autorização específica, depois de A no Xiaomi |
| Q | Guardar o catálogo montado entre chamadas | ~1,3 s dos 2,4 s restantes (perfil) | Correção por área | 25 pontos do código usam o catálogo; um item alterado num lugar vazaria para os outros | **Não fazer**: P resolve o mesmo com menos risco |
| L | Consulta local por desenho (#340) | Nenhum além de A | Pacote completo | Script principal | Não incluir |

**Sobre a 1.12.391:** se você preferir um pacote completo a uma correção por área, a 1.12.391/497 pode levar só A, colocada ao lado de
`workoutSearchKey` no script principal (sem acoplamento ao bloco do cardio). O código e os testes são os mesmos. Recomendo a correção por
área: menor, desinstalável sozinha pela Central e já aprovada pelo mecanismo real.

---

## 4. Testes desta revisão

| Teste | Resultado |
|---|---|
| `equivalencia-treino.cjs --correcao`, agora comparando também **a área online de 3 alunos** (o que vai para o celular deles) | **Aprovado**, 52 verificações; duas execuções sem correção idênticas; protótipo errado reprovado |
| `mudancas.cjs` do #340 com a página corrigida por A | **17/17** estados equivalentes; controle negativo detectado |
| `equivalencia-treino.cjs --pagina` com a proposta do #340 | **Aprovado**, 51 verificações |
| `testar-chave-de-busca.cjs` | Aprovado (4.376 entradas) |
| `medir-treino.cjs --fichas 1/10/30` (novo: fichas para vários alunos e janela de 6 s) | Tabelas acima; arquivos em `equipe/testes/desempenho-treino/resultados/fichas/` |
| Perfil de CPU com A e 30 fichas | Restante: montagem do catálogo ~1,25 s, comparações ~0,7 s |

---

## 5. O que preciso de você

1. **Quantos alunos têm ficha montada** na aba Treinos, e mais ou menos quantos exercícios por ficha. Isso diz se A sozinha basta.
2. **No Xiaomi, na Mais:** desbloquear, esperar 1 a 2 s e tocar num botão. Se demorar, confirma a remontagem das áreas.
3. A decisão sobre a entrega de A: correção por área (recomendado) ou dentro de um pacote completo 1.12.391/497.

## 6. Reproduzir

```
node equipe/testes/desempenho-treino/equivalencia-treino.cjs --correcao
node equipe/testes/desempenho-treino/medir-treino.cjs --alunos 30 --fichas 10 --rep 3 --janela 6000 --telas more,treino [--correcao]
```

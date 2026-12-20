# Desempenho ao desbloquear e ao salvar: investigação, medições e bloqueio da correção

**Data:** 18/12/2026 · **Autor:** Claude · **Base:** referência 1.12.388/494 (SHA-256 7b08d724…2c7cc3, impressão e231bc6a…), canônico 1.12.382
**Estado:** investigação e medição concluídas. **Nenhuma correção entregue.** Nada foi mesclado, assinado ou publicado.
**Confiança:** alta nos fatos de código (lidos nos arquivos e nas funções citadas). Média nos números absolutos (Chromium headless em computador, não Xiaomi). Baixa para qualquer ganho em aparelho, que não foi medido.

---

## 1. Resumo para decisão

1. A correção mais promissora foi **medida e validada** em Chromium headless: deixar de redesenhar a lista de alunos quando a tela Alunos não está aberta reduz a parte de retomada no Painel de **~60 ms para ~35 ms com 150 alunos** (−42%). A tela de alunos continua idêntica ao original (20 + 31 instantâneos comparados, sem diferença).
2. **Ela não pode ser entregue como correção por área.** O bloco que a contém (`ap-render-leve`) **não está na lista de permissões do app (`UpdateAreaPatch.RULES`) em nenhuma área**. O mecanismo real (harness Java do próprio app) recusa qualquer correção de área que o altere. Para entregar, é preciso **pacote completo 1.12.389/495** (sem mudança nativa) ou mudança nativa no APK (lista de permissões), que você pediu para apresentar separadamente.
3. **Lacuna no verificador:** `verificar-pacote.cjs` aprovou a correção ("área geral") enquanto o app a recusaria. Um PR assim passaria no CI. Isso precisa ser corrigido antes de qualquer correção nova.
4. Os números que você citou (143 ms → 91 ms, 36%) **não estão em nenhum arquivo do repositório** e não consegui reproduzi-los. Medi outra coisa (seção 4). Não uso esses números como base.
5. O "travamento" de 2 a 3 s **não foi reproduzido em headless**: a retomada inteira leva 20 ms (30 alunos) a 72 ms (150). Se o travamento real no Xiaomi for de 2 a 3 s, a causa provável está fora do JavaScript medido (WebView, bridge nativo ou I/O), e isso só se confirma com medição no aparelho.

**Recomendação:** não instalar nada ainda. Decidir entre (a) pacote completo 1.12.389/495 com esta correção, sob sua autorização, ou (b) primeiro corrigir o verificador. Medir o travamento no aparelho antes de qualquer outra mudança de desempenho.

---

## 2. O que foi verificado antes de mexer

- `git fetch origin`: `main` em `9bf0f2c` (Registro 1.12.388 assinado, #333), igual à API do GitHub.
- Manifesto da `main`: referência `1.12.388/494`, próxima livre `1.12.389/495`, canônico `1.12.382`. Confere com o pedido.
- Pacote de referência: SHA-256 `7b08d724…` confere. `verificar-pacote.cjs --modo pr` aprova a referência. `testar-verificador.cjs`: 45/45 casos.
- `professor.html` (5,2 MB) e os demais HTMLs estão embutidos no pacote; o conteúdo web não fica no APK.

---

## 3. Causas encontradas no código (ordenadas pelo custo medido a 150 alunos)

| # | Onde | O que acontece | Custo medido (150 alunos, headless) |
|---|---|---|---|
| 1 | `professor.html` → `refreshAgendaState()`, ligado ao `visibilitychange` | Ao voltar ao app: `load()` (parse do estado, 0,6 ms), `renderAll()` (**62 ms**), `syncNativeAlarms()`. O `renderAll` redesenha **todas as telas**, mesmo as fechadas, e a lista de alunos (`renderStudents`) é sempre desenhada. | 43–64 ms por retomada |
| 2 | `ap-waitlist` → handler de `visibilitychange` | Redesenha a lista de espera ao voltar, sem checar se mudou. Não faz parte do `renderAll`, então não é redundante lá. | 13–18 ms |
| 3a | `professor.html`, `resumeFinanceCountdown()` → `updateClock()` → `renderDashboard()`, ligado a `focus`, `pageshow` e `visibilitychange` | No Painel, três redesenhos do painel além do `renderAll()`: **4 por retomada** na 1.12.388; 1 na 1.12.389. | ~22 ms cada |
| 3 | `professor.html`, `refresh()` ligado a `focus`, `pageshow` e `visibilitychange` | Três chamadas por retomada, cada uma recalcula `scheduled()` (agenda de dois dias) e reordena a lista. | ~1,5 ms cada |
| 4 | `MainActivity.onResume` + `refreshAgendaState` | `syncNativeAlarms()` roda **duas vezes** a cada retomada (JS e nativo). **Confirmado no código.** Protegido pelo `CLAUDE.md`: não alterado. | não medido (ponte nativa ausente no navegador) |
| 5 | `save()` | Regrava o estado inteiro no `localStorage`, chama `renderAll()` e `syncNativeAlarms()` a cada alteração. **Cresce linearmente com os dados.** | 23 → 54 → 109 ms (30 → 60 → 150) |
| 6 | `setInterval` de 1 s chamando `refresh()` nas telas Alunos e Treinos | Custo baixo: 0,19 ms (30) a 0,56 ms (150) por tick, ou ~0,06% de um núcleo. **A hipótese de que era a causa principal não se sustenta.** | 0,2–0,6 ms por segundo |

**Correção (20/12/2026):** a versão anterior deste parágrafo dizia que o painel só era redesenhado uma vez por retomada. Está errado. Na 1.12.388, `resumeFinanceCountdown()` chama `updateClock()`, que chama `renderDashboard()` quando a tela é o Painel, e ela está ligada a `focus`, `pageshow` e `visibilitychange`. Somada ao `renderAll()` do `refreshAgendaState()`, a retomada no Painel desenha o painel **4 vezes** (medido, 150 alunos, com e sem quadros entre os eventos). A 1.12.389 (PR #336) reduziu para 1. `refresh()` também roda três vezes, mas é barato. O `renderAll()` continua repetido em cada `save()`.

---

## 4. Medições (Chromium headless, desktop, dados fictícios)

Ferramentas no repositório: `equipe/testes/desempenho-retomada/medir-retomada.cjs` (instrumentação externa, sem tocar no código) e `equivalencia-alunos.cjs`.

| Alunos | Retomada sincrona (focus + pageshow + visibilitychange) | Até o próximo quadro | 1 tick de 1 s | `save()` | Estado no localStorage |
|---|---|---|---|---|---|
| 30 | 20,1 ms | 44,2 ms | 0,19 ms | 23,5 ms | 16 KB |
| 60 | 37,1 ms | 96,5 ms | 0,39 ms | 54,3 ms | 31 KB |
| 150 | 71,5 ms | 165,5 ms | 0,56 ms | 108,9 ms | 78 KB |

**Atribuição a 150 alunos (retomada):** `visibilitychange` 43 ms (`refreshAgendaState`) + 18 ms (lista de espera) + ~4 ms (três `refresh`) + ~3 ms (outros).

**Pesos por tela (a 150, standalone):** `renderWorkouts` 79,5 · `renderFinance` 51,6 · `renderStudents` 27,3 · `renderDashboard` 22,4 · `renderToday` 23,3 · `renderWeek` 31,1 · `renderAvailability` 29,0 · `renderMakeup` 10,3.

**Ruído e limites:** 1 execução por ponto, sem repetição estatística. Chromium headless em container: números absolutos não valem para o Xiaomi. Use as proporções e a tendência, não os milissegundos.

---

## 5. Candidato testado (não entregue)

**Mudança:** no mapa do bloco `ap-render-leve`, incluir `renderStudents:['students']`. Assim, `renderStudents` só roda no `renderAll` com a tela Alunos aberta. Ao entrar na tela, `showScreen` já a desenha (linha `if(screen==='students')renderStudents()`).

| Medição (150 alunos, headless) | Original | Candidato |
|---|---|---|
| `refreshAgendaState` com o Painel aberto | 58,6 e 60,2 ms | 35,2 ms |
| `refreshAgendaState` com Hoje aberta | 62,5 e 57,6 ms | 40,2 ms |
| `refreshAgendaState` com Alunos aberta | 39,6 ms | (sem mudança, a tela já desenha) |

**Equivalência:**
- Teste existente (`render-leve-347`, 20 instantâneos de telas, com e sem bloco): **aprovado**.
- Teste novo (`equivalencia-alunos.cjs`, 31 instantâneos de Alunos, presencial, online, arquivados, pagamento pendente, tipo a definir, Painel e Mais, com mudanças feitas fora e dentro da tela Alunos): **aprovado**, estado de dados idêntico.
- **Mutante** (bloqueio na tela errada, `['today']`): **reprovado** pelo mesmo teste (diferença em "alteração com a tela aberta"). O teste discrimina.

**Risco residual:** alteração em um bloco de correção aprovada anteriormente (345/347). Não toca alarmes, sincronização, descanso, sons, financeiro nem dados. Não testado em aparelho.

---

## 6. Por que não foi entregue, e a lacuna do verificador

1. Criei a correção por área `professor-render-leve-alunos` (SHA "antes" `f889545d…`, "depois" `fa41e0c7…`, verificados por SHA-256 do conteúdo interno do bloco, como o app faz).
2. `verificar-pacote.cjs --modo pr`: **aprovado** (com autorização escrita).
3. Mecanismo real (`mecanismo-real.py`, harness Java do app): **reprovado**. Motivo: `A correção contém um componente inválido ou fora da área Professor`.
4. Causa: `UpdateAreaPatch.RULES` não lista `ap-render-leve` em nenhuma área. `allowed()` retorna falso para qualquer área. O verificador Node lê a mesma tabela (`lib.cjs`), mas, quando o componente não pertence à área declarada, trata a correção como "área geral" e aceita. **Esse é o falso positivo.**
5. Desfiz a correção, a autorização e a classificação. A árvore voltou a `9bf0f2c`, igual à `main`.

**Caminhos possíveis:**
- **(a) Pacote completo 1.12.389/495**, montado a partir da referência, sem mudança nativa (CLAUDE.md §2.3). É o único caminho sem APK. Exige autorização sua e a classificação em `CADEIA`.
- **(b) Mudança nativa**: incluir `ap-render-leve` numa área da lista de permissões do APK. Exige novo APK; fica para apresentação separada, como você pediu.

---

## 7. Itens do seu pedido: situação

| Item | Situação |
|---|---|
| 1. Travamento ao desbloquear | Investigado. Causas medidas (seção 3). Travamento de 2–3 s **não reproduzido** em headless. Precisa de medição no Xiaomi. |
| 2. Otimizações | Uma candidata medida (seção 5), não entregue pelo bloqueio da seção 6. Outras documentadas, não implementadas. |
| 3. Conferência de atualizações (5 versões, histórico, arquivos residuais) | **Não feito nesta rodada.** Não inspecionei a tela nem a pasta de atualizações. |
| 4. Preservação | Respeitada: nada de alarmes, sincronização, descanso, sons, login, Firebase, financeiro ou dados foi alterado. |
| 5. Testes 30/60/150 | Feitos em headless: tempo de retomada, tela, `save()`, memória (heap ~11–12 MB, não representativo). **Não feitos:** comparação offline/online, espaço ocupado, tempo de abertura, medição em aparelho. |
| 6. Autorização | Respeitada. Nenhum merge, assinatura, publicação, Firebase, APK ou exclusão. |

---

## 8. Riscos restantes e próximos passos

1. **Corrigir o verificador** (falso positivo da seção 6): a verificação de área deve reprovar componente fora da área declarada. Prioridade alta, porque afeta todo PR futuro.
2. **Alarmes sincronizados duas vezes por retomada** (`onResume` nativo + `refreshAgendaState`). Protegido: só com sua autorização, em apresentação separada.
3. **`save()` cresce com os dados** (23 → 109 ms). Melhoria real exige redesenho incremental, não um ajuste pontual. Tamanho do trabalho: médio a grande.
4. **Lista de espera** redesenha a cada retomada (13–18 ms a 150). Correção própria no bloco `ap-waitlist`; pequeno ganho.
5. **Medir o travamento no Xiaomi** com o APK e a versão 1.12.388, antes de decidir a prioridade. Isso separa o que é JavaScript do que é WebView ou ponte nativa.

**Recomendação técnica para instalação:** nenhuma mudança de desempenho deve ser instalada com base neste relatório. A 1.12.388 segue como referência. A melhoria de lista de alunos só deve ir como pacote completo 1.12.389/495, depois de sua autorização e de um teste no aparelho.

---

## 9. Reprodução

```
node equipe/testes/desempenho-retomada/medir-retomada.cjs <professor.html> 150
node equipe/testes/desempenho-retomada/equivalencia-alunos.cjs <original.html> <candidato.html>
node equipe/testes/regressao/testar-verificador.cjs
```
Os HTMLs saem do pacote da referência (`files['professor.html']`). O candidato é a mudança da seção 5, feita só no mapa do `ap-render-leve`.

---

## 10. Revisão do documento externo e densidade da agenda

**Escopo:** revisão do documento `Agenda Personal — Retorno à tela no Xiaomi` (investigação de 18/12/2026, conteúdo 1.12.388), e medição de 150 alunos com agenda densa. Chromium headless, dados fictícios. Nenhum arquivo do pacote foi alterado.

### 10.1 Afirmações do documento

| Afirmação | Situação |
|---|---|
| `active.json` e `previous.json` no armazenamento interno | **Confere** (`UpdateManager.java:106`) |
| 3 pacotes ≈ 65,6 MB; 5 pacotes ≈ 109,4 MB (21,88 MB cada) | **Confere** (aritmética) |
| Duas chamadas de `syncNativeAlarms` por retomada (nativa + JS) | **Confere** no código. O documento acerta ao dizer que duas chamadas não provam dois alarmes entregues. |
| Painel: 146,15 → 91,35 ms (mediana de 10) com redesenhos bloqueados | **Origem do 143 → 91 citado.** O bloqueio foi feito só durante o teste, no Painel, com CPU 4× mais lenta e 30 alunos com 30 aulas por semana em 3 dias. Não é mudança entregue, e o 36% não é ganho do app. |
| Histórico 3 × 100 registros sem efeito | **Plausível, não testado por mim.** É compatível com a conclusão de que o fator é a agenda, não o histórico. Testado só com 30 alunos. |
| Alunos: 62,75 → 60,80 ms (pouco efeito) | **Consistente** com a análise: a tela de alunos continua desenhando a lista. |
| "Até 100 registros por conta" na Conferência | **Não verificado.** Não encontrei o limite no Java nem no JavaScript lido. |
| Conferência "não contém a versão para reinstalar" | **Não verificado.** |
| Limpeza por quantidade inexistente em correções individuais | **Não verificado.** |
| SHA-256 `6e9b1df2…` do pacote assinado, e `7b08d724…` sem a assinatura | **Não verificado.** Exige baixar o artefato do Actions. A conferência é de integridade por hash, não criptográfica, como o documento diz. |
| Lista de preservação (virada do dia, relógio, treino em andamento, posição da rolagem) | **Correta, e não coberta pelo meu teste de equivalência.** Qualquer mudança no Painel precisa desse teste antes de ser aceita. |
| Compilação de diagnóstico com registro de tempos | Muda o APK: fica para apresentação separada, como o próprio documento sugere. |

**Nota ao documento:** 7/10. Bem estruturado e honesto sobre os limites. Perde pontos pela manchete de 36% baseada em bloqueio de teste, pela ausência de variação da densidade da agenda e por afirmações específicas sem fonte verificável.

### 10.2 Densidade da agenda: 150 alunos

**Leitura adotada:** "150 aula por dia por aluno" foi lido como **1 aula por dia por aluno** (agenda densa: `repeatDays` com os sete dias). O cenário anterior tinha uma aula por aluno, só hoje. Medição com três repetições por configuração, em processos separados, mediana. Script: `equipe/testes/desempenho-retomada/densidade.cjs`.

| Tela | Agenda | `refreshAgendaState` original | com candidato | Ciclo de retomada original | com candidato |
|---|---|---:|---:|---:|---:|
| Painel | uma aula, só hoje | 68,4 ms | 38,2 ms (−44%) | 139,0 ms | 121,3 ms (−13%) |
| Painel | uma aula por dia | 101,6 ms | 76,0 ms (−25%) | 256,6 ms | 218,0 ms (−15%) |
| Hoje | uma aula, só hoje | 60,2 ms | 38,0 ms (−37%) | 90,3 ms | 54,3 ms (−40%) |
| Hoje | uma aula por dia | 77,2 ms | 57,6 ms (−25%) | 127,6 ms | 93,9 ms (−26%) |
| Alunos | uma aula, só hoje | 34,4 ms | 35,9 ms | 50,5 ms | 51,2 ms |
| Alunos | uma aula por dia | 60,8 ms | 50,4 ms | 93,2 ms | 86,6 ms |

**Leitura:**
1. **O ganho se mantém com agenda densa, mas é menor em proporção** (−15% a −26% no ciclo do Painel e de Hoje).
2. **A densidade é o fator maior.** O ciclo do Painel quase dobra (139 → 257 ms) só com a agenda densa, e isso sem nenhuma mudança no código. O custo cresce com o número de ocorrências expandidas por `scheduled()` e por `renderAll()`. Isso não aparecia no relatório até aqui, que variou só o número de alunos.
3. **Alunos:** a diferença em "uma aula por dia" (60,8 → 50,4 ms) está dentro da dispersão das repetições (53–66 e 48–55 ms). Não deve haver ganho nessa tela, e não há.
4. **Limite de leitura:** `aulasNaAgenda` marca 150 nos dois cenários, porque o registro é um por aluno com repetição. O número de ocorrências é que muda (7 por semana no cenário denso).

### 10.3 Ressalvas

- Chromium headless em computador. Os milissegundos não valem para o Xiaomi; as proporções, sim, com a ressalva de não ter sido medido em aparelho.
- Três repetições por configuração. A dispersão do cenário denso no Painel vai de 213 a 229 ms no candidato e de 255 a 264 ms no original (uma execução chegou a 159 ms no `refreshAgendaState`). A conclusão de direção se sustenta; a magnitude exata precisa de mais repetições.
- Não testado: 30 e 60 alunos com agenda densa, e a combinação de agenda densa com histórico grande.

### 10.4 Consequência para as decisões

- O candidato continua válido como melhoria, mas o ganho real no aparelho pode ser menor que o das simulações de agenda leve.
- A redução do custo que depende da densidade (ocorrências expandidas a cada `refresh` e cada `renderAll`) é o próximo alvo a medir. Ele não é coberto pelo candidato.
- Antes de qualquer mudança no Painel, medir no Xiaomi com a agenda real do professor, não com dados sintéticos.

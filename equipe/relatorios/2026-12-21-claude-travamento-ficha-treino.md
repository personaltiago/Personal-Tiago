# Travamento da ficha de treino depois do desbloqueio: alarmes, catálogo e início dos cronômetros

**Data:** 21/12/2026 · **Autor:** Claude · **Pedido:** investigar em conjunto (1) a reprogramação repetitiva dos alarmes, (2) a reconstrução do
catálogo e da ficha no desbloqueio e (3) o processamento e a gravação ao iniciar os cronômetros; separar o que cabe em `.agenda.json` do que
exige APK novo; preparar as correções separadas, com testes comparativos e proteção contra regressões.
**Base:** referência 1.12.390/496 (`eb897904…6d84f`), canônico 1.12.389. O `professor.html` da 389 e o da 390 são idênticos byte a byte
(`a3f8f662…`), então tudo o que segue vale para o que está instalado no Xiaomi.
**Estado:** só investigação, documentação e testes isolados. **Nenhum pacote para distribuir, nenhum APK, nenhuma assinatura, mesclagem ou
publicação.** Nada foi apagado.
**Confiança:** alta nos fatos de código (citados com a função e o arquivo). Alta na equivalência da correção A (testes abaixo). Média nos números
absolutos (Chromium em computador com CPU 4× mais lenta, não o Xiaomi). Baixa para o custo nativo dos alarmes, que não dá para medir fora do aparelho.

> **Atualização (21/12, revisão cruzada com o #340):** o maior custo é a remontagem das áreas online de todos os alunos com ficha, depois de
> cada desbloqueio e em qualquer tela. Com 10 alunos com ficha, 13,8 s → 0,86 s com a correção A; com 30, 42,7–56,3 s → 2,4 s. Os números
> abaixo foram medidos com ficha para um aluno só. Detalhes em
> [`2026-12-21-claude-revisao-cruzada-ficha.md`](2026-12-21-claude-revisao-cruzada-ficha.md).

---

## 1. Resposta direta

1. **A causa principal do travamento da ficha é o catálogo de exercícios, não os alarmes.** Cada cartão de exercício passa por
   `withWorkoutGuidance`, que remonta os 714 exercícios do catálogo do app e normaliza cada nome e apelido (acentos, maiúsculas, espaços).
   Com 12 exercícios na ficha, a volta ao app faz **137.948** normalizações; o início do treino faz **206.922**. Medido: 0,8 a 1,2 s de
   JavaScript contínuo na volta e 2,2 a 3,4 s no início do treino (30 alunos, CPU 4×, duas rodadas).
2. **O seu teste físico confirma isso pela lógica.** A sincronização dos alarmes roda duas vezes a cada volta ao app **em qualquer tela**, a Mais
   inclusive. Se ela fosse a causa, a Mais também travaria. Só a ficha trava, e só a ficha desenha cartões de exercício.
3. **O botão Voltar trava pelo mesmo motivo.** No APK, o Voltar pede à página que trate o toque (`WebBackController.handleBack` →
   `evaluateJavascript`) e **descarta os toques seguintes até a página responder** (`pending`). Enquanto o JavaScript está ocupado redesenhando
   a ficha, a resposta não sai, e o Voltar parece morto. A rolagem trava porque a página está no meio do desenho e do layout dos cartões novos (confiança média neste ponto: a rolagem do
   WebView costuma não depender do JavaScript, mas depende do layout que ele dispara).
4. **A correção A (memorizar a chave de busca) cabe numa atualização `.agenda.json` por área** e foi aprovada pelo mecanismo real do app. Ela
   reduz a volta à ficha de 762–1.202 para 217–223 ms (−71% a −81%) e o início do treino de 2.196–3.352 para 517–600 ms (−76% a −82%) com
   30 alunos, em duas rodadas independentes. A ficha, as orientações e as buscas ficam idênticas (prova na seção 5).
5. **A exclusão dos registros de aviso com mais de 60 dias está retirada.** O ChatGPT reproduziu o reagendamento de mensalidades antigas depois
   dela, e o código confirma o motivo (seção 3.4). Nada que apague esses registros está proposto.

| # | Melhoria | Ganho | Entrega | Toca em | Recomendação |
|---|---|---|---|---|---|
| **A** | Memorizar `workoutSearchKey` (função pura) | −71% a −81% na volta à ficha e −76% a −82% no início do treino (30 alunos); −40% e −55% com 150 | **`.agenda.json`, correção por área** (Exercícios, bloco `ap-cardio-teacher`) | Só busca do catálogo | **Fazer primeiro**, com a sua autorização |
| B | Desenhar a ficha 1 vez, não 3, ao iniciar o treino | Até ~2/3 do que sobra do início do treino depois de A (estimado, não medido) | `.agenda.json`, **pacote completo** (os três desenhos estão no script principal e no de técnicas, fora dos blocos `ap-*`) | Fluxo do cronômetro (protegido) | Adiar: medir no Xiaomi depois de A |
| C | Não sincronizar os alarmes duas vezes na mesma volta | Não mensurável fora do aparelho; a Mais indica que é pequeno | `.agenda.json` (pacote completo) **ou** APK | Lógica de alarmes (protegida) | Não fazer agora |
| D | Ler as preferências dos alarmes **uma vez** por sincronização (hoje: uma por aula e até três por aluno com mensalidade) | Cresce com o tempo de uso. Modelo no computador: 22 ms por sincronização com 1 ano de uso e 50 ms com 2 anos, contra ~1 ms (×2 por volta ao app) | **APK novo** | Java dos alarmes, sem mudar o que é agendado | Incluir no próximo APK, com teste Java |
| E | Não reprogramar alarme que não mudou | Menos chamadas ao sistema | APK novo | Reprogramação | Não fazer: risco de perder alarme depois de “Forçar parada” |
| F | Sincronizar fora da linha da página (assíncrono) | Tira a espera da página | APK novo | Ponte e status de alarmes | Não fazer agora: muda o retorno que a tela de alarmes mostra |
| G | Apagar registros de aviso antigos | Libera preferências | — | Avisos já entregues | **Retirado**: faz mensalidades antigas voltarem |

---

## 2. O que acontece ao voltar para a ficha (código lido)

Ao desbloquear com a ficha aberta, na ordem:

1. `visibilitychange` → `refreshAgendaState()`: relê o estado do `localStorage`, chama `renderAll()` e depois `syncNativeAlarms()`.
2. `renderAll()` redesenha as telas e, com a ficha aberta, chama `renderWorkoutDay()` (`if(workoutDayId)renderWorkoutDay()`): recria os 12
   cartões. Cada cartão chama `withWorkoutGuidance(ex)`.
3. `withWorkoutGuidance` chama `workoutCatalogItems()`, que remonta o catálogo inteiro
   (`WORKOUT_STARTER_EXERCISES.map(workoutAppCatalogExercise)` + catálogo próprio), e compara o exercício com cada item por
   `workoutCatalogSameName`, que chama `workoutSearchKey` no nome e nos apelidos dos dois lados. São cerca de 4,3 mil (exercício vinculado ao catálogo) a 5,7 mil normalizações **por cartão**.
4. `MainActivity.onResume` chama `syncNativeAlarms()` de novo (segunda sincronização).
5. **[Corrigido em 21/12, revisão cruzada]** Não é uma tarefa periódica: 350 ms depois de cada `renderAll`, `save` ou `commitWorkoutChange`,
   o bloco `data-ap-student-area` remonta a área online de **todos** os alunos (`makeArea`), com `withWorkoutGuidance` em cada exercício de
   cada ficha. Aqui só um aluno tinha ficha, por isso eram 12 chamadas. Ela explica as
   “tarefas longas” da Mais e do Painel (≈ 700 ms em 2,5 s) mesmo sem a ficha aberta. Na Mais e no Painel, essas 12 chamadas dão
   24 remontagens e 68.974 normalizações em 2,5 s: os mesmos números que o ChatGPT encontrou.

`workoutSearchKey` é `String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').trim()`:
depende **só** do texto recebido. O mesmo texto sempre dá a mesma chave, o que torna seguro lembrar o resultado.

Só o `professor.html` tem essas funções. O aluno, as avaliações e o cadastro não usam o catálogo assim.

---

## 3. Ponto 1: reprogramação dos alarmes

### 3.1 O que roda e quantas vezes

| Gatilho | Onde | Sincronizações |
|---|---|---|
| Voltar ao app (qualquer tela) | `refreshAgendaState` (página) + `MainActivity.onResume` (APK) | **2** |
| Iniciar o treino | `startWorkoutSession` → `armLessonTimer` + `syncNativeAlarms` | 1 (mais o cronômetro) |
| Qualquer `save()` | `save()` → `renderAll()` + `syncNativeAlarms()` | 1 |
| Entrar em Hoje, Semana ou Ajustes | `showScreen` | 1 |
| Intervalo de uma série | `startWorkoutRest` | **0** (só o descanso) |

Na sincronização, a página monta o pacote de aulas, alunos e mensalidades (24.928 bytes com 30 alunos) e chama `Android.syncLessonAlarms`.
**A chamada é síncrona:** a página fica parada até o Java terminar.

### 3.2 O que o Java faz em cada sincronização (`AlarmScheduler.synchronize`)

- Lê o JSON, grava o retrato da agenda (`saveSnapshot`, `commit()`), cancela planos que mudaram.
- Para **cada aula**: `deliveredDatesForLesson` → `prefs.getAll()` (cópia de **todas** as preferências de alarme).
- Para **cada aluno com mensalidade**: `deliveredDates("payment:…")` de uma a três vezes (vencimento e cada etapa programada) → até três cópias.
- Cancela notificações das ocorrências canceladas ou realizadas de todo o histórico e percorre as notificações ativas.
- Para **cada plano**: `PendingIntent.getBroadcast`, `setAlarmClock` (ou `setExact…`) e `savePlan` (`commit()`).

O ChatGPT está certo: 180 `commit()` não são 180 gravações físicas, porque o Android não grava quando o valor não mudou. Mas há dois custos que
crescem com o uso e não dependem de gravação:

1. **Cópias de preferências.** As chaves `delivered_<aula>|<data>` e `delivered_signature_…` nunca saem. Com 30 alunos e 2 aulas por semana,
   são ~120 chaves novas por semana, ~6.200 por ano. Com até ~120 cópias por sincronização (30 aulas + até 3 por aluno com mensalidade), são
   ~850 mil entradas copiadas por sincronização no fim do primeiro ano e ~1,7 milhão no segundo, vezes 2 por volta ao app.
   Modelo em Java fora do Android ([`ModeloPreferenciasAlarmes.java`](../testes/desempenho-treino/modelo-alarmes/ModeloPreferenciasAlarmes.java)),
   no computador:

   | Uso | Chaves | Hoje, por sincronização | Com D (uma leitura e índice) |
   |---|---|---|---|
   | Instalação nova | 91 | 0,6 ms | 0,03 ms |
   | 6 meses | 3.571 | 8 a 10 ms | 0,6 ms |
   | 1 ano | 7.111 | 22 ms | 0,7 ms |
   | 2 anos | 14.131 | 50 ms | 1,3 ms |

   Num processador de celular, espere várias vezes mais; **confiança baixa no valor absoluto**, alta na tendência
   (cresce em proporção ao tempo de uso, e D a elimina).
2. **Arquivo inteiro regravado.** Todas essas chaves estão num único arquivo de preferências. Quando **qualquer** valor muda (aviso entregue,
   cronômetro iniciado, plano com novo horário), o Android regrava o arquivo inteiro, que cresce com os registros de aviso.

### 3.3 Conclusão do ponto 1

- **Não é a causa do travamento da ficha** (a Mais responde na hora com as mesmas duas sincronizações).
- **É um custo que cresce**, e a correção segura é nativa (D): ler as preferências uma vez por sincronização e montar o índice das datas
  entregues em memória. O que é agendado não muda, só a forma de ler. **Exige APK novo.** Antes, um teste Java comparando os planos gerados.
- A sincronização duplicada (C) pode ser evitada na página, mas é lógica de alarmes: só com autorização separada e depois de medir no aparelho.
  Não preparei essa correção. O `onResume` existe para reprogramar o que o sistema possa ter cancelado, e não vale arriscar sem medida.

### 3.4 Por que não se pode apagar os registros de aviso antigos (G, retirado)

`AlarmScheduler` pergunta a `AlarmStore.deliveredDates("payment:<aluno>")` se o aviso de uma mensalidade (`<vencimento>|due` e os de
antecedência) já foi entregue. Sem o registro, o vencimento antigo parece nunca avisado e volta a ser programado. O mesmo vale para aulas
(`AlarmTimes.next` pula as datas entregues). O ChatGPT reproduziu isso com 61, 90 e 365 dias. Uma limpeza só seria segura com outro
desenho (por exemplo, uma “data até a qual tudo já foi avisado” por aluno e por aula), no APK, com teste próprio. **Não está proposta.**

---

## 4. Ponto 3: o que acontece ao iniciar os cronômetros

`startWorkoutSession()`:

1. `commitWorkoutChange`: grava o estado inteiro no `localStorage` (28,6 KB nos dados de teste) e redesenha treinos, a ficha
   (`renderWorkoutDay` nº 1), o histórico de treinos e o histórico.
2. `armLessonTimer` → `Android.startLessonTimer` → `schedule` → `savePlan` com `commit()`: **plano novo, então o arquivo inteiro de
   preferências é regravado** (item 3.2.2).
3. `syncNativeAlarms()`: uma sincronização completa.
4. `renderToday`, `renderWeek`, `renderWorkoutDay(true)` (nº 2) e as etiquetas.
5. O script de técnicas (`<script data-agenda-techniques>`, fora dos blocos `ap-*`) embrulha `startWorkoutSession` e chama
   `renderWorkoutDay(true)` de novo (nº 3). Rastreado pela pilha de chamadas. A cadeia completa de embrulhos, de fora para dentro:
   `ap-treino-dupla` → `ap-workout-instructions` → `agenda-drag-reorder-js` → técnicas → bisets → função original.

Resultado medido: **3 desenhos da ficha, 72 remontagens do catálogo, 206.922 normalizações**, 2 gravações no `localStorage`, 1 sincronização
e 1 cronômetro. O intervalo de uma série custa 43 a 108 ms, sem sincronização (o ChatGPT está certo: o descanso não chama a sincronização geral).

Com a correção A, o início do treino cai para 0,5 a 0,6 s (30 alunos). O que sobra é o desenho triplo, a sincronização e a gravação. Reduzir o
desenho triplo (B) mexe no fluxo do cronômetro, que é protegido, e só se justifica se o Xiaomi ainda travar depois de A.

---

## 5. Ponto 2: a correção A

### 5.1 O que ela faz

Acrescenta ao fim do bloco `ap-cardio-teacher` (área Exercícios do professor) o conteúdo de
[`prototipos/a-chave-de-busca.js`](../testes/desempenho-treino/prototipos/a-chave-de-busca.js): troca `window.workoutSearchKey` por uma
versão que lembra a chave de cada texto já visto (até 20.000 textos, depois recomeça). Todas as chamadas, do script principal e dos blocos
posteriores, passam a usar a versão memorizada, porque chamam a função pelo nome global.

- Não grava nada (nem `localStorage`, nem ponte nativa), não muda dados, alarmes, descansos, cronômetros nem notificações.
- O número de **chamadas** continua igual (os contadores mostram isso); o que cai é o custo de cada chamada repetida.
- O código do cardio fica byte a byte igual no início do bloco.

| Campo | Valor |
|---|---|
| Formato | `agenda-patch/2`, área `professor`, módulo `exercicios`, id `professor-ficha-busca-rapida` |
| Bloco | `professor.html / ap-cardio-teacher` |
| SHA-256 antes | `9f732c18c892a0e2cae6ff0937912ff0b843ee9143f75640e59449150a379ccc` |
| SHA-256 depois | `d6493a7849d15ffdefc956c15628e8e49d684dedfc8e43074d680afd5e28ea3d` |
| `professor.html` corrigido | `dbf1b22577bf3b6b4487fa21d83037b18985d3ca46dc87548a4bf78aae09d9ef` |

O arquivo da correção **não está no repositório** (para não entrar no fluxo de assinatura). Ele é gerado, fora da pasta do repositório, por
`node equipe/testes/desempenho-treino/correcao-a.cjs --saida <caminho>`.

### 5.2 Por que esse bloco

| Bloco da área Exercícios | Dono | Resultado |
|---|---|---|
| `ap-workout-instructions` (onde a busca seria natural) | 01-Catalogo-Unificado (protegida) | **Recusado pelo mecanismo real**: a 01 passaria a conflito |
| `ap-workout-corrections` | 03-Corrigir-Duplicatas (protegida) | Não tentado pelo mesmo motivo |
| `ap-workout-previous-series`, `ap-workout-export`, `ap-workout-export-model`, `ap-treino-texto` | Correções existentes | Não tentados |
| `ap-workout-timed-series` | Nenhuma correção | Evitado: séries por tempo ficam ao lado dos cronômetros |
| **`ap-cardio-teacher`** | **Nenhuma correção** | **Aprovado pelo mecanismo real** (125 verificações) |

O app só troca blocos que já existem (`UpdateAreaPatch` não cria bloco novo), então não há bloco “limpo” disponível por área.

**Consequência a lembrar:** quem mudar o `ap-cardio-teacher` num pacote completo futuro precisa manter o trecho no fim do bloco. Se esquecer, o
mecanismo real acusa (a correção passaria a conflito), e o CI reprova. A alternativa sem esse acoplamento é um pacote completo 1.12.391/497 com
a memorização ao lado de `workoutSearchKey` no script principal: 22 MB, uma versão nova e sem desinstalação individual. **Recomendo a correção
por área**: menor, reversível sozinha pela Central e já protegida pelo mecanismo real.

### 5.3 Testes

| Teste | O que prova | Resultado |
|---|---|---|
| `testar-chave-de-busca.cjs` (sem navegador, 0,5 s) | A chave memorizada é idêntica à original em **4.376 entradas** (1.551 textos do catálogo da página, casos-limite, 3.000 textos aleatórios fixos), na 1ª chamada, na repetição e depois de a memória encher; só o bloco do cardio muda e o cardio fica intacto; aplicada duas vezes, é recusada; o trecho não cita armazenamento, alarmes, descanso, cronômetro nem ponte | **Aprovado**. Controle: protótipo com a chave alterada → **reprovado** (3 falhas) |
| `equivalencia-treino.cjs` (Chromium, página real) | 9 passos: ficha aberta, volta ao app, ajuste no catálogo + `save()`, exercício renomeado no mesmo instante, vínculo ao catálogo + item novo em “meu catálogo”, treino iniciado, volta com o treino rodando, intervalo da série, ajuste desfeito. Compara o HTML da ficha, as orientações, a lista do catálogo e as chaves | **Aprovado** 3 vezes com o protótipo injetado (41/41) e com a **correção aplicada à página** (`--correcao`): idêntico; memória ativa só no “depois”. Controles: duas execuções sem correção idênticas (ruído zero) e protótipo errado reprovado |
| `mecanismo-real.py --candidato` | O código Java do app aceita a correção sem perder nenhuma correção instalada | **Aprovado**, 125 verificações |
| `verificar-pacote.cjs --modo pr` | Regras do repositório para a correção | Reprovado **só por falta de autorização** (correto: você ainda não autorizou). Com um rascunho de autorização fora do repositório: **aprovado**, “alterado (autorizado)”, aplicável à referência 1.12.390 |
| `testar-verificador.cjs`, `verificar_funcionalidades.py`, `conferir-raiz.cjs` | O repositório continua íntegro | 45/45; aprovado com os 2 avisos que já existiam; 103 arquivos da raiz classificados |
| `medir-treino.cjs --correcao` | Antes e depois, com a página corrigida servida como o app faria | Seção 6 |

---

## 6. Medições (Chromium em computador, CPU 4× mais lenta, dados fictícios, mediana de 5 voltas ao app)

“Síncrono” = JavaScript contínuo ao voltar ao app (inclui as duas sincronizações, com ponte falsa instantânea). “Tarefas longas” = soma das
tarefas acima de 50 ms nos 2,5 s seguintes. O início do treino e o intervalo são uma medida por rodada.

**Primeira rodada, 30 alunos**

| Tela ao voltar | Síncrono antes → depois | Tarefas longas antes → depois | Iniciar treino | Intervalo da série |
|---|---|---|---|---|
| Mais | 101 → 93 ms | 703 → 121 ms | — | — |
| Painel | 89 → 103 ms | 662 → 117 ms | — | — |
| **Ficha aberta** | **1.202 → 223 ms** | **2.528 → 615 ms** | **3.352 → 600 ms** | 78 → 50 ms |
| Ficha com exercícios vinculados ao catálogo | 658 → 228 ms | 1.425 → 434 ms | 1.774 → 516 ms | 43 → 48 ms |
| Treino em andamento | 773 → 213 ms | 1.641 → 445 ms | — | — |

**Primeira rodada, 150 alunos**

| Tela ao voltar | Síncrono antes → depois | Tarefas longas antes → depois | Iniciar treino | Intervalo da série |
|---|---|---|---|---|
| Mais | 386 → 409 ms | 1.056 → 498 ms | — | — |
| Painel | 391 → 434 ms | 1.084 → 489 ms | — | — |
| **Ficha aberta** | **1.308 → 767 ms** | **2.543 → 1.404 ms** | **2.855 → 1.179 ms** | 108 → 65 ms |
| Ficha vinculada | 1.180 → 760 ms | 2.348 → 1.450 ms | 2.425 → 1.222 ms | 109 → 58 ms |
| Treino em andamento | 1.292 → 791 ms | 2.463 → 1.519 ms | — | — |

**Segunda rodada** (ordem invertida: primeiro com a correção, depois sem), para ver a repetibilidade:

| Cenário | 30 alunos antes → depois | 150 alunos antes → depois |
|---|---|---|
| Mais, síncrono | 103 → 111 ms | 409 → 400 ms |
| Ficha aberta, síncrono | 762 → 217 ms | 1.302 → 783 ms |
| Ficha aberta, tarefas longas | 1.522 → 405 ms | 2.531 → 1.584 ms |
| Ficha vinculada, síncrono | 635 → 206 ms | 1.183 → 778 ms |
| Treino em andamento, síncrono | 763 → 206 ms | 1.325 → 771 ms |
| Iniciar treino | 2.196 → 517 ms | 2.864 → 1.288 ms |

O “antes” varia entre rodadas (1.202 e 762 ms na ficha com 30 alunos); o “depois” fica estável (223 e 217 ms). A redução vale nas duas.

Leitura:

- A parte da ficha (ficha menos Mais) cai de ~660–1.100 para ~110–130 ms com 30 alunos e de ~890–920 para ~360–380 ms com 150.
- Com 150 alunos sobram ~400 ms comuns a todas as telas (`renderAll` com listas grandes e a montagem do pacote dos alarmes). Isso não é o catálogo e não é o que o seu teste
  mostra na Mais; fica como observação, sem correção proposta agora.
- As variações de ±15 ms na Mais e no Painel são ruído: a diferença muda de sinal entre as rodadas.
- Os números absolutos não valem para o Xiaomi. A proporção vale: o que sai é trabalho repetido, idêntico em qualquer aparelho.

---

## 7. O que muda para você e como testar no Xiaomi (quando autorizar)

1. Autorizar a correção A por escrito. Ela vira `AgendaPersonal-Professor-Ficha-Busca-Rapida-Para-Assinar.agenda.json` na raiz, com
   `alteracoes-autorizadas/professor-ficha-busca-rapida.json`, classificação em `CORRECOES` e os testes da seção 5 no PR.
2. Depois da assinatura: Mais → Atualizações → Importar atualização. A Central mostra a correção da área Exercícios. Desinstalar: na mesma
   Central, só essa correção.
3. Testar: abrir uma ficha com 10 ou mais exercícios, bloquear, esperar 10 s, desbloquear, rolar e apertar Voltar. Repetir com o treino
   iniciado. Comparar com a versão sem a correção.
4. Se ainda travar perceptivelmente, o próximo passo é medir no aparelho (B, C e D), não aplicar mais mudanças às cegas.

## 8. O que não foi feito (fora da autorização desta etapa)

Nenhum APK, assinatura, mesclagem, publicação ou alteração no Firebase. Nenhum arquivo `.agenda.json` novo no repositório. Nenhuma mudança em
alarmes, descansos, cronômetros, notificações, históricos ou dados. Nenhum registro de aviso apagado.

## 9. Reproduzir

```
node equipe/testes/desempenho-treino/testar-chave-de-busca.cjs
node equipe/testes/desempenho-treino/equivalencia-treino.cjs            # protótipo injetado
node equipe/testes/desempenho-treino/equivalencia-treino.cjs --correcao # correção aplicada à página
node equipe/testes/desempenho-treino/correcao-a.cjs --saida /tmp/Ficha-Busca-Rapida-TESTE.agenda.json
python3 -I equipe/testes/regressao/mecanismo-real.py --candidato /tmp/Ficha-Busca-Rapida-TESTE.agenda.json
node equipe/testes/desempenho-treino/medir-treino.cjs --alunos 30 --rep 5 [--correcao]
javac -d /tmp equipe/testes/desempenho-treino/modelo-alarmes/ModeloPreferenciasAlarmes.java && java -cp /tmp ModeloPreferenciasAlarmes
```

Resultados brutos: `equipe/testes/desempenho-treino/resultados/rodada-1` e `rodada-2`. Uma primeira rodada feita enquanto outro teste usava a
mesma máquina foi descartada (números contaminados).

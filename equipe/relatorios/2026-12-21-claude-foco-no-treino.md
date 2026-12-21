# Foco no treino presencial (correção C) — 21/12/2026 (Claude)

## Pedido
Depois de instalar as correções do #341 e do #344 (Xiaomi em 1.12.392/498, por captura de tela), o Tiago ainda sente uma travada
pequena **só** ao voltar do bloqueio com o treino presencial do aluno aberto. Na lista de alunos não trava. A lógica pedida por ele:
"quando eu entrar no treino do aluno [...] se manter focado só ali no treino dele [...] finalizou o treino do aluno presencial aí
beleza ele pode carregar as outras coisas". Autorizações: investigação e testes isolados ("pode fazer [...] faça todos os testes que
precisar"); depois "Pode fazer a correção C em rascunho". Sem mesclar, assinar ou publicar.

## O que o código faz hoje (lido na 1.12.390 + #341 + #344)
- **Professor → alunos (ficha):** `<script data-ap-student-area>`. `publish()` roda 350 ms depois de cada `renderAll`, `save` e
  `commitWorkoutChange` (a volta do desbloqueio chama `refreshAgendaState` → `renderAll`). Para **cada** aluno: `APStudentModel.makeArea`
  e `APaccounts.stage(area)`. O `stage` (bloco `ap-student-accounts` do `index.html`) põe a área na fila e grava em
  `usuarios/{uid}/treinos/atual` no Firestore; área igual à última não sobe de novo, mas chama a fila (nova tentativa de envio pendente).
  **É assim que o aluno online recebe a ficha** — automático, não manual.
- **Aluno → professor (treino finalizado):** o celular do aluno (`ap-progress-sync-source`, modo aluno) envia `POST /api/student-workout`
  → `usuarios/{uid}/sessoes/{sha256}`, com novas tentativas ao voltar ao app, ao reconectar e a cada 60 s. O professor lê com
  `/api/student-workouts` ao abrir a Evolução do aluno. Não passa por `publish()`; a correção C não toca nesse caminho.

## Medição (Chromium, CPU 4× mais lenta, 15 alunos, 10 com ficha de 10 treinos × 7 exercícios; `medir-treino.cjs`)
| Volta do desbloqueio | 1.12.392 | 392 + C |
|---|---|---|
| Treino presencial ativo: maior tarefa | 969 ms | **329 ms** |
| Treino presencial ativo: tarefas longas na janela | 2 041 ms | 1 079 ms |
| Ficha aberta sem treino ativo: maior tarefa | 836 ms | 765 ms (sem mudança: C não atua) |

Perfil de CPU (392, treino ativo): `publish → makeArea` ≈ 500–730 ms (a maior parte em `workoutExerciseVideoUrl` e
`workoutCatalogItems`); `refreshAgendaState` ≈ 160–300 ms. Com C, `makeArea` cai para ~1 ms nesse caso. O que sobra (~330 ms) é o
`renderAll` de todas as telas e `syncNativeAlarms` (alarmes: área protegida, não mexida) e varreduras periódicas da tela do treino.
**Xiaomi não medido**: a proporção é confiável; o valor no aparelho, não.

## A correção (`professor-foco-no-treino`, só `professor.html / ap-student-archive`, trecho no fim)
Embrulha `APStudentModel.makeArea` por fora de todos os outros embrulhos (instala no `DOMContentLoaded`, porque o último embrulho,
`ap-feedback-symbol`, vem depois do bloco). Com a ficha do dia aberta (`#workoutDayDialog.open`) **e** a execução ativa
(`workoutRunning`), devolve a última área que montou para aquele aluno **com o mesmo objeto de ajudantes** (o da publicação é criado
uma vez); fora disso, monta de novo e guarda. Memória em `WeakMap` por objeto de ajudantes: chamadores com ajudantes novos a cada
chamada (relógio, "tentar de novo" do acompanhamento) nunca recebem área guardada. Não grava, não agenda, não usa rede nem a ponte
Android; o `stage` continua sendo chamado o mesmo número de vezes (a nova tentativa de envios pendentes continua igual).

### O que muda para o Tiago
- Durante o treino presencial (ficha do dia aberta, execução ativa), **nada novo sobe** para os alunos online.
- Ao **finalizar** ou **parar** o treino, ou ao **reabrir** o app, a próxima atualização monta tudo de novo e envia.
- Se fechar a ficha **sem** finalizar, o que ficou pendente sobe no próximo desbloqueio ou alteração.
- Mudanças afetadas na prática: a ficha do próprio aluno presencial (ex.: carga) e mudanças vindas de outro aparelho do professor.
  As avaliações que o `index.html` anexa a cada envio continuam atuais (o anexo é feito na hora do `stage`).

## Alternativas consideradas
- **Guardar área por "impressão digital" dos dados de cada aluno:** rejeitado (entradas escondidas: data, catálogo, símbolo do
  feedback, perfil do professor; risco de ficha velha em silêncio).
- **Outro app no mesmo telefone:** mesmo processador, mais complexidade, APK novo. Não recomendado.
- **Servidor (Cloud Functions) montando as áreas a partir da agenda já sincronizada:** tira o custo do telefone em todas as telas,
  mas duplica a lógica da ficha, mexe em Firebase (área protegida) e exige o plano Blaze. Direção de longo prazo, se o número de alunos
  crescer.

## Testes
- `equipe/testes/desempenho-treino/foco-no-treino.cjs` (Chromium): **42/42**. 13 passos; ficha de cada aluno comparada byte a byte;
  controles: duas execuções sem C idênticas; C sobre a 390 pura; com #342; versão errada de propósito (reaproveita sempre) **reprovada**.
- `equipe/testes/desempenho-treino/tres-correcoes/rodar.py` (UpdateAreaPatch real): **aprovado** — A+B+C = 1.12.393/499, seis ordens
  iguais, reimportação recusada, desinstalar C volta exatamente à 1.12.392 de hoje, desinstalar as três volta à 390.
- CLAUDE.md §3: ZIP 167 arquivos; `verificar-pacote --modo pr` aprovado; `testar-verificador` 45/45; `mecanismo-real --candidato`
  129 verificações; testes oficiais Android 18/18; `verificar_funcionalidades` aprovado (2 avisos antigos); `conferir-raiz` 107/107;
  `conferir-antes-de-assinar.sh` aprovado.

## Instalar e reverter (depois de aprovada e assinada)
Central de atualizações → importar o arquivo assinado. Xiaomi: 1.12.392/498 → **1.12.393/499**. Reverter: desinstalar só esta correção
(o aparelho volta às páginas da 1.12.392). Depois de instalada, entra em COMPLEMENTOS; o próximo pacote completo precisa manter o trecho.

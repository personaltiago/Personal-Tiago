# Cardio: o tempo vira meta (1.12.370) — Claude — 16/12/2026

**Branch / versão:** `claude/gallant-wright-hsj4jm` · pacote completo **1.12.370 / 476** · `AgendaPersonal-1.12.370-Cardio-Meta-Para-Revisar.agenda.json`
(SHA-256 `8897ef2abf856483b65b0d87cd3fea64332888c9dbe2141b65f2bc705d78b0b0`, 21 713 009 bytes, sem assinatura).
**Base:** referência 1.12.369/475 (pacote completo 1.12.368 + complemento `treino-texto-ficha-completa`), montada por
`lib.referenciaEfetiva` como no CI. Impressão da referência `664205819718df6c6ae52c5306d2793f7e020f8ad64e5f2e1ccfe1d1227c5e10`.

## Pedido do Tiago
16/12/2026: os alunos pediram para o cardio não parar no tempo. O tempo prescrito é a **meta**: ao chegar nela desperta; se o aluno
não parar, continua contando, para ver a evolução e ter metas que aumentam. Depois da proposta do Claude: "pode fazer tudo ... faz um
faz dois faz três", com limite máximo de **1 hora**. Depois, sobre levar ao professor o tempo do cardio dos treinos que o aluno faz
sozinho no app (o que exige mexer no filtro do Firebase): "Pode fazer tô autorizando eu gostei ficou legal".

## O que muda
**Fase 1 — cronômetro (aluno e aula presencial)**
- Modo **Meta mínima** (padrão para todo cardio, inclusive os já cadastrados): ao chegar na meta o aviso toca **uma vez** (o mesmo som
  do fim do cardio de hoje), o exercício conta como feito e o cronômetro segue mostrando o total e "+mm:ss além da meta". Botões
  Pausar/Continuar e **Finalizar**. Reiniciar fica oculto no tempo extra.
- O tempo extra conta a partir do instante exato da meta, mesmo se a tela dormiu (relógio por horário, como antes).
- **Limite de 1 hora** (ou o próprio tempo, se a meta já for maior): o cronômetro **congela em 60:00 e pergunta**; nunca grava 1 hora
  sozinho.
- **"Você fez mesmo X?"**: aparece ao Finalizar quando o total passou da meta em 10 min ou metade da meta (o que for maior), ou no
  limite. Opções: "Sim, salvar X", "Salvar só a meta", "Informar outro tempo" (minutos entre a meta e 1 hora) e "Voltar ao
  exercício" (não aparece no limite).
- **Tempo fixo** por exercício (formulário do professor, "Ao chegar no tempo"): para no tempo, exatamente como antes.
- Aluno: finalizar o treino com o cardio no tempo extra grava o tempo antes (com a mesma confirmação). Professor: com o cardio contando,
  salvar a execução continua bloqueado ("Pause ou conclua..."); pausado depois da meta, o tempo até a pausa é o que fica gravado. No
  professor o cartão só se recolhe como "concluído" ao Finalizar (antes o recolhimento automático escondia o cronômetro do tempo extra:
  defeito pego no teste e corrigido).

**Fase 2 — evolução**
- Aluno: o registro do treino guarda `seconds` = tempo feito, `durationSeconds`/`goalSeconds` = meta, `performedSeconds` e
  `extraSeconds`. O cartão do histórico mostra "Esteira 18 min (meta 15 min)". Na tela do cardio: "Última vez: 18 min · Melhor: 22 min"
  (só registros a partir do 1.12.370; os antigos guardavam a meta, não o tempo feito).
- Professor (aula presencial): a série gravada leva o tempo feito, então "Anterior", relatório e PDF passam a mostrar o tempo real.

**Fase 3 — sugestão de nova meta (professor aprova)**
- No cartão do cardio (fora da execução): "Últimas vezes: 21 min · 15 min · 20 min (meta atual 15 min) — Sugestão: subir a meta para
  18 min", com **Aplicar** e **Agora não**. Regra: em 2 das 3 últimas execuções **com a meta atual** passou dela em 10% e 1 min; sobe
  metade do excesso médio, arredondado para minuto cheio, entre 1 e 5 min, até 1 hora. Nada muda sem tocar em Aplicar; depois de
  aplicar, a próxima sugestão exige execuções com a meta nova.

**Treinos que o aluno faz sozinho no app (Firebase, autorizado pelo Tiago em 16/12)**
- O treino online chega ao professor por três filtros que copiam campo a campo cada exercício (`exerciseId, name, sets, reps,
  targets, loads, done`) e descartavam o tempo do cardio: `normalizedWorkout` em `ap-servidor-firebase` (roda no envio do aluno,
  `/api/student-workout`, e na leitura do professor, `/api/student-workouts`), `APStudentProgressModel.normalize` em
  `ap-progress-sync-source` (aparelho do aluno antes do envio e cópia local do professor) e a cópia do professor
  `ap-student-progress-model`. Os três passam a manter **só** `performedSeconds` e `goalSeconds`, inteiros de 1 a 86 400; qualquer
  outro valor é descartado. Nenhuma regra do Firestore, coleção, permissão ou rota muda (o treino já era guardado como texto e as
  regras conferem chaves e tamanho, não o conteúdo). `tools/servidor-firebase/ponte.js`, fonte do bloco, recebe a mesma troca e o
  gerador exige que fiquem iguais.
- O professor usa esse tempo na **sugestão** (o cartão marca "(app)": "Últimas vezes: 25 min (app) · 25 min (app) · 21 min") e no
  gráfico **Evolução do aluno**: no exercício de cardio aparece "Tempo do cardio" em minutos, com tabela e variação; nos outros
  exercícios continua Cargas/Repetições.
- **Só treinos novos:** o que o aluno já enviou antes do 1.12.370 não tinha o tempo e continua sem ele. O aluno precisa estar no
  1.12.370; o professor vê os treinos do app depois de abrir "Evolução do aluno" (ou tocar em Atualizar), que é quando o app dele
  busca os registros, como já acontece hoje.
- `cadastro.html` tem uma cópia diferente desses blocos (cadastro público, não envia nem lê treinos) e não muda.
- A opção "Tempo fixo" chega ao aluno sem mexer no Firebase (vai no texto da área publicada).

## Arquivos e blocos
| Página | Bloco | Antes → depois |
|---|---|---|
| index.html e professor.html | `ap-cardio-core` (mesmo texto) | 6f09e323… → bb8a19ab… |
| index.html e professor.html | `ap-cardio-style` (mesmo texto) | 5bcad955… → 8f426652… |
| index.html e professor.html | `ap-servidor-firebase` (mesmo texto, = `ponte.js`) | 475efd21… → 2bfa5ee4… |
| index.html | `ap-cardio-student` | e971c610… → 1c43bd54… |
| index.html | `ap-student-finish-control` | 775a2c1e… → d3a91876… |
| index.html | `ap-student-model` (só repassa `cardioMode`) | 805e7245… → 2df4cc38… |
| index.html | `ap-progress-sync-source` | 40f55070… → b9aaade7… |
| professor.html | `ap-cardio-teacher` | e6202dc8… → 9f732c18… |
| professor.html | `ap-student-progress-model` | 0489d934… → f4109025… |
| professor.html | `ap-teacher-student-progress` | 7e868a1e… → 8d6307b0… |

Nada fora dos blocos (`#fora-dos-blocos` igual), avaliacoes.html e cadastro.html iguais, nenhum bloco removido. O modo chega à área
do aluno por um embrulho de `APStudentModel.makeArea` dentro de `ap-cardio-teacher` (mesmo padrão do `ap-feedback-symbol`). Gerador:
`tools/gerar-370.cjs` (confere o SHA-256 "antes" de cada bloco), blocos novos em `tools/cardio-meta-370/`. Autorização:
`equipe/canonico/alteracoes-autorizadas/1.12.370.json`.

**O que se perde:** nada. O cardio que já existia muda de comportamento (passa a ser meta mínima); para manter o antigo num exercício,
o professor marca "Tempo fixo".

## Dependência com a correção `treino-abre-em-andamento` (#278)
A #278 (mesclada na `main` em 16/12, ainda **não assinada**) também muda `ap-student-finish-control`, a partir do mesmo bloco da
referência (`775a2c1e…`). Conferido: ela só **acrescenta** um trecho ao fim do bloco (redefine `openWorkouts`, `openExerciseHub` e
`exerciseBack`) e o 1.12.370 troca trechos do meio; o bloco com as duas seria o deste pacote mais o trecho dela (`097d4cb4…`).
Não há conflito de texto nem de função, mas há de **ordem**: a que for assinada primeiro muda a base da outra.
- Se a #278 for assinada antes: gerar o 1.12.370 de novo a partir da referência nova (o gerador recusa o hash antigo de propósito).
- Se o 1.12.370 for assinado antes: refazer a #278 sobre ele (antes = `d3a91876…`).
O 1.12.370 **não** inclui a #278, porque ela não está na referência e é outra funcionalidade (CLAUDE.md §2.3 e §2.6).

## Verificado [V] (16/12/2026, nesta branch)
- `python3 -I tools/montar-zip-android.py`: ZIP montado (166 arquivos).
- `verificar-pacote.cjs --modo pr`: **aprovado** (13 alterações autorizadas, nada mais).
- `testar-verificador.cjs`: 46/46. `conferir-raiz.cjs`: 88 arquivos classificados (com a `main` de 16/12 mesclada).
- `mecanismo-real.py --candidato`: **250 verificações**, aprovado.
- `testes-oficiais-android.py`: **18/18**. `verificar_funcionalidades.py`: aprovado (2 avisos anteriores, "guardar-agenda-telefone").
- Chrome `equipe/testes/navegador/cardio-meta-370/cardio-meta-chrome.cjs`: **41/41** (aluno e professor; inclui o registro enviado
  com o tempo, `normalizedWorkout` do pacote guardando 300 s e descartando valor inválido, sugestão com treinos do app e gráfico
  "Tempo do cardio" na Evolução do aluno; 390 px, relógio simulado,
  sem rede, dados fictícios, sem erro de JavaScript, sem rolagem horizontal). Com `--controle` na referência 1.12.369: o roteiro
  **reprova** (o cardio para na meta), como esperado.
- `site-aluno/testar-descanso-alarme.cjs` com o index do 1.12.370: 30/30; `testar-ajuste-tela.cjs` aprovado.
- Firebase: `ponte.test.cjs` 31/31 (teste novo: envio com cardio → leitura do professor guarda 1260 s / meta 900 s e descarta valor
  inválido; reprova com a `ponte.js` antiga); regras no emulador `npm test --prefix firebase/security` **54/54**; segurança
  `equipe/seguranca/testes` 39/39 e Chromium com Firebase sintético aprovado; `verificar-segredos` 0 achados.

## Hipóteses [H] / não testado
- **Não testado em aparelho** (Android ou iPhone). O som na meta é o mesmo caminho do som do fim do cardio de hoje (`APCardio.notify`),
  com o app aberto; com a tela bloqueada vale o que já vale hoje para o cardio.
- Aluno com app antigo e professor no 1.12.370 (ou o contrário): o campo `cardioMode` é ignorado por quem não o conhece; o aluno antigo
  continua parando no tempo.

## Áreas de risco tocadas
cronômetros (cardio), fichas (`ap-cardio-*`) e **Firebase** (filtro do treino enviado; autorizado pelo Tiago). Não toca descanso,
alarmes nativos, notificações, regras do Firestore, dados já gravados, financeiro, login nem pets.

## Como instalar e reverter
Instalar (só com aprovação do Tiago): mesclar o PR → o fluxo de assinatura confere e assina → professor importa na Central de
atualizações; alunos recebem pelo site publicado com a versão 1.12.370. Reverter: nova versão a partir da referência anterior
(nunca reinstalar número menor); os registros com `performedSeconds` continuam válidos para as versões antigas (campos extras ignorados).

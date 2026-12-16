# Cardio: o tempo vira meta (1.12.370) — Claude — 16/12/2026

**Branch / versão:** `claude/gallant-wright-hsj4jm` · pacote completo **1.12.370 / 476** · `AgendaPersonal-1.12.370-Cardio-Meta-Para-Revisar.agenda.json`
(SHA-256 `64b1d0f406a309878549c4a47d3d02598fd978f61fc538969a8b601cd8969205`, 21 710 196 bytes, sem assinatura).
**Base:** referência 1.12.369/475 (pacote completo 1.12.368 + complemento `treino-texto-ficha-completa`), montada por
`lib.referenciaEfetiva` como no CI. Impressão da referência `664205819718df6c6ae52c5306d2793f7e020f8ad64e5f2e1ccfe1d1227c5e10`.

## Pedido do Tiago
16/12/2026: os alunos pediram para o cardio não parar no tempo. O tempo prescrito é a **meta**: ao chegar nela desperta; se o aluno
não parar, continua contando, para ver a evolução e ter metas que aumentam. Depois da proposta do Claude: "pode fazer tudo ... faz um
faz dois faz três", com limite máximo de **1 hora**.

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

## Limite importante (decisão pendente do Tiago)
O treino que o **aluno faz sozinho pelo app** chega ao professor pelo módulo `ap-servidor-firebase`, que filtra os campos de cada
exercício (`exerciseId, name, sets, reps, targets, loads, done`) e **descarta o tempo do cardio**. Por isso, neste pacote, o professor
vê o tempo real e recebe a sugestão **só das aulas presenciais**; o aluno vê a própria evolução no aparelho dele. Levar o tempo do
aluno online ao professor exige mudar esse filtro (duas cópias, área Firebase, proibida sem pedido específico): não foi feito.
A opção "Tempo fixo" chega ao aluno sem mexer no Firebase (vai no texto da área publicada, que as regras guardam como texto).

## Arquivos e blocos
| Página | Bloco | Antes → depois |
|---|---|---|
| index.html e professor.html | `ap-cardio-core` (mesmo texto) | 6f09e323… → bb8a19ab… |
| index.html e professor.html | `ap-cardio-style` (mesmo texto) | 5bcad955… → 8f426652… |
| index.html | `ap-cardio-student` | e971c610… → 1c43bd54… |
| index.html | `ap-student-finish-control` | 775a2c1e… → d3a91876… |
| index.html | `ap-student-model` (só repassa `cardioMode`) | 805e7245… → 2df4cc38… |
| professor.html | `ap-cardio-teacher` | e6202dc8… → b3464a0a… |

Nada fora dos blocos (`#fora-dos-blocos` igual), avaliacoes.html e cadastro.html iguais, nenhum bloco removido. O modo chega à área
do aluno por um embrulho de `APStudentModel.makeArea` dentro de `ap-cardio-teacher` (mesmo padrão do `ap-feedback-symbol`). Gerador:
`tools/gerar-370.cjs` (confere o SHA-256 "antes" de cada bloco), blocos novos em `tools/cardio-meta-370/`. Autorização:
`equipe/canonico/alteracoes-autorizadas/1.12.370.json`.

**O que se perde:** nada. O cardio que já existia muda de comportamento (passa a ser meta mínima); para manter o antigo num exercício,
o professor marca "Tempo fixo".

## Verificado [V] (16/12/2026, nesta branch)
- `python3 -I tools/montar-zip-android.py`: ZIP montado (166 arquivos).
- `verificar-pacote.cjs --modo pr`: **aprovado** (8 alterações autorizadas, nada mais).
- `testar-verificador.cjs`: 46/46. `conferir-raiz.cjs`: 87 arquivos classificados.
- `mecanismo-real.py --candidato`: **249 verificações**, aprovado.
- `testes-oficiais-android.py`: **18/18**. `verificar_funcionalidades.py`: aprovado (2 avisos anteriores, "guardar-agenda-telefone").
- Chrome `equipe/testes/navegador/cardio-meta-370/cardio-meta-chrome.cjs`: **35/35** (aluno e professor, 390 px, relógio simulado,
  sem rede, dados fictícios, sem erro de JavaScript, sem rolagem horizontal). Com `--controle` na referência 1.12.369: o roteiro
  **reprova** (o cardio para na meta), como esperado.
- `site-aluno/testar-descanso-alarme.cjs` com o index do 1.12.370: 25/25; `testar-ajuste-tela.cjs` aprovado.

## Hipóteses [H] / não testado
- **Não testado em aparelho** (Android ou iPhone). O som na meta é o mesmo caminho do som do fim do cardio de hoje (`APCardio.notify`),
  com o app aberto; com a tela bloqueada vale o que já vale hoje para o cardio.
- Aluno com app antigo e professor no 1.12.370 (ou o contrário): o campo `cardioMode` é ignorado por quem não o conhece; o aluno antigo
  continua parando no tempo.

## Áreas de risco tocadas
cronômetros (cardio) e fichas (`ap-cardio-*`). Não toca descanso, alarmes nativos, notificações, Firebase, dados de alunos,
financeiro, login nem pets.

## Como instalar e reverter
Instalar (só com aprovação do Tiago): mesclar o PR → o fluxo de assinatura confere e assina → professor importa na Central de
atualizações; alunos recebem pelo site publicado com a versão 1.12.370. Reverter: nova versão a partir da referência anterior
(nunca reinstalar número menor); os registros com `performedSeconds` continuam válidos para as versões antigas (campos extras ignorados).

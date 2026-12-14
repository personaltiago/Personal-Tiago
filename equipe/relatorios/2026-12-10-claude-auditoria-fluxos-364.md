# Auditoria de fluxo do app 1.12.364 — Claude — 10/12/2026

Branch: `claude/auditoria-fluxos`; base `1c38e50` (main). Referência auditada: `AgendaPersonal-1.12.364-Descanso-Som-Volta-Para-Revisar.agenda.json`, SHA-256 `4392692bee66214e720724ddbdde528c6ad3a9fe64c243b6ae540aefe55da7de` (igual ao do manifesto). Instalado hoje no aparelho: 1.12.363.
Pedido do Tiago: analisar o app inteiro, achar erros e código perdido. Escolheu o passo 1 (auditoria sem alterar código, em PR rascunho).
Arquivos: `equipe/testes/navegador/auditoria-fluxos/professor.cjs` e `aluno.cjs` (novos) e este relatório. Nenhum bloco `ap-*` e nenhum pacote alterado.
O que se perde: nada.

## Resultado
Verificado [V], Chrome, dados fictícios, 390×844 e 360×640:

| Medida | Professor (16 telas) | Aluno (7 rotas) |
|---|---|---|
| Erros de página e de console | 0 | 0 |
| Botões visíveis / clicados (os não destrutivos) | 504 / 271 | 113 / 112 |
| Rolagem horizontal da página | 0 | 0 |
| Imagens quebradas | 0 | 0 |
| Botões sem nome acessível | 0 | 0 |
| Campos sem rótulo | 0 | 0 |
| IDs duplicados | 0 | 0 |
| Telas vazias | 0 | 0 |
| Alvos de toque abaixo de 32 px (acabamento) | 30 | 15 |

Sintaxe: 0 erros nos 215 scripts (`node --check`). O teste enxerga erro de verdade: um controle negativo (linha quebrada de propósito numa cópia) deu 420 erros no aluno e erro de `showScreen` em todas as telas do professor.

## Atualização de 13/12/2026: refeita no 1.12.368
Referência atual: `AgendaPersonal-1.12.368-Inicializacao-Aluno-Para-Revisar.agenda.json`, SHA-256 `50cd137ed9657790bfdb9cea4b11aeb101819160c8fa7a17e3238298cbc3e30b` (igual ao manifesto). Entre o 364 e o 368 só mudaram três blocos de `index.html`: `exercise-execution-css`, `ap-student-model` e `ap-student-ui`.

O roteiro do aluno passou a cobrir também a tela de execução do exercício em três estados (lista, treino iniciado, detalhe do exercício), que é onde as versões 365 a 367 mexem.

| Medida | Professor (16 telas) | Aluno (10 estados) |
|---|---|---|
| Erros de página e de console | 0 | 0 |
| Botões visíveis / clicados | 504 / 271 | 161 / 154 |
| Imagens quebradas, botões sem nome, campos sem rótulo, IDs duplicados, rolagem horizontal | 0 | 0 |

**Validação com defeito real.** O 1.12.367 foi publicado com um erro que quebrava a inicialização do aluno (`exLoadGoalText` sem declaração). A mesma auditoria no pacote 1.12.367 acusa `exLoadGoalText is not defined` na abertura; no 1.12.368 dá limpo. Portanto o teste pega esse tipo de falha, e rodá-lo antes de assinar teria barrado o 367. Isso não prova ausência de outros erros: a cobertura continua limitada ao descrito em "Limites".

Lacuna nova: metas de carga com técnica (drop-set, bi-set) não foram semeadas na ficha fictícia; os caminhos de `exLoadGoalText` com técnica não são exercitados.

## Aluno no WebKit (14/12/2026)
Como os alunos entram só pelo site, rodei a auditoria do aluno também no WebKitGTK 2.52.6 (`aluno-webkit.py`), no pacote 1.12.368: 10 telas, 390×844 e 360×640, 0 erros de JavaScript, 0 imagens quebradas, 0 botões sem nome, 0 IDs duplicados, 0 rolagem horizontal. Controle negativo: no 1.12.367 o mesmo teste acusa `Can't find variable: exLoadGoalText`.
Limites: WebKitGTK não é o Safari do iPhone (barra de endereço, teclado, áudio/vibração e PWA não são reproduzidos); não passa por login/Firebase; a largura real da janela não foi conferida; o site publicado não foi lido (host bloqueado). Última publicação do site, pelo log do GitHub: 1.12.368, em 12/12/2026.

## Código nunca chamado
18 funções declaradas e referenciadas só na própria declaração (contagem por arquivo, conferida por texto): `index.html` `evDate`, `hideGender`; `professor.html` `availabilityOutsideDetails`, `availabilityOverviewStatus`, `availabilitySundayStart`, `conflictsForSlot`, `keptActive`, `onAutomaticAvailabilityDayToggle`, `renderAvailabilityCalendar`, `renderAvailabilityMonthCaption`, `roundsHtml`, `setWorkoutPlanVisibility`, `textoSemTabela`, `workoutImportInstructionConflict`; `avaliacoes.html` `pdfRowValueFlexible`, `saveComparisonPdfImport`, `shareArrow`, `sharePhotos`. (`createEvolutionReview` é função nomeada em expressão, não é código morto.) Remover muda o hash do bloco e exige autorização: não feito aqui.

## Limites [H]
- Não cobre telas que dependem da conta do professor/Firebase (Acompanhamento, sincronização, feedback online): `showScreen('followup')` não fica visível sem login.
- Não é teste em aparelho (Xiaomi/iPhone) nem cobre o APK (`AgendaPersonal-Oficial` está vazio nesta sessão).
- Cliques ignoram botões destrutivos ou que enviam/publicam (excluir, arquivar, enviar, sincronizar, importar, backup, WhatsApp). Esses fluxos não foram exercitados.
- Descanso, cronômetros, alarmes e notificações só foram abertos, não executados de ponta a ponta.
- Registro de erro de método durante a auditoria: uma primeira leitura apontou 171 botões "sem nome" no professor. Era falso positivo do teste (`innerText` vazio em conteúdo fora da tela); o botão tem texto ("Realizada", "Confirmar", "Repor"). Corrigido para `textContent`.

## Observação sobre o registro de testes
`verificar_funcionalidades.py` ainda marca como ausentes "Guardar a agenda no telefone" e `nsActivate`. O ESTADO (22/11) registra que existem. Gera 2 avisos antigos; mudar a lista exige PR aprovado.

Áreas de risco tocadas: nenhuma. Como reverter: descartar o rascunho.
Como rodar: `node equipe/testes/navegador/auditoria-fluxos/professor.cjs [pacote] [saida.json]` e `aluno.cjs` (Playwright; `CHROME=<caminho>` opcional).

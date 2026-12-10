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

# Sincronização sem travar — Claude — 23/12/2026

**Branch / commit / versão:** `claude/sincronizacao-sem-travar`, sobre a `main` em `dbd5e47`; pacote completo 1.12.411/517, em rascunho. SHA-256 `de5a8caea760ef741e8b574941b6634e16f8d14569ce7f7e5aef2c00ac09d4f0`.

**Pedido do Tiago:** depois da auditoria de 23/12, “nós tem que resolver tudo todos os bo que tá dando”. PR em rascunho, sem mesclar, assinar, publicar ou instalar.

## O que cada problema da auditoria virou
| # | Problema | Onde ficou |
|---|---|---|
| 1 | O app presencial podia sobrescrever cargas | Já resolvido: página refeita e publicada (#350), conferida pelo Tiago no Xiaomi |
| 2 | O mesmo pagamento nos dois aparelhos sem internet | Este pacote. **Mexe no Financeiro: precisa da aprovação expressa** |
| 3 | O GitHub pulava o teste das exclusões | #374 |
| 4 | Conferir as regras ativas do Firebase | Só o Tiago consegue: `equipe/seguranca/COMPARAR-REGRAS-CLOUD-SHELL.md` |
| 5 | Volume enviado na sincronização | Só em parte: mudanças seguidas vão juntas. Diminuir cada envio muda a forma de gravar na conta e pede aprovação própria |
| 6 | Interrupção durante o envio | Este pacote |
| 7 | Etiqueta cortada no Metal 3D | Este pacote |
| – | “Marcar pago” e mais 15 ações esperavam 30 s | Este pacote, no lugar do #375 |
| – | Salvar e sair logo do aplicativo não enviava (achado aqui) | Este pacote |

![Etiqueta antes e depois, nos dois temas, e a janela de escolha](2026-12-23-claude-sincronizacao-sem-travar-previa.webp)

_Capturas da página real no Chromium, com dados fictícios._

**Arquivos e blocos alterados:** `professor.html / ap-teacher-sync-core` e `panel-reference-layout`; nada mais no pacote. No repositório: gerador (`tools/gerar-411.cjs`, `tools/sincronizacao-sem-travar/`), testes, autorização e registro do pacote.

**O que se perde:** nada. Nenhum bloco sai, nenhuma correção protegida muda e nenhum dado muda de formato.

## Decisões
- **O aviso saiu das telas e foi para a gravação.** Corrigir botão por botão (#375) deixaria a próxima tela nova com o mesmo defeito. Quem avisa agora é a função que grava a agenda no aparelho, e só quando muda algo que vai para a conta: cronômetro, descanso e séries não avisam.
- **Juntar em até 15 s, e não menos nem mais.** Sem juntar, quatro mensalidades seguidas mandavam 7,2 MB; juntando, 3,6 MB. A primeira mudança não espera, e sair do aplicativo manda o que falta.
- **Pagamento repetido: a regra é a do botão “Manter este”.** Só decide sozinho quando aluno, vencimento e valor são os mesmos e cada aparelho criou um. Na dúvida, continua no aviso do Financeiro.
- **Guardar a base antes de receber,** com a releitura e a comparação na hora de aplicar: é o que permite reconhecer o próprio envio sem apagar o que o professor salvou nesse meio-tempo.

**Verificado [V]:** testes, medições e controles na entrada de 23/12 do `equipe/ESTADO.md`. Em resumo: 118 verificações na página real, 4.500 roteiros sorteados com 112 mil registros sem perda, 14 defeitos de propósito acusados, os cinco testes obrigatórios e os vizinhos.

**Aprovado [A]:** preparar em rascunho. Nada mais.

**Hipóteses [H]:**
- No Xiaomi, o aplicativo continua rodando por alguns segundos fora da tela, tempo bastante para o envio. O código do APK não pausa a página; não foi medido no aparelho.
- O tempo real de chegada depende da internet do celular: a conta do teste responde sem atraso.

**Áreas de risco tocadas:** financeiro (um ponto, acima) | armazenamento (sincronização da agenda). Não toca em cronômetros, alarmes, fichas, pets nem atualizações.

**Para o Tiago conferir no aparelho, depois de assinar e instalar:** marcar uma mensalidade como paga e sair do aplicativo na hora: no outro aparelho ela tem de aparecer paga em até 30 s; criar uma aula e ver o mesmo; iniciar um treino, salvar algo e ver que o treino continua; olhar “Próximas aulas” no Metal 3D.

**Como reverter:** “Restaurar versão anterior” no aparelho; no repositório, reverter o commit. Para tirar só a parte do Financeiro, tire `PAGAMENTO` de `BLOCOS` em `tools/sincronizacao-sem-travar/aplicar.cjs` e gere de novo.

# Sincronização sem travar — Claude — 23/12/2026

**Branch / commit / versão:** `claude/sincronizacao-sem-travar`, sobre a `main` em `dbd5e47`; pacote completo 1.12.411/517, em rascunho. SHA-256 `e4c19d0ae0ed0c97079928905872fd3761095387c69e92293e49362b1281909e`.

**Pedido do Tiago:** depois da auditoria de 23/12, “nós tem que resolver tudo todos os bo que tá dando”. PR em rascunho, sem mesclar, assinar, publicar ou instalar.

**O Financeiro não muda.** A primeira versão deste rascunho (SHA-256 `de5a8cae…`) deixava um pagamento só quando a mesma mensalidade fosse paga em dois aparelhos (item 2 da auditoria). O Tiago explicou no mesmo dia que a baixa é sempre dada no APK: o caso não acontece no uso dele e a regra saiu.

## O que cada problema da auditoria virou
| # | Problema | Onde ficou |
|---|---|---|
| 1 | O app presencial podia sobrescrever cargas | Já resolvido: página refeita e publicada (#350), conferida pelo Tiago no Xiaomi |
| 2 | O mesmo pagamento nos dois aparelhos sem internet | Fica como está: a baixa é sempre dada no APK. Se um dia acontecer, o aplicativo pergunta qual vale, guarda os dois e o Financeiro avisa do vencimento repetido, como hoje |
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
- **Nada do Financeiro é decidido sozinho.** Pagamento, atraso, comprovante e despesa mexidos em dois aparelhos continuam pedindo a mesma escolha de antes; o teste compara as duas versões.
- **Guardar a base antes de receber,** com a releitura e a comparação na hora de aplicar: é o que permite reconhecer o próprio envio sem apagar o que o professor salvou nesse meio-tempo.

**Verificado [V]:** testes, medições e controles na entrada de 23/12 do `equipe/ESTADO.md`. Em resumo: 123 verificações na página real, 4.500 roteiros sorteados com 113 mil registros sem perda, 15 defeitos de propósito acusados, os cinco testes obrigatórios e os vizinhos.

**Aprovado [A]:** preparar em rascunho. Nada mais.

**Hipóteses [H]:**
- No Xiaomi, o aplicativo continua rodando por alguns segundos fora da tela, tempo bastante para o envio. O código do APK não pausa a página; não foi medido no aparelho.
- O tempo real de chegada depende da internet do celular: a conta do teste responde sem atraso.

**Áreas de risco tocadas:** armazenamento (sincronização da agenda). Não toca em financeiro, cronômetros, alarmes, fichas, pets nem atualizações.

**Para o Tiago conferir no aparelho, depois de assinar e instalar:** marcar o atraso de um aluno no APK e abrir o app presencial em seguida: ele tem de sumir da lista em poucos segundos; criar uma aula no APK, sair na hora e ver o horário aparecer no presencial; iniciar um treino, salvar algo e ver que o treino continua; olhar “Próximas aulas” no Metal 3D.

**Como reverter:** “Restaurar versão anterior” no aparelho; no repositório, reverter o commit.

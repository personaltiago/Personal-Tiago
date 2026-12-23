# App presencial: quem não pagou sai da lista — Claude — 23/12/2026

**Branch / commit / versão:** `claude/presencial-nao-pago`, sobre `claude/eloquent-pasteur-ja1s4t` em `9f753ff` (#350). Página SHA-256 `4e9c9d4b4da9e8007d27e1dbdd797ebb1f15b862fe5d73e03755c83f6f64990a`, sobre a 1.12.410/516. Nenhum pacote.

**Pedido do Tiago (23/12/2026):** "se a pessoa não me pagar e eu sempre vou dar o OK lá no APK [...] quando ele entra e não pago lá na parte verde ele simplesmente some daqui".

**Arquivos e blocos alterados:** `tools/professor-presencial/conta-presencial.js` e `montar-site.cjs`; testes em `equipe/testes/professor-presencial/`. Nenhum bloco `ap-*`.

**O que se perde (se algo):** nada. O aluno só deixa de aparecer na lista; ficha, treinos e histórico continuam no celular e na conta.

## Como fica
| Situação no APK | Lista do presencial |
|---|---|
| Em dia, vence hoje, sem controle financeiro ou sem vencimento | aparece |
| Venceu ontem ou antes | some sozinho, na virada do dia |
| Atraso marcado | some quando a mudança chega à conta |
| "Marcar pago" em quem venceu | volta, sem precisar reativar |
| "Marcar pago" depois do botão "Marcar atraso" (só existe antes do vencimento) | volta quando ele for reativado no APK, porque esse botão arquiva o aluno |
| Está treinando quando o dia vira | fica até finalizar o treino |

## Decisões
- **A regra é a do APK, conferida contra o código dele** (`financeStatus` e `paymentPaused`), para as duas listas nunca discordarem.
- **Só a data entra no celular.** Um sim ou não calculado ao receber ficaria velho na virada do dia, sem internet. O valor continua de fora.
- **A pausa das aulas do APK não foi trazida.** Ela abriria neste app o aviso de mensalidade vencida e poderia alterar as aulas. Aqui só a lista muda.
- **Três consultas nos primeiros 15 s depois de voltar para a página.** Com internet lenta, o APK ainda está enviando quando esta tela abre. Uma consulta só aos 5 s não bastou: o aluno continuava na lista por 35 s. Com treino em andamento elas não acontecem: desbloquear o celular na aula não gera trabalho a mais.

**Verificado [V]:** testes e medição na entrada de 23/12 do `equipe/ESTADO.md`. Em resumo: 129 conferências na página real, com o emulador e as regras reais, e os controles reprovando onde devem.

**Aprovado [A]:** publicar (Tiago, 23/12/2026: "Pode"). No mesmo dia ele confirmou a regra do APK: venceu, bloqueia sozinho, e só volta quando ele marca pago.

**Hipóteses [H]:** o tempo no celular dele depende da internet e de o Android deixar o APK terminar o envio fora da tela. Não medido no Xiaomi.

**Áreas de risco tocadas:** financeiro, só leitura da data de vencimento. Não toca em cronômetros, alarmes, fichas, pets nem atualizações.

**Para o Tiago conferir no aparelho, depois de publicar:** um aluno com a mensalidade vencida não aparece no app roxo; ao marcar pago no APK, ele volta.

**Como reverter:** voltar `tools/professor-presencial/` ao commit `9f753ff` e publicar pelo `PUBLICAR.txt`.

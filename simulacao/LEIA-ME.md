# Simulação do descanso (só teste; não entra no app)

| Arquivo | Papel |
|---|---|
| `criterios.json` | Tolerâncias e regras de aprovação, definidas **antes** das execuções (commit próprio). Mudar só com autorização do Tiago. |
| `LockScreenRestSimulation.java` | Teste de instrumentação. Abre o app, inicia o descanso pela ponte da página, espera o fim e grava uma linha do tempo medida (registros do app, notificações, plano). Só lê o app. |
| `rodar.sh` | Instala, roda a instrumentação, coleta e grava `infra.json`. **Termina com erro** se instalação, instrumentação ou coleta falharem. |
| `avaliar.py` | Único lugar que decide: aprovado, reprovado, inconclusivo, falha de infraestrutura ou informativo. 3 repetições; uma reprovação reprova. |
| `testes/test_avaliar.py` | Falhas controladas em resultados fabricados: o avaliador tem de pegar todas. Roda antes do emulador no CI. |

Workflow: `.github/workflows/simular-descanso.yml` (PR que mexe na simulação, em app-fonte/ ou no montador do ZIP, ou pelo botão). Resultados ficam em
**artefatos** do Actions (`simulacao-rep-1..3` por 14 dias, `simulacao-avaliacao` por 30 dias); nada é gravado na `main`.
Os resultados antigos em `simulacao/resultado/` (13/11/2026) ficam preservados como registro histórico; não entram no avaliador nem são evidência atual. Os novos resultados não são versionados.

Limites: o emulador não tem som (`-noaudio`): "toque" = o app registrou que iniciou a reprodução, não que o som foi ouvido.
Encerramento do processo (cenários 14 e 22) não foi simulado: pelo código do Android, iniciar e encerrar uma instrumentação força a
parada do pacote, o que cancela os alarmes (é diferente de um encerramento comum do processo). Não verificado em execução; fica como não validado.

Permissões são configuradas pelo ADB antes de cada grupo de instrumentação (10 cenários normais, 1 sem alarmes exatos, 1 sem notificações). O Java confirma as permissões reais; divergência torna o cenário incompleto. Ver relatório da retomada.

Portada em 12/12/2026 do PR #232 para a estrutura Android vigente, sem alterar os critérios, cenários ou o código funcional. A execução anterior 48566618042 completou as três instrumentações, mas reprovou a avaliação por dois casos de reagendamento. Não confundir com o site/PWA. A proposta nativa #236 é independente e não entra nesta branch.

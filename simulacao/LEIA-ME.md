# Simulação do descanso (só teste; não entra no app)

| Arquivo | Papel |
|---|---|
| `criterios.json` | Tolerâncias e regras de aprovação, definidas **antes** das execuções (commit próprio). Mudar só com autorização do Tiago. |
| `LockScreenRestSimulation.java` | Teste de instrumentação. Abre o app, inicia o descanso pela ponte da página, espera o fim e grava uma linha do tempo medida (registros do app, notificações, plano). Só lê o app. |
| `rodar.sh` | Instala, roda a instrumentação, coleta e grava `infra.json`. **Termina com erro** se instalação, instrumentação ou coleta falharem. |
| `avaliar.py` | Único lugar que decide: aprovado, reprovado, inconclusivo, falha de infraestrutura ou informativo. 3 repetições; uma reprovação reprova. |
| `testes/test_avaliar.py` | Falhas controladas em resultados fabricados: o avaliador tem de pegar todas. Roda antes do emulador no CI. |

Workflow: `.github/workflows/simular-descanso.yml` (PR que mexe na simulação ou no ZIP do projeto, ou pelo botão). Resultados ficam em
**artefatos** do Actions (`simulacao-rep-1..3` por 14 dias, `simulacao-avaliacao` por 30 dias); nada é gravado na `main`.
Os resultados antigos que ficavam em `simulacao/resultado/` (13/11/2026) continuam no histórico do git.

Limites: o emulador não tem som (`-noaudio`): "toque" = o app registrou que iniciou a reprodução, não que o som foi ouvido.
Encerramento do processo (cenários 14 e 22) não foi simulado: pelo código do Android, iniciar e encerrar uma instrumentação força a
parada do pacote, o que cancela os alarmes (é diferente de um encerramento comum do processo). Não verificado em execução; fica como não validado.

## Correção de 14/12/2026 (defeito do teste, não do app)

Na primeira execução (10/12) as 3 repetições caíram em s05 com "Process crashed". Causa provável (confiança ~70%; o logcat do
artefato não pôde ser baixado deste ambiente): o cenário revogava `SCHEDULE_EXACT_ALARM` com `appops` dentro do processo do app,
e no Android 14 isso mata o processo do app, que é onde a instrumentação roda.

Mudanças (só infraestrutura de teste; nenhuma linha do app, de cronômetro, som, alarme ou notificação foi tocada):
- `rodar.sh` prepara alarme exato e notificações por `adb`, fora do app, e roda **um cenário por chamada** de instrumentação; a
  queda de um cenário não esconde os demais e o script termina com erro.
- O teste Java só **confere** que o ambiente é o exigido; se não for, o cenário fica incompleto (não aprova).
- O workflow faz checkout do **head exato** do PR e registra esse commit (antes registrava o commit de merge de teste).

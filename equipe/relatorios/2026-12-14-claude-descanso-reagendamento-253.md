# Descanso nativo do professor — reagendamento: correção, controles e comparação (PR #253)

Registro de **14/12/2026**. Tarefa 02 do Tiago (correção controlada do reagendamento do descanso nativo). **Sem merge, sem assinatura,
sem APK oficial, sem publicação.** Não trata do descanso do site do aluno: esse problema **não** foi resolvido aqui.

## Referência

- `main` em `aedc020727f68c28e6b1b4b68db2ec38b154697d` (Android 1.216 / versionCode 216, mantidos); referência de conteúdo 1.12.368/474.
- Branch `claude/descanso-reagendamento-nativo`; backup dos commits da correção em `claude/descanso-reagendamento-nativo-backup` (`ca9281d`), mantido até a homologação.

## Diagnóstico confirmado

`AlarmScheduler.startWorkoutRest` tinha `if (running != null && running.optLong("triggerAtMillis") > now) return;`: enquanto um descanso
estava programado, **qualquer** pedido novo (prazo maior, menor, outro aluno, outro exercício) era ignorado, e a ponte JS
(`MainActivity.startWorkoutRest`) ainda devolvia `true`. Evidência direta no relatório do cenário s09 (controle negativo, rep. 1): o
segundo pedido (15 s) recebeu `resposta "true"`, mas o alarme disparou no fim do primeiro (30 s).

## Correção (só `startWorkoutRest` + 3 auxiliares privados)

1. Validação primeiro: pedido inválido lança exceção **antes** de tocar em qualquer estado (o descanso válido continua; a ponte devolve `false`).
2. Pedido idêntico (mesmo id, aluno, exercício, cor e prazo) de um descanso **ainda armado** no AlarmManager: nada a fazer (sem duplicar).
3. Qualquer outro pedido válido substitui o anterior: `schedule()` reutiliza o mesmo PendingIntent (mesma chave), então o AlarmManager
   troca o alarme; `pending()` (inalterado) já rejeita entregas com prazo/id diferentes do plano gravado.
4. Se o agendamento novo falhar, o anterior é reprogramado (`restoreWorkoutRest`) e a exceção sobe (a ponte não confirma sucesso falso).
5. Não cancela outros alarmes do app; não mexe em `startStudentRest`, nos alarmes de aula, nos sons, nem nas notificações além do descanso do professor.

Hash de `AlarmScheduler.java`: `b79fef31f46c…` → `e93d2d6461ae5f13fd74f674b46046ede4fcef988216546b995428ccca76bc33`.
`tests/verify_avisos_relogio.py`: **só** essa entrada de `PROTEGIDOS` mudou (com comentário da exceção); todas as outras verificações e
hashes protegidos continuam iguais (71 verificações passando). `release.json`: hashes de `AlarmScheduler.java`, `verify_avisos_relogio.py` e do teste novo.

## Testes executados no commit `0e53ee3` (código funcional idêntico a `6e37519`)

| Verificação | Execução | Resultado |
|---|---|---|
| Simulação em emulador, 23 cenários × 3 repetições (controle positivo) | [49361692227](https://github.com/personaltiago/Personal-Tiago/actions/runs/49361692227) | **críticos aprovados** |
| Robolectric `WorkoutRestRescheduleTest` (16 testes no arquivo) | [49361692044](https://github.com/personaltiago/Personal-Tiago/actions/runs/49361692044) | BUILD SUCCESSFUL (o Gradle não imprime a contagem; filtro sem teste encontrado falharia) |
| Compilar APK de teste (inclui "Testes do próprio ZIP", `check_release`, `verify_release_sources`, `verify_avisos_relogio` 71 verificações) | [49361692333](https://github.com/personaltiago/Personal-Tiago/actions/runs/49361692333) | sucesso; artefato `APK-de-TESTE-nao-instalar` (ID 16794513972, 36 516 421 bytes, `sha256:451625f159a1f477f2857fad10b382f9299b12260290e11b52a255fe2538e48c`, expira 21/12/2026). **Não é para instalar nem distribuir.** |
| Regressão do conteúdo (verificador, mecanismo real, testes oficiais Android, funcionalidades) | [49361691987](https://github.com/personaltiago/Personal-Tiago/actions/runs/49361691987) | sucesso |
| Segurança (468 arquivos, 0 achados) | [49361692190](https://github.com/personaltiago/Personal-Tiago/actions/runs/49361692190) | sucesso |
| Emulador — aviso no relógio | [49361692282](https://github.com/personaltiago/Personal-Tiago/actions/runs/49361692282) | sucesso |
| ZIP do projeto Android | todas acima | 167 arquivos, SHA-256 `0507f9985a36d8be777d59006ac8dd97f0c579149e2ad2043d5a9c3f573ceab0` |

Execução inválida, registrada por transparência: [49358302496](https://github.com/personaltiago/Personal-Tiago/actions/runs/49358302496) (commit `6e37519`)
foi **cancelada** aos ~15 min por um push meu na branch (o filtro `paths` de `pull_request` considera o diff inteiro do PR); sua
"falha" de avaliação é de repetições canceladas, não resultado funcional.

## Antes × depois (mesmos critérios v1, sem nenhuma tolerância alterada)

Controle negativo: [49352401178](https://github.com/personaltiago/Personal-Tiago/actions/runs/49352401178), commit `ec64e48` (código original).
Controle positivo: [49361692227](https://github.com/personaltiago/Personal-Tiago/actions/runs/49361692227), commit `0e53ee3`. Disparo/toque em ms
relativos ao fim esperado do **último** pedido (positivo = depois). "Toque" = pedido de reprodução registrado pelo app; o emulador roda
com `-noaudio` e **não prova som ouvido**.

| Cenário | Crítico | Antes (código original) | Depois (correção) | Rep 1 antes → depois (disparo/toque ms) | Rep 2 | Rep 3 |
|---|---|---|---|---|---|---|
| s01-tela-ligada | sim | aprovado | aprovado | aprovado +140/+179 → aprovado +50/+190 | aprovado +100/+118 → aprovado +154/+233 | aprovado +107/+196 → aprovado +126/+314 |
| s02-tela-bloqueada | sim | aprovado | aprovado | aprovado +93/+60 → aprovado +181/+204 | aprovado +132/+169 → aprovado +110/+100 | aprovado +136/+84 → aprovado +113/+137 |
| s03-segundo-plano | sim | aprovado | aprovado | aprovado +79/+71 → aprovado +91/+112 | aprovado +142/+119 → aprovado +126/+117 | aprovado +86/+77 → aprovado +97/+108 |
| s05-exatos-negados | não | informativo | informativo | informativo +15109/+15054 → informativo +15083/+15032 | informativo +15110/+15048 → informativo +15087/+15050 | informativo +15065/+15056 → informativo +15053/+15025 |
| s07-notificacoes-negadas | não | informativo | informativo | informativo —/— → informativo —/— | informativo —/— → informativo —/— | informativo —/— → informativo —/— |
| s08-cancelamento | sim | aprovado | aprovado | aprovado —/— → aprovado —/— | aprovado —/— → aprovado —/— | aprovado —/— → aprovado —/— |
| s09-alteracao-para-antes | sim | reprovado | aprovado | reprovado +10064/+10082 → aprovado +40/+65 | reprovado +10115/+10072 → aprovado +119/+67 | reprovado +10125/+10071 → aprovado +106/+93 |
| s10-outro-descanso-depois | sim | reprovado | aprovado | reprovado -9922/-9936 → aprovado +63/+75 | reprovado -9922/-9926 → aprovado +65/+66 | reprovado -9925/-9941 → aprovado +55/+80 |
| s11-dois-sucessivos | sim | aprovado | aprovado | aprovado —/— → aprovado —/— | aprovado —/— → aprovado —/— | aprovado —/— → aprovado —/— |
| s12-retorno-depois-do-fim | sim | aprovado | aprovado | aprovado +77/+83 → aprovado +133/+80 | aprovado +119/+97 → aprovado +91/+107 | aprovado +72/+72 → aprovado +105/+108 |
| s13-bloqueio-repetido | sim | aprovado | aprovado | aprovado +112/+59 → aprovado +87/+62 | aprovado +76/+78 → aprovado +84/+67 | aprovado +61/+71 → aprovado +127/+71 |
| s14-aumento-do-prazo | sim | reprovado | aprovado | reprovado -28964/-28954 → aprovado +128/+72 | reprovado -28927/-28913 → aprovado +105/+71 | reprovado -28929/-28942 → aprovado +83/+90 |
| s15-reducao-do-prazo | sim | reprovado | aprovado | reprovado +21142/+21080 → aprovado +84/+46 | reprovado +21109/+21070 → aprovado +73/+58 | reprovado +21099/+21054 → aprovado +99/+72 |
| s16-novo-descanso-outro-aluno | sim | reprovado | aprovado | reprovado -19959/-19922 → aprovado +106/+61 | reprovado -19870/-19910 → aprovado +98/+74 | reprovado -19963/-19942 → aprovado +66/+64 |
| s17-solicitacao-identica | sim | aprovado | aprovado | aprovado +94/+49 → aprovado +78/+44 | aprovado +137/+92 → aprovado +98/+88 | aprovado +39/+61 → aprovado +67/+76 |
| s18-alteracoes-sucessivas | sim | reprovado | aprovado | reprovado +6106/+6151 → aprovado +84/+75 | reprovado +6116/+6141 → aprovado +57/+68 | reprovado +6133/+6118 → aprovado +102/+107 |
| s19-cancelamento-e-novo | sim | aprovado | aprovado | aprovado +92/+64 → aprovado +105/+73 | aprovado +64/+85 → aprovado +119/+83 | aprovado +56/+69 → aprovado +96/+78 |
| s20-solicitacao-invalida | sim | aprovado | aprovado | aprovado +108/+66 → aprovado +83/+60 | aprovado +136/+88 → aprovado +74/+53 | aprovado +45/+59 → aprovado +148/+84 |
| s21-reagenda-tela-bloqueada | sim | reprovado | aprovado | reprovado +16050/+16081 → aprovado +37/+50 | reprovado +16121/+16092 → aprovado +114/+63 | reprovado +16067/+16058 → aprovado +110/+83 |
| s22-reagenda-segundo-plano | sim | reprovado | aprovado | reprovado +11061/+11049 → aprovado +109/+87 | reprovado +11099/+11089 → aprovado +87/+69 | reprovado +11098/+11065 → aprovado +52/+74 |
| s24-som-configurado | não | informativo | informativo | informativo —/— → informativo —/— | informativo —/— → informativo —/— | informativo —/— → informativo —/— |
| s26-reagenda-exatos-negados | não | reprovado | informativo | reprovado —/— → informativo +15040/+15030 | reprovado —/— → informativo +15039/+15027 | reprovado —/— → informativo +15095/+15051 |
| s27-reagenda-notificacoes-negadas | não | reprovado | informativo | reprovado —/— → informativo —/— | reprovado —/— → informativo —/— | reprovado —/— → informativo —/— |

Mudaram de resultado: s09-alteracao-para-antes (reprovado → aprovado), s10-outro-descanso-depois (reprovado → aprovado), s14-aumento-do-prazo (reprovado → aprovado), s15-reducao-do-prazo (reprovado → aprovado), s16-novo-descanso-outro-aluno (reprovado → aprovado), s18-alteracoes-sucessivas (reprovado → aprovado), s21-reagenda-tela-bloqueada (reprovado → aprovado), s22-reagenda-segundo-plano (reprovado → aprovado), s26-reagenda-exatos-negados (reprovado → informativo), s27-reagenda-notificacoes-negadas (reprovado → informativo)

Aprovados antes que deixaram de aprovar (regressão): nenhum

Leitura: s09 e s10 detectam o defeito original nas 3 repetições do controle negativo e deixam de reprovar nas 3 do positivo. Os 8
críticos que reprovavam passam com atraso máximo de +128 ms no disparo e +107 ms no pedido de reprodução; nenhum disparo antecipado.
Nos que já aprovavam, o maior valor depois da correção foi +314 ms (pedido de reprodução, s01 rep. 3), dentro do limite de 5000 ms.
s26/s27 (informativos) passam a "informativo": o plano gravado agora é o último pedido; s26 mede +15 s com alarmes exatos negados,
o mesmo atraso de s05 (o Android não documenta máximo para alarme não exato; decisão do Tiago).

Infraestrutura do controle negativo (relatórios preservados): nas 3 repetições, instalação 0/0, compilação, instrumentação e coleta
`ok`, 23/23 cenários com `completo: true` e 23/23 instrumentações com `OK (1 test)`. As reprovações são funcionais.

## Evidências preservadas

- Artefatos originais copiados para `evidencias-descanso-253-*` (90 dias) pelo workflow `preservar-evidencias-descanso.yml`.
- `equipe/relatorios/evidencias/descanso-253/controle-negativo-49352401178.json` (relatórios por cenário, `infra.json`, saídas da
  instrumentação; dados 100% fictícios) e `.sha256` (170 arquivos dos 4 artefatos).

## Riscos residuais e limites

- Emulador Android 14 sem áudio: não prova som ouvido, nem comportamento de fabricante (MIUI/Xiaomi: economia de bateria, autostart).
- O caminho de falha de agendamento (`restoreWorkoutRest`) não é exercitado nem no emulador nem no Robolectric (exigiria falha induzida do AlarmManager).
- `startStudentRest` (descanso do aluno no APK) continua com comparação `== trigger`, diferente do professor; não alterado (fora do escopo).
- O descanso do **site do aluno** não foi tocado nem resolvido.

## Teste físico pendente (só o Tiago, no Xiaomi)

Com um APK de teste instalado **apenas com autorização**: iniciar descanso de 60 s; alterar para 30 s; confirmar um único toque aos 30 s
com a tela bloqueada; repetir com aumento (30 → 60 s) e com troca de aluno; conferir que o som personalizado e os alarmes de aula continuam.

## Reversão

Fechar o PR #253 (nada chegou à `main`). Se um dia for mesclado: `git revert` do commit da correção restaura `startWorkoutRest`,
o hash protegido e o `release.json` anteriores de uma vez.

## Contexto do controle negativo

## Simulação do descanso — commit `ec64e484c625`
**Veredito: reprovado.** Critérios: `simulacao/criterios.json` v1 (definidos antes das execuções).
| Cenário | Crítico | Resultado | Rep 1 | Rep 2 | Rep 3 |
|---|---|---|---|---|---|
| s01-tela-ligada | sim | **aprovado** | aprovado disparo +140 ms / toque +179 ms | aprovado disparo +100 ms / toque +118 ms | aprovado disparo +107 ms / toque +196 ms |
| s02-tela-bloqueada | sim | **aprovado** | aprovado disparo +93 ms / toque +60 ms | aprovado disparo +132 ms / toque +169 ms | aprovado disparo +136 ms / toque +84 ms |
| s03-segundo-plano | sim | **aprovado** | aprovado disparo +79 ms / toque +71 ms | aprovado disparo +142 ms / toque +119 ms | aprovado disparo +86 ms / toque +77 ms |
| s08-cancelamento | sim | **aprovado** | aprovado | aprovado | aprovado |
| s09-alteracao-para-antes | sim | **reprovado** | reprovado disparo +10064 ms / toque +10082 ms — disparo atrasado 10064 ms (limite 2000); pedido de reprodução atrasado 10082 ms (limite 5000) | reprovado disparo +10115 ms / toque +10072 ms — disparo atrasado 10115 ms (limite 2000); pedido de reprodução atrasado 10072 ms (limite 5000) | reprovado disparo +10125 ms / toque +10071 ms — disparo atrasado 10125 ms (limite 2000); pedido de reprodução atrasado 10071 ms (limite 5000) |
| s10-outro-descanso-depois | sim | **reprovado** | reprovado disparo -9922 ms / toque -9936 ms — disparo antecipado em [-9922, -9936] ms; o descanso substituído tocou no fim antigo | reprovado disparo -9922 ms / toque -9926 ms — disparo antecipado em [-9922, -9926] ms; o descanso substituído tocou no fim antigo | reprovado disparo -9925 ms / toque -9941 ms — disparo antecipado em [-9925, -9941] ms; o descanso substituído tocou no fim antigo |
| s11-dois-sucessivos | sim | **aprovado** | aprovado | aprovado | aprovado |
| s12-retorno-depois-do-fim | sim | **aprovado** | aprovado disparo +77 ms / toque +83 ms | aprovado disparo +119 ms / toque +97 ms | aprovado disparo +72 ms / toque +72 ms |
| s13-bloqueio-repetido | sim | **aprovado** | aprovado disparo +112 ms / toque +59 ms | aprovado disparo +76 ms / toque +78 ms | aprovado disparo +61 ms / toque +71 ms |
| s14-aumento-do-prazo | sim | **reprovado** | reprovado disparo -28964 ms / toque -28954 ms — disparo antecipado em [-28964, -28954] ms; plano gravado (1797271373070) difere do último pedido (1797271402070) | reprovado disparo -28927 ms / toque -28913 ms — disparo antecipado em [-28927, -28913] ms; plano gravado (1797271395549) difere do último pedido (1797271424550) | reprovado disparo -28929 ms / toque -28942 ms — disparo antecipado em [-28929, -28942] ms; plano gravado (1797271378517) difere do último pedido (1797271407517) |
| s15-reducao-do-prazo | sim | **reprovado** | reprovado disparo +21142 ms / toque +21080 ms — disparo atrasado 21142 ms (limite 2000); pedido de reprodução atrasado 21080 ms (limite 5000); plano gravado (1797271468770) difere do último pedido (1797271447 | reprovado disparo +21109 ms / toque +21070 ms — disparo atrasado 21109 ms (limite 2000); pedido de reprodução atrasado 21070 ms (limite 5000); plano gravado (1797271491681) difere do último pedido (1797271470 | reprovado disparo +21099 ms / toque +21054 ms — disparo atrasado 21099 ms (limite 2000); pedido de reprodução atrasado 21054 ms (limite 5000); plano gravado (1797271474115) difere do último pedido (1797271453 |
| s16-novo-descanso-outro-aluno | sim | **reprovado** | reprovado disparo -19959 ms / toque -19922 ms — disparo antecipado em [-19959, -19922] ms; plano gravado (1797271515432) difere do último pedido (1797271535432); plano gravado ainda é do aluno anterior (s) | reprovado disparo -19870 ms / toque -19910 ms — disparo antecipado em [-19870, -19910] ms; plano gravado (1797271538735) difere do último pedido (1797271558735); plano gravado ainda é do aluno anterior (s) | reprovado disparo -19963 ms / toque -19942 ms — disparo antecipado em [-19963, -19942] ms; plano gravado (1797271520615) difere do último pedido (1797271540615); plano gravado ainda é do aluno anterior (s) |
| s17-solicitacao-identica | sim | **aprovado** | aprovado disparo +94 ms / toque +49 ms | aprovado disparo +137 ms / toque +92 ms | aprovado disparo +39 ms / toque +61 ms |
| s18-alteracoes-sucessivas | sim | **reprovado** | reprovado disparo +6106 ms / toque +6151 ms — disparo atrasado 6106 ms (limite 2000); pedido de reprodução atrasado 6151 ms (limite 5000); plano gravado (1797271663685) difere do último pedido (179727165768 | reprovado disparo +6116 ms / toque +6141 ms — disparo atrasado 6116 ms (limite 2000); pedido de reprodução atrasado 6141 ms (limite 5000); plano gravado (1797271688000) difere do último pedido (179727168200 | reprovado disparo +6133 ms / toque +6118 ms — disparo atrasado 6133 ms (limite 2000); pedido de reprodução atrasado 6118 ms (limite 5000); plano gravado (1797271668849) difere do último pedido (179727166284 |
| s19-cancelamento-e-novo | sim | **aprovado** | aprovado disparo +92 ms / toque +64 ms | aprovado disparo +64 ms / toque +85 ms | aprovado disparo +56 ms / toque +69 ms |
| s20-solicitacao-invalida | sim | **aprovado** | aprovado disparo +108 ms / toque +66 ms | aprovado disparo +136 ms / toque +88 ms | aprovado disparo +45 ms / toque +59 ms |
| s21-reagenda-tela-bloqueada | sim | **reprovado** | reprovado disparo +16050 ms / toque +16081 ms — disparo atrasado 16050 ms (limite 2000); pedido de reprodução atrasado 16081 ms (limite 5000); plano gravado (1797271850722) difere do último pedido (1797271834 | reprovado disparo +16121 ms / toque +16092 ms — disparo atrasado 16121 ms (limite 2000); pedido de reprodução atrasado 16092 ms (limite 5000); plano gravado (1797271876198) difere do último pedido (1797271860 | reprovado disparo +16067 ms / toque +16058 ms — disparo atrasado 16067 ms (limite 2000); pedido de reprodução atrasado 16058 ms (limite 5000); plano gravado (1797271855650) difere do último pedido (1797271839 |
| s22-reagenda-segundo-plano | sim | **reprovado** | reprovado disparo +11061 ms / toque +11049 ms — disparo atrasado 11061 ms (limite 2000); pedido de reprodução atrasado 11049 ms (limite 5000); plano gravado (1797271922433) difere do último pedido (1797271911 | reprovado disparo +11099 ms / toque +11089 ms — disparo atrasado 11099 ms (limite 2000); pedido de reprodução atrasado 11089 ms (limite 5000); plano gravado (1797271948448) difere do último pedido (1797271937 | reprovado disparo +11098 ms / toque +11065 ms — disparo atrasado 11098 ms (limite 2000); pedido de reprodução atrasado 11065 ms (limite 5000); plano gravado (1797271927332) difere do último pedido (1797271916 |
| s05-exatos-negados | não | **informativo** | informativo disparo +15109 ms / toque +15054 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15109 ms | informativo disparo +15110 ms / toque +15048 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15110 ms | informativo disparo +15065 ms / toque +15056 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15065 ms |
| s07-notificacoes-negadas | não | **informativo** | informativo — comportamento esperado com notificações negadas não está especificado; só medido | informativo — comportamento esperado com notificações negadas não está especificado; só medido | informativo — comportamento esperado com notificações negadas não está especificado; só medido |
| s24-som-configurado | não | **informativo** | informativo — o emulador não mostra qual arquivo de som tocou; só registra o som configurado no canal | informativo — o emulador não mostra qual arquivo de som tocou; só registra o som configurado no canal | informativo — o emulador não mostra qual arquivo de som tocou; só registra o som configurado no canal |
| s26-reagenda-exatos-negados | não | **reprovado** | reprovado — plano gravado (1797272019185) difere do último pedido (1797271973185) | reprovado — plano gravado (1797272045347) difere do último pedido (1797271999347) | reprovado — plano gravado (1797272023963) difere do último pedido (1797271977963) |
| s27-reagenda-notificacoes-negadas | não | **reprovado** | reprovado — plano gravado (1797272086121) difere do último pedido (1797272070121) | reprovado — plano gravado (1797272112677) difere do último pedido (1797272096677) | reprovado — plano gravado (1797272090934) difere do último pedido (1797272074935) |
Som: o emulador roda com `-noaudio`. "Toque" = o app registrou que iniciou a reprodução (MediaPlayer). Isso NÃO prova que o som foi ouvido; a validação acústica é só em aparelho físico. Resultado do Android não vale para o iPhone.


## Tabela literal do controle positivo

## Simulação do descanso — commit `0e53ee3c5916`
**Veredito: críticos aprovados.** Critérios: `simulacao/criterios.json` v1 (definidos antes das execuções).
| Cenário | Crítico | Resultado | Rep 1 | Rep 2 | Rep 3 |
|---|---|---|---|---|---|
| s01-tela-ligada | sim | **aprovado** | aprovado disparo +50 ms / toque +190 ms | aprovado disparo +154 ms / toque +233 ms | aprovado disparo +126 ms / toque +314 ms |
| s02-tela-bloqueada | sim | **aprovado** | aprovado disparo +181 ms / toque +204 ms | aprovado disparo +110 ms / toque +100 ms | aprovado disparo +113 ms / toque +137 ms |
| s03-segundo-plano | sim | **aprovado** | aprovado disparo +91 ms / toque +112 ms | aprovado disparo +126 ms / toque +117 ms | aprovado disparo +97 ms / toque +108 ms |
| s08-cancelamento | sim | **aprovado** | aprovado | aprovado | aprovado |
| s09-alteracao-para-antes | sim | **aprovado** | aprovado disparo +40 ms / toque +65 ms | aprovado disparo +119 ms / toque +67 ms | aprovado disparo +106 ms / toque +93 ms |
| s10-outro-descanso-depois | sim | **aprovado** | aprovado disparo +63 ms / toque +75 ms | aprovado disparo +65 ms / toque +66 ms | aprovado disparo +55 ms / toque +80 ms |
| s11-dois-sucessivos | sim | **aprovado** | aprovado | aprovado | aprovado |
| s12-retorno-depois-do-fim | sim | **aprovado** | aprovado disparo +133 ms / toque +80 ms | aprovado disparo +91 ms / toque +107 ms | aprovado disparo +105 ms / toque +108 ms |
| s13-bloqueio-repetido | sim | **aprovado** | aprovado disparo +87 ms / toque +62 ms | aprovado disparo +84 ms / toque +67 ms | aprovado disparo +127 ms / toque +71 ms |
| s14-aumento-do-prazo | sim | **aprovado** | aprovado disparo +128 ms / toque +72 ms | aprovado disparo +105 ms / toque +71 ms | aprovado disparo +83 ms / toque +90 ms |
| s15-reducao-do-prazo | sim | **aprovado** | aprovado disparo +84 ms / toque +46 ms | aprovado disparo +73 ms / toque +58 ms | aprovado disparo +99 ms / toque +72 ms |
| s16-novo-descanso-outro-aluno | sim | **aprovado** | aprovado disparo +106 ms / toque +61 ms | aprovado disparo +98 ms / toque +74 ms | aprovado disparo +66 ms / toque +64 ms |
| s17-solicitacao-identica | sim | **aprovado** | aprovado disparo +78 ms / toque +44 ms | aprovado disparo +98 ms / toque +88 ms | aprovado disparo +67 ms / toque +76 ms |
| s18-alteracoes-sucessivas | sim | **aprovado** | aprovado disparo +84 ms / toque +75 ms | aprovado disparo +57 ms / toque +68 ms | aprovado disparo +102 ms / toque +107 ms |
| s19-cancelamento-e-novo | sim | **aprovado** | aprovado disparo +105 ms / toque +73 ms | aprovado disparo +119 ms / toque +83 ms | aprovado disparo +96 ms / toque +78 ms |
| s20-solicitacao-invalida | sim | **aprovado** | aprovado disparo +83 ms / toque +60 ms | aprovado disparo +74 ms / toque +53 ms | aprovado disparo +148 ms / toque +84 ms |
| s21-reagenda-tela-bloqueada | sim | **aprovado** | aprovado disparo +37 ms / toque +50 ms | aprovado disparo +114 ms / toque +63 ms | aprovado disparo +110 ms / toque +83 ms |
| s22-reagenda-segundo-plano | sim | **aprovado** | aprovado disparo +109 ms / toque +87 ms | aprovado disparo +87 ms / toque +69 ms | aprovado disparo +52 ms / toque +74 ms |
| s05-exatos-negados | não | **informativo** | informativo disparo +15083 ms / toque +15032 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15083 ms | informativo disparo +15087 ms / toque +15050 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15087 ms | informativo disparo +15053 ms / toque +15025 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15053 ms |
| s07-notificacoes-negadas | não | **informativo** | informativo — comportamento esperado com notificações negadas não está especificado; só medido | informativo — comportamento esperado com notificações negadas não está especificado; só medido | informativo — comportamento esperado com notificações negadas não está especificado; só medido |
| s24-som-configurado | não | **informativo** | informativo — o emulador não mostra qual arquivo de som tocou; só registra o som configurado no canal | informativo — o emulador não mostra qual arquivo de som tocou; só registra o som configurado no canal | informativo — o emulador não mostra qual arquivo de som tocou; só registra o som configurado no canal |
| s26-reagenda-exatos-negados | não | **informativo** | informativo disparo +15040 ms / toque +15030 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15040 ms | informativo disparo +15039 ms / toque +15027 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15039 ms | informativo disparo +15095 ms / toque +15051 ms — alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago; atraso medido 15095 ms |
| s27-reagenda-notificacoes-negadas | não | **informativo** | informativo — comportamento esperado com notificações negadas não está especificado; só medido | informativo — comportamento esperado com notificações negadas não está especificado; só medido | informativo — comportamento esperado com notificações negadas não está especificado; só medido |
Som: o emulador roda com `-noaudio`. "Toque" = o app registrou que iniciou a reprodução (MediaPlayer). Isso NÃO prova que o som foi ouvido; a validação acústica é só em aparelho físico. Resultado do Android não vale para o iPhone.


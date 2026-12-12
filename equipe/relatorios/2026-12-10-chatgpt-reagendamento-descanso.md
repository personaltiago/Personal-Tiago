# Reagendamento do descanso Android

**Escopo:** correção isolada em `AlarmScheduler.startWorkoutRest`, exceção explícita no teste de componentes protegidos e atualização dos hashes do código e dos testes em `release.json`; versões mantidas, sem pacote assinado, Firebase ou publicação.

## Investigação

A interface do professor inicia um descanso ao concluir uma etapa do treino e impede iniciar outra rodada enquanto um descanso do mesmo grupo ainda está em andamento. Não há um controle de edição direta do prazo ativo no fluxo consultado. A simulação do bridge, portanto, reproduz uma chamada nativa de baixo nível, e não uma ação de edição disponível na interface.

Mesmo assim, a ponte Android precisa tratar corretamente um novo prazo explícito. O código anterior ignorava qualquer chamada enquanto houvesse um prazo futuro, inclusive quando o novo prazo era diferente, e retornava sucesso para a interface.

## Alteração

- Uma repetição com o mesmo identificador e o mesmo prazo continua idempotente.
- Um prazo alterado substitui o agendamento ativo; a identidade de `PendingIntent` permanece igual, então o `AlarmManager` substitui o horário anterior.
- A entrega do alarme antigo é rejeitada porque o intent recebido não corresponde ao prazo persistido no `AlarmStore`.
- Não foi criada uma função de edição na interface. A correção trata apenas a chamada nativa explícita.

## Verificação

Incluídos testes Robolectric para redução, aumento, repetição idempotente, existência de um único alarme agendado e rejeição de entregas com prazo antigo.

O ambiente local não tem `gradle` nem `gradlew`; a execução local Robolectric não foi possível. O teste local `verify_avisos_relogio.py` passou com 71 verificações e confirmou a exceção de hash para `AlarmScheduler.java`. No CI, passaram o conjunto Robolectric, a simulação integrada no Android 14 para troca do descanso, a verificação de segurança e a regressão de conteúdo. A compilação geral do APK de teste permanece bloqueada antes da compilação Android: `playwright install --with-deps chromium` falha no runner Ubuntu 26 porque vários pacotes de fontes são indisponíveis. A compilação específica do app e da simulação Android 14 passou.

## Validação ainda necessária antes do merge

O teste integrado Android 14 que cobre a troca do descanso passou. As regras do projeto também exigem a simulação completa `simular-descanso.yml` e um teste no Xiaomi com a tela bloqueada para mudanças em `AlarmScheduler`; esses dois itens ainda não foram validados neste PR. Não há alegação de teste físico nem de que o som foi ouvido. Não mesclar até a revisão e as validações exigidas pelo responsável.

## Reversão

Fechar o PR ou revertê-lo por outro PR. Nenhum dado persistente da agenda é alterado por esta mudança.

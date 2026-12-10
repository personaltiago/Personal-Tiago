# Reagendamento do descanso Android

**Escopo:** correção isolada em `AlarmScheduler.startWorkoutRest` e atualização dos hashes do código e do teste em `release.json`, exigida pelo verificador do projeto; sem alteração de versão, pacote assinado, Firebase ou publicação.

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

O ambiente local não tem `gradle` nem `gradlew`; a execução local do teste não foi possível. No CI, o conjunto Robolectric passou, assim como a simulação integrada no Android 14 para troca do descanso, a verificação de segurança e a regressão de conteúdo. A compilação geral do APK de teste inicialmente parou porque o hash do `AlarmScheduler.java` ainda não estava atualizado em `release.json`; esse hash foi atualizado sem mudar versão e os checks serão repetidos.

## Validação ainda necessária antes do merge

As regras do projeto exigem a simulação do descanso e um teste no Xiaomi com a tela bloqueada para mudanças em `AlarmScheduler`. Este PR não declara validação física nem que o som foi ouvido. Não mesclar até a revisão e a validação exigidas pelo responsável.

## Reversão

Fechar o PR ou revertê-lo por outro PR. Nenhum dado persistente da agenda é alterado por esta mudança.

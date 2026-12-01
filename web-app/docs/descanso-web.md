# Descanso no site dos alunos — 30/11/2026

Pedido do Tiago: revisar contagem, toque atrasado ao voltar e ausência de aviso fora do site. Autorizada mudança no descanso web e publicação do site.

## Causa confirmada

No pacote público 1.12.323/429 (23135367 bytes, SHA-256 acffd9da4c1fff1421262a39abd64123546429e44d0e831a8c10e4813bf74917), ap-student-workout-audio verifica restUntil num setInterval de 500 ms e em visibilitychange. Quando o navegador suspende as tarefas da página, o play(rest) só ocorre na retomada. O teste com o bloco original reproduz o toque dez minutos atrasado. A contagem já usava prazo absoluto; agora é redesenhada imediatamente em início, parada e retorno à página.

## Alteração delimitada

boot.js adapta apenas a cópia exibida de index.html. APWorkoutAudio ganha restFile na cópia web para ler o áudio escolhido do aluno, incluindo opções extras, sem nova chamada de rede. O bloco ap-student-workout-audio da cópia exibida carrega student-rest.js. A exportação/publicação continua usando o pacote assinado original, sem mudança de bytes, assinatura, versão ou sequência. Professor e código Android não recebem o adaptador. API de áudio, Firebase, login e dados de alunos não são alterados.

O som final já está em um arquivo WAV finito, com o período de espera antes dele, iniciado no gesto de marcar a série ou iniciar o intervalo. O disparo do som deixa de depender de um callback JavaScript no fim. O sinal padrão conserva frequência e envelope do APCardio.beep; áudios escolhidos são decodificados localmente e mantidos no arquivo. O sinal de início existente (pause) continua passando pela API original.

Media Session fornece metadados e progresso ao sistema, quando suportado, sem atualizar/recriar uma notificação a cada segundo. Parar nos controles de mídia cancela o mesmo descanso, sem alterar séries. Com permissão concedida, há uma notificação silenciosa com horário de término e botão de permissão por gesto do aluno. O clique reabre /app/. A notificação não é um agendador: o horário de término é informação estática.

Cancelamento, novo intervalo, troca de conta e pagehide liberam mídia, URL temporária e aviso pendente. Não existem novos arquivos persistidos no telefone nem cópia do áudio no localStorage. Erro de gravação não inicia áudio. Preferência de som e bloqueio de acesso são respeitados. Avisos antigos não são tocados após 1,5 segundo de atraso; a marca de conclusão continua persistida uma vez.

## Limites explícitos

É reprodução de mídia no navegador, não alarme nativo nem Web Push. Encerrar o navegador, perda de foco de áudio, economia de bateria ou suspensão pelo sistema ainda podem interromper a reprodução. Não foi validado em Xiaomi/Android nem Safari/iPhone físicos; não afirmar equivalência com o cartão nativo do professor. Um teste simulado de relógio/tarefas não comprova áudio no aparelho bloqueado.

Para limitar memória, arquivo de espera é preparado até 10 minutos. Áudios personalizados com duração maior que 60 segundos preservam a reprodução original em primeiro plano em vez de gerar um grande WAV. Nesses casos a interface informa que precisa ficar aberta. Mudança de relógio, perda de foco de áudio e descarte completo da página não passam a ser alarmes garantidos. Não há servidor de notificações, novas chaves, serviços externos ou cron neste patch.

## Verificação

- Build e validate ESM aprovados.
- Suíte de 15 arquivos Node: login-session, registration-notices, teacher-agenda, photos, workouts, feedback, student-evolution, workout-audio, workout-audio-options, updates, hosted-release, android-installer, security, student-rest e student-rest-adapter: todos aprovados, Firebase/R2 fictícios.
- AGENDA_AUDIO_WEB=1 node tests/workout-audio-options.mjs: aprovado, incluindo seleção extra real, mudo e padrão pelo restFile inserido pelo boot.js.
- AGENDA_REST_BUNDLE=<cópia pública validada> node tests/student-rest.mjs: reproduz o defeito original 1.12.323 e testa correção, waveform, término único, callback ended atrasado, cancelamento, troca de conta, mudo, falha de gravação e reprodução recusada.
- AGENDA_REST_BUNDLE=<cópia pública validada> node tests/student-rest-adapter.mjs: aprovado; pacote original imutável, professor fora do adaptador, API incompatível preserva código anterior.
- Chromium via preview do Sites, somente aluno fictício: início em 00:06, término e cancelamento conferidos. Não representa teste de tela bloqueada do celular.

## Distribuição e retorno

Muda a infraestrutura web, sem novo pacote .agenda.json; conteúdo permanece 1.12.323/429. Cache público passa de agenda-personal-web-shell-v9 para agenda-personal-web-shell-v10. Reabrir o site depois de finalizar o treino carrega o novo adaptador. Não limpar dados nem reinstalar. Voltar à publicação 49 do Sites reverte esta alteração sem restaurar/apagar registros.

As fontes web e scripts de preparação são a parte revisável no GitHub. worker/index.js contém WEB_ASSETS gerado por npm run build; o pacote do Sites é construído a partir dessas mesmas fontes e contém o Worker atualizado.

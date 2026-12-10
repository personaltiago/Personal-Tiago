# Simulação do descanso — ChatGPT — 10/12/2026
Branch: chatgpt/simulacao-permissoes-isoladas; base PR #231, commit 3ebb6ecd852087fdaa5b9ad970548f6ac9c91f2b. Sem nova versão, sequência, assinatura ou publicação.
Pedido do Tiago: retomar a ordem de execução, exclusivamente infraestrutura de testes.
[V] Execução 48563366161: três instrumentações interrompidas; compilação e coleta aprovadas. Artefato rep-1 (16414641729), logcat 14:09:34 UTC: Android revogou SCHEDULE_EXACT_ALARM e matou o processo-alvo em s05. Os três primeiros cenários produziram relatórios completos. Não é prova de defeito do cronômetro.
Correção: perfis de permissões configurados fora da instrumentação, em três grupos (10+1+1), confirmação real das permissões no Java; quantidade exata de testes por grupo e estado de saída obrigatórios. O avaliador também reprova falha observada em cenário informativo e não aprova relatório informativo ausente, estado de instrumentação ausente ou campo completo não booleano.
Critérios e tolerâncias originais inalterados. Nenhum arquivo funcional do app tocado. Som ouvido, iPhone, encerramento comum do processo e teste físico continuam pendentes. A execução anterior não será descartada nem reclassificada como sucesso.
Testes: três novos casos sintéticos no avaliador; CI de três repetições e regressão pendentes de execução no novo commit. Nenhum teste físico realizado.
[A] Autorização para preparar e testar em PR, sem merge. [H] A correção deve evitar a morte do processo por revogação; verificar no emulador.
Reversão: fechar PR sem merge ou reverter o commit em branch. Área de risco: infraestrutura de simulação do descanso, sem alterações funcionais.

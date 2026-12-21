# Retomada da ficha de treino — ChatGPT — 20/12/2026

Revisão conjunta com Cláudio no branch `claude/retomada-ficha-391`. Base `0142485`, conteúdo 1.12.390/496. A numeração 1.12.391/497 é prevista e depende da referência do #334. Não há pacote novo neste PR.

## Pedido e escopo

Tiago pediu um rascunho compartilhado para investigar o bloqueio da tela de treino ao desbloquear o Xiaomi. Segundo o relato, em Mais o primeiro gesto funciona. No treino demoram tanto a rolagem como o botão Voltar, inclusive offline.

O PR adiciona [scripts, medições e reprodução](../testes/navegador/retomada-ficha-391/LEIA-ME.md) e registra o ensaio em ESTADO.md. Nenhum arquivo do aplicativo, pacote, fluxo ou manifesto é alterado. Nenhuma funcionalidade é removida.

## Proposta para revisão

O evento de visibilidade chama `refreshAgendaState`, que pode chegar a `renderWorkoutDay` por `renderAll`. Para cada exercício a orientação e o vídeo podem voltar a consultar o catálogo. A proposta monta a lista sob demanda uma única vez por desenho e cria um índice por nome e apelidos quando necessário. Os cartões compartilham a consulta local. O próximo desenho começa com uma nova consulta.

O protótipo antigo substituía funções globais temporariamente. A nova proposta passa a consulta como parâmetro. A primeira leitura ocorre dentro dos caminhos que permitem resolver itens removidos do catálogo visível. Um nome coincidente em vários itens mantém todos os candidatos em ordem. O mesmo item com apelidos equivalentes entra apenas uma vez.

As substituições em memória atingem o script principal de `professor.html`, fora de blocos `ap-*`. Uma futura atualização deverá declarar `#fora-dos-blocos` e conferir novamente os hashes de autorização. O ensaio preservou os 134 blocos de script e estilo com ID `ap-*` comparados. Não se altera o gerenciamento dos cronômetros, alarmes, dados ou permissões.

| Artefato | SHA-256 |
|---|---|
| Base sem assinatura na raiz | `eb897904a8a26f04e75d8a910600beae9c9ec2cc36cc7f787f3d4e0ca5e6d84f` |
| Professor original | `a3f8f66213276c595f3d51919a3b4fac7ce15964f28f7e811d7cbeae76c58842` |
| Professor experimental em memória | `7dbbda8deb61079cac321167a729897e9df885279108be2f6e0fb3f0fc1d7305` |

## Verificado em Chromium [V]

Medianas do tempo de processamento síncrono e da leitura de layout, em milissegundos. A ordem foi alternada em cada par. A ponte simulada retorna imediatamente. Não converter esses números em tempo no Xiaomi.

| Ficha | CPU | Pares | 1.12.390 | Proposta |
|---|---|---:|---:|---:|
| Sem vínculo | Normal | 10 | 197,3 | 75,2 |
| Sem vínculo | Limitada 4× | 5 | 919,8 | 338,0 |
| Vinculada, sessão ativa | Normal | 10 | 169,3 | 75,7 |
| Vinculada, sessão ativa | Limitada 4× | 5 | 768,5 | 380,2 |

Nos dois cenários, as montagens do catálogo caíram de 24 para 1. As chamadas a `workoutSearchKey` passaram de 68.976 para 2.183 sem vínculo e de 51.680 para 2.231 com vínculo. A comparação da ficha passou nos 30 pares.

Os 17 estados do teste de mudanças coincidiram. Os quatro casos adicionais cobrem apelidos de item retirado da vitrine, homônimos sem vínculo, vínculo explícito e instruções e vídeo próprios. O controle negativo detectou a instrução antiga após renomear o exercício.

## Hipóteses e limites [H]

Há evidência de custo na ficha. A causa dos 2 a 3 segundos no aparelho permanece em aberto. O Painel precisa de investigação separada. A simulação não exclui custo na ponte de alarmes. Comparar gestos e toque em Voltar no Xiaomi com mesma ficha e rede, incluindo descanso ativo, retorno após 15 e 120 segundos, troca real de conta de teste, bi-set, vídeos e edições em curso. Medir o primeiro quadro responsivo.

## Autorização e reversão [A]

O escopo autorizado é a revisão em rascunho. A proposta fica em memória durante os testes. Encerrar o teste descarta a cópia. Não há instalação ou reversão no aparelho. Assinatura, publicação, mesclagem e APK ficam fora deste trabalho.

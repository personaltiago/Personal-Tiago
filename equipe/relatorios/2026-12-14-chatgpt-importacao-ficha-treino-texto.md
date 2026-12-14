# Importação de ficha completa de treino por texto — ChatGPT — 2026-12-14
Branch / commit / versão: chatgpt/importacao-ficha-treino-completa / patch professor 1.0.0 sobre referência 1.12.368/474.
Pedido do Tiago: ao colar uma prescrição completa, importar os dados do aluno, orientações, cardio e demais informações relevantes para a ficha.
Arquivos e blocos alterados: tools/treino-texto/parser.js, tools/treino-texto/professor.js, tools/treino-texto/professor.css; módulos ap-treino-texto e ap-treino-texto-css no patch AgendaPersonal-Importacao-Ficha-Treino-Completa-Para-Revisar.agenda.json.
O que se perde (se algo): observações profissionais não são enviadas à ficha do aluno; ficam somente no armazenamento local do aparelho do professor. Se trocar de aparelho, essas observações não acompanham a ficha. O texto original não é guardado.
Verificado [V]: hash anterior dos módulos confere com manifesto canônico; hashes de conteúdo novo calculados; fontes conferidas contra a referência atual. O CI executou 18/18 testes oficiais da referência, mas o verificador de patch e o mecanismo real de atualização reprovaram: os módulos de importação não estão na lista de componentes autorizados para a área Professor e falta o registro de alteração autorizada. Portanto, o patch ainda não é instalável no APK atual. Teste funcional específico não foi realizado.
Aprovado [A]: escopo solicitado pelo usuário nesta conversa; sem autorização para merge, assinatura ou publicação.
Hipóteses [H]: orientações gerais, progressão, volume e instruções por dia devem aparecer nas Orientações da ficha do aluno; observações do professor permanecem privadas.
Áreas de risco tocadas: fichas | armazenamento | atualizações.
Como reverter: retirar o patch e reverter os três arquivos-fonte nesta branch; não requer migração nem alteração de dados existentes.

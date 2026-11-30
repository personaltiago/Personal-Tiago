# Privacidade — decisões e pendências

`privacidade.html` e `termos.html` continuam identificados como minutas, sem aprovação jurídica. Após a integração do PR #72, o job GitHub Pages `deploy` concluiu com sucesso no run `46304756410`; a publicação foi automática pelo fluxo existente, não iniciada nesta revisão. O endereço publicado não foi reaberto nesta sessão. As páginas descrevem o tratamento conhecido e não inventam endereço, CNPJ ou e-mail.

| Decisão necessária | Por que impede encerrar a revisão |
|---|---|
| Canal público de contato | Tiago Lima confirmado. No pacote 1.12.320, as funções WhatsApp usam o telefone do aluno ou abrem compartilhamento sem destinatário; não há número fixo de contato do responsável no código analisado. Confirmar o número correto e disponibilizar acesso a ex-alunos |
| Finalidade e base legal por categoria | Dados de saúde exigem enquadramento específico; não presumir consentimento ou tutela da saúde |
| Retenção das demais categorias e execução da limpeza | Fotos e avaliações de inativos têm prazo definido abaixo. Definir tratamento de cadastro, financeiro, cópias e backups |
| Atendimento a menores e representação do responsável | Confirmar se ocorre e definir fluxo adequado |
| Fornecedores, regiões e transferências internacionais | Conferir configuração, contratos e mecanismos aplicáveis, sem prometer localização brasileira |
| Cobrança online, cancelamento e reembolso | Definir conforme serviço/contrato real, sem inventar termos comerciais |
| Direitos sobre fotos ilustrativas e imagens dos alunos | Inventariar origem/licença e autorização para uso/publicação separada do serviço |

Fluxo de direitos: receber pedido no canal privado, confirmar identidade de forma proporcional, localizar registros locais e nuvem, fornecer acesso/correção/exclusão quando cabível, informar retenção necessária, registrar conclusão sem expor dados em GitHub. Excluir um documento de perfil não apaga automaticamente Firebase Auth, subcoleções, snapshots históricos R2, fotos ou backups. O processo deve abranger cada destino; não foi implementada exclusão destrutiva em lote sem conhecer a política de retenção.

Não inserir checkbox genérico de concordância como substituto de base legal. Não instalar banner de cookies sem inventariar tecnologias e finalidades: existem armazenamento necessário para sessão/offline e serviços de nuvem; não se confirmou rastreamento publicitário nos componentes examinados. Acessibilidade foi verificada no fluxo alterado em viewport móvel, com labels, foco visível e mensagens de status, sem auditoria integral WCAG.

Referência: [Direitos dos titulares — ANPD](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares). A minuta precisa de conferência jurídica e dos dados operacionais antes de ser tratada como política definitiva.

## Decisão do responsável sobre fotos e avaliações

Tiago Lima definiu um mês para conservar fotos e avaliações de alunos inativos. O marco é `archivedAt`, gravado quando o aluno entra em Arquivados, inclusive quando o arquivamento ocorre automaticamente por mensalidade vencida. Usar um mês de calendário, com ajuste para o último dia do mês seguinte quando necessário. A reativação durante esse período permite retomar o histórico disponível e cancela a limpeza programada.

Este registro atualiza a minuta e os requisitos. A limpeza automática ainda precisa ser implementada e validada nos destinos locais, nuvem e backups antes de prometer exclusão automática aos alunos. Registros antigos sem `archivedAt` devem ficar preservados até uma revisão manual. Registros sujeitos a obrigação de guarda devem ser tratados conforme a obrigação aplicável. A decisão não fixa prazo para cadastro ou financeiro.


## Serviço de vídeo externo

A revisão estática da cópia Android disponível encontrou o player IFrame oficial do YouTube. Ao abrir o player, o aplicativo se conecta ao serviço do YouTube/Google, que informa tratar dados básicos para renderizar player/vídeo, verificar disponibilidade e restrições e prevenir fraude/abuso. O tratamento pelo provedor e a possível transferência internacional precisam constar na transparência ao usuário e ser avaliados conforme a configuração real. A cópia examinada oculta controles padrão (`controls=0`); isso está registrado como pendência de conformidade, sem remoção do player. A revisão não confirma que a cópia seja a versão canônica atual. Termos e política de privacidade do provedor: https://www.youtube.com/t/terms e https://policies.google.com/privacy.

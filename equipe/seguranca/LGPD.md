# Privacidade — decisões e pendências

`privacidade.html` e `termos.html` são minutas explícitas, não certificação jurídica. Não foram publicados. Informam o tratamento conhecido e o canal direto já existente com o professor, sem inventar endereço, CNPJ ou e-mail de atendimento.

| Decisão necessária | Por que impede encerrar a revisão |
|---|---|
| Link público do contato | Tiago Lima confirmado como responsável e WhatsApp existente do app como canal. Conferir o número no código e disponibilizar acesso também para ex-alunos |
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

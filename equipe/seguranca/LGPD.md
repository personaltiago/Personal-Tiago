# Atendimento de privacidade • Agenda Personal

Revisão de 27/12/2026. O cadastro público já oferecia páginas em formato de minuta. Esta revisão prepara a substituição e o contato direto sem exigir conta. Antes da publicação, o responsável deve confirmar as finalidades, os critérios de guarda, os fornecedores e o procedimento abaixo. A proposta não certifica conformidade.

## Registro de operações

Aplique a hipótese somente quando os requisitos dela estiverem presentes. Os artigos são da [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm). Separe o acompanhamento contratado de usos facultativos. Não atribua à criação da conta autorização para tratar dados de saúde.

| Informação e uso mínimo | Enquadramento a verificar | Retenção e destino |
|---|---|---|
| Nome, e-mail de login, telefone para vínculo e contato, data de nascimento para idade e responsável | Art. 7º, V, quando necessários à solicitação do titular ou à execução do contrato. Justificar o uso de data completa em vez de faixa etária. | Rever na recusa, desistência ou término. Conferir Auth, perfil no Firebase, agenda e cópias. |
| Senha e confirmação | Art. 7º, V, para autenticação. Usar Firebase Auth, sem copiar a senha para o perfil ou suporte. | Revogar acesso e revisar a conta separadamente. Nunca registrar a senha. |
| Gênero e foto de perfil | O aluno pode optar por não informar. Se facultativos, comprovar escolha livre, finalidade informada e possibilidade de retirada, art. 7º, I. Remover se não houver finalidade demonstrável. | Até retirada ou fim da finalidade. Verificar cópias. Não usar para publicidade nem reconhecimento biométrico. |
| Plano, agenda, presença, fichas, cargas e retornos comuns | Art. 7º, V, apenas para administrar o acompanhamento. Se o texto revelar saúde, aplicar a linha de dados sensíveis. | No fim do vínculo, revisar a necessidade de guarda. Conferir aparelhos, documentos, registros da conta e exportações. |
| Saúde, limitações, lesões, dor, medicação, histórico, medidas e imagens que revelem saúde | Art. 11, I, quando houver consentimento específico, destacado e válido. Guardar a versão, a declaração recebida, data e eventual revogação. Não condicionar o serviço a dados dispensáveis. | Revisar ao fim da finalidade ou na revogação. Para fotos e avaliações arquivadas, observar a regra de um mês abaixo. Conferir também WhatsApp e galeria. |
| Dados de menor e nome do responsável | Art. 14 e melhor interesse, além da hipótese cabível. Verificar representação de modo proporcional. Quando se usar consentimento para criança, obter o específico e destacado de ao menos um responsável. | Reavaliar na mudança de responsável, maioridade e encerramento. A marcação da ficha sozinha não prova representação. |
| Mensalidades, recibos e comprovantes | Art. 7º, V, para cobrança contratada. Art. 7º, II, quando houver obrigação identificada. Aplicar o inciso VI apenas quando cabível. | Restringir à documentação exigida. Definir com o contador a obrigação, o marco inicial e o vencimento por tipo de registro. Não aplicar cinco anos a tudo. |
| Identificadores de exclusão, sinal de limpeza e registro de atendimento | Verificar arts. 7º, II, 18 e 46 conforme obrigação concreta. Identificadores indiretos ainda podem identificar pessoas. | Revisar enquanto necessários para impedir restauração ou comprovar atendimento. A proposta histórica de 12 meses não autoriza apagar marcadores. |

**Fornecedores.** Inventariar Google/Firebase, GitHub Pages, WhatsApp, hospedagem anterior, destino dos backups e eventuais operadores. Validar papel, contrato, região e mecanismo aplicável a transferências internacionais (arts. 33 a 36). Sem imagens para divulgação sem autorização própria: [mensagem pronta](AUTORIZAR-FOTO.md).

## Procedimento de atendimento

Para o dia a dia, usar os passos curtos: [cópia dos dados](ATENDER-COPIA.md) e [exclusão](ATENDER-EXCLUSAO.md).

1. Receber no canal privado, inclusive de ex-aluno. Confirmar recebimento e escopo. Registrar em local restrito o protocolo, data, tipo e prazo. Nunca em issues, logs de CI ou comentários públicos. Verificar identidade com o mínimo necessário, sem senha.
2. Para confirmação ou acesso, observar a resposta simplificada imediata ou declaração completa em até 15 dias, conforme art. 19. Não aplicar esse prazo automaticamente a todos os direitos. Entregar só os dados do titular por canal validado. Revisar informações sobre terceiros em aulas compartilhadas.
3. Para corrigir, conferir o valor salvo também do lado do professor. Tratar e-mail de login separadamente. Registrar revogação e parar os usos dependentes dela. Informar destinatários sobre correção, eliminação, anonimização ou bloqueio conforme art. 18, § 6º.
4. Para exclusão, conferir o vínculo e distinguir arquivamento, revogação e exclusão definitiva. Verificar obrigações de guarda e explicar retenções (arts. 15 e 16). Usar o fluxo existente somente após autorização específica. Não apagar uma conta que voltou a ficar ativa. Não excluir registros de terceiros ou comprovantes obrigatórios.
5. **Fotos e avaliações de arquivados.** Calcular um mês civil desde archivedAt, limitado ao último dia do mês de destino. Exemplo de 31/01/2027 até 28/02/2027. Reativação antes do prazo cancela a revisão programada. Sem data, conferir manualmente. Revisar a fila de vencimentos em cada dia de atendimento. A limpeza de fotos não autoriza excluir o cadastro inteiro.
6. **Login e cópias.** Conferir marca de conclusão e bloqueio de restauração, documentos, revisões da conta e partes órfãs. Revisar login após a espera operacional de 30 dias do procedimento administrativo existente. Não usar atalho para pular a espera. Revisar cada cópia externa, backup exportado, mídia, conversa e armazenamento legado. Restringir cópias ainda necessárias. Registrar prazo da próxima revisão e impedir reinclusão na restauração. O teste de restauração precisa ser feito com dados fictícios. Dispositivo offline e arquivos em poder de terceiros exigem acompanhamento separado.
7. Responder com o que foi atendido, fundamento e critério de guarda do que permanecer, eventuais pendências, próximo retorno e canal de contestação. Não registrar conclusão integral sem evidência por destino.

## Conferência de leitura de um único caso

No ambiente administrativo autorizado com Node 22 ou superior, dependências do projeto instaladas em firebase/functions e identidade com acesso de leitura, usar primeiro em caso fictício. O utilitário rejeita outro projeto e emuladores para não misturar fontes. Não fornece poder de exclusão. Sem conta de login, aplicar a conferência manual do registro de excluídos.

```bash
read -r -s -p "UID a conferir " aluno_uid
printf '\n'
printf '%s' "$aluno_uid" | node equipe/seguranca/conferir-exclusao.cjs agenda-personal-bdb58
resultado=$?
unset aluno_uid
printf 'Resultado %s\n' "$resultado"
```

Código 0 indica ausência de pendência apenas nos caminhos consultados. Código 1 indica consulta inconclusiva. Código 2 indica pendência. O utilitário confere marcador, perfil, sessões, feedback, treino, foto, evolução, registros de bloqueio da restauração, sinal de limpeza e existência do login. Não examina revisões completas, pagamentos, aparelhos, exportações ou WhatsApp. Não atesta que o aparelho recebeu o sinal.

## Revisão de segurança antes da publicação

- Comparar as [regras ativas](COMPARAR-REGRAS-CLOUD-SHELL.md) com a revisão candidata. A evidência de 24/12 confirma o Firestore naquela data. Não cobre permissões administrativas, multifator nem App Check.
- No console, revisar proprietários, editores, contas de serviço, recuperação e verificação em duas etapas. Registrar apenas resultado e data, sem credenciais ou capturas de contas.
- Em [App Check](https://firebase.google.com/docs/app-check/enable-enforcement?hl=pt-br), conferir aplicativos web e Android, métricas por serviço e compatibilidade dos clientes. Antes de exigir tokens, homologar cadastro, acesso, sincronização e recuperação. Não ativar bloqueio se clientes legítimos ainda chegam sem atestado.
- Validar isolamento e restauração com dados sintéticos. Conferir cópia manual e envio em Android e iPhone. Registrar decisões faltantes em canal privado. Publicar somente depois de revisar os textos dos dois repositórios.

[Orientação da ANPD](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares) · [Plano técnico de exclusão e limites históricos](../exclusao-aluno/PLANO.md)

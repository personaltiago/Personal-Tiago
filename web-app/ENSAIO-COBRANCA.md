# Complemento do ensaio de cobrança

Pedido do Tiago, 30/11/2026. Esta branch complementa chatgpt/ensaio-cobranca-inadimplencia.

O conteúdo de ensaio publica o campo privado usuarios/{uid}.agendaAccess.blocked junto com a ficha. O serviço web consulta esse mesmo perfil no Firestore antes de atender as rotas do aluno. O gerador scripts/build-payment-worker.mjs acrescenta a condição em approvedStudent ao emitir dist/server/index.js. O build.sh usa esse gerador, que exige a âncora exata da validação de vínculo e falha se ela mudar. A fonte worker/index.js e seus recursos grandes permanecem preservados. O teste importa o Worker emitido e exige a recusa das rotas bloqueadas.

A tela de pagamento continua obtendo os dados mínimos pelo próprio perfil do aluno. O serviço não recebe a chave Pix ou o valor por parâmetro do aluno. O campo não pode ser alterado pelo aluno nas regras propostas.

Teste local executado, node web-app/tests/security.mjs. A suíte anterior passou e as 7 rotas adicionais recusaram o aluno bloqueado. Foram simulados Firebase e armazenamento, sem dados reais.

A implantação integrada exige revisar conteúdo, serviço e regras Firestore. Este PR é rascunho e não publica o site. Reversão antes da homologação é descartar o rascunho.

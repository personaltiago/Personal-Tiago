# Encerramento da auditoria

## Implementado / verificado localmente

- [x] Validação do cadastro e erros seguros.
- [x] CSP com hashes e bloqueio de script inline injetado no Chromium.
- [x] Regras de autorização versionadas e testes negativos no emulador Firestore.
- [x] Testes dos avisos existentes preservados.
- [x] Ferramenta opcional para proteger/restaurar JSON exportado.
- [x] Scanner de credenciais de alta confiança sem imprimir valores.
- [x] CI sem segredos e documentação de permissões/rollback.
- [x] Minutas de privacidade/termos identificadas como tal.
- [x] API web analisada integralmente; proposta em PR separado.

## Necessário para encerrar em produção

- [x] Ler integralmente as regras publicadas e comparar os caminhos autorizados (usuarios e treino atual; demais negados).
- [x] Conferir a versão ativa das regras do Firestore: iguais às da `main` (SHA-256 `a7d9aff2…`), byte a byte em 24/12/2026 e, em 29/12/2026, por leitura das capturas do Tiago (linhas 1 a 337, sem diferença encontrada).
- [x] Conferir política de senha, enumeração, cota de inscrição, provedores e domínios no console Auth.
- [x] MFA da conta proprietária do Firebase: duas etapas ativas (desde 9/out) e é a única pessoa com acesso humano ao projeto, como Proprietário. Conferido no painel e na conta em 29/12/2026.
- [x] Conferir IAM e recuperação de conta: feito por capturas do Tiago em 29/12/2026. Uma única pessoa, proprietária; duas contas de serviço do projeto (a do Firebase, sem chave; a que publica o site, com uma chave de 02/12). Cópia local da chave apagada. Conta principal e Gmail de recuperação com duas etapas, chaves de acesso e códigos de reserva.
- [x] Senha forte exigida pelo Firebase em conta nova e troca de senha: 8 ou mais caracteres, com maiúscula e minúscula. Ligada pelo Tiago e conferida no endereço público da política em 29/12/2026 (`enforcementState: ENFORCE`; a troca forçada no login não aparece ligada). Falta confirmar que uma conta antiga com senha fraca continua entrando.
- [ ] Registrar/configurar App Check ou proteção antiabuso compatível nos clientes. Recomendação de 29/12/2026: não ligar agora (motivos e gatilhos em `ESTADO.md`).
- [ ] Configurar rate limit de infraestrutura / proteção antes da autenticação.
- [x] Proteger a `main` do repositório do cadastro (`agenda-personal-distribuicao`): regra “Proteger main” ativa, criada pelo Tiago e conferida pela API em 29/12/2026. Exige pull request (0 aprovações), impede apagar a `main` e reescrever o histórico, sem exceções.
- [x] Aviso de queda do site (vigia externo, UptimeRobot, plano grátis): dois monitores criados pelo Tiago e no ar (“Up”) no painel em 29/12/2026, a cada 5 minutos, com aviso por e-mail. Um vigia o `versao.json` do site do aluno; o outro, a página do cadastro. O envio do aviso numa queda real ainda não foi testado.
- [x] Site do aluno em aparelho real, Android: entrar com conta de aluno, continuar conectado depois de fechar, treinar em modo avião e o treino com a nota chegar ao professor quando a conexão volta. Testado e confirmado pelo Tiago em 29/12/2026.
- [ ] Repetir o mesmo teste em iPhone.
- [x] Backup com senha do app: confirmado pelo Tiago no aparelho dele em 01/01/2027 e, com dados inventados, pelos testes na 1.12.434 (`BACKUP.md`). Falta restaurar em outro aparelho.
- [x] Caminho para o aluno pedir a exclusão da conta: Perfil → “Excluir conta”, no ar. Abre o WhatsApp do professor com o pedido; não apaga nada. Testado pelo Tiago no Android dele em 29/12/2026, com o app do aluno: abriu o WhatsApp no número dele, com o pedido e o nome escritos. Falta testar em iPhone. O procedimento de exclusão continua aberto, abaixo.
- [x] Exigir checks na `main` do Personal-Tiago: `regressao`, `fumaca` e `credenciais` (esta incluída pelo Tiago), conferido pela API em 29/12/2026. Revisão do proprietário ligada, com 0 aprovações exigidas: na prática, quem decide é o Tiago ao autorizar cada merge. `seguranca` e `avisos` não rodam em todo PR e não devem ser exigidas.
- [x] Etapa manual na assinatura automática: o Tiago decidiu não incluir (29/12/2026: “Deixa como está sempre vai ser só eu”). Rever se outra pessoa passar a poder mesclar.
- [ ] Confirmar controlador/contato, bases legais, retenção, menores e fornecedores.
- [ ] Completar procedimento de acesso/exclusão abrangendo nuvem, históricos e backups. Passo a passo da exclusão em `ATENDER-EXCLUSAO.md` (29/12/2026), conferido no código; o passo a passo completo ainda não foi seguido; faltam os prazos legais. Servidor antigo do ChatGPT apagado pelo Tiago em 30/12/2026 (prints da lista antes e depois), e também os projetos antigos de anamnese e avaliação (confirmado por escrito, sem print). Pedido de cópia dos dados: passo a passo em `ATENDER-COPIA.md` (30/12/2026), conferido no código e ainda não seguido com pedido real. Regra definida por Tiago Lima: fotos e avaliações começam a contar um mês a partir de `archivedAt`, inclusive no arquivamento automático por mensalidade vencida. A reativação dentro do prazo cancela a limpeza. Aviso e botão no app do professor instalados pelo Tiago em 30/12/2026 (correção `professor-prazo-arquivados`, PR #432); quadro visto por ele no aparelho (print de 30/12/2026), apagar ainda não usado; backups baixados, galeria e WhatsApp continuam à mão.
- [ ] Validar direitos de uso das imagens e condições comerciais aplicáveis. As 17 fotos de referência das dobras e medidas (fonte Sanny e CREF4/SP) ficam, por decisão do Tiago em 30/12/2026: uso como consulta dele na hora de medir. Não há autorização escrita registrada, e o arquivo com elas também vai no site e no repositório público. Trocar por fotos próprias se ele quiser. Fotos de alunos em divulgação: não se aplica, o Tiago não posta (30/12/2026: “as fotos da pessoa não é para ser postada mesmo não”). Se um dia mudar, pedir autorização separada: a da anamnese vale só para avaliação. A opção de foto na avaliação física **fica**, por decisão dele no mesmo dia: usa quando o aluno quer e manda para ele no PDF. Não propor retirar. Faltam os vídeos.
- [x] Remover o domínio antigo `chatgpt.site` dos domínios autorizados do login: feito pelo Tiago em 29/12/2026, conferido pela consulta pública; login com Google testado depois por ele, no Android.
- [x] Procurar chaves e senhas no histórico público e nos APKs 1.204 e 1.217: nada encontrado em 29/12/2026 (limites em `ESTADO.md`).
- [ ] Auditar APK instalado, todas as telas e acessibilidade completa se incluídos no escopo final.

Não converter pendências em concluído apenas porque o código foi mesclado. Registrar PR, revisão, implantação e evidência de teste separadamente.

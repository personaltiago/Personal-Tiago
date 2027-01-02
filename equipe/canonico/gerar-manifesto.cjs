'use strict';
// Gera equipe/canonico/manifesto.json: a fonte canônica versionada do conteúdo do app e o manifesto das funcionalidades.
// Entradas (todas conferidas pelo SHA-256; nenhuma é escolhida pelo nome ou pelo número da versão):
//  - a cadeia de pacotes completos conhecidos (CADEIA), da raiz da main ou refeitos pelos geradores (291 e 292);
//  - as correções por área (agenda-patch) da raiz da main (CORRECOES);
//  - equipe/canonico/status-pacotes.json: o que se sabe de cada pacote (proposto, aprovado, assinado, publicado, instalado, validado),
//    escrito à mão, com a evidência.
// Saída: o pacote CANÔNICO (o último assinado E instalado, ver status), o hash de cada bloco dele por página e área, o histórico de hashes
// de cada bloco na cadeia (para reconhecer uma reversão), as funcionalidades (uma por passo da cadeia e uma por correção por área),
// com identificador estável, versão, blocos, hashes e dependências, e a situação de cada correção da main no canônico.
// Uso (da raiz):  node equipe/canonico/gerar-manifesto.cjs [--conferir]
//   --conferir: não grava; falha se o manifesto versionado não for exatamente o que seria gerado agora (usado no CI).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const L = require('./lib.cjs');

const SAIDA = path.join(__dirname, 'manifesto.json');
const STATUS = path.join(__dirname, 'status-pacotes.json');

// Cadeia de pacotes completos, em ordem. "origem": main (arquivo na raiz, achado pelo SHA-256 também no histórico) ou gerador.
const CADEIA = [
  ['1.12.273', 'AgendaPersonal-1.12.273-Modo-Telefone-Para-Assinar.agenda.json', '8aa7535dd99f1d982409414eebe4ff40dbec04b07218f8e3f8a4098baa833553', 'main'],
  ['1.12.274', 'AgendaPersonal-1.12.274-Aviso-Recuperacao-Para-Assinar.agenda.json', 'c897216aed77dd2921c52b72d93a0971fd97c375bc95873d3b806e34479f513e', 'main'],
  ['1.12.276', 'AgendaPersonal-1.12.276-Links-Cadastro-Instalacao-Para-Assinar.agenda.json', '3f0d4cc0b312c596abfe26019a6765d56e40a8270c8ee574861127b813019b65', 'main'],
  ['1.12.278', 'AgendaPersonal-1.12.278-Grupo-Turma-Para-Assinar.agenda.json', 'eb97ba3c234e3a70b83019b5dd23a331ecc2ec70e4ae09396b4c3db5675fd7a6', 'main'],
  ['1.12.281', 'AgendaPersonal-1.12.281-Links-Visual-Anamnese-Planos-Para-Assinar.agenda.json', '643f5f9b6713a9b6d9240a614c11900d09c926cc25d58414664ec1d0ed47899d', 'main'],
  ['1.12.282', 'AgendaPersonal-1.12.282-Feedback-Aluno-Para-Assinar.agenda.json', 'f505ad6ad109812251a467417dd94d05ef2e7052def9d80eefc87ea34ea4e15e', 'main'],
  ['1.12.283', 'AgendaPersonal-1.12.283-Alunos-Para-Aprovar-Para-Assinar.agenda.json', '1fe1c35fa54acea352a10e688cde5345b7f9c36f30cf99cd1f8b75762c688620', 'main'],
  // Atenção: o arquivo tem o nome do 1.12.284, mas o conteúdo é o 1.12.285 (sequência 391). Vale o conteúdo, nunca o nome.
  ['1.12.285', 'AgendaPersonal-1.12.284-Lista-De-Alunos-Para-Assinar.agenda.json', '87d7fd05c2fcf33e729c332773ec65ea058f56c156894bc9a2c65a4caa9c8442', 'main'],
  ['1.12.286', 'AgendaPersonal-1.12.286-Recados-Modo-Claro-Para-Assinar.agenda.json', '7de8a60cdbba5d3f17d3d4072e76bb823017ef7427edf97ff015ab22317621e8', 'main'],
  ['1.12.288', 'AgendaPersonal-1.12.288-Janelas-Como-Pagina-Para-Assinar.agenda.json', '1f9b66c8cb8af792ed661c435d46ba2ee172306e6f4b38c298e38836b2d29f15', 'main'],
  ['1.12.291', 'AgendaPersonal-1.12.291-Exercicios-Incluidos-Para-Assinar.agenda.json', '7153e570e9d7307536059ede5f179a2f4735ddbbee7eac9e200242a3e58a9fa0', 'gerador'],
  ['1.12.292', 'AgendaPersonal-1.12.292-Sino-Feedback-Para-Assinar.agenda.json', '82f41147ea8b47609483817506756ed1c1560c0dc7c718eed83b8e0224e687fb', 'gerador'],
  ['1.12.294', 'AgendaPersonal-1.12.294-Icone-Feedback-Para-Assinar.agenda.json', '2bf38cc59b48a663e00da9faf8d2feb7ca48ae186ff833500c0a0e68fea230e9', 'main'],
  ['1.12.295', 'AgendaPersonal-1.12.295-Feedback-Topo-Para-Assinar.agenda.json', '031b8a55010063925bc37d213ebe74d818d4c5249981f2d273a57f4ef1e20185', 'main'],
  // Subido na main em 20/11 (commit 9a86cc9; não gerado pelo Claude). Páginas idênticas a 295 + os dois complementos abaixo.
  ['1.12.298', 'AgendaPersonal-1.12.298-Feedback-Consolidado-Para-Assinar.agenda.json', '602b204bd7d93b460e4b9e9d1f8f12d89da18ffc6c5b7959105f6af778c87973', 'main'],
  // Gerado pelo Claude (tools/gerar-financeiro-imc-1.12.299.cjs, PR #28), subido pelo Tiago em 20/11 (commit 0f06f40).
  ['1.12.299', 'AgendaPersonal-1.12.299-Financeiro-IMC-Idade-Para-Assinar.agenda.json', '45e86b1368c86534abe4bb3c26bf34428feed7e23b2529f050ce214c644a671e', 'main'],  // Gerado pelo Claude (tools/gerar-duplicados-1.12.300.cjs, PR #28), subido pelo Tiago em 20/11 (commit 39c35e1); inclui o 1.12.299.
  ['1.12.300', 'AgendaPersonal-1.12.300-Pagamentos-Repetidos-Para-Assinar.agenda.json', 'c91d3a533b305c5bb518173094e93ea158f737e10b1107f23d12ee4db91496dd', 'main'],  // Gerado pelo Claude (tools/gerar-publicar-erro-1.12.301.cjs, PR #36), subido pelo Tiago em 21/11 (commit ee472a7).
  ['1.12.301', 'AgendaPersonal-1.12.301-Publicar-Barra-Erro-Para-Assinar.agenda.json', 'daf5e60ff1b08a780e4c6fbf339e24bee301772c684d4b94d6e00928c7fcb44f', 'main'],
  // Gerado pelo Claude (tools/gerar-nome-feedbacks-1.12.302.cjs) e entregue no PR junto com a classificação (fluxo novo: merge = upload).
  ['1.12.302', 'AgendaPersonal-1.12.302-Nome-Feedbacks-Para-Assinar.agenda.json', 'bb04ce6f59279e02d06dfd02c2c3ace762ca78f1bfaea4d0fa1e11b0036d59e1', 'main'],
  // Gerado pelo Claude (tools/gerar-cartoes-separados-1.12.303.cjs), entregue no PR junto com a classificação.
  ['1.12.303', 'AgendaPersonal-1.12.303-Cartoes-Separados-Para-Assinar.agenda.json', 'b865827a6bd69c9408067e02622f25124dbdcce9d3c9e767ae3cf00bb46791b4', 'main'],
  // Gerado pelo Claude (tools/gerar-icones-perfil-aluno-1.12.304.cjs), entregue no PR junto com a classificação.
  ['1.12.304', 'AgendaPersonal-1.12.304-Icones-Perfil-Aluno-Para-Assinar.agenda.json', '6bc7982e6e4b8daf4e32345d6cc287edf7ed9dbcbda81eb30ad59a21ea2cd1ef', 'main'],
  // Gerado pelo Claude (tools/gerar-arquivado-fora-da-agenda-1.12.305.cjs), entregue no PR junto com a classificação.
  ['1.12.305', 'AgendaPersonal-1.12.305-Arquivado-Fora-Da-Agenda-Para-Assinar.agenda.json', '691fbef2510b36ec9b1437c3728429d990378562fc1c32c1fc32a8f93928c536', 'main'],
  // Gerado pelo Claude (tools/gerar-arquivar-sem-pagamento-1.12.306.cjs), entregue no PR junto com a classificação.
  ['1.12.306', 'AgendaPersonal-1.12.306-Arquivar-Sem-Pagamento-Para-Assinar.agenda.json', 'e9c603aef95c53349efe402c13549c40e3ad4f1b5548c87e1ae5b5ee9082845e', 'main'],
  // Gerado pelo Claude (tools/gerar-carga-da-ficha-1.12.307.cjs), entregue no PR junto com a classificação.
  ['1.12.307', 'AgendaPersonal-1.12.307-Carga-Da-Ficha-Para-Assinar.agenda.json', '59e739f68b0a71bf7b7a97041b12a047a40106cf44f6b9cd2e8be20d77841119', 'main'],
  // Gerado pelo Claude (tools/gerar-feedback-cor-do-tema-1.12.308.cjs), entregue no PR junto com a classificação.
  ['1.12.308', 'AgendaPersonal-1.12.308-Feedback-Cor-Do-Tema-Para-Assinar.agenda.json', 'b077e1f0a38d25fddcbafa5e83522d01859cc1ebffd588fa08d62d7e8c9a366b', 'main'],
  // Gerado pelo Claude (tools/gerar-simbolo-feedback-1.12.309.cjs), entregue no PR junto com a classificação.
  ['1.12.309', 'AgendaPersonal-1.12.309-Simbolo-Feedback-Para-Assinar.agenda.json', '8bdf9e4ffa67bf3949355728a8ace532ab0ad89df89ef94d2fae7e8d2663be07', 'main'],
  // Gerado pelo Claude (tools/gerar-sons-e-alertas-1.12.310.cjs), entregue no PR junto com a classificação.
  ['1.12.310', 'AgendaPersonal-1.12.310-Sons-E-Alertas-Para-Assinar.agenda.json', '8a60b5d5c6cde7c0cc944de0a06675f3a278c0fcbe6df0348193bd0d5d75ff19', 'main'],
  // Gerado pelo Claude (tools/gerar-aviso-cadastro-1.12.311.cjs), entregue no PR junto com a classificação.
  ['1.12.311', 'AgendaPersonal-1.12.311-Aviso-Cadastro-Para-Assinar.agenda.json', 'e5613f6e85648b3b355eb3fd2c4196613a3d95e509b6369c79447f9e2c2240c7', 'main'],
  // Gerado pelo Claude (tools/gerar-aviso-local-1.12.312.cjs), entregue no PR junto com a classificação.
  ['1.12.312', 'AgendaPersonal-1.12.312-Aviso-Cadastro-Local-Para-Assinar.agenda.json', '8c5eb7b4bdf100456069eba71352737d62978547c2111d323940a56c27c8fabb', 'main'],
  // Gerado pelo Claude (tools/gerar-aviso-relogio-1.12.313.cjs), entregue no PR junto com a classificação.
  ['1.12.313', 'AgendaPersonal-1.12.313-Aviso-No-Relogio-Para-Assinar.agenda.json', 'b67ea8dc12c1a6629e2f4f0e5efdfd724b5a41dec1bef200a086161faa695ee5', 'main'],
  // Gerado pelo Claude (tools/gerar-treino-texto-1.12.314.cjs), entregue no PR junto com a classificação.
  ['1.12.314', 'AgendaPersonal-1.12.314-Treino-Por-Texto-Para-Assinar.agenda.json', 'c531474b5436f32f5c19561984f80369994b9c7876299f2c6db85ab8c469ecda', 'main'],
  // Gerado pelo Claude (tools/gerar-criar-treino-manual-1.12.315.cjs), entregue no PR junto com a classificação.
  ['1.12.315', 'AgendaPersonal-1.12.315-Criar-Treino-Manual-Para-Assinar.agenda.json', '8eafe5b7637350a1cb51c9b144fe74242990a80181ab6b9ffe012b730d3a165c', 'main'],
  // Gerado pelo Claude (tools/gerar-smartwatch-no-treino-1.12.316.cjs), entregue no PR junto com a classificação.
  ['1.12.316', 'AgendaPersonal-1.12.316-Smartwatch-No-Treino-Para-Assinar.agenda.json', '88c89220889ee15a769be5843537197c42b10aefe819a1f86e481421c07dc991', 'main'],
  // Gerado pelo Claude (tools/gerar-cronometro-livre-1.12.317.cjs), entregue no PR junto com a classificação.
  ['1.12.317', 'AgendaPersonal-1.12.317-Cronometro-Livre-Para-Assinar.agenda.json', 'c04ce773d24fd81603a6836a0aa2ed3b8d4e71ed7416f4769e4eac5656c81329', 'main'],
  // 1.12.319 (mesmo título) foi entregue pelo Tiago (28/11/2026), revisado pelo Claude e substituído pelo 1.12.320 antes de
  // qualquer mescla (8 das 22 fotos do guia estavam em PNG, 900x598, triplicando avaliacoes.html). Nunca subiu na raiz da main,
  // de propósito: subir um .agenda.json na raiz aqui dispara a assinatura automática (push na main, *.agenda.json), e o 1.12.319
  // nunca deveria ser assinado. SHA-256 do arquivo entregue (fora da cadeia): 4818b39778a37b9c06538c860d998556989b4138bd35c4d8b1a416251087827f.
  // Entregue pelo Tiago (28/11/2026) com equipe/canonico/alteracoes-autorizadas/1.12.320.json; mesmo conteúdo do 1.12.319, as 8 fotos
  // PNG grandes recodificadas em WebP sem perda, pixel a pixel idêntico (conferido pelo Claude). Sem o 1.12.318 registrado
  // separadamente — ver equipe/ESTADO.md e status-pacotes.json -> pendencias.
  ['1.12.320', 'AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json', 'd61bdc4b646f0ca48ecab75c9d81572abb83dabf69eb652851f937f54bea0400', 'main'],
  // Gerado pelo Claude (30/11/2026, tools/gerar-corrigir-lista-aprovacao-1.12.322.cjs) a partir da referência 1.12.320/426,
  // em resposta a bug urgente reportado pelo Tiago: "Alunos para aprovar" parava de carregar ("permissões do Firebase").
  // Corrige só a consulta Firestore de professor.html (adiciona where perfil=="aluno"); nada de Firebase/rules muda.
  ['1.12.322', 'AgendaPersonal-1.12.322-Corrigir-Lista-Aprovacao-Para-Revisar.agenda.json', 'ed9977a6621664cea2bb708d1c4c9d4e80657f1dc71915e915a91e59b92f758f', 'main'],
  // Gerado pelo Claude (30/11/2026, tools/gerar-pagamento-pendente-1.12.323.cjs) a partir da referência 1.12.322/428,
  // a pedido do Tiago: a tela de bloqueio do aluno arquivado por mensalidade em atraso passa a mostrar a chave Pix
  // do professor e um link de WhatsApp para avisar o pagamento, na cor que o aluno escolheu no app; nova seção
  // "Pagamento pendente" em Alunos (Gestão) para ver e desbloquear. Desbloqueio continua sempre manual.
  ['1.12.323', 'AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json', '6b5dec389abc2b9897ef18310dfb67089b8a6bc4cc67ad4422a2d8d07f53489d', 'main'],
  // Gerado pelo Claude (30/11/2026, tools/gerar-fichas-por-dia-1.12.324.cjs) a partir da referência 1.12.323/429, a pedido do
  // Tiago: sai a "Sequência A / B / C" das fichas (tudo por dia da semana, dias pela ordem onde faltavam) e o app do aluno
  // abre no treino do dia (ou no próximo).
  ['1.12.324', 'AgendaPersonal-1.12.324-Treinos-Por-Dia-Para-Revisar.agenda.json', '5b272f7afbcaeaf7ecbf90b3fa645a6c1c33a348b72fc34fe6d187a530e488f8', 'main'],
  // Gerado pelo Claude (30/11/2026, tools/gerar-treino-dupla-1.12.325.cjs) a partir da referência 1.12.324/430, a pedido do
  // Tiago: botão Dupla no treino do professor (intervalos do Aluno 1 e do Aluno 2) e instruções num botão só, começando ocultas.
  ['1.12.325', 'AgendaPersonal-1.12.325-Treino-Em-Dupla-Para-Revisar.agenda.json', 'e85b0a70898e7b5dc9ea181dfd0a60329278bd02c6d08f8af11548903d9143d3', 'main'],
  // Gerado pelo Claude (01/12/2026, tools/gerar-descanso-aluno-fora-do-app-1.12.326.cjs) a partir da referência 1.12.325/431,
  // pela issue #99: o fim do descanso do aluno passa a avisar fora do app (alarme nativo do APK ao sair do app).
  ['1.12.326', 'AgendaPersonal-1.12.326-Descanso-Aluno-Fora-Do-App-Para-Revisar.agenda.json', '5fa022be9a0722bf6370999c625ee96ca362be18940a288f666748b26142aa32', 'main'],
  // Gerado pelo Claude (01/12/2026, tools/gerar-dupla-com-nomes-1.12.327.cjs) a partir da referência 1.12.326/432, a pedido do
  // Tiago: nomes dos dois alunos no treino em dupla, no lugar de Aluno 1 e Aluno 2.
  ['1.12.327', 'AgendaPersonal-1.12.327-Dupla-Com-Nomes-Para-Revisar.agenda.json', '8f8590265064d03ef1933c1dc6cecc8cdeedba55d92a9b98083b6afecbeeba65', 'main'],
  // Gerado pelo Claude (01/12/2026, tools/gerar-aluno-so-dias-1.12.328.cjs) a partir da referência 1.12.327/433, a pedido do
  // Tiago: Meus treinos do aluno só por dia da semana (sem Treinos A–E nem "Treino A/B/C").
  ['1.12.328', 'AgendaPersonal-1.12.328-Aluno-So-Dias-Para-Revisar.agenda.json', '1d7ba57d61f29cfab7b425eca9b467cef36496bdf5ccd057fd9bceb53889930c', 'main'],
  // Gerado pelo Claude (01/12/2026, tools/gerar-avaliacao-automatica-1.12.329.cjs) a partir da referência 1.12.328/434, a pedido do
  // Tiago: avaliação física do professor aparece sozinha para o aluno (medidas, peso e composição; sem fotos).
  ['1.12.329', 'AgendaPersonal-1.12.329-Avaliacao-Automatica-Para-Revisar.agenda.json', '55cb17598062efdebffbc605c58a3ec19b29e97dcf4d977c1ee7c073c765d344', 'main'],
  // Gerado pelo Claude (02/12/2026, tools/gerar-contato-professor-1.12.330.cjs) a partir da referência 1.12.329/435, a pedido do
  // Tiago: aluno fala com o professor pelo WhatsApp e o ícone do grupo ganha o nome Grupo.
  ['1.12.330', 'AgendaPersonal-1.12.330-Contato-Professor-Para-Revisar.agenda.json', 'f816e36789fbcf0b3844016abdb3cb89c2fe789add815016e1aed971fb3851b3', 'main'],
  // Gerado pelo Claude (02/12/2026, tools/gerar-evolucao-sem-fotos-1.12.331.cjs) a partir da referência 1.12.330/436, a pedido do
  // Tiago: Evolução do aluno sem aba Fotos e sem prévia com dados fictícios.
  ['1.12.331', 'AgendaPersonal-1.12.331-Evolucao-Sem-Fotos-Para-Revisar.agenda.json', '3b94232ad74c7c6fa4aa9ec3ccea93bec7eb1c9854364b9c8e66c6fe77f16b3e', 'main'],
  // Gerado pelo Claude (02/12/2026, tools/gerar-bloqueio-atraso-1.12.332.cjs) a partir da referência 1.12.331/437, a pedido do
  // Tiago: mensalidade vencida bloqueia o aluno no dia seguinte, sem arquivar.
  ['1.12.332', 'AgendaPersonal-1.12.332-Bloqueio-Atraso-Para-Revisar.agenda.json', '5dff5dc95f8befc9bb834309cafe489ad799f34b7f1b4cebe4715a443f78d0f6', 'main'],
  ['1.12.333', 'AgendaPersonal-1.12.333-Evolucao-Primeira-Carga-Para-Revisar.agenda.json', 'fb4c07f6eb8c31cb282d5ac4e6035fd7b38f7f96e59c4c6018cd73ebcd6d8119', 'main'],
  ['1.12.334', 'AgendaPersonal-1.12.334-Servidor-Firebase-Para-Revisar.agenda.json', '8394e48653e7c6ca4ffc740a5ca9d2e28b6cd4f07329437f5a2380e47db83075', 'main'],
  ['1.12.335', 'AgendaPersonal-1.12.335-Evolucao-Media-Para-Revisar.agenda.json', 'a0552020647b139ee157c66b1c3d7486b67605e659a7ef4cc1535733602479aa', 'main'],
  ['1.12.336', 'AgendaPersonal-1.12.336-Publicar-Pelo-GitHub-Para-Revisar.agenda.json', 'bedc84bd67d5b07e436b1d626d86dedc08ace1ee4deb9dd0d357df1e44e1074b', 'main'],
  ['1.12.337', 'AgendaPersonal-1.12.337-Sem-Imagem-De-Fundo-Para-Revisar.agenda.json', '4f66d7a22f0aaefd449231b277778090c46d694cb8a2d325ebc54fe7c6484c38', 'main'],
  ['1.12.338', 'AgendaPersonal-1.12.338-Foto-Perfil-Firebase-Para-Revisar.agenda.json', '237639c56061e94f4c17f694ae1bdb3f92f0e9ca39d2652327836c07be720c99', 'main'],
  ['1.12.339', 'AgendaPersonal-1.12.339-Sons-Firebase-Para-Revisar.agenda.json', 'e4ecf321df027ea27efca5d085b0b2a4ca7f188c1ff53f1db0017932e85d16da', 'main'],
  ['1.12.340', 'AgendaPersonal-1.12.340-Lista-De-Sons-Para-Revisar.agenda.json', '0640a97499a7fb992eccf860b005c8d6a21a839a24d95d7cb49bd9f2e1148ea1', 'main'],
  ['1.12.342', 'AgendaPersonal-1.12.342-Evolucao-E-Devedores-Para-Revisar.agenda.json', '8b50f5032752356459e0dbb587abd9bae612a1385c07beb6150b8cbcc65219b7', 'main'],
  ['1.12.343', 'AgendaPersonal-1.12.343-Resumo-Anel-E-Trofeu-Para-Revisar.agenda.json', '9c498f43d9e92ebbfab576fd18f5b9fb309a74554a5698d5d603fe53dd5f944d', 'main'],
  ['1.12.344', 'AgendaPersonal-1.12.344-Aviso-Evolucao-Para-Revisar.agenda.json', 'fa92000810ec1c4d0ed43a5adcef4877a9ec60889600d6014b988328a148198b', 'main'],
  ['1.12.345', 'AgendaPersonal-1.12.345-Render-Leve-Para-Revisar.agenda.json', '97c83f9c55f58b759c207ef19ba090f35900b06a7711f29c8ea3d16e38b97ac2', 'main'],
  ['1.12.346', 'AgendaPersonal-1.12.346-Busca-Leve-Para-Revisar.agenda.json', 'a6f5f8e3706e39ee206167c011da3116a7b9fa26fdb0cd90b56a2ca492f11e7f', 'main'],
  ['1.12.347', 'AgendaPersonal-1.12.347-Painel-Leve-Para-Revisar.agenda.json', 'feaac4d8b0ce9cbf4b0e02e6270ad5112bc3230a67d3e196b694ed49d3134188', 'main'],
  ['1.12.348', 'AgendaPersonal-1.12.348-Convite-Pet-Para-Revisar.agenda.json', '77259c364429cab591d9a91f206c757ad65694569373465528f4249d370e72e3', 'main'],
  ['1.12.349', 'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json', '3f3e10ed070868d604b8aa37ac63e448f492ab0c90e4c34ee1e192173354d004', 'main'],
  ['1.12.357', 'AgendaPersonal-1.12.357-Guia-Professor-E-Fotos-Leves-Para-Revisar.agenda.json', '791502a818334421e9f3a6adf8ebc7eac01e2a92787b207d269f4730fdd7ed79', 'main'],
  ['1.12.358', 'AgendaPersonal-1.12.358-Guia-Professor-Letra-Maior-Para-Revisar.agenda.json', 'd2ec0c40b0a4faa9580a0564ecf7e3872489b7e9232ca77f05cba23c79e068ec', 'main'],
  ['1.12.359', 'AgendaPersonal-1.12.359-Som-Do-Descanso-Sem-Atraso-Para-Revisar.agenda.json', 'a23bdaf56208f201aadd544f47d24f845c1dab1f671d5e12fb2abb2ea4b86823', 'main'],
  ['1.12.360', 'AgendaPersonal-1.12.360-Exclusao-Definitiva-Para-Revisar.agenda.json', '0af22ed21b301c8d7cc4e90532c133bc0dbddc133d888651acc3d6fcd8c4491b', 'main'],
  ['1.12.361', 'AgendaPersonal-1.12.361-Sem-Compartilhar-Relatorio-Para-Revisar.agenda.json', '3b60cfbdd6046ca621736caec6ed18c4edcc8022583e8ed06c85a4e8c5f675dd', 'main'],
  ['1.12.362', 'AgendaPersonal-1.12.362-Arredondamento-Guia-Para-Revisar.agenda.json', 'b7ec0316eee7fe9cdbcd29b4a68b88b0399718b90735cf72defcbc35e4a67837', 'main'],
  ['1.12.363', 'AgendaPersonal-1.12.363-Pagamento-Pendente-Para-Revisar.agenda.json', 'edd896bd74ea2031016f8dadd419372f3494ec05907ba66f8c56bba093914d92', 'main'],
  ['1.12.364', 'AgendaPersonal-1.12.364-Descanso-Som-Volta-Para-Revisar.agenda.json', '4392692bee66214e720724ddbdde528c6ad3a9fe64c243b6ae540aefe55da7de', 'main'],
  ['1.12.365', 'AgendaPersonal-1.12.365-Tipo-De-Serie-Pela-Prescricao-Para-Revisar.agenda.json', '200217c926b81060579a408a9237e3d1019e689f651a3a3de22354ca1c50a79d', 'main'],
  ['1.12.366', 'AgendaPersonal-1.12.366-Meta-De-Carga-Para-Revisar.agenda.json', 'ca923577762e9f0189d06950b2368fdcb91fff21ec3a552fefe02a3ddd157648', 'main'],
  ['1.12.367', 'AgendaPersonal-1.12.367-Meta-Por-Serie-Sem-Tecnica-Para-Revisar.agenda.json', '5717d41958ae49afbb7a5d5fb206e0f770174680f810e70afef751d54a48b7dd', 'main'],
  ['1.12.368', 'AgendaPersonal-1.12.368-Inicializacao-Aluno-Para-Revisar.agenda.json', '50cd137ed9657790bfdb9cea4b11aeb101819160c8fa7a17e3238298cbc3e30b', 'main'],
  ['1.12.370', 'AgendaPersonal-1.12.370-Cardio-Meta-Para-Revisar.agenda.json', '8897ef2abf856483b65b0d87cd3fea64332888c9dbe2141b65f2bc705d78b0b0', 'main'],
  ['1.12.371', 'AgendaPersonal-1.12.371-Treino-Em-Andamento-Para-Revisar.agenda.json', '3420dd5aeb51ac357638f1d6fcc3983621e791b9c784a14adbaf218cfad60c7c', 'main'],
  ['1.12.372', 'AgendaPersonal-1.12.372-Continuar-Treino-Inicio-Para-Revisar.agenda.json', '9b366629cdb4d087260a5256950f06dc0b2199e3a28129fa1a7a3fdaefba947a', 'main'],
  ['1.12.373', 'AgendaPersonal-1.12.373-Cardio-Meta-Para-Revisar.agenda.json', '14c8cfc1a33cbd83f1d9065217a4a658eeea74075d244d921c2c9b0bdbe75348', 'main'],
  ['1.12.376', 'AgendaPersonal-1.12.376-Treino-Longo-Confirma-Tempo-Para-Revisar.agenda.json', 'd743888408ba0fd931287f068da2b478e552a9a1d5bb8f50863990347c67196c', 'main'],
  ['1.12.377', 'AgendaPersonal-1.12.377-Tempo-Do-Cardio-Na-Evolucao-Para-Revisar.agenda.json', '32539c419c87d6bdad169a9ebd539bd04540c1319ee74cd35230d1f799208192', 'main'],
  ['1.12.378', 'AgendaPersonal-1.12.378-Financeiro-Sem-Mensalidade-Para-Revisar.agenda.json', '1521076d7cce38efa586a1ce6dfa12939155a5da8a1d5c40729bd9e8283c8ed4', 'main'],
  ['1.12.379', 'AgendaPersonal-1.12.379-Foto-Do-Aluno-So-Ver-Para-Revisar.agenda.json', '10724e2f6f3cc5606d388479c32796d78fbd4ea0687e7996497a47ed921709e3', 'main'],
  ['1.12.380', 'AgendaPersonal-1.12.380-Foto-Do-Aluno-Encaixada-Para-Revisar.agenda.json', '3230a400aeeeaea4e133881ab563bd2ff6ac813b549927057ecb21273cb02f7d', 'main'],
  ['1.12.381', 'AgendaPersonal-1.12.381-Video-Repetido-Nao-Salva-Para-Revisar.agenda.json', 'd0dcab251a72af72b79bac7b46be9b07a61879b2cca2c5a553f563f200a46934', 'main'],
  ['1.12.382', 'AgendaPersonal-1.12.382-Aluno-Corrige-Cadastro-Para-Revisar.agenda.json', 'c33fc229ca3a45a89ac83cc193955d72ecdf4dcbc92d164b51fbcdcdc3bc73a1', 'main'],
  ['1.12.388', 'AgendaPersonal-1.12.388-Atualizacao-Consolidada-Para-Revisar.agenda.json', '7b08d7240621a52c0af951cf6646275de69efb5ee9117d6b8678719f6b2c7cc3', 'main'],
  ['1.12.389', 'AgendaPersonal-1.12.389-Retomada-e-Conferencia-Para-Revisar.agenda.json', '2bea3389da7e8b023705927362fca0a1746b4a130fe8c158804a0fccf0d822b3', 'main'],
  ['1.12.390', 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json', 'eb897904a8a26f04e75d8a910600beae9c9ec2cc36cc7f787f3d4e0ca5e6d84f', 'main'],
  // Gerado pelo Claude (22/12/2026, tools/gerar-402.cjs): a 1.12.390 + todas as correções por área assinadas depois dela, sem mudar nenhum bloco,
  // para levar aos alunos a evolução por treino. Pula 1.12.400 e 1.12.401 (o aparelho do Tiago pode estar em até 1.12.401).
  ['1.12.402', 'AgendaPersonal-1.12.402-Evolucao-Por-Treino-Para-Revisar.agenda.json', '138f83085a77c8bfb8bce48eee6bd203b25b0093f82c704b0ad85713489b5f44', 'main'],
  // Gerado pelo Claude (22/12/2026, tools/gerar-410.cjs): a referência 1.12.409 (1.12.402 + sete correções) com a sincronização leve do professor.
  // Pacote completo porque ap-servidor-firebase e ap-teacher-sync-core não pertencem a nenhuma área do UpdateAreaPatch. Só professor.html muda.
  // PR #370, assinado (execução 51245573787) e instalado, segundo o Tiago (23/12/2026: "instalei a 1.12.410, pode registrar como instalada").
  ['1.12.410', 'AgendaPersonal-1.12.410-Sincronizacao-Leve-Para-Revisar.agenda.json', 'c3eaebf262112c03b3d7532f40601240edb6c52369aa1b0b15bca0a21c825ce3', 'main'],
  // Gerado pelo Claude (23/12/2026, tools/gerar-411.cjs): a referência 1.12.410 com a sincronização sem travar e a etiqueta das próximas aulas.
  // Pacote completo porque ap-teacher-sync-core e panel-reference-layout não pertencem a nenhuma área do UpdateAreaPatch. Só professor.html muda.
  // PR #378, assinado (execução 51404840685) e instalado, segundo o Tiago (23/12/2026: "eu já instalei no verde"; print com "Versão instalada: 1.12.411").
  ['1.12.411', 'AgendaPersonal-1.12.411-Sincronizacao-Sem-Travar-Para-Revisar.agenda.json', 'e4c19d0ae0ed0c97079928905872fd3761095387c69e92293e49362b1281909e', 'main'],
  // Gerado pelo Claude (23/12/2026, tools/gerar-412.cjs): a referência 1.12.411 com o pet jogável (tools/pet-jogavel/). Pacote completo porque nascem
  // dois blocos (ap-pet-jogo e ap-pet-jogo-runtime) e porque o site dos alunos só publica pacote completo. avaliacoes.html não muda.
  // PR #386, assinado (execução 51495987743), instalação ainda não confirmada.
  ['1.12.412', 'AgendaPersonal-1.12.412-Pet-Jogavel-Para-Revisar.agenda.json', '8f542dfe474f0e9b0cf835ed2bc9752c27c2550cf5d5bd3f806a51c09ac158ec', 'main'],
  // Gerado pelo Claude (24 e 25/12/2026, tools/gerar-413.cjs): a referência 1.12.412 com o pet do jogo em 3D (tools/pets-3d/). Pacote completo porque
  // nasce um bloco (ap-pet-corpos, em cadastro.html) e porque o site dos alunos só publica pacote completo. Só index.html e cadastro.html mudam.
  // Proposta para o Tiago revisar.
  // PR #388, assinado (execução 52027038940), instalação ainda não confirmada.
  ['1.12.413', 'AgendaPersonal-1.12.413-Pet-3D-Para-Revisar.agenda.json', '5d6f48428a50e52b56342921f3d572ecd91baad4b4780779b4a3895fa92b002d', 'main'],
  // Gerado pelo Claude (27/12/2026, tools/gerar-414.cjs): a referência 1.12.413 com a roupa do pet nas outras poses do cartão e os óculos da capivara refeitos pela referência dele.
  // Pacote completo porque o site dos alunos só publica pacote completo. Só index.html e cadastro.html mudam.
  // PR #391, assinado (execução 52213601299), instalação ainda não confirmada.
  ['1.12.414', 'AgendaPersonal-1.12.414-Pet-Roupa-Nas-Poses-Para-Revisar.agenda.json', '30865cdda19bb0b59522d31b4b474c8b48f2a7273c045381d7d4ec50a823059b', 'main'],
  // Gerado pelo Claude (28/12/2026, tools/gerar-415.cjs): a referência 1.12.414 com as casinhas do pet assentadas no gramado o andar e a corrida corrigidos, a canela à vista entre manga e meia e o X das gavetas.
  // Pacote completo porque o motor do pet mora em cadastro.html. Só ap-pet-jogo-runtime muda.
  // PR #392, assinado (execução 52318757854).
  ['1.12.415', 'AgendaPersonal-1.12.415-Pet-Casinhas-E-Andar-Para-Revisar.agenda.json', 'ac8a731739e9b103fcc9a2d0ecb5f1538d3ffb3bf557c3c78197b6baea299fe5', 'main'],
  // Gerado pelo Claude (28/12/2026, tools/gerar-418.cjs): a referência 1.12.417/523 (1.12.415 + as correções #393 e #394, do catálogo em PDF do professor) com três lugares novos para o pet
  // (Praia, Bosque de outono e Pinheiros na neve), o botão de sol e os efeitos do chão, da noite e da luz na orelha. Pacote completo porque as ilustrações e o motor do pet moram em cadastro.html.
  // professor.html e avaliacoes.html são os da referência.
  // PR #397, assinado (execução 52398836475).
  ['1.12.418', 'AgendaPersonal-1.12.418-Pet-Praia-Outono-E-Neve-Para-Revisar.agenda.json', '19db9d5f2d237c82a7217a3aae610269db7a70c419f3d7cc58ef5e997ec9743b', 'main'],
  // Gerado pelo Claude (29/12/2026, tools/gerar-419.cjs): a referência 1.12.418 com o som do pet no Brincar, o botão que o desliga e a correção dos toques seguidos. Pacote completo porque o motor
  // do pet mora em cadastro.html. Muda ap-pet-jogo-runtime; em ap-pet-jogo (index.html), só o comentário, para o site do aluno avisar da versão nova.
  // PR #415, assinado (execução 52602343291).
  ['1.12.419', 'AgendaPersonal-1.12.419-Pet-Com-Som-Para-Revisar.agenda.json', 'ed515cb388d26e14176c2a7d8baac456f5f66d5aca79ae44885ba94f8f2048c7', 'main'],
  // Gerado pelo Claude (29/12/2026, tools/gerar-420.cjs): a referência 1.12.419 com a intensidade obrigatória também ao encerrar o treino antes do fim. Muda só ap-student-finish-control (index.html).
  // PR #420, assinado (execução 52617033465).
  ['1.12.420', 'AgendaPersonal-1.12.420-Avaliar-Treino-Obrigatorio-Para-Revisar.agenda.json', '5fcfbaa52a6d063e9126696c8f61889f513fbc04b56c1cf22e58e73f05a53ba8', 'main'],
  // Gerado pelo Claude (29/12/2026, tools/gerar-421.cjs): a referência 1.12.420 sem 29 fotos antigas de academia (index.html): duas tabelas de scripts antigos e fundos de home-refined-fidelity e home-gender-avatar-fix.
  // PR #423, assinado (execução 52654600225).
  ['1.12.421', 'AgendaPersonal-1.12.421-Tema-Claro-Legivel-E-Sem-Fotos-Antigas-Para-Revisar.agenda.json', 'd408ed9262590dea408b7ee971a4d170536b85df2e16a71ed8ac844c9cb829ad', 'main'],
  // Gerado pelo Claude (30/12/2026, tools/gerar-422.cjs): a referência 1.12.421 com dois blocos de estilo novos em index.html: letras legíveis nas cores claras e Personalização que rola e fica clara.
  // PR #427, assinado (execução 52666385577).
  ['1.12.422', 'AgendaPersonal-1.12.422-Letras-E-Personalizacao-Para-Revisar.agenda.json', '41edb95969f7ac5159e6b94bc0132fc10f4069acd7422b179f81690399680442', 'main'],
  // Gerado pelo Claude (30/12/2026, tools/gerar-423.cjs): a referência 1.12.422 com um bloco de estilo novo em index.html: login que rola e janela da foto arrumada.
  // PR #430, assinado (execução 52728393828).
  ['1.12.423', 'AgendaPersonal-1.12.423-Login-E-Janela-Da-Foto-Para-Revisar.agenda.json', '7c901619dc419b51f32d4f6c750795c378c2ef52e6877036f8a91930781a03cb', 'main'],
  // Gerado pelo Claude (30/12/2026, tools/gerar-425.cjs): a referência 1.12.424 (1.12.423 + professor-prazo-arquivados) com um bloco novo em index.html: os treinos do aluno voltam da conta em outro aparelho.
  // PR #438, assinado (execução 52764225177).
  ['1.12.425', 'AgendaPersonal-1.12.425-Treinos-Voltam-Da-Conta-Para-Revisar.agenda.json', '8f9c0d813cf057f6a30973d072847430b856ea249a67207773bcde87e1b16d0c', 'main'],
  // Gerado pelo Claude (30/12/2026, tools/gerar-426.cjs): a referência 1.12.425 com o pet guardado na conta do aluno (bloco novo em index.html) e a exclusão definitiva apagando também pet/atual (index.html e professor.html).
  // PR #440, assinado (execução 52778841406).
  ['1.12.426', 'AgendaPersonal-1.12.426-Pet-Na-Conta-Para-Revisar.agenda.json', '1dec3bee64876f7d67e3d42d3fc771ed640874cd51173865b50521cde552edd6', 'main'],
  // Gerado pelo Claude (30/12/2026, tools/gerar-427.cjs): a referência 1.12.426 com dois blocos novos só de estilo: tela do pet e enquadrar foto (index.html), busca e "1 novo" (professor.html).
  // PR #444, assinado (execução 52801930955).
  ['1.12.427', 'AgendaPersonal-1.12.427-Ajustes-Visuais-Para-Revisar.agenda.json', '6dbf7e8115396899dd6896704b9582df51cb55f437cda42dd47feb0532d7ba86', 'main'],
  // Gerado pelo Claude (30/12/2026, tools/gerar-428.cjs): a referência 1.12.427 com o corpo na aba Músculos do exercício (dois blocos novos em index.html).
  // PR #448, assinado (execução 52819472531).
  ['1.12.428', 'AgendaPersonal-1.12.428-Musculos-No-Corpo-Para-Revisar.agenda.json', '86f528b78381e516e922618b7152ed759d78030cfc952a93cb7038a5dd5a1301', 'main'],
  // Gerado pelo Claude (30/12/2026, tools/gerar-429.cjs): a referência 1.12.428 com a parte mais exigida de peito, ombro e tríceps na aba Músculos (os mesmos dois blocos de index.html).
  // PR #451, assinado (execução 52842050678).
  ['1.12.429', 'AgendaPersonal-1.12.429-Partes-Do-Musculo-Para-Revisar.agenda.json', '519ed6b121de9d6023cdc9da57c4f2ad22322e54c2ef26c2cb37a00f4274668f', 'main'],
  // Gerado pelo Claude (01/01/2027, tools/gerar-435.cjs): a referência 1.12.434 (a 1.12.429 com as correções #453, #454, #456, #458 e #459) com o boneco para marcar os músculos no cadastro do exercício.
  // PR #462, assinado (execução 53223094239).
  ['1.12.435', 'AgendaPersonal-1.12.435-Marcar-Musculos-Para-Revisar.agenda.json', '5338f66607386b1e185d2da6add8a6d6a817bab7f635d8ce440d2b5dc0f60ddb', 'main'],
  // Gerado pelo Claude (01/01/2027, tools/gerar-436.cjs): a referência 1.12.435 com as partes de cada músculo no boneco (professor) e no desenho do aluno.
  // PR #463, assinado (execução 53233546693).
  ['1.12.436', 'AgendaPersonal-1.12.436-Partes-Dos-Musculos-Para-Revisar.agenda.json', 'b8c98a2474ab617e935f1d95f63923959fade3ba937890a1ecfd430bca963328', 'main'],
  // Gerado pelo Claude (02/01/2027, tools/gerar-437.cjs): a referência 1.12.436 com o manequim do aluno seguindo o sexo do cadastro ou da ficha.
  // PR #466, assinado (execução 53301203974).
  ['1.12.437', 'AgendaPersonal-1.12.437-Manequim-Por-Sexo-Para-Revisar.agenda.json', '81ee0e6705dbacfc8ccef89e86388888bc8c359e8f1a22361e377618c1114411', 'main'],
];
// Correções por área da raiz da main. "esperado": a situação no canônico que o Tiago já conhece (presente, evoluída ou conflito).
const CORRECOES = [
  ['AgendaPersonal-Importacao-Ficha-Treino-Completa-Para-Revisar.agenda.json', 'effab3d7bc031843125ac4a3ce91c9b43e8ecec0e097c214c84fc78514921d9c'],
  ['AgendaPersonal-Copiar-Treino-Para-Revisar.agenda.json', 'fe66f2a859a29a075010bfdef328d1a1e9d10779c71cd5c040a3dfdb19fc91f0'],
  ['AgendaPersonal-Treino-Abrir-Em-Andamento-Para-Revisar.agenda.json', '5d6b74ca5fa5b6dd9faf533848e2c257ee590cf576502039d517a6e1f85c814d'],
  // Substitui a de cima (PR #248): mesmos dois blocos, a partir da referência 1.12.369. Gerada por tools/copiar-ficha-e-treino/gerar.cjs.
  ['AgendaPersonal-Copiar-Ficha-E-Treino-Para-Revisar.agenda.json', 'e0af0bd1a540fa5de35934a3a5e2cf8d9d3a7d970b323c91a60818e13f0a2147'],
  // Proposta em 16/12/2026 sobre a referência 1.12.374/480: treinos do aluno online na Evolução do professor (só leitura).
  // Gerada por tools/evolucao-treinos-online/gerar.cjs.
  ['AgendaPersonal-Evolucao-Treinos-Online-Para-Revisar.agenda.json', '1e00d02736468cf08609e9d494cec373e4e0ef424d534f7c302f955df61ec38f'],
  // Proposta em 21/12/2026 sobre a referência 1.12.390/496, instalada no Xiaomi (o professor.html é idêntico ao da 1.12.389): a ficha de
  // treino do professor responde logo ao voltar ao app (memoriza workoutSearchKey). Só ap-cardio-teacher. Gerada por
  // tools/ficha-busca-rapida/gerar.cjs. Instalada sobre a 1.12.390/496, o aparelho fica em 1.12.391/497; só entra em COMPLEMENTOS depois de
  // assinada e instalada (aí a próxima versão livre passa a 1.12.392/498).
  ['AgendaPersonal-Professor-Ficha-Busca-Rapida-Para-Revisar.agenda.json', 'ac5aee8e2ccc0d097c75fdf4504b7c355ddac0fd3f15c6e00abab53a63dda0fc'],
  // Proposta em 21/12/2026 sobre a referência 1.12.390/496: o catálogo de exercícios é montado uma vez por área online de aluno
  // (APStudentModel.makeArea), em vez de duas vezes por exercício. Só ap-workout-timed-series (o trecho entra no fim; o código das séries
  // por tempo fica igual). Independente da correção da ficha (outro bloco); o ganho grande vem das duas juntas. Gerada por
  // tools/areas-alunos-rapidas/gerar.cjs. Só entra em COMPLEMENTOS depois de assinada e instalada.
  ['AgendaPersonal-Professor-Areas-Alunos-Rapidas-Para-Revisar.agenda.json', 'fdfcac623ab455177fe9ca3072760d30543aafdc94b45d5a91756c9091ff56d7'],
  // Proposta em 21/12/2026 sobre a referência 1.12.389/495 (professor.html idêntico ao da 1.12.390): exercício apagado do catálogo libera
  // o vídeo para outro exercício. Só ap-workout-previous-series. Gerada por tools/video-apagado-libera/gerar.cjs.
  ['AgendaPersonal-Professor-Video-Apagado-Libera-Para-Revisar.agenda.json', '38966a09ffca2fef490710ce92a01c5c311041abff991b603b329b7c21c209e5'],
  // Proposta em 21/12/2026 sobre a referência 1.12.390/496 (no Xiaomi: 1.12.392/498, com as do #341 e #344 → 1.12.393/499): com o treino
  // presencial ativo e a ficha do dia aberta, a publicação das áreas dos alunos reaproveita a última área que ela mesma montou, em vez de
  // remontar a de todos a cada desbloqueio. Só ap-student-archive (o trecho entra no fim). Gerada por tools/foco-no-treino/gerar.cjs.
  // Só entra em COMPLEMENTOS depois de assinada e instalada.
  ['AgendaPersonal-Professor-Foco-No-Treino-Para-Revisar.agenda.json', '80d86b3f2d5975a307d9c7fbb32739d43c7b5f06567f37af7b4fcd3718d2ee94'],
  // Proposta em 21/12/2026 sobre a referência 1.12.390/496 (no Xiaomi: 1.12.393/499, com A, B e C → 1.12.394/500): diagnóstico temporário
  // que SÓ MEDE a volta ao app (etapas, publicação das fichas com e sem a C, travadas) e mostra um relatório na tela Mais. Só
  // ap-more-organization (o trecho entra no fim). Gerada por tools/diagnostico-desbloqueio-393/gerar.cjs. Substitui o rascunho #345 (389).
  ['AgendaPersonal-Professor-Diagnostico-Retorno-Para-Revisar.agenda.json', 'b1b02a95b683f83c1696bf0aa47ae78a1947a8bec3b390387ed88905d5358cc0'],
  // Proposta em 21/12/2026 sobre a referência 1.12.394/500: dispensa a segunda passada de refreshAgendaState que o desbloqueio dispara
  // logo depois da primeira (medida pelo diagnóstico no Xiaomi). Só ap-teacher-appearance (o trecho entra no fim). Gerada por
  // tools/volta-sem-repeticao/gerar.cjs. Só entra em COMPLEMENTOS depois de assinada e instalada.
  ['AgendaPersonal-Professor-Volta-Sem-Repeticao-Para-Revisar.agenda.json', '114320b053059b46a08ee37d9fcdb651c6ec8b179a3909ca906d0bad8e12767b'],
  // Proposta em 21/12/2026 sobre a referência 1.12.395/501: troca o cartão do diagnóstico por um que mede o app do professor todo, com
  // Pausar/Retomar e anotações do Tiago. SÓ MEDE. Só ap-more-organization. Gerada por tools/diagnostico-app/gerar.cjs.
  ['AgendaPersonal-Professor-Diagnostico-App-Para-Revisar.agenda.json', 'ea106d521e647377ce7428498d1097dd28b6640a0658dd002427c3353eace166'],
  // Proposta em 21/12/2026 sobre a referência 1.12.395/501: a busca automática de feedbacks deixa de rodar a cada 30 s (15 min com o painel
  // fechado, 2 min aberto), no treino, no descanso e logo ao desbloquear. Só ap-feedback-teacher. Gerada por tools/feedback-sem-pressa/gerar.cjs.
  ['AgendaPersonal-Professor-Feedback-Sem-Pressa-Para-Revisar.agenda.json', '7369f593d1e71e940ec79d77d3508a271ff39bf21fb3146cc1b423b47f306ec0'],
  // Proposta em 22/12/2026 sobre a referência 1.12.395/501: exercício trocado pelo Editar (mesmo id, outro nome) tem evolução própria, no
  // professor e no aluno. ap-progress-sync-source (index) e ap-teacher-student-progress (professor). Gerada por tools/evolucao-separa-troca/gerar.cjs.
  ['AgendaPersonal-Evolucao-Separa-Troca-Para-Revisar.agenda.json', '1a7eceac437dfcd120cd1a9672e2fcf7610ff520595f06928bec2fc1e0ebdc77'],
  // Proposta em 22/12/2026 sobre a referência 1.12.396/502 (com a #354): seletor de treino (cada ficha) acima do seletor do dia na Evolução do
  // aluno. Só ap-progress-sync-source (index). Gerada por tools/evolucao-seletor-treino/gerar.cjs. Só entra em COMPLEMENTOS depois de assinada.
  ['AgendaPersonal-Evolucao-Seletor-Treino-Para-Revisar.agenda.json', '1aa1c91b36a0873ac01c8b55785fee74b6afdb8c669e212b764858b5cc96e6cd'],
  ['AgendaPersonal-Professor-Lembrete-Troca-Treino-Para-Revisar.agenda.json', '2e9e9e9dab5175dfbe437033051acdaa99483b28375826f979d8866fda337796'],
  // Proposta em 22/12/2026 sobre a referência 1.12.403/509: tira o recálculo da página por ícone no acabamento fosco e no tema Deep (travamento
  // ao abrir telas e voltar ao app). Só ap-teacher-appearance (o trecho entra no fim). Gerada por tools/icones-sem-releitura/gerar.cjs.
  ['AgendaPersonal-Professor-Icones-Sem-Travar-Para-Revisar.agenda.json', '38bf9e519f5c47841e43363b3cbc757f6f56382c30dfea2172868cc3180c77ff'],
  // Proposta em 22/12/2026 sobre a referência 1.12.405/511: só os temas Metal 3D TL e Roxo Profundo 3D, sem "Cor dos cartões". Acréscimo no
  // fim de ap-teacher-appearance e ap-teacher-appearance-css. Gerada por tools/dois-temas/gerar.cjs. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Professor-Dois-Temas-Para-Revisar.agenda.json', 'd9ea7dea18ae3d4c3d2d2fae49d3f4f3faf389c4bd2d76d0f5f3e9a947a6478e'],
  // Proposta em 22/12/2026 sobre a #359 (mesmos dois blocos). Só entra em COMPLEMENTOS depois de assinada.
  ['AgendaPersonal-Professor-Troca-Treino-Padrao-Para-Revisar.agenda.json', 'a36359be7f4c11178a3c96450fb70c255b0a19d9ed26f642cc444e25fafc343e'],
  // Proposta em 22/12/2026 sobre a #360 (mesmos dois blocos): WhatsApp em cada aluno da lista. Só entra em COMPLEMENTOS depois de assinada.
  ['AgendaPersonal-Professor-Troca-Treino-WhatsApp-Para-Revisar.agenda.json', 'd4815886a5f47ec4176d75c91ffde8c28fcea7f3055e033648b7497e15ef4dea'],
  // Proposta em 22/12/2026 sobre a #363 (mesmos dois blocos): mensagem de troca para todos os alunos da lista e prazos ao aviso nativo do Android 1.217. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Professor-Troca-Treino-Aviso-Para-Revisar.agenda.json', '2cb011d3746346f2c84b444b903f6344c14de0b2e29a395ff07ca5bf814fa6da'],
  // Proposta em 22/12/2026 sobre a referência 1.12.408/514: quando o aluno paga e o horário dele já foi dado a outro, a aula em choque fica fora
  // da agenda e um aviso pede a decisão (outro horário ou manter os dois). Só ap-student-lesson-priority e ap-student-lesson-priority-css (o
  // trecho entra no fim). Gerada por tools/horario-ocupado/gerar.cjs. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Agenda-Horario-Ocupado-Pagamento-Para-Revisar.agenda.json', '42ebf788172c18b783b043c48b64df753857cc6b8e33aa5e193a4d7448500e50'],
  // Proposta em 28/12/2026 sobre a referência 1.12.413/519: "Baixar catálogo" gera um PDF por grupo muscular no lugar do TXT. Só
  // ap-workout-export. Gerada por tools/catalogo-pdf/gerar.cjs. Só entra em COMPLEMENTOS depois de assinada.
  ['AgendaPersonal-Professor-Catalogo-PDF-Para-Revisar.agenda.json', '3eab22ad3fe605355d86f3c9b6f1d8d9cdccaf437cae2bfad5204a5d47459926'],
  // Proposta em 28/12/2026 sobre a referência 1.12.416/522 (com a #393, mesmo bloco): Alongamento e Mobilidade em partes próprias do PDF.
  // Gerada por tools/catalogo-pdf/gerar.cjs. Só entra em COMPLEMENTOS depois de assinada.
  ['AgendaPersonal-Professor-Catalogo-PDF-Secoes-Para-Revisar.agenda.json', '65c4edf00c6e2c35ee3ad68ff2e92b471f57416c2f45657c41409b23d6601ec8'],
  // Proposta em 30/12/2026 sobre a referência 1.12.423/529 (mesmos blocos na 1.12.421, instalada no professor): aviso e botão para apagar fotos e
  // avaliações de quem passou de um mês em Arquivados. Só o fim de ap-student-archive e ap-student-archive-css. Gerada por
  // tools/prazo-arquivados/gerar.cjs. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Professor-Prazo-Arquivados-Para-Revisar.agenda.json', '0865246a8cc9e5e4d592ba9cd853c68edaa80ed01cef05c62da4f5da63cf2c6e'],
  // Proposta em 30/12/2026 sobre a referência 1.12.429/535 (mesmo bloco na 1.12.428): o "Importar treino por texto" lê Séries e Repetições em
  // colunas separadas. Só ap-treino-texto. Gerada por tools/treino-texto-colunas/gerar.cjs. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Professor-Treino-Texto-Colunas-Para-Revisar.agenda.json', '79c921cfd7f49b60d4aec31e2227eebef746f14e89bb4733191ce78616b33d0b'],
  // Proposta em 30/12/2026 sobre a referência 1.12.430/536 (com a #453, mesmo bloco): no treino por texto, o cardio escrito em cada dia vira
  // card. Só ap-treino-texto. Gerada por tools/treino-texto-cardio/gerar.cjs. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Professor-Treino-Texto-Cardio-Para-Revisar.agenda.json', '8e421c3dd24f3e6026b68ece576865e3ff8ce77f0dc2a274f8e6c7f9335eba67'],
  // Proposta em 30/12/2026 sobre a referência 1.12.431/537 (com a #454, mesmo bloco): no treino por texto, dados do cabeçalho na mesma linha, nome
  // com a fase no título e "Cardio informado". Só ap-treino-texto. Gerada por tools/treino-texto-cabecalho/gerar.cjs. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Professor-Treino-Texto-Cabecalho-Para-Revisar.agenda.json', '056dfba3ca68b005406d7011a65657cc376b4dc5d9c61218ec473cdf707e4d02'],
  // Proposta em 30/12/2026 sobre a referência 1.12.432/538 (com a #456, mesmo bloco): no treino por texto, cardio do dia sem os dois-pontos, depois
  // do "Como fazer" e com "Cardio" como título. Só ap-treino-texto. Gerada por tools/treino-texto-cardio-livre/gerar.cjs. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Professor-Treino-Texto-Cardio-Livre-Para-Revisar.agenda.json', 'eeff979527d4ab3af787988d0a35c0fa5b3f7622cc377ecb0dd9ff73444dafd0'],
  // Proposta em 30/12/2026 sobre a referência 1.12.433/539: no "Importar treino por PDF", dados do aluno preenchidos nas formas comuns de escrever.
  // Só o fim de ap-workout-export. Gerada por tools/importar-pdf-perfil/gerar.cjs. Assinada: está em COMPLEMENTOS.
  ['AgendaPersonal-Professor-Importar-PDF-Perfil-Para-Revisar.agenda.json', '09b9adfd2beacf94fcc63c4693078799812052e5fe2e3b55a5b74946a549f7db'],
  ['AgendaPersonal-01-Catalogo-Unificado-Para-Assinar.agenda.json', '2f35cc63a72403df04b9058ca28a42e7ad7bc685fbf1dce2277c09c4d96ea397'],
  ['AgendaPersonal-02-Baixar-Catalogo-Para-Assinar.agenda.json', 'bdfef91b00e0a6699d8e460bc1804ade1b1b7a7dd76fda540f7690a166b94950'],
  ['AgendaPersonal-03-Corrigir-Duplicatas-Catalogo-Para-Assinar.agenda.json', 'be415ec62e96d0c6a337da6b2d3153ba9a7d7b56c967b5a436fe518ee178a9cd'],
  ['AgendaPersonal-Apagar-Exercicio-do-Catalogo-Assinado.agenda.json', '7d3724d46ee4ba242571f1b857d0a5d47ae05a466d7063be0204541159a14375'],
  ['AgendaPersonal-Apagar-Exercicio-do-Catalogo.agenda.json', '0e5b7283321675b7f5d8a00c4ffb2efa8b9fa5772b7d9ecbf1ed357f8d3609ad'],
  // Fora da raiz desde 22/11/2026 (pedido do Tiago): guardada em equipe/testes/regressao/casos/ só como caso de conflito dos testes.
  ['AgendaPersonal-Pets-Raposinha.agenda.json', '84b0ede80c28d44ef04ecf7ab20a19191a6fd738ad865299b611c0c6cfbf8587'],
  ['AgendaPersonal-Pix-Comprovantes-Sem-Arquivos.agenda.json', '2f5ad122e4fd141d0fcc9db2938057718e287f6c0b7f9233c4bb65db5ecec5bc'],
  ['AgendaPersonal-Professor-Ficha-Recolhivel-253.agenda.json', '8eb9179bdc851637f8dbecc7669eec4c0bfc67f777222a85dfc94cdc4548afd8'],
  ['AgendaPersonal-Sininho-Cadastro-Professor-para-assinar.agenda.json', '97a1f3c989d8893cb8e7b6b1e277e1a238595737db7721da92dc0c2208dee9a9'],
  ['AgendaPersonal-Testar-Enviar-Sons-Treino-para-assinar.agenda.json', '85decba4e95464299ed6243d67b04d8169287138c1bcf14bf7259f3a3fa6e93e'],
  // Complemento do 1.12.295 (subido na main em 20/11 12:34, commit 3ab3556; não foi gerado pelo Claude). Também é um passo da cadeia.
  ['AgendaPersonal-Feedback-Somente-No-Topo-Para-Assinar.agenda.json', '17894274d08ac990c5761235cae408fb56ad5758fc4270daf3bd90a11aee252d'],
  // Segundo complemento do 1.12.295, aplicado depois do anterior (main 20/11, commit b7aa787; não gerado pelo Claude).
  ['AgendaPersonal-Feedback-Online-Compartilhar-Para-Assinar.agenda.json', '2bd0403e274c0f071fdcd11512b03162b029a476b25598076267d8fbd494c9a6'],
];
// Correções por área que entram NA CADEIA depois de um pacote completo (complementos assinados): [arquivo, pacote-base].
// A REFERÊNCIA (o que nenhuma atualização nova pode perder) é o último passo assinado da cadeia, completo ou complemento.
const COMPLEMENTOS = [
  ['AgendaPersonal-Feedback-Somente-No-Topo-Para-Assinar.agenda.json', '1.12.295'],
  ['AgendaPersonal-Feedback-Online-Compartilhar-Para-Assinar.agenda.json', '1.12.295'],
  // PR #252 (ChatGPT, 14/12/2026), assinado na execução 49294478245 e instalado pelo Tiago no aparelho do professor como 1.12.369
  // (15/12/2026 06:48). Registrado como passo da cadeia em 15/12/2026 para o próximo pacote completo não perder a ficha completa.
  ['AgendaPersonal-Importacao-Ficha-Treino-Completa-Para-Revisar.agenda.json', '1.12.368'],  // PR #276 (Claude, 15/12/2026), assinado na execução 49693256802 e instalado pelo Tiago no aparelho do professor (16/12/2026).
  // Registrado como passo da cadeia em 16/12/2026 sobre o 1.12.373 (os 2 blocos continuam no estado "antes") para o próximo
  // pacote completo não apagar "Copiar ficha completa" / "Copiar treino" do aparelho do professor.
  ['AgendaPersonal-Copiar-Ficha-E-Treino-Para-Revisar.agenda.json', '1.12.373'],
  // PR #291 (Claude, 16/12/2026), assinado na execução 49793270443 e instalado pelo Tiago no aparelho do professor (16/12/2026:
  // "instalei e funcionou"). Sobre o 1.12.373 + cópia de ficha: muda só ap-teacher-student-progress (a cópia não toca esse bloco).
  ['AgendaPersonal-Evolucao-Treinos-Online-Para-Revisar.agenda.json', '1.12.373'],
  // Correções por área sobre a 1.12.390/496, na ordem em que o Tiago as instalou (ficha #341, áreas dos alunos #344, foco no treino #346,
  // diagnóstico #347). Assinadas (execuções 50823702888, 50824072153, 50855404251 e 50867209835) e instaladas pelo Tiago: 1.12.394/500 no aparelho.
  ['AgendaPersonal-Professor-Ficha-Busca-Rapida-Para-Revisar.agenda.json', '1.12.390'],
  ['AgendaPersonal-Professor-Areas-Alunos-Rapidas-Para-Revisar.agenda.json', '1.12.390'],
  ['AgendaPersonal-Professor-Foco-No-Treino-Para-Revisar.agenda.json', '1.12.390'],
  ['AgendaPersonal-Professor-Diagnostico-Retorno-Para-Revisar.agenda.json', '1.12.390'],  // PR #349, assinada (execução 50877743548) e instalada pelo Tiago em 21/12/2026. ATENÇÃO: o aparelho está em 1.12.396/502, um número à
  // frente da referência (1.12.395/501), porque uma mudança não identificada gerou a 1.12.395 dele (ver "pendencias" em status-pacotes.json).
  ['AgendaPersonal-Professor-Volta-Sem-Repeticao-Para-Revisar.agenda.json', '1.12.390'],
  // PRs #354 e #355, assinadas (execuções 51026911737 e 51034602780) e instaladas pelo Tiago em 22/12/2026. A #355 muda o mesmo bloco da #354.
  ['AgendaPersonal-Evolucao-Separa-Troca-Para-Revisar.agenda.json', '1.12.390'],
  ['AgendaPersonal-Evolucao-Seletor-Treino-Para-Revisar.agenda.json', '1.12.390'],
  // PRs #342, #352 e #353, assinadas, instalação não confirmada. Entram para o pacote completo 1.12.402 não tirar nenhuma delas do aparelho
  // (a 1.12.395 dele não foi identificada; ver "pendencias" em status-pacotes.json).
  ['AgendaPersonal-Professor-Video-Apagado-Libera-Para-Revisar.agenda.json', '1.12.390'],
  ['AgendaPersonal-Professor-Diagnostico-App-Para-Revisar.agenda.json', '1.12.390'],
  ['AgendaPersonal-Professor-Feedback-Sem-Pressa-Para-Revisar.agenda.json', '1.12.390'],
  // PR #359, assinada (execução 51084475569) e instalada pelo Tiago em 22/12/2026 (print: 1.12.401 em uso).
  ['AgendaPersonal-Professor-Lembrete-Troca-Treino-Para-Revisar.agenda.json', '1.12.402'],
  // PRs #361 e #360, assinadas (execuções 51099851135 e 51092941299), em blocos diferentes. A #360 está instalada (print do Tiago, 22/12/2026 12:40).
  ['AgendaPersonal-Professor-Icones-Sem-Travar-Para-Revisar.agenda.json', '1.12.402'],
  ['AgendaPersonal-Professor-Troca-Treino-Padrao-Para-Revisar.agenda.json', '1.12.402'],
  // PR #364, assinada (execução 51121240765) e instalada, segundo o Tiago (22/12/2026: "instalei e funcionou"). Muda o mesmo bloco da #361.
  ['AgendaPersonal-Professor-Dois-Temas-Para-Revisar.agenda.json', '1.12.402'],
  // PR #363, assinada (execução 51118519382) e instalada (vídeo do Tiago, 22/12/2026 13:31), em blocos diferentes dos da #364.
  ['AgendaPersonal-Professor-Troca-Treino-WhatsApp-Para-Revisar.agenda.json', '1.12.402'],
  // PR #365, assinada (execução 51134762818) e instalada, segundo o Tiago (22/12/2026: "Sim", com o APK 1.217). Muda os mesmos dois blocos da #363.
  ['AgendaPersonal-Professor-Troca-Treino-Aviso-Para-Revisar.agenda.json', '1.12.402'],
  // PR #368, assinada (execução 51178501715) e instalada, segundo o Tiago (22/12/2026: "instalei, pode registrar como instalado"). Muda dois blocos que
  // nenhuma outra correção toca.
  ['AgendaPersonal-Agenda-Horario-Ocupado-Pagamento-Para-Revisar.agenda.json', '1.12.402'],
  // PR #393, assinada (execução 52324581409) em 28/12/2026. Instalação ainda não confirmada pelo Tiago.
  ['AgendaPersonal-Professor-Catalogo-PDF-Para-Revisar.agenda.json', '1.12.415'],
  // PR #394, assinada (execução 52330866697) e instalada (1.12.417 no aparelho do professor, confirmada pelo Tiago e por print). Muda só ap-workout-export, sobre a #393.
  ['AgendaPersonal-Professor-Catalogo-PDF-Secoes-Para-Revisar.agenda.json', '1.12.415'],
  // PR #432, assinada (execução 52737428089) e instalada, segundo o Tiago (30/12/2026), sobre a 1.12.421: o app dele mostra 1.12.422, que não é o
  // pacote 1.12.422 dos alunos. Aqui entra depois da 1.12.423, a referência em que foi montada; os dois blocos são iguais nas duas.
  ['AgendaPersonal-Professor-Prazo-Arquivados-Para-Revisar.agenda.json', '1.12.423'],
  // PR #453, assinada em 30/12/2026 (execução 52856993437), sobre a 1.12.429: séries e repetições em colunas separadas no treino por texto.
  ['AgendaPersonal-Professor-Treino-Texto-Colunas-Para-Revisar.agenda.json', '1.12.429'],
  // PR #454, assinada em 30/12/2026 (execução 52860175985), sobre a 1.12.429 + #453: cardio escrito em cada dia no treino por texto.
  ['AgendaPersonal-Professor-Treino-Texto-Cardio-Para-Revisar.agenda.json', '1.12.429'],
  // PR #456, assinada em 30/12/2026 (execução 52881532524), sobre a 1.12.429 + #453 + #454: dados do cabeçalho no treino por texto.
  ['AgendaPersonal-Professor-Treino-Texto-Cabecalho-Para-Revisar.agenda.json', '1.12.429'],
  // PR #458, assinada em 30/12/2026 (execução 52896179769), sobre a 1.12.429 + #453 + #454 + #456: cardio sem os dois-pontos no treino por texto.
  ['AgendaPersonal-Professor-Treino-Texto-Cardio-Livre-Para-Revisar.agenda.json', '1.12.429'],
  // PR #459, assinada em 30/12/2026 (execução 52897471029), sobre a 1.12.429 + #453 + #454 + #456 + #458: dados do aluno no importar por PDF.
  ['AgendaPersonal-Professor-Importar-PDF-Perfil-Para-Revisar.agenda.json', '1.12.429'],
];
// Arquivos da raiz da main que são anteriores à cadeia (não entram na referência, mas estão classificados).
const ANTERIORES = [
  ['AgendaPersonal-1.12.255-Verificar-Para-Assinar.agenda.json', '0cdb38d1d776a86794f884048eb2ae4373c01304df3a73582ba2660736136bc3', 'pacote completo anterior à cadeia (conteúdo-base do APK é 1.12.269)'],
];

const slug = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function achar(trabalho) {
  const {locateMain} = require(path.join(L.RAIZ, 'equipe/testes/arquivos-da-main.cjs'));
  const {locate291} = require(path.join(L.RAIZ, 'equipe/testes/pacote-291.cjs'));
  const {locate292} = require(path.join(L.RAIZ, 'equipe/testes/pacote-292.cjs'));
  const caminho = {};
  for (const [versao, nome, sha, origem] of CADEIA) {
    if (origem === 'main') caminho[versao] = locateMain(nome, sha, trabalho);
    else if (versao === '1.12.291') caminho[versao] = locate291(path.join(trabalho, 'p291'));
    else if (versao === '1.12.292') caminho[versao] = locate292(path.join(trabalho, 'p292'));
    if (L.sha256Bytes(fs.readFileSync(caminho[versao])) !== sha) throw new Error('SHA-256 diferente: ' + versao);
  }
  for (const [nome, sha] of CORRECOES) caminho[nome] = locateMain(nome, sha, trabalho);
  return caminho;
}

function gerar() {
  const trabalho = fs.mkdtempSync(path.join(os.tmpdir(), 'agenda-canonico-'));
  try {
    const caminho = achar(trabalho);
    const regras = L.regrasDoApp();
    const status = L.lerJson(STATUS);
    const canonicoVersao = status.canonico;
    if (!CADEIA.some(c => c[0] === canonicoVersao)) throw new Error('O canônico de status-pacotes.json não está na cadeia: ' + canonicoVersao);

    const pacotes = [], funcionalidades = [], historico = {};
    const dono = {}; // pagina|id|hash -> funcionalidade que deixou o bloco com esse hash
    // passos da cadeia: cada pacote completo e, logo depois do seu pacote-base, os complementos dele
    const passos = [];
    for (const c of CADEIA) {
      passos.push({tipo: 'pacote', versao: c[0], arquivo: c[1], sha256: c[2], origem: c[3]});
      for (const [arquivo, base] of COMPLEMENTOS) if (base === c[0]) passos.push({tipo: 'complemento', arquivo, base, sha256: CORRECOES.find(x => x[0] === arquivo)[1], origem: 'main'});
    }
    let anterior = null, conteudo = null, referencia = null;
    for (const passo of passos) {
      const st = status.pacotes[passo.tipo === 'pacote' ? passo.versao : passo.arquivo];
      if (!st) throw new Error('status-pacotes.json não tem ' + (passo.versao || passo.arquivo));
      let p, titulo, id;
      if (passo.tipo === 'pacote') {
        p = L.lerJson(caminho[passo.versao]);
        if (p.version !== passo.versao) throw new Error('Versão do arquivo ' + passo.arquivo + ' é ' + p.version + ', não ' + passo.versao);
        titulo = p.update?.title || '';
        id = 'pacote-' + passo.versao.replace(/\./g, '-') + '-' + slug(titulo || 'sem-titulo');
        pacotes.push({tipo: 'pacote-completo', versao: passo.versao, sequencia: p.sequence, arquivo: passo.arquivo, sha256: passo.sha256, origem: passo.origem, titulo, status: st});
      } else {
        const patch = L.lerJson(caminho[passo.arquivo]);
        p = L.aplicarCorrecao(conteudo, patch); // recusa se o complemento não casar com o pacote-base
        titulo = patch.title;
        id = 'complemento-' + patch.id;
        pacotes.push({tipo: 'complemento', versao: p.version, sequencia: p.sequence, numeracao: 'a do app ao instalar a correção sobre o ' + passo.base + ' (instalada + 1)', arquivo: passo.arquivo, sha256: passo.sha256, origem: passo.origem, base: passo.base, titulo, status: st});
      }
      const atual = {};
      for (const pagina of L.PAGINAS) atual[pagina] = L.blocos(p.files[pagina]);
      const mudou = [];
      if (anterior) for (const pagina of L.PAGINAS) {
        for (const [bid, b] of atual[pagina]) { const a = anterior[pagina].get(bid); if (!a || a.hash !== b.hash) mudou.push({pagina, id: bid, area: L.areaDoBloco(regras, pagina, bid), antes: a ? a.hash : null, depois: b.hash}); }
        for (const [bid, a] of anterior[pagina]) if (!atual[pagina].has(bid)) mudou.push({pagina, id: bid, area: L.areaDoBloco(regras, pagina, bid), antes: a.hash, depois: null});
      }
      if (anterior) {
        const depende = new Set();
        for (const m of mudou) { const d = m.antes && dono[m.pagina + '|' + m.id + '|' + m.antes]; if (d && d !== id) depende.add(d); }
        funcionalidades.push({id, titulo, tipo: passo.tipo === 'pacote' ? 'pacote-completo' : 'complemento', versao: p.version, sequencia: p.sequence, arquivo: passo.arquivo, blocos: mudou, depende_de: [...depende].sort()});
      }
      for (const pagina of L.PAGINAS) for (const [bid, b] of atual[pagina]) { const k = pagina + '|' + bid + '|' + b.hash; if (!dono[k]) dono[k] = anterior ? id : 'base-1.12.273'; }
      anterior = atual; conteudo = p;
      // a referência é o último passo ASSINADO; o que vem depois dela (proposto, ainda não assinado) não entra
      if (/^sim/.test(st.assinado)) referencia = {passo, pacote: p, id, ate: pacotes.length};
    }
    if (!referencia) throw new Error('Nenhum passo assinado na cadeia');
    // histórico: todo hash que cada bloco teve na cadeia ATÉ a referência; voltar a um deles (sem ser o atual) é reversão
    let ref = null;
    {
      let estado = null;
      for (const passo of passos.slice(0, referencia.ate)) {
        estado = passo.tipo === 'pacote' ? L.lerJson(caminho[passo.versao]) : L.aplicarCorrecao(estado, L.lerJson(caminho[passo.arquivo]));
        const rotulo = passo.tipo === 'pacote' ? passo.versao : passo.arquivo.replace('AgendaPersonal-', '').replace('.agenda.json', '');
        for (const pagina of L.PAGINAS) for (const [bid, b] of L.blocos(estado.files[pagina])) {
          const chave = pagina + '|' + bid;
          (historico[chave] ||= []);
          if (!historico[chave].some(h => h.hash === b.hash)) historico[chave].push({hash: b.hash, desde: rotulo});
        }
      }
      ref = estado;
    }
    const canonico = L.lerJson(caminho[canonicoVersao]);
    const canonicoBlocos = {};
    for (const pagina of L.PAGINAS) {
      canonicoBlocos[pagina] = {};
      for (const [bid, b] of L.blocos(ref.files[pagina])) canonicoBlocos[pagina][bid] = {hash: b.hash, area: L.areaDoBloco(regras, pagina, bid), vezes: b.vezes};
    }
    const impressao = L.sha256(JSON.stringify(L.PAGINAS.map(pg => [pg, Object.entries(canonicoBlocos[pg]).map(([i, v]) => [i, v.hash])])));
    // alterações autorizadas dos pacotes completos da cadeia até a referência (já assinados): continuações legítimas de blocos
    const assinadosAteRef = new Set(passos.slice(0, referencia.ate).filter(x => x.tipo === 'pacote').map(x => x.versao));
    const pastaAut = path.join(L.RAIZ, 'equipe/canonico/alteracoes-autorizadas');
    const continuacoes = fs.readdirSync(pastaAut).filter(f => f.endsWith('.json')).map(f => L.lerJson(path.join(pastaAut, f)))
      .filter(a => assinadosAteRef.has(a.versao)).flatMap(a => (a.alteracoes || []).filter(x => x.antes && x.depois));
    const correcoes = [];
    const todas = CORRECOES.map(([nome, sha]) => ({nome, sha, p: L.lerJson(caminho[nome])}));
    for (const {nome, sha, p} of todas) {
      const mudancas = p.changes.map(c => ({pagina: c.page, id: c.id, area: L.areaDoBloco(regras, c.page, c.id), antes: c.before, depois: c.after}));
      // situação no canônico, por mudança: presente, aplicável, evoluída (outra correção da main continuou a partir do "depois") ou conflito
      const porMudanca = p.changes.map(c => {
        const s = L.situacaoMudanca(ref, c);
        if (s !== 'conflito') return s;
        const atual = canonicoBlocos[c.page][c.id]?.hash;
        // Segue a linha a partir do "depois" desta mudança: outra correção da main ou uma alteração AUTORIZADA de um pacote completo
        // já assinado (até a referência) que continuou o bloco. Se a linha chega ao bloco da referência, a correção está "evoluída"
        // (continua viva lá dentro e o bloco continua protegido); senão, é conflito. (Até 22/11 só valia continuação por correção:
        // o 1.12.302, um pacote completo autorizado, continuou o bloco dos complementos de feedback e eles viravam "conflito".)
        // (todos os caminhos: dois pacotes podem ter partido do mesmo bloco, como o 1.12.299 e o 1.12.300 no recibo do Pix)
        const arestas = [...todas.filter(o => o.nome !== nome).flatMap(o => o.p.changes).filter(d => d.page === c.page && d.id === c.id).map(d => [d.before, d.after]),
          ...continuacoes.filter(x => x.pagina === c.page && x.id === c.id).map(x => [x.antes, x.depois])];
        const vistos = new Set([c.after]), fila = [c.after];
        while (fila.length) { const h = fila.shift(); if (h === atual) return 'evoluida'; for (const [de, para] of arestas) if (de === h && !vistos.has(para)) { vistos.add(para); fila.push(para); } }
        return 'conflito';
      });
      const situacao = porMudanca.every(s => s === 'presente') ? 'presente'
        : porMudanca.every(s => s === 'presente' || s === 'evoluida') ? 'evoluida'
        : porMudanca.every(s => s === 'aplicavel') ? 'aplicavel' : 'conflito';
      correcoes.push({id: 'correcao-' + p.id, arquivo: nome, sha256: sha, titulo: p.title, area: p.area, modulo: p.module, assinada_no_arquivo: !!p.agendaSignature,
        mudancas: mudancas.map((m, i) => ({...m, situacao_no_canonico: porMudanca[i]})), situacao_no_canonico: situacao});
    }

    return {
      descricao: 'Fonte canônica versionada do conteúdo do Agenda Personal e manifesto das funcionalidades. Gerado por equipe/canonico/gerar-manifesto.cjs; não editar à mão (o CI confere).',
      canonico: {versao: canonicoVersao, sequencia: canonico.sequence, arquivo: CADEIA.find(c => c[0] === canonicoVersao)[1], sha256: CADEIA.find(c => c[0] === canonicoVersao)[2],
        appId: canonico.appId, bridgeVersion: canonico.bridgeVersion, dataSchema: canonico.dataSchema, motivo: status.motivo_canonico},
      referencia: {id: referencia.id, descricao: 'Estado consolidado que nenhuma atualização nova pode perder: o último passo ASSINADO da cadeia (pacote completo ou complemento). Não quer dizer instalado: ver status de cada passo.',
        arquivo: referencia.passo.arquivo, sha256: referencia.passo.sha256, versao_efetiva: ref.version, sequencia_efetiva: ref.sequence,
        proxima_versao_livre: '1.12.' + (Number(ref.version.split('.')[2]) + 1), proxima_sequencia_livre: ref.sequence + 1, impressao},
      compartilhados: regras.compartilhados,
      classificados: [...CADEIA.filter(c => c[3] === 'main').map(c => c[1]), ...CORRECOES.map(c => c[0]), ...ANTERIORES.map(c => c[0])].sort(),
      anteriores_a_cadeia: ANTERIORES.map(([arquivo, sha256, motivo]) => ({arquivo, sha256, motivo})),
      pacotes, blocos: canonicoBlocos, historico, funcionalidades, correcoes
    };
  } finally { fs.rmSync(trabalho, {recursive: true, force: true}); }
}

if (require.main === module) {
  const texto = JSON.stringify(gerar(), null, 1) + '\n';
  if (process.argv.includes('--conferir')) {
    const atual = fs.existsSync(SAIDA) ? fs.readFileSync(SAIDA, 'utf8') : '';
    if (atual !== texto) { console.error('equipe/canonico/manifesto.json não confere com o que é gerado agora. Rode: node equipe/canonico/gerar-manifesto.cjs'); process.exit(1); }
    console.log('manifesto.json confere com as fontes (SHA-256 ' + L.sha256(texto) + ')');
  } else { fs.writeFileSync(SAIDA, texto); console.log(SAIDA + ' (SHA-256 ' + L.sha256(texto) + ')'); }
}
module.exports = {gerar, CADEIA, CORRECOES, COMPLEMENTOS, ANTERIORES};

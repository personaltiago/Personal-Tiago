# Agenda Personal — ESTADO

**10/12/2026 07h30 (Claude): limpeza de arquivos sem uso na raiz, PR em rascunho, sem pacote novo e sem publicar.** Pedido do Tiago (07:03): "o que tá só ocupando espaço [...] se não tiver nenhuma utilidade tem que ser eliminado". Removidos do HEAD (continuam no histórico do git, recuperáveis com `git show <commit>:<arquivo>`): `AgendaPersonal_AndroidStudio.zip` (10,5 MB, último envio 17/10) e `AgendaPersonal_v1_4_AndroidStudio.zip` (0,9 MB, 02/10), nenhum código, teste ou workflow os lê (só a regra 5 de `REGRAS.md`, atualizada); `assinar-atualizacoes-agenda.yml` da raiz (cópia velha de 11/11 do workflow, nunca roda fora de `.github/workflows/` e não tem a conferência de regressão antes de assinar; o workflow real não muda); `github/workflows/build-apk.yml` (pasta sem o ponto, nunca roda; de 02/10); `agenda-personal-cadastro-capa-v1.jpg/.png` (nenhuma referência; o cadastro usa a v2). Não muda: nenhum `.agenda.json`, o ZIP `v1.65_contas_convites`, workflows, Firebase, descanso, dados de alunos. Testes: `gerar-manifesto.cjs --conferir`, `relatorio.cjs --conferir`, `conferir-raiz.cjs` e `verificar_funcionalidades.py` (resultado no PR). Reverter: `git revert` do merge. Espaço: o histórico do repositório não diminui com isso (ver `claude/analise-espaco-repositorio-2026-12-10.md` no projeto).

**09/12/2026 15h50 (Claude): proposto alarme do fim do descanso com a tela bloqueada no site do aluno, PR em rascunho, sem pacote novo e sem publicar.** Pedido do Tiago (15:28 "O jeito 1"; 14:50 "Pode subir, vamos testar até dar certo"; área protegida do descanso). Evidência: na página `/teste-descanso.html`, num iPhone, o teste 1 (áudio comum com silêncio + alarme) tocou com a tela bloqueada (Tiago, 15:29). Não confirmado ainda: se o teste foi pela tela de início ou no Safari, o teste 2 e o efeito na música. **Muda:** `site-aluno/descanso-alarme.cjs` (novo, injetado por `montar.cjs` só na cópia servida; pacote assinado e APK intactos): ao começar o descanso, monta um WAV 16 kHz = silêncio pelo tempo do descanso + o som do fim que o aluno já usa (opção escolhida no IndexedDB `agenda_workout_audio_v1`, senão o do professor por `APWorkoutAudio.localFile('rest')`, senão três bipes de 880 Hz), no volume dos avisos, e toca num elemento <audio>; ao tocar, marca `workoutAudioCue.end` (o som antigo do fim não repete). Pulou, trocou ou terminou o treino: cancela. Celular recusou: nada marcado (jeito de antes). Voltou depois do fim sem o áudio chegar ao alarme: toca o som do fim do jeito de antes, uma vez. Fora do APK, só aluno, descanso de 1,5 s a 10 min, alarme até 30 s. **Dependências:** `exStore`/`exSave` (função global), `restUntil`, `workoutAudioCue` (ap-student-workout-audio), `APWorkoutAudio.options/status/localFile/play/subscribe`, formato do IndexedDB de sons (a montagem falha se mudarem). **Riscos:** no iPhone o áudio comum pode pausar a música do aluno e mostra "Descanso" nos controles da tela bloqueada; sinal padrão um pouco diferente do bipe do app; não testado no aparelho. **Testes:** `node site-aluno/testar-descanso-alarme.cjs` 12/12 (inclui montagem no index.html real do 1.12.364); ajuste de tela aprovado; distribuição 1/1; verificar-segredos sem achados; Chrome com o site montado e o exSave real da página: arma, toca, marca o fim e limpa no fim (os 33 erros da página aparecem igual sem o bloco, por causa da conta de aluno simulada). **Publicar (só com aprovação):** mesclar e publicar o site com 1.12.364. **Reverter:** tirar a linha do `montar.cjs` e publicar o site.**

**09/12/2026 14h50 (Claude): página de teste isolada no site do aluno, `/teste-descanso.html`, autorizada pelo Tiago (14:50: "Pode subir, vamos testar até dar certo").** Resultado do teste do Tiago (14:45): com o som de início do professor, o "tic" toca com a tela ligada e para com a tela bloqueada; a hipótese de o som manter o site vivo está descartada. A página compara: (1) um áudio comum (HTMLAudioElement) com silêncio pelo tempo do descanso e o alarme no fim, que não depende da página acordada; (2) o jeito atual (relógio da página + Web Audio). Não carrega o app, não usa Firebase nem dados de aluno; o index.html do aluno publicado não muda (conferido byte a byte). Muda só `site-aluno/montar.cjs` (copia o arquivo) e `site-aluno/teste-descanso.html`. Instalável na tela de início (manifesto próprio `/teste-descanso.webmanifest`, escopo só da página), porque os alunos de iPhone usam o app pela tela de início. Teste no iPhone pendente: Safari e tela de início. **Reverter:** apagar as 3 linhas no montar.cjs e o arquivo, e publicar o site.**

**09/12/2026 14h25 (Claude): reversão do aviso do descanso por push (PR #220), autorizada pelo Tiago (14:23: "Sim pode ser"), com publicação do site do aluno.** Motivo: o Tiago recusou o plano Blaze (11:46), então as funções descansoAluno/descansoAlunoFim nunca foram publicadas e a opção Perfil → "Aviso do descanso" aparecia aos alunos e sempre dava "Não deu para ativar". **Muda:** remove `site-aluno/descanso-push.cjs`, `sw-descanso.js`, o teste do site, as funções novas e seus testes, a dependência `web-push` e os passos novos do `firebase/publicar.sh`; `montar.cjs` volta a aplicar só o ajuste de tela. **Mantém:** opção Tela (#219) e faixa preta (#221). Entradas antigas deste arquivo ficam como histórico. Pacote assinado, Firebase de produção e regras não mudam. **Investigação (sem mudança de código):** o `ap-workout-audio` do aluno é idêntico (SHA-256 ce2d5c24…) no 1.12.349, 1.12.358 e 1.12.364; o index.html do 349 e do 364 só difere em blocos de exclusão, que não tocam em som nem no cronômetro; montar.cjs e firebase.json iguais entre as publicações do 349 e do 364 das 09:00. Logo, a falha com a tela bloqueada não vem do 1.12.359 (já revertido). Hipótese não confirmada: no iPhone o site só segue rodando enquanto toca som; o som de início da pausa (do professor) pode segurar o site até o fim. Teste em andamento pelo Tiago com sons de início de 3 min (bipe baixo, silêncio total, quase mudo), sem mudança de código. Detalhes no documento do projeto `investigacao-descanso-tela-bloqueada-2026-12-09`. **Reverter:** reaplicar o PR #220 (só faz sentido com o Blaze).**

**09/12/2026 11h (Claude): ajuste de tela (#219) reforçado, PR em rascunho, sem pacote novo e sem publicar.** Pedido do Tiago (10:57–11:02): com a opção Tela ligada ainda aparecia um pedaço da foto no alto; a faixa tem que ser só preta. Muda só `site-aluno/ajuste-tela.cjs`: faixa preta fixa (`html:before`, altura = margem reservada, acima de tudo) e a tela de entrada (`main.screen`) também desce a margem. Continua desligado por padrão. Teste: `testar-ajuste-tela.cjs` aprovado; Chrome 390x844 com a opção ligada: faixa 48 px preta (rgb 0,0,0) e a entrada começa em 48 px. Não testado no iPhone. Reverter: desligar em Perfil → Tela ou reverter o PR.

**09/12/2026 11h (Claude): proposto "Aviso do fim do descanso por push" para o site do aluno, PR em rascunho, sem pacote novo, sem publicar e sem mexer no Firebase de produção.** Teste do Tiago (10:26) com o site na 1.12.364: tela ligada toca; tela desligada não toca; ao ligar a tela, toca. A 1.12.364 (volta do som ao 1.12.358) não resolveu: o navegador congela o site com a tela desligada. O problema real é nos alunos de iPhone (10:29), que não podem usar o APK; atraso de até 5 s aceito (10:30). **Muda:** (1) `firebase/functions`: `descanso.js` (regras puras) e duas funções novas em `index.js`, `descansoAluno` (HTTPS, só para o site do aluno e só com conta de aluno deste professor: chave pública, inscrever, agendar, cancelar, testar, desinscrever) e `descansoAlunoFim` (Cloud Tasks na hora do fim; manda Web Push se o descanso ainda for o pendente); dados em `descansoPush/{uid}`, só pelas funções; chaves VAPID no Secret Manager (`DESCANSO_PUSH_CHAVES`, criadas pelo `publicar.sh`); dependência nova `web-push` 3.6.7 (npm audit: 0). Regras do Firestore não mudam. (2) `site-aluno/descanso-push.cjs` + `montar.cjs`: só na cópia servida (pacote assinado intacto), Perfil → "Aviso do descanso" (desligado por padrão) e `sw-descanso.js` (service worker só de notificações, sem cache). Agenda ao começar o descanso, cancela se pulado ou trocado, cancela 2 s antes do fim com a tela ligada (o som do app toca, sem aviso em dobro) e, ao voltar depois do fim com o aviso entregue, marca o fim como avisado (mesmo registro `workoutAudioCue` do descanso nativo 1.12.326) para o som atrasado não tocar. Não roda dentro do APK nem para o professor. **Dependências:** `exStore`/`exSave`, `restUntil`, `workoutAudioCue`, `exActiveId`/`exIndex`/`exercisesFor`, `APloadFirebase` (montagem falha se mudarem); âncora Configurações do Perfil (a mesma do ajuste de tela, #219). **Riscos:** iPhone só com o site na tela de início e iOS 16.4+; som da notificação do celular (não o personalizado); silencioso só vibra; se a tela bloquear nos últimos 2 s, não há aviso; a 1ª publicação do site deve vir depois das funções (antes disso, ativar mostra "Não deu para ativar"). **Testes:** funções 18/18 (`npm test`); site 11/11 (`node site-aluno/testar-descanso-push.cjs`, no HTML real da 1.12.364); ajuste de tela continua aprovado; distribuição 1/1; Chrome com o site montado: botão no Perfil, service worker registrado, 0 erros na página; verificar-segredos 0 achados. Não testado em aparelho. **Publicar (só com aprovação):** 1) Tiago roda `firebase/publicar.sh` no Cloud Shell; 2) publicar o site do aluno; 3) no iPhone, Perfil → Aviso do descanso. **Reverter:** desligar no Perfil; publicar o site sem o bloco; apagar as duas funções (comando no firebase/LEIA-ME.md).

**09/12/2026 (ChatGPT): ajuste de tela opcional para o site do aluno, em PR de revisão.** Perfil → Tela: margem superior preta opcional, desligada por padrão, preferência local e oito telas principais deslocadas sem alterar rodapé. Base examinada 1.12.364/470; não altera pacote, dados, Firebase, professor ou versão. 20/20 verificações estáticas/simuladas aprovadas; teste visual físico pendente. Sem publicação. Relatório: equipe/relatorios/2026-12-09-chatgpt-ajuste-tela.md.

**09/12/2026 08h55 (Claude): registro. 1.12.364 aprovado (Tiago, 08:52), mesclado (#217, 49f6391) e assinado (execução 48306262784, conteudo-48306262784-1, SHA-256 379cb23f…2fd1). Referência = 1.12.364/470. A seguir: publicar no site do aluno (autorizado) e testar com a tela bloqueada.**

**09/12/2026 08h40 (Claude): proposto 1.12.364 (seq 470), "Descanso: som do fim volta a tocar com a tela bloqueada" (SHA-256 4392692bee66214e720724ddbdde528c6ad3a9fe64c243b6ae540aefe55da7de). Pedido do Tiago (08:17–08:35): no app do aluno pelo site, com a tela bloqueada, o fim do descanso só toca ao desbloquear; antes tocava com atraso. Achado: o site do aluno foi publicado com o 1.12.359 em 08/12 10:11 (execução 48078489004, botão Publicar; não estava registrado) e o celular de teste recebeu o 1.12.359 hoje às 08:07; entre o site anterior (1.12.349) e o 1.12.359 a página do aluno só mudou em ap-workout-audio (pré-decodificação do 1.12.359). Mecanismo exato não confirmado. 08:29: site republicado com o 1.12.358 (execução 48301930085) para teste, mas o app do aluno não volta de versão sozinho. Muda: ap-workout-audio volta ao texto do 1.12.358 nas duas páginas (reversão declarada). Testes: verificar-pacote --modo pr aprovado; testar-verificador 46/46; mecanismo real aprovado; oficiais Android 18/18; verificar_funcionalidades aprovado (2 avisos antigos); conferir-raiz ok. Não testado em aparelho. Reverter: reinstalar o 1.12.363. Registro corrigido: 1.12.359 publicado no site em 08/12.**

**09/12/2026 07h20 (Claude): registro, só documentação. 1.12.363 (seq 469) aprovado (Tiago, 07:14), mesclado (#214, 272b28a) e assinado (execução 48289486993, pré-lançamento conteudo-48289486993-1, SHA-256 5ff560e1…d6e2; sem a assinatura, idêntico ao proposto edd896bd…), instalado e **validado no aparelho, em parte** (Tiago, 07:18–07:21: a aluna real vencida em 08/12 saiu de Presencial, aparece em Pagamento pendente e o aviso 'Mensalidade vencida' abriu). Ainda não conferido no aparelho: a volta depois de marcar Pago e a tela de bloqueio no app da aluna (1.12.332, não alterada). `canonico` = 1.12.363; referência = 1.12.363/469; próxima livre 1.12.364/470. Não publicado para os alunos. Arquivos: status-pacotes.json, manifesto.json (SHA-256 0331e1ba…74e1), INVENTARIO.md, CLAUDE.md e este. Nenhum pacote, página, script ou regra mudou.**

**09/12/2026 07h (Claude): proposto 1.12.363 (seq 469), "Pagamento pendente automático" (SHA-256 edd896bd74ea2031016f8dadd419372f3494ec05907ba66f8c56bba093914d92, 21.661.800 bytes), PR em rascunho a partir da referência 1.12.362/468.** Pedido do Tiago (06:41–06:49; "Pode" às 07:02): a aluna com vencimento em 08/12 continuou em Presencial em 09/12 e Gestão → Pagamento pendente mostrava 0. Não era defeito: desde o 1.12.341/342 (pedido do Tiago em 06/12) o arquivamento automático estava desligado e o cartão só contava arquivados por atraso. Nova regra do Tiago: Arquivado é só pausa (férias), à mão; mensalidade vencida vai sozinha para Pagamento pendente. **Muda (só professor.html; tools/gerar-363.cjs; autorização alteracoes-autorizadas/1.12.363.json):** (1) aluno não arquivado com financeStatus 'overdue' (dia seguinte ao vencimento, ou atraso marcado à mão) sai de Presencial/Online e dos contadores e entra em Pagamento pendente (que continua listando os arquivados por atraso antigos); não é arquivado. (2) Aulas em pausa: a partir do dia seguinte ao vencimento (ou de hoje, no atraso marcado) as ocorrências somem de Hoje/Semana/Painel e dos horários ocupados (archivedLessonHidden), não acusam conflito (candidateConflict) e vão ao despertador do Android como 'cancelada' (paymentPauseStatuses, só no envio, até 62 dias à frente; o estado salvo não muda). Para quem paga em dia, o envio já marca 'cancelada' as aulas depois do vencimento atual: se o pagamento não for registrado, a aula do dia seguinte não toca mesmo sem abrir o app; registrado, o vencimento avança e tudo volta. Realizadas continuam no histórico. (3) Bloco novo ap-pagamento-pendente(-css): aviso 'Mensalidade vencida' ao abrir o app, uma vez por dia (localStorage agendaPagamentoPendenteAviso_v1), com Cobrar (WhatsApp de sempre), Ver no Financeiro e Entendi. **Dependências:** financeStatus, studentById, isOccurrence, occurrenceKey, openChargeWhatsFor, refreshAgendaState (envolvido como no bloco do arquivamento automático). AlarmScheduler do APK (fonte em AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip, usada pelo fluxo do APK) ignora ocorrência 'cancelada' ao agendar e ao disparar. **Riscos:** área de alarmes (autorizada pelo Tiago para este caso); horário liberado pode ser ocupado por outro aluno e, se o vencido pagar depois, as duas aulas ficam no mesmo horário sem aviso automático; quem pagar e não tiver o pagamento registrado no app fica sem despertador a partir do dia seguinte ao vencimento; busca em Presencial não acha o vencido (está em Pagamento pendente). **Testes:** verificar-pacote --modo pr aprovado (#fora-dos-blocos alterado, 2 blocos novos, autorizados); testar-verificador 45/45; mecanismo real 264 verificações aprovado; oficiais Android 18/18; verificar_funcionalidades aprovado (0 falhas, 2 avisos antigos); conferir-raiz ok; Chrome equipe/testes/navegador/pagamento-pendente-363 28/28 (compara com o 1.12.362: listas, contadores, agenda, horário livre, conflito, despertador por data, nada gravado, aviso e Cobrar, pagamento devolve tudo). Os testes de navegador antigos do arquivamento automático (306) e de devedores (342) não foram rodados contra o 363. Não testado em aparelho. **Estado:** proposto. Aprovado/assinado/publicado/instalado/validado: não. **Instalar:** depois de assinado, pela Central de atualizações. **Reverter:** reinstalar o 1.12.362 assinado (nenhum dado é alterado por esta versão).

**09/12/2026 06h (Claude): registro, só documentação. 1.12.362 (seq 468) assinado (execução 48275027091, pré-lançamento conteudo-48275027091-1, SHA-256 a1e89750…b2fd; sem a assinatura, idêntico ao proposto b7ec0316…), instalado e **validado no aparelho** (Tiago, 06:08: no PDF real da versão do professor o peso de duas casas aparece como 42,7 kg no guia e nos indicadores, e a frase do limite do IMC fecha). Canônico passa de 1.12.361 para **1.12.362**; referência 1.12.362/468; próxima livre 1.12.363/469. Publicado para os alunos: não.**

**09/12/2026 00h30 (Claude): proposto 1.12.362 (seq 468), "Avaliação: mesmo arredondamento no guia do professor" (SHA-256 b7ec0316eee7fe9cdbcd29b4a68b88b0399718b90735cf72defcbc35e4a67837, 21.653.889 bytes), PR em rascunho a partir da referência 1.12.361/467. Pedido do Tiago (00:18) depois do PDF de uma avaliação real: o guia mostrava o peso como 42,6 kg e "Leitura dos indicadores" 42,7 kg, e "42,6 kg está 0,5 kg acima de 42,2 kg" não fechava. Causa: o guia usava toFixed (42,65 é 42,6499… em ponto flutuante); o relatório usa Intl pt-BR. Muda só o bloco ap-relatorio-professor de avaliacoes.html (a608fc19… → 74655eae…): fmt do motor e br do guia passam a Intl pt-BR (tools/relatorio-professor-362/). Regras, limites, textos e cálculos iguais; index, professor e cadastro idênticos. Testes: verificar-pacote --modo pr aprovado; testar-verificador 45/45; mecanismo-real ok; testes-oficiais-android 18/18; verificar_funcionalidades aprovado (os 2 avisos de antes); regras equipe/testes/relatorio-professor-362 13/13 (o caso novo reprova no motor antigo) e os do 357 11/11; Chrome equipe/testes/navegador/arredondamento-362 11/11 (caso comum: PDFs do aluno e do professor idênticos ao 1.12.361 imagem por imagem; caso fictício de 42,65 kg: 1.12.361 mostra 42,6 e 42,7, 1.12.362 só 42,7 e a conta do IMC fecha). Não testado em aparelho. Reverter: reinstalar o 1.12.361. Nada mesclado, assinado ou publicado.**

**09/12/2026 00h (Claude): registro, só documentação. 1.12.361 (seq 467) assinado (execução 48224474205, pré-lançamento conteudo-48224474205-1, SHA-256 66a27b21…9e47; sem a assinatura, idêntico ao proposto 3b60cfbd…), instalado (Tiago, 00:02) e **validado no aparelho** (Tiago, 00:02 a 00:06: Compartilhar do relatório sumiu, app normal, PDF da versão do professor baixado, aberto com formatação completa e enviado a partir do celular). 1.12.360 instalado (Tiago, 08/12 23:29). Canônico passa de 1.12.340 para **1.12.361**; referência 1.12.361/467; próxima livre 1.12.362/468. Publicado para os alunos: não. Achado no PDF real, não corrigido (política de estabilização): o guia do professor mostra o peso com uma casa diferente da página "Leitura dos indicadores" (ex.: 42,6 kg x 42,7 kg) e a diferença até o limite do IMC aparece como 0,5 kg quando os números mostrados dão 0,4. Arredondamentos diferentes; gravidade baixa; existe desde o 1.12.357.**

**08/12/2026 23h (Claude): proposto 1.12.361 (seq 467), "Avaliação: sem o Compartilhar do relatório" (SHA-256 3b60cfbdd6046ca621736caec6ed18c4edcc8022583e8ed06c85a4e8c5f675dd, 21.653.488 bytes), PR em rascunho, a partir da referência assinada 1.12.360/466. Pedido do Tiago (23:33): remover de vez o compartilhamento direto do relatório e manter só "Baixar PDF". Defeito comprovado no 1.12.360: o botão enviava um arquivo .html (text/html, ~13,5 KB) com a folha de estilos escrita como o texto literal "pdfExportCssText()", ou seja, sem formatação. Muda só avaliacoes.html, fora dos blocos (#fora-dos-blocos 4cb416c5… → 51bd5e98…): sai o botão #share-report, o manipulador dele, currentReportHtmlFile, comparisonShareText e o ramo de arquivo de nativeShare (53 linhas removidas, 4 adicionadas; −3.042 caracteres). Nenhum bloco ap-* muda (28 = 28); index.html, professor.html e cadastro.html idênticos. Fica: Baixar PDF (aluno, professor, comparação), botões do guia, o "Compartilhar" de cada avaliação no histórico (texto, mesmo comportamento), imagens de evolução e feedback. Testes: verificar-pacote --modo pr aprovado; testar-verificador 45/45; mecanismo-real 264 ok; testes-oficiais-android 18/18; verificar_funcionalidades aprovado (os mesmos 2 avisos de antes); Chrome equipe/testes/navegador/sem-compartilhar-361 19/19 (PDFs do aluno, do professor e da comparação idênticos ao 1.12.360 imagem por imagem, mesmos nomes, páginas e dados de reimportação). Não testado em aparelho. Instalar: importar o arquivo assinado na Central de atualizações (depois de aprovado e assinado). Reverter: reinstalar o 1.12.360; nenhum dado é afetado. Nada mesclado, assinado ou publicado.**

**08/12/2026 (ChatGPT):** PR #208, correção pontual das regras do ponteiro: existência da revisão, contador vigente e quantidade de partes, metadados imutáveis. Testes do emulador ampliados. Pacote 1.12.360/466 inalterado (SHA-256 0af22ed21b301c8d7cc4e90532c133bc0dbddc133d888651acc3d6fcd8c4491b). CI aprovado no commit 28848b1 (segurança 48129141162, regressão 48129141834, avisos 48129141164); sem merge, assinatura, publicação ou dados reais. Reverter o commit pontual não recupera dados apagados.

**08/12/2026 14h (Claude): 1.12.360 (seq 466) regenerado, SHA-256 0af22ed21b301c8d7cc4e90532c133bc0dbddc133d888651acc3d6fcd8c4491b, PR #208 em rascunho (rodada da revisão das 13h56). (1) Conferência agenda do aparelho x conta passou a comparar o CONTEÚDO de cada registro de todas as listas e campos da agenda e das avaliações (antes só os ids), montando a cópia local com o mesmo modelo da sincronização. (2) Concorrência na limpeza das revisões: cada revisão grava o contador de exclusões (exclusoesN) no documento principal; revisão com contador menor nunca pode virar a atual (regras), então é apagada sem corrida; incompleta com o contador atual fica (substitui a regra dos 10 minutos). (3) Aparelho do aluno: a data de referência só avança com cadastro aprovado e ativo, não com renovação de sessão. (4) Depois das regras novas, falha ao ler os marcadores impede a sincronização (sonda em exclusoes/ + marca local); só na migração vale como "nenhuma exclusão". (5) Política de retenção do sinal público documentada como proposta, sem exclusão automática. Testes locais: motor/admin 39, ponte 30, Chrome 58/58, 5 obrigatórios aprovados; emulador no CI. Regras NÃO publicadas. Não testado em aparelho.**

**08/12/2026 (Claude): proposto 1.12.360 (seq 466), "Alunos: exclusão definitiva" (SHA-256 1e6d51e018c7d5ca0c9772ba8387a6ff487e6a2cdaa8fd225b6ddb0efc0cbe53), PR #208 em rascunho, com a última rodada (13:22). Corrigido: ponte relê o ponteiro antes de apagar a revisão nova (resposta perdida = sucesso) e nunca apaga a revisão atual; com as regras ATUAIS a sincronização quebrava (lia exclusoes, negado) e agora segue; verificação prévia compara o conteúdo de tudo o que não é do aluno e confirma no servidor que a agenda da conta é igual à do aparelho; sinal público com a data da exclusão mais recente (só limpa se posterior à última sessão válida); conta desativada não conta como excluída; procedimento de órfãs com --manutencao, máximo e segunda conferência. Testes: emulador no CI 54/54 (inclui compat-regras-atuais contra as regras da main); motor e procedimentos 38/38; ponte 28/28; Chrome 50/50; os 5 obrigatórios aprovados. Limite do emulador: pré-condição de versão na URL do PATCH lida como versão 0 (a ponte do 1.12.359 dá o mesmo resultado). Regras NÃO publicadas. Não testado em aparelho. Detalhes: equipe/exclusao-aluno/PLANO.md.**

**08/12/2026 (Claude): 1.12.358 assinado (PR #204 mesclado com aprovação do Tiago às 08:48; execução 48064196652, arquivo assinado 8700bfd9…f527, entregue ao Tiago). Proposto 1.12.359 (seq 465), "Descanso: som do fim sem atraso" (SHA-256 a23bdaf56208f201aadd544f47d24f845c1dab1f671d5e12fb2abb2ea4b86823). Pedido do Tiago às 08:56: o som do fim do descanso dos alunos toca uns 3 s atrasado; som personalizado, alunos no site (não usam o APK), tela normal e bloqueada; autorizou às 09:01 ("Pode"; área protegida do descanso). Causa: `ap-workout-audio` decodificava o áudio personalizado só na hora de tocar, a cada toque. Correção: ao tocar o som de pausa do início do descanso, o som do fim já é decodificado e guardado (até dois, pela revisão do som); no fim só toca. Componente compartilhado: as duas cópias (index.html e professor.html) com o mesmo texto (ce2d5c24… → 4340a5b5…). Não muda quando o fim é detectado (conferência a cada 0,5 s), duração, cronômetro, som escolhido, volume, som padrão, alarme do APK nem notificações. Gerador `tools/gerar-359.cjs`, bloco em `tools/descanso-som-359/`. Teste no Chrome `equipe/testes/navegador/descanso-som-359/descanso-som-chrome.cjs` (som fictício de 20 s, decodificação atrasada 2,5 s para imitar o celular): 1.12.358 tocou 2,6 s depois do fim (defeito reproduzido); 1.12.359, 0,3 s depois, uma vez, uma decodificação. Verificador modo pr aprovado; testar-verificador 46/46; mecanismo real aprovado; oficiais Android 18/18; verificar_funcionalidades aprovado (2 avisos antigos). Com a tela bloqueada, o navegador ainda pode segurar a página (limite do site, não corrigido aqui; ver PR #94). Não testado em aparelho. Reverter: reinstalar o 1.12.358.**

**08/12/2026 (Claude): proposto 1.12.358 (seq 464), "Avaliação: letra maior no guia do professor" (SHA-256 d2ec0c40b0a4faa9580a0564ecf7e3872489b7e9232ca77f05cba23c79e068ec, 21,5 MB). Parte da referência assinada 1.12.357 (execução 48053636282, arquivo assinado b41f3b32…6dc8; "assinado" registrado neste mesmo ramo, vindo do PR #203). Pedido do Tiago às 08:05 e 08:26 (sobrava espaço; letra ainda maior, pode desfazer colunas): no guia do professor, letra cerca de 60% maior e de tamanho fixo (sem o ajuste automático por folha, que deixava a primeira folha de cada parte menor que as de continuação), também nas folhas de continuação (seções marcadas com a classe apg-prof); o resumo passa de duas colunas para quatro quadros em sequência; às 08:39, também as tabelas de diferença entre lados e de evolução. As anotações do professor ficam no tamanho de antes (texto livre, pode ser longo). Página do aluno igual. Blocos de `avaliacoes.html`: `pdf-page-layout-source` (b32926e3… → c7cf15ff…) e `ap-relatorio-professor` (22eadbd3… → a608fc19…). Gerador `tools/gerar-358.cjs`; arquivos em `tools/relatorio-professor-358/`. Testes: ver PR #204. Chrome `equipe/testes/navegador/guia-professor-358/guia-professor-chrome.cjs`: aluno 6 páginas (igual ao 1.12.357), professor 15 páginas (antes 10), dados de reimportação idênticos. Não testado em aparelho. Instalar: importar na Central de atualizações. Reverter: reinstalar o 1.12.357.**

**08/12/2026 (Claude): proposto 1.12.357 (seq 463), "Avaliação: guia do professor no PDF e fotos mais leves" (SHA-256 791502a818334421e9f3a6adf8ebc7eac01e2a92787b207d269f4730fdd7ed79, 21,5 MB). Parte da referência assinada 1.12.349. A pedido do Tiago (07:31), junta num só pacote o guia do professor (antes 1.12.350, este PR #202) e as fotos leves (antes 1.12.356, PR #200 de outra sessão), para não haver dois pacotes partindo da mesma referência. 1.12.350 a 1.12.356 não foram assinados, publicados nem instalados (o 1.12.350 só existiu neste PR). Só `avaliacoes.html` muda: bloco novo `ap-relatorio-professor` (motor de regras + guia-pdf.js); estilos no fim de `pdf-page-layout-source`; cinco trocas fora dos blocos (páginas depois da síntese, com try/catch; `apRefazerRelatorio`; método 24,9 → limite de 25,0; `rangeShort` 18,5–24,9 → 18,5 a <25,0; nome do PDF da versão do professor com _PROFESSOR); e as 17 fotos de `ap-fotos-medidas` em WebP (mesmas dimensões, PSNR acima de 40 dB; de 2,7 MB para 0,34 MB). Barra do relatório: "PDF: versão do aluno / do professor" (padrão: aluno) e "Copiar roteiro". Versão do aluno (Tiago, 08/12 07:08): síntese + "Entendendo sua avaliação" só com as falas para o aluno + as páginas de sempre; nome de sempre. Versão do professor: "Como ler esta avaliação", "Como explicar ao aluno", "O que cada número quer dizer" e anotações; arquivo termina em _PROFESSOR. Aprovação: guia às 07:20 ("Pode top de Ms"); fotos juntadas a pedido dele às 07:31. Descoberta: o botão "Compartilhar" não manda o PDF, manda uma página HTML com um texto de resumo, e esse HTML sai sem estilos (o código escreve o texto literal "pdfExportCssText()" no lugar da folha de estilos) — defeito antigo, não corrigido. Não muda cálculos, dados, o app do aluno, descanso, alarmes nem notificações. Ao mesclar o PR #202, o fluxo de assinatura assina. Instalar: importar na Central de atualizações. Reverter: reinstalar o 1.12.349.**

**08/12/2026 (Claude): Relatório de interpretação da avaliação do professor, 1ª parte (PR em rascunho `claude/relatorio-professor-interpretacao`). Só o motor de regras, isolado e testado; ainda NÃO entra no app (nenhum pacote gerado, nada em avaliacoes.html). Arquivo: `tools/relatorio-professor-357/relatorio-professor.js` (vai virar o bloco `ap-relatorio-professor` do avaliacoes.html no pacote 1.12.357). Regras determinísticas, sem IA, sem rede: R1 (massa livre × peso-limite do IMC), R2 (massas fecham com o peso, 0,1 kg), R3 (índice de massa livre 25/27), R4 (IMC acima com gordura na faixa atlética), R5/R5b (objetivo × resultado; gordura abaixo da faixa atlética, "pouco" até 3 pontos), R6 (lados, 2 cm), R8 (soma das dobras, 4 mm), R9 (protocolo ou equação diferente), R10 (RCQ sem classificação), R11 (1 kg do limite inferior do IMC), R12 (gordura acima da faixa geral: dobras menos precisas, acompanhar cintura e peso). Gordura muito baixa (mais de 3 pontos abaixo da faixa atlética) explica que pode ser erro de medida ou pessoa muito magra. R7 (dobra isolada) retirada. Limites aprovados pelo Tiago em 08/12/2026 06:32; os limites do R5b e do R12 foram aprovados às 06:47. Gera resumo, alertas com "Para você" e "Para falar com o aluno", 8 indicadores-chave, tabela de lados, evolução (sem zeros quando não há histórico) e roteiro em 5 passos. Testes: `node --test equipe/testes/relatorio-professor-357/regras.test.cjs` (11/11, todos com casos FICTÍCIOS). Integrado no pacote 1.12.357.**

**07/12/2026 (Claude): 1.12.350 (fundo preto na Evolução do aluno) foi montado, aprovado e assinado, mas o Tiago decidiu não seguir com ele (13:28: "Você pode deletar ele"). Removido da main (arquivo, gerador, teste, autorização, manifesto e status) e o pré-lançamento conteudo-47854658641-1 apagado. Nunca foi publicado nem instalado. A referência volta a ser o 1.12.349/455 e a versão livre volta a ser 1.12.350/456.**

**07/12/2026 (Claude): 1.12.349 PUBLICADO no site do aluno (workflow às 10:28, sucesso). Confirmado pelo Tiago às 13:38 no site. Validação parcial: não testado em aparelho de aluno real. A referência continua 1.12.349/455.**

**07/12/2026 (Claude): Tiago aprovou (10:16) e o PR #194 foi mesclado: 1.12.349 assinado (pré-lançamento conteudo-47840372157-1). A referência passa a ser o 1.12.349. Ainda não publicado nem instalado.**

**07/12/2026 (Claude): proposto 1.12.349 (seq 455), Evolução do aluno: sem importar PDF e Compartilhar visível no Resumo (SHA-256 3f3e10ed070868d604b8aa37ac63e448f492ab0c90e4c34ee1e192173354d004). Pedidos do Tiago (07/12 09:57 e 10:09, com as imagens de referência da Evolução). Parte da referência assinada 1.12.348. (1) Bloco novo `ap-sem-importar-pdf` em `index.html` (tools/sem-importar-pdf-349/sem-pdf.js): esconde todo botão `assChoosePDF` e o cartão "duas formas", torna `assChoosePDF` um não-faz-nada, desativa o campo `assPDFInput` e tira dos textos as frases que sugeriam importar. A importação já era só local (IndexedDB do celular do aluno, sem rede); a remoção é decisão de segurança/produto do Tiago. Não apaga o que algum aluno já importou. `assImportPDFs` fica intacta (o caminho do professor/avaliação automática a usa). (2) Duas trocas exatas no bloco `ap-evolucao-relatorio` (`renderAssessments`, ramo do Resumo): a aba Compartilhar, que só aparecia depois de visitar Medidas, Peso ou Composição (a aba existe desde o 1.12.342, mas `bar.hidden` só era atualizado fora do Resumo), passa a aparecer também quando a Evolução abre direto no Resumo (prepara a imagem e mostra a aba com avaliação; esconde sem avaliação). A imagem compartilhada (drawReport, azul/rosa com borboleta e logo) não mudou e foi conferida contra as referências. Correção do meu erro anterior: eu tinha dito que o Compartilhar da Evolução nunca existiu; existe, a busca falhou. Testes: verificador PR aprovado (ap-evolucao-relatorio autorizado), testar-verificador 46/46, mecanismo real aprovado, oficiais Android 18/18, funcionalidades 0 falhas, ponte 21/21, Chrome sem-importar-pdf-349 (com duas avaliações: abas Resumo/Medidas/Peso/Composição/Compartilhar logo no Resumo, prévia de 1080 px, sem botões de PDF; o mesmo teste reprova no 1.12.348). Limite: com avaliação, abrir o Resumo agora gera a imagem em segundo plano (custo pequeno, em cache por dado). Não testado em aparelho. Não assinado nem publicado. Reverter: reinstalar o 1.12.348.**

**07/12/2026 (Claude): o fluxo Publicar site do aluno falhou para o 1.12.348 (execução 47828827897, "esperava 1 arquivo assinado") porque 347 e 348 saíram no mesmo pré-lançamento. Corrigido em `publicar-site-aluno.yml`: escolhe o arquivo assinado cujo nome contém a versão pedida (testado no pré-lançamento real: devolve o asset do 348). Não mexe em assinatura, chaves nem conteúdo.**

**06/12/2026 (Claude): Tiago aprovou ("Pode", 22:11) e o PR #189 foi mesclado: 1.12.347 e 1.12.348 assinados juntos (pré-lançamento conteudo-47734905023-1). A referência passa a ser o 1.12.348 (SHA-256 do arquivo assinado no manifesto). Instalar o 1.12.348 no lugar do 346. Ainda não publicado nem instalado.**

**06/12/2026 (Claude): proposto 1.12.348 (seq 454), convite para escolher o pet (SHA-256 77259c364429cab591d9a91f206c757ad65694569373465528f4249d370e72e3). Parte do pacote 1.12.347 (PR #188, ainda NÃO assinado) e o contém; a autorização declara o bloco `ap-render-leve` herdado. Um bloco novo em `index.html` (aluno): `ap-pet-convite` (tools/pet-convite-348/convite.js). Quem ainda não escolheu pet (sem espécie, sem resposta guardada) vê, no lugar do botão "+" do pet, o cartão "Quer um parceiro de treino?" (segue a cor do tema do aluno e o modo claro) com "Quero meu pet" (abre a escolha de sempre e marca o pet como visível) e "Agora não"/× (guarda `agenda_pet_convite_v1_<aluno>=nao` neste aparelho; o painel volta a ficar como estava). Professor e quem já respondeu não veem. Não mexe em pet escolhido, XP, descanso, alarmes, notificações, Firebase nem dados. Testes: verificador PR, testar-verificador 47/47, mecanismo real (246), oficiais Android 18/18, funcionalidades 0 falhas, ponte 21/21, Chrome pet-convite-348. Limite: a resposta fica no aparelho (outro aparelho ou limpar dados pergunta de novo uma vez). Não testado em aparelho. Não assinado nem publicado. Reverter: reinstalar o 1.12.347 ou 1.12.346.**

**06/12/2026 (Claude): proposto 1.12.347 (seq 453), Painel e Reposições só quando abertos (SHA-256 feaac4d8b0ce9cbf4b0e02e6270ad5112bc3230a67d3e196b694ed49d3134188). Parte do 1.12.346 assinado. Troca o conteúdo do bloco `ap-render-leve`: além de Semana/Disponibilidade/Treinos/Financeiro/Hoje, o `renderAll` pula `renderDashboard` (Painel/Mais) e `renderMakeup` (Reposições) quando não estão abertas; Reposições é desenhada por gancho no `showScreen` (não tinha desenho na entrada); `renderTrainerProfile`, o ponto `headerNotificationDot` e o selo de mensalidades continuam atualizados a cada salvamento. Medição, 300 alunos de teste no Chrome: CPU normal renderAll 185 -> 147 ms; CPU 4x mais lenta (celular médio simulado) 970 -> 672 ms; no 1.12.344 original eram ~6.100 ms. Testes: verificador PR, testar-verificador 46/46, mecanismo real, oficiais Android 18/18, funcionalidades 0 falhas, ponte 21/21, Chrome render-leve-347 (20 telas idênticas à referência; cabeçalho, ponto e Reposições pendente; o teste reprova se qualquer salvaguarda for removida), aviso/resumo/busca contra o 347. Não testado em aparelho. Não assinado nem publicado. Reverter: reinstalar o 1.12.346.**
**06/12/2026 (Claude): aprovado (21:16) e assinado 1.12.346 (conteudo-47728248211-1; não publicado, não instalado). Proposto 1.12.346 (seq 452), pesquisas mais leves (SHA-256 a6f5f8e3706e39ee206167c011da3116a7b9fa26fdb0cd90b56a2ca492f11e7f). Parte do 1.12.345 assinado. Bloco novo `ap-busca-debounce` (professor.html): as caixas de pesquisa (`input[type=search]`) esperam 200 ms de pausa e redesenham a lista uma vez (embrulha só o `oninput` já existente; sai também ao perder o foco; não toca pesquisas ligadas por addEventListener). Medição no Chrome (120 alunos, digitando 13 letras no Financeiro): redesenhos durante a digitação 13 -> 0; resultado final idêntico (Financeiro, Treinos, busca sem resultado). Testes: verificador PR, testar-verificador 46/46, mecanismo real, oficiais Android 18/18, funcionalidades 0 falhas, Chrome busca-debounce-346, e os testes render-leve/aviso/resumo rodados contra o 346. Não testado em aparelho. Não assinado nem publicado. Reverter: reinstalar o 1.12.345. Correção de registro: o banco do Firestore está em southamerica-east1 (São Paulo), confirmado pelo Tiago no console; a minha afirmação anterior de que estava nos EUA vinha de um valor padrão do código e estava errada.**
**06/12/2026 (Claude): 1.12.344 publicado (20:18) e instalado; 1.12.345 aprovado (20:36) e assinado (conteudo-47723822129-1; não publicado, não instalado). Proposto 1.12.345 (seq 451), app do professor mais leve com muitos alunos (SHA-256 97c83f9c55f58b759c207ef19ba090f35900b06a7711f29c8ea3d16e38b97ac2). Parte do 1.12.344 assinado. Medição no Chrome (desktop, dados fictícios): cada salvamento redesenhava todas as telas: 50 alunos 250 ms, 150 alunos 490 ms, 300 alunos 1.220 ms; gravar o JSON leva ~1 ms (o peso é o desenho). Muda: bloco novo `ap-render-leve` (professor.html): dentro de `renderAll` as telas Semana, Disponibilidade, Treinos, Financeiro e Hoje só são redesenhadas se estiverem abertas (o `showScreen` já as desenha ao entrar); o selo/alerta de mensalidades (`renderFinanceAlert`) continua atualizado. Depois: 50 alunos 52 ms, 300 alunos 185 ms (~6,6x). Testes: verificador PR, testar-verificador 46/46, mecanismo real, oficiais Android 18/18, funcionalidades (0 falhas, 2 avisos antigos), Chrome `equipe/testes/navegador/render-leve-345` (18 telas idênticas à referência sem o bloco, selo igual, telas abertas atualizam na hora; teste reprova se o selo deixar de ser atualizado). `evolucao-342/relatorio.cjs` expira por tempo também na main (teste preso ao pacote 342; anterior a esta mudança). Não testado em aparelho; no Xiaomi o ganho em ms deve ser maior que no desktop. Não assinado nem publicado: aguarda aprovação do Tiago. Reverter: reinstalar o 1.12.344. Próximos gargalos medidos (300 alunos): Painel 76 ms, Reposições 51 ms por salvamento; pesquisas sem debounce e sincronização de 30 s ainda por tratar.**
**06/12/2026 (Claude): aprovado (20:01) e assinado 1.12.344 (conteudo-47719804653-1; não publicado, não instalado). Proposto 1.12.344 (seq 450), aviso visual do AP-002 no app do professor (SHA-256 fa92000810ec1c4d0ed43a5adcef4877a9ec60889600d6014b988328a148198b). Parte do 1.12.343 assinado. Muda: (1) bloco novo `ap-evolucao-pendente-aviso` (professor.html): quando POST /api/teacher-agenda responde `saved` com `evolucaoPendente`>0, mostra faixa no topo "Agenda salva, mas a evolução de N aluno(s) ainda não chegou…" com "Tentar de novo" (chama APTeacherSync.sync) e fechar; some na sincronização seguinte sem pendência; (2) `ap-servidor-firebase` nas 3 páginas = ponte atual (AP-002 contagem, AP-004 fotos em lotes de 8, AP-005 evolução agrupada, AP-006 limite de 30 s). Não toca descanso, alarmes, notificações, login, Firebase, dados. Testes: verificar-pacote --modo pr, testar-verificador 46/46, mecanismo-real, testes-oficiais-android 18/18, verificar_funcionalidades (0 falhas, 2 avisos antigos), ponte.test 20/20, Chrome equipe/testes/navegador/aviso-evolucao-344. Não testado em aparelho. Não assinado nem publicado: aguarda aprovação do Tiago. Reverter: reinstalar o 1.12.343. Observação: a ponte do servidor (ChatGPT→Firestore) só passa a valer no servidor quando ele for reimplantado; o app só avisa se o servidor já devolver `evolucaoPendente`.**
**06/12/2026 (Claude): proposto 1.12.343 (seq 449), anel "Evolução geral" e frase do troféu na Resumo (SHA-256 9c498f43d9e92ebbfab576fd18f5b9fb309a74554a5698d5d603fe53dd5f944d).** Pedido do Tiago 06/12 18:49 ("inventa alguma coisa, alguma frase"; "Tá, pode ser"). Parte da referência 1.12.342/448 (assinada). Mudança só no bloco `ap-evolucao-relatorio` do index.html (`tools/gerar-343.cjs`, autorização `alteracoes-autorizadas/1.12.343.json`).
- **Regra do anel (minha, não do Tiago):** evolução geral = variação % da massa magra − variação % da massa gorda em kg, comparando com a base escolhida (Inicial ou Anterior); o anel enche até 25%; nota negativa deixa o anel vazio; primeira avaliação mostra "—". Frase do troféu por faixa da nota (≥10, ≥3, entre −3 e 3, ≤−3 e sem comparação). Também corrige a linha "% Gordura" que ficava sobreposta aos números.
- **Testes:** verificador, mecanismo real, oficiais Android, funcionalidades, conferir-raiz e Chrome (`equipe/testes/navegador/evolucao-343/resumo.cjs`, mais o teste da Evolução e o de devedores contra o 343). Em aparelho: não testado.
- **Estado:** proposto. Aprovado/assinado/publicado/instalado/validado: não. **Reverter:** reinstalar o 1.12.342 assinado.

**06/12/2026 18:40 (Claude): 1.12.342 aprovado pelo Tiago, mesclado (#174, 7b9ede9) e ASSINADO** pelo fluxo oficial (pré-lançamento `conteudo-47711706372-1`, não é o latest; nada publicado para os alunos). Falta: publicar (só com pedido do Tiago), instalar e validar no aparelho. Pendente: fórmula do anel Evolução geral e da frase do troféu na Resumo.

**06/12/2026 (Claude): proposto 1.12.342 (seq 448), Evolução física + devedores sem arquivar sozinho (SHA-256 8b50f5032752356459e0dbb587abd9bae612a1385c07beb6150b8cbcc65219b7).** Pedido do Tiago 06/12 17:12: "arruma todos os defeitos dele e junta os dois e me entrega essa nova versão 1.12.342". Substitui o 1.12.341 de devedores (PR #173) e o rascunho #163 (Evolução física, ChatGPT).
- **Como** (`tools/gerar-342.cjs`, autorização `alteracoes-autorizadas/1.12.342.json`, 6 blocos): professor.html: `ap-finance-auto-archive` com `overdue()` vazio e, no cartão em atraso, `Excluir aluno` no lugar de `Arquivar por atraso` (mesmo que o 341). index.html: `ap-avaliacao-automatica` (dobras e IMC no resumo sincronizado), blocos novos `ap-evolucao-relatorio-css` e `ap-evolucao-relatorio` (telas Resumo/Medidas/Peso/Composição e botão Compartilhar na mesma linha das 4 abas (cinco botões, sem texto quebrado; não é aba; Compartilhar com contorno como as abas, preenchido só quando selecionado (mostra a prévia e o botão Compartilhar); a arte ocupa a tela de borda a borda, sem faixas pretas nem sobra embaixo; a Resumo não mostra mais os cartões de data com foto — a data se troca pelo seletor da própria tela)), ligação em `#fora-dos-blocos` (`tools/evolucao-342/`).
- **Defeitos do #163 corrigidos:** imagens em WebP (o pacote do #163 tinha 32,9 MB; este tem 24,7 MB, +1 MB sobre o 340); dois defeitos de arte retocados (`% Gordura` riscado e traço após `Soma das`; `referencias/retocar.py`) e relatório compartilhado no modelo 4:5 enviado pelo Tiago (1122x1402, todos os desenhos mantidos), fundo limpo gerado por `referencias/modelo45.py` e valores desenhados por canvas (PNG 1080x1350), sem o botão desenhado.
- **Limitação que permanece:** as telas do aluno são imagem de fundo com texto sobreposto em coordenadas fixas; se mudar o layout da arte, o texto precisa ser reposicionado.
- **Não muda:** Mensalidade pendente do aluno (1.12.332), descanso, alarmes, notificações, Firebase, login, mascotes. Excluir aluno NÃO apaga avaliações nem fotos.
- **Testes:** verificador `--modo pr` aprovado; testar-verificador 45/45; mecanismo real aprovado; oficiais Android 18/18; verificar_funcionalidades aprovado (0 falhas, 2 avisos já existentes). Chrome: ver PR. Não testado: aparelho físico.
- **Aguarda** a aprovação do Tiago. Instalar o assinado no lugar do 1.12.340; reverter = reinstalar o 1.12.340 assinado.

**03/12/2026 08:05: 1.12.340 (seq 446) instalado e publicado pelo Tiago; APK 1.215 instalado, conforme dossiê de transição.** `canonico` = 1.12.340. Referência permanece 1.12.340. Próxima versão livre 1.12.341/447. Validação da lista de sons, foto de perfil e som de descanso no aparelho ainda pendente. Nenhum código do aplicativo alterado.
**03/12/2026 00:25: APK Android 1.215 gerado** (PR #158 mesclado; execução 47034571570; Release `android-1.215-conteudo-1.12.269-47034571570`; SHA-256 `cd45a3fe85a80c679253ea65e3d0375e746430197449bfc69462a0beda847a28`). Conferido contra o 1.214: mesmo certificado (`1166c0b2…`), versionCode 1095, permissões, atividades, serviços, receptores e provedores iguais; mudam só AndroidManifest (versão), classes.dex, agenda-build.json e baseline.prof. Não instalado ainda.
**03/12/2026 (Claude): Android 1.215 aprovado pelo Tiago (02/12 23:58, "Tá aprovado")** — só `MainActivity.onActivityResult`: quando a escolha de arquivos permite vários, entrega todos à página (ClipData; antes, com vários marcados, não entregava nenhum). Para a lista de sons do professor (1.12.340). Versão 1.215 / 215; inventário regenerado (165 arquivos); `tests/run_all.py` aprovado. Reverter: gerar 1.216 sem a mudança (o Android não volta versão por cima).
**03/12/2026 00:10: 1.12.340 assinado (conteudo-47032213919-1); sem a assinatura idêntico ao proposto. 1.12.339 instalado e publicado pelo Tiago (02/12 22:15); `canonico` = 1.12.339. `sincronizar-site-aluno.yml` desativado (lia o manifesto do ChatGPT; a publicação agora é pelo botão). Falta: esperar 2–3 dias e desligar o servidor do ChatGPT.**
**03/12/2026 (Claude): proposto 1.12.340 (seq 446), lista de sons do professor (SHA-256 0640a97499a7fb992eccf860b005c8d6a21a839a24d95d7cb49bd9f2e1148ea1).** Pedido do Tiago 02/12 22:35–23:50. Bloco novo `ap-sons-biblioteca` (professor.html; fonte `tools/sons-biblioteca/ap-sons-biblioteca.js`): "Escolher áudio" guarda vários arquivos numa lista por aviso (IndexedDB `agenda_sons_biblioteca_v1`, até 12 por aviso, até 8 MB cada); o quadradinho do aviso abre a lista (▶ ouvir, ✕ apagar, toque no nome = usar). Usar entrega o arquivo ao MESMO campo de arquivo do app (o resto do caminho — salvar, validar, tocar, despertador, envio aos alunos — não muda). Escolher vários de uma vez no Android precisa do APK 1.215 (ClipData). Chrome 12/12 (`equipe/testes/navegador/lista-sons-340/`). Reverter: reinstalar o 1.12.339.
**02/12/2026 21:50: 1.12.339 assinado (conteudo-47014146386-1); sem a assinatura idêntico ao proposto.**
**02/12/2026 (Claude): saída do ChatGPT, etapa 3 — sons do treino: proposto 1.12.339 (seq 445, SHA-256 e4ecf321df027ea27efca5d085b0b2a4ca7f188c1ff53f1db0017932e85d16da).**
- **Pedido:** Tiago 20:34–20:37 ("bora tirar a próxima pendência"; a pendência apresentada era os sons, encostando no som do descanso).
- **Como:** só a ponte (`ap-servidor-firebase`) atende `/api/workout-audio` (catálogo com `choices=1`, baixar `…/{tipo}?revision=`, enviar, `…/default`) pelo Firestore: `professor/{T}/audios/{tipo}` + pedaços de até 700 mil caracteres em `professor/{T}/audiopartes/{tipo}-{revisão}-{i}`, conferindo SHA-256. `ap-workout-audio` (quando e como o som toca) igual ao 1.12.338. Regras: alunos aprovados do professor só LEEM `audios`/`audiopartes` — PRECISAM ser publicadas (Cloud Shell) ANTES de publicar o 1.12.339. **Publicadas pelo Tiago em 02/12/2026 21:39.** 1.12.338 publicado pelo Tiago (confirmado 21:41). Sons personalizados que estavam no ChatGPT: o professor envia de novo uma vez.
- **Testes:** ponte 16/16; Chrome 7/7 (`equipe/testes/navegador/sons-firebase-339/`); regras no emulador pelo verificar-seguranca.yml.
- **Reverter:** reinstalar o 1.12.338.
**02/12/2026 19:50: 1.12.336 instalado e publicado pelo Tiago pelo botão novo (19:04, "Publicação concluída"): a publicação já não passa pelo servidor do ChatGPT. `canonico` = 1.12.336. 1.12.337 publicado no site do aluno (19:45). Pendente: APK 1.214 instalado pelo Tiago.**
**02/12/2026 18:10 (Claude): APK Android 1.214 gerado** (PR #144 mesclado; execução 46978850462; Release `android-1.214-conteudo-1.12.269-46978850462`; SHA-256 `e01e350d5471b5fcdfd5a05fca1367044d3b14a25f9c6bde1c198b16f51b6254`). Conferido contra o 1.213: mesmo pacote e mesmo certificado (`1166c0b2…`), versionCode 1094, permissões, atividades, serviços, receptores e provedores iguais; mudam só AndroidManifest (versão), classes.dex, agenda-build.json e baseline.prof; o endereço do ChatGPT some do código (4 → 0) e o do site entra (0 → 4). Site republicado com o 1.12.335 já servindo `/api/manifest`, `/api/bundle` e `/api/android-installer` (PR #143). **Não instalado ainda**; falta o Tiago instalar e testar.
**02/12/2026 20:25: 1.12.338 assinado (conteudo-47002687011-1); sem a assinatura idêntico ao proposto.**
**02/12/2026 (Claude): saída do ChatGPT, etapa 3 (só foto de perfil): proposto 1.12.338 (seq 444, SHA-256 237639c56061e94f4c17f694ae1bdb3f92f0e9ca39d2652327836c07be720c99).**
- **Pedido:** Tiago 20:04–20:06 ("é foto do perfil… pode seguir com as fotos"). Fotos de avaliação ficam só no app do professor. Sons do treino: fora (sem pedido; tocam no som do descanso).
- **Como:** ponte (`tools/servidor-firebase/ponte.js`, bloco `ap-servidor-firebase` em index/professor/cadastro) atende `/api/student-photo` e `/api/student-photos` pelo Firestore `usuarios/{uid}/foto/atual` (mesma validação do servidor antigo: JPEG até 512×512, até 160 mil caracteres). `ap-photo-sync`: marca local `_v1_` → `_v2_` (cada aluno reenvia sozinho, uma vez, a foto salva no celular). Regras novas em `firebase/firestore.rules` (`match /foto/{docId}`) — PRECISAM ser publicadas (Cloud Shell) ANTES de publicar o 1.12.338. **Publicadas pelo Tiago em 02/12/2026 20:15 ("Deploy complete!").**
- **Testes:** ponte 13/13; Chrome 9/9 (`equipe/testes/navegador/foto-perfil-338/`); regras no emulador pelo verificar-seguranca.yml.
- **Reverter:** reinstalar o 1.12.337 (as fotos voltam a ir para o servidor antigo; as regras novas só acrescentam permissões).
**02/12/2026 19:40: 1.12.337 assinado (conteudo-46995810958-1); sem a assinatura idêntico ao proposto. Publicação no site pedida pelo Tiago (19:30).**
**02/12/2026 (Claude): proposto 1.12.337 (seq 443): Personalização do aluno sem "Imagem de fundo" (SHA-256 4f66d7a22f0aaefd449231b277778090c46d694cb8a2d325ebc54fe7c6484c38).** Pedido do Tiago 19:06–19:15 (a opção não fazia nada). Bloco novo `ap-sem-imagem-fundo` no fim do `<head>` do index.html: esconde a linha (`openBackgrounds()`) e o diálogo `#bgDialog` com estilo na própria linha; não apaga código nem preferência. Chrome 6/6 (`equipe/testes/navegador/sem-imagem-fundo-337/`). Reverter: reinstalar o 1.12.336.
**02/12/2026 18:30 (Claude): correção do site do aluno: mascote não carregava ("Tentar carregar o pet", print do Tiago 18:19).** Causa: o site só publicava index.html; `APMascotArt.load` busca `cadastro.html` ao lado. `site-aluno/montar.cjs` passa a publicar também `cadastro.html` e `avaliacoes.html` (sem `professor.html`). Reproduzido e conferido no Chrome (só index → erro; com os arquivos → carrega). `distribuicao.test.cjs` 13/13. **Mesmo PR (mesmo relato da aluna, 18:22):** a tela de instalar no Android dizia "o app já está instalado" quando o Chrome não oferecia a instalação, sem conferir; a aluna com o app antigo do ChatGPT não conseguia instalar. Agora só diz isso se o Chrome confirmar (`getInstalledRelatedApps` + `related_applications` no manifesto); senão mostra os passos pelo menu ⋮ do Chrome ("Instalar app"). site-instalar-direto 14/14; site-aviso-atualizacao 13/13.
**02/12/2026 18:20: 1.12.336 assinado (conteudo-46982868009-1); sem a assinatura idêntico ao proposto.**
**02/12/2026 (Claude): proposto 1.12.336 (seq 442), Publicar pelo app via GitHub (SHA-256 bedc84bd67d5b07e436b1d626d86dedc08ace1ee4deb9dd0d357df1e44e1074b).**
- **Pedido:** Tiago (17:55–17:58) quer continuar publicando pelo botão do app, sem depender do Claude.
- **Como:** só o bloco `ap-distribution-controls` (index.html; fonte legível `tools/publicar-github/ap-distribution-controls.js`). O botão Publicar chama `POST /repos/personaltiago/Personal-Tiago/actions/workflows/publicar-site-aluno.yml/dispatches` (ref main, inputs versao/notas) com a chave de publicação do GitHub guardada só no aparelho (localStorage `ap-publicacao-github`) e espera `https://agenda-personal-bdb58.web.app/api/manifest` mostrar a versão. `publicar-site-aluno.yml`: entrada `notas`, versão validada por expressão regular, sem `${{ }}` dentro de comandos. Hosting: CORS `*` em `/api/manifest`, `/api/bundle/**`, `/api/android-installer`.
- **Chave (Tiago cria uma vez):** token de acesso refinado do GitHub, só o repositório Personal-Tiago, permissão Actions: leitura e escrita.
- **Testes:** Chrome 14/14 (`equipe/testes/navegador/publicar-github-336/`); `distribuicao.test.cjs` 12/12.
- **Reverter:** reinstalar o 1.12.335 assinado.
**02/12/2026 (Claude): Android 1.214 proposto (aprovado pelo Tiago às 17:33, "Está aprovado os dois").** Só troca `UpdateManager.SITE_URL` do servidor do ChatGPT para `https://agenda-personal-bdb58.web.app` (que serve `/api/manifest`, `/api/bundle/<uuid>` e `/api/android-installer`, passo 1). Versão 1.214 / versionCode 214 (`app/build.gradle`, `release.json`, `package.json`, `package-lock.json`, `tools/check_release.cjs`, LEIA-ME); inventário regenerado (`refresh_release.py`, 165 arquivos). `tests/run_all.py` aprovado. Dados do app ficam na origem local (appassets), não mudam. Reverter: reinstalar o APK 1.213 (Release `android-1.213-…`). Depois de instalar, o botão "Publicar" do app para de funcionar (esperado): publicar = Tiago diz "publica" e o Claude dispara `publicar-site-aluno.yml`.
**02/12/2026 (Claude): saída do ChatGPT, etapa 2, passo 1 (PR em rascunho).** O site do aluno (Hosting) passa a servir também `/api/manifest`, `/api/bundle/<uuid>` (pacote assinado, byte a byte) e `/api/android-installer` (Release oficial do APK), no formato que o APK exige (`UpdateManifest.validate`). Arquivos: `site-aluno/montar.cjs` (`distribuicao`), `site-aluno/instalador-android.cjs`, `site-aluno/firebase.json`, `publicar-site-aluno.yml`. Não muda nada para ninguém até o APK 1.214 apontar para o site (passo 2, pendente de aprovação). Testes: `equipe/testes/site-aluno/distribuicao.test.cjs` 12/12; site-aviso-atualizacao 13/13; site-instalar-direto 13/13. Decisões do Tiago (16:21–16:57): publicar = ele diz "publica" e o Claude dispara; só ele usa o APK. Levantamento: `claude/levantamento-etapa2-publicacao-2026-12-02.md` (projeto).
**02/12/2026 16:21: 1.12.335 instalado e conferido pelo Tiago. `canonico` = 1.12.335.**
**02/12/2026 16:05: 1.12.335 assinado (conteudo-46958770729-1); sem a assinatura idêntico ao proposto.**
**02/12/2026 (Claude): proposto 1.12.335 (seq 441), Evolução pela média das séries (SHA-256 a0552020647b139ee157c66b1c3d7486b67605e659a7ef4cc1535733602479aa).**
- **Pedido:** Tiago (15:49–15:53): considerar todas as séries e marcar queda com seta vermelha; escolheu a média (a soma muda com o número de séries).
- **Como:** só o bloco `ap-evolucao-primeira-carga` (index.html): Média inicial (1º treino com carga, todo o histórico), Média atual (treino mais recente), ▲ verde / ▼ vermelho com título "Regressão" / cinza. Séries não concluídas ficam fora. Gráfico e histórico por série sem mudança (o gráfico continua pela maior carga da sessão).
- **Testes:** Chrome 13/13 (`equipe/testes/navegador/evolucao-media-335/`).
- **Reverter:** reinstalar o 1.12.334 assinado.
**02/12/2026 15:24: 1.12.334 instalado e publicado pelo Tiago. `canonico` = 1.12.334. Falta: abrir a tela de professor (envia a agenda ao Firestore) e testar com um aluno.**
**02/12/2026 15:20: 1.12.334 assinado (conteudo-46950215824-1, SHA-256 3a9c87d6…; sem a assinatura idêntico ao proposto). 1.12.333 instalado pelo Tiago (14:42): `canonico` = 1.12.333.**
**02/12/2026 (Claude): saída do servidor do ChatGPT, etapa 1 — proposto 1.12.334 (seq 440) em PR de rascunho (SHA-256 8394e48653e7c6ca4ffc740a5ca9d2e28b6cd4f07329437f5a2380e47db83075).**
- **Pedido:** Tiago (14:00–14:27) quer sair do ChatGPT Sites; aceitou perder o histórico que só existe lá; autorizou o Firebase para a etapa 1 (14:24). Levantamento em `claude/levantamento-sair-do-chatgpt-2026-12-02.md` (projeto).
- **Como:** bloco `ap-servidor-firebase` (`tools/servidor-firebase/ponte.js`) no começo do `<head>` de index, professor e cadastro: atende `/api/student-workout(s)`, `/api/student-evolution`, `/api/feedback-request|inbox|submit` e `/api/teacher-agenda` pelo Firestore (REST, token do usuário), com as mesmas validações e respostas do servidor antigo. Fotos, áudios, publicação e instalador continuam no servidor antigo.
- **Firestore:** regras novas `usuarios/{uid}/sessoes|feedback|evolucao` e `professor/{uid}/**` (`firebase/firestore.rules`). PRECISAM ser publicadas (Cloud Shell, `firebase/publicar-regras.sh`) ANTES de instalar o 1.12.334. **Publicadas pelo Tiago em 02/12/2026 14:46 (Cloud Shell, ramo claude/sair-chatgpt-etapa1 eba73c3: "rules file firestore.rules compiled successfully", "Deploy complete!").**
- **Testes:** ponte 10/10 (Firestore falso, `equipe/testes/servidor-firebase/`); regras 7/7 no emulador oficial (`firebase/security/test/servidor-firebase.test.cjs`, execução 46941643022, job seguranca ok); Chrome 17/17 (`equipe/testes/navegador/servidor-firebase-334/`).
- **Reverter:** reinstalar o 1.12.333 assinado; as regras novas só acrescentam permissões e podem ficar.
**02/12/2026 (Claude): proposto em PR — site do aluno só instalado (Tiago, 11:11: "não quero que usem no navegador, quero que sempre instale"). Fora do app instalado, a tela de instalar não tem "continuar" (Android, iPhone e computador). Reserva de suporte: `?navegador=1`. Chrome 13/13.**
**02/12/2026 (Claude): proposto em PR — tela Instalar também dentro do WhatsApp (Tiago, 10:48: o link abria direto no login). No Android, "Instalar" abre o link no Chrome (intent) quando o navegador do WhatsApp não oferece instalação; sem "Continuar sem instalar" no Android. iPhone ganhou "Abrir no Safari". Chrome 14/14.**
**02/12/2026 (Claude): proposto em PR — site do aluno: tela "Instalar" ao abrir o link (Android: 1 toque + pergunta do sistema; iPhone: 2 toques do Safari) e prévia do link com o ícone AP no WhatsApp (pedido do Tiago, 10:40). Só `site-aluno/montar.cjs`. Chrome 13/13 (`equipe/testes/navegador/site-instalar-direto/`).**
**02/12/2026 (Claude): `sincronizar-site-aluno.yml` só segue publicação MAIS NOVA que a do site (nunca volta de versão). Fluxo desligado até este ajuste entrar; site republicado à mão com 1.12.333 (já com o aviso de versão nova e `versao.json`).**
**02/12/2026 (Claude): #129 (aviso de versão nova) mesclado. #123: `sincronizar-site-aluno.yml` — o site segue sozinho, em até ~15 min, a versão que o Tiago publica pelo app (só pacote aprovado e assinado da cadeia). Aprovados pelo Tiago às 10:25.**
**02/12/2026 (Claude): proposto em PR — aviso de versão nova no site do aluno (pedido do Tiago, 10:17): janela "Nova versão do aplicativo / Atualizar agora" e aviso no sininho quando o site no ar tem versão mais nova que a página aberta. Só `site-aluno/montar.cjs` (bloco `ap-site-aluno-atualiza` + `versao.json`); não muda o pacote. Teste no Chrome 12/12 (`equipe/testes/navegador/site-aviso-atualizacao/`).**
**02/12/2026 10:13 (Tiago): site do aluno instalado no celular dele pelo Chrome ("Deu certo, instalou") — validação da instalação na tela inicial (PR #126) em aparelho real, Android. iPhone ainda não testado.**
**02/12/2026 (Claude): PR #126 (site instalável) mesclado e site do aluno republicado com 1.12.333 (execução 46896760113). Falta o Tiago confirmar a instalação no celular.**
**02/12/2026 (Claude): proposto em PR — site do aluno instalável na tela inicial (Tiago, 09:50: Chrome dizia "Não é possível instalar o app"). Causa confirmada no Chrome (Page.getInstallabilityErrors = no-manifest). `montar.cjs` passa a gravar `manifest.webmanifest` + ícones do app e os links no `<head>`; com isso o Chrome não aponta erro. Não muda o pacote do app.**
**02/12/2026 (Claude): 1.12.333 (seq 439) "Evolução mostra a primeira carga e quanto o aluno subiu" aprovado (09:44), mesclado (PR #124) e assinado (execução 46894856094, conteudo-46894856094-1; assinado SHA-256 13bd6077…, sem a assinatura idêntico ao proposto). Referência 1.12.333/439. Ainda não instalado nem publicado.**
- **Pedido (Tiago, 09:27–09:30):** o primeiro peso fica registrado para sempre; mostrar carga atual e quanto subiu.
- **Como** (`tools/gerar-evolucao-primeira-carga-1.12.333.cjs`, autorização `alteracoes-autorizadas/1.12.333.json`): index.html, bloco `ap-evolucao-primeira-carga` depois de `ap-evolucao-sem-fotos`: na aba Cargas, o resumo de cada exercício vira Primeira carga (1ª série do primeiro treino, todo o histórico) / Carga atual (maior do treino mais recente) / Evolução (diferença). Gráfico, período, histórico por série e Repetições não mudam.
- **Testes:** verificar-pacote, testar-verificador, mecanismo real, Android, verificar_funcionalidades e Chrome `equipe/testes/navegador/evolucao-primeira-carga-333/` (12/12).
- **Instalar/reverter:** instalar o assinado no lugar do 1.12.332; reverter = reinstalar o 1.12.332 assinado (conteudo-46887146024-1).
**02/12/2026 (Claude): 1.12.332 (seq 438) "Mensalidade atrasada bloqueia no dia seguinte" aprovado (08:59), mesclado (PR #120) e assinado (execução 46887146024, conteudo-46887146024-1; assinado SHA-256 45973acb…, sem a assinatura idêntico ao proposto). Referência 1.12.332/438. Instalado no aparelho do Tiago (ele confirmou às 09:13); canônico passa a 1.12.332. Ainda não publicado para os alunos (site do aluno segue com a 1.12.331). PR #118 (site sem o item Atualizações) segue parado, aguardando decisão.**
- **Pedido (Tiago, 07:56):** aluna em atraso entrou normalmente; a tela de pagamento tem que aparecer no dia seguinte ao vencimento, sem ele arquivar.
- **Antes:** a tela só aparecia com o aluno arquivado por pagamento; o arquivamento automático roda no aparelho do professor no 5º dia.
- **Como** (`tools/gerar-bloqueio-atraso-1.12.332.cjs`, autorização `alteracoes-autorizadas/1.12.332.json`; área financeira com pedido específico): index.html, bloco `ap-bloqueio-atraso` depois de `ap-student-access`: o app do aluno confere `area.billing` com `APBilling.status`; vencido desde ontem (ou atraso marcado) → área tratada como bloqueada só em memória e `APStudentAccess.refresh()` mostra "Mensalidade pendente". Vencimento novo na sincronização libera. "Já paguei, avisar no WhatsApp" usa o WhatsApp do professor (1.12.330) quando houver. Visual da tela = imagem do Tiago (02/12, versão roxa sem "Atualizações do aplicativo", `tools/assets/bloqueio-332/tela.jpg`): o roxo é recolorido no aparelho para a cor do tema; valor, vencimento e chave do aluno escritos por cima; botões são áreas de toque; tela cheia sem nada por baixo. Teste no Chrome: 29/29 (as 8 cores de tema do app — rosa, vermelho, laranja, amarelo, verde, ciano, azul, roxo — com o matiz do pixel conferido, e tela 360×640).
- **Risco:** aluno com vencimento desatualizado no Financeiro será bloqueado. Conferir vencimentos antes de publicar.
- **Testes:** verificar-pacote, testar-verificador, mecanismo real, 18/18 Android, verificar_funcionalidades e Chrome `equipe/testes/navegador/bloqueio-atraso-332/` (16/16).

**02/12/2026 (Claude): 1.12.331 (seq 437) "Evolução do aluno sem fotos e sem exemplo" aprovado (07:44), mesclado (PR #116) e assinado (execução 46874437318, conteudo-46874437318-1; assinado SHA-256 56c3e230…, sem a assinatura idêntico ao proposto). Referência 1.12.331/437. Site do aluno republicado com ela. PR #118 (site sem o item Atualizações) parado: o Tiago interrompeu, aguardando decisão.**
- **Pedido (Tiago, 06:58):** tirar Fotos da Evolução, puxar as medidas sem fotos e tirar o exemplo com dados fictícios.
- **Como** (`tools/gerar-evolucao-sem-fotos-1.12.331.cjs`, autorização `alteracoes-autorizadas/1.12.331.json`): index.html, bloco `ap-evolucao-sem-fotos` depois de `ap-contato-professor`: some a aba Fotos (Minha evolução e Avaliações corporais), prévia/exemplo nunca ligam (`evPreview`/`assDemo` falsos, botões ocultos), grade das abas em 4 colunas. Medidas/Peso continuam abrindo as Avaliações com as medidas do professor (1.12.329).
- **Testes:** verificar-pacote, testar-verificador, mecanismo real, 18/18 Android, verificar_funcionalidades e Chrome `equipe/testes/navegador/evolucao-sem-fotos-331/` (11/11).
- **Ainda depende do ChatGPT:** "Não foi possível atualizar" na Evolução do site novo some só quando o servidor de distribuição liberar a origem `https://agenda-personal-bdb58.web.app`.

**02/12/2026 (Claude): 1.12.330 (seq 436) "Aluno fala com o professor pelo WhatsApp" aprovado (06:59), mesclado (PR #114) e assinado (execução 46866445836, conteudo-46866445836-1; assinado SHA-256 2a063be1…, sem a assinatura idêntico ao proposto). Referência 1.12.330/436. PR #113 (site do aluno: /api para o servidor de distribuição) mesclado.**
- **Pedido (Tiago, 05:45/06:22):** no site do aluno falta falar com o professor pelo WhatsApp e identificar o grupo; "pode fazer todas as alterações".
- **Como** (`tools/gerar-contato-professor-1.12.330.cjs`, autorização `alteracoes-autorizadas/1.12.330.json`): professor.html, bloco `ap-contato-professor-campo` (campo "Seu WhatsApp" no perfil, validação DDD+número, grava em `state.trainerProfile.whatsapp`); index.html, bloco `ap-contato-professor` (junta `trainer.whatsapp` à área enviada por `APaccounts.stage`, sem caminho novo no Firebase; botão de WhatsApp no cartão "Seu profissional", Início e Perfil, abre `https://wa.me/55…`; o botão do grupo no topo ganha ícone de pessoas e o grupo também aparece no Perfil como "Grupo da turma" — decisão do Tiago às 06:49). Uma correção só: mesmo assunto.
- **Testes:** verificar-pacote (aprovado), testar-verificador (46/46), mecanismo real (aprovado), 18/18 Android, verificar_funcionalidades (aprovado), Chrome `equipe/testes/navegador/contato-professor-330/` (23/23).
- **Site do aluno (Firebase) — achado:** os dados do aluno que não vêm do Firestore (registros do professor na evolução, treinos enviados, feedback, fotos, áudios) ficam no servidor do site de distribuição (ChatGPT Sites). No site novo, os `/api/…` relativos davam 404 e a evolução era barrada por CORS. PR #113 leva esses endereços ao servidor; falta o ChatGPT liberar a origem `https://agenda-personal-bdb58.web.app` no CORS do servidor.

**01/12/2026 23:5x (Claude): site do aluno — etapa 1 (entrada só para aluno) em PR de rascunho.** Tiago (23:44): no site novo do aluno, entrada igual à do app, sem "Professor"; escolheu a versão com um botão principal ("1", 23:46). `site-aluno/montar.cjs` injeta o bloco `ap-site-aluno-entrada` numa cópia do index do pacote (o pacote não muda). Mantido "Entrar com e-mail e senha" para alunos com essa conta. Testado no Chrome (entrada e formulário de e-mail como Aluno, sem erros). Nada publicado; Firebase não tocado.

**01/12/2026 (Claude): 1.12.329 (seq 435) "Avaliação física aparece sozinha para o aluno" aprovado (17:34), mesclado (PR #107) e assinado (execução 46750394009, conteudo-46750394009-1; assinado SHA-256 94de0756…, sem a assinatura idêntico ao proposto). Referência 1.12.329/435. Falta importar, publicar e testar com um aluno.**
- **Pedido (Tiago, 16:25):** na tela "Avaliações corporais" do aluno as abas pediam PDF, mas o professor já tem a avaliação completa. Escolheu a etapa 1 (medidas, peso e composição; fotos depois) e autorizou levar esses dados ao Firebase ("Sim a 1", 16:27). Às 17:27 decidiu que fotos não vão para o app (ele manda pelo WhatsApp).
- **Antes:** a avaliação ficava só no aparelho do professor (IndexedDB `tiago-lima-avaliacoes-v1`); para o aluno ia só o treino. A tela do aluno era a prévia antiga (PDF + demonstração).
- **Como** (`tools/gerar-avaliacao-automatica-1.12.329.cjs`, autorização `alteracoes-autorizadas/1.12.329.json`; index.html, bloco novo `ap-avaliacao-automatica` depois de `ap-student-accounts`): o professor junta um resumo em números à área do aluno que o app já grava em `usuarios/{aluno}/treinos/atual` (envolve `APaccounts.stage`). **Regras do Firestore não mudam** e não há caminho novo: só o professor grava e só o próprio aluno ativo lê. Vai por avaliação: data, peso, gordura e massa magra estimadas (mesma conta JP7/JP3 + Siri da área de avaliações) e os 12 perímetros. Não vai: fotos, anamnese, observações, objetivos, dobras, PDF. Lê as avaliações pelo painel do professor (as funções que o perfil do aluno já usa), a cada 30 s com o app visível e ao voltar ao app; só reenvia quando muda. Aluno: Resumo, Medidas (com os perímetros), Peso e % Composição usam o resumo recebido, validado; somem o pedido de PDF, os quadros de foto vazios e a aba Fotos; PDF continua possível quando não há avaliação do professor.
- **Dependências/riscos:** depende do painel do professor carregado no aparelho do professor (como o perfil do aluno). Aluno bloqueado ou arquivado não recebe avaliações. Toda área com avaliação é reenviada uma vez ao instalar. Não toca descanso, cronômetros, alarmes, notificações, login, financeiro, mascotes nem a área de avaliações do professor.
- **Testes:** verificar-pacote (aprovado), testar-verificador (46/46), mecanismo real (aprovado, 246 verificações), 18/18 oficiais Android, verificar_funcionalidades (aprovado), Chrome novo `equipe/testes/navegador/avaliacao-automatica-329/` (30/30: lado do professor com painel de mentira e lado do aluno na página real; o 1.12.328 reproduz o print). **Falta no aparelho:** professor salvar uma avaliação e o aluno ver no celular dele.
- **Instalar:** depois de aprovado e assinado, importar no app do professor e publicar para os alunos. **Reverter:** instalar o 1.12.328 (o resumo continua no documento do aluno, mas a tela volta a ignorá-lo).

**01/12/2026 (Claude): 1.12.328 (seq 434) "Meus treinos do aluno só por dia da semana" aprovado (13:34), mesclado (PR #105) e assinado (execução 46704833420, conteudo-46704833420-1). Referência 1.12.328/434. Falta importar e publicar.** Tiago (13:20, print de iPhone de aluno): ainda aparecia "Treinos A–E / Seg. a sex." e "Treino A/B/C" — o 1.12.324 só tinha mudado o padrão e respeitava a escolha antiga do aluno. Agora (ap-student-ui) a lista é sempre por dia, sem o seletor e sem as letras; treinos sem dia ficam em "Sem dia definido", nenhum some. Testes: bateria obrigatória e Chrome `equipe/testes/navegador/aluno-so-dias-328/` (9/9; o 1.12.327 reproduz o print). Os nomes "DIA A/B/C" vêm do texto da ficha, não do app.

**01/12/2026 (Claude): 1.12.327 instalado no aparelho do Tiago — canônico 1.12.327.** Tiago (07:17): "Funcionou perfeitamente tanto nome quanto o disparo do tempo depois quando acabou o descanso" — dupla com nomes e aviso de fim validados no aparelho dele. Pendente: confirmar no celular de um aluno Android o aviso do descanso com a tela bloqueada (1.12.326).

**01/12/2026 (Claude): 1.12.327 (seq 433) "Treino em dupla com os nomes dos alunos" aprovado pelo Tiago (06:57), mesclado (PR #102) e assinado (execução 46631740737, pré-lançamento conteudo-46631740737-1, SHA-256 do assinado 0b70042af7b3…; sem a assinatura, idêntico ao proposto). Referência passa a 1.12.327/433. Falta o Tiago importar, publicar (no lugar de 1.12.324–326; inclui todas) e testar no aparelho.**
- **Pedido (Tiago, 06:41):** pôr o nome dos dois alunos no lugar de "Aluno 1"/"Aluno 2"; nomes não precisam ficar gravados, ele escreve a cada treino e pode inverter.
- **Mudança** (`tools/gerar-dupla-com-nomes-1.12.327.cjs`, autorização `alteracoes-autorizadas/1.12.327.json`; só os blocos da dupla no professor.html): tocar em "Dupla" abre "Treino em dupla" com os dois nomes (o primeiro vem com o primeiro nome do aluno da ficha); botão vira "Dupla: Ana e Bia" e reabre a janela para trocar nomes ou desligar; nomes nos botões de intervalo, nas duas faixas e no aviso Android do segundo aluno; dupla e nomes zerados ao iniciar um treino (antes a dupla ligada ficava gravada entre treinos). O aviso Android do primeiro aluno continua com o nome do aluno da ficha (vem do intervalo de sempre, não alterado).
- **Também (pedido das 06:51):** a faixa de contagem do segundo aluno ganhou a mesma alça de arrastar da faixa do primeiro (arrastar ou setas do teclado; posição guardada só na sessão). O teste pegou um defeito no caminho (o X de encerrar estava preso ao primeiro botão da faixa, que passou a ser a alça), corrigido antes do PR.
- **Testes:** Chrome novo `equipe/testes/navegador/dupla-com-nomes-327/` (24/24) e o da dupla 325 (27/27), mais a bateria obrigatória (ver PR).

**01/12/2026 (Claude): issue #99 analisada. 1.12.326 (seq 432) "Descanso do aluno avisa fora do app" aprovado pelo Tiago ("S", 06:33), mesclado (PR #100) e assinado (execução 46627894782, pré-lançamento conteudo-46627894782-1, SHA-256 do assinado ff28c3f9074e…; sem a assinatura, idêntico ao proposto). Referência passa a 1.12.326/432. Falta publicar pelo app (no lugar da 1.12.325; inclui 324 e 325) e testar no aparelho de um aluno com a tela bloqueada.**
- **Atualização que "não caiu" no APK dos alunos — o que o código mostra:** o APK nunca instala sozinho (`UpdatePoller`: "never downloads or installs without the user's tap"). Ele consulta `/api/manifest` do Sites a cada ~6 h em segundo plano (JobScheduler; no Xiaomi a economia de bateria pode atrasar ou bloquear) e, com o app aberto, no máximo a cada 30 min; quando há versão nova, mostra a notificação "Agenda Personal · nova atualização" e, no app do aluno, o item "Baixar atualização" no sininho (o aviso da tela inicial não aparece para aluno). O aluno precisa tocar e instalar. Além disso, 1.12.324 e 1.12.325 estão assinados mas **não foram publicados**; pelo registro, o servidor ainda serve o 1.12.323 (não consegui abrir o servidor daqui para conferir; o Tiago pode abrir `/api/manifest` no navegador). Nenhum defeito no caminho de atualização foi encontrado; não é preciso reinstalar.
- **Descanso que só toca ao voltar ao app — causa confirmada no código:** no app do aluno o fim do descanso é só JavaScript (`ap-student-workout-audio`, a cada 500 ms); com o app em segundo plano ou a tela bloqueada o Android congela a página. Nenhum pacote da main jamais chamou o aviso nativo do aluno, embora o APK 1.213 tenha um pronto (`Android.startStudentRest`/`cancelStudentRest`, vaga `student-workout-rest`: alarme exato, som, vibração, notificação "Intervalo encerrado"). Cabe em `.agenda.json`, sem APK novo.
- **1.12.326** (`tools/gerar-descanso-aluno-fora-do-app-1.12.326.cjs`, autorização `alteracoes-autorizadas/1.12.326.json`): um bloco novo `ap-student-rest-native` no index.html. Só no app Android do aluno: ao sair do app com descanso contando, agenda o aviso nativo e marca o fim como avisado (o som do app não toca atrasado); ao voltar antes do fim, cancela o nativo e o som do app toca na frente. Nunca os dois. Sem a ponte (APK antigo, iPhone, navegador), nada muda. Não toca no descanso do professor nem na dupla (o bloco não roda dentro da prévia do professor, que é um iframe).
- **Testes:** verificar-pacote (aprovado), testar-verificador (46/46), mecanismo real (aprovado, 246 verificações), 18/18 oficiais Android, verificar_funcionalidades (aprovado), Chrome novo `equipe/testes/navegador/descanso-aluno-fora-do-app-326/` (14/14; o 1.12.325 não agendava nada ao sair). **Falta no aparelho:** o toque com a tela bloqueada num Xiaomi de aluno.
- **Harness do mecanismo real ajustado:** ele exigia 01/02/03 "presentes" depois de qualquer candidato e só aceitava "evoluída" se o PRÓPRIO candidato autorizasse o bloco. Como a referência 1.12.325 já continuou o bloco da 01 com autorização, todo pacote novo reprovava. Agora aceita "evoluída" quando a referência já estava assim; os testes de sensibilidade (E, F, G) continuam pegando perdas.

**01/12/2026 (Claude): 1.12.325 (seq 431) "Treino em dupla" aprovado pelo Tiago (00:35), mesclado (PR #97) e assinado (execução 46576838068, pré-lançamento conteudo-46576838068-1, SHA-256 do assinado f7920dc271f8…; sem a assinatura, idêntico ao proposto). Referência passa a 1.12.325/431. Falta publicar pelo app, instalar e testar os dois avisos no aparelho. A 1.12.324 não precisa ser publicada separadamente: a 1.12.325 inclui tudo dela.**
- O 1.12.325 continuou (com autorização) o bloco `ap-workout-instructions` da correção 01, que passa a "evoluída" no manifesto. O controle "correção 01 (presente)" de `testar-verificador.cjs` ficou desatualizado e reprovou o PR do registro; agora o teste segue a situação real: se a 01 foi continuada, reimportá-la tem de dar CONFLITO (o app recusa) e o controle "presente" usa a correção 02. 45/45.
- **Pedido (Tiago, 23:35; respostas 23:37):** aula para alunos em dupla, com dois intervalos individuais; Mostrar/Ocultar instruções num botão só; no professor, treino começa com instruções ocultas; o espaço que sobra vira o botão "Dupla". Mesma ficha para os dois, tempo da ficha, aviso igual ao de hoje. É pedido específico sobre o descanso do treino (área protegida pelo CLAUDE.md).
- **Como:** o Aluno 1 é o intervalo de sempre (`state.workoutRest`, vaga nativa `workout-rest`), sem nenhuma mudança. O Aluno 2 usa a segunda vaga nativa que o APK já tem e nenhuma página usava (`Android.startStudentRest`/`cancelStudentRest`, `student-workout-rest`: mesmo receptor, som, vibração e notificação "Intervalo encerrado", texto "Aluno 2 · <exercício>"); sem ela (APK antigo/ponte legada), conta no app com som e vibração. Na dupla, marcar série não inicia o intervalo automático (reiniciaria o do Aluno 1).
- **Blocos (professor.html):** `ap-workout-instructions`, `ap-workout-corrections`, novos `ap-treino-dupla-css` e `ap-treino-dupla`; fora dos blocos só a posição deles. index.html não muda. Autorização `alteracoes-autorizadas/1.12.325.json`; gerador `tools/gerar-treino-dupla-1.12.325.cjs`.
- **Testes:** verificar-pacote (aprovado), testar-verificador (45/45), mecanismo real (aprovado), 18/18 oficiais Android, verificar_funcionalidades (aprovado) e teste no Chrome novo `equipe/testes/navegador/treino-dupla-325/` (27/27: instruções começam ocultas e alternam num botão; Dupla ao lado; Aluno 2 chama a segunda vaga com o tempo da ficha sem mexer no Aluno 1; os dois contam juntos e o Aluno 2 termina primeiro; X cancela; sem Android conta no app; 1.12.324 tinha os dois botões).
- **Não testado (só no aparelho):** os dois avisos tocando de verdade com a tela bloqueada, ao mesmo tempo ou em sequência. Reverter: instalar o 1.12.324.

**30/11/2026 (Claude): 1.12.324 (seq 430) "Treinos por dia da semana" aprovado pelo Tiago (23:39), mesclado (PR #95) e assinado (execução 46570099283, pré-lançamento conteudo-46570099283-1, SHA-256 do assinado b4db5e66…; sem a assinatura, idêntico ao proposto). Referência passa a 1.12.324/430. Falta publicar pelo app e instalar.**
- **Pedido (Tiago, 23:20–23:22):** mostrou o app de um aluno com "Sua ficha de treino · Glúteo" e pediu que o cartão mostre o treino do dia; depois: "Pode excluir então esse negócio de ABC, deixar só dia da semana e deixar tudo certo para seguir a ordem dos dias para o treino."
- **Causa do que ele viu:** a ficha do aluno estava em "Sequência A / B / C"; nesse modo o app ignora o dia e mostra o 1º treino. O modo "Dia da semana" já mostrava "Treino de hoje".
- **Mudanças** (`tools/gerar-fichas-por-dia-1.12.324.cjs`, autorização `alteracoes-autorizadas/1.12.324.json`): professor — sai a opção Sequência (campo Organização oculto), toda ficha é lida como dia da semana, treino sem dia recebe o dia pela ordem (1º seg … 6º sáb, 7º dom; do 8º em diante sem dia), dia já escolhido não muda, nada é apagado; seletor de dia sempre visível no editor. Aluno — a lista de treinos usa o mesmo dia pela ordem (também para cópia antiga da conta marcada como sequência); cartão inicial: treino de hoje, ou o próximo ("Próximo treino · Segunda"), e "Iniciar treino" abre esse; Meus treinos abre em Seg–Sex por padrão (a visão Treinos A–E continua, para escolher qualquer treino, inclusive de sábado/domingo).
- **Blocos:** index.html `ap-student-model`, `ap-student-ui`, fora dos blocos; professor.html fora dos blocos. Não toca descanso, cronômetros, alarmes, notificações, Firebase, financeiro, login, mascotes.
- **Testes:** verificar-pacote (aprovado), testar-verificador (44/44), mecanismo real (aprovado), 18/18 testes oficiais Android, verificar_funcionalidades (aprovado), sintaxe de todos os scripts das duas páginas, e o teste no Chrome novo `equipe/testes/navegador/treinos-por-dia-324/` (15/15: quarta → "Treino de hoje · Pernas"; sábado → "Próximo treino · Segunda · Glúteo"; o 1.12.323 reproduz o print do Tiago; normalização preserva dia escolhido e não apaga nada).
- **Risco a observar:** a normalização grava o dia nos treinos de fichas antigas na próxima sincronização do professor (mesmo resultado em todos os aparelhos, por ser determinística). Reverter: instalar o 1.12.323 (a ficha continua com os dias gravados, mas o 1.12.323 volta a ignorá-los no modo sequência — nada se perde).

**30/11/2026 (Claude): 1.12.323 instalado no aparelho do Tiago — canônico passa a ser 1.12.323.**
- Evidência: print do Tiago (19:08, "Atualizar aplicativo — Versão instalada: 1.12.323"), recebido pela publicação do servidor (já funcionando depois do PR #90). `status-pacotes.json`: `canonico` 1.12.323, 1.12.323 `instalado: sim`; `validado` continua "não" até o Tiago testar a tela de pagamento pendente com um aluno arquivado por mensalidade. Manifesto e INVENTARIO regenerados.
- Também no CI desde o PR #92 (em `chatgpt/app-web`): `web-app/tests/cloudflare-runtime.mjs` roda o Worker gerado no `workerd` (motor do Cloudflare); reprova com o Worker de antes do PR #90.

**30/11/2026 (Claude): erro 503 ao publicar RESOLVIDO; 1.12.323 publicado para Android, iPhone e navegador.**
- **Causa (confirmada):** o runtime do Cloudflare Workers recusa `fetch(..., {redirect:'error'})` com `TypeError: Invalid redirect value, must be one of "follow" or "manual"`. O PR #73 (segurança web, 28/11) pôs essa opção nas 3 chamadas ao Google do Worker (verificação do login e do vínculo do aluno). Resultado: **toda rota autenticada do servidor** caía no catch genérico (503) — publicação e também envio de fotos, treinos, feedbacks e cópia da agenda do professor —, desde que o #73 foi ao ar. Os testes do `web-app` rodam no Node (que aceita `'error'`), por isso nada acusou.
- **Como foi achada:** o diagnóstico do PR #86, publicado no Sites pelo ChatGPT (versão 48), mostrou "Etapa: authorization" no print do Tiago (13:26). Reproduzi o mesmo erro rodando o Worker gerado no `workerd` (o motor real do Cloudflare, instalado do npm) com o pacote real 1.12.323.
- **Correção (PR #90, mesclado em `chatgpt/app-web`, commit `88ed845`):** `redirect:'error'` → `redirect:'manual'` nas 3 chamadas. A proteção continua: redirecionamento nunca é seguido (o 3xx não é `ok` e já é recusado com 401/403). `tests/security.mjs` passa a exigir `'manual'` e confere que um 302 do serviço de login é recusado. No `workerd`: antes "Etapa: authorization", depois `published:true` com o SHA-256 do 1.12.323. Os 14 testes do `web-app` e o CI verdes.
- **No ar:** ChatGPT publicou o Worker do `chatgpt/app-web` no Sites; o Tiago publicou o 1.12.323 pelo app e o servidor confirmou (print 13:43, "Versão 1.12.323 confirmada para professor e alunos no Android, iPhone e navegador"). `status-pacotes.json`: 1.12.323 `publicado: sim`. Instalado/validado no aparelho: ainda não confirmado.
- **Também incorporado agora:** o teste no Chrome da tela "Alunos para aprovar" do PR #84 (`equipe/testes/navegador/corrigir-lista-aprovacao-322/`), rodado de novo aqui: 12/12. PR #84 fechado como incorporado (o PR #69 já tinha sido fechado nele, redundante com o #71). PRs #78/#79 (ensaios de cobrança do ChatGPT) fechados: superados pelo 1.12.323/PR #87.
- **Lacuna que fica:** nenhum teste do `web-app` roda no motor do Cloudflare; foi isso que deixou o bug passar. Recomendação: um teste no CI que rode o Worker no `workerd`.

**30/11/2026 (Claude): corrigidos os dois checks vermelhos do PR #86 (`chatgpt/publication-503-diagnostic`), CI do diagnóstico do erro 503 ao publicar. A causa real do 503 continua sem correção.**
- **Pedido (Tiago, chat, 30/11/2026):** mandou 4 prints (tela "Publicar" do app com "Publicação não confirmada... Não foi possível concluir agora. Tente novamente." + os dois checks vermelhos do PR #86) e um link do distribuidor, sem texto; expliquei que eram dois problemas sem relação (o 503 real de publicação, e o CI vermelho do próprio PR que tenta diagnosticar esse 503) e perguntei se seguia. Ele respondeu **"Arruma esse b.o agora"**.
- **PR #86 não é meu:** é um rascunho já aberto por outra sessão/colaborador (branch `chatgpt/publication-503-diagnostic`, base `chatgpt/app-web`), que acrescenta instrumentação (`stage()`/`publicationStage`) no handler `publish()` do Worker, para a mensagem genérica de erro passar a indicar EM QUE ETAPA a publicação falhou. O próprio PR já é claro que não resolve a causa raiz do 503 — só ajuda a descobrir qual é, e isso continua precisando de logs do Worker/R2 ao vivo, que não tenho aqui.
- **Causa 1 (`seguranca-web`, `npm run build`):** `web-app/scripts/build-publication-diagnostic.mjs` faz 9 substituições de texto (8 `step()` dentro de `publish()` + 1 `replace()` no catch do handler principal) contra âncoras que assumiam um nível de indentação a mais do que o real em `web-app/worker/index.js` (1 espaço no topo da função, 2 dentro do `for`; o catch do handler principal usa 2 espaços, não 3 como o script assumia). Toda âncora dava zero correspondências — por isso o build lançava erro e o `npm run build` falhava. Corrigido espaço por espaço; cada âncora agora casa exatamente uma vez.
- **Causa 1b (achado ao testar a correção acima, não reportado pelo Tiago):** mesmo com as 9 âncoras corrigidas, a instrumentação não chegava no artefato final: `scripts/build.sh` copiava `worker/index.js` para `dist/server/index.js`, rodava o patch de diagnóstico nele, e **só depois** rodava `build-aquarium.mjs` — que reconstrói `dist/server/index.js` direto do `worker/index.js` original (para juntar com `aquarium.js`/`aquarium-payload.js`), sobrescrevendo em silêncio o patch já aplicado. Troquei a ordem: `build-aquarium.mjs` primeiro, diagnóstico depois, sobre o arquivo já bundlado. Sem essa correção, o PR passaria a ter CI verde mas continuaria sem entregar a instrumentação que é o motivo dele existir.
- **Causa 2 (`regressao`, `testes-oficiais-android.py`):** a mesma instabilidade de `tests/verify_availability.cjs` já corrigida e documentada na main em 30/11 (linhas abaixo) também existe na cópia de `AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip` usada por esta branch — ela não herdou aquela correção, por ser uma linhagem separada (`chatgpt/app-web`), mais antiga. Apliquei exatamente a mesma correção (`Date` fixo em 2027-03-02, sem enfraquecer nenhuma asserção) só nesse arquivo dentro do zip desta branch; depois, percebi que `release.json -> sourceHashes` dessa mesma cópia ainda apontava para o hash do arquivo antigo (o mesmo acoplamento já visto na correção da main) e atualizei também, num segundo commit.
- **O que não mudou:** nenhuma linha da lógica de negócio do app (login, Firebase, financeiro, dados de aluno, mascotes, descanso, cronômetros, alarmes); nenhum outro arquivo do zip Android além dos dois citados; nada do conteúdo `.agenda.json` da `main`. Não mesclei, não aprovei, não tirei do rascunho e não assinei nada — PR #86 continua aberto, em rascunho, só com os dois commits de correção enviados direto na própria branch `chatgpt/publication-503-diagnostic` (não criei uma PR nova, porque é a mesma branch de um PR já existente; sem acesso a merge do GraphQL do `gh`, usei a API REST para tudo, inclusive para checar os checks).
- **Testes:** reconstruí a referência desta branch (1.12.300/406) exatamente como o CI faz e rodei `testes-oficiais-android.py` localmente: 18 de 18 (antes: 17/18). Rodei `cd web-app && npm run build && npm run validate`: build não lança mais erro, artefato válido; conferi que `publicationStage` aparece no `dist/server/index.js` final (antes da correção do `build.sh`, zero ocorrências mesmo com o patch "funcionando"). Rodei os 13 testes sintéticos de `web-app/tests/*.mjs` (inclusive `updates.mjs`, que já tem o teste "503 stage and reference, safe logs, unchanged active release on failure, successful retry" escrito para esta funcionalidade): todos passaram. Depois de cada push, confirmei os dois checks do PR #86 (`regressao`, `seguranca-web`) verdes pela API do GitHub.
- **Tiago mandou seguir ("faz o que você precisa fazer para resolver... mescla tudo que tem que ser mesclado", 30/11/2026 12:57).** Mesclados: PR #86 em `chatgpt/app-web`; este registro na main (que também incorpora o PR #85 — 1.12.322 instalado, canônico 1.12.322 — refeito sobre a main atual porque estava em conflito; #85 fechado como incorporado). Os outros PRs abertos (#78/#79 ensaios de cobrança já superados pelo #87, #80/#81 limpeza de fotos, #84 teste no Chrome, smartwatch, documentação de segurança) não têm relação com a publicação e **não** foram mesclados — o #81, por exemplo, é um pacote 1.12.321 abaixo da referência atual e dispararia a assinatura de um pacote fora da cadeia.
- **Investigação da causa real do 503 (o que dá para afirmar daqui):**
  - O Worker que recebe a publicação **não é implantado pelo GitHub**: roda no ChatGPT Sites (`web-app/.openai/hosting.json`, projeto `appgprj_6acfe6bd…`, R2 `BUCKET`); as credenciais, os logs e o bucket ficam na plataforma do Sites (`web-app/EXPORTACAO.md`). Mesclar no GitHub **não muda nada no ar** — só o ChatGPT, dentro do projeto do Sites, publica uma versão nova do Worker. Também não consigo abrir a URL pública daqui (fora da lista de rede).
  - Pelo código do app (`ap-distribution-controls`), a frase "Não foi possível concluir agora. Tente novamente." só aparece quando o servidor respondeu JSON com esse texto — é exatamente o `catch` de erro inesperado do Worker (503). Então o pedido **chegou ao Worker e o Worker lançou uma exceção não prevista**; não é queda de conexão, nem limite de tamanho (daria 413 com outra frase), nem pacote inválido (daria 422), nem sessão (401/403).
  - O upload chegou a 100% (22,1/22,1 MB, PR #85) e a validação do JSON converte qualquer erro em 422; então a falha é **depois da validação**: hash, leitura do manifesto no R2, gravação do pacote no R2 ou gravação do ponteiro da versão no R2 — ou seja, no armazenamento/limites da hospedagem.
  - Correlação com tamanho (sugestiva, não prova): a última publicação que funcionou foi o 1.12.298 (20/11) com 19,2 MB; 1.12.322/323 têm 23,1 MB (limite do código: 24 MiB).
  - Teste local com o pacote real: rodei o Worker gerado publicando o 1.12.323 inteiro (23,1 MB) com R2 e login simulados — publicou (201, SHA-256 confere). Ou seja, a lógica do Worker aguenta o pacote; o problema está no ambiente real (R2/limites do Sites), que eu não consigo reproduzir nem ler daqui.
  - Testei uma hipótese de memória (liberar o pacote já validado antes de gravar no R2) e medi: **não muda nada** (o V8 já não retinha esse objeto). Revertido — não mandei correção sem efeito comprovado.
- **Falta (depende do ChatGPT/Sites):** publicar no Sites o Worker do `chatgpt/app-web` atualizado (com o diagnóstico do #86) e tentar publicar o 1.12.323 de novo pelo app; a mensagem de erro passará a dizer a etapa (`Etapa: store_bundle`, `commit_manifest`…) e a referência do log. Com isso dá para corrigir a causa de verdade. Enquanto isso, alunos Android podem receber o 1.12.323 assinado por arquivo (importação local, como o Tiago fez com o 1.12.322); alunos de iPhone/web só recebem pela publicação no servidor.

**30/11/2026 (Claude): 1.12.323 (seq 429) "Pagamento pendente" mesclado (PR #87) e assinado. Falta publicar e instalar.**
- **Pedido (Tiago, chat, 30/11/2026):** quando a mensalidade de um aluno vence e ele é arquivado por inadimplência, o app dele deve mostrar uma tela de bloqueio com a chave Pix (para copiar) e um botão de WhatsApp para avisar o pagamento, na cor que o próprio aluno escolheu no app; desbloqueio sempre manual (sem reativação automática ao registrar pagamento); e uma seção nova "Pagamento pendente" em Alunos para o Tiago ver e desbloquear. Base sugerida por ele: dois rascunhos do ChatGPT (PRs #78 e #79, `ensaios/cobranca/`), simplificados a pedido dele ("do jeito mais fácil").
- **O que mudou de verdade, depois de ler o app atual (muito menos do que o rascunho do ChatGPT sugeria):**
  - A tela de bloqueio genérica ("Fale com seu professor...") **já existia e já funcionava** para qualquer motivo de arquivamento, inclusive mensalidade (via `area.enabled`, calculado de `student.archived`). Não precisou mexer em Firestore nem no site do iPhone/web (Worker): o bloqueio real já corre por um caminho que já existia e já atingia os dois.
  - A chave Pix do professor (`PIX_KEY`, constante fixa em `professor.html`) e o cálculo de valor/vencimento (`APBilling.make`) **já existiam** para a tela de autoatendimento "Pagar agora" do aluno. Não foi preciso criar nenhuma configuração nova de Pix/WhatsApp (dispensei o diálogo "Configurar Pix e WhatsApp" do rascunho do ChatGPT por esse motivo).
  - Desbloquear **já existia** (`toggleStudentArchive`, o botão "Reativar aluno" de Arquivados) e já era manual — não precisou de nada novo aqui. Por isso também descartei a parte do rascunho do ChatGPT que reativava sozinho ao registrar pagamento (exatamente o que o Tiago pediu para tirar).
  - **O que de fato é novo:** (1) um campo `area.paymentBlocked` (em `makeArea`, nas duas páginas que têm essa função — `professor.html` e `index.html`) que fica `true` só quando o arquivamento é por mensalidade (`archiveReason` `payment-overdue` ou `payment-auto`) e o financeiro do aluno está ativo; (2) a tela de bloqueio do aluno (`index.html`, bloco `ap-student-access`) passa a ter duas aparências: a de sempre, ou — quando `paymentBlocked` — valor, vencimento, chave Pix com botão de copiar e um botão de WhatsApp (wa.me, mensagem pronta), tudo na cor escolhida pelo aluno (`prefs().color`, aplicada via `--accent`/`--accent-rgb` direto no elemento do bloqueio, porque ele fica fora do elemento onde essa cor normalmente é aplicada no app); (3) em Alunos → Gestão, um botão novo "Pagamento pendente" (com contador) que abre a mesma lista de sempre, só filtrada pelos alunos arquivados por mensalidade — reaproveita 100% o cartão e o botão "Reativar aluno" que já existiam.
  - **Visual aprovado pelo Tiago antes da implementação final:** gerei um ensaio HTML (`ensaios/cobranca/preview.cjs`) com seletor de cor (as 5 paletas do app + cor personalizada) e de situação do aluno; ele testou, confundiu por um momento o fundo estático do ensaio com a tela de verdade (esclarecido no chat), e aprovou ("O resto ficou bom só esse que eu não quero" — "esse" era só o cenário de teste). Depois da implementação final no código real, gerei uma segunda conferência (`ensaios/cobranca/preview-final.cjs`, já lendo o código de `index.html` de verdade) e mandei para ele conferir de novo antes de assinar.
- **Arquivo:** `AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json`, SHA-256 `6b5dec389abc2b9897ef18310dfb67089b8a6bc4cc67ad4422a2d8d07f53489d`; parte da referência 1.12.322/428. Gerador: `tools/gerar-pagamento-pendente-1.12.323.cjs` (substituição de texto direta sobre a referência — mesmo padrão de `tools/gerar-corrigir-lista-aprovacao-1.12.322.cjs`, sem copiar os HTMLs inteiros à parte; confirmado produzindo exatamente os mesmos 3 blocos alterados que a montagem manual original, antes de eu também corrigir o `notes`/`update` do pacote — ver abaixo). Autorização: `equipe/canonico/alteracoes-autorizadas/1.12.323.json` (3 blocos: `index.html ap-student-model`, `index.html ap-student-access`, `professor.html #fora-dos-blocos`).
- **Correção feita nesta revisão:** a primeira montagem (via `ensaios/cobranca/build.cjs`, já removido) copiava sem querer o `notes`/`update` (título/resumo do changelog) do pacote 1.12.322 — ou seja, a central de atualizações mostraria a descrição da correção da lista de aprovação, não desta funcionalidade. `tools/gerar-pagamento-pendente-1.12.323.cjs` agora define `update.title`/`summary`/`notes` próprios, descrevendo "Pagamento pendente" (dentro dos limites de 200/4000 caracteres que o `verify_update_center.cjs` exige). Isso mudou o SHA-256 do pacote; os 3 blocos autorizados (hashes antes/depois) não mudaram, porque `notes`/`update` ficam fora do sistema de blocos `ap-*`.
- **O que não muda:** `firebase/firestore.rules` (intocado), nenhuma configuração do Firebase/Auth/App Check, login, mascotes, descanso do treino, cronômetros, alarmes, notificações da tela bloqueada; `avaliacoes.html` e `cadastro.html` idênticos byte a byte à referência.
- **Testes rodados pelo Claude:** `verificar-pacote --modo pr` aprovado (3 blocos alterados, autorizados); `testar-verificador` 44/44; `mecanismo-real` 210/210; `testes-oficiais-android` 18/18; `verificar_funcionalidades` aprovado (0 falhas, os mesmos 2 avisos antigos documentados, não relacionados a esta mudança). **Não rodado: teste automático no Chrome** — sem Playwright/Puppeteer disponível neste ambiente (não instalado, e o download de um navegador provavelmente não passaria pela lista de rede permitida); em vez disso, mandei duas conferências visuais no navegador do próprio Tiago (ensaio e depois conferência com o código final), que é a verificação real que o CLAUDE.md pede antes de assinar.
- **Bug encontrado e corrigido na prévia (não no código do pacote):** a primeira versão de `preview-final.cjs` montava o contexto simulado do aluno bloqueado mas nunca disparava o evento `ap-student-ready`/`ap-account-changed` que o script real (`ap-student-access`) espera para desenhar a tela — resultado: a prévia mostrava só o conteúdo de fundo, sem nada por cima, e o Tiago reprovou corretamente ("Se foi isso tá reprovado"). Corrigido disparando `window.dispatchEvent(new Event("ap-student-ready"))` depois de carregar o script; a lógica do script em si (cor, Pix, WhatsApp) foi revisada à mão e não mudou.
- **Visual confirmado pelo Tiago** na prévia corrigida ("Perfeito isso mesmo", 30/11/2026) — telas de pagamento pendente (azul e rosa) e bloqueio genérico conferidas.
- **Tiago autorizou mesclar e assinar ("Sim", 30/11/2026).** Ao preparar o merge, o CI do PR #87 reprovou: `conferir-raiz.cjs` acusou o `.agenda.json` como "NÃO CLASSIFICADO". Minha suposição anterior (que essa classificação só precisaria acontecer depois do merge) estava errada — conferindo o padrão de todos os pacotes anteriores gerados pelo Claude (ex.: "Gerado pelo Claude (tools/gerar-X.cjs), entregue no PR junto com a classificação", comentário já presente em `gerar-manifesto.cjs` desde o 1.12.302), a classificação sempre entra NA MESMA PR que introduz o pacote, não depois. `locateMain()` acha o arquivo pela raiz do próprio clone (checkout atual) antes de procurar na main — por isso funciona mesmo pré-merge. Corrigido: adicionei o 1.12.323 à `CADEIA` de `equipe/canonico/gerar-manifesto.cjs`, regenerei `manifesto.json` e `equipe/canonico/INVENTARIO.md`. `conferir-raiz.cjs`, `gerar-manifesto.cjs --conferir` e `relatorio.cjs --conferir` passam; toda a bateria de testes do CLAUDE.md §3 foi rerrodada e segue aprovada (inclusive `testar-verificador`, agora 45/45 — um caso a mais, esperado, pela cadeia maior).
- **CI verde depois do ajuste de classificação; PR #87 mesclado** (commit `022d2cec6e566d4837f0326568bc3d8612abf887`).

**30/11/2026 (Claude): 1.12.323 assinado.** Pipeline automático do repositório (push de `.agenda.json` na main dispara `assinar-atualizacoes-agenda.yml`) — disparou sozinho ao mesclar o PR #87, dentro da autorização do Tiago ("Sim"). Execução 46458252057 ("Conferir regressão antes de assinar" e assinatura automática ok); pré-lançamento `conteudo-46458252057-1`, arquivo assinado SHA-256 `acffd9da4c1fff1421262a39abd64123546429e44d0e831a8c10e4813bf74917` (sem a assinatura, idêntico byte a byte ao proposto — conferido pelo Claude baixando o artefato do release e comparando). Referência passa a 1.12.323/429. `equipe/canonico/status-pacotes.json` e `manifesto.json`/`INVENTARIO.md` atualizados; toda a bateria do CLAUDE.md §3 rerrodada e aprovada contra o novo estado. **Falta:** publicar (isto é um pré-lançamento — não publica para os alunos nem muda o botão de atualizar o APK) e instalar no aparelho do Tiago para ele confirmar visualmente a tela de pagamento pendente de verdade (as prévias HTML foram a melhor aproximação possível sem navegador neste ambiente, mas não substituem o teste no aparelho real).

**30/11/2026 (Claude): 1.12.322 confirmado instalado e validado (a tela corrigida) no aparelho do Tiago; canônico passa a 1.12.322.** Ele importou o pacote localmente e confirmou às ~10:24 ("deu certo voltou consegui aprovar a Luna agora") — a aluna pendente foi aprovada, provando a correção da consulta Firestore na prática, não só nos testes. **Problema novo, separado, ainda sem causa encontrada:** ao tentar também **publicar** o 1.12.322 para os alunos pelo app ("Publicar para Android e iPhone" / Mais > Atualizações), o upload terminou (22,1 de 22,1 MB) mas a confirmação falhou: "Publicação não confirmada" / "Não foi possível concluir agora. Tente novamente." (print do Tiago, 10:19). Isso é um fluxo diferente do que corrigi — é o `/api/publish`, hospedado num Cloudflare Worker separado ("Site dos alunos", feito antes pelo ChatGPT, com R2), que **não está em nenhum repositório que eu tenho acesso aqui** (não está no `Personal-Tiago` nem no `agenda-personal-distribuicao`); não achei o código desse endpoint para ler. **Pista que já existe no histórico:** o próprio registro do 1.12.320 (`status-pacotes.json`) menciona que o 1.12.319 bateu num "limite de 25 MB para upload no site", e por isso as fotos da avaliação foram recodificadas. O 1.12.322 está em 22,1 MB (abaixo dos 25 MB brutos), mas se o Worker aplicar o limite sobre o payload já codificado para envio (ex.: base64, que infla ~33%) ou sobre o corpo da requisição HTTP como um todo, pode estar batendo nesse teto mesmo parecendo "dentro" pelo tamanho do arquivo. **Confiança baixa** nessa hipótese — é a pista mais concreta que encontrei, não uma causa confirmada; não tenho como ver os logs do Worker/Cloudflare nem o código dele daqui. Perguntas pendentes ao Tiago antes de seguir: se o 1.12.320 (nunca publicado) ou qualquer pacote recente publicou com sucesso recentemente, e se algo mudou do lado do Cloudflare/R2/token nos últimos dias.

**30/11/2026 (Claude): 1.12.322 assinado.** Pipeline automático do repositório (push de `.agenda.json` na main dispara `assinar-atualizacoes-agenda.yml`) — disparou sozinho ao mesclar o PR #82, dentro da autorização do Tiago ("Sim arrumar logo"). Execução 46435322036 ("Conferir regressão antes de assinar" e "Assinar e verificar com a chave oficial" ok); pré-lançamento `conteudo-46435322036-1`, arquivo assinado SHA-256 `76db8ee8f4f3a89a9974bee67ef02c9cd23c7a5b8843f83076011edfef664908` (sem a assinatura, idêntico ao proposto, conferido pelo Claude). Referência passa a 1.12.322/428. **Falta:** instalar no aparelho do Tiago (Mais > Atualizações) e ele confirmar que a tela "Alunos para aprovar" voltou a carregar; escrever teste no Chrome dessa tela (ainda não existe em `equipe/testes/navegador/`).

**30/11/2026 (Claude): mesclado o PR #71 (registro: 1.12.320 assinado, referência 1.12.320/426) na main.** O Tiago autorizou ("Sim arrumar logo", em resposta direta à pergunta sobre mesclar #69/#71 e seguir com a assinatura do 1.12.322). PR #69 (registro do 1.12.317) ficou dirty depois do merge do #71 (que já é superset) — não mesclado, não fechado; decidir depois se fecha como redundante. Merge: commit `dbd3473bd2f9b3432c809b082a8ccaa904494520` (CI verde antes do merge).

**30/11/2026 (Claude): 1.12.322 (seq 428) "Corrige lista de alunos para aprovar" proposto, em PR rascunho. Nada assinado, publicado nem instalado. Bug urgente reportado pelo Tiago.**
- **Pedido (Tiago, 30/11/2026, "Urgente" + 2 prints):** a tela "Alunos para aprovar" mostrava "Não foi possível carregar os cadastros." e "O cadastro online ainda não permite esta operação. Confira as permissões do Firebase.", mesmo com o aviso "1 aluno aguardando aprovação" aparecendo normalmente no professor.
- **Causa raiz (confirmada por leitura direta do código, não só suposição):** a única leitura em lista (`getDocs`) de todo o app fica em `professor.html`, no script sem id `data-agenda-registration` (função `U()`), existente desde o 1.12.283 sem nunca ter mudado: `o.getDocs(o.query(o.collection(o.db,"usuarios"), o.where("professorId","==",e)))`. Ela sempre filtrou `perfil==="aluno"` só depois, em JavaScript, no cliente. As regras do Firestore publicadas em 28/11 (PR #72) passaram a exigir, para `allow list` em `/usuarios/{uid}`: `teacher() && relatedStudent(resource.data)`, onde `relatedStudent` checa `perfil=="aluno" && professorId==TEACHER`. Para uma consulta de lista, o Firestore não filtra o resultado pela regra — ele nega a lista inteira se não conseguir provar, só pelos filtros da própria consulta, que nenhum documento alcançável violaria a regra ("regras não são filtro", comportamento documentado do Firestore). Como a consulta só tinha `professorId`, faltando `perfil`, o Firestore nega tudo com `permission-denied`, que o app mapeia para a frase exibida. A própria suíte `firebase/security/test/firestore.test.cjs` (linha 79, escrita para o PR #72) já valida como correta a consulta com os dois filtros — só o código real do app nunca foi atualizado para usar essa forma. Antes de 28/11 isso nunca deu problema porque a regra antiga de `list` não dependia de `perfil`.
- **Limite desta investigação:** não foi possível confirmar com o emulador oficial do Firestore nesta sessão — o download do emulador (`storage.googleapis.com`) está fora da lista de rede permitida neste ambiente. A conclusão ficou só na leitura direta do código-fonte (`professor.html` extraído do pacote 1.12.320) e das regras publicadas, mais o teste já existente da suíte (linha 79) que confirma a forma esperada da consulta. Confiança alta, mas sem o teste de ponta a ponta no emulador.
- **Arquivo:** `AgendaPersonal-1.12.322-Corrigir-Lista-Aprovacao-Para-Revisar.agenda.json`, SHA-256 `ed9977a6621664cea2bb708d1c4c9d4e80657f1dc71915e915a91e59b92f758f`; parte da referência 1.12.320/426 (PR #71 já mesclado na main). Gerador: `tools/gerar-corrigir-lista-aprovacao-1.12.322.cjs`. Autorização: `equipe/canonico/alteracoes-autorizadas/1.12.322.json`.
- **O que muda (só professor.html, dentro do script sem id):** a consulta passa a ter também `where("perfil","==","aluno")`, igual à que a suíte de segurança já espera. Duas igualdades em campos diferentes não exigem índice composto novo no Firestore.
- **O que não muda:** nenhuma regra do Firestore (`firebase/firestore.rules` continua intocado), nenhuma configuração do Firebase/Auth/App Check, o fluxo de aprovação em si (vínculo com a agenda), index.html, avaliacoes.html, cadastro.html (idênticos byte a byte ao 1.12.320), treino, descanso, cronômetros, alarmes, financeiro, login nem mascotes.
- **Testes rodados pelo Claude:** `verificar-pacote --modo pr` aprovado (1 bloco alterado, autorizado); `testar-verificador` 44/44 (ou 45/45, conforme a base); `mecanismo-real` 210/210; `testes-oficiais-android` 18/18 (depois do PR #77 mesclado, corrigindo a instabilidade do `verify_availability.cjs`); `verificar_funcionalidades` aprovado (0 falhas, os mesmos 2 avisos antigos documentados); `conferir-raiz` ok. **Não rodado: teste no Chrome** — não existe em `equipe/testes/navegador/` um teste da tela "Alunos para aprovar"; o Claude não escreveu um nesta tarefa, dada a urgência. Recomendo escrever antes de assinar, já que esta é a tela que estava quebrada.
- **Instalar e reverter:** Tiago autorizou mesclar e seguir com a assinatura ("Sim arrumar logo"). Falta: mesclar esta PR na main (CI já roda limpo) e assinar pela ação oficial. Depois de assinado, instalar pelo app (Atualizações) no lugar do 1.12.320/1.12.316; para voltar, o 1.12.316 assinado.

**30/11/2026 (Claude): corrige a instabilidade periódica de `tests/verify_availability.cjs` (fonte Android oficial, `AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip`).** Autorizado pelo Tiago ("Ok", depois confirmado em "Sim arrumar logo"), para destravar o CI de outras PRs (inclusive a correção urgente da lista de aprovação).
- **Causa:** o teste olha a disponibilidade de "hoje até o fim do mês corrente" com o `Date` real do sistema. Quando o CI roda no último dia de um mês que cai numa segunda-feira (dia da aula fixa do fixture), a janela encolhe para "só hoje", que é dia de aula — nenhum outro dia da semana sobra no mês para aparecer como LIVRE, e o teste falha mesmo sem o app ter regredido. Confirmado reproduzindo a falha idêntica contra a referência 1.12.320 pura, sem nenhuma mudança de conteúdo.
- **Correção:** fixa `Date`/`Date.now()` do sandbox do teste numa data de referência com folga (2 de março de 2027, terça-feira, com quatro segundas-feiras ainda por vir no mês), sem enfraquecer nenhuma asserção.
- **Integridade:** a mudança do teste exigia também atualizar o hash de `tests/verify_availability.cjs` em `release.json -> sourceHashes` (o PR que só mudou o teste sem atualizar esse hash deixaria `check_release.cjs --assets` ("compilar" no CI) permanentemente quebrado). Novo hash: `cce45f59cf1c799239405a349235a9e789cdb40549eeb529115e0403f3bd6da7`.
- **Testes:** `testes-oficiais-android.py` contra a referência 1.12.320 pura: 18 de 18 (antes: 17/18, só `verify_availability.cjs` falhando); `check_release.cjs --assets` (depois de `prepare_assets.cjs`) ok. Único arquivo mudado no zip oficial: `tests/verify_availability.cjs` (lógica do teste) e `release.json` (hash correspondente) — nada mais.
- **Não muda:** nenhum conteúdo do app (`index.html`/`professor.html`/`avaliacoes.html`/`cadastro.html`), nenhuma versão/sequência, nenhuma chave de assinatura.

## Publicação das regras do Firestore — 28/11/2026

Após a autorização de continuidade do Tiago, foi publicada somente a política `firebase/firestore.rules` do commit `d89993ee81ee11ecf6f62613cef60d3269f5b0f5` (PR #72). Os quatro checks desse commit estavam aprovados antes da aplicação. SHA-256 do arquivo: `0828de9289abbeb3291960747642a371eda0a4ff5903f77b81be35779226bdd9`.

Antes da publicação, a política ativa continuava sendo a de 14/11, compatível com a transcrição preservada em `firebase/security/fixtures/firestore-observado-2026-11-28.rules`. Após clicar em Publicar, o console marcou a nova versão com estrela e exibiu “Hoje • 7:09 PM”, sem alterações pendentes. Esse horário é transcrito da interface; seu fuso não foi certificado. O texto integral copiado do editor ativo corresponde exatamente ao texto inserido da política testada.

Projeto `agenda-personal-bdb58`, banco `(default)`. A restrição do professor aos perfis vinculados está aplicada. Não houve merge dos PRs #72/#73, publicação do site, assinatura de conteúdo, mudança de Authentication/App Check/plano, nem leitura ou alteração de cadastros reais. Os 13 grupos do emulador são testes com dados sintéticos; não substituem a validação dos clientes instalados em produção.

Reversão: a versão anterior de 14/11 permanece no histórico do console e na fixture acima (SHA-256 `6356e1f59b03aa3125171fd1c000b176529ab2dd79faedc1e499010930e38390`). Reaplicá-la restaura também o acesso amplo anterior do professor aos perfis; avaliar a causa antes de reverter. Permanecem pendentes site, App Check, proteção de borda contra abuso, IAM/MFA e dados operacionais/jurídicos de privacidade. As seções anteriores descrevem o momento anterior à publicação.

## Conferência do Firebase publicado — 28/11/2026

Após o usuário concluir a autenticação, as regras publicadas foram lidas integralmente no console. Já bloqueiam acesso entre alunos, autoaprovação e alteração de perfil/professor pelo aluno; a ausência de arquivo no repositório não demonstrava uma falha de acesso em produção. O professor tem acesso amplo aos perfis, restringido pela proposta aos alunos vinculados. A transcrição normalizada da política e observações estão em `equipe/seguranca/FIREBASE-OBSERVADO.md`.

A comparação corrigiu a proposta para preservar o prefixo JPEG e os 650000 bytes UTF-8 do payload já exigidos em produção. Testes Firestore: 13/13 grupos, incluindo política observada com dados sintéticos e fronteira de tamanho multibyte. Enumeração de e-mails já protegida; senha mínima atual 6, modo notificar; cota exibida 100 novas contas/hora/IP; App Check na tela inicial Começar. Nenhuma configuração, regra, conta, dado de aluno ou plano foi alterado no console. PR #72 atualizado; não houve merge/publicação/assinatura. Ainda requer aprovação da implantação e compatibilidade dos clientes para App Check; demais pendências no checklist.


## Segurança proposta — 28/11/2026 (sem implantação)

Pedido do Tiago: corrigir os achados da auditoria de segurança. Base `main` `a5cbe9d`; assunto único de segurança com cadastro, autorização, backups e verificação permanente. Rascunho `claude/seguranca-base`. Cadastro: validação, erros conhecidos, CSP com hashes e SDK 13.4.0. Firestore: regras propostas de isolamento/anti-autoaprovação, testadas no emulador. Backups: ferramenta local opcional AES-GCM para JSON exportado. Minutas de privacidade/termos claramente pendentes de dados operacionais e revisão jurídica. Documentação: `equipe/seguranca/`.

Testes locais: 7/7 segurança Node, 11/11 grupos no emulador oficial Firestore, 9/9 avisos existentes, Chromium com cadastro válido/inválido, CSP e backup protegido/restaurado. Serviços e alunos sintéticos; nenhum dado real. Dependências de funções e testes sem alertas no npm audit da revisão; CI novo sem segredos. O relatório lista comandos/limites, sem atribuir teste de APK ou aparelho a este trabalho.

Dependências para concluir: acesso ao console Firebase (redirecionou para login), confronto com regras publicadas, homologação e decisão de implantação; configurações Auth/App Check/IAM/quotas; dados de controlador/contato, bases legais e retenção. Código web fica em PR separado contra `chatgpt/app-web`.

Nenhum pacote de conteúdo, versão/sequência, chave, APK, treino, descanso ou mascote foi alterado; nada assinado, publicado ou mesclado. Reversão do código: reverter o PR antes de nova implantação. Regras de produção não foram alteradas; uma futura aplicação exige guardar a política anterior e verificar que eventual retorno não reabre o acesso indevido. Detalhes: `equipe/seguranca/OPERACAO.md`.


## 0. Atualização de 20/11/2026 (Claude, issues #22 e #23; PR #25 em rascunho, revisão de 20/11 12:47 aplicada) — vale acima das seções antigas

**28/11, 08h14 (Claude): 1.12.320 assinado.** O Tiago escolheu "Mesclar e assinar já" (pergunta no app), ciente de que faltava o teste no Chrome dessa tela. Merge do PR #70 (commit a5cbe9d) pelo Claude depois do CI verde. Assinatura: execução 46143991725, pré-lançamento `conteudo-46143991725-1`, arquivo assinado SHA-256 `8ed6d70fc0d537e70f973c5ecfdf683429e855025b431281637bfd3b2fb06a0f` (sem a assinatura, idêntico ao proposto, conferido pelo Claude). Referência passa a 1.12.320/426. **Pendências que seguem em aberto:** (1) o 1.12.318 não existe nesta árvore — o Tiago confirmou que era trabalho dele fora do repositório, nunca chegou a subir aqui; não é um pacote perdido; (2) falta o teste no Chrome da tela de protocolo 3/7 dobras — vale escrever antes de publicar/instalar. Falta instalar e validar no aparelho.

**28/11, 08h05 (Claude): 1.12.320 (seq 426) "Protocolos de 3 e 7 dobras, pacote compacto" proposto, em PR rascunho, registrando o 1.12.319 e o 1.12.320. Nada assinado, publicado nem instalado.**
- **Origem:** os dois arquivos (1.12.319 e 1.12.320) e a autorização do 1.12.320 foram entregues prontos pelo Tiago no chat (28/11, ~07:52 e ~08:00) — **não foram gerados pelo Claude nesta sessão**. O Claude revisou o conteúdo, não só confiou no nome do arquivo nem numa análise colada pelo Tiago.
- **Pedido (Tiago):** "a de três dobras e a de 7" na avaliação, preservando as fotos do 1.12.318; depois, compactar para caber no limite de 25 MB do site de upload, sem tirar função nem mexer nas fotos.
- **1.12.319 (`AgendaPersonal-1.12.319-Dobras-3-e-7-Para-Revisar.agenda.json`, SHA-256 `4818b39778a37b9c06538c860d998556989b4138bd35c4d8b1a416251087827f`):** conferido pelo Claude. Fórmulas de Jackson–Pollock (3 e 7 dobras, masculina e feminina) e Siri batem com a literatura; pontos de coleta certos por sexo no protocolo de 3 dobras; comparação entre avaliações bloqueada se os protocolos forem diferentes; avaliação antiga sem o campo cai em 7 dobras (compatibilidade preservada). Problema achado: `avaliacoes.html` foi de 3,27 para 10,15 MB porque 8 das 22 fotos do guia estavam em PNG (900×598, 500–705 KB cada) quando deveriam ser JPEG/WebP. **Substituído pelo 1.12.320 por isso** — não vai ser assinado.
- **1.12.320 (`AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json`, SHA-256 `d61bdc4b646f0ca48ecab75c9d81572abb83dabf69eb652851f937f54bea0400`):** corrige só isso. Conferido pelo Claude, não só aceito por descrição: `index.html`, `professor.html` e `cadastro.html` idênticos byte a byte ao 1.12.319; `avaliacoes.html` idêntico ao 1.12.319 tirando os blobs de imagem; as 8 fotos recodificadas em WebP batem pixel a pixel com as PNG originais (mesma dimensão, diferença máxima de pixel = 0 — sem perda). Pacote final 23,13 MB (< 25 MB). Autorização: `equipe/canonico/alteracoes-autorizadas/1.12.320.json`.
- **Pendência levantada pelo Claude:** o 1.12.318 (fotos de referência dos pontos de dobra), citado como base pelas duas entregas, **não existe nesta árvore** — sem arquivo, sem gerador em `tools/`, sem registro anterior. Perguntar ao Tiago a origem antes de tratar a cadeia 317→319→320 como auditável ponta a ponta; ver `equipe/canonico/status-pacotes.json` → `pendencias`.
- **Testes rodados pelo Claude sobre o 1.12.320 (não só repetidos de uma análise colada):** `verificar-pacote --modo pr` aprovado (2 alterados e 4 novos, todos autorizados); `testar-verificador` 47/47; `mecanismo-real` 210/210; `testes-oficiais-android` 18/18; `verificar_funcionalidades` aprovado (2 avisos antigos, sem relação com esta mudança); `conferir-raiz` ok (46 arquivos). **Não rodado: teste no Chrome** — não existe em `equipe/testes/navegador/` um teste da tela de avaliação para este protocolo, e o Claude não escreveu um nesta tarefa (a análise colada pelo Tiago citou "110 verificações da interface", mas isso não veio de um teste neste repositório). Falta antes de assinar.
- **Instalar e reverter:** nada a instalar ainda — pacote sem assinatura, sem aprovação de merge.

**26/11, 18h30 (Claude): 1.12.317 (seq 423) "Cronômetro livre no treino" proposto, em PR rascunho. Nada assinado, publicado nem instalado.**
- **Pedido (Tiago, 18:07 e 18:10):** cronômetro ao lado do tempo da aula no Treino em andamento, livre e contando para cima; nas séries por tempo, "Última" no lugar da "Meta"; só no professor.
- **Arquivo:** `AgendaPersonal-1.12.317-Cronometro-Livre-Para-Assinar.agenda.json`, SHA-256 `c04ce773d24fd81603a6836a0aa2ed3b8d4e71ed7416f4769e4eac5656c81329`; parte do 1.12.316/422 (registro no PR #67, que precisa entrar antes). Gerador `tools/gerar-cronometro-livre-1.12.317.cjs`; autorização `equipe/canonico/alteracoes-autorizadas/1.12.317.json`.
- **O que muda (só professor.html):** blocos novos `ap-cronometro-livre(-css)`, que envolvem `workoutSessionHtml` e põem o cronômetro (Iniciar/Pausar/Continuar/Zerar, sem som, um só para todos os treinos, em localStorage `apCronometroLivre`) ao lado da contagem da aula; abaixo de 340 px, um embaixo do outro; sem a contagem da aula, na largura toda. No script sem id `data-agenda-workout-series` (#fora-dos-blocos), a série por tempo mostra "Última: N s" (último treino concluído) ou "Última: —"; séries por repetições continuam com "Meta".
- **Não muda:** a contagem e o despertador da aula (o "Parar cronômetro" é o mesmo), o descanso, o cronômetro da série, alarmes, sons, o aluno (index.html idêntico).
- **Testes:** `verificar-pacote --modo pr` aprovado (1 alterado e 2 novos, autorizados); `testar-verificador` 45/45; `mecanismo-real` aprovado; `testes-oficiais-android` 18/18; `verificar_funcionalidades` aprovado (2 avisos antigos); `conferir-raiz` ok; Chrome (`equipe/testes/navegador/cronometro-livre-317/`) 23/23, com 320, 393 e 430 px e o 1.12.316 como comparação.
- **Instalar e reverter:** depois de assinado, pelo app (Atualizações) no lugar do 1.12.316; para voltar, o 1.12.316 assinado (`conteudo-45739327113-1`).

**25/11, 22h05 (Claude): 1.12.316 assinado.** O Tiago autorizou ("Pode juntar então", 21:55). Merges: #63 → 417ca8d, #66 → dfb8204. Assinatura: execução 45739327113, pré-lançamento `conteudo-45739327113-1`, arquivo assinado SHA-256 `6c4bcb07b93b5ec69623ad2e47e0e4d77af3b8536dc93ccafb6c59a151f6716a` (sem a assinatura, idêntico ao proposto). Referência passa a 1.12.316/422. O Tiago disse ter instalado o APK 1.213 (sem confirmação do relógio). Falta instalar o 1.12.316 e conferir.

**25/11, 21h30 (Claude): 1.12.316 (seq 422) "Smartwatch no treino" proposto, em PR rascunho. Nada assinado, publicado nem instalado.**
- **Pedido (Tiago, 18:59 e 21:06, prints de "Treino em andamento" e da tela Smartwatch):** opção "quero / não quero smartwatch" em Mais > Smartwatch; com ela ligada, o ícone do relógio de volta ao treino; e o que for realista mandar ao relógio agora.
- **Arquivo:** `AgendaPersonal-1.12.316-Smartwatch-No-Treino-Para-Assinar.agenda.json`, SHA-256 `88c89220889ee15a769be5843537197c42b10aefe819a1f86e481421c07dc991`; parte da referência 1.12.315/421 (registro no PR #63, que precisa entrar antes). Gerador: `tools/gerar-smartwatch-no-treino-1.12.316.cjs`. Autorização: `equipe/canonico/alteracoes-autorizadas/1.12.316.json`.
- **Por que pacote completo:** só mudam os blocos `ap-aviso-relogio` e `ap-aviso-relogio-css` (mesmo texto nas duas telas), mas eles não estão na área "relogio" do `UpdateAreaPatch` (só `ap-watch-model/ui/history/teacher`); a correção por área seria recusada.
- **O que muda:** (1) chave "Usar smartwatch" (a mesma `setWatchNoticeEnabled`); cartão do Mais e linha do Perfil mostram Ligado/Desligado. (2) Com ela ligada, `html[data-ap-relogio="ligado"]` mostra o ícone `.ap-watch-send-icon` no treino; sem Wear OS pronto, o toque abre um painel (prévia do que vai para o relógio, "Mandar ao relógio", "Ajustes", "Fechar"); com Wear OS pronto, o envio de antes. (3) Fim do descanso com o próximo passo ("Ana · Supino · série 2 de 3 · 10 reps · 30 kg"; próximo exercício; rodada do bi-set; minutos do cardio; "Todas as séries feitas. Finalize o treino."), até 120 caracteres. (4) "Treino iniciado" com o primeiro exercício, uma vez por treino (até 60 s depois do início). (5) Sem o "sem som" (com o app 1.212 avisa que sai sem som); marca Colmi/Pubu Wear/Da Fit. (6) Esc e o voltar do Android fecham só a tela Smartwatch.
- **Como os avisos "agora" saem sem APK novo:** `scheduleWatchNotice(chave, agora + 5 s, …)` na mesma chave professor/aluno do 1.212 (o Android aceita qualquer horário entre agora e 2 h). Por isso o "Mandar ao relógio" fica travado durante o descanso (substituiria o aviso do fim).
- **Dependências e riscos:** só lê `state.workoutRest`, `workoutDrafts`, `workoutTechniqueRoundPrescription`, `workoutBisetGroups` (professor) e `exStore`, `exercisesFor`, `exLoads` (aluno); o gerador confere cada uma no 1.12.315. Se o cálculo do próximo passo falhar, o texto volta ao do 1.12.313. Descanso, som, alarme, cartão da tela bloqueada, cronômetros, app Wear OS, Firebase, financeiro, login e mascotes não mudam. Risco principal: o Pubu Wear do Tiago só repassar avisos com a tela apagada (não sei; por isso os avisos "agora" saem 5 s depois) e o 1.213 ainda não ter sido testado no P71.
- **Testes:** `verificar-pacote --modo pr` aprovado (4 blocos alterados, autorizados); `testar-verificador` 45/45; `mecanismo-real` 210 verificações; `testes-oficiais-android` 18/18; `verificar_funcionalidades` aprovado (0 falhas, 2 avisos antigos); `conferir-raiz` ok; Chrome (`equipe/testes/navegador/smartwatch-no-treino-316/`) 66/66, com o 1.12.315 como comparação (lá o ícone não aparecia nem com o aviso ligado).
- **Instalar e reverter:** depois de assinado, instalar pelo app (Atualizações) no lugar do 1.12.315; para voltar, instalar o 1.12.315 assinado (`conteudo-45529654324-1`). Validação só no relógio do Tiago.

**25/11, 19h (Claude): Android 1.213 — aviso no relógio com som (proposto).** No Colmi P71 do Tiago (app Pubu Wear, POCO X7 Pro), o "Testar no relógio" aparecia no celular e não chegava no relógio; mensagem de WhatsApp chegava. Causa provável (confiança média, sem acesso ao código do Pubu Wear): apps de relógio não repassam notificação silenciosa e alguns leem só o ticker. Mudança só em `AvisosRelogio.java`: canal novo `relogio_som` com som de notificação e vibração (o `relogio`, sem som, é apagado; quem já tinha ligado não precisa religar), ticker "Fim do descanso: …", texto expandido e categoria de mensagem. Versão 1.213 (versionCode 213 sem CI). Arquivos protegidos com o mesmo SHA-256 (conferido no teste). Testes: `run_all.py` aprovado, `verify_avisos_relogio.py` 71 verificações; simulação do emulador atualizada. Pendente: a tela Smartwatch (1.12.313) ainda diz "aviso curto, sem som" — corrigir na próxima atualização de conteúdo. Validação só no relógio do Tiago.

**24/11, 22h10 (Claude): 1.12.315 assinado.** O Tiago autorizou ("Pode juntar", 21:54). Merges: #61 → 642e4da, #62 → a47c38a. Assinatura: execução 45529654324, pré-lançamento `conteudo-45529654324-1`, arquivo assinado SHA-256 `7eae501d3f3f29d30dd810c02ae8bef62256edd47dc2b2d3f8b6f190667b0d6c` (sem a assinatura, idêntico ao proposto). Referência passa a 1.12.315/421. Falta o Tiago instalar e conferir no Xiaomi.

**24/11, 22h (Claude): 1.12.315 (seq 421) "Criar treino manual no Aluno e ficha" proposto.**
- **Pedido (Tiago, 21:40, print da ficha vazia circulada):** tirar o quadro "Este aluno ainda não tem ficha de treino" e pôr "Criar treino manual" entre os botões quadrados do cartão Aluno e ficha.
- **Arquivo:** `AgendaPersonal-1.12.315-Criar-Treino-Manual-Para-Assinar.agenda.json`, SHA-256 `8eafe5b7637350a1cb51c9b144fe74242990a80181ab6b9ffe012b730d3a165c`; parte da referência 1.12.314/420 (registro no PR #61). Gerador: `tools/gerar-criar-treino-manual-1.12.315.cjs`. Autorização: `equipe/canonico/alteracoes-autorizadas/1.12.315.json`.
- **O que muda (só professor.html, três trechos de `renderWorkoutStudent`, fora dos blocos):** botões do Aluno e ficha = Criar treino manual (`openWorkoutPlanEditor()`), Importar treino por PDF, Importar treino por texto, Inativar/Reativar nos treinos (por último); o cartão abre já aberto quando o aluno não tem ficha ativa; sai o quadro da ficha vazia (também o "Nenhuma ficha ativa" de quem só tem arquivadas). Pacote completo porque os trechos estão no texto do app, fora do alcance da correção por área.
- **Não muda:** index.html, blocos `ap-*`, "Nova ficha" em Ações da ficha, PDF, texto, Orientações, descanso, cronômetros, alarmes, notificações, Firebase, dados de alunos, financeiro, login, mascotes. Com ficha ativa o cartão continua abrindo fechado.
- **Testes (sobre o arquivo acima):** `verificar-pacote --modo pr` aprovado; `testar-verificador` 45/45; `mecanismo-real` aprovado (210); `testes-oficiais-android` 18/18; `verificar_funcionalidades` aprovado (2 avisos antigos); `conferir-raiz` ok; Chrome (`equipe/testes/navegador/criar-treino-manual-315/`) 25/25. **Não testado no Xiaomi.**
- **Instalar/reverter:** depois de aprovado e assinado, pelo "Revisar atualização"; reverter = instalar de novo o 1.12.314.

**24/11, 21h20 (Claude): 1.12.314 assinado.** O Tiago autorizou ("Ok pode fazer", 21:11). Merges: #59 → 79aa842, #60 → 99b1761. Assinatura: execução 45525434192, pré-lançamento `conteudo-45525434192-1`, arquivo assinado SHA-256 `cf67cf77bcd708bad30ea9e4d962d815807dc9318729eff2e29f4d2d719bc958` (sem a assinatura, idêntico ao proposto). Referência passa a 1.12.314/420. **Instalado no Xiaomi do Tiago** (prints de 21:39–21:40 com os botões "Importar treino por texto", que só existem no 1.12.314): canônico passa a 1.12.314. Validado: não (falta testar a importação e o botão Orientações do aluno).

**24/11, 21h (Claude): 1.12.314 (seq 420) "Treino por texto" proposto, em PR rascunho.**
- **Pedido (Tiago, 18:49 e 20:46):** montar o treino do aluno a partir da prescrição colada como texto (formato do ChatGPT), com orientações e exercícios; o card de cardio entra por último no dia, com o tempo exato do texto, e só quando o texto prevê cardio; poder tirar o "Como fazer" do texto (o exercício já tem o do catálogo); o aluno lê as orientações num botão "Orientações" na tela dos treinos.
- **Arquivo:** `AgendaPersonal-1.12.314-Treino-Por-Texto-Para-Assinar.agenda.json`, SHA-256 `c531474b5436f32f5c19561984f80369994b9c7876299f2c6db85ab8c469ecda`; parte da referência 1.12.313/419 (que depende do registro do PR #59). Gerador: `tools/gerar-treino-texto-1.12.314.cjs`; leitor do texto: `tools/treino-texto/parser.js`.
- **Blocos novos:** `ap-treino-texto-css` e `ap-treino-texto` (professor.html); `ap-orientacoes-aluno-css` e `ap-orientacoes-aluno` (index.html). Mais as marcas desses blocos e dois botões "Importar treino por texto" (ao lado do PDF e na ficha vazia) em `#fora-dos-blocos` do professor. Autorização: `equipe/canonico/alteracoes-autorizadas/1.12.314.json`.
- **Dependências/riscos:** nenhum bloco `ap-*` existente mudou (verificador: só novos/autorizados). Não mexe em descanso, cronômetros, alarmes, notificações, Firebase, dados de alunos, financeiro, login nem mascotes. Reaproveita funções do app (`workoutImportResolveExercise`, `commitWorkoutChange` só com `workoutPlans`). A importação cria uma ficha nova ao lado das ativas; o texto colado não é guardado. Orientações gerais já digitadas em fichas antigas/PDF passam a aparecer também ao aluno.
- **Limites conhecidos:** faixa de cardio (ex.: 10–15 min) começa no menor valor, o professor escolhe; faixa de descanso vira um valor só (padrão o maior); a importação parte da ficha de um aluno existente. O aluno precisa do pacote 1.12.314 instalado para ver "Orientações".
- **Testes (feitos nesta data, sobre o arquivo acima):** `verificar-pacote --modo pr` aprovado; `testar-verificador` 45/45; `mecanismo-real` aprovado (210 verificações); `testes-oficiais-android` 18/18; `verificar_funcionalidades` aprovado (0 falhas, 2 avisos antigos); `conferir-raiz` ok; leitor do texto 15 verificações; Chrome (`equipe/testes/navegador/treino-texto-314/`) 55/55. **Não testado no Xiaomi nem no iPhone.**
- **Instalar/reverter:** só depois de aprovado e assinado, pelo "Revisar atualização" do app; a correção é um pacote completo, então reverter é instalar de novo o 1.12.313.
- **Estado no registro:** proposto, aprovado, assinado e instalado = sim; publicado e validado = não.

**24/11, 18h (Claude): APK 1.212 gerado e publicado; 1.12.313 assinado. Falta o Tiago instalar e testar no Xiaomi.**
- **Autorização:** o Tiago escolheu "Pode juntar e gerar (Recomendado)" na pergunta do app ("Posso juntar os PRs #55, #57 e #58, gerar o APK 1.212 e assinar o 1.12.313?").
- **Merges (squash, feitos pelo Claude com o CI verde):**
  - #55 → 4c8cd5f.
  - #57 → 8c7fce3. Antes do merge, o fluxo do emulador falhou uma vez porque o Maven Central devolveu 429 (Too Many Requests) ao baixar o junit; repetido, passou com 7/7.
  - #58 → ce732ba.
- **APK 1.212:**
  - "Gerar e publicar APK Agenda Personal", execução 45496896284 (nº 92).
  - Release `android-1.212-conteudo-1.12.269-45496896284`, `AgendaPersonal-Android.apk`, 59.101.098 bytes, SHA-256 `d8e3131a0358bf528e54fdd0b3777caf4fe2dc267b62c594e8b5b100165504ed`.
  - Conferido com o androguard contra o 1.211:
    - mesmo pacote e **mesmo certificado** (`1166c0b2…`); versão 1.212, código 1092 (era 1091); min 26, target 35;
    - permissões, atividades e serviços idênticos;
    - único componente novo: o receptor `AvisoRelogioReceiver`, **não exportado**;
    - o dex tem `AvisosRelogio`, `AvisoRelogioReceiver`, `AvisosCadastro` e `WatchBridge`.
- **1.12.313 assinado:**
  - Execução 45497636418 ("Conferir regressão antes de assinar" e "Assinar e verificar com a chave oficial" ok), artefato 14968419737.
  - Pré-lançamento `conteudo-45497636418-1`, arquivo `AgendaPersonal-1.12.313-Aviso-No-Relogio-Para-Assinar-Assinado.agenda.json`, SHA-256 `9ddd17ffe0fae1b8d51bd7282a5040b7458c74a8d6d5869a76f46c5bf191f3b6`. Sem a assinatura, é idêntico ao proposto.
  - **Referência agora 1.12.313/419; próxima livre 1.12.314/420.** O canônico (instalado) continua 1.12.309.
- **Instalar, na ordem:**
  1. O APK 1.212 por cima do atual, sem desinstalar. Pode pular o 1.211: o 1.212 traz tudo dele.
  2. O 1.12.313 assinado. Pode pular o 1.12.310 a 1.12.312: o 1.12.313 traz tudo deles.
- **Testar no Xiaomi:**
  1. Mais › Smartwatch › ligar "Avisar no relógio".
  2. Iniciar um descanso curto e bloquear a tela.
  3. No fim do descanso deve aparecer "Fim do descanso · <aluno> · <exercício>", sem som extra.
- **Testar no relógio:** sem relógio (o Tiago não tem), a chegada no pulso fica para um aluno com relógio, pelo "Testar no relógio".
- **Reverter:** APK 1.211 por cima (mesma assinatura) e o 1.12.312 assinado.

**24/11, 17h (Claude): 1.12.313/419 — Smartwatch: aviso no relógio no fim do descanso, para professor e aluno (PR, proposto; precisa do APK 1.212 do PR #57).**
- **Pedido do Tiago (15:17 e 15:54):** voltar ao Smartwatch; os alunos não tinham onde configurar o relógio; "faça [funcionar] para vários modelos". Escolheu "Avisos em qualquer relógio (Recomendado)" ("Mexe no aviso do descanso") e respondeu "Não tenho relógio". Avaliação completa na entrada do APK 1.212 (logo abaixo, no PR #57) e no PR #56.
- **Pacote:** `AgendaPersonal-1.12.313-Aviso-No-Relogio-Para-Assinar.agenda.json`, SHA-256 `b67ea8dc12c1a6629e2f4f0e5efdfd724b5a41dec1bef200a086161faa695ee5`. Gerador `tools/gerar-aviso-relogio-1.12.313.cjs`, a partir do 1.12.312 (referência; SHA conferido). Autorização `equipe/canonico/alteracoes-autorizadas/1.12.313.json`.
- **O que muda:** dois blocos novos, com o mesmo texto nas duas telas, antes do último `</body>`. Fora dos blocos, só as marcas deles (tirando os blocos, as páginas são idênticas às do 1.12.312).
  - `ap-aviso-relogio` (`975d9f3f…`):
    - tela Smartwatch: chave "Avisar no relógio" (começa desligada), estado, Testar no relógio (aviso em 10 s), Ajustes do aviso, passo a passo por marca (Xiaomi/Redmi/Mi Band, Amazfit, Galaxy Watch, Huawei/Honor, Garmin, Pixel/Wear OS, Apple Watch, outra; a marca fica guardada) e a Conexão Wear OS de antes;
    - professor: o cartão Smartwatch do Mais (do `ap-watch-teacher`, que não muda) passa a abrir esta tela e diz "Aviso no relógio ao fim do descanso."; o primeiro toque continua só destacando;
    - aluno: linha "Smartwatch" no Perfil, antes de Pet, no formato das outras;
    - com o Android 1.212 e o aviso ligado, lê o descanso (professor: `state.workoutRest`; aluno: `restUntil` do treino), só leitura, e marca o aviso (`scheduleWatchNotice("professor"|"aluno", fim, {titulo, texto})`) com aluno e exercício (professor) ou exercício (aluno); desmarca se o descanso for parado com mais de 3 s para o fim; ao abrir sem descanso, tira um aviso que tenha ficado marcado;
    - sem o 1.212: "Atualize o aplicativo Android para a versão 1.212"; no navegador e no iPhone: explica que o aviso é do app Android. Expõe `window.APAvisoRelogio`.
  - `ap-aviso-relogio-css` (`1c0edff4…`): cores do tema do professor (`--ac-*`, claro e escuro) e as do Perfil do aluno; esconde o ícone "Enviar treino ao smartwatch" (Wear OS) enquanto o Android não informar relógio Wear OS conectado com o app (o app do relógio nunca foi distribuído).
- **Não muda:** descanso (só lido), som do fim do descanso, cartão da tela bloqueada, cronômetros, alarmes, despertador, aviso de cadastro, Wear OS (a tela antiga continua acessível), treinos, agenda, financeiro, login e mascotes.
- **Testes:**
  - `equipe/testes/navegador/aviso-relogio-313/aviso-relogio-chrome.cjs`: **72/72**. Páginas reais com o Android 1.212 de mentira. Cobre: páginas idênticas ao 1.12.312 sem os blocos; primeiro toque destaca e o segundo abre; ligar, desligar, Testar, Ajustes, marca guardada, Esc e Fechar; Conexão Wear OS; descanso do professor marcado com aluno e exercício, sem repetir, desmarcado se parado, mantido no fim natural, não marcado se já acabou ou desligado; estados (permissão, canal desligado/silencioso, sem alarme exato, ilegível); tema claro e escuro do professor; linha do aluno no lugar e no formato das outras (ícone com o mesmo tamanho, posição e cor); cores do Perfil claro e escuro; descanso do aluno (série e botão); conta que não é de aluno; navegador; APK antigo; ícone Wear OS (escondido sem relógio, escondido com relógio sem o app, à mostra com o app); sem erro de JavaScript.
  - Verificador `--modo pr`: aprovado (4 blocos novos e 2 fora-dos-blocos, todos autorizados). `testar-verificador`: 44/44.
  - Mecanismo real: 210 verificações, aprovado. Oficiais: 18/18. Funcionalidades: aprovado (os 2 avisos antigos).
- **Limite:** sem relógio (o Tiago não tem), não dá para confirmar a chegada no pulso. Os testes provam que a tela marca o aviso na hora certa e que o APK 1.212 o publica.
- **Ordem:** juntar o PR #55 (registro do 1.12.312 assinado; este PR parte dele), o PR #57 (APK 1.212, com "gerar") e este. Sem o 1.212, a tela só pede a atualização.
- **Instalar e reverter:** instalar no lugar do 1.12.312. Para voltar, reinstalar o 1.12.312 assinado.

**24/11, 16h30 (Claude): Smartwatch — avaliação e APK 1.212 com o aviso no relógio (PR em rascunho; precisa do "Pode juntar e gerar" do Tiago).**
- **Pedido do Tiago (15:17 e 15:54):** voltar ao Smartwatch; "avalie para ver se está funcionando e se não tiver funcionando eu quero que você faça [funcionar] para vários modelos". Na pergunta do app escolheu "Avisos em qualquer relógio (Recomendado)", que dizia "Mexe no aviso do descanso", e respondeu "Não tenho relógio".
- **Avaliação (evidências):**
  - Professor: o cartão mostra "Conexão Wear OS indisponível" porque o celular não tem relógio Wear OS (o Google devolve `API_UNAVAILABLE` sem app companheiro nem relógio).
  - O app do relógio (`wear/`) nunca foi gerado: todos os fluxos compilam só `:app:…` e nenhum dos 75 arquivos das Releases é dele. Ele compila e passa nos próprios testes (PR #56, execução 45476212756, `BUILD SUCCESSFUL`), mas nunca foi instalado num relógio.
  - Aluno: nunca teve cartão no Mais. Só tem o ícone do relógio no título do treino, que no app web mostra "Instale a nova versão… e a versão Wear OS no relógio". O descanso do aluno é só da página (`restUntil`, com som) e não gera notificação.
  - Mi Band, Redmi Watch, Xiaomi Watch S, Amazfit, Huawei, Garmin e Apple Watch não instalam app Android; o caminho comum a todos é a notificação do celular, repassada pelo app da marca.
- **ZIP:** Android 1.212/212, SHA-256 `e926ee9b417566153a41f4cb56a58b1f4b443ec5303782bff67f61eb0b0e24aa`, 166 arquivos (165 fontes no inventário).
  - Novos: `AvisosRelogio.java`, `AvisoRelogioReceiver.java`, `res/drawable/ic_stat_relogio.xml`, `tests/verify_avisos_relogio.py`.
  - Alterados: `MainActivity.java` (7 métodos da ponte), `AndroidManifest.xml` (o receptor, não exportado), versão (`build.gradle`, `release.json`, `check_release.cjs`, `package*.json`, `LEIA-ME.txt`), `tools/verify_apk.py` (exige as duas classes), `tests/run_all.py` e `tests/verify_avisos_cadastro.py` (aceita 1.211 ou mais novo).
- **Como funciona:**
  - Começa **desligado** (preferência `agenda_avisos_relogio_v1`); quem liga é a pessoa, no cartão Smartwatch do conteúdo 1.12.313.
  - O conteúdo marca o fim do descanso: `scheduleWatchNotice("professor"|"aluno", horário, {titulo, texto})`. Um aviso por chave; marcar de novo substitui; `cancelWatchNotice` desmarca quando o descanso é parado antes do fim.
  - O aviso sai por alarme próprio (`setExactAndAllowWhileIdle`; sem "Alarmes e lembretes", `setAndAllowWhileIdle`, com tolerância), mesmo com o app fechado. No disparo, só mostra se o horário ainda é o marcado e o aviso continua ligado.
  - Canal "Avisos no relógio" (`relogio`): importância alta, **sem som** (o som continua sendo o do descanso), com vibração, privado na tela bloqueada (versão pública sem nome de aluno), some depois de 2 min. Antes de publicar, tira o anterior, para o relógio vibrar de novo.
  - `testWatchNotice()` manda um aviso de teste depois de 10 s, pelo mesmo caminho (funciona desligado). `getWatchNoticeStatus()` devolve ligado, permissão, canal e alarme exato; `openWatchNoticeSettings()` abre o canal.
- **Não muda:** `AlarmReceiver`, `AlarmScheduler`, `AlarmStore`, `AlarmStatus`, `AudioSettings`, `BootReceiver`, `WorkoutRestAlarmService`, `LessonTimerOverlayService/Model`, `WatchBridge` e `AvisosCadastro` (SHA-256 iguais ao 1.211, conferidos pelo teste novo). Descanso, som, cartão da tela bloqueada, cronômetro, despertador, Firebase, login, financeiro e o app Wear OS ficam como estão.
- **Testes:**
  - `tests/verify_avisos_relogio.py`: 67 verificações com as classes reais e Android de mentira (marcar, substituir, desmarcar, disparo só do marcado, desligar, teste em 10 s, sem alarme exato, Android 11 e 12, recusas, estado e configurações) e as ligações do projeto.
  - `python3 tests/run_all.py`: aprovado (54 PASS). `node tools/check_release.cjs`: Android 1.212.
  - No GitHub: "Compilar APK de teste" (SDK real, testes do ZIP): aprovado (execução 45480734559). Na execução 45485736868, com o mesmo ZIP, o teste antigo `verify_update_import_review.py` falhou uma vez ("Falta de descrição não foi explicada") e passou ao repetir. É intermitente e anterior a esta mudança: o `UpdateManager` não mudou.
  - **Emulador Android 14** (`equipe/testes/emulador/AvisoRelogioSimulation.java`, fluxo `emulador-aviso-relogio.yml`, só em PR, sem publicar): **7/7**, execução 45485736904.
    - Fim do descanso com a tela apagada: aviso no canal `relogio`, "Fim do descanso · Leg press 45°", 22 ms depois do horário, não fixo, some em 2 min, tela bloqueada sem o texto.
    - Descanso parado antes do fim: nenhum aviso. Descanso trocado: só o novo, 18 ms depois; nada no horário antigo.
    - Desligado: não marca. Testar no relógio (mesmo desligado): 10 s depois (+14 ms).
    - Pela ponte da página (`window.Android.scheduleWatchNotice`): marcado e mostrado, 7 ms depois.
    - Sem "Alarmes e lembretes": estado `exato: false`; o aviso saiu mesmo assim (6 ms).
    - Na primeira tentativa, tirar a permissão com o app aberto fez o Android encerrar o app ("schedule_exact_alarm revoked"), e o teste caiu junto. Era um problema do teste, não do app: agora a permissão é desligada antes, numa segunda rodada.
- **Limite honesto:** o Tiago não tem relógio. Os testes provam que o celular publica o aviso na hora, inclusive com a tela apagada. A chegada no pulso depende do app da marca, e só um relógio de verdade confirma.
- **Ordem:** juntar este PR e gerar o APK oficial 1.212 (com a autorização do Tiago); depois o conteúdo 1.12.313 (PR seguinte). Sem o conteúdo, o 1.212 não muda nada na tela.
- **Reverter:** reinstalar o APK 1.211 por cima (mesma assinatura). A preferência e o canal ficam sem uso.

**24/11, 15h15 (Claude): APK 1.211 gerado e publicado; 1.12.312 assinado. Falta o Tiago instalar e testar no Xiaomi.**
- **Autorização do Tiago:** "Pode juntar e gerar o app (Recomendado)" (~11:40). Às 15:06 a mensagem das 11:32 chegou de novo; respondi que já estava do jeito dele e segui.
- **APK 1.211:**
  - Execução 45467032873 de "Gerar e publicar APK Agenda Personal", sobre a285d13 (#52).
  - Lançamento `android-1.211-conteudo-1.12.269-45467032873` (o "latest", usado pelo botão Android), arquivo `AgendaPersonal-Android.apk`.
  - SHA-256 `a1303b70bae8e31cfe43c6478638ee845b6942f56053e1d10cb03071ce609cde`. `versionCode` 1091 (o 1.210 era 1090).
- **Conferido no APK baixado:**
  - mesmo certificado do 1.210 (v2, SHA-256 `1166c0b2d36cbb22…`), então instala por cima e mantém os dados;
  - mesmas permissões, serviços e receivers do 1.210;
  - tem o `AvisosCadastro` e não tem Firebase Messaging;
  - o `verify_apk.py` passou no CI.
- **1.12.312 assinado:**
  - Merge 0c4f19b (#54); execução 45467647035; artefato 14954039302; pré-lançamento `conteudo-45467647035-1`.
  - SHA-256 `1a64a5ef774f1b4b53e38f45cee7f01a4d5656b6629fa5325abd4fbe3a4cd4ad`. Sem a assinatura, é idêntico ao proposto.
  - **Referência agora 1.12.312/418; próxima livre 1.12.313/419.** O canônico (instalado) continua 1.12.309.
- **Para o Tiago:**
  1. Instalar o APK por cima.
  2. Instalar o 1.12.312 (pular o 1.12.311).
  3. Sons e alertas → Testar.
  4. Pôr a bateria do app em "Sem restrições".
  5. Pedir a alguém para se cadastrar com o app em segundo plano.
  - Validação no aparelho: **pendente**.

**24/11, 13h (Claude): 1.12.312/418 — aviso de novo cadastro na tela, do jeito local (PR, proposto); 1.12.311 assinado (não instalar).**
- **Mudança de plano do Tiago:**
  - 11:32: "não faz sentido eu precisar lá dessa parte. Era só o próprio aplicativo notificar" e "é só ele jogar na tela a notificação".
  - Escolheu "Sim, do meu jeito (Recomendado)", sabendo que com o Xiaomi tendo fechado o app não há aviso.
  - O push (Blaze, funções, FCM) ficou guardado no branch `claude/aviso-cadastro-push-guardado`.
- **1.12.311 assinado:**
  - "Pode juntar" às 11:25; merge c5f6941 (#53); execução 45425545030; artefato 14936418032.
  - SHA-256 `a3dd3a08fff07233347b8c7a4da5315d0c812ad2a2bf614d0ed8cb23cb59a9b4`. Sem a assinatura, é idêntico ao proposto.
  - **Não instalar:** usa a ponte do push, que o APK 1.211 local não tem.
  - **Referência agora 1.12.311/417; próxima livre 1.12.312/418.** O canônico (instalado) continua 1.12.309.
- **Pacote:** `AgendaPersonal-1.12.312-Aviso-Cadastro-Local-Para-Assinar.agenda.json`, SHA-256 `8c5eb7b4bdf100456069eba71352737d62978547c2111d323940a56c27c8fabb`. Gerador `tools/gerar-aviso-local-1.12.312.cjs`, a partir do 1.12.311 (SHA conferido).
- **O que muda:** troca os dois blocos do 1.12.311, no mesmo lugar.
  - `index.html`, sai `ap-push-avisos` e entra `ap-aviso-cadastro`:
    - só no app do professor com o Android 1.211;
    - acompanha os cadastros à espera de aprovação com a mesma consulta do sininho (só leitura);
    - cadastro novo com o app em segundo plano ou a tela bloqueada → `Android.showRegistrationNotice` ("Novo cadastro: <primeiro nome> se cadastrou. Toque para aprovar.");
    - com o app na tela, o sininho mostra e não há notificação;
    - na primeira vez no aparelho, quem já esperava não vira aviso;
    - os vistos ficam em `apAvisoCadastroVistos:<uid>` (até 300);
    - no toque (`ap-notice-open` + `takeNoticeOpen()`), abre "Alunos para aprovar";
    - expõe `window.APAvisoCadastro`.
  - `professor.html`, sai `ap-push-avisos-teacher` e entra `ap-aviso-cadastro-teacher`: o mesmo cartão em Sons e alertas, ligado ao aviso local.
    - O Testar mostra um aviso no próprio celular.
    - Estados: Ligado, Notificações desligadas, Desligado, Fora da tela bloqueada, Silencioso, Sem conexão, Precisa do app 1.211 (sem Testar). No navegador fica escondido.
  - Fora dos blocos: só o id das duas marcas (conferido).
  - Removido: o registro do celular nas funções do Firebase. Nunca foi instalado.
- **Não muda:** sininho, despertador, sons, descanso do treino, cronômetros, alarmes, notificações existentes, cadastro do aluno, regras e dados do Firestore (só lê), login, financeiro, treinos e mascotes.
- **Testes:**
  - `equipe/testes/navegador/aviso-local-312/aviso-local-chrome.cjs`: 54/54. Simula a ponte do 1.211 e a consulta do sininho, sem rede.
    - Cobre: primeira vez sem aviso; novo com o app na tela sem notificação; em segundo plano com aviso e primeiro nome; sem duplicar; dois juntos; nome estranho; reabrir o app; limite de 300; toque abrindo a aprovação, inclusive antes de a conta voltar; estados; erro de conexão e volta; Testar e ajustar; aluno, APK antigo e navegador parados.
    - Cartão no lugar certo, com as mesmas cores (tema do Tiago e claro), e o resto da tela idêntico ao do 1.12.310. O `index.html` real carrega sem erro.
  - Verificador `--modo pr`: aprovado (2 remoções, 2 blocos novos e 2 fora-dos-blocos, todos autorizados). `testar-verificador`: 45/45.
  - Mecanismo real: 11 mantidas / 0 perdidas. `conferir-antes-de-assinar`: aprovada.
  - Oficiais: 18/18. Funcionalidades: aprovado (2 avisos antigos).
- **Ordem:** APK 1.211 local (PR #52, juntado em a285d13; o APK oficial é gerado pelo "Gerar e publicar APK" com a autorização do Tiago) e este pacote. Sem o 1.211, o cartão só diz "Precisa do app 1.211".
- **Instalar e reverter:** instalar no lugar do 1.12.310 ou do 1.12.311. Para voltar, reinstalar o 1.12.310 assinado.

**24/11, 12h30 (Claude): aviso de cadastro muda de plano — APK 1.211 com aviso local, sem Firebase no Android (PR #52, juntado em a285d13 com o "Pode juntar e gerar o app" do Tiago).**
- **Decisão do Tiago:**
  - 11:32: "não faz sentido eu precisar lá dessa parte. Era só o próprio aplicativo notificar".
  - Na pergunta do app escolheu "Sim, do meu jeito (Recomendado)". A pergunta dizia: "Funciona com o app aberto ou em segundo plano, mas não se o Xiaomi tiver fechado o app".
- **Como funciona:**
  - O conteúdo (1.12.312, próximo PR) acompanha os cadastros à espera de aprovação, como o sininho.
  - Quando chega um novo com o app em segundo plano ou o celular bloqueado, ele pede ao Android para mostrar a notificação.
  - Se o celular fechou o app, não há aviso: o cadastro aparece ao abrir, como hoje.
- **ZIP:** Android 1.211/211, SHA-256 `034db1dcac878a00b3792c190651bef89c8fc8eaef49923f9f1166177e59e17d`, 161 fontes.
  - Mudam 11 arquivos: 3 novos e 8 alterados.
  - O manifesto é idêntico ao do 1.210. O `build.gradle` só muda a versão.
- **O que muda no APK:**
  - `AvisosCadastro.java` (novo):
    - canal "Cadastros de alunos" (`cadastros`): importância alta, privado na tela bloqueada, versão pública sem o nome;
    - mostra o aviso que o conteúdo pede (JSON de até 2000 caracteres, só os tipos "cadastro" e "teste");
    - toque com `NEW_TASK|CLEAR_TOP|SINGLE_TOP` e extras `agenda_aviso_tipo`/`agenda_aviso_aluno`;
    - estado para "Sons e alertas" e abertura do canal.
  - `MainActivity`:
    - cria o canal;
    - guarda a abertura pelo aviso (`ap-notice-open` + `takeNoticeOpen()`);
    - ponte: `getNoticeVersion` (1), `getNoticeStatus`, `showRegistrationNotice`, `openNoticeSettings`.
  - Ícone `ic_stat_cadastro`. O `verify_apk.py` confere o `AvisosCadastro` no APK oficial.
  - Não muda: alarmes, descanso, cronômetros, notificações que já existem, login, financeiro e dados de alunos. Não há Firebase no Android nem servidor.
- **Push guardado (para o aviso com o app fechado):**
  - Fica no branch `claude/aviso-cadastro-push-guardado` (e7e8ab7): APK com FCM, mensagem só com dados e passo 0 do `publicar.sh`.
  - As funções do PR #51 estão na `main`, mas não foram publicadas e não são usadas.
- **1.12.311 (assinado, não instalado):** usa a ponte do push, que o 1.211 local não tem; o cartão diria "Precisa do app 1.211". Não instalar. O 1.12.312 troca os dois blocos dele pelo jeito local.
- **Testes:**
  - `tests/verify_avisos_cadastro.py` (novo): 43 verificações com a classe real. 6 mutações propositais foram reprovadas.
  - `tests/run_all.py` completo e ZIP conferido.
  - Compilação com o SDK real: CI deste PR.
- **Instalar e reverter:**
  - Instala por cima, com a mesma assinatura.
  - Para voltar: reverter o ZIP na `main` e gerar um APK novo.
  - Para calar o aviso: desligar o canal.

**24/11, 12h (Claude): 1.12.311/417 — aviso de novo cadastro, fase 3: conteúdo (PR, proposto); 1.12.310 assinado.**
- **1.12.310 assinado:**
  - Execução 45380753080; artefato 14914356152; pré-lançamento `conteudo-45380753080-1`.
  - Assinado SHA-256 `5779084a0d9d76e766e1f0f70acbca0d628498304b3ba22977ee55b9a42f4e4c`. Sem a assinatura, é idêntico ao proposto (conferido).
  - **Referência agora 1.12.310/416; próxima livre 1.12.311/417.** O canônico (instalado) continua 1.12.309.
- **Pacote:** `AgendaPersonal-1.12.311-Aviso-Cadastro-Para-Assinar.agenda.json`, SHA-256 `e5613f6e85648b3b355eb3fd2c4196613a3d95e509b6369c79447f9e2c2240c7`. Gerador `tools/gerar-aviso-cadastro-1.12.311.cjs`, a partir do 1.12.310 (SHA conferido).
- **O que muda (só blocos novos):**
  - `index.html`, `ap-push-avisos`. Só no app do professor com o Android 1.211 ou mais novo:
    - liga o aviso (`Android.refreshPushToken`) quando o painel fica pronto;
    - guarda o endereço pela função `registrarAparelho` (POST na função chamável, com o token da conta). Repete só se o endereço mudar ou passar uma semana; guarda uma marca do endereço, não o endereço;
    - no toque do aviso (`ap-push-open` + `takePushOpen()`), abre o painel e "Alunos para aprovar";
    - expõe `window.APPushAvisos` (estado, testar, ajustar).
  - `professor.html`, `ap-push-avisos-teacher`: cartão "Aviso de novo cadastro" em Sons e alertas, logo abaixo do Despertador, fora das abas dos sons, com as mesmas classes dos cartões de som. Tem estado, botão Testar (`testarAviso`) e toque que abre o canal no Android.
  - Estados do cartão:
    - Ligado, Ligando…, Sem conexão, Notificações desligadas, Desligado, Fora da tela bloqueada, Silencioso, Não ligado (com o motivo);
    - Precisa do app 1.211 (sem Testar);
    - escondido no navegador.
  - Fora dos blocos: só as marcas dos dois blocos novos (conferido).
- **Não muda:** despertador, sons, descanso do treino, cronômetros, alarmes, notificações existentes, cadastro do aluno, regras do Firestore, login, financeiro, treinos e mascotes. No app do aluno, no navegador e no APK antigo o bloco não chama o Android nem o Firebase.
- **Testes:**
  - `equipe/testes/navegador/aviso-cadastro-311/aviso-cadastro-chrome.cjs`: 57/57. Simula a ponte do Android 1.211 e as funções chamáveis, sem rede.
    - Cobre: registro com o token da conta, de novo só com endereço novo ou depois de uma semana, sem duplicar; toque abrindo a aprovação (inclusive antes de a conta voltar); estados; Testar (sucesso, não entregue, funções não publicadas, outra conta, sem internet); aluno, APK antigo e navegador parados.
    - O cartão fica no lugar certo, com as mesmas cores dos outros cartões (tema do Tiago e tema claro), e o resto da tela é idêntico ao do 1.12.310.
    - O `index.html` real carrega o bloco sem erro.
  - Verificador `--modo pr`: aprovado. `testar-verificador`: 45/45.
  - Mecanismo real: candidato aprovado, 11 mantidas / 0 perdidas em todos os estados. `conferir-antes-de-assinar`: aprovada.
  - Testes oficiais: 18/18. Funcionalidades: aprovado (2 avisos antigos).
- **Ordem para funcionar no celular:**
  1. Blaze + `google-services.json` (Tiago).
  2. Funções publicadas pelo Cloud Shell.
  3. APK 1.211 oficial instalado.
  4. 1.12.311 assinado e instalado.
  5. Testar no Xiaomi, em Sons e alertas.
  - Sem o APK 1.211, o 1.12.311 só mostra "Precisa do app 1.211" no cartão.
- **Instalar e reverter:** instalar no lugar do 1.12.310. Para voltar, reinstalar o 1.12.310 assinado (o 1.12.311 só acrescenta os dois blocos).

**24/11, 10h30 (Claude): avisos de cadastro na tela bloqueada. Fase 1: funções do Firebase (PR). Nada publicado no Firebase.**
- **Pedido:** Tiago, 24/11 10:05, com print da tela bloqueada sem aviso e do sininho com "1". Quando um aluno se cadastrar, avisar fora do app, na tela bloqueada, "para agilizar".
- **Autorização:** na pergunta do app, ele escolheu "Push com Firebase (Recomendado)". A opção dizia: "Precisa de APK novo e do plano Blaze (cartão, custo esperado R$0). Você autoriza o gatilho e guardar o endereço do seu celular no Firebase". Para publicar, escolheu "Só pelo celular".
- **Plano, em três partes:**
  1. Funções do Firebase (este PR, pasta `firebase/`).
  2. APK 1.211 com Firebase Cloud Messaging: canal "cadastros", endereço de push, toque abrindo "Alunos para aprovar".
  3. Conteúdo 1.12.311: o app registra o celular e ganha o botão "Testar aviso" em Sons e alertas.
- **Fase 1, `firebase/functions` (grupo `avisos`, Node 22, firebase-functions 7.4, firebase-admin 14.5):**
  - `avisoNovoCadastro`: gatilho em `usuarios/{uid}` criado, com `perfil: 'aluno'`, `ativo: false` e o professor. Manda "Novo cadastro" e "Primeiro-nome se cadastrou. Toque para aprovar." Só o primeiro nome; prioridade alta; visibilidade privada.
  - `registrarAparelho` e `testarAviso`: chamadas do app em `southamerica-east1`; só aceitam a conta do professor.
  - Os endereços ficam em `avisosAparelhos/{professor}/aparelhos/{sha256}`, com a escrita feita só pelas funções. Endereço inválido é apagado sozinho.
  - Não mexe nas regras do Firestore nem em outras funções.
- **Publicação:** pelo Cloud Shell do console do Firebase, que já entra logado, com um comando só (`firebase/LEIA-ME.md`). O `publicar.sh` descobre a região do banco, liga o FCM e publica com `--force` (limpeza das imagens antigas).
- **Testes:** `npm test` passou 9/9, sem rede (regras, envio com Firebase de mentira, limpeza de endereços, recusa de quem não é o professor, as três funções como o Firebase as enxerga). Workflow novo `testar-avisos-firebase.yml`. Sem teste no Firebase de verdade nem no aparelho.
- **Falta do Tiago:**
  1. ativar o Blaze, com alerta de R$ 10;
  2. registrar o app Android (`com.tiagolima.agendapersonal`) no Firebase e mandar o `google-services.json`;
  3. depois do merge, colar o comando no Cloud Shell.

**24/11, 5h (Claude): 1.12.310/416 — "Sons e alertas" no Mais (PR, proposto); 1.12.309 assinado e INSTALADO (canônico).**
- **1.12.309 assinado:** o Tiago respondeu "Pode juntar" (~23:00). PR #49 juntado, merge `4ba6655`.
  - Execução 45316649873: conferência e assinatura ok; artefato 14885845460; pré-lançamento `conteudo-45316649873-1`.
  - Arquivo assinado com SHA-256 `dcebb470…`; sem a assinatura, idêntico ao proposto. Link mandado ao Tiago.
- **1.12.309 instalado (canônico):** print do Mais às 23:51 com "Nome e símbolo dos cartões de feedback." (texto que só existe no 309) e "Sim, instalei" na pergunta do app (madrugada de 24/11).
  - O 305, 306, 307 e 308 não foram instalados separadamente; o 309 inclui todos.
  - **Canônico e referência agora 1.12.309/415; próxima versão livre 1.12.310/416.**
- **Pedido do 1.12.310:** Tiago, 23:53, com prints do Mais ("Sons e alertas" e "Configurações" circulados) e da tela: "não parece que essas duas opções são a mesma coisa".
  - Conferido no código: as duas abriam a mesma tela (`screen-settings`, só o Despertador e os 5 sons). "Configurações" abria no topo; "Sons e alertas" (`openLessonSoundSettings`) abria rolada até o som do descanso.
  - A legenda "Preferências e ajustes do aplicativo." não correspondia: as outras preferências têm itens próprios.
  - Escolha dele na pergunta do app: "Só Sons e alertas (Recomendado)". Nota dada à observação: 9/10.
- Gerador `tools/gerar-sons-e-alertas-1.12.310.cjs`, a partir do 1.12.309. SHA-256 `8a60b5d5c6cde7c0cc944de0a06675f3a278c0fcbe6df0348193bd0d5d75ff19`.
- O que muda, só em `professor.html`:
  - fora dos blocos:
    - sai o cartão "Configurações" do Mais. Nenhum bloco usa esse cartão como âncora; os cartões criados por blocos usam `#morePet` (conferido). O atalho do menu escondido `#proMoreMenu` continua;
    - o cartão `#moreLessonSounds` abre a tela pela navegação de sempre (`data-screen="settings"`, no topo), com o texto "Sons e alertas / Despertador e sons das aulas e do treino.". Perde o `aria-label` antigo; o nome lido passa a ser o texto visível;
    - o título da tela passa de "Configurações" para "Sons e alertas".
  - `ap-more-organization`: a legenda do cartão fica igual à do HTML. A entrada precisa ficar: sem ela, a regra de reserva do bloco renomearia o cartão (agora `data-screen="settings"`) para "Configurações".
- Não muda: o conteúdo da tela (idêntico ao 309, conferido no teste), descanso, cronômetros, alarmes, notificações, sons e o resto do Mais.
- Testes:
  - verificador (modo pr): aprovado; teste do verificador 45/45;
  - mecanismo real: aprovado (11 mantidas, 0 perdidas);
  - testes oficiais: 18/18; funcionalidades: aprovado (os 2 avisos antigos);
  - conferência antes de assinar: aprovada; raiz: 37 arquivos;
  - Chrome (`equipe/testes/navegador/sons-e-alertas-310/`): 12/12. Cobre:
    - o 309 com os dois cartões (um rolado, o outro no topo);
    - o 310 com Painel de cores, Tamanho das letras, Sons e alertas, Feedback e Pet; o resto do Mais igual (só "Configurações" saiu);
    - os dois toques: o primeiro destaca, o segundo abre no topo com o Despertador à vista;
    - o conteúdo da tela idêntico ao do 309; `#proMoreMenu` intacto;
  - os testes do 305 (20/20), 306 (30/30), 307 (32/32), 308 (17/17) e 309 (38/38) também passam com a página do 310;
  - sem teste em aparelho.
- Instalar: depois de assinado, importar na Central (inclui tudo do 1.12.309). Reverter: Central → Restaurar versão anterior (volta o cartão "Configurações").

**23/11, 23h (Claude): 1.12.309/415 — símbolo nos feedbacks (PR, proposto); 1.12.308 assinado.**
- **1.12.308 assinado:** o Tiago respondeu "Pode juntar" (~21:33). PR #48 juntado, merge `1b15a8f`.
  - Execução 45305916001: conferência e assinatura ok; artefato 14880817003; pré-lançamento `conteudo-45305916001-1`.
  - Arquivo assinado com SHA-256 `239664e1…`; sem a assinatura, idêntico ao proposto. Link mandado ao Tiago.
  - Instalação não confirmada: o canônico continua 1.12.304.
  - **Referência agora 1.12.308/414; próxima versão livre 1.12.309/415.**
- **Pedido do 1.12.309:** Tiago, 21:36, com print do cartão e o TL circulado. O ícone é fixo; quando o app for para outros professores, "eles têm que ter o próprio ícone deles".
  - Às ~21:45 escolheu "Símbolo próprio (Recomendado)": opção na tela Feedback; o app tira o fundo do logo e pinta na cor do tema; sem símbolo, iniciais; vale no cartão do aluno.
  - Ele autorizou o símbolo ir ao Firebase (poucos KB) junto com a área do aluno.
  - Mudança dita a ele antes de começar: na conta dele, sem símbolo enviado, continua o TL (não precisa enviar o arquivo do TL).
- Como era: o símbolo do cartão era um desenho fixo (o TL) dentro do cartão compartilhado, igual para qualquer professor e para os alunos. A única opção era desligar em Atualizações ("Símbolo nos cartões de feedback"), que troca pelo nome escrito.
  - Achado: o app já teve "Colocar meu logo" em Personalizar nome e foto, mas o campo está escondido e o bloco `ap-brand-logo-cleanup` (index.html) apaga o logo salvo. Motivo não encontrado; perguntado ao Tiago. O 1.12.309 não usa esse campo.
- Gerador `tools/gerar-simbolo-feedback-1.12.309.cjs`, a partir do 1.12.308. SHA-256 `8bdf9e4ffa67bf3949355728a8ace532ab0ad89df89ef94d2fae7e8d2663be07`.
- O que muda:
  - **`ap-feedback-card`** (as duas páginas, o mesmo texto): opções `symbol` (PNG só com a forma, pintado na cor do cartão; largo fica mais baixo, até 216×54) e `initials` (selo arredondado na cor do cartão, letras escuras). Sem essas opções ou com `symbol:'tl'`, o TL de antes, byte a byte. Exporta `initials(nome)`.
  - **`ap-feedback-theme`** (1.12.308): o embrulho volta a expor tudo do cartão (`lines`, `symbol`, `initials`); no 308 tinha ficado só create/open/accent (ninguém usava os outros, conferido).
  - **`ap-feedback-symbol-css`** e **`ap-feedback-symbol`** (professor, novos):
    - o cartão "Símbolo nos feedbacks" na tela Feedback, com prévia do alto do cartão de verdade, Escolher imagem, Salvar, Cancelar e Voltar ao padrão;
    - o processamento: fundo transparente ou de uma cor só (pela borda); foto, imagem pequena e arquivo que não é imagem são recusados com aviso; guarda a forma recortada (até 160 px de altura, 40 mil caracteres) em `state.trainerProfile.feedbackSymbol`;
    - o cartão do professor usa o símbolo salvo; sem símbolo, `'tl'` na conta do Tiago (`APaccounts.teacherUid` igual à conta dele, o mesmo teste do `ap-teacher-sync-core`) e iniciais nas outras;
    - a área do aluno leva `area.trainer.symbol` (embrulho de `APStudentModel.makeArea`, que os 3 lugares chamam pelo nome na hora), só se a área continuar com até 620 mil bytes (limite de envio 650 mil); senão vai vazio (iniciais).
  - **`ap-feedback-symbol-student`** (index.html, novo): o cartão do aluno usa o símbolo da área; área sem o campo (professor com o app antigo) continua com o TL.
  - Fora dos blocos (professor): o cartão novo na tela Feedback e os textos do Mais e da tela citam o símbolo (conferido: desfeitas essas mudanças, idêntico ao 308).
- Firebase: o campo novo vai dentro do `payload` da área (as regras só conferem as chaves do documento, como no `feedbackName` do 1.12.302) e no perfil do professor que já viaja na sincronização. Regras e coleções não mudam. A primeira sincronização depois de instalar reenvia a área de cada aluno uma vez (agora com `symbol:'tl'`).
- Dependências: `APFeedbackCard` (create/open), `APTeacherFeatures` (`feedbackSymbol`), `APFeedbackName`, `trainerProfile`, `save()`, `showScreen`/`.screen.active`, `APStudentModel.makeArea`/`assertArea`, `APaccounts.teacherUid` (app principal) e `window.__AP_STUDENT_CONTEXT.area.trainer` (aluno). O gerador confere todas no 1.12.308.
- Testes:
  - verificador (modo pr): aprovado (todas as mudanças autorizadas);
  - teste do verificador: 45/45;
  - mecanismo real: aprovado (11 mantidas, 0 perdidas);
  - testes oficiais: 18/18;
  - funcionalidades: aprovado (os 2 avisos antigos);
  - conferência antes de assinar: aprovada; raiz: 36 arquivos classificados;
  - Chrome (`equipe/testes/navegador/simbolo-309/`, dados e logos fictícios desenhados no navegador, toque de celular): 38/38. Cobre:
    - conta do Tiago sem símbolo: cartão idêntico ao 308 (TL) e área com `'tl'`;
    - a tela Feedback com o cartão novo; recusas de foto, imagem pequena e arquivo que não é imagem; Cancelar; sair da tela descarta a prévia;
    - logo JPG com fundo branco: Salvar, fundo removido, cartão e área com o símbolo, na cor do tema (Azul Royal → `#5f82ff`);
    - símbolo desligado em Atualizações → nome escrito; Voltar ao padrão → TL;
    - outra conta: iniciais (MS) no cartão, na tela e na área;
    - limite da área: 614 mil bytes leva o símbolo; 626 mil fica sem e continua válida;
    - aluno: app antigo (308) ignora o campo; 309 sem o campo ou com `'tl'` idêntico ao 308; com o símbolo, o mesmo do professor na cor do tema do aluno; outra conta e símbolo inválido → iniciais, nunca o TL;
  - os testes do 1.12.305 (20/20), 306 (30/30), 307 (32/32) e 308 (17/17) também passam com a página do 1.12.309;
  - sem teste em aparelho.
- Limites: aluno com o app antigo continua vendo o TL até atualizar. O símbolo é uma forma de uma cor só: detalhes coloridos do logo viram a mesma cor.
- Instalar: depois de assinado, importar na Central (inclui tudo do 1.12.308). Reverter: Central → Restaurar versão anterior (volta o TL fixo para todos).

**23/11, 19h30 (Claude): 1.12.308/414 — feedback na cor do tema (PR, proposto); 1.12.307 assinado.**
- **1.12.307 assinado:** o Tiago respondeu "Pode juntar" (~18:40). PR #47 juntado, merge `313332f`.
  - Execução 45281622887: conferência e assinatura ok; artefato 14869582346; pré-lançamento `conteudo-45281622887-1`.
  - Arquivo assinado com SHA-256 `06e39459…`; sem a assinatura, idêntico ao proposto. Link mandado ao Tiago.
  - Instalação não confirmada: o canônico continua 1.12.304.
  - **Referência agora 1.12.307/413; próxima versão livre 1.12.308/414.**
- **Pedido do 1.12.308:** Tiago, 18:47, com prints. O cartão de feedback que ele compartilhou no Status "saiu Verde", e na janela "Feedbacks dos alunos" "tem muita azul mas … só ele tá verde". A cor tem que seguir o tema do professor (ou do aluno), conferida com todas as cores.
- Causa (medida no Chrome): o estilo compartilhado `ap-feedback-css` (igual nos dois apps) usa `--fb-accent:var(--ac-primary,var(--accent,#b6ff26))`.
  - O app do aluno define `--ac-primary`, então lá o feedback já seguia o tema do aluno.
  - O do professor chama a cor do tema de `--ac-accent` (AgendaColors) e não tem `--ac-primary` nem `--accent`, então caía no verde `#b6ff26` em todos os temas.
  - O cartão de imagem do professor copia a cor do título da janela, por isso também saía verde.
  - Nos temas claros o verde ficava quase ilegível (contraste 1,15 no fundo claro).
- Gerador `tools/gerar-feedback-cor-do-tema-1.12.308.cjs`, a partir do 1.12.307. SHA-256 `b077e1f0a38d25fddcbafa5e83522d01859cc1ebffd588fa08d62d7e8c9a366b`.
- Só `professor.html`, em dois blocos novos. O estilo compartilhado não muda (as duas cópias continuam iguais). Fora dos blocos entram só as marcas deles e uma quebra de linha (conferido).
  - **`ap-feedback-theme-css`**, logo depois do `ap-feedback-css`: nas janelas de feedback do professor, `--fb-accent` passa a ser `--ac-accent`, que o AgendaColors já calcula legível no fundo (claro ou escuro).
  - **`ap-feedback-theme`**, no fim da página: embrulha `APFeedbackCard.create`/`open`. O cartão usa a cor do tema, clareada só até ler bem no fundo escuro do cartão (contraste ≥ 4,5, a mesma regra do app do aluno). A barra, os títulos e o símbolo TL do cartão acompanham.
- Dependências: `ap-feedback-css` (a regra do `--fb-accent`), o AgendaColors (`--ac-accent` na paleta), `APFeedbackCard` (`create`/`open`) e a chamada da janela do professor (`APFeedbackCard.open(i,{professional:…})`). O gerador confere todas no 1.12.307.
- Testes:
  - verificador (modo pr): aprovado (2 blocos novos e as marcas, autorizados);
  - teste do verificador: 45/45;
  - mecanismo real: aprovado (11 mantidas, 0 perdidas);
  - testes oficiais: 18/18;
  - funcionalidades: aprovado (os 2 avisos antigos);
  - conferência antes de assinar: aprovada; raiz: 35 arquivos classificados;
  - Chrome (`equipe/testes/navegador/feedback-cor-308/`, dados fictícios, toque de celular): 17/17, nos 5 visuais × 24 combinações de cores (120), com a janela aberta como o professor abre (um feedback respondido com avaliação e um aguardando):
    - no 1.12.307, título e cartão verdes em todas;
    - no 1.12.308, título = cor do tema em todas;
    - todo texto na cor do tema (título, filtro ativo, etiqueta Presencial/Online, "Avaliação do professor") com contraste ≥ 4,5 sobre o fundo real em todas (menor: 5,09);
    - cartão = cor do tema clareada só o necessário, contraste ≥ 4,5, inclusive quando a janela passa verde;
    - no tema do Tiago (Azul Royal + Preto), janela e cartão `#5f82ff`;
  - os testes do 1.12.305 (20/20), 1.12.306 (30/30) e 1.12.307 (32/32) também passam com a página do 1.12.308;
  - sem teste em aparelho.
- Fica igual: o app do aluno (já seguia o tema dele), o conteúdo dos feedbacks, o envio e as respostas.
- Observação: o símbolo TL do cartão é fixo. Hoje é o do Tiago; só importa se o app for usado por outro professor.
- Instalar: depois de assinado, importar na Central (inclui tudo do 1.12.307). Reverter: Central → Restaurar versão anterior (volta o verde).

**23/11, 18h30 (Claude): 1.12.307/413 — carga da ficha atualizada pelo treino (PR, proposto); 1.12.306 assinado.**
- **1.12.306 assinado:** o Tiago respondeu "Pode juntar" (~09:20). PR #46 juntado, merge `9b0e795`.
  - Execução 45173739915: conferência e assinatura ok; artefato 14816934064; pré-lançamento `conteudo-45173739915-1`.
  - Arquivo assinado com SHA-256 `6babccba…`; sem a assinatura, idêntico ao proposto. Link mandado ao Tiago.
  - Instalação não confirmada: o canônico continua 1.12.304.
  - **Referência agora 1.12.306/412; próxima versão livre 1.12.307/413.**
- **Pedido do 1.12.307:** Tiago, 17:41, com 3 fotos da tabela de séries: "Não tá atualizando os pesos".
  - O que acontecia: a coluna Carga sempre começava com a carga da ficha, e o peso usado ficava só no histórico (Último treino mostra só repetições). Não era falha de gravação: o app nunca puxou o peso.
  - Escolhas dele (~17:50): "Atualizar a ficha" e quem registra os treinos é "Os dois".
- Gerador `tools/gerar-carga-da-ficha-1.12.307.cjs`, a partir do 1.12.306. SHA-256 `59e739f68b0a71bf7b7a97041b12a047a40106cf44f6b9cd2e8be20d77841119`.
- Só `professor.html`, em dois blocos novos; fora dos blocos entram só as marcas deles (conferido).
  - **`ap-workout-series-loads`**, logo depois do script das técnicas e antes do publicador da área do aluno (que guarda a função ao carregar): carga com "/" e o número exato de séries ("20/22/24" em 3) vira uma carga por série, na tabela e no app do aluno. É a mesma convenção das repetições "12/10/8". Qualquer outro texto continua igual para todas as séries.
  - **`ap-workout-load-update`**, no fim da página: a ficha recebe as cargas do treino completo mais recente de cada exercício comum. Isso acontece ao finalizar o treino no app do professor e ao abrir a ficha do aluno. Ao abrir, entram os treinos do professor deste aparelho e os do aluno, lidos pelo `APWorkoutSync` da tela de evolução no máximo a cada 10 min por aluno; sem internet, usa os já recebidos.
  - Carga igual em todas as séries vira um número (mantém o "kg" se a ficha tinha). Carga diferente vira "a/b/c". Uma gravação só, com Histórico e aviso.
- Proteções:
  - só exercício comum (técnica, bi-set e cardio não mudam);
  - só treino com todas as séries da ficha e carga numérica em todas;
  - carga escrita em texto ("Peso corporal") não vira número;
  - dia com treino em andamento não muda;
  - mudar a carga à mão no editor grava `loadsUpdatedAt`/`loadsSource:'manual'`, e treino mais antigo não sobrescreve;
  - exercício ainda sem marca: vale treino do professor feito com a ficha igual à de hoje, ou treino do aluno depois desta atualização (marcador do aparelho `agendaWorkoutLoadsSince_v1`);
  - não roda na restauração de backup nem no contexto do aluno.
- Dependências: `workoutTechniqueRoundPrescription`/`workoutTechniquePrescription` (técnicas), `saveWorkoutExecution`, `openWorkoutStudent`, `workoutExerciseFormValue`, `commitWorkoutChange`, `workoutRunning`, `workoutBisetGroups`, o registro `prescribed.load`/`performedSets` do treino e o `APWorkoutSync`/`APloadWorkoutSync` do app principal (leitura). O gerador confere todas no 1.12.306.
- Limites:
  - o app do aluno só recebe as cargas novas quando o app do professor atualiza a ficha. Se o aluno treinar sozinho duas vezes antes de você abrir a ficha dele, a segunda começa com as cargas antigas;
  - exercícios com técnica e bi-set continuam manuais.
- Testes:
  - verificador (modo pr): aprovado (2 blocos novos e as marcas, autorizados);
  - teste do verificador: 45/45;
  - mecanismo real: aprovado;
  - testes oficiais: 18/18;
  - funcionalidades: aprovado (os 2 avisos antigos);
  - conferência antes de assinar: aprovada; raiz: 34 arquivos classificados;
  - Chrome (`equipe/testes/navegador/carga-307/`, dados fictícios, toque de celular): 32/32. Cobre a carga por série (306 × 307) na tabela e na área do aluno; o treino real no app do professor com a ficha atualizada (140; 25/27,5/27,5; 22); a carga em texto e a técnica sem mudança; o Histórico, o aviso e a área do aluno; os treinos do aluno e do professor ao abrir (o mais novo vence; antes da atualização, incompleto ou com outra ficha não valem); a edição manual protegida; a busca a cada 10 min; o dia em andamento; as pausas; e o 1.12.306 sem nada disso;
  - os testes do 1.12.305 (20/20) e do 1.12.306 (30/30) também passam com a página do 1.12.307;
  - sem teste em aparelho.
- Instalar: depois de assinado, importar na Central (inclui tudo do 1.12.306). Reverter: Central → Restaurar versão anterior. As fichas já atualizadas continuam com as cargas novas; "a/b/c" volta a aparecer como texto em todas as séries.

**23/11, 9h (Claude): 1.12.306/412 — arquivar sozinho quem não paga (PR, proposto); 1.12.305 assinado.**
- **1.12.305 assinado:** o Tiago respondeu "Pode juntar" (~07:30). PR #45 juntado pelo Claude depois do CI verde, merge `301cb37`.
  - Execução 45166321377: "Conferir regressão antes de assinar" e "Assinar e verificar com a chave oficial" ok; artefato 14813604551; pré-lançamento `conteudo-45166321377-1`.
  - Arquivo assinado com SHA-256 `398902bc…`; sem a assinatura, idêntico ao proposto. O "latest" continua `android-1.210-…`.
  - Link mandado ao Tiago às 07:36. Instalação ainda não confirmada: o canônico continua 1.12.304.
  - **Referência agora 1.12.305/411; próxima versão livre 1.12.306/412** (CLAUDE.md atualizado).
- **Pedido do 1.12.306:** Tiago, 07:13: "cada pessoa [que] não paga a mensalidade tem que ser arquivada automaticamente; o lembrete de pagamento tem que ser mandado ainda". Às ~07:30 escolheu "Automático com tolerância" e "5 dias".
- Antes não existia arquivamento automático do aluno: só "Arquivar por atraso" (Financeiro) e Arquivar (perfil).
- Gerador `tools/gerar-arquivar-sem-pagamento-1.12.306.cjs`, a partir do 1.12.305. SHA-256 `e9c603aef95c53349efe402c13549c40e3ad4f1b5548c87e1ae5b5ee9082845e`.
- Só `professor.html`, em dois blocos novos antes de `</body>`: `ap-finance-auto-archive-css` e `ap-finance-auto-archive`. Fora dos blocos entram só as marcas deles (conferido).
- Como funciona:
  - **Regra:** 6 s depois de abrir o app e de voltar para ele, quem tem financeiro ativo e mensalidade vencida há 5 dias ou mais é arquivado (venceu dia 10 → arquivado a partir do dia 15). É o Arquivar de sempre (`archived:true`, `archiveReason:'payment-auto'`), numa gravação só e com registro no Histórico.
  - **Efeitos:** o aluno sai da agenda e o despertador das aulas dele para (1.12.305). Os treinos são bloqueados no app do aluno pelo mesmo envio do Arquivar manual. A cobrança continua: ele fica no Financeiro e o lembrete de cobrança não muda.
  - **Aviso e Desfazer:** uma janela (página inteira no celular, como as outras) lista quem foi arquivado, com Desfazer por aluno.
  - **Sem rearquivar:** Desfazer e o Reativar de sempre gravam `reactivatedAt`. Com isso o aluno fica ativo até o vencimento mudar, ou seja, até o pagamento ser registrado.
  - **Primeira vez neste aparelho** (marcador `agendaAutoArchive_v1` no localStorage): quem já tinha 5 dias ou mais de atraso não é arquivado sozinho. A janela mostra a lista com "Arquivar estes N alunos"; "Agora não", Voltar ou × fecham sem arquivar e não perguntam de novo.
  - **Pausas:** não roda com o app em segundo plano, durante a restauração de backup, com backup restaurado ainda não reunido com a conta, nem no contexto do aluno.
- Dependências: `refreshAgendaState` (embrulhado), `daysUntil`, `validWorkoutDate`, `commitWorkoutChange`, `syncNativeAlarms`, `openDialog`/`closeDialog`, `setFinanceView`, `hesc`, e o publicador `data-ap-student-area` (embrulha `renderAll`) para o bloqueio no Firebase. O gerador confere todas no 1.12.305.
- Riscos e limites:
  - Com dois aparelhos, um pagamento registrado no outro só chega pela sincronização da conta. Os 6 s de espera reduzem o risco, mas não o eliminam; a janela com Desfazer é a rede de segurança.
  - Lembrete de cobrança: o app avisa antes e no dia do vencimento. Não há lembrete repetido depois do vencimento, nem antes nem agora.
  - Não há chave para desligar no app; para desligar, é uma atualização.
- Testes:
  - verificador (modo pr): aprovado (2 blocos novos e as marcas fora dos blocos, autorizados);
  - teste do verificador: 45/45;
  - mecanismo real: aprovado;
  - testes oficiais: 18/18;
  - funcionalidades: aprovado (os 2 avisos antigos de "guardar a agenda no telefone");
  - conferência antes de assinar: aprovada; raiz: 33 arquivos classificados;
  - Chrome (`equipe/testes/navegador/arquivar-306/`, dados fictícios, toque de celular): 30/30. Cobre o 1º dia com a lista de atrasados e "Arquivar estes 2 alunos"; Voltar = não arquivar; no dia seguinte, quem completa 5 dias é arquivado sem toque, com o despertador sem a aula dele, a cobrança mantida e a área do aluno com `enabled:false`; Desfazer sem rearquivar; pagamento registrado; as pausas; voltar para o app; o aviso como página inteira, nos modos escuro e claro; e o 1.12.305 sem nada disso.
  - Sem teste em aparelho.
- Instalar: depois de assinado, importar na Central (inclui tudo do 1.12.305). Reverter: Central → Restaurar versão anterior. O que já foi arquivado continua arquivado; reative em Alunos → Arquivados.

**23/11, 8h (Claude): 1.12.305/411 — aluno arquivado sai da agenda (PR, proposto).**
- Pedido (Tiago, 07:06, com fotos): uma aluna arquivada continuava na Semana (segunda 17:55). "Quando eu arquivo, ele deixa de ser aluno."
- Causa: arquivar (manual ou "Marcar em atraso e arquivar") só marca `student.archived`. As aulas dele, inclusive as fixas, continuavam valendo em tudo que gera as aulas do dia.
- Decisão do Tiago sobre as áreas protegidas (07:13): o despertador e o lembrete das aulas do aluno arquivado param; o lembrete de cobrança continua ("se a pessoa pagar, aí eu desarquivo").
- Gerador `tools/gerar-arquivado-fora-da-agenda-1.12.305.cjs`, a partir do 1.12.304 (referência). SHA-256 `691fbef2510b36ec9b1437c3728429d990378562fc1c32c1fc32a8f93928c536`.
- O que muda (só `professor.html`; nada é apagado):
  - `#fora-dos-blocos`: `occurrences()` (Hoje, Semana, Painel, reposições) e `blockingOccurrencesOnDate()` (Horários livres, conflito) pulam a aula de aluno arquivado, menos a marcada como realizada (histórico).
  - `candidateConflict()` ignora o horário de aluno arquivado, que fica livre para outro aluno.
  - `syncNativeAlarms()` deixa de mandar ao Android as aulas de aluno arquivado. A cobrança (`students`) e os treinos (`workoutStudents`) enviados não mudam.
  - `ap-student-archive`: a mensagem de Arquivar diz que o aluno sai da agenda. Ao reativar, o app avisa se algum horário dele foi ocupado. Arquivar e reativar reenviam os avisos ao Android na hora (antes o despertador só seria atualizado ao abrir Hoje, Semana ou Configurações).
  - Não muda: `isOccurrence()` e o cronômetro da aula, descanso, notificações da tela bloqueada, Firebase, login, financeiro e o app do aluno. `automaticAvailabilityDefaults()` (janela padrão dos horários automáticos) ficou igual de propósito.
- Dependências: `ap-student-archive` (bloco do arquivar) e funções da agenda fora dos blocos; o lado Android (`AlarmScheduler.synchronize`) cancela os planos das aulas que saem da lista e mantém os cronômetros em andamento (conferido no código do APK 1.210, sem mudança nele).
- Testes:
  - verificador (modo pr): aprovado;
  - teste do verificador: 45/45;
  - mecanismo real: 210 verificações;
  - testes oficiais: 18/18;
  - funcionalidades: aprovado (2 avisos antigos de "guardar a agenda no telefone", que existe: seção 4.2 desatualizada, nada a ver com esta mudança);
  - conferência antes de assinar: aprovada; raiz: 32 arquivos classificados;
  - Chrome (`equipe/testes/navegador/arquivado-305/`, dados fictícios): 20/20. No 1.12.304 o defeito aparece; no 1.12.305 a aluna arquivada some de Hoje, Semana, Painel e Horários livres, a aula realizada fica no histórico, nada é apagado, o despertador dela sai e a cobrança fica, e reativar traz tudo de volta.
  - Sem teste em aparelho.
- Fora deste pacote: **arquivar automaticamente quem não paga não existe hoje** (só o botão manual "Marcar em atraso e arquivar" do Financeiro). Ficou para o Tiago decidir se quer e com qual regra.
- Instalar: depois de assinado, importar na Central (inclui tudo do 1.12.304). Reverter: Central → Restaurar versão anterior.

**22/11, 15h50 (Claude): Raposinha retirada da raiz (pedido do Tiago, 15:49) + 1.12.304 publicado para os alunos.**
- O Tiago publicou o 1.12.304 para os alunos manualmente ("Já foi publicado… eu publiquei manualmente", 15:47, sem print).
- `AgendaPersonal-Pets-Raposinha.agenda.json` saiu da raiz e foi movida, byte a byte (SHA-256 `84b0ede8…`), para `equipe/testes/regressao/casos/`.
  - Motivo: o arquivo não é só a Raposinha. Ele troca os 4 blocos dos mascotes (`ap-student-mascot-model`, `-art`, `ap-mascot-homes`, `ap-mascot-home-assets`) por cópias antigas, com o Galo e as 5 cores dele.
  - Hoje o app recusa a correção inteira por conflito em `ap-student-mascot-model`.
  - Fora da raiz ela não é assinada (o fluxo só lê `*.agenda.json` da raiz) e continua servindo de caso de conflito nos testes.
- Ferramentas: `arquivos-da-main.cjs` também procura em `casos/`; o relatório anota a retirada; `conferir-raiz.cjs` conta os arquivos que estão de fato na raiz (31). O manifesto não mudou (SHA-256 `977f9906…`).
- Testes: teste do verificador 44/44 (a Raposinha continua reprovada por CONFLITO); mecanismo real 211 verificações; funcionalidades aprovado; INVENTARIO confere.
- Nada mudou no app nem nos mascotes. Reverter: mover o arquivo de volta para a raiz.

**22/11, 15h30 (Claude): 1.12.304 instalado — canônico passa a 1.12.304.** O Tiago confirmou "Deu certo" às 15:30, depois do link do 1.12.304 assinado (execução 45046266345, artefato 14762824563, pré-lançamento `conteudo-45046266345-1`, SHA-256 do assinado `30384d8f…`), sem print. Os 1.12.302 e 1.12.303 não foram instalados separadamente (o 1.12.304 inclui os dois). Publicação para os alunos: não confirmada (o aluno da foto das 12:41 estava na 1.12.300). Achado para depois: em Mais, "Sons e alertas" e "Configurações" agora abrem a mesma tela (despertador e sons).

**22/11, 13h (Claude): 1.12.304/410 — ícones do Perfil do aluno (PR); 1.12.303 assinado.**
- **1.12.303 assinado:** PR #41 juntado pelo Claude a pedido do Tiago ("pode juntar as duas atualizações numa só", 12:45), merge `20e9af1`. Execução 45045674146, artefato 14763437112, pré-lançamento `conteudo-45045674146-1`, arquivo assinado com SHA-256 `11d169aa…`. O "latest" continua `android-1.210-…`. **Referência agora 1.12.303/409; próxima versão livre 1.12.304/410.** O Tiago vai instalar direto o 1.12.304, que inclui o 303 e o 302; o canônico continua 1.12.301.
- **1.12.304** (foto do Tiago, 12:41: Perfil do aluno com itens sem ícone). Gerador `tools/gerar-icones-perfil-aluno-1.12.304.cjs`, a partir do 1.12.303. SHA-256 `6bc7982e6e4b8daf4e32345d6cc287edf7ed9dbcbda81eb30ad59a21ea2cd1ef`.
  - Causa: "Sons do treino", "Pet" e "Atualizações" tinham um `<svg>` solto num `<span>` sem tamanho; na linha flex do menu ele encolhia a 0×0.
  - Correção: os três passam a `data-profile-icon` (`sound`, `pet` e `update`), com desenhos novos no `profileSymbol`, contorno e traço 2 como os outros. Ficam com 27×27 e a cor do tema, também no modo claro.
  - Só o `index.html` muda, fora dos blocos. Autorização em `alteracoes-autorizadas/1.12.304.json`.
  - Na foto, o aluno ainda vê "Nova versão 1.12.300 disponível": para os alunos, a última versão publicada é a 1.12.300.
- Testes:
  - verificador (modo pr): aprovado;
  - teste do verificador: 45/45;
  - mecanismo real: 210 verificações;
  - testes oficiais: 18/18;
  - funcionalidades: aprovado;
  - conferência antes de assinar: aprovada;
  - Chrome (`equipe/testes/navegador/icones-perfil-304/`): 7/7 (no 1.12.303 os três ficam 0×0; no 1.12.304, 27×27 na cor do tema, também no modo claro).
  - Sem teste em aparelho.
- Instalar: o Tiago instala só o 1.12.304 (inclui 303 e 302). Reverter: Central → Restaurar versão anterior.

**22/11, 13h (Claude): 1.12.303/409 — Tamanho das letras e Feedback com cartões próprios (PR); 1.12.302 assinado; proteção dos testes corrigida.**
- **1.12.302 assinado:** PR #40 juntado pelo Claude a pedido do Tiago ("pode juntar", 12:04), merge `2d00cb4`. Execução 45041744787: conferência aprovada, "Assinado e conferido", artefato 14761878109, pré-lançamento `conteudo-45041744787-1`, arquivo assinado com SHA-256 `7cc16b50…`. O "latest" continua `android-1.210-…` (primeiro uso real do link direto do #39). Instalação: o Tiago descreveu o cartão em Configurações (12:20), mas **não confirmou**; o canônico continua 1.12.301. **Referência agora 1.12.302/408; próxima versão livre 1.12.303/409.**
- **1.12.303** (pedido do Tiago, 12:20: "tudo fica separado"). Gerador `tools/gerar-cartoes-separados-1.12.303.cjs`, a partir do 1.12.302. SHA-256 `b865827a6bd69c9408067e02622f25124dbdcce9d3c9e767ae3cf00bb46791b4`.
  - Mudanças, só no professor:
    - Mais → Aparência e preferências ganha os cartões "Tamanho das letras" (depois de Painel de cores) e "Feedback" (depois de Configurações), cada um com tela própria.
    - Configurações fica só com despertador e sons.
    - Os controles são os mesmos, com os mesmos ids e as mesmas chaves de gravação; nada precisa ser configurado de novo.
    - Ícones novos `menu-text` e `menu-feedback` nos três desenhos do menu (`ap-more-menu-glyphs`, metal e deep).
  - Blocos: `ap-more-menu-glyphs`, `ap-more-organization`, `ap-feedback-name` e `#fora-dos-blocos` do professor. Autorização em `alteracoes-autorizadas/1.12.303.json`.
  - O Mais pede dois toques, como em todos os cartões: o primeiro destaca, o segundo abre.
- **Proteção dos testes (achado ao mudar a referência para o 1.12.302):**
  - O manifesto e o harness Java só reconheciam uma correção como "evoluída" se OUTRA CORREÇÃO a continuasse. O 1.12.302, um pacote completo autorizado, continuou o `ap-feedback-student`, e os dois complementos de feedback viraram "conflito". Com isso, o bloco **deixava de ser protegido**: uma mudança sem autorização passava. O recibo do Pix já estava "conflito" na `main` pelo mesmo motivo (dois caminhos, 1.12.299 e 1.12.300, e a busca só seguia o primeiro).
  - Agora a linha segue todos os caminhos e aceita as alterações autorizadas dos pacotes já assinados (até a referência). Isso vale em `gerar-manifesto.cjs`, `RegressaoBase.java`/`RegressaoHarness.java` e `mecanismo-real.py`.
  - Resultado: Pix e os dois complementos de feedback ficam "evoluída" e protegidos. A Raposinha continua "conflito".
  - `testar-verificador.cjs`: a trava antiga ("bloco da referência mudou depois do 295 + complementos") virou conferência de que os complementos continuam vivos. O "Feedback online" reimportado passa a ser reprovado por CONFLITO (o app recusa; nada a assinar).
- Testes do 1.12.303:
  - verificador (modo pr): aprovado;
  - teste do verificador: 45/45;
  - mecanismo real: **210** verificações (11 correções acompanhadas; eram 8). Sem candidato, a referência dá 211;
  - testes oficiais: 18/18;
  - funcionalidades: aprovado (2 avisos já conhecidos);
  - conferência antes de assinar: aprovada;
  - Chrome (`equipe/testes/navegador/cartoes-separados-303/`): 11/11 (cartões, ícones, telas, Voltar, gravação, acabamento 3D, escolhas antigas mantidas).
  - Sem teste em aparelho.
- Instalar: juntar o PR → assinatura → link direto → importar na Central. Reverter: Central → Restaurar versão anterior (volta ao 1.12.302).

**22/11, 12h (Claude): 1.12.302/408 — Nome nos feedbacks (PR em rascunho; o pacote vai junto no PR, fluxo novo do #39).**
- Pedido do Tiago (11:31) e aprovação (11:36). Gerador `tools/gerar-nome-feedbacks-1.12.302.cjs`, a partir do 1.12.301 (SHA-256 `daf5e60f…`). Pacote `AgendaPersonal-1.12.302-Nome-Feedbacks-Para-Assinar.agenda.json`, SHA-256 `bb04ce6f59279e02d06dfd02c2c3ace762ca78f1bfaea4d0fa1e11b0036d59e1`.
- O que muda: Configurações ganha "Nome nos feedbacks" (até 40 letras, em `state.trainerProfile.feedbackName`). O rodapé do cartão de feedback vira "<nome> · Acompanhamento de treino." (vazio = Agenda Personal, igual a hoje). O nome vai ao aluno em `area.trainer.feedbackName`, dentro do `payload` que já é enviado, sem mudar regra nem coleção do Firebase. Salvar chama `save()`, que já reenvia as áreas.
- Blocos: `ap-feedback-card` (as duas páginas, texto idêntico), `ap-feedback-student`, `ap-feedback-teacher`, `#fora-dos-blocos` do professor (tela Configurações e `data-ap-student-model`) e dois blocos novos, `ap-feedback-name-css` e `ap-feedback-name`. Autorização: `alteracoes-autorizadas/1.12.302.json`. Classificado na cadeia como proposto. A referência continua 1.12.301 até a assinatura.
- Compatibilidade: aluno com pacote antigo aceita a área nova e ignora o campo (testado com o `assertArea` do 1.12.301). Sem nome, o cartão sai idêntico ao do 1.12.301, pixel a pixel.
- **Brecha corrigida nos testes:** um pacote já classificado na cadeia, mas proposto depois da referência (não assinado), caía no atalho de "reassinatura" e pulava a conferência, no verificador e no mecanismo real. Agora o atalho só vale até a referência. Novo caso em `testar-verificador.cjs`: reprova com o código antigo e passa com o novo.
- Testes: verificador (modo pr) aprovado; teste do verificador 45/45; mecanismo real 169 verificações; testes oficiais 18/18; funcionalidades aprovado (2 avisos: "guardar agenda no telefone" parece restaurada, o que confere com o print do Tiago); conferência antes de assinar aprovada; Chrome (`equipe/testes/navegador/nome-feedbacks-302/`) 25/25. Sem teste em aparelho.
- Instalar: o Tiago junta o PR → a assinatura roda → link direto (pré-lançamento) → importar na Central. Reverter: Central → Restaurar versão anterior (volta ao 1.12.301). O nome salvo fica guardado e é ignorado pelo 1.12.301.

**22/11, 11h (Claude): link direto do arquivo assinado (PR em rascunho, só workflow) + arrumação de PRs e correção deste arquivo.**
- `assinar-atualizacoes-agenda.yml` ganha o job `link-direto` (depois de `assinar`, sem acesso à chave, `contents: write` só nele): cria um **pré-lançamento** `conteudo-<execução>-<tentativa>` com o(s) `…-Assinado.agenda.json` e escreve o link direto no resumo da execução. Assim o Tiago baixa o `.json` no celular sem abrir ZIP. Nada mais muda: verificação antes de assinar, assinatura e artefato continuam iguais.
- Risco tratado: o site (`worker/index.js`, `officialInstaller`) e o app (`AndroidInstaller.java`) leem `releases/latest` e só aceitam tag `android-*`. Pré-lançamento nunca é "latest" (e vai com `--latest=false`); mesmo assim, o job confere o `latest` depois e, se não for `android-*`, apaga o pré-lançamento e falha.
- Testes: `actionlint` sem avisos; simulação do passo com `gh` falso (latest `android-*` → cria e escreve o link; latest outro → apaga e falha; pacote completo e correção por área nas notas com versão e SHA-256). Sem execução real: a primeira assinatura depois do merge é o teste.
- Reverter: remover o job `link-direto` e o `outputs` do job `assinar`; os pré-lançamentos podem ser apagados sem efeito no app.
- Arrumação (21/11, aprovada pelo Tiago): PRs #10–#24 fechados (versões já na cadeia), #4–#8 fechados (mural e modo telefone antigo, nunca integrados), #1 fechado; #28 juntado (`fadb7ac`). PR #32 juntado na `chatgpt/app-web` e site republicado (versão 45; `sw.js` público com cache `agenda-personal-web-shell-v9`, conferido 22/11).
- **Correção das seções 4.2 e 9:** "Guardar a agenda no telefone" **não está perdido**: o Tiago mostrou no app (22/11, 10:56) "Modo telefone ativo · 505 KB… Cópia no telefone: OK". As opções de áudio (4.1) não foram reconferidas no aparelho.

**21/11, 18h40: 1.12.301 instalada (canônico)**, por confirmação do Tiago (18:37), sem print. PR #32 do ChatGPT (barra e recibo do app web) revisado pelo Claude: testes do PR passam (8 + 7 cenários no Chrome); só vale no app web (precisa de `APWebPlatform`), não muda o Android; juntar o PR não publica o site (a publicação do chatgpt.site é feita pelo ChatGPT).

**21/11, 18h20: 1.12.301 subida (`ee472a7`) e assinada (execução 44942130415, artefato 14721852272); PR #36 juntado com a aprovação do Tiago. Referência agora 1.12.301/407; próxima versão livre 1.12.302/408.** A conferência antes de assinar aprovou com aviso (a autorização do 1.12.301 ainda não estava na main; o bloco não é protegido). Instalação ainda não confirmada.

**21/11, 15h40: 1.12.300 validada por relato do Tiago** ("os testes no Android e no iPhone… foi feito, deu certo", 15:38). Sem prints nem detalhe por função; registrado assim em `status-pacotes.json`. APK 1.210 instalado e validado pelo Tiago (13:27: "Ocultar" enquanto carrega, "Fechar" no erro).

**21/11, 14h (Claude): 1.12.301/407 — Publicar para os alunos não vai a 100% no erro (PR em rascunho).** APK 1.210 instalado e validado pelo Tiago (13:27: "Ocultar" enquanto carrega, "Fechar" no erro). Pacote completo a partir do 1.12.300 (o bloco `ap-distribution-controls` não está em nenhuma área do UpdateAreaPatch), mudando só esse bloco: no erro, a barra usa o último progresso real ("Parou em X%" ou "Enviado, sem confirmação"), nunca 100%. Testes: Chrome 300 x 301 (queda em 25%: 100% → "Parou em 25%"), verificador PR/assinatura aprovado com `alteracoes-autorizadas/1.12.301.json`, mecanismo real 169, oficiais 18/18. Gerador `tools/gerar-publicar-erro-1.12.301.cjs`. Para assinar: juntar este PR (a autorização precisa estar na main) e o Tiago sobe o arquivo.

**21/11, 13h15 (Claude): APK 1.210 em PR — botão "Fechar" no fim.** APK 1.209 (PR #33) gerado, publicado (Release `android-1.209-conteudo-1.12.269-44927980408`) e instalado; barra validada no Xiaomi (prints 13:08: sem assinatura → 48% vermelha; 1.12.300 reimportada → 55% "já está instalado"). Pedido do Tiago (13:10): no fim o botão diz "Ocultar" e devia dizer "Fechar". 1.210: "Ocultar" enquanto a importação continua, "Fechar" quando concluiu ou deu erro; e a linha "Etapa N de 4" deixa de ficar vazia no erro. Só `UpdateProgress` + teste + versão.

**21/11, 13h: 1.12.300 registrada como INSTALADA (canônico).** Evidência: print "Versão instalada: 1.12.300" (11:27) e confirmação do Tiago ("Sim", 13:03); publicada para Android/iPhone/navegador pelo app (prints 11:25–11:26). Funções novas da 300 ainda não validadas no aparelho. Com isso, reassinar 1.12.294 ou 1.12.295 passa a ser reprovado (volta). PR #33 (APK 1.209, textos claros) juntado (`8ccd826`); APK 1.209 ainda não gerado.

**21/11, 12h (Claude): APK 1.208 publicado e instalado; barra validada no Xiaomi; correção de cor em 1.209 (PR em rascunho).** O Tiago rodou "Gerar e publicar APK" (execução 44921837164, Release `android-1.208-conteudo-1.12.269-44921837164`) e instalou. Teste no aparelho com um arquivo sem assinatura (21/11 12:13): a barra parou em 48% em "Conferindo a assinatura", vermelha, "Nada foi instalado" e o motivo certo. Defeito visto no print: os textos da janela herdavam a cor escura do tema e quase não apareciam (e "Etapa 2 de 4" sumiu). Correção no **Android 1.209**: cores claras explícitas nos textos (`UpdateProgress`), teste com a verificação das cores; nada mais muda. PR #31 (ChatGPT, outra barra também numerada 1.208) fechado sem merge por decisão do Tiago.

**21/11, manhã (Claude): barra de progresso na importação do APK — PR em rascunho, APK NÃO gerado.** ZIP oficial atualizado para **Android 1.208** (conteúdo embutido continua 1.12.269): classe nova `UpdateProgress` (janela com barra: leitura 0–40% pelos bytes, conferência 42–60%, instalação 70–90%, 100% só quando a nova versão abre e confirma; erro ou cancelamento para onde estava, em vermelho, "Nada foi instalado"; "Ocultar" fecha só a janela) chamada pelo `UpdateManager` (importUri, revisão, confirmação, snapshotAndApply, pageReady, recuperações). Nada da validação, assinatura ou instalação mudou. Teste novo `tests/verify_update_progress.py` (48 verificações; reprovou duas quebras de propósito) + suíte nativa inteira do ZIP aprovada; workflow novo `compilar-apk-teste.yml` compila com o SDK real em PR, sem chave e sem publicar. Para virar APK: o Tiago aprova, junta o PR e roda "Gerar e publicar APK Agenda Personal" (esse fluxo publica). Detalhes: `equipe/relatorios/2026-11-21-claude-barra-importacao-apk.md`.

**Atualização de 20/11, 21h (Claude), `main` em `39c35e1`:** o Tiago subiu o **1.12.299/405** (`0f06f40`, assinado 44839477648) e o **1.12.300/406** (`39c35e1`, assinado 44849098710, artefato 14684233109), os dois gerados pelo Claude (PR #28) e idênticos byte a byte. **Referência agora: 1.12.300/406; próxima versão livre 1.12.301/407.** Instalação não confirmada (canônico instalado segue 1.12.294). Os testes passam a seguir a referência do manifesto (teste do teste e Java não fixam mais versões); Java: 170 verificações com o 1.12.300 como referência.

**Atualização de 20/11 à noite (Claude, depois da avaliação do ChatGPT), `main` em `9a86cc9`:**
- Dois arquivos novos na main, **não gerados pelo Claude**: a correção por área **"Feedback online e compartilhamento"** (`b7aa787`, SHA-256 `2bd0403e…c9a6`, assinada 44794359438; muda `ap-feedback-sync` e `ap-feedback-student` sobre o "Feedback somente no topo") e o pacote completo **1.12.298 / 404 "Feedback consolidado"** (`9a86cc9`, SHA-256 `602b204b…7973`, assinado 44797870274), com páginas idênticas a 295 + os dois complementos.
- **Referência agora: 1.12.298 / 404. Próxima versão livre para pacote completo: 1.12.299 / 405.** O "Feedback somente no topo" reimportado sobre a referência dá conflito (já continuado), o que é correto. Canônico instalado continua 1.12.294 (a foto com 1.12.297 é indício, não confirmação de instalação).
- **Erro do executor dos testes oficiais (achado do ChatGPT, confirmado):** 10 dos 18 testes liam `web/native-release.agenda.json` (1.12.269) e não o pacote; os "18/18" anteriores valiam só para 8 testes. Corrigido (`c4e233f`): 18/18 reais no 298 e na referência; o mutante do limite de histórico (200→201) agora reprova.
- **Achados de conteúdo ainda não corrigidos (precisam de 1.12.299+ aprovado pelo Tiago):** (a) IMC na avaliação ignora a idade (`weightReferenceStatus` usa só 18,5/25; idoso 67 kg/1,60 m = 26,2 aparece acima, pela referência do Ministério da Saúde para ≥60 anos, 22–27, é adequado); (b) "Recebido" do financeiro soma todos os pagamentos do mês sem juntar os do mesmo aluno e vencimento (deduplica só pelo id): dois registros para o mesmo vencimento somam os dois (fluxo de tela não reproduzido); (c) a importação nativa do Android mostra só texto, sem barra de progresso.

**Conteúdo (pacotes `.agenda.json`), conferido pela API e pelos SHA-256 em 20/11, `main` em `3ab3556`:**
- **Canônico instalado: 1.12.294 / 400** (SHA-256 `2bf38cc5…30e9`; upload `f7ea686`; assinado 44707518866; instalado no aparelho do Tiago, relato com fotos de 20/11 11:38; validado só em parte).
- **1.12.295 / 401** (Feedback pelo ícone do topo, PR #24): upload `7a41338`, assinado 44769018803 (artefato 14646008941). **Não instalado** (sem confirmação).
- **"Feedback somente no topo"** (`AgendaPersonal-Feedback-Somente-No-Topo-Para-Assinar.agenda.json`, correção por área, SHA-256 `17894274…252d`): upload `3ab3556` (20/11 12:34; não foi gerada pelo Claude), assinada 44774714035 (artefato 14648119398). **Depende do 1.12.295** (o app a recusa sobre o 1.12.294). Completa o 295: retira o toque no pet que ainda abria o feedback e o acompanhamento da janela do pet (o 295 do Claude não tinha tirado esse toque). **Não instalada** (sem confirmação).
- **Referência (o que nenhuma atualização nova pode perder): 1.12.295 + "Feedback somente no topo"**, que o app numera **1.12.296 / 402** ao instalar a correção. **Próxima versão livre para pacote completo: 1.12.297 / 403.** Um 1.12.296/402 completo seria recusado (sequência igual à da referência).
- Inventário (passos, funcionalidades, correções, PRs, paridade por área, Raposinha): `equipe/canonico/INVENTARIO.md` (gerado).
- **Correções da main na referência:** 01, 02, 03, Apagar exercício (as duas), Pix sem anexos, Sininho de cadastro, Sons do treino e "Feedback somente no topo" **presentes**; Ficha recolhível 253 **evoluída**; **Raposinha em conflito** (feita sobre o modelo de mascotes do 1.12.255, que ainda citava o Galo; nunca esteve em pacote completo; nada alterado nos mascotes; decisão do Tiago).
- A seção 4.2 abaixo está desatualizada para o conteúdo: "Guardar a agenda no telefone" e `nsActivate` existem no `professor.html` desde o 1.12.273.

**Proteção (no PR #25, ainda não na main):** `CLAUDE.md`; `equipe/canonico/` (referência e canônico, hashes, histórico, funcionalidades, estados, autorizações, conferência da raiz); `equipe/testes/regressao/` (verificador, 40 casos propositais, mecanismo real em Java, `conferir-antes-de-assinar.sh`); CI `verificar-regressao.yml` em todo PR; os **três** fluxos de assinatura de conteúdo rodam a conferência (verificador + mecanismo real) antes de ler a chave. `android-apk.yml` (APK) não é coberto.

**Correções da revisão independente (20/11 12:47):** (1) mudar o bloco de uma correção protegida passa a exigir autorização, qualquer que seja o conteúdo novo — a 03 do 1.12.288 com um comentário é reprovada pelo verificador e pelo mecanismo real, e o mecanismo real roda também antes de assinar; (2) referência inclui o complemento e o protege; envio novo na raiz fora do manifesto reprova o CI; (3) a conferência cobre `assinar-ficha-recolhivel.yml` (o conteúdo dele é reprovado: conflito) e `assinar-descanso-aluno.yml` (passa: já presente; descanso intacto); (4) passos para tornar `regressao` obrigatório em `equipe/canonico/LEIA-ME.md`.

**Limite:** o ruleset "Proteger main" (27377643) só bloqueia apagar a branch e push forçado. **Não há verificação obrigatória** até o Tiago configurar (LEIA-ME). Não testado em Xiaomi nem iPhone/Safari.

---

**Atualizado em:** 13/11/2026, pelo Claude, para revisão do ChatGPT e aprovação do Tiago.
**Fonte:** `main` em `b10f0ddf060d73c367f30f305e881dd6bc423b60`, arquivo `AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip`, extraído numa pasta temporária, sem alterar o original.

Classificação:
- **[V]** verificado no código ou em testes;
- **[A]** aprovado expressamente pelo Tiago;
- **[H]** hipótese ou comportamento ainda não confirmado.

---

## 1. Versão atual na `main`

| Item | Valor | Classe |
|---|---|---|
| Android (`versionName`) | **1.204**. O `versionCode` local é 204; no APK publicado, o CI usa o número da execução. | [V] |
| Conteúdo (`native-release.agenda.json`) | **1.12.268** | [V] |
| Sequência | **374**, com `BASE_VERSION = "1.12.268"` e `BASE_SEQUENCE = 374` em `UpdateManager` | [V] |
| Conferência `tools/check_release.cjs` | "Android 1.204 / conteúdo 1.12.268 / sequência 374" | [V] |
| `tests/run_all.py` | **Passou inteiro** (código de saída 0) em 13/11/2026, nesta extração | [V] |
| Último APK publicado | Release `android-1.204-conteudo-1.12.268-43475026488`, de 13/11 às 17:41 UTC, a partir de `b10f0dd` | [V] (API pública) |
| Instalado no celular do Tiago | 1.204 | [H]. Não confirmado depois da última publicação. |

Quantidade de blocos `ap-*` por tela [V]:
- `index.html`: 122 blocos com id;
- `professor.html`: 133;
- `avaliacoes.html`: 24;
- `cadastro.html`: 14.

---

## 2. Funcionalidades existentes (presentes no código) [V]

A lista vem dos blocos `ap-*` de cada tela. **Estar no código não significa ter sido validado no aparelho.**

- **Professor:**
  - agenda semanal compacta, disponibilidade, conflitos e lista de espera;
  - prioridade de aulas;
  - fichas de treino com correções, instruções, séries anteriores, séries por tempo e cardio;
  - exportar a ficha em TXT; ficha recolhível; atalho de treino ativo;
  - vídeos externos, com aviso de vídeo duplicado;
  - arquivo de alunos; acompanhamento; feedback; progresso do aluno;
  - aparência e tamanho de texto;
  - menu Mais organizado;
  - cartão Armazenamento, cópia nativa e proteção de gravação;
  - relógio (smartwatch).
- **Aluno:**
  - área do aluno, treinos, vídeo embutido e finalização;
  - recuperação de sessão;
  - áudio do treino do aluno;
  - notificações; mensagem do dia; acesso; identidade;
  - avaliações na tela inicial;
  - mensalidade do aluno;
  - pet do aluno e do professor.
- **Financeiro:** modelo de cobrança, carteira, resultados financeiros, recibo e comprovante Pix.
- **Pets:**
  - Capivara, Gato e Lobo;
  - casas, carinho, reações e o pet do professor.
- **Atualizações:**
  - Conferência de atualizações, com áreas e módulos;
  - pacotes `.agenda.json` assinados;
  - importação com revisão e download da versão em uso;
  - proteção de atualização (`ap-update-safety`).
- **Cadastro:** link de cadastro, fotos e capa.
- **Avaliações:** PDF e relatórios, e integração com a agenda.
- **Sons e temporizadores:**
  - compatibilidade do cronômetro (`ap-timer-compatibility`);
  - som do cardio; prévia de sons;
  - faixa flutuante do descanso;
  - ajustes de áudio do treino no modelo antigo (`ap-workout-audio-settings`).

---

## 3. Funcionalidades aprovadas pelo Tiago

As duas colunas são independentes:
- **"Aprovado"** registra que o Tiago aprovou a funcionalidade numa versão anterior [A].
- **"Na 1.204"** registra o que foi conferido **nesta** versão, no código ou em teste automático [V], ou o que ainda não foi conferido [H].

Nenhuma linha está validada **no aparelho** na 1.204; isso continua [H] até o Tiago confirmar.

| Funcionalidade | Aprovado (versão) | Na 1.204, código e testes | Na 1.204, aparelho |
|---|---|---|---|
| Urso (panda) e Galo removidos dos pets. Quem tinha um deles vira gato, com XP, moedas e compras mantidos. | [A] 1.195 | [V] teste `pets_removed` (26 verificações) passou | [H] |
| Conferência de atualizações: Pets só com Gato, Lobo e Capivara | [A] 1.203 | [V] `UpdateAreaPatch.MODULES` só tem gato, lobo e capivara; `update-catalog.js` não tem urso, galo, peixe nem raposa | [H] |
| Mascotes de fundo de Avaliações com a imagem original | [A] 1.193 | [V] teste `size_reductions` confere as dimensões originais | [H] |
| Emblema fixo do app, com a cor do tema e sem upload de logo | [A] 1.18x | [V] teste `app_symbol` (21) passou | [H] |
| Foto do professor só a dele; sem foto, as iniciais | [A] 1.191 | [V] `trainer-photo-initials` e "Remover foto" presentes no `professor.html` (sem teste dedicado) | [H] |
| Histórico limitado a 200 | [A] 1.189 | [V] teste `history_limit` passou | [H] |
| `.agenda.json` sem assinatura só por importação manual, com confirmação | [A] 1.194 | [V] teste `update_import_review` (196) passou | [H] |
| Descanso na tela bloqueada aparecendo | [A] 1.201 ("Vc e top parabéns") | [V] o cartão da 1.204 é o mesmo da 1.201 (`restTitle` em `LessonTimerOverlayService`) | [H] (sem print da 1.204); a piscada continua pendente |

---

## 4. Regressões confirmadas

### 4.1 Áudios do treino (opções de áudio) — perdidos na 1.199 e por isso também na 1.204 [V]
> **Atualização de 22/11/2026: no app atual as opções existem.** Prints do Tiago (11:26): Configurações tem Som do início da pausa, do fim do cardio, do descanso do treino, antes e no fim da aula, cada um com Ouvir, Escolher áudio, Toques do celular ou Usar som padrão e Enviar aos alunos. Não aparece controle de volume. O texto abaixo é o histórico da 1.204.
- **Na 1.197:** existia o bloco `ap-workout-audio-options-ui` em `professor.html`, com escolha de vários áudios e volume (chave `agenda_workout_audio_v1`).
- **Na 1.199** (feita pelo ChatGPT, a partir da 1.197):
  - o bloco foi **removido**;
  - `ap-workout-audio` voltou ao formato da 1.178, e o bloco antigo `ap-workout-audio-settings` voltou;
  - o `beep(volume)` do `index.html` também voltou.
- **Na 1.204**, conferido agora: `ap-workout-audio-options-ui` **não existe**, só o `ap-workout-audio-options-css` sobrou, e `ap-workout-audio-settings` existe.
- A remoção não foi motivada por um erro encontrado. Foi uma tentativa de voltar ao estado da 1.178 para recuperar o descanso na tela bloqueada [V]. Conferido: o módulo de áudio não chama a parte Android do descanso.
- **Pendência confirmada.** **Não será restaurada automaticamente**: só volta por PR próprio, com aprovação do Tiago.
- Até lá, o teste de presença (REGRAS, seção 5.2) registra esse bloco como **ausência conhecida**.

### 4.2 "Guardar a agenda no telefone" — ativação desligada na 1.199 e na 1.204 [V]
> **Atualização de 22/11/2026: resolvido no app atual.** Print do Tiago (10:56): "Modo telefone ativo · 505 KB na agenda. Tudo salvo no arquivo do telefone" e "Cópia no telefone: OK". `verificar_funcionalidades.py` também avisa que a regressão parece restaurada. O texto abaixo é o histórico da 1.204.
- O botão de ativar o armazenamento principal no telefone não aparece mais. O texto "Guardar a agenda no telefone" não existe no `professor.html` da 1.204.
- A **leitura** de quem já ativou continua [V] (`ap-native-store` presente, teste `native_store` passou).
- Não foi aprovado pelo Tiago. Foi uma decisão da 1.199 [H sobre o motivo].
- **Pendência confirmada.** **Não será restaurada automaticamente**: só volta por PR próprio, com aprovação do Tiago. Até lá, o teste de presença registra o controle como **ausência conhecida**.

---

## 5. Descanso na tela bloqueada (Xiaomi do Tiago)

Os resultados no **aparelho real** vêm de prints e vídeos do Tiago. Os do **emulador**, do workflow `simular-descanso.yml` (Android 14 puro).

| Versão | Cartão | Aparelho: aparece bloqueado | Aparelho: conta | Aparelho: pisca | Emulador |
|---|---|---|---|---|---|
| 1.177 | Tempo no título, republicado a cada 1 s | **Sim** (print de 11/11, "Descanso do treino · 0:45") | Sim | Sim ("piscando", nas palavras do Tiago) | — |
| 1.178 (ChatGPT) | Layout próprio (`notification_rest_countdown`) com Chronometer, sem republicar | **Não** | — | Não | — |
| 1.192–1.196 | Igual ao da 1.178. O agendamento passou a aceitar o descanso sem "Alarmes e lembretes". | **Não** (vídeo de 13/11: aparece no topo com o app aberto, some na tela bloqueada) | — | — | — |
| 1.197 | Mesmo layout, em canal novo de importância ALTA (`..._v2`) | Não testado no aparelho | — | — | Aparece [V] |
| 1.198–1.199 (ChatGPT) | Serviço e agendamento iguais aos da 1.178 | Não testado no aparelho [H] | — | — | — |
| 1.200 | Título com o tempo, a cada 1 s (estilo 1.177) + descanso sem "Alarmes e lembretes" | — | — | — | Aparece nos 2 cenários [V] |
| 1.201 | Igual à 1.200 + hora do início ao lado | **Sim** (print às 10:54) | Sim | **Sim** | Aparece [V] |
| 1.202 | Cartão padrão com o cronômetro do sistema (`setUsesChronometer`) | Sim | **Não** (ficou parado) | Não | Aparece [V] |
| 1.203 | Layout da 1.178 de novo | **Não** (print às 11:31) | — | — | — |
| **1.204 (atual)** | Igual à 1.201 | Sim [H, sem novo print] | Sim [H] | Sim [H] | — |

Conclusões:
- **[V]** Nesse Xiaomi, o cartão com layout próprio não aparece na tela bloqueada.
- **[V]** O cartão padrão aparece.
- **[V]** O cronômetro automático do Android não anda na tela bloqueada desse Xiaomi.
- **[H]** Não há, até agora, um jeito comprovado de ter "aparece + conta + não pisca" nesse aparelho.
- Opção ainda não testada [H]: atualizar a cada 5 s e de 1 em 1 nos últimos 10 s.

---

## 6. Assinatura automática de `.agenda.json` [V]

- O workflow `assinar-atualizacoes-agenda.yml` roda **sozinho** em qualquer push na `main` que mexa em `*.agenda.json` **na raiz**. Ele assina com a mesma chave do APK e entrega o pacote como artifact.
- **Ocorrido [V]:** em 13/11 às 17:30 UTC, o envio de `AgendaPersonal-Testar-Enviar-Sons-Treino-para-assinar.agenda.json` gerou a execução `43473421869` ("Assinar atualizações", sucesso).
- **Risco:** um pacote não revisado vira um pacote assinado, que os aparelhos aceitam sem aviso.
- **Proposta de correção:** em `REGRAS.md`. Ainda não foi aplicada.

---

## 7. Privacidade e publicação de dados pessoais

- **[V]** O repositório é **público**, e o workflow "pages build and deployment" publica a `main` como site. Todo arquivo na `main` fica acessível na internet.
- **[V]** Busca feita em 13/11/2026 nos arquivos de texto da `main` (`firebase_<id>`, listas `"students":[{`, e-mails @gmail/@hotmail/@outlook): **nenhum dado de aluno encontrado**. O único resultado foi o nome "AgendaPersonal_Backup", que aparece no código do pacote 1.12.255.
- **[H]** As imagens não foram conferidas uma a uma. São capa, fundo, ícones e prints da simulação feitos com "Aluno Simulação".
- **[V]** Backups reais do Tiago contêm nomes, fotos e dados de alunos. **Nunca** podem ir para o repositório.

---

## 8. O que ainda precisa de validação

| Área | O que validar | Testes automáticos hoje [V] | Classe |
|---|---|---|---|
| Professor | Fichas (correções, séries, cardio, exportar TXT, recolher), agenda e lista de espera, acompanhamento e feedback | `agenda`, `availability`, `reps_by_series`, `drag_reorder`, `panel_link`, `pdf_roundtrip` | [H] no aparelho |
| Aluno | Iniciar e finalizar treino, descanso automático do aluno (`startStudentRest`), áudios do aluno, notificações, mensalidade | nenhum específico | [H] |
| Cronômetros e alarmes | Descanso do professor, alarme do fim do descanso, aula, faixa flutuante, permissão "Alarmes e lembretes" | só `simular-descanso.yml` (emulador, 2 cenários) | [H] no aparelho |
| Financeiro | Mensalidades, carteira, resultados, Pix e comprovantes | `finance` | [H] no aparelho |
| Pets | Capivara, Gato e Lobo em todas as fases, poses e pelagens; pet do professor; migração do urso e do galo para gato | `pets_removed` (26) | [H] no aparelho |
| Atualizações | Importar assinado e sem assinatura, download pelo servidor, base nova (`baseSeen374`), Conferência | `update_*` (menu, downloads, signatures, memory, import_review), `native_updates`, `recovery_updates`, `update_center` | [V] em teste; [H] no aparelho |
| Armazenamento | Cópia nativa, medidor, quem já ativou "Guardar no telefone" | `native_store`, `native_mirror`, `storage_meter`, `save_guard` | [H] no aparelho |
| Backup | Restaurar o backup limpo (sem urso e galo) de 13/11 | nenhum | [H] |

---

## 9. Pendências (decisão do Tiago)

1. ~~Voltar ou não as opções de áudio do treino~~ — existem no app atual (22/11, prints do Tiago); só o controle de volume não aparece.
2. ~~Voltar ou não o botão "Guardar a agenda no telefone"~~ — resolvido no app atual (22/11, print do Tiago: modo telefone ativo e cópia no telefone OK).
3. Descanso: aceitar a piscada (1.204) ou testar a atualização a cada 5 s (seção 5).
4. Aprovar ou não as **propostas** de `REGRAS.md`: assinatura manual, simulação sem commit na `main`, teste de presença e proteção da `main`. **Nenhum workflow foi alterado.**
5. Disponibilizar o código descompactado e provar que gera o mesmo app que o ZIP.
6. Permissão de escrita da integração do ChatGPT (HTTP 403 em 13/11).

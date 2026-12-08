# Exclusão definitiva do aluno: plano, mapa dos dados e estado (08/12/2026)

Pedido e aprovação do Tiago: 08/12/2026, 11:01 (22 itens). Esta entrega é a **1ª parte**: regras do Firestore, motor
isolado e procedimento administrativo, todos testados. **Nada entra no app ainda** (nenhum pacote gerado, nenhuma tela
alterada), **nada foi publicado no Firebase** e nenhum dado real foi tocado.

## Decisões que seguem os 22 itens
- Arquivar, bloqueio financeiro (devedores) e excluir definitivamente continuam operações separadas. Nada apaga sozinho:
  o aviso de 30 dias de atraso só leva o professor ao botão "Excluir definitivamente" (itens 2–4).
- Plano Spark: tudo roda no app do professor, com o login dele. Sem Cloud Functions, sem agendador (item 1).
- Confirmação: digitar **EXCLUIR** (`confirmationOk`), como no modelo de tela enviado (item 16).

## Mapa dos armazenamentos (conferido no 1.12.359, `main` 5e2486d)
| Onde | O que tem do aluno | Tratamento |
|---|---|---|
| App do professor, `state` (localStorage `DB_KEY`) | cadastro, aulas, status/reposições, cronômetros encerrados, fila de espera, fichas, rascunhos, execuções, anotações, pedidos de feedback, resultados do relógio, preferências de acompanhamento, marcas da Lista de alunos, histórico, pagamentos | `planLocal` apaga tudo o que é só do aluno. Aula com outro aluno (dupla) fica, sem ele. |
| App do professor, avaliações (IndexedDB `records/workspace`) | perfis de avaliação com medidas e fotos, ligados por `agendaStudentId` | apagados. Perfil com o mesmo nome e **sem** ligação não é apagado: vira aviso. |
| Documentos de treino (`trainingDocuments`) | arquivos de ficha | o motor devolve os ids; a integração chama `deleteWorkoutSourceDocument` (como hoje). |
| Diário local da sincronização (IndexedDB `sync/journal`) | antes/depois de uma sincronização em andamento | é temporário (apagado ao confirmar). A exclusão exige não haver sincronização pendente. |
| Firestore `usuarios/{uid}` + `treinos`, `sessoes`, `feedback`, `foto`, `evolucao` | cadastro, foto de cadastro e de perfil, treino atual, histórico, feedbacks, evolução | cascata `runRemote`, filhos primeiro, principal por último. |
| Firestore `professor/{T}/revisoes/{rev}` | cópia da conta (atual e anterior) | `purgeRevisions`: revisões soltas são apagadas; atual/anterior somem com duas sincronizações. Conferido pelo texto. |
| Firebase Authentication | login (e-mail) | `firebase/admin/apagar-conta-aluno.cjs`, à mão no Cloud Shell, só depois da exclusão concluída. |
| Aparelho do aluno (cache do site/app) | treinos, feedbacks, foto | `studentCheck` limpa ao reconectar e abrir o app, lendo `exclusoes/{uid}`. |
| R2 do ChatGPT Sites (legado) | dados antigos de treinos, feedbacks e fotos (antes de 02/12) | **sem acesso daqui** (o Worker e o bucket não estão em nenhum repositório). Ver Pendências. |
| Recursos compartilhados | exercícios, catálogo, favoritos, áudios do professor | **não são tocados** (item 7). |
| Financeiro | pagamentos pagos, comprovantes, `financeReceiptLedger` | ficam, marcados `studentDeleted` com o nome do pagador (item 6). Cobranças em aberto saem. |

## Firestore (`firebase/firestore.rules`)
- `exclusoes/{uid}`: marcador com só uid, professor, id interno da agenda, etapa e horários. Professor cria; o próprio
  aluno lê o seu (para limpar o aparelho); nunca é apagado.
- Com etapa `iniciada`: o professor marca `usuarios/{uid}` com `excluindo: true, ativo: false` (o aluno perde todo o
  acesso na hora, mesmo logado: item 14); nenhuma gravação nova do aluno nem da sincronização do professor passa (item 9);
  só o professor apaga os filhos, inclusive órfãos (item 10); o principal só sai travado; ninguém recria o cadastro.
- `concluida` só quando `usuarios/{uid}` já não existe. Depois, o aluno pode se cadastrar de novo, sempre como pendente
  (item 15).
- **Mudança de comportamento:** apagar `usuarios/{uid}` direto (sem marcador) passa a ser negado. O app não faz isso hoje
  (`deleteDoc` não aparece em nenhuma página); o teste antigo foi ajustado.

## Retomada e verificação (itens 10 e 17)
`runRemote` salva o passo (`marcador → trava → filhos → principal → concluir → verificar → copias → feito`) fora da chave
da agenda. Fechou o app ou caiu a internet: recomeça do passo salvo; cada passo pode ser repetido. "Excluído" só aparece
com o passo `feito`, depois de conferir que nada sobrou no Firebase nem nas cópias da conta.

## Contra recriação (item 11)
Lista local de excluídos (`addTombstone`), guardada fora da agenda, mais o marcador remoto. `filterIncoming` deve rodar
em toda entrada de dados (restaurar backup, cópia da conta, importação). O mesmo login só volta depois de o professor
aprovar um cadastro novo (`markReapproved`); o id antigo nunca volta.

## Testes desta parte
- `node --test equipe/seguranca/testes/exclusao-aluno-motor.test.cjs`: 12 testes, motor e procedimento administrativo,
  com queda de internet em **cada** operação, concorrência, restauração de backup, isolamento, sobra no Firebase.
  Sabotagens conferidas (tirar a trava, os filhos fixos, a verificação, o filtro de backup, manter cobrança em aberto,
  apagar pagamento pago, limpar o aparelho toda vez): todas reprovam.
- `npm test --prefix firebase/security`: emulador oficial com as regras novas (`exclusao-aluno.test.cjs`, 8 testes) e as
  antigas. Roda no CI `verificar-seguranca.yml` (aqui o download do emulador é bloqueado pela rede).

## Pendências (próximas partes)
1. **Integração no app** (pacote completo novo a partir da referência): tela "Excluir definitivamente" (separada de
   Arquivar), uso do motor no professor.html, avaliacoes.html e no site do aluno, filtro em restaurar/sincronizar, aviso
   de 30 dias nos devedores. Teste no Chrome. Exige o "publica" do Tiago.
2. **Publicar as regras** no Firebase de produção: só com autorização específica (item 22).
3. **R2 legado:** sem acesso. Opções: pedir ao ChatGPT, no projeto do Sites, para apagar as chaves do aluno; ou apagar o
   bucket inteiro na etapa 4 (desligar o servidor do ChatGPT), que já está planejada.
4. **Prazo de guarda do financeiro** (item 6): proposta de 5 anos (prazo fiscal usual no Brasil). Não sou contador nem
   advogado: confirmar com o contador. A limpeza depois do prazo também seria manual.
5. Aparelho do aluno que nunca mais abre o app não é limpo (não há como apagar à distância).

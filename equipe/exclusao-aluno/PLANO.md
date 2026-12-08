# Exclusão definitiva do aluno: estado, mapa dos dados e pendências (08/12/2026)

Pedido do Tiago: 08/12/2026 10:45 (exclusão incompleta), aprovação com 22 itens às 11:01, integração no app com 15
correções da revisão independente às 11:19, e mais 19 ajustes da segunda revisão às 12:04. PR #208 em **rascunho**. Nada mesclado, assinado ou publicado; regras **não**
publicadas no Firebase; nenhum dado real tocado.

## O que existe agora
- **Pacote 1.12.360 / 466** (`tools/gerar-360.cjs`, a partir do 1.12.359 assinado), só proposto.
  - `professor.html`: "Excluir aluno" (cartão do aluno e cartão de quem está em atraso no Financeiro) abre a janela
    "Excluir aluno definitivamente". Precisa digitar EXCLUIR. Arquivar não muda.
  - `index.html`: limpeza do aparelho do aluno excluído; motor e ponte nas duas páginas.
- **Regras** `firebase/firestore.rules` (só no repositório).
- **Procedimento administrativo** `firebase/admin/apagar-conta-aluno.cjs` (login no Authentication, Cloud Shell, Spark).

## Ordem da exclusão (e por quê)
1. **Início atômico:** marcador `exclusoes/{uid}` + trava do cadastro (`excluindo`, `ativo:false`, `exclusaoGeracao`) no
   mesmo lote; as regras exigem os dois juntos (`getAfter`). A partir daí o aluno não lê nem grava nada, mesmo logado.
   Se falhar (sem internet, regras não publicadas), **nada é apagado** e não fica pendência.
2. Este aparelho: agenda, avaliações e fotos, documentos de treino. Pagamentos pagos e comprovantes ficam, marcados.
3. Firebase: filhos (`sessoes`, `feedback`, `treinos`, `foto`, `evolucao`), depois o cadastro (só com a mesma geração).
4. **Conferência antes de concluir:** com o marcador ainda "iniciada" (as regras deixam listar e ler), confere que nada
   sobrou; depois a cópia da conta, lida como JSON (estrutural, não por texto): pagamento marcado é legítimo, qualquer
   dado operacional do aluno reprova. A revisão anterior suja é apagada; a atual pede uma sincronização nova.
5. Só então o marcador vira "concluída" e o app diz "Exclusão concluída e conferida".
Queda de internet ou app fechado em qualquer ponto: o andamento fica salvo fora da agenda e continua sozinho.
- **Resposta perdida no início:** se não houve resposta do servidor, a pendência NÃO é apagada (o servidor pode ter
  gravado). Só some quando o servidor recusa (há resposta).
- **Adoção:** exclusão "iniciada" no servidor sem registro neste aparelho (aparelho trocado, armazenamento apagado) é
  continuada com a geração do servidor; um segundo aparelho também continua a mesma, em vez de travar.
- **Lote preso à geração:** cada lote de exclusão leva um "toque" no marcador com a pré-condição "versão igual à lida".
  Se o marcador mudar entre a leitura e a gravação, o servidor recusa o lote inteiro. (Transação foi testada e travou no
  emulador; a pré-condição dá a mesma garantia.)
- **Documentos de treino:** apagados e conferidos um a um; os que falharem seguram a conclusão e são tentados de novo.

## Contra recriação e aparelhos desatualizados
- Geração da exclusão: andamento antigo nunca apaga um cadastro novo do mesmo login (vira "obsoleto").
- Regras: o professor nunca recria um aluno excluído; treino e evolução com QUALQUER id antigo da agenda são recusados
  (o marcador guarda `historicoIds`, todos os ids excluídos daquele login, também entre exclusões sucessivas).
- Contador `professor/{T}/controle/exclusoes`: sobe 1 no lote que inicia cada exclusão; o ponteiro da cópia da conta só
  é aceito com `exclusoesN` = contador atual. App antigo (sem o campo) e sincronização montada antes de uma exclusão são
  recusados; a ponte apaga a revisão recusada e o app sincroniza de novo com a lista nova.
- Ponte: filtra excluídos ao enviar e ao receber a cópia da conta. App: filtra ao abrir, ao restaurar backup e a cada 2 min.
- Cadastro novo do mesmo login entra pendente e precisa da aprovação do professor.

## Mapa dos armazenamentos
| Onde | Tratamento |
|---|---|
| Agenda do professor (`agendaPersonalTL_v1`, espelho nativo) | apagado pelo motor (aulas compartilhadas ficam sem o aluno) |
| Avaliações (IndexedDB `tiago-lima-avaliacoes-v1/records/workspace` e cópia antiga) | perfis ligados ao aluno apagados; mesmo nome sem ligação: só aviso |
| Documentos de treino (`agendaPersonalWorkoutDocs_v1`) | apagados pelo app |
| Diário local da sincronização | temporário; não é cópia longa |
| Firestore `usuarios/{uid}` e filhos | cascata com conferência |
| Cópia da conta `professor/{T}/revisoes` | conferida e limpa |
| Authentication | procedimento administrativo, depois de concluída |
| Aparelho do aluno: localStorage do login | apagado ao voltar a ter internet (marcador, ou login já apagado segundo o Firebase), uma vez por exclusão |
| Aparelho do aluno: PDFs de avaliação antigos (IndexedDB `agenda_personal_relatorios_pdf_v1`) | apagados os que nenhum outro login do aparelho cita |
| Aparelho do aluno: som do cardio (`agenda_cardio_sound_v1`) | é do professor, igual para todos: fica |
| Aparelho do aluno: memória da página | a página é recarregada depois da limpeza |
| Financeiro (pagos, comprovantes, `financeReceiptLedger`, comprovantes Pix) | preservado |
| Exercícios, catálogo, áudios | não são tocados |
| **R2 do ChatGPT Sites (legado)** | **não tocado.** Sem acesso daqui; apagar ou desligar só com autorização específica e prova da migração integral |
| **Backups exportados (arquivos)** | continuam onde o Tiago guardou; restaurar um deles não traz o aluno de volta |

## Testes
- Emulador oficial no CI (`Verificar segurança`): 42/42 (execução 48106147704). Inclui o **motor real com o adaptador REST real contra as regras
  reais**: processo completo, internet caindo em cada operação (antes e depois de o servidor gravar), dois aparelhos e o
  aluno ao mesmo tempo, cadastro novo depois da exclusão, resposta perdida logo após o início, exclusão sucessiva do
  mesmo login, e o servidor recusando o lote quando o marcador muda entre leitura e gravação.
- Motor e procedimento do login (unitário): 29/29. Ponte: 24/24.
- Chrome, páginas reais do 1.12.360: 37/37, inclusive resposta perdida na tela real, aparelho novo adotando a exclusão,
  backup antigo restaurado em aparelho novo, aviso de 30 dias, documento de treino apagado e limpeza do aparelho do aluno.
- Os 5 testes obrigatórios do CLAUDE.md: aprovados.

## Reversão (corrigida)
Reinstalar o 1.12.359 e voltar as regras antigas **não recupera nada que já foi excluído**. Só um backup feito antes tem
os dados, e o 1.12.360 filtra alunos excluídos ao restaurar.

## Pendências
1. **Backup antes da exclusão (decisão do Tiago):** a revisão pede backup obrigatório. Um backup com os dados do aluno
   excluído contradiz a exclusão definitiva enquanto existir. Opções: (a) sem backup, só a confirmação EXCLUIR (atual);
   (b) cópia só do aluno, guardada no app por poucos dias e apagada sozinha; (c) backup completo obrigatório.
2. Ordem de implantação: corrigir → testes → aprovar → mesclar → assinar → instalar o 1.12.360 → testar com as regras
   atuais → autorização específica → publicar as regras → validar sincronização, avaliações, treinos e financeiro →
   excluir um aluno fictício → liberar.
3. Procedimento do login: só depois de 30 dias da conclusão (o aparelho do aluno pode precisar do login para limpar).
4. Prazo de guarda do financeiro: proposta de 5 anos, **pendente de validação com o contador**.
5. R2 legado: intocado; nada sem autorização específica e prova da migração integral.
6. Não testado em celular (Android/Xiaomi, iPhone) nem com o Firebase real.
7. Aparelho do aluno que nunca mais abre o app não é limpo.

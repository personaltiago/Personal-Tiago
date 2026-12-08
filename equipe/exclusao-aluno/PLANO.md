# Exclusão definitiva do aluno: estado, mapa dos dados e pendências (08/12/2026)

Pedido do Tiago às 10:45. Aprovação com 22 itens às 11:01. Quatro revisões independentes (11:19, 12:04, 12:50, 13:22).
PR #208 em **rascunho**. Nada mesclado, assinado ou publicado; regras **não** publicadas; nenhum dado real tocado.

> Linguagem deste documento: "testado" quer dizer coberto por um teste automatizado listado abaixo (emulador oficial do
> Firestore, Chrome com as páginas reais, testes de unidade). Nada aqui foi verificado em celular nem no Firebase real.

## Decisão do backup (Tiago, 12:50)
Sem cópia obrigatória dos dados do aluno antes de excluir. No lugar dela, **verificação obrigatória**: agenda
sincronizada e sem conflitos, confirmada no servidor (a revisão atual da conta tem os mesmos alunos, aulas, fichas e
pagamentos deste aparelho); aluno bem identificado (login deste professor, nenhum outro aluno no mesmo login);
simulação da exclusão conferindo, registro por registro (conteúdo, não só quantidade), que pagamentos recebidos,
comprovantes, aulas compartilhadas, recursos compartilhados e tudo o que é dos outros alunos fica igual. Qualquer falha: nada é apagado. A política geral de backups do app fica para um trabalho separado.

## Ordem da exclusão
1. Verificação obrigatória (acima).
2. **Início:** num só lote, marcador `exclusoes/{uid}` (etapa, geração, histórico de ids), trava do cadastro, contador
   `professor/{T}/controle/exclusoes` e registro `professor/{T}/excluidos/{id}`. As regras exigem essas gravações juntas.
   Aluno sem login: só o registro e o contador. Se o servidor recusar, nada é apagado; se a resposta não chegar, a
   pendência fica e é conferida no servidor depois.
3. Este aparelho: a lista de documentos de treino é salva antes; depois agenda, avaliações e documentos (conferidos).
4. Firebase: filhos, depois o cadastro, em lotes presos à versão do marcador (se ele mudar, o servidor recusa o lote).
5. Conferência do Firebase e da cópia da conta (estrutural). Cada revisão leva no documento principal o contador de
   exclusões que o aparelho conhecia (`exclusoesN`). As regras só aceitam o ponteiro com o contador atual, que só cresce:
   revisão com contador menor (ou sem ele) nunca pode virar a atual e é apagada na hora, sem concorrer com nenhuma
   sincronização; revisão incompleta com o contador atual é de quem já conhecia a exclusão (sem dado do aluno) e fica. Sinal público `exclusoesPublicas/{sha256(login)}`.
6. Conclusão do marcador, também presa à versão lida.
Interrupção em qualquer ponto: continua depois, do passo salvo; outro aparelho ou um aparelho novo continua a mesma
exclusão pela geração do servidor.

## Contra a volta de um aluno excluído (cenários testados)
- Restaurar backup antigo, inclusive em aparelho novo sem nada guardado e de aluno que só existia na agenda: o app filtra
  pelos registros do servidor (`excluidos`, marcadores com todos os ids) e pela lista local.
- Sincronização: o ponteiro da cópia da conta só é aceito com o contador vigente; app antigo e sincronização montada
  antes de uma exclusão são recusados; a ponte apaga a revisão recusada. A ponte filtra excluídos ao enviar e receber.
- Regras: o professor não recria um aluno excluído; treino e evolução com ids antigos são recusados; cadastro novo do
  mesmo login entra como pendente.

## Cópia da conta: o que nunca é apagado
- A ponte relê o ponteiro depois de qualquer erro ao gravá-lo: se ele já aponta para a revisão nova (resposta perdida),
  a sincronização conta como feita e nada é apagado; se não deu para conferir, nada é apagado.
- Nem a ponte nem a exclusão apagam a revisão que o ponteiro está usando (relido do servidor na hora de apagar).

## Sinal público (`exclusoesPublicas/{sha256(login)}`)
- Privacidade: o nome é o SHA-256 do login (o login é um código aleatório que não aparece em lugar público); o conteúdo
  é só a data da exclusão mais recente desse login. Qualquer um pode ler um documento se já souber o login; ninguém lista.
- Por geração: a data é atualizada a cada nova exclusão do mesmo login. O aparelho só limpa se essa data for posterior à
  última vez em que o CADASTRO daquele login estava aprovado e ativo neste professor (lido em `usuarios/{uid}`). Renovar
  a sessão não conta: cadastro pendente, bloqueado, em exclusão ou apagado não avança a data. Um sinal antigo não apaga
  os dados de um cadastro novo aprovado depois dele.
- Política de retenção (PROPOSTA, depende de aprovação do Tiago; nada foi implementado para apagar sozinho):
  - Prazo: 12 meses depois da data `em`. Motivo: cobre o aparelho do aluno que fica meses sem abrir; depois disso o
    ganho é pequeno e o documento só confirma que aquele login foi excluído.
  - Conteúdo mínimo: só `em`; nunca nome, id da agenda, geração ou e-mail. O nome do documento é o SHA-256 do login.
  - Como apagar: manualmente pelo professor (as regras permitem `delete` só ao professor), numa revisão periódica; uma
    ferramenta administrativa para listar e apagar os vencidos só será feita com autorização específica.
  - Efeito de apagar: um aparelho que voltar depois disso sem sessão não é limpo pelo sinal (continua limpo pelo
    marcador, se ainda tiver sessão, ou pelo login inexistente).
- Conta só **desativada** no Firebase não é tratada como excluída (pode ser reativada); só "conta inexistente" conta.

## Compatibilidade com as regras atuais (teste `compat-regras-atuais`)
Migração x funcionamento definitivo: a ponte só aceita "leitura de exclusoes negada" como "nenhuma exclusão" enquanto
as regras novas não estão publicadas. Ela sabe que estão quando o servidor deixa ler um marcador (inexistente) em
`exclusoes/` ou quando este aparelho já leu a lista uma vez. Depois disso, falha ao ler os marcadores impede a
sincronização (nada é enviado nem recebido) em vez de seguir sem o filtro.
Contra a cópia das regras da main no 1.12.359 (as regras publicadas no console não foram conferidas daqui):
sincronização da agenda funciona (antes desta rodada quebrava: a ponte lia `exclusoes`, que as regras atuais negam);
exclusão de aluno com login é recusada pelo servidor sem apagar nada; aparelho do aluno não apaga nada; verificação do
login funciona. Limite do emulador: a pré-condição de versão na URL do PATCH é lida como "versão 0", então a troca de
ponteiro com base é recusada lá; a ponte do 1.12.359 (em uso) tem o mesmo resultado, e o teste exige resultado igual.

## Mapa dos armazenamentos
| Onde | Tratamento |
|---|---|
| Agenda do professor | apagado o que é só do aluno; aula com outro aluno fica sem ele |
| Avaliações e fotos (IndexedDB `tiago-lima-avaliacoes-v1`) | perfis ligados ao aluno apagados; mesmo nome sem ligação: só aviso |
| Documentos de treino (`agendaPersonalWorkoutDocs_v1`) | apagados e conferidos; falha segura a conclusão |
| Firestore `usuarios/{uid}` e filhos | lotes presos à versão do marcador, conferência antes de concluir |
| Cópia da conta `professor/{T}/revisoes` | conferida; ponte grava o principal antes das partes |
| Partes órfãs de versões antigas (sem principal) | só listáveis com administrador: `firebase/admin/limpar-revisoes-orfas.cjs`, com o app fechado em todos os aparelhos (`--manutencao`), no máximo 20 por vez, ponteiro protegido e segunda conferência de cada revisão antes de apagar |
| Authentication | `firebase/admin/apagar-conta-aluno.cjs`, à mão, 30 dias depois de concluída |
| Aparelho do aluno: localStorage do login e PDFs sem dono | apagados ao reconectar (marcador, login inexistente ou sinal público); falha ao abrir um armazenamento não marca a limpeza |
| Aparelho do aluno: som do cardio | é do professor: fica |
| Financeiro (pagos, comprovantes) | preservado, marcado com o nome do pagador |
| Exercícios, catálogo, áudios | não são tocados |
| R2 do ChatGPT Sites | **intocado**; nada sem autorização específica e prova da migração integral |

## Testes (08/12/2026, PR #208)
- Emulador oficial no CI (`Verificar segurança`): regras e motor real pela API REST real, inclusive internet caindo em
  cada operação (antes e depois de gravar), resposta perdida, dois aparelhos, exclusões simultâneas de alunos
  diferentes, exclusão sucessiva do mesmo login, lote recusado quando o marcador muda, revisões interrompidas,
  aluno sem login, sinal público.
- Unidade (motor, procedimentos administrativos) e ponte.
- Chrome com as páginas reais do 1.12.360 (58 conferências).
- Contagens da última rodada: emulador e motor/ponte no CI (ver PR #208), motor 27, ponte 30, Chrome 58.
- Os 5 testes obrigatórios do CLAUDE.md.

## Reversão
Reinstalar o 1.12.359 e voltar as regras **não recupera nada que já foi excluído**.

## Pendências e limites conhecidos
1. Ordem de implantação: testes → aprovar → mesclar → assinar → instalar o 1.12.360 → testar com as regras atuais →
   autorização específica → publicar as regras → validar sincronização, avaliações, treinos e financeiro → excluir um
   aluno fictício → liberar.
2. Prazo de guarda do financeiro: proposta de 5 anos, **pendente de validação com o contador**.
3. Política geral de backups (criptografia, retenção, teste de restauração): trabalho separado.
4. Aparelho do aluno que nunca mais abre o app não é limpo; dados do aluno fora do armazenamento do app (fotos que o
   professor mandou por WhatsApp, prints) não são alcançados.
5. Não testado em celular (Android/Xiaomi, iPhone) nem no Firebase real; os procedimentos administrativos só têm a
   lógica testada.

## Revisão pontual (ChatGPT, 08/12/2026)
O ponteiro exige documento de revisão existente, contador vigente no documento e no ponteiro e quantidade de partes coerente. Metadados não podem ser reetiquetados nem apagados enquanto atuais. Testes existentes ampliados com revisão antiga usando contador atual, revisão inexistente/removida, tentativa de alterar contador e divergência de partes. Sem mudança de HTML ou pacote; SHA-256 proposto `0af22ed21b301c8d7cc4e90532c133bc0dbddc133d888651acc3d6fcd8c4491b`. CI desta alteração aprovado (segurança 48129141162, regressão 48129141834, avisos 48129141164). Reversão: reverter commit pontual; não restaura dados. Nenhuma publicação.

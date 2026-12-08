# Exclusão definitiva do aluno: estado, mapa dos dados e pendências (08/12/2026)

Pedido do Tiago às 10:45. Aprovação com 22 itens às 11:01. Três revisões independentes (11:19, 12:04, 12:50).
PR #208 em **rascunho**. Nada mesclado, assinado ou publicado; regras **não** publicadas; nenhum dado real tocado.

> Linguagem deste documento: "testado" quer dizer coberto por um teste automatizado listado abaixo (emulador oficial do
> Firestore, Chrome com as páginas reais, testes de unidade). Nada aqui foi verificado em celular nem no Firebase real.

## Decisão do backup (Tiago, 12:50)
Sem cópia obrigatória dos dados do aluno antes de excluir. No lugar dela, **verificação obrigatória**: agenda
sincronizada e sem conflitos; aluno bem identificado (login deste professor, nenhum outro aluno no mesmo login);
simulação da exclusão conferindo que pagamentos recebidos, comprovantes e os dados de todos os outros alunos ficam
iguais. Qualquer falha: nada é apagado. A política geral de backups do app fica para um trabalho separado.

## Ordem da exclusão
1. Verificação obrigatória (acima).
2. **Início:** num só lote, marcador `exclusoes/{uid}` (etapa, geração, histórico de ids), trava do cadastro, contador
   `professor/{T}/controle/exclusoes` e registro `professor/{T}/excluidos/{id}`. As regras exigem essas gravações juntas.
   Aluno sem login: só o registro e o contador. Se o servidor recusar, nada é apagado; se a resposta não chegar, a
   pendência fica e é conferida no servidor depois.
3. Este aparelho: a lista de documentos de treino é salva antes; depois agenda, avaliações e documentos (conferidos).
4. Firebase: filhos, depois o cadastro, em lotes presos à versão do marcador (se ele mudar, o servidor recusa o lote).
5. Conferência do Firebase e da cópia da conta (estrutural; revisões incompletas paradas há 10 min são apagadas, as
   recentes esperam). Sinal público `exclusoesPublicas/{sha256(login)}`.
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

## Mapa dos armazenamentos
| Onde | Tratamento |
|---|---|
| Agenda do professor | apagado o que é só do aluno; aula com outro aluno fica sem ele |
| Avaliações e fotos (IndexedDB `tiago-lima-avaliacoes-v1`) | perfis ligados ao aluno apagados; mesmo nome sem ligação: só aviso |
| Documentos de treino (`agendaPersonalWorkoutDocs_v1`) | apagados e conferidos; falha segura a conclusão |
| Firestore `usuarios/{uid}` e filhos | lotes presos à versão do marcador, conferência antes de concluir |
| Cópia da conta `professor/{T}/revisoes` | conferida; ponte grava o principal antes das partes |
| Partes órfãs de versões antigas (sem principal) | só listáveis com administrador: `firebase/admin/limpar-revisoes-orfas.cjs` |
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
- Chrome com as páginas reais do 1.12.360 (47 conferências).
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

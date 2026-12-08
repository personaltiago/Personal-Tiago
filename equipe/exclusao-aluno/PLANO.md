# Exclusão definitiva do aluno: estado, mapa dos dados e pendências (08/12/2026)

Pedido do Tiago: 08/12/2026 10:45 (exclusão incompleta), aprovação com 22 itens às 11:01, integração no app com 15
correções da revisão independente às 11:19. PR #208 em **rascunho**. Nada mesclado, assinado ou publicado; regras **não**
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

## Contra recriação e aparelhos desatualizados
- Geração da exclusão: andamento antigo nunca apaga um cadastro novo do mesmo login (vira "obsoleto").
- Regras: o professor nunca recria um aluno excluído; treino e evolução com o id antigo da agenda são recusados; o
  ponteiro da cópia da conta exige `exclusoesV:1` (app antigo não devolve o aluno à conta).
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
| Aparelho do aluno (localStorage do login) | limpo ao voltar a ter internet, uma vez por exclusão |
| Financeiro (pagos, comprovantes, `financeReceiptLedger`, comprovantes Pix) | preservado |
| Exercícios, catálogo, áudios | não são tocados |
| **R2 do ChatGPT Sites (legado)** | **não tocado.** Sem acesso daqui; apagar ou desligar só com autorização específica e prova da migração integral |
| **Backups exportados (arquivos)** | continuam onde o Tiago guardou; restaurar um deles não traz o aluno de volta |

## Testes
- Emulador oficial no CI (`Verificar segurança`): 38/38. Inclui o **motor real com o adaptador REST real contra as regras
  reais**: processo completo, internet caindo em cada operação (antes e depois de o servidor gravar), dois aparelhos e o
  aluno ao mesmo tempo, cadastro novo depois da exclusão.
- Motor (unitário): 25/25, com sabotagens conferidas. Ponte: 23/23. Procedimento administrativo: lógica e projeto.
- Chrome, páginas reais do 1.12.360: 29/29 (`equipe/testes/navegador/exclusao-aluno-360/exclusao-chrome.cjs`).
- Os 5 testes obrigatórios do CLAUDE.md: aprovados.

## Pendências
1. Tiago: aprovar o 1.12.360 → mesclar → assinar → **instalar no aparelho dele** → só depois publicar as regras (com as
   regras antes do app novo, a sincronização da agenda do app antigo para, por causa do `exclusoesV`).
2. Aviso de 30 dias de atraso: não existe no 1.12.359 (o cartão de atraso já tem "Excluir aluno", que agora abre a
   exclusão definitiva). Fica para um pedido próprio, na área do Financeiro.
3. Prazo de guarda do financeiro: proposta de 5 anos, **pendente de validação com o contador**.
4. Política de backups (onde ficam, por quanto tempo, quem acessa): decisão do Tiago.
5. R2 legado: nada feito.
6. Não testado em celular (Android/Xiaomi, iPhone) nem com o Firebase real.

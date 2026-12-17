# Workflows desativados

Arquivos guardados sem alteração, fora de `.github/workflows/` (o GitHub Actions só lê essa pasta, então aqui eles não rodam por nenhum gatilho, nem pelo botão).

| Arquivo | Desativado em | Por quê | Último uso |
|---|---|---|---|
| `assinar-descanso-aluno.yml` | 11/12/2026 (#239; cópia histórica neste PR) | Assina uma correção embutida de 11/11 (descanso do aluno) que hoje conflita com a referência (`index.html ap-student-ui`); a trava de regressão reprova e nada é assinado. O assinador genérico `assinar-atualizacoes-agenda.yml` cobre qualquer pacote novo. Rodava sozinho quando o próprio arquivo mudava, com a chave oficial. | 11/11/2026 (sucesso); 10/12/2026 (reprovado na trava, sem assinar) |
| `assinar-ficha-recolhivel.yml` | Proposta neste PR; efetiva somente após merge | Correção embutida de 11/11 (ficha recolhível do professor) conflita com a referência (`professor.html ap-workout-export`, `ap-workout-export-css`). A funcionalidade está na cadeia (`AgendaPersonal-Professor-Ficha-Recolhivel-253.agenda.json` e pacotes seguintes). | idem |

Nada no app, na Central de atualizações, em outros workflows ou scripts usa esses fluxos ou os artefatos deles (`AgendaPersonal-Descanso-Aluno-Assinado`, `AgendaPersonal-Ficha-Recolhivel-Assinado`). Os recursos de descanso e de ficha recolhível do aplicativo não mudam. A chave de assinatura não muda. A trava de regressão não muda.

## Como reativar (só com autorização do Tiago)
1. Num PR: `git mv equipe/workflows-desativados/<arquivo>.yml .github/workflows/<arquivo>.yml`.
2. Atenção: o gatilho `push` com o próprio caminho faz o fluxo rodar **ao mesclar** esse PR, com a chave oficial. Para não rodar sozinho, tire o bloco `push:` (deixe só `workflow_dispatch:`) no mesmo PR.
3. O conteúdo embutido precisa ser refeito sobre a referência atual, senão a trava reprova (é o comportamento correto).


Atualização 12/12/2026: #239 já retirou o workflow de descanso da pasta ativa. Este PR preserva a cópia histórica fora da pasta ativa e propõe retirar somente o assinador da ficha que permanece ativo. Nenhum arquivo de chave ou segredo é modificado; nenhum assinador é executado para testar este PR.

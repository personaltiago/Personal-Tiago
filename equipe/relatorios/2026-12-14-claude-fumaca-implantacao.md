# Implantação do teste de fumaça de navegador (PR #254) — registro

Registro de 14/12/2026, autorizado pelo Tiago ("Autorizo concluir o PR #254").

## 1. Compatibilidade com a main
- `main` antes da mesclagem: `aedc020727f68c28e6b1b4b68db2ec38b154697d`, ancestral direto do head aprovado do #254 (`6688724a5b0f60a5396fe0bee3536d8fb530293e`). Não houve commit novo na `main` entre a aprovação e a mesclagem; `mergeable_state` = `clean`.
- Checks no head aprovado: `regressao`, `fumaca`, `seguranca` e `avisos`, todos `success` (execuções 49362825397, 49362825224, 49362825305).

## 2. Mesclagem
- PR #254 saiu de rascunho e foi mesclado por squash, preso ao SHA aprovado: `main` → `cb750ab0e38849a45f0eadff2fbb869db7d7e50e`.

## 3. Check obrigatório `fumaca` — ativado pelo Tiago em 15/12/2026
- Regra `Proteger main` (id 27377643) lida e copiada antes de qualquer mudança. Hoje ela tem: bloqueio de exclusão, bloqueio de push forçado, PR obrigatório (0 aprovações, revisão de code owner, métodos merge/squash/rebase) e check obrigatório `regressao` (GitHub Actions, integration_id 15368), sem a política estrita.
- A tentativa de acrescentar `fumaca` (mesmo integration_id, nenhuma outra alteração) foi recusada pelo proxy da sessão (HTTP 403, escrita em regras não permitida). A regra foi relida em seguida e continua **idêntica** (`updated_at` 2026-11-30T11:05:13Z).
- **Ativação:** o Tiago incluiu `fumaca` manualmente pela interface do GitHub. A regra foi alterada em 2026-12-15T01:19:09Z.
- **Conferência independente desta sessão** (regra relida pela API e comparada campo a campo com a cópia de antes):
  - checks obrigatórios: `regressao` e `fumaca`, ambos `integration_id` 15368 (GitHub Actions);
  - nome, alvo, `enforcement: active`, condições (`~DEFAULT_BRANCH`), exceções (nenhuma), regras de exclusão, push forçado e PR, e os demais parâmetros dos checks (política não estrita): **idênticos** aos de antes. Nenhuma proteção existente foi removida ou afrouxada.

## 4. Efeito sobre os PRs abertos (transição)
- O `fumaca` só aparece num PR quando ele recebe um evento depois da mesclagem (push, "Update branch", abertura). Os 17 PRs abertos com destino na `main` até agora não têm o check. Com o check obrigatório, eles mostrarão "Expected — Waiting for status" até o próximo push ou "Update branch", e então o check roda e decide (aprovado, reprovado, dispensado ou infraestrutura). Não é bloqueio permanente; é o mesmo comportamento de qualquer check novo.
- PRs com destino em outra branch (ex.: #231, #232, #270) não são afetados pela regra.

## 5. Como foi ativado (passo manual, para referência)
1. github.com → Personal-Tiago → Settings → Rules → Rulesets → "Proteger main".
2. Em "Require status checks to pass", clique em "Add checks", digite `fumaca` e escolha o que vem de **GitHub Actions**.
3. Confira que `regressao` continua na lista e que nada mais mudou. Clique em "Save changes".

## 6. Validação
Resultado já medido, com o check ainda não obrigatório:
- **#271** (este PR, só documentação, a partir da `main` `cb750ab`): `fumaca` = DISPENSADO (verde), `regressao` = sucesso, `mergeable_state` = `clean`. Execução [49377114252](https://github.com/personaltiago/Personal-Tiago/actions/runs/49377114252).
- **#270** (base: branch do #253, anterior à mesclagem): sem `fumaca`, porque a base não contém o workflow. Esperado; a regra da `main` não se aplica a ele.

Depois de ativar, conferir:
- Este PR é só de documentação: o `fumaca` precisa aparecer como DISPENSADO (verde) e o PR não pode ficar bloqueado por ele.
- O #270 (base: branch do #253) toca `release.json`: o `fumaca` precisa rodar de fato (EXECUTADO E APROVADO).
- Os experimentos #255–#269 já mostraram os quatro estados (ver `2026-12-14-claude-fumaca-estrategia-254.md`).

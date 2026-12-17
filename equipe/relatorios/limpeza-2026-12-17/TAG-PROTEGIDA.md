# Tag dos pacotes históricos: proteção e validação (opção B)

Pedido do Tiago (17/12/2026): preparar a adaptação do manifesto pela opção B, com a exigência de que a tag seja **protegida contra
alteração e exclusão** e de que **seu commit seja validado**. Também pediu: "Ainda não autorizo criar a tag definitiva". Por isso nada
aqui foi executado no GitHub: este documento só diz o que fazer quando houver autorização.

## Desenho

- `equipe/canonico/pacotes-historicos.json` fixa o **commit** (SHA completo de 40 caracteres) e o SHA-256 e o tamanho de cada um dos 83 pacotes.
- `equipe/testes/arquivos-da-main.cjs` busca um pacote que falta **pelo SHA do commit**, com `git fetch --depth 1 origin <commit>`.
  Nunca busca pelo nome da tag. Só aceita o arquivo se o SHA-256 bater com a lista. Assim, mover a tag não troca nenhum conteúdo.
- A tag só serve de **âncora**: mantém o commit no repositório mesmo que o histórico da `main` um dia seja reescrito. Por isso
  ela precisa ser imutável. Uma tag apagada ou movida deixaria de proteger o commit.
- `equipe/canonico/conferir-pacotes-historicos.cjs --conteudo --tag` confere três coisas:
  1. o commit existe;
  2. os 83 arquivos dentro dele têm o SHA-256 da lista;
  3. a tag do GitHub aponta exatamente para esse commit.

  Se a tag existir apontando para outro commit, o resultado é **REPROVADO**.

## Passo a passo (só com autorização do Tiago)

A ordem importa: primeiro a regra, depois a tag. Assim a tag já nasce protegida.

1. **Criar o ruleset de tags.** Em Settings → Rules → Rulesets → New tag ruleset, ou pela API:

   ```
   gh api -X POST repos/personaltiago/Personal-Tiago/rulesets --input - <<'JSON'
   {
     "name": "pacotes-raiz imutável",
     "target": "tag",
     "enforcement": "active",
     "bypass_actors": [],
     "conditions": {"ref_name": {"include": ["refs/tags/pacotes-raiz-*"], "exclude": []}},
     "rules": [{"type": "deletion"}, {"type": "update"}, {"type": "non_fast_forward"}]
   }
   JSON
   ```

   - `deletion`: ninguém apaga a tag.
   - `update`: ninguém a move para outro commit.
   - `bypass_actors: []`: nem administradores passam por cima. Para desfazer, é preciso apagar o ruleset primeiro, e isso fica
     registrado no log de auditoria.
   - **Não** incluir `creation`, senão a própria tag não pode ser criada. Depois de criá-la, dá para acrescentar `creation` e
     impedir outras tags `pacotes-raiz-*`.

2. **Criar a tag no commit fixo** (o `commit` do JSON):

   ```
   gh api -X POST repos/personaltiago/Personal-Tiago/git/refs -f ref=refs/tags/pacotes-raiz-2026-12-17 -f sha=<commit do JSON>
   ```

   Nenhum workflow roda em push de tag: não há `on: push: tags`, `create` nem `release`. Isso foi conferido na PRE-LIMPEZA.

3. **Validar:**

   ```
   node equipe/canonico/conferir-pacotes-historicos.cjs --conteudo --exigir-tag
   gh api repos/personaltiago/Personal-Tiago/rulesets --jq '.[] | select(.target=="tag") | [.name,.enforcement] | @tsv'
   ```

   Os dois precisam dar certo: o primeiro com `RESULTADO: APROVADO`, o segundo mostrando o ruleset `active`. Depois, num PR,
   marcar `"tag_criada": true` no JSON.

4. **Testar a proteção:** tentar mover ou apagar a tag precisa ser recusado pelo GitHub.

   ```
   gh api -X PATCH repos/personaltiago/Personal-Tiago/git/refs/tags/pacotes-raiz-2026-12-17 -f sha=<outro commit> -F force=true
   gh api -X DELETE repos/personaltiago/Personal-Tiago/git/refs/tags/pacotes-raiz-2026-12-17
   ```

   O esperado é um erro do tipo "Repository rule violations".

## O que continua proibido sem nova autorização

Remover os pacotes da raiz (é outro PR), apagar branches, reescrever o histórico e criar a tag.

# Plano de limpeza do repositório — auditoria de 17/12/2026

> **Correção (17/12, depois do merge):** ver `PRE-LIMPEZA.md`. (1) A lista de 16/12 e as "284 branches" deste plano estão superadas: 30 branches daquela lista são origem de pacotes ou evidência. A lista válida é `branches-apagar-revisada.tsv` (280) e as preservadas estão em `branches-preservar.tsv` (46). (2) O clone raso baixa 70 MiB hoje; o ganho de tirar os pacotes da raiz é de disco (~1,66 GB), não de download.

**Só planejamento.** Nada foi apagado: nenhuma branch, pacote, release ou histórico. Cada etapa abaixo só será executada com
autorização específica do Tiago, e uma por vez. Base auditada: `main` 9bee20f (depois do #314).

Tabelas completas nesta pasta:
- `auditoria-branches.tsv`: as 326 branches além da `main`, com categoria, SHA, data, PRs e citação nos documentos.
- `auditoria-pacotes.tsv`: os 99 `.agenda.json` da raiz, com tamanho, SHA-256, último commit, cópia assinada em release e decisão.

## O que não entra em nenhuma etapa

- Releases (140 tags, 5,75 GB). Guardam o APK 1.216, o conteúdo assinado 1.12.381 e as cópias assinadas que servem de
  recuperação. **Não apagar.**
- Reescrever o histórico (`filter-repo`, BFG, force-push na `main`). O ganho seria o histórico de 837 MiB, mas isso
  quebra links, PRs e cópias já baixadas, e não tem volta para quem já clonou. **Não recomendado.**
- `firebase/`, `app-fonte/`, `site-aluno/`, workflows de assinatura, chaves e segredos.

## Etapa 1: branches

### Auditoria

| Categoria | Qtd. | Recuperação se apagada |
| --- | --- | --- |
| A: PR aberto (#216) ou branch desta sessão | 2 | Não apagar. |
| B: commit já contido na `main` | 20 | O commit continua na `main`. Recriar: `git push origin <sha>:refs/heads/<nome>`. |
| C: commit atual é o último de um PR fechado/mesclado | 293 | O GitHub guarda `refs/pull/<n>/head` para sempre: botão "Restore branch" no PR, ou `git push origin <sha>:refs/heads/<nome>`. |
| E: sem PR nenhum | 11 | **Os commits só existem na branch.** Apagar sem cópia perde o conteúdo. |

A lista de 16/12 (`equipe/relatorios/2026-12-16-branches-apagadas.tsv`, 289 branches) foi conferida: todas continuam
existindo, todas estão nas categorias B (17) ou C (272) e **nenhuma é da categoria E**.

**Ajuste recomendado na lista de 16/12:** tirar dela as 5 branches citadas por nome no ESTADO/REGRAS como lugar de evidência,
para os documentos não apontarem para nomes que somem: `chatgpt/app-web` (#29), `chatgpt/publication-503-diagnostic` (#86),
`claude/relatorio-professor-interpretacao` (#202), `claude/sair-chatgpt-etapa1` (#136, de onde as regras foram publicadas em 02/12)
e `claude/seguranca-base` (#72, regras publicadas em 28/11). Os commits continuam salvos pelos PRs, mas manter os nomes custa nada.
Fica: **284 branches** apagáveis com recuperação garantida pelo GitHub.

### Execução proposta (só com autorização)

1. **Cópia completa fora do GitHub, antes de tudo**, no computador do Tiago (não sai de lá):
   `git clone --mirror https://github.com/personaltiago/Personal-Tiago.git` e depois
   `git -C Personal-Tiago.git bundle create ../agenda-todas-as-branches-2026-12-17.bundle --all`.
   Conferir com `git bundle verify`. Esse arquivo recupera qualquer branch, inclusive as 11 sem PR.
2. Reconferir pela API, no dia, que nenhuma branch da lista recebeu commit depois de 17/12 nem virou head de PR aberto.
3. Apagar as 284 em lotes de 50, conferindo a contagem depois de cada lote (o Tiago executa: esta sessão não tem
   permissão de apagar branches).
4. Ligar em Settings → General a opção "Automatically delete head branches".
5. As 11 sem PR: decisão separada, branch a branch, depois da cópia do passo 1. A recomendação é manter por enquanto
   (somam pouco e não atrapalham).

**Reverter:** `git push origin <sha>:refs/heads/<nome>` com o SHA da tabela, ou "Restore branch" no PR.

## Etapa 2: pacotes `.agenda.json` da raiz

### Auditoria

- 99 arquivos, 1,78 GB na pasta principal da `main`.
- **O app instalado não baixa pacotes da raiz.** O instalador baixa o APK das releases
  (`AndroidInstaller.java`) e a atualização de conteúdo é instalada a partir do arquivo assinado da release. O site do aluno
  (`publicar-site-aluno.yml`) também usa o pacote assinado da release. O repositório de distribuição não referencia pacotes.
  Confiança: alta para o código atual; um aparelho com versão antiga não foi testado.
- **O CI depende de 16 pacotes (125 MB)** (coluna `decisao` = `manter (CI)`):
  - a referência 1.12.381: `verificar-regressao.yml` reconstrói a referência a partir do arquivo da raiz;
  - 01/02/03 do catálogo: `mecanismo-real.py`, via `pacote-291.cjs`;
  - 1.12.288, 1.12.294, 1.12.295, Feedback-Online, Feedback-Somente-No-Topo, Ficha-Recolhivel-253, Sininho:
    `testar-verificador.cjs`;
  - 1.12.335: `distribuicao.test.cjs`; 1.12.364: `testar-ajuste-tela.cjs`;
  - Copiar-Treino, Copiar-Ficha-E-Treino e Importacao-Ficha-Treino-Completa: fumaça e `verificar-regressao.yml`.
- **83 candidatos (1,66 GB).** 65 têm cópia assinada em release. Todos continuam no histórico do git.
  São citados só por geradores antigos (`tools/gerar-*.cjs`) e testes de navegador de cada versão, que não rodam no CI.
- O manifesto exige o arquivo na raiz: `gerar-manifesto.cjs --conferir` e `conferir-raiz.cjs` calculam o SHA-256 de cada
  passo da cadeia a partir da raiz.

### Ganho real (e o que não ganha)

- Ganha: a pasta de trabalho e o clone raso (`--depth 1`) ficam ~1,66 GB menores, e, se o GitHub Pages publica a raiz da `main` (provável pelo
  "pages build and deployment" a cada merge; não confirmado nesta auditoria), ele deixa de servir 1,7 GB de pacotes
  (o limite documentado de um site do Pages é 1 GB).
- Não ganha: o histórico continua com 837 MiB, porque os pacotes ficam nele (é isso que permite recuperar).

### Execução proposta (só com autorização), num PR

1. `gerar-manifesto.cjs`: passos com `local: "historico"` e o commit onde o arquivo está; o `--conferir` passa a
   conferir o SHA-256 com `git show <commit>:<arquivo>` em vez da raiz. `conferir-raiz.cjs` aceita a ausência desses arquivos.
   Testes do verificador cobrindo as duas formas.
2. Remover da raiz os 83 candidatos, com a lista e o SHA-256 de cada um no PR (já em `auditoria-pacotes.tsv`).
3. CI inteiro verde e os 8 testes obrigatórios do CLAUDE.md §3.
4. Conferir que o workflow de assinatura **não dispara** (ele roda em push de `*.agenda.json` da raiz; remoção não tem
   arquivo para assinar, mas isso deve ser conferido no próprio PR, antes do merge).

**Reverter:** reverter o commit do PR (os arquivos voltam idênticos), ou por arquivo:
`git show <commit>:<arquivo> > <arquivo>` com o commit da tabela; os 65 assinados também estão nas releases.

## Etapa 3: itens menores (cada um separado)

- `teste-musica.html` no repositório de distribuição: página de teste publicada; remover num PR daquele repositório.
- Repositório `AgendaPersonal-Oficial` vazio: arquivar (não apagar) nas configurações do GitHub.
- Issues #22, #23 e #99: revisar e fechar com comentário, se não houver mais nada a fazer.

## Ordem recomendada

Etapa 1 (cópia, depois branches) → Etapa 2 (PR do manifesto, depois remoção) → Etapa 3. Nenhuma depende de mexer
em APK, conteúdo assinado, Firebase, dados de alunos ou chaves.

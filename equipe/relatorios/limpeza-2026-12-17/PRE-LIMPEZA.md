# Pré-limpeza: as cinco condições antes de apagar qualquer coisa — 17/12/2026

Pedido do Tiago (17/12): antes da limpeza definitiva, (1) cópia externa completa testada, (2) preservar branches com commits
exclusivos e as usadas como evidência, (3) PR separado para adaptar o manifesto e o verificador da raiz, (4) testar todas as
dependências, inclusive clones rasos e recuperação dos pacotes históricos, (5) garantir que a remoção não provoque assinatura
ou publicação. **Nada foi apagado.** Este documento corrige e substitui partes do `PLANO.md`.

## Correções ao PLANO.md

1. **A lista de 16/12 (`equipe/relatorios/2026-12-16-branches-apagadas.tsv`) não deve ser usada.** 30 das 289 branches dela
   são citadas como origem de pacotes no manifesto, no `INVENTARIO.md`, no `relatorio.cjs`, em autorizações ou em relatórios.
   Apagá-las quebraria essas referências. A lista válida é `branches-apagar-revisada.tsv` (abaixo).
2. **O ganho de tirar os pacotes da raiz foi superestimado para clones.** Medido em 17/12: o clone raso atual
   (`--depth 1`) baixa **70 MiB**, porque os 99 pacotes se comprimem muito entre si. O ganho real é de **disco na pasta de
   trabalho (~1,66 GB)** e, se o GitHub Pages publica a raiz, do tamanho do site. O download quase não muda.

## Condição 1: cópia externa completa testada

| Etapa | Situação |
| --- | --- |
| Procedimento (espelho → bundle → verify → restauração → comparação dos refs → fsck) | testado nesta sessão: 786 refs iguais, fsck sem erro (`TESTE-RECUPERACAO.md`) |
| Pacotes históricos recuperados do backup | 99/99 com o SHA-256 da auditoria |
| Releases (APK e conteúdo assinado) | 142 assets com digest; amostra 1.12.381 e APK 1.216 baixada e igual |
| **Cópia no computador do Tiago, fora do GitHub** | **pendente** (só o Tiago pode fazer; comandos em `TESTE-RECUPERACAO.md`) |
| Cópia das releases (5,75 GB) fora do GitHub | **pendente**: recomendado baixar ao menos o APK 1.216 e os conteúdos assinados da cadeia atual |

Critério: só passa quando o `bundle verify` disser "is okay" **no computador do Tiago** e o `diff` dos refs der igual.

## Condição 2: branches preservadas

`branches-preservar.tsv`: **46 branches** que ficam, com o motivo de cada uma:

| Motivo | Qtd. |
| --- | --- |
| PR aberto (#216) ou branch da sessão de trabalho | 2 |
| Commits só nela (sem PR): apagar perde conteúdo | 11 |
| Citadas como origem de pacote no manifesto/INVENTARIO/autorizações | 20 |
| Citadas como evidência no ESTADO ou em relatórios | 13 |

(Uma branch pode ter mais de um motivo; os números acima são do motivo principal.)

`branches-apagar-revisada.tsv`: **280 branches** apagáveis, todas com recuperação garantida: 19 com o commit já na `main`,
261 guardadas em `refs/pull/<n>/head` pelo GitHub (botão "Restore branch" no PR).

## Condição 3: adaptação do manifesto e do verificador da raiz

### O que quebra se os pacotes saírem da raiz hoje

- `gerar-manifesto.cjs --conferir` lê **todos** os 84 pacotes da cadeia para reconstruir o estado e as impressões. Ele já
  procura no histórico quando o arquivo falta na raiz (`equipe/testes/arquivos-da-main.cjs`), mas **o CI faz checkout raso**
  (`actions/checkout@v4`, profundidade 1): sem histórico, não acha nada e reprova.
- `conferir-raiz.cjs` não quebra: ele só reprova arquivo **presente** e não classificado.
- `verificar-regressao.yml` reconstrói a referência a partir da raiz: a referência (1.12.381) **fica** na raiz.
- `testar-verificador.cjs`, `mecanismo-real.py`, fumaça, distribuição e ajuste de tela: os 16 pacotes que eles usam **ficam**.

### Opções (medidas em 17/12)

| Opção | Download no CI | Risco | Mudança de código |
| --- | --- | --- | --- |
| A. `fetch-depth: 0` no CI | 828 MiB (hoje 70 MiB): **12× mais** | baixo | 1 linha no workflow |
| B. Tag fixa apontando para o último commit da `main` com todos os pacotes; o localizador busca nela por `git fetch --depth 1` só quando falta o arquivo | ~70 MiB, só quando precisa | baixo; a tag vira a âncora de recuperação | pequena: `arquivos-da-main.cjs` + teste |
| C. Congelar os metadados dos passos antigos (imutáveis, SHA fixo) e reconstruir só a partir do último pacote completo | ~0 | médio: muda o que o `--conferir` garante | grande: `gerar-manifesto.cjs` |

**Recomendação: B.** Mantém tudo que o `--conferir` garante hoje, não aumenta o CI e cria uma âncora imutável de
recuperação. Exige criar uma tag (por exemplo `pacotes-raiz-2026-12-17` → `9f0c72d`), o que **não** altera o histórico, mas
é uma escrita no repositório: só com autorização. Nenhum workflow roda em push de tag (conferido: nenhum `on: push: tags`, `create` ou `release`).

### Escopo do PR (rascunho, sem remover pacote nenhum)

1. `arquivos-da-main.cjs`: depois da raiz, de `casos/` e do histórico local, buscar na tag por `git fetch --depth 1`; mensagem
   clara se a tag não existir.
2. Teste novo que **simula** a remoção num clone temporário (raso e completo) e roda `gerar-manifesto --conferir`,
   `relatorio --conferir`, `conferir-raiz`, `testar-verificador` e `mecanismo-real` sem os 83 candidatos.
3. Nada é apagado nesse PR. A remoção é outro PR, depois.

## Condição 4: matriz de testes das dependências

| # | Teste | Como | Critério |
| --- | --- | --- | --- |
| 1 | Os 8 testes obrigatórios do CLAUDE.md §3 sem os 83 pacotes | clone temporário, pacotes apagados só nele | 8/8 |
| 2 | Clone raso (`--depth 1`) sem os 83 | idem, sem histórico | 8/8, buscando na tag |
| 3 | Clone completo sem os 83 | idem, com histórico | 8/8, sem rede além do clone |
| 4 | Clone esparso (só `firebase/` e `equipe/seguranca/`) | comparador do Cloud Shell | continua funcionando |
| 5 | Recuperação de cada pacote histórico | `git show <commit>:<arquivo>` e pela tag | 83/83 com o SHA-256 da auditoria |
| 6 | Testes de navegador por versão (`equipe/testes/navegador/*-NNN`) | rodar 3 amostras buscando o pacote no histórico | passam ou falham só por falta do arquivo, com mensagem clara |
| 7 | Site do aluno e instalador | `publicar-site-aluno.yml` usa a release, não a raiz | conferido por leitura; sem mudança |
| 8 | Build do Pages | tamanho do site antes/depois | registrar |

## Condição 5: assinatura e publicação

Conferido no código de `assinar-atualizacoes-agenda.yml`:

- Um push na `main` que **remove** `*.agenda.json` da raiz **dispara** o workflow (o filtro de caminho casa com arquivos removidos).
- A seleção usa `git diff --diff-filter=AM`: só arquivos **adicionados ou modificados**. Removidos não entram.
- Sem arquivo selecionado, o passo termina com "Nenhum pacote novo ou alterado" e **todos** os passos seguintes (conferência,
  chave, assinatura, release, link direto) estão condicionados a `assinar == 'true'`. Nada é assinado nem publicado.
- **Risco real:** um push que remova pacotes **e** traga um pacote novo ou alterado assina esse pacote. Regra: o PR de remoção
  não pode conter nenhum `.agenda.json` adicionado ou modificado; o teste do PR confere isso.
- O workflow vai aparecer como executado (sem assinar). Isso é esperado e deve ser registrado.

Teste proposto: reproduzir a seleção do workflow (o mesmo trecho Python) num repositório temporário com um commit só de
remoções e confirmar a saída "Nenhum pacote novo ou alterado".

## Ordem

1. Tiago: cópia externa (condição 1).
2. PR da adaptação (condição 3) com a matriz (condição 4) e o teste da assinatura (condição 5), em rascunho.
3. Autorização para criar a tag.
4. PR de remoção dos 83 pacotes, sem nenhum pacote novo.
5. Só depois, as 280 branches, em lotes.

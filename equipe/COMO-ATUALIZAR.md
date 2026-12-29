# Como fazer uma atualização do Agenda Personal (guia para Claude, ChatGPT/Codex e qualquer colaborador)

Escrito em 02/12/2026 a pedido do Tiago, para que **qualquer IA** consiga continuar o trabalho sem quebrar nada.
As regras de `CLAUDE.md` e `equipe/REGRAS.md` valem sempre; este guia é o passo a passo prático. Se algo aqui conflitar
com o `CLAUDE.md`, vale o `CLAUDE.md`. Na dúvida: **pare e pergunte ao Tiago**.

O Tiago fala português, pelo celular, e não é programador. Explique o que mudou em linguagem simples, com print ou exemplo,
e **nunca diga que algo funciona sem ter testado**.

---

## 0. As 10 proibições (quebrar qualquer uma é "fazer cagada")

1. **Nunca** mexer em: descanso do treino, cronômetros, alarmes, notificações da tela bloqueada, Firebase (regras, dados,
   configuração), dados de alunos, financeiro, login, mascotes, chaves e segredos de assinatura — sem pedido específico do Tiago.
2. **Nunca** fazer merge, assinar, publicar ou subir arquivo direto na `main` sem o Tiago escrever que aprova
   (ex.: "Aprovado", "aprova o 335"). Trabalhe em ramo `<sua-ia>/<assunto>` e PR.
3. **Nunca** montar pacote a partir de arquivo antigo, do maior número ou de upload na raiz. Sempre a partir da **referência**
   (passo 2). Já houve arquivo com nome de uma versão e conteúdo de outra.
4. **Nunca** reutilizar número de versão. Confira na raiz, nos PRs abertos e em `status-pacotes.json`.
5. **Nunca** apagar ou "voltar" blocos `<script id="ap-…">` / `<style id="ap-…">` sem listar no PR o que se perde e ter
   aprovação.
6. **Nunca** juntar duas funcionalidades num PR. Uma por vez.
7. **Nunca** pôr dados de alunos, backups, tokens ou links de sessão em commit, PR ou arquivo. O repositório é **público**.
8. **Nunca** marcar "instalado" sem o Tiago confirmar que instalou; nunca dizer "validado no aparelho" sem teste no aparelho.
9. **Nunca** trabalhar ao mesmo tempo que outra IA. Antes de começar, veja se há PR aberto de outra IA mexendo em pacote;
   se houver, pergunte ao Tiago qual continua.
10. **Nunca** desligar, pular ou "ajustar" um teste para ele passar. Se o teste reprova, a mudança está errada.

---

## 1. Antes de tudo (sempre)

```bash
git fetch origin && git checkout -B <sua-ia>/<assunto> origin/main   # o clone local costuma estar atrasado
gh api repos/personaltiago/Personal-Tiago/pulls --jq '.[]|"#\(.number) \(.title) [\(.head.ref)]"'   # PRs abertos
```

Leia: `CLAUDE.md`, `equipe/ESTADO.md` (topo = o mais recente), `equipe/REGRAS.md`, `equipe/canonico/INVENTARIO.md`.

## 2. Descubra a referência e a próxima versão

```bash
node -e 'const m=require("./equipe/canonico/manifesto.json");console.log("referência:",m.referencia.id,"| instalado:",m.canonico.versao,"| próxima:",m.proxima_versao_livre,m.proxima_sequencia_livre)'
```

- **Referência** = último pacote **assinado**. A versão nova parte dela e não pode perder nada dela.
- **Sequência = número final da versão + 106** (ex.: 1.12.335 → 441).
- O arquivo da referência está na raiz com o nome listado em `CADEIA` (`equipe/canonico/gerar-manifesto.cjs`).

## 3. Faça a mudança com um gerador (nunca editando o pacote à mão)

Copie o gerador mais parecido em `tools/` e adapte. Bons modelos:
- **Trocar um bloco existente:** `tools/gerar-evolucao-media-1.12.335.cjs` (substitui o conteúdo de `ap-evolucao-primeira-carga`).
- **Acrescentar um bloco novo:** `tools/gerar-evolucao-primeira-carga-1.12.333.cjs` ou `tools/gerar-servidor-firebase-1.12.334.cjs`.

Regras do gerador:
- `assert.equal(base.version, '<versão da referência>')` no começo; tira `agendaSignature` da base (quem assina é o GitHub).
- Muda **só** os blocos `ap-*` da funcionalidade pedida; todo o resto do pacote fica byte a byte igual.
- Preenche `version`, `sequence`, `notes` (texto para o Tiago, em português simples) e `update: {category, title, summary}`.
- Comentário no topo com o pedido do Tiago (data/hora e as palavras dele).
- Saída: `AgendaPersonal-<versão>-<Assunto>-Para-Revisar.agenda.json` na raiz.

Componente compartilhado (`ap-feedback-css`, `ap-feedback-model`, `ap-workout-audio`…): mude **as duas cópias** (aluno e
professor) para o mesmo texto.

## 4. Teste no Chrome a funcionalidade

Crie `equipe/testes/navegador/<assunto>-<seq>/…-chrome.cjs` copiando o teste mais parecido (ex.:
`equipe/testes/navegador/evolucao-media-335/`). O teste deve:
- conferir versão/sequência e que **só** os blocos esperados mudaram;
- abrir a página real com **dados fictícios**, sem rede, e conferir o resultado na tela;
- comparar com a versão anterior (o "antes");
- terminar com "nenhum erro de página" e `N ok, 0 falha(s)`.

Tire capturas (`locator(...).screenshot`) da parte que mudou para mostrar ao Tiago.

## 5. Autorização e registros (o CI reprova sem eles)

1. `equipe/canonico/alteracoes-autorizadas/<versão>.json` — gere os hashes com `equipe/canonico/lib.cjs` (`hashesDoPacote`),
   comparando o pacote novo com a referência. Campos: `versao`, `sequencia`, `titulo`, `base` (`referencia.id` e
   `referencia.impressao` do manifesto), `pedido` (palavras do Tiago com data/hora), `aprovado_por`, `gerador`,
   `alteracoes` (cada bloco: `pagina`, `id`, `antes`, `depois`, `motivo`), `remocoes`, `reversoes`. Use o de 1.12.335 como modelo.
2. `equipe/canonico/gerar-manifesto.cjs` → acrescente a linha da versão nova na `CADEIA` (versão, arquivo, SHA-256, `'main'`).
3. `equipe/canonico/status-pacotes.json` → entrada da versão com `proposto` (PR, gerador, SHA-256) e o resto `"não"`.
4. `equipe/ESTADO.md` → bloco novo no topo: pedido, como, testes e resultados, versão/sequência, SHA-256, como reverter.
5. Regenere: `node equipe/canonico/gerar-manifesto.cjs && node equipe/canonico/relatorio.cjs`

## 6. Testes obrigatórios (todos precisam passar; cole o resultado no PR)

```bash
F=AgendaPersonal-<versão>-<Assunto>-Para-Revisar.agenda.json
node equipe/testes/regressao/verificar-pacote.cjs --modo pr $F        # RESULTADO: aprovado
node equipe/testes/regressao/testar-verificador.cjs                    # 46 casos, 0 errados
python3 -I equipe/testes/regressao/mecanismo-real.py --candidato $F    # Aprovado
python3 -I equipe/testes/testes-oficiais-android.py $F                 # 18 de 18
python3 -I equipe/testes/verificar_funcionalidades.py                  # APROVADO
node equipe/canonico/conferir-raiz.cjs                                 # todos classificados
node equipe/testes/navegador/<assunto>-<seq>/…-chrome.cjs              # 0 falha(s)
```

## 7. PR e aprovação

- Abra o PR **em rascunho**, título `<versão>: <o que muda>`, com: pedido, o que muda, o que NÃO muda, testes, como reverter.
- Mostre ao Tiago as capturas e explique em 3–5 linhas. Pergunte: "Aprova o <versão>?"
- Só depois do "aprovado" dele: registre a aprovação (`aprovado` em `status-pacotes.json` e `aprovado_por` na autorização),
  regenere o manifesto, marque o PR como pronto e espere o check **regressao** passar.
- O merge na `main` dispara **sozinho** a assinatura (`assinar-atualizacoes-agenda.yml`), que roda os testes de novo antes de
  usar a chave e cria o pré-lançamento `conteudo-<execução>-1` com o arquivo `…-Assinado.agenda.json`.
  (Se você não puder fazer merge, peça ao Tiago para tocar em "Merge" no PR.)

## 8. Depois da assinatura

1. Baixe o arquivo assinado e confira: **sem a chave `agendaSignature`, ele é idêntico ao proposto**. Se não for, avise e pare.
2. PR de registro: `assinado` em `status-pacotes.json` (PR, commit, execução, pré-lançamento, SHA-256 do assinado), ESTADO.md,
   manifesto regenerado. Esse registro precisa entrar na `main` — sem ele o site do aluno não aceita a versão.
3. Mande ao Tiago o link do pré-lançamento e o passo a passo: baixar → Central de atualizações → importar → publicar para
   Android e iPhone → testar.
4. Quando ele disser que **instalou**: `instalado` e `canonico` em `status-pacotes.json`, ESTADO.md, manifesto (PR de registro).
5. Site do aluno (`agenda-personal-bdb58.web.app`): só atualiza por `publicar-site-aluno.yml` (workflow_dispatch com a versão), e o
   pacote precisa estar **aprovado e assinado no manifesto da `main`**. O `sincronizar-site-aluno.yml`, que atualizava sozinho, está
   desativado desde 03/12/2026.
   **O aviso “Nova versão do aplicativo” só aparece quando o `index.html` do pacote muda** (`indice`, em `site-aluno/montar.cjs`).
   Pacote que muda só `cadastro.html` ou `avaliacoes.html` chega sem aviso, na próxima vez que o aluno abrir (visto na 1.12.419).
6. **Para quem vai cada versão** (regra do Tiago, 28/12/2026): o que ele pede só no APK é só para ele. Para os alunos, só quando
   ele mandar publicar para o aluno; para o professor, só quando ele mandar publicar para o professor. Assinar e instalar no
   aparelho dele não autoriza publicar para mais ninguém, e pedir para um público não vale para o outro. O site do aluno nunca
   leva `professor.html` (o `site-aluno/montar.cjs` deixa de fora).

## 9. Se der errado

- **Reverter** = o Tiago reinstala o pacote assinado anterior. Nunca "conserte" apagando coisa da `main`.
- Teste reprovou → corrija a mudança, não o teste.
- GitHub não roda o check do PR: feche e reabra o PR, ou envie um commit novo; não contorne a regra da `main`.
- Firebase (regras do Firestore): só o Tiago publica, no Cloud Shell, com `firebase/publicar-regras.sh`, depois de pedir.

## 10. Mapa rápido

| O quê | Onde |
|---|---|
| Regras permanentes | `CLAUDE.md`, `equipe/REGRAS.md` |
| O que aconteceu por último | `equipe/ESTADO.md` (topo) |
| Referência, instalado, próxima versão | `equipe/canonico/manifesto.json` |
| Estado de cada pacote | `equipe/canonico/status-pacotes.json` |
| Lista da cadeia de pacotes | `CADEIA` em `equipe/canonico/gerar-manifesto.cjs` |
| Geradores (modelos) | `tools/gerar-*.cjs` |
| Testes no Chrome | `equipe/testes/navegador/` |
| Site do aluno | `site-aluno/montar.cjs`, `publicar-site-aluno.yml`, `sincronizar-site-aluno.yml` |
| Ponte para o Firestore (treinos, evolução, feedback) | `tools/servidor-firebase/ponte.js`, `firebase/firestore.rules` |
| Página de instalação dos alunos | repositório `personaltiago/agenda-personal-distribuicao`, `instalar.html` |

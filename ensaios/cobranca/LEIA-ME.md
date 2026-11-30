# Pagamento pendente (1.12.323 / 429)

Pedido do Tiago, 30/11/2026 (chat): quando o aluno fica com a mensalidade atrasada e é arquivado por isso, o app
dele mostra uma tela de bloqueio com a chave Pix (pra copiar) e um botão de WhatsApp pra avisar o pagamento, na cor
que o próprio aluno escolheu no app. O desbloqueio é sempre manual — registrar o pagamento não reativa ninguém
sozinho. Também pediu uma seção "Pagamento pendente" em Alunos pra ver e desbloquear.

**Este arquivo descreve o que foi de fato implementado.** Os arquivos `model.js`, `student.js`, `student.css`,
`teacher.js`, `model.test.cjs`, `accounts.test.cjs` e `browser.test.cjs` nesta pasta são o rascunho original do
ChatGPT (PRs #78/#79) — uma arquitetura bem maior (regras do Firestore, mudança no Worker do site do iPhone/web,
diálogo "Configurar Pix e WhatsApp", reativação automática) que **não foi usada**. Ficam aqui só como referência
histórica/inspiração, não como parte do que foi entregue.

## O que já existia (não mudou)

Antes de implementar, confirmei por leitura direta do código que quase toda a infraestrutura necessária já estava
em produção na 1.12.322:

- A tela de bloqueio genérica ("Fale com seu professor para reativar...") já existia e já bloqueava qualquer aluno
  arquivado (via `area.enabled`), já sincronizando para Android e para o site do iPhone/web pelo caminho existente.
  **Não mudei nada em Firestore nem no Worker.**
- A chave Pix do professor (`PIX_KEY`, fixa em `professor.html`) e o cálculo de valor/vencimento
  (`APBilling.make`, componente compartilhado `ap-billing-model`) já existiam, usados pela tela de autoatendimento
  "Pagar agora". **Não criei nenhuma configuração nova de Pix/WhatsApp.**
- Desbloquear (`toggleStudentArchive`, botão "Reativar aluno" de Arquivados) já existia e já era manual.

## O que é novo

Três blocos (ver `equipe/canonico/alteracoes-autorizadas/1.12.323.json` para o hash antes/depois de cada um):

1. `index.html`, bloco `ap-student-model`: `makeArea()` ganha `area.paymentBlocked` — `true` só quando o aluno está
   arquivado por `archiveReason` igual a `payment-overdue` ou `payment-auto` **e** o financeiro dele está ativo.
2. `index.html`, bloco `ap-student-access`: a tela de bloqueio ganha uma segunda aparência (Pix + WhatsApp, na cor
   do próprio aluno) quando `area.paymentBlocked` é verdadeiro; a tela genérica continua igual nos outros casos.
3. `professor.html`, fora dos blocos: mesmo campo `paymentBlocked` na cópia local de `makeArea()`; nova categoria
   "Pagamento pendente" na lista de Alunos (mesmo cartão e botão "Reativar aluno" de sempre, só com um filtro novo);
   botão novo em Alunos → Gestão pra abrir essa lista.

Reativação continua **sempre manual**, pelo mesmo botão "Reativar aluno" que já existia — nada de automático ao
registrar pagamento.

## Gerador e preview

O pacote candidato é gerado por `tools/gerar-pagamento-pendente-1.12.323.cjs`, na raiz do repositório: lê o pacote
de referência 1.12.322/428 e aplica as três mudanças acima por substituição de texto direta (sem copiar os HTMLs
inteiros à parte), produzindo `AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json`.

    node tools/gerar-pagamento-pendente-1.12.323.cjs

Para conferir visualmente a tela de bloqueio real (a que vai pro pacote, não um ensaio):

    node ensaios/cobranca/preview-final.cjs
    # gera /tmp/AgendaPersonal-Conferencia-Final.html — abrir num navegador.

`preview.cjs` é o preview anterior, baseado no ensaio do ChatGPT (`student.js`/`student.css`); foi o primeiro
aprovado visualmente pelo Tiago, mas não reflete o código final. Mantido só de referência.

## Testes executados (CLAUDE.md §3)

Todos passaram contra o pacote gerado por `tools/gerar-pagamento-pendente-1.12.323.cjs`:

- `node equipe/testes/regressao/verificar-pacote.cjs --modo pr AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json` — aprovado.
- `node equipe/testes/regressao/testar-verificador.cjs` — 44/44.
- `python3 -I equipe/testes/regressao/mecanismo-real.py --candidato AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json` — 210/210.
- `python3 -I equipe/testes/testes-oficiais-android.py AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json` — 18/18.
- `python3 -I equipe/testes/verificar_funcionalidades.py` — 0 falhas.

Não há Playwright/Chromium neste ambiente, então não rodei um teste automatizado no Chrome. Em vez disso, validei
sintaxe de cada `<script>` editado (`node --check` / `new Function`) e mandei dois previews HTML interativos pro
Tiago abrir no navegador dele: o ensaio (aprovado — "O resto ficou bom") e o de código real
(`preview-final.cjs`, aguardando resposta). Teste em Xiaomi ou iPhone/Safari real: não feito.

## Status

Nada foi mesclado, assinado, publicado ou instalado. Ver `equipe/canonico/status-pacotes.json` →
`"1.12.323"` e `equipe/ESTADO.md` para o estado atual e o que falta.

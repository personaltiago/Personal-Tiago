# Retomada da ficha no professor

Ponto de trabalho para a revisão conjunta da possível 1.12.391/497. Os ensaios leem a 1.12.390/496 do commit `0142485`, conferem o SHA-256 e usam dados fictícios. Não geram atualização nem mexem no APK.

## Para retomar o trabalho

1. Consulte o [relatório](../../../relatorios/2026-12-20-chatgpt-retomada-ficha.md) e a [proposta em memória](proposta.cjs). O escopo é o custo do catálogo durante o desenho da ficha.
2. Rode os comandos abaixo na raiz da sua cópia do repositório. As saídas da primeira rodada estão em [resultados](resultados/).
3. Antes de preparar conteúdo instalável, confira o registro da referência no [PR #334](https://github.com/personaltiago/Personal-Tiago/pull/334), a versão livre e a autorização específica. Aqui a base é fixa para fins de comparação histórica.
4. Para revisar em conjunto, use o branch `claude/retomada-ficha-391`. Atualize a cópia antes de cada alteração e preserve os commits dos demais colaboradores.

## Reprodução

Linux x64, Node 24, Playwright 1.62.1 e Chromium 133 no ensaio registrado. Com Playwright já disponível, use o Chromium instalado por ele ou indique o executável na variável `CHROME`. Para repetir com a mesma versão do navegador, as dependências podem ficar fora do repositório.

```bash
set -e
export DEPS="$(mktemp -d)"
npm install --prefix "$DEPS" --no-audit --no-fund --ignore-scripts playwright@1.62.1 @sparticuz/chromium@133.0.0
export NODE_PATH="$DEPS/node_modules"
export CHROME="$(node -e "require('@sparticuz/chromium').executablePath().then(console.log)")"
D=equipe/testes/navegador/retomada-ficha-391
node "$D/mudancas.cjs"
node "$D/medir.cjs"
node "$D/medir.cjs" --prototipo
node "$D/comparar-telas.cjs"
node "$D/telas.cjs"
```

Os testes usam uma página local interceptada e bloqueiam as demais requisições. A instalação das dependências precisa de rede.

| Script | Finalidade |
|---|---|
| `base.cjs` | Carrega a base e verifica seu hash. Aceita também o HTML do professor de um futuro pacote completo local. |
| `cenario.cjs` | Monta o professor em um quadro com a ponte Android simulada, 30 alunos e uma ficha de 12 exercícios. |
| `proposta.cjs` | Exporta `aplicar(html)`. Transforma apenas a cópia do professor em memória e rejeita outra base. |
| `mudancas.cjs` | Compara estados após edições, horários e trocas de aluno. Um controle negativo retém dados antigos e precisa ser detectado. |
| `medir.cjs` | Alterna a ordem das duas páginas, compara a ficha, conta chamadas e verifica posição de rolagem e pedidos de alarme. Com `--prototipo`, reproduz a estratégia inicial do ZIP. |
| `comparar-telas.cjs` | Na 390, compara Mais, Painel e treino. O modo de controle omite um desenho para medir o custo. Não usar esse modo no app. |
| `telas.cjs` | Na 390, simula 30 retomadas por cenário e gestos de rolagem em três momentos. |

## Quando existir um pacote candidato

Os comandos abaixo usam o HTML do professor do arquivo indicado, sem injetar a proposta. Conferir o hash impresso e usar apenas um pacote local revisado. O encaminhamento da janela externa continua sendo o da 390. As demais páginas e a assinatura exigem a verificação oficial do projeto.

```bash
node "$D/mudancas.cjs" "$CANDIDATO"
node "$D/medir.cjs" "$CANDIDATO"
```

O teste de mudanças verifica a marcação da ficha, campos, agenda local, contador do descanso e pedidos feitos à ponte. Os números dos identificadores dinâmicos são normalizados após checar os vínculos. A troca da base com os mesmos IDs simula a substituição dos dados e não cobre autenticação. Os vídeos são conferidos pela referência. Medir a reprodução, a entrega dos alarmes e o primeiro toque no Xiaomi em separado.

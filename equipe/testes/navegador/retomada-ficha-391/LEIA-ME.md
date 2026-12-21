# Retomada da ficha no professor

Rascunho de diagnóstico compartilhado. [Revisão conjunta de 21/12](#revisão-conjunta-de-21122026) com a proposta A do Cláudio e o teste com várias fichas. Os ensaios leem a 1.12.390/496 do commit `0142485`, conferem o SHA-256 e usam dados fictícios. Não geram atualização nem mexem no APK.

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

## Revisão conjunta de 21/12/2026

**Recomendação para o próximo rascunho** — testar primeiro A sozinha. O primeiro ensaio isolava a ficha aberta com apenas um plano e sem uma conta de professor na página-pai. O [teste com várias fichas do Cláudio](../../../relatorios/2026-12-21-claude-revisao-cruzada-ficha.md) revelou o custo posterior de preparar as áreas dos alunos. Reproduzi esse caminho na simulação offline abaixo. A espera também aparece em Mais, depois do retorno imediato.

- **Base** é a 1.12.390/496. **A** é o protótipo do Cláudio que memoriza o resultado da normalização de texto em `workoutSearchKey`. **L** é a consulta local por desenho do primeiro commit deste PR.
- A conserva as chamadas, inclusive as 24 montagens do catálogo por desenho da ficha livre. A economia vem de reaproveitar o resultado para o mesmo texto, inclusive na preparação das áreas. L reduz as montagens a uma no desenho da ficha e deixa o processamento das áreas intacto.
- A usa o gerador do commit `560277f` em memória. O trecho novo é anexado a `ap-cardio-teacher` e afeta a busca global. Antes de entregar, conferir a autorização para o bloco, as verificações oficiais, a instalação e a remoção isolada da correção. Preservar o trecho em futuras alterações de cardio. Não gerar a 1.12.391 com as duas estratégias a partir deste ensaio.

### Como repetir

Com as dependências da seção de reprodução e na raiz, execute em sequência. Os testes não escrevem arquivos de atualização.

```bash
set -e
D=equipe/testes/navegador/retomada-ficha-391
node equipe/testes/desempenho-treino/testar-chave-de-busca.cjs
node "$D/mudancas.cjs" --correcao-a
node "$D/cardio.cjs"
node "$D/medir.cjs" --tripla
node "$D/retorno-areas.cjs"
```

### O que ocupa a página depois do primeiro gesto

[Resultados brutos](resultados/retorno-areas.txt). Chromium 133, CPU limitada 4×, 30 alunos fictícios, 10 fichas visíveis com 12 exercícios cada. Metade dos exercícios tem vínculo por ID. O quadro do professor está offline. O teste simula uma conta de professor na página-pai e captura os objetos entregues a `stage` em memória. Cada célula é a mediana de três retomadas por tela e versão. Tempos em milissegundos.

| Tela | Versão | Retorno imediato com layout | Tarefa prevista para 100 ms | Duração de publish | Tarefa prevista para 1.000 ms |
|---|---|---:|---:|---:|---:|
| Mais | Base | 110,5 | 125,1 | 5.187,1 | 5.592,8 |
| Mais | A | 99,5 | 112,3 | 224,0 | 1.000,7 |
| Mais | L | 107,2 | 125,2 | 4.967,1 | 5.373,2 |
| Ficha | Base | 744,3 | 819,7 | 4.856,6 | 5.833,5 |
| Ficha | A | 398,8 | 500,9 | 220,3 | 1.000,3 |
| Ficha | L | 347,5 | 436,1 | 5.015,9 | 5.530,2 |

As colunas das tarefas mostram quando cada callback rodou desde a retomada. Na ficha da base, o atraso da segunda foi de 4.833,5 ms além do segundo previsto. A duração de `publish` é a diferença entre fim e início do callback agendado com 350 ms de espera. As colunas se sobrepõem. O teste conserva o temporizador do app e mede a execução em torno da função real em `professor.html`, bloco `data-ap-student-area`.

Como controle, na base com `isTeacher()` falso, a mesma função retornou sem preparar áreas. A segunda tarefa rodou em 1.001,5 ms em Mais e 1.000,2 ms na ficha. A primeira na ficha continuou demorando 887,5 ms. Isso separa o trabalho imediato do trabalho posterior. Os 18 retornos com professor produziram os mesmos 30 objetos de área por rodada, incluindo 120 exercícios, com SHA-256 idêntico. A base local ficou igual e houve dois pedidos de sincronização de alarmes à ponte falsa por retorno.

### Ficha e cardio

- [Comparação imediata](resultados/tripla.txt). Uma ficha, sem a preparação das áreas. Cada lista está na ordem base, A e L. Seis permutações por condição, com CPU normal e limitada 4×. A marcação da ficha coincidiu entre as alternativas, a posição de rolagem foi mantida e a ponte recebeu dois pedidos de alarme a cada retomada. As três páginas estavam abertas no mesmo navegador. Com CPU limitada 4×, a ficha livre levou 875,2 / 327,2 / 335,3 ms e a vinculada com treino em andamento 808,8 / 375,7 / 388,4 ms. As amostras não sustentam uma classificação por diferenças pequenas.
- [Edições e retomadas](resultados/mudancas-a.txt). Os 17 estados com A coincidiram com a 390. O controle que retinha dados velhos falhou como esperado.
- [Cardio](resultados/cardio.txt). Com relógio controlado, comparei os botões do cartão, o estado exibido e o rascunho salvo depois de iniciar, pausar, continuar e atingir a meta. Tempo fixo registrou 30 s. Meta mínima de 30 s registrou 34 s ao pausar o tempo extra, sem marcar o exercício como concluído. As duas páginas produziram os mesmos valores.

**Limites** — os eventos são sintéticos e as tarefas agendadas medem a disponibilidade da fila de JavaScript. Não houve autenticação real, rede, gravação em Firebase, instalação, teste de som ou medição do Android. O tempo e o percentual de ganho no Xiaomi seguem desconhecidos. Com a mesma ficha e a mesma conta, comparar rolagem e Voltar logo após desbloquear e em tentativas separadas 1 a 2 segundos depois, em Mais e no treino. Repetir com treino parado e em andamento.

## Quando existir um pacote candidato

Os comandos abaixo usam o HTML do professor do arquivo indicado, sem injetar a proposta. Conferir o hash impresso e usar apenas um pacote local revisado. O encaminhamento da janela externa continua sendo o da 390. As demais páginas e a assinatura exigem a verificação oficial do projeto.

```bash
node "$D/mudancas.cjs" "$CANDIDATO"
node "$D/medir.cjs" "$CANDIDATO"
```

O modo padrão de `medir.cjs` exige a redução do número de montagens de L. Para A, use `--tripla` com o protótipo deste PR. O teste de mudanças verifica a marcação da ficha, campos, agenda local, contador do descanso e pedidos feitos à ponte. Os números dos identificadores dinâmicos são normalizados após checar os vínculos. A troca da base com os mesmos IDs simula a substituição dos dados e não cobre autenticação. Os vídeos são conferidos pela referência. Medir a reprodução, a entrega dos alarmes e o primeiro toque no Xiaomi em separado.

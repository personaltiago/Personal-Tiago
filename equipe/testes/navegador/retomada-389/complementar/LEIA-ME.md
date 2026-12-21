# Agenda Personal • Revisão complementar do PR 336

18 de dezembro de 2026 • Versões 1.12.388 e 1.12.389/495

Revisão do commit a0efaa4b9905e103e919d9f88438445647279896 em personaltiago/Personal-Tiago. SHA-256 do pacote 1.12.389 avaliado `2bea3389da7e8b023705927362fca0a1746b4a130fe8c158804a0fccf0d822b3`.

Este material contém ensaios para revisão. Não há pacote instalável. Os testes usam dados fictícios e o HTML do professor em desktop headless no Chromium 158 com Playwright 1.62.1, janela 390 × 844, fuso de Cuiabá, sem ponte nativa e sem rede externa. Não medem o desbloqueio físico, o primeiro toque, o tempo até a pintura final ou o início do cronômetro no Xiaomi.

## Resultado com 300 alunos no Chromium desktop headless

| Dias por semana | Versão | Processamento mediano | Tempo mediano com intervalos | P95 com intervalos | Máximo com intervalos |
|---|---|---:|---:|---:|---:|
| 3 | 1.12.388 | 370 ms | 417,75 ms | 449,7 ms | 464,7 ms |
| 3 | 1.12.389 | 166,2 ms | 201,5 ms | 231,5 ms | 238,8 ms |
| 7 | 1.12.388 | 535,7 ms | 592,5 ms | 624,2 ms | 666,2 ms |
| 7 | 1.12.389 | 243,05 ms | 280,5 ms | 319,6 ms | 320,1 ms |

A redução do processamento mediano ficou em 55,1% e 54,6%. Em ambas as agendas, o Painel da revisão teve um desenho por retomada nesta sequência. As quatro chamadas de dadosDoPainel somadas custaram 0,5 ms e 0,4 ms na mediana, com máximo observado de 1 ms neste Chromium desktop headless. A maior parte do tempo ficou fora dessa função. No cenário de sete dias da revisão, 6 das 30 medições com intervalos ultrapassaram 300 ms. A validação no aparelho continua pendente.

O percentual da agenda mais cheia usa as medianas antes do arredondamento para milissegundos inteiros. A conta é (535,70 − 243,05) ÷ 535,70 × 100 = 54,6295%. Usar 536 e 243 nessa conta altera o resultado arredondado. O arquivo carga300.jsonl contém as 120 amostras individuais, enquanto replica150.jsonl contém resumos por grupo.

## O que falta testar no Xiaomi

Na 1.12.388, refreshAgendaState chama syncNativeAlarms. MainActivity.onResume também solicita a execução dessa função no WebView. Sem Android.syncLessonAlarms a função retorna logo no início. O ensaio de navegador não inclui a construção da carga para essa ponte nem o trabalho de AlarmScheduler.synchronize. A quantidade de chamadas efetivas por desbloqueio e o tempo gasto nelas dependem do aparelho.

Para cada versão autorizada, no mesmo Xiaomi, usar conta de teste e a mesma agenda fictícia. Combinar bloqueios de 15 e 120 segundos, rede normal, lenta e offline, e três estados (sem cronômetro, cronômetro ativo, descanso ativo). Duas repetições de cada combinação dão 36 ciclos por versão. Manter o Painel aberto e anotar qualquer ciclo em que o app tenha reiniciado ou o descanso terminado. Repetir em separado os casos que mudaram de estado.

Registrar em vídeo o primeiro quadro visível do app, o início do primeiro gesto e o primeiro deslocamento visível. Relatar separadamente a latência a partir do toque e a partir da retomada, com mediana, P95, máximo, travamentos de pelo menos dois segundos e falhas de alarme. Uma gravação só permite observar o atraso. Para atribuí-lo à ponte ou ao WebView, é necessário um rastreamento no aparelho.

## Viradas do dia e foto

O primeiro cenário gerou dez vencimentos simultâneos. A pausa das aulas após o vencimento é a regra já aplicada por paymentPaused e archivedLessonHidden na referência. Para distinguir uma pausa legítima de uma falha de atualização, repetimos cada caso com quatro mensalidades vencendo à meia-noite e seis em dia. As três aulas mostradas após a virada nesse grupo são as dos alunos com pagamentos em dia, identificadas por l5, l7 e l9.

O arquivo transicoes.json registra os resultados iguais entre as duas versões, incluindo data, contadores, chaves de aulas e texto do Painel. O script verificou a mudança de 18 para 19 de dezembro por focus, de 31 de dezembro para 1º de janeiro por visibilitychange e de 28 para 29 de fevereiro de 2028 por pageshow. Para cada caso também conferiu a estabilidade após novo foco. São seis situações. As cinco verificações de perfil cobrem leitura, troca da imagem em memória com o mesmo nome, volta às iniciais, releitura e nova imagem gravada. O teste verifica o endereço de dados e a decodificação dos PNGs sintéticos no cabeçalho.

## Retomada com 150 alunos

replica150.jsonl reúne 12 grupos de 30 amostras, somando 360 medições. O teste original do projeto compara a referência, a primeira proposta e a revisão. A revisão registrou um desenho nas 120 amostras com dados estáveis, na sequência de retorno visível, foco e exibição sem restauração de cache. Houve quatro desenhos nas 120 medições da referência. A ordem inversa dos eventos, a restauração de cache ou mudanças reais podem exigir desenhos adicionais. O relógio avança nesta bateria.

## Retomada com 300 alunos

carga300.jsonl contém resultados e amostras brutas. Cada versão foi executada 30 vezes por cenário depois de um aquecimento, alternando a ordem das versões. Cada aluno possui uma aula recorrente em três ou sete dias da semana. Há 200 registros no histórico da agenda. Não foram simulados anexos nem fichas volumosas. O relógio civil ficou fixo às 09h25 para isolar os eventos. Há um quadro de intervalo entre os mesmos três eventos da bateria anterior. O teste também compara o texto do Painel nas duas versões a cada repetição.

Em cada grupo, os três valores de cada estatística correspondem à mediana, ao percentil 95 pelo posto mais próximo e ao máximo. Em carga300.jsonl, ms soma o tempo síncrono de envio dos eventos. elapsed inclui a espera entre quadros. instantaneo soma o tempo dentro de dadosDoPainel, incluindo projeção e JSON.stringify. O valor exclui a comparação entre strings e a revisão dos rótulos. serializacoes conta as chamadas dessa função. caracteres mede o tamanho do último texto em unidades UTF-16. O tempo de criação já integra o tempo de processamento. A comparação entre versões abrange o conjunto das mudanças, incluindo a lista de alunos sob demanda.

## Verificações do projeto

O arquivo verificacoes.txt contém as saídas dos 18 testes oficiais, das 20 comparações do script invalidacao.cjs e do verificador em modo PR. Os três passaram. O teste da foto e as viradas complementares foram executados à parte, sem editar o projeto.

## Reprodução na raiz do projeto

O primeiro comando Node confere os arquivos salvos, sem refazer as medições. Os scripts revisar.cjs e carga.cjs executam os ensaios com o auxiliar comparar.cjs do próprio commit. Defina CHROME como o executável Chromium se necessário. Para a bateria oficial, use o projeto Android montado e Playwright disponível conforme as instruções do repositório.

```sh
EVIDENCIA=equipe/testes/navegador/retomada-389/complementar
node "$EVIDENCIA/conferir.cjs"
node "$EVIDENCIA/revisar.cjs"
node "$EVIDENCIA/carga.cjs"
node equipe/testes/navegador/retomada-389/invalidacao.cjs
python3 -I equipe/testes/testes-oficiais-android.py *389*.agenda.json
TEMPORARIO=$(mktemp -d)
git show 0d87a556fbf42e7216ad966c826adeeb60ad8b89:AgendaPersonal-1.12.389-Retomada-e-Conferencia-Para-Revisar.agenda.json > "$TEMPORARIO/primeiro-389.json"
PRIMEIRO_389="$TEMPORARIO/primeiro-389.json" node equipe/testes/navegador/retomada-389/eventos.cjs
```

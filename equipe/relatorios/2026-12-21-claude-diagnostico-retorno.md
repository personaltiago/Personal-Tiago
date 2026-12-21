# Diagnóstico da volta ao app (professor) — 21/12/2026 (Claude)

## Por que
Com a 1.12.393 instalada (390 + A #341 + B #344 + C #346), o Tiago relatou: “Aparelho tá a mesma coisa”. No Chromium, a C reduziu a maior
tarefa ao voltar com o treino ativo de 969 para 329 ms (CPU 4×); no Xiaomi, ele não sentiu diferença. Sem medição no aparelho, cada nova
correção é um palpite. Hipóteses em aberto, por ordem de confiança:

1. **Trabalho nativo no `onResume`** (faixa do cronômetro, vídeo, checagem de atualização e um segundo `syncNativeAlarms`), invisível ao
   Chromium. Confiança média.
2. **Redesenho (`renderAll`) e varreduras periódicas da página**, que a C não toca. Confiança média.
3. **A C não entrou em ação** no uso real, por exemplo com a ficha do dia fechada e o treino aberto em outra tela. Confiança baixa, mas
   precisa ser descartada.

O diagnóstico separa essas três hipóteses.

## O que o relatório traz (por volta ao app)
- **Tempo próprio de cada etapa**, sem contar duas vezes o que está aninhado: atualizar (`refreshAgendaState`), desenhar (`renderAll`),
  alarmes, relógio e fichas (`APStudentModel.makeArea`).
- **Contexto:**
  - a tela;
  - se a ficha do dia estava aberta e o treino em andamento (quando a C age);
  - quantas fichas foram montadas e quantas com foco.
- **Travadas (tarefas longas)**, com a parte de cada etapa. O que sobra aparece como “não medido”: varreduras periódicas, outros blocos ou
  coleta de lixo.
- **Tela:** o 1º quadro, o maior intervalo entre quadros e quantos intervalos passaram de 100 ms.
- **Alarmes:** a hora de cada chamada.
  - A chamada com `*` vem do app nativo.
  - Se ela chegar centenas de ms depois do evento, o nativo trabalhou antes. Isso é uma pista, não uma medida direta.
- **Uma vez por abertura:** o tamanho e o tempo de leitura do banco, e as contagens.
- **Medianas** separadas: com treino em andamento e sem ele.

## Como ler o resultado
| O relatório mostra | Leitura |
|---|---|
| Travadas pequenas, mas o Tiago sente a travada | O gargalo é nativo ou de pintura: o próximo passo é no APK ou no `onResume`, e precisa da aprovação dele |
| Travadas grandes com “desenhar” dominante | A próxima correção é no redesenho ao voltar (tela de treino) |
| Travadas grandes com “não medido” dominante | São as varreduras periódicas ou outros blocos; é preciso medir mais fino |
| Travadas grandes com “fichas” dominante e sem foco | A C não agiu nesse caso: ver em que tela ele estava |

## Exemplo (Chromium, dados fictícios, travadas propositais do teste)
```
Diagnóstico da volta ao app — Agenda Personal (professor) — v2
Gerado: 2026-12-21T17:48:38.540Z · versão instalada 1.12.393/499
Aparelho: Chrome/158.0.8127.88 · núcleos 4 · memória 16 GB
Correção C (foco no treino): instalada · medidores: refreshAgendaState, renderAll, syncNativeAlarms, updateClock, makeArea
Banco: 83 KB · leitura 0.7 ms · alunos 10 · fichas 10 · treinos feitos 0 · aulas 1 · histórico 0 · fotos no banco 0 (0 KB)
Medições: 4
1. 17:48:16 · desbloqueio · tela workouts · ficha do dia aberta · treino em andamento (C reaproveita)
   etapas: atualizar 1.1 ms (1×) · desenhar 31.1 ms (1×) · alarmes 0.4 ms (2×) · relógio 0.9 ms (2×) · fichas 0.1 ms (10×)
   fichas montadas 10 (com foco 10) · alarmes chamados em +33, +337* ms · atraso do evento 0.2 ms
   tela: 1º quadro +39 ms · maior intervalo 45 ms · intervalos >100 ms: 0 · memória JS 13 MB
   travadas: nenhuma · total 0 ms
2. 17:48:20 · desbloqueio · tela workouts · ficha do dia aberta · treino em andamento (C reaproveita)
   etapas: atualizar 0.6 ms (1×) · desenhar 202 ms (2×) · alarmes 0.2 ms (2×) · relógio 0.7 ms (2×) · fichas 0.1 ms (20×)
   fichas montadas 20 (com foco 20) · alarmes chamados em +21, +325* ms · atraso do evento 0 ms
   tela: 1º quadro +25.9 ms · maior intervalo 196 ms · intervalos >100 ms: 1 · memória JS 13 MB
   travadas: 182 ms [desenhar 182, não medido 1] · total 182 ms
3. 17:48:25 · desbloqueio · tela workouts · ficha do dia aberta · treino em andamento (C reaproveita)
   etapas: atualizar 0.7 ms (1×) · desenhar 21 ms (1×) · alarmes 0.4 ms (2×) · relógio 0.6 ms (2×) · fichas 0.1 ms (10×)
   fichas montadas 10 (com foco 10) · alarmes chamados em +23, +327* ms · atraso do evento 0.1 ms
   tela: 1º quadro +27.7 ms · maior intervalo 164 ms · intervalos >100 ms: 1 · memória JS 13 MB
   travadas: 150 ms [não medido 150] · total 150 ms
4. 17:48:31 · desbloqueio · tela workouts
   etapas: atualizar 0.6 ms (1×) · desenhar 7.9 ms (1×) · alarmes 0.3 ms (2×) · relógio 0.8 ms (2×) · fichas 153.1 ms (10×)
   fichas montadas 10 (com foco 0) · alarmes chamados em +9, +314* ms · atraso do evento 0.1 ms
   tela: 1º quadro +15.5 ms · maior intervalo 159 ms · intervalos >100 ms: 1 · memória JS 13 MB
   travadas: 154 ms [fichas 153, não medido 1] · total 154 ms
Mediana com treino em andamento (3): atualizar 0.7 · desenhar 31.1 · alarmes 0.4 · relógio 0.7 · fichas 0.1 · total travado 150 · maior intervalo de quadro 164 ms
Mediana sem treino em andamento (1): atualizar 0.6 · desenhar 7.9 · alarmes 0.3 · relógio 0.8 · fichas 153.1 · total travado 154 · maior intervalo de quadro 159 ms
Obs.: tempos do JavaScript da página. O trabalho nativo do Android ao voltar (faixa do cronômetro, vídeo, checagem de atualização) não aparece aqui; em "alarmes chamados em", * marca a chamada feita pelo app nativo (fora do atualizar): quanto mais tarde ela vem, mais o nativo trabalhou antes.
```

## Segurança
- **Só mede.** Os embrulhos repassam argumentos, retorno e erros.
  - `syncNativeAlarms` é só cronometrada.
  - `makeArea` devolve o mesmo objeto que a C devolveria. O modelo continua congelado e marcado como da C.
- **Equivalência no Chromium:** 7 passos sobre a 393, com e sem o diagnóstico, com relógio parado e sorteio fixo. Os passos foram:
  - sessão presencial;
  - voltas com chamada nativa;
  - ficha de aluno online alterada;
  - treino finalizado pelo caminho real;
  - ficha fechada;
  - Painel.

  Resultado: mesmo envio para cada aluno (`APaccounts.stage`), mesmo número de envios, mesmas chamadas de alarmes ao Android e banco igual
  byte a byte.
- **Controle errado de propósito:** com o `makeArea` perdendo os ajudantes e o `syncNativeAlarms` sem chamar o original, o teste reprova.
- **O que fica gravado:** só números e nomes de telas, em `ap-diag-retorno-v2`. O backup copia só as chaves do banco, da avaliação, das
  preferências e do progresso, e não leva essa chave. Não há nomes de alunos.
- **Na 390 sem a C**, o relatório diz “NÃO encontrada”.

## Testes
| Teste | Resultado |
|---|---|
| `equipe/testes/navegador/diagnostico-retorno/diagnostico-retorno-chrome.cjs` | 49/49 |
| `equipe/testes/navegador/diagnostico-retorno/mecanismo/rodar.py` (UpdateAreaPatch real) | 393/499 → 394/500; 4 ordens; reimportação recusada; desinstalar volta às páginas da 393; tirar a C deixa A+B+diagnóstico |
| ZIP Android | 167 arquivos |
| `verificar-pacote --modo pr` | aprovado (alterado, autorizado) |
| `testar-verificador` | 45/45 |
| `mecanismo-real --candidato` | 130 |
| Oficiais Android | 18/18 |
| `verificar_funcionalidades` | aprovado (2 avisos já existentes) |
| `conferir-raiz` | 108/108 |
| `conferir-antes-de-assinar.sh` | aprovado |

Xiaomi: não testado. A correção é para isso.

## Uso no aparelho (depois de aprovado e assinado)
1. Importe na Central. Deve ir da 1.12.393 para a 1.12.394.
2. Abra o treino presencial de um aluno e bloqueie e desbloqueie 5 a 10 vezes, esperando uns 5 s depois de cada desbloqueio.
3. Feche a ficha e faça 2 ou 3 voltas sem treino.
4. Vá a Mais → Copiar relatório e cole no chat.
5. Para tirar o diagnóstico, desinstale só esta correção.

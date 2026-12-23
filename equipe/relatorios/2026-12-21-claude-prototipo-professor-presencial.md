# Protótipo do app do professor presencial (etapa 2) — 21/12/2026 (Claude)

## Pedido
O Tiago quer um app do professor separado, **acessado pela internet como o site dos alunos**, só para dar o treino dos alunos
presenciais. O APK continua responsável por tudo o que faz hoje. Motivo: "o dos alunos não trava igual o meu tá travando".
Etapa 1 (verificação, só leitura) autorizada e feita; etapa 2 autorizada: "Pode montar o protótipo do app do professor".
Combinado: protótipo de leitura, testado só no Chromium com dados fictícios; **sem publicar, sem mexer no APK e sem o Firebase real**.

## Etapa 1 — o que a verificação encontrou (código da 1.12.390 e regras do Firestore)
- A agenda inteira do professor já está na nuvem: `professor/{uid}/agenda/atual` aponta para `revisoes/{rev}/partes/{i}` (partes de
  até 250 mil caracteres, limite de 8 MB; só a conta do professor lê e grava). Rota `/api/teacher-agenda` do bloco `ap-servidor-firebase`.
- Tudo o que o treino presencial usa está nela: `students[].studentType` (`presencial`/`online`), `workoutPlans`, `workoutDrafts`
  (treino em andamento) e `workoutExecutions` (treinos finalizados; daí sai o "Último treino").
- Dois aparelhos na mesma conta já são suportados (`ap-teacher-sync-core`): reunião de três vias, envio condicionado à revisão
  (409 se outro aparelho enviou antes), consulta a cada 30 s com a tela visível e a caixa "Revisar alterações" para conflitos.
  Item novo (um treino finalizado com id novo) entra sem conflito. Testado no emulador (`backup-restauracao.test.cjs`).
- O site do aluno só recebe ficha de aluno **com conta vinculada** (`APaccounts.stage` → "unlinked"); presenciais sem conta não
  têm ficha publicada. E treino em dupla e duração da aula só existem na tela do professor. Por isso o protótipo usa a **página do
  professor**, não a do aluno.
- Atenção para a etapa 3: cada consulta da agenda (`GET /api/teacher-agenda`) também lê toda a lista de exclusões e pode regravar
  a evolução dos alunos (`atualizarEvolucao`, no máximo a cada 6 h por revisão).

## O que foi montado
- `tools/professor-presencial/montar.cjs`: monta o `professor.html` da **referência do manifesto** (hoje 1.12.394/500: pacote
  1.12.390 + #341 + #344 + #346 + #347, o que está no Xiaomi), conferindo o SHA-256 de cada arquivo com o manifesto e cada bloco
  antes/depois como o `UpdateAreaPatch`, e põe `modo-presencial.js` no começo do `<head>`. A saída fica fora do repositório.
  `professor.html` da referência: `d4456b4ce15ef0880146600f3909c2e8605ec2ee2030a4255a710f85ab388c5c`; protótipo:
  `ce48f1d5b3f49721d188875b81f74841ebab4131495938eeefbc19a54567239a` (muda a cada ajuste do trecho; o montador mostra o atual).
- `tools/professor-presencial/modo-presencial.js` (o "modo presencial"):
  1. **Nada é gravado:** toda escrita no `localStorage` fica na memória da aba e some ao recarregar.
  2. **Só treinos e só presenciais:** sem barra de navegação, avisos, cadastro, importação, cópia de ficha e filtro de tipo
     (preso em Presencial). Títulos: "Treino presencial" / "Alunos presenciais". Faixa "Protótipo do modo presencial — nada é salvo".
  3. **A ficha não muda:** somem e ficam bloqueados (respondem com aviso, mesmo chamados por outro caminho): criar ficha, editar
     treino, orientações/excluir treino, reordenar, + exercício, editar exercício, técnica, importar por PDF/texto, inativar,
     ocultar do aluno.
  4. **Leve:** as telas escondidas (painel, hoje, semana, alunos, financeiro, reposições, histórico, horários) não são redesenhadas.
     No navegador não há conta do professor nem ponte Android, então a publicação das fichas e os alarmes nativos não rodam.
  Fica igual: abrir ficha e treino, iniciar, cronômetro da aula, cronômetro livre, séries, carga, repetições, "Último treino",
  descanso (o cartão flutuante dentro da página), dupla, instruções, observação do aluno, finalizar com esforço e peso, Evolução.

## Testes (Chromium, dados fictícios)
- `equipe/testes/professor-presencial/presencial-chrome.cjs`: **14/14**. Só os 3 presenciais (o online some); sem navegação;
  ficha e treino sem botões de montagem; 4 funções de montagem recusadas; treino completo (carga 22,5, série, finalizar) e "Último
  treino" ao reabrir; volta ao app com **0** fichas montadas e alarmes `web`; **localStorage real byte a byte igual** e nenhuma chave
  nova; recarregar apaga o treino; nenhum acesso à rede; sem erros de JavaScript.
  **Controle** (referência sem o modo presencial, com conta de professor falsa): reprova nos 8 itens que o modo muda (inclusive
  4 fichas montadas na volta e 2 chaves gravadas), o que prova que o teste enxerga a diferença.
- `equipe/testes/professor-presencial/medir-presencial.cjs` (CPU 4×, 15 presenciais, 10 com ficha de 10 treinos × 7 exercícios,
  mediana de 5; `resultados/rodada-1.json` e `rodada-2.json`). Faixa das duas rodadas:

| | APK 1.12.394 (ponte e conta falsas) | Referência no navegador | Protótipo presencial |
|---|---|---|---|
| Abertura: tarefas longas | 1149–1157 ms | 719–746 ms | 727–772 ms |
| Volta do bloqueio, ficha aberta | 607–626 ms (15 fichas montadas) | 263–273 ms | **251–253 ms** |
| Iniciar treino | 307–313 ms | 298–306 ms | **142–144 ms** |
| Volta do bloqueio, **treino ativo** | 261–271 ms | 251–259 ms | **233–245 ms** |
| Marcar série | 264–274 ms | 177–182 ms | 174–175 ms |
| Memória JS | 7,9–10,4 MB | 8,2 MB | 7,5–7,6 MB |

## Leitura honesta dos números
- No caso que o Tiago sente (**voltar do bloqueio com o treino ativo**), o JavaScript do protótipo é só ~10% mais leve que o do APK:
  a correção C já tirou a publicação das fichas nesse momento. O grande ganho do protótipo é com a ficha aberta **sem** treino
  (−59%), ao iniciar o treino (−54%) e ao marcar a série (−35%; quase todo pelo ambiente sem ponte/publicação, não pelo modo).
- Com a 1.12.393 instalada o Tiago relatou "Aparelho tá a mesma coisa", e no Chromium o JavaScript da volta já está em ~260 ms.
  Isso aponta para custo **fora do JavaScript** no APK (WebView, trabalho nativo do `onResume`, alarmes em Java). **Hipótese, não
  medida:** confiança média. O relatório do diagnóstico (#347, Mais → Copiar relatório) responde isso direto, e o teste do protótipo
  no Chrome do Xiaomi também: se no Chrome não travar, a causa é o APK, e o app presencial pela internet resolve.
- Nenhum número aqui vale para o Xiaomi; vale a proporção.

## O que o protótipo NÃO tem (e o que perde no navegador)
- **Sem login e sem nuvem**: lê a agenda que estiver no navegador (no teste, fictícia). Ler da conta e gravar o treino é a etapa 3
  (login do professor, Firebase: área protegida, precisa de autorização).
- **Sem gravar** o treino: de propósito.
- No navegador não há: a janela de descanso por cima de outros apps e da tela bloqueada (recurso do Android), os alarmes nativos
  da aula, o vídeo embutido nativo nem os sons personalizados pelo Android. O descanso dentro da página funciona.
- Precisa de internet para abrir (o site não tem service worker).

## Próximos passos (cada um com autorização do Tiago)
1. Colar o relatório do diagnóstico (#347) para saber se o travamento do APK é JavaScript ou nativo.
2. Testar o protótipo no Chrome do Xiaomi: exige publicar a página num endereço (publicar = autorização). Com dados fictícios.
3. Etapa 3: login do professor + leitura da agenda da conta + gravação do treino finalizado pela sincronização existente (reunião
   de três vias), com teste no emulador do Firebase antes de qualquer uso real.

## Reverter
Nada foi instalado, assinado nem publicado. Apagar `tools/professor-presencial/` e `equipe/testes/professor-presencial/`.

## Depois deste relatório
O protótipo foi publicado num canal separado, testado pelo Tiago no Xiaomi (“não travou”) e ligado à conta. Ver `equipe/ESTADO.md`, 21/12/2026.

# Armazenamento físico das atualizações no aparelho

20/12/2026 · Claude · pedido do Tiago: verificar se o app acumula pacotes completos, cópias, correções antigas ou temporários a cada instalação.

**Método:** leitura do código Java da `main` (`a12b683`): `UpdateManager`, `UpdateArchive`, `UpdateDownloads`, `UpdateStorage`, `AndroidInstaller`,
`MainActivity`, `NativeStore`, `NativeMirror`, `ReceiptTextReader`. Nenhum arquivo foi lido no aparelho e nada foi apagado. Os tamanhos são dos
arquivos do repositório, não do Xiaomi. Para medir no aparelho: Configurações → Apps → Agenda Personal → Armazenamento (dados e cache separados).

## 1. Resposta direta

- **Pacotes completos não acumulam.** O app guarda no máximo **dois**: a versão em uso e a anterior (cerca de 22 MB cada). Cada instalação
  substitui a anterior pela que estava em uso, e a mais antiga é descartada.
- **Correções por área acumulam, mas são pequenas.** A pasta `modular/` nunca é limpa. As 17 correções por área que existem hoje somam 0,4 MB
  (a maior tem 89 KB), então mesmo centenas delas ficam em poucos MB. Isso corrige o que eu disse em 19/12, quando a apontei como o ponto principal.
- **O que cresce sem limite é o cache da câmera.** Cada vez que uma tela pede imagem, o app cria um arquivo em `cache/camera` e nunca o apaga,
  mesmo quando a foto vem da galeria (o arquivo fica vazio). Cada foto tirada fica inteira, com alguns MB.
- **O maior arquivo redundante é o instalador do APK:** cerca de 59 MB em `cache/android-installer`, que só é apagado no próximo download de APK.
- **O histórico da Conferência** (texto no armazenamento da página) não pesa: cem registros ficam em algumas centenas de KB.

## 2. Arquivo por arquivo

Pasta interna `files/updates/` (só o app acessa):

| Arquivo | O que guarda | Quando muda | Quando sai | Acumula? |
|---|---|---|---|---|
| `active.json` | Pacote em uso, ~22 MB | Substituído a cada instalação ou restauração | Ao voltar para a versão do APK | Não |
| `previous.json` | Pacote anterior, ~22 MB, usado em “Restaurar versão anterior” e na reversão automática | Recebe o `active.json` antes de cada instalação | Depois de uma restauração manual confirmada | Não |
| `release-before-manual-restore.json` | Cópia temporária durante uma restauração manual | Só durante a restauração | Ao confirmar a abertura ou ao desfazer | Não |
| `verified-release.json` | Versão, sequência, hash e data da última abertura confirmada (poucos bytes) | A cada abertura confirmada | Nunca (é sobrescrito) | Não |
| `data-before-update.json` | **Cópia de todo o armazenamento da página** (alunos, fichas, histórico, fotos) tirada antes de cada instalação | A cada instalação | Nunca (é sobrescrito na próxima) | Não, mas duplica os dados |
| `legacy-storage.json` | Cópia única dos dados da época em que o conteúdo vinha só do APK, feita na primeira migração | Uma vez | Nunca | Não, mas é uma cópia antiga |
| `modular/<id>-<assinatura>.json` e `.undo` | Cada correção por área instalada e sua reversão | A cada correção por área | Nunca | **Sim**, pequeno |

Cache (`cache/`, que o Android pode limpar sozinho quando falta espaço):

| Pasta | O que guarda | Limpeza no código | Acumula? |
|---|---|---|---|
| `camera/` | Arquivo `avaliacao_*.jpg` criado a cada abertura do seletor de imagem | Nenhuma | **Sim**: foto inteira quando a câmera é usada, arquivo vazio quando não é |
| `android-installer/` | APK baixado e verificado, ~59 MB | Apagado só no próximo download de APK ou em erro | Não, mas fica um de 59 MB |
| `update-downloads/` | Cópia preparada para exportar uma atualização | Diário `pending.json`, limpo na abertura seguinte | Não |
| `shared/` | Arquivos para abrir ou compartilhar (PDF, comprovante) | Nenhuma; o mesmo nome é sobrescrito | Sim, um arquivo por nome diferente |
| `receipt-ocr-*.tmp` | Leitura de comprovante | Apagado no fim | Não |

Preferências dos alarmes (arquivo de `SharedPreferences` do `AlarmStore`, só o app acessa). **Acréscimo de 21/12/2026:**

| Chave | O que guarda | Quando muda | Quando sai | Acumula? |
|---|---|---|---|---|
| `agenda_snapshot` | Retrato da agenda para reprogramar depois de reiniciar o telefone (~25 KB com 30 alunos) | A cada sincronização em que a agenda mudou | Sobrescrito | Não |
| `plan_<chave>` | Cada alarme programado (aula, mensalidade, cronômetro, descanso) | Quando o horário do alarme muda | Ao cancelar o alarme | Não |
| `delivered_<aula ou payment:aluno>\|<data>` e `delivered_signature_…` | Marca de “este aviso já foi entregue” | A cada aviso entregue | **Nunca** | **Sim**: ~120 chaves por semana com 30 alunos e 2 aulas por semana |

Essas marcas pesam pouco em espaço (cerca de 1 MB em dois anos, ~14 mil chaves), mas pesam em tempo: cada sincronização copia o arquivo inteiro uma vez
por aula e até três por aluno com mensalidade, e qualquer mudança regrava o arquivo inteiro. Detalhes e medidas no
[relatório de 21/12](2026-12-21-claude-travamento-ficha-treino.md) (§3). **Não apagar:** sem a marca, o vencimento antigo parece nunca avisado e
volta a ser programado (o ChatGPT reproduziu com 61, 90 e 365 dias). A correção segura é ler o arquivo uma vez por sincronização (APK novo).

Dados de proteção da agenda, fora das atualizações (não mexer): `nstore/main.json`, `main.prev`, `reserve.json` (guardar a agenda no telefone)
e `mirror/<chave>.json` e `.prev`. São cópias de segurança dos dados. Não crescem com o número de atualizações.

Fora do app: `Downloads/Agenda Personal` recebe só o que o professor exporta. O app não apaga esses arquivos e não deve apagar.

## 3. Riscos de longo prazo (daqui a dois anos)

1. **Limite de 32 MB na cópia dos dados (`MAX_BYTES`).** A instalação grava `data-before-update.json` com esse limite. Se o armazenamento da página
   passar de 32 MB, a instalação falha com “Não foi possível salvar a atualização. A versão anterior foi mantida.” Antes disso, o próprio WebView
   costuma limitar o armazenamento da página a poucos MB por origem. **Confiança média** sobre o valor exato no Xiaomi: precisa medir. Fotos
   guardadas como texto dentro dos dados são o que mais aproxima desse limite. Este é o risco real de crescimento, maior que o das atualizações.
2. **Cache da câmera sem limite.** Com uso diário de avaliações com foto, chega a centenas de MB ao longo de meses, até o Android limpar o cache.
3. **APK de 59 MB esquecido no cache** depois de cada atualização do APK.
4. **Marcas de aviso entregue sem limite** (acréscimo de 21/12). Não ocupam espaço relevante, mas deixam cada sincronização de alarmes mais lenta
   com o tempo de uso. Não podem ser apagadas (as mensalidades antigas voltariam); a correção é na leitura, no APK (proposta D do relatório de 21/12).

## 4. Proposta de limpeza segura (não aplicada; precisa de APK novo e da sua autorização)

Todas as mudanças abaixo são no Java do APK, então ficam fora das atualizações por pacote e exigem gerar um APK novo. Nenhuma toca dados de alunos,
backups, Downloads, `nstore/` ou `mirror/`.

| # | Mudança | Ganho | Risco | Recomendação |
|---|---|---|---|---|
| A | Apagar o arquivo da câmera depois que a página recebe a imagem, e apagar `cache/camera` antigo ao abrir o app | Elimina o único crescimento sem limite | Baixo: a página já leu a imagem; o arquivo é só intermediário | **Fazer** |
| B | Apagar o APK de `cache/android-installer` depois que o Android confirma a instalação, ou na abertura seguinte com a versão nova | ~59 MB por atualização de APK | Baixo: o APK pode ser baixado de novo | **Fazer** |
| C | Limpar `cache/shared` ao abrir o app | Pequeno | Baixo: só serve para abrir ou compartilhar na hora | Fazer junto com A |
| D | Apagar em `modular/` as correções que não constam do pacote em uso nem do anterior | Poucos MB | Médio: a reversão individual de uma correção depende do `.undo` | Adiar; o ganho não justifica |
| E | Apagar `data-before-update.json` depois da abertura confirmada | Tamanho dos dados (desconhecido) | Médio: é a cópia usada se a nova versão não abrir; depois da confirmação o código não a usa mais, mas é uma cópia de dados pessoais | Só com a sua decisão explícita |
| G | Apagar marcas de aviso entregue com mais de 60 dias | Pequeno em MB | **Alto**: mensalidades antigas voltam a avisar (reproduzido pelo ChatGPT) | **Retirado. Não fazer** |
| F | Apagar `legacy-storage.json` | Tamanho dos dados antigos | É a cópia mais antiga dos seus dados | **Não fazer** sem você pedir |

**Não recomendado:** guardar mais de dois pacotes completos ou reduzir para um. Dois são o mínimo para ter reversão; cinco seriam ~110 MB sem ganho de segurança.

## 5. O que medir no Xiaomi

1. Armazenamento do app: dados e cache, antes e depois de instalar a 1.12.390.
2. Repetir depois de uma avaliação com foto e depois de abrir e fechar o seletor de imagem cinco vezes (deve crescer só o cache, como diz o terceiro item do §1).
3. Se o total de dados passar de 100 MB, me mandar o número: a conta acima diz que deveria ficar perto de 50 MB mais os seus dados.

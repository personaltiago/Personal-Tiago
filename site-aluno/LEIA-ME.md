# Site do aluno (Firebase Hosting, plano gratuito)

Decisão do Tiago (01/12/2026): APK só para o professor; aluno só pelo site instalável. Detalhes no documento do projeto
`claude/decisao-area-do-aluno-no-site-2026-12-01.md`.

- `montar.cjs <pacote.agenda.json> [saída]`: copia o `index.html` do pacote (sem alterá-lo) e injeta o bloco do site
  `ap-site-aluno-entrada`. O site deve ser montado só a partir de pacote **assinado** da cadeia.
- Etapa 1 (01/12, em revisão): entrada só para aluno, com o mesmo visual do app. Título "Área do aluno", botão principal
  "Entrar com o Google" e "Entrar com e-mail e senha" (há alunos com essa conta). Sem o cartão "Professor".
- Instalação pela tela inicial (02/12/2026): `montar.cjs` grava `manifest.webmanifest` e os ícones do app (`site-aluno/icones`, cópia
  dos `icon-*.png` da raiz) e põe o link no `<head>`. O service worker (abaixo) não é exigido para instalar.
- Aviso de versão nova (02/12/2026): bloco `ap-site-aluno-atualiza`, injetado só no site. Ao abrir, ao voltar para o app e a cada
  5 min, lê `/versao.json` (gravado pelo `montar.cjs`). Se a sequência no ar for maior que a da página: janela "Nova versão do
  aplicativo" (Atualizar agora = recarregar; "Agora não" esconde até voltar para o app) e o aviso "Atualização do aplicativo
  disponível" no sininho (`APnotifications.receiveUpdate`). Depois de recarregar, o sininho mostra "Aplicativo atualizado".
- Instalar ao abrir o link (02/12/2026): bloco `ap-site-aluno-instalar`. Fora do app instalado: Android/Chrome mostra uma tela com
  "Instalar" (abre a pergunta do sistema, `beforeinstallprompt`); dentro do WhatsApp (sem oferta de instalação) o botão abre o
  link no Chrome (intent, `?instalar=1`); sem oferta nem no Chrome = já instalado. iPhone: passo a passo com figuras (abaixo).
  Desde 02/12 11:11 (Tiago): no navegador ninguém usa o app — sem "continuar" (computador: "abra no celular"). Reserva de suporte:
  `?navegador=1` deixa usar no navegador. Prévia do link (og:) com o ícone AP, para o WhatsApp.
  Desde 23/12/2026 o bloco fica no `<head>` e, fora do app instalado, o resto do arquivo entra como texto escondido: o app não
  carrega por trás da tela de instalar, e a entrada dele não aparece mais antes das instruções. Por isso, teste que usa o app precisa
  abrir com `?navegador=1` ou simular o app instalado (`navigator.standalone`). Testes em `equipe/testes/navegador/site-instalar-direto/`:
  `sem-piscar-chrome.cjs` e, no motor do Safari, `sem-piscar-webkit.py`.
- Passo a passo do iPhone (23/12/2026): `instalar-iphone.cjs`, usado pelo bloco `ap-site-aluno-instalar`. Um passo por toque, só com o
  caminho do aparelho de quem abriu: iOS 26, iOS 27, até o iOS 18, iPad, Chrome e dentro de outro aplicativo. Se a Apple mudar os botões
  de lugar, é nele que se mexe (`PASSOS` e a escolha do `caminho`). Os passos precisam terminar acima do menu do iPhone, e a seta tem de
  cair no botão da barra; `guia-iphone-chrome.cjs`, na mesma pasta de testes, confere as duas coisas em 18 aparelhos. O link enviado aos
  alunos (`instalar.html`, no repositório `agenda-personal-distribuicao`) pula direto para esta tela quando é aberto num iPhone.
- Abrir sem internet (29/12/2026): `sem-internet.cjs`. Bloco `ap-site-aluno-sem-internet`, no `<head>`, e o arquivo `/sw.js`. O app
  instalado abre pela cópia da página, entra com o cadastro lido na última vez e mostra o treino guardado, com o aviso “Treino salvo neste
  aparelho. Aguardando conexão.”. O treino feito assim vai para o professor quando a rede volta. Com internet vale sempre o servidor: a
  página vem da rede primeiro, e aluno desligado ou excluído sai quando ela volta. Banco fora do ar e cota do dia esgotada também não tiram
  mais o aluno do app: ele treina com a cópia e o app volta a perguntar a cada minuto. Depende de o aluno estar conectado
  (próximo item) e ter aberto o app com internet uma vez depois da publicação. **Desligar:** `LIGADO = false` e publicar de novo; o
  `/sw.js` passa a ser o que se apaga dos celulares na abertura seguinte. Não apague o arquivo: os celulares que já têm a cópia continuariam com ela.
- Continuar conectado (29/12/2026): `fica-conectado.cjs`, bloco `ap-site-aluno-conectado`, no `<head>`. “Lembrar de mim” vem marcada. O
  botão do Google usa a mesma caixinha, sem mostrá-la, então quem entra por ele também continua conectado. A escolha é uma só por celular e
  vale para as duas entradas; para sair, Perfil → “Sair da conta”. Quem já usava o app entra mais uma vez e fica. A conta do professor não
  fica guardada no app do aluno, com a caixinha marcada ou não. **Desligar:** `LIGADO = false` e publicar de novo. Não tire o bloco: o motivo
  está no arquivo.
- Vencimento da mensalidade pela hora do servidor (29/12/2026): `hora-certa.cjs`, bloco `ap-site-aluno-hora`. O app decide o atraso pela data
  do celular; no site, passa a valer a hora que vem na resposta do `/versao.json`. Sem internet, vale a do celular, mas nunca antes da
  última hora que o servidor informou. **Desligar:** `LIGADO = false` no arquivo e publicar de novo.
- “Excluir conta” no Perfil (29/12/2026): `excluir-conta.cjs`, bloco `ap-site-aluno-excluir`. Penúltima opção. Depois de dois avisos, abre o
  WhatsApp do professor (`area.trainer.whatsapp`) com o pedido escrito; não apaga nada. `montar.cjs` para se “Sair da conta” mudar de lugar
  no pacote. Teste: `excluir-conta-chrome.cjs`, na pasta do item abaixo, também no CI.
- Testes das três em `equipe/testes/navegador/site-rede-e-hora/` (site montado, SDK do Firebase e regras de verdade, no emulador; login e
  dados fictícios): `fica-conectado-chrome.cjs`, `sem-internet-chrome.cjs`, `hora-certa-chrome.cjs` e, no motor do Safari,
  `sem-internet-webkit.py`. Os três primeiros rodam no CI (`verificar-seguranca.yml`). Os blocos se apoiam em nomes do pacote
  (`APloadFirebase`, `APBilling`, `APaccounts`, `agenda_remember_login_v1`, `usuarios/{uid}/treinos/atual`): se um pacote novo mudar a
  entrada do aluno, são estes testes que acusam.
- Ainda não feito: publicação pelo APK, tela acesa no treino e as adaptações
  web do site atual (login, Firebase, descanso).

## Publicar (etapa 2, em PR)
- `.github/workflows/publicar-site-aluno.yml`: só manual (Actions → "Publicar site do aluno" → versão). Baixa o arquivo assinado do
  pré-lançamento registrado no manifesto (criado pelo fluxo de assinatura), confere com `conferir-pacote.cjs` (aprovado e assinado
  no manifesto, proposto com o SHA-256 do manifesto, assinado sem a assinatura idêntico ao proposto), monta e publica em
  `agenda-personal-bdb58.web.app`.
- `.github/workflows/sincronizar-site-aluno.yml` (02/12/2026, pedido do Tiago): a cada 15 min compara a versão publicada pelo app
  (`/api/manifest` do servidor de distribuição) com a do site (`versao.json`, escrito pelo `montar.cjs`). Se mudou e a versão publicada
  é pacote completo aprovado e assinado da cadeia, dispara o "Publicar site do aluno" com ela. Fora da cadeia: só avisa.
- Segredo necessário: `FIREBASE_HOSTING_SA`, chave JSON de uma conta de serviço só com o papel "Administrador do Firebase Hosting".

## Dados do aluno
- Evolução, treinos enviados, feedback, fotos e áudios são atendidos no Firestore pela ponte do próprio pacote (`ap-servidor-firebase`, desde
  o 1.12.334). O desvio que o site tinha para o servidor do ChatGPT (`ap-site-aluno-api`) nunca mais era alcançado e saiu em 29/12/2026.
  `montar.cjs` recusa pacote anterior ao 1.12.334, que dependia daquele servidor.
- `sincronizar-site-aluno.yml` ainda aponta para lá, mas está desativado desde 03/12/2026. Não religar.

## Vigia (aviso de queda)
- Fora do GitHub, de propósito: o horário marcado do GitHub Actions nunca disparou neste repositório. O `sincronizar-site-aluno.yml` ficou
  ligado de 02/12 14:32 a 03/12 02:16 (UTC), de 15 em 15 minutos, e só tem execuções manuais.
- Serve qualquer vigia externo que confira a cada 5 minutos e avise no celular (UptimeRobot, plano grátis). Dois monitores do tipo
  “palavra-chave”, avisando quando a palavra **não** existir:
  1. `https://agenda-personal-bdb58.web.app/versao.json`, palavra `sequence`;
  2. `https://personaltiago.github.io/agenda-personal-distribuicao/cadastro-aluno.html`, palavra `Enviar cadastro`.
- **Nunca** vigiar o endereço principal do site: a página tem 4 MB (2,3 MB comprimida). A cada 5 minutos seriam de 20 a 36 GB por mês, e a
  cota grátis do Firebase é de 10 GB: o próprio vigia tiraria o site do ar.

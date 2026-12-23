# Site do aluno (Firebase Hosting, plano gratuito)

Decisão do Tiago (01/12/2026): APK só para o professor; aluno só pelo site instalável. Detalhes no documento do projeto
`claude/decisao-area-do-aluno-no-site-2026-12-01.md`.

- `montar.cjs <pacote.agenda.json> [saída]`: copia o `index.html` do pacote (sem alterá-lo) e injeta o bloco do site
  `ap-site-aluno-entrada`. O site deve ser montado só a partir de pacote **assinado** da cadeia.
- Etapa 1 (01/12, em revisão): entrada só para aluno, com o mesmo visual do app. Título "Área do aluno", botão principal
  "Entrar com o Google" e "Entrar com e-mail e senha" (há alunos com essa conta). Sem o cartão "Professor".
- Instalação pela tela inicial (02/12/2026): `montar.cjs` grava `manifest.webmanifest` e os ícones do app (`site-aluno/icones`, cópia
  dos `icon-*.png` da raiz) e põe o link no `<head>`. Sem service worker (o Chrome no celular não exige desde a versão 108).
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

## Dados do aluno (servidor do site de distribuição)
- Registros do professor (evolução), treinos enviados, feedback, fotos e áudios do aluno ficam no servidor do site de distribuição
  (ChatGPT Sites). No site do Firebase, o bloco `ap-site-aluno-api` leva os endereços relativos `/api/…` do aluno para lá.
- Para funcionar, esse servidor precisa aceitar a origem `https://agenda-personal-bdb58.web.app` (CORS). Pedido a ser feito no
  ChatGPT. Sem isso, essas partes mostram "Não foi possível atualizar", como antes, sem perder dados.

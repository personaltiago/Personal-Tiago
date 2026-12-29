'use strict';
// Monta o site do aluno (Firebase Hosting, plano gratuito) a partir de um pacote .agenda.json ASSINADO da cadeia.
// Decisão do Tiago (01/12/2026): APK só para o professor; aluno só pelo site instalável. Ver
// claude/decisao-area-do-aluno-no-site-2026-12-01.md no projeto.
// Etapa 1 (pedido de 01/12 23:44, "1" às 23:46): entrada igual à do app, só para aluno, sem o cartão "Professor".
// O pacote não é alterado: o site injeta um bloco próprio (ap-site-aluno-entrada) só na cópia servida.
// Uso: node site-aluno/montar.cjs <pacote.agenda.json> [pasta-de-saida]
const fs = require('node:fs'), path = require('node:path');
const { aplicarMargemSuperior } = require('./ajuste-tela.cjs');
const { aplicarAlarmeDescanso } = require('./descanso-alarme.cjs');
const { GUIA_IPHONE } = require('./instalar-iphone.cjs');
const { BLOCO_HORA } = require('./hora-certa.cjs');
const { BLOCO_SEM_INTERNET, SERVICO } = require('./sem-internet.cjs');

// O servidor dos dados do aluno (registros do professor, treinos enviados, feedback, fotos e áudios) continua sendo o do site de
// distribuição. No site do Firebase, os endereços relativos /api/… do aluno são levados para lá. O servidor precisa aceitar a origem
// do site novo (CORS); sem isso as chamadas falham como antes, sem perder dados.
const API = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';
const BLOCO_API = `<script id="ap-site-aluno-api">(function(){
'use strict';
var API=${JSON.stringify(API)},ALUNO=/^\\/api\\/(student-workouts?|student-photos?|student-evolution|feedback-(request|inbox|submit)|workout-audio)(\\/[a-z0-9-]+)*$/,base=window.fetch.bind(window);
window.fetch=function(input,init){
  try{
    var url=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,location.href);
    if(url.origin===location.origin&&ALUNO.test(url.pathname)){
      var alvo=API+url.pathname+url.search;
      return base(typeof input==='string'||input instanceof URL?alvo:new Request(alvo,input),init);
    }
  }catch(e){}
  return base(input,init);
};
})();</script>`;

const BLOCO = `<style id="ap-site-aluno-entrada-css">
.screen .choices,.screen .divider{display:none!important}
.screen .main{padding-top:clamp(18px,7vh,64px)!important}
.screen .main .heading{margin-bottom:28px}
#apGoogleAccess{border-color:#e83e8c!important;background:linear-gradient(135deg,rgba(232,62,140,.24),rgba(232,62,140,.05))!important}
#apSiteEmail{display:block;width:100%;margin:14px 0 0;padding:15px 18px;border-radius:18px;border:1px solid rgba(255,255,255,.16);background:transparent;color:inherit;font:inherit;font-size:16px;opacity:.86;cursor:pointer}
#apSiteEmail:focus-visible{outline:2px solid #e83e8c;outline-offset:3px}
#apSiteSoAluno{margin:14px 4px 0;font-size:13px;line-height:1.45;text-align:center;opacity:.62}
</style><script id="ap-site-aluno-entrada">(function(){
'use strict';
// Site do aluno: um caminho só. Google em destaque; e-mail e senha continuam (há alunos com essa conta).
function montar(){
  const main=document.querySelector('.screen .main');if(!main||document.getElementById('apSiteEmail'))return;
  const h=main.querySelector('.heading h1'),p=main.querySelector('.heading p');
  if(h)h.textContent='Área do aluno';
  if(p)p.textContent='Acesse seus treinos, evolução e informações.';
  const google=document.getElementById('apGoogleAccess');if(!google)return;
  const email=document.createElement('button');email.type='button';email.id='apSiteEmail';email.textContent='Entrar com e-mail e senha';
  email.addEventListener('click',()=>{if(typeof window.showLogin==='function')window.showLogin('Aluno')});
  const nota=document.createElement('p');nota.id='apSiteSoAluno';nota.textContent='Esta é a área do aluno. O professor usa o aplicativo próprio.';
  const status=document.getElementById('apGoogleStatus');
  (status||google).after(email);email.after(nota);
  const original=window.showLogin;
  if(typeof original==='function')window.showLogin=function(role){return original.call(this,'Aluno')};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',montar,{once:true});else montar();
})();</script>`;

// Instalar na tela inicial (Chrome/Android e iPhone): manifesto com nome, ícones e modo app. Os ícones são os do app
// (site-aluno/icones, cópia dos ícones da raiz). O service worker (sem-internet.cjs) não é exigido para instalar: serve para abrir sem
// internet.
const INSTALAVEL = '<link rel="manifest" href="/manifest.webmanifest">'
  + '<link rel="icon" type="image/png" sizes="64x64" href="/icon-64.png">'
  + '<link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">'
  + '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">'
  + '<meta name="apple-mobile-web-app-title" content="Agenda Personal">'
  + '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
  // Prévia do link no WhatsApp (foto do ícone AP, título e texto), como o link antigo do github.io.
  + '<meta property="og:type" content="website"><meta property="og:site_name" content="Agenda Personal">'
  + '<meta property="og:title" content="Agenda Personal — Instale no seu celular">'
  + '<meta property="og:description" content="Toque para abrir e instalar o app do aluno.">'
  + '<meta property="og:url" content="https://agenda-personal-bdb58.web.app/">'
  + '<meta property="og:image" content="https://agenda-personal-bdb58.web.app/icon-512.png">'
  + '<meta property="og:image:width" content="512"><meta property="og:image:height" content="512">'
  + '<meta name="description" content="Toque para abrir e instalar o app do aluno.">';

// Instalar direto ao abrir o link (pedido do Tiago, 02/12/2026 10:40 e 10:48): fora do app instalado, aparece uma tela com um
// botão "Instalar". No Chrome do Android o botão abre a pergunta do próprio sistema (beforeinstallprompt); nenhum site instala sem
// esse toque. Dentro do WhatsApp (janela de navegador do app, onde o Android não oferece instalação) o botão abre o link no Chrome
// (intent), e lá a pergunta aparece. No iPhone a Apple não deixa o site abrir a instalação: a tela ensina os toques, com figuras
// (instalar-iphone.cjs).
// Aberto pelo ícone (já instalado): nada aparece. Pedido de 11:11: no navegador ninguém usa o app, só instala — a tela não tem
// "continuar". Reserva só para o Tiago (suporte): o endereço com ?navegador=1 deixa usar no navegador.
// Sem piscar (vídeo do Tiago no iPhone, 23/12/2026): este bloco ficava no fim do arquivo de 4 MB, e o app solta a tela de entrada
// na metade dele, assim que o login responde que não há ninguém conectado. Entre um ponto e outro aparecia "Como deseja acessar?",
// com o cartão Professor e os botões funcionando: 0,2 s no vídeo, segundos em internet lenta. Agora o bloco fica no <head>, decide
// antes do primeiro desenho e, quando é para instalar, o resto do arquivo entra como texto escondido (<plaintext>): o app não
// carrega por trás, então não há o que piscar. Continuam carregando o app como antes: aberto pelo ícone, ?navegador=1 e o cadastro
// público (?cadastro=1, que abre por cima desta tela).
const BLOCO_INSTALAR = `<script id="ap-site-aluno-instalar">(function(){
'use strict';
var modo=window.matchMedia?window.matchMedia('(display-mode: standalone)'):null;
function instalado(){return !!modo&&modo.matches||window.navigator.standalone===true}
if(instalado())return;
if(/[?&]navegador=1(&|$)/.test(location.search))return;
var ua=navigator.userAgent||'',ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),andr=/Android/i.test(ua);
var veioDoIntent=/[?&]instalar=1(&|$)/.test(location.search);
var pedido=null,ofereceu=false,tela=null,carregou=false,VERDE='#a8f03c';
// Fim do carregamento: só depois dele o navegador pode oferecer a instalação.
function aoCarregar(f){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',f,{once:true});else f()}
function navegar(u){if(typeof window.__apNavegar==='function')return window.__apNavegar(u);location.href=u}
function abrir(html,estilo,classe){
  if(tela&&tela.isConnected)tela.remove();
  tela=document.createElement('div');tela.id='apSiteInstalar';tela.className=classe||'';tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-labelledby','apSiteInstalarT');
  tela.style.cssText='position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147482980;background:radial-gradient(120% 60% at 50% 0%,rgba(168,240,60,.16),transparent 60%),#07080a;color:#f3f5f0;overflow:auto;'+estilo;
  tela.innerHTML=html;
  (document.body||document.documentElement).appendChild(tela);
}
function base(conteudo,pular){
  abrir('<div style="width:100%;max-width:360px"><img src="/icon-192.png" alt="" width="112" height="112" style="display:block;margin:0 auto 22px;border-radius:26px;box-shadow:0 10px 40px rgba(168,240,60,.25)">'
   +'<h1 id="apSiteInstalarT" style="margin:0 0 8px;font-size:26px;line-height:1.2">Agenda Personal</h1>'+conteudo
   +(pular?'<button type="button" data-i="pular" style="margin-top:18px;border:0;background:transparent;color:#8d9188;font-size:14px;min-height:40px">'+pular+'</button>':'')+'</div>',
   'display:flex;align-items:center;justify-content:center;padding:28px 22px;font-family:Roboto,Arial,sans-serif;text-align:center');
  var b=tela.querySelector('[data-i="pular"]');if(b)b.onclick=fechar;
}
function fechar(){if(tela){tela.remove();tela=null}}
var botao='<button type="button" data-i="instalar" style="display:block;width:100%;min-height:56px;border:0;border-radius:16px;background:'+VERDE+';color:#0b0d08;font-size:18px;font-weight:800;box-shadow:0 8px 28px rgba(168,240,60,.35)">Instalar</button>';
// Abre este mesmo endereço no Chrome (sai da janela do WhatsApp). Sem o Chrome, o Android usa o navegador padrão.
function abrirNoChrome(){
  var alvo=location.host+location.pathname+'?instalar=1';
  navegar('intent://'+alvo+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent('https://'+alvo)+';end');
}
function telaAndroid(){
  base('<p style="margin:0 0 26px;font-size:16px;line-height:1.45;color:#c4c8bf">Instale o app do aluno no seu celular.</p>'+botao);
  var b=tela.querySelector('[data-i="instalar"]');
  // Tocar antes de o Chrome poder oferecer a instalação só reabriria a página do zero: o botão espera, apagado.
  b.disabled=!carregou&&!pedido;
  if(b.disabled)setTimeout(function(){if(b.disabled)b.textContent='Carregando…'},1200);
  b.onclick=function(){
    var p=pedido;
    if(!p){abrirNoChrome();return}
    pedido=null;p.prompt();
    Promise.resolve(p.userChoice).then(function(r){if(r&&r.outcome==='accepted')pronto()}).catch(function(){});
  };
}
function pronto(){
  base('<p style="margin:0;font-size:17px;line-height:1.5;color:#c4c8bf">Pronto! O app está sendo instalado.<br>Abra pelo ícone <b style="color:'+VERDE+'">AP</b> na sua tela inicial.</p>');
}
function jaInstalado(){
  base('<p style="margin:0;font-size:17px;line-height:1.5;color:#c4c8bf">O app já está instalado neste celular.<br>Abra pelo ícone <b style="color:'+VERDE+'">AP</b> na sua tela inicial.</p>');
}
// O Chrome não abriu a pergunta (já recusou antes, celular com pouco uso do site, Chrome antigo…): passos pelo menu ⋮.
// Antes este caso dizia "já está instalado" sem conferir, e a aluna com o app antigo do ChatGPT ficou sem conseguir instalar
// (Tiago, 02/12/2026 18:22). Agora só diz "já instalado" quando o próprio Chrome confirma (getInstalledRelatedApps).
function menuChrome(){
  var pontos='<b style="display:inline-block;padding:0 6px;border-radius:6px;background:#2a2e27">⋮</b>';
  var passo=function(n,t){return '<div style="display:flex;gap:12px;align-items:center;text-align:left;padding:14px 16px;margin-top:10px;border-radius:14px;background:#14161a;border:1px solid #2a2e27"><b style="flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:'+VERDE+';color:#0b0d08">'+n+'</b><span style="font-size:15.5px;line-height:1.4">'+t+'</span></div>'};
  base('<p style="margin:0 0 14px;font-size:16px;line-height:1.45;color:#c4c8bf">Para instalar pelo Chrome:</p>'
   +passo(1,'Toque nos três pontinhos '+pontos+' no canto de cima do Chrome')
   +passo(2,'Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>')
   +passo(3,'Confirme em <b>Instalar</b>')
   +'<p style="margin:18px 0 0;font-size:14px;line-height:1.45;color:#8d9188">Já instalou? Abra pelo ícone <b style="color:'+VERDE+'">AP</b> na sua tela inicial. Não precisa apagar o app antigo.</p>');
}
function semOferta(){
  var g=navigator.getInstalledRelatedApps;
  if(typeof g!=='function')return menuChrome();
  Promise.resolve(g.call(navigator)).then(function(l){if(ofereceu)return;if(l&&l.length)jaInstalado();else menuChrome()}).catch(function(){if(!ofereceu)menuChrome()});
}
${GUIA_IPHONE}
function iphone(){
  abrir(guiaIphone(ua,Math.min(screen.width,screen.height)).html,'','gi');
  // As figuras e o balão parecem botões, e quem não conhece toca neles: o balão responde e leva ao botão de verdade.
  var balao=tela.querySelector('.gi-balao'),volta=0;
  if(balao)balao.onclick=tela.querySelector('ol').onclick=function(){
    balao.classList.add('gi-tocou');clearTimeout(volta);volta=setTimeout(function(){balao.classList.remove('gi-tocou')},4500);
  };
  var copiar=tela.querySelector('[data-i="copiar"]');
  if(copiar)copiar.onclick=function(){
    copiarTexto(location.origin+'/?instalar=1').then(function(){copiar.textContent='Link copiado'},function(){copiar.textContent='Não deu para copiar'});
  };
}
function copiarTexto(texto){
  if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(texto);
  var c=document.createElement('textarea');c.value=texto;c.setAttribute('readonly','');c.style.cssText='position:fixed;top:0;opacity:0';
  tela.appendChild(c);c.select();c.setSelectionRange(0,texto.length);
  var foi=false;try{foi=document.execCommand('copy')}catch(e){}c.remove();
  return foi?Promise.resolve():Promise.reject();
}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();pedido=e;ofereceu=true;if(andr||!ios)telaAndroid()});
window.addEventListener('appinstalled',function(){pedido=null;pronto()});
// Na espera pela oferta do Chrome, só o ícone e o nome: o lugar do texto fica guardado, para nada pular quando ele entrar.
function computador(espera){
  base('<p style="margin:0;font-size:17px;line-height:1.5;color:#c4c8bf'+(espera?';visibility:hidden':'')+'">O app do aluno é para o celular.<br>Abra este link no seu celular e instale.</p>');
}
function iniciar(){
  if(ios)return iphone();
  // Android: a tela aparece logo. Se 2,5 s depois de carregar o navegador não oferecer a instalação, é uma janela sem instalação
  // (WhatsApp) e o botão abre o Chrome; se já viemos do Chrome e ele não oferece: "já instalado" só se o Chrome confirmar,
  // senão os passos pelo menu ⋮ do Chrome.
  if(andr)telaAndroid();else computador(true);
  aoCarregar(function(){
    carregou=true;
    var b=tela.querySelector('[data-i="instalar"]');
    if(b){b.disabled=false;b.textContent='Instalar'}
    // "ofereceu", e não "pedido": quem toca em Instalar logo já gastou o pedido, e o "Pronto!" seria trocado pelos passos do menu.
    setTimeout(function(){if(ofereceu)return;if(!andr)computador();else if(veioDoIntent)semOferta()},2500);
  });
}
// Aberto pelo ícone, mas o navegador só avisou depois desta decisão: o app não carregou, então abre de novo direto nele.
function conferirInstalado(){if(instalado())location.replace(location.pathname+'?navegador=1')}
// Os pontos, numa caixa de 1 px atrás da tela, são para o Safari: ele segura o primeiro desenho até a página passar de 200 letras à
// vista ou acabar de baixar, e as do Android têm menos. Sem eles a tela só surgia no fim do arquivo (medido: 2 s, contra 0,04 s).
if(new URL(location.href).searchParams.get('cadastro')!=='1')try{
  document.write('<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#08070c"><title>Agenda Personal</title>'
   +'<style>*{box-sizing:border-box}html,body{margin:0;background:#07060a;overscroll-behavior-y:none}button{font-family:inherit;cursor:pointer}button:disabled{opacity:.45;cursor:default}</style>'
   +'<body><div aria-hidden="true" style="position:absolute;width:1px;height:1px;overflow:hidden">'+Array(301).join('.')+'</div><plaintext style="display:none">');
}catch(e){}
// Já existe <body>: o app ficou de fora e a tela entra agora. Senão (cadastro público), entra no fim, como antes.
if(document.body){
  iniciar();
  if(modo&&modo.addEventListener)modo.addEventListener('change',conferirInstalado);
  aoCarregar(conferirInstalado);
}else aoCarregar(iniciar);
window.APSiteInstalar=Object.freeze({android:telaAndroid,iphone:iphone});
})();</script>`;
const MANIFESTO = {
  id: '/', name: 'Agenda Personal', short_name: 'Agenda Personal',
  // Permite ao Chrome confirmar se este app já está instalado (getInstalledRelatedApps), em vez de adivinhar.
  related_applications: [{platform: 'webapp', url: 'https://agenda-personal-bdb58.web.app/manifest.webmanifest'}],
  description: 'Área do aluno: treinos, evolução, agenda e pagamentos.',
  lang: 'pt-BR', start_url: '/', scope: '/', display: 'standalone', orientation: 'portrait',
  background_color: '#08070c', theme_color: '#08070c',
  icons: [
    {src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
    {src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
    {src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable'},
    {src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'}
  ]
};
function copiarIcones(saida) {
  const pasta = path.join(__dirname, 'icones');
  for (const nome of fs.readdirSync(pasta).filter(n => /^icon-[a-z0-9-]+\.png$/.test(n))) fs.copyFileSync(path.join(pasta, nome), path.join(saida, nome));
  fs.writeFileSync(path.join(saida, 'manifest.webmanifest'), JSON.stringify(MANIFESTO, null, 1) + '\n');
}

// Aviso de versão nova (pedido do Tiago, 02/12/2026 10:17): ao abrir, ao voltar para o app e a cada 5 min, o site lê /versao.json.
// Se o site no ar tem sequência maior que a desta página, mostra "Nova versão do aplicativo" com "Atualizar agora" (recarrega)
// e põe o mesmo aviso no sininho do aluno (APnotifications.receiveUpdate, o aviso "app-available" que o app já tem).
// Atualização só do app do professor (index.html do pacote igual) não gera aviso para o aluno.
// "Agora não" só esconde até a próxima vez que o app for aberto ou voltar da segunda tela (para não recarregar no meio do treino).
function blocoAtualiza(versao, sequencia, indice) {
  return `<script id="ap-site-aluno-atualiza">(function(){
'use strict';
var ATUAL={version:${JSON.stringify(versao)},sequence:${Number(sequencia)},indice:${JSON.stringify(indice)}};
window.__AP_SITE_ALUNO=true;window.__AP_SITE_VERSAO=ATUAL;
var nova=null,adiado=0,tela=null;
// Mesma cor de tema que o Início usa (APStudentTheme), com o escolhido nas preferências como reserva.
function cor(){try{var p=typeof prefs==='function'?prefs():{},c=(window.APStudentTheme&&window.APStudentTheme.color&&window.APStudentTheme.color(p))||p.color;if(/^#[0-9a-f]{6}$/i.test(c||''))return c}catch(e){}return '#f52283'}
function escuro(h){var r=parseInt(h.substr(1,2),16),g=parseInt(h.substr(3,2),16),b=parseInt(h.substr(5,2),16);return (0.299*r+0.587*g+0.114*b)>165}
function recarregar(){try{sessionStorage.setItem('ap-site-atualizando',String(nova&&nova.sequence||''))}catch(e){}location.reload()}
// Sempre informa a versão desta página: depois de atualizar, o aviso antigo fica como resolvido e entra "Aplicativo atualizado".
function sininho(){
  if(!window.APnotifications||typeof window.APnotifications.receiveUpdate!=='function')return;
  try{window.APnotifications.receiveUpdate({installedSequence:ATUAL.sequence,installedVersion:ATUAL.version,manifest:nova?{available:true,sequence:nova.sequence,version:nova.version}:null})}catch(e){}
}
// "Baixar atualização" no sininho: no site, atualizar é recarregar a página.
function trocarAbrir(){
  var a=window.APaccounts;if(!a||a.__apSiteAtualiza)return;
  try{var c=Object.assign({},a);c.__apSiteAtualiza=true;c.openUpdates=function(){if(nova)return recarregar();try{return a.openUpdates.apply(a,arguments)}catch(e){}};window.APaccounts=Object.freeze(c)}catch(e){}
}
function mostrar(){
  if(!nova||Date.now()<adiado)return;
  if(document.getElementById('apStudentAccessBlocked')&&!document.getElementById('apStudentAccessBlocked').hidden)return;
  if(tela&&tela.isConnected)return;
  var ac=cor(),fg=escuro(ac)?'#111':'#fff';
  tela=document.createElement('div');tela.id='apSiteAtualiza';tela.setAttribute('role','dialog');tela.setAttribute('aria-modal','true');tela.setAttribute('aria-labelledby','apSiteAtualizaT');
  tela.style.cssText='position:fixed;inset:0;z-index:2147482990;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(4,4,8,.78);font-family:Roboto,Arial,sans-serif';
  tela.innerHTML='<div style="width:100%;max-width:360px;padding:24px 20px 18px;border-radius:20px;background:#14131a;border:1.5px solid '+ac+';box-shadow:0 0 28px '+ac+'55;color:#f4f2f7;text-align:center">'
   +'<div style="width:56px;height:56px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:'+ac+'26;color:'+ac+'"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.6L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.6l1.7-2.1M20 20v-4.5h-4.5"/></svg></div>'
   +'<h2 id="apSiteAtualizaT" style="margin:0 0 8px;font-size:21px;line-height:1.25">Nova versão do aplicativo</h2>'
   +'<p style="margin:0 0 18px;font-size:15px;line-height:1.45;color:#c9c6d2">Atualize agora para ter as últimas melhorias. Leva só alguns segundos e seus dados continuam salvos.</p>'
   +'<button type="button" data-a="sim" style="display:block;width:100%;min-height:50px;border:0;border-radius:13px;background:'+ac+';color:'+fg+';font-size:16px;font-weight:700">Atualizar agora</button>'
   +'<button type="button" data-a="nao" style="display:block;width:100%;min-height:44px;margin-top:8px;border:0;background:transparent;color:#a9a5b4;font-size:14px">Agora não</button></div>';
  tela.querySelector('[data-a="sim"]').onclick=recarregar;
  tela.querySelector('[data-a="nao"]').onclick=function(){adiado=Date.now()+4*60*1000;tela.remove();tela=null};
  document.body.appendChild(tela);
  try{tela.querySelector('[data-a="sim"]').focus({preventScroll:true})}catch(e){}
}
function conferir(){
  var u='/versao.json?t='+Date.now();
  // A mesma resposta traz a hora do servidor, usada no vencimento da mensalidade (hora-certa.cjs).
  fetch(u,{cache:'no-store'}).then(function(r){if(window.APSiteHora)window.APSiteHora.receber(r);return r.ok?r.json():null}).then(function(v){
    if(!v||!Number.isSafeInteger(v.sequence)||v.sequence<=ATUAL.sequence)return;
    // Mudança só do app do professor (a página do aluno é a mesma): sem aviso; a versão nova entra na próxima abertura.
    if(v.indice&&v.indice===ATUAL.indice)return;
    nova={version:String(v.version||'').slice(0,40),sequence:v.sequence};
    trocarAbrir();sininho();mostrar();
  }).catch(function(){});
}
function iniciar(){
  try{var s=sessionStorage.getItem('ap-site-atualizando');if(s){sessionStorage.removeItem('ap-site-atualizando')}}catch(e){}
  conferir();
  window.addEventListener('ap-student-ready',function(){trocarAbrir();sininho()});
  document.addEventListener('visibilitychange',function(){if(!document.hidden){adiado=0;conferir()}});
  window.addEventListener('online',conferir);
  setInterval(conferir,5*60*1000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar,{once:true});else iniciar();
})();</script>`;
}

function montar(pacotePath, saida) {
  const pacote = JSON.parse(fs.readFileSync(pacotePath, 'utf8'));
  if (!pacote.agendaSignature) console.warn('aviso: pacote sem assinatura — use só para prévia, nunca para publicar.');
  const originalHtml = pacote.files['index.html'];
  // Alarme do fim do descanso com a tela bloqueada (descanso-alarme.cjs): só nesta cópia servida.
  const html = aplicarAlarmeDescanso(aplicarMargemSuperior(originalHtml));
  // O último </body> é o do documento (há outro dentro de um texto de script).
  const fim = html.lastIndexOf('</body></html>');
  if (fim < 0 || html.slice(fim).trim() !== '</body></html>') throw new Error('fim do index.html inesperado');
  fs.mkdirSync(saida, {recursive: true});
  const indice = require('node:crypto').createHash('sha256').update(html).digest('hex');
  let saidaHtml = html.slice(0, fim) + BLOCO + BLOCO_HORA + blocoAtualiza(pacote.version, pacote.sequence, indice) + html.slice(fim);
  // O desvio dos endereços /api/ precisa vir antes de qualquer script da página. A tela de instalar vem logo depois do manifesto e
  // dos ícones: antes do primeiro desenho, e sem deixar de fora o que o celular lê para instalar.
  const head = saidaHtml.match(/<head(?:\s[^>]*)?>/i);
  if (!head) throw new Error('index.html sem <head>');
  // Abrir sem internet (sem-internet.cjs): depois da tela de instalar, que deixa o resto do arquivo de fora no navegador comum. Assim só
  // roda no app instalado. Precisa vir antes do login, que começa no meio da página.
  saidaHtml = saidaHtml.replace(head[0], () => head[0] + BLOCO_API + INSTALAVEL + BLOCO_INSTALAR + BLOCO_SEM_INTERNET);
  fs.writeFileSync(path.join(saida, 'index.html'), saidaHtml);
  fs.writeFileSync(path.join(saida, 'sw.js'), SERVICO);
  // O mascote do aluno (arte, casas, gestos) e a avaliação física são lidos de cadastro.html e avaliacoes.html ao lado do index
  // (APMascotArt.load busca new URL('cadastro.html', document.baseURI)). Sem eles, o site mostrava "Tentar carregar o pet"
  // (aluna, print do Tiago 02/12/2026 18:19). O painel do professor (professor.html) continua fora: professor usa o app.
  for (const nome of ['cadastro.html', 'avaliacoes.html']) {
    if (typeof pacote.files[nome] !== 'string' || !pacote.files[nome].includes('</html>')) throw new Error(nome + ' ausente no pacote');
    fs.writeFileSync(path.join(saida, nome), pacote.files[nome]);
  }
  copiarIcones(saida);
  // Página de teste isolada (Tiago, 09/12/2026): compara, com a tela bloqueada, o alarme por áudio comum (silêncio + alarme)
  // e o jeito atual (relógio da página + Web Audio). Não carrega o app, não usa dados de aluno. Apagar depois do teste.
  fs.copyFileSync(path.join(__dirname, 'teste-descanso.html'), path.join(saida, 'teste-descanso.html'));
  fs.writeFileSync(path.join(saida, 'teste-descanso.webmanifest'), JSON.stringify({name:'Teste do descanso',short_name:'Teste descanso',start_url:'/teste-descanso.html',scope:'/teste-descanso.html',display:'standalone',background_color:'#141014',theme_color:'#141014',icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'}]}) + '\n');
  // Qual pacote está no ar: o aviso de versão nova (ap-site-aluno-atualiza) e o sincronizar-site-aluno.yml leem este arquivo.
  const sha256 = require('node:crypto').createHash('sha256').update(fs.readFileSync(pacotePath)).digest('hex');
  fs.writeFileSync(path.join(saida, 'versao.json'), JSON.stringify({version: pacote.version, sequence: pacote.sequence, sha256, indice}) + '\n');
  distribuicao(pacote, fs.readFileSync(pacotePath), saida);
  return path.join(saida, 'index.html');
}

// Etapa 2 da saída do ChatGPT (Tiago, 02/12/2026 16:21 "Pode começar a etapa 2"): o próprio site passa a servir, como arquivos
// fixos, o que o APK do professor lê do servidor do ChatGPT (UpdateManager.SITE_URL): /api/manifest (versão publicada) e
// /api/bundle/<uuid> (o pacote ASSINADO, byte a byte). Mesmo formato que o APK exige (UpdateManifest.validate): format 1,
// appId, bridgeVersion 3, dataSchema 4, size até 32 MB, sha256 e bundlePath /api/bundle/<36 caracteres>.
// O instalador Android (/api/android-installer) é escrito pelo publicar-site-aluno.yml a partir da Release oficial do GitHub.
// Enquanto o APK não apontar para cá, estes arquivos não mudam nada para ninguém.
const APP_ID = 'com.tiagolima.agendapersonal';
function distribuicao(pacote, bytes, saida, agora = new Date()) {
  if (bytes.length < 1 || bytes.length > 32 * 1024 * 1024) throw new Error('pacote fora do tamanho aceito pelo APK (1 byte a 32 MB)');
  if (pacote.appId !== APP_ID || pacote.bridgeVersion !== 3 || pacote.dataSchema !== 4) throw new Error('pacote de outro app ou formato');
  if (!/^\d+\.\d+\.\d+$/.test(pacote.version) || !Number.isSafeInteger(pacote.sequence) || pacote.sequence < 1) throw new Error('versão inválida');
  const sha256 = require('node:crypto').createHash('sha256').update(bytes).digest('hex');
  // Nome fixo por conteúdo (o mesmo pacote sempre gera o mesmo endereço): primeiros 32 hex do SHA-256 no formato 8-4-4-4-12.
  const id = [sha256.slice(0, 8), sha256.slice(8, 12), sha256.slice(12, 16), sha256.slice(16, 20), sha256.slice(20, 32)].join('-');
  // Texto do professor no botão Publicar (AP_NOTAS, entrada "notas" do publicar-site-aluno.yml); sem ele, o resumo do pacote.
  const notas = String(process.env.AP_NOTAS || pacote.update && pacote.update.summary || pacote.notes || '').trim().slice(0, 1200);
  const manifesto = {available: true, format: 1, appId: APP_ID, bridgeVersion: 3, dataSchema: 4, version: pacote.version,
    sequence: pacote.sequence, size: bytes.length, sha256, bundlePath: '/api/bundle/' + id, notes: notas, publishedAt: agora.toISOString()};
  fs.mkdirSync(path.join(saida, 'api', 'bundle'), {recursive: true});
  fs.writeFileSync(path.join(saida, 'api', 'bundle', id), bytes);
  fs.writeFileSync(path.join(saida, 'api', 'manifest'), JSON.stringify(manifesto));
  return manifesto;
}
if (require.main === module) {
  const [pac, out = path.join(__dirname, 'public')] = process.argv.slice(2);
  if (!pac) { console.error('uso: node site-aluno/montar.cjs <pacote.agenda.json> [saida]'); process.exit(2); }
  console.log(montar(path.resolve(pac), path.resolve(out)));
}
module.exports = {montar, distribuicao, BLOCO, BLOCO_API, API};

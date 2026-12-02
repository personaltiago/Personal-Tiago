'use strict';
// Monta o site do aluno (Firebase Hosting, plano gratuito) a partir de um pacote .agenda.json ASSINADO da cadeia.
// Decisão do Tiago (01/12/2026): APK só para o professor; aluno só pelo site instalável. Ver
// claude/decisao-area-do-aluno-no-site-2026-12-01.md no projeto.
// Etapa 1 (pedido de 01/12 23:44, "1" às 23:46): entrada igual à do app, só para aluno, sem o cartão "Professor".
// O pacote não é alterado: o site injeta um bloco próprio (ap-site-aluno-entrada) só na cópia servida.
// Uso: node site-aluno/montar.cjs <pacote.agenda.json> [pasta-de-saida]
const fs = require('node:fs'), path = require('node:path');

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
// (site-aluno/icones, cópia dos ícones da raiz). Sem service worker: o Chrome no celular não exige mais (versão 108+).
const INSTALAVEL = '<link rel="manifest" href="/manifest.webmanifest">'
  + '<link rel="icon" type="image/png" sizes="64x64" href="/icon-64.png">'
  + '<link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">'
  + '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">'
  + '<meta name="apple-mobile-web-app-title" content="Agenda Personal">'
  + '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
const MANIFESTO = {
  id: '/', name: 'Agenda Personal', short_name: 'Agenda Personal',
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
  fetch(u,{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(v){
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
  setInterval(conferir,5*60*1000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar,{once:true});else iniciar();
})();</script>`;
}

function montar(pacotePath, saida) {
  const pacote = JSON.parse(fs.readFileSync(pacotePath, 'utf8'));
  if (!pacote.agendaSignature) console.warn('aviso: pacote sem assinatura — use só para prévia, nunca para publicar.');
  const html = pacote.files['index.html'];
  // O último </body> é o do documento (há outro dentro de um texto de script).
  const fim = html.lastIndexOf('</body></html>');
  if (fim < 0 || html.slice(fim).trim() !== '</body></html>') throw new Error('fim do index.html inesperado');
  fs.mkdirSync(saida, {recursive: true});
  const indice = require('node:crypto').createHash('sha256').update(html).digest('hex');
  let saidaHtml = html.slice(0, fim) + BLOCO + blocoAtualiza(pacote.version, pacote.sequence, indice) + html.slice(fim);
  // O desvio dos endereços /api/ precisa vir antes de qualquer script da página.
  const head = saidaHtml.match(/<head(?:\s[^>]*)?>/i);
  if (!head) throw new Error('index.html sem <head>');
  saidaHtml = saidaHtml.replace(head[0], head[0] + BLOCO_API + INSTALAVEL);
  fs.writeFileSync(path.join(saida, 'index.html'), saidaHtml);
  copiarIcones(saida);
  // Qual pacote está no ar: o aviso de versão nova (ap-site-aluno-atualiza) e o sincronizar-site-aluno.yml leem este arquivo.
  const sha256 = require('node:crypto').createHash('sha256').update(fs.readFileSync(pacotePath)).digest('hex');
  fs.writeFileSync(path.join(saida, 'versao.json'), JSON.stringify({version: pacote.version, sequence: pacote.sequence, sha256, indice}) + '\n');
  return path.join(saida, 'index.html');
}
if (require.main === module) {
  const [pac, out = path.join(__dirname, 'public')] = process.argv.slice(2);
  if (!pac) { console.error('uso: node site-aluno/montar.cjs <pacote.agenda.json> [saida]'); process.exit(2); }
  console.log(montar(path.resolve(pac), path.resolve(out)));
}
module.exports = {montar, BLOCO, BLOCO_API, API};

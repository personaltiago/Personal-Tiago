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
/* No site a atualização chega sozinha: o aluno não tem o que instalar. */
#apProfileUpdates{display:none!important}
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

function montar(pacotePath, saida) {
  const pacote = JSON.parse(fs.readFileSync(pacotePath, 'utf8'));
  if (!pacote.agendaSignature) console.warn('aviso: pacote sem assinatura — use só para prévia, nunca para publicar.');
  const html = pacote.files['index.html'];
  // O último </body> é o do documento (há outro dentro de um texto de script).
  const fim = html.lastIndexOf('</body></html>');
  if (fim < 0 || html.slice(fim).trim() !== '</body></html>') throw new Error('fim do index.html inesperado');
  fs.mkdirSync(saida, {recursive: true});
  let saidaHtml = html.slice(0, fim) + BLOCO + html.slice(fim);
  // O desvio dos endereços /api/ precisa vir antes de qualquer script da página.
  const head = saidaHtml.match(/<head(?:\s[^>]*)?>/i);
  if (!head) throw new Error('index.html sem <head>');
  saidaHtml = saidaHtml.replace(head[0], head[0] + BLOCO_API);
  fs.writeFileSync(path.join(saida, 'index.html'), saidaHtml);
  return path.join(saida, 'index.html');
}
if (require.main === module) {
  const [pac, out = path.join(__dirname, 'public')] = process.argv.slice(2);
  if (!pac) { console.error('uso: node site-aluno/montar.cjs <pacote.agenda.json> [saida]'); process.exit(2); }
  console.log(montar(path.resolve(pac), path.resolve(out)));
}
module.exports = {montar, BLOCO, BLOCO_API, API};

'use strict';

// Gera o pacote 1.12.332 / 438 (sem assinatura) a partir da referência 1.12.331 / 437.
//
// Pedido (Tiago, chat, 02/12/2026 07:56–07:57): uma aluna estava em atraso e entrou no app normalmente, sem a tela de mensalidade
// pendente. "A pessoa atrasou, é pagar hoje, não pagou, amanhã já tem que aparecer", sem ele precisar arquivar ("vai que eu esqueço").
//
// Antes: a tela só aparecia com a aluna ARQUIVADA por pagamento; o arquivamento automático (1.12.306) roda no aparelho do professor
// no 5º dia de atraso. Agora o próprio app do aluno confere o vencimento que já recebe (area.billing.dueDate, APBilling.status):
// a partir do dia seguinte ao vencimento (ou com o atraso marcado pelo professor), mostra a mesma tela de "Mensalidade pendente"
// (ap-student-access, com Pix e "Já paguei, avisar no WhatsApp") e bloqueia o treino. No dia do vencimento, não bloqueia.
// O botão "Já paguei, avisar no WhatsApp" passa a usar o WhatsApp do professor (trainer.whatsapp, 1.12.330) em vez da chave Pix;
// sem esse número, fica como antes.
// Quando o professor registra o pagamento, o vencimento novo chega na sincronização e o bloqueio sai sozinho.
// Só para alunos com cobrança ligada (financeEnabled). Não arquiva, não apaga e não muda o arquivamento automático de 5 dias,
// a agenda, o financeiro do professor, o descanso nem o login.
//
// Uso: node tools/gerar-bloqueio-atraso-1.12.332.cjs [pacote-1.12.331.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.332';
const SEQUENCE = 438;
const TITLE = 'Mensalidade atrasada bloqueia no dia seguinte';
const SUMMARY = 'Se a mensalidade vence e não é paga, no dia seguinte o aluno já vê a tela de pagamento pendente, sem o professor arquivar.';
const NOTES = 'O app do aluno passou a conferir sozinho o vencimento da mensalidade. Se venceu e o pagamento não foi registrado, a partir do dia seguinte aparece a tela "Mensalidade pendente", com a chave Pix e o botão "Já paguei, avisar no WhatsApp", e o treino fica bloqueado. No dia do vencimento ainda não bloqueia.\n\n'
  + 'O professor não precisa arquivar o aluno nem abrir o app para o bloqueio acontecer. Quando registrar o pagamento, o novo vencimento chega ao aluno na sincronização e o acesso volta sozinho.\n\n'
  + 'Vale só para alunos com a cobrança ligada. Confira os vencimentos no Financeiro antes de publicar: quem estiver com vencimento antigo será bloqueado. O arquivamento automático de 5 dias continua igual. Inclui tudo do 1.12.331 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);

const BLOCO = `<script id="ap-bloqueio-atraso">(function(){
'use strict';
// 1.12.332: o próprio app do aluno bloqueia a partir do dia seguinte ao vencimento não pago.
if(window.__AP_PUBLIC_REGISTER)return;
function overdue(area){
  const b=area?.billing;
  if(!b||b.enabled!==true||typeof window.APBilling?.status!=='function'||typeof window.APBilling?.valid!=='function'||!window.APBilling.valid(b))return false;
  const s=window.APBilling.status(b);
  return s.kind==='overdue'&&(b.manualOverdue===true||(typeof s.days==='number'&&s.days<=-1));
}
// Tela "Mensalidade pendente": é a própria imagem enviada pelo Tiago (02/12/2026, versão roxa, já sem "Atualizações do
// aplicativo"). Só as partes coloridas com brilho mudam para a cor do tema do aluno (recoloridas no aparelho); valor,
// vencimento e chave Pix são escritos com os dados do aluno (na imagem esses textos foram apagados).
function whats(){const d=String(window.__AP_STUDENT_CONTEXT?.area?.trainer?.whatsapp||'').replace(/\\D/g,'');return /^55\\d{10,11}$/.test(d)?d:''}
function accent(){try{const c=(typeof prefs==='function'?prefs():{})?.color;if(c&&/^#[0-9a-f]{6}$/i.test(c))return c.toLowerCase()}catch(_){}return '#138cff'}
function rgbOf(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16))}
function money(c){return c==null?'a combinar':(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}
function dmy(d){const p=String(d||'').split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:''}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function waHref(b){
  let d=whats();
  if(!d){d=String(b.pixKey||'').replace(/\\D/g,'');if((d.length===10||d.length===11)&&!d.startsWith('55'))d='55'+d}
  if(!d)return '';
  const msg='Olá! Realizei o pagamento da minha mensalidade ('+money(b.amountCents)+(b.dueDate?', vencimento '+dmy(b.dueDate):'')+'). Vou mandar o comprovante aqui.';
  return 'https://wa.me/'+d+'?text='+encodeURIComponent(msg);
}
const TELA='__IMG_TELA__';
function hsv(r,g,b){const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d){h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360}return [h,mx?d/mx:0,mx/255]}
// Recolore o roxo da imagem (bordas, brilhos, botões, cadeado, faixa, reflexos) para o tom do tema; preto, cinza, branco e o
// ícone do Pix (verde-água, ~175°, longe do roxo ~250–300°) não mudam.
const cache={};
function recolor(hex){
  if(cache[hex])return cache[hex];
  cache[hex]=new Promise(ok=>{const im=new Image();im.onload=()=>{
    const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');x.drawImage(im,0,0);
    const [tr,tg,tb]=rgbOf(hex),[th,ts,tv]=hsv(tr,tg,tb);
    const d=x.getImageData(0,0,c.width,c.height),p=d.data;
    for(let i=0;i<p.length;i+=4){
      const r=p[i],g=p[i+1],b=p[i+2];if(b<=g+6)continue;
      const [h,s,v]=hsv(r,g,b),dh=Math.abs(h-274);if(dh>42||s<.06)continue;
      const w=Math.min(1,(42-dh)/14)*Math.min(1,(s-.06)/.14);
      // mesmo brilho (v), matiz e saturação do tema
      const S=s*(.35+.65*ts),V=v*(.55+.45*tv),C=V*S,X=C*(1-Math.abs((th/60)%2-1)),m=V-C,k=Math.floor(th/60)%6;
      const [a,bb,cc]=[[C,X,0],[X,C,0],[0,C,X],[0,X,C],[X,0,C],[C,0,X]][k];
      p[i]=r+((a+m)*255-r)*w;p[i+1]=g+((bb+m)*255-g)*w;p[i+2]=b+((cc+m)*255-b)*w;
    }
    x.putImageData(d,0,0);ok(c.toDataURL('image/jpeg',.9));
  };im.onerror=()=>ok(TELA);im.src=TELA});
  return cache[hex];
}
const CSS=\`
#apStudentAccessBlocked.apb{background:#050507!important;color:#fff;padding:0!important;align-items:center!important;justify-content:center!important;overscroll-behavior:contain;font-family:"Nunito Sans",Nunito,Roboto,"Segoe UI",Arial,sans-serif!important}
#apStudentAccessBlocked.apb::before{content:"";position:fixed;inset:-40px;background:var(--apb-img) center/cover no-repeat;filter:blur(26px) brightness(.26) saturate(1.05);pointer-events:none}
.apb-st{position:relative;z-index:1;width:min(100vw,640px);aspect-ratio:1122/1402;container-type:inline-size;margin:auto;flex:none}
.apb-st>img{position:absolute;inset:0;width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none;-webkit-mask-image:linear-gradient(180deg,transparent,#000 3%,#000 96%,transparent);mask-image:linear-gradient(180deg,transparent,#000 3%,#000 96%,transparent)}
.apb-st>img.v{visibility:hidden}
.apb-tx{position:absolute;left:calc(100cqw*452/1122);height:calc(100cqw*44/1122);display:flex;align-items:center;white-space:nowrap;line-height:1;color:#f4f2f6;font-size:calc(100cqw*38/1122);letter-spacing:-.01em}
.apb-tx b{font-weight:800;color:#fff}
.apb-val{position:absolute;left:calc(100cqw*393/1122);top:calc(100cqw*666/1122);height:calc(100cqw*96/1122);display:flex;align-items:center;white-space:nowrap;font-weight:800;font-size:calc(100cqw*86/1122);letter-spacing:-.025em;line-height:1;color:rgb(var(--apb-rgb));background:linear-gradient(180deg,rgb(var(--apb-hi)) 8%,rgb(var(--apb-rgb)) 92%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 calc(100cqw*9/1122) rgba(var(--apb-rgb),.75)) drop-shadow(0 0 calc(100cqw*24/1122) rgba(var(--apb-rgb),.4))}
.apb-hs{position:absolute;display:block;border:0;margin:0;padding:0;background:transparent;border-radius:calc(100cqw*22/1122);cursor:pointer;-webkit-tap-highlight-color:transparent;color:transparent;font-size:1px;overflow:hidden}
.apb-hs:active{background:rgba(255,255,255,.08)}
.apb-hs:focus-visible{outline:2px solid #fff;outline-offset:2px}
.apb-hs[aria-disabled="true"]{cursor:default}
.apb-toast{position:fixed;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:3;max-width:88vw;padding:10px 16px;border-radius:12px;background:rgba(20,20,24,.95);border:1px solid rgba(var(--apb-rgb),.7);color:#fff;font:600 14px/1.3 Roboto,Arial,sans-serif;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.5)}
.apb-toast:empty{display:none}
.apb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
\`;
function box(x0,y0,x1,y1){return 'left:'+(x0/11.22)+'%;top:'+(y0/14.02)+'%;width:'+((x1-x0)/11.22)+'%;height:'+((y1-y0)/14.02)+'%'}
let lastKey='',toastT=0;
function toast(el,t){const n=el.querySelector('.apb-toast');if(!n)return;n.textContent=t;clearTimeout(toastT);toastT=setTimeout(()=>{n.textContent=''},2600)}
function fitText(el){
  const st=el.querySelector('.apb-st');if(!st)return;const W=st.clientWidth;
  for(const [sel,max] of [['.apb-val',960],['.apb-tx',965]])for(const n of el.querySelectorAll(sel)){
    n.style.transform='';n.style.transformOrigin='left center';const room=W*(max-(sel==='.apb-val'?393:452))/1122,w=n.scrollWidth;
    if(w>room)n.style.transform='scaleX('+(room/w).toFixed(3)+')';
  }
}
function design(){
  const el=document.getElementById('apStudentAccessBlocked'),ctx=window.__AP_STUDENT_CONTEXT,area=ctx?.area,b=area?.billing;
  if(!el||el.hidden||ctx?.role!=='student'||area?.enabled!==false||area?.paymentBlocked!==true||!b)return;
  const ac=accent(),[r,g,bb]=rgbOf(ac),wa=waHref(b);
  const key=[ac,b.pixKey,b.amountCents,b.dueDate,wa].join('|');
  if(key===lastKey&&el.querySelector('.apb-st'))return;
  lastKey=key;
  const hi=[r,g,bb].map(v=>Math.round(v+(255-v)*.55)).join(',');
  el.classList.add('apb');el.style.setProperty('--apb-rgb',r+','+g+','+bb);el.style.setProperty('--apb-hi',hi);
  const pix=b.pixKey?esc(b.pixKey):'não configurada';
  el.innerHTML='<style>'+CSS+'</style><div class="apb-st"><img class="v" alt="" draggable="false">'
    +'<h1 id="apStudentAccessTitle" class="apb-sr" tabindex="-1">Mensalidade pendente</h1>'
    +'<p class="apb-sr">Seu acesso está temporariamente bloqueado até a confirmação do pagamento. Assim que o pagamento for realizado e confirmado, seu acesso será liberado.</p>'
    +'<span class="apb-val">'+esc(money(b.amountCents))+'</span>'
    +(b.dueDate?'<span class="apb-tx" style="top:calc(100cqw*772/1122)"><span>Vencimento em '+esc(dmy(b.dueDate))+'</span></span>':'')
    +'<span class="apb-tx" style="top:calc(100cqw*818/1122)"><span>Chave Pix: <b id="apAccessPixKey">'+pix+'</b></span></span>'
    +'<button type="button" class="apb-hs" data-access-action="copy-pix" style="'+box(215,884,902,975)+'"'+(b.pixKey?'':' aria-disabled="true"')+'>Copiar chave Pix</button>'
    +(wa?'<a class="apb-hs" href="'+esc(wa)+'" target="_blank" rel="noopener noreferrer" style="'+box(165,1030,958,1135)+'">Já paguei, avisar no WhatsApp</a>':'<button type="button" class="apb-hs" data-access-action="no-whats" aria-disabled="true" style="'+box(165,1030,958,1135)+'">Já paguei, avisar no WhatsApp</button>')
    +'<button type="button" class="apb-hs" data-access-action="logout" style="'+box(596,1155,972,1245)+'">Sair da conta</button>'
    +'</div><p id="apAccessPixStatus" class="apb-toast" role="status"></p>';
  const img=el.querySelector('.apb-st>img');
  recolor(ac).then(src=>{if(!img.isConnected)return;img.onload=()=>{img.classList.remove('v');fitText(el)};img.src=src;el.style.setProperty('--apb-img','url("'+src+'")')});
  fitText(el);
  const copy=el.querySelector('[data-access-action="copy-pix"]');
  copy.onclick=async()=>{
    if(!b.pixKey)return toast(el,'Chave Pix ainda não configurada. Fale com seu professor.');
    try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(b.pixKey);else{const ta=document.createElement('textarea');ta.value=b.pixKey;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();if(!ok)throw Error('copy')}toast(el,'Chave Pix copiada.')}
    catch(_){toast(el,'Não foi possível copiar. Chave Pix: '+b.pixKey)}
  };
  const nw=el.querySelector('[data-access-action="no-whats"]');if(nw)nw.onclick=()=>toast(el,'Avise seu professor que você já pagou.');
  el.querySelector('[data-access-action="logout"]').onclick=()=>window.APaccounts?.logout?.();
}
addEventListener('resize',()=>{const el=document.getElementById('apStudentAccessBlocked');if(el&&!el.hidden)fitText(el)});
let busy=false;
function check(){
  if(busy)return;
  const ctx=window.__AP_STUDENT_CONTEXT;
  if(!ctx||ctx.role!=='student'||!ctx.area||ctx.area.enabled!==true||!overdue(ctx.area)){design();return}
  busy=true;
  try{
    // Mesmo formato do bloqueio por pagamento que o professor envia (aluno arquivado por atraso).
    ctx.area={...ctx.area,enabled:false,archived:true,paymentBlocked:true,plans:[],apLocalOverdue:true};
    try{window.APStudentAccess?.refresh?.()}catch(e){}
    try{window.APstudentUI?.repaint?.()}catch(e){}
  }finally{busy=false}
  design();
}
function hook(){
  const ui=window.APstudentUI;if(!ui||ui.__apAtrasoHook||typeof ui.repaint!=='function')return;
  const repaint=ui.repaint;
  window.APstudentUI=Object.freeze({...ui,__apAtrasoHook:true,repaint:function(...a){check();return repaint.apply(ui,a)}});
}
function ready(){
  hook();check();
  for(const ev of ['ap-student-ready','ap-account-changed'])window.addEventListener(ev,()=>{hook();check()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  setInterval(check,60000);
  // A tela de bloqueio é refeita por outro bloco: confere o botão sempre que ela muda.
  new MutationObserver(()=>design()).observe(document.body,{childList:true});
  const watch=()=>{const el=document.getElementById('apStudentAccessBlocked');if(el&&!el.__apWatch){el.__apWatch=true;new MutationObserver(()=>design()).observe(el,{childList:true,attributes:true,attributeFilter:['hidden']})}design()};
  setInterval(watch,1000);watch();
  window.APOverdueBlock=Object.freeze({overdue,check,design});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();</script>`;

// Imagem da tela: a enviada pelo Tiago (02/12/2026), sem o valor, o vencimento, a chave Pix e o botão "Atualizações do
// aplicativo" (o "Sair da conta" ocupa o lugar dos dois botões). Ver tools/assets/bloqueio-332/LEIA-ME.md.
const IMGS = {__IMG_TELA__: 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'assets', 'bloqueio-332', 'tela.jpg')).toString('base64')};
const BLOCO_FINAL = Object.entries(IMGS).reduce((t, [k, v]) => t.split(k).join(v), BLOCO);
assert.ok(!/__IMG_/.test(BLOCO_FINAL));

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  const index = base.files['index.html'];
  const ini = index.indexOf('<script id="ap-student-access">');
  assert.ok(ini > 0, 'bloco ap-student-access não encontrado');
  const fim = index.indexOf('</script>', ini) + '</script>'.length;
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': index.slice(0, fim) + BLOCO_FINAL + index.slice(fim) } };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.331-Evolucao-Sem-Fotos-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.332-Bloqueio-Atraso-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };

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
// Tela "Mensalidade pendente" no visual pedido pelo Tiago (imagem de 02/12/2026), na cor do tema do aluno.
function whats(){const d=String(window.__AP_STUDENT_CONTEXT?.area?.trainer?.whatsapp||'').replace(/\\D/g,'');return /^55\\d{10,11}$/.test(d)?d:''}
function accent(){try{const c=(typeof prefs==='function'?prefs():{})?.color;if(c&&/^#[0-9a-f]{6}$/i.test(c))return c.toLowerCase()}catch(_){}return '#138cff'}
function rgbOf(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16))}
function lum(r,g,b){const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)}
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
const ICON={
  cal:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.2h.01M12 17.2h.01" stroke-width="2.4"/></svg>',
  key:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="15.5" cy="8.5" r="4.5"/><path d="M12.3 11.7 4 20M6.5 17.5l2.2 2.2M8.8 15.2l1.8 1.8"/></svg>',
  copy:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/></svg>',
  send:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10.2 13.8M21 3l-6.8 18-4-7.2L3 9.8 21 3Z"/></svg>',
  sync:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.6L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.6l1.7-2.1M20 20v-4.5h-4.5"/></svg>',
  out:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/></svg>',
  pay:'<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><rect x="5" y="5" width="38" height="38" rx="10" fill="rgba(var(--apb-rgb),.12)"/><rect x="12" y="12" width="9" height="9" rx="2"/><rect x="27" y="12" width="9" height="9" rx="2"/><rect x="12" y="27" width="9" height="9" rx="2"/><path d="M27 27h4v4M36 27v.01M27 36h.01M31.5 36H36v-4.5" stroke-linecap="round"/></svg>'
};
const CSS=\`
#apStudentAccessBlocked.apb{--apb-bg:#07070a;background:radial-gradient(120% 55% at 50% -8%,rgba(var(--apb-rgb),.34),transparent 62%),radial-gradient(60% 22% at 50% 104%,rgba(var(--apb-rgb),.12),transparent 70%),linear-gradient(180deg,#0d0c11 0%,var(--apb-bg) 55%,#050507 100%)!important;color:#f3f1f6;font-family:Roboto,"Segoe UI",Arial,sans-serif!important;padding:max(18px,env(safe-area-inset-top)) 16px max(18px,env(safe-area-inset-bottom))!important;align-items:flex-start!important;overscroll-behavior:contain}
#apStudentAccessBlocked.apb::before,#apStudentAccessBlocked.apb::after{content:"";position:fixed;bottom:0;width:clamp(84px,26vw,132px);aspect-ratio:138/462;pointer-events:none;background:no-repeat center bottom/100% 100%}
#apStudentAccessBlocked.apb::before{left:0;background-image:url(__IMG_BL__);-webkit-mask-image:radial-gradient(95% 78% at 0% 100%,#000 40%,transparent 100%);mask-image:radial-gradient(95% 78% at 0% 100%,#000 40%,transparent 100%)}
#apStudentAccessBlocked.apb::after{right:0;aspect-ratio:143/500;background-image:url(__IMG_BR__);-webkit-mask-image:radial-gradient(95% 78% at 100% 100%,#000 40%,transparent 100%);mask-image:radial-gradient(95% 78% at 100% 100%,#000 40%,transparent 100%)}
.apb-hero{position:relative;width:calc(100% + 32px);margin:calc(-1 * max(18px,env(safe-area-inset-top))) -16px -16px;padding-top:max(18px,env(safe-area-inset-top));height:clamp(150px,44vw,200px);box-sizing:content-box;display:flex;justify-content:center;align-items:flex-end;pointer-events:none;overflow:hidden}
.apb-ph{position:absolute;inset:0;-webkit-mask-image:linear-gradient(180deg,#000 55%,transparent 97%);mask-image:linear-gradient(180deg,#000 55%,transparent 97%)}
.apb-p{position:absolute;top:0;bottom:0;width:62%;background:no-repeat center/cover}
.apb-p.l{left:0;background-image:url(__IMG_HL__);background-position:left top;-webkit-mask-image:linear-gradient(90deg,#000 62%,transparent 100%);mask-image:linear-gradient(90deg,#000 62%,transparent 100%)}
.apb-p.r{right:0;background-image:url(__IMG_HR__);background-position:right top;-webkit-mask-image:linear-gradient(270deg,#000 62%,transparent 100%);mask-image:linear-gradient(270deg,#000 62%,transparent 100%)}
.apb-w{position:relative;z-index:1;width:100%;max-width:440px;margin:0 auto auto;display:flex;flex-direction:column;align-items:center;text-align:center}
.apb-shield{position:relative;z-index:2;width:clamp(96px,29vw,124px);height:auto;margin:0;filter:drop-shadow(0 10px 22px rgba(0,0,0,.7))}
.apb-shield .lk{filter:drop-shadow(0 0 8px rgba(var(--apb-rgb),.85)) drop-shadow(0 0 18px rgba(var(--apb-rgb),.45))}
.apb-ban{position:relative;z-index:2;width:100%;padding:14px 58px 13px;background:linear-gradient(180deg,#1b1a20,#0c0b0f);clip-path:polygon(18px 0,calc(100% - 18px) 0,100% 50%,calc(100% - 18px) 100%,18px 100%,0 50%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
.apb-ban::before{content:"";position:absolute;inset:0;clip-path:inherit;padding:1.5px;background:linear-gradient(90deg,rgba(var(--apb-rgb),.95),rgba(var(--apb-rgb),.35) 30%,rgba(var(--apb-rgb),.35) 70%,rgba(var(--apb-rgb),.95));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.apb-ban::after{content:"";position:absolute;left:12%;right:12%;bottom:0;height:2px;background:rgb(var(--apb-rgb));box-shadow:0 0 12px 2px rgba(var(--apb-rgb),.8)}
.apb-chev{position:absolute;top:50%;width:26px;height:18px;margin-top:-9px;color:rgb(var(--apb-rgb));filter:drop-shadow(0 0 6px rgba(var(--apb-rgb),.85))}
.apb-chev path{fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
.apb-chev.l{left:20px}.apb-chev.r{right:20px;transform:scaleX(-1)}
.apb-t{margin:0;font-family:"sans-serif-condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif;font-stretch:condensed;font-style:italic;font-weight:900;font-size:34px;line-height:1.05;letter-spacing:-.3px;text-transform:uppercase;white-space:nowrap;outline:none;display:inline-block;transform-origin:center}
.apb-t .a{background:linear-gradient(180deg,#fff 0%,#d9d9de 48%,#9a9aa3 52%,#e8e8ec 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 0 rgba(0,0,0,.6))}
.apb-t .b{color:rgb(var(--apb-rgb));text-shadow:0 0 14px rgba(var(--apb-rgb),.55)}
.apb-lead{margin:16px 6px 6px;font-size:clamp(16px,4.6vw,19px);line-height:1.3;font-weight:700;color:#ecebf0}
.apb-sub{margin:0 10px;font-size:clamp(14px,3.9vw,16px);line-height:1.4;color:#b9b7c2}
.apb-hr{width:100%;height:1px;margin:16px 0 18px;background:linear-gradient(90deg,transparent,rgba(var(--apb-rgb),.9),transparent);box-shadow:0 0 10px rgba(var(--apb-rgb),.6)}
.apb-card{width:100%;padding:18px 16px 16px;border-radius:20px;background:linear-gradient(180deg,rgba(26,25,31,.92),rgba(10,10,13,.94));border:1.5px solid rgba(var(--apb-rgb),.85);box-shadow:0 0 0 1px rgba(0,0,0,.6),0 0 22px rgba(var(--apb-rgb),.28),inset 0 1px 0 rgba(255,255,255,.05);text-align:left}
.apb-row{display:grid;grid-template-columns:clamp(52px,16vw,72px) 1px 1fr;gap:clamp(10px,3.4vw,14px);align-items:center}
.apb-ic{width:clamp(48px,14vw,64px);height:auto;color:rgb(var(--apb-rgb));justify-self:center;filter:drop-shadow(0 0 10px rgba(var(--apb-rgb),.45))}
.apb-vr{align-self:stretch;background:linear-gradient(180deg,transparent,rgba(255,255,255,.2),transparent)}
.apb-lb{margin:0;font-size:15px;font-weight:600;color:#ecebf0}
.apb-v{margin:2px 0 8px;font-size:clamp(34px,10.5vw,44px);line-height:1.05;font-weight:800;letter-spacing:-.5px;color:rgb(var(--apb-rgb));text-shadow:0 0 18px rgba(var(--apb-rgb),.45);white-space:nowrap}
.apb-ln{display:flex;align-items:center;gap:8px;margin:5px 0 0;font-size:clamp(13.5px,3.7vw,15px);color:#d8d6de;min-width:0}
.apb-ln svg,.apb-btn svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.apb-ln b{color:#fff;font-weight:700;word-break:break-all;user-select:all}
.apb-btn{-webkit-appearance:none;appearance:none;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:52px;margin:0;border-radius:14px;font:700 16px/1.2 Roboto,"Segoe UI",Arial,sans-serif;text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .12s,filter .12s}
.apb-btn:active{transform:scale(.98);filter:brightness(1.1)}
.apb-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}
.apb-copy{margin-top:16px;color:#fff;border:1.5px solid rgba(var(--apb-rgb),.9);background:linear-gradient(180deg,rgba(var(--apb-rgb),.42),rgba(var(--apb-rgb),.16));box-shadow:0 0 14px rgba(var(--apb-rgb),.3),inset 0 1px 0 rgba(255,255,255,.12)}
.apb-st:empty{display:none}
.apb-st{margin:8px 0 0;font-size:13px;text-align:center;color:#9fe2bd}
.apb-wa{margin-top:18px;min-height:60px;font-size:clamp(16px,4.6vw,18px);color:var(--apb-on);border:1px solid rgba(255,255,255,.18);background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,0) 55%),rgb(var(--apb-rgb));box-shadow:0 8px 26px rgba(var(--apb-rgb),.45),0 0 0 1px rgba(0,0,0,.4)}
.apb-wa svg{width:24px;height:24px}
.apb-two{display:grid;grid-template-columns:1fr 1fr;gap:12px;width:100%;margin-top:14px}
.apb-two.one{grid-template-columns:1fr}
.apb-sec{min-height:50px;padding:6px 10px;font-size:clamp(13px,3.5vw,14.5px);line-height:1.15;font-weight:600;color:#f1f0f4;border:1.5px solid rgba(255,255,255,.55);background:linear-gradient(180deg,#1d1c22,#0d0d11)}
.apb-sec:active{border-color:rgb(var(--apb-rgb))}
.apb-no{margin:4px 0 0;font-size:14px;color:#c9c7d0}
@media (max-height:700px){.apb-hero{height:120px}.apb-shield{width:84px}.apb-lead{margin-top:12px}.apb-hr{margin:12px 0 14px}.apb-wa{margin-top:14px}}
@media (prefers-reduced-motion:reduce){.apb-btn{transition:none}}
\`;
let lastKey='';
function design(){
  const el=document.getElementById('apStudentAccessBlocked'),ctx=window.__AP_STUDENT_CONTEXT,area=ctx?.area,b=area?.billing;
  if(!el||el.hidden||ctx?.role!=='student'||area?.enabled!==false||area?.paymentBlocked!==true||!b)return;
  const ac=accent(),[r,g,bb]=rgbOf(ac),on=lum(r,g,bb)>.42?'#121116':'#ffffff',wa=waHref(b);
  // No site do aluno (Firebase Hosting) não há atualizações do app: o botão some.
  const showUpd=!(window.__AP_SITE_ALUNO===true||/\\.(web\\.app|firebaseapp\\.com)$/.test(location.hostname));
  const key=[ac,b.pixKey,b.amountCents,b.dueDate,wa,showUpd].join('|');
  if(key===lastKey&&el.querySelector('.apb-w'))return;
  lastKey=key;
  el.classList.add('apb');el.style.setProperty('--apb-rgb',r+','+g+','+bb);el.style.setProperty('--apb-on',on);
  const shield='<svg class="apb-shield" viewBox="0 0 120 132" aria-hidden="true"><defs><linearGradient id="apbMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f4f6"/><stop offset=".35" stop-color="#8d8d96"/><stop offset=".6" stop-color="#e2e2e6"/><stop offset="1" stop-color="#5d5d66"/></linearGradient><radialGradient id="apbIn" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="rgba('+r+','+g+','+bb+',.42)"/><stop offset="1" stop-color="#0b0a0e"/></radialGradient></defs><path d="M60 4 108 20v40c0 34-21 56-48 68C33 116 12 94 12 60V20Z" fill="url(#apbIn)" stroke="url(#apbMetal)" stroke-width="5" stroke-linejoin="round"/><path d="M60 13 99 26v34c0 28-17 47-39 57-22-10-39-29-39-57V26Z" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="1.5"/><g class="lk"><path d="M45 56v-9a15 15 0 0 1 30 0v9" fill="none" stroke="'+ac+'" stroke-width="7" stroke-linecap="round"/><rect x="36" y="55" width="48" height="40" rx="8" fill="'+ac+'"/><rect x="36" y="55" width="48" height="40" rx="8" fill="url(#apbMetal)" opacity=".14"/><path d="M60 70a5 5 0 0 0-2.6 9.3L56 87h8l-1.4-7.7A5 5 0 0 0 60 70Z" fill="#0b0a0e"/></g></svg>';
  const card=b.pixKey
    ?'<div class="apb-card"><div class="apb-row"><span class="apb-ic">'+ICON.pay+'</span><span class="apb-vr"></span><div style="min-width:0"><p class="apb-lb">Pagamento via Pix</p><p class="apb-v">'+esc(money(b.amountCents))+'</p>'+(b.dueDate?'<p class="apb-ln">'+ICON.cal+'<span>Vencimento em '+esc(dmy(b.dueDate))+'</span></p>':'')+'<p class="apb-ln">'+ICON.key+'<span>Chave Pix: <b id="apAccessPixKey">'+esc(b.pixKey)+'</b></span></p></div></div><button type="button" class="apb-btn apb-copy" data-access-action="copy-pix">'+ICON.copy+'Copiar chave Pix</button><p id="apAccessPixStatus" class="apb-st" role="status"></p></div>'
    :'<div class="apb-card"><p class="apb-lb">Pagamento</p><p class="apb-v">'+esc(money(b.amountCents))+'</p>'+(b.dueDate?'<p class="apb-ln">'+ICON.cal+'<span>Vencimento em '+esc(dmy(b.dueDate))+'</span></p>':'')+'<p class="apb-no">Chave Pix ainda não configurada. Fale com seu professor.</p></div>';
  el.innerHTML='<style>'+CSS+'</style><div class="apb-w"><div class="apb-hero"><div class="apb-ph"><i class="apb-p l"></i><i class="apb-p r"></i></div>'+shield+'</div>'
    +'<div class="apb-ban"><svg class="apb-chev l" viewBox="0 0 26 18" aria-hidden="true"><path d="M2 2l7 7-7 7M9.5 2l7 7-7 7M17 2l7 7-7 7"/></svg><h1 id="apStudentAccessTitle" class="apb-t" tabindex="-1"><span class="a">Mensalidade </span><span class="b">pendente</span></h1><svg class="apb-chev r" viewBox="0 0 26 18" aria-hidden="true"><path d="M2 2l7 7-7 7M9.5 2l7 7-7 7M17 2l7 7-7 7"/></svg></div>'
    +'<p class="apb-lead">Seu acesso está temporariamente bloqueado até a confirmação do pagamento.</p><p class="apb-sub">Assim que o pagamento for realizado e confirmado, seu acesso será liberado.</p><div class="apb-hr"></div>'
    +card
    +(wa?'<a class="apb-btn apb-wa" href="'+esc(wa)+'" target="_blank" rel="noopener noreferrer">'+ICON.send+'Já paguei, avisar no WhatsApp</a>':'')
    +'<div class="apb-two'+(showUpd?'':' one')+'">'+(showUpd?'<button type="button" class="apb-btn apb-sec" data-access-action="updates">'+ICON.sync+'Atualizações do aplicativo</button>':'')+'<button type="button" class="apb-btn apb-sec" data-access-action="logout">'+ICON.out+'Sair da conta</button></div></div>';
  const copy=el.querySelector('[data-access-action="copy-pix"]');
  if(copy)copy.onclick=async()=>{const st=el.querySelector('#apAccessPixStatus');try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(b.pixKey);else{const ta=document.createElement('textarea');ta.value=b.pixKey;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();if(!ok)throw Error('copy')}if(st)st.textContent='Chave Pix copiada.'}catch(_){if(st)st.textContent='Toque e segure a chave acima para copiar.'}};
  const up=el.querySelector('[data-access-action="updates"]');if(up)up.onclick=()=>window.APaccounts?.openUpdates?.();
  el.querySelector('[data-access-action="logout"]').onclick=()=>window.APaccounts?.logout?.();
  fit();
}
// O título ocupa uma linha só: se a fonte do aparelho for mais larga, diminui até caber na faixa.
function fit(){
  const el=document.getElementById('apStudentAccessBlocked'),h=el?.querySelector('.apb-t'),ban=el?.querySelector('.apb-ban');
  if(!h||!ban)return;
  h.style.fontSize='';const cs=getComputedStyle(ban),room=ban.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
  let size=34;while(size>18&&h.scrollWidth>room){size-=1;h.style.fontSize=size+'px'}
}
addEventListener('resize',()=>fit());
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

// Fotos do fundo: recortes da imagem enviada pelo Tiago (02/12/2026), sem mudar a cor; o escudo vermelho original foi apagado
// do recorte porque o escudo da tela é desenhado na cor do tema por cima.
const IMGS = Object.fromEntries(['hl', 'hr', 'bl', 'br'].map(n => ['__IMG_' + n.toUpperCase() + '__',
  'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'assets', 'bloqueio-332', n + '.jpg')).toString('base64')]));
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

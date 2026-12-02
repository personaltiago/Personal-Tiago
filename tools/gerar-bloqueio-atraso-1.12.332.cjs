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
// "Já paguei, avisar no WhatsApp" vai para o WhatsApp do professor (1.12.330), não para a chave Pix.
function whats(){const d=String(window.__AP_STUDENT_CONTEXT?.area?.trainer?.whatsapp||'').replace(/\\D/g,'');return /^55\\d{10,11}$/.test(d)?d:''}
function fixButton(){
  const el=document.getElementById('apStudentAccessBlocked'),d=whats(),b=window.__AP_STUDENT_CONTEXT?.area?.billing;
  if(!el||el.hidden||!d||!b)return;
  const msg='Olá! Realizei o pagamento da minha mensalidade'+(b.dueDate?' (vencimento '+b.dueDate.split('-').reverse().join('/')+')':'')+'. Vou mandar o comprovante aqui.';
  const href='https://wa.me/'+d+'?text='+encodeURIComponent(msg);
  let a=[...el.querySelectorAll('a[href^="https://wa.me/"]')][0];
  if(!a){const up=el.querySelector('[data-access-action="updates"],[data-access-action="logout"]');if(!up)return;a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer';a.textContent='Já paguei, avisar no WhatsApp';a.style.cssText='display:block;text-align:center;width:100%;min-height:48px;line-height:48px;margin:0 0 12px;border-radius:12px;background:var(--accent,#138cff);color:#fff;font-size:16px;font-weight:600;text-decoration:none';up.before(a)}
  if(a.href!==href)a.href=href;
}
let busy=false;
function check(){
  if(busy)return;
  const ctx=window.__AP_STUDENT_CONTEXT;
  if(!ctx||ctx.role!=='student'||!ctx.area||ctx.area.enabled!==true||!overdue(ctx.area)){fixButton();return}
  busy=true;
  try{
    // Mesmo formato do bloqueio por pagamento que o professor envia (aluno arquivado por atraso).
    ctx.area={...ctx.area,enabled:false,archived:true,paymentBlocked:true,plans:[],apLocalOverdue:true};
    try{window.APStudentAccess?.refresh?.()}catch(e){}
    try{window.APstudentUI?.repaint?.()}catch(e){}
  }finally{busy=false}
  fixButton();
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
  new MutationObserver(()=>fixButton()).observe(document.body,{childList:true});
  const watch=()=>{const el=document.getElementById('apStudentAccessBlocked');if(el&&!el.__apWatch){el.__apWatch=true;new MutationObserver(()=>fixButton()).observe(el,{childList:true})}};
  setInterval(watch,1000);watch();
  window.APOverdueBlock=Object.freeze({overdue,check});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();</script>`;

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  const index = base.files['index.html'];
  const ini = index.indexOf('<script id="ap-student-access">');
  assert.ok(ini > 0, 'bloco ap-student-access não encontrado');
  const fim = index.indexOf('</script>', ini) + '</script>'.length;
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': index.slice(0, fim) + BLOCO + index.slice(fim) } };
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

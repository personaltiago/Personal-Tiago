'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const base=JSON.parse(fs.readFileSync(path.join(root,'AgendaPersonal-1.12.322-Corrigir-Lista-Aprovacao-Para-Revisar.agenda.json')));
const billing=base.files['index.html'].match(/<script id="ap-billing-model">([\s\S]*?)<\/script>/)[1];
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
// Paletas reais do app (PALETTES em index.html) — o aluno escolhe uma dessas ou uma cor personalizada.
const PALETTES={rosa:'#f52283',verde:'#00d98d',preto:'#b6bec7',azul:'#138cff',roxo:'#8f35df'};
const swatches=Object.entries(PALETTES).map(([name,hex])=>
 `<button type="button" class="swatch" style="background:${hex}" data-color="${hex}" title="${name}" aria-label="Cor ${name}"></button>`).join('');
const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ensaio · tela de mensalidade pendente</title>
<style>
*{box-sizing:border-box}html,body{margin:0;background:#0f1522}body{font:16px Arial,sans-serif;color:#182636;min-height:100dvh}
#bar{position:sticky;top:0;z-index:10;background:#182131;color:#fff;padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px}
#bar b{font-size:12px;opacity:.75;width:100%}
#bar button.mode{flex:1;min-width:120px;min-height:38px;border-radius:9px;border:1px solid #4a5468;background:#232d40;color:#fff;font:inherit;font-size:12.5px}
#bar button.mode[aria-pressed="true"]{background:#3b74c9;border-color:#3b74c9}
.swatch{width:30px;height:30px;border-radius:50%;border:2px solid #fff3;cursor:pointer;padding:0}
.swatch[aria-pressed="true"]{border-color:#fff}
#custom{width:30px;height:30px;padding:0;border-radius:50%;border:2px solid #fff3;overflow:hidden}
${read('student.css')}
.ap-charge-overlay{position:static;min-height:calc(100dvh - 86px);padding:28px 16px}
</style></head><body>
<div id="bar"><b>Ensaio — não é o app de verdade, só o visual da tela</b>
<button type="button" class="mode" data-mode="late" aria-pressed="true">Mensalidade vencida</button>
<button type="button" class="mode" data-mode="manual" aria-pressed="false">Outro motivo (sem Pix)</button>
${swatches}<input type="color" id="custom" value="#138cff" title="Cor personalizada">
</div>
<main></main>
<script>${billing}</script>
<script>${read('model.js')}</script>
<script>
window.__AP_PREVIEW_COLOR='${PALETTES.azul}';
function prefs(){return {color:window.__AP_PREVIEW_COLOR}}
function hexRgb(hex){const h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).join(',')}
window.__AP_STUDENT_CONTEXT={role:'student',storageId:'aluno-simulacao',area:{enabled:true},financeAccess:null};
window.APStudentAccess={};window.APaccounts={openUpdates(){},logout(){}};window.route=function(){};window.APstudentUI={reset(){}};
function applyScenario(mode){
 const today=APChargeModel.day();
 const student={id:'aluno-simulacao',name:'Aluno Simulação',monthlyValue:'120,00',financeEnabled:true,
  archived:true,archiveReason:mode==='manual'?'manual':'payment-overdue',dueDate:mode==='manual'?today:'2026-11-10'};
 const receiving={type:'celular',key:'+5565999990000',beneficiary:'Tiago',whatsapp:'5565999990000'};
 const a=APChargeModel.studentCharge({receiving},student);
 window.__AP_STUDENT_CONTEXT.financeAccess=a;window.__AP_STUDENT_CONTEXT.area={enabled:!a.blocked};
 APStudentAccess.refresh();
}
document.addEventListener('click',function(event){
 const mode=event.target.closest('button.mode');
 if(mode){document.querySelectorAll('button.mode').forEach(b=>b.setAttribute('aria-pressed',b===mode));applyScenario(mode.dataset.mode);return}
 const swatch=event.target.closest('.swatch');
 if(swatch){document.querySelectorAll('.swatch').forEach(b=>b.setAttribute('aria-pressed',b===swatch));window.__AP_PREVIEW_COLOR=swatch.dataset.color;document.getElementById('custom').value=swatch.dataset.color;applyScenario(document.querySelector('button.mode[aria-pressed="true"]').dataset.mode);return}
 const a=event.target.closest('a[href]');
 if(a){event.preventDefault();alert('No app de verdade isso abriria o WhatsApp com esta mensagem:\\n\\n'+decodeURIComponent(new URL(a.href).searchParams.get('text')||''))}
},true);
document.getElementById('custom').addEventListener('input',function(event){
 document.querySelectorAll('.swatch').forEach(b=>b.setAttribute('aria-pressed','false'));
 window.__AP_PREVIEW_COLOR=event.target.value;applyScenario(document.querySelector('button.mode[aria-pressed="true"]').dataset.mode);
});
applyScenario('late');
</script>
<script>${read('student.js')}</script>
</body></html>`;
const destination=process.argv[2]||'/tmp/AgendaPersonal-Ensaio-Cobranca-Cor.html';
fs.writeFileSync(destination,html);console.log(destination);

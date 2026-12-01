'use strict';

// Gera o pacote 1.12.329 / 435 (sem assinatura) a partir da referência 1.12.328 / 434.
//
// Pedido (Tiago, chat, 01/12/2026 16:25 e 16:27): na tela "Avaliações corporais" do aluno, as abas pedem para importar PDF, mas o
// professor já tem a avaliação física completa no app dele; deveria ir automático. Escolheu a etapa 1 (medidas, peso e composição;
// fotos não vão: 17:27, ele manda pelo WhatsApp) e autorizou levar esses dados ao Firebase ("Sim a 1").
//
// Como funciona (index.html, um bloco novo: ap-avaliacao-automatica, logo depois de ap-student-accounts):
//  - Professor: o bloco lê as avaliações salvas no aparelho (as mesmas que o perfil do aluno mostra, pelo painel do professor) e
//    junta um resumo só com números a cada área de aluno que o app já envia em usuarios/{aluno}/treinos/atual. Não cria caminho
//    novo no Firebase e não muda as regras: o campo payload desse documento já aceita até 650 KB e só o próprio aluno lê.
//    Vai por avaliação: data, peso, gordura e massa magra estimadas (dobras, mesma conta da área de avaliações) e os 12 perímetros.
//    Não vai: fotos, anamnese, observações, objetivos, dobras individuais nem PDF.
//  - Aluno: Resumo, Medidas, Peso e % Composição usam essas avaliações sozinhas, sem importar PDF. O PDF continua possível.
// Não muda o envio do treino, o descanso, o login, o financeiro nem a área de avaliações do professor.
//
// Uso: node tools/gerar-avaliacao-automatica-1.12.329.cjs [pacote-1.12.328.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.329';
const SEQUENCE = 435;
const TITLE = 'Avaliação física aparece sozinha para o aluno';
const SUMMARY = 'As medidas, o peso e a composição das avaliações que o professor salva aparecem sozinhos para o aluno, sem importar PDF.';
const NOTES = 'A avaliação física que o professor salva no app agora aparece sozinha para o aluno em Evolução → Avaliações corporais: Resumo, Medidas, Peso e % Composição, com o comparativo entre as avaliações. O aluno não precisa mais importar PDF (continua podendo, se quiser).\n\n'
  + 'Vai para o aluno só o resumo em números de cada avaliação: data, peso, gordura e massa magra estimadas e os perímetros. Fotos, anamnese e observações continuam só com o professor; a aba Fotos some para quem recebe as avaliações assim.\n\n'
  + 'O professor precisa estar com o app aberto e conectado depois de salvar a avaliação, como já acontece com o treino. Não muda o envio do treino, o descanso, o login nem o financeiro. Inclui tudo do 1.12.328 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);

const BLOCO = `<script id="ap-avaliacao-automatica">(function(){
'use strict';
// 1.12.329: avaliação física do professor -> área do aluno (só números), sem PDF.
if(window.__AP_PUBLIC_REGISTER)return;
const MAX=60,CIRC=[['neck','Pescoço'],['shoulder','Ombro'],['chest','Tórax'],['armLeft','Braço esquerdo'],['armRight','Braço direito'],['waist','Cintura'],['abdomen','Abdômen'],['hip','Quadril'],['thighLeft','Coxa esquerda'],['thighRight','Coxa direita'],['calfLeft','Panturrilha esquerda'],['calfRight','Panturrilha direita']];
const FOLDS=['triceps','subscapular','suprailiac','pectoral','midaxillary','abdominal','thigh'];
const DAY=/^\\d{4}-\\d{2}-\\d{2}$/;
const round=v=>Math.round(v*10)/10;
function num(v,min,max){if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(String(v).replace(',','.'));return Number.isFinite(n)&&n>=min&&n<=max?round(n):null}
// Mesma conta de skinfoldResult da área de avaliações (Jackson & Pollock 7 ou 3 dobras + Siri).
function composition(d,client){
  const protocol=d.protocol==null?'jp7':d.protocol,equation=d.equation||client?.equation,age=Number(d.age);
  if(!['male','female'].includes(equation)||!Number.isFinite(age)||age<=0)return null;
  const keys=protocol==='jp7'?FOLDS:protocol==='jp3'?(equation==='male'?['pectoral','abdominal','thigh']:['triceps','suprailiac','thigh']):null;
  if(!keys)return null;
  const values=keys.map(k=>{const raw=d.folds?.[k];return raw==null||String(raw).trim()===''?NaN:Number(raw)});
  if(values.some(v=>!Number.isFinite(v)||v<0))return null;
  const sum=values.reduce((a,b)=>a+b,0);
  const density=protocol==='jp3'?(equation==='male'?1.10938-.0008267*sum+.0000016*sum*sum-.0002574*age:1.0994921-.0009929*sum+.0000023*sum*sum-.0001392*age)
    :(equation==='male'?1.112-.00043499*sum+.00000055*sum*sum-.00028826*age:1.097-.00046971*sum+.00000056*sum*sum-.00012828*age);
  const fat=495/density-450;
  if(!Number.isFinite(fat)||fat<2||fat>70)return null;
  const weight=num(d.weight,1,500);
  return {fat:round(fat),lean:weight===null?null:round(weight-weight*fat/100)};
}
function summarize(client){
  const list=(Array.isArray(client?.assessments)?client.assessments:[]).filter(r=>r&&DAY.test(String(r.date)))
    .slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.createdAt||'').localeCompare(String(b.createdAt||''))).slice(-MAX);
  return list.map(r=>{
    const d=r.data||{},c=composition(d,client),circumference={};
    for(const [k] of CIRC){const v=num(d.circumference?.[k],1,300);if(v!==null)circumference[k]=v}
    return {date:String(r.date),weight:num(d.weight,1,500),fat:c?c.fat:null,lean:c?c.lean:null,circumference};
  });
}
function valid(list){
  return Array.isArray(list)&&list.length<=MAX&&list.every(r=>r&&typeof r==='object'&&DAY.test(r.date)
    &&['weight','fat','lean'].every(k=>r[k]===null||(typeof r[k]==='number'&&Number.isFinite(r[k])))
    &&r.circumference&&typeof r.circumference==='object'&&Object.entries(r.circumference).every(([k,v])=>CIRC.some(([c])=>c===k)&&typeof v==='number'&&Number.isFinite(v)));
}

// ---------- Professor: junta o resumo à área que já é enviada ----------
const original=window.APaccounts;
const cache=new Map();
let reading=false,again=false;
function teacherWindow(){try{return document.getElementById('apPreviewTeacher')?.contentWindow||null}catch(e){return null}}
function attach(area){
  if(!area||typeof area!=='object'||!area.studentId)return area;
  const {assessments:_old,...rest}=area;
  if(area.enabled!==true)return rest;
  const hit=cache.get(area.studentId);
  if(hit)return hit.list.length?{...rest,assessments:hit.list}:rest;
  // Ainda não lido neste aparelho: mantém o que já foi enviado, para não apagar do aluno.
  const prev=(original.knownAreas?.()||[]).find(a=>a.studentId===area.studentId);
  return prev&&valid(prev.assessments)&&prev.assessments.length?{...rest,assessments:prev.assessments}:rest;
}
async function refresh(){
  if(reading){again=true;return}
  if(original?.isTeacher?.()!==true||document.visibilityState==='hidden')return;
  const w=teacherWindow();
  if(!w||typeof w.readEvaluationWorkspace!=='function'||typeof w.linkedEvaluationClient!=='function'||typeof w.studentById!=='function')return;
  reading=true;
  try{
    let workspace;
    try{workspace=await w.readEvaluationWorkspace()}catch(e){return}
    const clients=Array.isArray(workspace?.clients)?workspace.clients:[];
    const changed=[];
    for(const area of original.knownAreas?.()||[]){
      const s=w.studentById(area.studentId);
      if(!s)continue;
      const explicit=clients.filter(c=>c.agendaStudentId===s.id);
      if(explicit.length>1)continue;
      let client=null;
      try{client=w.linkedEvaluationClient(clients,s)}catch(e){continue}
      const list=summarize(client),sig=JSON.stringify(list);
      const before=cache.get(area.studentId);
      if(before?.sig!==sig){cache.set(area.studentId,{sig,list});if(before||list.length)changed.push(area)}
    }
    for(const area of changed)try{original.stage(attach(area))}catch(e){}
  }finally{reading=false;if(again){again=false;setTimeout(refresh,0)}}
}
if(original&&typeof original.stage==='function'){
  window.APaccounts=Object.freeze({...original,stage:area=>original.stage(attach(area))});
  window.APassessmentSync=Object.freeze({refresh,summarize,composition});
  const soon=()=>setTimeout(refresh,1200);
  window.addEventListener('ap-account-changed',soon);
  window.addEventListener('ap-teacher-ready',soon);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)soon()});
  setInterval(refresh,30000);
}

// ---------- Aluno: as abas usam as avaliações recebidas ----------
const toBr=iso=>iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4);
function received(){
  const area=window.__AP_STUDENT_CONTEXT?.area;
  if(!area||area.enabled!==true||!valid(area.assessments))return [];
  return area.assessments.map((r,i)=>{
    const c=r.circumference||{},rec={date:toBr(r.date),label:i===0?'Inicial':'Avaliação '+(i+1),photos:{},source:'teacher'};
    if(r.weight!==null)rec.weight=r.weight;
    if(r.fat!==null)rec.fat=r.fat;
    if(r.lean!==null){rec.muscle=r.lean;rec.massType='magra'}
    for(const [k] of CIRC)if(typeof c[k]==='number')rec[k]=c[k];
    return rec;
  });
}
const toTime=d=>{const [a,b,c]=d.split('/');return new Date(+c,+b-1,+a).getTime()};
function ready(){
  if(typeof window.assReadData!=='function'||typeof window.renderAssessments!=='function'||typeof ASS_META!=='object')return;
  for(const [k,title] of CIRC)if(!ASS_META[k])ASS_META[k]={title,unit:'cm',icon:'◉',good:'neutral'};
  const baseRead=window.assReadData;
  window.assReadData=function(){
    const own=received();let rest=[];
    try{rest=baseRead()}catch(e){}
    if(!own.length)return rest;
    const map=new Map(rest.map(r=>[r.date,r]));
    for(const r of own)map.set(r.date,r);
    return [...map.values()].sort((a,b)=>toTime(a.date)-toTime(b.date));
  };
  const baseBar=window.assPDFStatusBar;
  window.assPDFStatusBar=function(){
    if(received().length)return '<div class="ass-pdf-alert ap-ass-auto"><span class="pdf-icon">✓</span><p><b>Avaliações do seu professor</b><br>Atualizadas sozinhas sempre que o professor salva uma avaliação física.</p></div>';
    return String(baseBar()).replace('Importe PDFs individuais ou comparativos. Sem integração ao Firebase, as avaliações publicadas pelo professor em outro aparelho ainda não sincronizam automaticamente.','Quando o professor salvar sua avaliação física, as medidas aparecem aqui sozinhas. Se quiser, você também pode importar um PDF.');
  };
  const baseDocs=window.assDocsMarkup;
  window.assDocsMarkup=function(){const html=String(baseDocs());return received().length&&html.includes('ass-pdf-empty')?'':html};
  const basePhotos=window.assPhotoPanel;
  if(typeof basePhotos==='function')window.assPhotoPanel=function(...args){
    if(!received().length)return basePhotos(...args);
    // Fotos não vêm do professor (decisão do Tiago: ele manda pelo WhatsApp): sem foto nenhuma, nada de quadros vazios.
    let any=false;try{any=window.assReadData().some(r=>r.photos&&Object.values(r.photos).some(Boolean))}catch(e){}
    if(any)return basePhotos(...args);
    return '';
  };
  const baseMeasures=window.assMeasuresPanel;
  window.assMeasuresPanel=function(records,old,now){
    const keys=['waist','hip','weight','muscle','fat','water',...CIRC.map(([k])=>k).filter(k=>k!=='waist'&&k!=='hip')].filter((k,i,a)=>a.indexOf(k)===i);
    const shown=received().length?keys.filter(k=>(records||[]).some(r=>typeof r[k]==='number')):null;
    if(!shown||!shown.length)return baseMeasures(records,old,now);
    if(!shown.includes(assMetric))assMetric=shown.includes('waist')?'waist':shown[0];
    const title=k=>k==='muscle'?'Massa magra estimada':ASS_META[k].title;
    return '<section class="ass-section"><div class="ass-section-title"><h2>Evolução das medidas</h2><select class="ass-select" aria-label="Escolher medida" onchange="assChangeMetric(this.value)">'+shown.map(k=>'<option value="'+k+'"'+(assMetric===k?' selected':'')+'>'+htmlSafe(title(k))+'</option>').join('')+'</select></div>'+assChart(assMetric,records)+'</section>';
  };
  const baseRender=window.renderAssessments;
  const noPhotos=()=>{try{return !window.assReadData().some(r=>r.photos&&Object.values(r.photos).some(Boolean))}catch(e){return true}};
  window.renderAssessments=function(...args){
    const auto=received().length>0,hidePhotos=auto&&noPhotos();
    if(hidePhotos&&assTab==='fotos')assTab='resumo';
    const result=baseRender(...args),screen=document.getElementById('assessmentsScreen');
    if(screen){
      screen.classList.toggle('ap-ass-auto-on',auto);
      const tab=screen.querySelector('[data-asstab="fotos"]');if(tab)tab.hidden=hidePhotos;
      for(const note of screen.querySelectorAll('#assBody .ass-subtab-note'))if(auto&&/PDF/.test(note.textContent))note.textContent='*Massa magra estimada pelas dobras cutâneas: é tudo o que não é gordura, não só o músculo.';
      const empty=screen.querySelector('#assBody .ass-placeholder');
      if(empty){const h=empty.querySelector('h2'),p=empty.querySelector('p');if(h)h.textContent='Nenhuma avaliação ainda';if(p)p.textContent='Quando o professor salvar sua avaliação física, ela aparece aqui sozinha.'}
      const box=screen.querySelector('#assBody .ass-pdf-empty p');
      if(box)box.textContent='Quando o professor salvar sua avaliação física, ela aparece aqui sozinha. Também dá para importar um PDF.';
    }
    return result;
  };
  const hook=()=>{
    const ui=window.APstudentUI;
    if(!ui||ui.__apAssHook||typeof ui.repaint!=='function')return;
    const repaint=ui.repaint;
    window.APstudentUI=Object.freeze({...ui,__apAssHook:true,repaint:function(...a){const r=repaint.apply(ui,a);try{if(!document.getElementById('assessmentsScreen')?.hidden)window.renderAssessments()}catch(e){}return r}});
  };
  hook();
  const again=()=>{hook();try{if(!document.getElementById('assessmentsScreen')?.hidden)window.renderAssessments()}catch(e){}};
  window.addEventListener('ap-student-ready',again);
  window.addEventListener('ap-account-changed',again);
  const style=document.createElement('style');
  style.textContent='#assessmentsScreen [data-asstab][hidden]{display:none!important}#assessmentsScreen.ap-ass-auto-on .ass-new,#assessmentsScreen.ap-ass-auto-on .ass-date-card.add{display:none!important}.ap-ass-auto .pdf-icon{color:var(--ass-accent)}.ap-ass-photo-note{margin:10px 3px}';
  document.head.appendChild(style);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();</script>`;

function substituirUnico(texto, de, para, descricao) {
  const n = texto.split(de).length - 1;
  if (n !== 1) throw new Error(`esperava 1 ocorrência de "${descricao}", achei ${n}`);
  return texto.split(de).join(para);
}

function corrigirIndexHtml(html) {
  const fim = 'I().catch(()=>window.APstartup.fail())})();</script>';
  return substituirUnico(html, fim, fim + BLOCO, 'fim de ap-student-accounts');
}

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': corrigirIndexHtml(base.files['index.html']) } };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.328-Aluno-So-Dias-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.329-Avaliacao-Automatica-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };

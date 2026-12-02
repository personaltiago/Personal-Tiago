'use strict';

// Gera o pacote 1.12.333 / 439 (sem assinatura) a partir da referência 1.12.332 / 438.
//
// Pedido (Tiago, chat, 02/12/2026 09:27–09:30, com print circulado): no resumo de cada exercício da Evolução do aluno (aba Cargas),
// "tem que ficar registrado o primeiro peso para sempre, pra pessoa ver a evolução, a carga atual e o peso a mais que ela está pegando".
// Antes: "Primeira no período" mostrava a MAIOR carga da primeira sessão do período (55 kg) e a variação era 0 kg no primeiro dia.
// Agora, no resumo (as três caixinhas de cada exercício):
//  - "Primeira carga": a carga da primeira série concluída do primeiro treino registrado, em todo o histórico (não muda com o período);
//  - "Carga atual": a maior carga concluída no treino mais recente com carga;
//  - "Evolução": carga atual − primeira carga (ex.: 40 kg → 55 kg = +15 kg), verde quando sobe.
// O gráfico, o filtro de período, o histórico detalhado por série e a aba Repetições não mudam. Não muda o que é salvo, treino,
// descanso, login nem financeiro. O cálculo usa o mesmo relatório do app (APEvolutionReport) com o histórico inteiro.
//
// Uso: node tools/gerar-evolucao-primeira-carga-1.12.333.cjs [pacote-1.12.332.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.333';
const SEQUENCE = 439;
const TITLE = 'Evolução mostra a primeira carga e quanto o aluno subiu';
const SUMMARY = 'Na Evolução, cada exercício mostra a primeira carga registrada, a carga atual e quanto o aluno já aumentou.';
const NOTES = 'Na Evolução do aluno (aba Cargas), o resumo de cada exercício agora mostra a primeira carga que ele registrou (a da primeira série do primeiro treino), a carga atual (a maior do treino mais recente) e a evolução: quanto ele já subiu desde o começo. Exemplo: começou com 40 kg e hoje faz 55 kg, aparece +15 kg.\n\n'
  + 'A primeira carga fica guardada para sempre e não muda quando o aluno troca o período. O gráfico, o histórico por série e a aba Repetições continuam iguais.\n\n'
  + 'Não muda o que é salvo, o treino, o descanso, o login nem o financeiro. Inclui tudo do 1.12.332 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);

const BLOCO = `<script id="ap-evolucao-primeira-carga">(function(){
'use strict';
// 1.12.333: resumo de cada exercício (aba Cargas) com primeira carga de todo o histórico, carga atual e evolução.
if(window.__AP_PUBLIC_REGISTER)return;
const fmt=v=>Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2});
const kg=v=>v===null||v===undefined?'—':fmt(v)+' kg';
const signed=v=>(v>0?'+':v<0?'−':'')+fmt(Math.abs(v))+' kg';
const dir=v=>v>0?'up':v<0?'down':'flat';
const date=w=>new Date(w).toLocaleDateString('pt-BR');
function tab(){try{return evTab}catch(e){return ''}}
// Mesmo treino que a tela usa (APEvolutionView.render), com o histórico inteiro (start 0).
function lifetime(){
  const R=window.APEvolutionReport,S=window.APEvolutionSelection;
  if(!R?.report||!S?.prepare||typeof evSessionRecords!=='function')return null;
  const sel=S.prepare(),selected=sel.selected,history=sel.history||[],plans=sel.workouts||[];
  const active=plans.find(w=>String(w.id??'').trim()===selected);
  let workout=active;
  if(active&&!Array.isArray(active.exercises)&&typeof exercisesFor==='function')workout={...active,exercises:exercisesFor(selected)};
  if(!workout)workout=history.slice().sort((a,b)=>b.finishedAt-a.finishedAt).find(s=>s.workoutSnapshot?.exercises)?.workoutSnapshot;
  if(!workout)return null;
  workout={...workout,id:selected};
  return R.report(workout,history,{start:0,tab:'cargas',records:evSessionRecords});
}
// Primeira carga = 1ª série concluída com carga do primeiro treino com carga; atual = maior carga do treino mais recente.
function summary(item){
  const withLoad=(item.entries||[]).filter(e=>e.value!==null&&e.value!==undefined);
  if(!withLoad.length)return null;
  const first=withLoad[0],last=withLoad.at(-1);
  const set=(first.sets||[]).find(s=>s.done&&s.load!==null&&s.load!==undefined);
  const firstLoad=set?set.load:first.value;
  return {first:firstLoad,firstWhen:first.when,current:last.value,currentWhen:last.when,gain:Math.round((last.value-firstLoad)*1e6)/1e6};
}
let busy=false;
function apply(){
  if(busy||tab()!=='cargas')return;
  const root=document.getElementById('historyContent');if(!root)return;
  const rows=root.querySelectorAll('.ev-ex-row[data-ev-open]');if(!rows.length)return;
  let data;try{data=lifetime()}catch(e){return}
  if(!data)return;
  busy=true;
  try{
    const byKey=new Map(data.items.map(i=>[i.key,i]));
    for(const row of rows){
      const stats=row.querySelector('.ev-ex-stats');if(!stats)continue;
      const item=byKey.get(row.dataset.evOpen),s=item&&summary(item);
      const html=s
        ?'<span class="ev-ex-stat"><small>Primeira carga</small><b>'+kg(s.first)+'</b></span><span class="ev-ex-stat"><small>Carga atual</small><b>'+kg(s.current)+'</b></span><span class="ev-ex-stat"><small>Evolução</small><b class="'+dir(s.gain)+'">'+signed(s.gain)+'</b></span>'
        :'<span class="ev-ex-stat"><small>Primeira carga</small><b>—</b></span><span class="ev-ex-stat"><small>Carga atual</small><b>—</b></span><span class="ev-ex-stat"><small>Evolução</small><b class="flat">—</b></span>';
      if(stats.dataset.apPrimeira!==html){stats.innerHTML=html;stats.dataset.apPrimeira=html}
      if(s)stats.title='Primeira carga em '+date(s.firstWhen)+' · carga atual em '+date(s.currentWhen);
    }
  }finally{busy=false}
}
function ready(){
  const watch=()=>{const root=document.getElementById('historyContent');if(root&&!root.__apPrimeira){root.__apPrimeira=true;new MutationObserver(()=>apply()).observe(root,{childList:true,subtree:true})}apply()};
  watch();setInterval(watch,1500);
  window.APEvolucaoPrimeiraCarga=Object.freeze({apply,summary,lifetime});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();</script>`;

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  assert.equal(base.version, '1.12.332');
  const index = base.files['index.html'];
  const ini = index.indexOf('<script id="ap-evolucao-sem-fotos">');
  assert.ok(ini > 0, 'bloco ap-evolucao-sem-fotos não encontrado');
  const fim = index.indexOf('</script>', ini) + '</script>'.length;
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': index.slice(0, fim) + BLOCO + index.slice(fim) } };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.332-Bloqueio-Atraso-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.333-Evolucao-Primeira-Carga-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };

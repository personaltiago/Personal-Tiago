'use strict';
// Gera o 1.12.335 a partir da referência 1.12.334: troca só o conteúdo do bloco ap-evolucao-primeira-carga (index.html).
// Pedido (Tiago, chat, 02/12/2026 15:49–15:53): a evolução deve considerar todas as séries ("somar as cargas"), e marcar seta
// vermelha para baixo quando o aluno faz menos. Decisão (15:53, "Pode ser"): MÉDIA das séries concluídas com carga de cada treino
// (a soma muda com o número de séries). Primeira média fica fixa (todo o histórico); a atual é a do treino mais recente;
// ▲ verde quando sobe, ▼ vermelho com o título "Regressão" quando cai, cinza quando igual.
// Não mexe em descanso, cronômetros, alarmes, notificações, Firebase, login, financeiro nem mascotes.
// Uso: node tools/gerar-evolucao-media-1.12.335.cjs [pacote-1.12.334.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const VERSION = '1.12.335', SEQUENCE = 441;
const TITLE = 'Evolução pela média das séries, com seta de subida e de queda';
const SUMMARY = 'Na Evolução, cada exercício compara a média das séries do primeiro treino com a do treino mais recente, com seta verde quando sobe e vermelha quando cai.';
const NOTES = 'Na Evolução do aluno (aba Cargas), o resumo de cada exercício agora usa a média das séries feitas em cada treino, e não só a maior carga. Exemplo: 15, 15 e 12 kg dão média de 14 kg.\n\n'
  + 'Média inicial: a do primeiro treino registrado (fica guardada para sempre). Média atual: a do treino mais recente. A diferença aparece com seta verde (▲) quando o aluno sobe e seta vermelha (▼), com o título Regressão, quando cai.\n\n'
  + 'O gráfico, o histórico por série e a aba Repetições continuam iguais.\n\n'
  + 'Não muda o que é salvo, o treino, o descanso, o login nem o financeiro. Inclui tudo do 1.12.334 e deve ser instalado no lugar dele.';
const BLOCO = `<script id="ap-evolucao-primeira-carga">(function(){
'use strict';
// 1.12.333/1.12.335: resumo de cada exercício (aba Cargas) com primeira carga de todo o histórico, carga atual e evolução.
if(window.__AP_PUBLIC_REGISTER)return;
const fmt=v=>Number(v).toLocaleString('pt-BR',{maximumFractionDigits:1});
const kg=v=>v===null||v===undefined?'—':fmt(v)+' kg';
const signed=v=>(v>0?'▲ +':v<0?'▼ −':'')+fmt(Math.abs(v))+' kg';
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
// 1.12.335 (Tiago, 02/12/2026 15:52): compara a MÉDIA das séries concluídas com carga de cada treino (não a maior, nem a soma,
// que muda com o número de séries). Média inicial = a do primeiro treino com carga (todo o histórico); média atual = a do mais recente.
function media(e){
  const cargas=(e.sets||[]).filter(s=>s.done&&s.load!==null&&s.load!==undefined&&Number.isFinite(Number(s.load))).map(s=>Number(s.load));
  return cargas.length?cargas.reduce((a,b)=>a+b,0)/cargas.length:Number(e.value);
}
const r1=v=>Math.round(v*10)/10;
function summary(item){
  const withLoad=(item.entries||[]).filter(e=>e.value!==null&&e.value!==undefined);
  if(!withLoad.length)return null;
  const first=withLoad[0],last=withLoad.at(-1),a=r1(media(first)),b=r1(media(last));
  return {first:a,firstWhen:first.when,current:b,currentWhen:last.when,gain:r1(b-a)};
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
        ?'<span class="ev-ex-stat"><small>Média inicial</small><b>'+kg(s.first)+'</b></span><span class="ev-ex-stat"><small>Média atual</small><b>'+kg(s.current)+'</b></span><span class="ev-ex-stat"><small>'+(s.gain<0?'Regressão':'Evolução')+'</small><b class="'+dir(s.gain)+'">'+signed(s.gain)+'</b></span>'
        :'<span class="ev-ex-stat"><small>Média inicial</small><b>—</b></span><span class="ev-ex-stat"><small>Média atual</small><b>—</b></span><span class="ev-ex-stat"><small>Evolução</small><b class="flat">—</b></span>';
      if(stats.dataset.apPrimeira!==html){stats.innerHTML=html;stats.dataset.apPrimeira=html}
      if(s)stats.title='Média das séries concluídas. Primeiro treino em '+date(s.firstWhen)+' · mais recente em '+date(s.currentWhen);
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
  assert.equal(base.version, '1.12.334');
  const index = base.files['index.html'];
  const ini = index.indexOf('<script id="ap-evolucao-primeira-carga">');
  assert.ok(ini > 0, 'bloco ap-evolucao-primeira-carga não encontrado');
  const fim = index.indexOf('</script>', ini) + '</script>'.length;
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': index.slice(0, ini) + BLOCO + index.slice(fim) } };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.334-Servidor-Firebase-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.335-Evolucao-Media-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };

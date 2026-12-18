'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const source = fs.readFileSync(process.argv[2] || 'AgendaPersonal-1.12.382-Aluno-Corrige-Cadastro-Para-Revisar.agenda.json');
assert.equal(sha(source),'c33fc229ca3a45a89ac83cc193955d72ecdf4dcbc92d164b51fbcdcdc3bc73a1','Revisar a base antes de gerar.');
const app = JSON.parse(source);
assert(!app.agendaSignature);
const p = 'professor.html', a = 'index.html';
function edit(page, from, to, count=1) {
  const parts = app.files[page].split(from);
  assert.equal(parts.length-1,count,page+' trecho inesperado: '+from.slice(0,90));
  app.files[page] = parts.join(to);
}
const prof = (from,to,count) => edit(p,from,to,count);
const aluno = (from,to,count) => edit(a,from,to,count);
const parser = app.files[p].match(/ function isTimed\(raw\)\{[\s\S]+?\n \}/)[0];
aluno("htmlSafe(o.reps)+' repetições'", "htmlSafe(o.reps)+(o.rows?.some(row=>isTimed(row.reps))?'':' repetições')");
prof(parser,`${parser}
 function noLoad(load){
  return /^(?:0+(?:[.,]0+)?\\s*kg|0+(?:[.,]0+)?|peso (?:do )?corpo(?:ral)?|peso corporal|sem (?:carga|peso)(?: adicional)?|[-—–]|livre)?$/i.test(String(load??'').trim());
 }`);
prof('Object.freeze({isTimed,valid,secondsText','Object.freeze({isTimed,noLoad,valid,secondsText');
prof("['Carga',ex.load]];", "['Carga',ex.load]];\n  if(APTimedSeries.isTimed(ex.reps)&&APTimedSeries.noLoad(ex.load))prescription.pop();");
prof("ex.reps?ex.reps+' rep.':'',ex.load].filter", "ex.reps?ex.reps+(APTimedSeries.isTimed(ex.reps)?'':' rep.'):'',prescription[1]?.[1]].filter");
prof("targetReps:String(workoutTechniqueRoundPrescription(ex,i+1,g.rounds)", "targetLoad:workoutTechniqueRoundPrescription(ex,i+1,g.rounds)?.load??ex.load,\n      targetReps:String(workoutTechniqueRoundPrescription(ex,i+1,g.rounds)");
prof("const previous=window.APWorkoutPreviousSeries?.read(state,",`const timedRow=r=>APTimedSeries.isTimed(r.targetReps);
    const timeOnly=r=>timedRow(r)&&APTimedSeries.noLoad(r.targetLoad??ex.load)&&APTimedSeries.noLoad(r.load);
    const previous=window.APWorkoutPreviousSeries?.read(state,`);
prof("?'Tempo (s)':rows.some", "?'Cronômetro':rows.some");
prof('<span role="columnheader">Carga (kg)</span>',`<span role="columnheader">\${rows.every(timeOnly)?'Realizado (s)':rows.some(timeOnly)?'Realizado':'Carga (kg)'}</span>`);
prof("const lastReps=previous?.values[row.round],lastTimed=previous?.units?.[row.round]==='seconds'", "const lastTimed=previous?.units?.[row.round]==='seconds',lastReps=lastTimed===timed?previous?.values[row.round]:undefined");
prof('<small class="ws-set-target ws-set-last" title="${hesc(lastLabel)}">Última: ${lastReps!==undefined&&lastTimed?lastReps+\' s\':\'—\'}</small>', '<small class="ws-set-target">Meta: ${hesc(row.targetReps)}</small>');
prof('class="ws-set-input" aria-label="Carga em ${hesc(ex.name)}, série', 'class="ws-set-input" ${timeOnly(row)?\'hidden disabled\':\'\'} aria-label="Carga em ${hesc(ex.name)}, série');
prof('value="${hesc(displayLoad(row.load))}" placeholder="—"', 'value="${timeOnly(row)?\'\':hesc(displayLoad(row.load))}" placeholder="—"');
prof('onblur="APWorkoutCorrections.validateInput(this)"${editable?\'\':\' disabled\'}></div>',`onblur="APWorkoutCorrections.validateInput(this)"\${editable?'':' disabled'}>\${timeOnly(row)?\`<output class="ws-seconds" aria-label="Segundos realizados na série \${row.round}">\${row.done?Number(row.seconds??row.reps)||'—':0}</output>\`:''}</div>`);
prof("active?'Registre a carga e marque cada série realizada.'", "active?prescribed(ex).some(r=>APTimedSeries.isTimed(r.targetReps))?'Toque para iniciar. Ao parar, o tempo é salvo na série.':'Registre a carga e marque cada série realizada.'");
prof('Registre a carga e as repetições de cada série. A marcação','Registre cada série. A marcação');
prof("if(running){b.querySelector('[data-clock-value]').textContent=secondsText(elapsed(clock));",`if(running){
    const n=elapsed(clock), out=b.closest('.ws-set-row')?.querySelector('.ws-seconds');
    if(out&&out.textContent!==String(n))out.textContent=n;
    b.querySelector('[data-clock-value]').textContent=secondsText(n);`);
// A mesma gravação local dos campos de série. Evita renderizar todo o painel no início.
prof("if(commitWorkoutChange({workoutDrafts:{...state.workoutDrafts,[key]:{...draft,seriesClock:next}}},'',false))tick();",`if(Object.values(draft.cardio||{}).some(c=>['running','extra'].includes(c.status)))return toast('Pause o cardio antes de iniciar a série.');
  const workoutDrafts={...state.workoutDrafts,[key]:{...draft,seriesClock:next}};
  try{localStorage.setItem(DB_KEY,JSON.stringify({...state,workoutDrafts}))}
  catch(_){return toast('Não foi possível salvar o início da série.')}
  state.workoutDrafts=workoutDrafts;
  tick();`);
prof('field.value=String(seconds);check.checked=true;completeWorkoutSeriesCheck(check);tick();return;',`field.value=String(seconds);check.checked=true;
   try{check.dataset.clockStop='1';completeWorkoutSeriesCheck(check)}
   finally{delete check.dataset.clockStop;if(check.isConnected){check.checked=false;field.value=''}}
   tick();return;`);
prof('if(!grouped&&checked&&previous?.done===true)return;',`if(!grouped&&checked&&previous?.done===true)return;
  if(checked&&!input.dataset.clockStop){
   const b=input.closest('.ws-set-row')?.querySelector('[data-time-clock]');
   if(b){input.checked=false;if(b.getAttribute('aria-pressed')==='true')APTimedSeries.toggle(b);
    else toast('Use o cronômetro para registrar a série.');return}
  }`);
prof('const records=(Array.isArray(state.workoutExecutions)?state.workoutExecutions:[])',`const records=(Array.isArray(state.workoutExecutions)?state.workoutExecutions:[]).concat(root.APOnlineWorkoutProgress?.records(plan.studentId)||[])`);
// Aluno: o fluxo existente continua responsável pela ordem, descanso e persistência.
aluno('let exLoadGoalText,exSetRowsMarkupBase;', 'let exLoadGoalText,exSetRowsMarkupBase;\n'+parser+'\n'+read('aluno.js'));
aluno('toggleExerciseSet=function(e,o){if("student"', 'toggleExerciseSet=function(e,o,button=false){if("student"');
aluno('p&&p[0]===e&&p[1]===o?(r.done[e]', 'p&&p[0]===e&&p[1]===o?seriesTime.transition(n,r,s,e,o,u,button)&&(r.done[e]');
aluno('Feito</span>"),"preview"===t()?.role','Feito</span>"),seriesTime.render(),"preview"===t()?.role');
aluno("if(command==='start'){\n   if(clock?.status", "if(command==='start'){\n   if(session.seriesClock)return toast('Pare o cronômetro da série primeiro.');\n   if(clock?.status");
for(const key of ['done=exCompletedCount(session)','completed=exCompletedCount(session)']){
  const start = "const {"+(key.startsWith("done")?"context":"data")+",session,exercises}=state,"+key; aluno(start, "if(state.session.seriesClock)return toast('Pare o cronômetro da série antes de finalizar.');\n  "+start);
}
aluno('loads:exLoads(session,exActiveId,index,ex.sets),done:',`...(session.seriesSeconds?.[index]?.some(Boolean)?{seriesSeconds:session.seriesSeconds[index].slice()}:{}),
    loads:exLoads(session,exActiveId,index,ex.sets),done:`);
aluno('delete record.workoutAudioCue;', 'delete record.workoutAudioCue;delete record.seriesSeconds;');
aluno('const facts=Math.round(record.durationMs/60000)',`for(const ex of exercises){
    const times=ex.seriesSeconds?.flatMap((n,i)=>ex.done[i]&&Number.isInteger(n)&&n>0?[(i+1)+'ª: '+n+' s']:[]);
    if(times?.length)cardio.push(ex.name+' · '+times.join(' / '));
   }
   const facts=Math.round(record.durationMs/60000)`);
for (const page of [a,p]){
  edit(page,'done:ex.done.slice(),...cardioTime(ex)',`done:ex.done.slice(),...cardioTime(ex),
    ...(Array.isArray(ex.seriesSeconds)&&ex.seriesSeconds.some((n,i)=>ex.done[i]&&Number.isInteger(n)&&n>=1&&n<=86400)?
      {seriesSeconds:ex.done.map((done,i)=>{const n=ex.seriesSeconds[i];return done&&Number.isInteger(n)&&n>=1&&n<=86400?n:null})}:{})`,2);
}
require('./evolucao.cjs')({aluno,prof});
prof('<style id="ap-workout-timed-series-css">','<style id="ap-workout-timed-series-css">'+read('professor.css'));
aluno('<style id="exercise-execution-css">','<style id="exercise-execution-css">'+read('aluno.css'));
Object.assign(app,{version:'1.12.384',sequence:490,notes:'Cronômetro por série com tempo realizado e histórico em segundos.',update:{category:'general',title:'Tempo realizado por série',summary:'Professor e aluno registram o tempo no cronômetro, com a carga adicional quando prescrita.'}});
const payload=JSON.stringify(app);
fs.writeFileSync(process.argv[3]||'candidato.json',payload);
console.log(app.version,sha(payload));

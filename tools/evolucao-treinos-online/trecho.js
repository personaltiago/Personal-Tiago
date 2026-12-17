;!function(){
 'use strict';
 // 16/12/2026 (pedido do Tiago): treinos que o aluno online fez no app dele entram na Evolução do treino, na Evolução completa,
 // no PDF e na linha "Última execução" de cada treino, no aparelho do professor. Só leitura: usa os treinos que a sincronização
 // já trouxe (APWorkoutSync.records) e não grava nada em state.workoutExecutions, no aparelho do aluno ou no servidor.
 const WAIT=600000,consultado=new Map();
 const texto=(v,max=160)=>String(v??'').trim().slice(0,max);
 function host(){try{return window.parent&&window.parent!==window?window.parent:window}catch(_){return window}}
 function sync(){try{const h=host();return h.APaccounts?.isTeacher?.()===true?h.APWorkoutSync||null:null}catch(_){return null}}
 function uidDo(studentId){return texto(studentById(studentId)?.firebaseUid,128)}
 function ids(valor){
  const partes=String(valor||'').split('~');if(partes.length!==2)return null;
  try{const planId=decodeURIComponent(partes[0]),dayId=decodeURIComponent(partes[1]);return planId&&dayId?{planId,dayId}:null}catch(_){return null}
 }
 const carga=v=>typeof v==='number'&&Number.isFinite(v)?String(v).replace('.',','):'';
 function exercicios(rec,day){
  const out=[];
  for(const ex of Array.isArray(rec.exerciseRecords)?rec.exerciseRecords:[]){
   if(!ex||!Array.isArray(ex.done))continue;
   const feitas=ex.done.map((d,i)=>d===true?i:-1).filter(i=>i>=0);if(!feitas.length)continue;
   const raw=day?.exercises?.find(e=>e.id===ex.exerciseId),prescribed={sets:raw?.sets||'',reps:raw?.reps||'',load:raw?.load||'',rest:raw?.rest||''};
   const base={exerciseId:texto(ex.exerciseId),catalogId:raw?.catalogId||'',name:texto(ex.name)||raw?.name||'Exercício',muscle:raw?.muscle||'',rest:String(raw?.rest||''),prescribed};
   if(Number.isInteger(ex.performedSeconds)&&ex.performedSeconds>0){
    const tempo=workoutDurationText(ex.performedSeconds);
    out.push({...base,sets:'1',reps:tempo,unit:'seconds',load:'',performedSets:[{round:1,reps:tempo,seconds:ex.performedSeconds,unit:'seconds',load:'',done:true}],
     cardio:{performedSeconds:ex.performedSeconds,...(Number.isInteger(ex.goalSeconds)?{goalSeconds:ex.goalSeconds}:{})}});
    continue;
   }
   const performedSets=feitas.map(i=>{const alvo=texto(ex.targets?.[i]??ex.reps,40);return {round:i+1,reps:/^\d{1,3}$/.test(alvo)?Number(alvo):alvo,load:carga(ex.loads?.[i]),done:true}});
   const ultima=performedSets.at(-1);
   out.push({...base,sets:String(performedSets.length),reps:String(ultima.reps),load:ultima.load,performedSets});
  }
  return out;
 }
 function converter(studentId,rec){
  const alvo=ids(rec?.id);if(!alvo||!Number.isFinite(rec.finishedAt)||!Number.isFinite(rec.startedAt))return null;
  const plan=state.workoutPlans.find(p=>p.studentId===studentId&&p.id===alvo.planId),day=plan?.days?.find(d=>d.id===alvo.dayId);
  const exercises=exercicios(rec,day);if(!exercises.length)return null;
  const fim=new Date(rec.finishedAt);if(isNaN(fim.getTime()))return null;
  return {id:'online~'+texto(rec.id)+'~'+rec.startedAt+'~'+rec.finishedAt,source:'online',studentId,planId:alvo.planId,planName:plan?.name||'',dayId:alvo.dayId,dayName:day?.name||texto(rec.workoutName)||'Treino do aplicativo',
   date:iso(fim),recordedAt:fim.toISOString(),finishedAt:fim.toISOString(),startedAt:new Date(rec.startedAt).toISOString(),
   durationSeconds:Number.isFinite(rec.durationMs)&&rec.durationMs>=0?Math.round(rec.durationMs/1000):null,plannedDurationMinutes:null,
   bodyWeight:null,bodyWeightMeasuredAt:null,effort:null,note:'',exercises,
   totalExercises:rec.incomplete&&Number(rec.totalExercises)>0?Number(rec.totalExercises):(day?.exercises?.length||rec.exerciseRecords.length),
   onlineIntensity:texto(rec.intensity,60),onlineComment:texto(rec.comment,1000),incomplete:rec.incomplete===true};
 }
 function online(studentId){
  const uid=uidDo(studentId),s=uid&&sync();if(!s)return [];
  let lista=[];try{lista=s.records(uid)||[]}catch(_){return []}
  if(!studentById(studentId)||uidDo(studentId)!==uid)return [];
  const vistos=new Set(),out=[];
  for(const rec of lista){const r=converter(studentId,rec);if(r&&!vistos.has(r.id)){vistos.add(r.id);out.push(r)}}
  return out;
 }
 const progresso=workoutProgressRecords;
 window.workoutProgressRecords=function(studentId,range=null,planId='',dayId=''){
  const proprios=progresso.apply(this,arguments);
  const extra=online(studentId).filter(r=>validWorkoutDate(r.date)&&(!planId||r.planId===planId)&&(!dayId||r.dayId===dayId)&&(!range||r.date>=range.start&&r.date<=range.end));
  if(!extra.length)return proprios;
  return proprios.concat(extra).sort((a,b)=>a.date.localeCompare(b.date)||String(a.recordedAt||'').localeCompare(String(b.recordedAt||''))||String(a.id||'').localeCompare(String(b.id||'')));
 };
 const registros=workoutRecords;
 window.workoutRecords=function(planId,dayId=''){
  const proprios=registros.apply(this,arguments);
  const extra=online(workoutStudentId).filter(r=>r.planId===planId&&(!dayId||r.dayId===dayId));
  if(!extra.length)return proprios;
  return proprios.concat(extra).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.recordedAt||'').localeCompare(String(a.recordedAt||'')));
 };
 // Treino do aluno: sem botão de observações (não fica no aparelho do professor); mostra a intensidade e o comentário dele.
 const sessao=workoutProgressSessionHtml;
 window.workoutProgressSessionHtml=function(record,feedback=false){
  const html=sessao.apply(this,arguments);if(record?.source!=='online')return html;
  const origem='<p class="note">Registrado pelo aluno no aplicativo'+(record.onlineIntensity?' · intensidade: '+hesc(record.onlineIntensity):'')+(record.incomplete?' · treino parcial':'')+'.</p>';
  const comentario=record.onlineComment?'<p class="workout-note">'+hesc(record.onlineComment)+'</p>':'';
  let out=html.replace(/<button class="btn ghost" type="button" data-execution-id="[^"]*" onclick="openWorkoutFeedbackEditor\(this\.dataset\.executionId\)">[^<]*<\/button>/,'');
  // A origem logo abaixo de "Ficha · N de M exercícios"; o comentário do aluno no fim, onde fica a observação do professor.
  const meta=out.indexOf('</p>',out.indexOf('class="log-meta"'));
  out=meta<0||out.indexOf('class="log-meta"')<0?origem+out:out.slice(0,meta+4)+origem+out.slice(meta+4);
  const i=out.lastIndexOf('</article>');return i<0?out+comentario:out.slice(0,i)+comentario+out.slice(i);
 };
 // Ao abrir a ficha ou a evolução: busca os treinos novos do aluno (no máximo a cada 10 minutos) e redesenha a tela aberta.
 function atualizar(studentId){
  const uid=uidDo(studentId);if(!uid)return;
  if(Date.now()-(consultado.get(uid)||0)<WAIT)return;consultado.set(uid,Date.now());
  // O que a tela mostra agora: a busca da atualização de cargas pode trazer os treinos antes desta, e a tela precisa redesenhar.
  const antes=JSON.stringify(online(studentId).map(r=>r.id));
  setTimeout(async()=>{
   try{
    const h=host();if(h.APaccounts?.isTeacher?.()!==true||typeof h.APloadWorkoutSync!=='function')return;
    const s=await h.APloadWorkoutSync();
    await s.refresh(uid);
    if(workoutStudentId!==studentId||uidDo(studentId)!==uid||JSON.stringify(online(studentId).map(r=>r.id))===antes)return;
    if(document.getElementById('workoutStudentDialog')?.classList.contains('open'))renderWorkoutStudent();
    if(document.getElementById('workoutHistoryDialog')?.classList.contains('open'))renderWorkoutHistory();
   }catch(_){}
  },0);
 }
 const abrirFicha=openWorkoutStudent;
 window.openWorkoutStudent=function(sid){const r=abrirFicha.apply(this,arguments);atualizar(sid);return r};
 const abrirEvolucao=openWorkoutHistory;
 window.openWorkoutHistory=function(){const r=abrirEvolucao.apply(this,arguments);atualizar(workoutStudentId);return r};
 window.APOnlineWorkoutProgress=Object.freeze({records:online,convert:converter});
}();

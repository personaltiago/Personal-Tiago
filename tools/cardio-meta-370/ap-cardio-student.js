(function(global){
 'use strict';
 if(global.__AP_PUBLIC_REGISTER)return;
 const C=global.APCardio,el=id=>document.getElementById(id),context=()=>global.__AP_STUDENT_CONTEXT;
 const identity=(session,ex)=>JSON.stringify([context()?.storageId,session.id,session.startedAt,ex.id]);
 const clockFor=(session,ex)=>session?.cardio?.[ex.id];
 const done=(session,index,ex)=>!!session&&exChecks(session,index,ex.sets).every(Boolean);
 const goalMode=ex=>C.mode(ex)==='goal'&&C.cap(C.duration(ex))>C.duration(ex);
 // 1.12.370: últimas vezes deste cardio no histórico do aparelho (só registros com o tempo real, gravados a partir do 1.12.370).
 function records(ex){
  const out=[];
  for(const record of exStore().history||[]){
   const item=(record.exerciseRecords||[]).find(r=>r?.exerciseId===ex.id&&r.category==='Cardio'&&Number.isInteger(r.performedSeconds)&&r.performedSeconds>0);
   if(item)out.push({at:record.finishedAt,seconds:item.performedSeconds,goal:item.goalSeconds});
  }
  return out;
 }
 function recordLine(ex){
  const list=records(ex);if(!list.length)return '';
  const best=Math.max(...list.map(r=>r.seconds));
  return '<p class="ap-cardio-record">Última vez: '+htmlSafe(C.spoken(list[0].seconds))+(list.length>1?' · Melhor: '+htmlSafe(C.spoken(best)):'')+'</p>';
 }
 function decorateDetail(){
  const ex=exercisesFor(exActiveId)[exIndex],cardio=C.is(ex),previous=el('apCardioStudentClock');
  previous?.remove();el('exRestButton').hidden=cardio;el('exSetProgress').hidden=cardio;
  if(!cardio)return;
  el('exSingleLoadTable').hidden=true;el('exPairTables').hidden=true;el('exTechniqueCard').hidden=true;
  el('exPrescription').textContent=C.label(ex);
  const guide=goalMode(ex)?'Respeite o ritmo orientado pelo professor. Toque em Iniciar e acompanhe o tempo. Ao chegar na meta, o aviso sonoro toca com o aplicativo aberto e o exercício já conta como feito. Se quiser, continue: o tempo extra é registrado até você tocar em Finalizar, com limite de 1 hora.':'Respeite o ritmo orientado pelo professor. Toque em Iniciar e acompanhe o tempo do exercício. O aviso sonoro toca ao terminar com o aplicativo aberto.';
  if(exTab==='description')el('exTabContent').innerHTML='<div class="ex-info-body"><h3>Como executar</h3><p>'+htmlSafe(ex.desc)+'</p><h3>Orientações</h3><p>'+guide+'</p></div>';
  const session=exGetSession(),key=session?identity(session,ex):JSON.stringify([context()?.storageId,exActiveId,ex.id,'preview']);
  const box=document.createElement('div');box.id='apCardioStudentClock';box.innerHTML=C.panel(ex,clockFor(session,ex),key,done(session,exIndex,ex),context()?.role==='student'&&!!session,'APCardioStudent');
  if(goalMode(ex))box.querySelector('.ap-cardio-clock')?.insertAdjacentHTML('beforeend',recordLine(ex));
  el('exSingleLoadTable').before(box);paint();
 }
 function persist(data){return exSave(data)===true}
 function apply(data,session,ex,index,next){
  session.cardio={...session.cardio,[ex.id]:next};
  if(next.status==='completed'||next.status==='extra')session.done={...session.done,[index]:Array(ex.sets).fill(true)};
  return persist(data);
 }
 // Passo automático: meta cumprida (o aviso toca uma vez e o tempo segue), tempo fixo terminado, ou limite de 1 hora.
 function step(data,session,ex,index,clock){
  const result=C.advance(clock,identity(session,ex),C.duration(ex),C.mode(ex));if(!result||!apply(data,session,ex,index,result.clock))return false;
  if(result.event==='reach'){C.notify();toast('Meta cumprida: '+ex.name+'. Continue se quiser e toque em Finalizar.',5000)}
  else if(result.event==='cap'){toast('Limite de 1 hora em '+ex.name+'. Confirme o tempo feito.',6000);if(document.body.dataset.view==='exercise'&&session.id===exActiveId&&exView==='detail'&&exercisesFor(exActiveId)[exIndex]?.id===ex.id)setTimeout(()=>close(session.id,ex.id),0)}
  else{C.notify();toast('Tempo concluído: '+ex.name)}
  refresh(session.id);return true;
 }
 function refresh(workout){
  if(document.body.dataset.view==='exercise'&&workout===exActiveId){
   if(exView==='detail')renderExerciseDetail(false);else renderExerciseApp();
  }
 }
 // Finalizar depois da meta: confirma quando o tempo passou muito da meta e grava o tempo feito.
 function close(sessionId,exId,{cancellable=true}={}){
  const first=exStore(),session=first.active?.[sessionId],exercises=session?.workoutSnapshot?.exercises||exercisesFor(sessionId),index=exercises.findIndex(e=>e.id===exId),ex=exercises[index];
  if(!session||!ex||!C.is(ex))return Promise.resolve(false);
  const key=identity(session,ex),seconds=C.duration(ex),clock=clockFor(session,ex);
  if(!C.matches(clock,key,seconds)||!C.extraState(clock))return Promise.resolve(false);
  const now=Date.now(),total=C.performed(clock,now),capped=C.atCap(clock,now);
  return C.confirmPerformed({name:ex.name,total,seconds,capped,cancellable}).then(answer=>{
   if(answer===null)return false;
   const data=exStore(),again=data.active?.[sessionId],current=clockFor(again,ex);
   if(!again||again.startedAt!==session.startedAt||!C.matches(current,key,seconds)||!C.extraState(current))return false;
   const next=C.transition(current,'finish',key,seconds,Date.now(),{performed:answer,capped});if(!next||!apply(data,again,ex,index,next))return false;
   toast(ex.name+': '+C.spoken(C.performed(next))+' registrados.');refresh(sessionId);return true;
  });
 }
 function action(button,command){
  if(context()?.role!=='student'||!context()?.storageId)return;
  const data=exStore(),session=data.active[exActiveId],ex=exercisesFor(exActiveId)[exIndex],node=button.closest('.ap-cardio-clock');
  if(!session||!C.is(ex)||!node)return;
  const key=identity(session,ex),seconds=C.duration(ex),clock=clockFor(session,ex);if(node.dataset.cardioKey!==key)return;
  const auto=C.advance(clock,key,seconds,C.mode(ex));
  if(auto&&command!=='reset'){step(data,session,ex,exIndex,clock);return}
  if(command==='finish'){close(exActiveId,ex.id);return}
  if(command==='start'){
   if(clock?.status!=='extraPaused'&&done(session,exIndex,ex))return;
   if(Object.entries(session.cardio||{}).some(([id,c])=>id!==ex.id&&(c.status==='running'||c.status==='extra')&&C.matches(c,identity(session,{id}),c.durationSeconds))){toast('Pause o cronômetro em andamento antes de iniciar outro exercício.');return}
   C.prime();
  }
  if(command==='reset'&&C.extraState(clock))return;
  const next=C.transition(clock,command,key,seconds);if(!next)return;
  session.cardio={...session.cardio,[ex.id]:next};session.lastExercise=exIndex;
  if(command==='reset')session.done={...session.done,[exIndex]:Array(ex.sets).fill(false)};
  if(next.status==='completed')session.done={...session.done,[exIndex]:Array(ex.sets).fill(true)};
  if(!persist(data))return;
  if(next.status==='completed'){C.notify();toast('Tempo concluído: '+ex.name)}
  if(command==='reset'||next.status==='completed')refresh(session.id);else paint();
 }
 function paint(){
  const node=el('apCardioStudentClock')?.querySelector('.ap-cardio-clock'),ex=exercisesFor(exActiveId)[exIndex];if(!node||!C.is(ex))return;
  const session=exGetSession(),key=session?identity(session,ex):JSON.stringify([context()?.storageId,exActiveId,ex.id,'preview']);
  C.paint(node,clockFor(session,ex),C.duration(ex),done(session,exIndex,ex),context()?.role==='student'&&!!session,key);
 }
 // Cardios ainda contando depois da meta (ou pausados nela) na execução aberta.
 function pending(sessionId=exActiveId){
  const session=exStore().active?.[sessionId],exercises=session?.workoutSnapshot?.exercises||[];
  return exercises.filter(ex=>C.is(ex)&&C.matches(clockFor(session,ex),identity(session,ex),C.duration(ex))&&C.extraState(clockFor(session,ex))).map(ex=>ex.id);
 }
 // Antes de finalizar o treino: grava o tempo dos cardios que seguiam depois da meta, um de cada vez.
 async function settle(sessionId=exActiveId){
  for(const id of pending(sessionId))if(!await close(sessionId,id))return false;
  return true;
 }
 let ticking=false;
 function tick(){
  if(ticking||context()?.role!=='student'||!context()?.storageId)return;ticking=true;
  try{
   const data=exStore();for(const session of Object.values(data.active||{})){
    const exercises=session.workoutSnapshot?.exercises;if(!Array.isArray(exercises))continue;
    for(let index=0;index<exercises.length;index++){
     const ex=exercises[index],clock=clockFor(session,ex);if(!C.is(ex)||!C.advance(clock,identity(session,ex),C.duration(ex),C.mode(ex)))continue;
     if(!step(data,session,ex,index,clock))return;
    }
   }
   paint();
  }finally{ticking=false}
 }
 global.APCardioStudent=Object.freeze({decorateDetail,action,paint,tick,pending,settle,records});
 document.addEventListener('visibilitychange',tick);setInterval(tick,250);
})(window);

(function(global){
 'use strict';
 const C=global.APCardio,el=id=>document.getElementById(id);
 function owner(){try{return parent===window?'local':parent.APaccounts?.isTeacher?.()===true?parent.APaccounts.teacherUid()||'':''}catch(_){return ''}}
 const paired=(day,ex)=>global.workoutBisetGroups?.(day).some(g=>g.exerciseIds.includes(ex.id));
 const standalone=(ex,day)=>C.is(ex)&&!paired(day,ex);
 const identity=(p,d,ex,draft)=>JSON.stringify([owner(),p.studentId,p.id,d.id,draft.sessionId||draft.startedAt,ex.id]);
 const goalMode=ex=>C.mode(ex)==='goal'&&C.cap(C.duration(ex))>C.duration(ex);
 // 1.12.370: "Ao chegar no tempo" no formulário do Cardio (meta mínima, padrão, ou tempo fixo).
 const NOTE={goal:'O tempo é a meta: ao chegar nela o aviso toca e o aluno pode continuar até 1 hora. O tempo feito fica registrado.',fixed:'O cronômetro para ao terminar o tempo, como antes.'};
 function modeField(){
  let select=el('workoutExerciseCardioMode');if(select)return select;
  const box=el('workoutExerciseTime');if(!box)return null;
  const label=document.createElement('label');label.className='field ap-cardio-mode';
  label.innerHTML='<span>Ao chegar no tempo</span><select id="workoutExerciseCardioMode"><option value="goal">Meta mínima (pode passar)</option><option value="fixed">Tempo fixo (para no tempo)</option></select>';
  const note=box.querySelector('.note');if(note)note.before(label);else box.append(label);
  select=label.querySelector('select');select.addEventListener('change',syncNote);return select;
 }
 function syncNote(){const note=el('workoutExerciseTime')?.querySelector('.note'),select=modeField();if(note&&select)note.textContent=NOTE[select.value==='fixed'?'fixed':'goal']}
 function fill(ex){
  const n=C.duration(ex);el('workoutExerciseMinutes').value=n?String(Math.floor(n/60)):'';el('workoutExerciseSeconds').value=n?String(n%60):'';
  const select=modeField();if(select)select.value=C.mode(ex);syncForm();
 }
 function syncForm(){
  const cardio=C.category({category:el('workoutExerciseCategory').value});
  el('workoutExerciseForm').classList.toggle('ap-cardio-form',cardio);el('workoutExerciseTime').hidden=!cardio;
  el('workoutExerciseMinutes').disabled=!cardio;el('workoutExerciseSeconds').disabled=!cardio;
  const select=modeField();if(select){select.disabled=!cardio;if(!el('workoutExerciseEditId')?.value&&!cardio)select.value='goal'}syncNote();
 }
 function form(next){
  if(!C.category(next))return next;
  const p=workoutPlanById(el('workoutExercisePlanId').value),day=p?.days.find(d=>d.id===el('workoutExerciseDayId').value),ex=day?.exercises.find(e=>e.id===el('workoutExerciseEditId').value);
  if(workoutExerciseMode!=='catalog'&&ex&&paired(day,ex)){toast('Retire este exercício do bi-set antes de cadastrar Cardio por tempo.');return null}
  const min=el('workoutExerciseMinutes').value.trim(),sec=el('workoutExerciseSeconds').value.trim();
  const seconds=Number(min||0)*60+Number(sec||0);
  if(!/^\d*$/.test(min)||!/^\d*$/.test(sec)||Number(sec)>59||!C.valid(seconds)){
   toast('Informe o tempo: de 1 segundo a 24 horas. Use de 0 a 59 no campo Segundos.');el(Number(sec)>59?'workoutExerciseSeconds':'workoutExerciseMinutes').focus();return null;
  }
  return {...next,category:'Cardio',durationSeconds:seconds,cardioMode:modeField()?.value==='fixed'?'fixed':'goal',sets:'1',reps:seconds+' s',load:'',rest:''};
 }
 // Leva o modo ao aluno dentro da área publicada (o campo vai no payload, que já é texto livre para o Firebase).
 const model=global.APStudentModel;
 if(model&&typeof model.makeArea==='function')global.APStudentModel=Object.freeze({...model,makeArea:function(state,student){
  const area=model.makeArea.apply(this,arguments);
  try{
   for(const plan of area?.plans||[]){
    const source=(state?.workoutPlans||[]).find(p=>p.id===plan.id&&p.studentId===student?.id);if(!source)continue;
    for(const day of plan.days||[]){
     const sourceDay=(source.days||[]).find(d=>d.id===day.id);if(!sourceDay)continue;
     for(const ex of day.exercises||[]){if(ex.category==='Cardio'&&sourceDay.exercises?.find(e=>e.id===ex.id)?.cardioMode==='fixed')ex.cardioMode='fixed'}
    }
   }
  }catch(_){}
  return area;
 }});
 // Fase 3: últimas execuções registradas deste cardio (do aluno, ficha e dia) e sugestão de nova meta.
 // Tempo feito: aulas presenciais (state.workoutExecutions) e treinos que o aluno fez sozinho no app e enviou (APWorkoutSync).
 const sessionId=(plan,day)=>[plan,day].map(v=>encodeURIComponent(v).replace(/'/g,'%27')).join('~').slice(0,160);
 function online(p,day,ex){
  let list=[];
  try{const uid=studentById(p.studentId)?.firebaseUid||'',sync=window.parent.APWorkoutSync;if(uid&&sync?.records)list=sync.records(uid)||[]}catch(_){return []}
  const id=sessionId(p.id,day.id),out=[];
  for(const record of Array.isArray(list)?list:[]){
   if(!record||record.id!==id||!Number.isFinite(record.finishedAt))continue;
   const entry=(record.exerciseRecords||[]).find(e=>e?.exerciseId===ex.id),seconds=entry?.performedSeconds,goal=entry?.goalSeconds;
   if(Number.isInteger(seconds)&&seconds>0&&Number.isInteger(goal)&&goal>0)out.push({id:'app:'+record.finishedAt,when:record.finishedAt,seconds,goal,app:true});
  }
  return out;
 }
 function executions(p,day,ex){
  const out=online(p,day,ex);
  for(const record of Array.isArray(state.workoutExecutions)?state.workoutExecutions:[]){
   if(!record||record.studentId!==p.studentId||record.planId!==p.id||record.dayId!==day.id)continue;
   const entry=(record.exercises||[]).find(e=>e?.exerciseId===ex.id),row=entry?.performedSets?.find(r=>r?.unit==='seconds'&&r.done!==false);
   const seconds=Number(row?.seconds??row?.reps),goal=Number(row?.goalSeconds),when=Date.parse(record.finishedAt||record.recordedAt||'')||Date.parse(String(record.date||'')+'T12:00:00')||0;
   if(Number.isInteger(seconds)&&seconds>0&&Number.isInteger(goal)&&goal>0)out.push({id:String(record.id||''),when,seconds,goal,app:false});
  }
  return out.sort((a,b)=>b.when-a.when||b.id.localeCompare(a.id));
 }
 // Regra: em pelo menos 2 das 3 últimas vezes com a meta atual, passou dela em 10% e 1 minuto. Sobe metade da média do excesso,
 // arredondada para minuto cheio, entre 1 e 5 minutos, sem passar de 1 hora. Nada muda sem o professor tocar em Aplicar.
 function suggestion(p,day,ex){
  const goal=C.duration(ex);if(!goalMode(ex)||goal<60)return null;
  const last=executions(p,day,ex).filter(r=>r.goal===goal).slice(0,3),over=last.filter(r=>r.seconds>=Math.max(goal*1.1,goal+60));
  if(last.length<2||over.length<2)return null;
  const mean=over.reduce((n,r)=>n+r.seconds,0)/over.length,step=Math.min(300,Math.max(60,Math.round((mean-goal)/2/60)*60));
  const next=Math.min(C.LIMIT,Math.floor(goal/60)*60+step);if(next<=goal)return null;
  return {last,next,record:last[0].id};
 }
 const DISMISS='ap_cardio_sugestao_v1';
 function dismissed(p,day,ex,record){try{return JSON.parse(localStorage.getItem(DISMISS)||'{}')[[p.id,day.id,ex.id].join('|')]===record}catch(_){return false}}
 function suggestionHtml(p,day,ex,archived){
  const s=archived?null:suggestion(p,day,ex);if(!s||dismissed(p,day,ex,s.record))return '';
  return '<div class="ap-cardio-suggestion" data-cardio-suggestion="'+hesc(ex.id)+'"><p class="ap-cardio-history">Últimas vezes: '+s.last.map(r=>hesc(C.spoken(r.seconds)+(r.app?' (app)':''))).join(' · ')+' (meta atual '+hesc(C.spoken(C.duration(ex)))+')</p><p><strong>Sugestão:</strong> subir a meta para '+hesc(C.spoken(s.next))+'.</p><div class="ap-cardio-suggestion-actions"><button class="btn primary" type="button" data-exercise-id="'+hesc(ex.id)+'" data-seconds="'+s.next+'" onclick="APCardioTeacher.applySuggestion(this)">Aplicar '+hesc(C.spoken(s.next))+'</button><button class="btn ghost" type="button" data-exercise-id="'+hesc(ex.id)+'" data-record="'+hesc(s.record)+'" onclick="APCardioTeacher.dismissSuggestion(this)">Agora não</button></div></div>';
 }
 function applySuggestion(button){
  const p=currentWorkoutPlan(),day=currentWorkoutDay(),ex=day?.exercises.find(e=>e.id===button.dataset.exerciseId),seconds=Number(button.dataset.seconds);
  if(!p||!day||!ex||workoutPlanArchived(p)||workoutRunning(p,day)||!C.valid(seconds))return;
  const s=suggestion(p,day,ex);if(!s||s.next!==seconds)return toast('A sugestão mudou. Abra o treino novamente.');
  const next={...ex,durationSeconds:seconds,reps:seconds+' s'},plan={...p,days:p.days.map(d=>d.id===day.id?{...d,exercises:d.exercises.map(e=>e.id===ex.id?next:e)}:d)};
  if(commitWorkoutChange({workoutPlans:state.workoutPlans.map(item=>item.id===p.id?plan:item)},'Meta do cardio atualizada · '+ex.name+' · '+C.spoken(seconds)))toast('Meta de '+ex.name+': '+C.spoken(seconds)+'.');
 }
 function dismissSuggestion(button){
  const p=currentWorkoutPlan(),day=currentWorkoutDay();if(!p||!day)return;
  try{const all=JSON.parse(localStorage.getItem(DISMISS)||'{}');all[[p.id,day.id,button.dataset.exerciseId].join('|')]=button.dataset.record;localStorage.setItem(DISMISS,JSON.stringify(all))}catch(_){}
  button.closest('.ap-cardio-suggestion')?.remove();
 }
 function card(ex,index,p,day,{running,archived}){
  const draft=state.workoutDrafts[workoutDraftKey(p.id,day.id)]||{},value=draft.values?.[ex.id],seconds=C.duration(ex),key=identity(p,day,ex,draft);
  const video=workoutExerciseVideoUrl(ex),youtube=workoutYouTubeVideo(video);
  return `<article class="workout-exercise ap-cardio-exercise${video?' has-preview':''}${running&&value?.done?' is-completed':''}" data-exercise-id="${hesc(ex.id)}"><div class="workout-exercise-layout"><div class="workout-exercise-main"><div class="workout-exercise-head"><details data-exercise-id="${hesc(ex.id)}" open><summary><strong>${hesc(ex.name)}</strong><small class="ap-cardio-duration">${hesc(C.label(ex))}</small></summary><div class="workout-exercise-body"><div class="workout-tags">${[ex.muscle,ex.category].filter(Boolean).map(s=>`<span>${hesc(s)}</span>`).join('')}</div>${workoutGuidanceBadge(ex)}${ex.notes?`<p class="workout-note"><strong>Como fazer</strong><br>${hesc(ex.notes)}</p>`:''}${ex.observations?`<p class="workout-note"><strong>Observação</strong><br>${hesc(ex.observations)}</p>`:''}${running?'':suggestionHtml(p,day,ex,archived)}</div></details></div></div><aside class="workout-exercise-side">${youtube||APExternalVideo.isTikTok(video)?workoutVideoThumbnail({...ex,video},'openWorkoutExerciseVideo',true):video?`<button class="btn" type="button" data-external-video="${hesc(video)}" onclick="openWorkoutExternalVideo(this.dataset.externalVideo)">Abrir vídeo</button>`:''}<button class="btn exercise-edit" type="button" data-exercise-id="${hesc(ex.id)}" onclick="openWorkoutExerciseEditor(this.dataset.exerciseId)"${archived?' disabled':''}>Editar</button>${video?'':'<small class="workout-video-missing">Sem vídeo</small>'}</aside></div>${running?C.panel(ex,draft.cardio?.[ex.id],key,value?.done===true,true,'APCardioTeacher'):''}${workoutExercisesOrdering&&!archived?`<div class="workout-move"><button class="btn" type="button" data-exercise-id="${hesc(ex.id)}" onclick="moveWorkoutExercise(this.dataset.exerciseId,-1)"${index===0?' disabled':''}>↑</button><button class="btn" type="button" data-exercise-id="${hesc(ex.id)}" onclick="moveWorkoutExercise(this.dataset.exerciseId,1)"${index===day.exercises.length-1?' disabled':''}>↓</button></div>`:''}</article>`;
 }
 function persist(p,day,ex,clock,reset=false){
  const key=workoutDraftKey(p.id,day.id),draft=state.workoutDrafts[key],values={...draft.values};
  if(reset)values[ex.id]={done:false,sets:'',reps:'',load:'',series:{}};
  // Depois da meta o tempo feito fica gravado (e é atualizado a cada pausa): salvar a execução com o cardio pausado guarda esse
  // tempo. O cartão só passa a "concluído" (e se recolhe) ao Finalizar, para o cronômetro continuar visível no tempo extra.
  if(clock.status==='completed'||C.extraState(clock)){
   const goal=clock.durationSeconds,seconds=C.performed(clock);
   const row={round:1,done:true,reps:seconds,seconds,unit:'seconds',load:'',completedAt:clock.completedAt||clock.reachedAt||Date.now(),prescribedReps:goal+' s',prescribedLoad:'',goalSeconds:goal,...(seconds>goal?{extraSeconds:seconds-goal}:{})};
   values[ex.id]={...values[ex.id],done:clock.status==='completed',sets:'1',reps:seconds+' s',load:'',series:{1:row}};
  }
  const workoutDrafts={...state.workoutDrafts,[key]:{...draft,cardio:{...draft.cardio,[ex.id]:clock},values}};
  try{localStorage.setItem(DB_KEY,JSON.stringify({...state,workoutDrafts}))}
  catch(_){toast('Não foi possível salvar o cronômetro. O registro anterior foi mantido.',5500);return false}
  state.workoutDrafts=workoutDrafts;try{global.APTeacherSync?.changed()}catch(_){}return true;
 }
 function redraw(p,day){
  if(currentWorkoutPlan()?.id!==p.id||currentWorkoutDay()?.id!==day.id)return;
  const sheet=el('workoutDayDialog')?.querySelector('.sheet'),top=sheet?.scrollTop||0;renderWorkoutDay();if(sheet)sheet.scrollTop=top;updateWorkoutProgress();
 }
 function step(p,day,ex,draft,clock){
  const result=C.advance(clock,identity(p,day,ex,draft),C.duration(ex),C.mode(ex));if(!result||!persist(p,day,ex,result.clock))return false;
  if(result.event==='reach'){C.notify();toast('Meta cumprida: '+ex.name+'. O tempo extra continua até Finalizar.',5000)}
  else if(result.event==='cap'){toast('Limite de 1 hora em '+ex.name+'. Confirme o tempo feito.',6000);setTimeout(()=>close(p,day,ex),0)}
  else{C.notify();toast('Tempo concluído: '+ex.name)}
  redraw(p,day);return true;
 }
 function close(p,day,ex,{cancellable=true}={}){
  const draft=state.workoutDrafts[workoutDraftKey(p.id,day.id)],key=identity(p,day,ex,draft),seconds=C.duration(ex),clock=draft?.cardio?.[ex.id];
  if(!C.matches(clock,key,seconds)||!C.extraState(clock))return Promise.resolve(false);
  const now=Date.now(),total=C.performed(clock,now),capped=C.atCap(clock,now);
  return C.confirmPerformed({name:ex.name,total,seconds,capped,cancellable}).then(answer=>{
   if(answer===null)return false;
   const again=state.workoutDrafts[workoutDraftKey(p.id,day.id)],current=again?.cardio?.[ex.id];
   if(!again||identity(p,day,ex,again)!==key||!C.matches(current,key,seconds)||!C.extraState(current))return false;
   const next=C.transition(current,'finish',key,seconds,Date.now(),{performed:answer,capped});if(!next||!persist(p,day,ex,next))return false;
   toast(ex.name+': '+C.spoken(C.performed(next))+' registrados.');redraw(p,day);return true;
  });
 }
 function action(button,command){
  if(!owner())return;
  const p=currentWorkoutPlan(),day=currentWorkoutDay(),node=button.closest('.ap-cardio-clock'),article=button.closest('.workout-exercise'),ex=day?.exercises.find(e=>e.id===article?.dataset.exerciseId);
  if(!p||!day||!ex||!standalone(ex,day)||workoutPlanArchived(p)||!workoutRunning(p,day))return;
  const draft=state.workoutDrafts[workoutDraftKey(p.id,day.id)],key=identity(p,day,ex,draft),seconds=C.duration(ex),clock=draft.cardio?.[ex.id];if(!node||node.dataset.cardioKey!==key)return;
  if(C.advance(clock,key,seconds,C.mode(ex))&&command!=='reset'){step(p,day,ex,draft,clock);return}
  if(command==='finish'){close(p,day,ex);return}
  if(command==='start'){
   if(clock?.status!=='extraPaused'&&draft.values?.[ex.id]?.done)return;
   if(Object.entries(draft.cardio||{}).some(([id,c])=>id!==ex.id&&(c.status==='running'||c.status==='extra')&&C.matches(c,identity(p,day,{id},draft),c.durationSeconds))||global.APTimedSeries?.clockFor(p,day)){toast('Pause o cronômetro em andamento antes de iniciar outro exercício.');return}
   C.prime();
  }
  if(command==='reset'&&C.extraState(clock))return;
  const next=C.transition(clock,command,key,seconds);if(!next||!persist(p,day,ex,next,command==='reset'))return;
  if(next.status==='completed'){C.notify();toast('Tempo concluído: '+ex.name)}
  if(command==='reset'||next.status==='completed')redraw(p,day);else paint();
 }
 function paint(){
  const p=currentWorkoutPlan(),day=currentWorkoutDay();if(!p||!day)return;
  const draft=state.workoutDrafts[workoutDraftKey(p.id,day.id)]||{};
  for(const node of el('workoutDayContent')?.querySelectorAll('.ap-cardio-clock')||[]){
   const ex=day.exercises.find(e=>e.id===node.closest('.workout-exercise')?.dataset.exerciseId);if(!ex)continue;
   C.paint(node,draft.cardio?.[ex.id],C.duration(ex),draft.values?.[ex.id]?.done,!!owner()&&workoutRunning(p,day)&&!workoutPlanArchived(p),identity(p,day,ex,draft));
  }
 }
 function active(p,day){
  if(!p||!day)return false;const draft=state.workoutDrafts[workoutDraftKey(p.id,day.id)];if(!draft||!workoutRunning(p,day))return false;
  return day.exercises.some(ex=>standalone(ex,day)&&['running','extra'].includes(draft.cardio?.[ex.id]?.status)&&C.matches(draft.cardio[ex.id],identity(p,day,ex,draft),C.duration(ex)));
 }
 let ticking=false;
 function tick(){
  if(ticking||!owner())return;ticking=true;
  try{
   for(const p of state.workoutPlans||[])for(const day of p.days||[]){
    const draft=state.workoutDrafts[workoutDraftKey(p.id,day.id)];if(!draft||!workoutRunning(p,day)||workoutPlanArchived(p))continue;
    for(const ex of day.exercises||[]){
     const clock=draft.cardio?.[ex.id];if(!standalone(ex,day)||!C.advance(clock,identity(p,day,ex,draft),C.duration(ex),C.mode(ex)))continue;
     step(p,day,ex,draft,clock);
    }
   }
   paint();
  }finally{ticking=false}
 }
 global.APCardioTeacher=Object.freeze({fill,syncForm,form,standalone,card,action,paint,active,tick,suggestion,applySuggestion,dismissSuggestion,executions});
 el('workoutExerciseCategory').addEventListener('change',syncForm);
 document.addEventListener('visibilitychange',tick);setInterval(tick,250);
})(window);

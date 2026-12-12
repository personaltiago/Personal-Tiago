(function(){
 'use strict';
 const module={exports:{}};
 (function(module){/* MOTOR */})(module);
 const {copiarFicha}=module.exports;
 const screen=document.getElementById('screen-workouts'), list=document.getElementById('workoutStudentList'),
       filtros=screen?.querySelector('.workout-search');
 if(!list||!filtros)return;
 const toggle=document.createElement('button');
 toggle.id='apCopyMode';toggle.className='btn';toggle.type='button';toggle.textContent='Copiar treino';
 toggle.setAttribute('aria-pressed','false');filtros.append(toggle);
 const progress=document.createElement('p');progress.id='apCopyProgress';progress.className='note';progress.hidden=true;
 progress.setAttribute('role','status');filtros.after(progress);
 const modal=document.createElement('div');modal.className='dialog';modal.id='apCopyDialog';modal.setAttribute('role','dialog');
 modal.setAttribute('aria-labelledby','apCopyTitle');modal.setAttribute('aria-hidden','true');
 modal.innerHTML='<div class="sheet"><div class="sheet-head"><h3 id="apCopyTitle"></h3><button type="button" class="close" aria-label="Fechar cópia">×</button></div><div id="apCopyBody"></div></div>';
 document.body.append(modal);
 const titulo=modal.querySelector('h3'), body=modal.querySelector('#apCopyBody');
 let step='off', orig='', picked='', draft=null;
 const aluno=id=>state.students.find(s=>s.id===id&&s.archived!==true);
 const fichas=sid=>state.workoutPlans.filter(p=>p.studentId===sid&&!workoutPlanArchived(p)&&p.days?.some(d=>d.exercises?.length));
 const botao=(label,fn,cls='btn')=>{
  const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.addEventListener('click',fn);return b;
 };
 const cancelarModal=()=>{draft=null;closeDialog(modal.id)};
 modal.querySelector('.close').addEventListener('click',cancelarModal);
 function voltar(){
  cancelarModal();step='off';orig='';picked='';renderWorkouts();
 }
 function update(){
  if(step==='destino'&&(!aluno(orig)||!fichas(orig).some(f=>f.id===picked))){step='origem';picked='';orig='';}
  toggle.setAttribute('aria-pressed',String(step!=='off'));
  toggle.classList.toggle('primary',step!=='off');
  toggle.textContent=step==='off'?'Copiar treino':'Cancelar cópia';
  progress.hidden=step==='off';
  progress.textContent=step==='origem'?'Escolha de quem copiar a ficha.':step==='destino'?'Escolha quem vai receber a cópia.':'';
  for(const row of list.querySelectorAll('.workout-roster-row')){
   const sid=row.querySelector('.workout-student-choice')?.dataset.studentId;
   if(!sid||step==='off')continue;
   const actions=document.createElement('div');actions.className='ap-copy-row';
   if(step==='origem'&&fichas(sid).length)actions.append(botao('Copiar',()=>pick(sid)));
   if(step==='destino'){
    if(sid===orig){const s=document.createElement('span');s.textContent='Origem escolhida';actions.append(s);}
    else actions.append(botao('Selecionar',()=>destino(sid),'btn primary'));
   }
   if(actions.childElementCount){row.classList.add('ap-copy-enabled');row.append(actions);}
  }
 }
 const original=renderWorkouts;
 renderWorkouts=function(){const r=original.apply(this,arguments);update();return r;};
 toggle.addEventListener('click',()=>{if(step!=='off')return voltar();step='origem';renderWorkouts();});
 function choose(sid,pid){
  if(step!=='origem'||!aluno(sid)||!fichas(sid).some(p=>p.id===pid))return;
  orig=sid;picked=pid;step='destino';cancelarModal();
  // Search is frequently used to find the source; clear it so other students reappear.
  const q=document.getElementById('workoutSearch');if(q)q.value='';
  for(const key of ['workoutTypeFilter','workoutStatusFilter'])document.getElementById(key).value='';
  renderWorkouts();
 }
 function pick(sid){
  if(step!=='origem')return;
  const plans=fichas(sid);if(plans.length===1)return choose(sid,plans[0].id);
  if(!plans.length)return;
  titulo.textContent='Qual ficha você quer copiar?';body.replaceChildren();
  plans.forEach(p=>body.append(botao(p.name||'Ficha de treino',()=>choose(sid,p.id))));
  openDialog(modal.id);
 }
 function destino(sid){
  if(step!=='destino'||sid===orig||!aluno(sid))return;
  const source=fichas(orig).find(p=>p.id===picked);if(!source){voltar();return toast('Não foi possível localizar a ficha de origem.');}
  let copy;
  try{
   const used=new Set(state.workoutPlans.flatMap(p=>[p.id,...p.days.flatMap(d=>[d.id,...d.exercises.map(e=>e.id),...(d.bisets||[]).map(g=>g.id)])]));
   const novoId=()=>{let x;do{x=id()}while(used.has(x));used.add(x);return x};
   copy=copiarFicha(source,sid,{novoId,hoje:iso(new Date()),agora:new Date().toISOString(),
    catalogo:WORKOUT_STARTER_EXERCISES,categorias:WORKOUT_CATEGORIES,musculos:WORKOUT_MUSCLES});
  }catch(e){return toast(e.message);}
  draft={sid,from:orig,pid:picked,source:JSON.stringify(source),copy};
  titulo.textContent='Confirmar cópia do treino';body.replaceChildren();
  const p=document.createElement('p');p.textContent='Criar uma ficha nova para '+aluno(sid).name+'? A ficha começa sem cargas, orientações gerais, observações ou histórico da origem. A ficha ficará oculta até você revisar.';
  body.append(p);
  if(copy.personalizados||copy.tecnicasRevisar){
   const note=document.createElement('p');note.className='note';note.textContent='Revise os nomes dos exercícios personalizados e as técnicas antes de liberar a ficha. Nenhum texto pessoal foi transferido.';body.append(note);
  }
  body.append(botao('Voltar',cancelarModal),botao('Criar cópia',salvar,'btn primary'));
  openDialog(modal.id);
 }
 function salvar(){
  const d=draft;if(!d||step!=='destino'||d.sid===d.from||!aluno(d.sid))return;
  const source=fichas(d.from).find(p=>p.id===d.pid);
  if(!aluno(d.from)||!source||JSON.stringify(source)!==d.source){cancelarModal();return toast('A ficha original mudou. Confira e selecione novamente.');}
  if(!commitWorkoutChange({workoutPlans:[...state.workoutPlans,d.copy.plan]},'Ficha copiada sem cargas.',false))return;
  voltar();toast('Cópia criada. Revise a ficha antes de mostrar ao aluno.');
  openWorkoutStudent(d.sid);selectWorkoutPlan(d.copy.plan.id);
 }
})();

;(function(){
 'use strict';
 // 1.12.381 (Tiago, 17/12/2026, prints do catálogo com o mesmo vídeo em "Abdominal Máquina" e "Abdominal Crunches Máquina"):
 // o aviso de vídeo repetido existia, mas ficava embaixo do campo, fora da tela, e não impedia salvar. Escolha do Tiago: bloquear.
 // Regra: não salva quando o vídeo foi colocado ou trocado nesta edição e já está em outro exercício (catálogo ou fichas).
 // Um vídeo que já estava salvo assim antes desta edição não bloqueia (para não travar a edição de duplicatas antigas).
 // Respeita a opção "Aviso de vídeo repetido" da Central de atualizações: desligada, não avisa nem bloqueia.
 // Sem o formulário de exercícios (página parcial, teste isolado do bloco): não faz nada.
 if([typeof fillWorkoutExerciseFields,typeof updateWorkoutVideoField,typeof saveWorkoutExercise,typeof APVideoDuplicates].some(t=>t!=='function'&&t!=='object'))return;
 const el=id=>document.getElementById(id);
 let original='';
 const key=value=>APVideoDuplicates.key(normalizedWorkoutVideoUrl(String(value||'').trim()));
 const enabled=()=>window.APTeacherFeatures?.enabled('duplicateVideoWarning')!==false;
 function matches(){
  const input=el('workoutExerciseVideo');if(!input)return [];
  return APVideoDuplicates.find({video:normalizedWorkoutVideoUrl(input.value),current:{
   mode:workoutExerciseMode,name:el('workoutExerciseName').value,catalogId:el('workoutExerciseCatalogId').value,
   planId:el('workoutExercisePlanId').value,dayId:el('workoutExerciseDayId').value,exerciseId:el('workoutExerciseEditId').value
  },catalog:workoutCatalogItems(),plans:state.workoutPlans||[]});
 }
 const changed=()=>{const now=key(el('workoutExerciseVideo')?.value);return !!now&&now!==original};
 function explain(){
  const box=el('workoutVideoDuplicateWarning'),p=box?.querySelector('p');if(!p)return;
  p.textContent=changed()?'Não dá para salvar: o mesmo vídeo não pode ficar em dois exercícios. Use outro link ou apague este.'
   :'Este vídeo já estava repetido antes. Para corrigir, troque o vídeo de um dos exercícios.';
 }
 const fill=fillWorkoutExerciseFields;
 fillWorkoutExerciseFields=function(...args){
  const result=fill.apply(this,args);
  original=key(el('workoutExerciseVideo')?.value);
  try{explain()}catch(_){}
  return result;
 };
 const update=updateWorkoutVideoField;
 updateWorkoutVideoField=function(...args){
  const box=el('workoutVideoDuplicateWarning'),before=box?box.hidden:true;
  const result=update.apply(this,args);
  try{explain();if(box&&before&&!box.hidden)box.scrollIntoView({block:'center'})}catch(_){}
  return result;
 };
 const save=saveWorkoutExercise;
 saveWorkoutExercise=function(event){
  let found=[];
  try{if(enabled()&&changed())found=matches()}catch(_){found=[]}
  if(found.length){
   event?.preventDefault?.();
   try{APVideoDuplicateUI.refresh();explain();el('workoutVideoDuplicateWarning')?.scrollIntoView({block:'center'})}catch(_){}
   return;
  }
  return save.apply(this,arguments);
 };
})();

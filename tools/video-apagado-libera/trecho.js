;(function(){
 'use strict';
 // Tiago, 21/12/2026: apagou do catálogo o exercício que tinha o vídeo e, ao pôr o mesmo link no exercício novo, o app ainda dizia
 // que o vídeo estava no apagado. Causa: quem está em alguma ficha, ao ser apagado do catálogo, fica guardado com catalogRemoved
 // (as fichas e o histórico são mantidos), e a busca de vídeo repetido lia todas as fichas, inclusive as cópias do apagado.
 // Regra: exercício apagado do catálogo libera o vídeo. As cópias dele nas fichas não contam como "outro exercício".
 // Nada é gravado nem apagado: fichas, histórico e o vídeo dentro delas ficam iguais. Vale para o aviso e para o bloqueio ao salvar.
 // Este bloco carrega antes do modelo do vídeo repetido (ap-video-duplicates): o embrulho entra quando a página termina de carregar,
 // antes de qualquer edição. Sem o modelo ou sem o estado do professor (teste isolado do bloco): não faz nada.
 if(typeof document==='undefined')return;
 let base=null;
 const gone=item=>!!item&&item.catalogRemoved===true;
 function removedItems(){
  const own=(Array.isArray(state.exerciseCatalog)?state.exerciseCatalog:[]).filter(gone);
  const overrides=state.exerciseCatalogOverrides&&typeof state.exerciseCatalogOverrides==='object'?state.exerciseCatalogOverrides:{};
  const starter=typeof WORKOUT_STARTER_EXERCISES!=='undefined'&&Array.isArray(WORKOUT_STARTER_EXERCISES)?WORKOUT_STARTER_EXERCISES:[];
  // Exercício do app apagado: vale o nome original e o nome editado, se houver.
  const app=starter.filter(ex=>ex&&gone(overrides[ex.id])).flatMap(ex=>[ex,{...ex,...overrides[ex.id],id:ex.id}]);
  return [...own,...app];
 }
 function find(args={}){
  const removed=removedItems();
  if(!removed.length||!Array.isArray(args.plans))return base.find(args);
  const ids=new Set(removed.map(ex=>ex.id)),catalog=(Array.isArray(args.catalog)?args.catalog:[]).filter(ex=>!gone(ex));
  const live=new Set(catalog.map(ex=>ex&&ex.id));
  // Cópia de ficha do apagado: ligada a ele pelo id ou, sem ligação a um exercício que continua no catálogo, pelo nome.
  const copy=ex=>!!ex&&(ids.has(ex.catalogId)||!live.has(ex.catalogId)&&removed.some(item=>base.sameExercise(ex,item)));
  const plans=args.plans.map(plan=>plan&&Array.isArray(plan.days)?{...plan,days:plan.days.map(day=>day&&Array.isArray(day.exercises)
   ?{...day,exercises:day.exercises.filter(ex=>!copy(ex))}:day)}:plan);
  return base.find({...args,catalog,plans});
 }
 function install(){
  const model=globalThis.APVideoDuplicates;
  if(base||!model||typeof model.find!=='function'||typeof model.sameExercise!=='function'||typeof state!=='object'||!state)return;
  base=model;globalThis.APVideoDuplicates=Object.freeze({...model,find});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();

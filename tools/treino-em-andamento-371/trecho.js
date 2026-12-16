;(function(global){
 'use strict';
 // Tela Treino: com treino iniciado nas últimas 4 horas, Treino abre direto esse treino.
 // A seta da lista de exercícios volta para a seleção de treinos. Passado o prazo, a lista normal volta a aparecer.
 const LIMITE_EM_ANDAMENTO_MS=4*60*60*1000;
 const abrirTreinosOriginal=global.openWorkouts;
 const abrirExercicioOriginal=global.openExerciseHub;
 const voltarExercicioOriginal=global.exerciseBack;
 let abertoPelaTela=false;
 function treinoEmAndamentoRecente(){
  try{
   const ativos=exStore().active||{},agora=Date.now();
   const ids=workoutsForProfile().map(w=>w.id).filter(id=>{
    const s=ativos[id];
    return s&&Number.isFinite(s.startedAt)&&agora-s.startedAt<=LIMITE_EM_ANDAMENTO_MS;
   });
   ids.sort((a,b)=>ativos[b].startedAt-ativos[a].startedAt);
   return ids[0]||null;
  }catch(_){return null}
 }
 global.openExerciseHub=function(){abertoPelaTela=false;return abrirExercicioOriginal.apply(this,arguments)};
 global.openWorkouts=function(){
  const id=treinoEmAndamentoRecente();
  if(!id)return abrirTreinosOriginal.apply(this,arguments);
  abrirExercicioOriginal(id);
  abertoPelaTela=true;
 };
 global.exerciseBack=function(){
  if(abertoPelaTela&&exView==='list'){
   abertoPelaTela=false;
   wsSelected=exActiveId;
   return abrirTreinosOriginal();
  }
  return voltarExercicioOriginal.apply(this,arguments);
 };
})(window);

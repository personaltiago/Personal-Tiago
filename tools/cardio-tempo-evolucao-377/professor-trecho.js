;(function(global){
 'use strict';
 // 1.12.377: no professor, o cardio entra em "Cargas por exercício" (Evolução do treino e PDF) pelo tempo feito, em minutos.
 // Vale para a aula presencial (série com goalSeconds, gravada pelo cronômetro do cardio) e para o treino do aluno no aplicativo
 // (convertido com ex.cardio). Exercícios por tempo que não são cardio (prancha etc.) e grupos com carga numérica ficam como antes.
 if(typeof global.workoutProgressModel!=='function'||global.APCardioTempoEvolucao)return;
 function tempo(ex){
  const sets=Array.isArray(ex?.performedSets)?ex.performedSets:[],row=sets.find(r=>r&&r.unit==='seconds'&&r.done!==false);
  const cardio=ex?.cardio&&typeof ex.cardio==='object'?ex.cardio:null;
  const goal=Number.isInteger(row?.goalSeconds)&&row.goalSeconds>0?row.goalSeconds:Number.isInteger(cardio?.goalSeconds)&&cardio.goalSeconds>0?cardio.goalSeconds:null;
  if(!row||(goal===null&&!cardio))return null;
  const seconds=Number(row.seconds??row.reps);
  return Number.isInteger(seconds)&&seconds>0&&seconds<=86400?{seconds,goal}:null;
 }
 const minutos=seconds=>Math.round(seconds/6)/10;
 const modelo=global.workoutProgressModel;
 global.workoutProgressModel=function(){
  const model=modelo.apply(this,arguments);
  for(const group of model?.groups||[]){
   if(group.points.length)continue;
   const pontos=group.entries.map(entry=>({entry,t:tempo(entry.exercise)})).filter(x=>x.t);
   if(!pontos.length)continue;
   group.cardio=true;
   group.points=pontos.map(({entry,t})=>({date:entry.date,value:minutos(t.seconds),seconds:t.seconds,goal:t.goal,recordId:entry.recordId,cardio:true}));
  }
  return model;
 };
 const grupoAtual=()=>{const model=currentWorkoutProgressModel();return model?model.groups.find(g=>g.key===workoutProgressExerciseKey)||model.groups[0]:null};
 const desenhar=global.renderWorkoutProgressExercise;
 global.renderWorkoutProgressExercise=function(){
  const target=document.getElementById('workoutProgressExerciseChart'),group=target?grupoAtual():null;
  if(!group?.cardio)return desenhar.apply(this,arguments);
  workoutProgressExerciseKey=group.key;
  const ultimo=group.points.at(-1);
  target.innerHTML=workoutProgressChartCard(group.points,group.name+' · tempo do cardio','min')+`<p class="note">${hesc(group.dayName)} · ${hesc(group.planName)}. Cardio: tempo feito no cronômetro (meta e tempo extra), em minutos.${ultimo?` Último: ${hesc(workoutDurationText(ultimo.seconds))}${ultimo.goal?` (meta ${hesc(workoutDurationText(ultimo.goal))})`:''}.`:''}</p>`;
 };
 const celula=global.workoutProgressLoadCell;
 global.workoutProgressLoadCell=function(group,last=false){
  if(!group?.cardio)return celula.apply(this,arguments);
  const point=last?group.points.at(-1):group.points[0];
  return point?`${workoutProgressNumber(point.value)} min<small>${fmtDate(point.date)}</small>`:'Sem tempo registrado';
 };
 const comparar=global.workoutProgressGroupComparison;
 global.workoutProgressGroupComparison=function(group){
  if(!group?.cardio)return comparar.apply(this,arguments);
  const first=group.points[0],last=group.points.at(-1);
  return first&&last&&group.points.length>1?workoutProgressDelta(first.value,last.value,'min'):'Sem comparação';
 };
 const celulasPdf=global.workoutProgressComparisonCells;
 global.workoutProgressComparisonCells=function(group){
  if(!group?.cardio)return celulasPdf.apply(this,arguments);
  const first=group.points[0],last=group.points.at(-1);
  return [group.name+' (cardio, tempo)\n'+group.dayName+' · '+group.planName,first?workoutProgressNumber(first.value)+' min\n'+fmtDate(first.date):'Sem tempo registrado',last?workoutProgressNumber(last.value)+' min\n'+fmtDate(last.date):'Sem tempo registrado',workoutProgressGroupComparison(group)+'\n'+group.points.length+' registros de tempo'];
 };
 // Gráficos do PDF: os pontos do cardio vêm marcados (cardio:true) e saem em minutos.
 try{
  const proto=WorkoutProgressPdfDocument.prototype;
  if(!proto.chartBase){
   proto.chartBase=proto.chart;
   proto.chart=function(points,options={}){
    return this.chartBase(points,Array.isArray(points)&&points.length&&points.every(p=>p&&p.cardio===true)?{...options,unit:'min'}:options);
   };
  }
 }catch(_){}
 global.APCardioTempoEvolucao=Object.freeze({tempo});
})(window);

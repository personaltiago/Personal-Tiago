'use strict';
module.exports = ({prof,aluno}) => {
  prof('const performedSets=feitas.map(i=>{const alvo=texto(ex.targets?.[i]??ex.reps,40);return',`const performedSets=feitas.map(i=>{const alvo=texto(ex.targets?.[i]??ex.reps,40);
    const seconds=ex.seriesSeconds?.[i];
    if(Number.isInteger(seconds)&&seconds>0&&seconds<=86400)return {round:i+1,reps:seconds,unit:'seconds',seconds,prescribedReps:alvo,load:carga(ex.loads?.[i]),done:true};
    return`);
  prof('sets:String(performedSets.length),reps:String(ultima.reps),load:ultima.load,performedSets', "sets:String(performedSets.length),reps:String(ultima.reps)+(ultima.unit==='seconds'?' s':''),load:ultima.load,performedSets");
  // Mesmo contrato de gráfico e PDF do cardio, com unidade distinta e sem descartar kg.
  prof('for(const group of model?.groups||[]){\n   if(group.points.length)continue;',`for(const group of [...(model?.groups||[])]){
   const points=group.entries.flatMap(entry=>{
    const ex=entry.exercise;
    if(ex.cardio||!Array.isArray(ex.performedSets))return [];
    const rows=ex.performedSets.filter(r=>r&&r.done!==false&&!r.goalSeconds&&(r.unit==='seconds'||global.APTimedSeries?.isTimed(r.prescribedReps)));
    const values=rows.map(r=>Number(r.seconds??r.reps)).filter(n=>Number.isInteger(n)&&n>=1&&n<=86400);
    if(!values.length)return [];
    const value=values.reduce((sum,n)=>sum+n,0);
    return [{date:entry.date,value,seconds:value,seriesTime:true,recordId:entry.recordId}];
   });
   if(points.length){
    const extra={...group,seriesTime:true,points};
    if(group.points.some(pt=>pt.value>0))model.groups.push({...extra,key:group.key+'-seconds',name:group.name+' · tempo'});
    else Object.assign(group,extra);
    continue;
   }
   if(group.points.length)continue;`);
  prof('if(!group?.cardio)return desenhar',`if(group?.seriesTime){
   workoutProgressExerciseKey=group.key;
   target.innerHTML=workoutProgressChartCard(group.points,group.name+' · tempo realizado','s')+
    '<p class="note">Soma das séries cronometradas em cada treino, em segundos.</p>';
   return;
  }
  if(!group?.cardio)return desenhar`);
  for(const fn of ['celulasPdf','comparar','celula'])prof('if(!group?.cardio)return '+fn,'if(!group?.cardio&&!group?.seriesTime)return '+fn);
  prof("workoutProgressNumber(point.value)} min<small>", "workoutProgressNumber(point.value)} ${group.seriesTime?'s':'min'}<small>");
  prof("workoutProgressDelta(first.value,last.value,'min'):", "workoutProgressDelta(first.value,last.value,group.seriesTime?'s':'min'):");
  prof("return [group.name+' (cardio, tempo)","const unit=group.seriesTime?' s':' min';\n  return [group.name+(group.seriesTime?' (tempo)':' (cardio, tempo)')+'");
  for(const pos of ['first','last'])prof("workoutProgressNumber("+pos+".value)+' min\\n'", "workoutProgressNumber("+pos+".value)+unit+'\\n'");
  prof('return this.chartBase(points,Array.isArray(points)', "if(points?.length&&points.every(p=>p?.seriesTime))return this.chartBase(points,{...options,unit:'s'});\n    return this.chartBase(points,Array.isArray(points)");
  aluno("const unit = record.units?.[index] === 'seconds'",`const actual = record.seriesSeconds?.[index];
      const measured = Number.isInteger(actual) && actual>0 && actual<=86400;
      const unit = measured || record.units?.[index] === 'seconds'`);
  aluno('const amount = /^\\d+$/.test(target) ? Number(target) : null;', 'const amount = measured ? actual : /^\\d+$/.test(target) ? Number(target) : null;');
  aluno('const seconds = item.timed ? cardioSeconds(record, sets, session.source === \'teacher\') : null;',`const measured = completed.filter(set => set.unit==='seconds' && set.amount>0 && set.amount<=86400);
        const seconds = item.timed ? cardioSeconds(record, sets, session.source === 'teacher') :
          measured.length ? measured.reduce((sum,set)=>sum+set.amount,0) : null;`);
  aluno('let previous = null;\n      const previousSeries',`// Com carga adicional, preserva a aba de kg e usa a outra para tempo.
      if(!item.timed && item.entries.some(entry=>entry.seconds!==null) &&
         (tab==='repeticoes' || !item.entries.some(entry=>entry.load>0))){
        item.seriesTime=true;
        for(const entry of item.entries)entry.value=entry.seconds;
      }
      let previous = null;
      const previousSeries`);
  aluno("unitItem?.timed ? 'min'", "unitItem?.seriesTime ? 's' : unitItem?.timed ? 'min'");
  aluno("item.timed ? 'Tempo feito no cronômetro", "item.seriesTime ? 'Soma dos segundos registrados nas séries de cada treino.' : item.timed ? 'Tempo feito no cronômetro");
  aluno("set.load === null ? 'Carga não informada'", "set.unit==='seconds'&&!set.load ? '' : set.load === null ? 'Carga não informada'");
  aluno("chosen?.timed ? 'Evolução do tempo", "chosen?.seriesTime ? 'Evolução do tempo realizado' : chosen?.timed ? 'Evolução do tempo");
  aluno("chosen?.timed ? 'Tempo feito no cardio", "chosen?.seriesTime ? 'Soma das séries cronometradas por treino, em segundos.' : chosen?.timed ? 'Tempo feito no cardio");
  aluno("chosen?.timed ? chart.replace", "chosen?.seriesTime ? chart.replace(/>(Carga \\(kg\\)|Repetições)</, '>Tempo (s)<') : chosen?.timed ? chart.replace");
  aluno('data.items.some(item => item.timed)', 'data.items.some(item => item.timed || item.seriesTime)',2);
  aluno('a=r1(media(first)),b=r1(media(last))','a=r1(item.seriesTime?first.value:media(first)),b=r1(item.seriesTime?last.value:media(last))');
  aluno("const u=item?.timed?' min':' kg',ini=item?.timed?", "const u=item?.seriesTime?' s':item?.timed?' min':' kg',ini=item?.seriesTime||item?.timed?");
  aluno("atual=item?.timed?'Tempo atual'", "atual=item?.seriesTime||item?.timed?'Tempo atual'");
  aluno("stats.title=(item.timed?", "stats.title=(item.seriesTime?'Tempo realizado nas séries':item.timed?");
  prof("rows.length+' séries',ex.load].filter", "rows.length+' séries',APTimedSeries.isTimed(ex.reps)&&APTimedSeries.noLoad(ex.load)?'':ex.load].filter");
};

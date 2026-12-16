;!function(){
 'use strict';
 // 16/12/2026 (pedido do Tiago): treino do app do aluno com mais de 2 horas entre iniciar e finalizar quase sempre ficou aberto
 // (o aluno saiu sem finalizar). Continua na lista, com o aviso e a duração, mas fica fora do "Tempo registrado" e do gráfico.
 // Só os treinos do app (source 'online'); os registrados pelo professor não mudam.
 const LIMITE=2*60*60;
 const marcar=r=>r&&r.source==='online'&&typeof r.durationSeconds==='number'&&r.durationSeconds>LIMITE?{...r,durationSeconds:null,openSeconds:r.durationSeconds}:r;
 const progresso=workoutProgressRecords;
 window.workoutProgressRecords=function(){return progresso.apply(this,arguments).map(marcar)};
 const registros=workoutRecords;
 window.workoutRecords=function(){return registros.apply(this,arguments).map(marcar)};
 const sessao=workoutProgressSessionHtml;
 window.workoutProgressSessionHtml=function(record,feedback=false){
  const html=sessao.apply(this,arguments);if(!record?.openSeconds)return html;
  const tempo=hesc(workoutDurationText(record.openSeconds));
  const aviso='<p class="note">Tempo provavelmente ficou aberto ('+tempo+' entre iniciar e finalizar). Fica fora do tempo registrado e do gráfico.</p>';
  const com=html.replace('Tempo: <strong>'+hesc(workoutProgressCompactDuration(null))+'</strong>','Tempo: <strong>'+tempo+' · fora da soma</strong>');
  const i=com.indexOf('</div>',com.indexOf('workout-progress-session-metrics'));
  return i<0||com.indexOf('workout-progress-session-metrics')<0?com+aviso:com.slice(0,i+6)+aviso+com.slice(i+6);
 };
}();

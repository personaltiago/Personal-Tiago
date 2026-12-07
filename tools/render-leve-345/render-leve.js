// 1.12.345 (desempenho): renderAll() redesenhava TODAS as telas a cada salvamento (300 alunos: ~1,2 s no desktop). Agora, dentro do
// renderAll, as telas Semana, Disponibilidade, Treinos, Financeiro e Hoje só são redesenhadas se estiverem abertas. Ao entrar nelas, o
// showScreen já chama o desenho completo (renderWeek, renderAvailability, renderWorkouts, renderFinance, renderToday), então nada fica velho.
// O alerta/selo de mensalidades (renderFinanceAlert), que essas funções atualizavam como efeito colateral, continua sendo atualizado.
// Não muda dados, nem o que cada tela mostra, nem descanso/alarmes/notificações.
(function(){
  if(window.__AP_RENDER_LEVE)return;
  const mapa={renderWeek:['week'],renderAvailability:['availability'],renderWorkouts:['workouts'],renderFinance:['finance'],renderToday:['today']};
  let dentro=false,pulou=false;
  for(const nome of Object.keys(mapa)){
    const original=window[nome];
    if(typeof original!=='function')return;
  }
  window.__AP_RENDER_LEVE=true;
  for(const [nome,telas] of Object.entries(mapa)){
    const original=window[nome];
    window[nome]=function(){
      if(dentro&&!telas.includes(currentScreen)){pulou=true;return}
      return original.apply(this,arguments);
    };
  }
  const renderAllOriginal=window.renderAll;
  window.renderAll=function(){
    dentro=true;pulou=false;
    try{return renderAllOriginal.apply(this,arguments)}
    finally{
      dentro=false;
      if(pulou&&typeof renderFinanceAlert==='function'){try{renderFinanceAlert()}catch(_){}}
    }
  };
})();

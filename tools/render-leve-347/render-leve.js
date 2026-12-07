// 1.12.345 + 1.12.347 (desempenho): renderAll() redesenhava TODAS as telas a cada salvamento. Dentro do renderAll, só são redesenhadas
// as telas abertas: Semana, Disponibilidade, Treinos, Financeiro, Hoje (1.12.345) e, agora, Painel/Mais e Reposições (1.12.347).
// Ao entrar, o showScreen já desenha cada uma (Reposições passa a ser desenhada por um gancho no showScreen).
// Efeitos que essas funções tinham fora da própria tela continuam atualizados a cada salvamento: selo/alerta de mensalidades
// (renderFinanceAlert), cabeçalho do professor (renderTrainerProfile) e ponto de notificação (headerNotificationDot).
// Não muda dados, nem o que cada tela mostra, nem descanso/alarmes/notificações.
(function(){
  if(window.__AP_RENDER_LEVE)return;
  const mapa={renderWeek:['week'],renderAvailability:['availability'],renderWorkouts:['workouts'],renderFinance:['finance'],renderToday:['today'],renderDashboard:['dashboard','more'],renderMakeup:['makeup']};
  let dentro=false,pulou=false,pulouPainel=false;
  for(const nome of Object.keys(mapa)){if(typeof window[nome]!=='function')return}
  if(typeof window.showScreen!=='function'||typeof window.renderAll!=='function')return;
  window.__AP_RENDER_LEVE=true;
  for(const [nome,telas] of Object.entries(mapa)){
    const original=window[nome];
    window[nome]=function(){
      if(dentro&&!telas.includes(currentScreen)){pulou=true;if(nome==='renderDashboard')pulouPainel=true;return}
      return original.apply(this,arguments);
    };
  }
  const showScreenOriginal=window.showScreen;
  window.showScreen=function(){
    const r=showScreenOriginal.apply(this,arguments);
    if(currentScreen==='makeup'){try{renderMakeup()}catch(_){}}
    return r;
  };
  const renderAllOriginal=window.renderAll;
  window.renderAll=function(){
    dentro=true;pulou=false;pulouPainel=false;
    try{return renderAllOriginal.apply(this,arguments)}
    finally{
      dentro=false;
      if(pulou&&typeof renderFinanceAlert==='function'){try{renderFinanceAlert()}catch(_){}}
      if(pulouPainel){
        try{if(typeof renderTrainerProfile==='function')renderTrainerProfile()}catch(_){}
        try{const dot=document.getElementById('headerNotificationDot');if(dot)dot.hidden=state.panelPreferences?.tipDismissed===true}catch(_){}
      }
    }
  };
})();

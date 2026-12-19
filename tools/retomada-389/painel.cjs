'use strict';
const trocar = require('./trocar.cjs');
module.exports = html => {
  html = trocar(html, 'function renderDashboard(){', `// Apenas a retomada pode reutilizar o desenho. Os outros caminhos continuam incondicionais.
let painelNaRetomada=null, fimRetomada=null;
function encerrarRetomadaPainel(){
  clearTimeout(fimRetomada);
  fimRetomada=null;
  painelNaRetomada=null;
}
function dadosDoPainel(now){
  // Campos lidos por occurrences, financeStatus, renderDashboard e o resumo de Mais.
  // Evitar percorrer fichas, fotos, documentos, exercícios e a agenda serializada.
  const perfil=state.trainerProfile;
  return JSON.stringify([
    iso(now),now.getTimezoneOffset(),state.panelPreferences?.tipDismissed,
    perfil?.name,perfil?.subtitle,perfil?.cref,moreHistoryFilter,
    state.history.map(h=>[h.id,h.at,h.text]),
    state.students.map(s=>[s.id,s.name,s.studentType,s.archived,s.financeEnabled,
      s.dueDate,s.paymentReminderDays,s.paymentOverdue,s.overdueDueDate]),
    state.lessons.map(l=>[l.id,l.studentId,l.guestName,l.date,l.time,l.duration,
      l.type,l.location,l.repeat,l.repeatDays]),
    state.occurrenceStatus,state.dismissedMakeups
  ]);
}
function registrarPainelRetomada(now,today){
  painelNaRetomada=null;
  if(fimRetomada===null||currentScreen!=='dashboard')return;
  try{
    const linhas=today.slice(0,3).map(item=>({item,rotulo:dashboardStatus(item,now).label}));
    painelNaRetomada={linhas,dados:dadosDoPainel(now),foto:state.trainerProfile?.photoDataUrl};
  }catch(_){encerrarRetomadaPainel()}
}
function painelContinuaAtual(now){
  const anterior=painelNaRetomada;
  if(!anterior)return false;
  try{
    // O início e o fim da aula podem mudar o rótulo no mesmo minuto.
    return anterior.foto===state.trainerProfile?.photoDataUrl&&anterior.dados===dadosDoPainel(now)&&
      anterior.linhas.every(({item,rotulo})=>dashboardStatus(item,now).label===rotulo);
  }catch(_){encerrarRetomadaPainel();return false}
}
function renderDashboard(){`);
  html = trocar(html, '  renderTrainerProfile();\n}\nfunction openDashboardOccurrence',
    '  renderTrainerProfile();\n  registrarPainelRetomada(now,today);\n}\nfunction openDashboardOccurrence');
  html = trocar(html, 'function updateClock(){const now=new Date();',
    'function updateClock(retomada=false){const now=new Date();');
  html = trocar(html, "updateTimerLabels();if(currentScreen==='dashboard')renderDashboard();",
    "updateTimerLabels();if(currentScreen==='dashboard'&&(!retomada||!painelContinuaAtual(now)))renderDashboard();");
  html = trocar(html, 'function resumeFinanceCountdown(){updateClock();scheduleFinanceCountdown()}',
    'function resumeFinanceCountdown(){updateClock(true);scheduleFinanceCountdown()}');
  return trocar(html,
    "document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshAgendaState();resumeFinanceCountdown()}});",
    `window.addEventListener?.('blur',encerrarRetomadaPainel);
window.addEventListener?.('storage',event=>{
  if(event.key===DB_KEY||event.key===null)encerrarRetomadaPainel();
});
document.addEventListener('visibilitychange',()=>{
  encerrarRetomadaPainel();
  if(document.hidden)return;
  // Descartar a cópia após o grupo de eventos, mesmo sem focus ou pageshow.
  if(currentScreen==='dashboard')fimRetomada=setTimeout(encerrarRetomadaPainel,3000);
  refreshAgendaState();
  resumeFinanceCountdown();
});`);
};

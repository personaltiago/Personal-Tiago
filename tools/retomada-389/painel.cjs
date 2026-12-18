'use strict';
const trocar = require('./trocar.cjs');
module.exports = html => {
  html = trocar(html, 'function updateClock(){const now=new Date();',
    'function updateClock(painelAtualizado=false){const now=new Date();');
  html = trocar(html, "updateTimerLabels();if(currentScreen==='dashboard')renderDashboard();",
    "updateTimerLabels();if(currentScreen==='dashboard'&&!painelAtualizado)renderDashboard();");
  html = trocar(html, 'function resumeFinanceCountdown(){updateClock();scheduleFinanceCountdown()}', `// O renderAll da retomada já desenhou o painel. Reaproveitar só até o próximo
// quadro e no mesmo segundo. Chamadas normais do relógio e renderAll são independentes.
let painelNaRetomada=null;
function resetPainelRetomada(){painelNaRetomada=null}
function resumeFinanceCountdown(){
  const recente=painelNaRetomada;
  updateClock(!!recente&&recente.segundo===Math.floor(Date.now()/1000));
  scheduleFinanceCountdown();
}
window.addEventListener?.('blur',resetPainelRetomada);`);
  return trocar(html,
    "document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshAgendaState();resumeFinanceCountdown()}});",
    `document.addEventListener('visibilitychange',()=>{
  resetPainelRetomada();
  if(document.hidden)return;
  // No milissegundo exato do início ou fim da aula, o rótulo pode mudar já no próximo ms.
  const inicio=Date.now();
  const marca=currentScreen==='dashboard'&&inicio%60000!==0?{segundo:Math.floor(inicio/1000)}:null;
  refreshAgendaState();
  if(marca&&currentScreen==='dashboard'&&typeof requestAnimationFrame==='function'){
    painelNaRetomada=marca;
    requestAnimationFrame(()=>{if(painelNaRetomada===marca)resetPainelRetomada()});
  }
  resumeFinanceCountdown();
});`);
};

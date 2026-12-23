// Ícones sem releitura (Tiago, 22/12/2026: "o meu APK tá travando muito"). No acabamento fosco dos ícones (e no tema Deep), o decorador
// (data-agenda-deep-icons, bloco sem id) pergunta a cada ícone se ele está visível (svg.getClientRects) e em seguida o redesenha. Cada
// pergunta depois de um redesenho obriga o navegador a recalcular a página: um recálculo por ícone, numa única tarefa que trava a tela.
// Aqui a primeira pergunta lê todos os ícones ainda não decorados de uma vez; as seguintes, na mesma execução, usam essa leitura.
// Só vale para <svg>, e no professor só o decorador faz essa pergunta. A leitura é descartada assim que a execução termina (microtarefa).
// Não grava nada e não muda dados, telas, alarmes, descansos, cronômetros, notificações nem Firebase.
(function(){
 'use strict';
 if(window.__apIconesSemReleitura||typeof SVGSVGElement!=='function'||typeof queueMicrotask!=='function')return;
 const original=Element.prototype.getClientRects;
 if(typeof original!=='function')return;
 window.__apIconesSemReleitura=true;
 let leitura=null;
 const descartar=()=>{leitura=null};
 SVGSVGElement.prototype.getClientRects=function(){
  // Ícone já decorado, fora desta página ou tirado dela no meio da execução: pergunta normal.
  if(this.ownerDocument!==document||!this.isConnected||this.hasAttribute('data-deep-decorated'))return original.call(this);
  if(!leitura){
   const nova=new Map();
   for(const svg of document.querySelectorAll('svg:not([data-deep-decorated])'))nova.set(svg,original.call(svg));
   leitura=nova;queueMicrotask(descartar);
  }
  return leitura.get(this)||original.call(this);
 };
})();

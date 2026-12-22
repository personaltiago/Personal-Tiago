// Só Metal 3D TL e Roxo Profundo 3D (pedido do Tiago, 22/12/2026). Os outros três temas e a "Cor dos cartões" saem das telas de escolha
// (o CSS deste painel está em ap-teacher-appearance-css). O código deles continua no app: é a base dos dois que ficam.
//   • quem estiver num tema retirado, ou nunca tiver escolhido, passa ao Roxo Profundo 3D pela própria AgendaColors (cores de cada tema guardadas);
//   • "Todos os cartões coloridos" ligado volta ao fundo do tema;
//   • a tela "Personalizar" fica na página de fora, aberta por cima deste painel: as mesmas opções são escondidas lá.
(function(){
 'use strict';
 const FICAM=['metal-tl','deep-tl'];
 function ajustar(){
  if(!FICAM.includes(AgendaColors.getDesign()))AgendaColors.selectDesign('deep-tl');
  if(window.AgendaIconFinish?.getCards()==='colored')AgendaIconFinish.setCards('theme');
 }
 window.addEventListener('agenda-colors-change',ajustar);
 ajustar();
 try{
  const fora=window.parent!==window&&window.parent.document;
  if(fora&&fora.getElementById('apTeacherSetup')&&!fora.getElementById('apDoisTemas')){
   const css=fora.createElement('style');css.id='apDoisTemas';
   css.textContent='#apTeacherSetup #apsDesigns>button:has(>[data-style="atual"],>[data-style="neon"],>[data-style="performance"]),#apTeacherSetup .aps-finish[aria-labelledby="apsCardsTitle"]{display:none}';
   fora.head.appendChild(css);
  }
 }catch(_){}
})();

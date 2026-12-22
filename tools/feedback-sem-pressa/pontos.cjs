'use strict';
// Pontos trocados em ap-feedback-teacher (professor.html). Cada "de" precisa existir uma única vez no bloco; o resto fica byte a byte igual.
// Regras (Tiago, 21/12/2026):
//  - busca automática: nunca com treino ou descanso ativo; no máximo a cada 15 min com o painel fechado e a cada 2 min com ele aberto;
//    ao voltar ao app, só 10 s depois. "Atualizar" busca na hora, sempre (é um pedido dele);
//  - pedido de feedback de treino finalizado: sai na hora, mesmo com outro treino ativo; se falhar, tenta de novo (30 s, 1, 2, 4, 8, 15 min
//    e logo que a internet volta). "Tentar envio" também sai na hora;
//  - busca interrompida por um treino que começou recomeça depois dele. Treino marcado como ativo há mais de 6 h conta como esquecido
//    aberto: sem isso, um treino esquecido pararia os feedbacks para sempre.
module.exports = [
  // Compara só os dois campos que cleanFeedback pode mudar, em vez de converter a agenda inteira em texto duas vezes.
  ['if(JSON.stringify(a)===JSON.stringify(state))return!0;',
   'if(JSON.stringify([a.workoutFeedbackRequests,a.workoutFeedbackDeleted])===JSON.stringify([state.workoutFeedbackRequests,state.workoutFeedbackDeleted]))return!0;'],
  ['function D(){clearTimeout(i),n()&&(i=setTimeout(()=>E(!1),800))}async function E(t=!0){if(!n()||r||!o())return;if(!function(){', `
const MINUTO=6e4,CALMA=1e4,ESQUECIDO=216e5;
let calmo=Date.now()+CALMA,ultimaBusca=0,buscaFalhou=!1,urgente=!1,falhasEnvio=0,proximoEnvio=0,tentativa=0,repetir=null;
const painelAberto=()=>!0===t("apFeedbackTeacher")?.open;
const treinando=()=>state.workoutRest?.endAt>Date.now()||Object.values(state.workoutDrafts||{}).some(e=>!0===e?.active&&!(e.startedAt<Date.now()-ESQUECIDO));
const aEnviar=()=>s().filter(e=>e.uid&&"sent"!==e.status&&!e.response);
const horaDeBuscar=()=>!urgente&&!treinando()&&Date.now()>=calmo&&Date.now()-ultimaBusca>=(painelAberto()?2:15)*MINUTO;
const horaDeEnviar=()=>urgente||Date.now()>=calmo&&Date.now()>=proximoEnvio;
function voltou(){calmo=Date.now()+CALMA;D()}
function D(){clearTimeout(i),n()&&(i=setTimeout(()=>E(!1),urgente?800:Math.max(800,calmo-Date.now()+50)))}
async function E(t=!0){if(!n()||!o())return;if(r)return void(repetir=repetir||t);
if(!t&&!horaDeBuscar()&&!(horaDeEnviar()&&(urgente||!treinando()||aEnviar().length)))return;
if(!function(){`],
  ['return g(t)}())return void x();const a=c;r=!0,p=', `return g(t)}())return void x();
const buscar=t||horaDeBuscar(),enviar=t||horaDeEnviar();if(!buscar&&!(enviar&&aEnviar().length))return void(urgente=!1);
const a=c;let falhouEnvio=!1,parou=!1;r=!0,p=`],
  ['if(!1===navigator.onLine)return;const t=s().filter(e=>e.uid&&"sent"!==e.status&&!e.response);for(const e of t){',
   'if(!1===navigator.onLine)return;urgente=!1;if(buscar)ultimaBusca=Date.now(),buscaFalhou=!0;const l=enviar?aEnviar():[];for(const e of l){'],
  ['}catch(t){if(!i())return;if(m.delete(e.id)', '}catch(t){if(!i())return;falhouEnvio=!0;if(m.delete(e.id)'],
  ['throw Error(p)}}const a=[...new Set(state.students.filter(t=>e.uid(t.firebaseUid)).map(e=>e.firebaseUid))];', 'throw Error(p)}}if(l.length){falhasEnvio=falhouEnvio?falhasEnvio+1:0,proximoEnvio=0,clearTimeout(tentativa);if(falhouEnvio){const espera=Math.min(15*MINUTO,3e4*2**Math.min(falhasEnvio-1,5));proximoEnvio=Date.now()+espera-1e3,tentativa=setTimeout(()=>{document.hidden||E(!1)},espera)}}const a=buscar?[...new Set(state.students.filter(t=>e.uid(t.firebaseUid)).map(e=>e.firebaseUid))]:[];'],
  ['const r=async()=>{for(;a.length&&i();){const e=a.shift();', 'const r=async()=>{for(;a.length&&i();){if(!t&&treinando())return void(parou=!0);const e=a.shift();'],
  ['if(await Promise.all(Array.from({length:Math.min(3,a.length)},r)),i()&&(await(window.parent.APPhotoSync?.receive()),!i()))return;i()&&(p=n?',
   'if(await Promise.all(Array.from({length:Math.min(3,a.length)},r)),i()&&!parou&&buscar&&(await(window.parent.APPhotoSync?.receive()),!i()))return;if(i()&&parou)return void(p="A busca continua depois do treino ou descanso.");i()&&buscar&&(buscaFalhou=n),i()&&(p=n?'],
  [':"Atualizado em "+e.stamp(Date.now())+".");const c=', ':ultimaBusca?"Atualizado em "+e.stamp(ultimaBusca)+".":"");const c='],
  ['finally{r=!1,i()&&(N(),x())}}function C(t){', 'finally{r=!1,(parou||!i())&&(ultimaBusca=0),i()&&(N(),x());const e=repetir;repetir=null,null!==e&&setTimeout(()=>E(e),0)}}function C(t){'],
  ['status:"queued",error:""}:e))&&E(!1)):toast(', 'status:"queued",error:""}:e))&&(urgente=!0,E(!1))):toast('],
  ['e.open||e.showModal(),x(),E(),', 'e.open||e.showModal(),!r&&treinando()&&(p="Treino ou descanso em andamento. Toque em Atualizar para buscar agora."),x(),D(),'],
  ['Enviando o pedido de avaliação ao aluno…"),N(),D()}', 'Enviando o pedido de avaliação ao aluno…"),N(),urgente=!0,D()}'],
  ['t("apFeedbackImage")?.close(),N(),D()})', 't("apFeedbackImage")?.close(),N(),ultimaBusca=0,voltou()})'],
  ['addEventListener("ap-central-sync",()=>E())', 'addEventListener("ap-central-sync",D)'],
  ['addEventListener("online",D),document.addEventListener("visibilitychange",()=>{document.hidden||D()})',
   'addEventListener("online",()=>{buscaFalhou&&(ultimaBusca=0),proximoEnvio=0,D()}),document.addEventListener("visibilitychange",()=>{document.hidden||voltou()})'],
  ['document.hidden||E(!0===t("apFeedbackTeacher")?.open)}', 'document.hidden||E(!1)}']
];

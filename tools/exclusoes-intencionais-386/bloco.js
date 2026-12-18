!function(){"use strict";if(window.APExclusoes||typeof state==="undefined"||typeof DB_KEY==="undefined"||DB_KEY!=="agendaPersonalTL_v1")return;
const T="R2EmnDVcvMWt7TjPxOP6DjW1VOn1",K="agenda_marcas_exclusao_v1_"+T;
//COMUM//
function espelho(){try{const v=JSON.parse(localStorage.getItem(K)||"null");return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}catch(_){return{}}}
function igual(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function filtra(v,k,u){return Array.isArray(v)&&u[k]?v.filter(x=>!(x&&typeof x==="object"&&typeof x.id==="string"&&Object.hasOwn(u[k],x.id))):v}
function aplicar(){if(globalThis.APBackupRestoring===true)return false;
 const u=apUne(state.deletedMarks,espelho());if(!Object.keys(u).length)return false;
 let planos=filtra(state.workoutPlans,"workoutPlans",u),exec=filtra(state.workoutExecutions,"workoutExecutions",u);
 if(Array.isArray(exec)&&u.workoutPlans)exec=exec.filter(x=>!(x&&typeof x.planId==="string"&&Object.hasOwn(u.workoutPlans,x.planId)));
 const mudou=!igual(u,state.deletedMarks||{})||planos!==state.workoutPlans&&planos.length!==state.workoutPlans.length||exec!==state.workoutExecutions&&exec.length!==state.workoutExecutions.length;
 if(mudou){const cand={...state,deletedMarks:u,...Array.isArray(planos)?{workoutPlans:planos}:{},...Array.isArray(exec)?{workoutExecutions:exec}:{}};
  try{localStorage.setItem(DB_KEY,JSON.stringify(cand))}catch(_){return false}
  Object.assign(state,cand);try{window.APTeacherSync?.changed()}catch(_){}try{if(typeof renderAll==="function")renderAll()}catch(_){}}
 if(!igual(u,espelho())){try{localStorage.setItem(K,JSON.stringify(u))}catch(_){}}
 return mudou}
window.APExclusoes=Object.freeze({chave:K,
 marcar(novas){const agora=new Date().toISOString(),n={};for(const[k,ids]of Object.entries(novas||{})){if(!AP_MK.includes(k))continue;n[k]=Object.fromEntries((ids||[]).filter(i=>typeof i==="string"&&AP_ID.test(i)&&!AP_PROIBIDO.has(i)).map(i=>[i,agora]))}return apUne(state.deletedMarks,espelho(),n)},
 confirmar(u){try{localStorage.setItem(K,JSON.stringify(apUne(espelho(),u)))}catch(_){}},
 aplicar,uniao:apUne});
aplicar();addEventListener("storage",e=>{if(e.key===K||e.key===null)aplicar()})}();

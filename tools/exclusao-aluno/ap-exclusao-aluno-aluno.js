(function(){
'use strict';
// Exclusão definitiva, lado do aluno (Tiago, 08/12/2026). Quando o aparelho do aluno volta a ter internet com um
// login cujo cadastro foi excluído, apaga o que ficou guardado nele (treinos, feedbacks, foto, preferências) uma
// única vez por exclusão. Não roda para o professor. Sem internet não faz nada; aparelho que nunca mais abre o app
// continua com o que tinha (não existe como apagar à distância).
if(window.__AP_EXCLUSAO_ALUNO)return;window.__AP_EXCLUSAO_ALUNO=true;
const D=window.APStudentDeletion;if(!D)return;
const TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1',MARK='agendaPersonalLimpeza_v1_';
const BASE='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
let running=false;
async function currentUser(){
  if(typeof window.APloadFirebase!=='function')return null;
  const [app,auth]=await window.APloadFirebase();const a=app.getApps().find(x=>x.name==='[DEFAULT]');if(!a)return null;
  return auth.getAuth(a).currentUser||null;
}
function wipe(uid){
  const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&!k.startsWith(MARK)&&(k.includes(uid)||k.includes(encodeURIComponent(uid))))keys.push(k);}
  for(const k of keys)localStorage.removeItem(k);
}
async function check(){
  if(running||!navigator.onLine)return;running=true;
  try{
    const user=await currentUser();if(!user||user.uid===TEACHER)return;const uid=user.uid;
    const db=D.restAdapter({base:BASE,token:()=>user.getIdToken(false)});
    await D.studentCheck({db,uid,storage:{
      cleanedAt:async u=>localStorage.getItem(MARK+u)||'',
      wipe:async u=>wipe(u),
      setCleanedAt:async(u,at)=>localStorage.setItem(MARK+u,at)}});
  }catch(_){}finally{running=false;}
}
addEventListener('online',()=>{check()});
addEventListener('ap-account-changed',()=>{setTimeout(check,1500)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
setTimeout(check,5000);
setInterval(()=>{if(!document.hidden)check()},300000);
})();

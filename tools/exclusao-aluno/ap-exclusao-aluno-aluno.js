(function(){
'use strict';
// Exclusão definitiva, lado do aluno (Tiago, 08/12/2026). Quando o aparelho de um login excluído volta a ter internet,
// apaga o que ficou guardado desse login, uma única vez por exclusão. Não roda para o professor.
// Inventário do que o site/app do aluno guarda (index.html do 1.12.359):
//   - localStorage: chaves com o uid do login (área do aluno, treinos, feedbacks, relógio, pet, preferências, vistos) e as
//     escopadas agenda_student_v2_<uid>:… → apagadas;
//   - IndexedDB agenda_personal_relatorios_pdf_v1 (PDFs de avaliação guardados antes do 1.12.349) → apagados os que nenhum
//     outro login deste aparelho usa;
//   - IndexedDB agenda_cardio_sound_v1 (som do professor, igual para todos) → não é dado do aluno, fica;
//   - memória da página → a página é recarregada depois da limpeza.
// Como descobre: (1) lê o próprio marcador exclusoes/{uid} (permitido ao próprio aluno); (2) se o login já foi apagado
// pelo administrador, o Firebase responde que a conta não existe ao renovar o acesso; (3) se o Firebase já encerrou a
// sessão, usa o último login de aluno guardado neste aparelho e lê o sinal público exclusoesPublicas/{sha256(login)}
// (sem login; só existe para logins excluídos e não tem dado pessoal).
// Se um armazenamento existir e não puder ser aberto, a limpeza NÃO é marcada como feita (tenta de novo depois).
// Sem internet não faz nada; aparelho que nunca mais abre o app continua com o que tinha.
if(window.__AP_EXCLUSAO_ALUNO)return;window.__AP_EXCLUSAO_ALUNO=true;
const D=window.APStudentDeletion;if(!D)return;
const TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1',MARK='agendaPersonalLimpeza_v1_',PDF_DB='agenda_personal_relatorios_pdf_v1',LAST='agendaPersonalUltimoAluno_v1';
const BASE='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
let running=false;
async function currentUser(){
  if(typeof window.APloadFirebase!=='function')return null;
  const [app,auth]=await window.APloadFirebase();const a=app.getApps().find(x=>x.name==='[DEFAULT]');if(!a)return null;
  return auth.getAuth(a).currentUser||null;
}
async function openPdfDb(){
  if(!('indexedDB' in window))return null;
  if(indexedDB.databases){try{const all=await indexedDB.databases();if(!all.some(d=>d.name===PDF_DB))return null}catch(_){}}
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(PDF_DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('pdfs'))r.result.createObjectStore('pdfs',{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  return db;
}
async function wipe(uid){
  const enc=encodeURIComponent(uid);const keys=[];
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&!k.startsWith(MARK)&&(k.includes(uid)||k.includes(enc)))keys.push(k);}
  for(const k of keys)localStorage.removeItem(k);
  // PDFs que nenhum outro login deste aparelho cita.
  // Se o banco dos PDFs existe e não abre, a limpeza falha (não é marcada como feita).
  const db=await openPdfDb();
  if(db){try{
    const ids=await new Promise((resolve,reject)=>{const q=db.transaction('pdfs','readonly').objectStore('pdfs').getAllKeys();q.onsuccess=()=>resolve(q.result||[]);q.onerror=()=>reject(q.error)});
    let rest='';for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);rest+=localStorage.getItem(k)||'';}
    const orphan=ids.filter(id=>!rest.includes(String(id)));
    if(orphan.length)await new Promise((resolve,reject)=>{const t=db.transaction('pdfs','readwrite');for(const id of orphan)t.objectStore('pdfs').delete(id);t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error)});
  }finally{db.close();}}
  return keys.length;
}
async function cleanup(uid,at){
  await wipe(uid);localStorage.setItem(MARK+uid,at||new Date().toISOString());
  if(localStorage.getItem(LAST)===uid)localStorage.removeItem(LAST);
  try{location.reload()}catch(_){}
}
async function sha256Hex(text){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(text)));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
// Sessão já encerrada: confere o último login de aluno deste aparelho pelo sinal público (sem login).
async function checkWithoutSession(){
  const uid=localStorage.getItem(LAST);if(!uid||localStorage.getItem(MARK+uid))return;
  const r=await fetch(BASE+'/exclusoesPublicas/'+await sha256Hex(uid));
  if(r.status===200)await cleanup(uid,'sinal-publico');
}
async function check(){
  if(running||!navigator.onLine)return;running=true;
  try{
    const user=await currentUser();
    if(!user){await checkWithoutSession();return;}
    if(user.uid===TEACHER)return;const uid=user.uid;localStorage.setItem(LAST,uid);
    // Login apagado pelo administrador (ou desativado): o próprio Firebase diz ao renovar o acesso.
    try{await user.getIdToken(true);}
    catch(e){const code=String(e?.code||'');if(code==='auth/user-not-found'||code==='auth/user-disabled'){if(!localStorage.getItem(MARK+uid))await cleanup(uid,'conta-apagada');}return;}
    const db=D.restAdapter({base:BASE,token:()=>user.getIdToken(false)});
    const r=await D.studentCheck({db,uid,storage:{
      cleanedAt:async u=>localStorage.getItem(MARK+u)||'',
      wipe:async u=>{await wipe(u);if(localStorage.getItem(LAST)===u)localStorage.removeItem(LAST);},
      setCleanedAt:async(u,at)=>localStorage.setItem(MARK+u,at)}});
    if(r.wiped)try{location.reload()}catch(_){}
  }catch(_){}finally{running=false;}
}
window.APStudentDeletionCheck=check;
addEventListener('online',()=>{check()});
addEventListener('ap-account-changed',()=>{setTimeout(check,1500)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
setTimeout(check,5000);
setInterval(()=>{if(!document.hidden)check()},300000);
})();

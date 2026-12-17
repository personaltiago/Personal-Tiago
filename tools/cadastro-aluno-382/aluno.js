(function(){
'use strict';
// 1.12.382 — o aluno corrige o próprio cadastro (nome, nascimento e telefone) e o professor recebe.
// Pedido do Tiago (17/12/2026, prints do "Editar perfil" de uma aluna): "quando ela salva não fica salvo o nome dela não
// muda" e "se quando ela fazer o cadastro ela errar o número de telefone ou errar o próprio nome ... ela pode ir lá e
// mudar depois e aí eu recebo normal".
// Antes: o app conectado sempre mostrava nome, nascimento, e-mail e telefone da área publicada pelo professor; o que a
// aluna digitava ficava só no aparelho e a tela dizia "Perfil atualizado". Agora: grava no cadastro dela (usuarios/{uid},
// só nome, whatsapp, nascimento e dadosAlteradosEm, conforme firebase/firestore.rules) e, depois disso, o perfil mostra o
// cadastro dela; o app do professor leva a correção para a agenda (bloco ap-cadastro-aluno-recebe, em professor.html).
// O e-mail é o login e não muda por aqui. Cidade, peso e altura continuam só no aparelho, como antes.
if(window.__AP_PUBLIC_REGISTER||typeof profileData!=='function'||typeof profileEdit!=='function'||typeof profileSaveEditor!=='function')return;
const ctx=()=>window.__AP_STUDENT_CONTEXT;
const student=()=>{const c=ctx();return c&&c.role==='student'&&typeof c.storageId==='string'&&c.storageId?c:null};
let own={uid:'',changedAt:0,loaded:false},saving=false;
const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
const digits=v=>String(v??'').replace(/\D/g,'');
const stamp=v=>{try{return typeof v?.toMillis==='function'?v.toMillis():0}catch(e){return 0}};
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function phoneFormat(raw){
  let d=digits(raw);if((d.length===12||d.length===13)&&d.startsWith('55'))d=d.slice(2);
  if(d.length===11)return '('+d.slice(0,2)+') '+d.slice(2,7)+'-'+d.slice(7);
  if(d.length===10)return '('+d.slice(0,2)+') '+d.slice(2,6)+'-'+d.slice(6);
  return '';
}
function birthValid(v){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const d=new Date(v+'T12:00:00');
  return !Number.isNaN(d.getTime())&&d.getFullYear()===Number(v.slice(0,4))&&d.getMonth()+1===Number(v.slice(5,7))&&d.getDate()===Number(v.slice(8,10))&&v>='1900-01-01'&&v<=today();
}
async function sdk(){
  const [appMod,authMod,fsMod]=await window.APloadFirebase();
  const app=appMod.getApps().find(a=>a.name==='[DEFAULT]');
  if(!app)throw Error('Entre de novo na sua conta para salvar.');
  return {fs:fsMod,db:fsMod.getFirestore(app),user:authMod.getAuth(app).currentUser};
}
// Já corrigiu alguma vez? (dadosAlteradosEm no cadastro). Só então o perfil passa a mostrar o cadastro em vez da área.
async function loadOwn(){
  const c=student();if(!c)return;
  const uid=c.storageId;if(own.uid===uid&&own.loaded)return;
  if(own.uid!==uid)own={uid,changedAt:0,loaded:false};
  try{
    const {fs,db,user}=await sdk();
    if(!user||user.uid!==uid||student()?.storageId!==uid)return;
    const snap=await fs.getDoc(fs.doc(db,'usuarios',uid));
    if(student()?.storageId!==uid||own.uid!==uid)return;
    const at=snap.exists()?stamp(snap.data().dadosAlteradosEm):0;
    own={uid,changedAt:Math.max(at,own.changedAt),loaded:true};
    if(own.changedAt>0)window.APstudentUI?.repaint?.();
  }catch(e){}
}
window.addEventListener('ap-student-ready',()=>{loadOwn()});
window.addEventListener('ap-account-changed',()=>{if(student()?.storageId!==own.uid)own={uid:'',changedAt:0,loaded:false};if(student())loadOwn()});
const baseData=profileData;
profileData=function(){
  const data=baseData.apply(this,arguments),c=student();
  if(c&&own.uid===c.storageId&&own.changedAt>0){
    const p=c.profile||{};
    if(clean(p.name).length>=2)data.name=clean(p.name);
    if(typeof p.phone==='string'&&p.phone.trim())data.phone=p.phone.trim();
    if(typeof p.birth==='string'&&p.birth)data.birth=p.birth;
  }
  return data;
};
function lock(input){if(!input)return;input.readOnly=true;input.setAttribute('aria-readonly','true');input.style.opacity='.62';input.tabIndex=-1}
const baseEdit=profileEdit;
profileEdit=function(type){
  const result=baseEdit.apply(this,arguments),c=ctx(),form=el('profileEditorForm');
  if(type==='goal'||!c||!form||!form.elements.name)return result;
  if(c.role==='student'){
    el('profileEditorNote').textContent='Ao salvar, nome, nascimento e telefone são corrigidos no seu cadastro e o seu professor recebe a alteração. O e-mail é o seu login e não muda por aqui.';
    lock(form.elements.email);
    const phone=form.elements.phone;phone.required=true;phone.inputMode='tel';phone.autocomplete='tel';phone.placeholder='(69) 99999-9999';
    form.elements.birth.max=today();form.elements.name.autocomplete='name';
  }else if(c.role==='preview'){
    el('profileEditorNote').textContent='Prévia do professor: nome, nascimento, e-mail e telefone vêm da agenda e não mudam por aqui.';
    for(const k of ['name','birth','email','phone'])lock(form.elements[k]);
  }
  return result;
};
function failure(e){
  const code=String(e?.code||'');
  if(code==='permission-denied'||code==='firestore/permission-denied')return 'O servidor ainda não aceita esta correção. Avise o seu professor.';
  if(code==='unavailable'||code==='deadline-exceeded'||e?.message==='AP-TIMEOUT')return 'Sem confirmação do servidor. Confira a internet e salve de novo.';
  return e?.message&&!/^[A-Za-z_\-\/]+$/.test(e.message)?e.message:'Não foi possível salvar agora. Tente de novo.';
}
const baseSave=profileSaveEditor;
// Salva o restante (cidade, peso, altura) como antes, no aparelho; devolve true se o editor fechou (gravou).
function saveLocal(form){
  baseSave.call(form,{preventDefault(){},currentTarget:form});
  return el('profileEditor').hidden===true;
}
async function saveOwn(form){
  const c=student(),fd=new FormData(form),uid=c.storageId;
  const name=clean(fd.get('name')),birth=String(fd.get('birth')||'').trim(),phone=phoneFormat(fd.get('phone'));
  if(name.length<2||name.length>120||!/\p{L}/u.test(name)){toast('Informe o seu nome completo.');form.elements.name.focus();return}
  if(!birthValid(birth)){toast('Confira a data de nascimento.');form.elements.birth.focus();return}
  if(!phone){toast('Informe o telefone com DDD, por exemplo (69) 99999-9999.');form.elements.phone.focus();return}
  const before=profileData();
  const changed=name!==clean(before.name)||birth!==String(before.birth||'')||digits(phone)!==digits(before.phone);
  form.elements.name.value=name;form.elements.phone.value=phone;
  if(!changed){if(saveLocal(form))toast('Perfil atualizado.');return}
  if(navigator.onLine===false){toast('Sem internet. Conecte-se e salve de novo para corrigir o seu cadastro.');return}
  const submit=form.querySelector('button[type="submit"]'),label=submit?.textContent;
  saving=true;if(submit){submit.disabled=true;submit.textContent='Salvando…'}
  try{
    const {fs,db,user}=await sdk();
    if(!user||user.uid!==uid)throw Error('Entre de novo na sua conta para salvar.');
    let timer;
    await Promise.race([
      fs.updateDoc(fs.doc(db,'usuarios',uid),{nome:name,whatsapp:phone,nascimento:birth,dadosAlteradosEm:fs.serverTimestamp()}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('AP-TIMEOUT')),20000)})
    ]).finally(()=>clearTimeout(timer));
    if(student()?.storageId!==uid)return;
    own={uid,changedAt:Date.now(),loaded:true};
    Object.assign(c.profile||(c.profile={}),{name,phone,birth});
    saveLocal(form);
    toast('Cadastro atualizado. O seu professor recebe a correção.');
  }catch(e){toast(failure(e))}
  finally{saving=false;if(submit?.isConnected){submit.disabled=false;submit.textContent=label}}
}
profileSaveEditor=function(event){
  const form=event?.currentTarget;
  if(!student()||!form||new FormData(form).get('editType')==='goal')return baseSave.apply(this,arguments);
  event.preventDefault();
  if(!saving)saveOwn(form);
};
if(student())loadOwn();
})();
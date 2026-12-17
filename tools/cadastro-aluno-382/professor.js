(function(){
'use strict';
// 1.12.382 — o professor recebe a correção que o aluno fez no próprio cadastro (nome, WhatsApp e nascimento).
// Pedido do Tiago (17/12/2026): "se quando ela fazer o cadastro ela errar o número de telefone ou errar o próprio nome ...
// ela pode ir lá e mudar depois e aí eu recebo normal".
// Como: com a conta do professor aberta, lê os cadastros dos alunos (a mesma consulta de "Alunos para aprovar") ao abrir,
// ao voltar ao app (no máximo a cada 2 min) e a cada 10 min. Para cada aluno vinculado à agenda:
//  - o aluno corrigiu (dadosAlteradosEm mais novo que a última sincronia): nome, WhatsApp e nascimento da agenda passam a
//    ser os do cadastro, com registro no histórico e aviso; a área do aluno é republicada pelo save() de sempre;
//  - depois disso, se o professor mudar esses dados na agenda, a mudança vai também para o cadastro do aluno, para o app
//    dele mostrar o mesmo que a agenda.
// Aluno que nunca corrigiu nada: nada muda (a agenda continua mandando, como antes).
const bridge=()=>window.parent?.APaccounts;
const KEY='agenda_cadastro_aluno_sincronia_v1';
const PHONE=/^[+]?[(]?[0-9]{2}[)]?[ -]?[0-9]{4,5}[ -]?[0-9]{4}$/;
let running=false,last=0,again=null;
const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
const digits=v=>String(v??'').replace(/\D/g,'');
const stamp=v=>{try{return typeof v?.toMillis==='function'?v.toMillis():0}catch(e){return 0}};
const nameOk=v=>clean(v).length>=2&&clean(v).length<=120;
const phoneOk=v=>PHONE.test(String(v??'').trim());
function birthOk(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(v+'T12:00:00');return !Number.isNaN(d.getTime())&&d.getFullYear()===Number(v.slice(0,4))&&d.getMonth()+1===Number(v.slice(5,7))&&d.getDate()===Number(v.slice(8,10))}
function readSync(){try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch(e){return {}}}
function writeSync(v){try{localStorage.setItem(KEY,JSON.stringify(v));return true}catch(e){return false}}
const agreed=s=>({name:String(s.name||''),phone:String(s.phone||''),birthDate:String(s.birthDate||'')});
const differs=(s,prev)=>clean(s.name)!==clean(prev.name)||digits(s.phone)!==digits(prev.phone)||String(s.birthDate||'')!==String(prev.birthDate||'');
async function run(force){
  const api=bridge();
  if(running||!api?.isTeacher?.()||typeof api.registrationSdk!=='function')return;
  if(!force&&Date.now()-last<120000)return;
  running=true;last=Date.now();
  try{
    const teacher=api.teacherUid?.();if(!teacher)return;
    const r=await api.registrationSdk();
    const snap=await r.getDocs(r.query(r.collection(r.db,'usuarios'),r.where('professorId','==',teacher),r.where('perfil','==','aluno')));
    const sync=readSync(),received=[];let dirty=false;
    for(const d of snap.docs){
      const u=d.data()||{},uid=d.id,at=stamp(u.dadosAlteradosEm);
      if(at<=0||u.ativo!==true||u.excluindo===true||u.professorId!==teacher)continue;
      const linked=state.students.filter(s=>s.firebaseUid===uid);if(linked.length!==1)continue;
      const s=linked[0],key=teacher+':'+uid,prev=sync[key];
      if(!prev||at>Number(prev.at||0)){
        const next={name:nameOk(u.nome)?clean(u.nome):s.name,phone:phoneOk(u.whatsapp)?String(u.whatsapp).trim():s.phone,birthDate:birthOk(u.nascimento)?u.nascimento:s.birthDate};
        const what=[];
        if(clean(next.name)!==clean(s.name))what.push('nome');
        if(digits(next.phone)!==digits(s.phone))what.push('WhatsApp');
        if(String(next.birthDate||'')!==String(s.birthDate||''))what.push('nascimento');
        if(what.length){
          const before=s.name;
          s.name=next.name;s.phone=next.phone;s.birthDate=next.birthDate;
          if(Array.isArray(state.history))state.history.unshift({id:id(),at:new Date().toISOString(),text:'Cadastro corrigido pelo aluno · '+next.name+' ('+what.join(', ')+')'+(clean(before)!==clean(next.name)?' · antes: '+before:'')});
          received.push(next.name);
        }
        sync[key]={at,...agreed(s)};dirty=true;
      }else if(differs(s,prev)){
        // O professor mudou na agenda depois da última correção do aluno: leva ao cadastro do aluno.
        const patch={};
        if(nameOk(s.name)&&clean(s.name)!==clean(u.nome))patch.nome=clean(s.name);
        if(phoneOk(s.phone)&&digits(s.phone)!==digits(u.whatsapp))patch.whatsapp=String(s.phone).trim();
        if(birthOk(s.birthDate)&&s.birthDate!==u.nascimento)patch.nascimento=s.birthDate;
        if(Object.keys(patch).length)await r.updateDoc(r.doc(r.db,'usuarios',uid),patch);
        sync[key]={at:Number(prev.at||at),...agreed(s)};dirty=true;
      }
    }
    if(dirty&&!writeSync(sync))return;
    if(received.length){
      save();
      toast(received.length===1?received[0]+' corrigiu o cadastro. A agenda foi atualizada.':received.length+' alunos corrigiram o cadastro. A agenda foi atualizada.',4200);
    }
  }catch(e){/* tenta de novo na próxima vez */}
  finally{running=false}
}
// Mudança do professor na agenda de um aluno que já corrigiu o cadastro: leva ao cadastro logo depois de salvar.
const originalSave=save;
save=function(...args){
  const result=originalSave.apply(this,args);
  try{
    const api=bridge(),teacher=api?.isTeacher?.()&&api.teacherUid?.();
    if(teacher&&!running){
      const sync=readSync();
      if(state.students.some(s=>s.firebaseUid&&sync[teacher+':'+s.firebaseUid]&&differs(s,sync[teacher+':'+s.firebaseUid]))){clearTimeout(again);again=setTimeout(()=>run(true),3000)}
    }
  }catch(e){}
  return result;
};
setTimeout(()=>run(true),4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)run(false)});
setInterval(()=>{if(!document.hidden)run(true)},600000);
window.APcadastroAlunoRecebe=Object.freeze({run:()=>run(true)});
})();
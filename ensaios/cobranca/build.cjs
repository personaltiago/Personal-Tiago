'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),L=require('../../equipe/canonico/lib.cjs');
const sourceName='AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json';
const source=fs.readFileSync(path.join(root,sourceName));
const sha=data=>createHash('sha256').update(data).digest('hex');
assert.equal(sha(source),'d61bdc4b646f0ca48ecab75c9d81572abb83dabf69eb652851f937f54bea0400');
function replaceOnce(text,from,to){
 assert.equal(text.split(from).length-1,1,'Âncora diferente na base: '+from.slice(0,140));
 return text.replace(from,()=>to);
}
function appendBody(html,content){
 const at=html.lastIndexOf('</body>');assert(at>=0);
 return html.slice(0,at)+content+html.slice(at+7);
}
function accounts(code){
 code=replaceOnce(code,'gender:c.genero},area:null','gender:c.genero},financeAccess:c.agendaAccess||null,area:null');
 code=replaceOnce(code,'if(a)window.__AP_STUDENT_CONTEXT.area=',"if(a&&window.__AP_STUDENT_CONTEXT.financeAccess?.blocked!==true)window.__AP_STUDENT_CONTEXT.area=");
 const start=code.indexOf('p.push(r.onSnapshot(r.doc(r.db,"usuarios",e.uid,"treinos","atual"),');
 const end=code.indexOf('))}async function C',start);
 assert(start>0&&end>start,'Assinatura da inscrição de treino mudou');
 let subscription=code.slice(start,end+2).replace(/^p.push\(/,'workoutUnsubscribe=').replace(/\)$/,'');
 code=code.slice(0,start)+'watchWorkout()'+code.slice(end+2);
 const declaration=`let workoutUnsubscribe=null;
 function watchWorkout(){
  if(workoutUnsubscribe){workoutUnsubscribe();workoutUnsubscribe=null}
  if(window.__AP_STUDENT_CONTEXT?.financeAccess?.blocked===true)return;
  ${subscription};
 }
 p.push(()=>{if(workoutUnsubscribe)workoutUnsubscribe()});
 `;
 code=replaceOnce(code,'p.push(r.onSnapshot(i,t=>',declaration+'p.push(r.onSnapshot(i,t=>');
 code=replaceOnce(code,'birth:n.nascimento});window.APstudentUI.repaint()',
 `birth:n.nascimento});
 const blockedBefore=window.__AP_STUDENT_CONTEXT.financeAccess?.blocked===true;
 window.__AP_STUDENT_CONTEXT.financeAccess=n.agendaAccess||null;
 const blockedNow=n.agendaAccess?.blocked===true;
 if(blockedNow){
  window.__AP_STUDENT_CONTEXT.area=null;
  localStorage.removeItem("agenda_student_area_v2_"+e.uid);
  if(workoutUnsubscribe){workoutUnsubscribe();workoutUnsubscribe=null}
 }else if(blockedBefore)watchWorkout();
 window.APstudentUI.repaint();window.APStudentAccess?.refresh()`);
 const before='await r.setDoc(r.doc(r.db,"usuarios",n,"treinos","atual"),{version:2,professorId:a,studentId:i.studentId,studentUid:n,payload:o.payload,updatedAt:r.serverTimestamp()});';
 code=replaceOnce(code,before,`const batch=r.writeBatch(r.db);
 batch.update(r.doc(r.db,"usuarios",n),{agendaAccess:APChargeModel.envelope(i)});
 batch.set(r.doc(r.db,"usuarios",n,"treinos","atual"),{version:2,professorId:a,studentId:i.studentId,studentUid:n,payload:o.payload,updatedAt:r.serverTimestamp()});
 await batch.commit();`);
 return code;
}
function build(destination){
 const pkg=JSON.parse(source),original=JSON.parse(source);
 const file=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
 for(const page of ['index.html','professor.html']){
  let html=pkg.files[page];
  const insert='<script id="ap-charge-model">'+file('model.js')+'</script>';
  html=html.replace(/<head[^>]*>/i,tag=>tag+insert);
  if(page==='index.html'){
   const blocks=L.blocos(html),block=blocks.get('ap-student-accounts');assert(block&&block.vezes===1);
   html=html.slice(0,block.inicio)+accounts(html.slice(block.inicio,block.fim))+html.slice(block.fim);
   html=appendBody(html,'<style id="ap-charge-css">'+file('student.css')+'</style><script id="ap-charge-student">'+file('student.js')+'</script></body>');
  }else html=appendBody(html,'<script id="ap-charge-teacher">'+file('teacher.js')+'</script></body>');
  pkg.files[page]=html;
 }
 delete pkg.agendaSignature;
 pkg.version='1.12.321';pkg.sequence=427;
 pkg.notes='Ensaio de cobrança por inadimplência. Exige a política Firestore correspondente antes de homologação integrada. Não publicar este ensaio para os alunos.';
 pkg.update={category:'pagamentos',title:'Ensaio de mensalidade pendente',summary:'Cobrança para aluno vencido e arquivado por inadimplência. Pix configurável e reativação após baixa.'};
 const M=JSON.parse(fs.readFileSync(path.join(root,'equipe/canonico/manifesto.json')));
 const alterations=[];
 // Main still identifies 316 as reference. Keep 317/320 verbatim and authorize their carried changes explicitly.
 for(const page of L.PAGINAS){
  const blocks=L.blocos(pkg.files[page]);
  for(const [id,b]of blocks){
   const before=M.blocos[page][id]?.hash??null;
   if(before!==b.hash)alterations.push({pagina:page,id,antes:before,depois:b.hash,motivo:
    L.blocos(original.files[page]).get(id)?.hash===b.hash?'Continuação literal da base 1.12.320, cuja assinatura está documentada no PR #71.':'Ensaio autorizado pelo Tiago em 30/11/2026: cobrança apenas com atraso e arquivamento por inadimplência.'});
  }
 }
 const authorization={versao:pkg.version,sequencia:pkg.sequence,titulo:pkg.update.title,
  base:{referencia:M.referencia.id,impressao:M.referencia.impressao},
  pedido:'Tiago, 30/11/2026. Implementar em ensaio o valor do financeiro por aluno, Pix/WhatsApp configuráveis, cobrança apenas de mensalidade vencida com arquivamento por inadimplência e liberação somente após confirmação do professor.',
  gerador:'ensaios/cobranca/build.cjs',alteracoes:alterations,remocoes:[],reversoes:[]};
 fs.mkdirSync(destination,{recursive:true});
 const target=path.join(destination,'AgendaPersonal-1.12.321-Cobranca-Ensaio.agenda.json');
 fs.writeFileSync(target,JSON.stringify(pkg));
 fs.writeFileSync(target.replace('.agenda.json','.autorizacao.json'),JSON.stringify(authorization,null,2)+'\n');
 for(const [page,html]of Object.entries(pkg.files))fs.writeFileSync(path.join(destination,page),html);
 return {pkg,target,sha256:sha(fs.readFileSync(target)),source:sourceName};
}
module.exports={build,accounts};
if(require.main===module)console.log(JSON.stringify({...build(path.resolve(process.argv[2]||'/tmp/agenda-cobranca-ensaio')),pkg:undefined}));

// Exclusão definitiva do aluno (pedido do Tiago, 08/12/2026). Motor isolado, ainda NÃO integrado ao app.
// Quem integra (professor.html / index.html) fornece:
//   - o estado da agenda (`state`) e as avaliações (`assessments`, a mesma estrutura de records/workspace);
//   - um adaptador `db` sobre o Firestore: get(path) -> dados|null, set(path, dados), update(path, campos),
//     list(caminhoDaColecao) -> [ids], delete(path), now() -> marcador de horário do servidor;
//   - `saveJob(job)`, que guarda o andamento FORA da chave da agenda (restaurar backup não pode apagá-lo).
// Nada aqui mexe em descanso, cronômetros, alarmes, sons, notificações, exercícios ou áudios.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.APStudentDeletion=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const CONFIRM_WORD='EXCLUIR';
  const LIST_CHILDREN=['sessoes','feedback'];
  const FIXED_CHILDREN=['treinos/atual','foto/atual','evolucao/atual'];
  const STEPS=['marcador','trava','filhos','principal','concluir','verificar','copias','feito'];

  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const arr=v=>Array.isArray(v)?v:[];

  function confirmationOk(text){return typeof text==='string'&&text.trim()===CONFIRM_WORD;}

  // Pagamento que é registro financeiro: foi pago ou tem comprovante. Cobrança em aberto é operacional e sai.
  function financialRecord(p){return !!(p&&(p.receipt||p.paidAt));}

  // Pré-condições (não mexe em nada): impede excluir no meio de um treino ou aula do aluno.
  function blockers(state,studentId){
    const out=[];const s=state||{};
    const rest=s.workoutRest;
    if(isObj(rest)&&rest.studentId===studentId&&Number(rest.endAt||rest.endsAt||0)>Date.now())out.push('Há um descanso em andamento no treino deste aluno. Finalize o treino antes de excluir.');
    const lessonIds=new Set(arr(s.lessons).filter(l=>lessonOnlyOf(l,studentId)).map(l=>l.id));
    for(const [key,timer] of Object.entries(isObj(s.lessonTimers)?s.lessonTimers:{})){
      if(timer&&lessonIds.has(String(key).split('|')[0])&&Number(timer.endAt)>Date.now())out.push('Há um cronômetro de aula em andamento para este aluno. Encerre a aula antes de excluir.');
    }
    return out;
  }
  function lessonStudents(l){
    const ids=new Set();if(l&&l.studentId)ids.add(l.studentId);
    for(const k of ['studentIds','participants']){for(const x of arr(l&&l[k]))ids.add(typeof x==='string'?x:x&&x.studentId);}
    if(l&&l.partnerId)ids.add(l.partnerId);
    ids.delete(undefined);ids.delete(null);ids.delete('');return ids;
  }
  function lessonOnlyOf(l,sid){const ids=lessonStudents(l);return ids.has(sid)&&ids.size===1;}

  // Remove do estado local tudo o que é só deste aluno. Recursos compartilhados (exercícios, áudios, aulas com outro
  // aluno) ficam. Devolve um novo estado; o original não é alterado.
  function planLocal({state,assessments,studentId,now=new Date().toISOString(),force=false}){
    if(!studentId)throw Error('Aluno não informado.');
    const s=clone(state)||{};const a=clone(assessments)||{clients:[]};
    const student=arr(s.students).find(x=>x&&x.id===studentId)||null;
    if(!force){const b=blockers(s,studentId);if(b.length){const e=Error(b[0]);e.blockers=b;throw e;}}
    const removed={};const count=(k,n)=>{if(n)removed[k]=(removed[k]||0)+n;};
    const keep=(k,list,fn)=>{const before=arr(list);const after=before.filter(fn);count(k,before.length-after.length);return after;};
    const name=student&&typeof student.name==='string'?student.name.trim():'';
    const firebaseUid=student&&(student.firebaseUid||student.studentUid)||'';

    s.students=keep('alunos',s.students,x=>!x||x.id!==studentId);
    // Aulas: só as exclusivas do aluno saem; nas compartilhadas, ele sai da lista de participantes.
    const lessonIds=new Set();
    s.lessons=arr(s.lessons).filter(l=>{
      if(!lessonStudents(l).has(studentId))return true;
      if(lessonOnlyOf(l,studentId)){lessonIds.add(l.id);count('aulas',1);return false;}
      if(l.studentId===studentId)l.studentId=[...lessonStudents(l)].find(x=>x!==studentId)||'';
      if(Array.isArray(l.studentIds))l.studentIds=l.studentIds.filter(x=>x!==studentId);
      if(Array.isArray(l.participants))l.participants=l.participants.filter(x=>(typeof x==='string'?x:x&&x.studentId)!==studentId);
      if(l.partnerId===studentId)delete l.partnerId;
      count('aulasCompartilhadasAjustadas',1);return true;
    });
    const dropKeys=(k,obj,pred)=>{if(!isObj(obj))return obj;const o={...obj};for(const key of Object.keys(o))if(pred(key)){delete o[key];count(k,1);}return o;};
    const byLesson=key=>lessonIds.has(String(key).split('|')[0]);
    s.occurrenceStatus=dropKeys('reposicoesEStatus',s.occurrenceStatus,byLesson);
    s.dismissedMakeups=dropKeys('reposicoesEStatus',s.dismissedMakeups,byLesson);
    // Cronômetro de aula: só entradas JÁ encerradas de aulas removidas (as ativas bloqueiam a exclusão acima).
    s.lessonTimers=dropKeys('cronometrosEncerrados',s.lessonTimers,key=>byLesson(key)&&!(Number(s.lessonTimers[key]&&s.lessonTimers[key].endAt)>Date.now()));
    s.waitlist=keep('filaDeEspera',s.waitlist,x=>!x||x.studentId!==studentId);

    const planIds=new Set(arr(s.workoutPlans).filter(p=>p&&p.studentId===studentId).map(p=>p.id));
    s.workoutPlans=keep('fichas',s.workoutPlans,p=>!p||p.studentId!==studentId);
    s.workoutExecutions=keep('treinosExecutados',s.workoutExecutions,r=>!r||r.studentId!==studentId);
    s.workoutDrafts=dropKeys('rascunhos',s.workoutDrafts,key=>planIds.has(String(key).split('|')[0]));
    s.workoutExerciseNotes=dropKeys('anotacoes',s.workoutExerciseNotes,key=>{try{return JSON.parse(key)[0]===studentId}catch(_){return false}});
    s.workoutFeedbackRequests=Array.isArray(s.workoutFeedbackRequests)?keep('feedbacks',s.workoutFeedbackRequests,r=>!r||r.studentId!==studentId):dropKeys('feedbacks',s.workoutFeedbackRequests,key=>{const r=s.workoutFeedbackRequests[key];return key===studentId||(r&&r.studentId===studentId);});
    s.workoutFeedbackDeleted=Array.isArray(s.workoutFeedbackDeleted)?keep('feedbacks',s.workoutFeedbackDeleted,r=>!r||r.studentId!==studentId):dropKeys('feedbacks',s.workoutFeedbackDeleted,key=>{const r=s.workoutFeedbackDeleted[key];return key===studentId||(r&&r.studentId===studentId);});
    if(Array.isArray(s.watchWorkoutResults))s.watchWorkoutResults=keep('resultadosDoRelogio',s.watchWorkoutResults,r=>!r||r.studentId!==studentId);
    s.studentFollowupPreferences=dropKeys('preferenciasDeAcompanhamento',s.studentFollowupPreferences,key=>key===studentId);
    if(firebaseUid)s.registrationContactsHidden=dropKeys('marcasDaLista',s.registrationContactsHidden,key=>String(key).endsWith(':'+firebaseUid));
    const trainingDocuments=arr(student&&student.trainingDocuments).map(d=>d&&d.id).filter(Boolean);

    // Financeiro: registros pagos e comprovantes ficam (obrigação fiscal), marcados e com o nome do pagador.
    let keptPayments=0;
    s.payments=arr(s.payments).filter(p=>{
      if(!p||p.studentId!==studentId)return true;
      if(financialRecord(p)){keptPayments++;if(name&&!p.studentName)p.studentName=name;p.studentDeleted=true;p.studentDeletedAt=now;return true;}
      count('cobrancasEmAberto',1);return false;
    });
    // Histórico: entradas ligadas ao aluno saem; menções ao nome completo viram "Aluno excluído".
    s.history=arr(s.history).filter(h=>!(h&&h.studentId===studentId)).map(h=>{
      if(name&&name.length>=3&&h&&typeof h.text==='string'&&h.text.includes(name)){count('historicoAnonimizado',1);return {...h,text:h.text.split(name).join('Aluno excluído')};}
      return h;
    });
    s.history.unshift({id:'exclusao-'+studentId+'-'+now,at:now,text:'Aluno excluído definitivamente'});

    // Avaliações físicas e fotos: perfis ligados ao aluno saem inteiros.
    const linked=c=>c&&c.agendaStudentId===studentId;
    const before=arr(a.clients).length;a.clients=arr(a.clients).filter(c=>!linked(c));count('avaliacoes',before-a.clients.length);
    const warnings=[];
    if(name){const same=a.clients.filter(c=>c&&typeof c.name==='string'&&c.name.trim().toLowerCase()===name.toLowerCase()).length;
      if(same)warnings.push(same+' perfil(is) de avaliação com o mesmo nome, mas sem ligação com este aluno, não foram apagados. Confira em Avaliações.');}

    const tombstone={studentId,firebaseUid:firebaseUid||'',deletedAt:now};
    return {state:s,assessments:a,removed,keptPayments,trainingDocuments,warnings,tombstone,firebaseUid,found:!!student};
  }

  // Lista local de excluídos (guardada fora da chave da agenda). Impede restaurar/sincronizar o aluno de volta.
  function addTombstone(list,t){const l=arr(list).filter(x=>x&&x.studentId!==t.studentId);l.push({studentId:t.studentId,firebaseUid:t.firebaseUid||'',deletedAt:t.deletedAt});return l;}
  // Novo cadastro aprovado de novo pelo professor com o mesmo login: libera só esse login (o id antigo segue bloqueado).
  function markReapproved(list,firebaseUid,at){return arr(list).map(t=>t&&t.firebaseUid===firebaseUid?{...t,reapprovedAt:at}:t);}
  function isBlocked(list,student){
    if(!student)return false;
    const uid=student.firebaseUid||student.studentUid||'';
    return arr(list).some(t=>t&&(t.studentId===student.id||(uid&&t.firebaseUid===uid&&!t.reapprovedAt)));
  }
  // Para usar em TODA entrada de dados: restaurar backup, receber a cópia da conta, importar de outro aparelho.
  function filterIncoming({state,assessments,tombstones,now}){
    let s=clone(state)||{},a=clone(assessments)||{clients:[]};const dropped=[];
    for(const st of arr(s.students).slice()){
      if(!isBlocked(tombstones,st))continue;
      const r=planLocal({state:s,assessments:a,studentId:st.id,now,force:true});
      s=r.state;a=r.assessments;s.history.shift();dropped.push(st.id);
    }
    // Avaliações ligadas a ids já excluídos (o aluno pode não estar mais no estado que chegou).
    const ids=new Set(arr(tombstones).map(t=>t&&t.studentId));
    const n=arr(a.clients).length;a.clients=arr(a.clients).filter(c=>!(c&&ids.has(c.agendaStudentId)));
    return {state:s,assessments:a,dropped,droppedAssessments:n-a.clients.length};
  }

  // ---- Firebase: cascata com retomada ----
  const P={marker:uid=>'exclusoes/'+uid,user:uid=>'usuarios/'+uid,sub:(uid,c)=>'usuarios/'+uid+'/'+c};
  function newJob({uid,studentId,now=new Date().toISOString()}){
    if(!uid||!studentId)throw Error('Exclusão sem identificação do aluno.');
    return {version:1,uid,studentId,step:'marcador',startedAt:now,updatedAt:now,attempts:0,lastError:''};
  }
  async function deleteChildren(db,uid){
    let n=0;
    for(const c of LIST_CHILDREN){
      for(let round=0;round<20;round++){
        const ids=await db.list(P.sub(uid,c));if(!ids.length)break;
        for(const id of ids){await db.delete(P.sub(uid,c)+'/'+id);n++;}
      }
    }
    for(const f of FIXED_CHILDREN){await db.delete(P.sub(uid,f));n++;}
    return n;
  }
  async function verifyRemote(db,uid){
    const left=[];
    if(await db.get(P.user(uid)))left.push(P.user(uid));
    for(const c of LIST_CHILDREN)for(const id of await db.list(P.sub(uid,c)))left.push(P.sub(uid,c)+'/'+id);
    for(const f of FIXED_CHILDREN)if(await db.get(P.sub(uid,f)))left.push(P.sub(uid,f));
    const m=await db.get(P.marker(uid));if(!m||m.etapa!=='concluida')left.push(P.marker(uid)+' (não concluído)');
    return left;
  }
  // Cópias da conta do professor: professor/{T}/revisoes/{rev}/partes/{i}. O app guarda a atual e a anterior; uma
  // limpeza que falhou pode deixar revisões soltas. Procura o aluno em todas; as soltas são apagadas; atual/anterior
  // só somem quando o app sincroniza de novo (pushSync), por isso pode chamar pushSync até duas vezes.
  async function revisionsWith(db,teacherUid,needles){
    const base='professor/'+teacherUid;const hits=[];
    for(const rev of await db.list(base+'/revisoes')){
      const meta=await db.get(base+'/revisoes/'+rev);const parts=Number(meta&&meta.partes)||0;let text='';
      for(let i=0;i<parts;i++){const p=await db.get(base+'/revisoes/'+rev+'/partes/'+i);text+=p&&typeof p.dado==='string'?p.dado:'';}
      if(needles.some(n=>n&&text.includes(n)))hits.push({rev,parts});
    }
    return hits;
  }
  async function purgeRevisions({db,teacherUid,needles,pushSync}){
    for(let attempt=0;attempt<3;attempt++){
      const hits=await revisionsWith(db,teacherUid,needles);if(!hits.length)return [];
      const ptr=await db.get('professor/'+teacherUid+'/agenda/atual')||{};
      const live=new Set([ptr.revision,ptr.anterior].filter(Boolean));
      for(const h of hits)if(!live.has(h.rev)){for(let i=0;i<h.parts;i++)await db.delete('professor/'+teacherUid+'/revisoes/'+h.rev+'/partes/'+i);await db.delete('professor/'+teacherUid+'/revisoes/'+h.rev);}
      if(hits.some(h=>live.has(h.rev))){if(typeof pushSync!=='function')break;await pushSync();}
    }
    return (await revisionsWith(db,teacherUid,needles)).map(h=>'professor/'+teacherUid+'/revisoes/'+h.rev);
  }

  // Executa do passo salvo em diante. Cada passo pode ser repetido sem estrago (queda de internet, app fechado).
  async function runRemote({db,job,saveJob,teacherUid,pushSync,log=()=>{}}){
    if(!job||!STEPS.includes(job.step))throw Error('Andamento da exclusão inválido.');
    const save=async step=>{job.step=step;job.updatedAt=new Date().toISOString();job.lastError='';await saveJob(clone(job));};
    try{
      if(job.step==='marcador'){
        const m=await db.get(P.marker(job.uid));const u=await db.get(P.user(job.uid));
        if(!m)await db.set(P.marker(job.uid),{uid:job.uid,professorId:teacherUid,studentId:job.studentId,etapa:'iniciada',iniciadaEm:db.now()});
        else if(m.etapa==='concluida'&&u)await db.update(P.marker(job.uid),{etapa:'iniciada',iniciadaEm:db.now(),studentId:job.studentId});
        // Já concluída antes (aparelho fechou depois de concluir): só falta conferir.
        await save(m&&m.etapa==='concluida'&&!u?'verificar':'trava');log('marcador');
      }
      if(job.step==='trava'){
        const u=await db.get(P.user(job.uid));
        if(u&&u.excluindo!==true)await db.update(P.user(job.uid),{excluindo:true,ativo:false});
        await save('filhos');log('trava');
      }
      if(job.step==='filhos'){const n=await deleteChildren(db,job.uid);await save('principal');log('filhos',n);}
      if(job.step==='principal'){if(await db.get(P.user(job.uid)))await db.delete(P.user(job.uid));await save('concluir');log('principal');}
      if(job.step==='concluir'){
        const m=await db.get(P.marker(job.uid));
        if(!m||m.etapa!=='concluida')await db.update(P.marker(job.uid),{etapa:'concluida',concluidaEm:db.now()});
        await save('verificar');log('concluir');
      }
      if(job.step==='verificar'){
        const left=await verifyRemote(db,job.uid);
        if(left.length){job.leftovers=left;await save(left.includes(P.user(job.uid))?'trava':'filhos');throw Error('Ainda restam dados do aluno no Firebase. Tente de novo.');}
        await save('copias');log('verificar');
      }
      if(job.step==='copias'){
        const left=await purgeRevisions({db,teacherUid,needles:[job.studentId,job.uid],pushSync});
        if(left.length){job.leftovers=left;await save('copias');throw Error('A cópia da conta ainda tem dados do aluno. Sincronize e tente de novo.');}
        job.leftovers=[];await save('feito');log('copias');
      }
      return job;
    }catch(e){
      job.attempts=(job.attempts||0)+1;job.lastError=String(e&&e.message||e);
      try{await saveJob(clone(job));}catch(_){}
      throw e;
    }
  }

  // ---- Aparelho do aluno: limpa o que ficou guardado quando descobrir a exclusão ----
  // storage: {cleanedAt(uid) -> texto ISO|'' , wipe(uid) -> Promise, setCleanedAt(uid, iso)}
  async function studentCheck({db,uid,storage}){
    if(!uid)return {wiped:false};
    let m;try{m=await db.get(P.marker(uid));}catch(_){return {wiped:false,offline:true};}
    if(!m)return {wiped:false};
    const at=String(m.iniciadaEm&&m.iniciadaEm.toDate?m.iniciadaEm.toDate().toISOString():m.iniciadaEm||'');
    const done=String(await storage.cleanedAt(uid)||'');
    if(done&&at&&done>=at)return {wiped:false};
    await storage.wipe(uid);await storage.setCleanedAt(uid,new Date().toISOString());
    return {wiped:true,etapa:m.etapa};
  }

  return Object.freeze({CONFIRM_WORD,STEPS,LIST_CHILDREN,FIXED_CHILDREN,confirmationOk,financialRecord,blockers,planLocal,addTombstone,markReapproved,isBlocked,filterIncoming,newJob,runRemote,verifyRemote,purgeRevisions,studentCheck});
});

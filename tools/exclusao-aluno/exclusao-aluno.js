// Exclusão definitiva do aluno (pedido do Tiago, 08/12/2026; correções da revisão das 11:19).
// Motor sem tela. Vira o bloco <script id="ap-exclusao-aluno"> do professor.html e do index.html (antes de
// ap-servidor-firebase, que o usa para filtrar a sincronização da conta).
// Quem usa fornece:
//   - `state` (agenda) e `assessments` (records/workspace das avaliações);
//   - `db`: get(path)->dados|null, list(colecao)->[ids], set, update, delete, batch([{op,path,data}]) atômico, now().
//     `sdkAdapter` monta esse objeto a partir das funções do Firebase (o mesmo código roda no app e no emulador);
//   - `saveJob(job)`: guarda o andamento FORA da chave da agenda (restaurar backup não pode apagá-lo).
// Nada aqui mexe em descanso, cronômetros em andamento, alarmes, sons, notificações, exercícios ou áudios.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else if(!root.APStudentDeletion)root.APStudentDeletion=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const CONFIRM_WORD='EXCLUIR';
  const LIST_CHILDREN=['sessoes','feedback'];
  const FIXED_CHILDREN=['treinos/atual','foto/atual','evolucao/atual'];
  // inicio (marcador + trava no MESMO lote) → filhos → principal → verificar → copias → concluir → feito.
  const STEPS=['inicio','filhos','principal','verificar','copias','concluir','feito','obsoleto'];
  const RUNNING=['iniciada','apagando-conta'];

  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const arr=v=>Array.isArray(v)?v:[];
  const randomId=()=>{const b=new Uint8Array(16);(globalThis.crypto&&globalThis.crypto.getRandomValues?globalThis.crypto.getRandomValues(b):b.forEach((_,i)=>{b[i]=Math.floor(Math.random()*256)}));return [...b].map(x=>x.toString(16).padStart(2,'0')).join('');};

  function confirmationOk(text){return typeof text==='string'&&text.trim()===CONFIRM_WORD;}
  // Registro financeiro: pago ou com comprovante. Cobrança em aberto é operacional.
  function financialRecord(p){return !!(p&&(p.receipt||p.paidAt));}

  function lessonStudents(l){
    const ids=new Set();if(l&&l.studentId)ids.add(l.studentId);
    for(const k of ['studentIds','participants'])for(const x of arr(l&&l[k]))ids.add(typeof x==='string'?x:x&&x.studentId);
    if(l&&l.partnerId)ids.add(l.partnerId);
    ids.delete(undefined);ids.delete(null);ids.delete('');return ids;
  }
  const lessonOnlyOf=(l,sid)=>{const ids=lessonStudents(l);return ids.has(sid)&&ids.size===1;};

  function blockers(state,studentId,nowMs=Date.now()){
    const out=[];const s=state||{};const rest=s.workoutRest;
    if(isObj(rest)&&rest.studentId===studentId&&Number(rest.endAt||rest.endsAt||0)>nowMs)out.push('Há um descanso em andamento no treino deste aluno. Finalize o treino antes de excluir.');
    const ids=new Set(arr(s.lessons).filter(l=>lessonOnlyOf(l,studentId)).map(l=>l.id));
    for(const [key,t] of Object.entries(isObj(s.lessonTimers)?s.lessonTimers:{}))
      if(t&&ids.has(String(key).split('|')[0])&&Number(t.endAt)>nowMs){out.push('Há um cronômetro de aula em andamento para este aluno. Encerre a aula antes de excluir.');break;}
    return out;
  }

  // Remove do estado tudo o que é só deste aluno. Devolve cópias; não altera os originais.
  // `removed` vazio e `found` falso = não há dado operacional do aluno (é o que a verificação das cópias usa).
  function planLocal({state,assessments,studentId,firebaseUid='',now=new Date().toISOString(),force=false,nowMs=Date.now()}){
    if(!studentId)throw Error('Aluno não informado.');
    const s=clone(state)||{};const a=clone(assessments)||{clients:[]};
    const student=arr(s.students).find(x=>x&&x.id===studentId)||null;
    if(!force){const b=blockers(s,studentId,nowMs);if(b.length){const e=Error(b[0]);e.blockers=b;throw e;}}
    const removed={};const count=(k,n)=>{if(n)removed[k]=(removed[k]||0)+n;};
    const keep=(k,list,fn)=>{if(!Array.isArray(list))return list;const after=list.filter(fn);count(k,list.length-after.length);return after;};
    const dropKeys=(k,obj,pred)=>{if(!isObj(obj))return obj;const o={...obj};for(const key of Object.keys(o))if(pred(key,o[key])){delete o[key];count(k,1);}return o;};
    const name=student&&typeof student.name==='string'?student.name.trim():'';
    const uid=firebaseUid||(student&&(student.firebaseUid||student.studentUid))||'';

    s.students=keep('alunos',s.students,x=>!x||x.id!==studentId);
    const lessonIds=new Set();
    if(Array.isArray(s.lessons))s.lessons=s.lessons.filter(l=>{
      if(!lessonStudents(l).has(studentId))return true;
      if(lessonOnlyOf(l,studentId)){lessonIds.add(l.id);count('aulas',1);return false;}
      if(l.studentId===studentId)l.studentId=[...lessonStudents(l)].find(x=>x!==studentId)||'';
      if(Array.isArray(l.studentIds))l.studentIds=l.studentIds.filter(x=>x!==studentId);
      if(Array.isArray(l.participants))l.participants=l.participants.filter(x=>(typeof x==='string'?x:x&&x.studentId)!==studentId);
      if(l.partnerId===studentId)delete l.partnerId;
      count('aulasCompartilhadas',1);return true;
    });
    const byLesson=key=>lessonIds.has(String(key).split('|')[0]);
    s.occurrenceStatus=dropKeys('reposicoes',s.occurrenceStatus,byLesson);
    s.dismissedMakeups=dropKeys('reposicoes',s.dismissedMakeups,byLesson);
    s.lessonTimers=dropKeys('cronometrosEncerrados',s.lessonTimers,(key,t)=>byLesson(key)&&!(Number(t&&t.endAt)>nowMs));
    s.waitlist=keep('filaDeEspera',s.waitlist,x=>!x||x.studentId!==studentId);
    const planIds=new Set(arr(s.workoutPlans).filter(p=>p&&p.studentId===studentId).map(p=>p.id));
    s.workoutPlans=keep('fichas',s.workoutPlans,p=>!p||p.studentId!==studentId);
    s.workoutExecutions=keep('treinosExecutados',s.workoutExecutions,r=>!r||r.studentId!==studentId);
    s.workoutDrafts=dropKeys('rascunhos',s.workoutDrafts,key=>planIds.has(String(key).split('|')[0]));
    s.workoutExerciseNotes=dropKeys('anotacoes',s.workoutExerciseNotes,key=>{try{return JSON.parse(key)[0]===studentId}catch(_){return false}});
    for(const k of ['workoutFeedbackRequests','workoutFeedbackDeleted']){
      s[k]=Array.isArray(s[k])?keep('feedbacks',s[k],r=>!r||r.studentId!==studentId):dropKeys('feedbacks',s[k],(key,r)=>key===studentId||(r&&r.studentId===studentId));
    }
    s.watchWorkoutResults=keep('resultadosDoRelogio',s.watchWorkoutResults,r=>!r||r.studentId!==studentId);
    s.studentFollowupPreferences=dropKeys('preferencias',s.studentFollowupPreferences,key=>key===studentId);
    if(uid)s.registrationContactsHidden=dropKeys('marcasDaLista',s.registrationContactsHidden,key=>String(key).endsWith(':'+uid));
    const trainingDocuments=arr(student&&student.trainingDocuments).map(d=>d&&d.id).filter(Boolean);

    let keptPayments=0;
    if(Array.isArray(s.payments))s.payments=s.payments.filter(p=>{
      if(!p||p.studentId!==studentId)return true;
      if(financialRecord(p)){keptPayments++;if(name&&!p.studentName)p.studentName=name;if(p.studentDeleted!==true){p.studentDeleted=true;p.studentDeletedAt=now;}return true;}
      count('cobrancasEmAberto',1);return false;
    });
    if(Array.isArray(s.history))s.history=keep('historico',s.history,h=>!(h&&h.studentId===studentId)).map(h=>{
      if(name&&name.length>=3&&h&&typeof h.text==='string'&&h.text.includes(name)){count('historicoComNome',1);return {...h,text:h.text.split(name).join('Aluno excluído')};}
      return h;
    });
    if(Array.isArray(a.clients))a.clients=keep('avaliacoes',a.clients,c=>!(c&&c.agendaStudentId===studentId));
    const warnings=[];
    if(name){const same=arr(a.clients).filter(c=>c&&typeof c.name==='string'&&c.name.trim().toLowerCase()===name.toLowerCase()).length;
      if(same)warnings.push(same+' perfil(is) de avaliação com o mesmo nome, mas sem ligação com este aluno, não foram apagados. Confira em Avaliações.');}
    // Nunca acrescenta chaves que não vieram (a cópia da conta recusa lessonTimers, workoutRest e workoutDrafts).
    const had=new Set(Object.keys(isObj(state)?state:{}));for(const k of Object.keys(s))if(!had.has(k))delete s[k];
    return {state:s,assessments:a,removed,keptPayments,trainingDocuments,warnings,firebaseUid:uid,found:!!student,
      tombstone:{studentId,firebaseUid:uid,deletedAt:now}};
  }
  // Dados operacionais do aluno ainda presentes (pagamentos marcados e comprovantes são legítimos e não contam).
  function residue(snapshot,studentId,firebaseUid){
    const r=planLocal({state:snapshot&&snapshot.agenda,assessments:snapshot&&snapshot.assessments,studentId,firebaseUid,force:true});
    const left=Object.keys(r.removed).filter(k=>k!=='historicoComNome');
    if(r.found&&!left.includes('alunos'))left.push('alunos');
    const unmarked=arr(snapshot&&snapshot.agenda&&snapshot.agenda.payments).filter(p=>p&&p.studentId===studentId&&financialRecord(p)&&p.studentDeleted!==true).length;
    if(unmarked)left.push('pagamentosSemMarca');
    return left;
  }

  // Excluídos: {studentId, firebaseUid, running}. O id interno nunca volta; o login só fica bloqueado enquanto a
  // exclusão roda (depois, um cadastro novo aprovado pelo professor ganha outro id e entra normalmente).
  function addTombstone(list,t){const l=arr(list).filter(x=>x&&x.studentId!==t.studentId);l.push({studentId:t.studentId,firebaseUid:t.firebaseUid||'',deletedAt:t.deletedAt||'',running:t.running===true});return l;}
  function tombstonesFromMarkers(markers){return arr(markers).filter(m=>m&&m.studentId).map(m=>({studentId:m.studentId,firebaseUid:m.uid||'',deletedAt:'',running:RUNNING.includes(m.etapa)}));}
  function mergeTombstones(...lists){let out=[];for(const l of lists)for(const t of arr(l))out=addTombstone(out,{...t,running:t.running||out.some(x=>x.studentId===t.studentId&&x.running)});return out;}
  function isBlocked(list,student){
    if(!student)return false;const uid=student.firebaseUid||student.studentUid||'';
    return arr(list).some(t=>t&&(t.studentId===student.id||(uid&&t.running&&t.firebaseUid===uid)));
  }
  // Para TODA entrada e saída de dados: restaurar backup, cópia da conta (envio e recebimento), importação.
  function filterIncoming({state,assessments,tombstones,now}){
    let s=clone(state)||{},a=clone(assessments)||{clients:[]};const dropped=[];
    for(const st of arr(s.students).slice()){
      if(!isBlocked(tombstones,st))continue;
      const r=planLocal({state:s,assessments:a,studentId:st.id,firebaseUid:st.firebaseUid||'',now,force:true});
      s=r.state;a=r.assessments;dropped.push(st.id);
    }
    // Restos de alunos já excluídos que chegam sem o cadastro (avaliações, fichas, aulas…).
    for(const t of arr(tombstones)){
      if(dropped.includes(t.studentId))continue;
      const r=planLocal({state:s,assessments:a,studentId:t.studentId,firebaseUid:t.firebaseUid,now,force:true});
      if(Object.keys(r.removed).some(k=>k!=='historicoComNome')){s=r.state;a=r.assessments;dropped.push(t.studentId);}
    }
    return {state:s,assessments:a,dropped};
  }

  // ---- Firebase ----
  const P={marker:uid=>'exclusoes/'+uid,user:uid=>'usuarios/'+uid,sub:(uid,c)=>'usuarios/'+uid+'/'+c};
  function newJob({uid,studentId,now=new Date().toISOString()}){
    if(!uid||!studentId)throw Error('Exclusão sem identificação do aluno.');
    return {version:2,uid,studentId,geracao:randomId(),fresh:true,step:'inicio',startedAt:now,updatedAt:now,attempts:0,lastError:'',leftovers:[]};
  }
  class Obsolete extends Error{}
  async function ownMarker(db,job){
    const m=await db.get(P.marker(job.uid));
    if(!m||m.geracao!==job.geracao)throw new Obsolete(m&&m.etapa==='concluida'?'Esta exclusão já foi concluída antes (ou o aluno se cadastrou de novo). Nada foi apagado agora.':'Outra exclusão deste aluno está em andamento.');
    return m;
  }
  async function deleteChildren(db,uid){
    let n=0;
    for(const c of LIST_CHILDREN)for(let round=0;round<20;round++){
      const ids=await db.list(P.sub(uid,c));if(!ids.length)break;
      for(const id of ids){await db.delete(P.sub(uid,c)+'/'+id);n++;}
    }
    for(const f of FIXED_CHILDREN){await db.delete(P.sub(uid,f));n++;}
    return n;
  }
  async function remoteLeftovers(db,uid){
    const left=[];
    if(await db.get(P.user(uid)))left.push(P.user(uid));
    for(const c of LIST_CHILDREN)for(const id of await db.list(P.sub(uid,c)))left.push(P.sub(uid,c)+'/'+id);
    for(const f of FIXED_CHILDREN)if(await db.get(P.sub(uid,f)))left.push(P.sub(uid,f));
    return left;
  }
  // Cópias da conta: professor/{T}/revisoes/{rev}/partes. Lê cada revisão como JSON e procura dado OPERACIONAL do aluno.
  async function revisionsWithResidue(db,teacherUid,studentId,uid){
    const base='professor/'+teacherUid;const hits=[];
    for(const rev of await db.list(base+'/revisoes')){
      const meta=await db.get(base+'/revisoes/'+rev);const parts=Number(meta&&meta.partes)||0;let text='';let broken=!parts;
      for(let i=0;i<parts;i++){const p=await db.get(base+'/revisoes/'+rev+'/partes/'+i);if(!p||typeof p.dado!=='string'){broken=true;break;}text+=p.dado;}
      let record=null;if(!broken)try{record=JSON.parse(text)}catch(_){broken=true}
      // Revisão ilegível: não dá para provar que está limpa.
      const left=broken?['ilegivel']:residue(record.snapshot,studentId,uid);
      if(left.length)hits.push({rev,parts,left});
    }
    return hits;
  }
  async function deleteRevision(db,teacherUid,rev,parts){
    const base='professor/'+teacherUid+'/revisoes/'+rev;
    for(let i=0;i<Math.max(parts,0);i++)await db.delete(base+'/partes/'+i);
    for(const id of await db.list(base+'/partes'))await db.delete(base+'/partes/'+id);
    await db.delete(base);
  }
  async function purgeRevisions({db,teacherUid,studentId,uid,pushSync}){
    for(let attempt=0;attempt<3;attempt++){
      const hits=await revisionsWithResidue(db,teacherUid,studentId,uid);if(!hits.length)return [];
      const ptr=await db.get('professor/'+teacherUid+'/agenda/atual')||{};
      const live=new Set([ptr.revision,ptr.anterior].filter(Boolean));
      for(const h of hits)if(!live.has(h.rev))await deleteRevision(db,teacherUid,h.rev,h.parts);
      if(hits.some(h=>live.has(h.rev))){if(typeof pushSync!=='function')break;await pushSync();}
    }
    return (await revisionsWithResidue(db,teacherUid,studentId,uid)).map(h=>'professor/'+teacherUid+'/revisoes/'+h.rev+' ('+h.left.join(', ')+')');
  }

  // Executa do passo salvo em diante. Cada passo pode ser repetido (queda de internet, app fechado, dois aparelhos).
  async function runRemote({db,job,saveJob,teacherUid,pushSync,log=()=>{}}){
    if(!job||!STEPS.includes(job.step)||!job.geracao)throw Error('Andamento da exclusão inválido.');
    if(job.step==='feito'||job.step==='obsoleto')return job;
    const save=async step=>{job.step=step;job.updatedAt=new Date().toISOString();job.lastError='';await saveJob(clone(job));};
    try{
      if(job.step==='inicio'){
        const m=await db.get(P.marker(job.uid));const u=await db.get(P.user(job.uid));
        if(m&&m.geracao===job.geracao){/* lote já gravado antes de o app fechar */}
        else if(m&&RUNNING.includes(m.etapa))throw new Obsolete('Outra exclusão deste aluno está em andamento.');
        else if(m&&!job.fresh)throw new Obsolete('Esta exclusão já foi concluída antes (ou o aluno se cadastrou de novo). Nada foi apagado agora.');
        else if(m&&!u){job.geracao=m.geracao;/* já concluída e sem cadastro novo: só confere */}
        else{
          // Marcador e trava no MESMO lote: não existe instante com marcador sem trava (nem o contrário).
          const ops=[];
          const markerData={uid:job.uid,professorId:teacherUid,studentId:job.studentId,etapa:'iniciada',iniciadaEm:db.now(),geracao:job.geracao};
          if(m)ops.push({op:'update',path:P.marker(job.uid),data:{etapa:'iniciada',iniciadaEm:db.now(),studentId:job.studentId,geracao:job.geracao}});
          else ops.push({op:'set',path:P.marker(job.uid),data:markerData});
          if(u)ops.push({op:'update',path:P.user(job.uid),data:{excluindo:true,ativo:false,exclusaoGeracao:job.geracao}});
          await db.batch(ops);
        }
        job.fresh=false;await save('filhos');log('inicio');
      }
      if(job.step==='filhos'){const m=await ownMarker(db,job);if(m.etapa==='iniciada'){const n=await deleteChildren(db,job.uid);log('filhos',n);}await save('principal');}
      if(job.step==='principal'){const m=await ownMarker(db,job);if(m.etapa==='iniciada'&&await db.get(P.user(job.uid)))await db.delete(P.user(job.uid));await save('verificar');log('principal');}
      if(job.step==='verificar'){
        const m=await ownMarker(db,job);
        // Com o marcador "iniciada" as regras ainda deixam o professor listar os filhos: a conferência vem ANTES de concluir.
        const left=m.etapa==='iniciada'?await remoteLeftovers(db,job.uid):[];
        if(left.length){job.leftovers=left;await save(left.includes(P.user(job.uid))?'principal':'filhos');throw Error('Ainda restam dados do aluno no Firebase. Tente de novo.');}
        await save('copias');log('verificar');
      }
      if(job.step==='copias'){
        await ownMarker(db,job);
        const left=await purgeRevisions({db,teacherUid,studentId:job.studentId,uid:job.uid,pushSync});
        if(left.length){job.leftovers=left;await save('copias');throw Error('A cópia da conta ainda tem dados do aluno. Sincronize e tente de novo.');}
        await save('concluir');log('copias');
      }
      if(job.step==='concluir'){
        const m=await ownMarker(db,job);
        if(m.etapa==='iniciada')await db.update(P.marker(job.uid),{etapa:'concluida',concluidaEm:db.now()});
        job.leftovers=[];await save('feito');log('concluir');
      }
      return job;
    }catch(e){
      if(e instanceof Obsolete){job.lastError=e.message;job.step='obsoleto';job.updatedAt=new Date().toISOString();try{await saveJob(clone(job));}catch(_){}return job;}
      job.attempts=(job.attempts||0)+1;job.lastError=String(e&&e.message||e);
      try{await saveJob(clone(job));}catch(_){}
      throw e;
    }
  }

  // ---- Aparelho do aluno ----
  // storage: cleanedAt(uid)->ISO|'', wipe(uid), setCleanedAt(uid, iso).
  async function studentCheck({db,uid,storage}){
    if(!uid)return {wiped:false};
    let m;try{m=await db.get(P.marker(uid));}catch(_){return {wiped:false,offline:true};}
    if(!m)return {wiped:false};
    const v=m.iniciadaEm;const at=String(v&&typeof v.toDate==='function'?v.toDate().toISOString():v||'');
    const done=String(await storage.cleanedAt(uid)||'');
    if(done&&at&&done>=at)return {wiped:false};
    await storage.wipe(uid);await storage.setCleanedAt(uid,new Date().toISOString());
    return {wiped:true,etapa:m.etapa};
  }

  // Adaptador sobre o SDK modular do Firebase (firebase/firestore). `sdk` = {doc,collection,getDoc,getDocs,setDoc,
  // updateDoc,deleteDoc,writeBatch,serverTimestamp}; `firestore` = a instância do banco.
  function sdkAdapter(sdk,firestore){
    const ref=p=>sdk.doc(firestore,...p.split('/'));
    return {
      async get(p){const s=await sdk.getDoc(ref(p));return s.exists()?s.data():null;},
      async list(p){const s=await sdk.getDocs(sdk.collection(firestore,...p.split('/')));return s.docs.map(d=>d.id);},
      set:(p,d)=>sdk.setDoc(ref(p),d),update:(p,d)=>sdk.updateDoc(ref(p),d),delete:p=>sdk.deleteDoc(ref(p)),
      async batch(ops){const b=sdk.writeBatch(firestore);for(const o of ops){if(o.op==='set')b.set(ref(o.path),o.data);else if(o.op==='update')b.update(ref(o.path),o.data);else if(o.op==='delete')b.delete(ref(o.path));}await b.commit();},
      now:()=>sdk.serverTimestamp(),
    };
  }

  return Object.freeze({CONFIRM_WORD,STEPS,LIST_CHILDREN,FIXED_CHILDREN,RUNNING,confirmationOk,financialRecord,blockers,planLocal,residue,
    addTombstone,tombstonesFromMarkers,mergeTombstones,isBlocked,filterIncoming,newJob,runRemote,remoteLeftovers,purgeRevisions,studentCheck,sdkAdapter});
});

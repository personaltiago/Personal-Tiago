// Exclusão definitiva do aluno (pedido do Tiago, 08/12/2026; correções da revisão das 11:19).
// Motor sem tela. Vira o bloco <script id="ap-exclusao-aluno"> do professor.html e do index.html (antes de
// ap-servidor-firebase, que o usa para filtrar a sincronização da conta).
// Quem usa fornece:
//   - `state` (agenda) e `assessments` (records/workspace das avaliações);
//   - `db`: get(path)->dados|null, list(colecao)->[ids], set, update, delete, batch([{op,path,data}]) atômico, now().
//     `restAdapter` monta esse objeto pela API REST do Firestore com o token de login (app e emulador);
//   - `saveJob(job)`: guarda o andamento FORA da chave da agenda (restaurar backup não pode apagá-lo).
// Nada aqui mexe em descanso, cronômetros em andamento, alarmes, sons, notificações, exercícios ou áudios.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else if(!root.APStudentDeletion)root.APStudentDeletion=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const CONFIRM_WORD='EXCLUIR';
  const LIST_CHILDREN=['sessoes','feedback'];
  const FIXED_CHILDREN=['treinos/atual','foto/atual','evolucao/atual','pet/atual'];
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

  // JSON com chaves ordenadas, para comparar conteúdo.
  function stable(v){if(Array.isArray(v))return '['+v.map(stable).join(',')+']';if(isObj(v))return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';return JSON.stringify(v===undefined?null:v);}
  // Visão independente de "tudo o que não é deste aluno" (não reaproveita o planLocal, para conferir o planLocal).
  function othersView(S,A,sid,student){
    S=S||{};const out={};const uid=student&&(student.firebaseUid||student.studentUid)||'';const name=student&&typeof student.name==='string'?student.name.trim():'';
    const PART=['studentId','studentIds','participants','partnerId'];
    const onlyHis=new Set(arr(S.lessons).filter(l=>lessonOnlyOf(l,sid)).map(l=>l.id));
    const hisPlans=new Set(arr(S.workoutPlans).filter(p=>p&&p.studentId===sid).map(p=>p.id));
    const notHis=x=>!(x&&x.studentId===sid);
    for(const k of Object.keys(S)){
      const v=S[k];
      if(k==='students')out[k]=arr(v).filter(x=>!x||x.id!==sid);
      else if(k==='lessons')out[k]=arr(v).filter(l=>!onlyHis.has(l&&l.id)).map(l=>{if(!l||typeof l!=='object')return l;const o={};for(const [kk,vv] of Object.entries(l))if(!PART.includes(kk))o[kk]=vv;o.__participantes=[...lessonStudents(l)].filter(x=>x!==sid).sort();return o;});
      else if(k==='occurrenceStatus'||k==='dismissedMakeups')out[k]=Object.fromEntries(Object.entries(isObj(v)?v:{}).filter(([kk])=>!onlyHis.has(String(kk).split('|')[0])));
      else if(k==='lessonTimers')out[k]=Object.fromEntries(Object.entries(isObj(v)?v:{}).filter(([kk])=>!onlyHis.has(String(kk).split('|')[0])));
      else if(k==='workoutDrafts')out[k]=Object.fromEntries(Object.entries(isObj(v)?v:{}).filter(([kk])=>!hisPlans.has(String(kk).split('|')[0])));
      else if(k==='workoutExerciseNotes')out[k]=Object.fromEntries(Object.entries(isObj(v)?v:{}).filter(([kk])=>{try{return JSON.parse(kk)[0]!==sid}catch(_){return true}}));
      else if(k==='studentFollowupPreferences')out[k]=Object.fromEntries(Object.entries(isObj(v)?v:{}).filter(([kk])=>kk!==sid));
      else if(k==='registrationContactsHidden')out[k]=Object.fromEntries(Object.entries(isObj(v)?v:{}).filter(([kk])=>!(uid&&String(kk).endsWith(':'+uid))));
      else if(['waitlist','workoutPlans','workoutExecutions','watchWorkoutResults'].includes(k))out[k]=Array.isArray(v)?v.filter(notHis):v;
      else if(k==='workoutFeedbackRequests'||k==='workoutFeedbackDeleted')out[k]=Array.isArray(v)?v.filter(notHis):Object.fromEntries(Object.entries(isObj(v)?v:{}).filter(([kk,vv])=>kk!==sid&&notHis(vv)));
      else if(k==='payments')out[k]=arr(v).filter(p=>notHis(p)||financialRecord(p)).map(p=>{if(notHis(p))return p;const o={...p};delete o.studentName;delete o.studentDeleted;delete o.studentDeletedAt;return o;});
      else if(k==='history')out[k]=arr(v).filter(notHis).map(h=>name&&name.length>=3&&h&&typeof h.text==='string'?{...h,text:h.text.split(name).join('Aluno excluído')}:h);
      else out[k]=v;// qualquer outra parte da agenda: idêntica
    }
    out.__avaliacoes=arr(A&&A.clients).filter(c=>!(c&&c.agendaStudentId===sid));
    return out;
  }
  // Verificação obrigatória antes de excluir (decisão do Tiago, 08/12/2026, no lugar de um backup com os dados do aluno):
  // aluno bem identificado, nada em andamento, financeiro de todos preservado, demais alunos sem nenhuma perda.
  function preflight({state,assessments,studentId,nowMs=Date.now()}){
    const problems=[];const st=arr(state&&state.students);const s=st.find(x=>x&&x.id===studentId);
    if(!s)return {ok:false,problems:['Aluno não encontrado nesta agenda.']};
    if(!validStudentId(studentId))problems.push('Identificação interna do aluno inválida.');
    const uid=s.firebaseUid||'';
    if(uid){const same=st.filter(x=>x&&x.id!==studentId&&(x.firebaseUid||'')===uid);if(same.length)problems.push('Outro aluno da agenda ('+same.map(x=>x.name||x.id).join(', ')+') está ligado ao mesmo login. Corrija o vínculo antes de excluir.');}
    problems.push(...blockers(state,studentId,nowMs));
    let r;try{r=planLocal({state,assessments,studentId,force:true,nowMs});}catch(e){problems.push(String(e&&e.message||e));return {ok:false,problems};}
    const fin=x=>arr(x&&x.payments).filter(financialRecord).map(p=>JSON.stringify([p.id,p.studentId,p.amount,p.paidAt||'',p.dueDate||'',!!p.receipt])).sort();
    if(JSON.stringify(fin(state))!==JSON.stringify(fin(r.state)))problems.push('A exclusão mexeria em pagamentos recebidos. Nada foi feito.');
    if(JSON.stringify(state.financeReceiptLedger||null)!==JSON.stringify(r.state.financeReceiptLedger||null))problems.push('A exclusão mexeria nos comprovantes. Nada foi feito.');
    // Conteúdo (não só quantidade): tudo o que não é deste aluno precisa ficar idêntico, registro por registro.
    const a=othersView(state,assessments,studentId,s),b=othersView(r.state,r.assessments,studentId,s);
    for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(stable(a[k])!==stable(b[k]))problems.push('A exclusão mexeria em dados que não são deste aluno ('+k+'). Nada foi feito.');
    if(arr(r.state.students).length!==st.length-1)problems.push('A exclusão não removeria exatamente um aluno. Nada foi feito.');
    return {ok:!problems.length,problems,removed:r.removed,keptPayments:r.keptPayments,warnings:r.warnings};
  }
  // Excluídos: {studentId, firebaseUid, running}. O id interno nunca volta; o login só fica bloqueado enquanto a
  // exclusão roda (depois, um cadastro novo aprovado pelo professor ganha outro id e entra normalmente).
  function addTombstone(list,t){const l=arr(list).filter(x=>x&&x.studentId!==t.studentId);l.push({studentId:t.studentId,firebaseUid:t.firebaseUid||'',deletedAt:t.deletedAt||'',running:t.running===true});return l;}
  // Um marcador guarda TODOS os ids da agenda já excluídos desse login (historicoIds), também entre gerações.
  const markerIds=m=>{const ids=arr(m&&m.historicoIds).filter(x=>typeof x==='string'&&x);if(m&&typeof m.studentId==='string'&&m.studentId&&!ids.includes(m.studentId))ids.push(m.studentId);return ids;};
  function tombstonesFromMarkers(markers){const out=[];for(const m of arr(markers)){if(!m)continue;for(const id of markerIds(m))out.push({studentId:id,firebaseUid:m.uid||'',deletedAt:'',running:RUNNING.includes(m.etapa)&&id===m.studentId});}return out;}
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
  // Registro remoto de TODO id da agenda excluído (com ou sem login no app): é o que impede um backup antigo, num
  // aparelho novo, de trazer de volta até quem só existia na agenda.
  const excludedPath=(teacherUid,studentId)=>'professor/'+teacherUid+'/excluidos/'+studentId;
  const validStudentId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(id);
  async function sha256Hex(text){const c=globalThis.crypto;const b=await c.subtle.digest('SHA-256',new TextEncoder().encode(String(text)));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
  // Aluno sem login no app: grava só o registro do id excluído (com o contador, no mesmo lote).
  async function recordExcluded({db,teacherUid,studentId}){
    if(!validStudentId(studentId))throw Error('Identificação do aluno inválida para o registro remoto.');
    const path=excludedPath(teacherUid,studentId),ctrlPath='professor/'+teacherUid+'/controle/exclusoes';
    for(let attempt=0;;attempt++){
      if(await db.get(path))return true;
      const ctrl=await db.get(ctrlPath);
      try{await db.batch([{op:'set',path,data:{studentId,excluidoEm:db.now()}},ctrl?{op:'update',path:ctrlPath,data:{n:(Number(ctrl.n)||0)+1}}:{op:'set',path:ctrlPath,data:{n:1}}]);return true;}
      catch(e){if(e&&e.status===403&&attempt<2)continue;throw e;}
    }
  }
  function tombstonesFromExcluded(list){return arr(list).filter(x=>x&&validStudentId(x.studentId)).map(x=>({studentId:x.studentId,firebaseUid:'',deletedAt:'',running:false}));}
  const P={marker:uid=>'exclusoes/'+uid,user:uid=>'usuarios/'+uid,sub:(uid,c)=>'usuarios/'+uid+'/'+c};
  function newJob({uid,studentId,now=new Date().toISOString()}){
    if(!uid||!validStudentId(studentId))throw Error('Exclusão sem identificação válida do aluno.');
    return {version:2,uid,studentId,geracao:randomId(),fresh:true,step:'inicio',startedAt:now,updatedAt:now,attempts:0,lastError:'',leftovers:[]};
  }
  class Obsolete extends Error{}
  async function ownMarker(db,job){
    const m=await db.get(P.marker(job.uid));
    if(!m||m.geracao!==job.geracao)throw new Obsolete(m&&m.etapa==='concluida'?'Esta exclusão já foi concluída antes (ou o aluno se cadastrou de novo). Nada foi apagado agora.':'Outra exclusão deste aluno está em andamento.');
    return m;
  }
  // Toda exclusão vai num lote preso à versão do marcador lida: se a geração ou a etapa mudarem entre a leitura e a
  // gravação, o servidor recusa o lote inteiro (nada é apagado por uma operação que não é mais a vigente).
  const mine=job=>m=>!!m&&m.geracao===job.geracao&&m.etapa==='iniciada';
  async function guarded(db,job,paths){
    for(let i=0;i<paths.length;i+=400){
      const ok=await db.guardedDelete(paths.slice(i,i+400),P.marker(job.uid),mine(job));
      if(!ok)throw new Obsolete('A exclusão mudou no servidor (outra geração ou já concluída). Nada mais foi apagado por esta operação.');
    }
  }
  async function deleteChildren(db,job){
    const uid=job.uid;let n=0;
    for(let round=0;round<20;round++){
      const paths=[];for(const c of LIST_CHILDREN)for(const id of await db.list(P.sub(uid,c)))paths.push(P.sub(uid,c)+'/'+id);
      if(round===0)for(const f of FIXED_CHILDREN)paths.push(P.sub(uid,f));
      if(!paths.length)break;await guarded(db,job,paths);n+=paths.length;
    }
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
    // Contador de exclusões ATUAL. As regras só aceitam o ponteiro com exclusoesN igual a ele, e ele só cresce: uma
    // revisão cujo documento principal tem exclusoesN menor (ou não tem) NUNCA pode virar a atual. Por isso apagá-la não
    // concorre com nenhuma sincronização, mesmo entre a leitura do ponteiro e a exclusão.
    const ctrlN=Number((await db.get(base+'/controle/exclusoes')||{}).n)||0;
    // A ponte (1.12.360) grava o documento principal da revisão ANTES das partes: uma sincronização interrompida deixa
    // sempre um documento principal visível aqui. (Listar partes sem o principal exige credencial de administrador:
    // as partes órfãs de versões antigas ficam para o procedimento firebase/admin/limpar-revisoes-orfas.cjs.)
    for(const rev of await db.list(base+'/revisoes')){
      const meta=await db.get(base+'/revisoes/'+rev);if(!meta)continue;
      const parts=Number(meta.partes)||0;let text='';let broken=!parts;
      for(let i=0;i<parts;i++){const p=await db.get(base+'/revisoes/'+rev+'/partes/'+i);if(!p||typeof p.dado!=='string'){broken=true;break;}text+=p.dado;}
      let record=null;if(!broken)try{record=JSON.parse(text)}catch(_){broken=true}
      if(!broken){const left=residue(record.snapshot,studentId,uid);if(left.length)hits.push({rev,parts,left});continue;}
      // Incompleta. Gravada por quem já conhecia todas as exclusões (exclusoesN igual ao contador): a lista filtrou o
      // aluno, não há dado dele e pode virar a atual, então fica. Senão, nunca vira a atual: é lixo e sai.
      if(Number.isInteger(meta.exclusoesN)&&meta.exclusoesN>=ctrlN)continue;
      hits.push({rev,parts,left:['incompleta']});
    }
    return hits;
  }
  // Lê a revisão atual da cópia da conta (para confirmar que a sincronização terminou antes de excluir).
  async function readCurrentSnapshot(db,teacherUid){
    const base='professor/'+teacherUid;const ptr=await db.get(base+'/agenda/atual');if(!ptr||!ptr.revision)return null;
    let t='';for(let i=0;i<(Number(ptr.partes)||0);i++){const p=await db.get(base+'/revisoes/'+ptr.revision+'/partes/'+i);if(!p||typeof p.dado!=='string')return null;t+=p.dado;}
    try{const r=JSON.parse(t);return {revision:ptr.revision,snapshot:r.snapshot};}catch(_){return null;}
  }
  // Agenda deste aparelho e a da conta são IGUAIS em conteúdo (não só nos identificadores): cada registro de cada lista
  // (alunos, aulas, fichas, pagamentos, despesas, execuções, reposições…), cada campo da agenda e as avaliações.
  // local/remote = {agenda,assessments} no formato enviado pela sincronização (sem cronômetros, rascunhos e perfil deste
  // aparelho). Devolve as diferenças encontradas (vazio = iguais).
  const DEVICE_ONLY=['workoutRest','lessonTimers','workoutDrafts','trainerProfile'];
  function agendaDiff(local,remote){
    const out=[];const strip=a=>{const o=Object.assign({},a||{});for(const k of DEVICE_ONLY)delete o[k];return o;};
    const cmp=(label,a,b)=>{
      if(Array.isArray(a)&&Array.isArray(b)&&[...a,...b].every(x=>isObj(x)&&typeof x.id==='string')){
        const ma=new Map(a.map(x=>[x.id,x])),mb=new Map(b.map(x=>[x.id,x]));
        for(const id of new Set([...ma.keys(),...mb.keys()]))
          if(!ma.has(id))out.push(label+' '+id+' só na conta');else if(!mb.has(id))out.push(label+' '+id+' só neste aparelho');
          else if(stable(ma.get(id))!==stable(mb.get(id)))out.push(label+' '+id+' com conteúdo diferente');
        if(!out.length&&stable(a.map(x=>x.id))!==stable(b.map(x=>x.id)))out.push(label+' em outra ordem');
        return;}
      if(stable(a)!==stable(b))out.push(label+' diferente');};
    const la=strip(local&&local.agenda),ra=strip(remote&&remote.agenda);
    for(const k of [...new Set([...Object.keys(la),...Object.keys(ra)])].sort())cmp(k,la[k],ra[k]);
    cmp('avaliações',arr(local&&local.assessments&&local.assessments.clients),arr(remote&&remote.assessments&&remote.assessments.clients));
    return out;
  }
  function sameAgenda(local,remote){return agendaDiff(local,remote).length===0;}
  async function deleteRevision(db,teacherUid,rev,parts){
    const base='professor/'+teacherUid+'/revisoes/'+rev;
    for(let i=0;i<Math.max(parts,0);i++)await db.delete(base+'/partes/'+i);
    for(const id of await db.list(base+'/partes'))await db.delete(base+'/partes/'+id);
    await db.delete(base);
  }
  async function purgeRevisions({db,teacherUid,studentId,uid,pushSync}){
    for(let attempt=0;attempt<3;attempt++){
      const hits=await revisionsWithResidue(db,teacherUid,studentId,uid);if(!hits.length)return [];
      // Só a revisão ATUAL precisa de uma sincronização nova; a anterior (e qualquer solta) pode ser apagada já:
      // a ponte só lê a atual e, ao apagar a anterior depois, aceita que ela não exista mais.
      const ptr=await db.get('professor/'+teacherUid+'/agenda/atual')||{};
      const live=new Set([ptr.revision].filter(Boolean));
      for(const h of hits){if(live.has(h.rev))continue;
        // Relê o ponteiro na hora: nunca apaga a revisão que acabou de virar a atual.
        const now=await db.get('professor/'+teacherUid+'/agenda/atual')||{};if(now.revision===h.rev)continue;
        await deleteRevision(db,teacherUid,h.rev,h.parts);}
      if(hits.some(h=>live.has(h.rev))){if(typeof pushSync!=='function')break;await pushSync();}
    }
    return (await revisionsWithResidue(db,teacherUid,studentId,uid)).map(h=>'professor/'+teacherUid+'/revisoes/'+h.rev+' ('+h.left.join(', ')+')');
  }

  // Executa do passo salvo em diante. Cada passo pode ser repetido (queda de internet, app fechado, dois aparelhos).
  // stopAfterStart: só faz o início (marcador + trava) e para; o app apaga os dados locais e depois continua.
  async function runRemote({db,job,saveJob,teacherUid,pushSync,log=()=>{},stopAfterStart=false}){
    if(!job||!STEPS.includes(job.step)||!job.geracao)throw Error('Andamento da exclusão inválido.');
    if(job.step==='feito'||job.step==='obsoleto')return job;
    const save=async step=>{job.step=step;job.updatedAt=new Date().toISOString();job.lastError='';await saveJob(clone(job));};
    try{
      if(job.step==='inicio'){
        // Até 3 tentativas: se outra exclusão (de outro aluno) subir o contador ao mesmo tempo, o servidor recusa este
        // lote; relê tudo e tenta de novo.
        for(let attempt=0;;attempt++){
          const m=await db.get(P.marker(job.uid));const u=await db.get(P.user(job.uid));
          if(m&&m.geracao===job.geracao){/* lote já gravado antes de o app fechar (ou a resposta se perdeu) */break;}
          // Exclusão já iniciada (este aparelho perdeu o registro, ou outro aparelho começou): continua a MESMA, com a
          // geração do servidor. Enquanto ela roda, as regras não deixam existir cadastro novo com esse login.
          if(m&&m.etapa==='iniciada'){job.geracao=m.geracao;job.studentId=m.studentId;job.adopted=true;break;}
          if(m&&RUNNING.includes(m.etapa))throw new Obsolete('A conta de login deste aluno está sendo apagada pelo administrador.');
          if(m&&!job.fresh)throw new Obsolete('Esta exclusão já foi concluída antes (ou o aluno se cadastrou de novo). Nada foi apagado agora.');
          if(m&&!u){job.geracao=m.geracao;/* já concluída e sem cadastro novo: só confere */break;}
          // Marcador, trava, contador e registro do id excluído no MESMO lote: não existe instante com um sem o outro.
          const ops=[];const ctrlPath='professor/'+teacherUid+'/controle/exclusoes';const ctrl=await db.get(ctrlPath);
          const markerData={uid:job.uid,professorId:teacherUid,studentId:job.studentId,etapa:'iniciada',iniciadaEm:db.now(),geracao:job.geracao,historicoIds:[job.studentId]};
          if(m)ops.push({op:'update',path:P.marker(job.uid),data:{etapa:'iniciada',iniciadaEm:db.now(),studentId:job.studentId,geracao:job.geracao,historicoIds:[...markerIds(m),job.studentId]}});
          else ops.push({op:'set',path:P.marker(job.uid),data:markerData});
          ops.push(ctrl?{op:'update',path:ctrlPath,data:{n:(Number(ctrl.n)||0)+1}}:{op:'set',path:ctrlPath,data:{n:1}});
          if(!await db.get(excludedPath(teacherUid,job.studentId)))ops.push({op:'set',path:excludedPath(teacherUid,job.studentId),data:{studentId:job.studentId,excluidoEm:db.now()}});
          if(u)ops.push({op:'update',path:P.user(job.uid),data:{excluindo:true,ativo:false,exclusaoGeracao:job.geracao}});
          try{await db.batch(ops);break;}
          catch(e){if(e&&e.status===403&&attempt<2){const c2=await db.get(ctrlPath);if((c2&&c2.n)!==(ctrl&&ctrl.n))continue;}throw e;}
        }
        job.fresh=false;await save('filhos');log('inicio');
        if(stopAfterStart)return job;
      }
      if(job.step==='filhos'){const m=await ownMarker(db,job);if(m.etapa==='iniciada'){const n=await deleteChildren(db,job);log('filhos',n);}await save('principal');}
      if(job.step==='principal'){const m=await ownMarker(db,job);if(m.etapa==='iniciada'&&await db.get(P.user(job.uid)))await guarded(db,job,[P.user(job.uid)]);await save('verificar');log('principal');}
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
        // Sinal público mínimo (sem dado pessoal): o aparelho do aluno descobre a exclusão mesmo depois que o login dele
        // for apagado. Documento com o SHA-256 do login como nome; só pode ser lido por quem já sabe o login.
        // A data "em" é a desta exclusão (a cada nova exclusão do mesmo login ela é atualizada): o aparelho só limpa se a
        // exclusão for posterior à última vez em que viu uma sessão válida, então um sinal antigo não apaga um cadastro novo.
        const pub='exclusoesPublicas/'+await sha256Hex(job.uid);
        if((await ownMarker(db,job)).etapa==='iniciada'){if(await db.get(pub))await db.update(pub,{em:db.now()});else await db.set(pub,{em:db.now()});}
        // Conclusão presa à versão do marcador lida (mesma geração, ainda "iniciada").
        for(let attempt=0;attempt<3;attempt++){
          const m=await ownMarker(db,job);if(m.etapa==='concluida')break;
          if(await db.guardedUpdate(P.marker(job.uid),{etapa:'concluida',concluidaEm:db.now()},mine(job)))break;
          if(attempt===2)throw Error('O marcador mudou enquanto a exclusão era concluída. Tente de novo.');
        }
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

  // Adaptador pela API REST do Firestore com o token de login (o SDK embutido no app não tem lote nem exclusão).
  // As regras de segurança valem igual. `base` = .../v1/projects/{projeto}/databases/(default)/documents.
  // O mesmo código roda no app e no emulador dos testes.
  const SERVER_TIME=Object.freeze({__apServerTime:true});
  function encode(v){
    if(v===null||v===undefined)return {nullValue:null};
    if(typeof v==='boolean')return {booleanValue:v};
    if(typeof v==='number')return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
    if(typeof v==='string')return {stringValue:v};
    if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
    if(isObj(v))return {mapValue:{fields:encodeFields(v).fields}};
    throw Error('Valor não suportado.');
  }
  function encodeFields(obj){const fields={},transforms=[];for(const [k,v] of Object.entries(obj||{})){if(v===SERVER_TIME)transforms.push({fieldPath:k,setToServerValue:'REQUEST_TIME'});else fields[k]=encode(v);}return {fields,transforms};}
  function decode(v){
    if(!v||typeof v!=='object')return null;
    if('stringValue' in v)return v.stringValue;if('booleanValue' in v)return v.booleanValue;
    if('integerValue' in v)return Number(v.integerValue);if('doubleValue' in v)return Number(v.doubleValue);
    if('timestampValue' in v)return v.timestampValue;if('nullValue' in v)return null;
    if('arrayValue' in v)return arr(v.arrayValue.values).map(decode);
    if('mapValue' in v)return decodeFields(v.mapValue.fields);
    return null;
  }
  function decodeFields(f){const o={};for(const [k,v] of Object.entries(f||{}))o[k]=decode(v);return o;}
  function restAdapter({base,token,fetch:fetchFn=globalThis.fetch,timeoutMs=20000}){
    if(!/\/v1\/projects\/[^/]+\/databases\/\(default\)\/documents$/.test(base||''))throw Error('Endereço do banco inválido.');
    const name=p=>base.slice(base.indexOf('projects/'))+'/'+p;
    const enc=p=>p.split('/').map(encodeURIComponent).join('/');
    async function call(url,init={}){
      const tk=typeof token==='function'?await token():token;
      const ctl=typeof AbortController==='function'?new AbortController():null;const t=ctl?setTimeout(()=>ctl.abort(),timeoutMs):0;
      let r;try{r=await fetchFn(url,{...init,headers:{'Authorization':'Bearer '+tk,'Content-Type':'application/json'},...(ctl?{signal:ctl.signal}:{})});}
      catch(_){throw Error('Sem conexão com o servidor. Confira a internet e tente de novo.');}finally{if(t)clearTimeout(t);}
      let body=null;try{body=await r.json();}catch(_){}
      if(r.status===404)return {status:404,body};
      if(!r.ok){const e=Error(r.status===403?'Permissão negada pelo servidor.':'O servidor recusou a operação ('+r.status+').');e.status=r.status;e.detail=body&&body.error&&body.error.message||'';throw e;}
      return {status:r.status,body};
    }
    async function batch(ops){
        const writes=ops.map(o=>{
          if(o.op==='delete')return {delete:name(o.path)};
          const {fields,transforms}=encodeFields(o.data);
          const w={update:{name:name(o.path),fields}};
          if(o.op==='update'){w.updateMask={fieldPaths:Object.keys(fields)};w.currentDocument={exists:true};}
          if(transforms.length)w.updateTransforms=transforms;
          return w;
        });
        await call(base.replace(/\/documents$/,'/documents:commit'),{method:'POST',body:JSON.stringify({writes})});
      }
    // Exclusões presas ao documento-guarda (o marcador): lê o marcador e a versão dele; o lote leva um "toque" no marcador
    // com a pré-condição "versão igual à lida". Se o marcador mudar entre a leitura e a gravação (outra geração,
    // concluída), o servidor recusa o lote inteiro e nada é apagado.
    async function guardedDelete(paths,guardPath,check){
      const g=await call(base+'/'+enc(guardPath));
      const guard=g.status===404?null:decodeFields(g.body&&g.body.fields);
      if(!check(guard)||!g.body||!g.body.updateTime)return false;
      const touch={update:{name:name(guardPath),fields:{}},updateMask:{fieldPaths:[]},updateTransforms:[{fieldPath:'tocadoEm',setToServerValue:'REQUEST_TIME'}],currentDocument:{updateTime:g.body.updateTime}};
      try{await call(base.replace(/\/documents$/,'/documents:commit'),{method:'POST',body:JSON.stringify({writes:[touch,...paths.map(p=>({delete:name(p)}))]})});}
      catch(e){if(e.status===400||e.status===409||e.status===412)return false;throw e;}
      return true;
    }
    async function listDocs(p){const out=[];let token2='';
      for(let n=0;n<100;n++){const q='?pageSize=300&mask.fieldPaths=uid';
        const r=await call(base+'/'+enc(p)+q+(token2?'&pageToken='+encodeURIComponent(token2):''));if(r.status===404)break;
        for(const d of arr(r.body&&r.body.documents))out.push({id:d.name.split('/').pop(),updateTime:d.updateTime||''});
        token2=r.body&&r.body.nextPageToken||'';if(!token2)break;}
      return out;}
    // Atualização presa à versão lida do documento: se ele mudar até a gravação, o servidor recusa.
    async function guardedUpdate(path,data,check){
      const g=await call(base+'/'+enc(path));const doc=g.status===404?null:decodeFields(g.body&&g.body.fields);
      if(!check(doc)||!g.body||!g.body.updateTime)return false;
      const {fields,transforms}=encodeFields(data);
      const w={update:{name:name(path),fields},updateMask:{fieldPaths:Object.keys(fields)},currentDocument:{updateTime:g.body.updateTime}};
      if(transforms.length)w.updateTransforms=transforms;
      try{await call(base.replace(/\/documents$/,'/documents:commit'),{method:'POST',body:JSON.stringify({writes:[w]})});}
      catch(e){if(e.status===400||e.status===409||e.status===412)return false;throw e;}
      return true;
    }
    return {
      guardedDelete,
      async get(p){const r=await call(base+'/'+enc(p));return r.status===404?null:decodeFields(r.body&&r.body.fields);},
      async list(p){return (await listDocs(p)).map(d=>d.id);},
      guardedUpdate,
      async delete(p){await call(base+'/'+enc(p),{method:'DELETE'});},
      set:(p,d)=>batch([{op:'set',path:p,data:d}]),
      update:(p,d)=>batch([{op:'update',path:p,data:d}]),
      batch,
      now:()=>SERVER_TIME,
    };
  }

  return Object.freeze({CONFIRM_WORD,STEPS,LIST_CHILDREN,FIXED_CHILDREN,RUNNING,markerIds,confirmationOk,financialRecord,blockers,planLocal,residue,
    preflight,othersView,stable,readCurrentSnapshot,sameAgenda,agendaDiff,recordExcluded,tombstonesFromExcluded,excludedPath,sha256Hex,validStudentId,addTombstone,tombstonesFromMarkers,mergeTombstones,isBlocked,filterIncoming,newJob,runRemote,remoteLeftovers,purgeRevisions,studentCheck,restAdapter,encodeFields,decodeFields});
});

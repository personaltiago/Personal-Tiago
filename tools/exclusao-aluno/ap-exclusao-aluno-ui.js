(function(){
'use strict';
// Exclusão definitiva do aluno, tela do professor (Tiago, 08/12/2026). Substitui o antigo "Excluir aluno", que só
// apagava este aparelho. Arquivar continua igual e separado. Usa o motor do bloco ap-exclusao-aluno.
// Ordem: 1) trava no Firebase (marcador + cadastro, no mesmo lote) → 2) apaga neste aparelho → 3) apaga no Firebase,
// filhos antes do cadastro → 4) confere o Firebase e a cópia da conta → 5) só então "concluída".
// Se a internet cair ou o app fechar, o andamento fica guardado e continua sozinho depois.
if(window.__AP_EXCLUSAO_UI)return;window.__AP_EXCLUSAO_UI=true;
const D=window.APStudentDeletion;if(!D)return;
const KEY='agendaPersonalExclusoes_v1',EVAL_DB='tiago-lima-avaliacoes-v1';
const BASE='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const ID='studentDeleteDialog';
let busy=false,markersAt=0,remoteMarkers=[],rawMarkers=[];

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function load(){try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return {tombstones:Array.isArray(v.tombstones)?v.tombstones:[],jobs:v.jobs&&typeof v.jobs==='object'&&!Array.isArray(v.jobs)?v.jobs:{},orphanDocs:Array.isArray(v.orphanDocs)?v.orphanDocs:[]}}catch(_){return {tombstones:[],jobs:{},orphanDocs:[]}}}
function store(v){localStorage.setItem(KEY,JSON.stringify(v));}
function accounts(){try{return window.parent.APaccounts||window.APaccounts||null}catch(_){return window.APaccounts||null}}
function teacherUid(){try{return accounts()?.teacherUid?.()||''}catch(_){return ''}}
async function rest(){
  const a=accounts();if(!a?.registrationSdk)throw Error('Entre na conta do professor para excluir.');
  const sdk=await a.registrationSdk();const user=sdk?.auth?.currentUser;if(!user)throw Error('Entre na conta do professor para excluir.');
  return D.restAdapter({base:BASE,token:()=>user.getIdToken(false)});
}
// Avaliações: o mesmo armazenamento que a tela de avaliações usa (IndexedDB, e a cópia antiga no localStorage).
function evalDb(){return new Promise((resolve,reject)=>{if(!('indexedDB' in window))return resolve(null);const r=indexedDB.open(EVAL_DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('records'))r.result.createObjectStore('records')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('Avaliações indisponíveis.'))})}
async function readAssessments(){
  const db=await evalDb();let v=null;
  if(db){v=await new Promise((resolve,reject)=>{const q=db.transaction('records','readonly').objectStore('records').get('workspace');q.onsuccess=()=>resolve(q.result||null);q.onerror=()=>reject(q.error)});db.close();}
  if(!v){try{v=JSON.parse(localStorage.getItem(EVAL_DB)||'null')}catch(_){v=null}}
  return v&&Array.isArray(v.clients)?v:{clients:[]};
}
async function writeAssessments(v){
  const db=await evalDb();
  if(db){await new Promise((resolve,reject)=>{const t=db.transaction('records','readwrite');t.objectStore('records').put(v,'workspace');t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error||Error('Não foi possível salvar as avaliações.'))});db.close();}
  if(localStorage.getItem(EVAL_DB)!==null)localStorage.setItem(EVAL_DB,JSON.stringify(v));
}
// Documentos de treino (PDF de origem das fichas) no aparelho: apaga, confere que sumiu e devolve os que falharam.
function docsDb(){return new Promise((resolve,reject)=>{if(!('indexedDB' in window))return resolve(null);const r=indexedDB.open('agendaPersonalWorkoutDocs_v1',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('documents'))r.result.createObjectStore('documents',{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('Documentos indisponíveis.'))})}
async function deleteDocs(ids){
  if(!ids||!ids.length)return [];let db;try{db=await docsDb();}catch(_){return ids.slice();}if(!db)return [];
  const left=[];
  try{for(const id of ids){
    try{await new Promise((resolve,reject)=>{const t=db.transaction('documents','readwrite');t.objectStore('documents').delete(id);t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error)});
      const still=await new Promise((resolve,reject)=>{const q=db.transaction('documents','readonly').objectStore('documents').get(id);q.onsuccess=()=>resolve(q.result!==undefined);q.onerror=()=>reject(q.error)});
      if(still)left.push(id);}catch(_){left.push(id);}
  }}finally{db.close();}
  return left;
}
function replaceState(next){for(const k of Object.keys(state))delete state[k];Object.assign(state,next);}
// Aplica a exclusão (ou o filtro) neste aparelho. Devolve false se o app estiver restaurando um backup.
async function applyLocal(fn){
  if(globalThis.APBackupRestoring===true)return false;
  const assessments=await readAssessments();
  const r=fn(JSON.parse(JSON.stringify(state)),assessments);if(!r)return true;
  replaceState(r.state);
  if(save()===false)throw Error('Não foi possível salvar neste aparelho.');
  await writeAssessments(r.assessments);
  return r;
}
// Garante que nada excluído volte (backup restaurado, cópia antiga, outro aparelho). Só grava se achar algo.
async function enforce(){
  if(busy)return;
  const v=load();let list=v.tombstones;
  if(navigator.onLine&&teacherUid()&&Date.now()-markersAt>300000){
    try{const db=await rest();const ids=await db.list('exclusoes');const out=[];for(const uid of ids){const m=await db.get('exclusoes/'+uid);if(m)out.push({...m,uid});}
      const sem=(await db.list('professor/'+teacherUid()+'/excluidos')).map(studentId=>({studentId}));
      rawMarkers=out;remoteMarkers=D.mergeTombstones(D.tombstonesFromMarkers(out),D.tombstonesFromExcluded(sem));markersAt=Date.now();}catch(_){}
  }
  list=D.mergeTombstones(list,remoteMarkers);if(!list.length)return;
  let docs=[];
  try{await applyLocal((s,a)=>{const r=D.filterIncoming({state:s,assessments:a,tombstones:list});
    if(!r.dropped.length&&JSON.stringify(r.assessments)===JSON.stringify(a))return null;
    for(const st of s.students||[])if(st&&r.dropped.includes(st.id))for(const d of st.trainingDocuments||[])if(d&&d.id)docs.push(d.id);
    return r;});}catch(_){docs=[];}
  // Documentos de treino de quem voltou por backup antigo: apagados e conferidos; os que falharem ficam para depois.
  const pend=load().orphanDocs;const todo=[...new Set([...pend,...docs])];
  if(todo.length){const left=await deleteDocs(todo);const w=load();w.orphanDocs=left;store(w);}
}

const ICON_DEL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
const ICON_OK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>';
function ensureDialog(){
  let d=document.getElementById(ID);if(d)return d;
  const css=document.createElement('style');css.id='ap-exclusao-aluno-css';
  css.textContent='#'+ID+' .apx-list{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:8px}#'+ID+' .apx-list li{display:flex;gap:10px;align-items:flex-start}#'+ID+' .apx-list svg{width:18px;height:18px;flex:0 0 18px;margin-top:2px}#'+ID+' .apx-del{color:#ff9eb0}#'+ID+' .apx-keep{color:#7fe0a8}#'+ID+' .apx-title{font-weight:700;margin:14px 0 4px}#'+ID+' .apx-warn{border:1px solid #5a4520;background:#21190d;color:#f2c76b;border-radius:14px;padding:12px 14px;margin:14px 0}#'+ID+' .apx-status{margin:10px 0 0}#'+ID+' .apx-status:empty{display:none}#'+ID+' .apx-status+.actions{margin-top:14px}#'+ID+' .apx-name{margin:0}#'+ID+'.apx-done [data-apx-confirm],#'+ID+'.apx-done [data-apx-go]{display:none}#'+ID+' .apx-status.error{color:#ff9eb0}#'+ID+' .apx-status.done{color:#7fe0a8}#'+ID+' .apx-sub{opacity:.75;margin:2px 0 0}';
  document.head.appendChild(css);
  d=document.createElement('div');d.id=ID;d.className='dialog';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby',ID+'Title');
  d.innerHTML='<div class="sheet"><div class="sheet-head"><h3 id="'+ID+'Title">Excluir aluno definitivamente</h3><button class="close" type="button" data-apx-close aria-label="Fechar">×</button></div>'
    +'<div class="apx-body"><p class="apx-name"><strong data-apx-name></strong></p><p class="apx-sub" data-apx-state></p>'
    +'<p class="apx-title apx-del">Os seguintes dados serão excluídos:</p><ul class="apx-list">'
    +['Cadastro e dados pessoais','Treinos e histórico de execução','Avaliações físicas e fotografias','Feedbacks, agenda e reposições'].map(t=>'<li><span class="apx-del">'+ICON_DEL+'</span><span>'+t+'</span></li>').join('')+'</ul>'
    +'<p class="apx-title apx-keep">Dados preservados:</p><ul class="apx-list"><li><span class="apx-keep">'+ICON_OK+'</span><span>Pagamentos recebidos e comprovantes (registros financeiros)</span></li></ul>'
    +'<p class="apx-warn">Esta operação é definitiva. Para apenas interromper o atendimento, use Arquivar aluno.</p>'
    +'<p class="apx-sub" data-apx-extra hidden></p>'
    +'<label class="field full" data-apx-confirm><span>Digite EXCLUIR para confirmar.</span><input data-apx-input autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="EXCLUIR"></label>'
    +'<p class="apx-status" data-apx-status role="status" aria-live="polite"></p>'
    +'<div class="actions"><button class="btn ghost" type="button" data-apx-close data-apx-cancel>CANCELAR</button><button class="btn soft-danger" type="button" data-apx-go disabled>EXCLUIR DEFINITIVAMENTE</button></div></div></div>';
  document.body.appendChild(d);
  d.querySelectorAll('[data-apx-close]').forEach(b=>b.addEventListener('click',()=>{if(!busy)closeDialog(ID)}));
  const input=d.querySelector('[data-apx-input]'),go=d.querySelector('[data-apx-go]');
  input.addEventListener('input',()=>{go.disabled=busy||!D.confirmationOk(input.value)});
  go.addEventListener('click',()=>{const sid=d.dataset.studentId;if(sid&&D.confirmationOk(input.value))run(sid)});
  return d;
}
function status(text,kind=''){const el=document.getElementById(ID)?.querySelector('[data-apx-status]');if(el){el.textContent=text;el.className='apx-status'+(kind?' '+kind:'');}}

function openDelete(sid){
  // Uma exclusão por vez: a janela continua mostrando a que está em andamento.
  if(busy){try{toast('Outra exclusão está em andamento neste aparelho. Aguarde ela terminar.')}catch(_){}return;}
  const s=state.students.find(x=>x.id===sid);if(!s)return;
  const d=ensureDialog();d.dataset.studentId=sid;
  d.querySelector('[data-apx-name]').textContent=s.name||'Aluno';
  d.querySelector('[data-apx-state]').textContent=s.archived===true?'Aluno arquivado':s.firebaseUid?'Cadastro no aplicativo':'Só nesta agenda';
  const input=d.querySelector('[data-apx-input]');input.value='';d.querySelector('[data-apx-go]').disabled=true;status('');
  d.classList.remove('apx-done');d.querySelector('[data-apx-cancel]').textContent='CANCELAR';
  const pend=load().jobs[sid];
  const extra=d.querySelector('[data-apx-extra]');
  if(pend){extra.hidden=false;extra.textContent='Há uma exclusão deste aluno ainda não concluída. Confirme para continuar de onde parou.';}
  else{const b=D.blockers(state,sid);extra.hidden=!b.length;extra.textContent=b[0]||'';}
  openDialog(ID);setTimeout(()=>{try{input.focus()}catch(_){}},50);
}

async function finish(sid,entry){
  const v=load();delete v.jobs[sid];
  v.tombstones=D.addTombstone(v.tombstones,{studentId:sid,firebaseUid:entry.uid||'',deletedAt:entry.startedAt,running:false});store(v);
}
async function continueJob(sid,entry,{interactive=false}={}){
  const pushSync=async()=>{if(window.APTeacherSync?.sync)await window.APTeacherSync.sync();};
  const tuid=teacherUid();
  if(!tuid)throw Error('Entre na conta do professor para terminar a exclusão.');
  const db=await rest();
  const save=j=>{const v=load();if(v.jobs[sid]){v.jobs[sid].job=j;store(v);}};
  if(entry.job){
    if(interactive)status('Apagando no servidor e conferindo…');
    const j=await D.runRemote({db,job:entry.job,saveJob:save,teacherUid:tuid,pushSync});
    if(j.step==='obsoleto')throw Error(j.lastError||'Outra exclusão deste aluno está em andamento.');
  }else{
    if(interactive)status('Conferindo a cópia da conta…');
    const left=await D.purgeRevisions({db,teacherUid:tuid,studentId:sid,uid:'',pushSync});
    if(left.length)throw Error('A cópia da conta ainda tem dados do aluno. Sincronize e tente de novo.');
  }
  await finish(sid,entry);
}

// Uma exclusão já confirmada (EXCLUIR) segue até o fim, do ponto onde parou. Sem o início no servidor nada é apagado.
async function process(sid,interactive){
  let v=load();const entry=v.jobs[sid];if(!entry)return;
  const say=(t,k)=>{if(interactive)status(t,k)};
  const persist=()=>{v=load();v.jobs[sid]=entry;store(v);};
  const tuid=teacherUid();
  // 1) Trava no servidor antes de apagar qualquer coisa aqui.
  if(entry.job&&entry.job.step==='inicio'){
    if(!tuid)throw Error('Entre na conta do professor: este aluno tem cadastro no aplicativo. Nada foi apagado.');
    say('Bloqueando o acesso do aluno…');
    try{const db=await rest();entry.job=await D.runRemote({db,job:entry.job,saveJob:j=>{entry.job=j;persist()},teacherUid:tuid,stopAfterStart:true});}
    catch(e){
      // Recusa do servidor (há resposta): nada foi gravado. Sem resposta: o servidor PODE ter gravado; a pendência fica
      // e o app confere no servidor quando houver internet (a geração gravada é a desta pendência).
      const err=Error(e?.status?'Nada foi apagado. '+(e.status===403?'O servidor ainda não aceita a exclusão (regras não publicadas).':(e.message||'')):'Não deu para confirmar com o servidor. Nada foi apagado neste aparelho; o app confere e continua quando houver internet.');
      err.status=e?.status||0;throw err;}
    if(entry.job.step==='obsoleto'){v=load();delete v.jobs[sid];store(v);throw Error(entry.job.lastError+' Nada foi apagado agora.');}
    persist();
  }
  // 1b) Aluno sem login no app: registro remoto do id excluído antes de apagar (aparelho novo + backup antigo).
  if(!entry.job&&tuid&&!entry.recorded){
    say('Registrando a exclusão no servidor…');
    try{await D.recordExcluded({db:await rest(),teacherUid:tuid,studentId:sid});}
    catch(e){const err=Error((e?.status?'Nada foi apagado. ':'Não deu para confirmar com o servidor. Nada foi apagado neste aparelho. ')+(e?.status===403?'O servidor ainda não aceita a exclusão (regras não publicadas).':''));err.status=e?.status||0;throw err;}
    entry.recorded=true;persist();
  }
  // 2) Este aparelho (agenda, avaliações, documentos de treino). A lista dos documentos é salva ANTES de apagar o cadastro.
  if(!entry.local){
    say('Apagando neste aparelho…');
    const r=await applyLocal((st,as)=>{const x=D.planLocal({state:st,assessments:as,studentId:sid,firebaseUid:entry.uid,force:true});
      entry.pendingDocs=[...new Set([...(entry.pendingDocs||[]),...x.trainingDocuments])];persist();return x;});
    if(r===false)throw Error('Há uma restauração de backup em andamento. Tente de novo depois.');
    entry.local=true;entry.warnings=r&&r.warnings||[];persist();
    v=load();v.tombstones=D.addTombstone(v.tombstones,{studentId:sid,firebaseUid:entry.uid,deletedAt:entry.startedAt,running:true});store(v);
    try{closeDialog('studentDialog');closeDialog('studentProfileDialog');}catch(_){}
    try{editingStudentId='';}catch(_){}
  }
  // Documentos de treino deste aparelho: só segue quando todos foram apagados e conferidos.
  if(entry.pendingDocs&&entry.pendingDocs.length){entry.pendingDocs=await deleteDocs(entry.pendingDocs);persist();
    if(entry.pendingDocs.length)throw Error('Não foi possível apagar '+entry.pendingDocs.length+' documento(s) de treino neste aparelho.');}
  // 3–5) Servidor, conferência, cópia da conta. Sem conta de professor, só existia este aparelho.
  if(!tuid){if(entry.job)throw Error('Entre na conta do professor para terminar a exclusão.');await finish(sid,entry);say('Aluno excluído deste aparelho. Sem a conta de professor, a proteção contra backup antigo vale só neste aparelho.','done');if(interactive)done();return;}
  await continueJob(sid,entry,{interactive});
  const w=(entry.warnings||[])[0];
  say('Exclusão concluída e conferida.'+(entry.uid?' A conta de login é apagada depois, pelo procedimento do administrador.':'')+(w?' '+w:''),'done');
  if(interactive){toast('Aluno excluído definitivamente.');done();}
}
function done(){const d=document.getElementById(ID);if(!d)return;d.classList.add('apx-done');d.querySelector('[data-apx-cancel]').textContent='FECHAR';}
async function run(sid){
  if(busy){status('Outra exclusão está em andamento neste aparelho. Aguarde ela terminar.','error');return;}busy=true;const d=document.getElementById(ID);const go=d?.querySelector('[data-apx-go]');if(go)go.disabled=true;
  let created=false;
  try{
    const v=load();
    if(!v.jobs[sid]){
      const s=state.students.find(x=>x.id===sid);if(!s)throw Error('Aluno não encontrado.');
      const uid=typeof s.firebaseUid==='string'?s.firebaseUid:'';
      const b=D.blockers(state,sid);if(b.length)throw Error(b[0]);
      if(uid&&!teacherUid())throw Error('Entre na conta do professor: este aluno tem cadastro no aplicativo.');
      if(teacherUid()&&!navigator.onLine)throw Error('Sem internet. Nada foi apagado. Conecte-se e tente de novo.');
      await verify(sid,uid);
      v.jobs[sid]={uid,startedAt:new Date().toISOString(),job:uid?D.newJob({uid,studentId:sid}):null,local:false};store(v);created=true;
    }
    await process(sid,true);
  }catch(e){
    // Pedido novo cujo início no servidor falhou: nada foi apagado, não fica pendência.
    // Só some a pendência quando o SERVIDOR recusou o início (nada foi gravado). Na dúvida, ela fica.
    const entry=load().jobs[sid];
    if(created&&entry&&!entry.local&&(!entry.job||entry.job.step==='inicio')&&e?.status){const v=load();delete v.jobs[sid];store(v);}
    const pending=!!load().jobs[sid];
    status((e?.message||'Não foi possível excluir agora.')+(pending?' A exclusão continua sozinha quando houver internet.':''),'error');
  }finally{busy=false;try{renderAll()}catch(_){}}
}
// Verificação obrigatória antes de excluir (no lugar de um backup com os dados do aluno, decisão do Tiago 08/12/2026):
// agenda sincronizada e sem conflitos, aluno bem identificado (login deste professor, sem outro aluno no mesmo login),
// financeiro de todos e dados dos demais alunos sem nenhuma perda. Qualquer falha: nada é apagado.
async function verify(sid,uid){
  status('Verificando antes de excluir…');
  const assessments=await readAssessments();
  const pf=D.preflight({state:JSON.parse(JSON.stringify(state)),assessments,studentId:sid});
  if(!pf.ok)throw Error(pf.problems.join(' '));
  const tuid=teacherUid();
  if(tuid){
    const sync=window.APTeacherSync;
    try{if(sync?.sync)await sync.sync();}catch(e){throw Error('A agenda não sincronizou ('+(e?.message||'erro')+'). Sincronize antes de excluir. Nada foi apagado.');}
    const st=sync?.status?.();if(!st||st.busy||Number(st.conflicts)>0)throw Error('A sincronização da agenda está pendente ou com conflitos. Resolva antes de excluir. Nada foi apagado.');
    // Confirma no servidor: a revisão atual da conta é a que este aparelho conhece e o CONTEÚDO é igual ao deste aparelho,
    // registro por registro (alunos, aulas, fichas, pagamentos, despesas, execuções… e as avaliações). Monta a cópia
    // local com o mesmo modelo que a sincronização usa para enviar (sem cronômetros e rascunhos deste aparelho).
    let remote=null;try{remote=await D.readCurrentSnapshot(await rest(),tuid);}catch(_){remote=null;}
    if(!remote||(st.revision&&st.revision!==remote.revision))
      throw Error('A agenda deste aparelho e a da conta ainda não estão iguais. Sincronize e tente de novo. Nada foi apagado.');
    const M=window.APTeacherSyncModel;let local;
    try{local=M&&M.snapshot?M.snapshot(JSON.parse(JSON.stringify(state)),JSON.parse(JSON.stringify(assessments))):{agenda:state,assessments};}
    catch(e){throw Error('Não deu para conferir a agenda deste aparelho ('+(e?.message||'erro')+'). Nada foi apagado.');}
    const diff=D.agendaDiff(local,remote.snapshot);
    if(diff.length)throw Error('A agenda deste aparelho e a da conta ainda não estão iguais ('+diff.slice(0,3).join('; ')+(diff.length>3?'; …':'')+'). Sincronize e tente de novo. Nada foi apagado.');
    if(uid){let u;try{u=await (await rest()).get('usuarios/'+uid);}catch(e){throw Error((e?.status===403?'O login deste aluno não pertence a esta agenda.':'Não deu para conferir o login do aluno.')+' Nada foi apagado.');}
      if(u&&(u.perfil!=='aluno'||u.professorId!==tuid))throw Error('O login deste aluno não pertence a esta agenda. Nada foi apagado.');}
  }
  status('Verificação concluída: financeiro e demais alunos preservados.');
}
// Retoma exclusões que ficaram pela metade (internet caiu, app fechado, outro aparelho travou antes).
async function resume(){
  if(busy||!navigator.onLine||!teacherUid())return;
  // Exclusões iniciadas no servidor sem registro neste aparelho (aparelho trocado, armazenamento apagado, resposta
  // perdida): o professor já confirmou; continua a mesma, com a geração do servidor.
  {const v=load();let changed=false;
   for(const m of rawMarkers)if(m&&m.etapa==='iniciada'&&m.studentId&&!v.jobs[m.studentId]&&!Object.values(v.jobs).some(e=>e?.uid===m.uid)){
     v.jobs[m.studentId]={uid:m.uid,startedAt:new Date().toISOString(),local:false,adopted:true,job:{...D.newJob({uid:m.uid,studentId:m.studentId}),geracao:m.geracao,fresh:false}};changed=true;}
   if(changed)store(v);}
  for(const sid of Object.keys(load().jobs)){busy=true;try{await process(sid,false);}catch(_){}finally{busy=false;}}
}

// Aviso de 30 dias de atraso (Tiago, 08/12/2026): só avisa no cartão do Financeiro. Nada é excluído sozinho.
function decorateFinance(){
  const list=document.getElementById('financeList');if(!list)return;
  for(const card of list.querySelectorAll('.finance-card.overdue[data-student-id]')){
    if(card.querySelector('.apx-30'))continue;const s=state.students.find(x=>x.id===card.dataset.studentId);if(!s||s.archived===true)continue;
    let f;try{f=financeStatus(s)}catch(_){continue}if(!(f&&f.kind==='overdue'&&Number(f.days)<=-30))continue;
    const n=document.createElement('small');n.className='finance-manual-note apx-30';
    n.textContent='Em atraso há '+Math.abs(f.days)+' dias. A decisão é sua; nada é excluído sozinho.';
    const head=card.querySelector('.finance-head');if(head&&head.nextSibling)card.insertBefore(n,head.nextSibling);else card.appendChild(n);
  }
}
if(typeof window.renderFinance==='function'){const orig=window.renderFinance;window.renderFinance=function(){const r=orig.apply(this,arguments);try{decorateFinance()}catch(_){}return r};}
window.deleteStudent=openDelete;
window.APStudentDeletionUI=Object.freeze({open:openDelete,resume,enforce,tick,decorateFinance,pending:()=>Object.keys(load().jobs)});
const later=f=>setTimeout(()=>{f().catch?.(()=>{})},0);
try{decorateFinance()}catch(_){}
// Primeiro a lista (inclui os marcadores do servidor), depois as retomadas.
async function tick(){await enforce();await resume();}
addEventListener('online',()=>later(tick));
addEventListener('ap-backup-ready',()=>later(tick));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)later(tick)});
setTimeout(()=>later(tick),4000);
setInterval(()=>{if(!document.hidden)later(tick)},120000);
})();

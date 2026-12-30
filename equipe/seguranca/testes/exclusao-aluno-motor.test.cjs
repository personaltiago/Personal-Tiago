'use strict';
// Motor da exclusão definitiva (tools/exclusao-aluno/exclusao-aluno.js) com um Firestore em memória. Só dados fictícios.
// O mesmo motor roda contra as regras REAIS no emulador em firebase/security/test/exclusao-motor-real.test.cjs.
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const E=require(path.resolve(__dirname,'../../../tools/exclusao-aluno/exclusao-aluno.js'));
const T='professor-ficticio';

class FakeDb{
  constructor(){this.docs=new Map();this.ops=0;this.failAt=Infinity;this.clock=0;}
  tick(){this.ops++;if(this.ops>=this.failAt){this.failAt=Infinity;throw Error('sem internet (simulado)');}}
  now(){return new Date(Date.UTC(2026,11,8,12,0,this.clock++)).toISOString();}
  raw(p){return this.docs.has(p)?JSON.parse(JSON.stringify(this.docs.get(p))):null;}
  stage(uid){return (this.docs.get('exclusoes/'+uid)||{}).etapa||'';}
  async get(p){this.tick();return this.raw(p);}
  async list(col,opts={}){this.tick();const out=new Set();for(const k of this.docs.keys()){if(!k.startsWith(col+'/'))continue;const rest=k.slice(col.length+1);
    if(!rest.includes('/'))out.add(rest);else if(opts.showMissing)out.add(rest.split('/')[0]);}return [...out];}
  async listMeta(col){const ids=await this.list(col);return ids.map(id=>({id,updateTime:(this.times&&this.times[col+'/'+id])||new Date().toISOString()}));}
  async guardedUpdate(path,data,check){this.tick();if(!check(this.raw(path)))return false;const o=this.ops;const f=this.failAt;this.failAt=Infinity;try{await this.update(path,data);}finally{this.ops=o;this.failAt=f;}return true;}
  async set(p,d){return this.batch([{op:'set',path:p,data:d}]);}
  async update(p,d){return this.batch([{op:'update',path:p,data:d}]);}
  async delete(p){this.tick();const parts=p.split('/');
    if(parts[0]==='usuarios'){const uid=parts[1];
      if(this.stage(uid)!=='iniciada')throw Error('negado: exclusão não iniciada');
      if(parts.length===2){const u=this.docs.get(p);if(u&&(u.excluindo!==true||u.exclusaoGeracao!==this.docs.get('exclusoes/'+uid).geracao))throw Error('negado: trava de outra geração');}}
    this.docs.delete(p);}
  async batch(ops){this.tick();const next=new Map(this.docs);
    for(const o of ops){const cur=next.get(o.path);
      if(o.op==='set'){if(o.path.startsWith('exclusoes/')&&cur)throw Error('negado: marcador já existe');next.set(o.path,{...o.data});}
      else{if(!cur)throw Error('não encontrado');next.set(o.path,{...cur,...o.data});}}
    // Mesmas exigências das regras: marcador iniciada ⇔ cadastro travado com a mesma geração, no mesmo lote.
    for(const o of ops){const parts=o.path.split('/');const uid=parts[1];
      if(parts[0]==='exclusoes'&&next.get(o.path).etapa==='iniciada'&&o.data.geracao){const u=next.get('usuarios/'+uid);if(u&&(u.excluindo!==true||u.exclusaoGeracao!==o.data.geracao))throw Error('negado: marcador sem trava');}
      if(parts[0]==='usuarios'&&parts.length===2&&'excluindo' in o.data){const m=next.get('exclusoes/'+uid);if(!m||m.etapa!=='iniciada'||m.geracao!==o.data.exclusaoGeracao)throw Error('negado: trava sem marcador');if(this.docs.get(o.path).excluindo===true)throw Error('negado: já travado');}
      if(parts[0]==='exclusoes'&&o.data.etapa==='concluida'&&next.has('usuarios/'+uid))throw Error('negado: principal existe');}
    this.docs=next;}
  // Transação: lê o marcador e só apaga se ele for o esperado (tudo ou nada).
  async guardedDelete(paths,guardPath,check){this.tick();if(!check(this.raw(guardPath)))return false;
    const saved=this.failAt;this.failAt=Infinity;const snap=new Map(this.docs);
    try{for(const p of paths){const o=this.ops;await this.delete(p);this.ops=o;}}catch(e){this.docs=snap;throw e;}finally{this.failAt=saved;}
    return true;}
  studentWrite(uid,p,d){const u=this.docs.get('usuarios/'+uid);if(!u||u.ativo!==true||u.excluindo===true)throw Error('negado');this.docs.set(p,d);}
}
function seedStudent(db,uid){
  db.docs.set('usuarios/'+uid,{perfil:'aluno',ativo:true,professorId:T,nome:'Fictício '+uid});
  for(const p of ['treinos/atual','foto/atual','evolucao/atual','pet/atual','sessoes/s1','sessoes/s2','feedback/f1'])db.docs.set('usuarios/'+uid+'/'+p,{uid});
}
function setRevision(db,rev,snapshot){
  const text=JSON.stringify({revision:rev,updatedAt:'x',snapshot});
  db.docs.set('professor/'+T+'/revisoes/'+rev,{partes:1});db.docs.set('professor/'+T+'/revisoes/'+rev+'/partes/0',{dado:text});
}
function seedRevisions(db,snapA,snapB){setRevision(db,'r1',snapA);setRevision(db,'r2',snapB);db.docs.set('professor/'+T+'/agenda/atual',{revision:'r2',anterior:'r1',partes:1});}
const emptySnap=()=>({agenda:{students:[],payments:[]},assessments:{clients:[]}});
const baseState=()=>({
  students:[{id:'s1',name:'Ana Fictícia Souza',firebaseUid:'uid-1',trainingDocuments:[{id:'doc1'}]},{id:'s2',name:'Bruno Fictício',firebaseUid:'uid-2'}],
  lessons:[{id:'l1',studentId:'s1'},{id:'l2',studentId:'s2'},{id:'l3',studentId:'s1',studentIds:['s1','s2']}],
  occurrenceStatus:{'l1|2026-12-01':'reposicao','l2|2026-12-01':'realizada'},dismissedMakeups:{'l1|2026-12-02':true},
  lessonTimers:{'l1|2026-11-30':{endAt:1},'l2|2026-12-08':{endAt:9e15}},
  workoutRest:{studentId:'s2',endAt:9e15,native:true},
  waitlist:[{studentId:'s1'},{studentId:'s2'}],
  workoutPlans:[{id:'p1',studentId:'s1'},{id:'p2',studentId:'s2'}],workoutDrafts:{'p1|d':{},'p2|d':{}},
  workoutExecutions:[{studentId:'s1'},{studentId:'s2'}],
  workoutExerciseNotes:{[JSON.stringify(['s1','p1','d','e'])]:{text:'x'},[JSON.stringify(['s2','p2','d','e'])]:{text:'y'}},
  workoutFeedbackRequests:[{studentId:'s1'},{studentId:'s2'}],watchWorkoutResults:[{studentId:'s1'}],
  studentFollowupPreferences:{s1:{},s2:{}},registrationContactsHidden:{[T+':uid-1']:true,[T+':uid-2']:true},
  payments:[{id:'a',studentId:'s1',paidAt:'2026-11-05'},{id:'b',studentId:'s1',receipt:{hash:'h'}},{id:'c',studentId:'s1'},{id:'d',studentId:'s2'}],
  financeReceiptLedger:[{hash:'h'}],history:[{text:'Ana Fictícia Souza · 01/12 · Realizada'},{studentId:'s1',text:'x'},{text:'Bruno Fictício · ok'}],
  exerciseCatalog:[{id:'agachamento'}],exerciseFavorites:['agachamento'],
});
const baseAssessments=()=>({clients:[{id:'c1',agendaStudentId:'s1',name:'Ana Fictícia Souza',photos:['data:...']},{id:'c2',agendaStudentId:'s2',name:'Bruno Fictício'},{id:'c3',name:'Ana Fictícia Souza'}]});
async function runUntilDone(db,job,opts={}){let stored=job;const saveJob=j=>{stored=j};
  for(let i=0;i<8&&!['feito','obsoleto'].includes(stored.step);i++){try{await E.runRemote({db,job:JSON.parse(JSON.stringify(stored)),saveJob,teacherUid:T,...opts});}catch(e){if(!/sem internet/.test(e.message))throw e;}}
  return stored;}

test('confirmação exige a palavra EXCLUIR',()=>{
  assert.equal(E.confirmationOk('EXCLUIR'),true);assert.equal(E.confirmationOk(' EXCLUIR '),true);
  for(const t of ['excluir','EXCLUI','',null,'EXCLUIR!'])assert.equal(E.confirmationOk(t),false);
});

test('local: apaga só o que é do aluno; mantém financeiro pago, compartilhados e o outro aluno',()=>{
  const st=baseState(),as=baseAssessments(),before=JSON.stringify(st);
  const r=E.planLocal({state:st,assessments:as,studentId:'s1',now:'2026-12-08T12:00:00.000Z'});
  assert.equal(JSON.stringify(st),before,'não altera o estado original');
  const s=r.state;
  assert.deepEqual(s.students.map(x=>x.id),['s2']);
  assert.deepEqual(s.lessons.map(l=>l.id),['l2','l3']);
  assert.equal(s.lessons[1].studentId,'s2');assert.deepEqual(s.lessons[1].studentIds,['s2']);
  assert.deepEqual(Object.keys(s.occurrenceStatus),['l2|2026-12-01']);assert.deepEqual(s.dismissedMakeups,{});
  assert.deepEqual(Object.keys(s.lessonTimers),['l2|2026-12-08']);
  assert.deepEqual(s.workoutRest,st.workoutRest,'descanso de outro aluno intocado');
  assert.deepEqual(s.waitlist,[{studentId:'s2'}]);
  assert.deepEqual(s.workoutPlans.map(p=>p.id),['p2']);assert.deepEqual(Object.keys(s.workoutDrafts),['p2|d']);
  assert.equal(s.workoutExecutions.length,1);assert.equal(Object.keys(s.workoutExerciseNotes).length,1);
  assert.equal(s.workoutFeedbackRequests.length,1);assert.equal(s.watchWorkoutResults.length,0);
  assert.deepEqual(Object.keys(s.studentFollowupPreferences),['s2']);
  assert.deepEqual(Object.keys(s.registrationContactsHidden),[T+':uid-2']);
  assert.deepEqual(s.payments.map(p=>p.id),['a','b','d']);
  assert.ok(s.payments.filter(p=>p.studentId==='s1').every(p=>p.studentDeleted===true&&p.studentName==='Ana Fictícia Souza'));
  assert.deepEqual(s.financeReceiptLedger,[{hash:'h'}]);
  assert.ok(!JSON.stringify(s.history).includes('Ana Fictícia Souza'));assert.ok(JSON.stringify(s.history).includes('Bruno Fictício'));
  assert.deepEqual(s.exerciseCatalog,st.exerciseCatalog);assert.deepEqual(s.exerciseFavorites,st.exerciseFavorites);
  assert.deepEqual(r.assessments.clients.map(c=>c.id),['c2','c3']);
  assert.equal(r.warnings.length,1,'perfil com mesmo nome e sem ligação é apontado, não apagado');
  assert.deepEqual(r.trainingDocuments,['doc1']);assert.equal(r.keptPayments,2);
  assert.deepEqual(E.residue({agenda:s,assessments:r.assessments},'s1','uid-1'),[],'depois de limpo, só sobra o financeiro legítimo');
});

test('local: nunca acrescenta chaves que o estado não tinha',()=>{
  const r=E.planLocal({state:{students:[{id:'s1'}],payments:[]},assessments:{clients:[]},studentId:'s1'});
  assert.deepEqual(Object.keys(r.state).sort(),['payments','students']);
});

test('local: não exclui no meio do treino ou da aula do aluno',()=>{
  const st=baseState();st.workoutRest={studentId:'s1',endAt:Date.now()+60000};
  assert.throws(()=>E.planLocal({state:st,assessments:baseAssessments(),studentId:'s1'}),/descanso em andamento/);
  const st2=baseState();st2.lessonTimers['l1|2026-12-08']={endAt:Date.now()+60000};
  assert.throws(()=>E.planLocal({state:st2,assessments:baseAssessments(),studentId:'s1'}),/cronômetro de aula/);
});

test('resíduo: estruturado, não por texto (pagamento marcado não conta; sem marca conta)',()=>{
  const ok={agenda:{students:[],payments:[{studentId:'s1',paidAt:'x',studentDeleted:true}],history:[{text:'s1 aparece no texto'}]},assessments:{clients:[]}};
  assert.deepEqual(E.residue(ok,'s1','uid-1'),[]);
  assert.deepEqual(E.residue({agenda:{students:[],payments:[{studentId:'s1',paidAt:'x'}]},assessments:{clients:[]}},'s1','uid-1'),['pagamentosSemMarca']);
  assert.ok(E.residue({agenda:{students:[],workoutPlans:[{studentId:'s1'}]},assessments:{clients:[]}},'s1','uid-1').includes('fichas'));
  assert.ok(E.residue({agenda:{students:[]},assessments:{clients:[{agendaStudentId:'s1'}]}},'s1','uid-1').includes('avaliacoes'));
});

test('Firebase: cascata completa; conferência antes de concluir; outro aluno intocado',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedStudent(db,'uid-2');seedRevisions(db,emptySnap(),emptySnap());
  const order=[];const job=await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1'}),{log:s=>order.push(s)});
  assert.equal(job.step,'feito');assert.deepEqual(order,['inicio','filhos','principal','verificar','copias','concluir']);
  for(const k of db.docs.keys())assert.ok(!k.startsWith('usuarios/uid-1'),'sobrou '+k);
  assert.equal(db.raw('exclusoes/uid-1').etapa,'concluida');
  assert.equal([...db.docs.keys()].filter(k=>k.startsWith('usuarios/uid-2')).length,8);
});

test('início atômico: marcador e trava nascem juntos',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  const job=E.newJob({uid:'uid-1',studentId:'s1'});
  await assert.rejects(db.set('exclusoes/uid-1',{uid:'uid-1',studentId:'s1',etapa:'iniciada',geracao:job.geracao}),/sem trava/);
  await assert.rejects(db.update('usuarios/uid-1',{excluindo:true,ativo:false,exclusaoGeracao:job.geracao}),/sem marcador/);
  db.failAt=db.ops+3;// a internet cai justamente no lote
  await assert.rejects(E.runRemote({db,job,saveJob:()=>{},teacherUid:T}),/sem internet/);
  assert.equal(db.raw('exclusoes/uid-1'),null);assert.equal(db.raw('usuarios/uid-1').excluindo,undefined);
});

test('retomada: queda de internet em cada operação termina limpo',async()=>{
  const mk=()=>{const db=new FakeDb();seedStudent(db,'u');seedRevisions(db,emptySnap(),emptySnap());return db;};
  const probe=mk();await runUntilDone(probe,E.newJob({uid:'u',studentId:'s'}));const N=probe.ops;assert.ok(N>15);
  for(let k=1;k<=N;k++){const db=mk();db.failAt=k;
    const job=await runUntilDone(db,E.newJob({uid:'u',studentId:'s'}));
    assert.equal(job.step,'feito','falha na operação '+k);
    assert.deepEqual([...db.docs.keys()].filter(x=>x.startsWith('usuarios/u')),[]);assert.equal(db.raw('exclusoes/u').etapa,'concluida');}
});

test('durante a exclusão: aluno não grava; segundo aparelho continua a MESMA exclusão (mesma geração)',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  let a=E.newJob({uid:'uid-1',studentId:'s1'});
  db.failAt=7;await assert.rejects(E.runRemote({db,job:a,saveJob:j=>{a=j},teacherUid:T}));
  assert.throws(()=>db.studentWrite('uid-1','usuarios/uid-1/sessoes/novo',{}));
  const b=await E.runRemote({db,job:E.newJob({uid:'uid-1',studentId:'qualquer'}),saveJob:()=>{},teacherUid:T});
  assert.equal(b.step,'feito');assert.equal(b.geracao,a.geracao);assert.equal(b.studentId,'s1','adota o id do servidor');
  a=await runUntilDone(db,a);assert.equal(a.step,'feito');
  assert.deepEqual([...db.docs.keys()].filter(k=>k.startsWith('usuarios/uid-1')),[]);
});

test('resposta do início perdida e registro local apagado: o servidor permite retomar (adoção)',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  const job=E.newJob({uid:'uid-1',studentId:'s1'});
  const batch=db.batch.bind(db);db.batch=async ops=>{await batch(ops);throw Error('sem internet (simulado)');};// gravou, resposta perdida
  await assert.rejects(E.runRemote({db,job,saveJob:()=>{},teacherUid:T}));db.batch=batch;
  assert.equal(db.raw('usuarios/uid-1').excluindo,true,'o servidor gravou a trava');
  // O aparelho perdeu tudo; uma exclusão pedida de novo (ou a retomada automática) continua a do servidor.
  const r=await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1'}));
  assert.equal(r.step,'feito');assert.equal(r.geracao,job.geracao);assert.equal(db.raw('exclusoes/uid-1').etapa,'concluida');
});

test('exclusão presa à geração: se o marcador muda entre listar e apagar, nada é apagado',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  let job=E.newJob({uid:'uid-1',studentId:'s1'});
  job=await E.runRemote({db,job,saveJob:()=>{},teacherUid:T,stopAfterStart:true});
  const list=db.list.bind(db);let once=false;
  db.list=async c=>{const r=await list(c);if(!once){once=true;db.docs.set('exclusoes/uid-1',{...db.raw('exclusoes/uid-1'),geracao:'f'.repeat(32)});}return r;};
  const r=await E.runRemote({db,job,saveJob:()=>{},teacherUid:T});
  assert.equal(r.step,'obsoleto');assert.ok(db.raw('usuarios/uid-1/sessoes/s1'),'nada apagado');
});

test('excluído, voltou e excluído de novo: o marcador guarda os dois ids da agenda',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  assert.equal((await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1'}))).step,'feito');
  db.docs.set('usuarios/uid-1',{perfil:'aluno',ativo:true,professorId:T});
  assert.equal((await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1-novo'}))).step,'feito');
  const m=db.raw('exclusoes/uid-1');assert.deepEqual(m.historicoIds,['s1','s1-novo']);
  const t=E.tombstonesFromMarkers([{uid:'uid-1',...m}]);
  assert.deepEqual(t.map(x=>x.studentId).sort(),['s1','s1-novo']);
  // Aparelho novo, sem nada guardado, restaurando backup antigo com o PRIMEIRO id: bloqueado pelo marcador.
  const r=E.filterIncoming({state:{students:[{id:'s1',firebaseUid:'uid-1'}],workoutPlans:[{id:'p',studentId:'s1'}]},assessments:{clients:[]},tombstones:t});
  assert.deepEqual(r.state.students,[]);assert.deepEqual(r.state.workoutPlans,[]);
  assert.equal(db.raw('professor/'+T+'/controle/exclusoes').n,2,'o contador sobe a cada exclusão');
});

test('operação antiga não apaga o cadastro novo do mesmo aluno',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  const done=await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1'}));assert.equal(done.step,'feito');
  // Andamento que ficou salvo num aparelho fechado logo depois do início (mesma geração, passo "filhos").
  const stale={...done,step:'filhos'};
  db.docs.set('usuarios/uid-1',{perfil:'aluno',ativo:false,professorId:T,nome:'Fictício de novo'});// voltou e se cadastrou
  const r=await E.runRemote({db,job:JSON.parse(JSON.stringify(stale)),saveJob:()=>{},teacherUid:T});
  assert.ok(db.raw('usuarios/uid-1'),'cadastro novo intacto');assert.equal(r.step,'feito','só conferiu: nada a apagar com o marcador concluído');
  const notFresh=E.newJob({uid:'uid-1',studentId:'s1'});notFresh.fresh=false;
  assert.equal((await E.runRemote({db,job:notFresh,saveJob:()=>{},teacherUid:T})).step,'obsoleto');assert.ok(db.raw('usuarios/uid-1'));
  // Uma exclusão NOVA, pedida agora pelo professor, pode excluir o cadastro novo (nova geração).
  const again=await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1-novo'}));
  assert.equal(again.step,'feito');assert.equal(db.raw('usuarios/uid-1'),null);
  // E o andamento antigo, se acordar agora, é obsoleto (geração diferente) e não faz nada.
  assert.equal((await E.runRemote({db,job:JSON.parse(JSON.stringify(stale)),saveJob:()=>{},teacherUid:T})).step,'obsoleto');
});

test('não conclui com sobra no Firebase nem com cópia da conta suja',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  const del=db.delete.bind(db);db.delete=async p=>{if(p==='usuarios/uid-1/feedback/f1'){db.tick();return;}return del(p);};
  let s=E.newJob({uid:'uid-1',studentId:'s1'});
  await assert.rejects(E.runRemote({db,job:s,saveJob:j=>{s=j},teacherUid:T}),/Ainda restam/);
  assert.equal(db.raw('exclusoes/uid-1').etapa,'iniciada','marcador continua aberto');
  assert.ok(s.leftovers.includes('usuarios/uid-1/feedback/f1'));
  const db2=new FakeDb();seedStudent(db2,'uid-1');
  const dirty={agenda:{students:[{id:'s1',firebaseUid:'uid-1'}],payments:[]},assessments:{clients:[]}};seedRevisions(db2,dirty,dirty);
  let s2=E.newJob({uid:'uid-1',studentId:'s1'});
  await assert.rejects(E.runRemote({db:db2,job:s2,saveJob:j=>{s2=j},teacherUid:T}),/cópia da conta/);
  assert.equal(db2.raw('exclusoes/uid-1').etapa,'iniciada');assert.equal(s2.step,'copias');
});

test('cópias da conta: revisão solta é apagada; atual/anterior limpam após sincronizar; pagamento marcado fica',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');
  const dirty={agenda:{students:[{id:'s1',firebaseUid:'uid-1'}],payments:[{studentId:'s1',paidAt:'x'}]},assessments:{clients:[]}};
  setRevision(db,'r0',dirty);seedRevisions(db,dirty,dirty);
  const clean={agenda:{students:[],payments:[{studentId:'s1',paidAt:'x',studentDeleted:true}]},assessments:{clients:[]}};
  let pushes=0;const pushSync=async()=>{pushes++;const ptr=db.raw('professor/'+T+'/agenda/atual');const rev='n'+pushes;setRevision(db,rev,clean);
    for(const k of [...db.docs.keys()])if(k.startsWith('professor/'+T+'/revisoes/'+ptr.anterior))db.docs.delete(k);
    db.docs.set('professor/'+T+'/agenda/atual',{revision:rev,anterior:ptr.revision,partes:1});};
  const job=await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1'}),{pushSync});
  assert.equal(job.step,'feito');assert.equal(pushes,1,'só a atual pede sincronização nova');assert.equal(db.raw('professor/'+T+'/revisoes/r0'),null);
  assert.equal(db.raw('professor/'+T+'/revisoes/r2'),null,'a anterior suja é apagada direto');
});

test('backup antigo e sincronização não trazem o aluno excluído de volta; cadastro novo aprovado entra',()=>{
  const tomb=E.addTombstone([],{studentId:'s1',firebaseUid:'uid-1',deletedAt:'2026-12-08'});
  const r=E.filterIncoming({state:baseState(),assessments:baseAssessments(),tombstones:tomb});
  assert.deepEqual(r.dropped,['s1']);assert.deepEqual(r.state.students.map(s=>s.id),['s2']);
  assert.ok(!r.state.workoutPlans.some(p=>p.studentId==='s1'));assert.deepEqual(r.assessments.clients.map(c=>c.id),['c2','c3']);
  const r2=E.filterIncoming({state:{students:[],workoutPlans:[{id:'p',studentId:'s1'}]},assessments:{clients:[{id:'x',agendaStudentId:'s1'}]},tombstones:tomb});
  assert.deepEqual(r2.state.workoutPlans,[]);assert.deepEqual(r2.assessments.clients,[]);
  assert.equal(E.isBlocked(tomb,{id:'s9',firebaseUid:'uid-1'}),false);
  assert.equal(E.isBlocked(E.tombstonesFromMarkers([{uid:'uid-1',studentId:'s1',etapa:'iniciada'}]),{id:'s9',firebaseUid:'uid-1'}),true);
  assert.equal(E.isBlocked(tomb,{id:'s1',firebaseUid:'uid-1'}),true);
});

test('aparelho do aluno: limpa uma vez quando descobre a exclusão; sem internet não faz nada',async()=>{
  const db=new FakeDb();db.docs.set('exclusoes/uid-1',{etapa:'concluida',iniciadaEm:'2026-12-08T12:00:00.000Z'});
  let wipes=0,mark='';const storage={cleanedAt:async()=>mark,wipe:async()=>{wipes++},setCleanedAt:async(_,v)=>{mark=v}};
  assert.equal((await E.studentCheck({db,uid:'uid-1',storage})).wiped,true);
  assert.equal((await E.studentCheck({db,uid:'uid-1',storage})).wiped,false);assert.equal(wipes,1);
  assert.equal((await E.studentCheck({db,uid:'uid-2',storage})).wiped,false);
  db.failAt=db.ops+1;assert.deepEqual(await E.studentCheck({db,uid:'uid-1',storage}),{wiped:false,offline:true});
});

test('REST: codifica e decodifica valores; horário do servidor vira transformação',()=>{
  const {fields,transforms}=E.encodeFields({a:'x',b:true,c:3,d:1.5,e:null,f:[1,'y'],g:{h:'z'},t:E.restAdapter({base:'https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents',token:'x'}).now()});
  assert.deepEqual(transforms,[{fieldPath:'t',setToServerValue:'REQUEST_TIME'}]);assert.equal(fields.t,undefined);
  assert.deepEqual(E.decodeFields(fields),{a:'x',b:true,c:3,d:1.5,e:null,f:[1,'y'],g:{h:'z'}});
  assert.throws(()=>E.restAdapter({base:'https://exemplo.invalid/qualquer',token:'x'}),/inválido/);
});

test('início sozinho: com stopAfterStart só trava e marca; nada é apagado ainda',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  const job=await E.runRemote({db,job:E.newJob({uid:'uid-1',studentId:'s1'}),saveJob:()=>{},teacherUid:T,stopAfterStart:true});
  assert.equal(job.step,'filhos');assert.equal(db.raw('usuarios/uid-1').excluindo,true);assert.ok(db.raw('usuarios/uid-1/sessoes/s1'));
});

test('verificação obrigatória: identifica o aluno, preserva financeiro e demais alunos; acusa vínculo duplicado',()=>{
  const ok=E.preflight({state:baseState(),assessments:baseAssessments(),studentId:'s1'});
  assert.equal(ok.ok,true,ok.problems.join(' '));assert.equal(ok.keptPayments,2);
  const dup=baseState();dup.students[1].firebaseUid='uid-1';
  assert.match(E.preflight({state:dup,assessments:baseAssessments(),studentId:'s1'}).problems.join(' '),/mesmo login/);
  const rest=baseState();rest.workoutRest={studentId:'s1',endAt:Date.now()+60000};
  assert.equal(E.preflight({state:rest,assessments:baseAssessments(),studentId:'s1'}).ok,false);
  assert.match(E.preflight({state:baseState(),assessments:baseAssessments(),studentId:'nao-existe'}).problems[0],/não encontrado/);
});

test('aluno sem login: registro remoto do id excluído, com o contador, e backup antigo em aparelho novo bloqueado',async()=>{
  const db=new FakeDb();
  assert.equal(await E.recordExcluded({db,teacherUid:T,studentId:'s-local'}),true);
  assert.deepEqual(db.raw('professor/'+T+'/excluidos/s-local').studentId,'s-local');assert.equal(db.raw('professor/'+T+'/controle/exclusoes').n,1);
  assert.equal(await E.recordExcluded({db,teacherUid:T,studentId:'s-local'}),true,'repetir não duplica');assert.equal(db.raw('professor/'+T+'/controle/exclusoes').n,1);
  const t=E.tombstonesFromExcluded((await db.list('professor/'+T+'/excluidos')).map(studentId=>({studentId})));
  const r=E.filterIncoming({state:{students:[{id:'s-local',name:'Só na agenda'}],lessons:[{id:'l',studentId:'s-local'}]},assessments:{clients:[]},tombstones:t});
  assert.deepEqual(r.state.students,[]);assert.deepEqual(r.state.lessons,[]);
  await assert.rejects(E.recordExcluded({db,teacherUid:T,studentId:'id com espaço'}),/inválida/);
});

test('início: contador mudou ao mesmo tempo (outra exclusão) → relê e tenta de novo',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  const batch=db.batch.bind(db);let first=true;
  db.batch=async ops=>{if(first){first=false;db.docs.set('professor/'+T+'/controle/exclusoes',{n:5});const e=Error('negado');e.status=403;throw e;}return batch(ops);};
  const job=await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1'}));
  assert.equal(job.step,'feito');assert.equal(db.raw('professor/'+T+'/controle/exclusoes').n,6);
  assert.ok(db.raw('professor/'+T+'/excluidos/s1'),'id registrado no mesmo lote');
});

test('conclusão presa à versão do marcador e sinal público sem dado pessoal',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  let job=E.newJob({uid:'uid-1',studentId:'s1'});
  const gu=db.guardedUpdate.bind(db);let mexeu=false;
  db.guardedUpdate=async(p,d,c)=>{if(!mexeu){mexeu=true;db.docs.set('exclusoes/uid-1',{...db.raw('exclusoes/uid-1'),geracao:'f'.repeat(32)});}return gu(p,d,c);};
  const r=await E.runRemote({db,job,saveJob:j=>{job=j},teacherUid:T});
  assert.equal(r.step,'obsoleto');assert.equal(db.raw('exclusoes/uid-1').etapa,'iniciada','não concluiu a de outra geração');
  const db2=new FakeDb();seedStudent(db2,'uid-1');seedRevisions(db2,emptySnap(),emptySnap());
  await runUntilDone(db2,E.newJob({uid:'uid-1',studentId:'s1'}));
  const h=await E.sha256Hex('uid-1');assert.deepEqual(Object.keys(db2.raw('exclusoes/uid-1')).includes('etapa'),true);
  assert.deepEqual(Object.keys(db2.raw('exclusoesPublicas/'+h)),['em']);
});

test('revisões interrompidas: com o aluno saem; incompleta de quem não conhecia a exclusão sai já; de quem conhecia fica',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,emptySnap(),emptySnap());
  db.docs.set('professor/'+T+'/controle/exclusoes',{n:4});
  const dirty=JSON.stringify({revision:'o1',updatedAt:'x',snapshot:{agenda:{students:[{id:'s1'}]},assessments:{clients:[]}}});
  const agora=new Date().toISOString();
  db.docs.set('professor/'+T+'/revisoes/o1',{partes:2,updatedAt:agora});db.docs.set('professor/'+T+'/revisoes/o1/partes/0',{dado:dirty.slice(0,20)});db.docs.set('professor/'+T+'/revisoes/o1/partes/1',{dado:dirty.slice(20)});
  // o2: aparelho que leu a lista ANTES desta exclusão (contador 4) e parou no meio: nunca vira a atual → sai já, sem esperar.
  db.docs.set('professor/'+T+'/revisoes/o2',{partes:3,updatedAt:agora,exclusoesN:4});db.docs.set('professor/'+T+'/revisoes/o2/partes/0',{dado:'{"incompleta'});
  // o3: versão antiga (sem exclusoesN): as regras novas recusam o ponteiro dela → sai.
  db.docs.set('professor/'+T+'/revisoes/o3',{partes:2,updatedAt:agora});db.docs.set('professor/'+T+'/revisoes/o3/partes/0',{dado:'{"x'});
  // o4: gravada AGORA por quem já conhece esta exclusão (contador 5 depois do início): pode virar a atual → fica.
  const set=db.batch.bind(db);let posto=false;
  db.batch=async ops=>{const r=await set(ops);if(!posto&&ops.some(o=>o.path==='professor/'+T+'/controle/exclusoes')){posto=true;
    db.docs.set('professor/'+T+'/revisoes/o4',{partes:2,updatedAt:agora,exclusoesN:5});db.docs.set('professor/'+T+'/revisoes/o4/partes/0',{dado:'{"gravando'});}return r;};
  const job=await runUntilDone(db,E.newJob({uid:'uid-1',studentId:'s1'}));
  assert.equal(job.step,'feito',job.lastError);
  assert.equal(db.raw('professor/'+T+'/revisoes/o1/partes/0'),null,'com o aluno: apagada');
  assert.equal(db.raw('professor/'+T+'/revisoes/o2'),null,'leu antes da exclusão: apagada sem esperar');
  assert.equal(db.raw('professor/'+T+'/revisoes/o3'),null,'versão antiga: apagada');
  assert.ok(db.raw('professor/'+T+'/revisoes/o4/partes/0'),'conhece a exclusão: preservada');
});

test('nunca apaga a revisão que virou a atual entre a leitura e a exclusão',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');
  const dirty={agenda:{students:[{id:'s1',firebaseUid:'uid-1'}],payments:[]},assessments:{clients:[]}};
  seedRevisions(db,emptySnap(),emptySnap());setRevision(db,'rx',dirty);// suja, ainda não é a atual
  const get=db.get.bind(db);let leituras=0;
  db.get=async p=>{if(p==='professor/'+T+'/agenda/atual'&&++leituras===2)db.docs.set(p,{revision:'rx',anterior:'r2',partes:1});return get(p);};
  let job=E.newJob({uid:'uid-1',studentId:'s1'});
  await assert.rejects(E.runRemote({db,job,saveJob:j=>{job=j},teacherUid:T}),/cópia da conta/);
  assert.ok(db.raw('professor/'+T+'/revisoes/rx/partes/0'),'a revisão que virou atual não foi apagada');
});

test('verificação compara CONTEÚDO dos demais alunos (mesma quantidade com conteúdo diferente é recusada)',()=>{
  const st=baseState(),as=baseAssessments(),s1=st.students[0];
  const r=E.planLocal({state:st,assessments:as,studentId:'s1'});
  const a=E.othersView(st,as,'s1',s1),b=E.othersView(r.state,r.assessments,'s1',s1);
  for(const k of Object.keys(a))assert.equal(E.stable(a[k]),E.stable(b[k]),'igual em '+k);
  const mexe=(fn,k)=>{const x=JSON.parse(JSON.stringify(r.state)),y=JSON.parse(JSON.stringify(r.assessments));fn(x,y);const c=E.othersView(x,y,'s1',s1);assert.notEqual(E.stable(a[k]),E.stable(c[k]),'deveria acusar '+k);};
  mexe(x=>{x.workoutPlans.find(p=>p.id==='p2').name='trocada'},'workoutPlans');
  mexe(x=>{x.payments.find(p=>p.id==='a').amount=999},'payments');// pagamento recebido do excluído alterado
  mexe(x=>{x.lessons.find(l=>l.id==='l3').time='06:00'},'lessons');// aula compartilhada alterada
  mexe(x=>{x.exerciseCatalog[0].id='outro'},'exerciseCatalog');// recurso compartilhado
  mexe((x,y)=>{y.clients.find(c=>c.id==='c2').name='x'},'__avaliacoes');
});

test('agenda deste aparelho x conta: compara o CONTEÚDO de cada registro, não só os identificadores',()=>{
  const base=()=>({agenda:{students:[{id:'s1',name:'Ana'}],lessons:[{id:'l1',studentId:'s1',time:'07:00'}],workoutPlans:[{id:'p1',name:'Ficha A',days:[{id:'d1',exercises:[{name:'Supino',load:'20'}]}]}],
    payments:[{id:'pg',studentId:'s1',amount:150}],financeExpenses:[{id:'e1',amount:30}],workoutExecutions:[{id:'x1',load:20}],settings:{monthlyFee:150},lessonTimers:{a:1}},
    assessments:{clients:[{id:'c1',weight:80}]}});
  assert.deepEqual(E.agendaDiff(base(),base()),[]);
  const muda=(fn)=>{const l=base(),r=base();fn(r);return E.agendaDiff(l,r);};
  assert.deepEqual(muda(r=>{r.agenda.payments[0].amount=200}),['payments pg com conteúdo diferente'],'R$ 150 aqui, R$ 200 na conta');
  assert.deepEqual(muda(r=>{r.agenda.lessons[0].time='08:00'}),['lessons l1 com conteúdo diferente']);
  assert.deepEqual(muda(r=>{r.agenda.workoutPlans[0].days[0].exercises[0].load='25'}),['workoutPlans p1 com conteúdo diferente'],'carga dentro da ficha');
  assert.deepEqual(muda(r=>{r.assessments.clients[0].weight=81}),['avaliações c1 com conteúdo diferente']);
  assert.deepEqual(muda(r=>{r.agenda.financeExpenses[0].amount=31}),['financeExpenses e1 com conteúdo diferente'],'listas além das quatro principais');
  assert.deepEqual(muda(r=>{r.agenda.settings.monthlyFee=160}),['settings diferente'],'campos que não são lista');
  assert.deepEqual(muda(r=>{r.agenda.payments.push({id:'novo'})}),['payments novo só na conta']);
  assert.deepEqual(muda(r=>{delete r.agenda.lessonTimers;r.agenda.workoutDrafts={x:1}}),[],'cronômetros e rascunhos deste aparelho não contam');
  assert.equal(E.sameAgenda(base(),base()),true);assert.equal(E.sameAgenda(base(),{agenda:{},assessments:{clients:[]}}),false);
});

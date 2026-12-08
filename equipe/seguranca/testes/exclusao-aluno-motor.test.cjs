'use strict';
// Motor da exclusão definitiva (tools/exclusao-aluno/exclusao-aluno.js). Só dados fictícios.
// O Firestore falso imita as regras novas (firebase/firestore.rules), que são testadas de verdade no emulador em
// firebase/security/test/exclusao-aluno.test.cjs.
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
  markerRunning(uid){const m=this.docs.get('exclusoes/'+uid);return !!m&&m.etapa==='iniciada';}
  async get(p){this.tick();return this.raw(p);}
  async list(col){this.tick();const out=[];for(const k of this.docs.keys())if(k.startsWith(col+'/')&&!k.slice(col.length+1).includes('/'))out.push(k.slice(col.length+1));return out;}
  async set(p,d){this.tick();if(p.startsWith('exclusoes/')&&this.docs.has(p))throw Error('negado');this.docs.set(p,{...d});}
  async update(p,d){this.tick();const cur=this.docs.get(p);if(!cur)throw Error('não encontrado');
    const uid=p.split('/')[1];
    if(p.startsWith('usuarios/')&&p.split('/').length===2){
      if(cur.excluindo===true)throw Error('negado: aluno travado');
      if('excluindo' in d&&!this.markerRunning(uid))throw Error('negado: sem marcador');
    }
    if(p.startsWith('exclusoes/')&&d.etapa==='concluida'&&this.docs.has('usuarios/'+uid))throw Error('negado: principal existe');
    this.docs.set(p,{...cur,...d});}
  async delete(p){this.tick();const parts=p.split('/');
    if(parts[0]==='usuarios'){const uid=parts[1];
      if(!this.markerRunning(uid))throw Error('negado: exclusão não iniciada');
      if(parts.length===2&&this.docs.get(p)?.excluindo!==true)throw Error('negado: sem trava');}
    this.docs.delete(p);}
  // Gravações de fora do motor (aluno ou sincronização), sujeitas às mesmas travas.
  studentWrite(uid,p,d){const u=this.docs.get('usuarios/'+uid);if(!u||u.ativo!==true||u.excluindo===true)throw Error('negado');this.docs.set(p,d);}
  teacherWrite(uid,p,d){const u=this.docs.get('usuarios/'+uid);if(!u||u.excluindo===true||this.markerRunning(uid))throw Error('negado');this.docs.set(p,d);}
}
function seedStudent(db,uid){
  db.docs.set('usuarios/'+uid,{perfil:'aluno',ativo:true,professorId:T,nome:'Fictício '+uid});
  for(const p of ['treinos/atual','foto/atual','evolucao/atual','sessoes/s1','sessoes/s2','feedback/f1'])db.docs.set('usuarios/'+uid+'/'+p,{uid});
}
function seedRevisions(db,content){
  db.docs.set('professor/'+T+'/agenda/atual',{revision:'r2',anterior:'r1',partes:1});
  for(const [rev,text] of Object.entries(content)){db.docs.set('professor/'+T+'/revisoes/'+rev,{partes:1});db.docs.set('professor/'+T+'/revisoes/'+rev+'/partes/0',{dado:text});}
}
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
  assert.equal(r.warnings.length,1,'perfil de avaliação com mesmo nome e sem ligação é apontado, não apagado');
  assert.deepEqual(r.trainingDocuments,['doc1']);assert.equal(r.keptPayments,2);
  assert.deepEqual(r.tombstone,{studentId:'s1',firebaseUid:'uid-1',deletedAt:'2026-12-08T12:00:00.000Z'});
});

test('local: não exclui no meio do treino ou da aula do aluno',()=>{
  const st=baseState();st.workoutRest={studentId:'s1',endAt:Date.now()+60000};
  assert.throws(()=>E.planLocal({state:st,assessments:baseAssessments(),studentId:'s1'}),/descanso em andamento/);
  const st2=baseState();st2.lessonTimers['l1|2026-12-08']={endAt:Date.now()+60000};
  assert.throws(()=>E.planLocal({state:st2,assessments:baseAssessments(),studentId:'s1'}),/cronômetro de aula/);
});

test('Firebase: cascata completa, pai por último, sem tocar no outro aluno',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedStudent(db,'uid-2');seedRevisions(db,{r1:'{}',r2:'{}'});
  let saved;const job=await E.runRemote({db,job:E.newJob({uid:'uid-1',studentId:'s1'}),saveJob:j=>{saved=j},teacherUid:T});
  assert.equal(job.step,'feito');assert.equal(saved.step,'feito');
  for(const k of db.docs.keys())assert.ok(!k.startsWith('usuarios/uid-1'),'sobrou '+k);
  assert.equal(db.raw('exclusoes/uid-1').etapa,'concluida');
  assert.equal([...db.docs.keys()].filter(k=>k.startsWith('usuarios/uid-2')).length,7);
});

test('retomada: queda de internet em qualquer ponto termina limpo, sem órfãos',async()=>{
  const total=(()=>{const db=new FakeDb();seedStudent(db,'u');seedRevisions(db,{r1:'{}',r2:'{}'});return db;})();
  await E.runRemote({db:total,job:E.newJob({uid:'u',studentId:'s'}),saveJob:()=>{},teacherUid:T});
  const N=total.ops;assert.ok(N>10);
  for(let k=1;k<=N;k++){
    const db=new FakeDb();seedStudent(db,'u');seedRevisions(db,{r1:'{}',r2:'{}'});db.failAt=k;
    let stored=E.newJob({uid:'u',studentId:'s'});const saveJob=j=>{stored=j};
    for(let attempt=0;attempt<5&&stored.step!=='feito';attempt++){
      // Cada tentativa recomeça do que foi salvo, como se o app tivesse sido fechado.
      try{await E.runRemote({db,job:JSON.parse(JSON.stringify(stored)),saveJob,teacherUid:T});}catch(e){assert.match(e.message,/sem internet/);}
    }
    assert.equal(stored.step,'feito','falha no passo '+k);
    assert.deepEqual([...db.docs.keys()].filter(x=>x.startsWith('usuarios/u')),[]);
  }
});

test('durante a exclusão: aluno e sincronização do professor não conseguem regravar',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,{r1:'{}',r2:'{}'});
  let stored=E.newJob({uid:'uid-1',studentId:'s1'});db.failAt=6;
  await assert.rejects(E.runRemote({db,job:stored,saveJob:j=>{stored=j},teacherUid:T}));
  assert.ok(['filhos','principal'].includes(stored.step));
  assert.throws(()=>db.studentWrite('uid-1','usuarios/uid-1/sessoes/novo',{}));
  assert.throws(()=>db.teacherWrite('uid-1','usuarios/uid-1/evolucao/atual',{}));
  await assert.rejects(db.update('usuarios/uid-1',{ativo:true}));
  await E.runRemote({db,job:stored,saveJob:j=>{stored=j},teacherUid:T});
  assert.equal(stored.step,'feito');
});

test('exclusão já concluída antes de o app fechar: só confere',async()=>{
  const db=new FakeDb();seedRevisions(db,{r1:'{}',r2:'{}'});db.docs.set('exclusoes/u',{etapa:'concluida'});
  const job=await E.runRemote({db,job:E.newJob({uid:'u',studentId:'s'}),saveJob:()=>{},teacherUid:T});
  assert.equal(job.step,'feito');
});

test('cópias da conta: revisão solta é apagada; atual e anterior só limpam após sincronizar de novo',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');
  seedRevisions(db,{r0:'{"id":"s1"}',r1:'{"id":"s1"}',r2:'{"id":"s1"}'});
  let stored=E.newJob({uid:'uid-1',studentId:'s1'});
  await assert.rejects(E.runRemote({db,job:stored,saveJob:j=>{stored=j},teacherUid:T}),/cópia da conta/);
  assert.equal(db.raw('professor/'+T+'/revisoes/r0'),null,'revisão solta apagada');
  assert.equal(stored.step,'copias');
  let pushes=0;const pushSync=async()=>{pushes++;
    const ptr=db.raw('professor/'+T+'/agenda/atual');const rev='n'+pushes;
    db.docs.set('professor/'+T+'/revisoes/'+rev,{partes:1});db.docs.set('professor/'+T+'/revisoes/'+rev+'/partes/0',{dado:'{"id":"s2"}'});
    for(const k of [...db.docs.keys()])if(k.startsWith('professor/'+T+'/revisoes/'+ptr.anterior))db.docs.delete(k);
    db.docs.set('professor/'+T+'/agenda/atual',{revision:rev,anterior:ptr.revision,partes:1});};
  const job=await E.runRemote({db,job:stored,saveJob:j=>{stored=j},teacherUid:T,pushSync});
  assert.equal(job.step,'feito');assert.equal(pushes,2);
});

test('backup antigo e sincronização não trazem o aluno excluído de volta',()=>{
  let tomb=E.addTombstone([],{studentId:'s1',firebaseUid:'uid-1',deletedAt:'2026-12-08'});
  const r=E.filterIncoming({state:baseState(),assessments:baseAssessments(),tombstones:tomb});
  assert.deepEqual(r.dropped,['s1']);assert.deepEqual(r.state.students.map(s=>s.id),['s2']);
  assert.ok(!r.state.workoutPlans.some(p=>p.studentId==='s1'));
  assert.deepEqual(r.assessments.clients.map(c=>c.id),['c2','c3']);
  // Mesmo login com outro id (cópia mexida) continua bloqueado...
  assert.equal(E.isBlocked(tomb,{id:'s9',firebaseUid:'uid-1'}),true);
  // ...até o professor aprovar um cadastro novo; o id antigo segue bloqueado.
  tomb=E.markReapproved(tomb,'uid-1','2026-12-09');
  assert.equal(E.isBlocked(tomb,{id:'s9',firebaseUid:'uid-1'}),false);
  assert.equal(E.isBlocked(tomb,{id:'s1',firebaseUid:'uid-1'}),true);
  // Avaliação de aluno excluído que chega sozinha (sem o aluno) também é descartada.
  const r2=E.filterIncoming({state:{students:[]},assessments:{clients:[{id:'x',agendaStudentId:'s1'}]},tombstones:tomb});
  assert.equal(r2.droppedAssessments,1);
});

test('aparelho do aluno: limpa uma vez quando descobre a exclusão; sem internet não faz nada',async()=>{
  const db=new FakeDb();db.docs.set('exclusoes/uid-1',{etapa:'concluida',iniciadaEm:'2026-12-08T12:00:00.000Z'});
  let wipes=0,mark='';const storage={cleanedAt:async()=>mark,wipe:async()=>{wipes++},setCleanedAt:async(_,v)=>{mark=v}};
  assert.equal((await E.studentCheck({db,uid:'uid-1',storage})).wiped,true);
  assert.equal((await E.studentCheck({db,uid:'uid-1',storage})).wiped,false);assert.equal(wipes,1);
  assert.equal((await E.studentCheck({db,uid:'uid-2',storage})).wiped,false);
  db.failAt=db.ops+1;assert.deepEqual(await E.studentCheck({db,uid:'uid-1',storage}),{wiped:false,offline:true});
});

test('não declara concluído se algo continuar no Firebase (exclusão que não pegou)',async()=>{
  const db=new FakeDb();seedStudent(db,'uid-1');seedRevisions(db,{r1:'{}',r2:'{}'});
  const del=db.delete.bind(db);
  db.delete=async p=>{if(p==='usuarios/uid-1/feedback/f1'){db.tick();return;}return del(p);};
  let stored=E.newJob({uid:'uid-1',studentId:'s1'});
  // O documento principal já sumiu, então o marcador é concluído; a conferência acha a sobra e volta para "filhos".
  await assert.rejects(E.runRemote({db,job:stored,saveJob:j=>{stored=j},teacherUid:T}),/Ainda restam/);
  assert.notEqual(stored.step,'feito');assert.ok(stored.leftovers.includes('usuarios/uid-1/feedback/f1'));
});

test('conta de login: o procedimento administrativo só libera depois da exclusão concluída',()=>{
  const {decide,TEACHER}=require(path.resolve(__dirname,'../../../firebase/admin/apagar-conta-aluno.cjs'));
  const ok={etapa:'concluida',professorId:TEACHER};const uid='uidFicticio123';
  assert.equal(decide({uid,marker:ok,profileExists:false,authUser:{}}).ok,true);
  assert.equal(decide({uid:TEACHER,marker:ok,profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:null,profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:{...ok,etapa:'iniciada'},profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:{...ok,professorId:'outro'},profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:ok,profileExists:true,authUser:{}}).ok,false,'aluno que voltou e se cadastrou de novo');
  assert.equal(decide({uid:'../x',marker:ok,profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:ok,profileExists:false,authUser:null}).jaApagada,true);
});

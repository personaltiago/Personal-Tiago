'use strict';
// O motor REAL (tools/exclusao-aluno/exclusao-aluno.js, com o mesmo adaptador REST que o app usa) contra as regras
// REAIS no emulador. Processo completo com dados fictícios: pagamentos preservados, aula compartilhada, avaliação com
// foto, internet caindo em cada operação (antes e depois de o servidor gravar), dois aparelhos e cadastro novo.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const sdk=require('firebase/firestore');
const {doc,setDoc,getDoc,updateDoc,serverTimestamp}=sdk;
const E=require(path.resolve(__dirname,'../../../tools/exclusao-aluno/exclusao-aluno.js'));
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
let env;
// Token sem assinatura, aceito só pelo emulador (o mesmo formato que @firebase/rules-unit-testing gera).
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid){const t=Math.floor(Date.now()/1000);return b64({alg:'none',typ:'JWT'})+'.'+b64({iss:'https://securetoken.google.com/'+PROJECT,aud:PROJECT,auth_time:t,user_id:uid,sub:uid,iat:t,exp:t+3600,email:uid+'@example.invalid',email_verified:true,firebase:{identities:{},sign_in_provider:'custom'}})+'.';}
const BASE='http://127.0.0.1:8089/v1/projects/'+PROJECT+'/databases/(default)/documents';
const rest=uid=>E.restAdapter({base:BASE,token:token(uid)});
const ctx=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
const profile=(uid,active=true)=>({nome:'Aluno fictício',email:uid+'@example.invalid',whatsapp:'(69) 99999-0000',nascimento:'2000-01-01',genero:'Masculino',perfil:'aluno',ativo:active,professorId:TEACHER,criadoEm:serverTimestamp()});

function agendaFor(uidA,uidB){return {
  students:[{id:'s-'+uidA,name:'Ana Fictícia '+uidA,firebaseUid:uidA},{id:'s-'+uidB,name:'Bruno Fictício',firebaseUid:uidB}],
  lessons:[{id:'la',studentId:'s-'+uidA},{id:'lab',studentId:'s-'+uidA,studentIds:['s-'+uidA,'s-'+uidB]}],
  workoutPlans:[{id:'pa',studentId:'s-'+uidA},{id:'pb',studentId:'s-'+uidB}],workoutExecutions:[{studentId:'s-'+uidA}],
  payments:[{id:'pago',studentId:'s-'+uidA,paidAt:'2026-11-05',amount:150},{id:'aberto',studentId:'s-'+uidA,amount:150},{id:'pb',studentId:'s-'+uidB,paidAt:'2026-11-05'}],
  history:[{text:'Ana Fictícia '+uidA+' · aula'}]};}
const assessmentsFor=uidA=>({clients:[{id:'ca',agendaStudentId:'s-'+uidA,photos:['data:image/jpeg;base64,/9j/2Q==']},{id:'cb',agendaStudentId:'s-outro'}]});

async function seed(uidA,uidB){
  await env.withSecurityRulesDisabled(async c=>{
    const db=c.firestore();
    for(const uid of [uidA,uidB]){
      await setDoc(doc(db,'usuarios',uid),profile(uid));
      await setDoc(doc(db,'usuarios',uid,'treinos','atual'),{version:2,professorId:TEACHER,studentId:'s-'+uid,studentUid:uid,payload:'{}',updatedAt:serverTimestamp()});
      for(const h of ['a','b'])await setDoc(doc(db,'usuarios',uid,'sessoes',h.repeat(64)),{uid,professorId:TEACHER,recordKey:'k',receivedAt:'x',json:'{}'});
      await setDoc(doc(db,'usuarios',uid,'feedback','f1'),{uid,professorId:TEACHER,sessao:'{}',criadoEm:'x',respondido:false,resposta:''});
      await setDoc(doc(db,'usuarios',uid,'foto','atual'),{uid,professorId:TEACHER,photo:'',revision:'r'.repeat(16),updatedAt:'x'});
      await setDoc(doc(db,'usuarios',uid,'evolucao','atual'),{revision:'r',updatedAt:'x',studentId:'s-'+uid,bloqueio:'',json:'[]'});
      await setDoc(doc(db,'usuarios',uid,'pet','atual'),{uid,revision:'r'.repeat(16),updatedAt:'x',visivel:'',json:'{}'});
    }
  });
}
// Igual à ponte: lê o contador de exclusões vigente antes de gravar o ponteiro.
async function ctrlN(db){const s=await getDoc(doc(db,'professor',TEACHER,'controle','exclusoes'));return s.exists()?s.data().n:0;}
// A cópia da conta (professor/{T}) é uma só: cada cenário apaga as revisões do anterior e grava as suas.
async function writeRevisions(db,snapshot){
  await env.withSecurityRulesDisabled(async c=>{const a=c.firestore();
    for(const r of (await sdk.getDocs(sdk.collection(a,'professor',TEACHER,'revisoes'))).docs){
      for(const p of (await sdk.getDocs(sdk.collection(a,'professor',TEACHER,'revisoes',r.id,'partes'))).docs)await sdk.deleteDoc(p.ref);
      await sdk.deleteDoc(r.ref);}});
  const put=async(rev,snap)=>{const text=JSON.stringify({revision:rev,updatedAt:'x',snapshot:snap});
    await setDoc(doc(db,'professor',TEACHER,'revisoes',rev,'partes','0'),{dado:text});await setDoc(doc(db,'professor',TEACHER,'revisoes',rev),{partes:1,exclusoesN:await ctrlN(db)});};
  await put('r1',snapshot);await put('r2',snapshot);
  await setDoc(doc(db,'professor',TEACHER,'agenda','atual'),{revision:'r2',anterior:'r1',partes:1,exclusoesN:await ctrlN(db)});
}
// Igual à ponte: grava a revisão nova, troca o ponteiro e apaga a de antes da anterior.
function makePushSync(db,getSnapshot){let n=0;return async()=>{
  const ptr=(await getDoc(doc(db,'professor',TEACHER,'agenda','atual'))).data();const rev='n'+(++n)+'-'+Date.now();
  const text=JSON.stringify({revision:rev,updatedAt:'x',snapshot:getSnapshot()});
  await setDoc(doc(db,'professor',TEACHER,'revisoes',rev,'partes','0'),{dado:text});await setDoc(doc(db,'professor',TEACHER,'revisoes',rev),{partes:1,exclusoesN:await ctrlN(db)});
  await setDoc(doc(db,'professor',TEACHER,'agenda','atual'),{revision:rev,anterior:ptr.revision,partes:1,exclusoesN:await ctrlN(db)});
  if(ptr.anterior){await sdk.deleteDoc(doc(db,'professor',TEACHER,'revisoes',ptr.anterior,'partes','0'));await sdk.deleteDoc(doc(db,'professor',TEACHER,'revisoes',ptr.anterior));}
};}
// Internet caindo: 'antes' = o pedido não chega; 'depois' = o servidor grava, mas a resposta se perde.
function flaky(adapter,failAt,mode){let n=0;const wrap=f=>async(...a)=>{n++;if(n===failAt&&mode==='antes')throw Error('sem internet (simulado)');const r=await f(...a);if(n===failAt&&mode==='depois')throw Error('sem internet (simulado)');return r;};
  const out={now:adapter.now};for(const k of ['get','list','set','update','delete','batch','guardedDelete','guardedUpdate'])out[k]=wrap(adapter[k]);out.count=()=>n;return out;}
async function runUntilDone(db,job,pushSync){let stored=job;const saveJob=j=>{stored=j};
  for(let i=0;i<8&&!['feito','obsoleto'].includes(stored.step);i++){try{await E.runRemote({db,job:JSON.parse(JSON.stringify(stored)),saveJob,teacherUid:TEACHER,pushSync});}catch(e){if(!/sem internet/.test(e.message))throw e;}}
  return stored;}
async function scenario(uidA,uidB,wrapDb){
  await seed(uidA,uidB);const tdb=ctx(TEACHER);
  const original={agenda:agendaFor(uidA,uidB),assessments:assessmentsFor(uidA)};await writeRevisions(tdb,original);
  const local=E.planLocal({state:original.agenda,assessments:original.assessments,studentId:'s-'+uidA});
  const snap={agenda:local.state,assessments:local.assessments};
  const db=wrapDb(rest(TEACHER));
  const job=await runUntilDone(db,E.newJob({uid:uidA,studentId:'s-'+uidA}),makePushSync(tdb,()=>snap));
  return {job,local,tdb,db};
}
async function assertClean(uidA,uidB){
  for(const p of [[],['treinos','atual'],['sessoes','a'.repeat(64)],['sessoes','b'.repeat(64)],['feedback','f1'],['foto','atual'],['evolucao','atual'],['pet','atual']]){
    let r;await env.withSecurityRulesDisabled(async c=>{r=(await getDoc(doc(c.firestore(),'usuarios',uidA,...p))).exists();});assert.equal(r,false,'sobrou usuarios/'+uidA+'/'+p.join('/'));
  }
  let m,b;await env.withSecurityRulesDisabled(async c=>{m=(await getDoc(doc(c.firestore(),'exclusoes',uidA))).data();b=(await getDoc(doc(c.firestore(),'usuarios',uidB,'sessoes','a'.repeat(64)))).exists();});
  assert.equal(m.etapa,'concluida');assert.equal(b,true,'o outro aluno não pode perder nada');
}

before(async()=>{
  env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../../firestore.rules'),'utf8'),host:'127.0.0.1',port:8089}});
  await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'usuarios',TEACHER),{perfil:'professor',ativo:true});});
});
after(async()=>{await env?.cleanup();});

test('processo completo: Firebase limpo, cópia da conta só com financeiro marcado, aula compartilhada e outro aluno intactos',async()=>{
  const {job,local,tdb}=await scenario('mr-ana','mr-bruno',a=>a);
  assert.equal(job.step,'feito',job.lastError);await assertClean('mr-ana','mr-bruno');
  assert.deepEqual(local.state.payments.map(p=>[p.id,!!p.studentDeleted]),[['pago',true],['pb',false]]);
  assert.deepEqual(local.state.lessons.map(l=>[l.id,l.studentIds]),[['lab',['s-mr-bruno']]]);
  assert.deepEqual(local.assessments.clients.map(c=>c.id),['cb']);
  const ptr=(await getDoc(doc(tdb,'professor',TEACHER,'agenda','atual'))).data();
  // A atual é a limpa (com o pagamento marcado); a anterior suja foi apagada direto. Nenhuma revisão com dado do aluno.
  const t=(await getDoc(doc(tdb,'professor',TEACHER,'revisoes',ptr.revision,'partes','0'))).data().dado;
  assert.deepEqual(E.residue(JSON.parse(t).snapshot,'s-mr-ana','mr-ana'),[]);assert.ok(t.includes('"studentDeleted":true'));
  for(const r of (await sdk.getDocs(sdk.collection(tdb,'professor',TEACHER,'revisoes'))).docs){
    const d=(await getDoc(doc(tdb,'professor',TEACHER,'revisoes',r.id,'partes','0'))).data().dado;
    assert.deepEqual(E.residue(JSON.parse(d).snapshot,'s-mr-ana','mr-ana'),[],'revisão '+r.id);}
});

test('internet caindo em cada operação (antes e depois de gravar): sempre termina limpo',async()=>{
  let f;const probe=await scenario('mr-probe','mr-probe-b',a=>(f=flaky(a,Infinity,'antes')));
  assert.equal(probe.job.step,'feito');const N=f.count();assert.ok(N>15,'operações: '+N);
  for(const mode of ['antes','depois'])for(let k=1;k<=N;k++){
    const a='mr-'+mode+'-'+k,b=a+'-b';
    const {job}=await scenario(a,b,x=>flaky(x,k,mode));
    assert.equal(job.step,'feito','falha '+mode+' na operação '+k+': '+job.lastError);await assertClean(a,b);
  }
});

test('dois aparelhos e o aluno ao mesmo tempo: ninguém regrava nem começa outra exclusão',async()=>{
  const uidA='mr-con',uidB='mr-con-b';await seed(uidA,uidB);const tdb=ctx(TEACHER);
  const snap={agenda:agendaFor(uidA,uidB),assessments:assessmentsFor(uidA)};await writeRevisions(tdb,snap);
  const db=rest(TEACHER);let a=E.newJob({uid:uidA,studentId:'s-'+uidA});
  // Aparelho A faz só o início (a internet cai logo depois).
  await assert.rejects(E.runRemote({db:flaky(db,6,'antes'),job:a,saveJob:j=>{a=j},teacherUid:TEACHER}));
  assert.equal(a.step,'filhos');
  // Aluno logado tenta enviar treino; aparelho B (desatualizado) tenta regravar treino, evolução e a cópia da conta.
  await assertFails(setDoc(doc(ctx(uidA),'usuarios',uidA,'sessoes','c'.repeat(64)),{uid:uidA,professorId:TEACHER,recordKey:'k',receivedAt:'x',json:'{}'}));
  await assertFails(getDoc(doc(ctx(uidA),'usuarios',uidA,'treinos','atual')));
  await assertFails(setDoc(doc(tdb,'usuarios',uidA,'treinos','atual'),{version:2,professorId:TEACHER,studentId:'s-'+uidA,studentUid:uidA,payload:'{}',updatedAt:serverTimestamp()}));
  await assertFails(setDoc(doc(tdb,'usuarios',uidA,'evolucao','atual'),{revision:'r',updatedAt:'x',studentId:'s-'+uidA,bloqueio:'',json:'[]'}));
  await assertFails(setDoc(doc(tdb,'professor',TEACHER,'agenda','atual'),{revision:'velha',anterior:'',partes:1}));
  // Aparelho B (código novo) montou a sincronização ANTES da exclusão: o contador mudou, o ponteiro é recusado.
  await assertFails(setDoc(doc(tdb,'professor',TEACHER,'agenda','atual'),{revision:'velha',anterior:'',partes:1,exclusoesN:(await ctrlN(tdb))-1}));
  // Aparelho B pede a exclusão do mesmo aluno: continua a MESMA (mesma geração), sem conflito.
  const clean0={agenda:E.planLocal({state:snap.agenda,assessments:snap.assessments,studentId:'s-'+uidA}).state,assessments:{clients:[]}};
  const b=await E.runRemote({db,job:E.newJob({uid:uidA,studentId:'outro'}),saveJob:()=>{},teacherUid:TEACHER,pushSync:makePushSync(tdb,()=>clean0)});
  assert.equal(b.step,'feito',b.lastError);assert.equal(b.geracao,a.geracao);
  const clean={agenda:E.planLocal({state:snap.agenda,assessments:snap.assessments,studentId:'s-'+uidA}).state,assessments:{clients:[]}};
  a=await runUntilDone(db,a,makePushSync(tdb,()=>clean));assert.equal(a.step,'feito',a.lastError);await assertClean(uidA,uidB);
});

test('cadastro novo depois da exclusão: entra pendente; andamento antigo não o apaga; o aparelho do aluno limpa',async()=>{
  const {job,tdb}=await scenario('mr-volta','mr-volta-b',a=>a);assert.equal(job.step,'feito');
  // O aparelho do aluno descobre a exclusão lendo o próprio marcador (sessão de login ainda válida).
  let wiped=0,mark='';const storage={cleanedAt:async()=>mark,wipe:async()=>{wiped++},setCleanedAt:async(_,v)=>{mark=v}};
  const sdb=rest('mr-volta');
  assert.equal((await E.studentCheck({db:sdb,uid:'mr-volta',storage})).wiped,true);
  assert.equal((await E.studentCheck({db:sdb,uid:'mr-volta',storage})).wiped,false);assert.equal(wiped,1);
  await assertSucceeds(setDoc(doc(ctx('mr-volta'),'usuarios','mr-volta'),profile('mr-volta',false)));
  const db=rest(TEACHER);
  const stale=await E.runRemote({db,job:{...job,step:'filhos'},saveJob:()=>{},teacherUid:TEACHER});
  assert.equal(stale.step,'feito','só conferiu: com o marcador concluído nada é apagado');
  let still;await env.withSecurityRulesDisabled(async c=>{still=(await getDoc(doc(c.firestore(),'usuarios','mr-volta'))).data();});
  assert.equal(still.ativo,false,'cadastro novo intacto e pendente');
  // Professor aprova e, depois, decide excluir de novo: nova exclusão, nova geração.
  await assertSucceeds(updateDoc(doc(tdb,'usuarios','mr-volta'),{ativo:true}));
  const again=await runUntilDone(db,E.newJob({uid:'mr-volta',studentId:'s-novo'}),makePushSync(tdb,()=>({agenda:{students:[],payments:[]},assessments:{clients:[]}})));
  assert.equal(again.step,'feito',again.lastError);
  const old=await E.runRemote({db,job:{...job,step:'filhos'},saveJob:()=>{},teacherUid:TEACHER});
  assert.equal(old.step,'obsoleto');
});

test('aparelho perdeu o registro logo depois do início (resposta perdida): outro pedido retoma pelo marcador do servidor',async()=>{
  const uidA='mr-perdido',uidB='mr-perdido-b';await seed(uidA,uidB);const tdb=ctx(TEACHER);
  await writeRevisions(tdb,{agenda:{students:[],payments:[]},assessments:{clients:[]}});
  const job=E.newJob({uid:uidA,studentId:'s-'+uidA});
  // O lote do início chega ao servidor, mas a resposta se perde e o aparelho apaga tudo o que tinha.
  await assert.rejects(E.runRemote({db:flaky(rest(TEACHER),5,'depois'),job,saveJob:()=>{},teacherUid:TEACHER}));
  let lock;await env.withSecurityRulesDisabled(async c=>{lock=(await getDoc(doc(c.firestore(),'usuarios',uidA))).data();});
  assert.equal(lock.excluindo,true,'o servidor gravou a trava');
  const again=await runUntilDone(rest(TEACHER),E.newJob({uid:uidA,studentId:'s-'+uidA}),makePushSync(tdb,()=>({agenda:{students:[],payments:[]},assessments:{clients:[]}})));
  assert.equal(again.step,'feito',again.lastError);assert.equal(again.geracao,job.geracao);await assertClean(uidA,uidB);
});

test('excluído, voltou e excluído de novo: histórico com os dois ids; restauração em aparelho novo bloqueada pelos marcadores',async()=>{
  const uidA='mr-duas',uidB='mr-duas-b';const {job,tdb}=await scenario(uidA,uidB,a=>a);assert.equal(job.step,'feito');
  await assertSucceeds(setDoc(doc(ctx(uidA),'usuarios',uidA),profile(uidA,false)));
  await assertSucceeds(updateDoc(doc(tdb,'usuarios',uidA),{ativo:true}));
  const second=await runUntilDone(rest(TEACHER),E.newJob({uid:uidA,studentId:'s-novo-'+uidA}),makePushSync(tdb,()=>({agenda:{students:[],payments:[]},assessments:{clients:[]}})));
  assert.equal(second.step,'feito',second.lastError);
  const db=rest(TEACHER);const markers=[];for(const id of await db.list('exclusoes')){const m=await db.get('exclusoes/'+id);if(m)markers.push({uid:id,...m});}
  const mine=markers.find(m=>m.uid===uidA);assert.deepEqual(mine.historicoIds,['s-'+uidA,'s-novo-'+uidA]);
  // Aparelho novo, sem lista local, restaurando um backup antigo com o PRIMEIRO id: os marcadores do servidor bloqueiam.
  const r=E.filterIncoming({state:{students:[{id:'s-'+uidA,firebaseUid:uidA}]},assessments:{clients:[{id:'x',agendaStudentId:'s-'+uidA}]},tombstones:E.tombstonesFromMarkers(markers)});
  assert.deepEqual(r.state.students,[]);assert.deepEqual(r.assessments.clients,[]);
});

test('lote de exclusão preso à versão do marcador: se o marcador muda entre a leitura e a gravação, o servidor recusa e nada é apagado',async()=>{
  const uidA='mr-versao',uidB='mr-versao-b';await seed(uidA,uidB);const tdb=ctx(TEACHER);
  await writeRevisions(tdb,{agenda:{students:[],payments:[]},assessments:{clients:[]}});
  let job=await E.runRemote({db:rest(TEACHER),job:E.newJob({uid:uidA,studentId:'s-'+uidA}),saveJob:()=>{},teacherUid:TEACHER,stopAfterStart:true});
  // Rede de verdade, mas logo antes do PRIMEIRO lote de exclusão chegar ao servidor, outra gravação muda o marcador.
  let mexeu=false;
  const fetchComCorrida=async(url,init)=>{
    if(!mexeu&&String(url).endsWith(':commit')&&/tocadoEm/.test(String(init&&init.body))){mexeu=true;
      await env.withSecurityRulesDisabled(async c=>{await updateDoc(doc(c.firestore(),'exclusoes',uidA),{tocadoEm:'outro-aparelho'});});}
    return fetch(url,init);};
  const db=E.restAdapter({base:BASE,token:token(TEACHER),fetch:fetchComCorrida});
  const r=await E.runRemote({db,job,saveJob:j=>{job=j},teacherUid:TEACHER});
  assert.equal(mexeu,true);assert.equal(r.step,'obsoleto',r.lastError);
  let s;await env.withSecurityRulesDisabled(async c=>{s=(await getDoc(doc(c.firestore(),'usuarios',uidA,'sessoes','a'.repeat(64)))).exists();});
  assert.equal(s,true,'nada foi apagado pelo lote recusado');
  // Uma nova tentativa (lê a versão nova) segue normalmente.
  const again=await runUntilDone(rest(TEACHER),E.newJob({uid:uidA,studentId:'s-'+uidA}),makePushSync(tdb,()=>({agenda:{students:[],payments:[]},assessments:{clients:[]}})));
  assert.equal(again.step,'feito',again.lastError);await assertClean(uidA,uidB);
});

test('aluno só da agenda (sem login): registro remoto; backup antigo em aparelho novo bloqueado pelo servidor',async()=>{
  const db=rest(TEACHER);assert.equal(await E.recordExcluded({db,teacherUid:TEACHER,studentId:'s-so-agenda-real'}),true);
  const ids=(await db.list('professor/'+TEACHER+'/excluidos')).map(studentId=>({studentId}));
  assert.ok(ids.some(x=>x.studentId==='s-so-agenda-real'));
  const r=E.filterIncoming({state:{students:[{id:'s-so-agenda-real',name:'Sem login'}],workoutPlans:[{id:'p',studentId:'s-so-agenda-real'}]},assessments:{clients:[]},tombstones:E.tombstonesFromExcluded(ids)});
  assert.deepEqual(r.state.students,[]);assert.deepEqual(r.state.workoutPlans,[]);
});

test('exclusões simultâneas de dois alunos diferentes: as duas terminam, sem perda do terceiro aluno',async()=>{
  const tdb=ctx(TEACHER);await seed('mr-sim-1','mr-sim-terceiro');await seed('mr-sim-2','mr-sim-terceiro');
  await writeRevisions(tdb,{agenda:{students:[],payments:[]},assessments:{clients:[]}});
  const push=makePushSync(tdb,()=>({agenda:{students:[],payments:[]},assessments:{clients:[]}}));
  const go=async uid=>{let j=E.newJob({uid,studentId:'s-'+uid});for(let i=0;i<6&&!['feito','obsoleto'].includes(j.step);i++){try{j=await E.runRemote({db:rest(TEACHER),job:j,saveJob:x=>{j=x},teacherUid:TEACHER,pushSync:push});}catch(e){}}return j;};
  const [a,b]=await Promise.all([go('mr-sim-1'),go('mr-sim-2')]);
  assert.equal(a.step,'feito',a.lastError);assert.equal(b.step,'feito',b.lastError);
  await assertClean('mr-sim-1','mr-sim-terceiro');await assertClean('mr-sim-2','mr-sim-terceiro');
});

test('sinal público: criado na conclusão; o aparelho do aluno lê sem login',async()=>{
  const {job}=await scenario('mr-pub','mr-pub-b',a=>a);assert.equal(job.step,'feito');
  const h=await E.sha256Hex('mr-pub');const r=await fetch(BASE+'/exclusoesPublicas/'+h);
  assert.equal(r.status,200);const body=await r.json();assert.deepEqual(Object.keys(body.fields),['em']);
  assert.equal((await fetch(BASE+'/exclusoesPublicas/'+await E.sha256Hex('mr-nunca-excluido'))).status,404);
});

test('revisões interrompidas e concorrência no servidor real: a revisão apagada nunca pode virar a atual',async()=>{
  const uidA='mr-orfas',uidB='mr-orfas-b';await seed(uidA,uidB);const tdb=ctx(TEACHER);
  await writeRevisions(tdb,{agenda:{students:[],payments:[]},assessments:{clients:[]}});
  const n0=await ctrlN(tdb),agora=new Date().toISOString();
  const dirty=JSON.stringify({revision:'o1',updatedAt:'x',snapshot:{agenda:{students:[{id:'s-'+uidA}]},assessments:{clients:[]}}});
  // o1: completa, com o aluno, gravada por um aparelho que leu a lista antes da exclusão e ainda vai tentar o ponteiro.
  await setDoc(doc(tdb,'professor',TEACHER,'revisoes','o1'),{partes:1,updatedAt:agora,exclusoesN:n0});await setDoc(doc(tdb,'professor',TEACHER,'revisoes','o1','partes','0'),{dado:dirty});
  // o2: incompleta, do mesmo aparelho desatualizado: sai já, sem esperar 10 minutos.
  await setDoc(doc(tdb,'professor',TEACHER,'revisoes','o2'),{partes:2,updatedAt:agora,exclusoesN:n0});await setDoc(doc(tdb,'professor',TEACHER,'revisoes','o2','partes','0'),{dado:'{"incompleta'});
  const db=rest(TEACHER);const del=db.delete;let tentou=0;
  // Concorrência: no instante entre reler o ponteiro e apagar o1, o aparelho desatualizado tenta tornar o1 a atual.
  db.delete=async p=>{if(p==='professor/'+TEACHER+'/revisoes/o1/partes/0'&&!tentou++){
    const ptr=(await getDoc(doc(tdb,'professor',TEACHER,'agenda','atual'))).data();
    await assertFails(setDoc(doc(tdb,'professor',TEACHER,'agenda','atual'),{revision:'o1',anterior:ptr.revision,partes:1,exclusoesN:n0}));
    await assertFails(setDoc(doc(tdb,'professor',TEACHER,'agenda','atual'),{revision:'o1',anterior:ptr.revision,partes:1,exclusoesN:await ctrlN(tdb)}));
    await assertFails(updateDoc(doc(tdb,'professor',TEACHER,'revisoes','o1'),{exclusoesN:await ctrlN(tdb)}));}
    return del(p);};
  let job=E.newJob({uid:uidA,studentId:'s-'+uidA});
  job=await E.runRemote({db,job,saveJob:j=>{job=j},teacherUid:TEACHER});
  assert.equal(tentou,1,'a concorrência foi simulada');assert.equal(job.step,'feito',job.lastError);await assertClean(uidA,uidB);
  assert.equal((await getDoc(doc(tdb,'professor',TEACHER,'revisoes','o1'))).exists(),false);
  assert.equal((await getDoc(doc(tdb,'professor',TEACHER,'revisoes','o2'))).exists(),false);
  assert.notEqual((await getDoc(doc(tdb,'professor',TEACHER,'agenda','atual'))).data().revision,'o1');
  await assertFails(setDoc(doc(tdb,'professor',TEACHER,'agenda','atual'),{revision:'o1',anterior:'',partes:1,exclusoesN:await ctrlN(tdb)}));
  await assertFails(setDoc(doc(tdb,'professor',TEACHER,'agenda','atual'),{revision:'nunca-existiu',anterior:'',partes:1,exclusoesN:await ctrlN(tdb)}));
  // Quem já conhece a exclusão (contador atual) e está gravando: preservada, e o ponteiro dela é aceito.
  const n1=await ctrlN(tdb);assert.equal(n1,n0+1);
  const clean=JSON.stringify({revision:'o3',updatedAt:'x',snapshot:{agenda:{students:[],payments:[]},assessments:{clients:[]}}});
  await setDoc(doc(tdb,'professor',TEACHER,'revisoes','o3'),{partes:1,updatedAt:agora,exclusoesN:n1});
  assert.deepEqual((await E.purgeRevisions({db:rest(TEACHER),teacherUid:TEACHER,studentId:'s-'+uidA,uid:uidA})),[]);
  assert.equal((await getDoc(doc(tdb,'professor',TEACHER,'revisoes','o3'))).exists(),true,'gravando agora: preservada');
  await setDoc(doc(tdb,'professor',TEACHER,'revisoes','o3','partes','0'),{dado:clean});
  const ptr=(await getDoc(doc(tdb,'professor',TEACHER,'agenda','atual'))).data();
  await assertSucceeds(setDoc(doc(tdb,'professor',TEACHER,'agenda','atual'),{revision:'o3',anterior:ptr.revision,partes:1,exclusoesN:n1}));
});

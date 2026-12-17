'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,query,where,getDoc,getDocFromServer,getDocs,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp}=require('firebase/firestore');
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
let env;
const ctx=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
const profile=(uid,active=false)=>({nome:'Aluno de teste',email:uid+'@example.invalid',whatsapp:'(69) 99999-0000',nascimento:'2000-01-01',genero:'Masculino',perfil:'aluno',ativo:active,professorId:TEACHER,criadoEm:serverTimestamp()});
const area=uid=>({version:2,professorId:TEACHER,studentId:'student-'+uid,studentUid:uid,payload:'{"version":2}',updatedAt:serverTimestamp()});
before(async()=>{
  assert.equal(process.env.GCLOUD_PROJECT||PROJECT,PROJECT);
  assert.match(process.env.FIRESTORE_EMULATOR_HOST||'',/^(127\.0\.0\.1|localhost):8089$/);
  env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../../firestore.rules'),'utf8'),host:'127.0.0.1',port:8089}});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    for(const [uid,active]of [['alice',true],['bob',true],['pending',false],['foreign',true]]){
      const p=profile(uid,active);if(uid==='foreign')p.professorId='outro-professor';
      await setDoc(doc(db,'usuarios',uid),p);
      await setDoc(doc(db,'usuarios',uid,'treinos','atual'),area(uid));
    }
    await setDoc(doc(db,'usuarios',TEACHER),{perfil:'professor',ativo:true});
    await setDoc(doc(db,'avisosAparelhos',TEACHER,'aparelhos','private-token'),{token:'fixture-only'});
  });
});
after(async()=>{await env?.cleanup();});

test('anonymous cannot read profiles, workouts, lists or push tokens',async()=>{
  const db=env.unauthenticatedContext().firestore();
  for(const p of [['usuarios','alice'],['usuarios','alice','treinos','atual'],['avisosAparelhos',TEACHER,'aparelhos','private-token']])await assertFails(getDoc(doc(db,...p)));
  await assertFails(getDocs(collection(db,'usuarios')));
});
test('student A can read own profile and workout, never student B',async()=>{
  const db=ctx('alice');
  await assertSucceeds(getDoc(doc(db,'usuarios','alice')));
  await assertSucceeds(getDoc(doc(db,'usuarios','alice','treinos','atual')));
  await assertFails(getDoc(doc(db,'usuarios','bob')));
  await assertFails(getDoc(doc(db,'usuarios','bob','treinos','atual')));
  await assertFails(getDoc(doc(db,'usuarios',TEACHER)));
  await assertFails(getDocs(collection(db,'usuarios')));
});
test('student cannot write/delete another profile or workout',async()=>{
  const db=ctx('alice');
  await assertFails(updateDoc(doc(db,'usuarios','bob'),{nome:'Alterado'}));
  await assertFails(deleteDoc(doc(db,'usuarios','bob')));
  await assertFails(setDoc(doc(db,'usuarios','bob','treinos','atual'),area('bob')));
  await assertFails(deleteDoc(doc(db,'usuarios','bob','treinos','atual')));
});
test('student cannot change role, approval or teacher association',async()=>{
  for(const uid of ['alice','pending'])for(const change of [{perfil:'professor'},{ativo:uid==='pending'},{professorId:'outro-professor'},{admin:true},{role:'admin'},{nome:'Outro nome'}]){
    await assertFails(updateDoc(doc(ctx(uid),'usuarios',uid),change));
  }
});
test('pending student reads own status but not workout; can update only pending photo',async()=>{
  const db=ctx('pending');await assertSucceeds(getDoc(doc(db,'usuarios','pending')));
  await assertFails(getDoc(doc(db,'usuarios','pending','treinos','atual')));
  await assertSucceeds(updateDoc(doc(db,'usuarios','pending'),{fotoCadastro:'data:image/jpeg;base64,/9j/2Q=='}));
  await assertFails(updateDoc(doc(db,'usuarios','pending'),{fotoCadastro:'data:image/svg+xml,<svg onload="x"/>'}));
  await assertFails(updateDoc(doc(db,'usuarios','pending'),{fotoCadastro:'data:image/jpeg;base64,PHN2Zz48L3N2Zz4='}));
  await assertFails(updateDoc(doc(db,'usuarios','alice'),{fotoCadastro:''}));
});
test('valid registration including optional photo succeeds, without allowing approval',async()=>{
  for(const uid of ['new-student','new-photo']){
    const db=ctx(uid);await assertSucceeds(getDoc(doc(db,'usuarios',uid)));
    const p=profile(uid);if(uid==='new-photo')p.fotoCadastro='data:image/jpeg;base64,/9j/2Q==';
    await assertSucceeds(setDoc(doc(db,'usuarios',uid),p));
  }
});
test('malformed or privileged registration is denied server-side',async()=>{
  const mutations=[{ativo:true},{perfil:'professor'},{professorId:'outro-professor'},{email:'someone-else@example.invalid'},{role:'admin'},{senha:'must-never-be-stored'},{nome:'x'},{whatsapp:123},{whatsapp:'----------'},{genero:'outro'},{criadoEm:'2000-01-01'},{fotoCadastro:'x'.repeat(120001)}];
  for(const [i,change]of mutations.entries()){
    const uid='invalid-'+i;await assertFails(setDoc(doc(ctx(uid),'usuarios',uid),{...profile(uid),...change}));
  }
  await assertFails(setDoc(doc(ctx('other-owner'),'usuarios','not-other-owner'),profile('other-owner')));
});
test('teacher can query the linked students and approve a pending student',async()=>{
  const db=ctx(TEACHER);
  await assertSucceeds(getDocs(query(collection(db,'usuarios'),where('professorId','==',TEACHER),where('perfil','==','aluno'))));
  await assertFails(getDocs(collection(db,'usuarios')));
  await assertFails(getDoc(doc(db,'usuarios','foreign')));
  await assertSucceeds(updateDoc(doc(db,'usuarios','new-student'),{ativo:true,tipoAluno:'presencial',aprovadoEm:serverTimestamp()}));
  await assertSucceeds(setDoc(doc(db,'usuarios','new-student','treinos','atual'),area('new-student')));
  await assertSucceeds(getDoc(doc(ctx('new-student'),'usuarios','new-student','treinos','atual')));
});
test('aprovação, suspensão e reativação preservam os registros e isolam as contas', async () => {
  const uid = 'ciclo-de-acesso';
  const student = ctx(uid), teacher = ctx(TEACHER), other = ctx('bob');
  const account = db => doc(db, 'usuarios', uid);
  const ref = (db, key) => doc(account(db), key);
  // Mesmo cliente durante as transições. Exigir resposta do servidor, sem aceitar a cópia local.
  const read = (db, key) => getDocFromServer(ref(db, key));
  const active = async () => (await getDocFromServer(account(student))).get('ativo');
  const approve = value => updateDoc(account(teacher), {ativo: value});
  const session = 'sessoes/' + 'd'.repeat(64);
  const records = ['treinos/atual', 'evolucao/atual', 'foto/atual', 'feedback/pedido', session];
  const blocked = async db => {
    for (const key of records) await assertFails(read(db, key));
  };

  await setDoc(account(student), profile(uid));
  assert.equal(await active(), false);
  const queue = await getDocs(query(collection(teacher, 'usuarios'),
    where('professorId', '==', TEACHER), where('perfil', '==', 'aluno')));
  assert.ok(queue.docs.some(row => row.id === uid && row.get('ativo') === false));
  await assertFails(updateDoc(account(student), {ativo: true}));
  await blocked(student);

  await approve(true);
  assert.equal(await active(), true);
  await setDoc(ref(teacher, 'treinos/atual'), area(uid));
  const now = new Date().toISOString();
  await setDoc(ref(teacher, 'evolucao/atual'), {
    revision: 'r1', updatedAt: now, studentId: 'student-' + uid, bloqueio: '', json: '[]'
  });
  await setDoc(ref(teacher, 'feedback/pedido'), {
    uid, professorId: TEACHER, sessao: '{}', criadoEm: now, respondido: false, resposta: ''
  });
  await setDoc(ref(student, 'foto/atual'), {
    uid, professorId: TEACHER, photo: 'data:image/jpeg;base64,/9j/2Q==',
    revision: 'foto_ciclo_de_acesso', updatedAt: now
  });
  await setDoc(ref(student, session), {
    uid, professorId: TEACHER, recordKey: 'treino-1', receivedAt: now, json: '{}'
  });
  const before = new Map();
  for (const key of records) {
    const snapshot = await read(student, key);
    assert.ok(snapshot.exists(), key);
    before.set(key, snapshot.data());
  }
  await blocked(other);

  await approve(false);
  assert.equal(await active(), false);
  await blocked(student);
  await assertFails(updateDoc(ref(student, 'feedback/pedido'), {respondido: true, resposta: 'ok'}));
  await assertFails(updateDoc(account(student), {ativo: true}));

  await approve(true);
  assert.equal(await active(), true);
  for (const key of records) assert.deepEqual((await read(student, key)).data(), before.get(key), key);
  await updateDoc(ref(student, 'feedback/pedido'), {respondido: true, resposta: 'ok'});
  await blocked(other);
});
test('workout writes require teacher, correct owner, bounded payload and server timestamp',async()=>{
  const db=ctx(TEACHER),ref=doc(db,'usuarios','alice','treinos','atual');
  await assertSucceeds(setDoc(ref,area('alice')));
  for(const change of [{studentUid:'bob'},{professorId:'other'},{payload:'x'.repeat(650001)},{updatedAt:'2026-01-01'},{extra:'forbidden'}])await assertFails(setDoc(ref,{...area('alice'),...change}));
  await assertFails(setDoc(doc(db,'usuarios','pending','treinos','atual'),area('pending')));
  await assertFails(setDoc(doc(db,'usuarios','foreign','treinos','atual'),area('foreign')));
  await assertFails(setDoc(doc(db,'usuarios','alice','treinos','other'),area('alice')));
  await assertFails(setDoc(doc(ctx('alice'),'usuarios','alice','treinos','atual'),area('alice')));
});
test('workout limit remains 650000 UTF-8 bytes, including non-ASCII text',async()=>{
  const ref=doc(ctx(TEACHER),'usuarios','alice','treinos','atual');
  const exact='á'.repeat(325000),over='á'.repeat(325001);
  assert.equal(Buffer.byteLength(exact,'utf8'),650000);
  assert.ok(over.length<650000);
  await assertSucceeds(setDoc(ref,{...area('alice'),payload:exact}));
  await assertFails(setDoc(ref,{...area('alice'),payload:over}));
});
test('teacher own document remains usable; deleting a linked profile needs the exclusion marker, without opening push tokens',async()=>{
  const db=ctx(TEACHER);
  await assertSucceeds(updateDoc(doc(db,'usuarios',TEACHER),{nome:'Professor teste'}));
  await assertFails(deleteDoc(doc(db,'usuarios',TEACHER)));
  await assertFails(getDoc(doc(db,'avisosAparelhos',TEACHER,'aparelhos','private-token')));
  await assertFails(setDoc(doc(db,'avisosAparelhos',TEACHER,'aparelhos','new'),{token:'fixture'}));
  // Desde 08/12/2026 apagar o cadastro exige o marcador exclusoes/{uid} e a trava no mesmo lote (ver exclusao-aluno.test.cjs).
  await assertFails(deleteDoc(doc(db,'usuarios','new-photo')));
  const g='3'.repeat(32),b=writeBatch(db);
  b.set(doc(db,'exclusoes','new-photo'),{uid:'new-photo',professorId:TEACHER,studentId:'st-new-photo',etapa:'iniciada',iniciadaEm:serverTimestamp(),geracao:g,historicoIds:['st-new-photo']});
  let n=0;await env.withSecurityRulesDisabled(async c=>{const s=await getDoc(doc(c.firestore(),'professor',TEACHER,'controle','exclusoes'));n=s.exists()?s.data().n:0;});
  if(n)b.update(doc(db,'professor',TEACHER,'controle','exclusoes'),{n:n+1});else b.set(doc(db,'professor',TEACHER,'controle','exclusoes'),{n:1});
  b.update(doc(db,'usuarios','new-photo'),{excluindo:true,ativo:false,exclusaoGeracao:g});
  await assertSucceeds(b.commit());
  await assertSucceeds(deleteDoc(doc(db,'usuarios','new-photo')));
});
test('unknown collections and arbitrary nested paths stay denied',async()=>{
  for(const uid of ['alice',TEACHER]){
    const db=ctx(uid);await assertFails(setDoc(doc(db,'unmapped','record'),{owner:uid}));
    await assertFails(setDoc(doc(db,'usuarios',uid,'private','record'),{owner:uid}));
  }
});

test('observed published policy already protects students; teacher profile scope differs',async()=>{
  const baseline=await initializeTestEnvironment({projectId:PROJECT+'-baseline',firestore:{host:'127.0.0.1',port:8089,rules:fs.readFileSync(path.resolve(__dirname,'../fixtures/firestore-observado-2026-11-28.rules'),'utf8')}});
  const account=uid=>baseline.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
  try{
    await baseline.withSecurityRulesDisabled(async context=>{
      for(const uid of ['alice','bob','pending','foreign']){
        const data=profile(uid,uid!=='pending');if(uid==='foreign')data.professorId='outro-professor';
        await setDoc(doc(context.firestore(),'usuarios',uid),data);
        await setDoc(doc(context.firestore(),'usuarios',uid,'treinos','atual'),area(uid));
      }
    });
    const student=account('alice'),pending=account('pending'),teacher=account(TEACHER);
    await assertSucceeds(getDoc(doc(student,'usuarios','alice')));
    await assertFails(getDoc(doc(student,'usuarios','bob')));
    await assertFails(getDoc(doc(student,'usuarios','bob','treinos','atual')));
    for(const change of [{ativo:true},{perfil:'professor'},{professorId:'other'}])await assertFails(updateDoc(doc(pending,'usuarios','pending'),change));
    await assertFails(getDoc(doc(pending,'usuarios','pending','treinos','atual')));
    await assertSucceeds(updateDoc(doc(pending,'usuarios','pending'),{fotoCadastro:'data:image/jpeg;base64,/9j/2Q=='}));
    await assertFails(updateDoc(doc(pending,'usuarios','pending'),{fotoCadastro:'data:image/jpeg;base64,PHN2Zz48L3N2Zz4='}));
    await assertSucceeds(setDoc(doc(account('new-observed'),'usuarios','new-observed'),profile('new-observed')));
    await assertFails(setDoc(doc(account('forged-observed'),'usuarios','forged-observed'),{...profile('forged-observed'),ativo:true}));
    await assertFails(getDoc(doc(baseline.unauthenticatedContext().firestore(),'usuarios','alice')));
    await assertFails(getDoc(doc(student,'avisosAparelhos',TEACHER,'aparelhos','fixture')));
    await assertSucceeds(getDocs(collection(teacher,'usuarios')));
    await assertSucceeds(getDoc(doc(teacher,'usuarios','foreign')));
    await assertSucceeds(updateDoc(doc(teacher,'usuarios','foreign'),{nome:'Mudança sintética'}));
    await assertFails(getDoc(doc(teacher,'usuarios','foreign','treinos','atual')));
    await assertFails(setDoc(doc(teacher,'usuarios','alice','treinos','atual'),{...area('alice'),payload:'á'.repeat(325001)}));
  }finally{await baseline.cleanup();}
});

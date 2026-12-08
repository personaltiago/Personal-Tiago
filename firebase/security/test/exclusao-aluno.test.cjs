'use strict';
// Exclusão definitiva do aluno (pedido do Tiago, 08/12/2026): regras do Firestore no emulador, só com dados fictícios.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,serverTimestamp}=require('firebase/firestore');
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
const H='a'.repeat(64),H2='b'.repeat(64);
let env;
const ctx=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
const prof=()=>ctx(TEACHER);
const profile=(uid,active=true)=>({nome:'Aluno fictício',email:uid+'@example.invalid',whatsapp:'(69) 99999-0000',nascimento:'2000-01-01',genero:'Masculino',perfil:'aluno',ativo:active,professorId:TEACHER,criadoEm:serverTimestamp()});
const area=uid=>({version:2,professorId:TEACHER,studentId:'st-'+uid,studentUid:uid,payload:'{"version":2}',updatedAt:serverTimestamp()});
const sessao=uid=>({uid,professorId:TEACHER,recordKey:'k',receivedAt:'2026-12-08T10:00:00Z',json:'{}'});
const feedback=uid=>({uid,professorId:TEACHER,sessao:'{}',criadoEm:'2026-12-08T10:00:00Z',respondido:false,resposta:''});
const foto=uid=>({uid,professorId:TEACHER,photo:'',revision:'r'.repeat(16),updatedAt:'2026-12-08T10:00:00Z'});
const evolucao=()=>({revision:'r1',updatedAt:'2026-12-08T10:00:00Z',studentId:'st',bloqueio:'',json:'{}'});
const marker=(uid)=>({uid,professorId:TEACHER,studentId:'st-'+uid,etapa:'iniciada',iniciadaEm:serverTimestamp()});
const CHILD=[['treinos','atual'],['sessoes',H],['sessoes',H2],['feedback','f1'],['foto','atual'],['evolucao','atual']];

async function seed(uid,{parent=true,active=true,professorId=TEACHER}={}){
  await env.withSecurityRulesDisabled(async c=>{
    const db=c.firestore();
    if(parent){const p=profile(uid,active);p.professorId=professorId;await setDoc(doc(db,'usuarios',uid),p);}
    await setDoc(doc(db,'usuarios',uid,'treinos','atual'),area(uid));
    await setDoc(doc(db,'usuarios',uid,'sessoes',H),sessao(uid));
    await setDoc(doc(db,'usuarios',uid,'sessoes',H2),sessao(uid));
    await setDoc(doc(db,'usuarios',uid,'feedback','f1'),feedback(uid));
    await setDoc(doc(db,'usuarios',uid,'foto','atual'),foto(uid));
    await setDoc(doc(db,'usuarios',uid,'evolucao','atual'),evolucao());
  });
}
async function exists(...p){let r;await env.withSecurityRulesDisabled(async c=>{r=(await getDoc(doc(c.firestore(),...p))).exists();});return r;}
async function start(uid){
  await assertSucceeds(setDoc(doc(prof(),'exclusoes',uid),marker(uid)));
  await assertSucceeds(updateDoc(doc(prof(),'usuarios',uid),{excluindo:true,ativo:false}));
}

before(async()=>{
  assert.equal(process.env.GCLOUD_PROJECT||PROJECT,PROJECT);
  env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../../firestore.rules'),'utf8'),host:'127.0.0.1',port:8089}});
  await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'usuarios',TEACHER),{perfil:'professor',ativo:true});});
});
after(async()=>{await env?.cleanup();});

test('sem exclusão iniciada: ninguém apaga histórico, foto, feedback nem o cadastro',async()=>{
  await seed('ex-a');
  for(const c of [['sessoes',H],['feedback','f1'],['foto','atual']])await assertFails(deleteDoc(doc(prof(),'usuarios','ex-a',...c)));
  await assertFails(deleteDoc(doc(prof(),'usuarios','ex-a')));
  await assertFails(deleteDoc(doc(ctx('ex-a'),'usuarios','ex-a',...['sessoes',H])));
  await assertFails(updateDoc(doc(prof(),'usuarios','ex-a'),{excluindo:true,ativo:false}));
  await assertSucceeds(getDoc(doc(ctx('ex-a'),'usuarios','ex-a','treinos','atual')));
});

test('marcador: só o professor cria, com campos fixos, nunca para aluno de outro professor',async()=>{
  await seed('ex-b');await seed('ex-alheio',{professorId:'outro-professor'});
  await assertFails(setDoc(doc(ctx('ex-b'),'exclusoes','ex-b'),marker('ex-b')));
  await assertFails(setDoc(doc(prof(),'exclusoes','ex-b'),{...marker('ex-b'),nome:'Aluno fictício'}));
  await assertFails(setDoc(doc(prof(),'exclusoes','ex-b'),{...marker('ex-b'),etapa:'concluida'}));
  await assertFails(setDoc(doc(prof(),'exclusoes','ex-alheio'),marker('ex-alheio')));
  await assertFails(setDoc(doc(prof(),'exclusoes',TEACHER),marker(TEACHER)));
  await assertSucceeds(setDoc(doc(prof(),'exclusoes','ex-b'),marker('ex-b')));
  await assertFails(deleteDoc(doc(prof(),'exclusoes','ex-b')));
  await assertFails(updateDoc(doc(ctx('ex-b'),'exclusoes','ex-b'),{etapa:'concluida'}));
});

test('durante a exclusão: aluno perde acesso e não grava; professor não regrava nem destrava',async()=>{
  await seed('ex-c');await start('ex-c');
  const a=ctx('ex-c');
  for(const c of [['treinos','atual'],['sessoes',H],['feedback','f1'],['foto','atual'],['evolucao','atual']])await assertFails(getDoc(doc(a,'usuarios','ex-c',...c)));
  await assertFails(setDoc(doc(a,'usuarios','ex-c','sessoes','c'.repeat(64)),sessao('ex-c')));
  await assertFails(setDoc(doc(a,'usuarios','ex-c','foto','atual'),foto('ex-c')));
  await assertFails(updateDoc(doc(a,'usuarios','ex-c'),{fotoCadastro:''}));
  await assertFails(updateDoc(doc(a,'usuarios','ex-c','feedback','f1'),{respondido:true,resposta:'ok'}));
  const p=prof();
  await assertFails(setDoc(doc(p,'usuarios','ex-c','treinos','atual'),area('ex-c')));
  await assertFails(setDoc(doc(p,'usuarios','ex-c','evolucao','atual'),evolucao()));
  await assertFails(setDoc(doc(p,'usuarios','ex-c','feedback','f2'),feedback('ex-c')));
  await assertFails(updateDoc(doc(p,'usuarios','ex-c'),{ativo:true}));
  await assertFails(updateDoc(doc(p,'usuarios','ex-c'),{excluindo:false}));
  await assertFails(updateDoc(doc(p,'usuarios','ex-c'),{nome:'Outro'}));
  // A sessão de login continua válida, mas o próprio marcador é o único dado que o aluno lê.
  await assertSucceeds(getDoc(doc(a,'exclusoes','ex-c')));
  await assertFails(getDoc(doc(a,'exclusoes','ex-b')));
});

test('cascata: filhos primeiro, principal por último, conclusão só sem o principal',async()=>{
  await seed('ex-d');await start('ex-d');const p=prof();
  await assertFails(updateDoc(doc(p,'exclusoes','ex-d'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
  const s=await assertSucceeds(getDocs(collection(p,'usuarios','ex-d','sessoes')));assert.equal(s.size,2);
  for(const c of CHILD)await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-d',...c)));
  await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-d')));
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-d'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
  for(const c of CHILD)assert.equal(await exists('usuarios','ex-d',...c),false);
  assert.equal(await exists('usuarios','ex-d'),false);
});

test('principal sem marcador ou sem trava não pode ser apagado (evita filhos órfãos)',async()=>{
  await seed('ex-e');const p=prof();
  await assertFails(deleteDoc(doc(p,'usuarios','ex-e')));
  await assertSucceeds(setDoc(doc(p,'exclusoes','ex-e'),marker('ex-e')));
  await assertFails(deleteDoc(doc(p,'usuarios','ex-e')));
});

test('retomada: filhos que ficaram sem o principal ainda são listados e apagados',async()=>{
  await seed('ex-orfao',{parent:false});const p=prof();
  await assertFails(deleteDoc(doc(p,'usuarios','ex-orfao','sessoes',H)));
  await assertSucceeds(setDoc(doc(p,'exclusoes','ex-orfao'),marker('ex-orfao')));
  const s=await assertSucceeds(getDocs(collection(p,'usuarios','ex-orfao','sessoes')));assert.equal(s.size,2);
  for(const c of CHILD)await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-orfao',...c)));
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-orfao'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
});

test('isolamento: excluir um aluno não abre nada de outro aluno',async()=>{
  await seed('ex-f');await seed('ex-g');await start('ex-f');const p=prof();
  for(const c of [['sessoes',H],['feedback','f1'],['foto','atual']])await assertFails(deleteDoc(doc(p,'usuarios','ex-g',...c)));
  await assertFails(deleteDoc(doc(p,'usuarios','ex-g')));
  await assertSucceeds(getDoc(doc(ctx('ex-g'),'usuarios','ex-g','treinos','atual')));
  await assertFails(getDoc(doc(ctx('ex-g'),'usuarios','ex-f')));
  await assertFails(getDoc(doc(ctx('ex-g'),'exclusoes','ex-f')));
});

test('ninguém recria o cadastro no meio da exclusão; depois, só como novo pedido pendente',async()=>{
  await seed('ex-h');await start('ex-h');const p=prof();
  for(const c of CHILD)await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-h',...c)));
  await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-h')));
  await assertFails(setDoc(doc(ctx('ex-h'),'usuarios','ex-h'),profile('ex-h',false)));
  await assertFails(setDoc(doc(p,'usuarios','ex-h'),profile('ex-h',true)));
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-h'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
  await assertFails(setDoc(doc(ctx('ex-h'),'usuarios','ex-h'),profile('ex-h',true)));
  await assertSucceeds(setDoc(doc(ctx('ex-h'),'usuarios','ex-h'),profile('ex-h',false)));
  await assertFails(getDoc(doc(ctx('ex-h'),'usuarios','ex-h','treinos','atual')));
  // Nova exclusão do mesmo uid, depois de aprovado de novo.
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-h'),{etapa:'iniciada',iniciadaEm:serverTimestamp(),studentId:'st-novo'}));
  await assertSucceeds(updateDoc(doc(p,'usuarios','ex-h'),{excluindo:true,ativo:false}));
  await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-h')));
});

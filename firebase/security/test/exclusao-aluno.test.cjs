'use strict';
// Exclusão definitiva do aluno (Tiago, 08/12/2026): regras do Firestore no emulador, só com dados fictícios.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp}=require('firebase/firestore');
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
const H='a'.repeat(64),H2='b'.repeat(64),G1='1'.repeat(32),G2='2'.repeat(32);
let env;
const ctx=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
const prof=()=>ctx(TEACHER);
const profile=(uid,active=true)=>({nome:'Aluno fictício',email:uid+'@example.invalid',whatsapp:'(69) 99999-0000',nascimento:'2000-01-01',genero:'Masculino',perfil:'aluno',ativo:active,professorId:TEACHER,criadoEm:serverTimestamp()});
const area=(uid,sid='st-'+uid)=>({version:2,professorId:TEACHER,studentId:sid,studentUid:uid,payload:'{"version":2}',updatedAt:serverTimestamp()});
const sessao=uid=>({uid,professorId:TEACHER,recordKey:'k',receivedAt:'2026-12-08T10:00:00Z',json:'{}'});
const feedback=uid=>({uid,professorId:TEACHER,sessao:'{}',criadoEm:'2026-12-08T10:00:00Z',respondido:false,resposta:''});
const foto=uid=>({uid,professorId:TEACHER,photo:'',revision:'r'.repeat(16),updatedAt:'2026-12-08T10:00:00Z'});
const evolucao=(sid='st')=>({revision:'r1',updatedAt:'2026-12-08T10:00:00Z',studentId:sid,bloqueio:'',json:'{}'});
const marker=(uid,g=G1,sid='st-'+uid)=>({uid,professorId:TEACHER,studentId:sid,etapa:'iniciada',iniciadaEm:serverTimestamp(),geracao:g,historicoIds:[sid]});
// Contador das exclusões: lido sem regras e incluído no lote (as regras exigem que suba 1 junto com o marcador).
async function ctrlN(){let n=0;await env.withSecurityRulesDisabled(async c=>{const s=await getDoc(doc(c.firestore(),'professor',TEACHER,'controle','exclusoes'));n=s.exists()?s.data().n:0;});return n;}
async function bump(b,db,by=1){const n=await ctrlN();const r=doc(db,'professor',TEACHER,'controle','exclusoes');if(n===0)b.set(r,{n:by});else b.update(r,{n:n+by});}
const lock=g=>({excluindo:true,ativo:false,exclusaoGeracao:g});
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
    await setDoc(doc(db,'usuarios',uid,'evolucao','atual'),evolucao('st-'+uid));
  });
}
async function raw(...p){let r;await env.withSecurityRulesDisabled(async c=>{const s=await getDoc(doc(c.firestore(),...p));r=s.exists()?s.data():null;});return r;}
async function startBatch(db,uid,g=G1,{withLock=true,withMarker=true,update=false,withCtrl=true,hist=null}={}){
  const b=writeBatch(db);
  if(withMarker){if(update)b.update(doc(db,'exclusoes',uid),{etapa:'iniciada',iniciadaEm:serverTimestamp(),studentId:'st-novo-'+uid,geracao:g,historicoIds:hist||['st-'+uid,'st-novo-'+uid]});else b.set(doc(db,'exclusoes',uid),marker(uid,g));}
  if(withLock)b.update(doc(db,'usuarios',uid),lock(g));
  if(withCtrl)await bump(b,db);
  return b.commit();
}
async function orphanMarker(db,uid){const b=writeBatch(db);b.set(doc(db,'exclusoes',uid),marker(uid));await bump(b,db);return b.commit();}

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
  await assertFails(updateDoc(doc(prof(),'usuarios','ex-a'),lock(G1)));
  await assertSucceeds(getDoc(doc(ctx('ex-a'),'usuarios','ex-a','treinos','atual')));
});

test('início atômico: marcador sem trava, ou trava sem marcador, é recusado; os dois juntos passam',async()=>{
  await seed('ex-b');await seed('ex-alheio',{professorId:'outro-professor'});const p=prof();
  await assertFails(startBatch(p,'ex-b',G1,{withLock:false}));
  await assertFails(startBatch(p,'ex-b',G1,{withMarker:false}));
  await assertFails(setDoc(doc(ctx('ex-b'),'exclusoes','ex-b'),marker('ex-b')));
  const b=writeBatch(p);b.set(doc(p,'exclusoes','ex-b'),marker('ex-b',G1));b.update(doc(p,'usuarios','ex-b'),lock(G2));await bump(b,p);
  await assertFails(b.commit());// gerações diferentes
  const c=writeBatch(p);c.set(doc(p,'exclusoes','ex-b'),{...marker('ex-b'),nome:'x'});c.update(doc(p,'usuarios','ex-b'),lock(G1));await bump(c,p);
  await assertFails(c.commit());// campo a mais
  const h=writeBatch(p);h.set(doc(p,'exclusoes','ex-b'),{...marker('ex-b'),historicoIds:['outro']});h.update(doc(p,'usuarios','ex-b'),lock(G1));await bump(h,p);
  await assertFails(h.commit());// histórico que não começa pelo próprio id
  await assertFails(startBatch(p,'ex-b',G1,{withCtrl:false}));// sem subir o contador
  const k=writeBatch(p);k.set(doc(p,'exclusoes','ex-b'),marker('ex-b'));k.update(doc(p,'usuarios','ex-b'),lock(G1));await bump(k,p,2);
  await assertFails(k.commit());// contador pulando 2
  await assertFails(startBatch(p,'ex-alheio'));
  await assertSucceeds(startBatch(p,'ex-b'));
  await assertFails(deleteDoc(doc(p,'exclusoes','ex-b')));
  await assertFails(updateDoc(doc(ctx('ex-b'),'exclusoes','ex-b'),{etapa:'concluida'}));
});

test('durante a exclusão: aluno perde todo acesso e não grava; professor não regrava nem destrava',async()=>{
  await seed('ex-c');await startBatch(prof(),'ex-c');
  const a=ctx('ex-c');
  for(const c of [['treinos','atual'],['sessoes',H],['feedback','f1'],['foto','atual'],['evolucao','atual']])await assertFails(getDoc(doc(a,'usuarios','ex-c',...c)));
  await assertFails(getDocs(collection(a,'usuarios','ex-c','sessoes')));
  await assertFails(setDoc(doc(a,'usuarios','ex-c','sessoes','c'.repeat(64)),sessao('ex-c')));
  await assertFails(setDoc(doc(a,'usuarios','ex-c','foto','atual'),foto('ex-c')));
  await assertFails(updateDoc(doc(a,'usuarios','ex-c'),{fotoCadastro:''}));
  await assertFails(updateDoc(doc(a,'usuarios','ex-c','feedback','f1'),{respondido:true,resposta:'ok'}));
  const p=prof();
  await assertFails(setDoc(doc(p,'usuarios','ex-c','treinos','atual'),area('ex-c')));
  await assertFails(setDoc(doc(p,'usuarios','ex-c','evolucao','atual'),evolucao()));
  await assertFails(setDoc(doc(p,'usuarios','ex-c','feedback','f2'),feedback('ex-c')));
  for(const change of [{ativo:true},{excluindo:false},{nome:'Outro'},{exclusaoGeracao:G2}])await assertFails(updateDoc(doc(p,'usuarios','ex-c'),change));
  await assertSucceeds(getDoc(doc(a,'exclusoes','ex-c')));
  await assertFails(getDoc(doc(a,'exclusoes','ex-b')));
});

test('cascata: filhos primeiro, principal por último, conclusão só sem o principal',async()=>{
  await seed('ex-d');await startBatch(prof(),'ex-d');const p=prof();
  await assertFails(updateDoc(doc(p,'exclusoes','ex-d'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
  const s=await assertSucceeds(getDocs(collection(p,'usuarios','ex-d','sessoes')));assert.equal(s.size,2);
  for(const c of CHILD)await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-d',...c)));
  await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-d')));
  // Com o marcador ainda "iniciada" a conferência lista e lê os filhos sem o principal.
  assert.equal((await assertSucceeds(getDocs(collection(p,'usuarios','ex-d','sessoes')))).size,0);
  for(const c of [['treinos','atual'],['foto','atual'],['evolucao','atual']])await assertSucceeds(getDoc(doc(p,'usuarios','ex-d',...c)));
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-d'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
  for(const c of CHILD)assert.equal(await raw('usuarios','ex-d',...c),null);
  assert.equal(await raw('usuarios','ex-d'),null);
  // Concluída, a listagem não é mais permitida: por isso o app confere ANTES de concluir.
  await assertFails(getDocs(collection(p,'usuarios','ex-d','sessoes')));
});

test('retomada: filhos que ficaram sem o principal ainda são listados e apagados',async()=>{
  await seed('ex-orfao',{parent:false});const p=prof();
  await assertFails(deleteDoc(doc(p,'usuarios','ex-orfao','sessoes',H)));
  await assertSucceeds(orphanMarker(p,'ex-orfao'));
  assert.equal((await assertSucceeds(getDocs(collection(p,'usuarios','ex-orfao','sessoes')))).size,2);
  for(const c of CHILD)await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-orfao',...c)));
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-orfao'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
});

test('isolamento: excluir um aluno não abre nada de outro aluno',async()=>{
  await seed('ex-f');await seed('ex-g');await startBatch(prof(),'ex-f');const p=prof();
  for(const c of [['sessoes',H],['feedback','f1'],['foto','atual']])await assertFails(deleteDoc(doc(p,'usuarios','ex-g',...c)));
  await assertFails(deleteDoc(doc(p,'usuarios','ex-g')));
  await assertSucceeds(getDoc(doc(ctx('ex-g'),'usuarios','ex-g','treinos','atual')));
  await assertFails(getDoc(doc(ctx('ex-g'),'exclusoes','ex-f')));
});

test('ninguém recria no meio; depois só o aluno, como pendente; professor nunca recria; id antigo bloqueado',async()=>{
  await seed('ex-h');await startBatch(prof(),'ex-h');const p=prof();
  for(const c of CHILD)await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-h',...c)));
  await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-h')));
  await assertFails(setDoc(doc(ctx('ex-h'),'usuarios','ex-h'),profile('ex-h',false)));
  await assertFails(setDoc(doc(p,'usuarios','ex-h'),profile('ex-h',true)));
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-h'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
  await assertFails(setDoc(doc(p,'usuarios','ex-h'),profile('ex-h',true)),'aparelho desatualizado do professor');
  await assertFails(setDoc(doc(ctx('ex-h'),'usuarios','ex-h'),profile('ex-h',true)));
  await assertSucceeds(setDoc(doc(ctx('ex-h'),'usuarios','ex-h'),profile('ex-h',false)));
  await assertFails(getDoc(doc(ctx('ex-h'),'usuarios','ex-h','treinos','atual')));
  // Aprovado de novo: treino e evolução com o id ANTIGO da agenda são recusados; com o id novo passam.
  await assertSucceeds(updateDoc(doc(p,'usuarios','ex-h'),{ativo:true}));
  await assertFails(setDoc(doc(p,'usuarios','ex-h','treinos','atual'),area('ex-h','st-ex-h')));
  await assertFails(setDoc(doc(p,'usuarios','ex-h','evolucao','atual'),evolucao('st-ex-h')));
  await assertSucceeds(setDoc(doc(p,'usuarios','ex-h','treinos','atual'),area('ex-h','st-novo')));
  await assertSucceeds(setDoc(doc(p,'usuarios','ex-h','evolucao','atual'),evolucao('st-novo')));
  // Nova exclusão: nova geração, no mesmo lote da trava; a geração antiga não serve; o histórico só cresce.
  await assertFails(startBatch(p,'ex-h',G1,{update:true}));
  await assertFails(startBatch(p,'ex-h',G2,{update:true,hist:['st-novo-ex-h']}));// apagaria o id antigo do histórico
  await assertSucceeds(startBatch(p,'ex-h',G2,{update:true}));
  for(const c of [['treinos','atual'],['evolucao','atual']])await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-h',...c)));
  await assertSucceeds(deleteDoc(doc(p,'usuarios','ex-h')));
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-h'),{etapa:'concluida',concluidaEm:serverTimestamp()}));
  // Voltou pela terceira vez e foi aprovado: os DOIS ids antigos continuam recusados.
  await assertSucceeds(setDoc(doc(ctx('ex-h'),'usuarios','ex-h'),profile('ex-h',false)));
  await assertSucceeds(updateDoc(doc(p,'usuarios','ex-h'),{ativo:true}));
  for(const sid of ['st-ex-h','st-novo-ex-h'])await assertFails(setDoc(doc(p,'usuarios','ex-h','treinos','atual'),area('ex-h',sid)));
  await assertSucceeds(setDoc(doc(p,'usuarios','ex-h','treinos','atual'),area('ex-h','st-terceiro')));
});

test('principal travado por outra geração não é apagado',async()=>{
  await seed('ex-i');await startBatch(prof(),'ex-i',G1);
  await env.withSecurityRulesDisabled(async c=>{await updateDoc(doc(c.firestore(),'exclusoes','ex-i'),{geracao:G2});});
  await assertFails(deleteDoc(doc(prof(),'usuarios','ex-i')));
});

test('conta sendo apagada pelo procedimento administrativo: ninguém se cadastra com o login',async()=>{
  await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'exclusoes','ex-j'),{uid:'ex-j',professorId:TEACHER,studentId:'st-ex-j',etapa:'apagando-conta',geracao:G1});});
  await assertFails(setDoc(doc(ctx('ex-j'),'usuarios','ex-j'),profile('ex-j',false)));
});

test('cópia da conta: só aceita o contador de exclusões vigente; contador só sobe de 1 em 1',async()=>{
  const p=prof();const ptr={revision:'r1',updatedAt:'x',mutationId:'m',digest:'d',partes:1,anterior:'',partesAnterior:0};const n=await ctrlN();
  await assertFails(setDoc(doc(p,'professor',TEACHER,'agenda','atual'),ptr));// app antigo
  await assertFails(setDoc(doc(p,'professor',TEACHER,'agenda','atual'),{...ptr,exclusoesN:n-1}));// montada antes da última exclusão
  const rev=doc(p,'professor',TEACHER,'revisoes','r1');
  await assertFails(setDoc(doc(p,'professor',TEACHER,'agenda','atual'),{...ptr,exclusoesN:n}));
  await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'professor',TEACHER,'revisoes','r1'),{partes:1,exclusoesN:n-1});});
  await assertFails(setDoc(doc(p,'professor',TEACHER,'agenda','atual'),{...ptr,exclusoesN:n}));
  await assertFails(updateDoc(rev,{exclusoesN:n}));
  await assertSucceeds(deleteDoc(rev));
  await assertFails(setDoc(doc(p,'professor',TEACHER,'agenda','atual'),{...ptr,exclusoesN:n}));
  await assertSucceeds(setDoc(rev,{partes:1,exclusoesN:n}));
  await assertFails(setDoc(doc(p,'professor',TEACHER,'agenda','atual'),{...ptr,partes:2,exclusoesN:n}));
  await assertSucceeds(setDoc(doc(p,'professor',TEACHER,'agenda','atual'),{...ptr,exclusoesN:n}));
  await assertFails(deleteDoc(rev));
  const c=doc(p,'professor',TEACHER,'controle','exclusoes');
  await assertFails(updateDoc(c,{n:n-1}));await assertFails(updateDoc(c,{n:n+2}));await assertFails(deleteDoc(c));
  await assertSucceeds(getDoc(doc(p,'professor',TEACHER,'agenda','atual')));
  await assertSucceeds(getDoc(rev));
  await assertFails(setDoc(doc(ctx('ex-g'),'professor',TEACHER,'agenda','atual'),{...ptr,exclusoesN:n}));
});

test('professor confere que um cadastro não existe, mas não lê o de outro professor nem de outro aluno',async()=>{
  await assertSucceeds(getDoc(doc(prof(),'usuarios','ex-nunca-existiu')));
  await seed('ex-k',{professorId:'outro-professor'});
  await assertFails(getDoc(doc(prof(),'usuarios','ex-k')));
  await assertFails(getDoc(doc(ctx('ex-g'),'usuarios','ex-nunca-existiu')));
});

test('toque do marcador (lote de exclusão preso à versão): só durante a exclusão e só o campo tocadoEm',async()=>{
  await seed('ex-t');const p=prof();await startBatch(p,'ex-t');
  await assertSucceeds(updateDoc(doc(p,'exclusoes','ex-t'),{tocadoEm:serverTimestamp()}));
  await assertFails(updateDoc(doc(p,'exclusoes','ex-t'),{tocadoEm:serverTimestamp(),geracao:G2}));
  await assertFails(updateDoc(doc(p,'exclusoes','ex-t'),{tocadoEm:'2026-01-01'}));
  await assertFails(updateDoc(doc(ctx('ex-t'),'exclusoes','ex-t'),{tocadoEm:serverTimestamp()}));
  // Toque + exclusões no mesmo lote.
  const b=writeBatch(p);b.update(doc(p,'exclusoes','ex-t'),{tocadoEm:serverTimestamp()});b.delete(doc(p,'usuarios','ex-t','sessoes',H));b.delete(doc(p,'usuarios','ex-t','feedback','f1'));
  await assertSucceeds(b.commit());
});

test('ids excluídos sem login: só no lote que sobe o contador; nunca mudam, somem nem são escritos por fora',async()=>{
  const p=prof();const ref=doc(p,'professor',TEACHER,'excluidos','st-so-agenda');
  await assertFails(setDoc(ref,{studentId:'st-so-agenda',excluidoEm:serverTimestamp()}));// sem subir o contador
  const b=writeBatch(p);b.set(ref,{studentId:'st-so-agenda',excluidoEm:serverTimestamp()});await bump(b,p);await assertSucceeds(b.commit());
  await assertFails(updateDoc(ref,{excluidoEm:serverTimestamp()}));await assertFails(deleteDoc(ref));
  const c=writeBatch(p);c.set(doc(p,'professor',TEACHER,'excluidos','outro-id'),{studentId:'diferente',excluidoEm:serverTimestamp()});await bump(c,p);
  await assertFails(c.commit());// studentId diferente do nome do documento
  await assertSucceeds(getDoc(ref));await assertFails(getDoc(doc(ctx('ex-g'),'professor',TEACHER,'excluidos','st-so-agenda')));
});

test('sinal público da exclusão: qualquer um lê um documento pelo nome; ninguém lista; só o professor grava ou apaga',async()=>{
  const h='c'.repeat(64);const anon=env.unauthenticatedContext().firestore();
  await assertFails(setDoc(doc(ctx('ex-g'),'exclusoesPublicas',h),{em:serverTimestamp()}));
  await assertFails(setDoc(doc(prof(),'exclusoesPublicas','nao-e-hash'),{em:serverTimestamp()}));
  await assertFails(setDoc(doc(prof(),'exclusoesPublicas',h),{em:serverTimestamp(),uid:'vazaria'}));
  await assertSucceeds(setDoc(doc(prof(),'exclusoesPublicas',h),{em:serverTimestamp()}));
  await assertSucceeds(getDoc(doc(anon,'exclusoesPublicas',h)));
  await assertSucceeds(getDoc(doc(anon,'exclusoesPublicas','d'.repeat(64))));// inexistente: só diz que não existe
  await assertFails(getDocs(collection(anon,'exclusoesPublicas')));
  // Nova exclusão do mesmo login: o professor atualiza só a data. Ninguém mais grava; o professor pode apagar (prazo de guarda).
  await assertSucceeds(updateDoc(doc(prof(),'exclusoesPublicas',h),{em:serverTimestamp()}));
  await assertFails(updateDoc(doc(prof(),'exclusoesPublicas',h),{em:'2020-01-01'}));
  await assertFails(updateDoc(doc(ctx('ex-g'),'exclusoesPublicas',h),{em:serverTimestamp()}));await assertFails(deleteDoc(doc(anon,'exclusoesPublicas',h)));
  await assertSucceeds(deleteDoc(doc(prof(),'exclusoesPublicas',h)));
});

'use strict';
// Regras da saída do servidor do ChatGPT (etapa 1): sessoes, feedback, evolucao e professor/. Dados FICTÍCIOS.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc}=require('firebase/firestore');
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
const H='a'.repeat(64),H2='b'.repeat(64);
let env;
const ctx=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
const sessao=(uid,extra={})=>({uid,professorId:TEACHER,recordKey:'["w1",1,2]',receivedAt:'2026-12-02T00:00:00.000Z',json:'{"workout":{}}',...extra});
const pedido=(uid,extra={})=>({uid,professorId:TEACHER,sessao:'{"id":"f1"}',criadoEm:'2026-12-02T00:00:00.000Z',respondido:false,resposta:'',...extra});
const evo=(extra={})=>({revision:'r1',updatedAt:'2026-12-02T00:00:00.000Z',studentId:'st',bloqueio:'',json:'[]',...extra});
before(async()=>{
 env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../../firestore.rules'),'utf8'),host:'127.0.0.1',port:8089}});
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();
  for(const [uid,ativo,prof] of [['sf-alice',true,TEACHER],['sf-bob',true,TEACHER],['sf-pend',false,TEACHER],['sf-outro',true,'outro-professor']])
   await setDoc(doc(db,'usuarios',uid),{perfil:'aluno',ativo,professorId:prof,nome:'Teste'});
  await setDoc(doc(db,'usuarios','sf-bob','sessoes',H),sessao('sf-bob'));
  await setDoc(doc(db,'usuarios','sf-alice','feedback','f1'),pedido('sf-alice'));
  await setDoc(doc(db,'usuarios','sf-alice','evolucao','atual'),evo());
  await setDoc(doc(db,'professor',TEACHER,'agenda','atual'),{revision:'r1'});
 });
});
after(async()=>{await env?.cleanup();});

test('sessoes: aluno aprovado cria a própria; não altera, não apaga, não cria para outro',async()=>{
 const db=ctx('sf-alice');
 await assertSucceeds(setDoc(doc(db,'usuarios','sf-alice','sessoes',H),sessao('sf-alice')));
 await assertFails(updateDoc(doc(db,'usuarios','sf-alice','sessoes',H),{json:'{}'}));
 await assertFails(deleteDoc(doc(db,'usuarios','sf-alice','sessoes',H)));
 await assertFails(setDoc(doc(db,'usuarios','sf-bob','sessoes',H2),sessao('sf-bob')));
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','sessoes','nao-hash'),sessao('sf-alice')));
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','sessoes',H2),sessao('sf-alice',{professorId:'outro'})));
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','sessoes',H2),{...sessao('sf-alice'),extra:1}));
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','sessoes',H2),sessao('sf-alice',{json:'x'.repeat(500001)})));
});
test('sessoes: pendente, aluno de outro professor e o professor não criam',async()=>{
 await assertFails(setDoc(doc(ctx('sf-pend'),'usuarios','sf-pend','sessoes',H),sessao('sf-pend')));
 await assertFails(setDoc(doc(ctx('sf-outro'),'usuarios','sf-outro','sessoes',H),sessao('sf-outro')));
 await assertFails(setDoc(doc(ctx(TEACHER),'usuarios','sf-alice','sessoes',H2),sessao('sf-alice')));
});
test('sessoes: aluno lê as suas, não as de outro; professor lê as dos alunos dele; anônimo nada',async()=>{
 await assertSucceeds(getDocs(collection(ctx('sf-bob'),'usuarios','sf-bob','sessoes')));
 await assertFails(getDocs(collection(ctx('sf-alice'),'usuarios','sf-bob','sessoes')));
 await assertFails(getDoc(doc(ctx('sf-alice'),'usuarios','sf-bob','sessoes',H)));
 await assertSucceeds(getDocs(collection(ctx(TEACHER),'usuarios','sf-bob','sessoes')));
 await assertFails(getDocs(collection(ctx(TEACHER),'usuarios','sf-outro','sessoes')));
 await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(),'usuarios','sf-bob','sessoes')));
});
test('feedback: só o professor cria, para aluno ativo dele, sem resposta',async()=>{
 await assertSucceeds(setDoc(doc(ctx(TEACHER),'usuarios','sf-bob','feedback','f9'),pedido('sf-bob')));
 await assertFails(setDoc(doc(ctx(TEACHER),'usuarios','sf-pend','feedback','f9'),pedido('sf-pend')));
 await assertFails(setDoc(doc(ctx(TEACHER),'usuarios','sf-outro','feedback','f9'),pedido('sf-outro')));
 await assertFails(setDoc(doc(ctx(TEACHER),'usuarios','sf-bob','feedback','f8'),pedido('sf-bob',{respondido:true,resposta:'{}'})));
 await assertFails(setDoc(doc(ctx('sf-bob'),'usuarios','sf-bob','feedback','f7'),pedido('sf-bob')));
});
test('feedback: aluno responde uma vez, só resposta/respondido; não mexe no de outro',async()=>{
 const db=ctx('sf-alice'),f=doc(db,'usuarios','sf-alice','feedback','f1');
 await assertSucceeds(getDoc(f));
 await assertFails(updateDoc(f,{respondido:true,resposta:'{}',sessao:'{"id":"x"}'}));
 await assertFails(updateDoc(f,{respondido:true,resposta:''}));
 await assertSucceeds(updateDoc(f,{respondido:true,resposta:'{"intensity":"Leve"}'}));
 await assertFails(updateDoc(f,{resposta:'{"intensity":"Intensa"}'}));
 await assertFails(getDoc(doc(ctx('sf-bob'),'usuarios','sf-alice','feedback','f1')));
 await assertFails(deleteDoc(f));
});
test('evolucao: só o professor grava; o aluno lê só a sua',async()=>{
 await assertSucceeds(getDoc(doc(ctx('sf-alice'),'usuarios','sf-alice','evolucao','atual')));
 await assertFails(getDoc(doc(ctx('sf-bob'),'usuarios','sf-alice','evolucao','atual')));
 await assertFails(setDoc(doc(ctx('sf-alice'),'usuarios','sf-alice','evolucao','atual'),evo({json:'[9]'})));
 await assertSucceeds(setDoc(doc(ctx(TEACHER),'usuarios','sf-bob','evolucao','atual'),evo()));
 await assertFails(setDoc(doc(ctx(TEACHER),'usuarios','sf-outro','evolucao','atual'),evo()));
 await assertFails(setDoc(doc(ctx(TEACHER),'usuarios','sf-bob','evolucao','outro'),evo()));
});
test('professor/: só o professor lê e grava a própria sincronização',async()=>{
 await assertSucceeds(getDoc(doc(ctx(TEACHER),'professor',TEACHER,'agenda','atual')));
 await assertSucceeds(setDoc(doc(ctx(TEACHER),'professor',TEACHER,'revisoes','r2','partes','0'),{dado:'x'}));
 for(const u of ['sf-alice','sf-pend'])await assertFails(getDoc(doc(ctx(u),'professor',TEACHER,'agenda','atual')));
 await assertFails(setDoc(doc(ctx('sf-alice'),'professor',TEACHER,'agenda','atual'),{revision:'x'}));
 await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'professor',TEACHER,'agenda','atual')));
});

// Etapa 3: foto de perfil do aluno.
const foto=(uid,extra={})=>({uid,professorId:TEACHER,photo:'data:image/jpeg;base64,/9j/2Q==',revision:'r'.repeat(20),updatedAt:'2026-12-02T00:00:00.000Z',...extra});
test('foto: aluno aprovado grava e troca a própria; não grava a de outro; não apaga',async()=>{
 const db=ctx('sf-alice');
 await assertSucceeds(setDoc(doc(db,'usuarios','sf-alice','foto','atual'),foto('sf-alice')));
 await assertSucceeds(setDoc(doc(db,'usuarios','sf-alice','foto','atual'),foto('sf-alice',{revision:'s'.repeat(20)})));
 await assertSucceeds(getDoc(doc(db,'usuarios','sf-alice','foto','atual')));
 await assertFails(setDoc(doc(db,'usuarios','sf-bob','foto','atual'),foto('sf-bob')));
 await assertFails(getDoc(doc(db,'usuarios','sf-bob','foto','atual')));
 await assertFails(deleteDoc(doc(db,'usuarios','sf-alice','foto','atual')));
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','foto','outra'),foto('sf-alice')));
});
test('foto: formato e tamanho conferidos; pendente e professor não gravam; professor lê',async()=>{
 const db=ctx('sf-alice');
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','foto','atual'),foto('sf-alice',{photo:'data:image/png;base64,AAAA'})));
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','foto','atual'),foto('sf-alice',{photo:'data:image/jpeg;base64,'+'A'.repeat(160000)})));
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','foto','atual'),{...foto('sf-alice'),extra:1}));
 await assertFails(setDoc(doc(db,'usuarios','sf-alice','foto','atual'),foto('sf-alice',{professorId:'outro'})));
 await assertFails(setDoc(doc(ctx('sf-pend'),'usuarios','sf-pend','foto','atual'),foto('sf-pend')));
 await assertFails(setDoc(doc(ctx(TEACHER),'usuarios','sf-alice','foto','atual'),foto('sf-alice')));
 await assertSucceeds(getDoc(doc(ctx(TEACHER),'usuarios','sf-alice','foto','atual')));
});

// Etapa 3: sons do treino — alunos aprovados do professor só leem; ninguém além do professor grava.
test('sons: aluno aprovado lê; pendente, aluno de outro professor e anônimo não; aluno não grava',async()=>{
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();
  await setDoc(doc(db,'professor',TEACHER,'audios','rest'),{kind:'rest',revision:'r'.repeat(20)});
  await setDoc(doc(db,'professor',TEACHER,'audiopartes','rest-'+'r'.repeat(20)+'-0'),{dado:'AAAA'});});
 await assertSucceeds(getDoc(doc(ctx('sf-alice'),'professor',TEACHER,'audios','rest')));
 await assertSucceeds(getDoc(doc(ctx('sf-alice'),'professor',TEACHER,'audiopartes','rest-'+'r'.repeat(20)+'-0')));
 await assertFails(getDoc(doc(ctx('sf-pend'),'professor',TEACHER,'audios','rest')));
 await assertFails(getDoc(doc(ctx('sf-outro'),'professor',TEACHER,'audios','rest')));
 await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'professor',TEACHER,'audios','rest')));
 await assertFails(setDoc(doc(ctx('sf-alice'),'professor',TEACHER,'audios','rest'),{kind:'rest'}));
 await assertFails(setDoc(doc(ctx('sf-alice'),'professor',TEACHER,'audiopartes','x'),{dado:'A'}));
 await assertFails(getDoc(doc(ctx('sf-alice'),'professor',TEACHER,'agenda','atual')));
 await assertSucceeds(setDoc(doc(ctx(TEACHER),'professor',TEACHER,'audios','pause'),{kind:'pause'}));
});

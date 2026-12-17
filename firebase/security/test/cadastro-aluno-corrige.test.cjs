'use strict';
// Aluno aprovado corrige o próprio cadastro (nome, WhatsApp e nascimento) — pedido do Tiago, 17/12/2026 (1.12.382).
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,updateDoc,serverTimestamp,Timestamp}=require('firebase/firestore');
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
let env;
const ctx=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
const profile=(uid,active)=>({nome:'Aluna de teste',email:uid+'@example.invalid',whatsapp:'(69) 99999-0000',nascimento:'2000-01-01',genero:'Feminino',perfil:'aluno',ativo:active,professorId:TEACHER,criadoEm:Timestamp.fromMillis(Date.UTC(2026,0,1))});
const ok={nome:'Aluna Corrigida de Teste',whatsapp:'(69) 98888-1111',nascimento:'1999-02-03'};
before(async()=>{
  assert.equal(process.env.GCLOUD_PROJECT||PROJECT,PROJECT);
  assert.match(process.env.FIRESTORE_EMULATOR_HOST||'',/^(127\.0\.0\.1|localhost):8089$/);
  env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../../firestore.rules'),'utf8'),host:'127.0.0.1',port:8089}});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    for(const uid of ['corr-ativa','corr-ativa-2','corr-invalida','corr-outra'])await setDoc(doc(db,'usuarios',uid),profile(uid,true));
    await setDoc(doc(db,'usuarios','corr-pendente'),profile('corr-pendente',false));
    await setDoc(doc(db,'usuarios','corr-estrangeira'),{...profile('corr-estrangeira',true),professorId:'outro-professor'});
    await setDoc(doc(db,'usuarios','corr-excluindo'),{...profile('corr-excluindo',false),excluindo:true,exclusaoGeracao:'g1'});
    await setDoc(doc(db,'usuarios','corr-marcador'),profile('corr-marcador',true));
    await setDoc(doc(db,'exclusoes','corr-marcador'),{uid:'corr-marcador',professorId:TEACHER,studentId:'s1',etapa:'iniciada',iniciadaEm:Timestamp.now(),geracao:'g1',historicoIds:['s1']});
  });
});
after(async()=>{await env?.cleanup();});

test('aluno aprovado corrige nome, WhatsApp e nascimento com o horário do servidor',async()=>{
  const db=ctx('corr-ativa');
  await assertSucceeds(updateDoc(doc(db,'usuarios','corr-ativa'),{...ok,dadosAlteradosEm:serverTimestamp()}));
  const data=(await assertSucceeds(getDoc(doc(db,'usuarios','corr-ativa')))).data();
  assert.equal(data.nome,ok.nome);assert.equal(data.whatsapp,ok.whatsapp);assert.equal(data.nascimento,ok.nascimento);
  assert.equal(data.email,'corr-ativa@example.invalid');assert.equal(data.ativo,true);
  // Corrigir de novo (só o telefone) também vale.
  await assertSucceeds(updateDoc(doc(db,'usuarios','corr-ativa'),{whatsapp:'69988881112',dadosAlteradosEm:serverTimestamp()}));
});
test('sem dadosAlteradosEm do servidor a correção é recusada',async()=>{
  const db=ctx('corr-ativa-2');
  await assertFails(updateDoc(doc(db,'usuarios','corr-ativa-2'),ok));
  await assertFails(updateDoc(doc(db,'usuarios','corr-ativa-2'),{...ok,dadosAlteradosEm:Timestamp.fromMillis(Date.UTC(2030,0,1))}));
  await assertFails(updateDoc(doc(db,'usuarios','corr-ativa-2'),{...ok,dadosAlteradosEm:'agora'}));
});
test('o aluno nunca altera e-mail, aprovação, perfil, professor, gênero ou foto, nem com a correção',async()=>{
  const db=ctx('corr-ativa-2');
  for(const change of [{email:'outro@example.invalid'},{ativo:false},{perfil:'professor'},{professorId:'outro-professor'},{genero:'Masculino'},{fotoCadastro:''},{excluindo:true},{admin:true},{criadoEm:serverTimestamp()}])
    await assertFails(updateDoc(doc(db,'usuarios','corr-ativa-2'),{...ok,...change,dadosAlteradosEm:serverTimestamp()}));
});
test('valores fora das regras do cadastro são recusados',async()=>{
  const db=ctx('corr-invalida');
  for(const change of [{nome:'x'},{nome:'x'.repeat(121)},{nome:12},{whatsapp:'123'},{whatsapp:'(69) 9999-00000000'},{whatsapp:''},{nascimento:'03/02/1999'},{nascimento:''},{nascimento:19990203}])
    await assertFails(updateDoc(doc(db,'usuarios','corr-invalida'),{...ok,...change,dadosAlteradosEm:serverTimestamp()}));
});
test('pendente, de outro professor, em exclusão ou a conta de outro aluno: recusado',async()=>{
  for(const uid of ['corr-pendente','corr-estrangeira','corr-excluindo','corr-marcador'])
    await assertFails(updateDoc(doc(ctx(uid),'usuarios',uid),{...ok,dadosAlteradosEm:serverTimestamp()}));
  await assertFails(updateDoc(doc(ctx('corr-ativa'),'usuarios','corr-outra'),{...ok,dadosAlteradosEm:serverTimestamp()}));
});
test('o professor continua podendo corrigir o cadastro do aluno vinculado',async()=>{
  await assertSucceeds(updateDoc(doc(ctx(TEACHER),'usuarios','corr-outra'),{nome:'Nome Corrigido Pelo Professor',whatsapp:'(69) 97777-2222',nascimento:'1998-04-05'}));
});

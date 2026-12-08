'use strict';
// Compatibilidade do 1.12.360 com as regras ATUAIS do Firestore (as da main no 1.12.359), antes de publicar as novas.
// Ordem de implantação combinada: primeiro o app novo, depois as regras novas. Este teste roda o código real do app
// (ponte da sincronização + motor da exclusão + limpeza do aluno) contra essas regras, num projeto separado do emulador.
// Dados FICTÍCIOS. Limite: as regras publicadas no console não foram conferidas daqui; usa-se a cópia da main.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,serverTimestamp}=require('firebase/firestore');
const E=require(path.resolve(__dirname,'../../../tools/exclusao-aluno/exclusao-aluno.js'));
const PROJECT='demo-agenda-compat',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1',ORIGEM='https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';
const PROD='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/',EMU='http://127.0.0.1:8089/v1/projects/'+PROJECT+'/';
const BASE=EMU+'databases/(default)/documents';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const token=uid=>{const t=Math.floor(Date.now()/1000);return b64({alg:'none',typ:'JWT'})+'.'+b64({iss:'https://securetoken.google.com/'+PROJECT,aud:PROJECT,auth_time:t,user_id:uid,sub:uid,iat:t,exp:t+3600,email:uid+'@example.invalid',email_verified:true,firebase:{identities:{},sign_in_provider:'custom'}})+'.';};
let env,janela;
const raw=async(...p)=>{let r;await env.withSecurityRulesDisabled(async c=>{const s=await getDoc(doc(c.firestore(),...p));r=s.exists()?s.data():null;});return r;};
before(async()=>{
  env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../fixtures/firestore-main-1.12.359.rules'),'utf8'),host:'127.0.0.1',port:8089}});
  await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();
    await setDoc(doc(db,'usuarios',TEACHER),{perfil:'professor',ativo:true});
    await setDoc(doc(db,'usuarios','cp-ana'),{nome:'Fictícia',email:'cp-ana@example.invalid',whatsapp:'(69) 99999-0000',nascimento:'2000-01-01',genero:'Feminino',perfil:'aluno',ativo:true,professorId:TEACHER,criadoEm:serverTimestamp()});
    await setDoc(doc(db,'usuarios','cp-ana','treinos','atual'),{version:2,professorId:TEACHER,studentId:'s-ana',studentUid:'cp-ana',payload:'{}',updatedAt:serverTimestamp()});
    await setDoc(doc(db,'usuarios','cp-ana','sessoes','a'.repeat(64)),{uid:'cp-ana',professorId:TEACHER,recordKey:'k',receivedAt:'x',json:'{}'});});
  // O app de verdade: motor + ponte, com o Firestore de produção trocado pelo emulador com as regras atuais.
  janela={location:{origin:'https://agenda-personal-bdb58.web.app'},fetch:(u,i)=>fetch(typeof u==='string'&&u.startsWith(PROD)?EMU+u.slice(PROD.length):u,i)};
  for(const f of ['tools/exclusao-aluno/exclusao-aluno.js','tools/servidor-firebase/ponte.js'])new Function('window','globalThis',fs.readFileSync(path.resolve(__dirname,'../../..',f),'utf8'))(janela,janela);
});
after(async()=>{await env?.cleanup();});
const ponte=async(uid,rota,body,metodo='POST')=>{const r=await janela.fetch(ORIGEM+rota,{method:metodo,headers:{Authorization:'Bearer '+token(uid),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,body:await r.json()};};

test('regras atuais: a sincronização da agenda do professor continua funcionando com o app novo',async()=>{
  const snap={agenda:{students:[{id:'s-ana',name:'Fictícia',firebaseUid:'cp-ana'},{id:'s-bia',name:'Bia'}],payments:[{id:'p',studentId:'s-ana',paidAt:'2026-11-01'}]},assessments:{clients:[]}};
  const r=await ponte(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:null,mutationId:'compat-mutacao-000001',snapshot:snap});
  assert.equal(r.status,201,JSON.stringify(r.body));
  const g=await ponte(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');
  assert.equal(g.status,200,JSON.stringify(g.body));assert.deepEqual(g.body.snapshot.agenda.students.map(s=>s.id),['s-ana','s-bia']);
});

test('regras atuais: a exclusão de aluno com login é recusada pelo servidor e NADA é apagado',async()=>{
  const db=E.restAdapter({base:BASE,token:token(TEACHER)});
  await assert.rejects(E.runRemote({db,job:E.newJob({uid:'cp-ana',studentId:'s-ana'}),saveJob:()=>{},teacherUid:TEACHER,stopAfterStart:true}),e=>e.status===403);
  const u=await raw('usuarios','cp-ana');assert.equal(u.ativo,true);assert.equal(u.excluindo,undefined);
  assert.ok(await raw('usuarios','cp-ana','sessoes','a'.repeat(64)));assert.equal(await raw('exclusoes','cp-ana'),null);
});

test('regras atuais: a verificação prévia consegue conferir o login do aluno',async()=>{
  const u=await E.restAdapter({base:BASE,token:token(TEACHER)}).get('usuarios/cp-ana');
  assert.equal(u.perfil,'aluno');assert.equal(u.professorId,TEACHER);
});

test('regras atuais: o aparelho do aluno não apaga nada (marcador e sinal público ainda não são legíveis)',async()=>{
  let wiped=0;const storage={cleanedAt:async()=>'',wipe:async()=>{wiped++},setCleanedAt:async()=>{}};
  const r=await E.studentCheck({db:E.restAdapter({base:BASE,token:token('cp-ana')}),uid:'cp-ana',storage});
  assert.equal(wiped,0);assert.equal(r.wiped,false);
  const pub=await fetch(BASE+'/exclusoesPublicas/'+await E.sha256Hex('cp-ana'));assert.notEqual(pub.status,200);
  // O aluno continua usando o app normalmente.
  assert.equal((await fetch(BASE+'/usuarios/cp-ana/treinos/atual',{headers:{Authorization:'Bearer '+token('cp-ana')}})).status,200);
});

test('regras atuais: a lista de exclusões do servidor é negada e o app segue sem ela',async()=>{
  const db=E.restAdapter({base:BASE,token:token(TEACHER)});
  await assert.rejects(db.list('exclusoes'),e=>e.status===403);
  assert.deepEqual(await db.list('professor/'+TEACHER+'/excluidos'),[]);
});

// Limite do emulador (diagnosticado no CI em 08/12/2026): a pré-condição de versão passada na URL do PATCH
// (currentDocument.updateTime) é lida como "versão 0" e toda troca de ponteiro com base é recusada. A ponte do 1.12.359,
// em uso, faz o mesmo aqui. Por isso a segunda sincronização é comparada com a do 1.12.359 em vez de exigir 201.
test('regras atuais: a segunda sincronização tem o MESMO resultado da ponte do 1.12.359 (sem regressão)',async()=>{
  const j2={location:{origin:'https://agenda-personal-bdb58.web.app'},fetch:(u,i)=>fetch(typeof u==='string'&&u.startsWith(PROD)?EMU+u.slice(PROD.length):u,i)};
  new Function('window','globalThis',fs.readFileSync(path.resolve(__dirname,'../../../tools/exclusao-aluno/ponte-359.js'),'utf8'))(j2,j2);
  const antiga=async(rota,body,metodo='POST')=>{const r=await j2.fetch(ORIGEM+rota,{method:metodo,headers:{Authorization:'Bearer '+token(TEACHER),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,body:await r.json()};};
  const snap={agenda:{students:[{id:'s-bia',name:'Bia'}]},assessments:{clients:[]}};
  const g1=await ponte(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');
  const nova=await ponte(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:g1.body.revision,mutationId:'compat-nova-00000002',snapshot:snap});
  const g2=await antiga('/api/teacher-agenda?format=2',undefined,'GET');
  const velha=await antiga('/api/teacher-agenda',{version:2,baseRevision:g2.body.revision,mutationId:'compat-velha-0000003',snapshot:snap});
  console.log('segunda sincronização no emulador: 1.12.360 '+nova.status+' · 1.12.359 '+velha.status);
  assert.equal(nova.status,velha.status,JSON.stringify({nova:nova.body,velha:velha.body}));
  // E a revisão atual continua legível (nada foi apagado por engano na recusa).
  const g3=await ponte(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');assert.equal(g3.status,200);assert.equal(g3.body.revision,g1.body.revision);
});

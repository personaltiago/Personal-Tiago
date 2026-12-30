'use strict';
// usuarios/{uid}/pet/atual: as regras do repositório e o bloco ap-pet-na-conta (1.12.426), sem cópia, contra o emulador oficial. Dados FICTÍCIOS.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing'),{doc,setDoc,getDoc,deleteDoc,updateDoc}=require('firebase/firestore');
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1',RAIZ=path.resolve(__dirname,'../../..');
const PROD='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/',EMU='http://127.0.0.1:8089/v1/projects/'+PROJECT+'/';
const BLOCO=fs.readFileSync(path.join(RAIZ,'tools/pet-na-conta-426/bloco.js'),'utf8');
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const token=uid=>{const t=Math.floor(Date.now()/1000);return b64({alg:'none',typ:'JWT'})+'.'+b64({iss:'https://securetoken.google.com/'+PROJECT,aud:PROJECT,auth_time:t,user_id:uid,sub:uid,iat:t,exp:t+3600,firebase:{identities:{},sign_in_provider:'password'}})+'.'};
let env;const ctx=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
const dado=(uid,x={})=>({uid,revision:'r'.repeat(20),updatedAt:'2026-12-30T00:00:00.000Z',visivel:'',json:'{"schema":1}',...x}),ref=(q,uid,id='atual')=>doc(ctx(q),'usuarios',uid,'pet',id);
before(async()=>{
 env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.join(RAIZ,'firebase/firestore.rules'),'utf8'),host:'127.0.0.1',port:8089}});
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();for(const [uid,x] of [['pc-ana',{ativo:true}],['pc-bia',{ativo:true}],['pc-rui',{ativo:true}],['pc-pend',{ativo:false}],['pc-exc',{ativo:false,excluindo:true}]])await setDoc(doc(db,'usuarios',uid),{perfil:'aluno',professorId:TEACHER,nome:'Teste',...x});
  await setDoc(doc(db,'usuarios','pc-exc','pet','atual'),dado('pc-exc'));await setDoc(doc(db,'exclusoes','pc-exc'),{etapa:'iniciada',geracao:'g1',professorId:TEACHER,studentId:'s'})});
});
after(async()=>{await env?.cleanup()});
test('só o próprio aluno aprovado grava e lê; formato conferido; ele não apaga',async()=>{
 await assertSucceeds(getDoc(ref('pc-ana','pc-ana')));await assertSucceeds(setDoc(ref('pc-ana','pc-ana'),dado('pc-ana')));await assertSucceeds(setDoc(ref('pc-ana','pc-ana'),dado('pc-ana',{visivel:'false'})));await assertSucceeds(getDoc(ref('pc-ana','pc-ana')));
 await assertFails(deleteDoc(ref('pc-ana','pc-ana')));await assertFails(setDoc(ref('pc-ana','pc-ana','outro'),dado('pc-ana')));
 for(const x of [{uid:'pc-bia'},{extra:'1'},{visivel:'talvez'},{json:''},{json:'x'.repeat(300001)},{json:1},{revision:'curta'},{updatedAt:'x'.repeat(41)}])await assertFails(setDoc(ref('pc-ana','pc-ana'),dado('pc-ana',x)));
 const {json,...sem}=dado('pc-ana');await assertFails(setDoc(ref('pc-ana','pc-ana'),sem));
});
test('outro aluno, pendente, sem login e o professor (fora da exclusão) não alcançam',async()=>{
 for(const q of ['pc-bia',TEACHER]){await assertFails(getDoc(ref(q,'pc-ana')));await assertFails(setDoc(ref(q,'pc-ana'),dado('pc-ana')));await assertFails(deleteDoc(ref(q,'pc-ana')))}
 await assertFails(setDoc(ref('pc-pend','pc-pend'),dado('pc-pend')));const anon=env.unauthenticatedContext().firestore();await assertFails(getDoc(doc(anon,'usuarios','pc-ana','pet','atual')));
});
test('na exclusão: o aluno perde o acesso e o professor confere e apaga',async()=>{
 await assertFails(getDoc(ref('pc-exc','pc-exc')));await assertFails(updateDoc(ref('pc-exc','pc-exc'),{visivel:'true'}));await assertSucceeds(getDoc(ref(TEACHER,'pc-exc')));await assertSucceeds(deleteDoc(ref(TEACHER,'pc-exc')));
});
// O bloco no servidor: aqui importam o formato da gravação, as travas de versão e o endereço. A junção com o modelo real está em equipe/testes/pet-na-conta.
function aparelho(uid,pet){
 const guarda=new Map(),loja=new Map(),log=[];if(pet)loja.set('agenda_demo_pet_v1',JSON.stringify(pet));let antesDeGravar=null;const vazio=()=>({schema:1,species:'',name:'Nino',goal:3,xp:0,xpSpent:0,coins:0,colors:{},poses:{},owned:[],food:{},equipped:{},dyes:{},rewards:[],weeks:{},events:[],messageRotation:{}});
 const guardaAp={getItem:k=>loja.get(k)??null,setItem:(k,v)=>loja.set(k,v),removeItem:k=>loja.delete(k)};
 const w={APMascotModel:{fresh:vazio,read:s=>({...vazio(),...JSON.parse(JSON.stringify(s||{}))}),catalog:[]},__AP_STUDENT_CONTEXT:{role:'student',storageId:uid,area:{enabled:true}},navigator:{onLine:true},AbortSignal,crypto,Date,JSON,Math,Number,Map,Set,Object,Array,
  localStorage:{getItem:k=>guarda.get(k)??null,setItem:(k,v)=>guarda.set(k,String(v))},APstudentStorage:guardaAp,APStudentPet:{read:()=>null,save:s=>{loja.set('agenda_demo_pet_v1',JSON.stringify({...s,petRevision:Date.now()}));return true}},
  APaccounts:{getPhotoToken:async()=>token(uid)},document:{hidden:false,getElementById:()=>null,addEventListener(){}},addEventListener(){},setInterval(){},
  fetch:async(u,i)=>{assert.ok(u.startsWith(PROD));if(i.method==='POST'&&antesDeGravar){const f=antesDeGravar;antesDeGravar=null;await f()}const r=await fetch(u.replace(PROD,EMU),i.body?{...i,body:i.body.replace('agenda-personal-bdb58',PROJECT)}:i);log.push(i.method+' '+r.status);return r}};
 w.window=w;vm.runInNewContext(BLOCO,w);return {log,pet:()=>JSON.parse(loja.get('agenda_demo_pet_v1')||'null'),mexe:f=>loja.set('agenda_demo_pet_v1',JSON.stringify(f(JSON.parse(loja.get('agenda_demo_pet_v1'))))),disputa:f=>{antesDeGravar=f},confere:()=>w.APPetNaConta.conferir()};
}
const calmo=async a=>{for(let n=0,v=-1;n<100;n++){await new Promise(r=>setTimeout(r,80));if(a.log.length&&a.log.length===v)return;v=a.log.length}};
const P={schema:1,species:'kitten',name:'Mimi',goal:3,xp:300,xpSpent:0,coins:100,colors:{},poses:{},owned:[],food:{},equipped:{},dyes:{},rewards:[],weeks:{},events:[],messageRotation:{},petRevision:5};
test('o bloco cria, outro aparelho recebe, e gravações ao mesmo tempo se juntam',async()=>{
 const a=aparelho('pc-rui',P);await calmo(a);assert.deepEqual(a.log,['GET 404','POST 200']);
 const b=aparelho('pc-rui');await calmo(b);assert.equal(b.pet().name,'Mimi');assert.equal(b.pet().xp,300);assert.deepEqual(b.log,['GET 200']);
 a.mexe(s=>({...s,name:'Tigre',petRevision:Date.now()+1}));b.mexe(s=>({...s,xp:s.xp+50,petRevision:Date.now()+2}));b.log.length=0;a.log.length=0;
 a.disputa(()=>b.confere());await a.confere();
 assert.deepEqual(b.log,['GET 200','POST 200']);assert.deepEqual(a.log.map(x=>x.replace(/4\d\d/,'4xx')),['GET 200','POST 4xx','GET 200','POST 200']);assert.equal(a.pet().name,'Tigre');assert.equal(a.pet().xp,350);
 await b.confere();assert.equal(b.pet().name,'Tigre');assert.equal(b.pet().xp,350);
});
test('cadastro pendente: recusado, e o pet do aparelho não muda',async()=>{const a=aparelho('pc-pend',P);await calmo(a);assert.deepEqual(a.log,['GET 403']);assert.deepEqual(a.pet(),P)});

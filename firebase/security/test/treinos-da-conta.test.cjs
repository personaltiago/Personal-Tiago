'use strict';
// O bloco ap-treinos-da-conta (1.12.425), sem cópia, contra o emulador oficial com as regras do repositório. Dados FICTÍCIOS.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing'),{doc,setDoc}=require('firebase/firestore');
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1',RAIZ=path.resolve(__dirname,'../../..');
const PROD='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/',EMU='http://127.0.0.1:8089/v1/projects/'+PROJECT+'/';
const BLOCO=fs.readFileSync(path.join(RAIZ,'tools/treinos-da-conta-425/bloco.js'),'utf8');
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const token=uid=>{const t=Math.floor(Date.now()/1000);return b64({alg:'none',typ:'JWT'})+'.'+b64({iss:'https://securetoken.google.com/'+PROJECT,aud:PROJECT,auth_time:t,user_id:uid,sub:uid,iat:t,exp:t+3600,firebase:{identities:{},sign_in_provider:'password'}})+'.'};
const DIA=86400000,T0=Date.now()-200*DIA;let env;
const treino=n=>({id:'w'+n%3,startedAt:T0+n*DIA,finishedAt:T0+n*DIA+3600000,incomplete:false,workoutName:'Treino '+n,exerciseRecords:[{exerciseId:'e',name:'Agachamento',done:[true],loads:[n],reps:'10'}]});
const sessao=(uid,n,em)=>({uid,professorId:TEACHER,recordKey:'k'+n,receivedAt:new Date(em??T0+n*DIA+3700000).toISOString(),json:JSON.stringify({workout:treino(n)})});
const id=n=>n.toString(16).padStart(64,'0');
const grava=lista=>env.withSecurityRulesDisabled(async c=>{for(const [uid,n,em] of lista)await setDoc(doc(c.firestore(),'usuarios',uid,'sessoes',id(n)),sessao(uid,n,em))});
before(async()=>{
 env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.join(RAIZ,'firebase/firestore.rules'),'utf8'),host:'127.0.0.1',port:8089}});
 await env.withSecurityRulesDisabled(async c=>{for(const [uid,ativo] of [['tc-ana',true],['tc-bia',true],['tc-pend',false]])await setDoc(doc(c.firestore(),'usuarios',uid),{perfil:'aluno',ativo,professorId:TEACHER,nome:'Teste'})});
 // 120 treinos: passa de duas páginas; 60 com o mesmo horário de chegada, para a virada de página cair no empate.
 await grava([...Array.from({length:120},(_,n)=>['tc-ana',n,n<60?T0:undefined]),['tc-bia',500]]);
});
after(async()=>{await env?.cleanup()});
function aparelho(logado,dono=logado,guarda=new Map()){
 const loja=new Map(),status=[];let consultas=0;
 const w={__AP_STUDENT_CONTEXT:{role:'student',storageId:dono,area:{enabled:true}},navigator:{onLine:true},AbortSignal,Date,JSON,Math,Number,Map,Set,
  localStorage:{getItem:k=>guarda.get(k)??null,setItem:(k,v)=>guarda.set(k,String(v))},APstudentStorage:{setItem:(k,v)=>loja.set(k,v)},exStorageKey:()=>'x',exStore:()=>JSON.parse(loja.get('x')||'{"active":{},"history":[]}'),
  APaccounts:{getPhotoToken:async()=>token(logado)},APloadWorkoutSync:async()=>{},APStudentProgressModel:{normalize:r=>({...r,durationMs:1})},toast:()=>{},document:{hidden:false,body:{dataset:{}},addEventListener(){}},addEventListener(){},setInterval(){},
  fetch:async(u,i)=>{assert.ok(u.startsWith(PROD));assert.ok(u.endsWith(':runQuery'));consultas++;const r=await fetch(u.replace(PROD,EMU),i);status.push(r.status);return r}};
 w.window=w;vm.runInNewContext(BLOCO,w);
 const parado=async()=>{for(let n=0;n<200;n++){const a=status.length;await new Promise(r=>setTimeout(r,60));if(status.length&&a===status.length&&consultas===status.length)return}};
 return {w,guarda,status,parado,historico:()=>w.exStore().history};
}
test('traz todas as páginas da própria conta, sem repetir nem pular no empate de horário',async()=>{
 const a=aparelho('tc-ana');await a.parado();const h=a.historico();
 assert.equal(h.length,120);assert.equal(new Set(h.map(r=>r.workoutName)).size,120);assert.deepEqual(a.status,[200,200,200]);
 assert.ok(h.every((r,i)=>!i||h[i-1].finishedAt>=r.finishedAt));assert.equal(h[0].exerciseRecords[0].loads[0],119);
});
test('na vez seguinte lê só o que chegou depois',async()=>{
 const a=aparelho('tc-ana');await a.parado();await grava([['tc-ana',130,Date.now()-1000]]);
 const b=aparelho('tc-ana','tc-ana',new Map(a.guarda));await b.parado();
 // Histórico vazio de propósito: o que aparece é exatamente o que a segunda leitura buscou.
 assert.deepEqual(b.status,[200]);assert.ok(b.historico().some(r=>r.workoutName==='Treino 130'));assert.ok(b.historico().length<=4); // os da folga de 48 horas e o novo
});
test('não lê a conta de outro aluno, e cadastro pendente é recusado',async()=>{
 const outro=aparelho('tc-ana','tc-bia');await outro.parado();assert.deepEqual(outro.status,[403]);assert.equal(outro.historico().length,0);
 const p=aparelho('tc-pend');await p.parado();assert.deepEqual(p.status,[403]);assert.equal(p.guarda.size,0);
});

import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {paymentWorker} from '../scripts/build-payment-worker.mjs';
const TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
const temporary=mkdtempSync(join(tmpdir(),'agenda-payment-'));
try{
 const source=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8');
 const patched=paymentWorker(source);
 assert.throws(()=>paymentWorker(patched),/verificação de vínculo mudou/);
 const file=join(temporary,'worker.mjs');
 writeFileSync(file,patched.replace("'./aquarium.js'",JSON.stringify(new URL('../worker/aquarium.js',import.meta.url).href)));
 const {createHandler}=await import(pathToFileURL(file).href);
 let blocked=true;
 const fetcher=async(url,options)=>{
  if(url.includes('accounts:lookup'))return Response.json({users:[{localId:'aluno-ensaio'}]});
  assert.equal(new URL(url).hostname,'firestore.googleapis.com');
  return Response.json({fields:{perfil:{stringValue:'aluno'},professorId:{stringValue:TEACHER},ativo:{booleanValue:true},agendaAccess:{mapValue:{fields:{blocked:{booleanValue:blocked}}}}}});
 };
 const handler=createHandler(fetcher),env={BUCKET:{async get(){return null},async put(){throw Error('unexpected write')}}};
 const request=(route,method)=>new Request('https://service.test'+route,{method,headers:{Authorization:'Bearer '+'a'.repeat(48),'Content-Type':'application/json'},...(method==='POST'?{body:'{}'}:{})});
 for(const [route,method]of [['/api/student-photo','POST'],['/api/student-workout','POST'],['/api/student-evolution','POST'],['/api/feedback-inbox','POST'],['/api/feedback-submit','POST'],['/api/workout-audio','GET'],['/api/workout-audio/rest','GET']]){
  const response=await handler(request(route,method),env);
  assert.equal(response.status,403,route);assert.match(await response.text(),/acesso está suspenso/);
 }
 blocked=false;
 const released=await handler(request('/api/student-photo','POST'),env);
 assert.equal(released.status,422,'released access reaches normal input validation');
 console.log('PASS: compiled Worker denies 7 student routes while blocked, then accepts released profile through normal validation.');
}finally{rmSync(temporary,{recursive:true,force:true})}

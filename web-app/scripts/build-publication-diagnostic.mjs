// Keep the large generated Worker source intact. Fail closed if its contract changes.
import {readFile,writeFile} from 'node:fs/promises';
const path=process.argv[2];
if(!path)throw Error('Worker path required');
let source=await readFile(path,'utf8');
const replace=(old,next)=>{
  if(source.split(old).length!==2)throw Error('Publication diagnostic: expected one anchor: '+old.slice(0,100));
  source=source.replace(old,next);
};
const start=source.indexOf('async function publish(request,env,fetcher){');
const end=source.indexOf('\nconst APK_HEAD=',start);
if(start<0||end<0)throw Error('Publication handler not found');
let body=source.slice(start,end);
const step=(old,next)=>{
  if(body.split(old).length!==2)throw Error('Publication handler anchor: '+old);
  body=body.replace(old,next);
};
step('  await authorize(request,fetcher);',"  const context=requestSecurity.get(request);\n  const stage=value=>{if(context)context.publicationStage=value};\n  stage('authorization');\n  await authorize(request,fetcher);");
step('  const bytes=await readLimited(request);',"  stage('receive');\n  const bytes=await readLimited(request);\n  stage('validate');");
step('  const hash=',"  stage('digest');\n  const hash=");
step('  let latest=await current(env.BUCKET);',"  stage('read_manifest');\n  let latest=await current(env.BUCKET);");
step("  await env.BUCKET.put(key,bytes,", "  stage('store_bundle');\n  const storedBundle=await env.BUCKET.put(key,bytes,");
step('  const release={available:true', "  if(!storedBundle)throw Error('Bundle storage not confirmed');\n  const release={available:true");
step('   const saved=await env.BUCKET.put(HEAD,',"   stage('commit_manifest');\n   const saved=await env.BUCKET.put(HEAD,");
step('   latest=await current(env.BUCKET);',"   stage('read_manifest');\n   latest=await current(env.BUCKET);");
source=source.slice(0,start)+body+source.slice(end);
replace("   const requestId=crypto.randomUUID();console.error(JSON.stringify({event:'unexpected_error',requestId}));\n   return json(request,{error:'Não foi possível concluir agora. Tente novamente.',requestId},503);","   const requestId=crypto.randomUUID(),publicationStage=requestSecurity.get(request)?.publicationStage;\n   console.error(JSON.stringify({event:'unexpected_error',requestId,...(publicationStage?{publicationStage}:{})}));\n   const detail=publicationStage?' Etapa: '+publicationStage+'. Referência: '+requestId+'.':'';\n   return json(request,{error:'Não foi possível concluir agora. Tente novamente.'+detail,requestId,...(publicationStage?{publicationStage}:{})},503);");
await writeFile(path,source);

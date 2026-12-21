'use strict';
// Medição em Chromium headless (NÃO é aparelho). Instrumenta por fora: setInterval(1000) e listeners de focus/pageshow/visibilitychange.
// Uso: node medir-retomada.cjs <professor.html> <N> [saida.json]
// Dados fictícios: alunos presenciais com uma aula por aluno.
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright');
const fs=require('node:fs');
const [,, file,nStr,out]=process.argv;
const N=Number(nStr);
const INIT=`(()=>{
 window.__cost={intervalo:{n:0,ms:0},handlers:{}};
 const reg=(tipo,ms)=>{const h=window.__cost.handlers;(h[tipo]=h[tipo]||{n:0,ms:0});h[tipo].n++;h[tipo].ms+=ms};
 const si=window.setInterval;
 window.setInterval=function(fn,ms,...rest){
   if(ms===1000&&typeof fn==='function'){const w=function(...a){const t=performance.now();try{return fn.apply(this,a)}finally{const d=performance.now()-t;window.__cost.intervalo.n++;window.__cost.intervalo.ms+=d}};return si.call(this,w,ms,...rest)}
   return si.call(this,fn,ms,...rest)};
 const ael=EventTarget.prototype.addEventListener;
 const alvos=new Set(['focus','pageshow','visibilitychange']);
 EventTarget.prototype.addEventListener=function(tipo,fn,opts){
   if((this===window||this===document)&&alvos.has(tipo)&&typeof fn==='function'){
     const w=function(...a){const t=performance.now();try{return fn.apply(this,a)}finally{reg(tipo,performance.now()-t)}};
     return ael.call(this,tipo,w,opts)}
   return ael.call(this,tipo,fn,opts)};
})();`;
(async()=>{
 const br=await chromium.launch({args:['--no-sandbox']});
 const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
 await ctx.addInitScript(INIT);
 const page=await ctx.newPage();
 const errs=[];page.on('pageerror',e=>errs.push(String(e.message)));
 await page.goto('file://'+file,{waitUntil:'load'});
 await page.waitForTimeout(1500);
 const r=await page.evaluate(async(N)=>{
  const P=f=>{const t0=performance.now();f();return performance.now()-t0};
  const out={N};
  const hoje=new Date(),iso=d=>d.toISOString().slice(0,10);
  state.students=[];state.lessons=[];state.payments=[];
  for(let i=0;i<N;i++){const sid='s'+i;
   state.students.push({id:sid,name:'Aluno '+i,studentType:'presencial',phone:'65990000'+i,location:'Academia',notes:'',financeEnabled:true,startDate:iso(new Date(hoje-86400000*90)),dueDate:iso(new Date(hoje.getTime()+86400000*((i%9)-4))),monthlyValue:'150',paymentReminderDays:3});
   state.lessons.push({id:'l'+i,studentId:sid,date:iso(hoje),time:String(6+i%12).padStart(2,'0')+':00',duration:60,type:'personal',location:'Academia',lead:30,repeat:'weekly',repeatDays:[hoje.getDay()],notes:''});
   state.payments.push({id:'p'+i,studentId:sid,studentName:'Aluno '+i,paidAt:new Date(hoje-86400000*20).toISOString(),dueDate:iso(new Date(hoje-86400000*20)),amount:150});
  }
  out.estadoKB=Math.round(JSON.stringify(state).length/1024);
  out.saveMs=+P(()=>save()).toFixed(1);
  showScreen('students');
  await new Promise(r=>setTimeout(r,400));
  out.renderStudentsMs=+P(()=>renderStudents()).toFixed(1);
  // ociosa 6 s na lista de alunos
  window.__cost.intervalo={n:0,ms:0};
  await new Promise(r=>setTimeout(r,6000));
  out.ociosa6sChamadasRefresh=window.__cost.intervalo.n;
  out.ociosa6sCustoMs=+window.__cost.intervalo.ms.toFixed(1);
  out.ociosaCustoPorChamadaMs=window.__cost.intervalo.n?+(window.__cost.intervalo.ms/window.__cost.intervalo.n).toFixed(2):null;
  // retomada: o WebView dispara focus, pageshow e visibilitychange
  window.__cost.handlers={};
  const t0=performance.now();
  window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('pageshow'));document.dispatchEvent(new Event('visibilitychange'));
  out.retomadaSincronaMs=+(performance.now()-t0).toFixed(2);
  out.retomadaHandlers=Object.fromEntries(Object.entries(window.__cost.handlers).map(([k,v])=>[k,{n:v.n,ms:+v.ms.toFixed(2)}]));
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  out.retomadaAteQuadroMs=+(performance.now()-t0).toFixed(2);
  out.heapMB=performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null;
  out.elementosDom=document.getElementsByTagName('*').length;
  return out;
 },N);
 r.erros=errs.slice(0,5);
 const txt=JSON.stringify(r,null,1);console.log(txt);
 if(out)fs.writeFileSync(out,txt);
 await br.close();
})().catch(e=>{console.error('FALHA',e);process.exit(1)});

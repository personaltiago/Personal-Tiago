'use strict';
// Mede o custo de refreshAgendaState (o que roda ao voltar ao app) e de um ciclo de retomada,
// variando a densidade da agenda. Chromium headless: NÃO é aparelho. Dados fictícios.
// Uso: node densidade.cjs <professor.html> <alunos> <aulasPorDia: 0|1> [telas: dashboard,today,students]
//   0 = uma aula por aluno, só hoje (cenário anterior)
//   1 = uma aula por aluno em cada dia da semana (agenda densa)
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright');
const [,, file, nStr, densStr, telasStr]=process.argv;
const N=Number(nStr), DENS=Number(densStr||0);
const TELAS=(telasStr||'dashboard,today,students').split(',');
(async()=>{
 const br=await chromium.launch({args:['--no-sandbox']});
 const out={arquivo:require('node:path').basename(file),alunos:N,aulasPorDia:DENS,telas:{}};
 try{
  const ctx=await br.newContext({viewport:{width:390,height:844}});
  const page=await ctx.newPage();
  const errs=[];page.on('pageerror',e=>errs.push(String(e.message)));
  await page.goto('file://'+file,{waitUntil:'load'});await page.waitForTimeout(1500);
  for(const tela of TELAS){
   const r=await page.evaluate(async({N,DENS,tela})=>{
    const hoje=new Date(),iso=d=>d.toISOString().slice(0,10);
    state.students=[];state.lessons=[];state.payments=[];
    for(let i=0;i<N;i++){const sid='s'+i;
     state.students.push({id:sid,name:'Aluno '+i,studentType:'presencial',phone:'65990000'+i,location:'Academia',notes:'',financeEnabled:true,startDate:iso(new Date(hoje-86400000*90)),dueDate:iso(new Date(hoje.getTime()+86400000*((i%9)-4))),monthlyValue:'150',paymentReminderDays:3});
     state.lessons.push({id:'l'+i,studentId:sid,date:iso(hoje),time:String(6+i%12).padStart(2,'0')+':00',duration:60,type:'personal',location:'Academia',lead:30,repeat:'weekly',repeatDays:DENS?[0,1,2,3,4,5,6]:[hoje.getDay()],notes:''});
     state.payments.push({id:'p'+i,studentId:sid,studentName:'Aluno '+i,paidAt:new Date(hoje-86400000*20).toISOString(),dueDate:iso(new Date(hoje-86400000*20)),amount:150});
    }
    save();showScreen(tela);await new Promise(r=>setTimeout(r,400));
    const med=(f,k=11)=>{const a=[];for(let i=0;i<k;i++){const t=performance.now();f();a.push(performance.now()-t)}a.sort((x,y)=>x-y);return +a[k>>1].toFixed(2)};
    const ra=med(()=>refreshAgendaState());
    // ciclo de retomada: focus + pageshow + visibilitychange, como o WebView dispara ao desbloquear
    const ciclo=[];
    for(let k=0;k<7;k++){const t=performance.now();window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('pageshow'));document.dispatchEvent(new Event('visibilitychange'));ciclo.push(performance.now()-t)}
    ciclo.sort((x,y)=>x-y);
    return {refreshAgendaStateMs:ra,cicloRetomadaMs:+ciclo[3].toFixed(2),aulasNaAgenda:state.lessons.length};
   },{N,DENS,tela});
   out.telas[tela]=r;
  }
  out.erros=errs.slice(0,3);
 } finally{await br.close()}
 console.log(JSON.stringify(out));
})().catch(e=>{console.error('FALHA',e.message);process.exit(1)});

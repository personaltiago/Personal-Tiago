'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),a=require('node:assert/strict');
const {chromium}=require('playwright');const dir=process.argv[2];if(!dir)throw Error('Informe pasta da cópia.');
(async()=>{
 const srv=http.createServer((req,res)=>{
  const f=path.basename(req.url.split('?')[0])||'professor.html';
  if(!['index.html','professor.html','cadastro.html','avaliacoes.html'].includes(f)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'content-type':'text/html; charset=utf-8'});return fs.createReadStream(path.join(dir,f)).pipe(res);
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port;
 let br;
 try{
  br=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
  const width=Number(process.env.WIDTH||390);
  const p=await br.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  await p.goto(base+'/professor.html',{waitUntil:'domcontentloaded'});
  await p.evaluate(()=>{
   const s=(id,name)=>({id,name,phone:'',studentType:'online',photoDataUrl:''});
   const plan=(id,studentId,name,load)=>({id,studentId,name,visibility:'always',startDate:'2026-12-11',
    days:[{id:'day-'+id,name:'Dia com texto pessoal',weekday:1,exercises:[{id:'ex-'+id,name:'Agachamento',sets:'3',reps:'8-10',rest:'60 s',load,
      notes:'Aluna Origem Fictícia',metaCarga:{inicialKg:100}}]}]});
   state.students=[s('origem','Aluna Origem Fictícia'),s('destino','Aluno Destino Fictício'),s('outra','Terceira Pessoa Fictícia')];
   state.workoutPlans=[plan('fonte-1','origem','Ficha de teste 1','70'),plan('fonte-2','origem','Ficha de teste 2','100'),
    plan('atual','destino','Ficha já existente','35')];
   showScreen('workouts');renderWorkouts();
  });
  const row=(id)=>p.locator('.workout-roster-row').filter({has:p.locator('.workout-student-choice[data-student-id="'+id+'"]')});
  a.equal(await p.getByRole('button',{name:'Copiar',exact:true}).count(),0);
  if(process.env.CAP_NORMAL)await p.screenshot({path:process.env.CAP_NORMAL,fullPage:true,animations:'disabled'});
  await p.getByRole('button',{name:'Copiar treino',exact:true}).click();
  a.equal(await row('origem').getByRole('button',{name:'Copiar',exact:true}).count(),1);
  a.equal(await row('outra').getByRole('button',{name:'Copiar',exact:true}).count(),0);
  if(process.env.CAP_SOURCE)await p.screenshot({path:process.env.CAP_SOURCE,fullPage:true,animations:'disabled'});
  await row('origem').getByRole('button',{name:'Copiar',exact:true}).click();
  await p.getByRole('button',{name:'Ficha de teste 2',exact:true}).click();
  a.equal(await p.getByRole('button',{name:'Copiar',exact:true}).count(),0);
  a.equal(await row('origem').getByRole('button',{name:'Selecionar',exact:true}).count(),0);
  a.equal(await row('outra').getByRole('button',{name:'Selecionar',exact:true}).count(),1);
  if(process.env.CAP_TARGET)await p.screenshot({path:process.env.CAP_TARGET,fullPage:true,animations:'disabled'});
  await row('destino').getByRole('button',{name:'Selecionar',exact:true}).click();
  await p.locator('#apCopyDialog').getByRole('button',{name:'Voltar',exact:true}).click();
  a.equal(await p.evaluate(()=>state.workoutPlans.length),3);
  await row('destino').getByRole('button',{name:'Selecionar',exact:true}).click();
  await p.getByRole('button',{name:'Criar cópia',exact:true}).click();
  const result=await p.evaluate(()=>state.workoutPlans);
  a.equal(result.length,4);
  const copied=result.find(f=>f.name==='Treino copiado');
  a.equal(await p.evaluate(()=>workoutPlanId),copied.id);
  a.equal(await p.evaluate(()=>workoutPlanVisible(workoutPlanById(workoutPlanId))),false);
  a.equal(copied.studentId,'destino');a.equal(copied.visibility,'hidden');
  a.equal(copied.days[0].exercises[0].load,'');a.equal(copied.days[0].exercises[0].reps,'8-10');
  a.equal(copied.days[0].exercises[0].sets,'3');a.equal(copied.days[0].exercises[0].rest,'60 s');
  a.ok(!JSON.stringify(copied).includes('Origem Fictícia'));
  a.equal(result.find(f=>f.id==='atual').days[0].exercises[0].load,'35');
  a.equal(result.find(f=>f.id==='fonte-2').days[0].exercises[0].load,'100');
  a.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  a.deepEqual(erros,[]);
  console.log('Cópia do painel verificada em Chromium ('+width+' px): origem, escolha de ficha, destino, cancelamento, confirmação e nova ficha oculta. Sem cargas, nomes de origem, substituição de ficha, rolagem horizontal ou erros de página.');
 }finally{await br?.close();await new Promise(r=>srv.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});

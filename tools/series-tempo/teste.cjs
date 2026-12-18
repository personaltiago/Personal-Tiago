'use strict';
const errors=[];
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {files}=JSON.parse(fs.readFileSync(process.argv[2]||'candidato.json'));
fs.mkdirSync('previews',{recursive:true});
async function pageFor(browser,file){
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
 await page.route('**/*',route=>route.request().url()==='http://localhost/'+file?
  route.fulfill({contentType:'text/html',body:files[file]}):route.abort());
 page.on('pageerror',e=>errors.push([file,e.message,e.stack?.slice(0,200)]));
 page.setDefaultTimeout(4500);
 await page.clock.install({time:new Date('2026-12-17T16:30:00Z')});
 await page.clock.pauseAt(new Date('2026-12-17T16:30:02Z'));
 await page.goto('http://localhost/'+file,{waitUntil:'domcontentloaded'});
 return page;
}
async function setupTeacher(page){
 await page.evaluate(()=>{
  const student={id:'s1',name:'Aluno Teste',studentType:'online'};
  const ex={id:'e1',name:'Abdominal Prancha Isométrica',sets:'3',reps:'20 s',load:'',rest:'30 s',muscle:'Abdômen'};
  const day={id:'d1',name:'Treino A',exercises:[ex,{...ex,id:'e2',name:'Sustentação',load:'5 kg'},{...ex,id:'e3',reps:'12',load:'8 kg'}]};
  const plan={id:'p1',name:'Ficha de teste',studentId:student.id,days:[day]};
  state.students=[student];state.workoutPlans=[plan];
  workoutStudentId='s1';workoutPlanId='p1';workoutDayId='d1';
  state.workoutDrafts={'p1|d1':{active:true,sessionId:'first',startedAt:Date.now(),values:{}}};
  state.workoutExecutions=[{studentId:'s1',planId:'p1',dayId:'d1',date:'2026-12-15',id:'prior',exercises:[{exerciseId:'e1',name:ex.name,performedSets:[{round:1,reps:12,unit:'seconds',seconds:12,done:true},{round:3,unit:'reps',reps:18,done:true}]}]}];
  renderWorkoutDay(true);openDialog('workoutDayDialog');
 });
}
async function setupStudent(page){
 await page.evaluate(()=>{
  const ex={id:'e1',name:'Abdominal Prancha Isométrica',muscles:'Abdômen',rows:Array.from({length:3},()=>({reps:'20 s',load:null,rest:30}))};
  const day={id:'d1',name:'Treino A',exercises:[ex,{...ex,id:'e2',name:'Sustentação',rows:ex.rows.map(r=>({...r,load:5}))},{...ex,id:'e3',rows:ex.rows.map(r=>({...r,load:8,reps:'12'}))}]};
  window.__AP_STUDENT_CONTEXT={role:'student',storageId:'test',area:{enabled:true,studentId:'s1',profile:{name:'Aluno Teste'},plans:[{id:'p1',name:'Ficha de teste',days:[day]}]}};
  exActiveId='p1~d1';exIndex=0;exView='detail';exTab='video';
  if(!exGetSession())exNewSession(exActiveId);
  document.body.dataset.view='exercise';
  renderExerciseApp();
 });
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
 try{
 const teacher=await pageFor(browser,'professor.html');
 await setupTeacher(teacher);
 const student=await pageFor(browser,'index.html');
 await setupStudent(student);
 const click = loc=>loc.first().evaluate(b=>b.click());
 for(const [page,sel,file,btn] of [[teacher,'[data-series-table=e1]','professor','.ws-time-button'],[student,'#exSingleLoadTable','aluno','.ap-stopwatch']]){
  const table=page.locator(sel).first(),timer=table.locator(btn).first();
  assert.match(await table.textContent(),/Realizado \(s\)/);
  assert.equal(await table.locator('input:not([hidden]):visible:not([type=checkbox])').count(),0);
  await table.evaluate(t=>t.scrollIntoView({block:'center',behavior:'instant'}));
  await click(timer);
  assert.equal(await timer.getAttribute('aria-pressed'),'true');
  await page.clock.fastForward(8000);
  assert.equal(await timer.textContent(),'8 s');
  assert.equal(await table.locator('output').first().textContent(),'8');
  console.log(file,await table.boundingBox(),await timer.evaluate(b=>[getComputedStyle(b).backgroundColor,getComputedStyle(b).color]));
  await page.screenshot({path:'previews/'+file+'-ativo.png',timeout:3000});
  await page.clock.fastForward(7000);
  await click(timer);
  assert.equal(await timer.textContent(),'15 s');
  assert.equal(await table.locator('output').first().textContent(),'15');
  await table.evaluate(t=>t.scrollIntoView({block:'center',behavior:'instant'}));
  await page.screenshot({path:'previews/'+file+'-feito.png',timeout:3000});
  const rest=await page.evaluate(()=> (window.APTimedSeries?state.workoutRest?.endAt:exGetSession()?.restUntil)-Date.now());
  console.log('descanso',rest);
  assert.equal(rest,30000);
  await click(table.locator(btn).nth(1));
  assert.equal(await table.locator(btn).nth(1).getAttribute('aria-pressed'),'false');
 }
 const ptable=teacher.locator('[data-series-table=e1]').first();
 assert.deepEqual(await ptable.locator('.ws-set-previous').allTextContents(),['12 s','—','—']);
 assert.equal(await teacher.locator('[data-series-table=e2] [data-series-field=load]').first().inputValue(),'5');
 assert.equal(await teacher.locator('[data-series-table=e3] .ws-time-button').count(),0);
 assert.equal(await teacher.locator('[data-series-table=e3] [data-series-field=reps]').first().inputValue(),'12');
 for(const page of [teacher,student]){
  for(const width of [320,360,390]){
   await page.setViewportSize({width,height:844});
   const fits=await page.evaluate(()=>{
    const table=document.querySelector(window.APTimedSeries?'[data-series-table=e1]':'#exSingleLoadTable');
    return table.scrollWidth<=table.clientWidth+1;
   });
   assert.ok(fits,'Tabela ultrapassou a largura '+width);
  }
 }
 await student.evaluate(()=>{APStudentFinish.open();APStudentFinish.confirm()});
 const record=await student.evaluate(()=>APStudentProgressModel.normalize(exStore().history[0]));
 assert.deepEqual(record.exerciseRecords[0].seriesSeconds,[15,null,null]);
 assert.deepEqual(record.exerciseRecords[0].loads,[null,null,null]);
 assert.equal(record.exerciseRecords[0].targets[0],'20 s');
 for(const name of ['professor.html','index.html']){
  const code=files[name].match(/function normalizedWorkout\(record\)\{[\s\S]*?\n\}/)[0];
  const normalize=require('node:vm').runInNewContext('('+code+')',{Date:{now:()=>record.finishedAt}});
  assert.deepEqual(Array.from(normalize(record).exerciseRecords[0].seriesSeconds),[15,null,null]);
  const bad=structuredClone(record);bad.exerciseRecords[0].seriesSeconds=[86401,15,5];
  assert.equal(normalize(bad).exerciseRecords[0].seriesSeconds,undefined);
 }
 const result=await teacher.evaluate(rec=>{
  const entry=APOnlineWorkoutProgress.convert('s1',APStudentProgressModel.normalize(rec));
  const actual=completedWorkoutExercises(currentWorkoutPlan(),currentWorkoutDay())[0];
  const old=JSON.stringify(state.workoutExecutions[0]);
  state.workoutExecutions.push(entry);
  const group=workoutProgressModel('s1',{start:'2026-12-01',end:'2026-12-31'}).groups[0];
  const prior=APWorkoutPreviousSeries.read(state,currentWorkoutPlan(),currentWorkoutDay(),currentWorkoutDay().exercises[0]);
  return {actual,entry,points:group.points.map(p=>p.value),delta:workoutProgressGroupComparison(group),
   pdf:workoutProgressComparisonCells(group),last:prior.values[1],intact:old===JSON.stringify(state.workoutExecutions[0])};
 },record);
 assert.equal(result.actual.performedSets[0].seconds,15);
 assert.equal(result.entry.exercises[0].performedSets[0].seconds,15);
 assert.equal(result.entry.exercises[0].performedSets[0].load,'');
 assert.deepEqual(result.points,[12,15]);
 assert.equal(result.last,15);
 assert.equal(result.delta,'+3 s');
 assert.ok(result.intact);
 assert.match(result.pdf[2],/15 s/);
 await student.reload({waitUntil:'domcontentloaded'});
 await setupStudent(student);
 const table=student.locator('#exSingleLoadTable');
 assert.deepEqual(await table.locator('.ap-prior').allTextContents(),['15 s','—','—']);
 const data=await student.evaluate(()=>{
  const rec=exStore().history[0],legacy=structuredClone(rec),next=structuredClone(rec);
  legacy.finishedAt-=50000; delete legacy.exerciseRecords[0].seriesSeconds;
  next.finishedAt+=50000;
  next.exerciseRecords[0].seriesSeconds=[17,19,null];next.exerciseRecords[0].done=[true,true,false];
  const history=[legacy,rec,next],report=tab=>APEvolutionReport.report(rec.workoutSnapshot,history,{tab}).items[0];
  const item=report('cargas');
  const delta=APEvolucaoPrimeiraCarga.summary(item).gain;
  next.exerciseRecords[0].loads=[7,9,null];
  return {values:item.entries.map(e=>e.value),delta,weighted:report('cargas').last.value,seconds:report('repeticoes').last.value};
 });
 assert.deepEqual(data,{values:[null,15,36],delta:21,weighted:9,seconds:36});
 console.log('Histórico, normalização, evolução e comparação do PDF aprovados.');
 await student.evaluate(()=>{exIndex=2;renderExerciseDetail(false)});
 assert.equal(await table.locator('.ap-stopwatch').count(),0);
 assert.match(await table.innerText(),/Carga \(kg\)/);
 await student.evaluate(()=>{exIndex=1;renderExerciseDetail(false)});
 assert.equal(await table.locator('.ap-stopwatch').count(),3);
 assert.equal(await table.locator('.ex-weight input').first().inputValue(),'5');
 await click(table.locator('.ap-stopwatch'));
 await student.clock.fastForward(23000);
 await click(table.locator('.ex-check'));
 assert.deepEqual(await student.evaluate(()=>[exGetSession().seriesSeconds[1][0],exGetSession().loads[1][0]]),[23,5]);
 await click(table.locator('.ex-check'));
 assert.deepEqual(await student.evaluate(()=>[exGetSession().seriesSeconds[1][0],exGetSession().done[1][0],exGetSession().restUntil]),[null,false,0]);
 await student.evaluate(()=>{exIndex=0;renderExerciseDetail(false)});
 await click(table.locator('.ap-stopwatch'));
 await student.clock.fastForward(8000);
 await student.reload({waitUntil:'domcontentloaded'});
 await setupStudent(student);
 assert.equal(await table.locator('.ap-stopwatch').first().textContent(),'8 s');
 await table.evaluate(t=>t.scrollIntoView({block:'center',behavior:'instant'}));
 await teacher.clock.fastForward(31000);
 await click(ptable.locator('.ws-time-button').nth(1));
 assert.equal(await ptable.locator('.ws-time-button').nth(1).getAttribute('aria-pressed'),'true');
 for(const [name,color] of Object.entries({roxo:'#8436b1',vermelho:'#d62d2d',azul:'#245ed5',verde:'#0f804c'})){
  for(const [page,selector] of [[student,'#exSingleLoadTable .ap-stopwatch'],[teacher,'[data-series-table=e1] .ws-time-button']]){
   const colors=await page.evaluate(({selector,color})=>{
    const b=document.querySelectorAll(selector);
    if(window.APTimedSeries)document.documentElement.style.setProperty('--ac-accent',color);
    else document.querySelector('#exerciseScreen').style.setProperty('--ex-accent',color);
    const expected=document.createElement('div');expected.style.color=color;document.body.append(expected);
    return [getComputedStyle(expected).color,getComputedStyle(b[1]).borderTopColor,getComputedStyle(b[window.APTimedSeries?1:0]).backgroundColor,getComputedStyle(b[window.APTimedSeries?1:0]).color];
   },{selector,color});
   assert.equal(colors[0],colors[1]);
   assert.equal(colors[0],colors[2]);assert.equal(colors[3],'rgb(255, 255, 255)');
  }
  await student.screenshot({path:'previews/aluno-'+name+'.png'});
 }
 await teacher.clock.fastForward(22000);
 await click(ptable.locator('input[type=checkbox]').nth(1));
 assert.equal(await ptable.locator('output').nth(1).textContent(),'22');
 // Usa a preferência do app para conferir o modo claro e o contraste da série.
 await student.evaluate(()=>{
  savePref('mode','claro');savePref('color','#7833a8');renderExerciseApp();
  document.querySelector('#exSingleLoadTable').scrollIntoView({block:'center',behavior:'instant'});
 });
 await student.screenshot({path:'previews/aluno-claro.png'});
 const pair=await pageFor(browser,'index.html');
 await setupStudent(pair);
 await pair.evaluate(()=>{
  const d=exStore(), workout=d.active[exActiveId].workoutSnapshot;
  Object.assign(workout.exercises[0],{pairOwner:true,paired:1,pair:'pair',tech:'Bi-set'});
  Object.assign(workout.exercises[1],{pairOwner:false,paired:0,pair:'pair'});
  exSave(d);renderExerciseDetail(false);
 });
 const buttons=pair.locator('#exPairTables .ap-stopwatch');
 assert.equal(await buttons.count(),6);
 await click(buttons.nth(3));
 assert.equal(await pair.evaluate(()=>!!exGetSession().seriesClock),false);
 await click(buttons.first());await pair.clock.fastForward(18000);await click(buttons.first());
 assert.equal(await pair.evaluate(()=>exGetSession().seriesSeconds[0][0]),18);
 assert.ok(!await pair.evaluate(()=>exGetSession().restUntil));
 await click(buttons.nth(3));await pair.clock.fastForward(11000);await click(buttons.nth(3));
 assert.deepEqual(await pair.evaluate(()=>[exGetSession().seriesSeconds[1][0],exGetSession().restUntil-Date.now()]),[11,30000]);
 console.log('Bi-set do aluno: ordem e intervalo aprovados.');
 assert.deepEqual(errors,[]);
 console.log('Repetições, tempo com peso, desfazer, reabertura e quatro cores aprovados.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

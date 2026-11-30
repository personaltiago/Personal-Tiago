'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const {chromium}=require('../../firebase/security/node_modules/playwright');
const dir=path.resolve(process.argv[2]||'/tmp/agenda-cobranca-ensaio');
async function run(){
 const server=http.createServer((req,res)=>{
  const name=path.basename(new URL(req.url,'http://local').pathname);
  const file=path.join(dir,name);
  if(!fs.existsSync(file)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:1100,height:1000},locale:'pt-BR',timezoneId:'America/Cuiaba'});
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00-04:00'));
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/AgendaPersonal-Ensaio-Cobranca.html');
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  const frame=page.frameLocator('#phone');
  await frame.locator('#apChargeTitle').waitFor();
  assert.equal(await frame.locator('#apChargeTitle').innerText(),'Mensalidade pendente');
  assert.equal((await frame.locator('.ap-charge-amount').innerText()).replace(/\s/g,' '),'R$ 120,00');
  await frame.locator('.ap-charge-copy').click();
  await page.waitForFunction(()=>document.getElementById('phone').contentDocument.querySelector('.ap-charge-copy-status')?.textContent==='Chave Pix copiada.');
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'+5569999990000');
  await page.locator('#amount').fill('250,00');
  assert.equal((await frame.locator('.ap-charge-amount').innerText()).replace(/\s/g,' '),'R$ 250,00');
  await frame.locator('.ap-charge-send').click();
  await page.waitForFunction(()=>document.getElementById('message').textContent.replace(/\s/g,' ').includes('R$ 250,00'));
  assert(await frame.locator('#apPaymentRequired').isVisible(),'WhatsApp never releases access');
  for(const value of ['current','unarchived']){
   await page.locator('#scenario').selectOption(value);
   assert(await frame.locator('#apPaymentRequired').isHidden(),value);
  }
  for(const value of ['manual','today']){
   await page.locator('#scenario').selectOption(value);
   assert.equal(await frame.locator('#apChargeTitle').innerText(),'Acesso aos treinos suspenso');
   assert.equal(await frame.locator('.ap-charge-pix').count(),0);
  }
  await page.locator('#scenario').selectOption('late');
  await page.locator('#confirm').click();
  assert(await frame.locator('#apPaymentRequired').isHidden());
  await page.locator('#scenario').selectOption('late');
  await page.locator('#amount').fill('120,00');
  await page.screenshot({path:path.join(dir,'ensaio-desktop.png'),fullPage:true});
  for(const width of [320,393,430]){
   await page.setViewportSize({width,height:900});
   await page.screenshot({path:path.join(dir,'ensaio-'+width+'.png'),fullPage:true});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'parent width '+width);
   assert(await frame.locator('.ap-charge-card').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'charge width '+width);
  }
  await page.close();
  // Full professor.html through its normal financial functions.
  const teacher=await browser.newPage({viewport:{width:393,height:852},timezoneId:'America/Cuiaba'});
  await teacher.clock.setFixedTime(new Date('2026-11-30T12:00:00-04:00'));
  teacher.on('pageerror',e=>errors.push(e.message));
  await teacher.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await teacher.addInitScript(()=>{
   window.__staged=[];
   window.APaccounts={isTeacher:()=>true,teacherUid:()=>'',knownAreas:()=>[],stage:area=>window.__staged.push(area),refreshPreview(){},status:()=>null};
   window.Android={syncLessonAlarms:()=>true};
   window.confirm=()=>true;
   localStorage.setItem('agendaAutoArchive_v1',JSON.stringify({since:'2026-01-01',backlogAsked:true}));
  });
  await teacher.goto(base+'/professor.html');
  await teacher.waitForFunction(()=>!!window.APReceiving);
  await teacher.waitForFunction(()=>!window.APBackupRestoring);
  await teacher.evaluate(()=>{showScreen('finance');APReceiving.open()});
  await teacher.locator('[name=key]').fill('(69) 99999-0000');
  await teacher.locator('[name=beneficiary]').fill('Professor Simulação');
  await teacher.locator('[name=whatsapp]').fill('(69) 99999-0000');
  await teacher.locator('#apReceivingForm [type=submit]').click();
  assert.equal(await teacher.evaluate(()=>state.receiving.key),'+5569999990000');
  const result=await teacher.evaluate(()=>{
   const s={id:'trial',name:'Aluno Simulação',financeEnabled:true,monthlyValue:'120,00',dueDate:'2026-11-10',archived:true,archiveReason:'payment-overdue',archiveDueDate:'2026-11-10',firebaseUid:'student-simulation',studentType:'presencial'};
   state.students=[s];state.payments=[];localStorage.setItem(DB_KEY,JSON.stringify(state));
   markPaymentPaid(s.id);
   return {student:s,payments:state.payments,area:APStudentModel.makeArea(state,s,{})};
  });
  assert.equal(result.student.archived,false);
  assert.equal(result.student.dueDate,'2026-12-10');
  assert.equal(result.payments.length,1);
  assert.equal(result.area.charge.blocked,false);
  const cases=await teacher.evaluate(()=>{
   function scenario(reason,mode,nextDue){
    const student={id:reason+mode+nextDue,name:'Aluno Simulação',financeEnabled:true,monthlyValue:'120,00',dueDate:'2026-10-10',archived:true,archiveReason:reason};
    state.students=[student];localStorage.setItem(DB_KEY,JSON.stringify(state));
    const payment={id:student.id,studentId:student.id,studentName:student.name,dueDate:student.dueDate,paidAt:new Date().toISOString(),amount:'120,00',settlesMonthlyFee:mode};
    commitFinanceChange(student,{dueDate:nextDue,lastPaidAt:payment.paidAt},'Ensaio',payment);
    return student.archived;
   }
   return {manual:scenario('manual',true,'2026-12-10'),partial:scenario('payment-auto',false,'2026-12-10'),stillLate:scenario('payment-auto',true,'2026-11-10')};
  });
  assert.deepEqual(cases,{manual:true,partial:true,stillLate:true});
  assert.deepEqual(errors,[]);
  await teacher.close();
  console.log('PASS Chrome: cobrança condicional, valores, WhatsApp, confirmação, 320/393/430 px, configuração real e baixa pelo financeiro do professor.');
 }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

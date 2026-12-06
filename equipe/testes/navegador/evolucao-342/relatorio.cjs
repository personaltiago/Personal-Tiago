'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/tmp/pwc/node_modules/playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pkg=require('../../../../AgendaPersonal-1.12.342-Evolucao-E-Devedores-Para-Revisar.agenda.json');
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
 try{
 const page=await br.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url()==='http://app.test/'?r.fulfill({contentType:'text/html',body:pkg.files['index.html']}):r.abort());
 await page.goto('http://app.test/');
 await page.evaluate(()=>{
 const data={weight:64,height:160,age:30,equation:'female',folds:{triceps:13,subscapular:10,suprailiac:11,pectoral:12,midaxillary:9,abdominal:15,thigh:14},circumference:{waist:72,hip:90}};
 const assessments=APassessmentSync.summarize({assessments:[{date:'2026-08-01',data:{...data,protocol:'jp3'}},{date:'2026-09-01',data:{...data,protocol:'jp7',weight:70}}]});
 window.__AP_STUDENT_CONTEXT={role:'student',storageId:'teste',profile:{gender:'Feminino'},area:{version:2,enabled:true,plans:[],assessments}};
 dispatchEvent(new Event('ap-student-ready'));APstudentUI.repaint();route('history');renderHistory();evChangeTab('medidas');
 Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async({files})=>{window.png=files[0];throw new DOMException('Cancelado','AbortError');}});
 });
 const tab=v=>page.locator('[data-asstab="'+v+'"]').click(),body=page.locator('#assBody');
 await body.locator('select').first().selectOption('0');assert.match(await body.textContent(),/Tricipital/);assert.doesNotMatch(await body.textContent(),/Subescapular/);
 await tab('composicao');assert.match(await body.textContent(),/38,0 mm/);assert.match(await body.textContent(),/25,00/);
 await tab('peso');assert.match(await body.textContent(),/64,0 kg/);await body.locator('select').first().selectOption('1');assert.match(await body.textContent(),/70,0 kg/);
 await tab('medidas');assert.match(await body.textContent(),/10,0 mm/);await tab('resumo');assert.ok(await body.locator('.ass-date-card').count());
 if(process.argv[3]){
   for(const [key,name] of [['resumo','01-Resumo'],['medidas','02-Medidas'],['peso','03-Peso'],['composicao','04-Composicao']]){
     await tab(key);
     await page.locator('.ap341-reference img').evaluate(el=>el.decode());
     await page.screenshot({path:path.join(process.argv[3],name+'.png')});
   }
 }
 await page.evaluate(()=>route('history'));await page.locator('.ap341-entry').click();
 assert.ok(await page.locator('[data-asstab="compartilhar"]').evaluate(b=>b.classList.contains('active')));
 await body.getByRole('button',{name:'Compartilhar',exact:true}).click();assert.equal(await page.evaluate(()=>png.type),'image/png');
 const canvas=body.locator('canvas');assert.deepEqual(await canvas.evaluate(c=>[c.width,c.height]),[1080,1620]);
 if(process.argv[2])fs.writeFileSync(process.argv[2],Buffer.from(await canvas.evaluate(c=>c.toDataURL().split(',')[1]),'base64'));
 if(process.argv[3]){
   await page.screenshot({path:path.join(process.argv[3],'05-Compartilhar.png')});
   await page.evaluate(()=>{window.__AP_STUDENT_CONTEXT.profile.gender='Masculino';window.renderAssessments();});
   await body.locator('.poster.masculino button.original').waitFor();
   await body.locator('.poster').screenshot({path:path.join(process.argv[3],'Compartilhar-azul.png')});
 }
 for(const width of [320,360,390,430,740]){await page.setViewportSize({width,height:800});assert.ok(await canvas.evaluate(c=>c.getBoundingClientRect().right<=innerWidth));}
 await page.setViewportSize({width:390,height:844});
 const samples=new Set();
 for(const color of ['#f52283','#f0444a','#ff942e','#ffd43d','#00d98d','#06d0d2','#138cff','#8f35df','#b6bec7']){
   await page.evaluate(c=>{chooseColor(c);window.renderAssessments();},color);
   await tab('peso');
   if(color!=='#f52283')await page.waitForFunction(()=>document.querySelector('.ap341-reference img').src.startsWith('data:image/png')&&document.querySelector('.ap341-reference img').naturalWidth>0);
   assert.equal(await page.locator('#assessmentsScreen').evaluate(e=>e.style.getPropertyValue('--ass-accent')),color);
   await tab('compartilhar');await body.getByRole('button',{name:'Compartilhar',exact:true}).click();
   const data=await canvas.evaluate(c=>c.toDataURL());
   assert.ok(!samples.has(data));samples.add(data);
 }
 await page.evaluate(()=>{window.__AP_STUDENT_CONTEXT={role:'student',storageId:'outro',profile:{},area:{version:2,enabled:true,plans:[],assessments:[]}};dispatchEvent(new Event('ap-student-ready'));window.renderAssessments();});
 assert.equal(await canvas.count(),0);assert.match(await body.textContent(),/Nenhuma avaliação ainda/);assert.deepEqual(errors,[]);console.log('Aprovado: duas avaliações, JP3 e JP7, cinco abas, PNG, cancelamento, cinco larguras e troca de aluno.');
 }finally{await br.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

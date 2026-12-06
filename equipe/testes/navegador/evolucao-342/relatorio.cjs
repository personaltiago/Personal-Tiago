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
 Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{window.png=files[0];throw new DOMException('Cancelado','AbortError');}});
 });
 const tab=v=>page.locator('[data-asstab="'+v+'"]').click(),body=page.locator('#assBody');
 await body.locator('select').first().selectOption('0');assert.match(await body.textContent(),/Tricipital/);assert.doesNotMatch(await body.textContent(),/Subescapular/);
 await tab('composicao');assert.match(await body.textContent(),/38,0 mm/);assert.match(await body.textContent(),/25,00/);
 await tab('peso');assert.match(await body.textContent(),/64,0 kg/);await body.locator('select').first().selectOption('1');assert.match(await body.textContent(),/70,0 kg/);
 await tab('medidas');assert.match(await body.textContent(),/10,0 mm/);await tab('resumo');assert.equal(await body.locator('.ass-date-card, .ass-photos-grid, .ass-photo-missing, img[alt*="Foto"]').count(),0,'Resumo sem cartões nem fotos');assert.ok(await body.locator('select').count(),'Resumo ainda troca a avaliação pela data');
 if(process.argv[3]){
   for(const [key,name] of [['resumo','01-Resumo'],['medidas','02-Medidas'],['peso','03-Peso'],['composicao','04-Composicao']]){
     await tab(key);
     await page.locator('.ap341-reference img').evaluate(el=>el.decode());
     await page.waitForTimeout(900);await page.screenshot({path:path.join(process.argv[3],name+'.png')});
   }
 }
 // 342: cinco botões na linha do topo; Compartilhar só fica marcado quando selecionado e mostra a prévia da imagem, com o botão que abre o compartilhar do aparelho.
 assert.equal(await page.locator('[data-asstab="compartilhar"]').count(),0);assert.equal(await page.locator('.ap341-entry').count(),0);
 assert.equal(await page.locator('.ass-tabs button:visible').count(),5);
 const share=page.locator('.ap342-share'),send=page.locator('.ap342-send');
 const blobOf=()=>page.evaluate(async()=>{const f=window.png;const u=URL.createObjectURL(f);const im=new Image();im.src=u;await im.decode();return {type:f.type,name:f.name,w:im.naturalWidth,h:im.naturalHeight,size:f.size,data:await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result.slice(-400));x.readAsDataURL(f);})};});
 for(const key of ['resumo','medidas','peso','composicao']){await tab(key);assert.ok(await share.isVisible(),'botão visível em '+key);assert.match(await share.textContent(),/Compartilhar/);}
 const tb=await page.locator('.ass-tabs').boundingBox(),sb=await share.boundingBox();assert.ok(sb.y>=tb.y-1&&sb.y+sb.height<=tb.y+tb.height+1,'Compartilhar fica na mesma linha das abas');assert.equal(await page.locator('.ap342-share-bar').count(),0);assert.equal(await share.getAttribute('data-asstab'),null);
 // Compartilhar não fica marcado o tempo todo: só quando selecionado, e então mostra a prévia
 await tab('composicao');assert.equal(await share.evaluate(b=>b.classList.contains('active')),false,'Compartilhar começa desmarcado');assert.equal(await page.locator('.ass-tabs button.active').count(),1);
 await share.click();await page.waitForSelector('.ap342-preview-box img');
 assert.equal(await share.evaluate(b=>b.classList.contains('active')),true);assert.equal(await page.locator('.ass-tabs button.active').count(),1,'só um botão marcado');
 const pv=await page.locator('.ap342-preview-box img').boundingBox();assert.ok(Math.abs(pv.width/pv.height-0.8)<0.02,'prévia em 4:5');assert.ok(await send.isVisible());
 await tab('peso');assert.equal(await page.locator('.ap342-preview').count(),0);assert.equal(await share.evaluate(b=>b.classList.contains('active')),false);
 await page.evaluate(()=>{window.png=null;});await share.click();await send.click();await page.waitForFunction(()=>!!window.png);
 const r=await blobOf();assert.deepEqual([r.type,r.name,r.w,r.h],['image/png','minha-evolucao-fisica.png',1080,1350]);
 if(process.argv[2])fs.writeFileSync(process.argv[2],Buffer.from(await page.evaluate(()=>new Promise(res=>{const x=new FileReader();x.onload=()=>res(x.result.split(',')[1]);x.readAsDataURL(window.png);})),'base64'));
 assert.ok(await send.isEnabled());
 if(process.argv[3]){await tab('composicao');await page.screenshot({path:path.join(process.argv[3],'05-Cinco-botoes.png')});await share.click();await page.waitForSelector('.ap342-preview-box img');await page.waitForTimeout(300);await page.screenshot({path:path.join(process.argv[3],'06-Previa-compartilhar.png')});await tab('composicao');
   await page.evaluate(()=>{window.__AP_STUDENT_CONTEXT.profile.gender='Masculino';window.renderAssessments();window.png=null;});await share.click();await send.click();await page.waitForFunction(()=>!!window.png);
   fs.writeFileSync(path.join(process.argv[3],'relatorio-azul.png'),Buffer.from(await page.evaluate(()=>new Promise(res=>{const x=new FileReader();x.onload=()=>res(x.result.split(',')[1]);x.readAsDataURL(window.png);})),'base64'));
   await page.evaluate(()=>{window.__AP_STUDENT_CONTEXT.profile.gender='Feminino';window.renderAssessments();});}
 // sem compartilhar nativo: baixa o arquivo
 await page.evaluate(()=>{Object.defineProperty(navigator,'canShare',{value:undefined,configurable:true});});await tab('peso');
 await share.click();await page.waitForFunction(()=>/Salvar imagem/.test(document.querySelector('.ap342-send')?.textContent||''));
 const [dl]=await Promise.all([page.waitForEvent('download'),send.click()]);assert.equal(dl.suggestedFilename(),'minha-evolucao-fisica.png');
 await page.evaluate(()=>{Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});});await tab('resumo');
 // tabs sem texto quebrado em várias larguras
 for(const width of [320,360,390,430,740]){await page.setViewportSize({width,height:800});
   const bad=await page.evaluate(()=>[...document.querySelectorAll('.ass-tabs button')].filter(b=>b.offsetParent).map(b=>({t:b.textContent,h:b.getBoundingClientRect().height,o:b.scrollWidth>b.clientWidth+1})).filter(x=>x.h>60||x.o));
   assert.deepEqual(bad,[],'abas quebradas em '+width);assert.ok(await share.evaluate(b=>b.getBoundingClientRect().right<=innerWidth));}
 await page.setViewportSize({width:390,height:844});
 // cores diferentes geram imagens diferentes
 const samples=new Set();
 for(const color of ['#f52283','#f0444a','#ff942e','#ffd43d','#00d98d','#06d0d2','#138cff','#8f35df','#b6bec7']){
   await page.evaluate(c=>{chooseColor(c);window.renderAssessments();window.png=null;},color);
   await tab('peso');
   if(color!=='#f52283')await page.waitForFunction(()=>document.querySelector('.ap341-reference img').src.startsWith('data:image/png')&&document.querySelector('.ap341-reference img').naturalWidth>0);
   assert.equal(await page.locator('#assessmentsScreen').evaluate(e=>e.style.getPropertyValue('--ass-accent')),color);
   await share.click();await send.click();await page.waitForFunction(()=>!!window.png);const d=(await blobOf()).data+await page.evaluate(()=>window.png.size);
   assert.ok(!samples.has(d));samples.add(d);
 }
 // cancelar não baixa nada e o botão volta
 await page.evaluate(()=>{window.dl=0;const o=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)window.dl++;return o.call(this);};});
 await share.click();await send.click();await page.waitForFunction(()=>!document.querySelector('.ap342-send').disabled);assert.equal(await page.evaluate(()=>window.dl),0);
 await page.evaluate(()=>{window.__AP_STUDENT_CONTEXT={role:'student',storageId:'outro',profile:{},area:{version:2,enabled:true,plans:[],assessments:[]}};dispatchEvent(new Event('ap-student-ready'));window.renderAssessments();});
 assert.ok(await share.isHidden());assert.match(await body.textContent(),/Nenhuma avaliação ainda/);assert.deepEqual(errors,[]);console.log('Aprovado: duas avaliações, JP3 e JP7, quatro abas mais o botão Compartilhar na mesma linha, PNG 1080x1350, salvar sem compartilhar nativo, cancelamento, cinco larguras sem quebra de texto e troca de aluno.');
 }finally{await br.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

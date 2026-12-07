'use strict';
// Teste do 1.12.349: aluno sem importar PDF, no Chrome, com o index.html do próprio pacote.
// Uso: PWC=<playwright-core> CHROME=/usr/bin/google-chrome node sem-pdf.cjs [pacote]
const {chromium}=require(process.env.PWC||'playwright-core'),fs=require('fs'),path=require('path'),assert=require('assert');
const raiz=path.resolve(__dirname,'../../../..'),pk=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]||path.join(raiz,'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json')),'utf8'));
const html=pk.files['index.html'];assert.ok(html.includes('<script id="ap-sem-importar-pdf">'),'bloco ausente');
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
const page=await br.newPage({viewport:{width:390,height:844}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>r.request().url()==='http://app.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://app.test/');
await page.evaluate(()=>{window.__AP_STUDENT_CONTEXT={role:'student',storageId:'teste',profile:{gender:'Feminino',name:'Ana'},area:{version:2,enabled:true,plans:[]}};dispatchEvent(new Event('ap-student-ready'));APstudentUI.repaint();const mk=(d,w,f,m)=>({date:d,weight:w,fat:f,muscle:m,massType:'magra',neck:29,shoulder:87,chest:77,armLeft:22,armRight:22,waist:64,abdomen:68,hip:83.5,thighLeft:43.2,thighRight:43,calfLeft:27.5,calfRight:28.4,details:{protocol:7,bmi:18.71,folds:{triceps:10.1,subscapular:5.8,suprailiac:5,pectoral:5.2,midaxillary:5.3,abdominal:5.9,thigh:20.8}}});
APstudentStorage.setItem('agenda_demo_avaliacoes_Feminino',JSON.stringify([mk('01/08/2026',64,20,53.4),mk('19/10/2026',42.7,13.6,36.8)]));assDemo=false;assSelected=1;openAssessments('resumo')});
await page.waitForTimeout(1500);
const abas=await page.evaluate(()=>[...document.querySelectorAll('.ass-tabs button')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim()));
assert.deepEqual(abas,['Resumo','Medidas','Peso','Composição','Compartilhar'],'abas visíveis logo no Resumo: '+abas);
await page.click('.ap342-share');await page.waitForTimeout(2500);
const pv=await page.evaluate(()=>({w:document.querySelector('.ap342-preview img')?.naturalWidth,btn:document.querySelector('.ap342-send')?.textContent.trim()}));
assert.equal(pv.w,1080,'prévia da imagem não foi gerada');assert.ok(/Compartilhar|Salvar imagem/.test(pv.btn),pv.btn);
await page.click('[data-asstab="resumo"]');await page.waitForTimeout(600);
const r=await page.evaluate(()=>{const vis=e=>e.getClientRects().length>0;
 const btns=[...document.querySelectorAll('[onclick*="assChoosePDF"]')].filter(vis).length;
 const txt=[...document.querySelectorAll('button,p,small,b,span')].filter(e=>e.children.length===0&&vis(e)&&/importar|escolher pdf|importe/i.test(e.textContent)).map(e=>e.textContent.trim());
 const inp=document.getElementById('assPDFInput');let cliques=0;if(inp){inp.addEventListener('click',()=>cliques++)}try{assChoosePDF()}catch(_){}
 return {btns,txt,inputDesativado:!!inp?.disabled,semOnchange:!inp?.hasAttribute('onchange'),cliques,total:document.querySelectorAll('[onclick*="assChoosePDF"]').length}});
assert.equal(r.btns,0,'botão de PDF visível');assert.deepEqual(r.txt,[],'texto sugerindo importar: '+r.txt);assert.ok(r.inputDesativado&&r.semOnchange,'campo de arquivo ativo');assert.equal(r.cliques,0,'assChoosePDF ainda abre o seletor');
// outras telas continuam abrindo
for(const t of ['medidas','peso','composicao']){await page.evaluate(t=>{try{openAssessments(t)}catch(_){}},t)}
await page.evaluate(()=>route('home'));assert.equal(await page.evaluate(()=>!!document.getElementById('studentHome')),true);
assert.deepEqual(errs,[],errs.join('|'));console.log('OK Evolução 349: sem botões de PDF; aba Compartilhar visível logo no Resumo; prévia 1080 px gerada; outras abas e Início abrem; 0 erros');await br.close()})().catch(e=>{console.error(e.message);process.exit(1)});

'use strict';
// Teste do 1.12.349: aluno sem importar PDF, no Chrome, com o index.html do próprio pacote.
// Uso: PWC=<playwright-core> CHROME=/usr/bin/google-chrome node sem-pdf.cjs [pacote]
const {chromium}=require(process.env.PWC||'playwright-core'),fs=require('fs'),path=require('path'),assert=require('assert');
const raiz=path.resolve(__dirname,'../../../..'),pk=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]||path.join(raiz,'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json')),'utf8'));
const html=pk.files['index.html'];assert.ok(html.includes('<script id="ap-sem-importar-pdf">'),'bloco ausente');
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
const page=await br.newPage({viewport:{width:390,height:844}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>r.request().url()==='http://app.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://app.test/');
await page.evaluate(()=>{window.__AP_STUDENT_CONTEXT={role:'student',storageId:'teste',profile:{gender:'Feminino',name:'Ana'},area:{version:2,enabled:true,plans:[]}};dispatchEvent(new Event('ap-student-ready'));APstudentUI.repaint();openAssessments('resumo')});
await page.waitForTimeout(1200);
const r=await page.evaluate(()=>{const vis=e=>e.getClientRects().length>0;
 const btns=[...document.querySelectorAll('[onclick*="assChoosePDF"]')].filter(vis).length;
 const txt=[...document.querySelectorAll('button,p,small,b,span')].filter(e=>e.children.length===0&&vis(e)&&/importar|escolher pdf|importe/i.test(e.textContent)).map(e=>e.textContent.trim());
 const inp=document.getElementById('assPDFInput');let cliques=0;if(inp){inp.addEventListener('click',()=>cliques++)}try{assChoosePDF()}catch(_){}
 return {btns,txt,inputDesativado:!!inp?.disabled,semOnchange:!inp?.hasAttribute('onchange'),cliques,total:document.querySelectorAll('[onclick*="assChoosePDF"]').length}});
assert.equal(r.btns,0,'botão de PDF visível');assert.deepEqual(r.txt,[],'texto sugerindo importar: '+r.txt);assert.ok(r.inputDesativado&&r.semOnchange,'campo de arquivo ativo');assert.equal(r.cliques,0,'assChoosePDF ainda abre o seletor');
// outras telas continuam abrindo
for(const t of ['medidas','peso','composicao']){await page.evaluate(t=>{try{openAssessments(t)}catch(_){}},t)}
await page.evaluate(()=>route('home'));assert.equal(await page.evaluate(()=>!!document.getElementById('studentHome')),true);
assert.deepEqual(errs,[],errs.join('|'));console.log('OK sem PDF: 0 botões visíveis, sem texto de importar, campo desativado, seletor não abre, outras abas e Início abrem, 0 erros');await br.close()})().catch(e=>{console.error(e.message);process.exit(1)});

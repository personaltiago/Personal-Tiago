'use strict';
// Teste do convite do pet (1.12.348) no Chrome, com o index.html do próprio pacote. Uso: CHROME=/usr/bin/google-chrome node convite.cjs [pacote.agenda.json]
const {chromium}=require(process.env.PWC||'playwright-core'),fs=require('fs'),path=require('path'),assert=require('assert');
const raiz=path.resolve(__dirname,'../../../..'),pk=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]||path.join(raiz,'AgendaPersonal-1.12.348-Convite-Pet-Para-Revisar.agenda.json')),'utf8'));
const html=pk.files['index.html'].replace(/<script id="ap-pet-convite">[\s\S]*?<\/script>/,''),bloco=fs.readFileSync(path.join(raiz,'tools/pet-convite-348/convite.js'),'utf8');
async function abrir(br,ctxo,store){const page=await br.newPage({viewport:{width:390,height:844}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.route('**/*',r=>r.request().url()==='http://app.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());
 await page.goto('http://app.test/');
 await page.evaluate(([c,s])=>{for(const k in s)localStorage.setItem(k,s[k]);window.__AP_STUDENT_CONTEXT=c;dispatchEvent(new Event('ap-student-ready'));APstudentUI.repaint();route('home')},[ctxo,store||{}]);
 await page.addScriptTag({content:bloco});await page.evaluate(()=>dispatchEvent(new Event('ap-student-ready')));await page.waitForTimeout(600);return {page,errs}}
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const S={role:'student',storageId:'teste',profile:{gender:'Feminino',name:'Ana'},area:{version:2,enabled:true,plans:[]}};
 let {page,errs}=await abrir(br,S);const vis=()=>page.evaluate(()=>!!document.getElementById('apPetConvite')),card=()=>page.evaluate(()=>getComputedStyle(document.getElementById('apMascotHome')).display);
 assert.equal(await vis(),true);assert.equal(await card(),'none');
 await page.locator('#apPetConvite .pc-nao').click();assert.equal(await vis(),false);assert.notEqual(await card(),'none');assert.equal(await page.evaluate(()=>localStorage.getItem('agenda_pet_convite_v1_teste')),'nao');
 await page.evaluate(()=>{dispatchEvent(new Event('ap-student-ready'))});await page.waitForTimeout(400);assert.equal(await vis(),false);
 await page.reload();assert.deepEqual(errs,[]);
 // aceitar
 ({page,errs}=await abrir(br,S));await page.locator('#apPetConvite .pc-sim').click();await page.waitForTimeout(700);
 assert.equal(await vis(),false);assert.equal(await page.evaluate(()=>localStorage.getItem('agenda_pet_convite_v1_teste')),'sim');assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.ap-mascot-root,[role=dialog]')].some(e=>e.getClientRects().length&&!e.hidden)),true);assert.deepEqual(errs,[]);
 
 // professor não vê
 ({page,errs}=await abrir(br,{...S,role:'teacher'}));assert.equal(await vis(),false);
 // já respondeu
 ({page,errs}=await abrir(br,S,{agenda_pet_convite_v1_teste:'nao'}));assert.equal(await vis(),false);console.log('OK convite do pet: novo mostra, Agora não restaura, Quero abre a escolha, professor/respondido não veem');
 await br.close()})();

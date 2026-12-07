'use strict';
// 1.12.344 (AP-002): aviso visual quando a evolução de algum aluno não foi gravada. Usa o bloco real do pacote.
// Uso: CHROME=/usr/bin/google-chrome node equipe/testes/navegador/aviso-evolucao-344/aviso.cjs [pasta-de-capturas]
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/tmp/pwc/node_modules/playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
const pkg=require('../../../../AgendaPersonal-1.12.344-Aviso-Evolucao-Para-Revisar.agenda.json');
const html=pkg.files['professor.html'],a=html.indexOf('<script id="ap-evolucao-pendente-aviso">'),b=html.indexOf('</script>',a);
assert.ok(a>0&&b>a,'bloco do aviso presente');const codigo=html.slice(a+'<script id="ap-evolucao-pendente-aviso">'.length,b);
assert.equal(html.split('<script id="ap-servidor-firebase">').length,2);
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
 try{
  const page=await br.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<!doctype html><body><h1>teste</h1></body>');
  await page.evaluate(()=>{window.__respostas=[];window.__sync=0;window.APTeacherSync={sync(){window.__sync++}};window.fetch=async()=>new Response(JSON.stringify(window.__respostas.shift()),{status:201,headers:{'content-type':'application/json'}});});
  await page.addScriptTag({content:codigo});
  const box=page.locator('#apEvolucaoPendenteAviso');
  const post=r=>page.evaluate(async r=>{window.__respostas.push(r);const x=await fetch('https://x.test/api/teacher-agenda',{method:'POST'});await x.json();await new Promise(r=>setTimeout(r,50));},r);
  await post({saved:true,revision:'r',evolucaoPendente:2});
  await box.waitFor();assert.match(await box.textContent(),/Agenda salva, mas a evolução de 2 alunos/);
  if(process.argv[2])await page.screenshot({path:path.join(process.argv[2],'08-Aviso-evolucao.png')});
  await post({saved:true,revision:'r',evolucaoPendente:1});assert.match(await box.textContent(),/de 1 aluno ainda/);assert.equal(await box.count(),1,'um aviso só');
  await box.getByText('Tentar de novo').click();assert.equal(await page.evaluate(()=>window.__sync),1);assert.equal(await box.count(),0);
  await post({saved:true,revision:'r',evolucaoPendente:3});await box.waitFor();await post({saved:true,revision:'r'});assert.equal(await box.count(),0,'some quando a sincronização seguinte vem sem pendência');
  await post({saved:true,revision:'r',evolucaoPendente:1});await box.waitFor();await box.getByLabel('Fechar aviso').click();assert.equal(await box.count(),0);
  // não mostra para GET, para outras rotas, nem para erro
  await page.evaluate(async()=>{window.__respostas.push({saved:true,evolucaoPendente:5});await fetch('https://x.test/api/teacher-agenda',{method:'GET'});window.__respostas.push({saved:true,evolucaoPendente:5});await fetch('https://x.test/api/student-photos',{method:'POST'});await new Promise(r=>setTimeout(r,50));});
  assert.equal(await box.count(),0);assert.deepEqual(errors,[]);
  console.log('Aprovado: aviso com a quantidade certa, Tentar de novo, some sem pendência, fecha, ignora GET e outras rotas, sem erro de página.');
 }finally{await br.close();}
})().catch(e=>{console.error(e);process.exit(1);});

'use strict';
// Auditoria de fluxo do app do aluno (index.html do pacote): contexto de aluno fictício com ficha de treino, percorre cada rota,
// clica em cada botão não destrutivo e registra erros de página/console, rolagem horizontal, imagens quebradas e telas vazias.
// NÃO altera nenhum arquivo do app. Uso: PWC=<playwright> CHROME=<chrome> node aluno.cjs [pacote.agenda.json] [saida.json]
const {chromium}=require(process.env.PWC||'playwright'),fs=require('fs'),path=require('path'),os=require('os'),http=require('http');
const raiz=path.resolve(__dirname,'../../../..');
const pk=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]||path.join(raiz,'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json')),'utf8'));
const saida=path.resolve(process.argv[3]||path.join(os.tmpdir(),'auditoria-aluno.json'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aud-aluno-'));
for(const n of ['index.html','cadastro.html','avaliacoes.html'])fs.writeFileSync(path.join(dir,n),pk.files[n]);
// Formato da ficha que o professor entrega ao aluno (area.plans): exercício com rows [{reps,load,rest}], dia com weekday.
const ex=(id,name,n=3)=>({id,name,muscles:'Glúteo',rows:Array.from({length:n},()=>({reps:'10',load:null,rest:60}))});
const PLANOS=[{id:'p1',name:'Ficha A',organization:'sequence',days:[
 {id:'d1',name:'Treino A',weekday:null,exercises:[ex('e1','Elevação de Quadril',4),ex('e2','Glúteo coice'),ex('e3','Stiff com Halteres'),ex('e4','Prancha')]},
 {id:'d2',name:'Treino B',weekday:null,exercises:[ex('e6','Supino'),ex('e7','Remada'),ex('e9','Agachamento')]}]}];
// [nome, id da seção, comando que abre a tela]. A execução do exercício tem três estados: lista, treino iniciado e detalhe.
const ID_TREINO='p1~d1';
const ROTAS=[['home','studentHome',"route('home')"],['agenda','agendaScreen',"route('agenda')"],['payments','paymentsScreen',"route('payments')"],['profile','profileScreen',"route('profile')"],['history','historyScreen',"route('history')"],['workouts','workoutsScreen',"route('workouts')"],['assessments','assessmentsScreen',"route('assessments')"],
 ['exercicio-lista','exerciseScreen',"openExerciseHub('"+ID_TREINO+"')"],['exercicio-em-curso','exerciseScreen',"openExerciseHub('"+ID_TREINO+"');beginExerciseWorkout()"],['exercicio-detalhe','exerciseScreen',"openExerciseHub('"+ID_TREINO+"');beginExerciseWorkout();openExerciseDetail(0)"]];
const PERIGOSO=/concluir|encerrar treino|exclu|apag|remov|delet|sair|logout|arquiv|encerr|limpar|restaur|zerar|resetar|enviar|publicar|sincron|importar|backup|desinstal|baixar|compartilh|whatsapp|ligar|pdf|finalizar treino|salvar/i;
(async()=>{
 // O app do aluno busca cadastro.html/avaliacoes.html por fetch (só funciona em http, como no site publicado): serve a pasta localmente.
 const srv=http.createServer((q,r)=>{const f=path.join(dir,path.basename(q.url.split('?')[0])||'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end(fs.readFileSync(f))});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE='http://127.0.0.1:'+srv.address().port;
 const br=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
 const rel={pacote:pk.version,viewports:{}};
 for(const vp of [{w:390,h:844},{w:360,h:640}]){
  let ctx=null,page=null;const errs=[];let atual='(abertura)';
  const iniciar=async()=>{
   if(ctx)await ctx.close().catch(()=>{});
   ctx=await br.newContext({viewport:{width:vp.w,height:vp.h},hasTouch:true,isMobile:true,timezoneId:'America/Cuiaba',locale:'pt-BR'});page=await ctx.newPage();
   page.on('pageerror',e=>errs.push({tela:atual,tipo:'pageerror',msg:e.message.slice(0,200)}));
   page.on('console',m=>{if(m.type()==='error'&&!/net::ERR|Failed to load resource|blocked|ERR_FAILED/i.test(m.text()))errs.push({tela:atual,tipo:'console',msg:m.text().slice(0,200)})});
   page.on('dialog',d=>(d.type()==='beforeunload'?d.accept():d.dismiss()).catch(()=>{}));
   await page.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
   await page.addInitScript(()=>{window.open=()=>null});
   await page.clock.install({time:new Date('2026-12-07T12:00:00Z')});
   await page.goto(BASE+'/index.html',{waitUntil:'domcontentloaded',timeout:60000});await page.waitForTimeout(1500);
   await page.evaluate(plans=>{window.__AP_STUDENT_CONTEXT={role:'student',storageId:'teste',profile:{gender:'Feminino',name:'Ana Teste'},area:{version:2,enabled:true,plans}};dispatchEvent(new Event('ap-student-ready'))},PLANOS);
   await page.waitForTimeout(1500)};
  await iniciar();const navegou=[];
  const telas={};
  for(const [rota,id,abrir] of ROTAS){
   atual=rota;const antes=errs.length;
   const r=await page.evaluate(a=>{try{(0,eval)(a);return 'ok'}catch(e){return 'ERRO '+e.message}},abrir);
   await page.waitForTimeout(500);
   const info=await page.evaluate(id=>{const s=document.getElementById(id);if(!s)return null;const vis=e=>e.getClientRects().length>0;
     const dupIds=(()=>{const c={};document.querySelectorAll('[id]').forEach(e=>c[e.id]=(c[e.id]||0)+1);return Object.keys(c).filter(k=>c[k]>1).slice(0,5)})(),nome=e=>(e.textContent||e.getAttribute('aria-label')||e.title||e.getAttribute('alt')||(e.querySelector('img[alt]')&&e.querySelector('img[alt]').alt)||'').trim(),btns=[...s.querySelectorAll('button,[role=button]')].filter(vis),semNome=btns.filter(b=>!nome(b)).slice(0,4).map(b=>(b.id||b.className||b.tagName).toString().slice(0,40)),pequeno=btns.filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&(r.width<32||r.height<32)}).length,inputsSemRotulo=[...s.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea')].filter(i=>vis(i)&&!i.labels?.length&&!i.getAttribute('aria-label')&&!i.getAttribute('aria-labelledby')&&!i.title&&!i.placeholder).slice(0,4).map(i=>(i.id||i.name||i.type).toString().slice(0,30)); return {dupIds,semNome,pequeno,inputsSemRotulo,ativa:vis(s),overflowX:document.documentElement.scrollWidth>innerWidth+1,imgQuebrada:[...s.querySelectorAll('img')].filter(i=>vis(i)&&i.complete&&i.naturalWidth===0).length,botoes:[...s.querySelectorAll('button,[role=button]')].filter(vis).length,vazio:s.innerText.trim().length<10,textoCortado:[...s.querySelectorAll('button,h1,h2,h3,p,span')].filter(e=>vis(e)&&e.children.length===0&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow==='hidden'&&getComputedStyle(e).textOverflow!=='ellipsis').slice(0,3).map(e=>e.textContent.trim().slice(0,30))}},id);
   const lista=await page.evaluate(id=>[...document.getElementById(id)?.querySelectorAll('button,[role=button]')||[]].map((b,i)=>({i,txt:(b.textContent||b.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,40),vis:b.getClientRects().length>0,dis:b.disabled})).filter(b=>b.vis&&!b.dis),id);
   const cliques=[];
   for(const b of lista.slice(0,40)){
    if(PERIGOSO.test(b.txt))continue;
    const e0=errs.length;
    try{
    const res=await page.evaluate(({id,i})=>{const el=[...document.getElementById(id)?.querySelectorAll('button,[role=button]')||[]][i];if(!el)return 'sumiu';try{el.click();return 'ok'}catch(e){return 'ERRO '+e.message}},{id,i:b.i});
    await page.waitForTimeout(150);await page.keyboard.press('Escape');
    await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close&&d.close()));
    cliques.push({txt:b.txt,res,erros:errs.length-e0});if(errs.length>e0)errs[errs.length-1].botao=b.txt;
    await page.evaluate(a=>{try{(0,eval)(a)}catch(_){}},abrir);await page.waitForTimeout(80);
    }catch(e){if(!/context was destroyed|navigation/i.test(e.message))throw e;
     navegou.push({tela:rota,botao:b.txt,url:page.url().slice(-60)});cliques.push({txt:b.txt,res:'navegou',erros:0});await iniciar();await page.evaluate(a=>{try{(0,eval)(a)}catch(_){}},abrir);await page.waitForTimeout(300)}
   }
   telas[rota]={rota:r,info,clicados:cliques.length,comErro:cliques.filter(c=>c.erros).map(c=>c.txt),errosNaTela:errs.length-antes};
  }
  rel.viewports[vp.w+'x'+vp.h]={telas,erros:errs,navegou};await ctx.close().catch(()=>{});
 }
 await br.close();srv.close();fs.writeFileSync(saida,JSON.stringify(rel,null,1));
 for(const [vp,v] of Object.entries(rel.viewports)){console.log('\n=== '+vp+' | erros totais '+v.erros.length);
  for(const [t,r] of Object.entries(v.telas))console.log(t.padEnd(12),'rota='+r.rota,'ativa='+r.info?.ativa,'ovX='+r.info?.overflowX,'img✗='+r.info?.imgQuebrada,'vazio='+r.info?.vazio,'btn='+r.info?.botoes,'semNome='+(r.info?.semNome?.length||0),'alvo<32px='+r.info?.pequeno,'inputSemRotulo='+(r.info?.inputsSemRotulo?.length||0),'idDup='+(r.info?.dupIds?.length||0),'clicados='+r.clicados,'erros='+r.errosNaTela,r.info?.textoCortado?.length?'cortado:'+JSON.stringify(r.info.textoCortado):'');
  for(const n of v.navegou)console.log('  NAVEGOU',n.tela,'[btn '+n.botao+']',n.url);
  for(const e of v.erros.slice(0,15))console.log('  ERRO',e.tela,e.tipo,e.botao?'[btn '+e.botao+']':'',e.msg)}
 console.log('\nrelatório:',saida);
})().catch(e=>{console.error('FALHOU',e);process.exit(1)});

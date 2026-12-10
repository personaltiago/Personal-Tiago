'use strict';
// Auditoria de fluxo do app do professor (professor.html do pacote): abre cada tela com dados fictícios, clica em cada botão
// não destrutivo e registra erros de página/console, rolagem horizontal, imagens quebradas e botões que não reagem.
// NÃO altera nenhum arquivo do app. Uso: PWC=<playwright> CHROME=<chrome> node professor.cjs [pacote.agenda.json] [saida.json]
const {chromium}=require(process.env.PWC||'playwright'),fs=require('fs'),path=require('path'),os=require('os');
const raiz=path.resolve(__dirname,'../../../..');
const pk=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]||path.join(raiz,'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json')),'utf8'));
const saida=path.resolve(process.argv[3]||path.join(os.tmpdir(),'auditoria-professor.json'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aud-prof-')),arq=path.join(dir,'professor.html');fs.writeFileSync(arq,pk.files['professor.html']);
const TELAS=['today','week','availability','followup','finance','dashboard','students','workouts','settings','waitlist','history','makeup','more','notices','feedback-settings','text-size'];
const PERIGOSO=/exclu|apag|remov|delet|sair|logout|arquiv|encerr|cancelar aula|limpar|restaur|zerar|resetar|enviar|publicar|sincron|importar|backup|desinstal|bloquear|baixar|compartilh|whatsapp|ligar/i;
const VIEWPORTS=[{w:390,h:844},{w:360,h:640}];
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
 const rel={pacote:pk.version,viewports:{}};
 for(const vp of VIEWPORTS){
  const ctx=await br.newContext({viewport:{width:vp.w,height:vp.h}}),page=await ctx.newPage();
  const errs=[];let atual='(abertura)';
  page.on('pageerror',e=>errs.push({tela:atual,tipo:'pageerror',msg:e.message.slice(0,200)}));
  page.on('console',m=>{if(m.type()==='error'&&!/net::ERR|Failed to load resource|blocked|ERR_FAILED/i.test(m.text()))errs.push({tela:atual,tipo:'console',msg:m.text().slice(0,200)})});
  page.on('dialog',d=>(d.type()==='beforeunload'?d.accept():d.dismiss()).catch(()=>{}));
  await page.route('**/*',r=>r.request().url().startsWith('file://')?r.continue():r.abort());
  await page.addInitScript(()=>{window.open=()=>null;});
  await page.clock.install({time:new Date('2026-12-07T12:00:00Z')});
  await page.goto('file://'+arq);await page.waitForTimeout(2500);
  await page.evaluate(()=>{const iso=d=>d.toISOString().slice(0,10),hoje=new Date();
   for(let i=0;i<20;i++){const sid='s'+i;
    state.students.push({id:sid,name:'Aluno Teste '+i,studentType:i%3?'regular':'online',phone:'65990000'+String(i).padStart(3,'0'),location:'Academia',notes:'',financeEnabled:true,startDate:iso(new Date(hoje-86400000*90)),dueDate:iso(new Date(hoje.getTime()+86400000*((i%9)-4))),monthlyValue:'150',paymentStatus:i%4?'paid':'pending'});
    state.lessons.push({id:'l'+i,studentId:sid,date:iso(hoje),time:String(6+i%12).padStart(2,'0')+':00',duration:60,type:'personal',location:'Academia',lead:30,repeat:'weekly',repeatDays:[hoje.getDay()],notes:''});
    state.payments.push({id:'p'+i,studentId:sid,studentName:'Aluno Teste '+i,paidAt:new Date(hoje-86400000*20).toISOString(),dueDate:iso(new Date(hoje-86400000*20)),amount:150})}
   state.occurrenceStatus[occurrenceKey('l3',iso(hoje))]='cancelada';save()});
  const telas={};
  for(const t of TELAS){
   atual=t;const antes=errs.length;
   const ok=await page.evaluate(t=>{try{showScreen(t);return !!document.getElementById('screen-'+t)}catch(e){return 'ERRO '+e.message}},t);
   await page.waitForTimeout(300);
   const info=await page.evaluate(t=>{const s=document.getElementById('screen-'+t);if(!s)return null;
     const vis=e=>e.getClientRects().length>0;
     const sobra=[...s.querySelectorAll('*')].filter(e=>vis(e)&&e.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(e).position!=='fixed').slice(0,4).map(e=>(e.id||e.className||e.tagName).toString().slice(0,50));
     const dupIds=(()=>{const c={};document.querySelectorAll('[id]').forEach(e=>c[e.id]=(c[e.id]||0)+1);return Object.keys(c).filter(k=>c[k]>1).slice(0,5)})(),nome=e=>(e.textContent||e.getAttribute('aria-label')||e.title||e.getAttribute('alt')||(e.querySelector('img[alt]')&&e.querySelector('img[alt]').alt)||'').trim(),btns=[...s.querySelectorAll('button,[role=button]')].filter(vis),semNome=btns.filter(b=>!nome(b)).slice(0,4).map(b=>(b.id||b.className||b.tagName).toString().slice(0,40)),pequeno=btns.filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&(r.width<32||r.height<32)}).length,inputsSemRotulo=[...s.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea')].filter(i=>vis(i)&&!i.labels?.length&&!i.getAttribute('aria-label')&&!i.getAttribute('aria-labelledby')&&!i.title&&!i.placeholder).slice(0,4).map(i=>(i.id||i.name||i.type).toString().slice(0,30)); return {dupIds,semNome,pequeno,inputsSemRotulo,ativa:vis(s),altura:Math.round(s.getBoundingClientRect().height),overflowX:document.documentElement.scrollWidth>innerWidth+1,sobra,imgQuebrada:[...s.querySelectorAll('img')].filter(i=>vis(i)&&i.complete&&i.naturalWidth===0).length,botoes:[...s.querySelectorAll('button,[role=button]')].filter(vis).length,vazio:s.innerText.trim().length<10}},t);
   const lista=await page.evaluate(t=>[...document.getElementById('screen-'+t)?.querySelectorAll('button,[role=button]')||[]].map((b,i)=>({i,txt:(b.textContent||b.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,40),vis:b.getClientRects().length>0,dis:b.disabled})).filter(b=>b.vis&&!b.dis),t);
   const cliques=[];
   for(const b of lista.slice(0,40)){
    if(PERIGOSO.test(b.txt))continue;
    const e0=errs.length;
    const r=await page.evaluate(({t,i})=>{const bs=[...document.getElementById('screen-'+t)?.querySelectorAll('button,[role=button]')||[]];const el=bs[i];if(!el)return 'sumiu';try{el.click();return 'ok'}catch(e){return 'ERRO '+e.message}},{t,i:b.i});
    await page.waitForTimeout(120);
    await page.keyboard.press('Escape');
    const aberto=await page.evaluate(()=>[...document.querySelectorAll('dialog[open],.modal.open,.sheet.open,[aria-modal=true]')].filter(e=>e.getClientRects().length).length);
    if(aberto)await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close&&d.close())});
    cliques.push({txt:b.txt,res:r,erros:errs.length-e0,modal:aberto});
    if(errs.length>e0)errs[errs.length-1].botao=b.txt;
    await page.evaluate(t=>{try{showScreen(t)}catch(_){}},t);await page.waitForTimeout(60);
   }
   telas[t]={existe:ok,info,clicados:cliques.length,comErro:cliques.filter(c=>c.erros).map(c=>c.txt),errosNaTela:errs.length-antes};
  }
  rel.viewports[vp.w+'x'+vp.h]={telas,erros:errs};
  await ctx.close();
 }
 await br.close();
 fs.writeFileSync(saida,JSON.stringify(rel,null,1));
 for(const [vp,v] of Object.entries(rel.viewports)){console.log('\n=== '+vp+' | erros totais '+v.erros.length);
  for(const [t,r] of Object.entries(v.telas))console.log(t.padEnd(18),'existe='+r.existe,'ativa='+r.info?.ativa,'ovX='+r.info?.overflowX,'img✗='+r.info?.imgQuebrada,'vazio='+r.info?.vazio,'btn='+r.info?.botoes,'semNome='+(r.info?.semNome?.length||0),'alvo<32px='+r.info?.pequeno,'inputSemRotulo='+(r.info?.inputsSemRotulo?.length||0),'idDup='+(r.info?.dupIds?.length||0),'clicados='+r.clicados,'erros='+r.errosNaTela,r.info?.sobra?.length?'sobra:'+r.info.sobra.join(','):'');
  for(const e of v.erros.slice(0,15))console.log('  ERRO',e.tela,e.tipo,e.botao?'[btn '+e.botao+']':'',e.msg)}
 console.log('\nrelatório:',saida);
})().catch(e=>{console.error('FALHOU',e);process.exit(1)});

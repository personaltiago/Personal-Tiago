'use strict';
// Teste no Chrome da opção "Música no treino" do site do aluno (site-aluno/descanso-alarme.cjs). Monta o site servido a partir de
// um pacote com site-aluno/montar.cjs e abre a página real do aluno num servidor local, com aluno e treino FICTÍCIOS. Simula o
// iPhone (agente de usuário + navigator.audioSession falso, que só registra o tipo pedido) e o Android. Confere: a linha e o painel
// no Perfil (escondidos no Android; no iPhone, "Priorizar o aviso" por padrão, e o toque em "Priorizar a música" grava a escolha),
// o descanso no jeito padrão, o modo música (tipo "ambient", sem cartão "Descanso", pede tela acesa) e o realinhamento ao voltar
// com a tela bloqueada no meio do descanso. Tira telas do painel nos temas escuro e claro. O som com a tela bloqueada e a música de
// outro app só se conferem no aparelho.
// Uso: node equipe/testes/navegador/descanso-musica-site/musica.cjs <pacote.agenda.json | pasta do site montado>
const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'playwright'),fs=require('fs'),path=require('path'),http=require('http');
const os=require('os'),{execFileSync}=require('child_process');
const ARG=path.resolve(process.argv[2]||'');
let DIR=ARG;
if(/\.agenda\.json$/.test(ARG)){DIR=fs.mkdtempSync(path.join(os.tmpdir(),'site-musica-'));execFileSync('node',[path.join(__dirname,'../../../../site-aluno/montar.cjs'),ARG,DIR],{stdio:'ignore'})}
const SAIDA=fs.mkdtempSync(path.join(os.tmpdir(),'musica-telas-'));
const IPH='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1';
const AND='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const ex=(id,n,rest)=>({id,name:'Ex '+id,muscles:'G',rows:Array.from({length:n},()=>({reps:'10',load:null,rest}))});
const planos=rest=>[{id:'p1',name:'Ficha A',organization:'sequence',days:[{id:'d1',name:'Treino A',weekday:null,exercises:[ex('e1',6,rest)]}]}];
const INSTR=iphone=>{const L=window.__L=[];const log=(k,o)=>L.push({t:Math.round(performance.now()),k,...(o||{})});
 if(iphone){let t='auto';const s={};Object.defineProperty(s,'type',{get:()=>t,set:v=>{t=v;log('audioSession',{v})}});Object.defineProperty(navigator,'audioSession',{value:s,configurable:true});}
 const W=navigator.wakeLock;if(W){const r=W.request.bind(W);W.request=async k=>{log('wakeLock-pede',{tipo:k});try{const x=await r(k);log('wakeLock-ok');x.addEventListener('release',()=>log('wakeLock-solto'));return x}catch(e){log('wakeLock-recusado',{m:e.name});throw e}}}
 const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){const r=P.apply(this,arguments);log('play');if(!this.__i){this.__i=1;window.__el=this;for(const e of ['ended','emptied'])this.addEventListener(e,()=>log('el-'+e))}Promise.resolve(r).then(()=>log('play-ok'),e=>log('play-recusado',{m:e.name}));return r};
 for(const N of ['OscillatorNode','AudioBufferSourceNode']){const S=window[N].prototype.start;window[N].prototype.start=function(){log('webaudio');return S.apply(this,arguments)}}};
(async()=>{
 const srv=http.createServer((q,r)=>{const n=path.basename(q.url.split('?')[0])||'index.html',f=path.join(DIR,n);if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':/\.html$/.test(n)?'text/html; charset=utf-8':'application/octet-stream'});r.end(fs.readFileSync(f))});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE='http://127.0.0.1:'+srv.address().port;
 const br=await chromium.launch({args:['--no-sandbox','--autoplay-policy=document-user-activation-required']});
 const R={};let falhas=0;const ok=(c,m)=>{if(!c){falhas++;console.log('FALHA',m)}else console.log('ok  ',m)};
 async function abrir(ua,iphone,rest){const ctx=await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,userAgent:ua});await ctx.grantPermissions([],{origin:BASE});const page=await ctx.newPage();const erros=[];page.on('pageerror',e=>erros.push(e.message.slice(0,160)));
  await page.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());await page.addInitScript(INSTR,iphone);
  await page.goto(BASE+'/index.html?navegador=1',{waitUntil:'domcontentloaded'});await page.waitForTimeout(1200);
  await page.evaluate(p=>{window.__AP_STUDENT_CONTEXT={role:'student',storageId:'teste-mus',profile:{gender:'Feminino',name:'Aluna'},area:{version:2,enabled:true,plans:p}};dispatchEvent(new Event('ap-student-ready'))},planos(rest));await page.waitForTimeout(1000);return {ctx,page,erros}}
 const L=p=>p.evaluate(()=>window.__L.splice(0));
 const linha=p=>p.evaluate(()=>{const b=document.getElementById('apSiteMusicaOpen'),pn=document.getElementById('apSiteMusicaPanel');return b&&{vis:b.getClientRects().length>0,aberto:!!pn&&pn.getClientRects().length>0,exp:b.getAttribute('aria-expanded'),st:document.getElementById('apSiteMusicaStatus').textContent,marcado:[...document.querySelectorAll('input[name="apSiteMusicaModo"]')].filter(x=>x.checked).map(x=>x.value).join(',')}});
 // tela só da linha + painel (área do Perfil que mudou)
 const tela=async(p,nome)=>{const r=await p.evaluate(()=>{const a=document.getElementById('apSiteMusicaOpen').getBoundingClientRect(),pn=document.getElementById('apSiteMusicaPanel'),b=pn.getClientRects().length?pn.getBoundingClientRect():a;return {x:0,y:Math.max(0,a.top-12),width:innerWidth,height:Math.min(innerHeight,b.bottom+12)-Math.max(0,a.top-12)}});await p.screenshot({path:path.join(SAIDA,nome),clip:r})};
 const umFim=lg=>(lg.includes('el-ended')&&!lg.includes('webaudio'))||(!lg.includes('el-ended')&&lg.filter(k=>k==='webaudio').length===3&&lg.includes('el-emptied'));
 const treino=p=>p.evaluate(()=>{openExerciseHub('p1~d1');beginExerciseWorkout();openExerciseDetail(0)});
 // 1) Android: sem linha, descanso como antes
 {const {ctx,page,erros}=await abrir(AND,false,4);await page.evaluate(()=>route('profile'));await page.waitForTimeout(300);const l=await linha(page);
  ok(l&&!l.vis&&!l.aberto,'Android: linha e painel "Música no treino" escondidos');await treino(page);await page.waitForTimeout(300);await L(page);
  await page.click('#exRestButton');await page.waitForTimeout(300);const st=await page.evaluate(()=>({a:APRestAlarm.armado(),meta:navigator.mediaSession.metadata&&navigator.mediaSession.metadata.title,m:APRestAlarm.musica()}));
  await page.waitForTimeout(5500);const lg=(await L(page)).map(x=>x.k);
  ok(st.a&&st.a.ok&&!st.a.musica&&st.meta==='Descanso'&&!st.m,'Android: arma no jeito padrão (cartão Descanso)');ok(umFim(lg)&&!lg.includes('wakeLock-pede')&&!lg.includes('audioSession'),'Android: um único som no fim, sem tela acesa e sem mudar o tipo de som '+(lg.includes('el-ended')?'(pelo elemento)':'(pelo caminho de recuperação: defeito conhecido do #238)'));
  ok(erros.length===0,'Android: sem erro de página '+JSON.stringify(erros));await ctx.close()}
 // 2) iPhone: linha visível, desligada por padrão; descanso padrão
 {const {ctx,page,erros}=await abrir(IPH,true,4);await page.evaluate(()=>route('profile'));await page.waitForTimeout(300);let l=await linha(page);
  ok(l&&l.vis&&!l.aberto&&l.exp==='false'&&l.marcado==='aviso'&&l.st==='Prioridade: aviso do descanso','iPhone: linha visível, painel fechado, "Priorizar o aviso" por padrão — "'+(l&&l.st)+'"');
  await page.screenshot({path:path.join(SAIDA,'perfil-linha.png')});
  await treino(page);await page.waitForTimeout(300);await L(page);await page.click('#exRestButton');await page.waitForTimeout(300);
  let st=await page.evaluate(()=>({a:APRestAlarm.armado(),meta:navigator.mediaSession.metadata&&navigator.mediaSession.metadata.title,t:navigator.audioSession.type}));
  await page.waitForTimeout(5500);let lg=(await L(page)).map(x=>x.k);
  ok(st.a&&st.a.ok&&!st.a.musica&&st.meta==='Descanso'&&st.t==='auto'&&umFim(lg)&&!lg.includes('wakeLock-pede'),'iPhone, opção desligada: jeito padrão intacto '+(lg.includes('el-ended')?'(pelo elemento)':'(caminho de recuperação, #238)'));
  // escolhe "Priorizar a música" pelo Perfil (cliques reais: abre o painel e toca na escolha)
  await page.evaluate(()=>{navigator.mediaSession.metadata=null;route('profile')});await page.waitForTimeout(300);await page.click('#apSiteMusicaOpen');await page.waitForTimeout(500);l=await linha(page);
  ok(l.aberto&&l.exp==='true'&&l.marcado==='aviso','iPhone: a linha abre o painel com "Priorizar o aviso" marcado');await tela(page,'painel-aviso-escuro.png');
  await page.click('#apSiteMusicaPanel input[value="musica"]');await page.waitForTimeout(200);l=await linha(page);
  ok(l.marcado==='musica'&&l.st==='Prioridade: música (deixe a tela acesa)','iPhone: toque em "Priorizar a música" troca a escolha — "'+l.st+'"');await tela(page,'painel-musica-escuro.png');
  ok(await page.evaluate(()=>localStorage.getItem('ap_site_aluno_musica_treino_v1'))==='1','preferência gravada');
  await page.evaluate(()=>document.getElementById('profileScreen').classList.add('profile-light'));await page.waitForTimeout(100);await tela(page,'painel-musica-claro.png');
  await page.evaluate(()=>document.getElementById('profileScreen').classList.remove('profile-light'));
  await page.click('#apSiteMusicaOpen');await page.waitForTimeout(100);l=await linha(page);ok(!l.aberto&&l.exp==='false','iPhone: tocar de novo na linha fecha o painel');
  await treino(page);await page.waitForTimeout(300);await L(page);await page.click('#exRestButton');await page.waitForTimeout(400);
  st=await page.evaluate(()=>({a:APRestAlarm.armado(),meta:navigator.mediaSession.metadata,t:navigator.audioSession.type}));
  ok(st.a&&st.a.ok&&st.a.musica&&st.t==='ambient'&&st.meta===null,'iPhone, opção ligada: tipo ambient e sem cartão Descanso');
  // realinhamento: simula 2 s congelado e volta antes do fim
  await page.waitForTimeout(800);
  const re=await page.evaluate(async()=>{const el=window.__el;el.pause();el.currentTime=0.2;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));await new Promise(r=>setTimeout(r,1500));
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));await new Promise(r=>setTimeout(r,200));
    const a=APRestAlarm.armado();return {ct:el.currentTime,esperado:a.sil-(a.fim-Date.now())/1000,paused:el.paused}});
  ok(Math.abs(re.ct-re.esperado)<0.4&&!re.paused,'iPhone, opção ligada: realinha ao voltar ('+re.ct.toFixed(2)+' s x esperado '+re.esperado.toFixed(2)+' s)');
  await page.waitForTimeout(4000);lg=(await L(page)).map(x=>x.k);
  ok(lg.filter(k=>k==='wakeLock-pede').length===2,'iPhone, opção ligada: pede tela acesa no toque e de novo ao voltar à página (o Chromium sem tela recusa: '+lg.includes('wakeLock-recusado')+')');ok(lg.includes('el-ended')&&!lg.includes('webaudio'),'opção ligada: o próprio áudio toca o alarme até o fim, sem som reserva');
  // atraso no fim com a tela ligada: 0,5 s atrás do relógio, o áudio pula para o alarme em vez de ser cortado
  await treino(page);await page.waitForTimeout(300);await L(page);await page.click('#exRestButton');await page.waitForTimeout(400);
  await page.evaluate(()=>{const a=APRestAlarm.armado();setTimeout(()=>{const el=window.__el;el.currentTime=Math.max(0,el.currentTime-0.5)},Math.max(0,a.fim-Date.now()-300))});
  await page.waitForTimeout(5500);lg=(await L(page)).map(x=>x.k);
  ok(lg.includes('el-ended')&&!lg.includes('webaudio'),'opção ligada: áudio atrasado no fim pula para o alarme, sem som reserva');
  ok(erros.length===0,'iPhone: sem erro de página '+JSON.stringify(erros));await ctx.close()}
 await br.close();srv.close();console.log('\nTelas do Perfil: '+SAIDA);console.log(falhas?'FALHAS: '+falhas:'Todos aprovados');process.exit(falhas?1:0)
})().catch(e=>{console.error('FALHOU',e);process.exit(1)});

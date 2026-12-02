'use strict';
// 1.12.334: a ponte ap-servidor-firebase nas páginas reais (index, professor, cadastro). Sem rede: Firestore e servidor antigo
// são simulados pelo Playwright. Uso: node equipe/testes/navegador/servidor-firebase-334/servidor-firebase-chrome.cjs [pasta]
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/tmp/pwc/node_modules/playwright-core');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const RAIZ=path.resolve(__dirname,'../../../..'),P='AgendaPersonal-1.12.334-Servidor-Firebase-Para-Revisar.agenda.json',B='AgendaPersonal-1.12.333-Evolucao-Primeira-Carga-Para-Revisar.agenda.json';
const ORIGEM='https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';
let ok=0,falhas=0;const conferir=(n,c,d='')=>{c?ok++:falhas++;console.log((c?'OK   ':'FALHA')+' '+n+(d?' — '+d:''))};
(async()=>{
 const p=JSON.parse(fs.readFileSync(path.join(RAIZ,P),'utf8')),b=JSON.parse(fs.readFileSync(path.join(RAIZ,B),'utf8'));
 conferir('versão 1.12.334 / 440, sem assinatura',p.version==='1.12.334'&&p.sequence===440&&!('agendaSignature' in p));
 const tag='<script id="ap-servidor-firebase">';
 for(const f of Object.keys(b.files)){const h=p.files[f];if(['index.html','professor.html','cadastro.html'].includes(f)){const i=h.indexOf(tag),j=h.indexOf('</script>',i)+9;conferir(f+': só a ponte foi acrescentada, logo no começo do <head>',i>0&&i<=h.search(/<head>/i)+6&&h.slice(0,i)+h.slice(j)===b.files[f])}else conferir(f+': igual ao 1.12.333',h===b.files[f])}
 const srv=http.createServer((q,r)=>{const f=q.url.slice(1).split('?')[0];const c=p.files[f];if(!c){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end(c)});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
 const nav=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 for(const f of ['index.html','professor.html','cadastro.html']){
  const c=await nav.newContext({viewport:{width:412,height:915}});const pg=await c.newPage();const erros=[],antigo=[],firestore=[];
  pg.on('pageerror',e=>erros.push(e.message));
  await pg.route('**/*',r=>{const u=r.request().url();if(u.startsWith(base))return r.continue();
   if(u.startsWith(ORIGEM)){antigo.push(new URL(u).pathname);return r.fulfill({status:200,contentType:'application/json',body:'{"antigo":true}'})}
   if(u.startsWith('https://firestore.googleapis.com/')){firestore.push(r.request().method()+' '+decodeURIComponent(new URL(u).pathname.split('/documents/')[1]||''));return r.fulfill({status:404,contentType:'application/json',body:'{}'})}
   return r.abort()});
  await pg.goto(base+f);await pg.waitForTimeout(1200);
  const inst=await pg.evaluate(()=>({ponte:!!window.__AP_SERVIDOR_FIREBASE,primeiro:document.head.firstElementChild?.id}));
  conferir(f+': ponte instalada e é o primeiro script do <head>',inst.ponte&&inst.primeiro==='ap-servidor-firebase',JSON.stringify(inst));
  const tok='x.'+Buffer.from(JSON.stringify({user_id:'aluno-teste'})).toString('base64url')+'.assinatura-de-teste-0123456789';
  const r=await pg.evaluate(async([o,t])=>{const a=await fetch(o+'/api/student-evolution',{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:'{}'});const b=await fetch(o+'/api/student-photos',{method:'POST',headers:{Authorization:'Bearer '+t},body:'{}'});return [a.status,await a.text(),b.status]},[ORIGEM,tok]);
  conferir(f+': /api/student-evolution vai ao Firestore, não ao ChatGPT',firestore.some(x=>x==='GET usuarios/aluno-teste')&&!antigo.includes('/api/student-evolution'),JSON.stringify({firestore,antigo,r}));
  conferir(f+': /api/student-photos continua no servidor antigo',antigo.includes('/api/student-photos'));
  conferir(f+': nenhum erro de página',erros.length===0,erros.join(' | '));
  await c.close();
 }
 await nav.close();srv.close();console.log(`\n${ok} ok, ${falhas} falha(s).`);process.exit(falhas?1:0);
})().catch(e=>{console.error(e);process.exit(1)});

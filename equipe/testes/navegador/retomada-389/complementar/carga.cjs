'use strict';
// Executar da raiz do projeto com Node e Playwright. CHROME pode indicar o executável.
const local=require('node:module').createRequire(process.cwd()+'/entrada.cjs');
const assert=require('node:assert/strict');
const {chromium}=local('playwright');
const {professor,base,nova,erros}=local('./equipe/testes/navegador/retomada-389/comparar.cjs');
async function abrir(b,pacote,densa){
 const p=await professor(b,pacote,300);
 await p.evaluate(densa=>{
  window.hora='2026-12-18T09:25:00.001';
  const db=JSON.parse(localStorage.getItem(DB_KEY));
  if(densa)for(const a of db.lessons)a.repeatDays=[0,1,2,3,4,5,6];
  db.history=Array.from({length:200},(_,i)=>({id:'h'+i,text:'Registro fictício de aula '+i,at:Date.now()-60000*i}));
  localStorage.setItem(DB_KEY,JSON.stringify(db));
  const quadro=()=>new Promise(r=>requestAnimationFrame(r));
  window.ensaio=async()=>{
   await quadro();
   const orig=window.renderDashboard,gerar=window.dadosDoPainel;
   let desenhos=0,serializacoes=0,instantaneo=0,ms=0,caracteres=0;
   const t=performance.now();
   function evento(alvo,ev){
    window.renderDashboard=function(...args){desenhos++;return orig.apply(this,args)};
    if(gerar)window.dadosDoPainel=function(...args){
     const s=performance.now(),dados=gerar.apply(this,args);
     instantaneo+=performance.now()-s;serializacoes++;caracteres=dados.length;return dados;
    };
    const t0=performance.now();
    try{alvo.dispatchEvent(ev)}
    finally{ms+=performance.now()-t0;window.renderDashboard=orig;if(gerar)window.dadosDoPainel=gerar}
   }
   evento(document,new Event('visibilitychange'));await quadro();
   evento(window,new Event('focus'));await quadro();
   evento(window,new PageTransitionEvent('pageshow',{persisted:false}));
   const elapsed=performance.now()-t;
   if(state.history.length!==200||state.students.length!==300||state.lessons.length!==300)throw Error('volume diferente');
   return {desenhos,serializacoes,instantaneo,ms,elapsed,caracteres,tela:document.getElementById('screen-dashboard').innerText};
  };
 },densa);
 return p;
}
function resumo(v){const a=v.slice().sort((x,y)=>x-y);return [(a[14]+a[15])/2,a[28],a[29]].map(n=>+n.toFixed(2))}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
 try{
  for(const densa of [false,true]){
   const paginas=[await abrir(b,base,densa),await abrir(b,nova,densa)];
   const m=[[],[]];
   for(let i=0;i<=30;i++){
    let tela;
    for(const k of i%2?[1,0]:[0,1]){
     const v=await paginas[k].evaluate(()=>ensaio());
     if(tela!==undefined)assert.equal(v.tela,tela);tela=v.tela;delete v.tela;
     assert.equal(v.desenhos,k?1:4);if(k)assert(v.serializacoes>0);
     if(i)m[k].push(v);
    }
   }
   for(const [k,amostras] of m.entries()){
    const stats={};for(const campo of ['ms','elapsed','instantaneo','serializacoes','desenhos','caracteres'])stats[campo]=resumo(amostras.map(v=>v[campo]));
    console.log(JSON.stringify({densa,versao:[base,nova][k].version,stats,amostras}));
   }
   for(const p of paginas)await p.close();
  }
  assert.deepEqual(erros,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

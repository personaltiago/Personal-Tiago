'use strict';
// Exemplo na raiz do projeto: node equipe/testes/navegador/retomada-389/eventos.cjs
// PRIMEIRO_389 opcional aponta para o JSON de 0d87a55, para medir também o rascunho anterior.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), crypto=require('node:crypto');
const {professor,base,nova,erros}=require('./comparar.cjs');
const candidatos=[['388',base]];
if(process.env.PRIMEIRO_389){
  const raw=fs.readFileSync(process.env.PRIMEIRO_389);
  assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'c955e0f630faee81d83b508cac4a2bd81d1fe9c7716da2387d6cf041b828a2fe');
  candidatos.push(['389-inicial',JSON.parse(raw)]);
}
candidatos.push(['389-revista',nova]);
async function preparar(p,densa){
  await p.evaluate(densa=>{
    const NativeDate=Object.getPrototypeOf(window.Date);
    const inicio=performance.now(), baseHora=+new NativeDate('2026-12-18T09:25:00.001');
    // Mesmo dia e fuso em todas as máquinas. O relógio avança durante os eventos.
    window.Date=class extends NativeDate{
      constructor(...args){super(...(args.length?args:[window.Date.now()]))}
      static now(){return baseHora+Math.floor(performance.now()-inicio)}
    };
    if(densa){
      const dados=JSON.parse(localStorage.getItem(DB_KEY));
      for(const aula of dados.lessons)aula.repeatDays=[0,1,2,3,4,5,6];
      localStorage.setItem(DB_KEY,JSON.stringify(dados));
    }
    window.medirEventos=async separados=>{
      const quadro=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      await quadro();
      const original=window.renderDashboard;
      let desenhos=0,ms=0;
      function enviar(alvo,evento){
        window.renderDashboard=function(...args){desenhos++;return original.apply(this,args)};
        const t=performance.now();
        try{alvo.dispatchEvent(evento)}
        finally{ms+=performance.now()-t;window.renderDashboard=original}
      }
      const t=performance.now();
      enviar(document,new Event('visibilitychange'));
      if(separados)await quadro();
      enviar(window,new Event('focus'));
      if(separados)await quadro();
      enviar(window,new PageTransitionEvent('pageshow',{persisted:false}));
      return {desenhos,ms,decorrido:performance.now()-t};
    };
  },densa);
}
function resumo(v){
  const ord=v.slice().sort((a,b)=>a-b);
  return [(ord[14]+ord[15])/2,ord[28],ord[29]].map(t=>+t.toFixed(2));
}
async function executar(b,densa){
  const paginas=[];
  try{
    for(const [nome,pacote] of candidatos){
      const p=await professor(b,pacote,150);
      paginas.push({nome,p});await preparar(p,densa);
    }
    for(const separados of [false,true]){
      const medidas=paginas.map(()=>[]);
      for(let i=0;i<=30;i++){
        for(let j=0;j<paginas.length;j++){
          const k=(j+i)%paginas.length;
          const {nome,p}=paginas[k];
          const v=await p.evaluate(s=>medirEventos(s),separados);
          if(i===0)continue;
          medidas[k].push(v);
          if(nome==='388')assert.equal(v.desenhos,4);
          if(nome==='389-revista')assert.equal(v.desenhos,1);
        }
      }
      medidas.forEach((amostras,k)=>console.log(JSON.stringify({
        nome:paginas[k].nome,densa,separados,n:amostras.length,
        desenhos:amostras.reduce((r,a)=>{r[a.desenhos]=(r[a.desenhos]||0)+1;return r},{}),
        eventosMs:resumo(amostras.map(a=>a.ms)),decorridoMs:resumo(amostras.map(a=>a.decorrido))
      })));
    }
  }finally{for(const {p} of paginas)await p.close()}
}
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
  try{for(const densa of [false,true])await executar(b,densa);assert.deepEqual(erros,[])}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

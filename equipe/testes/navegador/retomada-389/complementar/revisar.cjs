'use strict';
// Rodar pelo Node a partir da raiz do repositório em a0efaa4, com Playwright.
// CHROME pode apontar para um Chromium local. Sem dados pessoais ou acesso externo.
const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const local=createRequire(process.cwd()+'/entrada.cjs');
const {chromium}=local('playwright');
const {professor,base,nova,erros}=local('./equipe/testes/navegador/retomada-389/comparar.cjs');
async function validar(b,pacote){
 const p=await professor(b,pacote,10);
 try {
 const r=await p.evaluate(async()=>{
  const id=s=>document.getElementById(s);
  const focar=()=>window.dispatchEvent(new Event('focus'));
  const mostrar=()=>document.dispatchEvent(new Event('visibilitychange'));
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  const ler=()=>({dia:lastFinanceDay,data:id('dashboardTodayDate').textContent,aulas:[...id('dashboardTodayList').querySelectorAll('[data-home-lesson]')].map(e=>[e.dataset.homeLesson,e.dataset.homeDate]),vence:+id('dashboardFinanceToday').textContent,atraso:+id('dashboardFinanceOverdue').textContent,painel:id('screen-dashboard').innerText});
  const resultado=[];
  for(const todos of [true,false])for(const [antes,depois,evento] of [
   ['2026-12-18','2026-12-19','focus'],
   ['2026-12-31','2027-01-01','visibilitychange'],
   ['2028-02-28','2028-02-29','pageshow']
  ]){
    const db=JSON.parse(localStorage.getItem(DB_KEY));
    db.students.forEach((s,i)=>s.dueDate=todos||i<4?antes:'2029-01-01');
    db.lessons.forEach((a,i)=>{a.repeat='weekly'; a.repeatDays=[new Date((i%2?depois:antes)+'T12:00:00').getDay()]});
    localStorage.setItem(DB_KEY,JSON.stringify(db));
    window.hora=antes+'T23:59:59.999';mostrar();await frame();
    const a=ler();
    window.hora=depois+'T00:00:00.000';
    if(evento==='focus')focar();
    else if(evento==='pageshow')window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:false}));
    else mostrar();
    const d=ler();await frame();focar();
    resultado.push({todos,evento,antes,depois,a,d,repetido:ler()});
  }
  function cor(c){const t=document.createElement('canvas');t.width=t.height=4;const ctx=t.getContext('2d');ctx.fillStyle=c;ctx.fillRect(0,0,4,4);return t.toDataURL()}
  const azul=cor('#003399'),verde=cor('#199a19');
  const fotos=[];
  async function conferir(esperada,etapa){
    const img=id('headerTrainerPhoto').querySelector('img');
    if(img)await img.decode();
    fotos.push({etapa,ok:esperada?(img?.getAttribute('src')===esperada&&img.naturalWidth===4):!img&&!!id('headerTrainerPhoto').querySelector('.trainer-photo-initials')});
  }
  const db=JSON.parse(localStorage.getItem(DB_KEY));
  db.trainerProfile={name:'Perfil Teste',photoDataUrl:azul};
  localStorage.setItem(DB_KEY,JSON.stringify(db));mostrar();await conferir(azul,'leitura');
  state.trainerProfile.photoDataUrl=verde;focar();await conferir(verde,'troca sem mudar nome');
  state.trainerProfile.photoDataUrl='';focar();await conferir('','volta às iniciais');
  mostrar();await conferir(azul,'releitura');
  db.trainerProfile.photoDataUrl=verde;localStorage.setItem(DB_KEY,JSON.stringify(db));mostrar();await conferir(verde,'nova foto gravada');
  return {resultado,fotos};
 });
 console.error(r.resultado.map(({a,d})=>[a.data,a.aulas.length,d.data,d.aulas.length]),r.fotos);
 for(const {todos,a,d,antes,depois,repetido} of r.resultado){
  assert.equal(a.dia,antes);assert.equal(d.dia,depois);assert.notEqual(a.data,d.data);
  assert.deepEqual([a.vence,a.atraso,d.vence,d.atraso],todos?[10,0,0,10]:[4,0,0,4]);
  for(const [t,data] of [[a,antes],[d,depois]]){
   assert.equal(t.aulas.length,t===d&&todos?0:3);assert(t.aulas.every(v=>v[1]===data));
  }
  if(!todos)assert.deepEqual(d.aulas.map(v=>v[0]),['l5','l7','l9']);
  assert.deepEqual(d,repetido);
 }
 for(const f of r.fotos)assert(f.ok,f.etapa);
 return r;
 }finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
 try{
  const antes=await validar(b,base),depois=await validar(b,nova);
  assert.deepEqual(antes,depois);assert.deepEqual(erros,[]);
  console.log(JSON.stringify({chromium:b.version(),versoes:[base.version,nova.version],equivalentes:true,...depois},null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

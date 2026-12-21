'use strict';
// Execute na raiz com Playwright. CHROME pode apontar para um Chromium local.
// Somente respostas locais, sem conta real, Android, Firebase ou rede externa.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {gerar, ARQUIVO} = require('../../../../tools/gerar-389.cjs');
// Este teste histórico compara a 389 à 388 mesmo após a referência do manifesto avançar.
const base = require('../../../../AgendaPersonal-1.12.388-Atualizacao-Consolidada-Para-Revisar.agenda.json'), nova = require('../../../../' + ARQUIVO);
assert.equal(JSON.stringify(gerar(base)) === JSON.stringify(nova), true, 'pacote não reproduzível');
const erros = [];
async function pagina(browser, html) {
  const p = await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/Cuiaba',serviceWorkers:'block'});
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('**/*',r=>r.request().url()==='https://local.test/' ? r.fulfill({contentType:'text/html',body:html}) : r.abort());
  return p;
}
async function professor(browser, pacote, n) {
  const p=await pagina(browser,pacote.files['professor.html']);
  await p.addInitScript(n=>{
    const students=Array.from({length:n},(_,i)=>({id:'s'+i,name:'Teste '+i,studentType:'presencial',financeEnabled:true,
      dueDate:'2026-12-18',monthlyValue:100,startDate:'2026-09-01'}));
    const lessons=students.map((s,i)=>({id:'l'+i,studentId:s.id,date:'2026-09-01',repeat:'weekly',
      repeatDays:i%2?[2,4,6]:[1,3,5],time:String(10+i%10)+':00',duration:60}));
    localStorage.setItem('agendaPersonalTL_v1',JSON.stringify({students,lessons}));
    // Congela só a data civil. performance.now e a fila de quadros continuam reais.
    const NativeDate=Date;
    window.hora='2026-12-18T09:59:59.500';
    window.Date=class extends NativeDate {
      constructor(...args){super(...(args.length?args:[window.hora]))}
      static now(){return +new NativeDate(window.hora)}
    };
  },n);
  await p.goto('https://local.test/');
  await p.waitForTimeout(450);
  await p.evaluate(()=>{
    showScreen('dashboard');
    window.amostra=()=>{
      let chamadas=0;
      const fn=window.renderDashboard;
      window.renderDashboard=function(...a){chamadas++;return fn.apply(this,a)};
      const t=performance.now();
      try{
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('focus'));
        return {ms:performance.now()-t,chamadas};
      }finally{window.renderDashboard=fn}
    };
  });
  return p;
}
async function compararTelas(p) {
  return p.evaluate(async()=>{
    const dados=[],snap=()=>dados.push(document.querySelector('#screen-dashboard').innerText);
    const quadro=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    for(const hora of ['09:59:59.500','10:00:00.000','10:00:00.001','10:00:30.000','11:00:00.000','11:00:00.001']){
      window.hora='2026-12-18T'+hora;
      amostra();snap();await quadro();
    }
    window.hora='2026-12-18T10:00:00.000';
    document.dispatchEvent(new Event('visibilitychange'));
    window.hora='2026-12-18T10:00:00.001';
    window.dispatchEvent(new Event('focus'));snap();
    await quadro();
    // Simula revisão recebida enquanto a página estava oculta.
    const db=JSON.parse(localStorage.getItem(DB_KEY));
    db.students[0].name='Alterado';db.students[4].dueDate='2026-12-08';
    db.students[1].studentType='online';
    localStorage.setItem(DB_KEY,JSON.stringify(db));amostra();snap();
    for(const rota of ['students-presencial','students-online','students-archived','students-payment-pending','students-unassigned','students-tools']){
      showScreen(rota);dados.push(document.getElementById('screen-students').innerText);
    }
    showScreen('students-presencial');
    state.students[0].name='Mudou na tela';renderAll();
    dados.push(document.getElementById('screen-students').innerText);
    showScreen('dashboard');window.hora='2026-12-19T00:00:00.050';
    updateClock();snap();window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));snap();
    return dados;
  });
}
async function conferencia(browser) {
  const p=await pagina(browser,'<!doctype html><body></body>');
  await p.goto('https://local.test/');
  const js=nova.files['index.html'].match(/<script id="ap-release-center">([\s\S]*?)<\/script>/)[1];
  await p.addScriptTag({content:js});
  const resultados=await p.evaluate(()=>{
    let uid='a';
    window.APaccounts={isTeacher:()=>true,teacherUid:()=>uid};
    const item=i=>({version:'1.12.'+i,sequence:i+106,notes:'Teste',recordedAt:Date.now()-i});
    let installed=389;
    window.APWebPlatform={getUpdateStatus:()=>JSON.stringify({installedVersion:item(installed).version,
      installedSequence:installed+106,contentVerified:true,manifest:item(installed)})};
    const key='agenda_release_history_v1_a';
    for(installed=285;installed<=389;installed++)APReleaseCenter.observe();
    installed=389;
    const antes=localStorage.getItem(key);
    APReleaseCenter.openConference();
    const toggle=document.getElementById('apReleaseHistoryToggle');
    const resumo=()=>[document.querySelectorAll('#apReleaseHistory details').length,toggle.getAttribute('aria-expanded'),
      document.getElementById('apReleaseHistoryControl').hidden,document.querySelector('#apReleaseHistory summary small')?.parentElement.textContent];
    const r=[JSON.parse(antes).length,resumo()];toggle.click();r.push(resumo());toggle.click();r.push(resumo());
    r.push(antes===localStorage.getItem(key));installed=310;APReleaseCenter.openConference();r.push(resumo());
    toggle.click();uid='b';window.dispatchEvent(new Event('ap-account-changed'));APReleaseCenter.openConference();r.push(resumo());
    return r;
  });
  const [q,inicio,tudo,menos,intacto,restaurada,outra]=resultados;
  assert.equal(q,100);assert.deepEqual(inicio.slice(0,3),[5,'false',false]);
  assert.deepEqual(tudo.slice(0,3),[100,'true',false]);assert.deepEqual(menos,inicio);
  assert.equal(intacto,true);assert.match(restaurada[3],/1\.12\.310/);
  assert.deepEqual(outra.slice(0,3),[1,'false',true]);
  await p.close();console.log('Conferência OK',resultados);
}
async function principal() {
  const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
  try{
    await conferencia(b);
    for(const n of [10,30,50,100,300]){
      const par=[await professor(b,base,n),await professor(b,nova,n)];
      const amostras=[[],[]];
      for(let i=0;i<7;i++)for(const k of i%2?[1,0]:[0,1]){
        const a=await par[k].evaluate(()=>amostra());
        assert.equal(a.chamadas,k?1:3);
        if(i)amostras[k].push(a.ms);
        await par[k].waitForTimeout(55);
      }
      const rotas=amostras.map(v=>{const ord=[...v].sort((a,b)=>a-b);return {ms:v,mediana:(ord[2]+ord[3])/2,p95:ord[5]}});
      console.log(n,JSON.stringify(rotas));
      if(n===10){
        const [original,candidata]=await Promise.all(par.map(compararTelas));
        assert.equal(original.length,17);
        assert.match(original[2],/Em andamento/);assert.match(original[7],/Alterado/);assert.match(original[7],/em atraso/);
        assert.match(original[14],/Mudou na tela/);
        for(let i=0;i<original.length;i++)assert.equal(candidata[i],original[i],'tela '+i);
        console.log('17 comparações de telas OK');
      }
      for(const p of par)await p.close();
    }
    assert.deepEqual(erros,[]);
  }finally{await b.close()}
}
module.exports = {professor, base, nova, erros};
if (require.main === module) principal().catch(e=>{console.error(e);process.exitCode=1});

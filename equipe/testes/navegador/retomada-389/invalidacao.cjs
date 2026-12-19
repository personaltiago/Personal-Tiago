'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {professor,base,nova,erros}=require('./comparar.cjs');

async function roteiro(p){
  return p.evaluate(async()=>{
    const tela=()=>['screen-dashboard','morePendingCount','dashboardRecentList','brandSubtitle']
      .map(id=>document.getElementById(id).innerText);
    const exibir=()=>document.dispatchEvent(new Event('visibilitychange'));
    const focar=()=>window.dispatchEvent(new Event('focus'));
    const abrir=restaurada=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:restaurada}));
    const quadro=()=>new Promise(r=>requestAnimationFrame(r));
    const resultados=[], contar=(nome,evento)=>{
      const original=window.renderDashboard;
      let vezes=0;
      window.renderDashboard=function(...args){vezes++;return original.apply(this,args)};
      try{evento()}finally{window.renderDashboard=original}
      resultados.push({nome,vezes,tela:tela()});
    };
    window.hora='2026-12-18T09:59:58.900';
    exibir();
    await quadro();await quadro();
    window.hora='2026-12-18T09:59:59.100';
    contar('segundo diferente',focar);
    window.hora='2026-12-18T10:00:00.000';
    contar('início exato',focar);
    window.hora='2026-12-18T10:00:00.001';
    contar('início mais 1 ms',focar);
    window.hora='2026-12-18T11:00:00.000';
    contar('fim exato',()=>abrir(false));
    window.hora='2026-12-18T11:00:00.001';
    contar('fim mais 1 ms',()=>abrir(false));
    state.students[0].name='Nome em memória';
    contar('nome',focar);
    state.lessons[0].location='Sala nova';
    contar('local',focar);
    state.students[4].dueDate='2026-12-04';
    contar('vencimento',focar);
    state.occurrenceStatus[occurrenceKey('l0','2026-12-18')]='cancelada';
    contar('cancelamento',focar);
    state.dismissedMakeups[occurrenceKey('l0','2026-12-18')]=true;
    contar('reposição dispensada',focar);
    state.trainerProfile={name:'Exemplo Teste'};
    contar('perfil',focar);
    state.history.unshift({id:'teste',at:Date.now(),text:'Exemplo fictício'});
    contar('histórico',focar);
    state.panelPreferences={tipDismissed:true};
    contar('aviso',focar);
    contar('mesmos dados',()=>abrir(false));
    // Uma escrita de outra aba invalida o reaproveitamento. Apenas a rotina normal
    // de leitura pode substituir o estado local por uma revisão recebida.
    const db=JSON.parse(localStorage.getItem(DB_KEY));
    db.students[0].name='Revisão recebida';
    localStorage.setItem(DB_KEY,JSON.stringify(db));
    window.dispatchEvent(new StorageEvent('storage',{key:DB_KEY}));
    contar('storage',focar);
    contar('restauração de página',()=>abrir(true));
    exibir();window.dispatchEvent(new Event('blur'));contar('blur',focar);
    exibir();contar('relógio periódico',()=>updateClock());
    window.hora='2026-12-19T00:00:00.005';
    contar('virada do dia',focar);
    exibir();await new Promise(r=>setTimeout(r,3150));contar('expiração',focar);
    return resultados;
  });
}

(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
  try{
    const paginas=[await professor(b,base,10),await professor(b,nova,10)];
    const [antes,depois]=await Promise.all(paginas.map(roteiro));
    assert.deepEqual(erros,[]);
    const dispensaveis=['segundo diferente','início exato','mesmos dados'];
    for(const [i,r] of depois.entries()){
      assert.deepEqual(r.tela,antes[i].tela,r.nome);
      assert.equal(r.vezes===0,dispensaveis.includes(r.nome),r.nome);
    }
    const texto=nome=>depois.find(r=>r.nome===nome).tela[0];
    assert.match(texto('início mais 1 ms'),/Em andamento/);
    // Às 11h a aula das 10h ainda está em andamento e a das 12h já entra em Em breve.
    assert.match(texto('fim exato'),/Em andamento/);assert.match(texto('fim exato'),/Em breve/);
    assert.doesNotMatch(texto('fim mais 1 ms'),/Em andamento/);
    assert.match(texto('nome'),/Nome em memória/);
    assert.match(texto('local'),/Sala nova/);
    assert.match(texto('restauração de página'),/Revisão recebida/);
    console.log(depois.length,'comparações com a referência aprovadas');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

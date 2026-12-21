'use strict';
// Mede, no Chromium, o trabalho do professor ao voltar ao app (desbloqueio) em cada tela, e ao iniciar o treino e o intervalo
// de uma série. Páginas reais do pacote, dados FICTÍCIOS, ponte Android de mentira (só conta as chamadas), sem rede.
// Não mede o aparelho: o custo do Java (alarmes) não aparece aqui; a ponte responde na hora.
// Uso (da raiz): node equipe/testes/desempenho-treino/medir-treino.cjs [pacote.agenda.json] [--alunos 30] [--cpu 4] [--rep 5]
//   [--trocar arquivo.js]  aplica um protótipo (script injetado depois da página) para comparar antes e depois.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PACOTE = args.find(a => a.endsWith('.agenda.json')) || 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const ALUNOS = Number(opt('--alunos', 30)), CPU = Number(opt('--cpu', 4)), REP = Number(opt('--rep', 5));
const PROTOTIPO = opt('--trocar', '');
// --fichas F: além da ficha aberta (aluno s0), os alunos s1…s(F-1) têm uma ficha (padrão 3 treinos × 10 exercícios; veja --dias).
// A área online de cada aluno é remontada 350 ms depois de cada renderAll (bloco data-ap-student-area), então isso pesa na volta ao app.
const FICHAS = Number(opt('--fichas', 1)), JANELA = Number(opt('--janela', 2500));
// --dias D --exercicios E: tamanho de cada ficha (padrão 3 × 10). Com --dias, a ficha aberta (s0) também passa a ter D treinos,
// com E exercícios no treino aberto (até 12, os nomes fixos do catálogo); sem --dias, tudo fica como nas medições anteriores.
const DIAS = Number(opt('--dias', 3)), EXS = Number(opt('--exercicios', 10)), PERFIL = args.includes('--dias');
const CORRECAO = args.includes('--correcao'); // serve a página com a correção por área A aplicada (sem injetar script)
const original = JSON.parse(fs.readFileSync(path.resolve(RAIZ, PACOTE), 'utf8')).files['professor.html'];
const comA = CORRECAO ? (m => m.aplicar(original, m.montar(PACOTE)))(require('./correcao-a.cjs')) : original;
// --correcao-b: aplica também a correção B (catálogo montado uma vez por área de aluno; tools/areas-alunos-rapidas), com ou sem a A.
const CORRECAO_B = args.includes('--correcao-b');
const comB = CORRECAO_B ? (m => m.aplicar(comA, m.montar(PACOTE, comA)))(require('./correcao-b.cjs')) : comA;
// --correcao-c: aplica também a correção C (foco no treino presencial; tools/foco-no-treino), sobre o que vier antes.
const CORRECAO_C = args.includes('--correcao-c');
const html = CORRECAO_C ? (m => m.aplicar(comB, m.montar(PACOTE, comB)))(require('./correcao-c.cjs')) : comB;
const extra = PROTOTIPO ? fs.readFileSync(path.resolve(PROTOTIPO), 'utf8') : '';

function estado(nomes, vinculo, catalogo = []) {
  const dias = ['seg', 'ter', 'qua', 'qui', 'sex'];
  const students = [], lessons = [];
  for (let i = 0; i < ALUNOS; i++) {
    const id = 's' + i;
    students.push({id, name: 'Aluno Fictício ' + i, studentType: 'presencial', phone: '', financeEnabled: true, dueDate: '2027-01-10', paymentReminderDays: 3});
    lessons.push({id: 'l' + i, studentId: id, date: '2026-12-01', time: String(6 + i % 14).padStart(2, '0') + ':00', duration: 60, type: 'presencial', repeat: 'weekly', repeatDays: [1 + i % 5, 1 + (i + 2) % 5]});
  }
  const exercises = (PERFIL ? nomes.slice(0, EXS) : nomes).map((n, k) => ({id: 'e' + k, name: n.name, ...(vinculo ? {catalogId: n.id} : {}), sets: '3', reps: '12', load: '20', rest: '60s', muscle: 'Glúteo', category: 'Musculação'}));
  return {students, lessons, occurrenceStatus: {}, payments: [], history: [], workoutExecutions: [], workoutDrafts: {},
    workoutPlans: [{id: 'p1', studentId: 's0', name: 'Ficha A', organization: 'week', visibility: 'always', startDate: '2026-11-01', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises},
      ...(PERFIL ? Array.from({length: DIAS - 1}, (_, k) => dia(0, k + 1)) : [])]},
      ...Array.from({length: Math.max(0, Math.min(FICHAS, ALUNOS) - 1)}, (_, k) => { const a = k + 1; return {id: 'p' + (a + 1), studentId: 's' + a, name: 'Ficha', organization: 'week', visibility: 'always', startDate: '2026-11-01',
        days: Array.from({length: DIAS}, (_, d) => dia(a, d)) }; })]};
  function dia(a, d) {
    return {id: 'd' + a + '-' + d, name: 'Treino ' + String.fromCharCode(65 + d), weekday: DIAS === 3 ? 1 + d * 2 : d % 7, exercises: Array.from({length: EXS}, (_, j) => { const c = catalogo[(a * 31 + d * EXS + j * 7) % catalogo.length] || {name: 'Exercício ' + j};
      return {id: 'x' + a + '-' + d + '-' + j, name: c.name, ...(vinculo && c.id ? {catalogId: c.id} : {}), sets: '3', reps: '12', load: '20', rest: '60s'}; })};
  }
}

const ponte = () => {
  const c = window.__ponte = {sync: 0, syncBytes: 0, rest: 0, timer: 0};
  window.Android = {
    getTimerOverlayStatus: () => JSON.stringify({showing: false, dismissed: false, kind: ''}),
    syncLessonAlarms: json => { c.sync++; c.syncBytes += json.length; return true; },
    startWorkoutRest: () => { c.rest++; return true; }, cancelWorkoutRest: () => true,
    startLessonTimer: () => { c.timer++; return true; }, cancelLessonTimer: () => true,
    startStudentRest: () => true, cancelStudentRest: () => {},
  };
};

// Conta chamadas das funções globais e de localStorage.setItem. Funções de nível superior são propriedades do window.
const contar = () => {
  const c = window.__contagem = {};
  for (const nome of ['renderAll', 'renderWorkouts', 'renderWorkoutDay', 'workoutCatalogItems', 'workoutSearchKey', 'withWorkoutGuidance', 'syncNativeAlarms', 'save', 'renderDashboard']) {
    const f = window[nome]; if (typeof f !== 'function') continue;
    c[nome] = 0; window[nome] = function () { c[nome]++; return f.apply(this, arguments); };
  }
  const set = Storage.prototype.setItem; c.setItem = 0; c.setItemBytes = 0;
  Storage.prototype.setItem = function (k, v) { c.setItem++; c.setItemBytes += String(v).length; return set.call(this, k, v); };
};
const zerar = () => { for (const k of Object.keys(window.__contagem)) window.__contagem[k] = 0; for (const k of Object.keys(window.__ponte)) window.__ponte[k] = 0; };

async function medir(navegador, base, cenario) {
  const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message.slice(0, 200)));
  pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => { window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}}; });
  await pg.addInitScript(ponte);
  await pg.goto(base + '/p.html', {waitUntil: 'load', timeout: 120000});
  await pg.waitForTimeout(1500);
  // Nomes reais do catálogo do app para a ficha (com e sem vínculo pelo id).
  const nomes = await pg.evaluate(() => WORKOUT_STARTER_EXERCISES.filter((_, i) => i % 37 === 0).slice(0, 12).map(e => ({id: e.id, name: e.name})));
  const catalogo = await pg.evaluate(() => WORKOUT_STARTER_EXERCISES.map(e => ({id: e.id, name: e.name})));
  await pg.evaluate(e => { localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(e)); }, estado(nomes, cenario.vinculo, catalogo));
  await pg.reload({waitUntil: 'load', timeout: 120000});
  await pg.waitForTimeout(1500);
  if (extra) await pg.addScriptTag({content: extra});
  await pg.evaluate(contar);
  await pg.evaluate(t => {
    if (t === 'more') showScreen('more');
    else if (t === 'dashboard') showScreen('dashboard');
    else { showScreen('workouts'); openWorkoutStudent('s0'); selectWorkoutPlan('p1'); openWorkoutDay('d1'); if (t === 'sessao') startWorkoutSession(); }
  }, cenario.tela);
  await pg.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(pg);
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: CPU});
  const amostras = [];
  for (let r = 0; r < REP; r++) {
    await pg.evaluate(zerar);
    const t = await pg.evaluate(janela => new Promise(resolve => {
      let bloqueio = 0, maior = 0; const obs = new PerformanceObserver(l => { for (const e of l.getEntries()) { bloqueio += e.duration; maior = Math.max(maior, e.duration); } });
      obs.observe({type: 'longtask', buffered: false});
      Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
      Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', {configurable: true, get: () => false});
      Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'visible'});
      const inicio = performance.now();
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
      if (typeof syncNativeAlarms === 'function') syncNativeAlarms(); // o onResume do APK faz esta chamada
      const sincrono = performance.now() - inicio;
      setTimeout(() => { obs.disconnect(); resolve({sincrono, bloqueio, maior, contagem: {...window.__contagem}, ponte: {...window.__ponte}}); }, janela);
    }), JANELA);
    amostras.push(t);
    await pg.waitForTimeout(300 + Math.max(0, JANELA - 2500));
  }
  let acoes = null;
  if (cenario.tela === 'treino') {
    // Item 3: iniciar o treino e, depois, o intervalo de uma série.
    await pg.evaluate(zerar);
    acoes = {inicio: await pg.evaluate(() => { const t = performance.now(); startWorkoutSession(); return {ms: performance.now() - t, contagem: {...window.__contagem}, ponte: {...window.__ponte}}; })};
    await pg.waitForTimeout(500);
    await pg.evaluate(zerar);
    acoes.intervalo = await pg.evaluate(() => { const b = document.querySelector('#workoutDayContent .workout-rest-trigger'); const t = performance.now(); b?.click(); return {achou: !!b, ms: performance.now() - t, contagem: {...window.__contagem}, ponte: {...window.__ponte}}; });
  }
  await ctx.close();
  const med = k => { const v = amostras.map(a => a[k]).sort((a, b) => a - b); return Math.round(v[Math.floor(v.length / 2)]); };
  return {cenario, sincronoMs: med('sincrono'), bloqueioMs: med('bloqueio'), maiorTarefaMs: med('maior'), contagem: amostras[amostras.length - 1].contagem, ponte: amostras[amostras.length - 1].ponte, acoes, erros};
}

(async () => {
  const servidor = http.createServer((q, s) => { if (q.url.startsWith('/p.html')) { s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); s.end(html); } else { s.writeHead(404); s.end(); } });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch();
  const cenarios = [{tela: 'more', vinculo: false}, {tela: 'dashboard', vinculo: false}, {tela: 'treino', vinculo: false}, {tela: 'treino', vinculo: true}, {tela: 'sessao', vinculo: false}];
  const saida = {pacote: PACOTE, alunos: ALUNOS, cpu: CPU, rep: REP, prototipo: PROTOTIPO || null, fichas: FICHAS, dias: DIAS, exercicios: EXS, janela: JANELA, correcao: [CORRECAO && 'ap-cardio-teacher', CORRECAO_B && 'ap-workout-timed-series', CORRECAO_C && 'ap-student-archive'].filter(Boolean).join(',') || null, resultados: []};
  const TELAS = opt('--telas', '');
  for (const c of cenarios.filter(c => !TELAS || TELAS.split(',').includes(c.tela + (c.vinculo ? '-vinculo' : '')))) { const r = await medir(navegador, base, c); saida.resultados.push(r);
    console.log(`${c.tela}${c.vinculo ? ' (vinculado)' : ''}: síncrono ${r.sincronoMs} ms · tarefas longas ${r.bloqueioMs} ms · maior tarefa ${r.maiorTarefaMs} ms · ` + JSON.stringify(r.contagem) + ' ponte ' + JSON.stringify(r.ponte) + (r.erros.length ? ' ERROS ' + r.erros.join(' | ') : ''));
    if (r.acoes) console.log('   iniciar treino: ' + JSON.stringify(r.acoes.inicio) + '\n   intervalo da série: ' + JSON.stringify(r.acoes.intervalo)); }
  await navegador.close(); servidor.close();
  if (opt('--json', '')) fs.writeFileSync(opt('--json'), JSON.stringify(saida, null, 1));
})().catch(e => { console.error(e); process.exit(1); });

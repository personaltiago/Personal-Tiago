'use strict';
// Teste no Chromium da correção "evolucao-tempo-aberto" (treino do app com mais de 2 h fica fora da soma e do gráfico de tempo).
// Página real: 1.12.373 + "Copiar ficha e treino" + "evolucao-treinos-online" (base fixa) + esta correção. Dados fictícios, sem rede.
// Uso: node equipe/testes/navegador/evolucao-tempo-aberto/tempo-aberto-chrome.cjs [--telas <pasta>]
// Com --controle, roda na base sem esta correção e exige que o roteiro REPROVE.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), flag = n => args.includes(n), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const telas = opt('--telas'), controle = flag('--controle');
let falhas = 0;
const conferir = (nome, ok, detalhe = '') => { if (!controle) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };
const ler = n => L.lerJson(path.join(root, n));

function pagina() {
  let p = L.aplicarCorrecao(ler('AgendaPersonal-1.12.373-Cardio-Meta-Para-Revisar.agenda.json'), ler('AgendaPersonal-Copiar-Ficha-E-Treino-Para-Revisar.agenda.json'));
  p = L.aplicarCorrecao(p, ler('AgendaPersonal-Evolucao-Treinos-Online-Para-Revisar.agenda.json'));
  if (!controle) p = L.aplicarCorrecao(p, ler('AgendaPersonal-Evolucao-Tempo-Aberto-Para-Revisar.agenda.json'));
  return p.files['professor.html'];
}

(async () => {
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  try {
    const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: telas ? 2 : 1});
    const page = await ctx.newPage(), erros = [], html = pagina();
    page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource|ERR_FAILED|invalid form control/i.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
    await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
    await page.clock.install({time: new Date('2026-12-16T12:00:00Z')});
    await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
    await page.clock.runFor(1500);
    await page.evaluate(() => {
      const aluno = (id, name, studentType, uid) => ({id, name, studentType, phone: '', location: '', notes: '', financeEnabled: false, startDate: '', photoDataUrl: '', workoutInactive: false, importedTrainingProfile: null, trainingDocuments: [], ...(uid ? {firebaseUid: uid} : {})});
      state.students.push(aluno('s1', 'Aluna Online Fictícia', 'online', 'uidOnline1'), aluno('s2', 'Aluno Presencial Fictício', 'presencial', ''));
      const dia = () => ({id: 'd1', name: 'Treino A', weekday: 1, exercises: [{id: 'e1', name: 'Agachamento', muscle: 'Quadríceps', sets: '3', reps: '10', load: '40', rest: '60'}]});
      state.workoutPlans = [{id: 'p1', studentId: 's1', name: 'Ficha online', visibility: 'always', startDate: '2026-12-01', organization: 'week', createdAt: '2026-12-01T10:00:00Z', days: [dia()]},
        {id: 'p2', studentId: 's2', name: 'Ficha presencial', visibility: 'always', startDate: '2026-12-01', organization: 'week', createdAt: '2026-12-01T10:00:00Z', days: [dia()]}];
      state.workoutExecutions = [{id: 'x1', studentId: 's2', planId: 'p2', planName: 'Ficha presencial', dayId: 'd1', dayName: 'Treino A', date: '2026-12-14', recordedAt: '2026-12-14T14:00:00Z', finishedAt: '2026-12-14T14:00:00Z', durationSeconds: 10800, note: '',
        exercises: [{exerciseId: 'e1', name: 'Agachamento', sets: '3', reps: '10', load: '50', performedSets: [1, 2, 3].map(round => ({round, reps: 10, load: '50', done: true}))}], totalExercises: 1}];
      const rec = (at, ms) => ({id: 'p1~d1', incomplete: false, workoutName: 'Treino A', intensity: 'Moderada', comment: '', startedAt: at - ms, finishedAt: at, durationMs: ms,
        exerciseRecords: [{exerciseId: 'e1', name: 'Agachamento', sets: 3, reps: '10', targets: ['10', '10', '10'], loads: [40, 40, 40], done: [true, true, true]}]});
      const lista = [rec(Date.parse('2026-12-09T10:00:00Z'), 3000e3), rec(Date.parse('2026-12-15T13:00:00Z'), 10867e3), rec(Date.parse('2026-12-10T12:00:00Z'), 7200e3)];
      window.APWorkoutSync = {records: uid => uid === 'uidOnline1' ? lista.slice() : [], summary: () => ({at: '', message: ''})};
      window.APloadWorkoutSync = async () => ({...window.APWorkoutSync, refresh: async () => lista});
      window.APaccounts = {...(window.APaccounts || {}), isTeacher: () => true};
      save(); showScreen('workouts');
    });
    const ev = await page.evaluate(() => {
      openWorkoutStudent('s1'); selectWorkoutPlan('p1'); openWorkoutHistory('d1', 'evolution');
      const m = currentWorkoutProgressModel(), c = document.getElementById('workoutHistoryContent');
      const sessoes = [...c.querySelectorAll('.workout-progress-session')].map(a => a.textContent.replace(/\s+/g, ' '));
      return {n: m.records.length, dur: m.duration.map(d => d.seconds), total: m.totalSeconds, resumo: c.querySelector('.workout-progress-summary')?.textContent.replace(/\s+/g, ' '),
        aberto: sessoes.filter(t => /Tempo provavelmente ficou aberto \(3h 01m 07s entre iniciar e finalizar\)/.test(t) && /Tempo: 3h 01m 07s · fora da soma/.test(t)).length,
        avisos: sessoes.filter(t => /provavelmente ficou aberto/.test(t)).length, cargas: m.groups[0]?.points.length};
    });
    conferir('os 3 treinos do app continuam na Evolução do treino', ev.n === 3, JSON.stringify(ev));
    conferir('o de 3h 01m fica fora do tempo (soma 50 min + 2 h = 2h 50m)', JSON.stringify(ev.dur) === '[3000,7200]' && ev.total === 10200, JSON.stringify(ev));
    conferir('resumo: "2 de 3 com duração"', /2 de 3 com duração/.test(ev.resumo || ''), ev.resumo);
    conferir('o treino aberto mostra o aviso e a duração "fora da soma"', ev.aberto === 1, JSON.stringify(ev));
    conferir('exatamente 2 h não recebe aviso (só acima de 2 h)', ev.avisos === 1, JSON.stringify(ev));
    conferir('as cargas do treino aberto continuam no gráfico (3 pontos)', ev.cargas === 3, JSON.stringify(ev));
    if (telas) { fs.mkdirSync(telas, {recursive: true}); await page.evaluate(() => [...document.querySelectorAll('#workoutHistoryContent .workout-progress-session')].find(a => /aberto/.test(a.textContent))?.scrollIntoView({block: 'start'})); await page.screenshot({path: path.join(telas, 'tempo-aberto.png')}); }
    const pdf = await page.evaluate(() => { try { const b = createWorkoutProgressPdf(JSON.parse(JSON.stringify(currentWorkoutProgressModel()))); return String.fromCharCode(...b.slice(0, 5)); } catch (e) { return 'erro: ' + e.message; } });
    conferir('PDF gera sem erro', pdf === '%PDF-', pdf);
    const pres = await page.evaluate(() => { closeDialog('workoutHistoryDialog'); closeDialog('workoutStudentDialog'); openWorkoutStudent('s2'); selectWorkoutPlan('p2'); openWorkoutHistory('d1', 'evolution'); const m = currentWorkoutProgressModel(); return {dur: m.duration.map(d => d.seconds), aviso: /provavelmente ficou aberto/.test(document.getElementById('workoutHistoryContent').textContent)}; });
    conferir('presencial de 3 h continua contando, sem aviso', JSON.stringify(pres.dur) === '[10800]' && !pres.aviso, JSON.stringify(pres));
    const card = await page.evaluate(() => { closeDialog('workoutHistoryDialog'); closeDialog('workoutStudentDialog'); openWorkoutStudent('s1'); selectWorkoutPlan('p1'); return document.querySelector('#workoutDaysList .execution-meta')?.textContent.trim(); });
    conferir('cartão do treino continua com "Última execução ontem"', card === 'Última execução ontem', card);
    conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
    await ctx.close();
  } finally { await browser.close(); }
  if (controle) { console.log((falhas ? 'OK ' : 'FALHOU ') + 'controle negativo: sem a correção o roteiro reprova (' + falhas + ' verificações falharam)'); process.exit(falhas ? 0 : 1); }
  console.log(falhas ? falhas + ' falha(s)' : 'Aprovado');
  process.exit(falhas ? 1 : 0);
})();

'use strict';
// Teste no Chromium da correção "evolucao-treinos-online" (professor: treinos do aluno online na Evolução do treino).
// Páginas reais (referência do manifesto + a correção da raiz), dados fictícios, sem rede, relógio simulado.
// Uso: node equipe/testes/navegador/evolucao-treinos-online/evolucao-online-chrome.cjs [--telas <pasta>]
// Com --controle, roda o mesmo roteiro na referência SEM a correção e exige que ele REPROVE (o treino online não aparece).
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), flag = n => args.includes(n), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const telas = opt('--telas'), controle = flag('--controle');
let falhas = 0;
const conferir = (nome, ok, detalhe = '') => { if (!controle) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

function pagina() {
  // Base fixa: 1.12.373 + "Copiar ficha e treino" (a referência sobre a qual a correção foi feita). Desde 16/12/2026 a própria
  // correção está na referência; usar a referência atual deixaria o controle sem o defeito.
  const base = L.aplicarCorrecao(L.lerJson(path.join(root, 'AgendaPersonal-1.12.373-Cardio-Meta-Para-Revisar.agenda.json')),
    L.lerJson(path.join(root, 'AgendaPersonal-Copiar-Ficha-E-Treino-Para-Revisar.agenda.json')));
  if (controle) return base.files['professor.html'];
  const patch = L.lerJson(path.join(root, 'AgendaPersonal-Evolucao-Treinos-Online-Para-Revisar.agenda.json'));
  return L.aplicarCorrecao(base, patch).files['professor.html'];
}

async function abrir(browser, html, largura = 390) {
  const ctx = await browser.newContext({viewport: {width: largura, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: telas ? 2 : 1});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource|ERR_FAILED|invalid form control/i.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.clock.install({time: new Date('2026-12-16T12:00:00Z')});
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.clock.runFor(1500);
  return {ctx, page, erros};
}
const foto = async (page, nome) => { if (telas) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };

async function roteiro(browser) {
  const {ctx, page, erros} = await abrir(browser, pagina());
  await page.evaluate(() => {
    const aluno = (id, name, studentType, uid) => ({id, name, studentType, phone: '', location: '', notes: '', financeEnabled: false, startDate: '', photoDataUrl: '', workoutInactive: false, importedTrainingProfile: null, trainingDocuments: [], ...(uid ? {firebaseUid: uid} : {})});
    state.students.push(aluno('s1', 'Aluna Online Fictícia', 'online', 'uidOnline1'), aluno('s2', 'Aluno Presencial Fictício', 'presencial', ''));
    const dia = (id, name, weekday) => ({id, name, weekday, exercises: [
      {id: 'e1', name: 'Agachamento', muscle: 'Quadríceps', sets: '3', reps: '10', load: '40', rest: '60'},
      {id: 'c1', name: 'Esteira', category: 'Cardio', muscle: 'Cardio', durationSeconds: 900, sets: '1', reps: '900 s', load: '', rest: ''}]});
    state.workoutPlans = [
      {id: 'p1', studentId: 's1', name: 'Ficha online', visibility: 'always', startDate: '2026-12-01', organization: 'week', createdAt: '2026-12-01T10:00:00Z', days: [dia('d1', 'Treino A', 1), dia('d2', 'Treino B', 2)]},
      {id: 'p2', studentId: 's2', name: 'Ficha presencial', visibility: 'always', startDate: '2026-12-01', organization: 'week', createdAt: '2026-12-01T10:00:00Z', days: [dia('d1', 'Treino A', 1)]}];
    state.workoutExecutions = [{id: 'x1', studentId: 's2', planId: 'p2', planName: 'Ficha presencial', dayId: 'd1', dayName: 'Treino A', date: '2026-12-14', recordedAt: '2026-12-14T11:00:00Z', finishedAt: '2026-12-14T11:00:00Z', durationSeconds: 3000, bodyWeight: 70, effort: 8, note: 'Aula boa',
      exercises: [{exerciseId: 'e1', name: 'Agachamento', sets: '3', reps: '10', load: '50', performedSets: [1, 2, 3].map(round => ({round, reps: 10, load: '50', done: true}))}], totalExercises: 2}];
    const rec = (id, at, loads, extra = {}) => ({id, incomplete: false, workoutName: 'Treino A', intensity: 'Moderada', comment: '', startedAt: at - 3000e3, finishedAt: at, durationMs: 3000e3, exerciseRecords: [
      {exerciseId: 'e1', name: 'Agachamento', sets: 3, reps: '10', targets: ['10', '10', '10'], loads, done: [true, true, true]},
      {exerciseId: 'c1', name: 'Esteira', sets: 1, reps: '900 s', targets: ['900 s'], loads: [null], done: [true], performedSeconds: 1290, goalSeconds: 900}], ...extra});
    window.__lista = [rec('p1~d1', Date.parse('2026-12-09T10:00:00Z'), [40, 40, 40]), rec('p1~d1', Date.parse('2026-12-15T10:00:00Z'), [40, 42, 45], {comment: 'Joelho tranquilo hoje'}), rec('p9~d1', Date.parse('2026-12-14T10:00:00Z'), [30, 30, 30])];
    window.__refresh = 0;
    window.APWorkoutSync = {records: uid => uid === 'uidOnline1' ? window.__lista.slice() : [], summary: () => ({at: '', message: ''}), refresh: async () => window.__lista};
    // Como o APWorkoutSync real: chamadas ao mesmo tempo para o mesmo aluno usam a mesma consulta.
    let pendente = null;
    window.APloadWorkoutSync = async () => ({...window.APWorkoutSync, refresh: () => pendente || (pendente = (async () => { window.__refresh++; await new Promise(r => setTimeout(r, 30)); if (window.__refresh === 1) window.__lista.push(rec('p1~d1', Date.parse('2026-12-16T11:00:00Z'), [45, 45, 47])); return window.__lista; })().finally(() => { pendente = null; }))});
    window.APaccounts = {...(window.APaccounts || {}), isTeacher: () => true};
    save(); showScreen('workouts');
  });
  const cartoes = () => page.evaluate(() => [...document.querySelectorAll('#workoutDaysList .workout-sheet-day')].map(c => [c.querySelector('h4')?.textContent, c.querySelector('.execution-meta')?.textContent.trim()]));
  // 1) Abrir a ficha da aluna online: os cartões usam os treinos do app; a busca de treinos novos roda e redesenha.
  await page.evaluate(() => { openWorkoutStudent('s1'); selectWorkoutPlan('p1'); });
  const antes = await cartoes();
  conferir('cartão do Treino A mostra o treino online de ontem', JSON.stringify(antes[0]) === JSON.stringify(['Treino A', 'Última execução ontem']), JSON.stringify(antes));
  conferir('Treino B continua "Nenhuma execução registrada"', antes[1]?.[1] === 'Nenhuma execução registrada', JSON.stringify(antes));
  await page.clock.runFor(500);
  const depois = await cartoes();
  conferir('depois da busca, o treino de hoje aparece sem reabrir ("hoje")', depois[0]?.[1] === 'Última execução hoje', JSON.stringify(depois));
  await page.evaluate(() => { closeDialog('workoutStudentDialog'); openWorkoutStudent('s1'); selectWorkoutPlan('p1'); });
  await page.clock.runFor(500);
  conferir('reabrir em menos de 10 minutos não busca de novo (1 consulta)', await page.evaluate(() => window.__refresh) === 1, String(await page.evaluate(() => window.__refresh)));
  await foto(page, 'ficha-online');
  // 2) Evolução do treino A, dezembro: 3 treinos do app, cargas e tempo, marcados como do aluno, sem botão de observações.
  const evo = await page.evaluate(() => {
    openWorkoutHistory('d1', 'evolution');
    const c = document.getElementById('workoutHistoryContent'), m = currentWorkoutProgressModel();
    const ag = m.groups.find(g => g.name === 'Agachamento');
    return {qtd: document.querySelector('.workout-progress-export span')?.textContent, pontos: ag?.points.map(p => p.date + ':' + p.value), tempo: m.duration.length,
      marcas: c.querySelectorAll('.workout-progress-session .note').length && [...c.querySelectorAll('.workout-progress-session')].filter(a => /Registrado pelo aluno no aplicativo · intensidade: Moderada/.test(a.textContent)).length,
      comentario: /Joelho tranquilo hoje/.test(c.textContent), botoes: c.querySelectorAll('[data-execution-id]').length, esteira: /Esteira/.test(c.textContent) && /21m 30s/.test(c.textContent)};
  });
  conferir('Evolução do treino: "3 treinos registrados" em dezembro', evo.qtd === '3 treinos registrados', JSON.stringify(evo));
  conferir('gráfico do Agachamento: 40 (09/12), 45 (15/12), 47 (16/12) — última série de cada treino', JSON.stringify(evo.pontos) === JSON.stringify(['2026-12-09:40', '2026-12-15:45', '2026-12-16:47']), JSON.stringify(evo.pontos));
  conferir('tempo do treino conta nos 3 (50 min cada)', evo.tempo === 3, JSON.stringify(evo));
  conferir('cada treino aparece como "Registrado pelo aluno no aplicativo", com a intensidade', evo.marcas === 3, JSON.stringify(evo));
  conferir('comentário do aluno aparece; nenhum botão de observações nos treinos do app', evo.comentario && evo.botoes === 0, JSON.stringify(evo));
  conferir('Esteira mostra o tempo feito (21m 30s)', evo.esteira, JSON.stringify(evo));
  await foto(page, 'evolucao-treino-online');
  await page.evaluate(() => document.querySelector('#workoutHistoryContent .workout-progress-session')?.scrollIntoView({block: 'start'}));
  await foto(page, 'evolucao-treino-do-app');
  // 3) Feedbacks: os do app não são duplicados aqui (têm a própria caixa de feedback).
  const fb = await page.evaluate(() => { setWorkoutHistoryMode('feedback'); const t = document.getElementById('workoutHistoryContent').textContent; setWorkoutHistoryMode('evolution'); return t; });
  conferir('aba Feedbacks não repete os treinos do app', /Nenhum feedback neste período/.test(fb), fb.slice(0, 200));
  // 4) PDF da evolução com os treinos do app.
  const pdf = await page.evaluate(() => { try { const b = createWorkoutProgressPdf(JSON.parse(JSON.stringify(currentWorkoutProgressModel()))); return {ok: true, n: b.length, cab: String.fromCharCode(...b.slice(0, 5))}; } catch (e) { return {ok: false, e: e.message}; } });
  conferir('PDF gera sem erro com os treinos do app', pdf.ok && pdf.cab === '%PDF-' && pdf.n > 2000, JSON.stringify(pdf));
  // 5) Evolução completa: também o treino de outra ficha (p9), como "Ficha anterior".
  const completa = await page.evaluate(() => { closeDialog('workoutHistoryDialog'); openStudentWorkoutProgress(); const m = currentWorkoutProgressModel(); const r = {n: m.records.length, anterior: m.records.some(x => x.planId === 'p9' && /Ficha anterior/.test(document.getElementById('workoutHistoryContent').textContent))}; closeDialog('workoutHistoryDialog'); return r; });
  conferir('Evolução completa: 4 treinos, o da ficha antiga como "Ficha anterior"', completa.n === 4 && completa.anterior, JSON.stringify(completa));
  // 6) Nada é gravado: state.workoutExecutions continua só com o registro presencial.
  const gravado = await page.evaluate(() => ({n: state.workoutExecutions.length, salvo: JSON.parse(localStorage.getItem(DB_KEY) || '{}').workoutExecutions?.length}));
  conferir('nenhum treino do app é gravado nas execuções do professor', gravado.n === 1 && gravado.salvo === 1, JSON.stringify(gravado));
  // 7) Aluno presencial: tudo como antes.
  const pres = await page.evaluate(() => { closeDialog('workoutStudentDialog'); openWorkoutStudent('s2'); selectWorkoutPlan('p2'); const c = [...document.querySelectorAll('#workoutDaysList .workout-sheet-day .execution-meta')].map(e => e.textContent.trim()); openWorkoutHistory('d1', 'evolution'); const m = currentWorkoutProgressModel(); const r = {c, n: m.records.length, botao: document.querySelectorAll('#workoutHistoryContent [data-execution-id]').length}; closeDialog('workoutHistoryDialog'); return r; });
  conferir('presencial: cartão "há 2 dias", 1 treino e botão de observações', pres.c[0] === 'Última execução há 2 dias' && pres.n === 1 && pres.botao === 1, JSON.stringify(pres));
  // 8) Sem conta de professor, nada do app entra.
  const semProf = await page.evaluate(() => { window.APaccounts.isTeacher = () => false; const n = workoutProgressRecords('s1').length; window.APaccounts.isTeacher = () => true; return n; });
  conferir('fora da conta do professor, os treinos do app não entram', semProf === 0, String(semProf));
  const larg = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  conferir('sem rolagem horizontal', larg <= 0, String(larg));
  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  try { await roteiro(browser); } finally { await browser.close(); }
  if (controle) {
    const reprovou = falhas > 0;
    console.log((reprovou ? 'OK ' : 'FALHOU ') + 'controle negativo: sem a correção o roteiro reprova (' + falhas + ' verificações falharam)');
    process.exit(reprovou ? 0 : 1);
  }
  console.log(falhas ? falhas + ' falha(s)' : 'Aprovado');
  process.exit(falhas ? 1 : 0);
})();

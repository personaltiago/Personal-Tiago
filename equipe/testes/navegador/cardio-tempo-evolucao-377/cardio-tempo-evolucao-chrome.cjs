'use strict';
// Teste no Chromium do 1.12.377 (tempo do cardio na Evolução, aluno e professor). Páginas reais do pacote, dados fictícios, sem rede,
// relógio simulado. Uso: node equipe/testes/navegador/cardio-tempo-evolucao-377/cardio-tempo-evolucao-chrome.cjs [pacote] [--telas <pasta>]
// Roda também os dois roteiros nas páginas do 1.12.376 (anterior à mudança) como CONTROLE: lá a bike aparece "Sem registro" e o
// roteiro precisa reprovar. Fixo no 1.12.376, e não "a referência atual", porque depois do 1.12.377 a referência terá a mudança.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.377-Tempo-Do-Cardio-Na-Evolucao-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

async function abrir(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: telas ? 2 : 1});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.clock.install({time: new Date('2026-12-16T12:00:00Z')});
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.clock.runFor(1500);
  return {ctx, page, erros};
}
const foto = async (page, nome) => { if (telas && !mudo) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };
const AREA = () => ({version: 2, enabled: true, plans: [{id: 'p1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 3, exercises: [
  {category: 'Cardio', durationSeconds: 120, id: 'c1', name: 'Bicicleta ergométrica', muscles: 'Cardio', rows: [{reps: '120 s', load: null, rest: 0}]},
  {id: 'e1', name: 'Agachamento', muscles: 'Quadríceps', rows: [{reps: '10', load: 40, rest: 60}]}]}]}]});

// ALUNO: o caso do Tiago. Bike passa da meta, Finalizar no cardio, treino encerrado como parcial; depois a aba Evolução.
async function aluno(browser, html) {
  const {ctx, page, erros} = await abrir(browser, html);
  await page.evaluate(area => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'cardio-evo', profile: {name: 'Aluno Fictício', gender: 'Feminino'}, area};
    try { window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'cardio-evo'})}; } catch (_) {}
    window.APstudentUI.activate();
    const w = workoutsForProfile(); openExerciseHub(w[0].id); beginExerciseWorkout(); openExerciseDetail(0);
  }, AREA());
  await page.clock.runFor(500);
  const clicar = async acao => { await page.click('#apCardioStudentClock [data-cardio-action="' + acao + '"]'); await page.clock.runFor(300); };
  await clicar('start'); await page.clock.fastForward(120000 + 180000); await page.clock.runFor(600); await clicar('finish');
  await page.evaluate(() => { APStudentFinish.open(); }); await page.clock.runFor(300);
  await page.click('#exFinishConfirm'); await page.clock.runFor(300);
  const salvo = await page.evaluate(() => { const r = exStore().history[0]; return {n: exStore().history.length, parcial: r?.incomplete, bike: r?.exerciseRecords?.find(x => x.exerciseId === 'c1')}; });
  conferir('aluno: treino parcial salvo com a bike em 5 min (meta 2 min)', salvo.n === 1 && salvo.parcial === true && salvo.bike?.performedSeconds === 300 && salvo.bike.goalSeconds === 120, JSON.stringify(salvo));
  // Segundo treino (outro dia): 7 min na bike.
  await page.clock.fastForward(86400000);
  await page.evaluate(() => { const w = workoutsForProfile(); openExerciseHub(w[0].id); beginExerciseWorkout(); openExerciseDetail(0); }); await page.clock.runFor(400);
  await clicar('start'); await page.clock.fastForward(420000); await page.clock.runFor(600); await clicar('finish');
  await page.evaluate(() => { APStudentFinish.open(); }); await page.clock.runFor(300);
  await page.click('#exFinishConfirm'); await page.clock.runFor(300);
  // Aba Evolução, Cargas, Bicicleta.
  await page.evaluate(() => { route('history'); }); await page.clock.runFor(800);
  await page.evaluate(() => {
    const select = document.querySelector('#historyContent .ev-chart-select');
    select.value = [...select.options].find(o => /Bicicleta/.test(o.textContent)).value; select.dispatchEvent(new Event('change'));
  });
  await page.clock.runFor(300); // o cartão de cada exercício (ap-evolucao-primeira-carga) se redesenha depois da tela
  const evo = await page.evaluate(() => {
    const r = document.getElementById('historyContent');
    const row = [...r.querySelectorAll('.ev-ex-row')].find(b => /Bicicleta/.test(b.textContent));
    const agach = [...r.querySelectorAll('.ev-ex-row')].find(b => /Agachamento/.test(b.textContent));
    return {titulo: r.querySelector('.ev-section-heading h2')?.textContent, metodo: r.querySelector('.ap-ev-method')?.textContent, eixo: /Tempo \(min\)/.test(r.querySelector('.ev-chart-panel')?.innerHTML || ''),
      pontos: r.querySelectorAll('.ev-chart-panel circle').length, linha: row?.querySelector('.ev-ex-stats')?.textContent, ultima: row?.querySelector('.ap-ev-last')?.textContent, agach: agach?.querySelector('.ev-ex-stats')?.textContent};
  });
  conferir('aluno: título "Evolução do tempo do cardio" com a bike escolhida', evo.titulo === 'Evolução do tempo do cardio', JSON.stringify(evo));
  conferir('aluno: gráfico em minutos ("Tempo (min)") com os 2 treinos', evo.eixo && evo.pontos >= 2, JSON.stringify(evo));
  conferir('aluno: cartão da bike "Tempo inicial 5 min · Tempo atual 7 min · Evolução +2 min" (nada em kg)', /Tempo inicial\s*5 min/.test(evo.linha) && /Tempo atual\s*7 min/.test(evo.linha) && /\+2 min/.test(evo.linha) && !/kg/.test(evo.linha), JSON.stringify(evo.linha));
  conferir('aluno: Agachamento continua com "Média inicial" (carga), sem min', /Média inicial/.test(evo.agach || '') && !/min/.test(evo.agach || ''), JSON.stringify(evo.agach));
  await foto(page, 'aluno-evolucao-bike');
  await page.evaluate(() => [...document.querySelectorAll('#historyContent .ev-ex-row')].find(b => /Bicicleta/.test(b.textContent))?.scrollIntoView({block: 'center'})); await page.clock.runFor(200);
  await foto(page, 'aluno-evolucao-cartao-bike');
  const det = await page.evaluate(() => {
    const row = [...document.querySelectorAll('#historyContent .ev-ex-row')].find(b => /Bicicleta/.test(b.textContent)); row.click();
    const d = document.getElementById('evOpenDetail');
    const t = x => (x || '').replace(/\u00a0/g, ' '); // as durações usam espaço que não quebra
    return {texto: t(d?.textContent), linhas: [...(d?.querySelectorAll('.ap-ev-sets li') || [])].map(li => t(li.textContent))};
  });
  conferir('aluno: detalhe mostra "Tempo feito 7 min · Meta 2 min · 5 min a mais"', det.linhas.some(t => /Tempo feito/.test(t) && /7 min/.test(t) && /Meta 2 min/.test(t) && /5 min a mais/.test(t)), JSON.stringify(det.linhas));
  conferir('aluno: treino parcial com a bike mostra 3 min a mais', det.linhas.some(t => /5 min/.test(t) && /3 min a mais/.test(t)), JSON.stringify(det.linhas));
  conferir('aluno: sem "Carga não informada"/"Repetições não informadas" na bike', !/Carga não informada|Repetições não informadas|Sem valor registrado/.test(det.texto), det.texto.slice(0, 300));
  await page.evaluate(() => document.getElementById('evOpenDetail')?.scrollIntoView({block: 'start'})); await page.clock.runFor(200);
  await foto(page, 'aluno-evolucao-bike-detalhe');
  // Regras do relatório: o tempo prescrito nunca conta como feito; presencial (professor) usa o tempo das séries por tempo.
  const regras = await page.evaluate(() => {
    const R = APEvolutionReport.report, w = {id: 'x', exercises: [{id: 'c1', name: 'Bike', category: 'Cardio'}, {id: 'k1', name: 'Prancha'}]};
    const hist = [
      {id: 'x', finishedAt: 1, exerciseRecords: [{exerciseId: 'c1', name: 'Bike', category: 'Cardio', unit: 'seconds', sets: 1, targets: ['600'], loads: [null], done: [true], seconds: 600, goalSeconds: 600}]},
      // Aula presencial de 15 min: registro montado pela conversão real do app a partir da série FEITA (performedSets, 900 s).
      // Revisão PR #331 (origem dos tempos): o registro convertido à mão, sem a marca de execução, não se distingue de uma prescrição
      // e deixou de contar (ver "registro presencial sem a marca" abaixo).
      globalThis.APTeacherEvolutionModel?.fromTeacher({id: 't1', planId: 'x', dayId: 'd', dayName: 'Treino', date: '1970-01-01', totalExercises: 1, exercises: [{exerciseId: 'c1', name: 'Bike', prescribed: {sets: '1', reps: '15 min'}, unit: 'seconds', performedSets: [{round: 1, unit: 'seconds', seconds: 900, reps: 900, done: true, load: ''}]}]})].filter(Boolean).map(w => w.source === 'teacher' ? {...w, id: 'x', finishedAt: 2} : w);
    const semMarca = R(w, [{id: 'x', finishedAt: 3, source: 'teacher', teacherRecordId: 't9', exerciseRecords: [{exerciseId: 'c1', name: 'Bike', sets: 1, targets: ['900'], units: ['seconds'], loads: [null], done: [true]}]}], {tab: 'cargas'}).items.find(i => i.name === 'Bike').entries.map(e => e.value);
    const d = R(w, hist, {tab: 'cargas'}), bike = d.items.find(i => i.name === 'Bike'), prancha = d.items.find(i => i.name === 'Prancha');
    // Prancha (por tempo, não cardio). Revisão 18/12/2026 (PR #331): a expectativa antiga ([null]) usava um registro presencial já
    // convertido (targets ['30','30'] + units seconds) e valia porque até o 1.12.382 a evolução não somava segundos fora do cardio.
    // O #327 passou a somar o tempo REALIZADO das séries por tempo. Para não confundir meta com execução, o registro agora é montado
    // pela conversão real do app (APTeacherEvolutionModel.fromTeacher) a partir das séries FEITAS (performedSets 2 × 30 s) → 60 s.
    // E, à parte, prescrições sem execução (registro do app só com a meta "30 s"; registro antigo do professor sem séries feitas,
    // meta "30 s") não podem gerar valor. O formato antigo com meta só em dígitos é risco conhecido (R2, matriz-tempos.cjs).
    const M = globalThis.APTeacherEvolutionModel, wp = {id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}]};
    const segs = n => ({round: n, unit: 'seconds', seconds: 30, reps: 30, done: true, load: ''});
    const feito = M?.fromTeacher({id: 't2', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-03', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '2', reps: '30 s'}, unit: 'seconds', performedSets: [segs(1), segs(2)]}]});
    const soMetaProf = M?.fromTeacher({id: 't3', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-04', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', sets: '2', reps: '30 s', unit: 'seconds'}]});
    const soMetaApp = {id: 'p1~d1', startedAt: 5000, finishedAt: 605000, exerciseRecords: [{exerciseId: 'k1', name: 'Prancha', sets: 2, reps: '30 s', targets: ['30 s', '30 s'], loads: [null, null], done: [true, true]}]};
    const v = h => { const it = R(wp, h, {tab: 'cargas'}).items.find(i => i.name === 'Prancha'); return it ? it.entries.map(e => e.seconds ?? null) : null; };
    return {bike: bike.entries.map(e => e.value), semMarca, prancha: prancha.timed, pranchaFeita: feito ? v([feito]) : 'sem fromTeacher', pranchaFeitaAlvos: feito?.exerciseRecords?.[0]?.targets,
      soMetaProf: soMetaProf ? v([soMetaProf]) : 'sem fromTeacher', soMetaApp: v([soMetaApp])};
  });
  conferir('aluno: treino do app sem tempo real (só a meta) fica sem valor; aula presencial de 15 min conta 15', JSON.stringify(regras.bike) === JSON.stringify([null, 15]), JSON.stringify(regras));
  conferir('aluno: registro presencial sem a marca de execução (só "900" em segundos, como uma prescrição) fica sem valor', JSON.stringify(regras.semMarca) === '[null]', JSON.stringify(regras));
  conferir('aluno: prancha (por tempo) não vira cardio', regras.prancha === false, JSON.stringify(regras));
  conferir('aluno: prancha presencial com 2 séries FEITAS de 30 s (conversão real do app) soma 60 s', JSON.stringify(regras.pranchaFeitaAlvos) === '["30","30"]' && JSON.stringify(regras.pranchaFeita) === '[60]', JSON.stringify(regras));
  conferir('aluno: prescrição sem execução não gera evolução (registro do app só com a meta; registro antigo do professor sem séries feitas)', JSON.stringify(regras.soMetaApp) === '[null]' && JSON.stringify(regras.soMetaProf) === '[null]', JSON.stringify(regras));
  conferir('aluno: sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

// PROFESSOR: Evolução do treino de uma aluna online (bike no app) + aula presencial com bike; "Cargas por exercício".
async function professor(browser, html) {
  const {ctx, page, erros} = await abrir(browser, html);
  await page.evaluate(() => {
    const aluno = (id, name, studentType, uid) => ({id, name, studentType, phone: '', location: '', notes: '', financeEnabled: false, startDate: '', photoDataUrl: '', workoutInactive: false, importedTrainingProfile: null, trainingDocuments: [], ...(uid ? {firebaseUid: uid} : {})});
    state.students.push(aluno('s1', 'Aluna Fictícia', 'online', 'uidOnline1'));
    state.workoutPlans = [{id: 'p1', studentId: 's1', name: 'Ficha fictícia', visibility: 'always', startDate: '2026-12-01', organization: 'week', createdAt: '2026-12-01T10:00:00Z', days: [{id: 'd1', name: 'DIA A', weekday: 1, exercises: [
      {id: 'e1', name: 'Agachamento', muscle: 'Quadríceps', sets: '3', reps: '10', load: '40', rest: '60'},
      {id: 'c1', name: 'Bicicleta ergométrica', category: 'Cardio', muscle: 'Cardio', durationSeconds: 600, sets: '1', reps: '600 s', load: '', rest: ''}]}]}];
    // Aula presencial (cronômetro do cardio do professor): 12 min, meta 10 min.
    state.workoutExecutions = [{id: 'x1', studentId: 's1', planId: 'p1', planName: 'Ficha fictícia', dayId: 'd1', dayName: 'DIA A', date: '2026-12-10', recordedAt: '2026-12-10T11:00:00Z', finishedAt: '2026-12-10T11:00:00Z', durationSeconds: 3000,
      exercises: [{exerciseId: 'e1', name: 'Agachamento', sets: '3', reps: '10', load: '50', performedSets: [1, 2, 3].map(round => ({round, reps: 10, load: '50', done: true}))},
        {exerciseId: 'c1', name: 'Bicicleta ergométrica', sets: '1', reps: '720', load: '', performedSets: [{round: 1, done: true, reps: 720, seconds: 720, unit: 'seconds', load: '', goalSeconds: 600, extraSeconds: 120}]}], totalExercises: 2}];
    const rec = (at, seg, extra = {}) => ({id: 'p1~d1', incomplete: false, workoutName: 'DIA A', intensity: 'Moderada', comment: '', startedAt: at - 3000e3, finishedAt: at, durationMs: 3000e3, exerciseRecords: [
      {exerciseId: 'e1', name: 'Agachamento', sets: 3, reps: '10', targets: ['10', '10', '10'], loads: [40, 40, 40], done: [true, true, true]},
      {exerciseId: 'c1', name: 'Bicicleta ergométrica', sets: 1, reps: '600 s', targets: ['600 s'], loads: [null], done: [true], ...(seg ? {performedSeconds: seg, goalSeconds: 600} : {})}], ...extra});
    window.__lista = [rec(Date.parse('2026-12-12T10:00:00Z'), 900), rec(Date.parse('2026-12-15T10:00:00Z'), 1290), rec(Date.parse('2026-12-16T10:00:00Z'), 0, {incomplete: true, finishMode: 'partial'})];
    window.APWorkoutSync = {records: uid => uid === 'uidOnline1' ? window.__lista.slice() : [], summary: () => ({at: '', message: ''}), refresh: async () => window.__lista};
    window.APloadWorkoutSync = async () => window.APWorkoutSync;
    window.APaccounts = {...(window.APaccounts || {}), isTeacher: () => true};
    save(); showScreen('workouts'); openWorkoutStudent('s1'); selectWorkoutPlan('p1'); openWorkoutHistory('d1', 'evolution');
  });
  await page.clock.runFor(500);
  const r = await page.evaluate(() => {
    const m = currentWorkoutProgressModel(), bike = m.groups.find(g => /Bicicleta/.test(g.name)), ag = m.groups.find(g => g.name === 'Agachamento');
    setWorkoutProgressExercise(bike.key);
    const alvo = document.getElementById('workoutProgressExerciseChart');
    const linha = [...document.querySelectorAll('#workoutHistoryContent .workout-progress-comparisons tr')].find(tr => /Bicicleta/.test(tr.textContent));
    return {pontos: bike.points.map(p => p.date + ':' + p.value), ag: ag.points.map(p => p.value), grafico: alvo.textContent, min: /min/.test(alvo.innerHTML), semReg: /Sem registro|Nenhum/.test(alvo.textContent), linha: linha?.textContent || ''};
  });
  conferir('professor: bike em "Cargas por exercício" com o tempo: 12 min (presencial), 15 min, 21,5 min (app)', JSON.stringify(r.pontos) === JSON.stringify(['2026-12-10:12', '2026-12-12:15', '2026-12-15:21.5']), JSON.stringify(r));
  conferir('professor: treino do app sem tempo real não vira ponto', r.pontos.length === 3, JSON.stringify(r.pontos));
  conferir('professor: gráfico da bike em minutos, com o último tempo e a meta', r.min && /21m 30s/.test(r.grafico) && /meta 10m/.test(r.grafico), r.grafico.slice(0, 300));
  conferir('professor: Agachamento continua em kg (50, 40, 40, 40)', JSON.stringify(r.ag) === JSON.stringify([50, 40, 40, 40]), JSON.stringify(r.ag));
  conferir('professor: tabela "Comparar todos" mostra a bike em min (12 → 21,5; +9,5 min)', /12 min/.test(r.linha) && /21,5 min/.test(r.linha) && /\+9,5 min/.test(r.linha), r.linha);
  await page.evaluate(() => document.getElementById('workoutProgressExerciseChart')?.scrollIntoView({block: 'start'})); await page.clock.runFor(200);
  await foto(page, 'professor-cargas-bike');
  const pdf = await page.evaluate(() => {
    // O que chega ao desenho do gráfico (chartBase no 1.12.377; chart no anterior).
    const unidades = [], proto = WorkoutProgressPdfDocument.prototype, nome = proto.chartBase ? 'chartBase' : 'chart', antes = proto[nome];
    proto[nome] = function (points, o = {}) { unidades.push((o.title || '') + '|' + (o.unit || '')); return antes.apply(this, arguments); };
    try { const b = createWorkoutProgressPdf(JSON.parse(JSON.stringify(currentWorkoutProgressModel()))); return {ok: true, cab: String.fromCharCode(...b.slice(0, 5)), unidades}; } catch (e) { return {ok: false, e: e.message, unidades}; } finally { proto[nome] = antes; }
  });
  conferir('professor: PDF gera sem erro e o gráfico da bike sai em min', pdf.ok && pdf.cab === '%PDF-' && pdf.unidades.some(u => /Bicicleta/.test(u) && /\|min$/.test(u)), JSON.stringify(pdf));
  conferir('professor: sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.376-Treino-Longo-Confirma-Tempo-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  let controle = 0;
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await aluno(browser, pacote.files['index.html']);
    await professor(browser, pacote.files['professor.html']);
    const reais = falhas; mudo = true; falhas = 0;
    try { await aluno(browser, anterior.files['index.html']); } catch (_) { falhas++; }
    const ctlAluno = falhas; falhas = 0;
    try { await professor(browser, anterior.files['professor.html']); } catch (_) { falhas++; }
    const ctlProf = falhas; falhas = 0;
    // Controle adicional (PR #331): a referência 1.12.382, anterior ao #327, não soma o tempo feito da prancha: o roteiro do aluno reprova.
    const ref382 = L.referenciaEfetiva(L.lerJson(path.join(root, 'equipe/canonico/manifesto.json')));
    const usa382 = ref382.version === '1.12.382' && !process.argv.includes('--sem-controle-382');
    if (usa382) { try { await aluno(browser, ref382.files['index.html']); } catch (_) { falhas++; } }
    const ctl382 = falhas; mudo = false; falhas = reais;
    console.log('Controle: páginas do ' + anterior.version + ' (anteriores à mudança)');
    conferir('controle aluno: no ' + anterior.version + ' o roteiro reprova (' + ctlAluno + ' verificações)', ctlAluno > 0);
    conferir('controle professor: no ' + anterior.version + ' o roteiro reprova (' + ctlProf + ' verificações)', ctlProf > 0);
    if (usa382) conferir('controle aluno: na referência 1.12.382 (antes do #327) o roteiro reprova (' + ctl382 + ' verificações)', ctl382 > 0);
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Teste no Chromium do 1.12.370 (cardio: o tempo vira meta). Páginas reais do pacote, dados fictícios, sem rede, relógio simulado.
// Uso: node equipe/testes/navegador/cardio-meta-370/cardio-meta-chrome.cjs [pacote.agenda.json] [--telas <pasta>]
// Com --controle, roda o mesmo roteiro do aluno na referência 1.12.369 e exige que ele REPROVE (o cronômetro para na meta).
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const args = process.argv.slice(2), flag = n => args.includes(n), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.370-Cardio-Meta-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0;
const conferir = (nome, ok, detalhe = '') => { console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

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

const AREA = () => ({version: 2, enabled: true, plans: [{id: 'p1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 3, exercises: [
  {category: 'Cardio', durationSeconds: 120, id: 'c1', name: 'Esteira', muscles: 'Cardio', rows: [{reps: '120 s', load: null, rest: 0}]},
  {category: 'Cardio', durationSeconds: 60, cardioMode: 'fixed', id: 'c2', name: 'Bicicleta', muscles: 'Cardio', rows: [{reps: '60 s', load: null, rest: 0}]},
  {id: 'e1', name: 'Agachamento', muscles: 'Quadríceps', rows: [{reps: '10', load: 40, rest: 60}]}]}]}]});

// Extrai normalizedWorkout do bloco ap-servidor-firebase da página (o mesmo código que roda no envio e na leitura do professor).
function normalizedWorkout(html) {
  const b = html.match(/<script id="ap-servidor-firebase"[^>]*>([\s\S]*?)<\/script>/)[1], i = b.indexOf('function normalizedWorkout(record){');
  let d = 0, j = i; for (; j < b.length; j++) { if (b[j] === '{') d++; else if (b[j] === '}' && --d === 0) break; }
  return new Function(b.slice(i, j + 1) + ';return normalizedWorkout')();
}

async function aluno(browser, html, controle) {
  const {ctx, page, erros} = await abrir(browser, html);
  const ok = await page.evaluate(area => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'cardio-teste', profile: {name: 'Aluno Fictício', gender: 'Feminino'}, area};
    try { window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'cardio-teste'})}; } catch (_) {}
    window.APstudentUI.activate();
    const w = workoutsForProfile(); openExerciseHub(w[0].id); beginExerciseWorkout(); openExerciseDetail(0);
    return {view: document.body.dataset.view, accounts: window.APaccounts?.context?.()?.storageId};
  }, AREA());
  const estado = () => page.evaluate(() => { const s = exGetSession(), n = document.querySelector('#apCardioStudentClock .ap-cardio-clock'); return {c1: s?.cardio?.c1, c2: s?.cardio?.c2, done: s?.done, tempo: n?.querySelector('[data-cardio-time]')?.textContent, extra: n?.querySelector('[data-cardio-extra]')?.textContent, extraOculto: n?.querySelector('[data-cardio-extra]')?.hidden, status: n?.querySelector('[data-cardio-status]')?.textContent, estado: n?.dataset.state, finalizar: n && !n.querySelector('[data-cardio-action="finish"]')?.hidden, caption: n?.querySelector('.ap-cardio-caption')?.textContent, prescricao: document.getElementById('exPrescription')?.textContent, dialogo: document.querySelector('.ap-cardio-confirm h2')?.textContent || null, registro: n?.querySelector('.ap-cardio-record')?.textContent || null}; });
  const pular = async ms => { await page.clock.fastForward(ms); await page.clock.runFor(600); };
  const clicar = async acao => { await page.click('#apCardioStudentClock [data-cardio-action="' + acao + '"]'); await page.clock.runFor(300); };
  if (!controle) {
    conferir('aluno: ativação, treino iniciado e conta fictícia', ok.view === 'exercise' && ok.accounts === 'cardio-teste', JSON.stringify(ok));
    let e = await estado();
    conferir('aluno: cardio em modo meta mostra "Meta do exercício" e "Meta: 02:00"', e.caption === 'Meta do exercício' && e.prescricao === 'Meta: 02:00', JSON.stringify(e));
  }
  await clicar('start');
  await pular(121000);
  let e = await estado();
  if (controle) { await ctx.close(); return e.c1?.status === 'extra'; }
  conferir('aluno: na meta o cronômetro segue (tempo extra) e o exercício conta como feito', e.c1?.status === 'extra' && e.done?.[0]?.every(Boolean) && e.finalizar, JSON.stringify(e));
  await pular(30000); e = await estado();
  const t1 = e.tempo;
  conferir('aluno: mostra o total (2 min + extra) e "+00:3x além da meta"', /^02:3[0-3]$/.test(e.tempo) && e.extra === '+' + e.tempo.replace('02:', '00:') + ' além da meta' && /Meta cumprida/.test(e.status), JSON.stringify(e));
  await foto(page, 'aluno-tempo-extra');
  await clicar('pause'); e = await estado();
  conferir('aluno: pausa depois da meta congela o tempo', e.c1?.status === 'extraPaused' && e.estado === 'extra-paused', JSON.stringify(e));
  await pular(20000); e = await estado();
  conferir('aluno: pausado não conta (o tempo fica igual)', e.tempo === t1, e.tempo + ' / ' + t1);
  await clicar('start'); await pular(9000); await clicar('finish'); e = await estado();
  const esperado = Number(t1.slice(3)) + 120 + 9;
  conferir('aluno: Finalizar grava o tempo feito (pausa não conta) sem perguntar (perto da meta)', e.c1?.status === 'completed' && Math.abs(e.c1.performedSeconds - esperado) <= 1 && e.dialogo === null && /^Concluído: 2 min \d+ s \(meta de 2 min\)\.$/.test(e.status), JSON.stringify({esperado, e}));
  // Tempo fixo: para no tempo, sem extra.
  await page.evaluate(() => openExerciseDetail(1)); e = await estado();
  conferir('aluno: tempo fixo mostra "Tempo do exercício" e "Tempo: 01:00"', e.caption === 'Tempo do exercício' && e.prescricao === 'Tempo: 01:00', JSON.stringify(e));
  await clicar('start'); await pular(61000); e = await estado();
  conferir('aluno: tempo fixo para no tempo, como antes', e.c2?.status === 'completed' && e.c2.performedSeconds === 60 && !e.finalizar, JSON.stringify(e.c2));
  // Muito acima da meta: confirma e permite informar outro tempo.
  await page.evaluate(() => openExerciseDetail(0)); await clicar('reset'); await clicar('start');
  await pular(120000 + 700000); await clicar('finish'); e = await estado();
  conferir('aluno: 13 min 40 s com meta de 2 min pergunta "Você fez mesmo 13 min 40 s?"', e.dialogo === 'Você fez mesmo 13 min 40 s?', JSON.stringify(e));
  await foto(page, 'aluno-confirmacao');
  await page.click('.ap-cardio-confirm [data-answer="other"]'); await page.fill('.ap-cardio-confirm input', '5'); await page.click('.ap-cardio-confirm [data-answer="save-other"]'); await page.clock.runFor(300);
  e = await estado();
  conferir('aluno: "Informar outro tempo" grava 5 min', e.c1?.status === 'completed' && e.c1.performedSeconds === 300 && e.dialogo === null, JSON.stringify(e.c1));
  // Limite de 1 hora: congela em 60:00 e pergunta; "Salvar só a meta" grava a meta.
  await clicar('reset'); await clicar('start'); await pular(3 * 3600 * 1000); e = await estado();
  conferir('aluno: no limite congela em 1 hora e pergunta (sem gravar sozinho)', e.c1?.status === 'extraPaused' && e.c1.capped === true && e.tempo === '01:00:00' && e.dialogo === 'Você fez mesmo 1 h?', JSON.stringify(e));
  conferir('aluno: no limite não dá para voltar sem responder', await page.evaluate(() => !document.querySelector('.ap-cardio-confirm [data-answer="back"]')));
  await foto(page, 'aluno-limite');
  await page.click('.ap-cardio-confirm [data-answer="goal"]'); await page.clock.runFor(300); e = await estado();
  conferir('aluno: "Salvar só a meta" grava 2 min', e.c1?.status === 'completed' && e.c1.performedSeconds === 120, JSON.stringify(e.c1));
  // Volta a 5 min para o histórico e finaliza o treino.
  await clicar('reset'); await clicar('start'); await pular(120000 + 180000);
  await page.evaluate(() => APStudentFinish.open()); await page.clock.runFor(300);
  const fim = await page.evaluate(() => ({modal: document.getElementById('exFinishModal')?.hidden === false, c1: exGetSession()?.cardio?.c1}));
  conferir('aluno: finalizar o treino com o cardio no tempo extra grava o tempo antes (5 min) e abre a finalização', fim.modal && fim.c1?.status === 'completed' && fim.c1.performedSeconds === 300, JSON.stringify(fim));
  // Este roteiro deixa o treino aberto por ~3h30 (testa o limite de 1 hora do cardio): a partir do 1.12.376 o app pergunta
  // "Você treinou mesmo...?" antes de salvar; responde Sim (o tempo do treino não é o que este teste confere).
  const salvo = await page.evaluate(async () => { document.getElementById('exFinishIntensity').value = 'Moderada'; confirmExerciseWorkoutFinish(); document.querySelector('#apTreinoLongo [data-resposta="sim"]')?.click(); for (let i = 0; i < 5; i++) await Promise.resolve(); const r = exStore().history[0]; return {c1: r?.exerciseRecords?.find(x => x.exerciseId === 'c1'), c2: r?.exerciseRecords?.find(x => x.exerciseId === 'c2'), e1: r?.exerciseRecords?.find(x => x.exerciseId === 'e1')}; });
  conferir('aluno: histórico guarda tempo feito, meta e extra', salvo.c1?.seconds === 300 && salvo.c1.performedSeconds === 300 && salvo.c1.goalSeconds === 120 && salvo.c1.durationSeconds === 120 && salvo.c1.extraSeconds === 180 && salvo.c2?.performedSeconds === 60 && !('performedSeconds' in (salvo.e1 || {})), JSON.stringify(salvo));
  // Envio ao professor (Firebase): o filtro do aparelho (APStudentProgressModel) e o do servidor (normalizedWorkout) mantêm o tempo.
  const envio = await page.evaluate(() => { const h = exStore().history[0], n = APStudentProgressModel.normalize(h); return {h, id: n?.id, c1: n?.exerciseRecords?.find(x => x.exerciseId === 'c1'), e1: n?.exerciseRecords?.find(x => x.exerciseId === 'e1')}; });
  conferir('aluno: o registro enviado leva o id da ficha (p1~d1) e o tempo do cardio (5 min, meta 2 min); musculação sem tempo', envio.id === 'p1~d1' && envio.c1?.performedSeconds === 300 && envio.c1.goalSeconds === 120 && !('performedSeconds' in (envio.e1 || {})), JSON.stringify({id: envio.id, c1: envio.c1, e1: envio.e1}));
  if (!controle) {
    // O relógio do navegador é simulado; o servidor recusa treino "no futuro", então as datas vão para o relógio real.
    const servidor = normalizedWorkout(html), desvio = Date.now() - 60000 - envio.h.finishedAt;
    envio.h = {...envio.h, startedAt: envio.h.startedAt + desvio, finishedAt: envio.h.finishedAt + desvio};
    const r = servidor(envio.h), falso = servidor({...envio.h, exerciseRecords: envio.h.exerciseRecords.map(x => x.exerciseId === 'c1' ? {...x, performedSeconds: 1e9, goalSeconds: 120} : x)});
    conferir('servidor: normalizedWorkout guarda 300 s / meta 120 s e descarta tempo inválido', r?.exerciseRecords?.find(x => x.exerciseId === 'c1')?.performedSeconds === 300 && r.exerciseRecords.find(x => x.exerciseId === 'c1').goalSeconds === 120 && !('performedSeconds' in falso.exerciseRecords.find(x => x.exerciseId === 'c1')), JSON.stringify(r?.exerciseRecords));
  }
  const cartao = await page.evaluate(() => { APStudentFinish.history(); return document.getElementById('wsCards')?.innerText || ''; });
  conferir('aluno: cartão do histórico mostra "Esteira 5 min (meta 2 min)"', /Esteira 5 min \(meta 2 min\)/.test(cartao) && /Bicicleta 1 min/.test(cartao), cartao);
  await page.evaluate(() => { const w = workoutsForProfile(); openExerciseHub(w[0].id); beginExerciseWorkout(); openExerciseDetail(0); }); await page.clock.runFor(300); e = await estado();
  conferir('aluno: na próxima vez mostra "Última vez: 5 min"', e.registro === 'Última vez: 5 min', JSON.stringify(e.registro));
  await foto(page, 'aluno-ultima-vez');
  const larg = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  conferir('aluno: sem rolagem horizontal', larg <= 0, String(larg));
  conferir('aluno: sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
  return true;
}

async function professor(browser, html) {
  const {ctx, page, erros} = await abrir(browser, html);
  const prep = await page.evaluate(() => {
    state.students.push({id: 's1', name: 'Aluna Fictícia', studentType: 'presencial', phone: '', location: 'Academia', notes: '', financeEnabled: false, startDate: '', photoDataUrl: '', workoutInactive: false, importedTrainingProfile: null, trainingDocuments: []});
    state.workoutPlans = [{id: 'p1', studentId: 's1', name: 'Ficha fictícia', visibility: 'always', startDate: '2026-12-01', days: [{id: 'd1', name: 'Treino A', weekday: 3, exercises: [
      {id: 'c1', name: 'Esteira', category: 'Cardio', muscle: 'Cardio', durationSeconds: 900, sets: '1', reps: '900 s', load: '', rest: ''},
      {id: 'c2', name: 'Bicicleta', category: 'Cardio', muscle: 'Cardio', durationSeconds: 600, cardioMode: 'fixed', sets: '1', reps: '600 s', load: '', rest: ''}]}]}];
    const row = s => ({round: 1, done: true, unit: 'seconds', seconds: s, reps: s, load: '', prescribedReps: '900 s', goalSeconds: 900});
    state.workoutExecutions = [['r1', '2026-12-10', 1200], ['r2', '2026-12-12', 900], ['r3', '2026-12-14', 1260]].map(([id, date, s]) => ({id, studentId: 's1', planId: 'p1', dayId: 'd1', date, finishedAt: date + 'T10:00:00Z', exercises: [{exerciseId: 'c1', name: 'Esteira', performedSets: [row(s)]}]}));
    save(); showScreen('workouts'); openWorkoutStudent('s1');
    const area = APStudentModel.makeArea(state, state.students.find(s => s.id === 's1'), {visible: () => true});
    return {area: area.plans[0].days[0].exercises.map(e => [e.id, e.cardioMode || ''])};
  });
  conferir('professor: a área publicada leva "tempo fixo" só no exercício marcado', JSON.stringify(prep.area) === JSON.stringify([['c1', ''], ['c2', 'fixed']]), JSON.stringify(prep));
  const sug = await page.evaluate(() => { const p = state.workoutPlans[0], d = p.days[0]; return APCardioTeacher.suggestion(p, d, d.exercises[0]); });
  conferir('professor: 2 das 3 últimas acima da meta (20 e 21 min, meta 15) sugere 18 min', sug?.next === 1080, JSON.stringify(sug));
  const semSug = await page.evaluate(() => { const p = state.workoutPlans[0], d = p.days[0]; return APCardioTeacher.suggestion(p, d, d.exercises[1]); });
  conferir('professor: tempo fixo não recebe sugestão', semSug === null, JSON.stringify(semSug));
  // Treinos feitos sozinho no app (APWorkoutSync do aplicativo do professor): entram na sugestão; outra ficha e outra meta ficam fora.
  const app = await page.evaluate(() => {
    const s1 = state.students.find(s => s.id === 's1'); s1.firebaseUid = 'uidFicticio123';
    const rec = (id, at, seconds, goal = 900) => ({id, startedAt: at - 3600e3, finishedAt: at, exerciseRecords: [{exerciseId: 'c1', name: 'Esteira', sets: 1, reps: '900 s', targets: ['900 s'], loads: [null], done: [true], performedSeconds: seconds, goalSeconds: goal}]});
    window.APWorkoutSync = {records: uid => uid === 'uidFicticio123' ? [rec('p1~d1', Date.parse('2026-12-15T10:00:00Z'), 1500), rec('p1~d1', Date.parse('2026-12-16T09:00:00Z'), 1500), rec('p9~d1', Date.parse('2026-12-16T10:00:00Z'), 3000), rec('p1~d1', Date.parse('2026-12-16T11:00:00Z'), 3000, 600)] : []};
    const p = state.workoutPlans[0], d = p.days[0], sug = APCardioTeacher.suggestion(p, d, d.exercises[0]), card = APCardioTeacher.card(d.exercises[0], 0, p, d, {running: false, archived: false});
    const tmp = document.createElement('div'); tmp.innerHTML = card; const texto = tmp.querySelector('.ap-cardio-history')?.textContent || '';
    delete window.APWorkoutSync; delete s1.firebaseUid;
    return {sug, texto};
  });
  conferir('professor: treinos do app (25 e 25 min) + aula (21 min) sugerem 19 min; outra ficha/meta ignoradas', app.sug?.next === 1140 && app.sug.last.length === 3 && app.sug.last[0].app === true && app.sug.last[2].app === false, JSON.stringify(app.sug));
  conferir('professor: o cartão marca o que veio do app', /Últimas vezes: 25 min \(app\) · 25 min \(app\) · 21 min \(meta atual 15 min\)/.test(app.texto), app.texto);
  // Evolução do aluno (treinos do app): o cardio mostra "Tempo do cardio" em minutos; a musculação continua com Cargas/Repetições.
  const evo = await page.evaluate(async () => {
    const s1 = state.students.find(s => s.id === 's1'); s1.firebaseUid = 'uidFicticio123';
    const rec = (at, seconds) => ({id: 'p1~d1', incomplete: false, workoutName: 'Treino A', intensity: 'Moderada', comment: '', startedAt: at - 3600e3, finishedAt: at, durationMs: 3600e3, exerciseRecords: [
      {exerciseId: 'c1', name: 'Esteira', sets: 1, reps: '900 s', targets: ['900 s'], loads: [null], done: [true], performedSeconds: seconds, goalSeconds: 900},
      {exerciseId: 'e1', name: 'Agachamento', sets: 1, reps: '10', targets: ['10'], loads: [40], done: [true]}]});
    const lista = [rec(Date.parse('2026-12-09T10:00:00Z'), 960), rec(Date.parse('2026-12-15T10:00:00Z'), 1290)];
    window.APWorkoutSync = {records: uid => uid === 'uidFicticio123' ? lista : [], summary: () => ({at: '2026-12-16T11:00:00Z', message: ''})};
    window.APloadWorkoutSync = async () => ({refresh: async () => lista});
    window.APaccounts = {...(window.APaccounts || {}), isTeacher: () => true};
    currentProfileStudentId = 's1';
    APTeacherProgress.open(); await new Promise(r => setTimeout(r, 50));
    const ler = () => ({botoes: [...document.querySelectorAll('[data-progress-metric]')].map(b => b.textContent), titulo: document.querySelector('.ap-student-evolution-plot p')?.textContent || '', tabela: [...document.querySelectorAll('.ap-student-evolution-table td:last-child')].map(t => t.textContent), opcoes: [...document.querySelectorAll('#studentEvolutionExercise option')].map(o => o.textContent)});
    const sel = document.getElementById('studentEvolutionExercise'), cardio = [...sel.options].find(o => /Esteira/.test(o.textContent));
    sel.value = cardio.value; sel.dispatchEvent(new Event('change')); const a = ler();
    const sel2 = document.getElementById('studentEvolutionExercise'), musc = [...sel2.options].find(o => /Agachamento/.test(o.textContent));
    sel2.value = musc.value; sel2.dispatchEvent(new Event('change')); const b = ler();
    return {a, b};
  });
  conferir('professor: Evolução do aluno mostra "Tempo do cardio" com 16 e 21,5 min', JSON.stringify(evo.a.botoes) === '["Tempo do cardio"]' && JSON.stringify(evo.a.tabela) === '["21,5 min","16 min"]' && /Minutos feitos pelo aluno/.test(evo.a.titulo), JSON.stringify(evo.a));
  conferir('professor: musculação continua com Cargas e Repetições (40 kg)', JSON.stringify(evo.b.botoes) === '["Cargas","Repetições da ficha"]' && JSON.stringify(evo.b.tabela) === '["40 kg","40 kg"]', JSON.stringify(evo.b));
  await page.evaluate(() => { const sel = document.getElementById('studentEvolutionExercise'); sel.value = [...sel.options].find(o => /Esteira/.test(o.textContent)).value; sel.dispatchEvent(new Event('change')); document.querySelector('.ap-student-evolution-metrics').scrollIntoView(); });
  await foto(page, 'professor-evolucao-cardio');
  await page.evaluate(() => { closeDialog('studentEvolutionDialog'); delete window.APWorkoutSync; delete state.students.find(s => s.id === 's1').firebaseUid; });
  await page.evaluate(() => { workoutPlanId = 'p1'; openWorkoutDay('d1'); }).catch(() => {});
  await page.clock.runFor(500);
  let tela = await page.evaluate(() => ({texto: document.querySelector('.ap-cardio-suggestion')?.innerText || null, rotulos: [...document.querySelectorAll('.ap-cardio-duration')].map(n => n.textContent)}));
  conferir('professor: o cartão mostra as últimas vezes e a sugestão', /Últimas vezes: 21 min · 15 min · 20 min/.test(tela.texto || '') && /subir a meta para 18 min/.test(tela.texto || ''), JSON.stringify(tela));
  conferir('professor: rótulos "Meta: 15:00" e "Tempo: 10:00"', JSON.stringify(tela.rotulos) === JSON.stringify(['Meta: 15:00', 'Tempo: 10:00']), JSON.stringify(tela.rotulos));
  await foto(page, 'professor-sugestao');
  if (await page.$('.ap-cardio-suggestion .btn.primary')) await page.click('.ap-cardio-suggestion .btn.primary');
  await page.clock.runFor(300);
  const aplicado = await page.evaluate(() => ({ex: state.workoutPlans[0].days[0].exercises[0], sug: document.querySelector('.ap-cardio-suggestion')?.innerText || null}));
  conferir('professor: Aplicar muda a meta para 18 min (1080 s) e a sugestão some', aplicado.ex.durationSeconds === 1080 && aplicado.ex.reps === '1080 s' && aplicado.sug === null, JSON.stringify(aplicado));
  // Formulário: "Ao chegar no tempo".
  const form = await page.evaluate(() => { openWorkoutExerciseEditor('c1'); const s = document.getElementById('workoutExerciseCardioMode'); return {existe: !!s, valor: s?.value, nota: document.querySelector('#workoutExerciseTime .note')?.textContent}; });
  conferir('professor: formulário tem "Ao chegar no tempo" com Meta mínima marcada', form.existe && form.valor === 'goal' && /pode continuar até 1 hora/.test(form.nota || ''), JSON.stringify(form));
  await foto(page, 'professor-formulario');
  const salvo = await page.evaluate(() => { const s = document.getElementById('workoutExerciseCardioMode'); s.value = 'fixed'; s.dispatchEvent(new Event('change')); saveWorkoutExercise({preventDefault() {}}); return state.workoutPlans[0].days[0].exercises[0]; });
  conferir('professor: salvar com Tempo fixo grava cardioMode "fixed" e mantém 18 min', salvo.cardioMode === 'fixed' && salvo.durationSeconds === 1080, JSON.stringify(salvo));
  await page.evaluate(() => { openWorkoutExerciseEditor('c1'); const s = document.getElementById('workoutExerciseCardioMode'); s.value = 'goal'; saveWorkoutExercise({preventDefault() {}}); closeDialog('workoutExerciseDialog'); });
  // Execução na aula: meta, extra, pausa e gravação.
  const run = await page.evaluate(() => { openWorkoutDay('d1'); startWorkoutSession(); const p = state.workoutPlans[0], d = p.days[0]; return workoutRunning(p, d); });
  conferir('professor: execução iniciada', run === true, String(run));
  if (run) {
    await page.click('.workout-exercise[data-exercise-id="c1"] [data-cardio-action="start"]'); await page.clock.fastForward(1080000 + 120000); await page.clock.runFor(600);
    let c = await page.evaluate(() => { const d = state.workoutDrafts[workoutDraftKey('p1', 'd1')]; return {clock: d.cardio.c1, value: d.values.c1, ativo: APCardioTeacher.active(state.workoutPlans[0], state.workoutPlans[0].days[0])}; });
    const visivel = await page.isVisible('.workout-exercise[data-exercise-id="c1"] [data-cardio-action="finish"]');
    conferir('professor: na meta segue no tempo extra, com o cronômetro e Finalizar visíveis, e bloqueia salvar até pausar/finalizar', c.clock.status === 'extra' && c.value?.series?.[1]?.done === true && c.value.done === false && c.ativo === true && visivel, JSON.stringify({c, visivel}));
    await foto(page, 'professor-tempo-extra');
    await page.click('.workout-exercise[data-exercise-id="c1"] [data-cardio-action="pause"]'); await page.clock.runFor(300);
    c = await page.evaluate(() => { const d = state.workoutDrafts[workoutDraftKey('p1', 'd1')]; return {clock: d.cardio.c1, row: d.values.c1.series[1], ativo: APCardioTeacher.active(state.workoutPlans[0], state.workoutPlans[0].days[0])}; });
    conferir('professor: pausado grava 20 min feitos (meta 18) e libera salvar', c.clock.status === 'extraPaused' && c.row.seconds === 1200 && c.row.reps === 1200 && c.row.goalSeconds === 1080 && c.row.extraSeconds === 120 && c.ativo === false, JSON.stringify(c));
    const exs = await page.evaluate(() => completedWorkoutExercises(state.workoutPlans[0], state.workoutPlans[0].days[0]).find(e => e.exerciseId === 'c1'));
    conferir('professor: a execução salva leva 1200 s em performedSets', exs?.performedSets?.[0]?.seconds === 1200 && exs.reps === '1200 s', JSON.stringify(exs));
    await page.click('.workout-exercise[data-exercise-id="c1"] [data-cardio-action="finish"]'); await page.clock.runFor(300);
    c = await page.evaluate(() => state.workoutDrafts[workoutDraftKey('p1', 'd1')].cardio.c1);
    const feito = await page.evaluate(() => state.workoutDrafts[workoutDraftKey('p1', 'd1')].values.c1.done);
    conferir('professor: Finalizar grava 20 min (sem perguntar: 2 min além da meta) e marca concluído', c.status === 'completed' && c.performedSeconds === 1200 && feito === true, JSON.stringify(c));
  }
  const larg = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  conferir('professor: sem rolagem horizontal', larg <= 0, String(larg));
  conferir('professor: sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  try {
    if (flag('--controle')) {
      const passou = await aluno(browser, pacote.files['index.html'], true);
      conferir('controle negativo: na referência o roteiro reprova (cardio para na meta)', passou === false);
    } else {
      console.log('Pacote', pacote.version + '/' + pacote.sequence);
      await aluno(browser, pacote.files['index.html'], false);
      await professor(browser, pacote.files['professor.html']);
    }
  } finally { await browser.close(); }
  console.log(falhas ? falhas + ' falha(s)' : 'Aprovado');
  process.exit(falhas ? 1 : 0);
})();

'use strict';
// Mede, no Chromium com CPU 4× mais lenta, o PROTÓTIPO do modo presencial contra a página do professor da referência.
// Dados FICTÍCIOS no formato do Tiago: 15 alunos presenciais, 10 com ficha de 10 treinos × 7 exercícios (nomes reais do catálogo).
// Três configurações, a mesma página-base (referência do manifesto, hoje 1.12.394):
//   apk        referência + ponte Android falsa + conta do professor falsa (publicação das fichas e alarmes ativos, como no APK)
//   navegador  referência no navegador, sem ponte e sem conta (separa o efeito do ambiente do efeito do modo presencial)
//   presencial protótipo (referência + tools/professor-presencial/modo-presencial.js), sem ponte e sem conta
// Não mede o Xiaomi: o trabalho nativo do APK (Java, WebView) não aparece aqui. Vale a proporção, não o número.
// Uso (da raiz): node equipe/testes/professor-presencial/medir-presencial.cjs [--rep 5] [--cpu 4] [--json saida.json]
const fs = require('node:fs'), http = require('node:http');
const {chromium} = require('playwright');
const {montar} = require('../../../tools/professor-presencial/montar.cjs');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const REP = Number(opt('--rep', 5)), CPU = Number(opt('--cpu', 4)), JANELA = 2500;
const ALUNOS = 15, FICHAS = 10, DIAS = 10, EXS = 7;

function dados(catalogo) {
  const students = [], workoutPlans = [];
  for (let a = 0; a < ALUNOS; a++) students.push({id: 's' + a, name: 'Aluno Fictício ' + a, studentType: 'presencial', phone: '', financeEnabled: true, dueDate: '2027-01-10', paymentReminderDays: 3});
  const lessons = students.map((s, i) => ({id: 'l' + i, studentId: s.id, date: '2026-12-01', time: String(6 + i % 14).padStart(2, '0') + ':00', duration: 60, type: 'presencial', repeat: 'weekly', repeatDays: [1 + i % 5, 1 + (i + 2) % 5]}));
  for (let a = 0; a < FICHAS; a++) workoutPlans.push({id: 'p' + a, studentId: 's' + a, name: 'Ficha', organization: 'week', visibility: 'always', startDate: '2026-11-01',
    days: Array.from({length: DIAS}, (_, d) => ({id: 'd' + a + '-' + d, name: 'Treino ' + String.fromCharCode(65 + d), weekday: d % 7,
      exercises: Array.from({length: EXS}, (_, j) => { const c = catalogo[(a * 31 + d * EXS + j * 7) % catalogo.length];
        return {id: 'x' + a + '-' + d + '-' + j, name: c.name, catalogId: c.id, sets: '3', reps: '12', load: '20', rest: '60s'}; })}))});
  return {students, lessons, occurrenceStatus: {}, payments: [], history: [], workoutExecutions: [], workoutDrafts: {}, workoutPlans};
}

function ponteAndroid() {
  window.Android = {getTimerOverlayStatus: () => JSON.stringify({showing: false, dismissed: false, kind: ''}), syncLessonAlarms: () => true,
    startWorkoutRest: () => true, cancelWorkoutRest: () => true, startLessonTimer: () => true, cancelLessonTimer: () => true};
  window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
}

async function medir(navegador, html, config, base, catalogo) {
  const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'});
  await ctx.route(u => !String(u).startsWith(base), r => r.abort());
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message.slice(0, 160)));
  pg.on('dialog', d => d.accept());
  await pg.goto(base + '/dados');
  await pg.evaluate(v => { localStorage.clear(); localStorage.setItem('agendaPersonalTL_v1', v); }, JSON.stringify(dados(catalogo)));
  if (config === 'apk') await pg.addInitScript(ponteAndroid);
  await pg.addInitScript(() => {
    window.__longas = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__longas.push([e.startTime, e.duration]); }).observe({type: 'longtask', buffered: true});
    window.__makeArea = 0;
    // O modelo é congelado: troca-se o objeto inteiro, por dentro dos outros embrulhos (que se instalam depois).
    document.addEventListener('DOMContentLoaded', () => { const m = window.APStudentModel, f = m?.makeArea; if (f) window.APStudentModel = Object.freeze({...m, makeArea: function () { window.__makeArea++; return f.apply(this, arguments); }}); });
  });
  const cdp = await ctx.newCDPSession(pg);
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: CPU});
  // Abertura: tarefas longas até 4 s depois do load.
  const t0 = Date.now();
  await pg.goto(base + '/' + config + '.html', {waitUntil: 'load', timeout: 180000});
  const carregou = Date.now() - t0;
  await pg.waitForTimeout(4000);
  const abertura = await pg.evaluate(() => ({longas: Math.round(window.__longas.reduce((s, x) => s + x[1], 0)), maior: Math.round(Math.max(0, ...window.__longas.map(x => x[1])))}));
  const heap = (await cdp.send('Runtime.getHeapUsage')).usedSize;

  const volta = async () => {
    const amostras = [];
    for (let r = 0; r < REP; r++) {
      amostras.push(await pg.evaluate(janela => new Promise(resolve => {
        window.__makeArea = 0; let soma = 0, maior = 0;
        const obs = new PerformanceObserver(l => { for (const e of l.getEntries()) { soma += e.duration; maior = Math.max(maior, e.duration); } });
        obs.observe({type: 'longtask', buffered: false});
        const def = (h, s) => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => h}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => s}); };
        def(true, 'hidden'); document.dispatchEvent(new Event('visibilitychange'));
        def(false, 'visible'); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus'));
        if (typeof syncNativeAlarms === 'function') syncNativeAlarms(); // o onResume do APK faz esta chamada
        setTimeout(() => { obs.disconnect(); resolve({soma, maior, makeArea: window.__makeArea}); }, janela);
      }), JANELA));
      await pg.waitForTimeout(300);
    }
    const med = k => { const v = amostras.map(a => a[k]).sort((a, b) => a - b); return Math.round(v[Math.floor(v.length / 2)]); };
    return {longas: med('soma'), maior: med('maior'), fichasMontadas: med('makeArea')};
  };

  await pg.evaluate(() => { if (typeof showScreen === 'function') showScreen('workouts'); openWorkoutStudent('s0'); selectWorkoutPlan('p0'); openWorkoutDay('d0-0'); });
  await pg.waitForTimeout(1500);
  const fichaAberta = await volta();
  const inicio = await pg.evaluate(() => { const t = performance.now(); startWorkoutSession(); return Math.round(performance.now() - t); });
  await pg.waitForTimeout(1500);
  const treinoAtivo = await volta();
  const serie = await pg.evaluate(() => { const c = document.querySelector('#workoutDayContent input[aria-label^="Concluir série 1"]'); const t = performance.now(); c?.click(); return {achou: !!c, ms: Math.round(performance.now() - t)}; });
  await ctx.close();
  return {config, carregouMs: carregou, abertura, heapMB: Math.round(heap / 1048576 * 10) / 10, fichaAberta, inicioMs: inicio, treinoAtivo, serie, erros};
}

(async () => {
  const {html, referencia, versao} = montar();
  const paginas = {apk: referencia, navegador: referencia, presencial: html};
  const servidor = http.createServer((q, s) => { const k = (q.url.match(/^\/(\w+)\.html/) || [])[1];
    s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); s.end(paginas[k] || '<!doctype html><title>dados</title>'); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch();
  const pg = await navegador.newPage(); await pg.goto(base + '/navegador.html'); await pg.waitForTimeout(1000);
  const catalogo = await pg.evaluate(() => WORKOUT_STARTER_EXERCISES.map(e => ({id: e.id, name: e.name}))); await pg.close();
  const saida = {versao, cpu: CPU, rep: REP, alunos: ALUNOS, fichas: FICHAS, dias: DIAS, exercicios: EXS, resultados: []};
  for (const c of ['apk', 'navegador', 'presencial']) {
    const r = await medir(navegador, paginas[c], c, base, catalogo); saida.resultados.push(r);
    console.log(`${c.padEnd(10)} abertura: tarefas longas ${r.abertura.longas} ms (maior ${r.abertura.maior}) · memória ${r.heapMB} MB`
      + ` | volta, ficha aberta: ${r.fichaAberta.longas} ms (maior ${r.fichaAberta.maior}, fichas montadas ${r.fichaAberta.fichasMontadas})`
      + ` | iniciar treino ${r.inicioMs} ms | volta, treino ativo: ${r.treinoAtivo.longas} ms (maior ${r.treinoAtivo.maior}, fichas ${r.treinoAtivo.fichasMontadas})`
      + ` | marcar série ${r.serie.ms} ms` + (r.erros.length ? ' | ERROS ' + r.erros.join(' / ') : ''));
  }
  await navegador.close(); servidor.close();
  if (opt('--json', '')) fs.writeFileSync(opt('--json'), JSON.stringify(saida, null, 1) + '\n');
})().catch(e => { console.error(e); process.exit(1); });

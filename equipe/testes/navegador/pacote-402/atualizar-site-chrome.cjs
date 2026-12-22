'use strict';
// Site do aluno montado como na publicação (site-aluno/montar.cjs): aluno na 1.12.382 (a publicada), com histórico, recebe a 1.12.402.
// Confere que o aparelho não perde nada, que o aviso de versão nova aparece e que a Evolução por treino funciona. Dados fictícios, sem rede.
// Uso: node equipe/testes/navegador/pacote-402/atualizar-site-chrome.cjs [--telas <pasta>]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(root, 'site-aluno/montar.cjs'));
const i = process.argv.indexOf('--telas'), telas = i > 0 ? process.argv[i + 1] : null;
const site = n => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json'))), d); return d; };
let total = 0, falhas = 0;
const conferir = (nome, a, b) => { total++; const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) falhas++; console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok ? '' : '\n  obtido   ' + JSON.stringify(a) + '\n  esperado ' + JSON.stringify(b))); };
(async () => {
  const velho = site('382'), novo = site('402'); let dir = velho, noAr = velho;
  const br = await chromium.launch({args: ['--no-sandbox']}), erros = [];
  const ctx = await br.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', deviceScaleFactor: telas ? 2 : 1}), page = await ctx.newPage();
  page.on('pageerror', e => erros.push(e.message.slice(0, 200)));
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'localhost') return r.abort();
    const f = path.join(u.pathname === '/versao.json' ? noAr : dir, u.pathname === '/' ? 'index.html' : u.pathname);
    return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : r.fulfill({status: 404, body: ''}); });
  const entrar = () => page.evaluate(() => {
    const plano = (id, name, nomes) => ({id, name, days: nomes.map((n, i) => ({id: 'd' + i, name: ['Costas', 'Pernas'][i], weekday: i + 1, exercises: [{id: 'e' + i, name: n, muscles: '', rows: [1, 2, 3].map(() => ({reps: '10', load: 15, rest: 60}))}]}))});
    window.__ctx = plans => { window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício'}, plans}}; };
    window.__f1 = plano('f1', 'Ficha antiga', ['Remada', 'Elevação pélvica']); window.__f2 = plano('f2', 'Ficha nova', ['Puxada', 'Agachamento']); __ctx([__f2]); });
  const evolucao = () => page.evaluate(() => { document.querySelectorAll('.screen').forEach(e => e.classList.remove('active')); route('history'); evTab = 'cargas'; renderHistory();
    const op = i => { const s = document.getElementById(i); return s ? [...s.options].map(o => o.textContent) : null; }; return [op('apEvolutionPlan'), op('apEvolutionWorkout')]; });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForTimeout(900); await entrar();
  await page.evaluate(() => { __ctx([__f1]); const w = workoutsForProfile(), st = exStore(); st.history = w.flatMap((w, i) => [40, 50].map((c, n) => { const fim = Date.parse('2026-11-0' + (2 + i + n * 4) + 'T11:00:00Z');
    return {id: w.id, workoutSnapshot: w, startedAt: fim - 3e6, finishedAt: fim, durationMs: 3e6, workoutName: w.name, exerciseRecords: [{exerciseId: 'e' + i, name: w.exercises[0].name, sets: 3, reps: '10', targets: ['10', '10', '10'], loads: [c, c, c], done: [true, true, true]}]}; })).sort((a, b) => b.finishedAt - a.finishedAt); exSave(st); __ctx([__f2]); });
  const historico = () => page.evaluate(() => JSON.stringify(exStore().history)), antes = await historico(), chaves = await page.evaluate(() => Object.keys(localStorage).sort());
  conferir('controle, 1.12.382: uma lista só, sem seletor de treino', (await evolucao())[0], null);
  noAr = novo; await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(900);
  conferir('aviso "Nova versão do aplicativo" aparece para quem está na 1.12.382', await page.evaluate(() => /Nova versão/.test(document.getElementById('apSiteAtualiza')?.textContent || '')), true);
  dir = novo; await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForTimeout(900); await entrar();
  conferir('depois de atualizar, o site é a 1.12.402/508', await page.evaluate(() => [__AP_SITE_VERSAO.version, __AP_SITE_VERSAO.sequence]), ['1.12.402', 508]);
  conferir('os treinos feitos do aluno continuam iguais', await historico() === antes, true);
  conferir('nenhum dado guardado some do aparelho', await page.evaluate(k => k.filter(x => localStorage.getItem(x) === null), chaves), []);
  conferir('Evolução: Treino 1 e Treino 2, abrindo nos dias da ficha atual', await evolucao(), [['Treino 1', 'Treino 2'], ['Segunda-feira · Costas', 'Terça-feira · Pernas']]);
  await page.selectOption('#apEvolutionPlan', {label: 'Treino 1'}); await page.selectOption('#apEvolutionWorkout', {label: 'Terça-feira · Pernas'}); await page.evaluate(() => window.APEvolucaoPrimeiraCarga?.apply());
  conferir('Treino 1, terça: elevação pélvica de 40 para 50 kg', await page.evaluate(() => { const r = document.querySelector('#historyContent .ev-ex-row'); return [r.querySelector('strong').textContent, ...[...r.querySelectorAll('.ev-ex-stat b')].slice(0, 2).map(b => b.textContent)]; }), ['Elevação pélvica', '40 kg', '50 kg']);
  if (telas) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, 'site-402.png')}); }
  conferir('nenhum erro de JavaScript', erros, []);
  await br.close(); console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})();

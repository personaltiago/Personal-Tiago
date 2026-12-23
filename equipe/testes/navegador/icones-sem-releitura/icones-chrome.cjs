'use strict';
// "Ícones sem travar a tela" (professor-icones-sem-releitura) no Chromium, com o professor.html da referência e dados fictícios.
// 1) Equivalência: em 9 passos e 3 aparências (fosco, Deep, sem acabamento), todos os <svg> da página ficam iguais com e sem a correção.
//    Controle errado (todo ícone conta como visível): PRECISA ser reprovado.
// 2) Medição: recálculos de estilo e maior execução do decorador ao voltar ao app, com 4, 12 e 24 alunos (CPU 4× mais lenta).
// Uso (da raiz): node equipe/testes/navegador/icones-sem-releitura/icones-chrome.cjs [--json saida.json]
// Bancada: Chromium headless, não é o Xiaomi. Os milissegundos servem para comparar antes e depois, não para prever o aparelho.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../../..');
process.chdir(RAIZ);
const L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs'));
const CORRECAO = 'AgendaPersonal-Professor-Icones-Sem-Travar-Para-Revisar.agenda.json';
const base = L.referenciaEfetiva(L.lerJson('equipe/canonico/manifesto.json'));
const antes = base.files['professor.html'], depois = L.aplicarCorrecao(base, L.lerJson(CORRECAO)).files['professor.html'];
const trocar = (t, de, para) => { if (t.split(de).length !== 2) throw Error('trecho não encontrado: ' + de); return t.replace(de, () => para); };
const errada = trocar(depois, 'return leitura.get(this)||original.call(this);', 'return [1];');
const paginas = {'/antes.html': antes, '/depois.html': depois, '/errada.html': errada};
const iJson = process.argv.indexOf('--json');
let falhas = 0, total = 0;
const conferir = (nome, ok, d = '') => { total++; console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + d)); if (!ok) falhas++; };

const estado = (n, cat) => ({students: Array.from({length: n}, (_, i) => ({id: 's' + i, name: 'Aluno Fictício ' + i, studentType: i % 2 ? 'online' : 'presencial', firebaseUid: i % 2 ? 'uid' + i : '', phone: ''})),
  lessons: [], occurrenceStatus: {}, payments: [], history: [], workoutExecutions: [], workoutDrafts: {},
  workoutPlans: Array.from({length: n}, (_, i) => ({id: 'p' + i, studentId: 's' + i, name: 'Ficha', organization: 'week', visibility: 'always', startDate: '2026-11-01',
    days: Array.from({length: 5}, (_, d) => ({id: `d${i}-${d}`, name: 'Treino ' + d, weekday: 1 + d, exercises: Array.from({length: 8}, (_, j) => { const c = cat[(i * 31 + d * 8 + j * 7) % cat.length];
      return {id: `x${i}-${d}-${j}`, name: c.name, catalogId: c.id, sets: '3', reps: '12', load: '20', rest: '60s'}; })}))}))});

async function abrir(nav, url, {alunos, design, acabamento}) {
  const ctx = await nav.newContext({viewport: {width: 393, height: 851}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
  await ctx.route(u => u.hostname !== '127.0.0.1' && /^http/.test(u.protocol), r => r.abort());
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => {
    window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
    window.Android = {getTimerOverlayStatus: () => '{}', syncLessonAlarms: () => true, startWorkoutRest: () => true, cancelWorkoutRest: () => true, startLessonTimer: () => true, cancelLessonTimer: () => true};
    // Duração de cada execução do decorador (função refresh do bloco data-agenda-deep-icons).
    window.__refresh = []; const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = cb => raf.call(window, t => { const a = performance.now(); try { cb(t); } finally { if (cb.name === 'refresh') window.__refresh.push(performance.now() - a); } });
  });
  await pg.goto(url);
  await pg.evaluate(([s, d, f]) => {
    const cat = WORKOUT_STARTER_EXERCISES; const montar = (0, eval)('(' + s.f + ')');
    localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(montar(s.n, cat.map(e => ({id: e.id, name: e.name})))));
    if (d) AgendaColors.selectDesign(d);
    if (f) localStorage.setItem('agendaPersonalTL_icon_finish_v1', JSON.stringify({version: 1, id: f}));
  }, [{n: alunos, f: estado.toString()}, design || '', acabamento || '']);
  await pg.reload(); await pg.waitForTimeout(900);
  return {ctx, pg, erros};
}
const voltar = () => { const d = h => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => h}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => h ? 'hidden' : 'visible'});
  document.dispatchEvent(new Event('visibilitychange')); }; d(true); d(false); window.dispatchEvent(new Event('focus')); syncNativeAlarms(); };
const PASSOS = [
  ['abertura', () => {}],
  ['alunos', () => showScreen('students')],
  ['ficha do dia', () => { openWorkoutStudent('s1'); selectWorkoutPlan('p1'); openWorkoutDay('d1-0'); }],
  ['volta ao app', voltar],
  ['editor do exercício', () => openWorkoutExerciseEditor('x1-0-0')],
  ['fecha o editor', () => closeDialog('workoutExerciseDialog')],
  ['tela Mais', () => { closeDialog('workoutDayDialog'); showScreen('more'); }],
  ['troca o acabamento', () => { const f = window.AgendaIconFinish; f.save ? f.save('theme') : f.set?.('theme'); }],
  ['financeiro', () => showScreen('finance')],
];
// Todos os <svg>, com os números de série dos ids trocados pela ordem de aparição.
const foto = () => { const ids = new Map(); const t = [...document.querySelectorAll('svg')].filter(s => !s.parentElement.closest('svg')).map(s => s.outerHTML).join('\n');
  return {n: document.querySelectorAll('svg[data-deep-decorated]').length, t: t.replace(/agenda-deep-(clip-)?\d+/g, x => { if (!ids.has(x)) ids.set(x, 'id' + ids.size); return ids.get(x); })}; };
async function roteiro(nav, url, op) {
  const {ctx, pg, erros} = await abrir(nav, url, {alunos: 6, ...op}), fotos = [];
  for (const [nome, f] of PASSOS) { await pg.evaluate(f); await pg.waitForTimeout(600); fotos.push({nome, ...await pg.evaluate(foto)}); }
  await ctx.close(); return {fotos, erros};
}
async function medir(nav, url, alunos) {
  const {ctx, pg} = await abrir(nav, url, {alunos, acabamento: 'matte'});
  await pg.evaluate(PASSOS[1][1]); await pg.evaluate(PASSOS[2][1]); await pg.waitForTimeout(6000); // passa dos 5 s da "volta sem repetição"
  const cdp = await ctx.newCDPSession(pg); await cdp.send('Performance.enable'); await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  const ler = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await pg.evaluate(() => { window.__refresh.length = 0; });
  const a = await ler(); await pg.evaluate(voltar); await pg.waitForTimeout(2500); const b = await ler();
  const r = {alunos, recalculos: b.RecalcStyleCount - a.RecalcStyleCount, estiloMs: Math.round((b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000),
    decoradorMs: Math.round(Math.max(0, ...await pg.evaluate(() => window.__refresh)))};
  await ctx.close(); return r;
}

(async () => {
  const srv = http.createServer((q, s) => { const p = paginas[q.url.split('?')[0]]; s.writeHead(p ? 200 : 404, {'Content-Type': 'text/html; charset=utf-8'}); s.end(p || ''); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port, nav = await chromium.launch();
  for (const [nome, op] of [['fosco', {acabamento: 'matte'}], ['Deep', {design: 'deep-tl'}], ['sem acabamento', {}]]) {
    const [A, D] = await Promise.all([roteiro(nav, url + '/antes.html', op), roteiro(nav, url + '/depois.html', op)]);
    A.fotos.forEach((f, i) => conferir(`${nome}: ícones iguais em "${f.nome}" (${f.n} decorados)`, f.t === D.fotos[i].t && f.n === D.fotos[i].n, `${f.n} × ${D.fotos[i].n}`));
    if (nome !== 'sem acabamento') conferir(nome + ': o teste passou por ícones decorados', A.fotos.slice(0, 7).every(f => f.n > 0));
    conferir(nome + ': nenhum erro de página', !A.erros.length && !D.erros.length, [...A.erros, ...D.erros].join(' | ').slice(0, 300));
    if (nome === 'fosco') { const E = await roteiro(nav, url + '/errada.html', op); conferir('controle errado (todo ícone conta como visível) é reprovado', E.fotos.some((f, i) => f.t !== A.fotos[i].t)); }
  }
  const medidas = [];
  for (const n of [4, 12, 24]) { // uma página por vez: em paralelo os números se contaminam
    const a = await medir(nav, url + '/antes.html', n), d = await medir(nav, url + '/depois.html', n); medidas.push({alunos: n, antes: a, depois: d});
    console.log(`INFO   ${n} alunos, volta ao app: recálculos ${a.recalculos} → ${d.recalculos} · estilo ${a.estiloMs} → ${d.estiloMs} ms · decorador ${a.decoradorMs} → ${d.decoradorMs} ms`);
    conferir(`${n} alunos: o decorador custa menos de 1/4 do que custava`, d.decoradorMs * 4 < a.decoradorMs, `${a.decoradorMs} → ${d.decoradorMs}`);
  }
  if (iJson > 0) fs.writeFileSync(process.argv[iJson + 1], JSON.stringify(medidas, null, 1));
  await nav.close(); srv.close();
  console.log(falhas ? `\nREPROVADO: ${falhas} falha(s) em ${total}` : `\nAPROVADO: ${total} verificações`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Teste no Chromium do refinamento final do 1.12.388: cronômetro das séries, Último treino, histórico por tempo / tempo com carga /
// convencional, soma dos segundos, evolução em segundos e em kg, nomes de duração, larguras de tela e descanso depois da série.
// Treinos gravados pelo FLUXO REAL (cronômetro, Feito, Finalizar) do professor e do aluno. Dados fictícios; nenhuma rede.
// CONTROLE: o mesmo roteiro no pacote sem o refinamento (soma dos cinco PRs + guardas) precisa reprovar.
// Uso: node equipe/testes/navegador/historico-tempo-388/historico-tempo-chrome.cjs [pacote] [--sem-controle]
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const G = require(path.join(root, 'tools/gerar-388.cjs'));
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, G.ARQUIVO);
let falhas = 0, mudo = false, nomesControle = [];
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 400))); if (!ok) { falhas++; if (mudo) nomesControle.push(nome + (detalhe ? ' :: ' + String(detalhe).slice(0, 160) : '')); } return ok; };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LARGURAS = [320, 360, 375, 390, 412, 430];

async function abrir(browser, files, pagina, inicio) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  await page.route('**/*', r => r.request().url() === 'http://localhost/' + pagina ? r.fulfill({contentType: 'text/html', body: files[pagina]}) : r.abort());
  const erros = []; page.on('pageerror', e => erros.push(e.message.slice(0, 200))); page.on('dialog', d => d.accept().catch(() => {}));
  await page.clock.install({time: new Date(inicio)});
  await page.goto('http://localhost/' + pagina, {waitUntil: 'domcontentloaded'});
  return {page, erros};
}
const click = l => l.evaluate(x => x.click());
// Nenhuma palavra do cabeçalho quebrada no meio e nenhuma tabela mais larga que a tela.
const medirTabelas = (page, seletor) => page.evaluate(sel => {
  const ctx = document.createElement('canvas').getContext('2d'), out = [];
  for (const t of document.querySelectorAll(sel)) {
    if (!t.offsetParent || !t.getClientRects().length || t.clientWidth === 0) continue;
    if (t.scrollWidth > t.clientWidth + 1) out.push('tabela larga: ' + t.scrollWidth + '>' + t.clientWidth);
    for (const th of t.querySelectorAll('th')) {
      // cabeçalho só para leitor de tela (thead de 1 px no layout em cartões do celular) não é exibido: fora da medida
      const grupo = th.closest('thead'); if (!th.getClientRects().length || th.clientWidth === 0 || (grupo && grupo.getBoundingClientRect().height <= 1)) continue;
      const cs = getComputedStyle(th); ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      const largura = th.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      for (const w of th.textContent.split(/\s+/).filter(Boolean)) if (ctx.measureText(w).width > largura + 0.5) out.push('palavra quebrada: "' + w + '" em ' + Math.round(largura) + ' px');
    }
  }
  return out;
}, seletor);

// ---------- PROFESSOR ----------
const FICHA_PROF = {id: 'd1', name: 'Treino A', exercises: [
  {id: 'e1', name: 'Prancha Isométrica', sets: '3', reps: '30 s', load: '', rest: '30 s', muscle: 'Abdômen'},
  {id: 'e2', name: 'Sustentação com anilha', sets: '3', reps: '20 s', load: '5 kg', rest: '30 s', muscle: 'Ombros'},
  {id: 'e3', name: 'Agachamento', sets: '3', reps: '12', load: '8 kg', rest: '60 s', muscle: 'Pernas'}]};
async function professor(browser, files) {
  const {page, erros} = await abrir(browser, files, 'professor.html', '2026-12-01T13:00:00Z');
  await page.evaluate(d => { state.students = [{id: 's1', name: 'Aluno Teste', studentType: 'presencial'}]; state.workoutPlans = [{id: 'p1', name: 'Ficha de teste', studentId: 's1', days: [d]}];
    state.workoutExecutions = []; workoutStudentId = 's1'; workoutPlanId = 'p1'; workoutDayId = 'd1'; }, FICHA_PROF);
  const iniciar = () => page.evaluate(() => { state.workoutDrafts = {'p1|d1': {active: true, sessionId: 's' + Date.now(), startedAt: Date.now(), values: {}}}; renderWorkoutDay(true); openDialog('workoutDayDialog'); });
  async function sessao(data, s1, s2, c2, r3, c3, {antesDeFinalizar} = {}) {
    await page.clock.setSystemTime(new Date(data + 'T13:00:00Z')); await iniciar();
    for (const [ex, segs, cargas] of [['e1', s1, null], ['e2', s2, c2]]) for (let i = 0; i < segs.length; i++) {
      const t = page.locator(`[data-series-table=${ex}]`).first();
      if (cargas) { const f = t.locator('[data-series-field=load]').nth(i); await f.fill(String(cargas[i])); await f.dispatchEvent('change'); }
      await click(t.locator('.ws-time-button').nth(i)); await page.clock.fastForward(segs[i] * 1000); await click(t.locator('.ws-time-button').nth(i)); await page.clock.fastForward(31000);
    }
    for (let i = 0; i < r3.length; i++) { const t = page.locator('[data-series-table=e3]').first();
      const r = t.locator('[data-series-field=reps]').nth(i); await r.fill(String(r3[i])); await r.dispatchEvent('change');
      const l = t.locator('[data-series-field=load]').nth(i); await l.fill(String(c3[i])); await l.dispatchEvent('change');
      await click(t.locator('input[type=checkbox]').nth(i)); await page.clock.fastForward(61000); }
    if (antesDeFinalizar) await antesDeFinalizar();
    await page.evaluate(d => { openWorkoutExecution(); document.getElementById('workoutExecutionDate').value = d; saveWorkoutExecution({preventDefault() {}}); }, data);
  }
  // 1) antes de iniciar: zeros e traços
  await iniciar();
  const antes = await page.evaluate(() => { const t = document.querySelector('[data-series-table=e1]');
    return {crono: [...t.querySelectorAll('.ws-time-button')].map(b => b.textContent.trim()), real: [...t.querySelectorAll('output')].map(o => o.textContent.trim()), ultimo: [...t.querySelectorAll('.ws-set-previous')].map(n => n.textContent.trim()),
      cab: [...(t.querySelector('thead')?.querySelectorAll('th') || t.querySelectorAll('.ws-set-head span'))].map(n => n.textContent.trim())}; });
  conferir('P1 antes de iniciar: cronômetro "0 s", Realizado "0", Último treino "—" sem histórico', igual(antes.crono, ['0 s', '0 s', '0 s']) && igual(antes.real, ['0', '0', '0']) && igual(antes.ultimo, ['—', '—', '—']), JSON.stringify(antes));
  // 2) descanso automático e segundos gravados pelo cronômetro (com o relógio do teste)
  const t1 = page.locator('[data-series-table=e1]').first();
  await click(t1.locator('.ws-time-button').first()); await page.clock.fastForward(22000); await click(t1.locator('.ws-time-button').first());
  const reg = await page.evaluate(() => ({out: document.querySelector('[data-series-table=e1] output').textContent, rest: state.workoutRest ? state.workoutRest.endAt - Date.now() : null}));
  conferir('P2 parar o cronômetro grava 22 s no Realizado e inicia o descanso de 30 s', reg.out === '22' && reg.rest > 29500 && reg.rest <= 30000, JSON.stringify(reg));
  await page.evaluate(() => { state.workoutDrafts = {}; state.workoutRest = null; save(); });
  // 3) três treinos reais; o último com a 3ª série da prancha NÃO iniciada (zero na tela, não conta)
  await sessao('2026-12-01', [22, 25, 28], [20, 22], [5, 5], [12, 12, 10], [8, 8, 10]);
  await sessao('2026-12-08', [26, 28, 30], [22, 24, 25], [5, 5, 7], [12, 12, 12], [10, 10, 10]);
  await sessao('2026-12-15', [30, 32], [25, 25, 30], [7, 7, 7], [12, 12, 12], [12, 12, 12]);
  const ultimo = await page.evaluate(() => state.workoutExecutions[0].exercises.find(e => e.exerciseId === 'e1').performedSets.map(r => [r.round, r.seconds]));
  conferir('P3 série não iniciada (zero na tela) não é gravada como feita', igual(ultimo, [[1, 30], [2, 32]]), JSON.stringify(ultimo));
  // 4) Último treino = realizado da sessão anterior, não a meta de 30 s
  await page.clock.setSystemTime(new Date('2026-12-17T13:00:00Z')); await iniciar();
  const ult = await page.evaluate(() => ['e1', 'e2', 'e3'].map(id => [...document.querySelectorAll(`[data-series-table=${id}] .ws-set-previous`)].map(n => n.textContent.trim())));
  conferir('P4 Último treino do professor mostra o realizado (30 s, 32 s, — / 25, 25, 30 s / 12, 12, 12), não a meta', igual(ult, [['30 s', '32 s', '—'], ['25 s', '25 s', '30 s'], ['12', '12', '12']]), JSON.stringify(ult));
  // 5) persistência: recarregar a página no meio de um treino mantém o cronômetro e os segundos
  const t1b = page.locator('[data-series-table=e1]').first(); await click(t1b.locator('.ws-time-button').first()); await page.clock.fastForward(9000);
  await page.reload({waitUntil: 'domcontentloaded'}); await page.evaluate(() => { workoutStudentId = 's1'; workoutPlanId = 'p1'; workoutDayId = 'd1'; renderWorkoutDay(true); openDialog('workoutDayDialog'); });
  await page.clock.fastForward(3000);
  const rec = await page.evaluate(() => ({execs: state.workoutExecutions.length, crono: document.querySelector('[data-series-table=e1] .ws-time-button').textContent.trim()}));
  conferir('P5 depois de recarregar: 3 treinos guardados e o cronômetro em andamento continua (12 s)', rec.execs === 3 && rec.crono === '12 s', JSON.stringify(rec));
  await click(page.locator('[data-series-table=e1] .ws-time-button').first());
  await page.evaluate(() => { state.workoutDrafts = {}; state.workoutRest = null; save(); closeDialog('workoutDayDialog'); openStudentWorkoutProgress(); });
  await page.waitForTimeout(300);
  // 6) histórico por tipo
  const hist = await page.evaluate(() => [...document.querySelectorAll('#workoutHistoryDialog .ws-series-report')].slice(0, 3).map(s => ({tipo: s.dataset.seriesKind, h: s.querySelector('h5').textContent,
    resumo: s.querySelector('.ws-series-summary')?.textContent || '', cab: [...s.querySelectorAll('th')].map(n => n.textContent), linhas: [...s.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent))})));
  const [pr, su, ag] = hist;
  conferir('P6 só tempo: Série | Tempo realizado, sem carga, com prescrição e total (30 + 32 = 62 s; a série não feita fica fora)', pr?.tipo === 'tempo' && igual(pr.cab, ['Série', 'Tempo realizado']) && igual(pr.linhas, [['1', '30 s'], ['2', '32 s']]) && pr.resumo === 'Prescrito: 3 séries × 30 s · Realizado: 2 séries · Tempo total realizado: 62 s', JSON.stringify(pr));
  conferir('P7 tempo com carga: Série | Tempo realizado | Carga, carga de cada série e total 80 s', su?.tipo === 'tempo' && igual(su.cab, ['Série', 'Tempo realizado', 'Carga']) && igual(su.linhas, [['1', '25 s', '7 kg'], ['2', '25 s', '7 kg'], ['3', '30 s', '7 kg']]) && /Tempo total realizado: 80 s/.test(su.resumo) && /carga /.test(su.resumo), JSON.stringify(su));
  conferir('P8 convencional: Série | Repetições | Carga, sem resumo de tempo', ag?.tipo === 'repeticoes' && igual(ag.cab, ['Série', 'Repetições', 'Carga']) && igual(ag.linhas[0], ['1', '12', '12 kg']) && ag.resumo === '', JSON.stringify(ag));
  const texto = await page.locator('#workoutHistoryDialog').innerText();
  conferir('P9 nomes: "Duração dos treinos", "Duração do treino" e "Evolução por exercício"; nenhum "Tempo registrado", "Repetições / tempo" ou "Não informada" no exercício por tempo', /Duração dos treinos/.test(texto) && /Duração do treino: 8m 0\ds/.test(texto) && /Evolução por exercício/.test(texto) && !/Tempo registrado|Repetições \/ tempo|Cargas por exercício/.test(texto) && !/30 s\s+Não informada/.test(texto), JSON.stringify({dt: /Duração dos treinos/.test(texto), d8: (texto.match(/Duração do treino[^\n]{0,20}/g) || []).slice(0, 3), ev: /Evolução por exercício/.test(texto), velhos: texto.match(/Tempo registrado|Repetições \/ tempo|Cargas por exercício|30 s\s+Não informada/g)}));
  // 7) evolução: segundos e kg separados, datas em ordem, sem duplicar
  const evo = await page.evaluate(() => { const m = workoutProgressModel('s1', {start: '2026-12-01', end: '2026-12-31'});
    const g = n => m.groups.filter(x => x.name === n).map(x => ({pts: x.points.map(p => p.date.slice(5) + '=' + p.value), tempo: x.points.every(p => p.seriesTime)}));
    return {prancha: g('Prancha Isométrica'), sust: g('Sustentação com anilha').concat(g('Sustentação com anilha · tempo')), agach: g('Agachamento'), duracao: m.duration.map(d => d.date.slice(5))}; });
  conferir('P10 evolução em segundos (soma das séries feitas): Prancha 75 → 84 → 62 s', igual(evo.prancha, [{pts: ['12-01=75', '12-08=84', '12-15=62'], tempo: true}]), JSON.stringify(evo.prancha));
  conferir('P11 tempo com carga: um gráfico em kg e outro em segundos, separados', evo.sust.length === 2 && evo.sust.some(x => x.tempo && igual(x.pts, ['12-01=42', '12-08=71', '12-15=80'])) && evo.sust.some(x => !x.tempo && igual(x.pts, ['12-01=5', '12-08=7', '12-15=7'])), JSON.stringify(evo.sust));
  conferir('P12 evolução em kg do convencional: 10 → 10 → 12 kg, em ordem e sem duplicar', igual(evo.agach, [{pts: ['12-01=10', '12-08=10', '12-15=12'], tempo: false}]), JSON.stringify(evo.agach));
  // 7b) gráficos: todo rótulo do eixo cabe no desenho (com 3 dígitos o rótulo "177,68" saía pela esquerda); cartão do resumo nomeia o tempo
  const eixo = await page.evaluate(() => { const s = document.querySelector('#workoutHistoryDialog select'), out = [];
    for (const o of [...s.options]) { s.value = o.value; s.dispatchEvent(new Event('change', {bubbles: true}));
      for (const svg of document.querySelectorAll('#workoutHistoryDialog svg.workout-progress-chart')) for (const t of svg.querySelectorAll('text[text-anchor=end]')) { const b = t.getBBox(); if (b.x < 0) out.push(o.text.split(' · ')[0] + ': "' + t.textContent + '" começa em ' + Math.round(b.x)); } }
    s.value = s.options[0].value; s.dispatchEvent(new Event('change', {bubbles: true}));
    // a função real do gráfico com somas acima de 100 s (134 → 173 → 144 s), como num aluno que evolui na prancha
    const d = document.createElement('div'); d.style.width = '320px'; d.innerHTML = workoutProgressChartSvg([{date: '2026-12-01', value: 134}, {date: '2026-12-08', value: 173}, {date: '2026-12-15', value: 144}], 'Prancha', 's'); document.body.append(d);
    for (const t of d.querySelectorAll('text[text-anchor=end]')) { const b = t.getBBox(); if (b.x < 0) out.push('134/173/144 s: "' + t.textContent + '" começa em ' + Math.round(b.x)); }
    const rotulos = [...d.querySelectorAll('text[text-anchor=end]')].map(t => t.textContent); d.remove();
    if (!rotulos.includes('178') || !rotulos.includes('154') || !rotulos.includes('129')) out.push('rótulos do eixo: ' + rotulos.join(', '));
    const prancha = [...document.querySelectorAll('#workoutHistoryDialog .workout-progress-session .workout-progress-table-scroll tbody tr')].filter(tr => /Prancha/.test(tr.children[0].textContent)).map(tr => tr.children[2].dataset.label);
    const agach = [...document.querySelectorAll('#workoutHistoryDialog .workout-progress-session .workout-progress-table-scroll tbody tr')].filter(tr => /Agachamento/.test(tr.children[0].textContent)).map(tr => tr.children[2].dataset.label);
    return {out, prancha: [...new Set(prancha)], agach: [...new Set(agach)]}; });
  conferir('P17 gráficos de evolução: nenhum rótulo do eixo cortado (segundos acima de 100 inclusive)', eixo.out.length === 0, eixo.out.join(' | '));
  conferir('P18 cartão do resumo no celular: tempo como "Tempo (última série)", convencional como "Repetições"', igual(eixo.prancha, ['Tempo (última série)']) && igual(eixo.agach, ['Repetições']), JSON.stringify(eixo));
  // 8) registro antigo (anterior ao 1.12.388): sem segundos não inventa tempo; agregado antigo continua como era
  const antigo = await page.evaluate(() => { const r = {id: 'velho', studentId: 's1', planId: 'p1', planName: 'Ficha de teste', dayId: 'd1', dayName: 'Treino A', date: '2026-11-20', exercises: [
      {exerciseId: 'e1', name: 'Prancha Isométrica', sets: '3', reps: '30 s', load: '', unit: 'seconds', performedSets: [{round: 1, done: true, unit: 'seconds', reps: 0, load: ''}, {round: 2, done: true, unit: 'seconds', seconds: 27, reps: 27, load: ''}]},
      {exerciseId: 'e3', name: 'Agachamento', sets: '3', reps: '10', load: '40'}]};
    const html = workoutProgressSessionHtml(r), d = document.createElement('div'); d.innerHTML = html;
    const s = d.querySelector('.ws-series-report'); return {linhas: [...s.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent)), resumo: s.querySelector('.ws-series-summary')?.textContent, secoes: d.querySelectorAll('.ws-series-report').length}; });
  conferir('P13 registro antigo: série sem segundos fica "—" e não entra na soma (27 s); exercício sem séries detalhadas segue sem tabela', igual(antigo.linhas, [['1', '—'], ['2', '27 s']]) && /Realizado: 1 série · Tempo total realizado: 27 s/.test(antigo.resumo) && antigo.secoes === 1, JSON.stringify(antigo));
  // 9) treino do aluno no app (sincronizado) aparece no histórico do professor com os segundos
  const online = await page.evaluate(() => { const rec = {id: 'p1~d1', startedAt: Date.parse('2026-12-16T13:00:00Z'), finishedAt: Date.parse('2026-12-16T13:20:00Z'), incomplete: false, workoutName: 'Treino A',
      exerciseRecords: [{exerciseId: 'e1', name: 'Prancha Isométrica', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], done: [true, true, true], seriesSeconds: [22, 25, 28]}]};
    const e = APOnlineWorkoutProgress.convert('s1', APStudentProgressModel.normalize(rec)); const d = document.createElement('div'); d.innerHTML = workoutProgressSessionHtml({...e, planName: 'Ficha de teste', dayName: 'Treino A'});
    const s = d.querySelector('.ws-series-report'); return s ? {cab: [...s.querySelectorAll('th')].map(n => n.textContent), linhas: [...s.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent)), resumo: s.querySelector('.ws-series-summary')?.textContent} : null; });
  conferir('P14 treino do aluno sincronizado: 22, 25, 28 s (meta 30 s) e total 75 s no histórico do professor', online && igual(online.cab, ['Série', 'Tempo realizado']) && igual(online.linhas, [['1', '22 s'], ['2', '25 s'], ['3', '28 s']]) && /Tempo total realizado: 75 s/.test(online?.resumo), JSON.stringify(online));
  // 10) larguras
  const largos = [];
  for (const w of LARGURAS) { await page.setViewportSize({width: w, height: 844}); await page.waitForTimeout(80); for (const x of await medirTabelas(page, '#workoutHistoryDialog .ws-series-report table, #workoutHistoryDialog .workout-progress-session table')) largos.push(w + ' px: ' + x); }
  conferir('P15 histórico do professor em 320, 360, 375, 390, 412 e 430 px: nenhuma palavra do cabeçalho quebrada e nenhuma tabela mais larga que a tela', largos.length === 0, largos.join(' | '));
  await page.setViewportSize({width: 390, height: 844});
  conferir('P16 sem erro de JavaScript no professor', erros.length === 0, erros.join(' | '));
  return page;
}

// ---------- ALUNO ----------
async function aluno(browser, files) {
  const {page, erros} = await abrir(browser, files, 'index.html', '2026-12-01T13:00:00Z');
  const setup = () => page.evaluate(() => { const R = (n, reps, load, rest) => Array.from({length: n}, () => ({reps, load, rest}));
    const day = {id: 'd1', name: 'Treino A', exercises: [{id: 'e1', name: 'Prancha Isométrica', muscles: 'Abdômen', rows: R(3, '30 s', null, 30)}, {id: 'e2', name: 'Sustentação com anilha', muscles: 'Ombros', rows: R(3, '20 s', 5, 30)}, {id: 'e3', name: 'Agachamento', muscles: 'Pernas', rows: R(3, '12', 8, 60)}]};
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'test', area: {enabled: true, studentId: 's1', profile: {name: 'Aluno Teste'}, plans: [{id: 'p1', name: 'Ficha de teste', days: [day]}]}};
    exActiveId = 'p1~d1'; exIndex = 0; exView = 'detail'; exTab = 'video'; if (!exGetSession()) exNewSession(exActiveId); document.body.dataset.view = 'exercise'; renderExerciseApp(); });
  const tabela = () => page.locator('#exSingleLoadTable');
  const ver = i => page.evaluate(i => { exIndex = i; renderExerciseDetail(false); }, i);
  await setup();
  const z = await page.evaluate(() => ({crono: [...document.querySelectorAll('#exSingleLoadTable .ap-stopwatch')].map(b => b.textContent.trim().replace(/\s*(Iniciar|Parar|Feito)$/, '')), real: [...document.querySelectorAll('#exSingleLoadTable output')].map(o => o.textContent.trim()), ultimo: [...document.querySelectorAll('#exSingleLoadTable .ap-prior')].map(n => n.textContent.trim()), duracao: document.getElementById('exElapsedDetail')?.textContent}));
  conferir('A1 antes de iniciar: "0 s", Realizado "0", Último treino "—" e "Duração do treino" no lugar de "Tempo"', z.crono.every(c => /^0 s/.test(c)) && igual(z.real, ['0', '0', '0']) && igual(z.ultimo, ['—', '—', '—']) && /^Duração do treino: /.test(z.duracao || ''), JSON.stringify(z));
  const sess = [['2026-12-01', [22, 25, 28], [20, 22, 24], [5, 5, 5], [8, 8, 10]], ['2026-12-08', [26, 28, 30], [22, 24, 25], [5, 5, 7], [10, 10, 10]], ['2026-12-15', [30, 32, 33], [25, 25, 30], [7, 7, 7], [12, 12, 12]]];
  for (const [dia, s1, s2, c2, c3] of sess) {
    await page.clock.setSystemTime(new Date(dia + 'T13:00:00Z')); await setup();
    for (const [idx, secs, cargas] of [[0, s1, null], [1, s2, c2]]) { await ver(idx);
      for (let i = 0; i < 3; i++) { if (cargas) await page.evaluate(({idx, i, c}) => saveExerciseLoad(idx, i, String(c)), {idx, i, c: cargas[i]});
        await click(tabela().locator('.ap-stopwatch').nth(i)); await page.clock.fastForward(secs[i] * 1000); await click(tabela().locator('.ap-stopwatch').nth(i));
        if (dia === '2026-12-01' && idx === 1 && i === 0) { const d = await page.evaluate(() => exGetSession().restUntil - Date.now()); conferir('A2 parar o cronômetro inicia o descanso de 30 s (tempo com carga)', d > 29500 && d <= 30000, String(d)); }
        await page.clock.fastForward(31000); } }
    await ver(2); for (let i = 0; i < 3; i++) { await page.evaluate(({i, c}) => saveExerciseLoad(2, i, String(c)), {i, c: c3[i]}); await click(tabela().locator('.ex-check').nth(i)); await page.clock.fastForward(61000); }
    await page.evaluate(() => { APStudentFinish.open(); const s = document.getElementById('exFinishIntensity'); s.value = [...s.options].find(o => o.value).value; s.dispatchEvent(new Event('change', {bubbles: true})); APStudentFinish.confirm(); });
    await page.waitForTimeout(200);
  }
  const hist = await page.evaluate(() => exStore().history.map(h => h.exerciseRecords.map(r => r.seriesSeconds || null)));
  conferir('A3 três treinos salvos com os segundos de cada série (sem inventar segundos no convencional)', hist.length === 3 && igual(hist[0], [[30, 32, 33], [25, 25, 30], null]), JSON.stringify(hist[0]));
  // Último treino: realizado da sessão anterior (meta 30 s / 20 s)
  await page.clock.setSystemTime(new Date('2026-12-17T13:00:00Z')); await setup();
  const ult = []; for (const i of [0, 1]) { await ver(i); ult.push(await tabela().locator('.ap-prior').allTextContents()); }
  conferir('A4 Último treino do aluno mostra o realizado (30, 32, 33 s / 25, 25, 30 s), não a meta', igual(ult, [['30 s', '32 s', '33 s'], ['25 s', '25 s', '30 s']]), JSON.stringify(ult));
  // Sessão registrada pelo professor (presencial) chega ao aluno: Último treino usa os segundos feitos, não a meta
  const prof = await page.evaluate(() => { const t = {id: 'x9', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-16', exercises: [{exerciseId: 'e1', name: 'Prancha Isométrica', prescribed: {sets: '3', reps: '30 s'}, performedSets: [22, 25, 28].map((n, i) => ({round: i + 1, unit: 'seconds', seconds: n, reps: n, done: true, load: ''}))}], totalExercises: 1};
    return window.APTeacherEvolutionModel ? APTeacherEvolutionModel.fromTeacher(t) : null; });
  conferir('A5 treino do professor convertido para o aluno: targets são os segundos feitos (22, 25, 28), não "30 s"', prof && igual(prof.exerciseRecords[0].targets, ['22', '25', '28']) && igual(prof.exerciseRecords[0].units, ['seconds', 'seconds', 'seconds']), JSON.stringify(prof?.exerciseRecords?.[0]));
  // Persistência: recarregar com o cronômetro andando
  await ver(0); await click(tabela().locator('.ap-stopwatch').first()); await page.clock.fastForward(8000);
  await page.reload({waitUntil: 'domcontentloaded'}); await setup();
  conferir('A6 depois de recarregar, o cronômetro em andamento continua (8 s) e o histórico continua com 3 treinos', (await tabela().locator('.ap-stopwatch').first().textContent()).startsWith('8 s') && await page.evaluate(() => exStore().history.length) === 3);
  await click(tabela().locator('.ap-stopwatch').first());
  // Evolução
  await page.evaluate(() => route('history')); await page.waitForTimeout(400);
  const ev = await page.evaluate(() => document.body.innerText);
  conferir('A7 evolução em segundos do aluno: 75 → 84 → 95 s (+20 s)', /Tempo inicial\s*75 s/.test(ev) && /Tempo atual\s*95 s/.test(ev) && /\+20 s/.test(ev), ev.slice(ev.indexOf('Evolução do tempo'), ev.indexOf('Evolução do tempo') + 300));
  conferir('A8 evolução em kg: Sustentação 5 → 7 kg; Agachamento média 8,7 → 12 kg', /Média inicial\s*5 kg\s*Média atual\s*7 kg/.test(ev) && /Média inicial\s*8,7 kg\s*Média atual\s*12 kg/.test(ev), '');
  conferir('A9 "Duração dos treinos" no lugar de "Tempo registrado"', /Duração dos treinos/.test(ev) && !/Tempo registrado/.test(ev));
  // Larguras da tela do treino (cronômetro aprovado não pode quebrar) e da faixa "Duração do treino"
  await page.evaluate(() => { document.body.dataset.view = 'exercise'; exIndex = 0; renderExerciseDetail(false); });
  const largos = [];
  for (const w of LARGURAS) { await page.setViewportSize({width: w, height: 844}); await page.waitForTimeout(80);
    const r = await page.evaluate(() => { const t = document.querySelector('#exSingleLoadTable'), s = document.querySelector('.ex-progress-strip'), d = document.getElementById('exElapsedDetail');
      const lh = parseFloat(getComputedStyle(d).lineHeight) || parseFloat(getComputedStyle(d).fontSize) * 1.3;
      return {tabela: t.scrollWidth <= t.clientWidth + 1, faixa: s.scrollWidth <= s.clientWidth + 1, linhas: Math.round(d.getBoundingClientRect().height / lh)}; });
    if (!r.tabela || !r.faixa || r.linhas > 1) largos.push(w + ' px: ' + JSON.stringify(r)); }
  conferir('A10 tela do treino do aluno em 320–430 px: tabela e "Duração do treino" cabem (uma linha)', largos.length === 0, largos.join(' | '));
  conferir('A11 sem erro de JavaScript no aluno', erros.length === 0, erros.join(' | '));
  return page;
}

async function roteiro(browser, files) {
  const passo = async (nome, f) => { let t; try { const p = await Promise.race([f(), new Promise((_, rej) => { t = setTimeout(() => rej(Error('tempo esgotado (300 s)')), 300000); })]); await p?.close?.(); } catch (e) { conferir(nome + ': roteiro completo', false, e.message.split('\n')[0]); } finally { clearTimeout(t); } };
  await passo('professor', () => professor(browser, files)); await passo('aluno', () => aluno(browser, files));
}
if (require.main === module) (async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9', '--host-resolver-rules=MAP * ~NOTFOUND'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version); await roteiro(browser, pacote.files);
    if (!process.argv.includes('--sem-controle')) {
      let soma = G.referencia(); for (const pr of G.ORDEM) soma = G.PASSOS[pr](soma); soma = G.guardar(soma);
      const reais = falhas; mudo = true; falhas = 0; await roteiro(browser, soma.files); const ctl = falhas; mudo = false; falhas = reais;
      // Os nomes (não só a quantidade) de cada verificação que reprova no controle (ordem do Tiago de 18/12, item 12).
      console.log('Controle (soma dos cinco PRs + guardas, sem o refinamento): reprovou ' + ctl + ' verificações:'); for (const n of nomesControle) console.log('   - ' + n);
      conferir('controle: sem o refinamento (soma dos cinco PRs + guardas) o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
    }
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

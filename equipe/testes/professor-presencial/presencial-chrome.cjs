'use strict';
// Teste do PROTÓTIPO do modo presencial do professor (tools/professor-presencial), no Chromium, com dados FICTÍCIOS.
// Confere: só alunos presenciais; sem montagem da ficha (botões escondidos e funções bloqueadas); o treino roda inteiro
// (iniciar, carga, série, finalizar, carga anterior); NADA é gravado no aparelho; nenhum acesso à rede; nenhuma ficha de aluno
// montada para publicação nem alarme do Android na volta ao app.
// Controle: a página da referência SEM o modo presencial tem de reprovar nos itens que o modo presencial muda.
// Uso (da raiz): node equipe/testes/professor-presencial/presencial-chrome.cjs
const http = require('node:http');
const {chromium} = require('playwright');
const {montar} = require('../../../tools/professor-presencial/montar.cjs');

const DB = 'agendaPersonalTL_v1';
const exercicio = (id, name, load) => ({id, name, sets: '2', reps: '12', load, rest: '60s'});
const DADOS = {
  students: [
    {id: 's0', name: 'Ana Fictícia', studentType: 'presencial'},
    {id: 's1', name: 'Bruno Fictício', studentType: 'presencial'},
    {id: 's2', name: 'Caio Fictício', studentType: 'presencial'},
    {id: 's3', name: 'Dora Online', studentType: 'online'}
  ],
  lessons: [], payments: [], history: [], workoutDrafts: {},
  workoutExecutions: [],
  workoutPlans: [
    {id: 'p1', studentId: 's0', name: 'Ficha A', organization: 'week', visibility: 'always', startDate: '2026-11-01',
      days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: [exercicio('e0', 'Supino reto com barra', '20'), exercicio('e1', 'Face Pull', '15')]}]},
    {id: 'p2', studentId: 's1', name: 'Ficha B', organization: 'week', visibility: 'always', startDate: '2026-11-01',
      days: [{id: 'd2', name: 'Treino B', weekday: 2, exercises: [exercicio('e2', 'Agachamento livre', '40')]}]},
    {id: 'p3', studentId: 's3', name: 'Ficha online', organization: 'week', visibility: 'always', startDate: '2026-11-01',
      days: [{id: 'd3', name: 'Treino C', weekday: 3, exercises: [exercicio('e3', 'Remada curvada', '30')]}]}
  ]
};
const INICIAL = JSON.stringify(DADOS);

// Controles que montam ou mudam a ficha (precisam estar invisíveis no modo presencial).
const EDICAO = ['[onclick^="openWorkoutStudentOptions"]', '[onclick^="openWorkoutDayEditor"]', '[onclick^="openWorkoutDayMenuEditor"]',
  '[onclick^="openWorkoutPlanEditor"]', '[onclick^="toggleWorkoutExerciseOrdering"]', '[onclick="openWorkoutExerciseEditor()"]',
  '.exercise-edit', '[onclick^="openWorkoutTechniquesForExercise"]', '[onclick^="chooseWorkoutPdfImportForStudent"]'];

async function rodar(navegador, html, nome, comConta = false) {
  const resultados = [];
  const ok = (cond, texto) => resultados.push({ok: !!cond, texto});
  const servidor = http.createServer((q, s) => {
    s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    s.end(q.url.startsWith('/p.html') ? html : '<!doctype html><title>dados</title>');
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port;
  const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'});
  const fora = [];
  ctx.on('request', q => { const u = q.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u)) fora.push(u.slice(0, 120)); });
  await ctx.route(u => !String(u).startsWith(base), r => r.abort());
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message.slice(0, 200)));
  pg.on('dialog', d => d.accept());

  // Os dados ficam no aparelho ANTES de abrir a página (como a agenda já baixada).
  await pg.goto(base + '/dados');
  await pg.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [DB, INICIAL]);
  // No controle, uma conta de professor falsa (como no APK) liga a publicação das fichas: prova que o contador funciona.
  if (comConta) await pg.addInitScript(() => { window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}}; });
  await pg.addInitScript(() => {
    window.__makeArea = 0;
    document.addEventListener('DOMContentLoaded', () => {
      const m = window.APStudentModel; if (!m || !m.makeArea) return;
      // O modelo é congelado: troca-se o objeto inteiro (como fazem os outros embrulhos), por dentro de todos eles.
      const f = m.makeArea; window.APStudentModel = Object.freeze({...m, makeArea: function () { window.__makeArea++; return f.apply(this, arguments); }});
    });
  });
  await pg.goto(base + '/p.html', {waitUntil: 'load', timeout: 120000});
  await pg.waitForTimeout(1500);

  // 1. Lista: só presenciais.
  const lista = await pg.evaluate(() => { const v = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    return [...document.querySelectorAll('#workoutStudentList .workout-student-choice')].filter(v).map(b => b.querySelector('strong')?.textContent.trim()); });
  ok(lista.length === 3 && lista.includes('Ana Fictícia') && lista.includes('Caio Fictício') && !lista.includes('Dora Online'),
    'lista só com os 3 alunos presenciais (' + lista.join(', ') + ')');
  const navegacao = await pg.evaluate(() => { const v = s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    return {nav: v('.bottom-navigation'), novo: v('#screen-workouts [onclick="openNewStudent()"]'), tipo: v('#workoutTypeFilter')}; });
  ok(!navegacao.nav && !navegacao.novo && !navegacao.tipo, 'sem barra de navegação, sem "Adicionar aluno" e sem filtro de tipo');

  // 2. Ficha do aluno e treino do dia: sem montagem da ficha, com o que serve ao treino.
  await pg.evaluate(() => { openWorkoutStudent('s0'); selectWorkoutPlan('p1'); });
  await pg.waitForTimeout(400);
  const ficha = await pg.evaluate(sel => { const v = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    return {edicao: sel.filter(s => [...document.querySelectorAll('#workoutStudentDialog ' + s)].some(v)),
      abrir: [...document.querySelectorAll('#workoutStudentDialog [onclick^="openWorkoutDay("]')].some(v),
      evolucao: [...document.querySelectorAll('#workoutStudentDialog [onclick^="openWorkoutHistory"]')].some(v),
      ocultar: [...document.querySelectorAll('#workoutStudentDialog button')].some(b => v(b) && /^Ocultar do aluno$/.test(b.textContent.trim()))}; }, EDICAO);
  ok(!ficha.edicao.length && !ficha.ocultar, 'ficha do aluno sem botões de montar a ficha' + (ficha.edicao.length ? ' (visíveis: ' + ficha.edicao.join(' ') + ')' : ''));
  ok(ficha.abrir && ficha.evolucao, 'ficha do aluno com "Abrir treino" e "Evolução"');
  await pg.evaluate(() => openWorkoutDay('d1'));
  await pg.waitForTimeout(400);
  const dia = await pg.evaluate(sel => { const v = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    return {edicao: sel.filter(s => [...document.querySelectorAll('#workoutDayDialog ' + s)].some(v)),
      iniciar: v(document.querySelector('#workoutDayDialog [onclick="startWorkoutSession()"]')),
      dupla: v(document.querySelector('#workoutDayDialog .ap-dupla-toggle'))}; }, EDICAO);
  ok(!dia.edicao.length, 'treino do dia sem reordenar, + exercício, editar e técnica' + (dia.edicao.length ? ' (visíveis: ' + dia.edicao.join(' ') + ')' : ''));
  ok(dia.iniciar && dia.dupla, 'treino do dia com "Iniciar treino presencial" e "Dupla"');

  // 3. Funções de montagem bloqueadas mesmo se chamadas por outro caminho.
  const bloqueio = await pg.evaluate(() => {
    const tenta = f => { try { return f(); } catch (e) { return 'erro'; } };
    const r = [tenta(() => openWorkoutExerciseEditor('e0')), tenta(() => openWorkoutDayEditor('d1')), tenta(() => toggleWorkoutExerciseOrdering()), tenta(() => openWorkoutPlanEditor())];
    const aberto = ['workoutExerciseDialog', 'workoutPlanDialog', 'workoutDayEditorDialog'].some(id => document.getElementById(id)?.classList.contains('open'));
    return {r, aberto, contagem: window.__AP_PRESENCIAL?.bloqueados || 0};
  });
  ok(bloqueio.r.every(x => x === false) && !bloqueio.aberto && bloqueio.contagem === 4, 'editar exercício, editar treino, reordenar e criar ficha recusados');

  // 4. Treino completo: iniciar, carga e série, marcar o exercício, finalizar.
  await pg.evaluate(() => startWorkoutSession());
  await pg.waitForTimeout(400);
  await pg.fill('[aria-label="Carga em Supino reto com barra, série 1, em kg"]', '22,5');
  await pg.fill('[aria-label="Repetições feitas em Supino reto com barra, série 1"]', '10');
  await pg.check('[aria-label="Concluir série 1 de Supino reto com barra"]');
  await pg.waitForTimeout(300);
  await pg.evaluate(() => { const c = document.querySelector('[aria-label="Concluído: Supino reto com barra"]'); if (c && !c.checked) c.click(); });
  await pg.waitForTimeout(300);
  await pg.evaluate(() => openWorkoutExecution());
  await pg.waitForTimeout(300);
  await pg.evaluate(() => document.getElementById('workoutExecutionForm').requestSubmit());
  await pg.waitForTimeout(800);
  const finalizado = await pg.evaluate(() => ({execucoes: state.workoutExecutions.length, texto: JSON.stringify(state.workoutExecutions[0] || {})}));
  ok(finalizado.execucoes === 1 && finalizado.texto.includes('22'), 'treino finalizado registrado na memória da aba (carga 22,5)');
  await pg.evaluate(() => openWorkoutDay('d1'));
  await pg.waitForTimeout(400);
  const anterior = await pg.evaluate(() => document.querySelector('#workoutDayContent [data-series-exercise="e0"] [data-series-previous="1"]')?.getAttribute('aria-label') || '');
  ok(/^10 repetições no último treino/.test(anterior), 'o que foi feito aparece em "Último treino" ao reabrir (' + (anterior || 'vazio') + ')');

  // 5. Volta ao app: nenhuma ficha montada para publicação e nenhum alarme do Android.
  const volta = await pg.evaluate(() => new Promise(resolve => {
    window.__makeArea = 0;
    const def = (h, s) => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => h}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => s}); };
    def(true, 'hidden'); document.dispatchEvent(new Event('visibilitychange'));
    def(false, 'visible'); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus'));
    setTimeout(() => resolve({makeArea: window.__makeArea, alarmes: typeof syncNativeAlarms === 'function' ? syncNativeAlarms() : 'sem'}), 1500);
  }));
  ok(volta.makeArea === 0 && volta.alarmes === 'web', 'volta ao app sem montar fichas para publicação e sem alarmes do Android (fichas montadas: ' + volta.makeArea + ')');

  // 6. Nada gravado: o localStorage real continua byte a byte igual, e recarregar volta ao estado inicial.
  await pg.goto(base + '/dados');
  const real = await pg.evaluate(() => ({chaves: Object.keys(localStorage), dado: localStorage.getItem('agendaPersonalTL_v1')}));
  ok(real.dado === INICIAL && real.chaves.length === 1, 'aparelho sem nenhuma gravação (dados iguais aos iniciais, nenhuma chave nova)'
    + (real.chaves.length !== 1 ? ' (chaves: ' + real.chaves.join(', ') + ')' : ''));
  await pg.goto(base + '/p.html', {waitUntil: 'load', timeout: 120000});
  await pg.waitForTimeout(1200);
  ok(await pg.evaluate(() => state.workoutExecutions.length === 0), 'ao recarregar, o treino feito no protótipo some');

  // 7. Rede: nada fora da página.
  ok(fora.length === 0, 'nenhum acesso à rede fora da página' + (fora.length ? ' (' + [...new Set(fora)].slice(0, 3).join(' ') + ')' : ''));
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ' (' + erros.slice(0, 2).join(' | ') + ')' : ''));

  await ctx.close(); servidor.close();
  return {nome, resultados};
}

(async () => {
  const {html, referencia, versao} = montar();
  const navegador = await chromium.launch();
  const prototipo = await rodar(navegador, html, 'protótipo presencial (' + versao + ')');
  const controle = await rodar(navegador, referencia, 'controle: referência sem o modo presencial, com conta de professor falsa', true);
  await navegador.close();
  for (const r of [prototipo, controle]) {
    console.log('\n' + r.nome);
    for (const x of r.resultados) console.log((x.ok ? '  ok    ' : '  FALHA ') + x.texto);
  }
  const aprov = prototipo.resultados.filter(x => x.ok).length, total = prototipo.resultados.length;
  // O controle tem de reprovar no que o modo presencial muda: lista, navegação, ficha, treino do dia, bloqueio e gravação.
  const devemReprovar = [0, 1, 2, 4, 6, 9, 10, 11];
  const controleOk = devemReprovar.every(i => controle.resultados[i] && !controle.resultados[i].ok);
  console.log(`\nProtótipo: ${aprov}/${total}. Controle reprovado nos ${devemReprovar.length} itens esperados: ${controleOk ? 'sim' : 'NÃO'}.`);
  process.exit(aprov === total && controleOk ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });

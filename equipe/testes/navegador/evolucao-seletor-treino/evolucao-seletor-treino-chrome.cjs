'use strict';
// Teste no Chromium da correção "evolucao-seletor-treino" (Treino 1/2/3 e, abaixo, os dias dele). Página real do aluno, dados fictícios, sem rede.
// Uso: node equipe/testes/navegador/evolucao-seletor-treino/evolucao-seletor-treino-chrome.cjs [--telas <pasta>]
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), telas = args.includes('--telas') ? args[args.indexOf('--telas') + 1] : null;
const M = L.lerJson(path.join(root, 'equipe/canonico/manifesto.json'));
const passo = M.pacotes.find(p => p.arquivo === 'AgendaPersonal-Evolucao-Separa-Troca-Para-Revisar.agenda.json');
M.referencia = {arquivo: passo.arquivo, sha256: passo.sha256, versao_efetiva: passo.versao, sequencia_efetiva: passo.sequencia}; // base fixa: o passo #354
const body = L.aplicarCorrecao(L.referenciaEfetiva(M), L.lerJson(path.join(root, 'AgendaPersonal-Evolucao-Seletor-Treino-Para-Revisar.agenda.json'))).files['index.html'];
let total = 0, falhas = 0;
const conferir = (nome, obtido, esperado) => {
  total++; const ok = JSON.stringify(obtido) === JSON.stringify(esperado); if (!ok) falhas++;
  console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok ? '' : '\n  obtido   ' + JSON.stringify(obtido) + '\n  esperado ' + JSON.stringify(esperado)));
};
(async () => {
  const br = await chromium.launch({args: ['--no-sandbox']});
  const page = await br.newPage({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: telas ? 2 : 1, timezoneId: 'America/Cuiaba', locale: 'pt-BR'}), erros = [];
  page.on('pageerror', e => erros.push(e.message));
  await page.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({contentType: 'text/html', body}) : r.abort());
  await page.clock.install({time: new Date('2026-12-22T12:00:00Z')});
  await page.goto('http://localhost/', {waitUntil: 'domcontentloaded', timeout: 90000}); await page.clock.runFor(1500);
  // fichas: [id, nome, [[dia da semana, nome do dia]]]; feitos: [ficha, índice do dia, data, com foto do treino?]
  let n = 0;
  const montar = (fichas, feitos = [], ativas = fichas.map(f => f[0])) => page.evaluate(({fichas, feitos, ativas, uid}) => {
    const todas = fichas.map(([id, name, dias]) => ({id, name, days: dias.map(([weekday, nome], i) => ({id: 'd' + i, name: nome, weekday, exercises: [{id: id + 'e' + i, name: 'Exercício ' + id + i, muscles: '', rows: [1, 2, 3].map(() => ({reps: '10', load: 20, rest: 60}))}]}))}));
    const ctx = plans => { window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: uid, area: {enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício'}, plans}}; };
    ctx(todas); const fotos = workoutsForProfile();
    const st = exStore(); st.history = feitos.map(([f, i, dia, foto]) => { const w = fotos.find(x => x.id === f + '~d' + i), fim = Date.parse(dia + 'T11:00:00Z');
      return {id: w.id, ...(foto ? {workoutSnapshot: w} : {}), startedAt: fim - 3e6, finishedAt: fim, durationMs: 3e6, workoutName: w.name, exerciseRecords: [{exerciseId: f + 'e' + i, name: 'Exercício ' + f + i, sets: 3, reps: '10', targets: ['10', '10', '10'], loads: [20, 20, 20], done: [true, true, true]}]}; }).sort((a, b) => b.finishedAt - a.finishedAt);
    exSave(st); ctx(todas.filter(p => ativas.includes(p.id)));
    document.querySelectorAll('.screen').forEach(e => e.classList.remove('active')); route('history'); evTab = 'cargas'; renderHistory();
  }, {fichas, feitos, ativas, uid: 'uid' + ++n});
  const ler = () => page.evaluate(() => { const s = i => document.getElementById(i), op = x => x ? [...x.options].map(o => o.textContent) : null, a = s('apEvolutionPlan'), b = s('apEvolutionWorkout');
    return {treinos: op(a), treino: a?.selectedOptions[0]?.textContent, dias: op(b), dia: b?.selectedOptions[0]?.textContent, exercicio: document.querySelector('#historyContent .ev-ex-row strong')?.textContent}; });
  const treino = t => page.selectOption('#apEvolutionPlan', {label: t}), dia = t => page.selectOption('#apEvolutionWorkout', {label: t});
  const mapa = async () => { const r = {}; for (const t of (await ler()).treinos) { await treino(t); r[t] = (await ler()).dias.map(d => d.split('-')[0].split(' ·')[0]); } return r; };
  const foto = async nome => { if (telas) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };
  const S = [[1, 'Costas'], [2, 'Quadríceps'], [3, 'Peito'], [4, 'Posterior']];

  await montar([['f1', 'Ficha antiga', S], ['f2', 'Hipertrofia', S]], S.map((_, i) => ['f1', i, '2026-11-0' + (2 + i), true]), ['f2']);
  let r = await ler();
  conferir('ficha arquivada com treino feito é o Treino 1; a nova é o Treino 2', r.treinos, ['Treino 1', 'Treino 2']);
  conferir('abre na ficha atual, só com os dias dela', [r.treino, r.dias], ['Treino 2', ['Segunda-feira · Costas', 'Terça-feira · Quadríceps', 'Quarta-feira · Peito', 'Quinta-feira · Posterior']]);
  await foto('treino-2');
  await dia('Quinta-feira · Posterior'); conferir('escolher o dia mostra o exercício dele', (await ler()).exercicio, 'Exercício f23');
  await treino('Treino 1'); r = await ler();
  conferir('trocar de treino mantém a quinta-feira e mostra a ficha antiga', [r.treino, r.dia, r.exercicio, r.dias.length], ['Treino 1', 'Quinta-feira · Posterior', 'Exercício f13', 4]);
  await foto('treino-1');
  await page.evaluate(() => renderHistory()); conferir('a escolha fica ao redesenhar', (await ler()).treino, 'Treino 1');

  await montar([['f1', 'A', S], ['f2', 'B', S]], [], ['f2']);
  conferir('ficha arquivada sem nenhum treino feito não aparece', (await ler()).treinos, ['Treino 1']);
  await montar([['f1', 'A', S], ['f2', 'B', S]], [['f1', 0, '2026-11-02', false]], ['f2']);
  await treino('Treino 1'); conferir('treino registrado pelo professor em ficha arquivada: aparece pelo nome, sem o dia da semana', (await ler()).dias, ['Costas']);

  // Caso do print do Tiago (22/12): fichas copiadas inteiras ou dia a dia dão o mesmo resultado.
  const C = 'Treino copiado', a = [[1, 'Costas + Bíceps'], [2, 'Quadríceps'], [3, 'Peito'], [4, 'Posterior'], [5, 'Ombros']], b = [[2, 'Quadríceps'], [3, 'Peito'], [5, 'Ombros'], [4, 'Posterior']];
  const esperado = {'Treino 1': ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'], 'Treino 2': ['Segunda'], 'Treino 3': ['Terça', 'Quarta', 'Quinta', 'Sexta'], 'Treino 4': ['Segunda']};
  await montar([['a', C, a], ['x', 'Ficha X', [[1, 'DIA A']]], ['b', C, b], ['y', 'Ficha Y', [[1, 'PEITO']]]]);
  conferir('lista do print, fichas inteiras: 4 treinos', await mapa(), esperado);
  const dias = (p, l) => l.map((d, i) => [p + i, C, [d]]);
  await montar([...dias('a', a), ['x', 'Ficha X', [[1, 'DIA A']]], ...dias('b', b), ['y', 'Ficha Y', [[1, 'PEITO']]]]);
  conferir('lista do print, um dia copiado por vez: os mesmos 4 treinos', await mapa(), esperado);
  await foto('caso-do-print');
  await montar([...dias('a', a), ...dias('b', b)]);
  conferir('duas sequências copiadas dia a dia: a segunda começa quando o dia se repete', Object.values(await mapa()).map(x => x.length), [5, 4]);
  await montar([['a', 'Ficha A', [[1, 'Peito']]], ['b', 'Ficha B', [[2, 'Costas']]]]);
  conferir('fichas de um dia com nomes diferentes não se juntam', (await ler()).treinos, ['Treino 1', 'Treino 2']);
  await montar([]); conferir('aluno sem ficha: sem seletor de treino e sem erro', await page.evaluate(() => [!!document.getElementById('apEvolutionPlan'), document.getElementById('apEvolutionWorkout')?.disabled ?? 'ausente']), [false, true]);
  conferir('sem rolagem horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  conferir('sem erro de JavaScript', erros, []);
  await br.close(); console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})();

'use strict';
// Teste no Chromium da correção "evolucao-separa-troca": exercício trocado pelo Editar tem evolução própria, no professor e no aluno.
// Páginas reais (referência 1.12.395/501 + a correção da raiz), dados fictícios, sem rede, relógio simulado.
// Uso: node equipe/testes/navegador/evolucao-separa-troca/evolucao-separa-troca-chrome.cjs [--controle] [--telas <pasta>]
// Com --controle, roda na referência SEM a correção e exige que as verificações marcadas [defeito] reprovem, e só elas.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), controle = args.includes('--controle'), telas = args.includes('--telas') ? args[args.indexOf('--telas') + 1] : null;
const M = L.lerJson(path.join(root, 'equipe/canonico/manifesto.json'));
// Base fixa: o passo anterior a esta correção (ela já faz parte da referência atual).
const passo = M.pacotes.find(p => p.arquivo === 'AgendaPersonal-Professor-Volta-Sem-Repeticao-Para-Revisar.agenda.json');
M.referencia = {arquivo: passo.arquivo, sha256: passo.sha256, versao_efetiva: passo.versao, sequencia_efetiva: passo.sequencia};
const base = L.referenciaEfetiva(M);
const files = (controle ? base : L.aplicarCorrecao(base, L.lerJson(path.join(root, 'AgendaPersonal-Evolucao-Separa-Troca-Para-Revisar.agenda.json')))).files;
let total = 0; const falhas = [];
const conferir = (nome, obtido, esperado) => {
  total++; const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok ? '' : '\n         obtido   ' + JSON.stringify(obtido) + '\n         esperado ' + JSON.stringify(esperado)));
  if (!ok) falhas.push(nome);
};
async function abrir(browser, pagina) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: telas ? 2 : 1});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.route('**/*', r => r.request().url() === 'http://localhost/' + pagina ? r.fulfill({contentType: 'text/html', body: files[pagina]}) : r.abort());
  await page.clock.install({time: new Date('2026-12-22T12:00:00Z')});
  await page.goto('http://localhost/' + pagina, {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.clock.runFor(1500);
  return {ctx, page, erros};
}
const foto = async (page, nome) => { if (telas) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };

async function professor(browser) {
  const {ctx, page, erros} = await abrir(browser, 'professor.html');
  await page.evaluate(() => {
    state.students.push({id: 's1', name: 'Aluno Fictício', studentType: 'presencial', phone: '', location: '', notes: '', financeEnabled: false, startDate: '', photoDataUrl: '', workoutInactive: false, importedTrainingProfile: null, trainingDocuments: []});
    const ex = (id, name, load, extra = {}) => ({id, name, muscle: 'Glúteos', sets: '3', reps: '10', load, rest: '60', ...extra});
    state.workoutPlans = [{id: 'p1', studentId: 's1', name: 'Ficha 1', visibility: 'always', startDate: '2026-12-01', organization: 'week', createdAt: '2026-12-01T10:00:00Z', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: [ex('e1', 'Elevação pélvica', '100'), ex('e2', 'Agachamento', '40'),
      {id: 'c1', name: 'Bike', category: 'Cardio', muscle: 'Cardio', durationSeconds: 600, sets: '1', reps: '600 s', load: '', rest: ''}]}]}];
    const feito = (exerciseId, name, load) => ({exerciseId, name, sets: '3', reps: '10', load, performedSets: [1, 2, 3].map(round => ({round, reps: 10, load, done: true}))});
    const bike = {exerciseId: 'c1', name: 'Bike', sets: '1', reps: '720 s', load: '', performedSets: [{round: 1, unit: 'seconds', seconds: 720, reps: 720, goalSeconds: 600, load: '', done: true}]};
    window.__treino = (dia, exercises) => state.workoutExecutions.push({id: 't' + dia, studentId: 's1', planId: 'p1', planName: 'Ficha 1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-' + dia, recordedAt: '2026-12-' + dia + 'T11:00:00Z', finishedAt: '2026-12-' + dia + 'T11:00:00Z', durationSeconds: 3000, bodyWeight: null, effort: null, note: '', exercises, totalExercises: 3});
    window.__feito = feito; state.workoutExecutions = [];
    __treino('01', [feito('e1', 'Elevação pélvica', '80'), feito('e2', 'Agachamento', '40'), bike]);
    __treino('08', [feito('e1', 'elevacao  Pelvica', '100'), feito('e2', 'Agachamento', '45'), bike]);
    save(); showScreen('workouts'); openWorkoutStudent('s1'); selectWorkoutPlan('p1'); openWorkoutDay('d1');
  });
  // A troca de verdade: Editar → muda o exercício → Salvar.
  const troca = await page.evaluate(() => {
    openWorkoutExerciseEditor('e1');
    document.getElementById('workoutExerciseName').value = 'Chute na polia'; document.getElementById('workoutExerciseLoad').value = '15';
    document.getElementById('workoutExerciseForm').requestSubmit();
    return state.workoutPlans[0].days[0].exercises.map(e => [e.id, e.name]);
  });
  conferir('professor: a troca pelo Editar mantém o id da linha (é a causa do defeito)', troca, [['e1', 'Chute na polia'], ['e2', 'Agachamento'], ['c1', 'Bike']]);
  const grupos = () => page.evaluate(() => { closeDialog('workoutHistoryDialog'); openWorkoutHistory('d1', 'evolution'); return currentWorkoutProgressModel().groups.map(g => [g.name, g.points.map(p => p.value)]); });
  conferir('professor: antes do 1º treino novo, a elevação continua com 80 e 100 (acento, caixa e espaço não separam)', await grupos(), [['elevacao  Pelvica', [80, 100]], ['Agachamento', [40, 45]], ['Bike', [12, 12]]]);
  await page.evaluate(() => { __treino('15', [__feito('e1', 'Chute na polia', '15'), __feito('e2', 'Agachamento', '50')]); __treino('16', [__feito('e1', 'Chute na polia', '20')]); });
  conferir('[defeito] professor: chute 15 → 20 e elevação 80 → 100, separados', await grupos(), [['elevacao  Pelvica', [80, 100]], ['Chute na polia', [15, 20]], ['Agachamento', [40, 45, 50]], ['Bike', [12, 12]]]);
  await page.evaluate(() => document.querySelector('.workout-progress-comparisons')?.setAttribute('open', ''));
  const tabela = await page.evaluate(() => [...document.querySelectorAll('.workout-progress-comparisons tbody tr')].map(r => [r.cells[0].firstChild.textContent, r.cells[3].firstChild.textContent.trim()]));
  conferir('[defeito] professor: tabela mostra a variação de cada um', tabela.slice(0, 2), [['elevacao  Pelvica', '+20 kg'], ['Chute na polia', '+5 kg']]);
  const escolha = await page.evaluate(() => { const s = document.getElementById('workoutProgressExercise'), o = [...s.options].find(o => /^Chute/.test(o.textContent)); if (!o) return ''; s.value = o.value; setWorkoutProgressExercise(o.value); renderWorkoutHistory(); return document.getElementById('workoutProgressExercise').selectedOptions[0].textContent; });
  conferir('professor: escolher o chute no seletor fica valendo depois de redesenhar', /^Chute/.test(escolha) && true, true);
  await page.evaluate(() => document.querySelector('.workout-progress-exercises')?.scrollIntoView({block: 'start'})); await foto(page, 'professor-evolucao');
  // Voltou para a elevação: continua a linha antiga.
  await page.evaluate(() => __treino('17', [__feito('e1', 'Elevação Pélvica', '110')]));
  conferir('[defeito] professor: ao voltar para a elevação, ela continua de onde parou', (await grupos()).slice(0, 2), [['Elevação Pélvica', [80, 100, 110]], ['Chute na polia', [15, 20]]]);
  // Bike trocada por exercício de carga: o tempo da bike não se perde.
  await page.evaluate(() => __treino('18', [__feito('c1', 'Cadeira abdutora', '30')]));
  await page.evaluate(() => __treino('19', [__feito('c1', 'Cadeira adutora', '35')]));
  conferir('[defeito] professor: bike trocada mantém o tempo; abdutora e adutora não se misturam', (await grupos()).slice(-3), [['Bike', [12, 12]], ['Cadeira abdutora', [30]], ['Cadeira adutora', [35]]]);
  const pdf = await page.evaluate(() => String.fromCharCode(...createWorkoutProgressPdf(JSON.parse(JSON.stringify(currentWorkoutProgressModel()))).slice(0, 5)));
  conferir('professor: o PDF da evolução é gerado', pdf, '%PDF-');
  const outroMes = await page.evaluate(() => { setWorkoutProgressMonth('2026-11'); return currentWorkoutProgressModel().groups.length; });
  conferir('professor: mês sem treino fica vazio, sem erro', outroMes, 0);
  conferir('professor: sem erro de JavaScript', erros, []);
  await ctx.close();
}

async function aluno(browser) {
  const {ctx, page, erros} = await abrir(browser, 'index.html');
  const montar = historico => page.evaluate(historico => {
    const linhas = load => Array.from({length: 3}, () => ({reps: '10', load, rest: 60}));
    const dia = {id: 'd1', name: 'Treino A', exercises: [{id: 'e1', name: 'Chute na polia', muscles: 'Glúteos', rows: linhas(15)}, {id: 'e2', name: 'Agachamento', muscles: 'Quadríceps', rows: linhas(40)}]};
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', area: {enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício'}, plans: [{id: 'p1', name: 'Ficha 1', days: [dia]}]}};
    const rec = ([dia, exs]) => { const fim = Date.parse('2026-12-' + dia + 'T11:00:00Z'); return {id: 'p1~d1', startedAt: fim - 3000e3, finishedAt: fim, durationMs: 3000e3, incomplete: false, workoutName: 'Treino A', exerciseRecords: exs.map(([exerciseId, name, kg]) => ({...(exerciseId ? {exerciseId} : {}), name, sets: 3, reps: '10', targets: ['10', '10', '10'], loads: [kg, kg, kg], done: [true, true, true]}))}; };
    const st = exStore(); st.history = historico.map(rec).reverse(); exSave(st);
    document.querySelectorAll('.screen').forEach(e => e.classList.remove('active')); route('history'); evTab = 'cargas'; renderHistory();
    const lista = [...document.querySelectorAll('#historyContent .ev-ex-list')];
    window.APEvolucaoPrimeiraCarga?.apply();
    const linhasDe = l => l ? [...l.querySelectorAll('.ev-ex-row')].map(r => [r.querySelector('strong').textContent, ...[...r.querySelectorAll('.ev-ex-stat b')].map(b => b.textContent)]) : [];
    return {atuais: linhasDe(lista[0]), anteriores: linhasDe(lista[1])};
  }, historico);
  const antes = [['01', [['e1', 'Elevação pélvica', 80], ['e2', 'Agachamento', 40]]], ['08', [['e1', 'Elevacao Pelvica', 100], ['e2', 'Agachamento', 45]]]];
  const r1 = await montar(antes);
  conferir('[defeito] aluno: chute ainda sem registro e elevação em Exercícios anteriores', r1, {atuais: [['Chute na polia', '—', '—', '—'], ['Agachamento', '40 kg', '45 kg', '▲ +5 kg']], anteriores: [['Elevação pélvica', '80 kg', '100 kg', '▲ +20 kg']]});
  const r2 = await montar([...antes, ['15', [['e1', 'Chute na polia', 15], ['e2', 'Agachamento', 50]]], ['16', [['e1', 'Chute na Polia', 20]]]]);
  conferir('[defeito] aluno: chute 15 → 20 e elevação 80 → 100', r2, {atuais: [['Chute na polia', '15 kg', '20 kg', '▲ +5 kg'], ['Agachamento', '40 kg', '50 kg', '▲ +10 kg']], anteriores: [['Elevação pélvica', '80 kg', '100 kg', '▲ +20 kg']]});
  await foto(page, 'aluno-topo');
  await page.evaluate(() => document.querySelectorAll('#historyContent .ev-list-toolbar')[0]?.scrollIntoView({block: 'start'})); await foto(page, 'aluno-exercicios');
  const detalhe = await page.evaluate(() => { const b = [...document.querySelectorAll('#historyContent .ev-ex-row')].find(r => /Eleva/.test(r.textContent)); if (!b) return null; b.click(); return [document.querySelector('#evOpenDetail h3')?.textContent, document.querySelectorAll('#evOpenDetail .ev-detail-entry').length, document.querySelector('.ev-chart-select')?.selectedOptions[0].textContent]; });
  conferir('[defeito] aluno: tocar na elevação abre os 2 treinos dela', detalhe, ['Elevação pélvica', 2, 'Elevação pélvica · anterior']);
  const r3 = await montar([...antes, ['15', [['e1', 'Cadeira abdutora', 30]]], ['16', [['e1', 'Cadeira adutora', 35]]], ['17', [['e1', 'Elevação pélvica', 110]]]]);
  conferir('[defeito] aluno: duas trocas e a volta ficam em três linhas', r3.anteriores, [['Elevação pélvica', '80 kg', '110 kg', '▲ +30 kg'], ['Cadeira abdutora', '30 kg', '30 kg', '0 kg'], ['Cadeira adutora', '35 kg', '35 kg', '0 kg']]);
  // O que já era separado ou juntado continua: excluir + adicionar (outro id) e registro antigo sem id (pelo nome).
  const r4 = await montar([['01', [['x9', 'Elevação pélvica', 80]]], ['02', [['', 'Chute na polia', 10]]], ['08', [['x9', 'Elevação pélvica', 90]]], ['15', [['e1', 'Chute na polia', 15]]]]);
  conferir('aluno: excluir e adicionar, e registro antigo sem id, continuam como antes', r4, {atuais: [['Chute na polia', '10 kg', '15 kg', '▲ +5 kg'], ['Agachamento', '—', '—', '—']], anteriores: [['Elevação pélvica', '80 kg', '90 kg', '▲ +10 kg']]});
  // PR #331 (R4): o tempo do cardio renomeado não se perde. Antes ficava na linha renomeada; agora fica na linha do nome antigo.
  const bike = await page.evaluate(() => APEvolutionReport.report({id: 'p1~d1', exercises: [{id: 'c1', name: 'Bicicleta ergométrica', category: 'Força'}]}, [{id: 'p1~d1', startedAt: 1000, finishedAt: 601000, exerciseRecords: [{exerciseId: 'c1', name: 'Bike', category: 'Cardio', unit: 'seconds', sets: 1, targets: ['600'], loads: [null], done: [true], goalSeconds: 600, performedSeconds: 720}]}], {tab: 'cargas'}).items.map(i => [i.name, i.retired, i.entries.map(e => e.seconds)]));
  conferir('[defeito] aluno: cardio renomeado guarda os 720 s na linha do nome antigo', bike, [['Bicicleta ergométrica', false, []], ['Bike', true, [720]]]);
  conferir('aluno: sem rolagem horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  conferir('aluno: sem erro de JavaScript', erros, []);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  try { await professor(browser); await aluno(browser); } finally { await browser.close(); }
  if (controle) {
    const extra = falhas.filter(n => !n.startsWith('[defeito]')), ok = falhas.length > 0 && !extra.length;
    console.log((ok ? 'APROVADO' : 'REPROVADO') + ': controle sem a correção, ' + falhas.length + ' de ' + total + ' reprovam (fora do defeito: ' + extra.length + ')');
    process.exit(ok ? 0 : 1);
  }
  console.log(falhas.length ? 'REPROVADO: ' + falhas.length + ' de ' + total : 'APROVADO: ' + total + '/' + total);
  process.exit(falhas.length ? 1 : 0);
})();

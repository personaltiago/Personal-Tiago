'use strict';
// Matriz de validação dos tempos (ordem do Tiago de 18/12/2026, item 6): roda as funções REAIS do app (aluno: conversão do treino do
// professor e relatório da evolução; professor: conversão do treino online e histórico) sobre registros fictícios em todos os
// formatos conhecidos, no pacote 1.12.388 e, como comparação, na referência 1.12.382. Sem rede.
// Os itens que exigem o fluxo real dos botões (zeros, cronômetro, Feito, desfazer, larguras) estão em historico-tempo-chrome.cjs e
// em tools/series-tempo/teste.cjs; a tabela do relatório indica qual teste cobre cada item.
// Uso: node equipe/testes/navegador/historico-tempo-388/matriz-tempos.cjs [pacote]
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.388-Atualizacao-Consolidada-Para-Revisar.agenda.json');
let falhas = 0, pendencias = 0;
const conferir = (nome, ok, detalhe = '') => { console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok && !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 400))); if (!ok) falhas++; return ok; };
async function abrir(browser, html, pagina) {
  const page = await browser.newPage(); const erros = []; page.on('pageerror', e => erros.push(e.message));
  await page.route('**/*', r => r.request().url() === 'http://localhost/' + pagina ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.goto('http://localhost/' + pagina, {waitUntil: 'domcontentloaded'}); return {page, erros};
}
// ---- lado do aluno: fromTeacher (professor → aluno) e o relatório da evolução ----
const alunoCasos = () => {
  const R = APEvolutionReport.report, M = APTeacherEvolutionModel;
  const segs = (arr, extra = {}) => arr.map((n, i) => n === null ? {round: i + 1, unit: 'seconds', reps: 0, done: false, load: ''} : {round: i + 1, unit: 'seconds', seconds: n, reps: n, done: true, load: '', ...extra});
  const prof = (id, data, exs) => M.fromTeacher({id, planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: data, exercises: exs, totalExercises: exs.length});
  const plano = {id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}, {id: 'c1', name: 'Bike', category: 'Cardio'}, {id: 'k2', name: 'Sustentação'}, {id: 'g1', name: 'Agachamento'}]};
  const valor = (hist, nome, tab = 'cargas', w = plano) => { const it = R(w, hist, {tab}).items.find(i => i.name === nome); return it ? {timed: it.timed, valores: it.entries.map(e => e.seconds), cargas: it.entries.map(e => e.load), reps: it.entries.map(e => e.totalReps)} : null; };
  const app = (n, recs, extra = {}) => ({id: 'p1~d1', startedAt: n * 1000, finishedAt: n * 1000 + 600000, exerciseRecords: recs, ...extra});
  const out = {};
  // A, B, C, D, E (aluno, registros do próprio aplicativo)
  out.A_app = valor([app(1, [{exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], done: [true, true, true], seriesSeconds: [22, 25, 28]}])], 'Prancha');
  out.B_app = valor([app(1, [{exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], done: [true, true, false], seriesSeconds: [30, 32, null]}])], 'Prancha');
  out.C_app = valor([app(1, [{exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], done: [false, false, false]}])], 'Prancha');
  out.E_app = valor([app(1, [{exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], done: [true, true, true]}])], 'Prancha');
  out.E_app_digitos = valor([app(1, [{exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30', targets: ['30', '30', '30'], loads: [null, null, null], done: [true, true, true]}])], 'Prancha');
  // J: professor → aluno pela conversão real
  const tA = prof('t1', '2026-12-01', [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: segs([22, 25, 28])}]);
  const tB = prof('t2', '2026-12-02', [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: segs([30, 32, null])}]);
  const tD = prof('t3', '2026-12-03', [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '2', reps: '30 s'}, unit: 'seconds', performedSets: segs([30, 30])}]);
  const tE = prof('t4', '2026-12-04', [{exerciseId: 'k1', name: 'Prancha', sets: '3', reps: '30 s', unit: 'seconds'}]);         // registro antigo, sem séries detalhadas
  const tE2 = prof('t5', '2026-12-05', [{exerciseId: 'k1', name: 'Prancha', sets: '3', reps: '30 s', load: ''}]);              // mais antigo, sem unidade
  const tE3 = prof('t8', '2026-12-08', [{exerciseId: 'k1', name: 'Prancha', sets: '3', reps: '30', unit: 'seconds'}]);          // antigo, prescrição em dígitos, sem séries feitas
  const tF = prof('t6', '2026-12-06', [{exerciseId: 'k2', name: 'Sustentação', prescribed: {sets: '3', reps: '20 s', load: '8'}, unit: 'seconds', performedSets: segs([20, 22, 24], {load: '8'})}]);
  const tG = prof('t7', '2026-12-07', [{exerciseId: 'g1', name: 'Agachamento', prescribed: {sets: '3', reps: '12', load: '10'}, performedSets: [1, 2, 3].map(r => ({round: r, reps: 12, load: '10', done: true}))}]);
  out.conv = {A: tA?.exerciseRecords[0].targets, B: tB?.exerciseRecords[0].targets, D: tD?.exerciseRecords[0].targets, E: tE?.exerciseRecords[0], E2: tE2?.exerciseRecords[0]};
  out.A_prof = valor([tA], 'Prancha'); out.B_prof = valor([tB], 'Prancha'); out.D_prof = valor([tD], 'Prancha'); out.E_prof = valor([tE], 'Prancha'); out.E2_prof = valor([tE2], 'Prancha', 'repeticoes');
  out.E3_conv = tE3?.exerciseRecords[0]; out.E3_prof = valor([tE3], 'Prancha');
  out.F_prof_kg = valor([tF], 'Sustentação', 'cargas'); out.F_prof_s = valor([tF], 'Sustentação', 'repeticoes');
  out.G_prof = valor([tG], 'Agachamento', 'cargas'); out.G_prof_reps = valor([tG], 'Agachamento', 'repeticoes');
  // L: backup antigo restaurado: só prescrições e registros sem tempo feito (app "30 s", professor sem séries, professor sem unidade)
  out.L = valor([tE, tE2, app(9, [{exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], done: [true, true, true]}])], 'Prancha');
  out.L_vazio = valor([], 'Prancha');
  // M: série marcada e desfeita: o segundo valor ficou guardado, mas a série não está feita (não pode contar)
  out.M_app = valor([app(1, [{exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], done: [true, false, false], seriesSeconds: [30, 28, null]}])], 'Prancha');
  // H: cardio do aplicativo com tempo feito e só com a meta
  out.H_feito = valor([app(1, [{exerciseId: 'c1', name: 'Bike', category: 'Cardio', unit: 'seconds', sets: 1, targets: ['10 min'], loads: [null], done: [true], seconds: 720, performedSeconds: 720, goalSeconds: 600}])], 'Bike');
  out.H_meta = valor([app(1, [{exerciseId: 'c1', name: 'Bike', category: 'Cardio', unit: 'seconds', sets: 1, targets: ['600'], loads: [null], done: [true], seconds: 600, goalSeconds: 600}])], 'Bike');
  // I: prancha não é cardio
  out.I = {prancha: R(plano, [], {}).items.find(i => i.name === 'Prancha')?.timed, bike: R(plano, [], {}).items.find(i => i.name === 'Bike')?.timed};
  // N: mesmo nome, prescrições diferentes (ids diferentes): não se misturam
  const planoN = {id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}, {id: 'k9', name: 'Prancha'}]};
  const n1 = app(1, [{exerciseId: 'k1', name: 'Prancha', sets: 2, reps: '30 s', targets: ['30 s', '30 s'], loads: [null, null], done: [true, true], seriesSeconds: [31, 33]},
                    {exerciseId: 'k9', name: 'Prancha', sets: 2, reps: '12', targets: ['12', '12'], loads: [5, 5], done: [true, true]}]);
  const rN = R(planoN, [n1], {tab: 'cargas'}).items.filter(i => i.name === 'Prancha');
  out.N = rN.map(i => ({id: i.exerciseId, s: i.entries.map(e => e.seconds), kg: i.entries.map(e => e.load)}));
  // RISCO R1: registro de cardio do aplicativo (targets = META em dígitos, sem tempo feito) cujo exercício, com o mesmo id, deixou de ser cardio na ficha
  const planoR = {id: 'p1~d1', exercises: [{id: 'c1', name: 'Bike', category: 'Aquecimento'}]};
  out.R1 = valor([app(1, [{exerciseId: 'c1', name: 'Bike', category: 'Cardio', unit: 'seconds', sets: 1, targets: ['600'], loads: [null], done: [true], seconds: 600, goalSeconds: 600}])], 'Bike', 'cargas', planoR);
  out.R1_texto = valor([app(1, [{exerciseId: 'c1', name: 'Bike', category: 'Cardio', unit: 'seconds', sets: 1, targets: ['10 min'], loads: [null], done: [true], seconds: 600, goalSeconds: 600}])], 'Bike', 'cargas', planoR);
  return out;
};
// ---- lado do professor: treino do aluno (online) convertido e histórico ----
const profCasos = () => {
  state.students = [{id: 's1', name: 'Aluno Teste'}]; state.workoutPlans = [{id: 'p1', name: 'Ficha', studentId: 's1', days: [{id: 'd1', name: 'Treino A', exercises: [{id: 'k1', name: 'Prancha', sets: '3', reps: '30 s'}]}]}];
  const conv = rec => APOnlineWorkoutProgress.convert('s1', APStudentProgressModel.normalize({id: 'p1~d1', startedAt: 1765000000000, finishedAt: 1765000600000, workoutName: 'Treino A', incomplete: false, ...rec}));
  const ex = (o) => ({exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], ...o});
  const linhas = r => r?.exercises?.[0]?.performedSets?.map(x => x.unit === 'seconds' ? x.seconds + ' s' : String(x.reps)) || null;
  const html = r => { if (!r) return null; const d = document.createElement('div'); d.innerHTML = workoutProgressSessionHtml({...r, planName: 'Ficha', dayName: 'Treino A'}); return d.querySelector('.ws-series-summary')?.textContent || ''; };
  const K = conv({exerciseRecords: [ex({done: [true, true, true], seriesSeconds: [22, 25, 28]})]});
  const parcial = {incomplete: true, finishMode: 'partial'};                     // formato real de treino encerrado antes do fim
  const KB = conv({...parcial, exerciseRecords: [ex({done: [true, true, false], seriesSeconds: [30, 32, null]})]});
  const KM = conv({...parcial, exerciseRecords: [ex({done: [true, false, false], seriesSeconds: [30, 28, null]})]});
  const KE = conv({exerciseRecords: [ex({done: [true, true, true]})]});           // aluno antigo: Feito sem cronômetro, sem segundos
  const KC = conv({exerciseRecords: [ex({done: [false, false, false]})]});
  const KCp = conv({...parcial, exerciseRecords: [ex({done: [false, false, false]}), {exerciseId: 'k2', name: 'Supino', sets: 1, reps: '10', targets: ['10'], loads: [20], done: [true]}]});
  return {K: linhas(K), K_resumo: html(K), KB: linhas(KB), KB_resumo: html(KB), KE: linhas(KE), KE_resumo: html(KE), KM: linhas(KM), KM_resumo: html(KM), KC: KC, KCp: KCp && {linhas: linhas(KCp), resumo: html(KCp)}};
};
(async () => {
  const novo = JSON.parse(fs.readFileSync(pacoteArq, 'utf8')), ref = L.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(root, 'equipe/canonico/manifesto.json'), 'utf8')));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  const rodar = async p => { const a = await abrir(browser, p.files['index.html'], 'index.html'), pr = await abrir(browser, p.files['professor.html'], 'professor.html');
    const r = {aluno: await a.page.evaluate(alunoCasos), prof: await pr.page.evaluate(profCasos), erros: [...a.erros, ...pr.erros]}; await a.page.close(); await pr.page.close(); return r; };
  const n = await rodar(novo), r = await rodar(ref); await browser.close();
  const s = x => JSON.stringify(x), A = n.aluno, P = n.prof;
  console.log('Pacote ' + novo.version + ' (referência para comparação: ' + ref.version + ')');
  conferir('A aluno: 22+25+28 = 75 s (registro do app)', s(A.A_app?.valores) === '[75]', s(A.A_app));
  conferir('A professor→aluno: targets são os segundos feitos e a evolução soma 75 s', s(A.conv.A) === '["22","25","28"]' && s(A.A_prof?.valores) === '[75]', s({conv: A.conv.A, v: A.A_prof}));
  conferir('A aluno→professor: 22 s, 25 s, 28 s e "Tempo total realizado: 75 s"', s(P.K) === '["22 s","25 s","28 s"]' && /Tempo total realizado: 75 s/.test(P.K_resumo), s({l: P.K, r: P.K_resumo}));
  conferir('B aluno: 30+32, 3ª não feita = 62 s', s(A.B_app?.valores) === '[62]', s(A.B_app));
  conferir('B professor→aluno: só as feitas (30, 32) = 62 s', s(A.conv.B) === '["30","32"]' && s(A.B_prof?.valores) === '[62]', s({conv: A.conv.B, v: A.B_prof}));
  conferir('B aluno→professor: 30 s, 32 s, "Realizado: 2 séries", 62 s', s(P.KB) === '["30 s","32 s"]' && /Realizado: 2 séries · Tempo total realizado: 62 s/.test(P.KB_resumo), s({l: P.KB, r: P.KB_resumo}));
  conferir('C nenhuma série iniciada: aluno sem valor; aluno→professor não gera treino', s(A.C_app?.valores) === '[]' || s(A.C_app?.valores) === '[null]', s({aluno: A.C_app, prof: P.KC}));
  conferir('C aluno→professor: exercício sem série feita não vira registro', P.KC === null, s(P.KC));
  conferir('C aluno→professor (treino parcial): a prancha sem série feita não mostra tempo realizado', !!P.KCp && !/Tempo total realizado/.test(P.KCp.resumo || '') && !(P.KCp.linhas || []).some(x => /s$/.test(x)), s(P.KCp));
  conferir('D professor→aluno: 2 × 30 feitos = 60 s (execução, não meta)', s(A.conv.D) === '["30","30"]' && s(A.D_prof?.valores) === '[60]', s({conv: A.conv.D, v: A.D_prof}));
  conferir('E registro antigo do app sem segundos (meta "30 s"): não inventa 90 s', s(A.E_app?.valores) === '[null]', s(A.E_app));
  conferir('E registro antigo do professor sem séries detalhadas: não inventa 90 s', s(A.E_prof?.valores) === '[null]' && !/^\d+$/.test(A.conv.E?.targets?.[0] || ''), s({conv: A.conv.E, v: A.E_prof}));
  conferir('E registro antigo do app com meta só em dígitos e sem unidade: conta como repetições (como no 1.12.382), nunca como segundos', s(A.E_app_digitos?.valores) === '[null]', s(A.E_app_digitos));
  conferir('E registro mais antigo do professor (sem unidade): sem segundos', s(A.E2_prof?.valores) === '[null]', s(A.E2_prof));
  conferir('E aluno antigo (Feito sem cronômetro) no professor: nenhum tempo total inventado', !/Tempo total realizado: [1-9]/.test(P.KE_resumo || ''), s({l: P.KE, r: P.KE_resumo}));
  conferir('F tempo com carga: kg (8) e segundos (66) separados', s(A.F_prof_kg?.cargas) === '[8]' && s(A.F_prof_kg?.valores) === '[66]', s({kg: A.F_prof_kg, s: A.F_prof_s}));
  conferir('G convencional: repetições 36 e carga 10, sem segundos', s(A.G_prof?.cargas) === '[10]' && s(A.G_prof_reps?.reps) === '[36]' && s(A.G_prof?.valores) === '[null]', s({kg: A.G_prof, r: A.G_prof_reps}));
  conferir('H cardio: feito 12 min conta; só a meta fica sem valor', s(A.H_feito?.valores) === '[720]' && s(A.H_meta?.valores) === '[null]' && A.H_feito?.timed === true, s({f: A.H_feito, m: A.H_meta}));
  conferir('I prancha não é cardio; bike é', A.I.prancha === false && A.I.bike === true, s(A.I));
  conferir('J coberto por A, B, D e E (conversão real professor → aluno)', true);
  conferir('K coberto por A, B e E (conversão real aluno → professor)', true);
  conferir('L backup antigo restaurado (só prescrições, sem tempo feito): nenhum valor de tempo inventado', !!A.L && A.L.valores.every(v => v === null) && s(A.L_vazio?.valores) === '[]', s({l: A.L, vazio: A.L_vazio}));
  conferir('M série desfeita (aluno): só a série feita conta (30 s, não 58)', s(A.M_app?.valores) === '[30]', s(A.M_app));
  conferir('M série desfeita (aluno→professor): 1 linha de 30 s e total 30 s', s(P.KM) === '["30 s"]' && /Realizado: 1 série · Tempo total realizado: 30 s/.test(P.KM_resumo || ''), s({l: P.KM, r: P.KM_resumo}));
  conferir('N mesmo nome, prescrições diferentes: tempo em um, kg no outro, sem misturar', s(A.N) === s([{id: 'k1', s: [64], kg: [null]}, {id: 'k9', s: [null], kg: [5]}]), s(A.N));
  // Falhas conhecidas (PENDENTES de decisão do Tiago; não alteram o pacote): a meta pode ser lida como tempo feito em 2 formatos antigos.
  // Ficam registradas aqui de forma estrita: se o comportamento mudar, o teste avisa para virar verificação comum.
  const pendente = (nome, presente, detalhe) => { console.log((presente ? 'PENDENTE (falha conhecida) ' : 'AVISO (falha conhecida não ocorre mais: transformar em verificação) ') + nome + ' :: ' + detalhe); pendencias += presente ? 1 : 0; };
  pendente('R1: cardio do app com meta em dígitos ("600"), sem tempo feito, cujo exercício deixou de ser cardio na ficha, conta 600 s como feitos (1.12.382: sem valor)',
    s(A.R1?.valores) === '[600]', s({'1.12.388': A.R1, 'meta em texto': A.R1_texto, '1.12.382': r.aluno.R1}));
  pendente('R2: registro antigo do professor sem séries feitas, prescrição em dígitos ("30") + unidade segundos, conta 3 × 30 = 90 s como feitos (1.12.382: sem valor)',
    s(A.E3_prof?.valores) === '[90]', s({conversao: A.E3_conv?.targets, '1.12.388': A.E3_prof, '1.12.382': r.aluno.E3_prof}));
  console.log('INFO comparação 1.12.382: D → ' + s(r.aluno.D_prof) + ' · A_app → ' + s(r.aluno.A_app) + ' (antes do #327 a evolução não somava segundos fora do cardio)');
  conferir('sem erro de JavaScript', !n.erros.length, n.erros.join(' | '));
  console.log((falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO') + (pendencias ? ' · ' + pendencias + ' falha(s) conhecida(s) PENDENTE(S) de decisão (R1/R2; ver relatório)' : '')); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

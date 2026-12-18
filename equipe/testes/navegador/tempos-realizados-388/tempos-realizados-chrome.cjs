'use strict';
// Origem dos tempos realizados (PR #331, ordem do Tiago de 18/12/2026): a meta prescrita nunca conta como tempo feito sem evidência
// de execução. Roda no Chromium as funções e a tela REAIS da página do aluno (index.html): conversão do treino do professor
// (APTeacherEvolutionModel), evolução (APEvolutionReport.report), cache local dos registros do professor e a coluna Último treino.
// Confere também que a cópia do modelo usada pelo professor ao publicar (ap-servidor-firebase do professor.html) converte igual.
// Dados FICTÍCIOS; nenhuma rede.
// CONTROLE: o mesmo roteiro no pacote anterior à correção (gerado sem o passo tools/tempos-realizados-388, SHA-256 c3661e2f…)
// precisa reprovar, e precisa reproduzir os defeitos R1–R5 (cada um listado pelo nome).
// Uso: node equipe/testes/navegador/tempos-realizados-388/tempos-realizados-chrome.cjs [pacote] [--sem-controle]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const G = require(path.join(root, 'tools/gerar-388.cjs')), lib = require(path.join(root, 'equipe/canonico/lib.cjs'));
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, G.ARQUIVO);
const ANTES_SHA = 'c3661e2ff0a2c6c9dcd32c8b4922c9daa30bfd4ed1968d1fb90b619d5ffa8b67';
let falhas = 0, mudo = false, reprovadas = [];
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 400))); if (!ok) { falhas++; reprovadas.push(nome); } return ok; };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function abrir(browser, files, pagina) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  await page.route('**/*', r => r.request().url() === 'http://localhost/' + pagina ? r.fulfill({contentType: 'text/html', body: files[pagina]}) : r.abort());
  const erros = []; page.on('pageerror', e => erros.push(e.message.slice(0, 200))); page.on('dialog', d => d.accept().catch(() => {}));
  await page.clock.install({time: new Date('2026-12-17T13:00:00Z')});
  await page.goto('http://localhost/' + pagina, {waitUntil: 'domcontentloaded'});
  return {page, erros};
}

// Treinos fictícios do professor (formato de state.workoutExecutions) e do app do aluno.
const seg = (n, r, extra = {}) => ({round: r, unit: 'seconds', seconds: n, reps: n, done: true, load: '', ...extra});
const PROF = {
  antigo: {id: 't-antigo', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-10', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', sets: '3', reps: '30', unit: 'seconds'}]},
  feito: {id: 't-feito', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-11', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: [seg(22, 1), seg(25, 2), seg(28, 3)]}]},
  parcial: {id: 't-parcial', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-12', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: [seg(30, 1), seg(32, 2), {round: 3, unit: 'seconds', reps: 0, done: false, load: ''}]}]},
  pulada: {id: 't-pulada', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-13', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: [seg(30, 1), seg(32, 3)]}]},
  igualMeta: {id: 't-igual', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-14', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: [seg(30, 1), seg(30, 2), seg(30, 3)]}]},
  comCarga: {id: 't-carga', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-15', totalExercises: 2, exercises: [
    {exerciseId: 'k2', name: 'Sustentação', prescribed: {sets: '2', reps: '20 s', load: '8'}, unit: 'seconds', performedSets: [seg(20, 1, {load: '8'}), seg(24, 2, {load: '8'})]},
    {exerciseId: 'g1', name: 'Agachamento', prescribed: {sets: '3', reps: '12', load: '10'}, performedSets: [1, 2, 3].map(r => ({round: r, reps: 12, load: '10', done: true}))}]}
};

async function roteiro(browser, files) {
  const {page, erros} = await abrir(browser, files, 'index.html');
  const r = await page.evaluate(PROF => {
    const M = APTeacherEvolutionModel, R = APEvolutionReport.report, out = {};
    const conv = Object.fromEntries(Object.entries(PROF).map(([k, v]) => [k, M.fromTeacher(v)]));
    out.conv = Object.fromEntries(Object.entries(conv).map(([k, v]) => [k, v && v.exerciseRecords.map(e => ({id: e.exerciseId, targets: e.targets, rounds: e.rounds, measured: e.measured ?? null}))]));
    out.validos = Object.values(conv).every(M.valid);
    const valor = (w, hist, nome, tab = 'cargas') => { const it = R(w, hist, {tab}).items.find(i => i.name === nome); return it ? {timed: it.timed, s: it.entries.map(e => e.seconds), kg: it.entries.map(e => e.load), reps: it.entries.map(e => e.totalReps)} : null; };
    const plano = {id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}, {id: 'k2', name: 'Sustentação'}, {id: 'g1', name: 'Agachamento'}]};
    out.R2 = valor(plano, [conv.antigo], 'Prancha'); out.A = valor(plano, [conv.feito], 'Prancha'); out.B = valor(plano, [conv.parcial], 'Prancha');
    out.R7 = valor(plano, [conv.igualMeta], 'Prancha'); out.F = valor(plano, [conv.comCarga], 'Sustentação'); out.G = valor(plano, [conv.comCarga], 'Agachamento', 'repeticoes');
    // Cardio do app do aluno: meta 600 s; feito 720 s (performedSeconds) ou só a meta.
    const app = (exs, n = 1) => ({id: 'p1~d1', startedAt: n * 1000, finishedAt: n * 1000 + 600000, incomplete: false, exerciseRecords: exs});
    const bike = (alvo, feito) => ({exerciseId: 'c1', name: 'Bike', category: 'Cardio', unit: 'seconds', sets: 1, targets: [alvo], loads: [null], done: [true], seconds: 600, goalSeconds: 600, ...(feito ? {performedSeconds: feito} : {})});
    const ficha = c => ({id: 'p1~d1', exercises: [{id: 'c1', name: 'Bike', ...c}]});
    out.R1 = valor(ficha({category: 'Força'}), [app([bike('600', null)])], 'Bike');
    out.R1texto = valor(ficha({category: 'Força'}), [app([bike('10 min', null)])], 'Bike');
    out.soMeta = valor(ficha({category: 'Cardio'}), [app([bike('600', null)])], 'Bike');
    out.cardio = valor(ficha({category: 'Cardio'}), [app([bike('600', 720)])], 'Bike');
    out.R4 = valor(ficha({category: 'Força'}), [app([bike('600', 720)])], 'Bike');
    out.R5 = valor(ficha({category: 'Força'}), [app([bike('10 min', 720)])], 'Bike');
    out.carga = valor(ficha({category: 'Força', load: '20'}), [app([bike('600', 720)])], 'Bike');
    out.reps = valor(ficha({category: 'Força', reps: '12'}), [app([bike('600', 720)])], 'Bike');
    out.renomeado = (() => { const it = R({id: 'p1~d1', exercises: [{id: 'c1', name: 'Bicicleta ergométrica', category: 'Força'}]}, [app([bike('600', 720)])], {tab: 'cargas'}).items.find(i => i.exerciseId === 'c1'); return it ? it.entries.map(e => e.seconds) : null; })();
    out.removido = valor({id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}]}, [app([bike('600', 720)])], 'Bike');
    out.metaMudou = valor(ficha({category: 'Cardio', reps: '15 min'}), [app([bike('600', 720)])], 'Bike');
    // R9: mesmo nome, ids diferentes
    out.R9 = R({id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}, {id: 'k9', name: 'Prancha'}]}, [app([{exerciseId: 'k1', name: 'Prancha', sets: 2, reps: '30 s', targets: ['30 s', '30 s'], loads: [null, null], done: [true, true], seriesSeconds: [31, 33]},
      {exerciseId: 'k9', name: 'Prancha', sets: 2, reps: '12', targets: ['12', '12'], loads: [5, 5], done: [true, true]}])], {tab: 'cargas'}).items.filter(i => i.name === 'Prancha').map(i => ({id: i.exerciseId, s: i.entries.map(e => e.seconds), kg: i.entries.map(e => e.load)}));
    // R10: converter de novo dá exatamente o mesmo resultado
    out.R10 = Object.entries(PROF).every(([k, v]) => JSON.stringify(M.fromTeacher(JSON.parse(JSON.stringify(v)))) === JSON.stringify(conv[k]));
    return out;
  }, PROF);

  // Último treino na tela REAL do aluno: registros do professor no cache local (como chegam da conta) e registros do próprio app.
  const ultimo = async (caso, workouts, historico = []) => page.evaluate(({caso, workouts, historico}) => {
    const day = {id: 'd1', name: 'Treino A', exercises: [{id: 'k1', name: 'Prancha', muscles: 'Abdômen', rows: Array.from({length: 3}, () => ({reps: '30 s', load: null, rest: 30}))}]};
    const id = 'u-' + caso;                                                   // uma conta fictícia por caso (o cache é por conta)
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: id, area: {enabled: true, studentId: 's1', profile: {name: 'Aluno Teste'}, plans: [{id: 'p1', name: 'Ficha', days: [day]}]}};
    localStorage.setItem('agenda_teacher_evolution_v1_' + id, JSON.stringify({uid: id, revision: null, at: '', workouts}));
    const st = exStore(); st.history = historico; exSave(st);
    exActiveId = 'p1~d1'; exIndex = 0; exView = 'detail'; exTab = 'video'; if (!exGetSession()) exNewSession(exActiveId); document.body.dataset.view = 'exercise'; renderExerciseApp(); renderExerciseDetail(false);
    return {cache: window.APTeacherEvolution.records().length, ultimo: [...document.querySelectorAll('#exSingleLoadTable .ap-prior')].map(n => n.textContent.trim()),
      crono: [...document.querySelectorAll('#exSingleLoadTable .ap-stopwatch')].map(b => b.textContent.trim().replace(/\s*(Iniciar|Parar|Feito)$/, '')), real: [...document.querySelectorAll('#exSingleLoadTable output')].map(o => o.textContent.trim())};
  }, {caso, workouts, historico});
  const conv = async raw => page.evaluate(raw => APTeacherEvolutionModel.fromTeacher(raw), raw);
  const U = {};
  U.antigo = await ultimo('antigo', [await conv(PROF.antigo)]);
  U.feito = await ultimo('feito', [await conv(PROF.feito)]);
  U.parcial = await ultimo('parcial', [await conv(PROF.parcial)]);
  U.pulada = await ultimo('pulada', [await conv(PROF.pulada)]);
  U.igual = await ultimo('igual', [await conv(PROF.igualMeta)]);
  // cache antigo: registro do professor publicado sem a marca (como o 1.12.382 publicava): não inventa tempo
  const semMarca = await conv(PROF.feito); for (const e of semMarca.exerciseRecords) delete e.measured;
  U.cacheAntigo = await ultimo('cache-antigo', [semMarca]);
  // série desfeita no app do aluno (o tempo descartado ficou guardado, mas a série não está feita)
  U.desfeita = await ultimo('desfeita', [], [{id: 'p1~d1', startedAt: 5000, finishedAt: 605000, incomplete: true, finishMode: 'partial', exerciseRecords: [{exerciseId: 'k1', name: 'Prancha', sets: 3, reps: '30 s', targets: ['30 s', '30 s', '30 s'], loads: [null, null, null], done: [true, false, false], seriesSeconds: [30, 28, null]}]}]);
  U.vazio = await ultimo('vazio', []);
  // evolução com o cache antigo (registro sem a marca): sem valor, não a meta nem um número inventado
  const cacheEvo = await page.evaluate(w => { const it = APEvolutionReport.report({id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}]}, [w], {tab: 'cargas'}).items.find(i => i.name === 'Prancha'); return it.entries.map(e => e.seconds); }, semMarca);

  // A cópia do modelo que o professor usa ao publicar converte exatamente igual à da página do aluno.
  const {page: prof, erros: errosProf} = await abrir(browser, files, 'professor.html');
  const convProf = await prof.evaluate(PROF => Object.fromEntries(Object.entries(PROF).map(([k, v]) => [k, APTeacherEvolutionModel.fromTeacher(v)])), PROF);
  const convAluno = await page.evaluate(PROF => Object.fromEntries(Object.entries(PROF).map(([k, v]) => [k, APTeacherEvolutionModel.fromTeacher(v)])), PROF);

  const c = r.conv;
  conferir('R2 registro antigo do professor (prescrição "30" em segundos, sem séries feitas): sem a marca de feito e sem tempo na evolução (não 90 s)', c.antigo?.[0]?.measured === null && igual(r.R2?.s, [null]), JSON.stringify({conv: c.antigo, evo: r.R2}));
  conferir('R3 Último treino com registro antigo do professor: — / — / — (não 30 s)', U.antigo.cache === 1 && igual(U.antigo.ultimo, ['—', '—', '—']), JSON.stringify(U.antigo));
  conferir('R1 cardio do app só com a meta "600", exercício deixou de ser cardio: sem tempo feito (não 600 s)', !!r.R1 && igual(r.R1.s, [null]) && igual(r.R1texto?.s, [null]), JSON.stringify({d: r.R1, t: r.R1texto}));
  conferir('R4 cardio feito em 720 s (meta 600), exercício deixou de ser cardio: continua 720 s (não 600)', igual(r.R4?.s, [720]), JSON.stringify(r.R4));
  conferir('R5 cardio feito em 720 s com meta "10 min", exercício deixou de ser cardio: continua 720 s (não some)', igual(r.R5?.s, [720]), JSON.stringify(r.R5));
  conferir('R4 cardio feito: continua cardio (12 min), passou a ter carga ou repetições, foi renomeado, saiu da ficha ou teve a meta mudada: 720 s em todos', igual(r.cardio?.s, [720]) && r.cardio.timed === true && igual(r.carga?.s, [720]) && igual(r.reps?.s, [720]) && igual(r.renomeado, [720]) && igual(r.removido?.s, [720]) && igual(r.metaMudou?.s, [720]), JSON.stringify({c: r.cardio, k: r.carga, r: r.reps, n: r.renomeado, x: r.removido, m: r.metaMudou}));
  conferir('R4 tempo em segundos não vira kg nem repetições (exercício que deixou de ser cardio)', igual(r.R4?.kg, [null]) && igual(r.R4?.reps, [null]), JSON.stringify(r.R4));
  conferir('cardio só com a meta (goalSeconds, sem performedSeconds): sem valor', igual(r.soMeta?.s, [null]), JSON.stringify(r.soMeta));
  conferir('A séries feitas 22/25/28: marca measured, targets 22/25/28, evolução 75 s e Último treino 22 s / 25 s / 28 s', c.feito?.[0]?.measured === true && igual(c.feito?.[0]?.targets, ['22', '25', '28']) && igual(r.A?.s, [75]) && igual(U.feito.ultimo, ['22 s', '25 s', '28 s']), JSON.stringify({c: c.feito, e: r.A, u: U.feito}));
  conferir('R8 parcial 30/32 (3ª não feita): 62 s e Último treino 30 s / 32 s / —', c.parcial?.[0]?.measured === true && igual(c.parcial?.[0]?.targets, ['30', '32']) && igual(c.parcial?.[0]?.rounds, [1, 2]) && igual(r.B?.s, [62]) && igual(U.parcial.ultimo, ['30 s', '32 s', '—']), JSON.stringify({c: c.parcial, e: r.B, u: U.parcial}));
  conferir('R8 série do meio não registrada (feitas a 1ª e a 3ª): cada tempo na sua série (30 s / — / 32 s)', igual(c.pulada?.[0]?.rounds, [1, 3]) && c.pulada?.[0]?.measured === true && igual(c.pulada?.[0]?.targets, ['30', '32']) && igual(U.pulada.ultimo, ['30 s', '—', '32 s']), JSON.stringify({c: c.pulada, u: U.pulada}));
  conferir('R7 execução igual à meta (30/30/30 feitos): conta 90 s e Último treino 30 s / 30 s / 30 s', c.igualMeta?.[0]?.measured === true && igual(r.R7?.s, [90]) && igual(U.igual.ultimo, ['30 s', '30 s', '30 s']), JSON.stringify({c: c.igualMeta, e: r.R7, u: U.igual}));
  conferir('F tempo com carga: marca measured, 44 s e 8 kg separados; G convencional sem a marca (36 repetições)', c.comCarga?.[0]?.measured === true && igual(r.F?.s, [44]) && igual(r.F?.kg, [8]) && c.comCarga?.[1]?.measured === null && igual(r.G?.reps, [36]) && igual(r.G?.s, [null]), JSON.stringify({c: c.comCarga, f: r.F, g: r.G}));
  conferir('R6 cache antigo (registro do professor publicado sem a marca, indistinguível de prescrição): fica sem valor até a republicação (Último treino — / — / —); nenhuma meta vira tempo feito', U.cacheAntigo.cache === 1 && igual(U.cacheAntigo.ultimo, ['—', '—', '—']) && igual(cacheEvo, [null]), JSON.stringify({u: U.cacheAntigo, e: cacheEvo}));
  conferir('R6 registros no formato novo passam pela validação do cache (a página aceita e lê)', r.validos === true && U.feito.cache === 1, JSON.stringify({v: r.validos}));
  conferir('M série desfeita: o tempo descartado não aparece (30 s / — / —)', igual(U.desfeita.ultimo, ['30 s', '—', '—']), JSON.stringify(U.desfeita));
  conferir('zeros aprovados: sem registro, cronômetro "0 s", Realizado "0" e Último treino "—"', igual(U.vazio.ultimo, ['—', '—', '—']) && U.vazio.crono.every(x => /^0 s/.test(x)) && igual(U.vazio.real, ['0', '0', '0']), JSON.stringify(U.vazio));
  conferir('R9 mesmo nome, ids diferentes: tempo num, kg no outro, sem misturar', igual(r.R9, [{id: 'k1', s: [64], kg: [null]}, {id: 'k9', s: [null], kg: [5]}]), JSON.stringify(r.R9));
  conferir('R10 converter de novo dá o mesmo resultado (sem duplicar nem mudar)', r.R10 === true);
  conferir('a cópia do modelo do professor (publicação) converte igual à da página do aluno', igual(convProf, convAluno), '');
  conferir('sem erro de JavaScript (aluno e professor)', erros.length === 0 && errosProf.length === 0, erros.concat(errosProf).join(' | '));
  await page.close(); await prof.close();
}

// Professor atualizado e aluno ainda com a página antiga (referência 1.12.382): os registros no formato novo passam pela validação
// do cache da página antiga e ela mostra exatamente o que mostrava com o formato antigo (a marca é ignorada; nada muda nem quebra).
async function compatibilidade(browser, novos) {
  const ref = G.referencia(), {page, erros} = await abrir(browser, ref.files, 'index.html');
  const r = await page.evaluate(PROF => { const M = APTeacherEvolutionModel, out = {};
    for (const [k, v] of Object.entries(PROF)) { const novo = PROF.__novos[k]; if (!novo) continue; const velho = M.fromTeacher(v);
      const evo = w => APEvolutionReport.report({id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}, {id: 'k2', name: 'Sustentação'}, {id: 'g1', name: 'Agachamento'}]}, [w], {tab: 'cargas'}).items.map(i => i.entries.map(e => [e.seconds, e.load, e.totalReps]));
      out[k] = {valido: M.valid(novo), igual: JSON.stringify(evo(novo)) === JSON.stringify(evo(velho))}; }
    return out; }, {...PROF, __novos: novos});
  conferir('compatibilidade: a página do aluno 1.12.382 aceita os registros novos no cache e mostra o mesmo que antes', Object.keys(r).length === Object.keys(PROF).length && Object.values(r).every(x => x.valido && x.igual), JSON.stringify(r));
  conferir('compatibilidade: sem erro de JavaScript na página antiga', erros.length === 0, erros.join(' | '));
  await page.close();
}

// T7 (auditoria de 18/12): a evolução PUBLICADA vai compactada (sem rounds 1,2,3…, muscles vazio, bodyWeight null). Na página do
// aluno nova e na antiga (1.12.382), o registro compactado tem de passar na validação e mostrar exatamente o mesmo que o inteiro:
// evolução (segundos, kg, repetições) e Último treino, inclusive com série pulada (numeração 30 s / — / 32 s).
function compactadorDoPacote(files) {
  const h = files['professor.html'], b = lib.blocos(h).get('ap-servidor-firebase'), f = h.slice(b.inicio, b.fim), i = f.indexOf('function compactarEvolucao(');
  return i < 0 ? null : new Function(f.slice(i, f.indexOf('\n// Documentos da evolução', i)) + '\nreturn compactarEvolucao;')();
}
async function equivalencia(browser, files, rotulo, inteiros, compactos) {
  const {page, erros} = await abrir(browser, files, 'index.html');
  const r = await page.evaluate(({inteiros, compactos}) => {
    const M = APTeacherEvolutionModel, plano = {id: 'p1~d1', exercises: [{id: 'k1', name: 'Prancha'}, {id: 'k2', name: 'Sustentação'}, {id: 'g1', name: 'Agachamento'}]};
    const evo = w => ['cargas', 'repeticoes'].map(tab => APEvolutionReport.report(plano, [w], {tab}).items.map(i => [i.name, i.timed, i.entries.map(e => [e.seconds, e.load, e.totalReps])]));
    const ult = (caso, w) => { const day = {id: 'd1', name: 'Treino A', exercises: [{id: 'k1', name: 'Prancha', muscles: 'Abdômen', rows: Array.from({length: 3}, () => ({reps: '30 s', load: null, rest: 30}))}]}, id = 'eq-' + caso + '-' + Math.random().toString(36).slice(2);
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: id, area: {enabled: true, studentId: 's1', profile: {name: 'Aluno Teste'}, plans: [{id: 'p1', name: 'Ficha', days: [day]}]}};
      localStorage.setItem('agenda_teacher_evolution_v1_' + id, JSON.stringify({uid: id, revision: null, at: '', workouts: [w]}));
      const st = exStore(); st.history = []; exSave(st); exActiveId = 'p1~d1'; exIndex = 0; exView = 'detail'; exTab = 'video'; if (!exGetSession()) exNewSession(exActiveId);
      document.body.dataset.view = 'exercise'; renderExerciseApp(); renderExerciseDetail(false);
      return [window.APTeacherEvolution.records().length, [...document.querySelectorAll('#exSingleLoadTable .ap-prior')].map(n => n.textContent.trim())]; };
    const out = {};
    for (const k of Object.keys(inteiros)) { const a = inteiros[k], c = compactos[k]; if (!a) continue;
      out[k] = {valido: M.valid(c), menor: JSON.stringify(c).length <= JSON.stringify(a).length, evo: JSON.stringify(evo(a)) === JSON.stringify(evo(c)), ult: JSON.stringify(ult(k + 'a', a)) === JSON.stringify(ult(k + 'c', c)), ultC: ult(k + 'v', c)[1]}; }
    return out; }, {inteiros, compactos});
  const v = Object.values(r);
  conferir('T7 ' + rotulo + ': registro compactado passa na validação da página', v.length === Object.keys(inteiros).length && v.every(x => x.valido), JSON.stringify(r));
  conferir('T7 ' + rotulo + ': compactado mostra a mesma evolução (s, kg, repetições) que o inteiro', v.every(x => x.evo), JSON.stringify(r));
  conferir('T7 ' + rotulo + ': compactado mostra o mesmo Último treino que o inteiro', v.every(x => x.ult), JSON.stringify(r));
  conferir('T7 ' + rotulo + ': sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await page.close(); return r;
}
async function compactacao(browser, files, inteiros) {
  const compactar = compactadorDoPacote(files);
  if (!conferir('T7 compactação presente na publicação (ap-servidor-firebase)', !!compactar)) return;
  const compactos = Object.fromEntries(Object.entries(inteiros).map(([k, w]) => [k, compactar(JSON.parse(JSON.stringify(w)))]));
  conferir('T7 compacta só o previsto: rounds 1,2,3… some, série pulada mantém [1,3], muscles vazio e bodyWeight null somem, o resto igual',
    !('rounds' in compactos.feito.exerciseRecords[0]) && igual(compactos.pulada.exerciseRecords[0].rounds, [1, 3]) && !('muscles' in compactos.feito.exerciseRecords[0]) && !('bodyWeight' in compactos.feito) &&
    Object.entries(inteiros).every(([k, w]) => { const c = compactos[k], e = JSON.parse(JSON.stringify(w)); delete e.bodyWeight; for (const x of e.exerciseRecords) { if (x.muscles === '') delete x.muscles; if (x.rounds.every((r, i) => r === i + 1)) delete x.rounds; } return igual(c, e); }), JSON.stringify(compactos.pulada));
  const novo = await equivalencia(browser, files, 'página do aluno nova (1.12.388)', inteiros, compactos);
  conferir('T7 Último treino com o compactado (página nova): 22 s / 25 s / 28 s; parcial 30 s / 32 s / —; pulada 30 s / — / 32 s', igual(novo.feito?.ultC, ['22 s', '25 s', '28 s']) && igual(novo.parcial?.ultC, ['30 s', '32 s', '—']) && igual(novo.pulada?.ultC, ['30 s', '—', '32 s']), JSON.stringify(novo));
  await equivalencia(browser, G.referencia().files, 'página do aluno antiga (1.12.382)', inteiros, compactos);
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await roteiro(browser, pacote.files);
    { const p = await abrir(browser, pacote.files, 'index.html'); const novos = await p.page.evaluate(PROF => Object.fromEntries(Object.entries(PROF).map(([k, v]) => [k, APTeacherEvolutionModel.fromTeacher(v)])), PROF); await p.page.close(); await compatibilidade(browser, novos); await compactacao(browser, pacote.files, novos); }
    if (!process.argv.includes('--sem-controle')) {
      const antesJson = JSON.stringify(G.gerar(G.referencia(), G.ORDEM, {semTempos: true})), sha = crypto.createHash('sha256').update(antesJson).digest('hex');
      conferir('controle: o pacote anterior à correção foi refeito byte a byte (' + sha.slice(0, 12) + '…)', sha === ANTES_SHA, sha);
      const reais = falhas, nomes = reprovadas; mudo = true; falhas = 0; reprovadas = [];
      await roteiro(browser, JSON.parse(antesJson).files);
      const ctl = reprovadas; mudo = false; falhas = reais; reprovadas = nomes;
      console.log('Controle (pacote anterior, c3661e2f…): reprovou ' + ctl.length + ' verificações:'); for (const n of ctl) console.log('   - ' + n);
      conferir('controle: no pacote anterior o roteiro reprova', ctl.length > 0);
      for (const R of ['R1 ', 'R2 ', 'R3 ', 'R4 cardio feito em 720 s (meta 600)', 'R5 ']) conferir('controle: o defeito "' + R.trim() + '" é reproduzido no pacote anterior', ctl.some(n => n.startsWith(R)));
    }
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

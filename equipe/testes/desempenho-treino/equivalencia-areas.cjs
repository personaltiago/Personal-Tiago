'use strict';
// Prova de equivalência do protótipo B (catálogo montado uma vez por área de aluno): a área online de CADA aluno, o que vai para o
// celular dele, sai idêntica byte a byte com e sem B (correção aplicada no bloco e protótipo injetado), sobre a 1.12.390 pura e
// sobre a 1.12.390 com a correção do #341.
// O roteiro muda os dados entre um envio e outro (ajuste e remoção de item do catálogo, apelido novo, item do meu catálogo, nome
// trocado, aluno arquivado por mensalidade, treino inativo, perfil do professor, desfazer), para provar que nada fica guardado de um
// envio para o outro. Ramos cobertos: bi-set, técnica com séries próprias, cardio, vídeo próprio, vínculo pelo id e pelo nome, id
// inexistente, nome vazio, cobrança.
// Controles: (1) duas execuções sem B são idênticas; (2) B com os itens do catálogo CONGELADOS durante a montagem também é idêntico
// (prova que nenhuma função do caminho escreve num item compartilhado); (3) um B errado, que não descarta a memória no fim da
// montagem, PRECISA ser reprovado.
// Uso (da raiz): node equipe/testes/desempenho-treino/equivalencia-areas.cjs [pacote.agenda.json]
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../..');
const PACOTE = process.argv.find(a => a.endsWith('.agenda.json')) || 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const pura = JSON.parse(fs.readFileSync(path.resolve(RAIZ, PACOTE), 'utf8')).files['professor.html'];
const com341 = (m => m.aplicar(pura, m.montar(PACOTE)))(require('./correcao-a.cjs'));
// As páginas com a correção B APLICADA no bloco (como o UpdateAreaPatch faria), com e sem o #341.
const cb = require('./correcao-b.cjs');
const paginas = {'/p.html': pura, '/q.html': com341, '/pb.html': cb.aplicar(pura, cb.montar(PACOTE, pura)), '/qb.html': cb.aplicar(com341, cb.montar(PACOTE, com341))};
const B = fs.readFileSync(path.join(__dirname, 'prototipos/b-catalogo-por-area.js'), 'utf8');
const trocar = (texto, de, para) => { if (texto.split(de).length !== 2) throw Error('trecho do protótipo não encontrado: ' + de); return texto.replace(de, para); };
const CONGELADO = trocar(B, 'memoria.set(ex, pronto);',
  'if (Array.isArray(pronto.aliases)) Object.freeze(pronto.aliases); Object.freeze(pronto); memoria.set(ex, pronto);');
// Errado de propósito: a memória sobrevive de uma montagem para a outra (fica guardada na janela).
const SEM_DESCARTE = trocar(B, 'if (dono) { memoria = new Map(); chaves = new Map(); }',
  'if (dono) { memoria = window.__memoria || (window.__memoria = new Map()); chaves = window.__chaves || (window.__chaves = new Map()); }');
let falhas = 0;
const conferir = (nome, ok, d = '') => { console.log((ok ? 'OK    ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + d)); if (!ok) falhas++; };

async function roteiro(navegador, base, pagina, prototipo) {
  const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message + (process.env.PILHA ? ' @ ' + String(e.stack).split('\n').slice(1, 4).join(' <- ') : ''))); pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => {
    window.__areas = {}; window.__envios = 0;
    window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage(p) { window.__envios++; window.__areas[p.studentId] = JSON.stringify(p); }, refreshPreview() {},
      knownAreas: () => [], status: () => null, retry() {}};
    window.Android = {syncLessonAlarms: () => true, getTimerOverlayStatus: () => '{}', startLessonTimer: () => true, cancelLessonTimer: () => true, startWorkoutRest: () => true, cancelWorkoutRest: () => true};
  });
  await pg.clock.install({time: new Date('2026-12-07T09:00:00-04:00')});
  await pg.goto(base + pagina); await pg.clock.runFor(1500);
  await pg.evaluate(() => {
    const c = WORKOUT_STARTER_EXERCISES, pick = i => c[i % c.length];
    const cardio = c.find(e => /esteira|bicicleta|el[ií]ptico/i.test(e.name)) || pick(5);
    const ex = (k, extra) => ({id: 'x' + k, sets: '3', reps: '12', load: '20', rest: '60s', ...extra});
    const alias = i => (pick(i).aliases || [pick(i).name])[0];
    const dia = (id, nome, weekday, exercises, extra) => ({id, name: nome, weekday, exercises, ...extra});
    const ficha = (id, sid, dias, extra) => ({id, studentId: sid, name: 'Ficha ' + id, organization: 'week', visibility: 'always', startDate: '2026-11-01', days: dias, ...extra});
    const plans = [
      ficha('p0', 's0', [dia('d0', 'Treino A', 1, [ex(0, {name: pick(0).name}), ex(1, {name: pick(37).name, catalogId: pick(37).id}), ex(2, {name: '  ' + pick(74).name.toUpperCase() + '  '}),
        ex(3, {name: pick(111).name.normalize('NFD')}), ex(4, {name: 'Exercício inventado sem catálogo'}), ex(5, {name: pick(148).name, catalogId: 'id-que-nao-existe'}),
        ex(6, {name: alias(185)}), ex(7, {name: pick(222).name, notes: 'Orientação escrita pelo professor.'}), ex(8, {name: pick(259).name, catalogId: pick(296).id}), ex(9, {name: ''})])]),
      ficha('p1', 's1', [
        dia('d1', 'Treino A', 2, [ex(10, {name: pick(300).name}), ex(11, {name: pick(301).name}), ex(12, {name: pick(302).name, catalogId: pick(302).id})],
          {bisets: [{id: 'b1', exerciseIds: ['x10', 'x11'], rounds: 4, restSeconds: 90}]}),
        dia('d2', 'Treino B', 4, [ex(13, {name: pick(400).name, technique: {name: 'Drop-set', rows: [{sets: 1, reps: '10', load: '30'}, {sets: 2, reps: '8', load: '25', restSeconds: 45}]}}),
          ex(14, {name: pick(401).name, reps: '12-10-8', sets: '3'}), ex(15, {name: cardio.name, category: 'Cardio', reps: '600 s', sets: '1', load: '', rest: ''}),
          ex(16, {name: pick(402).name, video: 'https://www.youtube.com/watch?v=aaaaaaaaaaa'})])]),
      ficha('p2', 's2', [dia('d3', 'Único', 3, [ex(20, {name: pick(37).name, notes: 'Própria.'}), ex(21, {name: pick(296).name, catalogId: pick(259).id}), ex(22, {name: 'Supino Reto'}), ex(23, {name: 'supino   reto'}), ex(24, {name: 'Remada exclusiva fictícia'})])]),
      ficha('p3', 's3', Array.from({length: 10}, (_, d) => dia('d4-' + d, 'Treino ' + String.fromCharCode(65 + d), d % 7,
        Array.from({length: 7}, (_, j) => ex('4-' + d + '-' + j, {name: pick(d * 53 + j * 11).name, ...(j % 3 === 0 ? {catalogId: pick(d * 53 + j * 11).id} : {})}))))),
      ficha('p4', 's4', [dia('d5', 'A', 1, [ex(50, {name: pick(500).name})])]),
      ficha('p5', 's5', [dia('d6', 'A', 1, [ex(60, {name: pick(600).name})])]),
      ficha('p6', 's1', [dia('d7', 'Oculta', 5, [ex(70, {name: pick(700).name})])], {visibility: 'hidden'}),
      ficha('p7', 's2', [dia('d8', 'Arquivada', 6, [ex(80, {name: pick(10).name})])], {archived: true})];
    const aluno = (i, extra) => ({id: 's' + i, name: 'Aluno Fictício ' + i, studentType: i % 2 ? 'online' : 'presencial', ...(i % 2 ? {firebaseUid: 'uidTesteAluno' + i} : {}), financeEnabled: true, dueDate: '2026-12-10', monthlyFee: 150, ...extra});
    localStorage.setItem('agendaPersonalTL_v1', JSON.stringify({students: [aluno(0), aluno(1), aluno(2), aluno(3), aluno(4), aluno(5), aluno(6)], lessons: [], occurrenceStatus: {},
      payments: [{id: 'pg1', studentId: 's1', amount: 150, dueDate: '2026-11-10', paidAt: '2026-11-09T12:00:00.000Z'}], history: [], workoutExecutions: [], workoutDrafts: {},
      exerciseCatalog: [{id: 'mine-1', source: 'mine', name: 'Exercício inventado sem catálogo', notes: 'Do meu catálogo.', aliases: ['Inventado']}],
      exerciseCatalogOverrides: {}, trainerProfile: {name: 'Professor Fictício', subtitle: 'Personal', cref: '000000-G/MT'}, workoutPlans: plans}));
  });
  await pg.reload(); await pg.clock.runFor(1500);
  if (prototipo) await pg.addScriptTag({content: prototipo});
  // Uma foto: as áreas que o envio entregou (stage) e as montadas direto por makeArea sem ajudantes (outros chamadores do app).
  const foto = async () => { await pg.evaluate(() => { window.__areas = {}; window.__envios = 0; renderAll(); }); await pg.clock.runFor(800);
    return pg.evaluate(() => ({envio: JSON.stringify(window.__areas), envios: window.__envios,
      direta: JSON.stringify(state.students.map(s => { try { return APStudentModel.makeArea(state, s); } catch (e) { return 'erro: ' + e.message; } }))})); };
  const passos = {};
  passos.a_inicial = await foto();
  const mudar = async f => { await pg.evaluate(f); await pg.clock.runFor(800); return foto(); };
  passos.b_catalogo_ajustado = await mudar(() => { state.exerciseCatalogOverrides[WORKOUT_STARTER_EXERCISES[37].id] = {name: 'Nome ajustado pelo professor', notes: 'Orientação ajustada.'}; save(); });
  passos.c_apelido_novo = await mudar(() => { state.exerciseCatalogOverrides[WORKOUT_STARTER_EXERCISES[300].id] = {aliases: ['Supino Reto']}; save(); });
  // Item apagado do catálogo continua valendo para fichas antigas (comportamento do app); o vídeo novo do outro item muda a área.
  passos.d_item_removido_e_video = await mudar(() => { state.exerciseCatalogOverrides[WORKOUT_STARTER_EXERCISES[302].id] = {catalogRemoved: true};
    state.exerciseCatalogOverrides[WORKOUT_STARTER_EXERCISES[401].id] = {video: 'https://www.youtube.com/watch?v=bbbbbbbbbbb'}; save(); });
  passos.e_meu_catalogo = await mudar(() => { state.exerciseCatalog.push({id: 'mine-2', source: 'mine', name: 'Remada exclusiva fictícia', notes: 'Novo no meu catálogo.'}); save(); });
  passos.f_nome_trocado = await mudar(() => { state.workoutPlans[2].days[0].exercises[0].name = 'Agachamento búlgaro'; save(); });
  passos.g_arquivado_e_inativo = await mudar(() => { Object.assign(state.students[4], {archived: true, archiveReason: 'payment-overdue'}); state.students[5].workoutInactive = true; save(); });
  passos.h_perfil_professor = await mudar(() => { state.trainerProfile = {...state.trainerProfile, name: 'Outro Nome'}; save(); });
  passos.i_desfeito = await mudar(() => { delete state.exerciseCatalogOverrides[WORKOUT_STARTER_EXERCISES[37].id]; delete state.exerciseCatalogOverrides[WORKOUT_STARTER_EXERCISES[300].id]; save(); });
  // Mudança SEM save, no mesmo instante do desenho: a área montada em seguida já tem de refletir.
  passos.j_mesmo_instante = await mudar(() => { state.workoutPlans[0].days[0].exercises[4].catalogId = 'mine-1'; state.exerciseCatalog[0].notes = 'Mudou agora.'; });
  const ativo = await pg.evaluate(() => !!(window.workoutAppCatalogExercise.__apCatalogoPorArea && window.workoutCatalogSameName.__apCatalogoPorArea));
  await ctx.close();
  return {passos, erros, ativo};
}

(async () => {
  // O trecho da correção não grava, não agenda nada, não fala com a rede nem com o envio: só lembra resultados durante a montagem.
  const codigo = cb.prototipo();
  const proibidos = ['localStorage', 'sessionStorage', 'indexedDB', 'setItem', 'Android', 'alarm', 'Alarm', 'setTimeout', 'setInterval',
    'fetch', 'XMLHttpRequest', 'firebase', 'Firebase', 'APaccounts', 'stage', 'save(', 'commitWorkoutChange', 'renderAll', 'workoutRest', 'Timer'];
  const achados = proibidos.filter(x => codigo.includes(x));
  conferir('o trecho da correção não cita armazenamento, alarmes, cronômetros, rede nem o envio', !achados.length, achados.join(', '));
  const servidor = http.createServer((q, s) => { s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); s.end(paginas[q.url.split('?')[0]] || pura); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch();
  const comparar = (rotulo, x, y) => {
    for (const p of Object.keys(x.passos)) for (const c of ['envio', 'direta'])
      conferir(`${rotulo} · ${p} · ${c}`, x.passos[p][c] === y.passos[p][c], `${x.passos[p][c].length} vs ${y.passos[p][c].length} caracteres`);
    conferir(`${rotulo} · os mesmos erros de página que sem B`, JSON.stringify(x.erros) === JSON.stringify(y.erros), JSON.stringify(x.erros).slice(0, 200) + ' vs ' + JSON.stringify(y.erros).slice(0, 200));
  };
  for (const [nome, pagina, comB] of [['1.12.390', '/p.html', '/pb.html'], ['1.12.390 + #341', '/q.html', '/qb.html']]) {
    const sem = await roteiro(navegador, base, pagina, ''), sem2 = await roteiro(navegador, base, pagina, '');
    const aplicada = await roteiro(navegador, base, comB, ''), com = await roteiro(navegador, base, pagina, B), congelado = await roteiro(navegador, base, pagina, CONGELADO), errado = await roteiro(navegador, base, pagina, SEM_DESCARTE);
    const ruido = Object.keys(sem.passos).filter(p => sem.passos[p].envio !== sem2.passos[p].envio || sem.passos[p].direta !== sem2.passos[p].direta);
    conferir(`${nome} · roteiro estável: duas execuções sem B são idênticas`, !ruido.length, ruido.join(', '));
    if (sem.erros.length) console.log(`AVISO ${nome} · erros de página já existentes sem B (iguais nas duas execuções: ${JSON.stringify(sem.erros) === JSON.stringify(sem2.erros)}): ` + [...new Set(sem.erros)].join(' | '));
    const areas = JSON.parse(sem.passos.a_inicial.envio);
    conferir(`${nome} · o envio entregou as áreas dos 7 alunos, com exercícios`, Object.keys(areas).length === 7 && /"exercises":\[\{/.test(areas.s3 || ''), Object.keys(areas).join(','));
    const muda = ['b_catalogo_ajustado', 'c_apelido_novo', 'd_item_removido_e_video', 'e_meu_catalogo', 'f_nome_trocado', 'g_arquivado_e_inativo', 'h_perfil_professor', 'j_mesmo_instante']
      .filter(p => { const k = Object.keys(sem.passos), i = k.indexOf(p); return sem.passos[p].envio === sem.passos[k[i - 1]].envio; });
    conferir(`${nome} · cada passo muda de fato alguma área`, !muda.length, 'sem efeito: ' + muda.join(', '));
    conferir(`${nome} · B está ativo com a correção aplicada e com o protótipo, e ausente sem eles`, aplicada.ativo && com.ativo && !sem.ativo);
    comparar(nome + ' · correção B aplicada', sem, aplicada);
    comparar(nome + ' · protótipo B injetado', sem, com);
    comparar(nome + ' · B com itens congelados', sem, congelado);
    const pegos = Object.keys(sem.passos).filter(p => sem.passos[p].envio !== errado.passos[p].envio).length;
    conferir(`${nome} · CONTROLE: B sem descartar a memória é reprovado`, pegos > 0, 'nenhuma diferença detectada');
  }
  await navegador.close(); servidor.close();
  console.log(falhas ? `REPROVADO (${falhas})` : 'APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

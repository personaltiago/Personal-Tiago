'use strict';
// Prova de equivalência do protótipo A: a ficha, os cartões, as orientações e as buscas do catálogo ficam IDÊNTICOS com e sem ele,
// inclusive depois de mudanças nos dados (no mesmo instante e em tarefas separadas). Páginas reais do pacote, dados fictícios, sem rede.
// Inclui um CONTROLE: um protótipo errado (chave sem tirar acentos) precisa ser reprovado.
// Uso (da raiz): node equipe/testes/desempenho-treino/equivalencia-treino.cjs [pacote.agenda.json]
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../..');
const PACOTE = process.argv.find((a, i) => a.endsWith('.agenda.json') && process.argv[i - 1] !== '--pagina') || 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const html = JSON.parse(fs.readFileSync(path.resolve(RAIZ, PACOTE), 'utf8')).files['professor.html'];
// --correcao: o "depois" é a página com a correção por área aplicada (como o app faria), sem script injetado.
// --pagina <pacote.agenda.json>: o "depois" é o professor.html desse pacote (por exemplo, outra proposta), sem script injetado.
const PAGINA = (i => i > 0 ? process.argv[i + 1] : '')(process.argv.indexOf('--pagina'));
const CORRECAO = process.argv.includes('--correcao') || !!PAGINA;
const corrigida = PAGINA ? JSON.parse(fs.readFileSync(path.resolve(RAIZ, PAGINA), 'utf8')).files['professor.html']
  : CORRECAO ? (m => m.aplicar(html, m.montar(PACOTE)))(require('./correcao-a.cjs')) : '';
const A = fs.readFileSync(path.join(__dirname, 'prototipos/a-chave-de-busca.js'), 'utf8');
const ERRADO = "(function(){const o=window.workoutSearchKey,c=new Map();window.workoutSearchKey=function(v){const t=String(v||'');if(!c.has(t))c.set(t,t.toLocaleLowerCase('pt-BR').trim());return c.get(t)}})();";
let falhas = 0;
const conferir = (nome, ok, d = '') => { console.log((ok ? 'OK    ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + d)); if (!ok) falhas++; };

// Roteiro: cada passo muda os dados e captura o que o professor vê e o que as funções devolvem.
async function roteiro(navegador, base, prototipo, pagina = '/p.html') {
  const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => {
    // stage() recebe a área online de cada aluno (o que vai para o celular dele): guardamos a última de cada um para comparar.
    window.__areas = {};
    window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage(p) { window.__areas[p.studentId] = JSON.stringify(p); }, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
    window.Android = {syncLessonAlarms: () => true, getTimerOverlayStatus: () => '{}', startLessonTimer: () => true, cancelLessonTimer: () => true, startWorkoutRest: () => true, cancelWorkoutRest: () => true};
  });
  await pg.clock.install({time: new Date('2026-12-07T09:00:00-04:00')});
  await pg.goto(base + pagina); await pg.clock.runFor(1500);
  await pg.evaluate(() => {
    const c = WORKOUT_STARTER_EXERCISES, pick = i => c[i % c.length];
    const ex = (k, extra) => ({id: 'e' + k, sets: '3', reps: '12', load: '20', rest: '60s', ...extra});
    const exercises = [
      ex(0, {name: pick(0).name}), ex(1, {name: pick(37).name, catalogId: pick(37).id}), ex(2, {name: '  ' + pick(74).name.toUpperCase() + '  '}),
      ex(3, {name: pick(111).name.normalize('NFD')}), ex(4, {name: 'Exercício inventado sem catálogo'}), ex(5, {name: pick(148).name, catalogId: 'id-que-nao-existe'}),
      ex(6, {name: (pick(185).aliases || [pick(185).name])[0]}), ex(7, {name: pick(222).name, notes: 'Orientação escrita pelo professor.'}),
      ex(8, {name: pick(259).name, catalogId: pick(296).id}), ex(9, {name: ''}), ex(10, {name: 'Supino Reto'}), ex(11, {name: 'supino   reto'})];
    localStorage.setItem('agendaPersonalTL_v1', JSON.stringify({students: [{id: 's0', name: 'Aluna Fictícia', studentType: 'presencial'}, {id: 's1', name: 'Aluno Online', studentType: 'online', firebaseUid: 'uidTeste1'}, {id: 's2', name: 'Aluna Dois', studentType: 'online', firebaseUid: 'uidTeste2'}], lessons: [], occurrenceStatus: {}, payments: [], history: [],
      workoutExecutions: [], workoutDrafts: {}, exerciseCatalog: [{id: 'mine-1', source: 'mine', name: 'Exercício inventado sem catálogo', notes: 'Do meu catálogo.'}], exerciseCatalogOverrides: {},
      workoutPlans: [{id: 'p1', studentId: 's0', name: 'Ficha A', organization: 'week', visibility: 'always', startDate: '2026-11-01', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises}]},
        // Outros alunos com ficha: a área online deles é remontada a cada desenho geral e precisa sair idêntica.
        {id: 'p2', studentId: 's1', name: 'Ficha Online', organization: 'week', visibility: 'always', startDate: '2026-11-01', days: [
          {id: 'd2', name: 'Treino A', weekday: 2, exercises: [ex(20, {name: pick(37).name}), ex(21, {name: pick(400).name, catalogId: pick(400).id}), ex(22, {name: ((pick(185).aliases || [])[0] || pick(185).name).toUpperCase()}), ex(23, {name: 'Exercício inventado sem catálogo'})]},
          {id: 'd3', name: 'Treino B', weekday: 4, exercises: [ex(24, {name: pick(500).name.normalize('NFD')}), ex(25, {name: pick(600).name, video: 'https://www.youtube.com/watch?v=aaaaaaaaaaa'}), ex(26, {name: 'Supino Reto'})]}]},
        {id: 'p3', studentId: 's2', name: 'Ficha Dois', organization: 'week', visibility: 'always', startDate: '2026-11-01', days: [
          {id: 'd4', name: 'Treino Único', weekday: 3, exercises: [ex(30, {name: pick(37).name, notes: 'Própria.'}), ex(31, {name: pick(296).name, catalogId: pick(259).id})]}]}]}));
  });
  await pg.reload(); await pg.clock.runFor(1500);
  if (prototipo) await pg.addScriptTag({content: prototipo});
  const foto = async () => { await pg.clock.runFor(2000); return pg.evaluate(() => {
    const plano = state.workoutPlans[0], dia = plano.days[0];
    return {
      // Os relógios (role="timer": contagem da aula, tempo decorrido) avançam por segundo e variam até entre duas execuções sem
      // protótipo: só os números deles são neutralizados. O resto da ficha é comparado caractere a caractere.
      ficha: (document.getElementById('workoutDayContent')?.innerHTML || '').replace(/(role="timer"[^>]*>)([^<]*)/g, (_, a, b) => a + b.replace(/\d/g, '#'))
        .replace(/(onclick="retryLessonTimer\([^"]*\)")( hidden="")?/g, '$1'),
      orientacoes: JSON.stringify(dia.exercises.map(e => withWorkoutGuidance(e))),
      areas_online: JSON.stringify(window.__areas),
      catalogo: JSON.stringify(workoutCatalogItems().map(i => [i.id, i.name, i.notes, i.observations])),
      buscas: JSON.stringify(['agachamento', 'SUPINO', 'remada  curvada', 'elevação pélvica', ''].map(q => workoutSearchKey(q))),
    };
  }); };
  const passos = {};
  const abrir = async () => { await pg.evaluate(() => { showScreen('workouts'); openWorkoutStudent('s0'); selectWorkoutPlan('p1'); openWorkoutDay('d1'); }); await pg.clock.runFor(400); };
  await abrir(); passos.a_aberta = await foto();
  // b. desbloqueio
  await pg.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); await pg.clock.runFor(600); passos.b_desbloqueio = await foto();
  // c. o professor ajusta um exercício do catálogo do app (nome e orientação) e volta à ficha
  await pg.evaluate(() => { const id = WORKOUT_STARTER_EXERCISES[37].id; state.exerciseCatalogOverrides[id] = {name: 'Nome ajustado pelo professor', notes: 'Orientação ajustada.'}; save(); }); await abrir(); passos.c_catalogo_ajustado = await foto();
  // d. renomear um exercício da ficha e redesenhar NO MESMO instante
  await pg.evaluate(() => { state.workoutPlans[0].days[0].exercises[0].name = 'Agachamento búlgaro'; renderWorkoutDay(); }); passos.d_renomeado_mesmo_instante = await foto();
  // e. vincular ao catálogo e incluir no meu catálogo, na mesma tarefa
  await pg.evaluate(() => { const e = state.workoutPlans[0].days[0].exercises[4]; e.catalogId = 'mine-1'; state.exerciseCatalog.push({id: 'mine-2', source: 'mine', name: 'Agachamento búlgaro', notes: 'Novo no meu catálogo.'}); renderWorkoutDay(); }); passos.e_vinculo_e_novo = await foto();
  // f. iniciar o treino e desbloquear com ele rodando
  await pg.evaluate(() => startWorkoutSession()); await pg.clock.runFor(500); passos.f_treino_iniciado = await foto();
  await pg.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); await pg.clock.runFor(600); passos.g_desbloqueio_com_treino = await foto();
  // h. intervalo de uma série
  await pg.evaluate(() => document.querySelector('#workoutDayContent .workout-rest-trigger')?.click()); await pg.clock.runFor(1500); passos.h_intervalo = await foto();
  // i. desfazer o ajuste do catálogo
  await pg.evaluate(() => { delete state.exerciseCatalogOverrides[WORKOUT_STARTER_EXERCISES[37].id]; save(); }); await pg.clock.runFor(300); passos.i_ajuste_desfeito = await foto();
  const memo = await pg.evaluate(() => !!(window.workoutSearchKey && window.workoutSearchKey.__apMemo));
  await ctx.close();
  return {passos, erros, memo};
}

(async () => {
  const servidor = http.createServer((q, s) => { s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); s.end(q.url.startsWith('/q.html') ? corrigida : html); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch();
  const antes = await roteiro(navegador, base, ''), antes2 = await roteiro(navegador, base, ''), depois = CORRECAO ? await roteiro(navegador, base, '', '/q.html') : await roteiro(navegador, base, A), errado = await roteiro(navegador, base, ERRADO);
  await navegador.close(); servidor.close();
  const ruido = Object.keys(antes.passos).filter(p => Object.keys(antes.passos[p]).some(c => antes.passos[p][c] !== antes2.passos[p][c]));
  conferir('roteiro estável: duas execuções sem protótipo são idênticas', !ruido.length, ruido.join(', '));
  if (!PAGINA) conferir('a memorização está ativa no "depois" e ausente no "antes"', depois.memo && !antes.memo);
  conferir('sem erros de página (antes, depois)', !antes.erros.length && !depois.erros.length, [...antes.erros, ...depois.erros].join(' | '));
  for (const passo of Object.keys(antes.passos)) for (const campo of Object.keys(antes.passos[passo]))
    conferir(`${passo} · ${campo} idêntico com ${CORRECAO ? 'a correção aplicada' : 'o protótipo A'}`, antes.passos[passo][campo] === depois.passos[passo][campo], `${antes.passos[passo][campo].length} vs ${depois.passos[passo][campo].length} caracteres`);
  const ficha = antes.passos.a_aberta.ficha;
  const areas = JSON.parse(antes.passos.a_aberta.areas_online || '{}');
  conferir('as áreas online dos 3 alunos foram montadas, com exercícios', ['s0', 's1', 's2'].every(k => areas[k] && /"exercises"/.test(areas[k])), Object.keys(areas).join(','));
  conferir('a ficha foi de fato desenhada (12 cartões)', (ficha.match(/data-exercise-id=/g) || []).length >= 12, (ficha.match(/data-exercise-id=/g) || []).length + ' marcas');
  conferir('os passos mudam de fato o que aparece (c ≠ a, d ≠ c)', antes.passos.c_catalogo_ajustado.orientacoes !== antes.passos.a_aberta.orientacoes && antes.passos.d_renomeado_mesmo_instante.ficha !== antes.passos.c_catalogo_ajustado.ficha);
  const diferencas = Object.keys(antes.passos).filter(p => Object.keys(antes.passos[p]).some(c => antes.passos[p][c] !== errado.passos[p][c])).length;
  conferir('CONTROLE: o protótipo errado é reprovado (alguma diferença)', diferencas > 0, 'nenhuma diferença detectada');
  console.log(falhas ? `REPROVADO (${falhas})` : 'APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

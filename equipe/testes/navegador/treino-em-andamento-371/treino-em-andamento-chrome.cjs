'use strict';
// Teste no Chromium do 1.12.371 (Treino abre o treino em andamento). Páginas reais do pacote, aluno fictício, sem rede, relógio simulado.
// Uso: node equipe/testes/navegador/treino-em-andamento-371/treino-em-andamento-chrome.cjs [pacote.agenda.json] [--telas <pasta>]
// Roda também o roteiro principal na página do aluno ANTERIOR à mudança como CONTROLE (index.html do pacote 1.12.368, igual à da
// 1.12.369, cujo complemento só mexe no professor): lá, tocar em Treino com treino iniciado precisa mostrar a lista de treinos
// (comportamento antigo). Fixo, e não "a referência atual", porque a partir do 1.12.371 a referência já tem a mudança.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.371-Treino-Em-Andamento-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0;
const conferir = (nome, ok, detalhe = '') => { console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

async function abrir(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: telas ? 2 : 1});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.clock.install({time: new Date('2026-12-16T12:00:00Z')});
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.clock.runFor(1500);
  await page.evaluate(plans => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'treino-andamento', profile: {name: 'Aluno Fictício', gender: 'Feminino'}, area: {version: 2, enabled: true, plans}};
    try { window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'treino-andamento'})}; } catch (_) {}
    window.APstudentUI.activate();
  }, FICHA());
  await page.clock.runFor(500);
  return {ctx, page, erros};
}
const FICHA = () => [{id: 'p1', name: 'Ficha fictícia', organization: 'sequence', days: [
  {id: 'd1', name: 'Treino A', weekday: 1, exercises: [{id: 'e1', name: 'Exercício teste', muscles: 'Glúteo', rows: [{reps: '8-12', load: 50, rest: 60}]}, {id: 'e2', name: 'Exercício dois', muscles: 'Peito', rows: [{reps: '10', load: 20, rest: 60}]}]},
  {id: 'd2', name: 'Treino B', weekday: 2, exercises: [{id: 'e3', name: 'Exercício três', muscles: 'Costas', rows: [{reps: '10', load: 30, rest: 60}]}]}]}];
const foto = async (page, nome) => { if (telas) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };
const estado = page => page.evaluate(() => ({view: document.body.dataset.view, exView, ativo: exActiveId, titulo: (document.getElementById('exWorkoutTitle') || {}).textContent || ''}));
// Toques reais: o botão Treino visível da barra de baixo e a seta do cabeçalho da lista de exercícios.
const tocarTreino = async page => { await page.locator('button[onclick="openWorkouts()"]:visible').first().click(); await page.clock.runFor(400); };
const irPerfil = async page => { await page.evaluate(() => route('profile')); await page.clock.runFor(300); };
const iniciar = async (page, indice) => {
  const id = await page.evaluate(i => { const w = workoutsForProfile(); openExerciseHub(w[i].id); beginExerciseWorkout(); return w[i].id; }, indice);
  await page.clock.runFor(300);
  return id;
};

async function principal(browser, html) {
  const {ctx, page, erros} = await abrir(browser, html);
  await irPerfil(page); await tocarTreino(page);
  let e = await estado(page);
  conferir('sem treino iniciado: Treino mostra a lista de treinos (como antes)', e.view === 'workouts', JSON.stringify(e));
  const idA = await iniciar(page, 0);
  await page.clock.fastForward(8 * 60000);
  await irPerfil(page); await tocarTreino(page);
  e = await estado(page);
  conferir('treino iniciado há 8 min: Perfil -> Treino abre direto a lista de exercícios desse treino', e.view === 'exercise' && e.exView === 'list' && e.ativo === idA, JSON.stringify(e));
  await foto(page, '1-treino-abre-direto');
  await page.click('#exerciseScreen .ex-back'); await page.clock.runFor(400);
  e = await estado(page);
  conferir('seta da lista de exercícios volta para a seleção de treinos', e.view === 'workouts', JSON.stringify(e));
  await foto(page, '2-seta-volta-selecao');
  await tocarTreino(page);
  e = await estado(page);
  conferir('na seleção, tocar em Treino de novo volta ao treino em andamento', e.view === 'exercise' && e.ativo === idA, JSON.stringify(e));
  await page.evaluate(() => openExerciseDetail(0)); await page.clock.runFor(300);
  await page.click('#exerciseScreen .ex-back'); await page.clock.runFor(400);
  e = await estado(page);
  conferir('no detalhe de um exercício, a seta volta para a lista do treino (como antes)', e.view === 'exercise' && e.exView === 'list', JSON.stringify(e));
  const sessao = await page.evaluate(() => { const s = exGetSession(); return s && {startedAt: s.startedAt, id: s.id}; });
  conferir('o treino em andamento continua salvo, com a hora de início', !!sessao && sessao.id === idA && Number.isFinite(sessao.startedAt), JSON.stringify(sessao));
  // Dois treinos iniciados: abre o mais recente.
  await irPerfil(page);
  const idB = await iniciar(page, 1);
  await irPerfil(page); await tocarTreino(page);
  e = await estado(page);
  conferir('dois treinos iniciados: abre o iniciado por último', e.view === 'exercise' && e.ativo === idB && idB !== idA, JSON.stringify(e));
  // Prazo: passadas 4 horas do início, volta a lista normal.
  await page.clock.fastForward(4 * 3600000 + 60000);
  await irPerfil(page); await tocarTreino(page);
  e = await estado(page);
  conferir('treino iniciado há mais de 4 horas: Treino mostra a lista de treinos', e.view === 'workouts', JSON.stringify(e));
  await foto(page, '3-depois-de-4-horas');
  const ainda = await page.evaluate(() => Object.keys(exStore().active || {}).length);
  conferir('depois do prazo os treinos continuam salvos (não são apagados)', ainda === 2, String(ainda));
  conferir('sem erro de JavaScript na página', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

async function controle(browser, html) {
  const {ctx, page} = await abrir(browser, html);
  await iniciar(page, 0);
  await irPerfil(page); await tocarTreino(page);
  const e = await estado(page);
  await ctx.close();
  return e.view === 'workouts';
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.368-Inicializacao-Aluno-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await principal(browser, pacote.files['index.html']);
    console.log('Controle: página do aluno anterior à mudança (' + anterior.version + ')');
    conferir('controle: antes da mudança, Treino com treino iniciado ainda mostra a lista (o teste mede a mudança)', await controle(browser, anterior.files['index.html']));
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

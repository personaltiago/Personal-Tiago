'use strict';
// Teste no Chromium do 1.12.372 (Início: continuar o treino em andamento). Páginas reais do pacote, aluno fictício, sem rede,
// relógio simulado. Uso: node equipe/testes/navegador/continuar-inicio-372/continuar-inicio-chrome.cjs [pacote.agenda.json] [--telas <pasta>]
// CONTROLE: o roteiro principal roda também no pacote 1.12.371 (anterior à mudança), onde o cartão do Início ainda diz
// "Iniciar treino" e mostra o treino do dia; se o controle não reprovar, o teste não está medindo a mudança. Fixo, e não "a
// referência atual", para o teste continuar valendo depois que o 1.12.372 virar a referência.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.372-Continuar-Treino-Inicio-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0;
const conferir = (nome, ok, detalhe = '') => { console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

// 16/12/2026 é quarta-feira. Treino A na segunda, B na terça, C na quarta (o "de hoje").
const FICHA = () => [{id: 'p1', name: 'Ficha fictícia', organization: 'week', days: [
  {id: 'd1', name: 'Peito e tríceps', weekday: 1, exercises: [{id: 'e1', name: 'Supino', muscles: 'Peito', rows: [{reps: '10', load: 40, rest: 60}]}, {id: 'e2', name: 'Tríceps corda', muscles: 'Tríceps', rows: [{reps: '12', load: 20, rest: 60}]}]},
  {id: 'd2', name: 'Costas e bíceps', weekday: 2, exercises: [{id: 'e3', name: 'Remada', muscles: 'Costas', rows: [{reps: '10', load: 30, rest: 60}]}]},
  {id: 'd3', name: 'Pernas', weekday: 3, exercises: [{id: 'e4', name: 'Agachamento', muscles: 'Quadríceps', rows: [{reps: '10', load: 50, rest: 60}]}]}]}];

async function abrir(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: telas ? 2 : 1});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.clock.install({time: new Date('2026-12-16T15:00:00Z')});
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.clock.runFor(1500);
  await page.evaluate(plans => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'continuar-inicio', profile: {name: 'Aluno Fictício', gender: 'Feminino'}, area: {version: 2, enabled: true, plans}};
    try { window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'continuar-inicio'})}; } catch (_) {}
    window.APstudentUI.activate();
  }, FICHA());
  await page.clock.runFor(500);
  return {ctx, page, erros};
}
const foto = async (page, nome) => { if (telas) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };
const cartao = page => page.evaluate(() => ({
  view: document.body.dataset.view,
  titulo: el('homeTodayTitle')?.textContent.trim(),
  nome: document.querySelector('#studentHome .home-today [data-training-name]')?.textContent.trim(),
  botao: el('homeStartText')?.textContent.trim(),
}));
const irInicio = async page => { await page.evaluate(() => route('home')); await page.clock.runFor(400); };
const tocarBotao = async page => { await page.locator('#studentHome .home-start:visible').first().click(); await page.clock.runFor(400); };
const iniciar = async (page, nome) => {
  const id = await page.evaluate(n => { const w = workoutsForProfile().find(x => x.label === n || x.name === n) || workoutsForProfile().find(x => String(x.label || '').includes(n)); openExerciseHub(w.id); beginExerciseWorkout(); return w.id; }, nome);
  await page.clock.runFor(300);
  return id;
};

async function principal(browser, html) {
  const {ctx, page, erros} = await abrir(browser, html);
  await irInicio(page);
  let c = await cartao(page);
  conferir('sem treino em andamento: cartão mostra o treino de hoje e "Iniciar treino" (como antes)', c.titulo === 'Treino de hoje' && /Pernas/.test(c.nome) && c.botao === 'Iniciar treino', JSON.stringify(c));
  await foto(page, '1-inicio-sem-treino');
  const idA = await iniciar(page, 'Peito e tríceps');
  await page.clock.fastForward(10 * 60000);
  await irInicio(page);
  c = await cartao(page);
  conferir('treino de outro dia em andamento: cartão mostra ESSE treino com "Treino em andamento"', c.titulo === 'Treino em andamento' && /Peito e tríceps/.test(c.nome), JSON.stringify(c));
  conferir('o botão diz "Continuar treino"', c.botao === 'Continuar treino', JSON.stringify(c));
  await foto(page, '2-inicio-continuar');
  await tocarBotao(page);
  const e = await page.evaluate(() => ({view: document.body.dataset.view, exView, ativo: exActiveId, tempo: !!exGetSession()}));
  conferir('tocar em "Continuar treino" abre a lista de exercícios desse treino, com a sessão salva', e.view === 'exercise' && e.exView === 'list' && e.ativo === idA && e.tempo, JSON.stringify(e));
  await foto(page, '3-treino-aberto');
  await page.click('#exerciseScreen .ex-back'); await page.clock.runFor(400);
  const v = await page.evaluate(() => document.body.dataset.view);
  conferir('a seta da lista, vindo do Início, volta ao Início (como antes)', v === 'home', v);
  await page.clock.fastForward(4 * 3600000 + 60000);
  await irInicio(page);
  c = await cartao(page);
  conferir('passadas 4 horas: cartão volta ao treino de hoje e "Iniciar treino"', c.titulo === 'Treino de hoje' && /Pernas/.test(c.nome) && c.botao === 'Iniciar treino', JSON.stringify(c));
  await tocarBotao(page);
  const d = await page.evaluate(() => ({view: document.body.dataset.view, ativo: exActiveId, nome: (workoutsForProfile().find(w => w.id === exActiveId) || {}).label}));
  conferir('passadas 4 horas, o botão abre o treino de hoje (como antes)', d.view === 'exercise' && /Pernas/.test(d.nome || ''), JSON.stringify(d));
  // A aba Treino (1.12.371) continua funcionando.
  await irInicio(page);
  const idC = await iniciar(page, 'Pernas');
  await page.evaluate(() => route('profile')); await page.clock.runFor(300);
  await page.locator('button[onclick="openWorkouts()"]:visible').first().click(); await page.clock.runFor(400);
  const t = await page.evaluate(() => ({view: document.body.dataset.view, ativo: exActiveId}));
  conferir('aba Treino continua abrindo o treino em andamento (1.12.371)', t.view === 'exercise' && t.ativo === idC, JSON.stringify(t));
  conferir('sem erro de JavaScript na página', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

async function controle(browser, html) {
  const {ctx, page} = await abrir(browser, html);
  await iniciar(page, 'Peito e tríceps');
  await irInicio(page);
  const c = await cartao(page);
  await ctx.close();
  return c.botao === 'Iniciar treino' && c.titulo !== 'Treino em andamento';
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.371-Treino-Em-Andamento-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await principal(browser, pacote.files['index.html']);
    console.log('Controle: pacote anterior à mudança (' + anterior.version + ')');
    conferir('controle: antes da mudança, o Início ainda diz "Iniciar treino" com treino em andamento (o teste mede a mudança)', await controle(browser, anterior.files['index.html']));
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Teste no Chromium do 1.12.376 (pergunta do treino longo). Páginas reais do pacote, aluno fictício, sem rede, relógio simulado.
// Uso: node equipe/testes/navegador/treino-longo-376/treino-longo-chrome.cjs [pacote.agenda.json] [--telas <pasta>]
// Roda também o roteiro do treino longo na página do aluno ANTERIOR à mudança como CONTROLE (index.html do pacote 1.12.373, igual à
// da referência 1.12.375, cujos complementos só mexem no professor): lá, o treino de 3 horas é salvo sem pergunta. Fixo, e não
// "a referência atual", porque depois do 1.12.376 a referência já terá a mudança.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.376-Treino-Longo-Confirma-Tempo-Para-Revisar.agenda.json');
const telas = opt('--telas');
const MIN = 60000;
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
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'treino-longo', profile: {name: 'Aluno Fictício', gender: 'Feminino'}, area: {version: 2, enabled: true, plans}};
    try { window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'treino-longo'})}; } catch (_) {}
    window.APstudentUI.activate();
  }, FICHA());
  await page.clock.runFor(500);
  return {ctx, page, erros};
}
const FICHA = () => [{id: 'p1', name: 'Ficha fictícia', organization: 'sequence', days: [
  {id: 'd1', name: 'Treino A', weekday: 1, exercises: [{id: 'e1', name: 'Exercício teste', muscles: 'Glúteo', rows: [{reps: '8-12', load: 50, rest: 60}]}, {id: 'e2', name: 'Exercício dois', muscles: 'Peito', rows: [{reps: '10', load: 20, rest: 60}]}]},
  {id: 'd2', name: 'Treino B', weekday: 2, exercises: [{id: 'e3', name: 'Exercício três', muscles: 'Costas', rows: [{reps: '10', load: 30, rest: 60}]}]}]}];
const foto = async (page, nome) => { if (telas) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };

// Inicia o treino A, avança o relógio, marca as séries (todas ou só a primeira) e abre a finalização com intensidade escolhida.
async function treino(page, minutos, {parcial = false} = {}) {
  await page.evaluate(() => { const w = workoutsForProfile(); openExerciseHub(w[0].id); beginExerciseWorkout(); });
  await page.clock.runFor(300);
  await page.clock.fastForward(minutos * MIN);
  await page.evaluate(parcial => {
    const d = exStore(), s = d.active[exActiveId];
    s.done = parcial ? {0: [true], 1: [false]} : {0: [true], 1: [true]};
    exSave(d);
    APStudentFinish.open();
  }, parcial);
  await page.clock.runFor(200);
  await page.selectOption('#exFinishIntensity', 'Moderada'); // no parcial, obrigatória desde a 1.12.420
  return page.evaluate(() => exGetSession().startedAt);
}
const concluir = async page => { await page.click('#exFinishConfirm'); await page.clock.runFor(200); };
const pergunta = page => page.evaluate(() => {
  const b = document.getElementById('apTreinoLongo');
  if (!b || b.hidden) return null;
  const main = b.querySelector('.ap-cardio-confirm-main'), r = main.getBoundingClientRect();
  const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return {titulo: b.querySelector('h2').textContent, botoes: [...b.querySelectorAll('button:not([hidden])')].map(x => x.textContent), visivel: main.contains(topo), quantas: document.querySelectorAll('#apTreinoLongo').length};
});
const ultimo = page => page.evaluate(() => { const h = exStore().history || []; const r = h[0]; return {n: h.length, r: r && {startedAt: r.startedAt, finishedAt: r.finishedAt, durationMs: r.durationMs, openedAt: r.openedAt, durationCorrected: r.durationCorrected, incomplete: r.incomplete, intensity: r.intensity}, ativos: Object.keys(exStore().active || {}).length, modal: document.getElementById('exFinishModal')?.hidden === false}; });
const resposta = async (page, qual) => { await page.click('#apTreinoLongo [data-resposta="' + qual + '"]'); await page.clock.runFor(300); };

async function principal(browser, html) {
  const {ctx, page, erros} = await abrir(browser, html);
  // 1. Treino curto: salva direto, como antes.
  let inicio = await treino(page, 50);
  await concluir(page);
  let u = await ultimo(page);
  conferir('treino de 50 min: salva direto, sem pergunta', !(await pergunta(page)) && u.n === 1 && u.r.durationMs === u.r.finishedAt - u.r.startedAt && Math.abs(u.r.durationMs - 50 * MIN) < MIN && u.r.startedAt === inicio, JSON.stringify(u));
  // 2. Treino de 3h01: pergunta antes de salvar; nada salvo enquanto a pergunta está aberta.
  inicio = await treino(page, 181);
  await concluir(page);
  let q = await pergunta(page); u = await ultimo(page);
  conferir('treino de 3h01: aparece "Você treinou mesmo 3h 01min?"', !!q && q.titulo === 'Você treinou mesmo 3h 01min?', JSON.stringify(q));
  conferir('opções: Sim, salvar 3h 01min / Corrigir o tempo / Voltar', !!q && q.botoes.join('|') === 'Sim, salvar 3h 01min|Corrigir o tempo|Voltar', JSON.stringify(q && q.botoes));
  conferir('a pergunta aparece por cima da finalização (o botão principal recebe o toque)', !!q && q.visivel, JSON.stringify(q));
  conferir('enquanto pergunta, nada é salvo e o treino segue em andamento', u.n === 1 && u.ativos === 1 && u.modal, JSON.stringify(u));
  await foto(page, '1-pergunta');
  await page.click('#exFinishConfirm', {force: true}); await page.clock.runFor(200);
  q = await pergunta(page);
  conferir('tocar de novo em Concluir não abre outra pergunta nem salva', !!q && q.quantas === 1 && (await ultimo(page)).n === 1, JSON.stringify(q));
  // Voltar: fecha a pergunta e volta à finalização, sem salvar.
  await resposta(page, 'voltar');
  u = await ultimo(page);
  conferir('Voltar: fecha a pergunta, a finalização continua aberta e nada é salvo', !(await pergunta(page)) && u.modal && u.n === 1 && u.ativos === 1, JSON.stringify(u));
  // Sim: salva o tempo marcado.
  await concluir(page);
  conferir('Concluir de novo pergunta outra vez', !!(await pergunta(page)));
  await resposta(page, 'sim');
  u = await ultimo(page);
  conferir('Sim: salva 3h01 com o início real', u.n === 2 && u.ativos === 0 && u.r.startedAt === inicio && u.r.durationMs === u.r.finishedAt - u.r.startedAt && Math.abs(u.r.durationMs - 181 * MIN) < MIN && !u.r.durationCorrected && u.r.intensity === 'Moderada', JSON.stringify(u));
  // 3. Corrigir o tempo: 75 min.
  inicio = await treino(page, 190);
  await concluir(page);
  await resposta(page, 'corrigir');
  const campo = await page.evaluate(() => { const b = document.getElementById('apTreinoLongo'); return {campo: !b.querySelector('.ap-cardio-confirm-other').hidden, salvar: !b.querySelector('[data-resposta="salvar"]').hidden, corrigir: !b.querySelector('[data-resposta="corrigir"]').hidden, max: b.querySelector('input').max}; });
  conferir('Corrigir o tempo: mostra o campo de minutos e o botão Salvar este tempo', campo.campo && campo.salvar && !campo.corrigir && campo.max === '190', JSON.stringify(campo));
  await page.fill('#apTreinoLongo input', '0'); await resposta(page, 'salvar');
  conferir('0 minuto: não salva', (await ultimo(page)).n === 2 && !!(await pergunta(page)));
  await page.fill('#apTreinoLongo input', '191'); await resposta(page, 'salvar');
  conferir('mais minutos que o tempo aberto (191 de 190): não salva', (await ultimo(page)).n === 2 && !!(await pergunta(page)));
  await page.fill('#apTreinoLongo input', '75');
  const previa = await page.textContent('#apTreinoLongo .ap-treino-longo-previa');
  conferir('ao digitar 75, mostra "= 1h 15min"', previa === '= 1h 15min', previa);
  await foto(page, '2-corrigir');
  await resposta(page, 'salvar');
  u = await ultimo(page);
  conferir('Salvar este tempo: grava 75 min (fim − início = 75 min, início ajustado, início real guardado)', u.n === 3 && u.ativos === 0 && u.r.durationMs === 75 * MIN && u.r.finishedAt - u.r.startedAt === 75 * MIN && u.r.openedAt === inicio && u.r.durationCorrected === true, JSON.stringify(u));
  // O que vai para a nuvem e para o professor: a normalização da sincronização calcula fim − início.
  // (a sincronização, ap-progress-sync-source, manda durationMs = finishedAt − startedAt; por isso o início salvo é ajustado)
  const nuvem = await page.evaluate(() => { const r = exStore().history[0]; return {fimMenosInicio: r.finishedAt - r.startedAt}; });
  conferir('o registro salvo tem fim − início = 75 min (é o que a sincronização manda ao professor)', nuvem.fimMenosInicio === 75 * MIN, JSON.stringify(nuvem));
  await page.evaluate(() => route('workouts')); await page.clock.runFor(300);
  const cartao = await page.evaluate(() => { APStudentFinish.history(); return document.querySelector('#wsCards .ws-card-facts')?.textContent || ''; });
  conferir('histórico do aluno mostra 75 minutos', cartao.startsWith('75 minutos'), cartao);
  // 4. Parcial longo também pergunta.
  await treino(page, 150, {parcial: true});
  await concluir(page);
  q = await pergunta(page);
  conferir('treino parcial de 2h30 também pergunta ("2h 30min")', !!q && q.titulo === 'Você treinou mesmo 2h 30min?', JSON.stringify(q));
  await resposta(page, 'sim');
  u = await ultimo(page);
  conferir('parcial confirmado: salvo como parcial', u.n === 4 && u.r.incomplete === true, JSON.stringify(u));
  // 5. Abaixo do limite (1h59 aberto): não pergunta.
  await treino(page, 119);
  await concluir(page);
  u = await ultimo(page);
  conferir('treino de 1h59: salva direto', !(await pergunta(page)) && u.n === 5, JSON.stringify(u));
  // 6. Fechar a finalização com a pergunta aberta (troca de conta) fecha a pergunta e esquece a resposta.
  await treino(page, 200);
  await concluir(page);
  await page.evaluate(() => window.dispatchEvent(new Event('ap-account-changed'))); await page.clock.runFor(200);
  u = await ultimo(page);
  conferir('troca de conta com a pergunta aberta: fecha tudo sem salvar', !(await pergunta(page)) && !u.modal && u.n === 5 && u.ativos === 1, JSON.stringify(u));
  conferir('sem erro de JavaScript na página', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

async function controle(browser, html) {
  const {ctx, page} = await abrir(browser, html);
  await treino(page, 181);
  await concluir(page);
  const u = await ultimo(page), q = await pergunta(page);
  await ctx.close();
  return !q && u.n === 1 && Math.abs(u.r.durationMs - 181 * MIN) < MIN;
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.373-Cardio-Meta-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await principal(browser, pacote.files['index.html']);
    console.log('Controle: página do aluno anterior à mudança (' + anterior.version + ')');
    conferir('controle: antes da mudança, o treino de 3h01 é salvo sem pergunta (o teste mede a mudança)', await controle(browser, anterior.files['index.html']));
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

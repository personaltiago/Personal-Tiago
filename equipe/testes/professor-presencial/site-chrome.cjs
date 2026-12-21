'use strict';
// Teste da VERSÃO DE TESTE publicada (tools/professor-presencial/montar-site.cjs), no Chromium: alunos de exemplo, painel de cores,
// treino que continua depois de a página ser fechada, relatório de medição, recomeçar, manifesto/ícones e nenhum acesso à rede.
// Uso (da raiz): node equipe/testes/professor-presencial/site-chrome.cjs [--telas pasta]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../..'), k = process.argv.indexOf('--telas'), TELAS = k > 0 ? process.argv[k + 1] : '';
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'presencial-'));
execFileSync('node', [path.join(RAIZ, 'tools/professor-presencial/montar-site.cjs'), pasta]);
let falhas = 0; const ok = (c, t) => { if (!c) falhas++; console.log((c ? '  ok    ' : '  FALHA ') + t); };
const TIPOS = {'.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(pasta, path.basename(q.url.split('?')[0]) || 'index.html');
    if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, {'Content-Type': TIPOS[path.extname(f)] || 'text/plain'}); s.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 393, height: 852}, deviceScaleFactor: TELAS ? 2 : 1, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'});
  const fora = new Set(), erros = [];
  await ctx.route(u => !String(u).startsWith(base), r => { fora.add(r.request().url().slice(0, 100)); r.abort(); });
  const abrir = async () => { const pg = await ctx.newPage(); pg.on('pageerror', e => erros.push(e.message)); pg.on('dialog', d => d.accept()); await pg.goto(base); await pg.waitForTimeout(2500); return pg; };
  const foto = async (pg, n) => { if (TELAS) await pg.screenshot({path: path.join(TELAS, n + '.png')}); };
  const cor = pg => pg.evaluate(() => ({acento: getComputedStyle(document.documentElement).getPropertyValue('--ac-accent').trim(), emblema: document.querySelector('.brand .ap-app-symbol').style.getPropertyValue('--ap-sym-img').length, img: document.querySelector('.brand .ap-app-symbol').style.getPropertyValue('--ap-sym-img').slice(-400)}));

  let pg = await abrir();
  ok(await pg.locator('#workoutStudentList .workout-student-choice:visible').count() === 15, '15 alunos de exemplo na lista');
  const roxo = await cor(pg); ok(roxo.emblema > 1000, 'emblema do topo pintado com a cor do tema');
  await foto(pg, 'site-1-lista');

  await pg.getByRole('button', {name: 'Cores', exact: true}).click(); await pg.waitForTimeout(500);
  ok(await pg.locator('#colorPanelDialog').isVisible(), 'botão Cores abre o painel de cores');
  await foto(pg, 'site-2-cores');
  const salvo = await pg.evaluate(() => AgendaColors.save({version: 1, id: 'custom', name: 'Minhas cores', primary: '#3561ff', secondary: '#16d6e5', background: '#080b15'}).ok);
  await pg.waitForTimeout(1200);
  await pg.evaluate(() => closeDialog('colorPanelDialog')); await pg.waitForTimeout(400);
  const azul = await cor(pg); ok(salvo && azul.acento !== roxo.acento && azul.img !== roxo.img, 'cor personalizada muda a tela e o emblema');
  await foto(pg, 'site-3-azul');

  await pg.evaluate(() => { openWorkoutStudent('ex-s0'); selectWorkoutPlan('ex-p0'); openWorkoutDay('ex-d0-0'); startWorkoutSession(); });
  await pg.waitForTimeout(500);
  await pg.locator('#workoutDayContent input[data-series-field="load"]').first().fill('42,5');
  await pg.locator('#workoutDayContent input[aria-label^="Concluir série 1"]').first().check({force: true}); await pg.waitForTimeout(500);
  await pg.close(); pg = await abrir();
  ok((await cor(pg)).acento === azul.acento, 'cor escolhida continua depois de fechar');
  ok(await pg.evaluate(() => { openWorkoutStudent('ex-s0'); selectWorkoutPlan('ex-p0'); openWorkoutDay('ex-d0-0'); return workoutRunning(currentWorkoutPlan(), currentWorkoutDay()) && document.querySelector('#workoutDayContent input[data-series-field="load"]').value.startsWith('42,5') && document.querySelector('#workoutDayContent input[aria-label^="Concluir série 1"]').checked; }), 'treino em andamento (carga e série) continua depois de fechar');
  await pg.evaluate(() => { closeDialog('workoutDayDialog'); closeDialog('workoutStudentDialog'); }); await pg.waitForTimeout(500);
  await pg.getByRole('button', {name: 'Relatório', exact: true}).click();
  ok(await pg.getByRole('button', {name: 'Copiar relatório'}).isVisible(), 'relatório de medição disponível na tela');
  await foto(pg, 'site-4-relatorio');
  await pg.getByRole('button', {name: 'Recomeçar', exact: true}).click(); await pg.waitForTimeout(3000);
  ok(await pg.evaluate(() => Object.keys(state.workoutDrafts).length === 0 && state.students.length === 15), 'Recomeçar volta aos alunos de exemplo');

  const m = JSON.parse(fs.readFileSync(path.join(pasta, 'manifest.webmanifest'), 'utf8'));
  const dim = f => { const p = fs.readFileSync(path.join(pasta, f)); return p.readUInt32BE(16) + 'x' + p.readUInt32BE(20); };
  ok(m.short_name === 'Presencial' && m.display === 'standalone' && m.icons.every(i => dim(i.src.slice(1)) === i.sizes), 'manifesto de instalação com nome próprio e ícones do tamanho certo');
  ok(!fora.size, 'nenhum acesso à rede fora do endereço ' + [...fora].slice(0, 3).join(' '));
  ok(!erros.length, 'sem erros de JavaScript ' + erros.slice(0, 2).join(' | '));
  await b.close(); srv.close(); fs.rmSync(pasta, {recursive: true});
  console.log(falhas ? `REPROVADO (${falhas})` : 'APROVADO'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

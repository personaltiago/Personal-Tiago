'use strict';
// Teste do 1.12.335 (Evolução pela média das séries, ▲/▼, "Regressão"), com o 1.12.334 como comparação.
// Página real do aluno, dados FICTÍCIOS, sem rede. Uso: node equipe/testes/navegador/evolucao-media-335/evolucao-media-chrome.cjs [pasta]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t335';
const P335 = 'AgendaPersonal-1.12.335-Evolucao-Media-Para-Revisar.agenda.json', P334 = 'AgendaPersonal-1.12.334-Servidor-Firebase-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const DIA = 86400000, HOJE = new Date('2026-12-02T09:00:00-04:00').getTime();
const sessao = (quando, supino, triceps, feitas) => ({id: 'w1', startedAt: quando - 3600000, finishedAt: quando, durationMs: 3000000,
  exerciseRecords: [{name: 'Supino Inclinado com Halteres', sets: supino.length, loads: supino, done: feitas || supino.map(() => true)}, {name: 'Tríceps na Polia com Corda', sets: triceps.length, loads: triceps, done: triceps.map(() => true)}]});
const treino = {id: 'w1', name: 'Treino A', exercises: [{name: 'Supino Inclinado com Halteres', sets: 4, reps: '12'}, {name: 'Tríceps na Polia com Corda', sets: 3, reps: '12'}, {name: 'Supino Reto', sets: 3, reps: '10'}]};
(async () => {
  const novo = JSON.parse(fs.readFileSync(path.join(RAIZ, P335), 'utf8')), velho = JSON.parse(fs.readFileSync(path.join(RAIZ, P334), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', novo.version === '1.12.335' && novo.sequence === 441 && !('agendaSignature' in novo));
  const tira = h => { const i = h.indexOf('<script id="ap-evolucao-primeira-carga">'); return h.slice(0, i) + h.slice(h.indexOf('</script>', i) + 9); };
  conferir('só o bloco ap-evolucao-primeira-carga do index.html muda', Object.keys(velho.files).every(f => f === 'index.html' || novo.files[f] === velho.files[f]) && tira(novo.files['index.html']) === tira(velho.files['index.html']) && novo.files['index.html'] !== velho.files['index.html']);
  const paginas = {'/335.html': novo.files['index.html'], '/334.html': velho.files['index.html']};
  const servidor = http.createServer((req, res) => { const c = paginas[req.url.split('?')[0]]; if (c === undefined) { res.writeHead(404); return res.end(); } res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(c); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const abrir = async (url, sessoes) => {
    const c = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'});
    const pg = await c.newPage(); pg.on('pageerror', e => erros.push(url + ': ' + e.message)); await pg.route('https://**', r => r.abort());
    await pg.clock.setFixedTime(new Date(HOJE + 3600000));
    await pg.goto(BASE + url); await pg.waitForTimeout(600);
    await pg.evaluate(([ss, tr]) => {
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluno-teste', profile: {name: 'Aluna Teste', gender: 'Feminino'}, area: {version: 2, enabled: true, plans: [], trainer: {name: 'Tiago Teste'}}};
      window.dispatchEvent(new Event('ap-student-ready')); APstudentUI.repaint();
      window.evGetSessions = () => ss; window.workoutsForProfile = () => [tr];
      route('history'); evPeriod = 'all'; renderHistory();
    }, [sessoes, treino]);
    await pg.waitForTimeout(500); return {pg, c};
  };
  const resumo = pg => pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('#historyContent .ev-ex-row')].map(r => [r.querySelector('.ev-ex-main strong').textContent, [...r.querySelectorAll('.ev-ex-stat')].map(s => s.querySelector('small').textContent + ': ' + s.querySelector('b').textContent + (s.querySelector('b').className ? ' [' + s.querySelector('b').className + ']' : ''))])));
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // 1) O caso do print: um treino só, 18/14/14/14 → média 15, sem variação.
  let {pg, c} = await abrir('/335.html', [sessao(HOJE, [18, 14, 14, 14], [30, 30, 35])]);
  let r = await resumo(pg);
  conferir('um treino só (18/14/14/14): média 15, evolução 0', igual(r['Supino Inclinado com Halteres'], ['Média inicial: 15 kg', 'Média atual: 15 kg', 'Evolução: 0 kg [flat]']), JSON.stringify(r['Supino Inclinado com Halteres']));
  conferir('exercício sem registro mostra —', igual(r['Supino Reto'], ['Média inicial: —', 'Média atual: —', 'Evolução: — [flat]']), JSON.stringify(r['Supino Reto']));
  await pg.evaluate(() => document.querySelector('#historyContent .ev-ex-row[data-ev-open]').click()); await pg.waitForTimeout(300);
  conferir('histórico por série continua (18/14/14/14)', await pg.evaluate(() => /18 kg[\s\S]*14 kg[\s\S]*14 kg[\s\S]*14 kg/.test(document.getElementById('evOpenDetail')?.innerText || '')));
  await c.close();
  // 2) Exemplos do Tiago: 15/15/15 → 15/16/15 sobe; → 15/15/12 cai.
  ({pg, c} = await abrir('/335.html', [sessao(HOJE - 7 * DIA, [15, 15, 15], [30, 30, 30]), sessao(HOJE, [15, 16, 15], [30, 30, 30])]));
  r = await resumo(pg);
  conferir('15/15/15 → 15/16/15: ▲ +0,3 verde', igual(r['Supino Inclinado com Halteres'], ['Média inicial: 15 kg', 'Média atual: 15,3 kg', 'Evolução: ▲ +0,3 kg [up]']), JSON.stringify(r['Supino Inclinado com Halteres']));
  conferir('tríceps igual: 0 kg cinza', igual(r['Tríceps na Polia com Corda'], ['Média inicial: 30 kg', 'Média atual: 30 kg', 'Evolução: 0 kg [flat]']), JSON.stringify(r['Tríceps na Polia com Corda']));
  await pg.locator('#historyContent .ev-ex-row').first().screenshot({path: SHOTS + '/335-sobe.png'}); await c.close();
  ({pg, c} = await abrir('/335.html', [sessao(HOJE - 7 * DIA, [15, 15, 15], [30, 30, 30]), sessao(HOJE, [15, 15, 12], [30, 30, 30])]));
  r = await resumo(pg);
  conferir('15/15/15 → 15/15/12: Regressão ▼ −1 vermelho', igual(r['Supino Inclinado com Halteres'], ['Média inicial: 15 kg', 'Média atual: 14 kg', 'Regressão: ▼ −1 kg [down]']), JSON.stringify(r['Supino Inclinado com Halteres']));
  await pg.locator('#historyContent .ev-ex-row').first().screenshot({path: SHOTS + '/335-cai.png'}); await c.close();
  // 3) Mais séries com menos peso não conta como evolução (a soma contaria).
  ({pg, c} = await abrir('/335.html', [sessao(HOJE - 7 * DIA, [15, 15, 15], [30, 30, 30]), sessao(HOJE, [14, 14, 14, 14], [30, 30, 30])]));
  r = await resumo(pg);
  conferir('15×3 → 14×4: Regressão ▼ −1 (não sobe por ter mais séries)', igual(r['Supino Inclinado com Halteres'], ['Média inicial: 15 kg', 'Média atual: 14 kg', 'Regressão: ▼ −1 kg [down]']), JSON.stringify(r['Supino Inclinado com Halteres']));
  await c.close();
  // 4) Série não concluída fica fora; primeira média fica fixa mesmo com filtro de 1 mês.
  ({pg, c} = await abrir('/335.html', [sessao(HOJE - 120 * DIA, [10, 12, 14], [20, 20, 20]), sessao(HOJE, [20, 20, 5], [30, 30, 30], [true, true, false])]));
  await pg.evaluate(() => { evPeriod = '1m'; renderHistory(); }); await pg.waitForTimeout(400);
  r = await resumo(pg);
  conferir('série não feita fora da média; inicial de 4 meses atrás com filtro 1 mês: 12 → 20 ▲ +8', igual(r['Supino Inclinado com Halteres'], ['Média inicial: 12 kg', 'Média atual: 20 kg', 'Evolução: ▲ +8 kg [up]']), JSON.stringify(r['Supino Inclinado com Halteres']));
  // 5) Aba Repetições não muda.
  await pg.evaluate(() => { evChangeTab('repeticoes'); }); await pg.waitForTimeout(400);
  r = await resumo(pg);
  conferir('aba Repetições continua como antes', (r['Supino Inclinado com Halteres'] || []).every(t => /no período/.test(t)), JSON.stringify(r['Supino Inclinado com Halteres']));
  await c.close();
  // 6) Antes (1.12.334): maior carga, 18/18/0 no caso do print.
  ({pg, c} = await abrir('/334.html', [sessao(HOJE, [18, 14, 14, 14], [30, 30, 35])]));
  r = await resumo(pg);
  conferir('1.12.334 (antes): Primeira 18, atual 18, 0', igual(r['Supino Inclinado com Halteres'], ['Primeira carga: 18 kg', 'Carga atual: 18 kg', 'Evolução: 0 kg [flat]']), JSON.stringify(r['Supino Inclinado com Halteres']));
  await c.close();
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

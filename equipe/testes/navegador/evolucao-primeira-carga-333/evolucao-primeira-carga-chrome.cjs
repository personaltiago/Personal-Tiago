'use strict';
// Teste do 1.12.333 (Evolução: primeira carga de todo o histórico, carga atual e evolução), com o 1.12.332 como comparação.
// Página real do aluno, dados FICTÍCIOS, sem rede. Uso: node equipe/testes/navegador/evolucao-primeira-carga-333/evolucao-primeira-carga-chrome.cjs [pasta]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t333';
const P333 = 'AgendaPersonal-1.12.333-Evolucao-Primeira-Carga-Para-Revisar.agenda.json', P332 = 'AgendaPersonal-1.12.332-Bloqueio-Atraso-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const DIA = 86400000, HOJE = new Date('2026-12-02T09:00:00-04:00').getTime();
const sessao = (quando, crucifixo, triceps) => ({id: 'w1', startedAt: quando - 3600000, finishedAt: quando, durationMs: 3000000,
  exerciseRecords: [{name: 'Crucifixo Máquina', sets: 3, loads: crucifixo, done: [true, true, true]}, {name: 'Tríceps na Polia com Corda', sets: 3, loads: triceps, done: [true, true, true]}]});
const treino = {id: 'w1', name: 'Treino A', exercises: [{name: 'Crucifixo Máquina', sets: 3, reps: '12'}, {name: 'Tríceps na Polia com Corda', sets: 3, reps: '12'}, {name: 'Supino Reto', sets: 3, reps: '10'}]};
(async () => {
  const p333 = JSON.parse(fs.readFileSync(path.join(RAIZ, P333), 'utf8')), p332 = JSON.parse(fs.readFileSync(path.join(RAIZ, P332), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  const html = p333.files['index.html'], i = html.indexOf('<script id="ap-evolucao-primeira-carga">');
  conferir('versão e sequência', p333.version === '1.12.333' && p333.sequence === 439 && !('agendaSignature' in p333));
  conferir('só index.html muda, com um bloco novo', Object.keys(p332.files).every(f => f === 'index.html' || p333.files[f] === p332.files[f]) && html.slice(0, i) + html.slice(html.indexOf('</script>', i) + 9) === p332.files['index.html']);
  const paginas = {'/333.html': html, '/332.html': p332.files['index.html']};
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
  const resumo = pg => pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('#historyContent .ev-ex-row')].map(r => [r.querySelector('.ev-ex-main strong').textContent, [...r.querySelectorAll('.ev-ex-stat')].map(s => s.querySelector('small').textContent + ': ' + s.querySelector('b').textContent)])));
  // 1) Só o treino de hoje (o caso do print): 40/50/55 no Crucifixo Máquina.
  let {pg, c} = await abrir('/333.html', [sessao(HOJE, [40, 50, 55], [30, 30, 35])]);
  let r = await resumo(pg);
  conferir('primeiro treino: Primeira carga 40, Carga atual 55, Evolução +15', JSON.stringify(r['Crucifixo Máquina']) === JSON.stringify(['Primeira carga: 40 kg', 'Carga atual: 55 kg', 'Evolução: +15 kg']), JSON.stringify(r['Crucifixo Máquina']));
  conferir('tríceps: 30 → 35 = +5', JSON.stringify(r['Tríceps na Polia com Corda']) === JSON.stringify(['Primeira carga: 30 kg', 'Carga atual: 35 kg', 'Evolução: +5 kg']), JSON.stringify(r['Tríceps na Polia com Corda']));
  conferir('exercício sem registro mostra —', JSON.stringify(r['Supino Reto']) === JSON.stringify(['Primeira carga: —', 'Carga atual: —', 'Evolução: —']), JSON.stringify(r['Supino Reto']));
  conferir('evolução positiva em verde (classe up)', await pg.evaluate(() => document.querySelector('#historyContent .ev-ex-row .ev-ex-stat:nth-child(3) b').classList.contains('up')));
  await pg.evaluate(() => document.querySelector('#historyContent .ev-ex-row[data-ev-open]').click()); await pg.waitForTimeout(300);
  conferir('histórico por série continua (40/50/55)', await pg.evaluate(() => /40 kg[\s\S]*50 kg[\s\S]*55 kg/.test(document.getElementById('evOpenDetail')?.innerText || '')));
  await pg.screenshot({path: SHOTS + '/333-primeiro-treino.png', fullPage: false});
  await c.close();
  // 2) Treino antigo (há 4 meses) e o de hoje, com filtro "1 mês": a primeira carga continua a de 4 meses atrás.
  ({pg, c} = await abrir('/333.html', [sessao(HOJE - 120 * DIA, [30, 35, 35], [20, 25, 25]), sessao(HOJE, [40, 50, 55], [30, 30, 35])]));
  await pg.evaluate(() => { evPeriod = '1m'; renderHistory(); }); await pg.waitForTimeout(400);
  r = await resumo(pg);
  conferir('filtro de 1 mês não muda a primeira carga (30 de 4 meses atrás) → +25', JSON.stringify(r['Crucifixo Máquina']) === JSON.stringify(['Primeira carga: 30 kg', 'Carga atual: 55 kg', 'Evolução: +25 kg']), JSON.stringify(r['Crucifixo Máquina']));
  // Treino mais recente mais fraco: a evolução mostra o que é (pode cair).
  await c.close();
  ({pg, c} = await abrir('/333.html', [sessao(HOJE - 10 * DIA, [40, 50, 60], [30, 30, 35]), sessao(HOJE, [40, 45, 50], [30, 30, 35])]));
  r = await resumo(pg);
  conferir('carga atual é a do treino mais recente (50), não a maior de todas', JSON.stringify(r['Crucifixo Máquina']) === JSON.stringify(['Primeira carga: 40 kg', 'Carga atual: 50 kg', 'Evolução: +10 kg']), JSON.stringify(r['Crucifixo Máquina']));
  // 3) Aba Repetições não muda.
  await pg.evaluate(() => { evChangeTab('repeticoes'); }); await pg.waitForTimeout(400);
  r = await resumo(pg);
  conferir('aba Repetições continua como antes', (r['Crucifixo Máquina'] || []).every(t => /no período/.test(t)), JSON.stringify(r['Crucifixo Máquina']));
  await c.close();
  // 4) Antes (1.12.332): mostrava 55 / 55 / 0.
  ({pg, c} = await abrir('/332.html', [sessao(HOJE, [40, 50, 55], [30, 30, 35])]));
  r = await resumo(pg);
  conferir('1.12.332 (antes): Primeira no período 55, variação 0', JSON.stringify(r['Crucifixo Máquina']) === JSON.stringify(['Primeira no período: 55 kg', 'Última no período: 55 kg', 'Variação no período: 0 kg']), JSON.stringify(r['Crucifixo Máquina']));
  await c.close();
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

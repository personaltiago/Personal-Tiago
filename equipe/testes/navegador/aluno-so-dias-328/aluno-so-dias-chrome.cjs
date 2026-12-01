'use strict';
// Teste no Chrome do 1.12.328 (Meus treinos do aluno só por dia da semana), com o 1.12.327 como comparação. Sozinho: lê os
// pacotes da raiz e serve a página real do aluno num servidor local. Aluno e ficha FICTÍCIOS; sem rede, Firebase nem aparelho.
// Uso: node equipe/testes/navegador/aluno-so-dias-328/aluno-so-dias-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t328';
const P328 = 'AgendaPersonal-1.12.328-Aluno-So-Dias-Para-Revisar.agenda.json', P327 = 'AgendaPersonal-1.12.327-Dupla-Com-Nomes-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const ex = n => ({id: 'e' + n, name: 'Exercício ' + n, muscles: 'Glúteo', rows: [{reps: '12', load: null, rest: 60}]});
// Ficha antiga em sequência (como a do print): 3 treinos sem dia; e uma com 9 treinos para ver os sem dia.
const area = nomes => ({enabled: true, plans: [{id: 'p1', name: 'Emagrecimento', organization: 'sequence', days: nomes.map((n, i) => ({id: 'd' + i, name: n, weekday: null, exercises: [ex(i)]}))}]});
const TRES = area(['DIA A - Quadríceps', 'DIA B - Peito e costas', 'DIA C - Posterior']);
const NOVE = area(['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9']);
(async () => {
  const p328 = JSON.parse(fs.readFileSync(path.join(RAIZ, P328), 'utf8')), p327 = JSON.parse(fs.readFileSync(path.join(RAIZ, P327), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', p328.version === '1.12.328' && p328.sequence === 434 && !('agendaSignature' in p328));
  conferir('só index.html muda', Object.keys(p327.files).every(f => f === 'index.html' || p328.files[f] === p327.files[f]));
  const paginas = {'/328.html': p328.files['index.html'], '/327.html': p327.files['index.html']};
  const servidor = http.createServer((req, res) => { const c = paginas[req.url.split('?')[0]]; if (c === undefined) { res.writeHead(404); return res.end(); } res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(c); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const meusTreinos = async (url, a, foto) => {
    const ctx = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    const pg = await ctx.newPage(); await pg.clock.setFixedTime(new Date('2026-12-01T13:00:00-04:00'));
    pg.on('pageerror', e => erros.push(url + ': ' + e.message));
    await pg.goto(BASE + url); await pg.waitForTimeout(600);
    const v = await pg.evaluate(a => {
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluno-teste', area: a}; window.dispatchEvent(new Event('ap-student-ready'));
      APstudentStorage.setItem(modeStorageKey(), 'letters'); // o aluno tinha escolhido "Treinos A–E" antes
      openWorkouts(); renderWorkouts();
      const sw = document.querySelector('.ws-view-switch'), cards = document.getElementById('wsCards');
      return {seletor: !!sw && getComputedStyle(sw).display !== 'none' && !sw.hidden, titulos: [...cards.querySelectorAll('.ws-card-text strong')].map(s => s.textContent),
        letras: /Treino [A-Z]\b/.test(cards.innerText), semDia: [...cards.querySelectorAll('.ap-week-unscheduled .ws-card-text em')].map(s => s.textContent), cartoes: cards.querySelectorAll('.ws-card').length};
    }, a);
    if (foto) await pg.screenshot({path: SHOTS + '/' + foto});
    await ctx.close(); return v;
  };
  let v = await meusTreinos('/328.html', TRES, '328-meus-treinos.png');
  conferir('sem o seletor "Treinos A–E / Seg. a sex.", mesmo com A–E escolhido antes', v.seletor === false);
  conferir('cartões por dia: Segunda, Terça, Quarta', JSON.stringify(v.titulos) === JSON.stringify(['Segunda-feira', 'Terça-feira', 'Quarta-feira']), JSON.stringify(v.titulos));
  conferir('nenhum "Treino A/B/C" nos cartões', v.letras === false);
  v = await meusTreinos('/328.html', NOVE);
  conferir('9 treinos: todos aparecem (7 nos dias, 2 em "Sem dia definido")', v.cartoes === 9 && JSON.stringify(v.semDia) === JSON.stringify(['T8', 'T9']), JSON.stringify(v));
  conferir('9 treinos: sem "Treino A/B/C"', v.letras === false);
  v = await meusTreinos('/327.html', TRES, '327-meus-treinos.png');
  conferir('1.12.327 (antes): reproduz o print — seletor e "Treino A"', v.seletor === true && v.letras === true, JSON.stringify(v));
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

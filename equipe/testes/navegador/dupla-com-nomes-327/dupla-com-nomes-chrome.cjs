'use strict';
// Teste no Chrome do 1.12.327 (treino em dupla com os nomes dos alunos), com o 1.12.326 como comparação. Sozinho: lê os
// pacotes da raiz e serve as páginas reais num servidor local. Aluno, ficha e ponte Android FICTÍCIOS (a ponte só registra as
// chamadas). Não usa rede, Firebase, aparelho nem dado de aluno real. O toque real dos avisos só se confere no aparelho.
// Uso: node equipe/testes/navegador/dupla-com-nomes-327/dupla-com-nomes-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..');
const SHOTS = process.argv[2] || '/tmp/t327';
const P327 = 'AgendaPersonal-1.12.327-Dupla-Com-Nomes-Para-Revisar.agenda.json';
const P326 = 'AgendaPersonal-1.12.326-Descanso-Aluno-Fora-Do-App-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };

// Ponte Android de mentira: as duas vagas de intervalo do APK, só registrando as chamadas.
const androidFalso = () => {
  const r = window.__ponte = {professor: [], aluno: [], cancelProfessor: 0, cancelAluno: []};
  window.Android = {
    getTimerOverlayStatus: () => JSON.stringify({showing: false, dismissed: false, kind: ''}),
    startWorkoutRest: json => { r.professor.push(JSON.parse(json)); return true; },
    cancelWorkoutRest: () => { r.cancelProfessor++; return true; },
    startStudentRest: (deadline, texto) => { r.aluno.push({deadline, texto}); return true; },
    cancelStudentRest: deadline => { r.cancelAluno.push(deadline); },
    syncLessonAlarms: () => true,
  };
};
const ex = (id, name, rest) => ({id, name, sets: '3', reps: '12', load: '20', rest, muscle: 'Glúteo', category: 'Musculação', notes: 'Desça devagar e suba controlando.'});
const ESTADO = {
  students: [{id: 'ana', name: 'Ana Teste', studentType: 'presencial', firebaseUid: ''}],
  lessons: [], occurrenceStatus: {}, payments: [], history: [], workoutExecutions: [], workoutDrafts: {},
  workoutPlans: [{id: 'p1', studentId: 'ana', name: 'Ficha A', organization: 'week', visibility: 'always', startDate: '2026-11-01', days: [
    {id: 'd1', name: 'Glúteo', weekday: 1, exercises: [ex('e1', 'Agachamento', '60s'), ex('e2', 'Elevação pélvica', '45s')]}]}],
};

(async () => {
  const pacote = f => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
  const p327 = pacote(P327), p326 = pacote(P326);
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', p327.version === '1.12.327' && p327.sequence === 433 && !('agendaSignature' in p327));
  conferir('só professor.html muda', Object.keys(p326.files).every(f => f === 'professor.html' || p327.files[f] === p326.files[f]) && Object.keys(p327.files).length === Object.keys(p326.files).length);

  const paginas = {'/327.html': p327.files['professor.html'], '/326.html': p326.files['professor.html']};
  const servidor = http.createServer((req, res) => {
    const corpo = paginas[req.url.split('?')[0]];
    if (corpo === undefined) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(corpo);
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const novaPagina = async (url, rotulo, android) => {
    const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    const pg = await ctx.newPage();
    await pg.clock.install({time: new Date('2026-12-07T09:00:00-04:00')});
    pg.on('pageerror', e => erros.push(rotulo + ': ' + e.message));
    pg.on('dialog', d => d.accept());
    await pg.addInitScript(e => {
      if (!localStorage.getItem('agendaPersonalTL_v1')) localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(e));
      window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
    }, ESTADO);
    if (android) await pg.addInitScript(androidFalso);
    await pg.goto(BASE + url); await pg.clock.runFor(900);
    await pg.evaluate(() => { showScreen('workouts'); openWorkoutStudent('ana'); selectWorkoutPlan('p1'); openWorkoutDay('d1'); });
    await pg.clock.runFor(300);
    return {ctx, pg};
  };
  const ler = pg => pg.evaluate(() => {
    const root = document.getElementById('workoutDayContent'), q = s => root.querySelector(s);
    const alternar = q('[onclick="expandWorkoutExercises()"]'), recolher = q('[onclick="collapseWorkoutExercises()"]'), dupla = q('.ap-dupla-toggle');
    const visiveis = [...root.querySelectorAll('.ap-instruction-copy')].filter(b => !b.hidden).length;
    const acoes = alternar ? [...alternar.parentElement.children].filter(b => getComputedStyle(b).display !== 'none').map(b => b.textContent.trim()) : [];
    const faixa = document.getElementById('apDuplaRest');
    return {alternar: alternar?.textContent.trim(), recolherOculto: !!recolher && getComputedStyle(recolher).display === 'none', dupla: dupla?.textContent.trim(), duplaPressionado: dupla?.getAttribute('aria-pressed'),
      acoes, visiveis, total: root.querySelectorAll('.ap-instruction-copy').length,
      gatilhos: [...root.querySelectorAll('.workout-rest-trigger[data-exercise-id], .ap-dupla-rest-trigger')].map(b => b.textContent.trim()),
      linhas: root.querySelectorAll('.ap-dupla-row').length,
      faixa: faixa && !faixa.hidden ? faixa.innerText.replace(/\s+/g, ' ').trim() : '', rest1: state.workoutRest ? {exercise: state.workoutRest.exercise, endAt: state.workoutRest.endAt} : null,
      cabe: document.documentElement.scrollWidth <= innerWidth + 1};
  });

  const janela = pg => pg.evaluate(() => { const d = document.getElementById('apDuplaDialog'); const vis = !!d && getComputedStyle(d).display !== 'none' && (d.classList.contains('open') || d.offsetParent !== null || getComputedStyle(d).visibility !== 'hidden');
    return d ? {aberta: vis, nome1: d.querySelector('#apDuplaNome1').value, nome2: d.querySelector('#apDuplaNome2').value, salvar: d.querySelector('#apDuplaSalvar').textContent, desligarOculto: d.querySelector('#apDuplaDesligar').hidden} : null; });
  const tocarDupla = pg => pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-toggle').click());
  const preencher = (pg, a, b) => pg.evaluate(([a, b]) => { document.getElementById('apDuplaNome1').value = a; document.getElementById('apDuplaNome2').value = b; document.getElementById('apDuplaForm').requestSubmit(); }, [a, b]);

  const {ctx, pg} = await novaPagina('/327.html', 'professor 327', true);
  await pg.evaluate(() => startWorkoutSession()); await pg.clock.runFor(6000); // deixa o aviso de início sumir antes da captura
  let v = await ler(pg);
  conferir('treino iniciado: dupla desligada, um intervalo por exercício', v.dupla === 'Dupla' && JSON.stringify(v.gatilhos) === JSON.stringify(['◷ Intervalo: 60s', '◷ Intervalo: 45s']));
  await tocarDupla(pg); await pg.clock.runFor(300);
  let j = await janela(pg);
  conferir('tocar em Dupla abre a janela dos nomes', j?.aberta === true && j.salvar === 'Ativar dupla' && j.desligarOculto === true, JSON.stringify(j));
  conferir('o primeiro nome já vem com o aluno da ficha; o segundo em branco', j.nome1 === 'Ana' && j.nome2 === '', JSON.stringify(j));
  await pg.screenshot({path: SHOTS + '/327-janela-nomes.png'});
  await preencher(pg, 'Ana', 'Bia'); await pg.clock.runFor(300); v = await ler(pg);
  conferir('com os nomes: botão "Dupla: Ana e Bia"', v.dupla === 'Dupla: Ana e Bia' && v.duplaPressionado === 'true', v.dupla);
  conferir('botões de intervalo com os nomes', JSON.stringify(v.gatilhos) === JSON.stringify(['◷ Ana: 60s', '◷ Bia: 60s', '◷ Ana: 45s', '◷ Bia: 45s']) && v.linhas === 2, JSON.stringify(v.gatilhos));
  await pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-rest-trigger').click()); await pg.clock.runFor(600);
  let ponte = await pg.evaluate(() => window.__ponte); v = await ler(pg);
  conferir('Bia: aviso do Android com o nome dela', ponte.aluno.length === 1 && ponte.aluno[0].texto === 'Bia · Agachamento', JSON.stringify(ponte.aluno));
  conferir('faixa da Bia com o nome', /^BIA Agachamento (1:00|0:59)/.test(v.faixa), v.faixa);
  await pg.clock.runFor(5000);
  await pg.evaluate(() => document.querySelector('#workoutDayContent .workout-rest-trigger[data-exercise-id]').click()); await pg.clock.runFor(600);
  await pg.evaluate(() => closeDialog('workoutRestDialog')); await pg.clock.runFor(600);
  const flutuante = await pg.evaluate(() => { const w = document.getElementById('apRestFloating'); return w && !w.hidden ? w.innerText.replace(/\s+/g, ' ').trim() : ''; });
  conferir('contagem da Ana com o nome dela', /^ANA /.test(flutuante), flutuante);
  await pg.screenshot({path: SHOTS + '/327-dupla-com-nomes.png'});
  {
    const antes = await pg.evaluate(() => { const g = document.querySelector('#apDuplaRest .ap-rest-grip').getBoundingClientRect(), f = document.getElementById('apDuplaRest').getBoundingClientRect(); return {gx: g.left + g.width / 2, gy: g.top + g.height / 2, top: f.top, left: f.left}; });
    conferir('a faixa do segundo aluno tem a alça de arrastar', antes.gx > 0);
    await pg.mouse.move(antes.gx, antes.gy); await pg.mouse.down(); await pg.mouse.move(antes.gx + 40, antes.gy - 300, {steps: 6}); await pg.mouse.up(); await pg.clock.runFor(200);
    const depois = await pg.evaluate(() => { const f = document.getElementById('apDuplaRest').getBoundingClientRect(); return {top: f.top, left: f.left, salvo: sessionStorage.getItem('ap_dupla_rest_position_v1')}; });
    conferir('arrastar a alça move a faixa para onde soltar', Math.abs(depois.top - (antes.top - 300)) < 3 && Math.abs(depois.left - (antes.left + 40)) < 3 && !!depois.salvo, JSON.stringify({antes, depois}));
    await pg.evaluate(() => { const g = document.querySelector('#apDuplaRest .ap-rest-grip'); g.focus(); g.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true})); });
    const teclado = await pg.evaluate(() => document.getElementById('apDuplaRest').getBoundingClientRect().top);
    conferir('setas do teclado também movem a faixa', Math.abs(teclado - (depois.top + 12)) < 2, teclado + ' vs ' + depois.top);
    const fora = await pg.evaluate(() => { const f = document.getElementById('apDuplaRest').getBoundingClientRect(); return f.left >= 0 && f.right <= innerWidth && f.top >= 0 && f.bottom <= innerHeight; });
    conferir('a faixa continua dentro da tela', fora);
    await pg.screenshot({path: SHOTS + '/327-faixa-arrastada.png'});
  }
  await tocarDupla(pg); await pg.clock.runFor(300); j = await janela(pg);
  conferir('com a dupla ligada, a janela mostra os nomes, "Salvar nomes" e "Desligar dupla"', j.aberta && j.nome1 === 'Ana' && j.nome2 === 'Bia' && j.salvar === 'Salvar nomes' && j.desligarOculto === false, JSON.stringify(j));
  await preencher(pg, 'Bia', 'Ana'); await pg.clock.runFor(300); v = await ler(pg);
  conferir('inverter os nomes troca os botões', v.dupla === 'Dupla: Bia e Ana' && v.gatilhos[0] === '◷ Bia: 60s' && v.gatilhos[1] === '◷ Ana: 60s', JSON.stringify(v.gatilhos));
  conferir('a contagem em andamento mantém o nome de quem foi iniciado', /^BIA /.test(v.faixa), v.faixa);
  await tocarDupla(pg); await pg.clock.runFor(200); await preencher(pg, '', ''); await pg.clock.runFor(300); v = await ler(pg);
  conferir('nomes em branco: "Aluno 1" e "Aluno 2"', v.dupla === 'Dupla ativada' && v.gatilhos[0] === '◷ Aluno 1: 60s' && v.gatilhos[1] === '◷ Aluno 2: 60s', JSON.stringify(v.gatilhos));
  await tocarDupla(pg); await pg.clock.runFor(200); await pg.evaluate(() => document.getElementById('apDuplaDesligar').click()); await pg.clock.runFor(300); v = await ler(pg);
  conferir('Desligar dupla volta a um intervalo por exercício', v.dupla === 'Dupla' && v.linhas === 0 && JSON.stringify(v.gatilhos) === JSON.stringify(['◷ Intervalo: 60s', '◷ Intervalo: 45s']));
  await tocarDupla(pg); await pg.clock.runFor(200); await preencher(pg, 'Ana', 'Bia'); await pg.clock.runFor(200);
  await pg.reload(); await pg.clock.runFor(900);
  await pg.evaluate(() => { showScreen('workouts'); openWorkoutStudent('ana'); selectWorkoutPlan('p1'); openWorkoutDay('d1'); }); await pg.clock.runFor(300); v = await ler(pg);
  conferir('recarregar o app no meio do treino mantém a dupla e os nomes', v.dupla === 'Dupla: Ana e Bia', v.dupla);
  await pg.evaluate(() => startWorkoutSession()); await pg.clock.runFor(400); v = await ler(pg);
  conferir('iniciar um treino: a dupla começa desligada e sem nomes', v.dupla === 'Dupla' && v.linhas === 0, v.dupla);
  conferir('nada passa da largura da tela', v.cabe);
  await ctx.close();
  {
    const {ctx, pg} = await novaPagina('/326.html', 'professor 326', true);
    await pg.evaluate(() => startWorkoutSession()); await pg.clock.runFor(300);
    await pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-toggle').click()); await pg.clock.runFor(300);
    const a = await pg.evaluate(() => [...document.querySelectorAll('#workoutDayContent .ap-dupla-rest-trigger, #workoutDayContent .workout-rest-trigger[data-exercise-id]')].map(b => b.textContent.trim()).slice(0, 2));
    conferir('1.12.326 (antes): Aluno 1 e Aluno 2, sem nomes', JSON.stringify(a) === JSON.stringify(['◷ Aluno 1: 60s', '◷ Aluno 2: 60s']), JSON.stringify(a));
    await ctx.close();
  }

  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await navegador.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Teste no Chrome do 1.12.325 (treino em dupla e botão único de instruções), com o 1.12.324 como comparação. Sozinho: lê os
// pacotes da raiz e serve as páginas reais num servidor local. Aluno, ficha e ponte Android FICTÍCIOS (a ponte só registra as
// chamadas). Não usa rede, Firebase, aparelho nem dado de aluno real. O toque real dos avisos só se confere no aparelho.
// Uso: node equipe/testes/navegador/treino-dupla-325/treino-dupla-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..');
const SHOTS = process.argv[2] || '/tmp/t325';
const P325 = 'AgendaPersonal-1.12.325-Treino-Em-Dupla-Para-Revisar.agenda.json';
const P324 = 'AgendaPersonal-1.12.324-Treinos-Por-Dia-Para-Revisar.agenda.json';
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
  const p325 = pacote(P325), p324 = pacote(P324);
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', p325.version === '1.12.325' && p325.sequence === 431 && !('agendaSignature' in p325));
  conferir('só professor.html muda', Object.keys(p324.files).every(f => f === 'professor.html' || p325.files[f] === p324.files[f]) && Object.keys(p325.files).length === Object.keys(p324.files).length);

  const paginas = {'/325.html': p325.files['professor.html'], '/324.html': p324.files['professor.html']};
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

  // ---------------------------------------------------------------- A. Instruções: botão único, começa oculto
  const {ctx, pg} = await novaPagina('/325.html', 'professor 325', true);
  let v = await ler(pg);
  conferir('instruções começam ocultas', v.total > 0 && v.visiveis === 0, v.visiveis + '/' + v.total);
  conferir('um botão só: "Mostrar instruções"; "Ocultar instruções" sumiu', v.alternar === 'Mostrar instruções' && v.recolherOculto);
  conferir('botão Dupla ao lado do de instruções', v.acoes[0] === 'Mostrar instruções' && v.acoes[1] === 'Dupla', JSON.stringify(v.acoes));
  await pg.evaluate(() => expandWorkoutExercises()); v = await ler(pg);
  conferir('tocar mostra todas e o botão vira "Ocultar instruções"', v.visiveis === v.total && v.alternar === 'Ocultar instruções');
  await pg.evaluate(() => expandWorkoutExercises()); v = await ler(pg);
  conferir('tocar de novo oculta todas e volta a "Mostrar instruções"', v.visiveis === 0 && v.alternar === 'Mostrar instruções');
  await pg.evaluate(() => expandWorkoutExercises());
  await pg.evaluate(() => startWorkoutSession()); await pg.clock.runFor(400); v = await ler(pg);
  conferir('ao iniciar o treino, as instruções voltam ocultas', v.visiveis === 0 && v.alternar === 'Mostrar instruções', v.visiveis + '/' + v.total);
  conferir('treino iniciado sem dupla: um intervalo por exercício', JSON.stringify(v.gatilhos) === JSON.stringify(['◷ Intervalo: 60s', '◷ Intervalo: 45s']), JSON.stringify(v.gatilhos));
  await pg.screenshot({path: SHOTS + '/325-sem-dupla.png'});

  // ---------------------------------------------------------------- B. Dupla: dois intervalos independentes
  await pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-toggle').click()); await pg.clock.runFor(200); v = await ler(pg);
  conferir('Dupla ativada', v.dupla === 'Dupla ativada' && v.duplaPressionado === 'true');
  conferir('cada exercício: Aluno 1 e Aluno 2 lado a lado', JSON.stringify(v.gatilhos) === JSON.stringify(['◷ Aluno 1: 60s', '◷ Aluno 2: 60s', '◷ Aluno 1: 45s', '◷ Aluno 2: 45s']) && v.linhas === 2, JSON.stringify(v.gatilhos));
  const t0 = await pg.evaluate(() => Date.now());
  await pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-rest-trigger').click()); await pg.clock.runFor(600);
  let ponte = await pg.evaluate(() => window.__ponte); v = await ler(pg);
  conferir('Aluno 2: usa a segunda vaga do Android, com o tempo da ficha', ponte.aluno.length === 1 && ponte.aluno[0].texto === 'Aluno 2 · Agachamento' && Math.abs(ponte.aluno[0].deadline - (t0 + 60000)) < 1000, JSON.stringify(ponte.aluno));
  conferir('Aluno 2: não mexe no intervalo do Aluno 1', ponte.professor.length === 0 && v.rest1 === null);
  conferir('faixa "ALUNO 2" com a contagem', /^ALUNO 2 Agachamento (1:00|0:59)/.test(v.faixa), v.faixa);
  await pg.clock.runFor(20000);
  await pg.evaluate(() => { document.querySelector('#workoutDayContent .workout-rest-trigger[data-exercise-id]').click(); });
  await pg.clock.runFor(600);
  await pg.evaluate(() => closeDialog('workoutRestDialog')); await pg.clock.runFor(600);
  ponte = await pg.evaluate(() => window.__ponte); v = await ler(pg);
  conferir('Aluno 1: o intervalo de sempre (primeira vaga do Android), 60 s', ponte.professor.length === 1 && v.rest1?.exercise === 'Agachamento' && Math.abs(v.rest1.endAt - (t0 + 21200 + 60000)) < 1500, JSON.stringify(v.rest1));
  conferir('os dois contando ao mesmo tempo, Aluno 2 termina antes', /ALUNO 2 Agachamento 0:(39|40)/.test(v.faixa) && ponte.cancelAluno.length === 0, v.faixa);
  const flutuante = await pg.evaluate(() => { const w = document.getElementById('apRestFloating'); return w && !w.hidden ? w.innerText.replace(/\s+/g, ' ').trim() : ''; });
  conferir('cronômetro do Aluno 1 rotulado "ALUNO 1"', /ALUNO 1/.test(flutuante), flutuante);
  const sobreposicao = await pg.evaluate(() => { const a = document.getElementById('apDuplaRest').getBoundingClientRect(), b = document.getElementById('apRestFloating').getBoundingClientRect(); return a.bottom <= b.top || b.bottom <= a.top; });
  conferir('as duas faixas não se sobrepõem', sobreposicao);
  await pg.screenshot({path: SHOTS + '/325-dupla-dois-intervalos.png'});
  await pg.clock.runFor(40000); v = await ler(pg);
  conferir('Aluno 2 termina primeiro: "Volta a treinar", Aluno 1 continua', /ALUNO 2 Volta a treinar/.test(v.faixa) && v.rest1 && v.rest1.endAt > await pg.evaluate(() => Date.now()), v.faixa);
  await pg.screenshot({path: SHOTS + '/325-aluno2-terminou.png'});
  await pg.clock.runFor(9000); v = await ler(pg);
  conferir('a faixa do Aluno 2 some depois do aviso', v.faixa === '');
  await pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-rest-trigger').click()); await pg.clock.runFor(300);
  await pg.evaluate(() => document.querySelector('#apDuplaRest .ap-dupla-rest-stop').click()); await pg.clock.runFor(300);
  ponte = await pg.evaluate(() => window.__ponte); v = await ler(pg);
  conferir('X encerra o Aluno 2 e cancela o aviso no Android', v.faixa === '' && ponte.cancelAluno.length === 1);
  const semAuto = await pg.evaluate(() => { const antes = state.workoutRest?.endAt; const fn = window.APTreinoDupla.active(); return {fn, antes}; });
  conferir('dupla ativa exposta ao intervalo automático das séries', semAuto.fn === true);
  await pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-toggle').click()); await pg.clock.runFor(200); v = await ler(pg);
  conferir('desligar a dupla volta a um intervalo por exercício', v.dupla === 'Dupla' && JSON.stringify(v.gatilhos) === JSON.stringify(['◷ Intervalo: 60s', '◷ Intervalo: 45s']) && v.linhas === 0);
  conferir('nada passa da largura da tela', v.cabe);
  await ctx.close();

  // ---------------------------------------------------------------- C. Sem Android (navegador): Aluno 2 conta no app
  {
    const {ctx, pg} = await novaPagina('/325.html', 'professor 325 web', false);
    await pg.evaluate(() => { startWorkoutSession(); }); await pg.clock.runFor(300);
    await pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-toggle').click()); await pg.clock.runFor(200);
    await pg.evaluate(() => document.querySelector('#workoutDayContent .ap-dupla-rest-trigger').click()); await pg.clock.runFor(61000);
    const r = await pg.evaluate(() => ({faixa: document.getElementById('apDuplaRest').innerText.replace(/\s+/g, ' ').trim(), rest: window.APTreinoDupla.rest()}));
    conferir('sem Android: Aluno 2 conta no app e avisa ao terminar', r.rest?.native === false && r.rest?.notified === true && /Volta a treinar/.test(r.faixa), JSON.stringify(r.rest));
    await ctx.close();
  }

  // ---------------------------------------------------------------- D. Comparação: 1.12.324 (antes)
  {
    const {ctx, pg} = await novaPagina('/324.html', 'professor 324', true);
    const a = await pg.evaluate(() => [...document.querySelectorAll('#workoutDayContent .ap-instruction-bulk')].map(b => b.textContent.trim()));
    conferir('1.12.324 (antes): dois botões, Mostrar e Ocultar', JSON.stringify(a) === JSON.stringify(['Mostrar instruções', 'Ocultar instruções']), JSON.stringify(a));
    await ctx.close();
  }

  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await navegador.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

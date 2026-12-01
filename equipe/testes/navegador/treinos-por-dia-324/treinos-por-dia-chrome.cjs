'use strict';
// Teste no Chrome do 1.12.324 (treinos por dia da semana), com o 1.12.323 como comparação. Sozinho: lê os pacotes da
// raiz e serve as páginas reais num servidor local, com relógio fixo. Aluno e ficha FICTÍCIOS. Não usa rede, Firebase,
// aparelho nem dado de aluno real.
// Uso: node equipe/testes/navegador/treinos-por-dia-324/treinos-por-dia-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..');
const SHOTS = process.argv[2] || '/tmp/t324';
const P324 = 'AgendaPersonal-1.12.324-Treinos-Por-Dia-Para-Revisar.agenda.json';
const P323 = 'AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };

// Ficha antiga em "Sequência A / B / C", sem dia nos treinos (o caso do aluno do print do Tiago).
const exercicio = n => ({id: 'e' + n, name: 'Exercício ' + n, muscles: 'Glúteo', rows: [{reps: '12', load: null, rest: 60}]});
const areaSequencia = {enabled: true, plans: [{id: 'p1', name: 'Ficha', organization: 'sequence',
  days: ['Glúteo', 'Costas', 'Pernas'].map((n, i) => ({id: 'd' + i, name: n, weekday: null, minutes: 0, exercises: [exercicio(i)]}))}]};

(async () => {
  const pacote = f => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
  const p324 = pacote(P324), p323 = pacote(P323);
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', p324.version === '1.12.324' && p324.sequence === 430 && !('agendaSignature' in p324));
  conferir('só index.html e professor.html mudam', Object.keys(p323.files).every(f => ['index.html', 'professor.html'].includes(f) || p324.files[f] === p323.files[f]));

  const paginas = {};
  for (const [v, p] of [['324', p324], ['323', p323]]) for (const f of ['index.html', 'professor.html']) paginas['/' + v + '-' + f] = p.files[f];
  const servidor = http.createServer((req, res) => {
    const corpo = paginas[req.url.split('?')[0]];
    if (corpo === undefined) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(corpo);
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const novaPagina = async (url, rotulo, quando) => {
    const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    const pg = await ctx.newPage();
    if (quando) await pg.clock.setFixedTime(new Date(quando));
    pg.on('pageerror', e => erros.push(rotulo + ': ' + e.message));
    pg.on('dialog', d => d.accept());
    await pg.goto(BASE + url); await pg.waitForTimeout(700);
    return {ctx, pg};
  };

  // ---------------------------------------------------------------- A. App do aluno: cartão da tela inicial
  const cartao = async (versao, quando, foto) => {
    const {ctx, pg} = await novaPagina('/' + versao + '-index.html', 'aluno ' + versao, quando);
    const v = await pg.evaluate(area => {
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluno-teste', area};
      let aberto = null; window.openExerciseHub = id => { aberto = id; };
      renderWeekOnHome();
      const home = document.getElementById('studentHome');
      const titulo = document.getElementById('homeTodayTitle').textContent.trim();
      const nome = home.querySelector('.home-today [data-training-name]')?.textContent.trim();
      homeAction('Iniciar treino');
      return {titulo, nome, aberto, lista: APStudentModel.workouts(area).map(w => [w.name, w.weekday])};
    }, areaSequencia);
    if (foto) {
      await pg.evaluate(() => { if (typeof route === 'function') try { route('home'); } catch (_) {} });
      await pg.waitForTimeout(300);
      await pg.screenshot({path: SHOTS + '/' + foto});
    }
    await ctx.close();
    return v;
  };
  const quarta = '2026-12-02T09:00:00-04:00', sabado = '2026-12-05T09:00:00-04:00', segunda = '2026-12-07T09:00:00-04:00';
  {
    const v = await cartao('324', quarta, '324-aluno-quarta.png');
    conferir('324 quarta: lista do aluno com dias pela ordem (Glúteo seg, Costas ter, Pernas qua)', JSON.stringify(v.lista) === JSON.stringify([['Glúteo', 1], ['Costas', 2], ['Pernas', 3]]), JSON.stringify(v.lista));
    conferir('324 quarta: cartão "Treino de hoje" com Pernas', v.titulo === 'Treino de hoje' && v.nome === 'Pernas', v.titulo + ' / ' + v.nome);
    conferir('324 quarta: Iniciar treino abre Pernas', v.aberto === 'p1:d2' || /d2$/.test(String(v.aberto)), String(v.aberto));
  }
  {
    const v = await cartao('324', segunda);
    conferir('324 segunda: "Treino de hoje" com Glúteo', v.titulo === 'Treino de hoje' && v.nome === 'Glúteo', v.titulo + ' / ' + v.nome);
  }
  {
    const v = await cartao('324', sabado, '324-aluno-sabado.png');
    conferir('324 sábado: cartão mostra o próximo, "Próximo treino · Segunda" com Glúteo', v.titulo === 'Próximo treino · Segunda' && v.nome === 'Glúteo', v.titulo + ' / ' + v.nome);
    conferir('324 sábado: Iniciar treino abre Glúteo', /d0$/.test(String(v.aberto)), String(v.aberto));
  }
  {
    const v = await cartao('323', quarta, '323-aluno-quarta.png');
    conferir('323 (antes) quarta: reproduz o print — "Sua ficha de treino" com o 1º treino', v.titulo === 'Sua ficha de treino' && v.nome === 'Glúteo', v.titulo + ' / ' + v.nome);
  }

  // ---------------------------------------------------------------- B. App do professor: ficha e editor
  {
    const {ctx, pg} = await novaPagina('/324-professor.html', 'professor 324');
    const v = await pg.evaluate(() => {
      const plano = {id: 'p1', studentId: 's1', name: 'Ficha', organization: 'sequence', archived: false, visibility: 'always', startDate: '2026-11-01',
        days: [{id: 'd0', name: 'Glúteo', exercises: []}, {id: 'd1', name: 'Costas', weekday: 5, exercises: []}, {id: 'd2', name: 'Pernas', weekday: null, exercises: []}]};
      const n = normalizeState({workoutPlans: [plano]}).workoutPlans[0];
      const sel = document.getElementById('workoutPlanOrganization');
      return {org: n.organization, dias: n.days.map(d => d.weekday), nomes: n.days.map(d => d.name), exercicios: n.days.every(d => Array.isArray(d.exercises)),
        opcoes: [...sel.options].map(o => o.value), campoOculto: sel.closest('label').hidden,
        rotulos: n.days.map(d => workoutDayLabel(n, d))};
    });
    conferir('normalização: ficha em sequência vira dia da semana', v.org === 'week');
    conferir('normalização: dia pela ordem só onde faltava (seg, sex mantida, qua)', JSON.stringify(v.dias) === JSON.stringify([1, 5, 3]), JSON.stringify(v.dias));
    conferir('normalização: nenhum treino apagado nem renomeado', JSON.stringify(v.nomes) === JSON.stringify(['Glúteo', 'Costas', 'Pernas']) && v.exercicios);
    conferir('ficha: só a opção Dia da semana, campo oculto', JSON.stringify(v.opcoes) === JSON.stringify(['week']) && v.campoOculto === true, JSON.stringify(v.opcoes));
    conferir('rótulos dos treinos por dia', JSON.stringify(v.rotulos) === JSON.stringify(['Segunda-feira', 'Sexta-feira', 'Quarta-feira']), JSON.stringify(v.rotulos));
    await ctx.close();
  }

  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await navegador.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Teste no Chromium da correção "professor-diagnostico-app" (só mede; pausa, app todo e anotações). Página real do professor na
// referência 1.12.395/501, dados fictícios.
// 1. Equivalência (relógio controlado): o mesmo roteiro SEM diagnóstico nenhum, com ele ligado e com ele pausado dá o mesmo envio a cada
//    aluno, os mesmos alarmes ao Android, o mesmo banco e as mesmas passadas dispensadas pela correção "Volta ao app sem repetição".
// 2. Uso real (toques de verdade): telas, toque lento, travada, erro, volta ao app, anotação com os passos, pausa que sobrevive a reabrir,
//    apagar, relatório sem nomes de alunos.
// CONTROLE: diagnóstico errado de propósito precisa ser reprovado na equivalência.
// Uso (da raiz): node equipe/testes/navegador/diagnostico-app/diagnostico-app-chrome.cjs [--telas <pasta>]
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../../..');
const L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs'));
const A = require(path.join(RAIZ, 'equipe/testes/desempenho-treino/correcao-a.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const lerJ = f => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
const DIAG = lerJ('AgendaPersonal-Professor-Diagnostico-App-Para-Revisar.agenda.json'), telas = opt('--telas');
process.chdir(RAIZ);

const referencia = L.referenciaEfetiva(lerJ('equipe/canonico/manifesto.json')).files['professor.html'];
const trocarBloco = (html, conteudo) => { const b = L.blocos(html).get('ap-more-organization'); return html.slice(0, b.inicio) + conteudo + html.slice(b.fim); };
const c0 = DIAG.changes[0].content, corte = c0.indexOf('// Diagnóstico temporário do app do professor');
const semDiag = trocarBloco(referencia, c0.slice(0, corte - 1)), comDiag = A.aplicar(referencia, DIAG);
const errado = (() => {
  const trocar = (s, de, para) => { if (s.split(de).length !== 2) throw Error('trecho não encontrado: ' + de); return s.replace(de, para); };
  // Defeitos: o makeArea perde os ajudantes; com medição ligada, syncNativeAlarms não chama o original.
  let s = trocar(c0, "return medir('area',original,this,arguments,", "return medir('area',original,this,[arguments[0],arguments[1]],");
  s = trocar(s, "  if(!ligado)return original.apply(ctx,args);", "  if(!ligado)return original.apply(ctx,args);\n  if(chave==='sync')return true;");
  return trocarBloco(referencia, s);
})();
const paginas = {'/sem.html': semDiag, '/com.html': comDiag, '/errado.html': errado};

let falhas = 0;
const conferir = (nome, ok, d = '') => { console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + String(d).slice(0, 700))); if (!ok) falhas++; return ok; };

async function abrir(nav, base, url, relogio, antes) {
  const ctx = await nav.newContext({viewport: {width: 412, height: 915}, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: 1});
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message.slice(0, 300))); pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => {
    window.__areas = {}; window.__envios = 0; window.__alarmes = [];
    window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage(p) { window.__envios++; window.__areas[p.studentId] = JSON.stringify(p); }, refreshPreview() {},
      knownAreas: () => [], status: () => null, retry() {}};
    window.Android = {syncLessonAlarms: j => { window.__alarmes.push(String(j)); return true; }, getTimerOverlayStatus: () => '{}', startLessonTimer: () => true,
      cancelLessonTimer: () => true, startWorkoutRest: () => true, cancelWorkoutRest: () => true,
      getUpdateStatus: () => JSON.stringify({installedVersion: '1.12.397', installedSequence: 503})};
  });
  if (antes) await pg.addInitScript(antes);
  // Relógio parado e sorteio fixo: as duas páginas geram as mesmas horas e os mesmos ids, e o banco pode ser comparado byte a byte.
  if (relogio) { await pg.addInitScript(() => { let x = 123456789; Math.random = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648); });
    await pg.clock.install({time: new Date('2026-12-07T09:00:00-04:00')}); await pg.clock.pauseAt(new Date('2026-12-07T09:00:00-04:00')); }
  const esperar = ms => relogio ? pg.clock.runFor(ms) : pg.waitForTimeout(ms);
  await pg.goto(base + url); await esperar(1500);
  await pg.evaluate(() => {
    const c = WORKOUT_STARTER_EXERCISES, pick = i => c[i % c.length];
    const ex = k => ({id: 'x' + k, sets: '3', reps: '12', load: '20', rest: '60s', name: pick(k * 13).name, catalogId: pick(k * 13).id});
    const dia = (id, nome, wd, n, k0) => ({id, name: nome, weekday: wd, exercises: Array.from({length: n}, (_, j) => ex(k0 + j))});
    const ficha = (id, sid, dias) => ({id, studentId: sid, name: 'Ficha ' + id, organization: 'week', visibility: 'always', startDate: '2026-11-01', days: dias});
    const students = [{id: 's0', name: 'Presencial A', studentType: 'presencial'}];
    const plans = [ficha('p0', 's0', [dia('d0', 'Treino A', 1, 6, 0), dia('d0b', 'Treino B', 3, 5, 6)])];
    for (let i = 1; i <= 9; i++) {
      students.push({id: 's' + i, name: 'Online ' + i, studentType: 'online', firebaseUid: 'uid' + i});
      plans.push(ficha('p' + i, 's' + i, Array.from({length: 10}, (_, d) => dia('d' + i + '_' + d, 'Treino ' + d, d % 7, 6, i * 70 + d * 6))));
    }
    const lessons = [{id: 'l1', studentId: 's0', date: '2026-11-02', time: '18:00', duration: 60, repeat: 'weekly', repeatDays: [1, 3]}];
    localStorage.setItem('agendaPersonalTL_v1', JSON.stringify({students, lessons, occurrenceStatus: {}, payments: [], history: [], workoutExecutions: [], workoutDrafts: {}, workoutPlans: plans}));
  });
  await pg.reload(); await esperar(2500);
  return {ctx, pg, erros, esperar, ev: (f, a) => pg.evaluate(f, a)};
}
// Volta ao app como no aparelho: oculto → visível (+ focus). "nativo": o app chama syncNativeAlarms depois, como o onResume faz.
const voltar = (ev, nativoMs) => ev(n => {
  const d = h => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => h}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => h ? 'hidden' : 'visible'}); };
  d(true); document.dispatchEvent(new Event('visibilitychange')); d(false); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus'));
  if (n) setTimeout(() => syncNativeAlarms(), n);
}, nativoMs || 0);
const abrirSessao = ev => ev(() => { showScreen('workouts'); openWorkoutStudent('s0'); selectWorkoutPlan('p0'); openWorkoutDay('d0'); startWorkoutSession(); });

// 1. Equivalência com relógio controlado.
async function equivalencia(nav, base, url, antes) {
  const {ctx, pg, erros, esperar, ev} = await abrir(nav, base, url, true, antes);
  const fotos = [];
  const foto = async () => { await esperar(1200); fotos.push(await ev(() => ({areas: {...window.__areas}, envios: window.__envios, alarmes: [...window.__alarmes], banco: localStorage.getItem(DB_KEY)}))); };
  await foto();
  await abrirSessao(ev); await foto();
  await voltar(ev, 300); await foto();
  await ev(() => { const p = state.workoutPlans.find(p => p.id === 'p3'), d = p.days[9]; d.exercises[5].load = '44'; localStorage.setItem(DB_KEY, JSON.stringify(state)); renderAll(); });
  await voltar(ev, 300); await foto();
  await ev(() => { const p = currentWorkoutPlan(), d = currentWorkoutDay(), k = workoutDraftKey(p.id, d.id), dr = state.workoutDrafts[k];
    commitWorkoutChange({workoutDrafts: {...state.workoutDrafts, [k]: {...dr, values: {...dr.values, [d.exercises[0].id]: {done: true, sets: '3', reps: '12', load: '31'}}}}}); });
  await ev(() => { openWorkoutExecution(); document.getElementById('workoutExecutionDate').value = '2026-12-07'; saveWorkoutExecution({preventDefault() {}}); });
  await foto();
  await abrirSessao(ev); await ev(() => closeDialog('workoutDayDialog')); await voltar(ev, 300); await foto();
  await ev(() => showScreen('dashboard')); await voltar(ev, 300); await foto();
  const r = {fotos, puladas: await ev(() => window.APVoltaSemRepeticao.puladas()), diag: await ev(() => window.APDiagApp ? {ligado: APDiagApp.ligado(), dados: APDiagApp.dados(), v: APDiagApp.lista().length} : null), execucoes: await ev(() => state.workoutExecutions.length), erros};
  await ctx.close(); return r;
}


const cartao = 'section#apDiagApp';
async function uso(nav, base) {
  const {ctx, pg, erros, esperar, ev} = await abrir(nav, base, '/com.html', false);
  const dados = () => ev(() => APDiagApp.dados());
  conferir('medidores instalados', JSON.stringify(await ev(() => APDiagApp.instalados().sort())) === JSON.stringify(['makeArea', 'refreshAgendaState', 'renderAll', 'showScreen', 'syncNativeAlarms', 'updateClock']));
  conferir('correção C reconhecida; um único cartão (o antigo saiu)', await ev(() => APDiagApp.cInstalada() === true && !document.getElementById('apDiagRetorno') && !window.APDiagRetorno && document.querySelectorAll('#apDiagApp').length === 1));
  const t = await ev(() => {
    const r = {sync: syncNativeAlarms(), tela: showScreen('nao-existe') === undefined};
    const o = window.renderDashboard; window.renderDashboard = () => { throw new Error('erro-de-teste'); };
    try { renderAll(); } catch (e) { r.erro = e.message; } finally { window.renderDashboard = o; }
    return r;
  });
  conferir('retorno e erro repassados sem mudança', t.sync === 'ok' && t.tela && t.erro === 'erro-de-teste', JSON.stringify(t));

  // Telas e toque de verdade.
  await pg.locator('.bottom-navigation [data-screen]:visible').nth(1).click(); await esperar(700);
  await ev(() => showScreen('students-online')); await esperar(500);
  let d = await dados();
  conferir('toque no menu inferior registrado com o nome da tela de destino', d.passos.some(p => p.t === 'toque' && /^menu /.test(p.n)), JSON.stringify(d.passos));
  conferir('telas abertas com tempo até aparecer', Object.values(d.telas).length >= 2 && Object.values(d.telas).every(g => g.n >= 1 && g.max >= 0) && !!d.telas['students-online'], JSON.stringify(d.telas));

  // Toque lento (250 ms de trabalho no botão) e travada dentro de renderAll.
  await ev(() => { const b = document.createElement('button'); b.id = 'botaoTeste'; b.textContent = 'Online 1'; b.setAttribute('onclick', 'botaoLento()');
    b.style.cssText = 'position:fixed;top:200px;left:40px;z-index:99999;width:200px;height:60px'; document.body.append(b);
    window.botaoLento = () => { const o = window.renderToday; window.renderToday = function () { const t = performance.now(); while (performance.now() - t < 250); return o.apply(this, arguments); }; showScreen('today'); try { renderAll(); } finally { window.renderToday = o; } }; });
  await pg.click('#botaoTeste'); await esperar(900);
  await ev(() => document.getElementById('botaoTeste').remove());
  d = await dados();
  conferir('toque lento: nome da função, duração de 250 ms ou mais', !!d.lentos.botaoLento && d.lentos.botaoLento.max >= 240, JSON.stringify(d.lentos));
  const tr = Object.entries(d.travas).find(([k]) => /^today/.test(k));
  conferir('travada na tela certa e atribuída a "desenhar"', !!tr && tr[1].etapas.render >= 230, JSON.stringify(d.travas));

  // Erros: tipo e lugar, sem dados.
  await ev(() => { setTimeout(() => { null.valorQueFalta; }, 0); setTimeout(() => { JSON.parse('Maria Secreta'); }, 0); setTimeout(() => { throw new Error('Aluno Maria Secreta sem ficha'); }, 0); Promise.reject(new TypeError('x is "Maria Secreta" ruim')); });
  await esperar(400); d = await dados();
  conferir('erros registrados com tipo e campo', d.erros.length === 4 && d.erros.some(e => e.tipo === 'TypeError' && /\(valorQueFalta\)/.test(e.msg)), JSON.stringify(d.erros));
  conferir('mensagens de erro com dados ficam de fora', !/Maria|Secreta/.test(JSON.stringify(d)), JSON.stringify(d.erros));
  const propositais = erros.length;

  // Volta ao app com o treino presencial aberto.
  await abrirSessao(ev); await esperar(1200);
  await voltar(ev, 300); await esperar(4600);
  const v = await ev(() => APDiagApp.lista());
  conferir('volta ao app continua medida (contexto, fichas com foco, alarmes)', v.length === 1 && v[0].ctx.foco && v[0].areaN >= 10 && v[0].areaFocoN === v[0].areaN && v[0].syncEm.length === 2 && /\*$/.test(v[0].syncEm[1]) && v[0].ms.render > 0, JSON.stringify(v));

  // Cartão e anotação, tocando de verdade.
  await ev(() => { closeDialog('workoutDayDialog'); closeDialog('workoutStudentDialog'); showScreen('more'); }); await esperar(700);
  await pg.locator(cartao).scrollIntoViewIfNeeded();
  const visual = await ev(() => { const s = document.getElementById('apDiagApp'); return {alt: [...s.querySelectorAll('button')].map(b => Math.round(b.getBoundingClientRect().height)), larg: s.scrollWidth <= s.clientWidth, estado: document.getElementById('apDiagAppEstado').textContent, resumo: document.getElementById('apDiagAppResumo').textContent}; });
  conferir('cartão: botões de 44 px, sem estouro lateral, estado e resumo', visual.alt.every(h => h >= 44) && visual.larg && visual.estado === 'Medindo o app todo' && /1 volta ao app\. Tela mais demorada: Hoje, \d+ ms\.$/.test(visual.resumo), JSON.stringify(visual));
  const banco = await ev(() => localStorage.getItem(DB_KEY)), toquesAntes = (await dados()).toques;
  await pg.fill('#apDiagAppNota', '  Travou quando abri a ficha\n <b>teste</b> '); await pg.click('#apDiagAppAnotar'); await esperar(300);
  d = await dados();
  conferir('anotação guardada com versão e passos anteriores', d.notas.length === 1 && d.notas[0].texto === 'Travou quando abri a ficha <b>teste</b>' && d.notas[0].versao === '1.12.397/503' && d.notas[0].passos.some(p => p.t === 'volta') && d.notas[0].passos.some(p => p.t === 'tela' && p.n === 'more'), JSON.stringify(d.notas));
  conferir('texto da anotação aparece como texto, campo limpo, toques no cartão não contam', await ev(() => !document.querySelector('#apDiagAppNotas b') && document.getElementById('apDiagAppNota').value === '') && d.toques === toquesAntes);
  await pg.click('#apDiagAppAnotar'); await esperar(100);
  conferir('anotação vazia não é registrada', (await dados()).notas.length === 1);
  if (telas) { fs.mkdirSync(telas, {recursive: true}); await esperar(3500); await pg.locator(cartao).screenshot({path: path.join(telas, 'ligado.png')}); }
  await pg.locator(cartao + ' button', {hasText: 'Copiar relatório'}).click(); await esperar(400);
  const rel = await ev(() => document.getElementById('apDiagAppTexto').value);
  conferir('relatório traz anotação, telas, toques, travadas, erros e volta', /ANOTAÇÕES DO TIAGO: 1\n1\. .*Travou quando abri a ficha/.test(rel) && /students-online: 1×/.test(rel) && /botaoLento: 1×/.test(rel) && /today: \d+×.*desenhar 2\d\d/.test(rel) && /ERROS: \n.*TypeError/.test(rel) && /VOLTAS AO APP: 1/.test(rel) && /Correção C \(foco no treino\): instalada/.test(rel), rel);
  conferir('relatório e chave sem nomes de alunos', !/Presencial A|Online \d|Ficha p\d|Treino \d/.test(rel + await ev(() => localStorage.getItem('ap-diag-app-v1'))));
  if (telas) fs.writeFileSync(path.join(telas, 'relatorio-exemplo.txt'), rel + '\n');

  // Pausa: nada medido, e continua pausado depois de reabrir o app.
  await pg.click('#apDiagAppPausa'); await esperar(200);
  if (telas) { await esperar(3500); await pg.locator(cartao).screenshot({path: path.join(telas, 'pausado.png')}); }
  conferir('pausado: botão vira Retomar e o estado avisa', await ev(() => document.getElementById('apDiagAppPausa').textContent === 'Retomar' && /^Pausado/.test(document.getElementById('apDiagAppEstado').textContent)));
  const medidas = async () => { const x = await dados(); return JSON.stringify([x.telas, x.toques, x.lentos, x.travas, x.erros, x.passos, (await ev(() => localStorage.getItem('ap-diag-retorno-v2')))]); };
  const usar = async () => { await ev(() => showScreen('week')); await pg.locator('.bottom-navigation [data-screen]:visible').nth(1).click(); await ev(() => { const t = performance.now(); while (performance.now() - t < 120); setTimeout(() => { undefined.y; }, 0); }); await voltar(ev, 100); await esperar(4500); };
  const m0 = await medidas(); await usar();
  conferir('pausado: telas, toques, travadas, erros e voltas não são registrados', await medidas() === m0);
  await pg.reload(); await esperar(2500);
  conferir('pausa continua depois de fechar e abrir', await ev(() => APDiagApp.ligado() === false));
  const m1 = await medidas(); await usar();
  conferir('pausado depois de reabrir: continua sem registrar; anotação preservada', await medidas() === m1 && (await dados()).notas.length === 1);
  await ev(() => showScreen('more')); await esperar(300);
  await pg.fill('#apDiagAppNota', 'Pausado também anota'); await pg.click('#apDiagAppAnotar'); await esperar(200);
  conferir('anotar funciona pausado', (await dados()).notas.length === 2);
  await pg.click('#apDiagAppPausa'); await esperar(200); await usar();
  conferir('retomar volta a medir', await medidas() !== m1 && await ev(() => APDiagApp.ligado()) && await ev(() => APDiagApp.lista().length) === 2, String(await ev(() => APDiagApp.lista().length)));

  // Apagar.
  await ev(() => showScreen('more')); await esperar(500);
  await pg.locator('#apDiagAppNotas button').first().click(); await esperar(200);
  d = await dados(); conferir('apagar uma anotação remove só ela', d.notas.length === 1 && /^Travou/.test(d.notas[0].texto));
  await pg.locator(cartao + ' button', {hasText: 'Apagar medições'}).click(); await esperar(200);
  d = await dados(); conferir('Apagar medições zera as medições e mantém as anotações', d.toques === 0 && !Object.keys(d.telas).length && !d.erros.length && d.notas.length === 1 && await ev(() => localStorage.getItem('ap-diag-retorno-v2')) === null);
  conferir('banco não foi alterado pelo cartão', await ev(() => localStorage.getItem(DB_KEY)) === banco);

  // Limites: chave cheia continua pequena; chave estragada não derruba o app.
  const tam = await ev(() => { const g = {n: 99999, soma: 99999999.9, max: 99999, lentos: 9999, etapas: {refresh: 999999, render: 999999, sync: 999999, relogio: 999999, area: 999999, fora: 999999}}, nome = 'x'.repeat(60);
    const p = Array(30).fill({em: 1766350000000, t: 'travada', n: nome, ms: 9999}), grupo = () => Object.fromEntries(Array.from({length: 61}, (_, i) => [nome + i, g]));
    return JSON.stringify({telas: grupo(), lentos: grupo(), travas: grupo(), erros: Array(20).fill({em: 1766350000000, tipo: 'ReferenceError', msg: 'm'.repeat(120), local: '99999:99999', tela: 'students', n: 9999}), passos: p, notas: Array(30).fill({em: 1766350000000, versao: '1.12.397/503', texto: 'n'.repeat(600), passos: p.slice(10)})}).length; });
  conferir('no pior caso a chave nova fica abaixo de 150 KB (' + Math.round(tam / 1024) + ' KB)', tam < 150 * 1024);
  for (const ruim of ['{', '[]', 'null', '{"telas":3,"notas":[null,5],"erros":"x","travas":[1]}']) {
    await ev(r => { window.addEventListener('pagehide', () => localStorage.setItem('ap-diag-app-v1', r)); }, ruim); const e0 = erros.length; await pg.reload(); await esperar(1800);
    conferir('chave estragada ' + ruim.slice(0, 14) + ': app e cartão abrem', erros.length === e0 && await ev(() => !!document.getElementById('apDiagApp') && APDiagApp.relatorio().length > 200), erros.slice(e0).join(' | '));
  }
  conferir('nenhum erro além dos propositais', erros.length === propositais + 3, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const srv = http.createServer((q, s) => { const u = q.url.replace(/\?.*/, ''); if (paginas[u]) { s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); s.end(paginas[u]); } else { s.writeHead(404); s.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const nav = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    const pausar = () => localStorage.setItem('ap-diag-app-v1', '{"pausado":true}');
    // As páginas de equivalência têm relógio próprio: rodam juntas. O uso real mede tempo, então roda sozinho depois.
    const [X, XL, XP, XE] = await Promise.all([equivalencia(nav, base, '/sem.html'), equivalencia(nav, base, '/com.html'), equivalencia(nav, base, '/com.html', pausar), equivalencia(nav, base, '/errado.html')]);
    const iguais = (f, g) => JSON.stringify(f.areas) === JSON.stringify(g.areas) && f.envios === g.envios && JSON.stringify(f.alarmes) === JSON.stringify(g.alarmes) && f.banco === g.banco;
    conferir('roteiro: treino finalizado, envios e alarmes aconteceram', X.execucoes === 1 && X.fotos.at(-1).envios > 20 && X.fotos.at(-1).alarmes.length > 5, X.fotos.at(-1).envios + '/' + X.fotos.at(-1).alarmes.length);
    for (const [nome, Y] of [['ligado', XL], ['pausado', XP]]) {
      X.fotos.forEach((f, i) => conferir(nome + ', passo ' + (i + 1) + ': fichas, envios, alarmes e banco iguais aos do app sem diagnóstico', iguais(f, Y.fotos[i]), f.envios + ' x ' + Y.fotos[i].envios + ', alarmes ' + f.alarmes.length + ' x ' + Y.fotos[i].alarmes.length));
      conferir(nome + ': "Volta ao app sem repetição" dispensa o mesmo número de passadas (' + X.puladas + ')', X.puladas === Y.puladas, X.puladas + ' x ' + Y.puladas);
      conferir(nome + ': sem erro de JavaScript', !X.erros.length && !Y.erros.length, [...X.erros, ...Y.erros].join(' | '));
    }
    conferir('ligado mediu e pausado não mediu nada no mesmo roteiro', XL.diag.ligado && XL.diag.dados.passos.length > 0 && !XP.diag.ligado && XP.diag.v === 0 && !XP.diag.dados.passos.length && !Object.keys(XP.diag.dados.telas).length, JSON.stringify(XP.diag));
    const dif = X.fotos.filter((f, i) => !iguais(f, XE.fotos[i])).length;
    conferir('controle: diagnóstico errado de propósito é reprovado (' + dif + ' passos diferentes)', dif > 0);
    await uso(nav, base);
  } finally { await nav.close(); srv.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Teste no Chromium da correção "professor-diagnostico-retorno" (só mede a volta ao app). Página real do professor no estado do
// Xiaomi do Tiago, 1.12.393 = 390 + A (#341) + B (#344) + C (#346, foco no treino), com e sem o diagnóstico, e dados fictícios.
// 1. Equivalência (relógio controlado): o mesmo roteiro (sessão presencial aberta, desbloqueios, mudança de ficha de aluno online,
//    treino finalizado, ficha fechada) dá, com e sem o diagnóstico, o MESMO envio a cada aluno (APaccounts.stage), o mesmo número de
//    envios, as mesmas chamadas de alarmes ao Android e o mesmo banco.
// 2. Medição (tempo real): desbloqueios com o treino em andamento e sem ele; chamada "nativa" de alarmes 300 ms depois; travadas
//    propositais dentro de renderAll e fora de tudo; o relatório tem de dizer quem travou, se a C estava em ação e quanto custou.
// 3. Cartão em Mais, copiar, apagar, sem nomes de alunos; erros e retornos repassados sem mudança.
// CONTROLES: (a) diagnóstico ERRADO de propósito (o embrulho do makeArea perde os ajudantes e o do syncNativeAlarms deixa de
// chamar o original durante a medição) precisa ser reprovado na equivalência; (b) na 390 sem a C o relatório diz "NÃO encontrada".
// Uso (da raiz): node equipe/testes/navegador/diagnostico-retorno/diagnostico-retorno-chrome.cjs [correcao.agenda.json] [--telas <pasta>]
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../../..');
const D = path.join(RAIZ, 'equipe/testes/desempenho-treino');
const A = require(path.join(D, 'correcao-a.cjs')), B = require(path.join(D, 'correcao-b.cjs'));
const PACOTE = 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const lerJ = f => JSON.parse(fs.readFileSync(path.isAbsolute(f) ? f : path.join(RAIZ, f), 'utf8'));
const DIAG = lerJ(args.find(a => a.endsWith('.agenda.json')) || 'AgendaPersonal-Professor-Diagnostico-Retorno-Para-Revisar.agenda.json');
const C = lerJ('AgendaPersonal-Professor-Foco-No-Treino-Para-Revisar.agenda.json');
const telas = opt('--telas');

const pura = lerJ(PACOTE).files['professor.html'];
const comA = A.aplicar(pura, A.montar(PACOTE)), x392 = B.aplicar(comA, B.montar(PACOTE, comA)), x393 = A.aplicar(x392, C);
const comDiag = html => A.aplicar(html, DIAG);
// Diagnóstico errado: mesmo bloco, com dois defeitos que mudam o comportamento (o "aplicar" de teste não confere o "depois").
const errado = (() => {
  const c = DIAG.changes[0], t = c.content;
  const trocar = (s, de, para) => { if (s.split(de).length !== 2) throw Error('trecho não encontrado: ' + de); return s.replace(de, para); };
  // Defeito 1: o makeArea embrulhado perde o 3º argumento (ajudantes). Defeito 2: dentro da janela, syncNativeAlarms não chama o original.
  let s = trocar(t, "return medir('area',original,this,arguments,", "return medir('area',original,this,[arguments[0],arguments[1]],");
  s = trocar(s, "  if(!ep)return original.apply(ctx,args);", "  if(!ep)return original.apply(ctx,args);\n  if(chave==='sync')return true;");
  const crypto = require('node:crypto');
  return {changes: [{...c, content: s, after: crypto.createHash('sha256').update(s).digest('hex')}]};
})();
const paginas = {'/393.html': x393, '/393d.html': comDiag(x393), '/393e.html': A.aplicar(x393, errado), '/390d.html': comDiag(pura)};

let falhas = 0, mudo = false;
const conferir = (nome, ok, d = '') => { if (!mudo) console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + String(d).slice(0, 400))); if (!ok) falhas++; return ok; };

async function abrir(nav, base, url, relogio) {
  const ctx = await nav.newContext({viewport: {width: 412, height: 915}, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: 1});
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message.slice(0, 300))); pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => {
    window.__areas = {}; window.__envios = 0; window.__alarmes = [];
    window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage(p) { window.__envios++; window.__areas[p.studentId] = JSON.stringify(p); }, refreshPreview() {},
      knownAreas: () => [], status: () => null, retry() {}};
    window.Android = {syncLessonAlarms: j => { window.__alarmes.push(String(j)); return true; }, getTimerOverlayStatus: () => '{}', startLessonTimer: () => true,
      cancelLessonTimer: () => true, startWorkoutRest: () => true, cancelWorkoutRest: () => true,
      getUpdateStatus: () => JSON.stringify({installedVersion: '1.12.393', installedSequence: 499})};
  });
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
async function equivalencia(nav, base, url) {
  const {ctx, pg, erros, esperar, ev} = await abrir(nav, base, url, true);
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
  const r = {fotos, execucoes: await ev(() => state.workoutExecutions.length), erros};
  await ctx.close(); return r;
}

// 2 e 3. Medição em tempo real e cartão.
async function medicao(nav, base, url, esperado) {
  const {ctx, pg, erros, esperar, ev} = await abrir(nav, base, url, false);
  const inst = await ev(() => window.APDiagRetorno ? {inst: APDiagRetorno.instalados().sort(), c: APDiagRetorno.cInstalada()} : null);
  if (esperado === 'sem-c') {
    conferir('390 sem a C: diagnóstico instala e relata a C como NÃO encontrada', !!inst && inst.c === false, JSON.stringify(inst));
    await voltar(ev, 0); await esperar(4400);
    const rel = await ev(() => APDiagRetorno.relatorio());
    conferir('390 sem a C: relatório diz "NÃO encontrada"', /Correção C \(foco no treino\): NÃO encontrada/.test(rel), rel.slice(0, 300));
    conferir('390 sem a C: sem erro de JavaScript', erros.length === 0, erros.join(' | '));
    await ctx.close(); return;
  }
  conferir('medidores instalados (atualizar, desenhar, alarmes, relógio, fichas)', !!inst && JSON.stringify(inst.inst) === JSON.stringify(['makeArea', 'refreshAgendaState', 'renderAll', 'syncNativeAlarms', 'updateClock']), JSON.stringify(inst));
  conferir('a correção C foi reconhecida como instalada', !!inst && inst.c === true, JSON.stringify(inst));
  // Transparência: retorno e erro repassados; makeArea devolve o mesmo objeto que a C devolveria.
  const t = await ev(() => {
    const r = {sync: syncNativeAlarms(), marcadaC: APStudentModel.makeArea.__apFocoNoTreino === true, congelado: Object.isFrozen(APStudentModel)};
    const o = window.renderDashboard; window.renderDashboard = () => { throw new Error('erro-de-teste'); };
    try { renderAll(); } catch (e) { r.erro = e.message; } finally { window.renderDashboard = o; }
    return r;
  });
  conferir('syncNativeAlarms devolve o mesmo valor do original ("ok" quando a ponte aceita)', t.sync === 'ok', JSON.stringify(t));
  conferir('erro de renderAll chega igual ao chamador', t.erro === 'erro-de-teste', JSON.stringify(t));
  conferir('makeArea continua marcado como da C e o modelo continua congelado', t.marcadaC && t.congelado, JSON.stringify(t));

  // Com o treino presencial em andamento: 3 voltas; na 2ª, travada proposital de 150 ms dentro do renderAll; na 3ª, fora de tudo.
  await abrirSessao(ev); await esperar(1500);
  await voltar(ev, 300); await esperar(4400);
  await voltar(ev, 300);
  await ev(() => { setTimeout(() => { const o = window.renderToday; window.renderToday = function () { const t = performance.now(); while (performance.now() - t < 150); return o.apply(this, arguments); }; try { renderAll(); } finally { window.renderToday = o; } }, 900); });
  await esperar(4400);
  await voltar(ev, 300); await ev(() => setTimeout(() => { const t = performance.now(); while (performance.now() - t < 150); }, 900)); await esperar(4400);
  // Sem treino em andamento (ficha fechada): 1 volta.
  await ev(() => closeDialog('workoutDayDialog')); await esperar(1500);
  await voltar(ev, 300); await esperar(4400);
  const L = await ev(() => APDiagRetorno.lista());
  conferir('4 voltas geram 4 medições', L.length === 4, String(L.length));
  const [m1, m2, m3, m4] = L;
  conferir('com o treino aberto: contexto diz ficha do dia aberta e treino em andamento', !!m1 && m1.ctx.diaAberto && m1.ctx.foco && m1.ctx.tela === 'workouts', JSON.stringify(m1 && m1.ctx));
  conferir('com o treino aberto: as fichas foram montadas e todas com foco (C reaproveita)', !!m1 && m1.areaN >= 10 && m1.areaFocoN === m1.areaN, m1 && m1.areaN + '/' + m1.areaFocoN);
  conferir('sem treino: contexto sem foco e fichas montadas sem foco', !!m4 && !m4.ctx.foco && m4.areaN >= 10 && m4.areaFocoN === 0, JSON.stringify(m4 && {ctx: m4.ctx, n: m4.areaN, f: m4.areaFocoN}));
  conferir('a C economiza: montar as fichas com foco custa menos que sem foco', !!m1 && !!m4 && m1.ms.area < m4.ms.area, m1 && m4 && m1.ms.area + ' x ' + m4.ms.area);
  conferir('alarmes: 1 chamada dentro do atualizar e 1 "nativa" (*) perto de +300 ms', !!m1 && m1.syncEm.length === 2 && !/\*/.test(m1.syncEm[0]) && /^\d+\*$/.test(m1.syncEm[1]) && Math.abs(parseInt(m1.syncEm[1], 10) - 300) < 250, JSON.stringify(m1 && m1.syncEm));
  conferir('todas as etapas com tempo finito e não negativo', L.every(x => ['refresh', 'render', 'sync', 'relogio', 'area'].every(k => Number.isFinite(x.ms[k]) && x.ms[k] >= 0)), JSON.stringify(L.map(x => x.ms)));
  conferir('atualizar e desenhar foram medidos', L.every(x => x.n.refresh >= 1 && x.n.render >= 1 && x.ms.render > 0), JSON.stringify(L.map(x => x.n)));
  conferir('quadros da tela medidos (1º quadro e maior intervalo)', L.every(x => Number.isFinite(x.primeiroQuadroMs) && x.maiorIntervaloQuadroMs > 0), JSON.stringify(L.map(x => [x.primeiroQuadroMs, x.maiorIntervaloQuadroMs])));
  const tr2 = (m2 && m2.travadas || []).find(x => x.ms >= 140), tr3 = (m3 && m3.travadas || []).find(x => x.ms >= 140);
  conferir('travada dentro do renderAll atribuída a "desenhar"', !!tr2 && (tr2.render || 0) >= 140, JSON.stringify(m2 && m2.travadas));
  conferir('travada fora de tudo atribuída a "não medido"', !!tr3 && tr3.fora >= 140 && !(tr3.render > 0), JSON.stringify(m3 && m3.travadas));
  conferir('a travada de 150 ms aparece no maior intervalo de quadro', !!m3 && m3.maiorIntervaloQuadroMs >= 140, m3 && String(m3.maiorIntervaloQuadroMs));

  // Banco medido uma vez; nada de nomes.
  await esperar(2500);
  const bruto = await ev(() => localStorage.getItem('ap-diag-retorno-v2') || '');
  const dados = JSON.parse(bruto || '{}');
  conferir('banco medido (tamanho, leitura, alunos, fichas)', !!dados.base && Number.isFinite(dados.base.bancoKB) && dados.base.alunos === 10 && dados.base.fichas === 10, JSON.stringify(dados.base));
  conferir('a chave de medições não contém nomes de alunos', !/Presencial A|Online \d|Ficha p|Treino \d|name/.test(bruto), bruto.slice(0, 300));
  const tam40 = await ev(() => { const d = JSON.parse(localStorage.getItem('ap-diag-retorno-v2')); const u = d.itens[d.itens.length - 1]; return JSON.stringify({base: d.base, itens: Array(40).fill(u)}).length; });
  conferir('com 40 medições a chave fica abaixo de 64 KB', tam40 < 65536, String(tam40));

  // Cartão em Mais.
  // A ficha do aluno (workoutStudentDialog) cobre a tela: fecha antes de ir para Mais, como o Tiago faria pelo Voltar.
  await ev(() => { closeDialog('workoutStudentDialog'); showScreen('more'); }); await esperar(500);
  const cartao = await ev(() => { const c = document.getElementById('apDiagRetorno'); return {existe: !!c, botoes: c ? [...c.querySelectorAll('button')].map(b => b.textContent) : [], resumo: (document.getElementById('apDiagRetornoResumo') || {}).textContent || '', alt: c ? Math.round([...c.querySelectorAll('button')][0].getBoundingClientRect().height) : 0}; });
  conferir('cartão no fim da tela Mais com 3 botões de 44 px', cartao.existe && cartao.botoes.join('|') === 'Copiar relatório|Medir o banco agora|Apagar medições' && cartao.alt >= 44, JSON.stringify(cartao));
  conferir('resumo mostra 4 medições', /^4 medições/.test(cartao.resumo), cartao.resumo);
  await ev(() => [...document.querySelectorAll('#apDiagRetorno button')][0].click()); await esperar(600);
  const rel = await ev(() => document.getElementById('apDiagRetornoTexto').value);
  conferir('relatório: versão, C instalada, banco, 4 medições e medianas com e sem treino', /versão instalada 1\.12\.393\/499/.test(rel) && /Correção C \(foco no treino\): instalada/.test(rel) && /Banco: \d+ KB/.test(rel) && /Medições: 4/.test(rel)
    && /Mediana com treino em andamento \(3\)/.test(rel) && /Mediana sem treino em andamento \(1\)/.test(rel) && /travadas: 1\d\d ms \[desenhar 1\d\d/.test(rel), rel);
  conferir('relatório sem nomes de alunos', !/Presencial A|Online \d|Ficha p/.test(rel));
  if (telas) { fs.mkdirSync(telas, {recursive: true}); await ev(() => document.getElementById('apDiagRetorno').scrollIntoView({block: 'center'})); await pg.screenshot({path: path.join(telas, 'cartao-diagnostico.png')}); fs.writeFileSync(path.join(telas, 'relatorio-exemplo.txt'), rel + '\n'); }
  const antes = await ev(() => localStorage.getItem(DB_KEY));
  await ev(() => [...document.querySelectorAll('#apDiagRetorno button')][2].click()); await esperar(300);
  const apos = await ev(() => ({c: localStorage.getItem('ap-diag-retorno-v2'), b: localStorage.getItem(DB_KEY), r: document.getElementById('apDiagRetornoResumo').textContent}));
  conferir('Apagar medições remove só a chave de medições', apos.c === null && apos.b === antes && /Nenhuma medição/.test(apos.r), JSON.stringify({c: apos.c, r: apos.r}));
  await ev(() => [...document.querySelectorAll('#apDiagRetorno button')][1].click()); await esperar(300);
  conferir('Medir o banco agora grava a base', await ev(() => !!JSON.parse(localStorage.getItem('ap-diag-retorno-v2') || '{}').base));
  const custo = await ev(() => { const N = 300, t = performance.now(); for (let i = 0; i < N; i++) syncNativeAlarms(); return (performance.now() - t) / N; });
  conferir('chamada embrulhada fora da janela custa < 1 ms', custo < 1, String(custo));
  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const srv = http.createServer((q, s) => { const u = q.url.replace(/\?.*/, ''); if (paginas[u]) { s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); s.end(paginas[u]); } else { s.writeHead(404); s.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const nav = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Página: 1.12.393 (390 + A + B + C) com e sem ' + DIAG.id + ' ' + DIAG.version);
    const X = await equivalencia(nav, base, '/393.html'), XD = await equivalencia(nav, base, '/393d.html');
    const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const diferenca = (f, g) => { const k = f.alarmes.findIndex((x, i) => x !== g.alarmes[i]); if (k < 0) { if (f.banco === g.banco) return 'igual'; const out = [], an = (x, y, c) => { if (out.length > 6) return; if (x && y && typeof x === 'object' && typeof y === 'object') { for (const q of new Set([...Object.keys(x), ...Object.keys(y)])) an(x[q], y[q], c + '.' + q); } else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(c + ': ' + JSON.stringify(x) + ' ≠ ' + JSON.stringify(y)); }; an(JSON.parse(f.banco), JSON.parse(g.banco), 'banco'); return out.join(' ; '); }
      const x = f.alarmes[k], y = g.alarmes[k] || '', j = [...x].findIndex((c, i) => c !== y[i]); return 'alarme ' + k + ' (' + x.length + ' x ' + y.length + ') em ' + j + ': ' + x.slice(Math.max(0, j - 80), j + 80) + ' ≠ ' + y.slice(Math.max(0, j - 80), j + 80); };
    conferir('roteiro de equivalência: treino finalizado de verdade nas duas páginas', X.execucoes === 1 && XD.execucoes === 1, X.execucoes + '/' + XD.execucoes);
    conferir('roteiro de equivalência: envios aconteceram e alarmes foram chamados', X.fotos.at(-1).envios > 20 && X.fotos.at(-1).alarmes.length > 5, X.fotos.at(-1).envios + ' envios, ' + X.fotos.at(-1).alarmes.length + ' alarmes');
    X.fotos.forEach((f, i) => {
      const g = XD.fotos[i];
      conferir('passo ' + (i + 1) + ': mesma ficha enviada a cada aluno e mesmo número de envios', igual(f.areas, g.areas) && f.envios === g.envios, f.envios + ' x ' + g.envios);
      conferir('passo ' + (i + 1) + ': mesmas chamadas de alarmes ao Android e mesmo banco', igual(f.alarmes, g.alarmes) && f.banco === g.banco, diferenca(f, g));
    });
    conferir('equivalência sem erro de JavaScript', !X.erros.length && !XD.erros.length, [...X.erros, ...XD.erros].join(' | '));
    await medicao(nav, base, '/393d.html');
    await medicao(nav, base, '/390d.html', 'sem-c');
    // Controle (a): diagnóstico errado de propósito precisa ser pego pela equivalência.
    const reais = falhas; mudo = true; falhas = 0;
    const XE = await equivalencia(nav, base, '/393e.html');
    X.fotos.forEach((f, i) => { const g = XE.fotos[i]; conferir('', igual(f.areas, g.areas) && f.envios === g.envios && igual(f.alarmes, g.alarmes) && f.banco === g.banco); });
    const ctl = falhas; mudo = false; falhas = reais;
    conferir('controle: diagnóstico errado de propósito é reprovado (' + ctl + ' passos diferentes)', ctl > 0);
  } finally { await nav.close(); srv.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

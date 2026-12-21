'use strict';
// Teste no Chromium da correção "professor-volta-sem-repeticao": a segunda passada de refreshAgendaState que o desbloqueio dispara logo
// depois da primeira é dispensada; nada além disso muda. Página real do professor da referência do manifesto (1.12.394/500 = 390 + ficha,
// áreas dos alunos, foco no treino e diagnóstico), com e sem a correção, e dados fictícios.
// 1. Equivalência (relógio parado e sorteio fixo): sequência de voltas ao app com segunda passada, mudança gravada por outra tela (evento
//    "storage"), segunda passada depois de 5 s, chamada com argumentos, treino aberto e finalizado. Em todos os passos: mesmo banco, mesma
//    ficha enviada a cada aluno, mesmas telas desenhadas e mesmo último reagendamento de alarmes; a única diferença permitida é o NÚMERO
//    de passadas (renderAll e syncNativeAlarms a menos nas dispensadas).
// 2. Erro: se a primeira passada falha, a segunda roda por inteiro; o erro chega igual ao chamador.
// 3. Custo em tempo real (CPU 4x): o tempo gasto nas passadas por desbloqueio com e sem a correção.
// CONTROLES: (a) correção ERRADA de propósito (dispensa sempre, ignora gravação de outra tela e a janela de 5 s) precisa ser reprovada;
// (b) a página sem a correção precisa mostrar as duas passadas (senão o teste não prova nada).
// Uso (da raiz): node equipe/testes/navegador/volta-sem-repeticao/volta-sem-repeticao-chrome.cjs [correcao.agenda.json]
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../../..');
const L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2);
const arq = args.find(a => a.endsWith('.agenda.json')) || path.join(RAIZ, 'AgendaPersonal-Professor-Volta-Sem-Repeticao-Para-Revisar.agenda.json');
const PATCH = L.lerJson(arq);
const base = L.referenciaEfetiva(L.lerJson(path.join(RAIZ, 'equipe/canonico/manifesto.json')));
const x = base.files['professor.html'], xc = L.aplicarCorrecao(base, PATCH).files['professor.html'];
const errada = (() => {
  const c = PATCH.changes[0], t = c.content;
  const trocar = (s, de, para) => { if (s.split(de).length !== 2) throw Error('trecho não encontrado: ' + de); return s.replace(de, para); };
  let s = trocar(t, "if (!rodando && fim !== null && !sujo && arguments.length === 0 && t >= fim && t - fim < JANELA)", "if (fim !== null)");
  return L.aplicarCorrecao(base, {...PATCH, changes: [{...c, content: s, after: crypto.createHash('sha256').update(s).digest('hex')}]}).files['professor.html'];
})();
const paginas = {'/x.html': x, '/xc.html': xc, '/xe.html': errada};
let falhas = 0, mudo = false;
const conferir = (nome, ok, d = '') => { if (!mudo) console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + String(d).slice(0, 500))); if (!ok) falhas++; return ok; };

async function abrir(nav, base, url, relogio) {
  const ctx = await nav.newContext({viewport: {width: 412, height: 915}, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: 1});
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message.slice(0, 300))); pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => {
    window.__areas = {}; window.__envios = 0; window.__alarmes = [];
    window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage(p) { window.__envios++; window.__areas[p.studentId] = JSON.stringify(p); }, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
    window.Android = {syncLessonAlarms: j => { window.__alarmes.push(String(j)); return true; }, getTimerOverlayStatus: () => '{}', startLessonTimer: () => true, cancelLessonTimer: () => true, startWorkoutRest: () => true, cancelWorkoutRest: () => true};
  });
  if (relogio) {
    await pg.addInitScript(() => { let s = 123456789; Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); });
    await pg.clock.install({time: new Date('2026-12-07T09:00:00-04:00')}); await pg.clock.pauseAt(new Date('2026-12-07T09:00:00-04:00'));
  }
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
  // Contadores das passadas (fora do que a correção embrulha: renderAll e syncNativeAlarms são chamados pelo nome global).
  await pg.evaluate(() => {
    window.__n = {render: 0, sync: 0, refresh: 0};
    for (const [nome, k] of [['renderAll', 'render'], ['syncNativeAlarms', 'sync']]) { const o = window[nome]; window[nome] = function () { window.__n[k]++; return o.apply(this, arguments); }; }
  });
  return {ctx, pg, erros, esperar, ev: (f, a) => pg.evaluate(f, a)};
}
const visivel = ev => ev(() => {
  const d = h => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => h}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => h ? 'hidden' : 'visible'}); };
  d(true); document.dispatchEvent(new Event('visibilitychange')); d(false); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus'));
});
const tela = ev => ev(() => ['dashboard', 'today', 'week', 'students', 'workouts'].map(i => { const e = document.getElementById('screen-' + i); return e ? e.innerHTML.replace(/\d{1,2}:\d{2}/g, 'HH:MM') : ''; }).join('\n#\n'));
const contar = ev => ev(() => ({...window.__n, alarmes: window.__alarmes.length}));

async function equivalencia(nav, base, url) {
  const {ctx, pg, erros, esperar, ev} = await abrir(nav, base, url, true);
  const fotos = [];
  const foto = async nome => { await esperar(1200); fotos.push({nome, n: await contar(ev), dados: await ev(() => ({areas: {...window.__areas}, envios: window.__envios, ultimoAlarme: window.__alarmes.at(-1) || '', banco: localStorage.getItem(DB_KEY)})), tela: await tela(ev)}); };
  await foto('1 abertura');
  // Desbloqueio com a segunda passada ~1,1 s depois (como no relatório do aparelho).
  await visivel(ev); await esperar(1100); await ev(() => refreshAgendaState()); await foto('2 desbloqueio + segunda passada');
  await visivel(ev); await esperar(2500); await ev(() => refreshAgendaState()); await foto('3 de novo, segunda passada 2,5 s depois');
  // Outra tela gravou: muda o nome de um aluno no armazenamento e avisa com o evento "storage".
  await esperar(6000);
  await visivel(ev); await esperar(500);
  await ev(() => { const o = JSON.parse(localStorage.getItem(DB_KEY)); o.students[2].name = 'Online 2 renomeado'; localStorage.setItem(DB_KEY, JSON.stringify(o)); window.dispatchEvent(new StorageEvent('storage', {key: DB_KEY})); });
  await esperar(900); await ev(() => refreshAgendaState()); await foto('4 outra tela gravou entre as passadas');
  const nome4 = await ev(() => state.students[2].name);
  conferir('a gravação de outra tela chega ao app (a segunda passada não foi dispensada)', nome4 === 'Online 2 renomeado', nome4);
  // Segunda passada depois de 5 s.
  await visivel(ev); await esperar(6000); await ev(() => { const o = JSON.parse(localStorage.getItem(DB_KEY)); o.students[3].name = 'Online 3 depois'; localStorage.setItem(DB_KEY, JSON.stringify(o)); refreshAgendaState(); }); await foto('5 segunda passada depois de 6 s');
  const nome5 = await ev(() => state.students[3].name);
  conferir('depois de 5 s a passada roda (o app relê o banco)', nome5 === 'Online 3 depois', nome5);
  // Chamada com argumentos nunca é dispensada.
  await visivel(ev); await esperar(800); await ev(() => { refreshAgendaState({}); }); await foto('6 chamada com argumentos');
  // Treino presencial aberto, mudança de ficha, volta com segunda passada e treino finalizado.
  await ev(() => { showScreen('workouts'); openWorkoutStudent('s0'); selectWorkoutPlan('p0'); openWorkoutDay('d0'); startWorkoutSession(); }); await foto('7 sessão aberta');
  await visivel(ev); await esperar(1000); await ev(() => refreshAgendaState()); await foto('8 volta com sessão aberta + segunda passada');
  await ev(() => { const p = currentWorkoutPlan(), d = currentWorkoutDay(), k = workoutDraftKey(p.id, d.id), dr = state.workoutDrafts[k];
    commitWorkoutChange({workoutDrafts: {...state.workoutDrafts, [k]: {...dr, values: {...dr.values, [d.exercises[0].id]: {done: true, sets: '3', reps: '12', load: '31'}}}}}); });
  await ev(() => { openWorkoutExecution(); document.getElementById('workoutExecutionDate').value = '2026-12-07'; saveWorkoutExecution({preventDefault() {}}); }); await foto('9 treino finalizado');
  await visivel(ev); await esperar(900); await ev(() => refreshAgendaState()); await foto('10 volta depois de finalizar + segunda passada');
  const r = {fotos, execucoes: await ev(() => state.workoutExecutions.length), puladas: await ev(() => window.APVoltaSemRepeticao ? APVoltaSemRepeticao.puladas() : null), erros};
  await ctx.close(); return r;
}

async function erroPrimeira(nav, base, url) {
  const {ctx, pg, erros, esperar, ev} = await abrir(nav, base, url, true);
  const r = await ev(() => {
    const o = window.load, saida = {};
    window.load = () => { throw new Error('falha-de-teste'); };
    try { refreshAgendaState(); saida.erro = null; } catch (e) { saida.erro = e.message; }
    window.load = o;
    const antes = window.__n.render; refreshAgendaState(); saida.rodou = window.__n.render - antes;
    return saida;
  });
  await ctx.close(); return {...r, erros};
}

async function custo(nav, base, url) {
  const {ctx, pg, erros, esperar, ev} = await abrir(nav, base, url, false);
  const cdp = await ctx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  await pg.evaluate(() => { const t = []; window.__t = t; for (const nome of ['refreshAgendaState']) { const o = window[nome]; window[nome] = function () { const a = performance.now(); try { return o.apply(this, arguments); } finally { t.push(performance.now() - a); } }; } });
  // O embrulho de medição fica por fora, então conta também as passadas dispensadas (custo ~0): soma = o que o app gasta por desbloqueio.
  const somas = [];
  for (let i = 0; i < 8; i++) {
    await pg.evaluate(() => { window.__t.length = 0; });
    await visivel(ev); await pg.waitForTimeout(250);
    await ev(() => refreshAgendaState()); await pg.waitForTimeout(5200 > 0 ? 350 : 0);
    somas.push(await ev(() => window.__t.reduce((a, b) => a + b, 0)));
    await pg.waitForTimeout(5300); // fora da janela de 5 s: cada volta é uma situação nova
  }
  await ctx.close(); const o = [...somas].sort((a, b) => a - b); return {mediana: o[o.length >> 1], somas, erros};
}

(async () => {
  const srv = http.createServer((q, s) => { const u = q.url.replace(/\?.*/, ''); if (paginas[u]) { s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); s.end(paginas[u]); } else { s.writeHead(404); s.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port;
  const nav = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Página: ' + base.version + '/' + base.sequence + ' (referência do manifesto) com e sem ' + PATCH.id + ' ' + PATCH.version);
    conferir('o conteúdo do bloco da referência fica intacto no início do bloco novo', PATCH.changes[0].content.startsWith(L.blocos(x).get(PATCH.changes[0].id) ? x.slice(L.blocos(x).get(PATCH.changes[0].id).inicio, L.blocos(x).get(PATCH.changes[0].id).fim) : '#'));
    const X = await equivalencia(nav, url, '/x.html'), XC = await equivalencia(nav, url, '/xc.html');
    conferir('controle (b): sem a correção há duas passadas por volta (renderAll cresce 2 a cada passo de volta)', X.fotos[2].n.render - X.fotos[1].n.render >= 2, JSON.stringify([X.fotos[1].n, X.fotos[2].n]));
    conferir('a correção dispensou as segundas passadas (contador interno > 0)', XC.puladas >= 3, String(XC.puladas));
    conferir('o treino foi finalizado de verdade nas duas páginas', X.execucoes === 1 && XC.execucoes === 1, X.execucoes + '/' + XC.execucoes);
    // Passos (1-based) com passada a menos esperada: volta a menos de 5 s da passada anterior, sem gravação de outra tela. Passos sem nenhuma
    // dispensa: abertura, gravação de outra tela (4), sessão aberta (7) e treino finalizado (9). Nos demais (5, 6) a contagem só não pode subir.
    const menos = new Set([2, 3, 8, 10]), iguais = new Set([1, 4, 7, 9]);
    X.fotos.forEach((f, i) => {
      const g = XC.fotos[i], n = i + 1;
      // O número de chamadas ao envio cai junto com as passadas (cada renderAll agenda uma publicação); o que importa é o conteúdo.
      conferir('passo ' + n + ' (' + f.nome + '): mesmo banco e mesma ficha enviada a cada aluno (envios: ' + f.dados.envios + ' sem, ' + g.dados.envios + ' com)', f.dados.banco === g.dados.banco && JSON.stringify(f.dados.areas) === JSON.stringify(g.dados.areas) && g.dados.envios <= f.dados.envios);
      conferir('passo ' + n + ': mesmas telas desenhadas e mesmo último reagendamento de alarmes', f.tela === g.tela && f.dados.ultimoAlarme === g.dados.ultimoAlarme);
      const dr = g.n.render - (i ? XC.fotos[i - 1].n.render : 0), dx = f.n.render - (i ? X.fotos[i - 1].n.render : 0);
      conferir('passo ' + n + ': a correção nunca faz MAIS passadas' + (menos.has(n) ? ' e aqui faz menos' : iguais.has(n) ? ' e aqui faz as mesmas' : ''), dr <= dx && (!menos.has(n) || dr < dx) && (!iguais.has(n) || dr === dx), 'sem ' + dx + ' com ' + dr);
    });
    conferir('equivalência sem erro de JavaScript', !X.erros.length && !XC.erros.length, [...X.erros, ...XC.erros].join(' | '));
    const lim = async u => { const {ctx, ev, esperar} = await abrir(nav, url, u, true); const r = await ev(() => { refreshAgendaState(); const o = JSON.parse(localStorage.getItem(DB_KEY)); o.students[1].name = 'Gravado sem aviso'; localStorage.setItem(DB_KEY, JSON.stringify(o)); refreshAgendaState(); return state.students[1].name; }); await ctx.close(); return r; };
    const l1 = await lim('/x.html'), l2 = await lim('/xc.html');
    console.log('INFO   limite conhecido: gravação no armazenamento pela PRÓPRIA tela, sem atualizar a memória, seguida de refreshAgendaState em menos de 5 s: sem a correção o app relê ("' + l1 + '"), com a correção não ("' + l2 + '"). Nenhum código do app faz isso hoje (quem grava atualiza a memória; quem chama refreshAgendaState é só a volta ao app e o retorno das avaliações, que avisa com "storage").');
    const E1 = await erroPrimeira(nav, url, '/x.html'), E2 = await erroPrimeira(nav, url, '/xc.html');
    conferir('erro da primeira passada chega igual ao chamador e a segunda roda por inteiro', E2.erro === E1.erro && E2.erro !== null && E2.rodou === E1.rodou && E2.rodou >= 1, JSON.stringify([E1, E2]));
    // Controle (a): correção errada.
    const reais = falhas; mudo = true; falhas = 0;
    const XE = await equivalencia(nav, url, '/xe.html');
    X.fotos.forEach((f, i) => { const g = XE.fotos[i]; conferir('', f.dados.banco === g.dados.banco && f.tela === g.tela && f.dados.ultimoAlarme === g.dados.ultimoAlarme && JSON.stringify(f.dados.areas) === JSON.stringify(g.dados.areas)); });
    const ctl = falhas; mudo = false; falhas = reais;
    conferir('controle (a): a correção errada de propósito (dispensa sempre) é reprovada (' + ctl + ' passos diferentes)', ctl > 0);
    const cx = await custo(nav, url, '/x.html'), cc = await custo(nav, url, '/xc.html');
    console.log('INFO   custo das passadas por desbloqueio (CPU 4x, mediana de 8): sem a correção ' + cx.mediana.toFixed(1) + ' ms, com ' + cc.mediana.toFixed(1) + ' ms');
    conferir('com a correção o custo das passadas por desbloqueio é menor', cc.mediana < cx.mediana * 0.75, cx.mediana + ' x ' + cc.mediana);
    conferir('medição de custo sem erro de JavaScript', !cx.erros.length && !cc.erros.length);
  } finally { await nav.close(); srv.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

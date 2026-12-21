'use strict';
// Testes de segurança da correção C (foco no treino presencial), no Chromium, com o professor.html real da 1.12.390 + #341 + #344
// (o que está no Xiaomi do Tiago: 1.12.392/498) e dados fictícios. Compara, passo a passo, o que cada página entrega ao envio
// (APaccounts.stage, que leva a ficha de cada aluno online ao Firebase) para CADA aluno:
//   X  = 392 sem C;  XC = 392 com C aplicada no bloco (como o UpdateAreaPatch faria);  X2 = X de novo (controle de estabilidade);
//   PC = 390 pura com C (sem #341/#344) contra P = 390 pura;  XV/XVC = 392 + #342 (vídeo apagado), sem e com C;
//   XR = C ERRADA de propósito (reaproveita sempre, mesmo fora do treino): PRECISA ser reprovada.
// Roteiro (13 passos): abertura; sessão presencial aberta; desbloqueio sem mudança; mudanças durante a sessão (ficha de outro aluno
// como numa sincronização, carga do próprio presencial pela tela, aluno arquivado por mensalidade) + desbloqueio; treino finalizado
// pelo caminho real; nova sessão com mudança e ficha fechada sem finalizar (sem gatilho) e depois desbloqueio; mudança e "parar sem
// salvar"; outro presencial com mudança; outra tela com a sessão ativa; app reaberto com a sessão gravada; reabrir a sessão.
// Esperado: fora do treino presencial XC = X byte a byte; durante ele, XC repete o que já tinha enviado (nada novo sobe); o envio é
// chamado o mesmo número de vezes; o que ficou para depois sobe quando o treino termina, é parado, a ficha fecha ou o app reabre.
// Uso (da raiz): node equipe/testes/desempenho-treino/foco-no-treino.cjs
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../..');
const PACOTE = 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const A = require('./correcao-a.cjs'), B = require('./correcao-b.cjs'), C = require('./correcao-c.cjs');
const pura = JSON.parse(fs.readFileSync(path.join(RAIZ, PACOTE), 'utf8')).files['professor.html'];
const comA = A.aplicar(pura, A.montar(PACOTE)), x392 = B.aplicar(comA, B.montar(PACOTE, comA));
const original = fs.readFileSync(path.join(__dirname, 'prototipos/c-foco-no-treino.js'), 'utf8');
const trocar = (t, de, para) => { if (t.split(de).length !== 2) throw Error('trecho não encontrado: ' + de); return t.replace(de, para); };
const errado = trocar(original, 'if (usavel && emFoco()) {', 'if (usavel) {');
const paginas = {
  '/x.html': x392,
  '/xc.html': C.aplicar(x392, C.montar(PACOTE, x392)),
  '/pc.html': C.aplicar(pura, C.montar(PACOTE, pura)),
  '/xr.html': C.aplicar(x392, C.montar(PACOTE, x392, errado)),
  '/p.html': pura,
};
const V = JSON.parse(fs.readFileSync(path.join(RAIZ, 'AgendaPersonal-Professor-Video-Apagado-Libera-Para-Revisar.agenda.json'), 'utf8'));
paginas['/xv.html'] = A.aplicar(x392, V); paginas['/xvc.html'] = C.aplicar(paginas['/xv.html'], C.montar(PACOTE, paginas['/xv.html']));
let falhas = 0; const log = [];
const conferir = (nome, ok, d = '') => { const l = (ok ? 'OK     ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + d); console.log(l); log.push(l); if (!ok) falhas++; };

async function roteiro(navegador, base, pagina) {
  const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
  const pg = await ctx.newPage(), erros = [];
  pg.on('pageerror', e => erros.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => {
    window.__areas = {}; window.__envios = 0;
    window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage(p) { window.__envios++; window.__areas[p.studentId] = JSON.stringify(p); }, refreshPreview() {},
      knownAreas: () => [], status: () => null, retry() {}};
    window.Android = {syncLessonAlarms: () => true, getTimerOverlayStatus: () => '{}', startLessonTimer: () => true, cancelLessonTimer: () => true, startWorkoutRest: () => true, cancelWorkoutRest: () => true};
  });
  await pg.clock.install({time: new Date('2026-12-07T09:00:00-04:00')});
  await pg.goto(base + '/p.html'); await pg.clock.runFor(1500);
  await pg.evaluate(() => {
    const c = WORKOUT_STARTER_EXERCISES, pick = i => c[i % c.length];
    const ex = (k, extra) => ({id: 'x' + k, sets: '3', reps: '12', load: '20', rest: '60s', name: pick(k * 13).name, catalogId: pick(k * 13).id, ...extra});
    const dia = (id, nome, wd, n, k0, extra) => ({id, name: nome, weekday: wd, exercises: Array.from({length: n}, (_, j) => ex(k0 + j)), ...extra});
    const ficha = (id, sid, dias) => ({id, studentId: sid, name: 'Ficha ' + id, organization: 'week', visibility: 'always', startDate: '2026-11-01', days: dias});
    const students = [
      {id: 's0', name: 'Presencial A', studentType: 'presencial'},
      {id: 's1', name: 'Online B', studentType: 'online', firebaseUid: 'uidB'},
      {id: 's2', name: 'Online C', studentType: 'online', firebaseUid: 'uidC', financeEnabled: true, dueDate: '2026-12-05', paymentReminderDays: 3},
      {id: 's3', name: 'Online D', studentType: 'online', firebaseUid: 'uidD'},
      {id: 's4', name: 'Online E', studentType: 'online', firebaseUid: 'uidE'},
      {id: 's5', name: 'Presencial F', studentType: 'presencial', firebaseUid: 'uidF'},
    ];
    const plans = [ficha('p0', 's0', [dia('d0', 'Treino A', 1, 6, 0), dia('d0b', 'Treino B', 3, 5, 6)]),
      ficha('p1', 's1', [dia('d1', 'Treino A', 2, 3, 20, {bisets: [{id: 'b1', exerciseIds: ['x20', 'x21'], rounds: 4, restSeconds: 90}]}), dia('d1b', 'Treino B', 4, 5, 23)]),
      ficha('p2', 's2', [dia('d2', 'Treino A', 1, 6, 30)]), ficha('p3', 's3', [dia('d3', 'Treino A', 5, 7, 40)]), ficha('p4', 's4', [dia('d4', 'Treino A', 2, 5, 50)]),
      ficha('p5', 's5', [dia('d5', 'Treino A', 1, 4, 60)])];
    localStorage.setItem('agendaPersonalTL_v1', JSON.stringify({students, lessons: [], occurrenceStatus: {}, payments: [], history: [], workoutExecutions: [], workoutDrafts: {}, workoutPlans: plans}));
  });
  await pg.reload(); await pg.clock.runFor(2500);
  const emFoco = () => ev(() => { const d = document.getElementById('workoutDayDialog'); return !!d && d.classList.contains('open') && !!currentWorkoutDay() && workoutRunning(currentWorkoutPlan(), currentWorkoutDay()); });
  const fotos = [];
  const foto = async nome => { await pg.clock.runFor(1200); fotos.push({nome, foco: await emFoco(), areas: await pg.evaluate(() => ({...window.__areas})), envios: await pg.evaluate(() => window.__envios)}); };
  const ev = (f, a) => pg.evaluate(f, a);
  const voltar = () => ev(() => { const d = h => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => h}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => h ? 'hidden' : 'visible'}); };
    d(true); document.dispatchEvent(new Event('visibilitychange')); d(false); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
  const abrirSessao = (sid, plan, day) => ev(([sid, plan, day]) => { showScreen('workouts'); openWorkoutStudent(sid); selectWorkoutPlan(plan); openWorkoutDay(day); startWorkoutSession(); }, [sid, plan, day]);
  const mudarFicha = (pid, carga) => ev(([pid, carga]) => { const p = state.workoutPlans.find(p => p.id === pid); const d = p.days[p.days.length - 1]; d.exercises[d.exercises.length - 1].load = carga; d.exercises[0].reps = '8-10'; localStorage.setItem(DB_KEY, JSON.stringify(state)); renderAll(); }, [pid, carga]);

  await foto('1 abertura');
  await abrirSessao('s0', 'p0', 'd0'); await foto('2 sessão aberta do presencial');
  const foco2 = await emFoco();
  await voltar(); await foto('3 desbloqueio com a sessão aberta (nada mudou)');
  // Mudanças durante a sessão: ficha de outro aluno (como uma sincronização), ficha do próprio presencial pela tela, arquivamento por mensalidade.
  await mudarFicha('p1', '42');
  await ev(() => { const p = currentWorkoutPlan(); replaceWorkoutPlan({...p, days: p.days.map((d, i) => i ? d : {...d, exercises: d.exercises.map((e, j) => j ? e : {...e, load: '31'})})}, 'carga'); });
  await ev(() => { const s = state.students.find(s => s.id === 's2'); s.archived = true; s.archiveReason = 'payment-overdue'; localStorage.setItem(DB_KEY, JSON.stringify(state)); renderAll(); });
  await voltar(); await foto('4 mudanças durante a sessão + desbloqueio');
  // Termina a sessão pelo caminho real (marca um exercício, abre o registro, finaliza e salva).
  await ev(() => { const p = currentWorkoutPlan(), d = currentWorkoutDay(), k = workoutDraftKey(p.id, d.id), dr = state.workoutDrafts[k];
    commitWorkoutChange({workoutDrafts: {...state.workoutDrafts, [k]: {...dr, values: {...dr.values, [d.exercises[0].id]: {done: true, sets: '3', reps: '12', load: '31'}}}}}); });
  const fim = await ev(() => { openWorkoutExecution(); document.getElementById('workoutExecutionDate').value = '2026-12-07'; saveWorkoutExecution({preventDefault() {}});
    const p = currentWorkoutPlan(), d = currentWorkoutDay(); return {execucoes: state.workoutExecutions.length, rodando: !!(p && d && workoutRunning(p, d))}; });
  await foto('5 treino finalizado e salvo');
  // Sessão de novo; mudança fora; fecha a ficha sem finalizar.
  await abrirSessao('s0', 'p0', 'd0b'); await mudarFicha('p3', '55'); await foto('6a mudança com a sessão aberta');
  await ev(() => closeDialog('workoutDayDialog')); await foto('6b fechou a ficha sem finalizar (sem novo gatilho)');
  await voltar(); await foto('7 desbloqueio depois de fechar a ficha');
  // Sessão de novo; mudança; parar sem salvar.
  await abrirSessao('s0', 'p0', 'd0'); await mudarFicha('p4', '66'); await foto('8 mudança com a sessão aberta');
  await ev(() => stopWorkoutSession()); await foto('9 parou o treino sem salvar');
  // Outro chamador (como o "tentar de novo" do acompanhamento): ajudantes novos a cada chamada → nunca usa o guardado.
  await abrirSessao('s5', 'p5', 'd5'); await mudarFicha('p1', '77');
  const direto = await ev(() => { const h = {pixKey: PIX_KEY, video: workoutExerciseVideoUrl, visible: workoutPlanVisible, groups: window.workoutBisetGroups, shared: window.workoutBisetExercisePrescription, prescription: window.workoutTechniqueRoundPrescription};
    return state.students.map(s => JSON.stringify(APStudentModel.makeArea(state, s, h))); });
  await foto('10 sessão de outro presencial + mudança (adiada)');
  // Navegar para outra tela com a sessão ativa.
  const nav = await ev(() => { showScreen('finance'); const d = document.getElementById('workoutDayDialog'); return {aberta: d.classList.contains('open'), tela: currentScreen}; });
  await mudarFicha('p2', '88'); await foto('11 outra tela com a sessão ativa + mudança');
  // Recarregar o app com a sessão ativa (gravada).
  await pg.reload(); await pg.clock.runFor(3000); await foto('12 app reaberto com a sessão ativa');
  await abrirSessao('s5', 'p5', 'd5'); await voltar(); await foto('13 reabriu a sessão e desbloqueou');
  const r = {fotos, erros, foco2, fim, direto, nav, s0: fotos.slice(1, 5).map(f => (JSON.parse(f.areas.s0 || '{}').plans || [])[0]?.days?.[0]?.exercises?.[0]?.rows?.[0])};
  await ctx.close(); return r;
}

(async () => {
  const srv = http.createServer((q, s) => { const u = q.url.replace(/\?.*/, ''); if (paginas[u]) { s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); s.end(paginas[u]); } else { s.writeHead(404); s.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const nav = await chromium.launch();
  // Mesma página servida em /p.html: o roteiro recebe a URL certa trocando a rota.
  const rodar = async rota => { paginas['/p.html'] = paginas[rota]; return roteiro(nav, base, rota); };
  const X = await rodar('/x.html'), X2 = await rodar('/x.html'), XC = await rodar('/xc.html'), PC = await rodar('/pc.html'), XR = await rodar('/xr.html');
  paginas['/p.html'] = pura; const P = await roteiro(nav, base, '/p.html');
  const XV = await rodar('/xv.html'), XVC = await rodar('/xvc.html');
  await nav.close(); srv.close();
  const alunos = ['s0', 's1', 's2', 's3', 's4', 's5'];
  const igual = (a, b, f) => alunos.every(s => a.fotos[f].areas[s] === b.fotos[f].areas[s]);
  const dif = (a, b, f) => alunos.filter(s => a.fotos[f].areas[s] !== b.fotos[f].areas[s]).join(',');
  conferir('controle: duas execuções da 392 sem C são idênticas em todos os passos', X.fotos.every((_, f) => igual(X, X2, f)));
  conferir('a sessão aberta conta como foco (ficha do dia aberta e execução ativa)', XC.foco2 === true);
  conferir('o treino foi finalizado de verdade (execução gravada, sessão encerrada)', XC.fim.execucoes === 1 && XC.fim.rodando === false, JSON.stringify(XC.fim));
  const ESPERA = {3: 'adiado', 5: 'adiado', 6: 'adiado', 8: 'adiado', 10: 'adiado', 11: 'adiado'}; // índices das fotos (0 = passo 1)
  for (let f = 0; f < X.fotos.length; f++) {
    const nome = X.fotos[f].nome;
    conferir(`envios: XC chama o envio o mesmo número de vezes que X [${nome}]`, XC.fotos[f].envios === X.fotos[f].envios, XC.fotos[f].envios + ' × ' + X.fotos[f].envios);
    if (ESPERA[f] === 'adiado') {
      // Durante o foco, XC repete o que já tinha enviado (nada novo sobe): igual ao passo anterior de XC.
      const antes = XC.fotos[f - 1];
      conferir(`adiado: com a sessão aberta, XC não envia nada diferente do que já tinha enviado [${nome}]`, alunos.every(s => XC.fotos[f].areas[s] === antes.areas[s]), dif(XC, {fotos: Object.assign([], {[f]: antes})}, f));
    } else {
      conferir(`XC idêntico a X para todos os alunos [${nome}]`, igual(XC, X, f), dif(XC, X, f));
    }
  }
  // As mudanças de fato mudaram a área em X (senão o "adiado" não provaria nada).
  console.log('INFO   s0 linha 1 em X nos passos 2-5: ' + JSON.stringify(X.s0));
  conferir('sanidade: as mudanças durante a sessão mudam a área em X (s0, s1, s2)', ['s0', 's1', 's2'].every(s => X.fotos[3].areas[s] !== X.fotos[2].areas[s]), dif(X, {fotos: Object.assign([], {3: X.fotos[2]})}, 3));
  conferir('sanidade: a mudança do passo 8 muda a área de s4 em X', X.fotos[8].areas.s4 !== X.fotos[7].areas.s4);
  console.log('INFO   foco em cada passo (XC): ' + XC.fotos.map(f => f.nome.split(' ')[0] + '=' + f.foco).join(' '));
  conferir('outro chamador com ajudantes novos recebe a área atual mesmo com a sessão aberta (XC = X)', JSON.stringify(XC.direto) === JSON.stringify(X.direto));
  console.log('INFO   showScreen com a sessão ativa: ' + JSON.stringify(XC.nav) + ' (a ficha do dia continua aberta por cima; o adiamento continua, passo 11)');
  conferir('C sem #341/#344 (sobre a 390 pura) também entrega o mesmo que a 390 pura fora do foco', [0, 1, 2, 4, 7, 9, 12, 13].every(f => igual(PC, P, f)), [0, 1, 2, 4, 7, 9, 12, 13].map(f => dif(PC, P, f)).join('|'));
  conferir('com a correção do vídeo apagado (#342) também: fora do foco XVC = XV em todos os passos sem adiamento', [0, 1, 2, 4, 7, 9, 12, 13].every(f => igual(XVC, XV, f)), [0, 1, 2, 4, 7, 9, 12, 13].map(f => dif(XVC, XV, f)).join('|'));
  conferir('com #342: no foco XVC repete o que já tinha enviado', [3, 5, 6, 8, 10, 11].every(f => alunos.every(s => XVC.fotos[f].areas[s] === XVC.fotos[f - 1].areas[s])));
  conferir('erros de página: nenhum em X, XC, PC, P, XV e XVC', [X, XC, PC, P, XV, XVC].every(r => r.erros.length === 0), [X, XC, PC, P, XV, XVC].map(r => r.erros.join(';')).join(' / '));
  conferir('erros de página: nenhum em X, XC, PC e P', [X, XC, PC, P].every(r => r.erros.length === 0), [X, XC, PC, P].map(r => r.erros.join(';')).join(' / '));
  // Controle errado: sempre reaproveita, mesmo fora do foco → PRECISA reprovar no fim do treino.
  conferir('controle errado (reaproveita sempre) é reprovado: depois de finalizar, a área fica velha', !igual(XR, X, 4), 'o teste não detectou a área velha');
  const estatico = C.prototipo();
  conferir('controle errado foi montado (trecho trocado)', errado !== original);
  conferir('trecho sem armazenamento, timers, rede, ponte Android, envio ou alarmes', !/localStorage|sessionStorage|setTimeout|setInterval|fetch\(|XMLHttpRequest|Android|\.stage\(|syncNativeAlarms|indexedDB/.test(estatico));
  console.log('\nResumo de envios por passo (X / XC):'); X.fotos.forEach((f, i) => console.log('  ' + f.nome + ': ' + f.envios + ' / ' + XC.fotos[i].envios));
  console.log(falhas ? `\nREPROVADO: ${falhas} falha(s)` : `\nAPROVADO: ${log.length} verificações`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

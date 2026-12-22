'use strict';
// Bancada dos feedbacks: a página REAL do professor (referência do manifesto), com o ap-feedback-sync REAL do index.html e o servidor de
// dados que roda dentro da página (ap-servidor-firebase). Só o Firestore é simulado, com contagem de pedidos, documentos e bytes.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const RAIZ = path.resolve(__dirname, '../../../..'); process.chdir(RAIZ);
const {chromium} = require('playwright');
const L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs')), A = require(path.join(RAIZ, 'equipe/testes/desempenho-treino/correcao-a.cjs'));
const lerJ = f => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
const PROF = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', PATCH = lerJ('AgendaPersonal-Professor-Feedback-Sem-Pressa-Para-Revisar.agenda.json');
const arquivos = L.referenciaEfetiva(lerJ('equipe/canonico/manifesto.json')).files;
const sinc = (() => { const b = L.blocos(arquivos['index.html']).get('ap-feedback-sync'); return arquivos['index.html'].slice(b.inicio, b.fim); })();
const comSinc = html => { const i = html.lastIndexOf('</body>'); return html.slice(0, i) + '<script>' + sinc + '</script>' + html.slice(i); };
const paginas = {'/antes.html': comSinc(arquivos['professor.html']), '/depois.html': comSinc(A.aplicar(arquivos['professor.html'], PATCH))};
const aba = s => Buffer.from(JSON.stringify(s)).toString('base64url'), TOKEN = aba({alg: 'none'}) + '.' + aba({user_id: PROF, sub: PROF}) + '.assinaturaficticia00000000';
const hex = n => n.toString(16).padStart(64, '0');

// Nuvem simulada: por conta, documentos de feedback e de sessões (treinos online).
function nuvem({alunos = 10, treinos = 60, feedbacks = 20, agora}) {
  const c = {pedidos: 0, documentos: 0, bytes: 0, criados: []}, contas = new Map(), estado = {falharCriar: 0, falharLer: false, atraso: 0};
  const dia = 864e5, str = v => ({stringValue: v});
  const sessao = (uid, n, quando, comentario) => { const w = {id: 'w' + n, startedAt: quando - 36e5, finishedAt: quando, incomplete: false, workoutName: 'Treino ' + n % 5, intensity: 'Moderada', comment: comentario,
      exerciseRecords: Array.from({length: 6}, (_, k) => ({exerciseId: 'e' + k, name: 'Exercício de exemplo ' + k, done: [true, true, true], reps: '12', loads: ['20', '20', '20'], load: '20'}))};
    return {id: hex(n), fields: {uid: str(uid), professorId: str(PROF), json: str(JSON.stringify({workout: w})), receivedAt: str(new Date(quando).toISOString())}}; };
  const pedido = (s, resposta) => ({id: s.id, fields: {uid: str(s.uid), professorId: str(PROF), sessao: str(JSON.stringify(s)), criadoEm: str(new Date(s.finishedAt).toISOString()), respondido: {booleanValue: !!resposta}, resposta: str(resposta ? JSON.stringify(resposta) : '')}});
  for (let a = 0; a < alunos; a++) {
    const uid = 'conta' + a;
    contas.set(uid, {sessoes: Array.from({length: treinos}, (_, n) => sessao(uid, a * 1e4 + n, agora - (n + 1) * dia, 'Comentário ' + n)),
      feedback: Array.from({length: feedbacks}, (_, n) => { const f = agora - (n + 2) * dia, id = 'fb_antigo_' + a + '_' + n;
        return pedido({id, uid, studentId: 's' + a, studentName: 'Aluno ' + a, planName: 'Ficha', dayName: 'Treino A', startedAt: f - 36e5, finishedAt: f, teacherEvaluation: {note: 'Boa execução', effort: 7}},
          {intensity: 'Moderada', comment: 'Resposta ' + n, mutationId: 'mut_' + a + '_' + n, receivedAt: new Date(f).toISOString(), publicationBasis: 'contract'}); })});
  }
  async function atender(q, s, corpoTexto) {
    const u = new URL(q.url, 'http://x'), metodo = q.method;
    const p = decodeURIComponent(u.pathname).split('/documents/')[1] || '', [, uid, col, id] = p.split('/'), conta = contas.get(uid);
    const dar = (status, corpo) => { const body = JSON.stringify(corpo); c.bytes += Buffer.byteLength(body); s.writeHead(status, {'content-type': 'application/json'}); s.end(body); };
    if (!conta) return dar(404, {});
    if (estado.atraso) await new Promise(r => setTimeout(r, estado.atraso));
    const doc = (d, col) => ({name: 'projects/p/databases/(default)/documents/usuarios/' + uid + '/' + col + '/' + d.id, fields: d.fields});
    if (metodo === 'POST' && col === 'feedback') {
      if (estado.falharCriar > 0) { estado.falharCriar--; return dar(503, {error: {status: 'UNAVAILABLE'}}); }
      const novo = u.searchParams.get('documentId'); if (conta.feedback.some(d => d.id === novo)) return dar(409, {error: {status: 'ALREADY_EXISTS'}});
      const d = {id: novo, fields: JSON.parse(corpoTexto).fields}; conta.feedback.push(d); c.criados.push(novo); return dar(200, doc(d, col));
    }
    if (!col) return dar(200, {name: 'usuarios/' + uid, fields: {perfil: str('aluno'), professorId: str(PROF), ativo: {booleanValue: true}}});
    if (id) return dar(404, {});
    c.pedidos++; if (estado.falharLer) return dar(503, {error: {status: 'UNAVAILABLE'}});
    const lista = conta[col] || [], de = Number(u.searchParams.get('pageToken') || 0), n = Number(u.searchParams.get('pageSize') || 50), parte = lista.slice(de, de + n);
    c.documentos += Math.max(1, parte.length);
    return dar(200, {...(parte.length ? {documents: parte.map(d => doc(d, col))} : {}), ...(de + n < lista.length ? {nextPageToken: String(de + n)} : {})});
  }
  return {c, contas, estado, atender, sessao, zerar() { c.pedidos = c.documentos = c.bytes = 0; },
    responder(uid, id, comentario) { const d = contas.get(uid).feedback.find(d => d.id === id); d.fields.respondido = {booleanValue: true}; d.fields.resposta = str(JSON.stringify({intensity: 'Intensa', comment: comentario, mutationId: 'mut_novo', receivedAt: new Date(agora).toISOString(), publicationBasis: 'contract'})); }};
}

// Agenda fictícia do tamanho da do aparelho (cerca de 1 MB quando execucoes = 900).
function agenda({alunos = 10, execucoes = 0, agora}) {
  const ex = k => ({id: 'x' + k, sets: '3', reps: '12', load: '20', rest: '60s', name: 'Exercício ' + k});
  const iso = d => new Date(d).toISOString();
  return {students: Array.from({length: alunos}, (_, i) => ({id: 's' + i, name: 'Aluno ' + i, studentType: i < 5 ? 'presencial' : 'online', firebaseUid: 'conta' + i})), lessons: [], payments: [], history: [], occurrenceStatus: {}, workoutDrafts: {}, lessonTimers: {},
    workoutPlans: Array.from({length: alunos}, (_, i) => ({id: 'p' + i, studentId: 's' + i, name: 'Ficha ' + i, organization: 'week', visibility: 'always', startDate: '2026-11-01', days: Array.from({length: 10}, (_, d) => ({id: 'd' + i + '_' + d, name: 'Treino ' + d, weekday: d % 7, exercises: Array.from({length: 6}, (_, j) => ex(i * 100 + d * 6 + j))}))})),
    workoutExecutions: Array.from({length: execucoes}, (_, n) => { const f = agora - (n + 2) * 864e5; return {id: 'velho' + n, studentId: 's' + n % 5, planId: 'p' + n % 5, dayId: 'd' + n % 5 + '_0', planName: 'Ficha', dayName: 'Treino 0', date: iso(f).slice(0, 10), startedAt: iso(f - 36e5), finishedAt: iso(f), note: '', effort: 7,
      exercises: Array.from({length: 6}, (_, k) => ({id: 'x' + k, name: 'Exercício ' + k, sets: '3', reps: '12', load: '20', done: true, series: [{reps: '12', load: '20'}, {reps: '12', load: '20'}, {reps: '12', load: '20'}]}))}; })};
}

async function servir() {
  const nuvens = new Map(); // o caminho /nuvem/<n>/… leva à nuvem simulada da página n
  const srv = http.createServer((q, s) => {
    const n = /^\/nuvem\/(\d+)\//.exec(q.url);
    if (n) { const N = nuvens.get(n[1]); let t = ''; N.vivos++; s.on('close', () => { N.vivos--; }); q.on('data', d => { t += d; }); q.on('end', () => { void N.atender(q, s, t); }); return; }
    const h = paginas[q.url.replace(/\?.*/, '')]; s.writeHead(h ? 200 : 404, {'Content-Type': 'text/html; charset=utf-8'}); s.end(h || '');
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  return {nav, nuvens, base: 'http://127.0.0.1:' + srv.address().port, fechar: async () => { await nav.close(); srv.close(); }};
}

// relogio: horas controladas pelo teste. passar(ms) avança o relógio em passos de 5 s e espera a rede simulada terminar em cada passo.
async function abrir(S, pagina, N, dados, {relogio, agora}) {
  const ctx = await S.nav.newContext({viewport: {width: 412, height: 915}, timezoneId: 'America/Cuiaba', locale: 'pt-BR'}), pg = await ctx.newPage(), erros = [];
  const num = String(S.nuvens.size + 1); N.vivos = 0; S.nuvens.set(num, N);
  pg.on('pageerror', e => erros.push(e.message.slice(0, 300))); pg.on('dialog', d => d.accept());
  await ctx.route(u => !u.href.startsWith(S.base), rota => rota.abort());
  await pg.addInitScript(raiz => { const f = window.fetch.bind(window); window.fetch = (u, o) => f(typeof u === 'string' && u.startsWith('https://firestore.googleapis.com/') ? raiz + u.slice(32) : u, o); }, S.base + '/nuvem/' + num);
  await pg.addInitScript(token => {
    window.exSave = () => true; window.__alarmes = 0; window.__avisos = [];
    window.APaccounts = {isTeacher: () => window.__professor !== false, teacherUid: () => '', getPhotoToken: async () => token, stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
    window.Android = {syncLessonAlarms: () => { window.__alarmes++; return true; }, getTimerOverlayStatus: () => '{}', startLessonTimer: () => true, cancelLessonTimer: () => true, startWorkoutRest: () => true, cancelWorkoutRest: () => true};
  }, TOKEN);
  await pg.addInitScript(d => { if (!sessionStorage.getItem('pronto')) { sessionStorage.setItem('pronto', '1'); localStorage.setItem('agendaPersonalTL_v1', d); } }, JSON.stringify(dados));
  if (relogio) { await pg.clock.install({time: new Date(agora)}); await pg.clock.pauseAt(new Date(agora + 1)); }
  // Quieto: nenhuma chamada de feedback em andamento na página nem na nuvem, em 3 conferências seguidas.
  const quieto = async () => { for (let n = 0, fim = Date.now() + 45000; Date.now() < fim;) { const p = await pg.evaluate(() => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(window.__pend); c.port2.postMessage(0); })); n = p || N.vivos ? 0 : n + 1; if (n >= 3) return; if (p) await new Promise(r => setTimeout(r, 4)); } throw Error('a rede simulada não parou: página ' + await pg.evaluate(() => window.__pend) + ', nuvem ' + N.vivos); };
  // Esperas longas vão aos saltos: rodar cada temporizador de 200 ms por 15 min só gastaria tempo.
  const passar = async (ms, passo = 5000) => { if (ms >= 300000 || passo >= 30000) return saltar(ms, ms >= 300000 ? 60000 : 30000); for (let t = 0; t < ms; t += passo) { await pg.clock.runFor(Math.min(passo, ms - t)); await quieto(); } };
  // Salto: cada temporizador vencido dispara uma vez por passo. Com passo de 30 s, o da busca (30 s) dispara em todos.
  const saltar = async (ms, passo = 30000) => { for (let t = 0; t < ms; t += passo) { await pg.clock.fastForward(passo); await quieto(); } };
  await pg.goto(S.base + pagina);
  // Conta as chamadas em andamento, sem mudar o que o APFeedbackSync real faz.
  await pg.evaluate(() => { window.__pend = 0; const o = window.APFeedbackSync, conta = f => async (...a) => { window.__pend++; try { return await f(...a); } finally { window.__pend--; } }; window.APFeedbackSync = {...o, inbox: conta(o.inbox), create: conta(o.create)}; });
  const ev = (f, a) => pg.evaluate(f, a);
  const ocultar = h => ev(h => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => h}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => h ? 'hidden' : 'visible'}); document.dispatchEvent(new Event('visibilitychange')); }, h);
  return {ctx, pg, ev, erros, passar, saltar, quieto, ocultar};
}
// Agenda de quem já recebeu tudo o que está na nuvem, como no aparelho: a primeira carga grava a agenda inteira a cada feedback novo.
async function jaRecebida(S, opcoes, dados) {
  const T = await abrir(S, '/antes.html', nuvem(opcoes), dados, {relogio: true, agora: opcoes.agora});
  await T.saltar(30000); const d = JSON.parse(await T.ev(() => localStorage.getItem(DB_KEY))); await T.ctx.close(); return d;
}
module.exports = {jaRecebida, nuvem, agenda, servir, abrir, PATCH, RAIZ};

'use strict';
// Sincronização leve (1.12.410) no Chromium: a página REAL do professor (núcleo, ponte e todos os outros blocos do pacote), com
// IndexedDB, travas e janelas de verdade. Só o Firestore é falso (em memória, atrás da API REST que a ponte usa). Dados FICTÍCIOS.
// Os mesmos roteiros rodam na versão anterior (1.12.409) e na nova, lado a lado: a cada passo a conta, a evolução publicada, os dados
// gravados, os da tela, as avaliações e o texto da janela Sincronizar têm de ser IGUAIS; na nova, as leituras da agenda têm de sumir.
// A consulta de 30 s é chamada pelo teste (mesma função que o relógio da página chamaria), para não depender de espera.
// Os roteiros "envio" e "presencial" não comparam versões: conferem cada registro (gravação durante o envio). O "presencial" usa a página
// REAL do app presencial (PR #350) como segundo aparelho; ela não está neste branch e só entra se for informada.
// Uso: node equipe/testes/navegador/sincronizacao-leve/sincronizacao-leve-chrome.cjs [pacote.agenda.json]
//      [--so=um|dois|janelas|exclusao|instante|envio|presencial] [--presencial=<index.html do app presencial>]
const path = require('node:path'), fs = require('node:fs'), {chromium} = require('playwright');
const arq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')); if (arq) process.env.PACOTE = path.resolve(arq);
const {T, ANTIGO, NOVO, bloco} = require('../../sincronizacao-leve/comum.cjs'), {CORRECAO} = require('../../sincronizacao-leve/registros.cjs');
const PAGINA = process.argv.find(a => a.startsWith('--presencial='))?.slice(13), PRESENCIAL = PAGINA && fs.readFileSync(PAGINA, 'utf8');
const DB_KEY = 'agendaPersonalTL_v1', AVAL = 'tiago-lima-avaliacoes-v1', ORIGEM = 'https://t.local/', BASE = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents/';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), TOKEN = b64({alg: 'none'}) + '.' + b64({user_id: T, sub: T}) + '.assinaturaficticia00000000', s = v => ({stringValue: v});
let falhas = 0; const conferir = (nome, ok, detalhe = '') => { console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 700))); if (!ok) falhas++; };

function conta() {
  const banco = new Map(); let relogio = 0; const por = (p, fields) => banco.set(p, {fields, updateTime: 't' + (++relogio)}), c = {leu: 0, gravou: 0, pedidos: 0, bytes: 0, fora: false};
  for (let i = 0; i < 4; i++) por('usuarios/conta' + i, {perfil: s('aluno'), professorId: s(T), ativo: {booleanValue: true}});
  c.rota = async r => {
    const q = r.request(), m = q.method(), u = new URL(q.url()), p = decodeURIComponent(u.pathname.split('/documents/')[1] || ''), segs = p.split('/'), d = banco.get(p), H = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'};
    if (m === 'OPTIONS') return r.fulfill({status: 204, headers: H}).catch(() => {}); if (c.fora) return r.abort('internetdisconnected').catch(() => {});
    c.pedidos++; if (/\/partes\//.test(p)) m === 'GET' ? c.leu++ : m === 'PATCH' && c.gravou++;
    if (m === 'PATCH' && c.noMeio && p.endsWith(c.noMeio.fim)) { const {f} = c.noMeio; c.noMeio = null; await f(); } // o que acontece no aparelho enquanto a conta ainda não respondeu
    const doc = (k, v, campos) => ({name: 'projects/x/databases/(default)/documents/' + k, fields: campos.length ? Object.fromEntries(Object.entries(v.fields).filter(([f]) => campos.includes(f))) : v.fields, updateTime: v.updateTime}); let st = 200, b = {};
    if (m === 'POST' && u.pathname.endsWith('/documents:commit')) {
      const W = JSON.parse(q.postData()).writes.map(w => ({...w, k: (w.delete || w.update.name).split('/documents/')[1]})), falta = w => { const d = banco.get(w.k), x = w.currentDocument; return x?.exists === true && !d || x?.updateTime && d?.updateTime !== x.updateTime; };
      if (W.some(falta)) { st = 400; b = {error: {status: 'FAILED_PRECONDITION'}}; } else for (const w of W) { if (w.delete) banco.delete(w.k); else por(w.k, {...(w.updateMask ? banco.get(w.k)?.fields : {}), ...w.update.fields, ...Object.fromEntries((w.updateTransforms || []).map(x => [x.fieldPath, {timestampValue: new Date().toISOString()}]))}); }
    } else if (m === 'GET' && segs.length % 2 === 0) d ? b = doc(p, d, []) : st = 404;
    else if (m === 'GET') { const f = [...banco].filter(([k]) => k.startsWith(p + '/') && k.split('/').length === segs.length + 1).sort(); if (f.length) b = {documents: f.map(([k, v]) => doc(k, v, []))}; }
    else if (m === 'PATCH') { const ex = u.searchParams.get('currentDocument.exists'), ut = u.searchParams.get('currentDocument.updateTime'); if (ex === 'false' && d || ut && d?.updateTime !== ut) { st = 400; b = {error: {status: 'FAILED_PRECONDITION'}}; } else { por(p, JSON.parse(q.postData()).fields); b = doc(p, banco.get(p), u.searchParams.getAll('mask.fieldPaths')); } }
    else if (m === 'DELETE') banco.delete(p); else st = 400;
    const texto = JSON.stringify(b); c.bytes += texto.length; await r.fulfill({status: st, contentType: 'application/json', headers: H, body: texto}).catch(() => {});
  };
  c.agenda = () => { const a = banco.get('professor/' + T + '/agenda/atual'); if (!a) return null; let t = ''; for (let i = 0; i < Number(a.fields.partes.integerValue); i++) t += banco.get('professor/' + T + '/revisoes/' + a.fields.revision.stringValue + '/partes/' + i).fields.dado.stringValue; return JSON.parse(t).snapshot; };
  c.evolucao = () => [...banco].filter(([k]) => k.endsWith('/evolucao/atual')).sort().map(([k, v]) => [k, v.fields.studentId?.stringValue, v.fields.bloqueio?.stringValue, v.fields.json?.stringValue]);
  c.excluir = (id, uid) => { const k = 'professor/' + T + '/controle/exclusoes', n = Number(banco.get(k)?.fields.n.integerValue || 0) + 1; por(k, {n: {integerValue: String(n)}}); por('professor/' + T + '/excluidos/' + id, {studentId: s(id)}); por('exclusoes/' + uid, {uid: s(uid), studentId: s(id), etapa: s('concluida'), geracao: s('g1')}); };
  return c;
}

const DIA = (i, d) => ({id: 'd' + i + d, name: 'Treino ' + 'ABC'[d], weekday: d, exercises: Array.from({length: 5}, (_, j) => ({id: 'e' + i + d + j, name: 'Exercício ' + j, sets: '3', reps: '12', load: '20', rest: '60s'}))});
const AGENDA = () => ({students: [0, 1, 2, 3].map(i => ({id: 's' + i, name: 'Aluno Fictício ' + i, phone: '6599999000' + i, studentType: 'online', firebaseUid: 'conta' + i})), lessons: [], occurrenceStatus: {}, lessonTimers: {}, workoutDrafts: {},
  workoutPlans: [0, 1, 2, 3].map(i => ({id: 'p' + i, studentId: 's' + i, name: 'Ficha ' + i, organization: 'week', visibility: 'always', startDate: '2026-11-01', days: [0, 1, 2].map(d => DIA(i, d))})),
  payments: [0, 1, 2, 3].map(i => PG('g' + i, i, '150,00')), nota: 'á'.repeat(400000),
  workoutExecutions: Array.from({length: 12}, (_, n) => ({id: 'x' + n, studentId: 's' + n % 4, planId: 'p' + n % 4, dayId: 'd' + n % 4 + '0', planName: 'Ficha', dayName: 'Treino A', date: '2026-12-' + String(n + 1).padStart(2, '0'), startedAt: '2026-12-01T10:00:00.000Z', finishedAt: '2026-12-01T11:00:00.000Z', effort: 7, totalExercises: 1, exercises: [{exerciseId: 'e0', name: 'Agachamento', prescribed: {sets: '3', reps: '12', load: '20'}, performedSets: [1, 2, 3].map(r => ({round: r, reps: 12, load: '20', done: true}))}]}))});
function PG(id, i, valor) { return {id, studentId: 's' + i, studentName: 'Aluno Fictício ' + i, dueDate: '2026-12-10', paidAt: '2026-12-10', amount: valor, method: 'pix'}; }
const AVALIACOES = {clients: [{id: 'c0', name: 'Aluno Fictício 0', agendaStudentId: 's0', assessments: [{id: 'av0', date: '2026-12-01', data: {weight: 70}, photos: [], createdAt: '2026-12-01T10:00:00.000Z'}]}]};

// Um aparelho do professor: armazenamento próprio (contexto do navegador) na mesma conta.
async function aparelho(browser, html, c, dados, login = false, presencial = false) {
  const ctx = await browser.newContext({viewport: {width: 393, height: 851}, timezoneId: 'America/Cuiaba', locale: 'pt-BR'}), x = {ctx, erros: []};
  // Desde a 1.12.411, mudanças seguidas vão juntas (cena "seguidas" de sincronizacao-sem-travar). Nestes roteiros passam 15 s, no relógio da
  // página, antes de cada mudança: o que se confere aqui é cada uma por si, igual nas duas versões.
  await ctx.addInitScript(() => { const agora = Date.now; let mais = 0; Date.now = () => agora.call(Date) + mais; window.__passa15 = () => { mais += 15e3; }; });
  // O app presencial é a página inteira (não fica dentro do aplicativo) e entra pelo SDK do Firebase: aqui o SDK responde com o professor.
  if (presencial) await ctx.addInitScript(({T, TOKEN}) => {
    const u = {uid: T, getIdToken: async () => TOKEN}, sdk = [{getApps: () => [], initializeApp: () => ({})}, {getAuth: () => ({}), onAuthStateChanged: (_, f) => { f(u); }}]; Object.defineProperty(window, 'APloadFirebase', {get: () => async () => sdk, set() {}});
    const si = window.setInterval; window.__cada30 = []; window.setInterval = (f, ms, ...a) => ms === 3e4 ? (window.__cada30.push(f), 0) : si(f, ms, ...a);
  }, {T, TOKEN}); else
  await ctx.addInitScript(({T, TOKEN, login}) => {
    window.APaccounts = {isTeacher: () => true, teacherUid: () => T, getPublicationToken: () => Promise.resolve(TOKEN), getPhotoToken: async () => TOKEN, retry() {}, logout() {}, registrationSdk: () => login ? Promise.resolve({auth: {currentUser: {uid: T, getIdToken: async () => TOKEN}}}) : null, stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null};
    const si = window.setInterval; window.__cada30 = []; window.setInterval = (f, ms, ...a) => ms === 3e4 ? (window.__cada30.push(f), 0) : si(f, ms, ...a);
  }, {T, TOKEN, login});
  await ctx.route('**/*', r => { const u = r.request().url(); return u.startsWith(BASE.slice(0, -1)) ? c.rota(r) : u === ORIGEM + '?vazio' ? r.fulfill({contentType: 'text/html', body: '<!doctype html>'}) : u === ORIGEM ? r.fulfill({contentType: 'text/html', body: html}) : r.abort(); });
  if (dados) { const p = await ctx.newPage(); await p.goto(ORIGEM + '?vazio'); await p.evaluate(([k, a, v, b]) => { localStorage.setItem(k, a); localStorage.setItem(v, b); }, [DB_KEY, JSON.stringify(AGENDA()), AVAL, JSON.stringify(AVALIACOES)]); await p.close(); }
  x.abrir = async () => { const p = await ctx.newPage(); p.on('pageerror', e => x.erros.push(e.message.slice(0, 200))); p.on('dialog', d => d.accept().catch(() => {})); await p.goto(ORIGEM, {waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => typeof APTeacherSync === 'object' && APTeacherSync.status().revision, null, {timeout: 90000}); await calma(p); return p; };
  return x;
}
// Espera a sincronização parar de vez (inclui a que o app marca para 900 ms depois de cada alteração).
const calma = p => p.evaluate(async () => { const t = ms => new Promise(r => setTimeout(r, ms)), fim = Date.now() + 15000; let livre = 0; while (livre < 1300) { if (Date.now() > fim) throw Error('a sincronização não parou'); await t(50); livre = APTeacherSync.status().busy ? 0 : livre + 50; } });
const trinta = async p => { await p.evaluate(async () => { for (const f of window.__cada30) await f(); }); await calma(p); };
const editar = async (p, f, a) => { await p.evaluate(({f, a}) => { __passa15(); new Function('state', 'a', f)(state, a); save(); }, {f, a}); await calma(p); };
const NOVO_PG = "state.payments.unshift(a)", idb = (p, banco, loja, chave, f) => p.evaluate(({banco, loja, chave, f}) => new Promise((ok, no) => { const q = indexedDB.open(banco); q.onerror = no; q.onsuccess = () => { const d = q.result, tx = d.transaction(loja, 'readwrite'), o = tx.objectStore(loja), g = o.get(chave); g.onsuccess = () => { const v = g.result; if (f) { new Function('v', f)(v); o.put(v, chave); } tx.oncomplete = () => { d.close(); ok(v); }; }; }; }), {banco, loja, chave, f});
const aval = (p, f) => idb(p, AVAL, 'records', 'workspace', f), base = (p, f) => idb(p, 'agenda-teacher-sync-' + T, 'sync', 'base', f);
const ordenar = v => Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ordenar(v[k])])) : v;
async function foto(c, ...paginas) {
  const f = {conta: c.agenda(), evolucao: c.evolucao()}; let i = 0;
  for (const p of paginas) f['aparelho' + (++i)] = {...await p.evaluate(k => ({gravado: JSON.parse(localStorage.getItem(k)), tela: JSON.parse(JSON.stringify(state)), janela: document.getElementById('apTeacherSyncDialog')?.innerHTML, tipo: document.getElementById('apTeacherSync')?.dataset.kind, conflitos: APTeacherSync.status().conflicts}), DB_KEY), avaliacoes: await aval(p), base: (await base(p)).snapshot};
  return ordenar(f);
}
const texto = p => p.evaluate(() => document.querySelector('#apTeacherSync p').textContent), tela = (p, f) => p.evaluate(f => new Function('state', 'return ' + f)(state), f);

// ---------- Gravação durante o envio: confere cada registro, sem comparar versões ----------
// O outro aparelho (q) mudou a conta; este (a) tem alteração, reúne e envia; no meio do envio entra mais uma gravação nele: do professor
// (com o app aberto) ou do próprio app, um feedback que chega (com o app fechado logo depois). Devolve o que falta em cada lugar.
const mexer = (p, js, d) => p.evaluate(({js, d}) => { __passa15(); new Function('state', 'a', js)(state, d); save(); }, {js, d}), agora = async p => { await p.evaluate(() => APPresencialConta.agora()); await calma(p); };
async function gravarNoEnvio(c, a, p, q, fim, fecha, n, {doOutro, deste, noMeio, consultar = [trinta, trinta], recebe = () => true}) {
  const m = noMeio(fecha); let entrou; const chegou = new Promise(r => { entrou = r; }); await mexer(q, doOutro.js, doOutro.dados(n)); await calma(q);
  c.noMeio = {fim, f: async () => { await mexer(p, m.js, m.dados(n)); entrou(); }}; await mexer(p, deste.js, deste.dados(n)); await Promise.race([chegou, new Promise((_, no) => setTimeout(() => no(Error('o envio não passou por ' + fim)), 20000))]);
  await p.waitForFunction(() => !APTeacherSync.status().busy, null, {timeout: 20000, polling: 20}); if (fecha) { await p.close(); p = await a.abrir(); } else await calma(p);
  for (let i = 0; i < 2; i++) { await consultar[0](p); await consultar[1](q); }
  const ler = z => z.evaluate(k => [JSON.parse(localStorage.getItem(k)), JSON.parse(JSON.stringify(state))], DB_KEY), [g1, t1] = await ler(p), [g2, t2] = await ler(q), faltam = [];
  for (const [onde, ag] of [['conta', c.agenda().agenda], ['este, gravado', g1], ['este, na tela', t1], ['outro, gravado', g2], ['outro, na tela', t2]]) {
    for (const [lista, id] of [doOutro, deste, m].flatMap(f => Object.entries(f.ids(n)))) if (recebe(onde, lista) && !(ag[lista] || []).some(x => x.id === id)) faltam.push(id + ' · ' + onde);
    if (doOutro.carga && ag.workoutPlans.find(x => x.id === 'p0').days[0].exercises[0].load !== doOutro.carga(n)) faltam.push('carga · ' + onde); }
  return {p, caso: fim.slice(1) + (fecha ? ' · feedback chega, app fechado logo depois' : ' · professor salva, app aberto'), faltam, conflitos: await p.evaluate(() => APTeacherSync.status().conflicts) + await q.evaluate(() => APTeacherSync.status().conflicts)};
}
const FEED = (id, i) => ({id, uid: 'conta' + i, studentId: 's' + i, status: 'sent', createdAt: '2026-12-20T10:00:00.000Z', planName: 'Ficha', dayName: 'Treino A'});
const FEEDBACK = (id, i) => ({js: '(state.workoutFeedbackRequests||=[]).unshift(a)', dados: n => FEED(id + n, i), ids: n => ({workoutFeedbackRequests: id + n})}), PAGAMENTO = (id, i) => ({js: 'state.payments.unshift(a)', dados: n => PG(id + n, i, '10,00'), ids: n => ({payments: id + n})});
// Treino finalizado, como o aplicativo grava: a execução, o pedido de feedback e a linha do histórico.
const TREINO = id => ({js: 'state.workoutExecutions.unshift(a.x);(state.workoutFeedbackRequests||=[]).unshift(a.f);state.history.unshift(a.h)', ids: n => ({workoutExecutions: id + n, workoutFeedbackRequests: id + 'f' + n, history: id + 'h' + n}), dados: n => ({x: {...AGENDA().workoutExecutions[0], id: id + n}, f: FEED(id + 'f' + n, 0), h: {id: id + 'h' + n, at: '2026-12-20T10:00:00.000Z', text: 'Treino'}})});
const CADASTRO = {js: "state.students.push(a.s);state.payments.unshift(a.g);state.workoutPlans.push(a.p);state.workoutPlans.find(p=>p.id==='p0').days[0].exercises[0].load=a.c", ids: n => ({students: 'sB' + n, payments: 'gB' + n, workoutPlans: 'pB' + n}), carga: n => String(50 + n),
  dados: n => ({s: {id: 'sB' + n, name: 'Aluno Novo ' + n, phone: '', studentType: 'presencial'}, g: PG('gB' + n, 1, '99,00'), p: {id: 'pB' + n, studentId: 's0', name: 'Ficha nova ' + n, organization: 'week', visibility: 'always', startDate: '2026-12-01', days: [DIA(7, 0)]}, c: String(50 + n)})};
const NO_ENVIO = {doOutro: CADASTRO, deste: PAGAMENTO('gA', 0), noMeio: fecha => fecha ? FEEDBACK('fA', 2) : PAGAMENTO('gM', 2)}, PONTOS = ['/partes/0', '/agenda/atual', '/evolucao/atual'];
// O app presencial não recebe financeiro nem histórico, de propósito.
const doPresencial = (quem, onde, lista) => !onde.startsWith(quem) || !['payments', 'history'].includes(lista);

// ---------- Roteiros: devolvem as fotos (iguais nas duas versões), as leituras da agenda por passo e verificações próprias ----------
const ROTEIROS = {
  async um(browser, html) { // um aparelho só
    const R = novo(), c = conta(), a = await aparelho(browser, html, c, true); let p = await a.abrir(); await trinta(p); await R.passo(c, 'primeira sincronização', p); // o app completa a agenda antiga ao abrir, e isso vai junto
    await trinta(p); await trinta(p); await trinta(p); await R.passo(c, 'três consultas de 30 s, sem mudança', p);
    await p.evaluate(() => dispatchEvent(new Event('resize'))); await calma(p); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await calma(p); await R.passo(c, 'teclado e volta ao app, sem mudança', p);
    await p.close(); p = await a.abrir(); await R.passo(c, 'app fechado e aberto de novo', p);
    await editar(p, NOVO_PG, PG('novo1', 0, '99,00')); await R.passo(c, 'pagamento novo', p); R.ver('o pagamento chegou à conta', c.agenda().agenda.payments[0].id === 'novo1');
    await editar(p, 'state.workoutPlans[0].days[0].exercises.pop();state.payments.pop()'); await R.passo(c, 'exercício e pagamento apagados', p); R.ver('os apagados saíram da conta', c.agenda().agenda.workoutPlans[0].days[0].exercises.length === 4 && !c.agenda().agenda.payments.some(x => x.id === 'g3'));
    await aval(p, "v.clients[0].assessments.push({id:'av1',date:'2026-12-20',data:{weight:69},photos:[],createdAt:'2026-12-20T10:00:00.000Z'})"); await trinta(p); await R.passo(c, 'avaliação nova', p); R.ver('a avaliação chegou à conta', c.agenda().assessments.clients[0].assessments.length === 2);
    await p.evaluate(k => localStorage.setItem(k, localStorage.getItem(k).replace(/\d+$/, String(Date.now() - 7 * 3600000))), 'agenda_evolucao_formato_' + T); await p.close(); p = await a.abrir(); await R.passo(c, 'conferência da evolução vencida (6 h) e app reaberto', p);
    await trinta(p); await R.passo(c, 'consulta seguinte', p);
    await base(p, "v.snapshot.agenda.payments[0].amount='1,00';v.snapshot.agenda.students.pop()"); await p.close(); p = await a.abrir(); await editar(p, NOVO_PG, PG('novo2', 1, '88,00')); await R.passo(c, 'cópia guardada adulterada: não é usada', p, true);
    R.ver('nada da cópia adulterada foi para a conta', c.agenda().agenda.students.length === 4 && c.agenda().agenda.payments.find(x => x.id === 'novo1').amount === '99,00'); R.erros = a.erros; await a.ctx.close(); return R;
  },
  async dois(browser, html) { // dois aparelhos na mesma conta
    const R = novo(), c = conta(), a = await aparelho(browser, html, c, true), b = await aparelho(browser, html, c), p = await a.abrir(), q = await b.abrir(); await trinta(p); await trinta(q); await R.passo(c, 'segundo aparelho recebe tudo', p, false, q);
    await editar(q, "state.students[1].phone='65988887777'"); await trinta(p); await R.passo(c, 'mudança do outro aparelho', p, true, q); R.ver('o telefone novo aparece na tela do primeiro', await tela(p, 'state.students[1].phone') === '65988887777');
    for (const [modo, valor] of [['local', '201,00'], ['remote', '302,00']]) {
      c.fora = true; await editar(p, 'state.payments[0].amount=a', '201,00'); await editar(q, 'state.payments[0].amount=a', '302,00'); c.fora = false; await trinta(q); await trinta(p); await R.passo(c, 'mesmo campo nos dois aparelhos: pede escolha (' + modo + ')', p, true, q); R.ver('conflito avisado (' + modo + ')', /mesmo campo/.test(await texto(p)));
      await p.evaluate(() => APTeacherSync.open()); await p.locator('#apTeacherSync .teacher-sync-actions button').first().click(); await p.locator('#apTeacherSyncReview [data-choice="' + modo + '"]').click(); await calma(p); await trinta(q); await R.passo(c, 'escolha feita nos botões (' + modo + ')', p, true, q); R.ver('vale a escolha (' + modo + ')', c.agenda().agenda.payments[0].amount === valor && await tela(q, 'state.payments[0].amount') === valor);
      await editar(p, "state.payments[0].amount='150,00'"); await trinta(q);
    }
    await editar(p, "state.payments=state.payments.filter(x=>x.studentId!=='s3')"); await trinta(q); // com pagamento, a versão anterior não para (roteiro "exclusao")
    R.zerar(c); c.excluir('s3', 'conta3'); await trinta(p); await trinta(q); await R.passo(c, 'aluno excluído em outro lugar, sem agenda nova', p, true, q); R.ver('o excluído saiu dos dois aparelhos', await tela(p, "state.students.length") === 3 && await tela(q, "state.students.length") === 3);
    await trinta(p); await trinta(q); await R.passo(c, 'depois da exclusão, sem mudança', p, false, q);
    await editar(p, "state.workoutDrafts={'p0|d00':{active:true}}"); await editar(q, NOVO_PG, PG('durante', 2, '77,00')); await trinta(p); await R.passo(c, 'treino em andamento: a mudança da conta espera', p, true, q); R.ver('o treino não foi interrompido', /Finalize o treino/.test(await texto(p)) && await tela(p, "state.workoutDrafts['p0|d00'].active&&!state.payments.some(x=>x.id==='durante')"));
    await editar(p, 'state.workoutDrafts={}'); await trinta(p); await R.passo(c, 'treino terminado: recebe', p, true, q); R.ver('recebeu depois do treino', await tela(p, "state.payments.some(x=>x.id==='durante')")); R.erros = [...a.erros, ...b.erros]; await a.ctx.close(); await b.ctx.close(); return R;
  },
  async janelas(browser, html) { // duas janelas do mesmo aparelho e queda da internet
    const R = novo(), c = conta(), a = await aparelho(browser, html, c, true), p = await a.abrir(), q = await a.abrir(); await R.passo(c, 'segunda janela aberta', p, false, q);
    await editar(p, NOVO_PG, PG('janela1', 0, '55,00')); await calma(q); await trinta(q); await trinta(p); await trinta(q); R.fotos.push(['mudança em uma janela: a conta recebe', ordenar({conta: c.agenda(), evolucao: c.evolucao()})]); R.ver('a conta tem a mudança da janela', c.agenda().agenda.payments.some(x => x.id === 'janela1'));
    await Promise.all([p, q].map(x => x.evaluate(() => APTeacherSync.sync()))); await calma(p); await calma(q); R.ver('as duas juntas: nenhuma trava presa', await p.evaluate(async () => (await navigator.locks.query()).held.length === 0)); await q.close(); await trinta(p); R.zerar(c);
    c.fora = true; await trinta(p); R.ver('sem internet: avisa', /Não foi possível concluir agora/.test(await texto(p)), await texto(p)); await editar(p, NOVO_PG, PG('offline', 1, '44,00')); R.ver('sem internet: fica salvo no aparelho e não na conta', await tela(p, "state.payments[0].id==='offline'") && !c.agenda().agenda.payments.some(x => x.id === 'offline'));
    c.fora = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await calma(p); await R.passo(c, 'internet de volta: envia o que ficou esperando', p); R.ver('chegou à conta', c.agenda().agenda.payments[0].id === 'offline' && /^Agenda vinculada/.test(await texto(p))); R.erros = a.erros; await a.ctx.close(); return R;
  },
  async exclusao(browser, html) { // aluno com pagamento registrado excluído pelos botões, com outro aparelho aberto
    const R = novo(), c = conta(), a = await aparelho(browser, html, c, true, true), b = await aparelho(browser, html, c, false, true), p = await a.abrir(), q = await b.abrir(); R.zerar(c);
    await p.evaluate(() => deleteStudent('s1')); await p.locator('#studentDeleteDialog [data-apx-input]').fill('EXCLUIR'); await p.locator('#studentDeleteDialog [data-apx-go]').click();
    await p.waitForFunction(() => /concluída e conferida|continua sozinha|Nada foi apagado/.test(document.querySelector('#studentDeleteDialog [data-apx-status]').textContent), null, {timeout: 60000}); R.status = await p.evaluate(() => document.querySelector('#studentDeleteDialog [data-apx-status]').textContent); await calma(p);
    const g = "state.payments.find(x=>x.id==='g1')"; R.final = {terminou: /concluída e conferida/.test(R.status), conflitos: await p.evaluate(() => APTeacherSync.status().conflicts), contaSemAluno: !c.agenda().agenda.students.some(x => x.id === 's1')};
    R.zerar(c); await trinta(q).catch(() => {}); R.final.outroParou = await calma(q).then(() => true, () => false); R.outroLeu = c.leu; R.pagamentos = [c.agenda().agenda.payments.find(x => x.id === 'g1'), await tela(p, g), await tela(q, g)]; R.erros = [...a.erros, ...b.erros]; await a.ctx.close(); await b.ctx.close(); return R;
  },
  async instante(browser, html) { // pagamento salvo no instante em que a sincronização lê o aparelho
    const R = novo(), c = conta(), a = await aparelho(browser, html, c, true), b = await aparelho(browser, html, c), p = await a.abrir(), q = await b.abrir(); await editar(q, "state.students[1].phone='65911112222'");
    await p.evaluate(a => { const g = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function (k) { if (k === 'workspace') { IDBObjectStore.prototype.get = g; state.payments.unshift(a); save(); } return g.apply(this, arguments); }; }, PG('instante', 0, '33,00'));
    await trinta(p); await trinta(p); R.salvo = await tela(p, "state.payments.some(x=>x.id==='instante')") && c.agenda().agenda.payments.some(x => x.id === 'instante'); R.erros = [...a.erros, ...b.erros]; await a.ctx.close(); await b.ctx.close(); return R;
  },
  async envio(browser, html) { // gravação durante o envio, com mudança do outro aparelho para receber (3 pontos × app aberto ou fechado logo depois)
    const R = novo(); R.casos = [];
    await Promise.all([false, true].map(async fecha => { const c = conta(), a = await aparelho(browser, html, c, true), b = await aparelho(browser, html, c); let p = await a.abrir(), n = 0; const q = await b.abrir();
      for (const fim of PONTOS) { const r = await gravarNoEnvio(c, a, p, q, fim, fecha, ++n, NO_ENVIO); p = r.p; R.casos.push(r); } R.erros.push(...a.erros, ...b.erros); await a.ctx.close(); await b.ctx.close(); }));
    return R;
  },
  async presencial(browser, html) { // o segundo aparelho é o app presencial: um treino finalizado nele, com gravação durante o envio do APK, e o contrário
    const R = novo(); R.casos = []; R.dele = [];
    await Promise.all([false, true].map(async fecha => { const c = conta(), a = await aparelho(browser, html, c, true), b = await aparelho(browser, PRESENCIAL, c, false, false, true); let p = await a.abrir(), n = 0;
      await editar(p, "for(const s of state.students)s.studentType='presencial';state.workoutFeedbackRequests=[a]", FEED('f0', 1)); let q = await b.abrir();
      for (const fim of PONTOS) { const r = await gravarNoEnvio(c, a, p, q, fim, fecha, ++n, {...NO_ENVIO, doOutro: TREINO('tB'), consultar: [trinta, agora], recebe: (o, l) => doPresencial('outro', o, l)}); p = r.p; R.casos.push(r); }
      const r = await gravarNoEnvio(c, b, q, p, PONTOS[fecha ? 1 : 0], fecha, 9, {doOutro: CADASTRO, deste: TREINO('tP'), noMeio: () => FEEDBACK('fP', 2), consultar: [agora, trinta], recebe: (o, l) => doPresencial('este', o, l)}); R.dele.push(r);
      R.erros.push(...a.erros, ...b.erros); await a.ctx.close(); await b.ctx.close(); }));
    return R;
  }
};
function novo() {
  const R = {fotos: [], leituras: [], vistos: [], erros: []}; R.zerar = c => { c.leu = c.gravou = c.pedidos = c.bytes = 0; }; R.ver = (nome, ok, detalhe) => R.vistos.push([nome, ok, detalhe]);
  R.passo = async (c, nome, p, podeLer, ...outros) => { R.leituras.push([nome, c.leu, c.gravou, c.bytes, podeLer]); R.fotos.push([nome, await foto(c, p, ...outros)]); R.zerar(c); }; return R;
}
function diferenca(a, b, onde = '') { if (JSON.stringify(a) === JSON.stringify(b)) return ''; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return onde + ': ' + JSON.stringify(a)?.slice(0, 160) + ' × ' + JSON.stringify(b)?.slice(0, 160); for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diferenca(a[k], b[k], onde + '/' + k); if (d) return d; } return onde; }

module.exports = {conta, aparelho, calma, trinta, editar, chromium}; // para outros testes; os roteiros só rodam quando este arquivo é o chamado
if (require.main === module) (async () => {
  const so = process.argv.find(a => a.startsWith('--so='))?.slice(5), nomes = Object.keys(ROTEIROS).filter(n => (!so || so === n) && (n !== 'presencial' || PRESENCIAL)), t0 = Date.now(), abrir = () => chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  const navegadores = await Promise.all([abrir(), abrir()]); if (!nomes.length) throw Error('informe --presencial=<index.html do app presencial>'); console.log('Pacote ' + NOVO.version + ' × anterior ' + ANTIGO.version + (PRESENCIAL ? '' : ' · app presencial não conferido (informe --presencial=<index.html>)'));
  try {
    const rodar = nome => Promise.all([ANTIGO, NOVO].map((x, i) => ROTEIROS[nome](navegadores[i], x.files['professor.html']))), R = {}; await Promise.all(nomes.map(async n => { R[n] = await rodar(n); }));
    for (const n of nomes) { const [a, b] = R[n]; console.log('--- ' + n);
      for (const [k, [nome, f]] of a.fotos.entries()) { const d = diferenca(f, b.fotos[k][1]); conferir(nome + ': tudo igual à versão anterior', !d && nome === b.fotos[k][0], d); }
      for (const [k, [nome, ok, det]] of b.vistos.entries()) conferir(nome, ok && a.vistos[k][1], det || 'nova ' + ok + ', anterior ' + a.vistos[k][1]);
      for (const [k, [nome, leu, gravou, bytes, pode]] of b.leituras.entries()) { const x = a.leituras[k], linha = nome + ': partes da agenda lidas ' + x[1] + ' → ' + leu + ', enviadas ' + x[2] + ' → ' + gravou + ', recebido ' + Math.round(x[3] / 1024) + ' → ' + Math.round(bytes / 1024) + ' KB';
        if (pode || /^(primeira|segundo aparelho)/.test(nome)) console.log('INFO ' + linha); else if (/vencida/.test(nome)) conferir(linha + ' (uma leitura inteira a cada 6 h)', leu > 0 && leu <= x[1]); else conferir(linha, leu === 0 && gravou === x[2]); }
      if (n === 'exclusao') { conferir('exclusão pelos botões: termina, sem conflito, sai da conta e o outro aparelho sossega', b.final.terminou && !b.final.conflitos && b.final.contaSemAluno && b.final.outroParou, b.status + ' ' + JSON.stringify(b.final));
        const [x, y, z] = b.pagamentos; conferir('exclusão: o pagamento fica guardado, igual na conta e nos dois aparelhos, com a data verdadeira', x.amount === '150,00' && x.studentDeleted === true && /^20/.test(x.studentDeletedAt) && JSON.stringify(ordenar(x)) === JSON.stringify(ordenar(y)) && JSON.stringify(ordenar(x)) === JSON.stringify(ordenar(z)), JSON.stringify(b.pagamentos));
        conferir('controle: na versão anterior a exclusão não termina (conflito falso) e o outro aparelho não para de sincronizar', !a.final.terminou && a.final.conflitos === 1 && !a.final.contaSemAluno && !a.final.outroParou, a.status + ' ' + JSON.stringify(a.final)); console.log('INFO leituras da agenda pelo outro aparelho em ~30 s: ' + a.outroLeu + ' → ' + b.outroLeu); }
      if (n === 'envio') { for (const x of b.casos) conferir('gravação durante o envio (' + x.caso + '): nada se perde na conta nem nos dois aparelhos', !x.faltam.length && !x.conflitos, x.faltam.join('; '));
        conferir('controle: na versão anterior o que veio do outro aparelho some da conta e dos dois, sem conflito, nos ' + a.casos.length + ' casos', a.casos.length === 6 && a.casos.every(x => !x.conflitos && ['sB', 'gB', 'pB', 'carga'].every(k => x.faltam.filter(f => f.startsWith(k)).length === 5)), JSON.stringify(a.casos.map(x => [x.caso, x.faltam.length, x.conflitos]))); }
      if (n === 'presencial') { const corrigido = bloco({files: {'professor.html': PRESENCIAL}}, 'ap-teacher-sync-core').includes(CORRECAO);
        for (const x of b.casos) conferir('o APK envia, com o app presencial de segundo aparelho (' + x.caso + '): o treino feito no presencial continua na conta e nos dois', !x.faltam.length && !x.conflitos, x.faltam.join('; '));
        conferir('controle: com o APK na versão anterior, o treino feito no presencial some da conta e dos dois, sem conflito, nos ' + a.casos.length + ' casos', a.casos.length === 6 && a.casos.every(x => !x.conflitos && x.faltam.filter(f => /^tB\d/.test(f)).length === 5), JSON.stringify(a.casos.map(x => [x.caso, x.faltam.length, x.conflitos])));
        for (const x of b.dele) corrigido ? conferir('o app presencial envia (' + x.caso + '): nada se perde', !x.faltam.length && !x.conflitos, x.faltam.join('; ')) : console.log('INFO o app presencial envia, com a cópia dele do núcleo ainda sem a correção (' + x.caso.split(' · ')[0] + '): faltam ' + (x.faltam.join('; ') || 'nada')); }
      if (n === 'instante') conferir('pagamento salvo no instante da leitura: fica na tela e na conta (na versão anterior se perdia)', b.salvo === true && a.salvo === false, 'nova ' + b.salvo + ', anterior ' + a.salvo);
      conferir('sem erro de JavaScript na página', b.erros.length === 0, b.erros.join(' | ')); }
  } finally { await Promise.all(navegadores.map(b => b.close())); }
  console.log((falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO') + ' em ' + Math.round((Date.now() - t0) / 1000) + ' s'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

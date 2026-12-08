'use strict';
// Teste no Chrome do 1.12.360 (exclusão definitiva do aluno), com o 1.12.359 como comparação. Páginas REAIS do pacote,
// servidor local, dados FICTÍCIOS. O Firestore é um falso em memória atrás da API REST (o app usa REST), com as mesmas
// travas das regras: marcador + trava no mesmo lote, filhos só com exclusão iniciada, cadastro por último com a mesma
// geração, conclusão só sem o cadastro. As regras reais são testadas no emulador (firebase/security/test).
// Uso: node equipe/testes/navegador/exclusao-aluno-360/exclusao-chrome.cjs [pacote-360] [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..');
const E = require(path.join(RAIZ, 'tools/exclusao-aluno/exclusao-aluno.js'));
const P359 = path.join(RAIZ, 'AgendaPersonal-1.12.359-Som-Do-Descanso-Sem-Atraso-Para-Revisar.agenda.json');
const P360 = path.resolve(process.argv[2] || path.join(RAIZ, 'AgendaPersonal-1.12.360-Exclusao-Definitiva-Para-Revisar.agenda.json'));
const SHOTS = process.argv[3] || '/tmp/t360';
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', DOCS = '/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };

// ---------------- Firestore falso (REST) com as travas das regras
const banco = new Map(); let negarCommit = false, cairNa = 0, pedidos = 0, perderRespostaDoCommit = 0;
const transacoes = new Map(); let nTx = 0; let latencia = 0; const versao = new Map(); let relogio = 0;
const tocar = p => versao.set(p, 't' + (++relogio));
const etapa = uid => (banco.get('exclusoes/' + uid) || {}).etapa || '';
function aplicar(writes) {
  const prox = new Map(banco);
  for (const w of writes) {
    if (w.delete) { const c = w.delete.split('/documents/')[1], [col, uid] = c.split('/');
      if (col === 'usuarios') { if (etapa(uid) !== 'iniciada') throw 403; if (c.split('/').length === 2 && prox.get(c) && prox.get(c).exclusaoGeracao !== banco.get('exclusoes/' + uid).geracao) throw 403; }
      prox.delete(c); continue; }
    const p = w.update.name.split('/documents/')[1], dados = E.decodeFields(w.update.fields);
    for (const t of w.updateTransforms || []) dados[t.fieldPath] = new Date().toISOString();
    if (w.currentDocument?.exists && !prox.has(p)) throw 404;
    if (w.currentDocument?.updateTime && versao.get(p) !== w.currentDocument.updateTime) throw 400;// pré-condição de versão
    if (p.startsWith('exclusoes/') && w.updateMask && w.updateMask.fieldPaths.length === 0 && (prox.get(p)?.etapa !== 'iniciada')) throw 403;
    prox.set(p, w.updateMask ? {...prox.get(p), ...dados} : dados);
  }
  for (const w of writes.filter(x => x.update)) {
    const p = w.update.name.split('/documents/')[1], [col, uid] = p.split('/'), d = prox.get(p);
    if (col === 'exclusoes' && d.etapa === 'iniciada' && prox.has('usuarios/' + uid)) { const u = prox.get('usuarios/' + uid); if (u.excluindo !== true || u.exclusaoGeracao !== d.geracao) throw 403; }
    if (col === 'usuarios' && p.split('/').length === 2 && 'excluindo' in E.decodeFields(w.update.fields)) { const m = prox.get('exclusoes/' + uid); if (!m || m.etapa !== 'iniciada' || m.geracao !== d.exclusaoGeracao) throw 403; }
    if (col === 'exclusoes' && d.etapa === 'concluida' && prox.has('usuarios/' + uid)) throw 403;
  }
  for (const [k, v] of prox) { if (JSON.stringify(banco.get(k)) !== JSON.stringify(v)) tocar(k); banco.set(k, v); } for (const k of [...banco.keys()]) if (!prox.has(k)) banco.delete(k);
}
async function firestore(route) {
  const req = route.request(), url = new URL(req.url()), metodo = req.method();
  pedidos++; if (cairNa && pedidos === cairNa) return route.abort('internetdisconnected');
  if (latencia) await new Promise(r => setTimeout(r, latencia));
  const resp = (status, corpo) => route.fulfill({status, contentType: 'application/json', body: JSON.stringify(corpo)});
  const caminho = decodeURIComponent(url.pathname.replace(DOCS, '').replace(/^\//, ''));
  try {
    if (metodo === 'POST' && url.pathname.endsWith('/documents:beginTransaction')) { const id = 'tx' + (++nTx); transacoes.set(id, new Map()); return resp(200, {transaction: id}); }
    if (metodo === 'POST' && url.pathname.endsWith('/documents:rollback')) { transacoes.delete(JSON.parse(req.postData()).transaction); return resp(200, {}); }
    if (metodo === 'POST' && url.pathname.endsWith('/documents:commit')) {
      if (negarCommit) return resp(403, {error: {message: 'PERMISSION_DENIED'}});
      const corpo = JSON.parse(req.postData());
      if (corpo.transaction) { const lidos = transacoes.get(corpo.transaction) || new Map(); transacoes.delete(corpo.transaction);
        for (const [k, v] of lidos) if (JSON.stringify(banco.get(k) ?? null) !== v) return resp(409, {error: {message: 'ABORTED'}}); }
      aplicar(corpo.writes);
      if (perderRespostaDoCommit && corpo.writes.some(w => w.update?.name.includes('/exclusoes/'))) { perderRespostaDoCommit--; return route.abort('internetdisconnected'); }
      return resp(200, {}); }
    if (metodo === 'DELETE') { const [col, uid] = caminho.split('/');
      if (col === 'usuarios') { if (etapa(uid) !== 'iniciada') return resp(403, {}); if (caminho.split('/').length === 2) { const u = banco.get(caminho); if (u && u.exclusaoGeracao !== banco.get('exclusoes/' + uid).geracao) return resp(403, {}); } }
      banco.delete(caminho); return resp(200, {}); }
    const partes = caminho.split('/');
    if (partes.length % 2 === 1) { const ids = new Set(); const mostrar = url.searchParams.get('showMissing') === 'true';
      for (const k of banco.keys()) if (k.startsWith(caminho + '/')) { const resto = k.slice(caminho.length + 1).split('/'); if (resto.length === 1) ids.add(resto[0]); else if (mostrar) ids.add(resto[0]); }
      const docs = [...ids].map(id => { const k = caminho + '/' + id; if (banco.has(k) && !versao.has(k)) tocar(k); return banco.has(k) ? {name: 'projects/x/databases/(default)/documents/' + k, updateTime: versao.get(k) && new Date().toISOString()} : {name: 'projects/x/databases/(default)/documents/' + k}; });
      return resp(200, {documents: docs}); }
    const tx = url.searchParams.get('transaction'); if (tx && transacoes.has(tx)) transacoes.get(tx).set(caminho, JSON.stringify(banco.get(caminho) ?? null));
    const d = banco.get(caminho); if (d && !versao.has(caminho)) tocar(caminho);
    return d ? resp(200, {name: caminho, fields: E.encodeFields(d).fields, updateTime: versao.get(caminho)}) : resp(404, {});
  } catch (e) { return resp(typeof e === 'number' ? e : 500, {error: {message: String(e)}}); }
}
function revisao(rev, snapshot) {
  const dado = JSON.stringify({revision: rev, updatedAt: 'x', snapshot});
  banco.set('professor/' + T + '/revisoes/' + rev, {partes: 1}); banco.set('professor/' + T + '/revisoes/' + rev + '/partes/0', {dado});
}
let nRev = 0;
function empurrar(snapshot) {
  const ptr = banco.get('professor/' + T + '/agenda/atual'); const rev = 'n' + (++nRev); revisao(rev, snapshot);
  if (ptr?.anterior) for (const k of [...banco.keys()]) if (k.startsWith('professor/' + T + '/revisoes/' + ptr.anterior)) banco.delete(k);
  banco.set('professor/' + T + '/agenda/atual', {revision: rev, anterior: ptr?.revision || '', partes: 1, exclusoesV: 1});
}
function semear(uid) {
  banco.set('usuarios/' + uid, {perfil: 'aluno', ativo: true, professorId: T, nome: 'Fictícia'});
  for (const p of ['treinos/atual', 'foto/atual', 'evolucao/atual', 'sessoes/' + 'a'.repeat(64), 'feedback/f1']) banco.set('usuarios/' + uid + '/' + p, {uid});
}

const aluno = (id, nome, extra = {}) => ({id, name: nome, studentType: 'presencial', phone: '', location: '', notes: '', financeEnabled: false, startDate: '', dueDate: '', monthlyValue: '', paymentReminderDays: 3, photoDataUrl: '', workoutInactive: false, ...extra});

(async () => {
  const p359 = JSON.parse(fs.readFileSync(P359, 'utf8')), p360 = JSON.parse(fs.readFileSync(P360, 'utf8'));
  const g = require(path.join(RAIZ, 'tools/gerar-360.cjs'));
  fs.mkdirSync(SHOTS, {recursive: true});
  // ---------------- 0. Só o que foi declarado mudou
  conferir('versão e sequência', p360.version === '1.12.360' && p360.sequence === 466 && !('agendaSignature' in p360));
  for (const f of Object.keys(p359.files).filter(f => !['index.html', 'professor.html'].includes(f))) conferir(f + ' idêntico ao 1.12.359', p360.files[f] === p359.files[f]);
  const ler = f => fs.readFileSync(path.join(RAIZ, 'tools', f), 'utf8');
  const motor = '<script id="ap-exclusao-aluno">' + ler('exclusao-aluno/exclusao-aluno.js') + '</script>';
  const ponteN = '<script id="ap-servidor-firebase">' + ler('servidor-firebase/ponte.js') + '</script>', ponteV = '<script id="ap-servidor-firebase">' + ler('exclusao-aluno/ponte-359.js') + '</script>';
  const volta = (html, extra) => html.replace(motor + ponteN, ponteV).replace('<script id="' + extra[0] + '">' + ler(extra[1]) + '</script>', '');
  conferir('professor.html: sem os blocos novos e com a ponte antiga, é idêntico ao 1.12.359', volta(p360.files['professor.html'], ['ap-exclusao-aluno-ui', 'exclusao-aluno/ap-exclusao-aluno-ui.js']) === p359.files['professor.html']);
  conferir('index.html: sem os blocos novos e com a ponte antiga, é idêntico ao 1.12.359', volta(p360.files['index.html'], ['ap-exclusao-aluno-aluno', 'exclusao-aluno/ap-exclusao-aluno-aluno.js']) === p359.files['index.html']);
  conferir('gerador reproduz o pacote', JSON.stringify(g.gerar(P359)) === JSON.stringify(p360));

  const paginas = {'/prof.html': p360.files['professor.html'], '/aluno.html': p360.files['index.html'], '/prof359.html': p359.files['professor.html']};
  const servidor = http.createServer((req, res) => { const c = paginas[req.url.split('?')[0]]; if (c === undefined) { res.writeHead(404); return res.end(); } res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(c); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const nova = async (url, rotulo, {professor = false} = {}) => {
    const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    await ctx.route('https://firestore.googleapis.com/**', firestore);
    const pg = await ctx.newPage(); pg.on('pageerror', e => erros.push(rotulo + ': ' + e.message));
    if (professor) await pg.addInitScript(t => {
      window.APaccounts = Object.freeze({teacherUid: () => t, isTeacher: () => true, registrationSdk: async () => ({auth: {currentUser: {uid: t, getIdToken: async () => 'token-ficticio'}}})});
    }, T);
    await pg.goto(BASE + url); await pg.waitForTimeout(800);
    if (professor) {
      // Sincronização da conta: a mesma gravação da ponte (revisão + ponteiro) com o estado atual do aparelho.
      await ctx.exposeFunction('__empurrar', snap => empurrar(JSON.parse(snap))).catch(() => {});
      await pg.evaluate(() => { window.__syncConflitos = 0; window.APTeacherSync = {status: () => ({busy: false, conflicts: window.__syncConflitos}), sync: async () => { if (window.__syncSemEnviar) return;
        const db = await new Promise(ok => { const r = indexedDB.open('tiago-lima-avaliacoes-v1', 1); r.onupgradeneeded = () => r.result.createObjectStore('records'); r.onsuccess = () => ok(r.result); });
        const av = await new Promise(ok => { const q = db.transaction('records').objectStore('records').get('workspace'); q.onsuccess = () => ok(q.result || {clients: []}); }); db.close();
        const M = window.APTeacherSyncModel; await window.__empurrar(JSON.stringify(M ? M.snapshot(JSON.parse(JSON.stringify(state)), av) : {agenda: state, assessments: av})); }}; });
    }
    return {ctx, pg};
  };
  const preparar = pg => pg.evaluate(async () => {
    state.students.push({id: 's1', name: 'Ana Fictícia Souza', firebaseUid: 'uid-ana', studentType: 'presencial', financeEnabled: true},
      {id: 's2', name: 'Bruno Fictício', firebaseUid: 'uid-bruno', studentType: 'presencial'});
    state.lessons.push({id: 'la', studentId: 's1', date: '2026-12-10', time: '07:00', weekday: 4, duration: 60}, {id: 'lb', studentId: 's2', date: '2026-12-10', time: '08:00', weekday: 4, duration: 60});
    state.workoutPlans.push({id: 'pa', studentId: 's1', name: 'Ficha A', days: []}, {id: 'pb', studentId: 's2', name: 'Ficha B', days: []});
    state.payments.push({id: 'pago', studentId: 's1', paidAt: '2026-11-05T10:00:00Z', amount: 150, dueDate: '2026-11-05'}, {id: 'aberto', studentId: 's1', amount: 150, dueDate: '2026-12-05'}, {id: 'pb', studentId: 's2', paidAt: '2026-11-05T10:00:00Z', amount: 150, dueDate: '2026-11-05'});
    save();
    const db = await new Promise((ok, erro) => { const r = indexedDB.open('tiago-lima-avaliacoes-v1', 1); r.onupgradeneeded = () => r.result.createObjectStore('records'); r.onsuccess = () => ok(r.result); r.onerror = erro; });
    await new Promise(ok => { const t = db.transaction('records', 'readwrite'); t.objectStore('records').put({clients: [{id: 'ca', name: 'Ana Fictícia Souza', agendaStudentId: 's1', photos: ['data:image/jpeg;base64,/9j/2Q==']}, {id: 'cb', name: 'Bruno Fictício', agendaStudentId: 's2'}]}, 'workspace'); t.oncomplete = ok; });
    db.close();
  });
  const leitura = pg => pg.evaluate(async () => {
    const db = await new Promise(ok => { const r = indexedDB.open('tiago-lima-avaliacoes-v1', 1); r.onsuccess = () => ok(r.result); });
    const av = await new Promise(ok => { const q = db.transaction('records').objectStore('records').get('workspace'); q.onsuccess = () => ok(q.result); }); db.close();
    const s = JSON.parse(localStorage.getItem('agendaPersonalTL_v1'));
    return {alunos: s.students.map(x => x.id), aulas: s.lessons.map(l => l.id), fichas: s.workoutPlans.map(p => p.id), pagamentos: s.payments.map(p => [p.id, !!p.studentDeleted]),
      avaliacoes: av.clients.map(c => c.id), exclusoes: JSON.parse(localStorage.getItem('agendaPersonalExclusoes_v1') || '{}')};
  });
  const confirmar = async (pg, sid, palavra = 'EXCLUIR') => {
    await pg.evaluate(s => deleteStudent(s), sid); await pg.waitForTimeout(200);
    await pg.fill('#studentDeleteDialog [data-apx-input]', palavra); await pg.waitForTimeout(80);
  };
  const statusTxt = pg => pg.evaluate(() => document.querySelector('#studentDeleteDialog [data-apx-status]').textContent);

  // ---------------- A. Professor com conta: exclusão completa
  {
    banco.clear(); semear('uid-ana'); semear('uid-bruno');
    const {ctx, pg} = await nova('/prof.html', 'professor', {professor: true});
    await preparar(pg);
    revisao('r1', {agenda: {students: [{id: 's1', firebaseUid: 'uid-ana'}], payments: []}, assessments: {clients: []}}); revisao('r2', {agenda: {students: [{id: 's1', firebaseUid: 'uid-ana'}], payments: []}, assessments: {clients: []}});
    banco.set('professor/' + T + '/agenda/atual', {revision: 'r2', anterior: 'r1', partes: 1, exclusoesV: 1});
    conferir('o botão "Excluir aluno" chama a exclusão nova', await pg.evaluate(() => deleteStudent === APStudentDeletionUI.open));
    await pg.evaluate(() => deleteStudent('s1')); await pg.waitForTimeout(200);
    conferir('janela aberta, botão desabilitado sem a palavra', await pg.evaluate(() => document.getElementById('studentDeleteDialog').classList.contains('open') && document.querySelector('#studentDeleteDialog [data-apx-go]').disabled));
    await pg.screenshot({path: SHOTS + '/360-janela.png'});
    await pg.fill('#studentDeleteDialog [data-apx-input]', 'excluir'); await pg.waitForTimeout(50);
    conferir('"excluir" minúsculo não libera', await pg.evaluate(() => document.querySelector('#studentDeleteDialog [data-apx-go]').disabled));
    await pg.fill('#studentDeleteDialog [data-apx-input]', 'EXCLUIR'); await pg.waitForTimeout(50);
    await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(2500);
    const st = await statusTxt(pg);
    conferir('mensagem de concluída e conferida', /concluída e conferida/.test(st), st);
    await pg.screenshot({path: SHOTS + '/360-concluida.png'});
    const r = await leitura(pg);
    conferir('aparelho: aluno, aula e ficha saem; o outro aluno fica', JSON.stringify([r.alunos.filter(x => /^s[12]$/.test(x)), r.aulas.filter(x => /^l[ab]$/.test(x)), r.fichas.filter(x => /^p[ab]$/.test(x))]) === JSON.stringify([['s2'], ['lb'], ['pb']]), JSON.stringify(r));
    conferir('financeiro: pago fica marcado, em aberto sai, o do outro aluno fica', JSON.stringify(r.pagamentos.filter(p => ['pago', 'aberto', 'pb'].includes(p[0]))) === JSON.stringify([['pago', true], ['pb', false]]));
    conferir('avaliação e foto do aluno saem; a do outro fica', JSON.stringify(r.avaliacoes) === '["cb"]');
    conferir('servidor: nada do aluno sobra', ![...banco.keys()].some(k => k.startsWith('usuarios/uid-ana')));
    conferir('servidor: marcador concluído', banco.get('exclusoes/uid-ana')?.etapa === 'concluida');
    conferir('servidor: o outro aluno intacto', [...banco.keys()].filter(k => k.startsWith('usuarios/uid-bruno')).length === 6);
    const rev = banco.get('professor/' + T + '/agenda/atual').revision, txt = banco.get('professor/' + T + '/revisoes/' + rev + '/partes/0').dado;
    conferir('cópia da conta: sem dado operacional do aluno', E.residue(JSON.parse(txt).snapshot, 's1', 'uid-ana').length === 0);
    conferir('nenhuma exclusão pendente; aluno na lista de excluídos', Object.keys(r.exclusoes.jobs || {}).length === 0 && r.exclusoes.tombstones.some(t => t.studentId === 's1'));

    // Backup antigo restaurado com o aluno de volta: o app tira de novo.
    await pg.evaluate(() => { state.students.push({id: 's1', name: 'Ana Fictícia Souza', firebaseUid: 'uid-ana'}); state.workoutPlans.push({id: 'pa', studentId: 's1', name: 'Ficha A', days: []}); save(); dispatchEvent(new Event('ap-backup-ready')); });
    await pg.waitForTimeout(1500);
    const r2 = await leitura(pg);
    conferir('backup antigo: o aluno excluído não volta', !r2.alunos.includes('s1') && !r2.fichas.includes('pa'));
    await ctx.close();
  }
  // ---------------- B. Regras ainda não publicadas: nada é apagado
  {
    banco.clear(); semear('uid-ana'); negarCommit = true;
    const {ctx, pg} = await nova('/prof.html', 'professor-sem-regras', {professor: true});
    await preparar(pg); await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(1200);
    const st = await statusTxt(pg), r = await leitura(pg);
    conferir('sem as regras novas: avisa e não apaga nada', /Nada foi apagado/.test(st) && r.alunos.includes('s1') && r.avaliacoes.includes('ca') && banco.has('usuarios/uid-ana/foto/atual'), st);
    conferir('sem as regras novas: não fica pendência', Object.keys(r.exclusoes.jobs || {}).length === 0);
    await pg.screenshot({path: SHOTS + '/360-sem-regras.png'});
    negarCommit = false; await ctx.close();
  }
  // ---------------- C. Internet cai no meio: fica pendente e termina sozinha
  {
    banco.clear(); semear('uid-ana'); revisao('r1', {agenda: {students: [], payments: []}, assessments: {clients: []}}); banco.set('professor/' + T + '/agenda/atual', {revision: 'r1', anterior: '', partes: 1, exclusoesV: 1});
    const {ctx, pg} = await nova('/prof.html', 'professor-queda', {professor: true});
    await preparar(pg); pedidos = 0; cairNa = 9;// depois do início (verificação 1, início 2–6), durante a exclusão dos filhos
    await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(1500);
    const st = await statusTxt(pg), r = await leitura(pg);
    conferir('queda: aparelho já limpo e exclusão pendente avisada', !r.alunos.includes('s1') && Object.keys(r.exclusoes.jobs || {}).includes('s1') && /continua sozinha/.test(st), st);
    conferir('queda: o aluno já não acessa (cadastro travado)', banco.get('usuarios/uid-ana')?.excluindo === true || !banco.has('usuarios/uid-ana'));
    cairNa = 0; await pg.evaluate(() => APStudentDeletionUI.resume()); await pg.waitForTimeout(1500);
    const r2 = await leitura(pg);
    conferir('queda: ao voltar a internet, termina e confere', Object.keys(r2.exclusoes.jobs || {}).length === 0 && banco.get('exclusoes/uid-ana')?.etapa === 'concluida' && ![...banco.keys()].some(k => k.startsWith('usuarios/uid-ana')));
    await ctx.close();
  }
  // ---------------- D. Treino do aluno em andamento: não deixa excluir
  {
    banco.clear(); semear('uid-ana');
    const {ctx, pg} = await nova('/prof.html', 'professor-descanso', {professor: true});
    await preparar(pg);
    await confirmar(pg, 's1');
    // Descanso em andamento de uma ficha válida do aluno, criado no mesmo instante do toque (o app limpa descanso inválido).
    await pg.evaluate(() => { const p = state.workoutPlans.find(x => x.id === 'pa'); p.days = [{id: 'd1', name: 'A', exercises: [{id: 'e1', name: 'Agachamento', rows: []}]}];
      state.workoutRest = {id: 'r1', studentId: 's1', planId: 'pa', dayId: 'd1', exerciseId: 'e1', seconds: 60, endAt: Date.now() + 60000};
      document.querySelector('#studentDeleteDialog [data-apx-go]').click(); });
    await pg.waitForTimeout(600);
    const st = await statusTxt(pg), r = await leitura(pg);
    conferir('descanso em andamento: recusa e não apaga', /descanso em andamento/.test(st) && r.alunos.includes('s1') && !banco.get('usuarios/uid-ana').excluindo, st);
    await ctx.close();
  }
  // ---------------- E. Sem conta de professor: aluno só desta agenda
  {
    const {ctx, pg} = await nova('/prof.html', 'professor-sem-conta');
    await pg.evaluate(() => { state.students.push({id: 'sl', name: 'Local Fictício'}); state.payments.push({id: 'pl', studentId: 'sl', paidAt: '2026-11-01T00:00:00Z', amount: 10}); save(); });
    await confirmar(pg, 'sl'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(800);
    const r = await leitura(pg).catch(() => null);
    const s = await pg.evaluate(() => ({alunos: state.students.map(x => x.id), pag: state.payments.filter(p => p.id === 'pl').map(p => p.studentDeleted)}));
    conferir('sem conta: exclui neste aparelho e guarda o pagamento', !s.alunos.includes('sl') && s.pag[0] === true, JSON.stringify(s));
    await pg.evaluate(() => { state.students.push({id: 'sc', name: 'Com Login', firebaseUid: 'uid-c'}); save(); });
    await confirmar(pg, 'sc'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(500);
    conferir('sem conta e aluno com login: pede a conta do professor e não apaga', /conta do professor/.test(await statusTxt(pg)) && (await pg.evaluate(() => state.students.some(x => x.id === 'sc'))));
    await ctx.close();
  }
  // ---------------- F. Aparelho do aluno limpa o que guardou
  {
    banco.clear(); banco.set('exclusoes/uid-ana', {etapa: 'concluida', iniciadaEm: '2026-12-08T12:00:00.000Z', studentId: 's1', uid: 'uid-ana'});
    const {ctx, pg} = await nova('/aluno.html', 'aluno');
    await pg.evaluate(() => { localStorage.setItem('agenda_student_area_v2_uid-ana', '{"x":1}'); localStorage.setItem('agenda_student_v2_uid-ana:agenda_demo_x', '1'); localStorage.setItem('outra_chave', 'fica');
      window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: {uid: 'uid-ana', getIdToken: async () => 'token-ficticio'}})}];
      dispatchEvent(new Event('online')); });
    await pg.waitForTimeout(1200);
    const ls = await pg.evaluate(() => ({a: localStorage.getItem('agenda_student_area_v2_uid-ana'), b: localStorage.getItem('agenda_student_v2_uid-ana:agenda_demo_x'), c: localStorage.getItem('outra_chave'), m: !!localStorage.getItem('agendaPersonalLimpeza_v1_uid-ana')}));
    conferir('aluno excluído: o aparelho apaga o que guardou desse login e mantém o resto', ls.a === null && ls.b === null && ls.c === 'fica' && ls.m, JSON.stringify(ls));
    await ctx.close();
  }
  {
    // Login já apagado pelo administrador: o Firebase recusa renovar o acesso → o aparelho limpa mesmo sem ler o marcador.
    banco.clear();
    const {ctx, pg} = await nova('/aluno.html', 'aluno-sem-login');
    await pg.evaluate(async () => {
      localStorage.setItem('agenda_student_area_v2_uid-zeca', '{"x":1}'); localStorage.setItem('agenda_student_v2_outro:x', 'pdf-do-outro');
      const db = await new Promise(ok => { const r = indexedDB.open('agenda_personal_relatorios_pdf_v1', 1); r.onupgradeneeded = () => r.result.createObjectStore('pdfs', {keyPath: 'id'}); r.onsuccess = () => ok(r.result); });
      await new Promise(ok => { const t = db.transaction('pdfs', 'readwrite'); t.objectStore('pdfs').put({id: 'pdf-zeca'}); t.objectStore('pdfs').put({id: 'pdf-do-outro'}); t.oncomplete = ok; }); db.close();
      localStorage.setItem('agenda_student_v2_uid-zeca:agenda_demo_avaliacoes', '[{"pdf":"pdf-zeca"}]');
      window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: {uid: 'uid-zeca', getIdToken: async force => { if (force) { const e = Error('x'); e.code = 'auth/user-not-found'; throw e; } return 't'; }}})}];
      window.__antesDaLimpeza = true;
      await APStudentDeletionCheck(); }).catch(() => {});
    await pg.waitForTimeout(1500);
    const r = await pg.evaluate(async () => { const db = await new Promise(ok => { const q = indexedDB.open('agenda_personal_relatorios_pdf_v1', 1); q.onsuccess = () => ok(q.result); });
      const ids = await new Promise(ok => { const q = db.transaction('pdfs').objectStore('pdfs').getAllKeys(); q.onsuccess = () => ok(q.result); }); db.close();
      return {area: localStorage.getItem('agenda_student_area_v2_uid-zeca'), escopo: localStorage.getItem('agenda_student_v2_uid-zeca:agenda_demo_avaliacoes'), outro: localStorage.getItem('agenda_student_v2_outro:x'), pdfs: ids, recarregou: window.__antesDaLimpeza !== true}; });
    conferir('login apagado: limpa localStorage e PDFs desse login, mantém os do outro login e recarrega', r.area === null && r.escopo === null && r.outro === 'pdf-do-outro' && JSON.stringify(r.pdfs) === '["pdf-do-outro"]' && r.recarregou, JSON.stringify(r));
    await ctx.close();
  }
  {
    // Sessão já encerrada pelo Firebase: usa o último login de aluno do aparelho e o sinal público (sem login).
    banco.clear();
    const enc = new TextEncoder().encode('uid-sem-sessao'); const h = require('node:crypto').createHash('sha256').update(enc).digest('hex');
    banco.set('exclusoesPublicas/' + h, {em: '2026-12-08T12:00:00Z'});
    const {ctx, pg} = await nova('/aluno.html', 'aluno-sem-sessao');
    await pg.evaluate(async () => { localStorage.setItem('agendaPersonalUltimoAluno_v1', JSON.stringify({uid: 'uid-sem-sessao', visto: '2026-12-01T00:00:00.000Z'})); localStorage.setItem('agenda_student_area_v2_uid-sem-sessao', '1');
      window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: null})}];
      window.__antesDaLimpeza = true; await APStudentDeletionCheck(); }).catch(() => {});
    await pg.waitForTimeout(1500);
    const r = await pg.evaluate(() => ({area: localStorage.getItem('agenda_student_area_v2_uid-sem-sessao'), marca: localStorage.getItem('agendaPersonalLimpeza_v1_uid-sem-sessao')}));
    conferir('sessão encerrada: limpa pelo sinal público (exclusão depois da última sessão)', r.area === null && !!r.marca, JSON.stringify(r));
    await ctx.close();
  }
  {
    // Sinal de uma exclusão ANTIGA e o mesmo login voltou (sessão válida depois dela): não apaga o cadastro novo.
    banco.clear(); const h = require('node:crypto').createHash('sha256').update('uid-voltou').digest('hex');
    banco.set('exclusoesPublicas/' + h, {em: '2026-11-01T12:00:00Z'});
    const {ctx, pg} = await nova('/aluno.html', 'aluno-voltou');
    await pg.evaluate(async () => { localStorage.setItem('agendaPersonalUltimoAluno_v1', JSON.stringify({uid: 'uid-voltou', visto: '2026-12-05T00:00:00.000Z'})); localStorage.setItem('agenda_student_area_v2_uid-voltou', 'cadastro-novo');
      window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: null})}]; await APStudentDeletionCheck(); }).catch(() => {});
    await pg.waitForTimeout(800);
    conferir('sinal antigo não apaga os dados do cadastro novo', await pg.evaluate(() => localStorage.getItem('agenda_student_area_v2_uid-voltou')) === 'cadastro-novo');
    await ctx.close();
  }
  {
    // Renovar a sessão NÃO é cadastro aprovado: com o cadastro bloqueado/em exclusão, a data de referência não avança;
    // quando a sessão acaba, uma exclusão posterior ao último cadastro aprovado limpa. Cadastro aprovado avança a data.
    banco.clear(); const h = require('node:crypto').createHash('sha256').update('uid-renova').digest('hex');
    banco.set('usuarios/uid-renova', {perfil: 'aluno', ativo: false, excluindo: true, professorId: T});
    const {ctx, pg} = await nova('/aluno.html', 'aluno-renova');
    const ultimo = () => pg.evaluate(() => JSON.parse(localStorage.getItem('agendaPersonalUltimoAluno_v1') || 'null'));
    await pg.evaluate(async () => { localStorage.setItem('agendaPersonalUltimoAluno_v1', JSON.stringify({uid: 'uid-renova', visto: '2026-12-01T00:00:00.000Z'})); localStorage.setItem('agenda_student_area_v2_uid-renova', 'dados');
      window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: {uid: 'uid-renova', getIdToken: async () => 'token-renovado'}})}];
      await APStudentDeletionCheck(); }).catch(() => {});
    let u = await ultimo();
    conferir('sessão renovada com o cadastro em exclusão: a data de referência NÃO avança', u && u.visto === '2026-12-01T00:00:00.000Z', JSON.stringify(u));
    banco.set('usuarios/uid-renova', {perfil: 'aluno', ativo: false, professorId: T});
    await pg.evaluate(() => APStudentDeletionCheck()).catch(() => {}); u = await ultimo();
    conferir('sessão renovada com o cadastro bloqueado (ativo falso): não avança', u && u.visto === '2026-12-01T00:00:00.000Z', JSON.stringify(u));
    banco.set('exclusoesPublicas/' + h, {em: '2026-12-08T12:00:00Z'});
    await pg.evaluate(async () => { window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: null})}]; await APStudentDeletionCheck(); }).catch(() => {});
    await pg.waitForTimeout(800);
    conferir('sessão encerrada depois: a exclusão é posterior ao último cadastro aprovado → limpa',
      await pg.evaluate(() => localStorage.getItem('agenda_student_area_v2_uid-renova')) === null);
    await ctx.close();
    banco.set('usuarios/uid-renova', {perfil: 'aluno', ativo: true, professorId: T});
    const b = await nova('/aluno.html', 'aluno-reaprovado');
    await b.pg.evaluate(async () => { localStorage.setItem('agendaPersonalUltimoAluno_v1', JSON.stringify({uid: 'uid-renova', visto: '2026-12-01T00:00:00.000Z'}));
      window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: {uid: 'uid-renova', getIdToken: async () => 'token'}})}];
      await APStudentDeletionCheck(); }).catch(() => {});
    u = await b.pg.evaluate(() => JSON.parse(localStorage.getItem('agendaPersonalUltimoAluno_v1') || 'null'));
    conferir('cadastro aprovado e ativo: a data de referência avança', u && u.visto !== '2026-12-01T00:00:00.000Z', JSON.stringify(u));
    await b.ctx.close();
  }
  {
    // Conta DESATIVADA (pode ser reativada) não é tratada como excluída.
    banco.clear();
    const {ctx, pg} = await nova('/aluno.html', 'aluno-desativado');
    await pg.evaluate(async () => { localStorage.setItem('agenda_student_area_v2_uid-off', 'fica');
      window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: {uid: 'uid-off', getIdToken: async force => { if (force) { const e = Error('x'); e.code = 'auth/user-disabled'; throw e; } return 't'; }}})}];
      await APStudentDeletionCheck(); }).catch(() => {});
    await pg.waitForTimeout(500);
    conferir('conta desativada: nada é apagado', await pg.evaluate(() => localStorage.getItem('agenda_student_area_v2_uid-off')) === 'fica');
    await ctx.close();
  }
  {
    // Banco dos PDFs existe mas não abre: a limpeza não é marcada como feita (tenta de novo depois).
    banco.clear(); banco.set('exclusoes/uid-falha', {etapa: 'concluida', iniciadaEm: '2026-12-08T12:00:00.000Z', studentId: 's', uid: 'uid-falha'});
    const {ctx, pg} = await nova('/aluno.html', 'aluno-banco-falha');
    await pg.evaluate(async () => {
      const db = await new Promise(ok => { const r = indexedDB.open('agenda_personal_relatorios_pdf_v1', 1); r.onupgradeneeded = () => r.result.createObjectStore('pdfs', {keyPath: 'id'}); r.onsuccess = () => ok(r.result); }); db.close();
      const abrir = indexedDB.open.bind(indexedDB);
      indexedDB.open = (nome, v) => { if (nome !== 'agenda_personal_relatorios_pdf_v1') return abrir(nome, v); const req = {}; setTimeout(() => { req.error = new Error('bloqueado'); req.onerror && req.onerror(); }, 10); return req; };
      localStorage.setItem('agenda_student_area_v2_uid-falha', '1');
      window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: {uid: 'uid-falha', getIdToken: async () => 't'}})}];
      await APStudentDeletionCheck(); });
    await pg.waitForTimeout(800);
    const marca = await pg.evaluate(() => localStorage.getItem('agendaPersonalLimpeza_v1_uid-falha'));
    conferir('banco de PDFs não abre: limpeza NÃO marcada como feita', marca === null, String(marca));
    await ctx.close();
  }
  // ---------------- H. O servidor grava o início, mas a resposta se perde: a pendência fica e termina depois
  {
    banco.clear(); semear('uid-ana'); revisao('r1', {agenda: {students: [], payments: []}, assessments: {clients: []}}); banco.set('professor/' + T + '/agenda/atual', {revision: 'r1', anterior: '', partes: 1});
    const {ctx, pg} = await nova('/prof.html', 'professor-resposta-perdida', {professor: true});
    await preparar(pg); perderRespostaDoCommit = 1;
    await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(1200);
    const st = await statusTxt(pg), r = await leitura(pg);
    conferir('resposta perdida: servidor travou, aparelho ainda não apagou, pendência mantida', banco.get('usuarios/uid-ana')?.excluindo === true && r.alunos.includes('s1') && Object.keys(r.exclusoes.jobs || {}).includes('s1') && /Não deu para confirmar/.test(st), st);
    await pg.evaluate(() => APStudentDeletionUI.tick()); await pg.waitForTimeout(2000);
    const r2 = await leitura(pg);
    conferir('resposta perdida: na retomada, termina com a mesma geração', !r2.alunos.includes('s1') && Object.keys(r2.exclusoes.jobs || {}).length === 0 && banco.get('exclusoes/uid-ana')?.etapa === 'concluida' && ![...banco.keys()].some(k => k.startsWith('usuarios/uid-ana')));
    await ctx.close();
  }
  // ---------------- I. Aparelho novo (sem nada guardado) recebe a exclusão iniciada em outro aparelho e termina
  {
    banco.clear(); semear('uid-ana'); revisao('r1', {agenda: {students: [], payments: []}, assessments: {clients: []}}); banco.set('professor/' + T + '/agenda/atual', {revision: 'r1', anterior: '', partes: 1});
    const g = 'a'.repeat(32); banco.set('exclusoes/uid-ana', {uid: 'uid-ana', professorId: T, studentId: 's1', etapa: 'iniciada', iniciadaEm: '2026-12-08T12:00:00Z', geracao: g, historicoIds: ['s1']});
    banco.set('usuarios/uid-ana', {...banco.get('usuarios/uid-ana'), excluindo: true, ativo: false, exclusaoGeracao: g});
    const {ctx, pg} = await nova('/prof.html', 'professor-aparelho-novo', {professor: true});
    await preparar(pg);
    await pg.evaluate(() => APStudentDeletionUI.tick()); await pg.waitForTimeout(2500);
    const r = await leitura(pg);
    conferir('aparelho novo: adota a exclusão do servidor e termina', !r.alunos.includes('s1') && !r.avaliacoes.includes('ca') && banco.get('exclusoes/uid-ana')?.etapa === 'concluida' && ![...banco.keys()].some(k => k.startsWith('usuarios/uid-ana')), JSON.stringify(r.exclusoes));
    await ctx.close();
  }
  // ---------------- J. Aparelho novo restaura backup antigo de um aluno excluído há tempos (dois ids, duas exclusões)
  {
    banco.clear(); banco.set('exclusoes/uid-ana', {uid: 'uid-ana', professorId: T, studentId: 's1-novo', etapa: 'concluida', geracao: 'b'.repeat(32), historicoIds: ['s1', 's1-novo']});
    const {ctx, pg} = await nova('/prof.html', 'professor-backup-novo', {professor: true});
    await preparar(pg);// o "backup" traz s1 (o id da PRIMEIRA exclusão), aulas, ficha e avaliação
    await pg.evaluate(() => { dispatchEvent(new Event('ap-backup-ready')); }); await pg.waitForTimeout(2500);
    const r = await leitura(pg);
    conferir('backup antigo em aparelho novo: o aluno e o que era dele saem; o outro fica', !r.alunos.includes('s1') && r.alunos.includes('s2') && !r.fichas.includes('pa') && !r.avaliacoes.includes('ca') && r.avaliacoes.includes('cb'), JSON.stringify(r));
    await ctx.close();
  }
  // ---------------- K. Aviso de 30 dias no Financeiro (nada é excluído sozinho)
  {
    const {ctx, pg} = await nova('/prof.html', 'professor-30-dias');
    const n = await pg.evaluate(() => { const d = k => { const x = new Date(); x.setDate(x.getDate() - k); return iso(x); };
      state.students.push({id: 'sf', name: 'Fernanda Fictícia', financeEnabled: true, dueDate: d(40), monthlyValue: '150', paymentReminderDays: 3},
        {id: 'sg', name: 'Gabriel Fictício', financeEnabled: true, dueDate: d(10), monthlyValue: '150', paymentReminderDays: 3}); save();
      financeView = 'overdue'; renderFinance();// aba "Em atraso" do Financeiro
      const txt = id => document.querySelector('#financeList [data-student-id="' + id + '"] .apx-30')?.textContent || '';
      return {f: txt('sf'), g: txt('sg'), alunos: state.students.map(s => s.id)}; });
    conferir('aviso aparece para 40 dias de atraso e não para 10', /Em atraso há 40 dias.*nada é excluído sozinho/.test(n.f) && n.g === '', JSON.stringify(n));
    conferir('aviso não apaga nem arquiva ninguém', n.alunos.includes('sf') && n.alunos.includes('sg') && await pg.evaluate(() => state.students.find(s => s.id === 'sf').archived !== true));
    await pg.evaluate(() => { showScreen('finance'); financeView = 'overdue'; renderFinance(); }); await pg.waitForTimeout(300);
    await pg.evaluate(() => document.querySelector('#financeList [data-student-id="sf"]')?.scrollIntoView({block: 'center'}));
    await pg.screenshot({path: SHOTS + '/360-aviso-30-dias.png'});
    await ctx.close();
  }
  // ---------------- L. Documento de treino do aluno é apagado e conferido
  {
    banco.clear(); semear('uid-ana'); revisao('r1', {agenda: {students: [], payments: []}, assessments: {clients: []}}); banco.set('professor/' + T + '/agenda/atual', {revision: 'r1', anterior: '', partes: 1});
    const {ctx, pg} = await nova('/prof.html', 'professor-documentos', {professor: true});
    await preparar(pg);
    await pg.evaluate(async () => { state.students.find(s => s.id === 's1').trainingDocuments = [{id: 'doc-ana'}]; state.students.find(s => s.id === 's2').trainingDocuments = [{id: 'doc-bruno'}]; save();
      const db = await workoutDocumentDb(); await new Promise(ok => { const t = db.transaction('documents', 'readwrite'); t.objectStore('documents').put({id: 'doc-ana', blob: 'x'}); t.objectStore('documents').put({id: 'doc-bruno', blob: 'y'}); t.oncomplete = ok; }); db.close(); });
    await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(2500);
    const docs = await pg.evaluate(async () => { const db = await workoutDocumentDb(); const ids = await new Promise(ok => { const q = db.transaction('documents').objectStore('documents').getAllKeys(); q.onsuccess = () => ok(q.result); }); db.close(); return ids; });
    conferir('documento de treino do aluno apagado; o do outro aluno fica', JSON.stringify(docs) === '["doc-bruno"]', JSON.stringify(docs));
    await ctx.close();
  }
  // ---------------- P. Verificação obrigatória antes de excluir
  {
    banco.clear(); semear('uid-ana'); revisao('r1', {agenda: {students: [], payments: []}, assessments: {clients: []}}); banco.set('professor/' + T + '/agenda/atual', {revision: 'r1', anterior: '', partes: 1});
    const {ctx, pg} = await nova('/prof.html', 'professor-verificacao', {professor: true});
    await preparar(pg);
    await pg.evaluate(() => { state.students.find(s => s.id === 's2').firebaseUid = 'uid-ana'; save(); });
    await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(800);
    let st = await statusTxt(pg), r = await leitura(pg);
    conferir('verificação: dois alunos no mesmo login → recusa e nada é apagado', /mesmo login/.test(st) && r.alunos.includes('s1') && !banco.get('usuarios/uid-ana').excluindo && Object.keys(r.exclusoes.jobs || {}).length === 0, st);
    await pg.evaluate(() => { state.students.find(s => s.id === 's2').firebaseUid = 'uid-bruno'; save(); window.__syncConflitos = 1; });
    await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(800);
    st = await statusTxt(pg); r = await leitura(pg);
    conferir('verificação: sincronização com conflito → recusa e nada é apagado', /conflitos/.test(st) && r.alunos.includes('s1') && !banco.get('usuarios/uid-ana').excluindo, st);
    // Sincronização "ok" no aparelho, mas a conta no servidor não tem os mesmos alunos (algo local não foi enviado).
    await pg.evaluate(() => { window.__syncConflitos = 0; window.__syncSemEnviar = true; state.students.push({id: 's-novo', name: 'Cadastrado agora'}); save(); });
    await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(800);
    st = await statusTxt(pg);
    conferir('verificação: conta no servidor diferente deste aparelho → recusa e nada é apagado', /ainda não estão iguais/.test(st) && !banco.get('usuarios/uid-ana').excluindo, st);
    // Mesmos identificadores, conteúdo diferente (o exemplo da revisão: R$ 150 aqui, outro valor na conta), em pagamento,
    // aula, ficha e avaliação: cada um sozinho já recusa.
    const mudancas = [
      ['pagamento', () => { state.payments.find(p => p.id === 'pb').amount = 200; save(); }],
      ['aula', () => { state.lessons.find(l => l.id === 'lb').time = '09:00'; save(); }],
      ['ficha', () => { state.workoutPlans.find(p => p.id === 'pb').name = 'Ficha B2'; save(); }],
      ['avaliação', async () => { const db = await new Promise(ok => { const r = indexedDB.open('tiago-lima-avaliacoes-v1', 1); r.onsuccess = () => ok(r.result); });
        await new Promise(ok => { const t = db.transaction('records', 'readwrite'); const st = t.objectStore('records'); const q = st.get('workspace');
          q.onsuccess = () => { const w = q.result; w.clients.find(c => c.id === 'cb').weight = 81; st.put(w, 'workspace'); }; t.oncomplete = ok; }); db.close(); }]];
    for (const [nome, fn] of mudancas) {
      await pg.evaluate(() => { window.__syncSemEnviar = false; state.students = state.students.filter(x => x.id !== 's-novo'); save(); });
      await pg.evaluate(() => window.APTeacherSync.sync());// conta igual ao aparelho
      await pg.evaluate('(' + fn.toString() + ')()'); await pg.evaluate(() => { window.__syncSemEnviar = true; });
      await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(800);
      st = await statusTxt(pg); r = await leitura(pg);
      conferir('verificação: ' + nome + ' com o mesmo id e conteúdo diferente da conta → recusa e nada é apagado',
        /ainda não estão iguais/.test(st) && /conteúdo diferente/.test(st) && r.alunos.includes('s1') && !banco.get('usuarios/uid-ana').excluindo, st);
    }
    await pg.evaluate(() => { window.__syncSemEnviar = false; });
    banco.set('usuarios/uid-ana', {...banco.get('usuarios/uid-ana'), professorId: 'outro-professor'});
    await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(800);
    st = await statusTxt(pg);
    conferir('verificação: login de outro professor → recusa e nada é apagado', /não pertence/.test(st) && !banco.get('usuarios/uid-ana').excluindo, st);
    await ctx.close();
  }
  // ---------------- N. Aluno só da agenda, professor com conta: registro remoto; aparelho novo não traz de volta
  {
    banco.clear(); revisao('r1', {agenda: {students: [], payments: []}, assessments: {clients: []}}); banco.set('professor/' + T + '/agenda/atual', {revision: 'r1', anterior: '', partes: 1});
    let {ctx, pg} = await nova('/prof.html', 'professor-so-agenda', {professor: true});
    await pg.evaluate(() => { state.students.push({id: 'slocal', name: 'Só Na Agenda'}); state.workoutPlans.push({id: 'pl', studentId: 'slocal', name: 'F', days: []}); save(); });
    await confirmar(pg, 'slocal'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(1500);
    conferir('sem login: id excluído registrado no servidor', banco.has('professor/' + T + '/excluidos/slocal') && /concluída/.test(await statusTxt(pg)), await statusTxt(pg));
    await ctx.close();
    ({ctx, pg} = await nova('/prof.html', 'professor-so-agenda-novo', {professor: true}));// aparelho novo: nada guardado
    await pg.evaluate(() => { state.students.push({id: 'slocal', name: 'Só Na Agenda'}); state.workoutPlans.push({id: 'pl', studentId: 'slocal', name: 'F', days: []}); save(); dispatchEvent(new Event('ap-backup-ready')); });
    await pg.waitForTimeout(2000);
    const r = await leitura(pg);
    conferir('sem login, aparelho novo, backup antigo: não volta', !r.alunos.includes('slocal') && !r.fichas.includes('pl'), JSON.stringify(r));
    await ctx.close();
  }
  // ---------------- O. Duas exclusões no mesmo aparelho: a segunda espera, a primeira termina
  {
    banco.clear(); semear('uid-ana'); semear('uid-bruno'); revisao('r1', {agenda: {students: [], payments: []}, assessments: {clients: []}}); banco.set('professor/' + T + '/agenda/atual', {revision: 'r1', anterior: '', partes: 1});
    const {ctx, pg} = await nova('/prof.html', 'professor-duas', {professor: true});
    await preparar(pg); latencia = 120;
    await confirmar(pg, 's1'); await pg.click('#studentDeleteDialog [data-apx-go]'); await pg.waitForTimeout(150);
    await pg.evaluate(() => { deleteStudent('s2'); }); await pg.waitForTimeout(100);
    const seg = await pg.evaluate(() => ({janela: document.getElementById('studentDeleteDialog').dataset.studentId, aviso: document.getElementById('toast')?.textContent || ''}));
    conferir('segunda exclusão durante a primeira: avisa, não troca a janela e não começa', seg.janela === 's1' && /Outra exclusão está em andamento/.test(seg.aviso) && !banco.get('usuarios/uid-bruno').excluindo, JSON.stringify(seg));
    for (let i = 0; i < 80 && banco.get('exclusoes/uid-ana')?.etapa !== 'concluida'; i++) await pg.waitForTimeout(250);
    await pg.waitForTimeout(500); latencia = 0;
    const r = await leitura(pg);
    conferir('a primeira termina; o outro aluno intacto', !r.alunos.includes('s1') && r.alunos.includes('s2') && banco.get('exclusoes/uid-ana')?.etapa === 'concluida' && banco.has('usuarios/uid-bruno/sessoes/' + 'a'.repeat(64)));
    await ctx.close();
  }
  // ---------------- M. Aviso de 30 dias some quando o pagamento é regularizado
  {
    const {ctx, pg} = await nova('/prof.html', 'professor-30-pago');
    const r = await pg.evaluate(() => { const x = new Date(); x.setDate(x.getDate() - 40);
      state.students.push({id: 'sf', name: 'Fernanda Fictícia', financeEnabled: true, dueDate: iso(x), monthlyValue: '150', paymentReminderDays: 3}); save();
      financeView = 'all'; renderFinance(); const antes = !!document.querySelector('#financeList [data-student-id="sf"] .apx-30');
      // Regularizado: o vencimento passa para o próximo mês (o que o Marcar pago faz depois da confirmação).
      const y = new Date(); y.setDate(y.getDate() + 20); state.students.find(s => s.id === 'sf').dueDate = iso(y); save();
      financeView = 'all'; renderFinance(); const depois = !!document.querySelector('#financeList [data-student-id="sf"] .apx-30');
      return {antes, depois, status: financeStatus(state.students.find(s => s.id === 'sf')).kind}; });
    conferir('aviso de 30 dias some depois de marcar pago', r.antes && !r.depois && r.status !== 'overdue', JSON.stringify(r));
    await ctx.close();
  }
  // ---------------- G. Carregam sem erro (aluno e professor, 1.12.360 e 1.12.359)
  {
    const {ctx, pg} = await nova('/prof359.html', 'professor-359'); await ctx.close();
  }
  const relevantes = erros.filter(e => !/Failed to fetch|NetworkError|ERR_|net::|internetdisconnected/i.test(e));
  conferir('nenhum erro de script nas páginas', relevantes.length === 0, relevantes.slice(0, 5).join(' | '));
  await navegador.close(); servidor.close();
  console.log('\n' + ok + ' ok, ' + falhas + ' falha(s)');
  process.exitCode = falhas ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });

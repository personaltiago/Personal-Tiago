'use strict';
// Sincronização leve (1.12.410): a ponte REAL do pacote (ap-exclusao-aluno + ap-servidor-firebase do professor.html) com um Firestore
// falso em memória que conta cada pedido. "Aparelho" = uma cópia própria dos blocos e do armazenamento local. Dados FICTÍCIOS, sem rede.
// CONTROLE: os mesmos roteiros na ponte anterior (1.12.409) baixam a agenda a cada consulta.
// Uso: PACOTE=<arquivo.agenda.json> node --test equipe/testes/sincronizacao-leve/ponte.test.cjs
const {test} = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const {T, ANTIGO, NOVO, bloco} = require('./comum.cjs');
const ORIGEM = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site', BASE = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const s = v => ({stringValue: v}), token = 'x.' + Buffer.from(JSON.stringify({user_id: T, sub: T})).toString('base64url') + '.assinatura-fake-0123456789';

function conta() {
  const banco = new Map(); let relogio = 0;
  const por = (p, fields) => banco.set(p, {fields, updateTime: 't' + (++relogio)});
  for (const u of ['conta1', 'conta2']) por('usuarios/' + u, {perfil: s('aluno'), professorId: s(T), ativo: {booleanValue: true}});
  return {banco, por, partes: () => [...banco.keys()].filter(k => k.includes('/partes/')).length,
    excluir: (id, uid) => { const c = 'professor/' + T + '/controle/exclusoes', n = Number(banco.get(c)?.fields.n.integerValue || 0) + 1; por(c, {n: {integerValue: String(n)}}); por('professor/' + T + '/excluidos/' + id, {studentId: s(id)}); if (uid) por('exclusoes/' + uid, {uid: s(uid), studentId: s(id), etapa: s('iniciada'), geracao: s('g1')}); }};
}
const tipo = p => /\/partes\//.test(p) ? 'partes' : /agenda\/atual$/.test(p) ? 'ponteiro' : /evolucao\/atual$/.test(p) ? 'evolucao' : 'outros';
function aparelho(c, pacote) {
  const x = {n: {}, recebido: 0, guardado: new Map(), cair: null};
  const rede = async (url, init = {}) => {
    assert.ok(url.startsWith(BASE), 'só o Firestore: ' + url);
    const u = new URL(url), p = decodeURIComponent(u.pathname.split('/documents/')[1]), m = init.method || 'GET', segs = p.split('/'), k = m + ' ' + tipo(p); x.n[k] = (x.n[k] || 0) + 1;
    if (x.cair?.(m, p)) throw Error('sem internet (simulado)');
    const d = c.banco.get(p), doc = (q, v, campos) => ({name: 'projects/x/databases/(default)/documents/' + q, fields: campos ? Object.fromEntries(Object.entries(v.fields).filter(([f]) => campos.includes(f))) : v.fields, updateTime: v.updateTime});
    const r = (st, b) => { const t = JSON.stringify(b); x.recebido += t.length; return new Response(t, {status: st}); };
    if (m === 'GET' && segs.length % 2 === 0) return d ? r(200, doc(p, d)) : r(404, {});
    if (m === 'GET') { const f = [...c.banco].filter(([q]) => q.startsWith(p + '/') && q.split('/').length === segs.length + 1).sort(); return r(200, f.length ? {documents: f.map(([q, v]) => doc(q, v))} : {}); }
    if (m === 'PATCH') { const ex = u.searchParams.get('currentDocument.exists'), ut = u.searchParams.get('currentDocument.updateTime'); if (ex === 'false' && d || ut && d?.updateTime !== ut) return r(400, {error: {status: 'FAILED_PRECONDITION'}});
      c.por(p, JSON.parse(init.body).fields); return r(200, doc(p, c.banco.get(p), u.searchParams.has('mask.fieldPaths') ? u.searchParams.getAll('mask.fieldPaths') : null)); }
    if (m === 'DELETE') { c.banco.delete(p); return r(200, {}); }
    throw Error('pedido inesperado ' + m);
  };
  const w = {fetch: rede, location: {origin: 'https://x.local'}, localStorage: {getItem: k => x.guardado.get(k) ?? null, setItem: (k, v) => x.guardado.set(k, String(v)), removeItem: k => x.guardado.delete(k)}};
  for (const id of ['ap-exclusao-aluno', 'ap-servidor-firebase']) new Function('window', 'globalThis', 'console', bloco(pacote, id))(w, w, {error() {}});
  const pedir = async (metodo, q, body) => { x.n = {}; x.recebido = 0; const r = await w.fetch(ORIGEM + '/api/teacher-agenda?format=2' + q, {method: metodo, headers: {Authorization: 'Bearer ' + token}, ...(body ? {body: JSON.stringify(body)} : {})}), b = await r.json(); if (metodo === 'GET') await w.__apEvolucaoFormato; return {status: r.status, ...b}; };
  x.consultar = base => pedir('GET', base ? '&revision=' + base.revision + '&exclusoes=' + base.exclusoes : ''); x.enviar = (snapshot, baseRevision) => pedir('POST', '', {version: 2, baseRevision, mutationId: crypto.randomUUID(), snapshot});
  return x;
}
const aluno = (id, uid) => ({id, name: 'Aluno ' + id, ...(uid ? {firebaseUid: uid} : {})});
const agenda = (n = 1, extra = []) => ({agenda: {students: [aluno('s1', 'conta1'), aluno('s2', 'conta2'), ...extra], lessons: [], payments: Array.from({length: n}, (_, i) => ({id: 'g' + i, studentId: 's1', amount: '150,00'})), nota: 'á'.repeat(600000),
  workoutExecutions: [{id: 'x1', studentId: 's1', planId: 'p', dayId: 'd', dayName: 'Treino A', date: '2026-12-01', totalExercises: 1, exercises: [{exerciseId: 'e', name: 'Agachamento', performedSets: [{round: 1, reps: 12, load: '20', done: true}]}]}]}, assessments: {clients: []}});
const digital = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');

test('conta sem mudança: responde "não mudou" sem ler nenhuma parte; o que o aparelho tem é idêntico ao da conta', async () => {
  const c = conta(), a = aparelho(c, NOVO), e = await a.enviar(agenda(), null); assert.equal(e.status, 201); assert.match(e.exclusoes, /^[a-f0-9]{64}$/);
  const r = await a.consultar(e); assert.deepEqual([r.available, r.unchanged, r.revision, r.exclusoes, 'snapshot' in r], [true, true, e.revision, e.exclusoes, false]);
  assert.equal(r.digest, digital(agenda()), 'a impressão digital é a da agenda enviada'); assert.equal(a.n['GET partes'], undefined); assert.ok(a.recebido < 2000, 'recebeu ' + a.recebido);
});
test('aplicativo reaberto (memória vazia): continua sem baixar, só pela cópia que o aparelho guardou', async () => {
  const c = conta(), a = aparelho(c, NOVO), e = await a.enviar(agenda(), null), b = aparelho(c, NOVO); b.guardado = new Map(a.guardado); const d = aparelho(c, NOVO); for (const [k, v] of a.guardado) d.guardado.set(k, v);
  const r = await d.consultar(e); assert.equal(r.unchanged, true); assert.equal(d.n['GET partes'], undefined);
});
test('outro aparelho mudou a agenda: a consulta vem completa, com o conteúdo novo', async () => {
  const c = conta(), a = aparelho(c, NOVO), b = aparelho(c, NOVO), e = await a.enviar(agenda(), null), e2 = await b.enviar(agenda(3), e.revision); assert.equal(e2.status, 201);
  const r = await a.consultar(e); assert.equal(r.unchanged, undefined); assert.equal(r.revision, e2.revision); assert.deepEqual(r.snapshot, agenda(3)); assert.ok(a.n['GET partes'] >= 3);
  const de = await a.consultar({revision: r.revision, exclusoes: r.exclusoes}); assert.equal(de.unchanged, true);
});
test('aluno excluído em outro aparelho, sem agenda nova: a consulta vem completa e sem ele', async () => {
  const c = conta(), a = aparelho(c, NOVO), e = await a.enviar(agenda(1, [aluno('s3', 'conta3')]), null); assert.equal((await a.consultar(e)).unchanged, true);
  c.excluir('s3', 'conta3');
  const r = await a.consultar(e); assert.equal(r.unchanged, undefined); assert.notEqual(r.exclusoes, e.exclusoes); assert.deepEqual(r.snapshot.agenda.students.map(x => x.id), ['s1', 's2']);
  assert.equal(a.n['GET partes'], undefined, 'a revisão já estava em memória: filtra sem baixar de novo'); assert.equal((await a.consultar(r)).unchanged, true, 'com a lista nova, volta a responder "não mudou"');
});
test('aluno excluído que tinha pagamento: a cópia da conta é a mesma em toda consulta, com o pagamento guardado (CONTROLE: antes mudava a cada consulta)', async () => {
  const pago = {id: 'g9', studentId: 's3', amount: '150,00', paidAt: '2026-12-01'}, marcado = {...pago, studentName: 'Aluno s3', studentDeleted: true, studentDeletedAt: '2026-12-05T10:00:00.000Z'}, pausa = () => new Promise(r => setTimeout(r, 5));
  for (const [pacote, igual] of [[NOVO, true], [ANTIGO, false]]) {
    const c = conta(), a = aparelho(c, pacote), x = agenda(1, [aluno('s3', 'conta3')]); x.agenda.payments.push(pago); await a.enviar(x, null); c.excluir('s3', 'conta3');
    const r1 = await a.consultar(); await pausa(); const r2 = await a.consultar(), p = r => r.snapshot.agenda.payments.find(p => p.id === 'g9'); assert.equal(JSON.stringify(r1.snapshot) === JSON.stringify(r2.snapshot), igual);
    assert.equal(r1.snapshot.agenda.students.some(s => s.id === 's3'), false); assert.equal(p(r1).studentDeleted, true); assert.equal(p(r1).amount, '150,00'); assert.equal('studentDeletedAt' in p(r1), !igual);
    // Quem excluiu manda a data verdadeira: ela fica como veio.
    const y = agenda(); y.agenda.payments.push(marcado); await a.enviar(y, r2.revision); assert.deepEqual(p(await a.consultar()), marcado);
  }
});
test('navegador sem o cálculo da impressão digital: a consulta vem completa, como antes, e não falha', async () => {
  const c = conta(), a = aparelho(c, NOVO), e = await a.enviar(agenda(), null), d = crypto.webcrypto.subtle.digest; crypto.webcrypto.subtle.digest = () => { throw Error('indisponível'); };
  try { const r = await a.consultar(e); assert.equal(r.unchanged, undefined); assert.ok(!r.exclusoes); assert.deepEqual(r.snapshot, agenda()); const s = await a.consultar({revision: e.revision, exclusoes: ''}); assert.equal(s.unchanged, undefined); } finally { delete crypto.webcrypto.subtle.digest; }
  assert.equal(crypto.webcrypto.subtle.digest, d); assert.equal((await a.consultar(e)).unchanged, true);
});
test('envio de aparelho desatualizado com aluno excluído: o filtro tira e a resposta NÃO confirma a cópia dele', async () => {
  const c = conta(); c.excluir('s3', 'conta3'); const a = aparelho(c, NOVO), e = await a.enviar(agenda(1, [aluno('s3', 'conta3')]), null);
  assert.equal(e.status, 201); assert.equal('exclusoes' in e, false); const r = await a.consultar(); assert.deepEqual(r.snapshot.agenda.students.map(x => x.id), ['s1', 's2']);
});
test('evolução dos alunos por conferir (marca vencida, de outra revisão ou ausente): segue o caminho completo e confere', async () => {
  for (const marca of [null, k => '2:' + k + ':' + (Date.now() - 7 * 3600000), () => '2:outra:' + Date.now()]) {
    const c = conta(), a = aparelho(c, NOVO), e = await a.enviar(agenda(), null), K = 'agenda_evolucao_formato_' + T; assert.match(a.guardado.get(K), /^2:/);
    if (marca) a.guardado.set(K, marca(e.revision)); else a.guardado.delete(K); c.banco.delete('usuarios/conta1/evolucao/atual');
    const r = await a.consultar(e); assert.equal(r.unchanged, undefined); assert.equal(r.revision, e.revision); assert.ok(c.banco.has('usuarios/conta1/evolucao/atual'), 'a evolução que faltava foi refeita'); assert.equal((await a.consultar(e)).unchanged, true);
  }
});
test('evolução pendente depois de uma falha: a consulta seguinte tenta de novo, como antes', async () => {
  const c = conta(), a = aparelho(c, NOVO); a.cair = (m, p) => m === 'PATCH' && p === 'usuarios/conta2/evolucao/atual'; const e = await a.enviar(agenda(), null); assert.equal(e.evolucaoPendente, 1);
  a.cair = null; const r = await a.consultar(e); assert.equal(r.unchanged, undefined); assert.ok(c.banco.has('usuarios/conta2/evolucao/atual')); assert.equal((await a.consultar(e)).unchanged, true);
});
test('envio: a conta guarda o texto inteiro, a resposta não devolve as partes e o reenvio com base velha continua recusado (409)', async () => {
  const c = conta(), a = aparelho(c, NOVO), e = await a.enviar(agenda(), null); assert.ok(a.recebido < 6000, 'recebeu ' + a.recebido + ' caracteres ao enviar');
  const texto = [0, 1, 2].map(i => c.banco.get('professor/' + T + '/revisoes/' + e.revision + '/partes/' + i)?.fields.dado.stringValue).join(''); assert.deepEqual(JSON.parse(texto).snapshot, agenda());
  const e2 = await a.enviar(agenda(2), e.revision); assert.equal(e2.status, 201); assert.equal((await a.enviar(agenda(5), e.revision)).status, 409);
});
test('sem internet: falha como antes, sem responder com a memória', async () => {
  const c = conta(), a = aparelho(c, NOVO), e = await a.enviar(agenda(), null); a.cair = () => true; const r = await a.consultar(e); assert.equal(r.status, 503); assert.equal(r.available, undefined);
});
test('consulta sem dizer a cópia (versão anterior do núcleo): resposta completa, igual à de antes', async () => {
  const c = conta(), a = aparelho(c, NOVO), v = aparelho(c, ANTIGO), e = await a.enviar(agenda(2), null), n = await a.consultar(), o = await v.consultar();
  const {exclusoes, ...resto} = n; assert.match(exclusoes, /^[a-f0-9]{64}$/); assert.deepEqual(resto, o); assert.equal(n.revision, e.revision);
});
test('aparelho com a versão anterior e aparelho com a nova na mesma conta: um recebe o que o outro enviou', async () => {
  const c = conta(), n = aparelho(c, NOVO), v = aparelho(c, ANTIGO), e1 = await n.enviar(agenda(), null), r1 = await v.consultar(); assert.deepEqual(r1.snapshot, agenda());
  const e2 = await v.enviar(agenda(4), e1.revision); assert.equal(e2.status, 201); const r2 = await n.consultar(e1); assert.deepEqual(r2.snapshot, agenda(4)); assert.equal((await n.enviar(agenda(6), r2.revision)).status, 201);
});
test('CONTROLE: a ponte anterior baixa a agenda inteira a cada consulta, mesmo sem mudança, e recebe de volta o que envia', async () => {
  const c = conta(), v = aparelho(c, ANTIGO), e = await v.enviar(agenda(), null); assert.ok(v.recebido > 600000); for (let i = 0; i < 2; i++) { const r = await v.consultar(e); assert.equal(r.unchanged, undefined); assert.ok(v.n['GET partes'] >= 3); assert.ok(v.recebido > 600000); }
});

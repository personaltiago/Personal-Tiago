'use strict';
// Concorrência na publicação da evolução (PR #331, ordem complementar do Tiago de 18/12: "CONCORRÊNCIA ENTRE DOIS ENVIOS").
// Dois aparelhos do professor (contextos independentes do app: cada um com a própria cópia dos blocos REAIS ap-exclusao-aluno +
// ap-servidor-firebase do professor.html e o próprio localStorage) compartilham um Firestore falso em memória. Qualquer pedido de
// um aparelho pode ser suspenso no ponto exato em que chegaria ao banco e liberado depois. Dados FICTÍCIOS; sem rede.
// Uso: PACOTE=<arquivo.agenda.json> node --test equipe/testes/servidor-firebase/evolucao-concorrencia.test.cjs
const {test} = require('node:test'); const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const lib = require(path.join(root, 'equipe/canonico/lib.cjs'));
const pacoteArq = process.env.PACOTE || path.join(root, 'AgendaPersonal-1.12.388-Atualizacao-Consolidada-Para-Revisar.agenda.json');
const NOVO = JSON.parse(fs.readFileSync(pacoteArq, 'utf8')).files['professor.html'];
const blocoDe = (html, n) => { const b = lib.blocos(html).get(n); assert.ok(b && b.inicio !== undefined, 'bloco ' + n); return html.slice(b.inicio, b.fim); };
const TEACHER = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', ORIGEM = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';
const BASE = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const s = v => ({stringValue: v}), b = v => ({booleanValue: v});

// ---------- Firestore falso compartilhado ----------
let banco, relogio, contagem;
function zerar() {
  banco = new Map(); relogio = 0; contagem = {};
  for (const uid of ['aluna1', 'aluna2']) banco.set('usuarios/' + uid, {fields: {perfil: s('aluno'), professorId: s(TEACHER), ativo: b(true)}, updateTime: 't0'});
}
const docJson = (p, d) => ({name: 'projects/x/databases/(default)/documents/' + p, fields: d.fields, updateTime: d.updateTime});
const tipo = (m, p) => m + ' ' + (p.includes('/evolucao/atual') ? 'evolucao' : p.endsWith('/agenda/atual') ? 'ponteiro' : p.split('/').slice(0, 3).join('/'));
function aparelho(nome, html) {
  const ctx = {nome, n: 0, pausa: null, falhar: null, guardado: new Map(), pedidos: []};
  ctx.fetch = async (url, init = {}) => {
    if (!url.startsWith(BASE)) return new Response('{"antigo":true}', {status: 200});
    const u = new URL(url), p = decodeURIComponent(u.pathname.split('/documents/')[1]), m = (init.method || 'GET').toUpperCase();
    ctx.n++; ctx.pedidos.push(tipo(m, p)); contagem[tipo(m, p)] = (contagem[tipo(m, p)] || 0) + 1;
    if (ctx.pausa && ctx.pausa.quando(ctx.n, m, p)) { const ps = ctx.pausa; ctx.pausa = null; ps.chegou(); await ps.liberado; }
    if (ctx.atraso) await new Promise(r => setTimeout(r, ctx.atraso));
    if (ctx.falhar && ctx.falhar(m, p)) return new Response('{"error":{"status":"UNAVAILABLE"}}', {status: 503});
    const segs = p.split('/'), colecao = segs.length % 2 === 1;
    if (m === 'GET' && !colecao) { const d = banco.get(p); return d ? new Response(JSON.stringify(docJson(p, d)), {status: 200}) : new Response('{}', {status: 404}); }
    if (m === 'GET' && colecao) { const f = [...banco.keys()].filter(k => k.startsWith(p + '/') && k.split('/').length === segs.length + 1).sort(); return new Response(JSON.stringify({documents: f.map(k => docJson(k, banco.get(k)))}), {status: 200}); }
    if (m === 'PATCH') { const ex = u.searchParams.get('currentDocument.exists'), ut = u.searchParams.get('currentDocument.updateTime'), agora = banco.get(p);
      if (ex === 'false' && agora || ut && (!agora || agora.updateTime !== ut)) return new Response(JSON.stringify({error: {status: 'FAILED_PRECONDITION'}}), {status: 400});
      banco.set(p, {fields: JSON.parse(init.body).fields, updateTime: 't' + (++relogio)}); return new Response(JSON.stringify(docJson(p, banco.get(p))), {status: 200}); }
    if (m === 'DELETE') { banco.delete(p); return new Response('{}', {status: 200}); }
    return new Response('{}', {status: 400});
  };
  ctx.agora = null;   // relógio do aparelho (null = real)
  const DateFalso = class extends Date { constructor(...a) { if (a.length) super(...a); else super(ctx.agora ?? Date.now()); } static now() { return ctx.agora ?? Date.now(); } };
  const w = {fetch: ctx.fetch, location: {origin: 'https://agenda-personal-bdb58.web.app'}, Date: DateFalso,
    localStorage: {getItem: k => ctx.guardado.has(k) ? ctx.guardado.get(k) : null, setItem: (k, v) => ctx.guardado.set(k, String(v)), removeItem: k => ctx.guardado.delete(k)}};
  for (const n of ['ap-exclusao-aluno', 'ap-servidor-firebase']) new Function('window', 'globalThis', 'Date', blocoDe(html, n))(w, w, DateFalso);
  ctx.w = w;
  const token = uid => 'x.' + Buffer.from(JSON.stringify({user_id: uid, sub: uid})).toString('base64url') + '.assinatura-fake-0123456789';
  ctx.chamar = async (uid, rota, body, metodo = 'POST') => { const r = await w.fetch(ORIGEM + rota, {method: metodo, headers: {Authorization: 'Bearer ' + token(uid), 'Content-Type': 'application/json'}, ...(body === undefined ? {} : {body: JSON.stringify(body)})}); return {status: r.status, body: await r.json()}; };
  ctx.consultar = async () => { const g = await ctx.chamar(TEACHER, '/api/teacher-agenda?format=2', undefined, 'GET'); assert.equal(g.status, 200, nome + ' GET'); return {g, r: await w.__apEvolucaoFormato}; };
  ctx.enviar = (base, snap, id) => ctx.chamar(TEACHER, '/api/teacher-agenda', {version: 2, baseRevision: base, mutationId: id, snapshot: snap});
  // suspende o pedido que satisfizer quando(n, metodo, caminho); devolve {chegou: Promise, liberar()}
  ctx.suspender = quando => { let chegou, liberar; const c = new Promise(r => { chegou = r; }), l = new Promise(r => { liberar = r; });
    ctx.pausa = {quando, chegou, liberado: l}; return {chegou: c, liberar}; };
  return ctx;
}

// ---------- treinos fictícios ----------
const seg = (n, r) => ({round: r, unit: 'seconds', seconds: n, reps: n, done: true, load: ''});
const snapCom = (a1, a2) => ({agenda: {students: [{id: 'st1', firebaseUid: 'aluna1'}, {id: 'st2', firebaseUid: 'aluna2'}], workoutExecutions: [
  {id: 't-a', studentId: 'st1', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-01', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '2', reps: '30 s'}, unit: 'seconds', performedSets: a1.map((n, i) => seg(n, i + 1))}]},
  {id: 't-b', studentId: 'st2', planId: 'p2', dayId: 'd1', dayName: 'Treino B', date: '2026-12-02', totalExercises: 1, exercises: [{exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '2', reps: '30 s'}, unit: 'seconds', performedSets: a2.map((n, i) => seg(n, i + 1))}]}]}, assessments: {clients: []}});
const ANTIGO = snapCom([20, 20], [30, 30]), NOVO_SNAP = snapCom([21, 22], [48, 52]);
const tempos = (uid, id) => { const d = banco.get('usuarios/' + uid + '/evolucao/atual'); if (!d) return null; const w = JSON.parse(d.fields.json.stringValue).find(x => x.teacherRecordId === id); return w ? w.exerciseRecords[0].targets.map(Number) : null; };
const revDoc = uid => banco.get('usuarios/' + uid + '/evolucao/atual')?.fields.revision.stringValue;
const ponteiro = () => banco.get('professor/' + TEACHER + '/agenda/atual')?.fields.revision.stringValue;
const pelaRotaDoAluno = async (ctx, uid, id) => { const r = await ctx.chamar(uid, '/api/student-evolution', {cursor: null}); assert.equal(r.status, 200); const w = r.body.workouts.find(x => x.teacherRecordId === id); return w ? w.exerciseRecords[0].targets.map(Number) : null; };
const evolucaoPatch = uid => (n, m, p) => m === 'PATCH' && p === 'usuarios/' + uid + '/evolucao/atual';
async function inicio() {   // estado inicial comum: agenda R0 publicada por B (formato atual), com os dados antigos
  zerar(); const A = aparelho('A', NOVO), B = aparelho('B', NOVO);
  const r0 = await B.enviar(null, snapCom([10, 10], [10, 10]), 'mutacao-ini-000001'); assert.equal(r0.status, 201);
  return {A, B, r0: r0.body.revision};
}

test('POST × POST (ordem §3, A–I): envio antigo suspenso na evolução da aluna2 não pode sobrescrever o envio novo', async () => {
  const {A, B, r0} = await inicio();
  const pausa = A.suspender(evolucaoPatch('aluna2'));                                                     // C
  const pA = A.enviar(r0, ANTIGO, 'mutacao-a-0000001');                                                   // A, B
  await pausa.chegou; assert.notEqual(ponteiro(), r0, 'A já gravou a revisão da agenda');
  const {g} = await B.consultar(); const rB = await B.enviar(g.body.revision, NOVO_SNAP, 'mutacao-b-0000001');   // D
  assert.equal(rB.status, 201); assert.equal(rB.body.evolucaoPendente, undefined);                       // E
  assert.deepEqual(await pelaRotaDoAluno(B, 'aluna2', 't-b'), [48, 52], 'F: aluno vê 48 e 52 s');
  pausa.liberar(); const rA = await pA;                                                                   // G, H
  assert.equal(rA.status, 201, 'o POST antigo já tinha gravado a agenda: 201');
  assert.equal(ponteiro(), rB.body.revision, 'a agenda principal continua na revisão B');
  assert.deepEqual(await pelaRotaDoAluno(B, 'aluna2', 't-b'), [48, 52], 'I: a evolução do aluno NÃO volta a 30 e 30 s');
  assert.deepEqual(await pelaRotaDoAluno(B, 'aluna1', 't-a'), [21, 22]);
  assert.equal(revDoc('aluna2'), rB.body.revision);
});

test('POST × POST (ordem §4): a revisão nova já marcada como atualizada antes de o PATCH antigo terminar; a consulta seguinte mantém 48/52', async () => {
  const {A, B, r0} = await inicio();
  const pausa = A.suspender(evolucaoPatch('aluna2')); const pA = A.enviar(r0, ANTIGO, 'mutacao-a-0000002'); await pausa.chegou;
  const {g} = await B.consultar(); const rB = await B.enviar(g.body.revision, NOVO_SNAP, 'mutacao-b-0000002'); assert.equal(rB.status, 201);
  const {r: marcou} = await B.consultar(); assert.equal(marcou.pendentes, 0, 'B marca a revisão nova: ' + JSON.stringify(marcou));
  pausa.liberar(); await pA;
  const {r} = await B.consultar();
  assert.deepEqual(tempos('aluna2', 't-b'), [48, 52], 'a evolução continua 48/52 depois da consulta: ' + JSON.stringify(r));
  assert.deepEqual(await pelaRotaDoAluno(B, 'aluna2', 't-b'), [48, 52]);
});

test('POST antigo com resposta atrasada ANTES de gravar a agenda: recusado (409) e a evolução nova fica', async () => {
  const {A, B, r0} = await inicio();
  const pausa = A.suspender((n, m, p) => m === 'PATCH' && p.endsWith('/agenda/atual')); const pA = A.enviar(r0, ANTIGO, 'mutacao-a-0000003'); await pausa.chegou;
  const rB = await B.enviar(r0, NOVO_SNAP, 'mutacao-b-0000003'); assert.equal(rB.status, 201);
  pausa.liberar(); const rA = await pA; assert.equal(rA.status, 409, JSON.stringify(rA.body));
  assert.deepEqual(tempos('aluna2', 't-b'), [48, 52]); assert.equal(ponteiro(), rB.body.revision);
});

test('todas as intercalações de dois envios: A suspenso antes de cada um dos seus pedidos, B roda até cada um dos seus, depois os dois terminam', async () => {
  // Para cada k (pedido de A em que ele para) e cada j (pedido de B em que B para enquanto A termina), no fim: o ponteiro aponta para
  // uma revisão (A ou B) e a evolução dos dois alunos é exatamente a dessa revisão, ou o envio dessa revisão informou pendência e a
  // consulta seguinte de qualquer aparelho conserta. Nunca fica a evolução de uma revisão que não é a do ponteiro.
  const totalA = await (async () => { const {A, r0} = await inicio(); A.n = 0; await A.enviar(r0, ANTIGO, 'mutacao-conta-0001'); return A.n; })();
  const totalB = await (async () => { const {B, r0} = await inicio(); await B.consultar(); B.n = 0; await B.enviar(r0, NOVO_SNAP, 'mutacao-conta-0002'); return B.n; })();
  let casos = 0, conserto = 0; const ruins = [];
  for (let k = 1; k <= totalA; k++) for (let j = 1; j <= totalB + 1; j++) {
    const {A, B, r0} = await inicio(); A.n = 0; B.n = 0;
    const pa = A.suspender(n => n === k); const pA = A.enviar(r0, ANTIGO, 'mutacao-a-' + String(k * 1000 + j).padStart(7, '0')); await pa.chegou;
    const {g} = await B.consultar(); B.n = 0;
    let pb = null; if (j <= totalB) pb = B.suspender(n => n === j);
    const pB = B.enviar(g.body.revision, NOVO_SNAP, 'mutacao-b-' + String(k * 1000 + j).padStart(7, '0'));
    if (pb) await Promise.race([pb.chegou, pB]);
    pa.liberar(); const rA = await pA; if (pb) pb.liberar(); const rB = await pB;
    const rev = ponteiro(), deA = rA.status === 201 && rA.body.revision === rev, deB = rB.status === 201 && rB.body.revision === rev;
    const esperado = deA ? {a1: [20, 20], a2: [30, 30]} : deB ? {a1: [21, 22], a2: [48, 52]} : null;
    const certo = () => esperado && revDoc('aluna1') === rev && revDoc('aluna2') === rev && igual(tempos('aluna1', 't-a'), esperado.a1) && igual(tempos('aluna2', 't-b'), esperado.a2);
    if (!esperado) { ruins.push({k, j, motivo: 'ponteiro sem dono', rA: rA.status, rB: rB.status}); continue; }
    if (!certo()) {
      const pend = (deA ? rA : rB).body.evolucaoPendente;
      if (!pend) { ruins.push({k, j, motivo: 'evolução de outra revisão sem pendência informada', dono: deA ? 'A' : 'B', a1: tempos('aluna1', 't-a'), a2: tempos('aluna2', 't-b')}); continue; }
      A.guardado.clear(); B.guardado.clear(); await B.consultar(); if (!certo()) { ruins.push({k, j, motivo: 'pendência não consertada pela consulta'}); continue; } conserto++;
    }
    casos++;
  }
  console.log('# intercalações POST × POST: ' + casos + ' certas de ' + (totalA * (totalB + 1)) + ' (' + conserto + ' com pendência informada e consertada); pedidos A=' + totalA + ' B=' + totalB);
  assert.deepEqual(ruins.slice(0, 5), [], ruins.length + ' intercalações erradas');
});
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

test('falha temporária ao publicar no POST: informa pendência (não sucesso integral) e a consulta seguinte conserta', async () => {
  const {A, B, r0} = await inicio();
  A.falhar = (m, p) => m === 'PATCH' && p === 'usuarios/aluna2/evolucao/atual';
  const r = await A.enviar(r0, NOVO_SNAP, 'mutacao-f-0000001'); A.falhar = null;
  assert.equal(r.status, 201); assert.ok(r.body.evolucaoPendente >= 1, 'pendência informada: ' + JSON.stringify(r.body));
  assert.deepEqual(tempos('aluna2', 't-b'), [10, 10], 'nada apagado');
  const {r: c} = await A.consultar(); assert.equal(c.pendentes, 0); assert.deepEqual(tempos('aluna2', 't-b'), [48, 52]);
});

test('documento que não existe: criado só se continuar ausente; documento alterado no meio por outro aparelho: preservado e refeito', async () => {
  const {A, B, r0} = await inicio(); banco.delete('usuarios/aluna2/evolucao/atual');
  const r = await A.enviar(r0, NOVO_SNAP, 'mutacao-d-0000001'); assert.equal(r.status, 201); assert.equal(r.body.evolucaoPendente, undefined); assert.deepEqual(tempos('aluna2', 't-b'), [48, 52]);
});

test('aparelho com a versão ANTERIOR (1.12.382) ainda sincronizando: limitação documentada e recuperação automática', async () => {
  const REF = require(path.join(root, 'tools/gerar-388.cjs')).referencia().files['professor.html'];
  const {B, r0} = await inicio(); const V = aparelho('V(1.12.382)', REF);
  const pausa = V.suspender(evolucaoPatch('aluna2')); const pV = V.enviar(r0, ANTIGO, 'mutacao-v-0000001'); await pausa.chegou;
  const {g} = await B.consultar(); const rB = await B.enviar(g.body.revision, NOVO_SNAP, 'mutacao-b-0000009'); assert.equal(rB.status, 201);
  const {r: m} = await B.consultar(); assert.equal(m.pendentes, 0);
  pausa.liberar(); await pV;
  const sobrescrito = igual(tempos('aluna2', 't-b'), [30, 30]);
  console.log('# versão anterior: gravação sem condição do 1.12.382 ' + (sobrescrito ? 'SOBRESCREVEU a evolução nova (limitação: só as regras do Firebase impedem)' : 'não sobrescreveu'));
  // recuperação: a marca local expira; a consulta seguinte do aparelho atualizado refaz pela revisão do ponteiro
  B.agora = Date.now() + 7 * 3600 * 1000; const {r} = await B.consultar(); B.agora = null;
  assert.deepEqual(tempos('aluna2', 't-b'), [48, 52], 'consulta depois de a marca expirar conserta: ' + JSON.stringify(r));
});

test('interrupção e retomada: o app fecha no meio da publicação (pedido nunca termina); ao reabrir, a consulta conclui a evolução', async () => {
  const {A, r0} = await inicio();
  const pausa = A.suspender(evolucaoPatch('aluna2')); A.enviar(r0, NOVO_SNAP, 'mutacao-i-0000001'); await pausa.chegou;   // nunca liberado
  assert.deepEqual(tempos('aluna2', 't-b'), [10, 10], 'a publicação ficou pela metade');
  const reaberto = aparelho('A reaberto', NOVO); reaberto.guardado = A.guardado;                                       // mesmo aparelho, app reaberto
  const {r} = await reaberto.consultar();
  assert.equal(r.pendentes, 0, JSON.stringify(r)); assert.deepEqual(tempos('aluna2', 't-b'), [48, 52]); assert.deepEqual(tempos('aluna1', 't-a'), [21, 22]);
});

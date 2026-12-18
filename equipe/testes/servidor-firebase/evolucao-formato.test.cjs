'use strict';
// Evolução publicada pelo professor (PR #331, origem dos tempos realizados): marca measured nos registros com séries feitas, publicação
// compactada (T7), republicação idempotente ao consultar a agenda, gravação condicional, falhas e concorrência (testes 8 e 9: auditoria
// independente de 18/12; ponteiro relido para cada documento). Roda os blocos REAIS do pacote (ap-exclusao-aluno + ap-servidor-firebase do
// professor.html) com um Firestore falso em memória (mesma técnica de ponte.test.cjs). Dados FICTÍCIOS; sem rede.
// Uso: PACOTE=<arquivo.agenda.json> node --test equipe/testes/servidor-firebase/evolucao-formato.test.cjs
const {test} = require('node:test'); const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const lib = require(path.join(root, 'equipe/canonico/lib.cjs'));
const pacoteArq = process.env.PACOTE || path.join(root, 'AgendaPersonal-1.12.388-Atualizacao-Consolidada-Para-Revisar.agenda.json');
const html = JSON.parse(fs.readFileSync(pacoteArq, 'utf8')).files['professor.html'];
const bloco = n => { const b = lib.blocos(html).get(n); assert.ok(b && b.inicio !== undefined, 'bloco ' + n); return html.slice(b.inicio, b.fim); };
const TEACHER = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', ORIGEM = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';
const BASE = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const banco = new Map(); let relogio = 0, falharEvolucao = false, gravacoesEvolucao = 0, antesDaGravacao = null, antesDaLeitura = null, antesDaLeituraDe = null, interromper = null, pedidoN = 0;
const docJson = (p, d) => ({name: 'projects/x/databases/(default)/documents/' + p, fields: d.fields, updateTime: d.updateTime});
async function falso(url, init = {}) {
  if (!url.startsWith(BASE)) return new Response('{"antigo":true}', {status: 200});
  if (interromper && ++pedidoN === interromper.em) { const f = interromper.f; interromper = null; await f(); }
  const u = new URL(url), p = decodeURIComponent(u.pathname.split('/documents/')[1]), m = (init.method || 'GET').toUpperCase();
  if (falharEvolucao && m !== 'GET' && p.includes('/evolucao/atual')) return new Response('{"error":{"status":"UNAVAILABLE"}}', {status: 503});
  const segs = p.split('/'), colecao = segs.length % 2 === 1;
  if (m === 'GET' && !colecao && p.includes('/evolucao/atual') && antesDaLeitura) { const f = antesDaLeitura; antesDaLeitura = null; await f(p); }
  if (m === 'GET' && !colecao && antesDaLeituraDe && p === antesDaLeituraDe.p) { const f = antesDaLeituraDe.f; antesDaLeituraDe = null; await f(p); }
  if (m === 'GET' && !colecao) { const d = banco.get(p); return d ? new Response(JSON.stringify(docJson(p, d)), {status: 200}) : new Response('{}', {status: 404}); }
  if (m === 'GET' && colecao) { const f = [...banco.keys()].filter(k => k.startsWith(p + '/') && k.split('/').length === segs.length + 1).sort(); return new Response(JSON.stringify({documents: f.map(k => docJson(k, banco.get(k)))}), {status: 200}); }
  if (m === 'PATCH') { const ex = u.searchParams.get('currentDocument.exists'), ut = u.searchParams.get('currentDocument.updateTime'), atual = banco.get(p);
    if (p.includes('/evolucao/atual') && antesDaGravacao) { const f = antesDaGravacao; antesDaGravacao = null; f(p); }
    const agora = banco.get(p);
    if (ex === 'false' && agora || ut && (!agora || agora.updateTime !== ut)) return new Response(JSON.stringify({error: {status: 'FAILED_PRECONDITION'}}), {status: 400});
    if (p.includes('/evolucao/atual')) gravacoesEvolucao++;
    banco.set(p, {fields: JSON.parse(init.body).fields, updateTime: 't' + (++relogio)}); return new Response(JSON.stringify(docJson(p, banco.get(p))), {status: 200}); }
  if (m === 'DELETE') { banco.delete(p); return new Response('{}', {status: 200}); }
  return new Response('{}', {status: 400});
}
const guardado = new Map();
const window = {fetch: falso, location: {origin: 'https://agenda-personal-bdb58.web.app'}, localStorage: {getItem: k => guardado.has(k) ? guardado.get(k) : null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: k => guardado.delete(k)}};
new Function('window', 'globalThis', bloco('ap-exclusao-aluno'))(window, window);
new Function('window', 'globalThis', bloco('ap-servidor-firebase'))(window, window);
const token = uid => 'x.' + Buffer.from(JSON.stringify({user_id: uid, sub: uid})).toString('base64url') + '.assinatura-fake-0123456789';
const chamar = async (uid, rota, body, metodo = 'POST') => { const r = await window.fetch(ORIGEM + rota, {method: metodo, headers: {Authorization: 'Bearer ' + token(uid), 'Content-Type': 'application/json'}, ...(body === undefined ? {} : {body: JSON.stringify(body)})}); return {status: r.status, body: await r.json()}; };
const s = v => ({stringValue: v}), b = v => ({booleanValue: v});
for (const uid of ['aluna1', 'aluna2']) banco.set('usuarios/' + uid, {fields: {perfil: s('aluno'), professorId: s(TEACHER), ativo: b(true)}, updateTime: 't0'});
const evo = uid => { const d = banco.get('usuarios/' + uid + '/evolucao/atual'); return d ? {revision: d.fields.revision.stringValue, json: JSON.parse(d.fields.json.stringValue), updateTime: d.updateTime} : null; };
const consultar = async () => { const g = await chamar(TEACHER, '/api/teacher-agenda?format=2', undefined, 'GET'); assert.equal(g.status, 200); return {g, r: await window.__apEvolucaoFormato}; };
// Treinos fictícios do professor: prancha com séries feitas (22, 25, 28 s), prancha antiga só com a prescrição "30" em segundos,
// e agachamento convencional (12 × 3).
const seg = (n, r) => ({round: r, unit: 'seconds', seconds: n, reps: n, done: true, load: ''});
const execs = [
  {id: 't-feito', studentId: 'st1', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-12-01', totalExercises: 2, exercises: [
    {exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: [seg(22, 1), seg(25, 2), seg(28, 3)]},
    {exerciseId: 'g1', name: 'Agachamento', prescribed: {sets: '3', reps: '12', load: '10'}, performedSets: [1, 2, 3].map(r => ({round: r, reps: 12, load: '10', done: true}))}]},
  {id: 't-antigo', studentId: 'st1', planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: '2026-11-20', totalExercises: 1, exercises: [
    {exerciseId: 'k1', name: 'Prancha', sets: '3', reps: '30', unit: 'seconds'}]},
  {id: 't-b', studentId: 'st2', planId: 'p2', dayId: 'd1', dayName: 'Treino B', date: '2026-12-02', totalExercises: 1, exercises: [
    {exerciseId: 'k1', name: 'Prancha', prescribed: {sets: '2', reps: '30 s'}, unit: 'seconds', performedSets: [seg(30, 1), seg(30, 2)]}]}];
const snap = {agenda: {students: [{id: 'st1', firebaseUid: 'aluna1'}, {id: 'st2', firebaseUid: 'aluna2'}], workoutExecutions: execs}, assessments: {clients: []}};
const prancha = (j, id) => j.find(w => w.teacherRecordId === id)?.exerciseRecords.find(e => e.exerciseId === 'k1');
let rev1;

test('POST publica no formato novo: séries feitas com a marca measured; prescrição antiga sem; registro só convencional sem campo novo', async () => {
  const r = await chamar(TEACHER, '/api/teacher-agenda', {version: 2, baseRevision: null, mutationId: 'mutacao-evo-000001', snapshot: snap});
  assert.equal(r.status, 201); assert.equal(r.body.evolucaoPendente, undefined); rev1 = r.body.revision;
  const j = evo('aluna1').json;
  assert.equal(prancha(j, 't-feito').measured, true); assert.deepEqual(prancha(j, 't-feito').targets, ['22', '25', '28']);
  assert.equal(prancha(j, 't-antigo').measured, undefined, 'prescrição antiga não pode ganhar a marca de feito');
  assert.deepEqual(prancha(j, 't-antigo').targets, ['30', '30', '30']);
  assert.equal(j.find(w => w.teacherRecordId === 't-feito').exerciseRecords.find(e => e.exerciseId === 'g1').measured, undefined, 'convencional não cresce');
  assert.ok(j.every(window.APTeacherEvolutionModel.valid));
  // T7: publicado compactado (sem rounds 1,2,3…, muscles vazio e bodyWeight null); targets, units, loads e done intactos
  const k = prancha(j, 't-feito'), w0 = j.find(w => w.teacherRecordId === 't-feito');
  assert.ok(!('rounds' in k) && !('muscles' in k) && !('bodyWeight' in w0), 'publicado compactado: ' + JSON.stringify(k));
  assert.deepEqual([k.units, k.loads, k.done, k.sets], [['seconds', 'seconds', 'seconds'], [null, null, null], [true, true, true], 3]);
  assert.equal(prancha(evo('aluna2').json, 't-b').measured, true, 'execução igual à meta continua valendo');
});
test('documento antigo (sem a marca) da revisão atual é refeito ao consultar, com gravação condicional; repetir não grava', async () => {
  // O POST do teste 1 já deixou a marca desta revisão neste aparelho (publicação completa). O documento antigo simulado abaixo é o
  // que outro aparelho (ou uma versão anterior) deixaria; este aparelho o confere quando a marca não vale: outro aparelho ou 6 h depois.
  assert.ok(String(guardado.get('agenda_evolucao_formato_' + TEACHER) || '').startsWith('2:' + rev1 + ':'), 'POST completo marca a revisão');
  guardado.clear();
  for (const uid of ['aluna1', 'aluna2']) { const d = banco.get('usuarios/' + uid + '/evolucao/atual'), j = JSON.parse(d.fields.json.stringValue);
    for (const w of j) for (const e of w.exerciseRecords) delete e.measured;                  // como o 1.12.382 publicava
    banco.set('usuarios/' + uid + '/evolucao/atual', {fields: {...d.fields, json: s(JSON.stringify(j))}, updateTime: 't' + (++relogio)}); }
  assert.equal(prancha(evo('aluna1').json, 't-feito').measured, undefined);
  gravacoesEvolucao = 0; const {r} = await consultar();
  assert.deepEqual(r, {regravados: 2, pendentes: 0}); assert.equal(gravacoesEvolucao, 2);
  assert.equal(prancha(evo('aluna1').json, 't-feito').measured, true); assert.equal(evo('aluna1').revision, rev1);
  assert.equal(prancha(evo('aluna1').json, 't-antigo').measured, undefined);
  gravacoesEvolucao = 0; const {r: r2} = await consultar(); assert.equal(r2.ja, true); assert.equal(gravacoesEvolucao, 0, 'marca da revisão: não refaz');
  guardado.clear(); const antes = JSON.stringify(evo('aluna1').json);
  const {r: r3} = await consultar(); assert.deepEqual(r3, {regravados: 0, pendentes: 0}); assert.equal(gravacoesEvolucao, 0, 'sem marca: recalcula, é igual, não grava');
  assert.equal(JSON.stringify(evo('aluna1').json), antes, 'repetir não muda nem duplica');
  assert.equal(evo('aluna1').json.length, 2);
});
test('outro aparelho grava no meio: a condição falha (nada é sobrescrito às cegas); relê documento e ponteiro e só então decide', async () => {
  // Ordem complementar de 18/12: com a condição falhando, a consulta relê. O que foi gravado no meio é de uma revisão que NÃO é a do
  // ponteiro (o ponteiro continua rev1): é atrasado, então é refeito na mesma consulta. Gravação de revisão mais nova (com o ponteiro
  // já trocado) é preservada: testes 4, 8 e 9.
  guardado.clear(); const d = banco.get('usuarios/aluna1/evolucao/atual'), j = JSON.parse(d.fields.json.stringValue);
  for (const w of j) for (const e of w.exerciseRecords) delete e.measured;
  banco.set('usuarios/aluna1/evolucao/atual', {fields: {...d.fields, json: s(JSON.stringify(j))}, updateTime: 't' + (++relogio)});
  const intruso = {fields: {...d.fields, json: s('[]'), revision: s('99999999-9999-4999-8999-999999999999')}};
  let gravouNoMeio = false; const antes = relogio;
  antesDaGravacao = p => { banco.set(p, {...intruso, updateTime: 't' + (++relogio)}); gravouNoMeio = true; };   // entre ler e gravar
  gravacoesEvolucao = 0; const {r} = await consultar();
  assert.ok(gravouNoMeio, 'a gravação concorrente aconteceu');
  assert.equal(r.pendentes, 0, JSON.stringify(r)); assert.equal(r.regravados, 1);
  assert.equal(gravacoesEvolucao, 1, 'só a refeita foi aceita (a 1ª tentativa desta consulta foi recusada pela condição; a do outro aparelho entra direto no banco falso)');
  assert.equal(evo('aluna1').revision, rev1); assert.equal(prancha(evo('aluna1').json, 't-feito').measured, true); assert.ok(relogio > antes);
});
test('documento de revisão MAIS NOVA (outro aparelho enviou no meio) não é tocado; documento que faltava é criado', async () => {
  guardado.clear(); let rev2 = null;
  // a consulta lê o ponteiro rev1; antes da 1ª leitura da evolução, outro aparelho envia rev2 (ponteiro e evolução novos)
  antesDaLeitura = async () => { const r = await chamar(TEACHER, '/api/teacher-agenda', {version: 2, baseRevision: rev1, mutationId: 'mutacao-evo-000002', snapshot: snap}); rev2 = r.body.revision; };
  gravacoesEvolucao = 0; const {g, r} = await consultar();
  assert.equal(g.body.revision, rev1); assert.ok(rev2 && rev2 !== rev1);
  assert.equal(evo('aluna1').revision, rev2); assert.equal(evo('aluna2').revision, rev2, 'nada da revisão antiga sobrescreveu a nova');
  assert.equal(r.pendentes, 2); assert.equal(r.regravados, 0);
  assert.notEqual(guardado.get('agenda_evolucao_formato_' + TEACHER), '2:' + rev1);
  rev1 = rev2;
  assert.ok(String(guardado.get('agenda_evolucao_formato_' + TEACHER) || '').startsWith('2:' + rev2 + ':'), 'o envio completo do meio marcou a revisão nova');
  banco.delete('usuarios/aluna2/evolucao/atual'); guardado.clear();   // apagado por outro aparelho: este confere quando a marca não vale
  const {r: r2} = await consultar(); assert.equal(r2.pendentes, 0); assert.equal(r2.regravados, 1);
  assert.ok(evo('aluna2'), 'documento que faltava foi criado'); assert.equal(evo('aluna2').revision, rev2); assert.equal(prancha(evo('aluna2').json, 't-b').measured, true);
});
test('falha temporária ao gravar a evolução não apaga nada, fica pendente e é refeita na próxima consulta', async () => {
  guardado.clear(); const antes = banco.get('usuarios/aluna1/evolucao/atual'), j = JSON.parse(antes.fields.json.stringValue);
  for (const w of j) for (const e of w.exerciseRecords) delete e.measured;
  banco.set('usuarios/aluna1/evolucao/atual', {fields: {...antes.fields, json: s(JSON.stringify(j))}, updateTime: 't' + (++relogio)});
  falharEvolucao = true; const {r} = await consultar(); falharEvolucao = false;
  assert.ok(r.pendentes >= 1); assert.equal(evo('aluna1').json.length, 2, 'nenhum registro perdido');
  const {r: r2} = await consultar(); assert.equal(r2.pendentes, 0); assert.equal(prancha(evo('aluna1').json, 't-feito').measured, true);
});
test('aluno lê a própria evolução (rota do aluno) no formato novo, válido, sem dados de outro aluno', async () => {
  const r = await chamar('aluna1', '/api/student-evolution', {cursor: null});
  assert.equal(r.status, 200); assert.equal(r.body.uid, 'aluna1'); assert.ok(r.body.workouts.every(window.APTeacherEvolutionModel.valid));
  assert.deepEqual(prancha(r.body.workouts, 't-feito').measured, true); assert.ok(!r.body.workouts.some(w => w.teacherRecordId === 't-b'));
});
test('valid recusa a marca incoerente (valor diferente de true, registro sem série por tempo)', () => {
  const w = JSON.parse(JSON.stringify(evo('aluna1').json.find(x => x.teacherRecordId === 't-feito'))), V = window.APTeacherEvolutionModel.valid;
  assert.equal(V(w), true);
  const k = w.exerciseRecords.find(e => e.exerciseId === 'k1'), g = w.exerciseRecords.find(e => e.exerciseId === 'g1');
  k.measured = 'sim'; assert.equal(V(w), false); k.measured = 1; assert.equal(V(w), false); k.measured = true;
  g.measured = true; assert.equal(V(w), false, 'marca num registro só de repetições');
});
test('auditoria independente (18/12): duas consultas e um envio no meio, com dois alunos; a revisão antiga não pode sobrescrever a evolução mais nova do 2º aluno', async () => {
  // Defeito do commit 32fcf89: o ponteiro era lido uma vez e guardado para todos os alunos. A aluna1 tinha documento de outra revisão
  // (ponteiro lido = revisão da consulta); o envio no meio grava o ponteiro novo e depois a evolução nova; a aluna2, já na revisão nova,
  // era comparada com o ponteiro guardado (antigo), tratada como "atrasada" e sobrescrita (updateTime batia), com 0 pendências.
  guardado.clear();
  const d1 = banco.get('usuarios/aluna1/evolucao/atual');
  banco.set('usuarios/aluna1/evolucao/atual', {fields: {...d1.fields, revision: s('00000000-0000-4000-8000-000000000000')}, updateTime: 't' + (++relogio)});
  const snap2 = JSON.parse(JSON.stringify(snap)); const b2 = snap2.agenda.workoutExecutions.find(w => w.id === 't-b');
  b2.exercises[0].performedSets = [seg(48, 1), seg(52, 2)];
  let revNova = null;
  antesDaLeituraDe = {p: 'usuarios/aluna2/evolucao/atual', f: async () => { const r = await chamar(TEACHER, '/api/teacher-agenda', {version: 2, baseRevision: rev1, mutationId: 'mutacao-evo-000003', snapshot: snap2}); assert.equal(r.status, 201); revNova = r.body.revision; }};
  const {g, r} = await consultar();
  assert.equal(g.body.revision, rev1); assert.ok(revNova && revNova !== rev1, 'o envio do meio aconteceu');
  assert.equal(evo('aluna2').revision, revNova, 'a evolução da aluna2 continua na revisão nova');
  assert.deepEqual(prancha(evo('aluna2').json, 't-b').targets, ['48', '52'], 'o aluno recebe 48 e 52 s, não 30 e 30');
  assert.equal(evo('aluna1').revision, revNova, 'a aluna1 também fica na revisão nova');
  assert.ok(r.pendentes >= 1, 'a consulta antiga reconhece que não terminou: ' + JSON.stringify(r));
  assert.notEqual(guardado.get('agenda_evolucao_formato_' + TEACHER), '2:' + rev1, 'sem marca da revisão antiga');
  rev1 = revNova;
  const {r: r2} = await consultar(); assert.equal(r2.pendentes, 0); assert.deepEqual(prancha(evo('aluna2').json, 't-b').targets, ['48', '52']);
});
test('todas as intercalações: um envio do professor antes de CADA pedido ao Firebase da consulta; nunca fica revisão antiga nem tempo antigo', async () => {
  // Para cada posição k (1º, 2º, … pedido da consulta: ponteiro, partes, leitura e gravação de cada aluno), outro aparelho envia uma
  // agenda nova logo antes do pedido k. Depois da consulta, os dois alunos têm de estar na revisão do ponteiro e com os tempos do
  // envio novo; se a consulta não terminou, tem de dizer que ficou pendente (sem marca). A seguinte não pode deixar pendência.
  const pedidosDaConsulta = async () => { pedidoN = 0; interromper = {em: Infinity, f: async () => {}}; await consultar(); const n = pedidoN; interromper = null; return n; };
  const envelhecer = () => { guardado.clear(); for (const [uid, rev] of [['aluna1', '00000000-0000-4000-8000-000000000000'], ['aluna2', null]]) {
    const d = banco.get('usuarios/' + uid + '/evolucao/atual'), j = JSON.parse(d.fields.json.stringValue); for (const w of j) for (const e of w.exerciseRecords) delete e.measured;
    banco.set('usuarios/' + uid + '/evolucao/atual', {fields: {...d.fields, json: s(JSON.stringify(j)), ...(rev ? {revision: s(rev)} : {})}, updateTime: 't' + (++relogio)}); } };
  envelhecer(); const total = await pedidosDaConsulta(); assert.ok(total >= 6, 'pedidos numa consulta: ' + total);
  let casos = 0;
  for (let k = 1; k <= total + 1; k++) {
    envelhecer(); const tempos = [40 + k, 50 + k], snapK = JSON.parse(JSON.stringify(snap));
    snapK.agenda.workoutExecutions.find(w => w.id === 't-b').exercises[0].performedSets = [seg(tempos[0], 1), seg(tempos[1], 2)];
    let revNova = null; pedidoN = 0;
    interromper = {em: k, f: async () => { const r = await chamar(TEACHER, '/api/teacher-agenda', {version: 2, baseRevision: rev1, mutationId: 'mutacao-int-' + String(k).padStart(6, '0'), snapshot: snapK}); assert.equal(r.status, 201, 'envio no pedido ' + k); revNova = r.body.revision; }};
    const {g, r} = await consultar(); interromper = null;
    if (!revNova) { assert.equal(k, total + 1); assert.equal(r.pendentes, 0); continue; }   // depois do último pedido: consulta normal
    const ponteiro = banco.get('professor/' + TEACHER + '/agenda/atual').fields.revision.stringValue; assert.equal(ponteiro, revNova);
    for (const uid of ['aluna1', 'aluna2']) assert.equal(evo(uid).revision, revNova, 'pedido ' + k + ': ' + uid + ' ficou na revisão antiga');
    assert.deepEqual(prancha(evo('aluna2').json, 't-b').targets, tempos.map(String), 'pedido ' + k + ': tempos antigos voltaram');
    if (g.body.revision !== revNova) {   // a consulta respondeu com a revisão antiga: não pode se dar por concluída
      assert.ok(r.pendentes >= 1, 'pedido ' + k + ': consulta da revisão antiga sem pendência: ' + JSON.stringify(r));
      assert.notEqual(guardado.get('agenda_evolucao_formato_' + TEACHER), '2:' + g.body.revision, 'pedido ' + k + ': marca da revisão antiga');
    } else assert.equal(r.pendentes, 0, 'pedido ' + k + ': consulta já na revisão nova');
    rev1 = revNova; snap.agenda.workoutExecutions = snapK.agenda.workoutExecutions;
    const {r: r2} = await consultar(); assert.equal(r2.pendentes, 0, 'pedido ' + k + ': a consulta seguinte termina');
    assert.deepEqual(prancha(evo('aluna2').json, 't-b').targets, tempos.map(String)); casos++;
  }
  assert.equal(casos, total, 'intercalações conferidas: ' + casos + ' de ' + total); console.log('# intercalações conferidas: ' + casos);
});

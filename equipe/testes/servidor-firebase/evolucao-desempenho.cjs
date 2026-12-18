'use strict';
// Desempenho da publicação da evolução (PR #331, ordem complementar de 18/12, item 7). Mede, com os blocos REAIS do professor.html
// (ap-exclusao-aluno + ap-servidor-firebase) e um Firestore falso em memória, o envio da agenda (POST) e a consulta (GET, com a
// republicação T6) para 10, 30, 100 e 150 alunos, no pacote anterior e no candidato: pedidos por tipo, leituras e gravações extras
// por aluno e tempo. O tempo é SIMULADO: cada pedido ao Firestore espera LATENCIA ms (padrão 0 e 120; 120 ms ≈ ida e volta de
// 4G razoável). Não é medição de rede real. Reprova se o envio com 150 alunos passar de 30 s (o app desiste do envio aos 45 s)
// na latência simulada, ou se a consulta com a marca válida fizer qualquer leitura da evolução.
// Uso: node equipe/testes/servidor-firebase/evolucao-desempenho.cjs [candidato.agenda.json] [--antes anterior.agenda.json] [--latencias 0,120]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const lib = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const candArq = args.find(a => a.endsWith('.agenda.json') && args[args.indexOf(a) - 1] !== '--antes') || path.join(root, 'AgendaPersonal-1.12.388-Atualizacao-Consolidada-Para-Revisar.agenda.json');
const antesArq = opt('--antes', null);
const LAT = opt('--latencias', '0,120').split(',').map(Number), ALUNOS = [10, 30, 100, 150], SESSOES = 10;   // 150 alunos × 10 sessões fica abaixo do limite do app (150.000 registros na agenda)
const TEACHER = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', ORIGEM = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';
const BASE = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const s = v => ({stringValue: v}), b = v => ({booleanValue: v});
const bloco = (html, n) => { const x = lib.blocos(html).get(n); return html.slice(x.inicio, x.fim); };

function ambiente(html, latencia) {
  const banco = new Map(); let relogio = 0; const cont = {}, guardado = new Map();
  const tipo = (m, p) => m + ' ' + (p.includes('/evolucao/atual') ? 'evolucao' : p.endsWith('/agenda/atual') ? 'ponteiro' : p.startsWith('usuarios/') ? 'usuario' : 'agenda');
  async function falso(url, init = {}) {
    if (!url.startsWith(BASE)) return new Response('{}', {status: 200});
    const u = new URL(url), p = decodeURIComponent(u.pathname.split('/documents/')[1]), m = (init.method || 'GET').toUpperCase();
    cont[tipo(m, p)] = (cont[tipo(m, p)] || 0) + 1; if (latencia) await new Promise(r => setTimeout(r, latencia));
    const segs = p.split('/'), colecao = segs.length % 2 === 1;
    if (m === 'GET' && !colecao) { const d = banco.get(p); return d ? new Response(JSON.stringify({name: p, fields: d.fields, updateTime: d.updateTime}), {status: 200}) : new Response('{}', {status: 404}); }
    if (m === 'GET' && colecao) { const f = [...banco.keys()].filter(k => k.startsWith(p + '/') && k.split('/').length === segs.length + 1); return new Response(JSON.stringify({documents: f.map(k => ({name: k, fields: banco.get(k).fields, updateTime: banco.get(k).updateTime}))}), {status: 200}); }
    if (m === 'PATCH') { const ex = u.searchParams.get('currentDocument.exists'), ut = u.searchParams.get('currentDocument.updateTime'), agora = banco.get(p);
      if (ex === 'false' && agora || ut && (!agora || agora.updateTime !== ut)) return new Response(JSON.stringify({error: {status: 'FAILED_PRECONDITION'}}), {status: 400});
      banco.set(p, {fields: JSON.parse(init.body).fields, updateTime: 't' + (++relogio)}); return new Response('{}', {status: 200}); }
    if (m === 'DELETE') { banco.delete(p); return new Response('{}', {status: 200}); }
    return new Response('{}', {status: 400});
  }
  const w = {fetch: falso, location: {origin: 'https://agenda-personal-bdb58.web.app'}, localStorage: {getItem: k => guardado.has(k) ? guardado.get(k) : null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: k => guardado.delete(k)}};
  for (const n of ['ap-exclusao-aluno', 'ap-servidor-firebase']) new Function('window', 'globalThis', bloco(html, n))(w, w);
  const tk = 'x.' + Buffer.from(JSON.stringify({user_id: TEACHER, sub: TEACHER})).toString('base64url') + '.assinatura-fake-0123456789';
  const chamar = async (metodo, body) => { const r = await w.fetch(ORIGEM + '/api/teacher-agenda' + (metodo === 'GET' ? '?format=2' : ''), {method: metodo, headers: {Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json'}, ...(body ? {body: JSON.stringify(body)} : {})}); return {status: r.status, body: await r.json()}; };
  return {banco, cont, w, chamar, zerar: () => { for (const k of Object.keys(cont)) delete cont[k]; }};
}
const seg = (n, r) => ({round: r, unit: 'seconds', seconds: n, reps: n, done: true, load: ''});
function agenda(n, variante) {
  const students = [], workoutExecutions = [];
  for (let a = 0; a < n; a++) { students.push({id: 'st' + a, firebaseUid: 'aluno' + a});
    for (let k = 0; k < SESSOES; k++) workoutExecutions.push({id: 'tr-' + a + '-' + k, studentId: 'st' + a, planId: 'p1', dayId: 'd1', dayName: 'Treino A', date: new Date(Date.UTC(2026, 0, 1) + k * 86400000).toISOString().slice(0, 10), totalExercises: 3, exercises: [
      {exerciseId: 'e1', name: 'Agachamento', prescribed: {sets: '3', reps: '12', load: '20'}, performedSets: [1, 2, 3].map(r => ({round: r, reps: 12, load: String(20 + variante), done: true}))},
      {exerciseId: 'e2', name: 'Supino', prescribed: {sets: '3', reps: '10', load: '30'}, performedSets: [1, 2, 3].map(r => ({round: r, reps: 10, load: '30', done: true}))},
      {exerciseId: 'e3', name: 'Prancha', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: [seg(28 + variante, 1), seg(30, 2), seg(25, 3)]}]}); }
  return {agenda: {students, workoutExecutions}, assessments: {clients: []}};
}
async function medir(html, n, latencia) {
  const E = ambiente(html, latencia);
  for (let a = 0; a < n; a++) E.banco.set('usuarios/aluno' + a, {fields: {perfil: s('aluno'), professorId: s(TEACHER), ativo: b(true)}, updateTime: 't0'});
  const r1 = await E.chamar('POST', {version: 2, baseRevision: null, mutationId: 'mutacao-perf-00001', snapshot: agenda(n, 0)});
  E.zerar(); let t = Date.now();
  const r2 = await E.chamar('POST', {version: 2, baseRevision: r1.body.revision, mutationId: 'mutacao-perf-00002', snapshot: agenda(n, 1)});
  const post = {ms: Date.now() - t, status: r2.status, pend: r2.body.evolucaoPendente || 0, ...E.cont};
  E.zerar(); t = Date.now(); await E.chamar('GET'); const t6 = await E.w.__apEvolucaoFormato; const get1 = {ms: Date.now() - t, t6, ...E.cont};
  E.zerar(); t = Date.now(); await E.chamar('GET'); await E.w.__apEvolucaoFormato; const get2 = {ms: Date.now() - t, ...E.cont};
  return {post, get1, get2};
}
(async () => {
  const cand = JSON.parse(fs.readFileSync(candArq, 'utf8')).files['professor.html'];
  const antes = antesArq ? JSON.parse(fs.readFileSync(antesArq, 'utf8')).files['professor.html'] : null;
  let falhas = 0; const fmt = x => 'leituras evolução ' + (x['GET evolucao'] || 0) + ', ponteiro ' + (x['GET ponteiro'] || 0) + ', gravações evolução ' + (x['PATCH evolucao'] || 0);
  console.log('Tempos SIMULADOS (Firestore falso em memória; latência fixa por pedido). ' + SESSOES + ' sessões por aluno.');
  for (const L of LAT) for (const n of ALUNOS) {
    const d = await medir(cand, n, L), a = antes ? await medir(antes, n, L) : null;
    const extra = a ? ' | extra por aluno no envio: leituras ' + (((d.post['GET evolucao'] || 0) + (d.post['GET ponteiro'] || 0) - (a.post['GET evolucao'] || 0) - (a.post['GET ponteiro'] || 0)) / n).toFixed(2) + ', gravações ' + (((d.post['PATCH evolucao'] || 0) - (a.post['PATCH evolucao'] || 0)) / n).toFixed(2) : '';
    console.log('latência ' + L + ' ms, ' + String(n).padStart(3) + ' alunos | ENVIO ' + (a ? 'antes ' + a.post.ms + ' ms → ' : '') + 'depois ' + d.post.ms + ' ms (' + fmt(d.post) + (a ? '; antes ' + fmt(a.post) : '') + ', pendências ' + d.post.pend + ')' + extra);
    console.log('                          | 1ª CONSULTA depois ' + d.get1.ms + ' ms + republicação (' + fmt(d.get1) + ', resultado ' + JSON.stringify(d.get1.t6) + ') | consulta seguinte (marca válida): ' + fmt(d.get2));
    if (d.post.status !== 201 || d.post.pend) { falhas++; console.log('FALHOU envio sem sucesso integral: ' + d.post.status); }
    if (L && n === 150 && d.post.ms > 30000) { falhas++; console.log('FALHOU envio com 150 alunos acima de 30 s (o app desiste aos 45 s)'); }
    if ((d.get2['GET evolucao'] || 0) || (d.get2['PATCH evolucao'] || 0)) { falhas++; console.log('FALHOU consulta com a marca válida releu ou regravou a evolução'); }
  }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

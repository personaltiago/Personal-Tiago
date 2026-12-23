'use strict';
// Sincronização leve (1.12.410): núcleo (ap-teacher-sync-core) e ponte (ap-servidor-firebase) REAIS do pacote, em dois aparelhos do
// professor (o primeiro com duas janelas) que dividem a mesma conta (Firestore falso em memória). Roteiros sorteados com semente fixa:
// editar, apagar, sincronizar, conflitar e escolher, excluir aluno, mudar avaliação, fechar e reabrir, ficar sem internet, treino em
// andamento, outra janela gravando direto, alteração feita no meio da sincronização. Cada roteiro roda na versão anterior (1.12.409 com
// as três correções do pacote: ver ANTIGO_FILTRO em comum.cjs) e na nova: a cada passo a conta, a evolução publicada para os alunos, os
// dados dos aparelhos, a cópia da última sincronização, os avisos e os conflitos têm de ser IGUAIS. Isto prova que o resto não mudou; um
// defeito que as duas versões têm não aparece aqui: quem confere registro por registro, sem comparar versões, é nada-se-perde.test.cjs.
// Dados FICTÍCIOS, sem rede e sem navegador (o DOM é o mínimo que o núcleo usa).
// Uso: PACOTE=<arquivo.agenda.json> [ROTEIROS=n] [SEMENTE=n] node --test equipe/testes/sincronizacao-leve/aparelhos.test.cjs
const {test} = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const {T, ANTIGO, ANTIGO_FILTRO, NOVO, bloco, comBloco} = require('./comum.cjs');
const {conta, aparelho, vazio, sorteio, clone, s, DB_KEY} = require('./aparelho.cjs');
// A 1.12.411 muda quatro comportamentos de propósito (testes em equipe/testes/sincronizacao-sem-travar): envia com treino ou edição aberta
// mesmo havendo algo para receber; guarda a base antes de receber; reconhece o próprio envio que ficou sem resposta; e repete em seguida
// quando algo é salvo bem na hora de receber. Aqui os quatro ficam desligados: o que se prova é que TODO o resto continua igual, passo a
// passo, ao da versão anterior.
const DE_PROPOSITO = [['if(!z&&!j()&&e.same(u,l.snapshot))return void S(', 'if(!z&&!j())return void S('], ['else{await apGuardarBase(bs);if(!j())return void S(', 'else{if(!j())return void S('], ['if(!e.same(apFoto(await apLer()),h))return g=!0,void S(q);await D(u,y,n)', 'await D(u,y,n)'],
  ['if(en&&l.available){await apRetomar(l,en);x=await apLer()}', ''], ['catch(e){fa&&(apFalta=!0),g=/^A agenda mudou durante a leitura/.test(e.message),r()&&', 'catch(e){g=!1,r()&&']];
const IGUAL = !bloco(NOVO, 'ap-teacher-sync-core').includes('apRetomar(') ? NOVO : comBloco(NOVO, 'ap-teacher-sync-core', x => DE_PROPOSITO.reduce((y, [de, para]) => { assert.equal(y.split(de).length, 2, 'trecho esperado uma única vez: ' + de); return y.replace(de, () => para); }, x));

// ---------- Roteiros sorteados ----------
// Pontos da sincronização em que o professor pode mexer na agenda: consulta, gravação do ponteiro, publicação da evolução.
const PONTOS = [['GET', '/agenda/atual'], ['PATCH', '/agenda/atual'], ['PATCH', '/evolucao/atual']];
function roteiro(semente) {
  const r = sorteio(semente), P = []; let k = 0;
  for (let i = 0; i < 26; i++) { const a = r.um([0, 0, 1, 1, 2]), q = r();
    const edicao = () => { const q = r(); return q < .5 ? {t: 'novo', a, lista: r.um(['payments', 'lessons', 'workoutExecutions']), id: 'n' + (++k), v: r.n(5)} : q < .85 ? {t: 'muda', a, lista: r.um(['students', 'payments']), i: r.n(4), v: r.n(3)} : {t: 'apaga', a, lista: r.um(['payments', 'lessons', 'workoutPlans']), i: r.n(4)}; };
    if (q < .28) P.push({t: 'sync', a}); else if (q < .34) P.push({t: 'sync', a}, {t: 'sync', a}, {t: 'sync', a}); else if (q < .60) P.push(edicao());
    else if (q < .68) P.push(edicao(), {t: 'durante', a, ponto: r.um(PONTOS), edicao: edicao()}, {t: 'sync', a}); else if (q < .72) P.push({t: 'ficha', a, i: r.n(3), v: r.n(4)}); else if (q < .77) P.push({t: 'aval', a, v: r.n(4)});
    else if (q < .82) P.push({t: 'reabre', a}); else if (q < .86) P.push({t: 'rede', a}); else if (q < .90) P.push({t: 'treino', a}); else if (q < .91) P.push({t: 'exclui', i: 1 + r.n(3)}); else if (q < .92) P.push({t: 'apagaAluno', a, i: 1 + r.n(3)}); else if (q < .94) P.push({t: 'direto', a, v: r.n(4)});
    else if (q < .955) P.push({t: 'evolucao', a}); else if (q < .97) P.push({t: 'volta', a}); else P.push({t: 'escolhe', a, modo: r.um(['local', 'remote'])});
    if (r() < .08) P.push({t: 'escolhe', a, modo: r.um(['local', 'remote'])}); }
  return [...P, {t: 'fim'}];
}
const inicial = () => ({...vazio(), students: [1, 2, 3, 4].map(i => ({id: 's' + i, name: 'Aluno ' + i, firebaseUid: 'conta' + i})), payments: [1, 2, 3].map(i => ({id: 'g' + i, studentId: 's' + i, amount: '150,00', ...(i < 3 ? {paidAt: '2026-12-0' + i} : {})})), workoutPlans: [1, 2, 3].map(i => ({id: 'p' + i, studentId: 's' + i, name: 'Ficha', days: [{id: 'd1', exercises: [{id: 'e1', load: '20'}]}]}))});
function editar(x, p) {
  if (p.t === 'novo') { (x.state[p.lista] ||= []).unshift({id: p.id, studentId: 's' + (1 + p.v % 4), planId: 'p1', amount: '' + p.v, date: '2026-12-0' + (p.v + 1), ...(p.v % 2 ? {paidAt: '2026-12-09'} : {})}); return x.save(); }
  const y = x.state[p.lista][p.i]; if (!y) return; if (p.t === 'apaga') x.state[p.lista].splice(p.i, 1); else y[p.lista === 'students' ? 'name' : 'amount'] = 'v' + p.v; x.save();
}
// O que a tela "Excluir aluno" faz: marcador na conta, depois tira deste aparelho (agenda e avaliações) com a data da exclusão.
function apagarAluno(c, x, id, uid) {
  c.excluir(id, uid); const r = x.w.APStudentDeletion.planLocal({state: x.state, assessments: x.aval(), studentId: id, firebaseUid: uid, now: '2026-12-22T10:00:00.000Z', force: true});
  for (const k of Object.keys(x.state)) delete x.state[k]; Object.assign(x.state, r.state); x.save(); x.porAval(r.assessments);
}
async function rodar(pacotes, passos, android) {
  const c = conta(), A = pacotes.map(p => aparelho(c, p)), rastro = []; A.push(aparelho(c, pacotes[0], A[0])); for (const x of A) x.android = android;
  A[0].guardado.set(DB_KEY, JSON.stringify(inicial())); A.forEach(x => x.abrir());
  const st = M => M.w.APTeacherSyncModel.stable, foto = () => { const f = st(A[0]); return crypto.createHash('sha256').update(f([c.agenda(), c.evolucao(), ...A.map(x => [x.agenda(), x.state, x.aval(), x.base()?.snapshot, x.texto(), x.aviso.dataset.kind || '', x.conflitos()])])).digest('hex'); };
  await A[0].sync(); await A[1].sync(); c.baixou = 0; rastro.push(foto());
  for (const p of passos) { const x = A[p.a];
    if (p.t === 'sync') await x.sync(); else if (['novo', 'muda', 'apaga'].includes(p.t)) editar(x, p); else if (p.t === 'durante') { x.durante = {metodo: p.ponto[0], fim: p.ponto[1], f: () => editar(x, p.edicao)}; await x.sync(); x.durante = null; }
    else if (p.t === 'ficha') { const y = x.state.workoutPlans[p.i]; if (y) { y.days[0].exercises[0].load = '' + p.v; x.save(); } } else if (p.t === 'aval') x.porAval({clients: [{id: 'c1', agendaStudentId: 's1', assessments: [{id: 'av' + p.v, data: {weight: 70 + p.v}}]}]});
    else if (p.t === 'reabre') x.abrir(); else if (p.t === 'rede') x.rede = !x.rede; else if (p.t === 'treino') { const on = Object.values(x.state.workoutDrafts).some(d => d.active); x.state.workoutDrafts = on ? {} : {'p1|d1': {active: true, n: 1}}; x.state.workoutRest = on ? null : {endAt: 1}; x.save(); }
    else if (p.t === 'exclui') c.excluir('s' + p.i, 'conta' + p.i); else if (p.t === 'apagaAluno') apagarAluno(c, x, 's' + p.i, 'conta' + p.i); else if (p.t === 'direto') { const g = x.agenda(); g.nota = 'direto' + p.v; x.guardado.set(DB_KEY, JSON.stringify(g)); } // outra janela gravou direto no armazenamento
    else if (p.t === 'evolucao') { const k = 'usuarios/conta1/evolucao/atual', d = c.banco.get(k); if (d) c.por(k, {...d.fields, json: s('[]'), bloqueio: s('inativo')}); for (const y of A) y.guardado.delete('agenda_evolucao_formato_' + T); } // aparelho com versão antiga estragou a evolução e a conferência venceu
    else if (p.t === 'volta') { const b = x.base(); if (b) { for (const k of Object.keys(x.state)) delete x.state[k]; Object.assign(x.state, vazio(), clone(b.snapshot.agenda)); x.save(); } } // desfez as próprias mudanças
    else if (p.t === 'escolhe') await x.escolher(p.modo);
    else if (p.t === 'fim') { for (const y of A) { y.rede = true; y.state.workoutDrafts = {}; y.state.workoutRest = null; y.save(); } for (let i = 0; i < 3; i++) for (const y of A) await y.sync(); }
    rastro.push(p.t + ' ' + foto()); }
  return {rastro, baixou: c.baixou, enviou: c.enviou, pedidos: c.pedidos, conflitos: A.some(x => x.conflitos()), iguais: JSON.stringify(c.agenda()) !== 'null'};
}
const N = Number(process.env.ROTEIROS) || 120, S0 = Number(process.env.SEMENTE) || 1000;
const ANTES = new Map(); // a versão anterior roda uma vez por roteiro
async function comparar(novos, i) {
  const passos = roteiro(S0 + i), android = i % 2 === 0; if (!ANTES.has(i)) ANTES.set(i, await rodar([ANTIGO_FILTRO, ANTIGO_FILTRO], passos, android));
  const a = ANTES.get(i), n = await rodar(novos, passos, android), k = a.rastro.findIndex((x, j) => x !== n.rastro[j]);
  return {passos, a, n, k: k < 0 && a.enviou !== n.enviou ? a.rastro.length : k};
}
for (const [nome, novos] of [['aparelhos com a versão nova', [IGUAL, IGUAL]], ['um aparelho com a nova e outro com a anterior', [IGUAL, ANTIGO_FILTRO]]])
  test(nome + ': ' + N + ' roteiros sorteados terminam, passo a passo, iguais aos da versão anterior', async () => {
    let antes = 0, depois = 0, comConflito = 0;
    for (let i = 0; i < N; i++) { const {passos, a, n, k} = await comparar(novos, i); assert.ok(k < 0, 'roteiro ' + (S0 + i) + ', passo ' + k + ' diferente: ' + JSON.stringify(passos.slice(0, k))); antes += a.baixou; depois += n.baixou; if (a.rastro.some(x => x.startsWith('escolhe'))) comConflito++; }
    console.log('  leituras de partes da agenda: ' + antes + ' antes → ' + depois + ' depois'); assert.ok(comConflito > N * .2, 'a amostra tem escolhas de conflito'); assert.ok(depois < antes * .7, 'a nova lê bem menos');
  });

// O professor salva algo no instante em que a sincronização lê os dados do aparelho (entre a agenda e as avaliações). A versão anterior
// lia a agenda primeiro: comparava a cópia velha com a tela nova, achava que a tela estava errada e regravava a cópia velha por cima.
async function salvarDuranteALeitura(pacote) {
  const c = conta(), x = aparelho(c, pacote); x.guardado.set(DB_KEY, JSON.stringify(inicial())); x.abrir(); await x.sync(); await x.sync();
  const tem = a => (a?.payments || []).some(p => p.id === 'pg-novo'), abriu = aparelho(c, pacote); await abriu.abrir().sync(); editar(abriu, {t: 'muda', lista: 'payments', i: 0, v: 9}); await abriu.sync(); // obriga a comparação completa
  x.aoLer = () => editar(x, {t: 'novo', lista: 'payments', id: 'pg-novo', v: 1}); await x.sync(); assert.equal(x.aoLer, null); const logo = tem(x.agenda()) && tem(x.state); await x.sync(); await x.sync();
  return {logo, aparelho: tem(x.agenda()) && tem(x.state), conta: tem(c.agenda().agenda)};
}
test('pagamento salvo no instante da leitura não se perde (CONTROLE: na versão anterior se perdia)', async () => {
  assert.deepEqual(await salvarDuranteALeitura(NOVO), {logo: true, aparelho: true, conta: true}); assert.deepEqual(await salvarDuranteALeitura(ANTIGO), {logo: false, aparelho: false, conta: false});
});

// Excluir aluno que tinha pagamento registrado, com outro aparelho aberto. Antes, a conta carimbava o pagamento com a hora de cada
// consulta: quem excluiu recebia um conflito falso (e a exclusão não chegava à conta) e o outro aparelho nunca parava de sincronizar.
async function excluirComPagamento(pacote) {
  const c = conta(), x = aparelho(c, pacote), y = aparelho(c, pacote), pausa = () => new Promise(r => setTimeout(r, 5)); x.guardado.set(DB_KEY, JSON.stringify(inicial())); x.abrir(); await x.sync(); await y.abrir().sync();
  c.excluir('s1', 'conta1'); let mudou = 0, antes; for (let i = 0; i < 4; i++) { await y.sync(); await pausa(); const t = JSON.stringify(y.agenda()); if (i && t !== antes) mudou++; antes = t; } // o marcador chega antes da agenda nova
  apagarAluno(c, x, 's1', 'conta1'); await x.sync(); await pausa(); await x.sync(); await y.sync(); const g = a => a.payments.find(p => p.id === 'g1');
  return {conflito: x.conflitos(), contaSemAluno: !c.agenda().agenda.students.some(s => s.id === 's1'), outroAparelhoMudouSozinho: mudou, pagamentos: [c.agenda().agenda, x.agenda(), y.agenda()].map(a => [g(a).amount, g(a).studentDeleted === true, g(a).studentDeletedAt === '2026-12-22T10:00:00.000Z'].join())};
}
test('excluir aluno com pagamento: sem conflito, chega à conta e o outro aparelho sossega (CONTROLE: a versão anterior falha nos três)', async () => {
  assert.deepEqual(await excluirComPagamento(NOVO), {conflito: 0, contaSemAluno: true, outroAparelhoMudouSozinho: 0, pagamentos: Array(3).fill('150,00,true,true')});
  const a = await excluirComPagamento(ANTIGO); assert.equal(a.conflito, 1); assert.equal(a.contaSemAluno, false); assert.equal(a.outroAparelhoMudouSozinho, 3);
});

// ---------- O teste percebe defeitos? ----------
// Cada versão abaixo tem UM defeito proposital, do tipo que perderia dados. Em até 400 roteiros, o teste tem de acusar todas.
const DEFEITOS = {
  'ponte diz "não mudou" sem conferir a lista de excluídos': ['ap-servidor-firebase', `&&pergunta.get('exclusoes')===exclusoes`, ''],
  'ponte diz "não mudou" sem conferir a evolução dos alunos': ['ap-servidor-firebase', '&&evolucaoConferida(ptr.revision))return', ')return'],
  'ponte confirma a cópia mesmo quando o filtro tirou um aluno, e o núcleo não confere a impressão digital': [['ap-servidor-firebase', 'body.version===2&&snapshot===body.snapshot?', 'body.version===2?'], ['ap-teacher-sync-core', 'ig=l.revision===c?.revision&&await apConfere(l.digest);', 'ig=!0;']],
  'núcleo não olha as avaliações para dizer que nada mudou': ['ap-teacher-sync-core', 'JSON.stringify(x.w),JSON.stringify(x.x)', '"",JSON.stringify(x.x)'],
  'núcleo não olha a agenda gravada': ['ap-teacher-sync-core', 'return[e,JSON.stringify(x.w)', 'return["",JSON.stringify(x.w)'],
  'núcleo não olha a agenda da tela': ['ap-teacher-sync-core', ',a===e?e:a]', ']'],
  'núcleo guarda a conferência antes de tudo estar igual': ['ap-teacher-sync-core', 'const e=k&&m.exclusoes?apChave(b):null;', 'const e=m.exclusoes?apChave(b):null;'],
  'reunião devolve a cópia da conta em vez da do aparelho': ['ap-teacher-sync-core', 'return{data:o(f(s)),conflicts:u}', 'return{data:o(f(r)),conflicts:u}'],
};
function comDefeito(trocas) {
  return (Array.isArray(trocas[0]) ? trocas : [trocas]).reduce((p, [id, de, para]) => comBloco(p, id, x => { assert.equal(x.split(de).length, 2, 'trecho do defeito: ' + de); return x.replace(de, () => para); }), IGUAL);
}
if (process.env.SEM_DEFEITOS !== '1') for (const [nome, trocas] of Object.entries(DEFEITOS))
  test('defeito proposital é acusado: ' + nome, async () => {
    const p = comDefeito(trocas); let i = 0, r; for (; i < 400; i++) { r = await comparar([p, p], i); if (r.k >= 0) break; }
    assert.ok(r.k >= 0, 'nenhum dos 400 roteiros acusou'); console.log('  acusado no roteiro ' + (S0 + i) + ', passo ' + r.k + ' (' + (r.passos[r.k - 1]?.t || 'envios') + ')');
  });

'use strict';
// Sincronização sem travar (1.12.411), 1ª parte: a REUNIÃO das alterações de dois aparelhos (APTeacherSyncModel real do pacote).
// - o que nunca foi escolha do professor não pede escolha; o que é escolha dele continua pedindo;
// - favoritos e vagas recusadas são reunidos sem perder nada;
// - o Financeiro não muda: pagamento, atraso, comprovante e despesa pedem a mesma escolha e dão o mesmo resultado da 1.12.410.
// CONTROLE: os mesmos casos na 1.12.410 param a sincronização. Dados FICTÍCIOS, sem rede e sem navegador.
// Uso: PACOTE=<arquivo.agenda.json> node --test equipe/testes/sincronizacao-sem-travar/reuniao.test.cjs
const {test} = require('node:test'), assert = require('node:assert/strict');
const {L, NOVO, modelo, bloco, passo} = require('../sincronizacao-leve/comum.cjs');
const N = modelo(NOVO), A = modelo(passo('AgendaPersonal-1.12.410-Sincronizacao-Leve-Para-Revisar.agenda.json'));
const clone = x => JSON.parse(JSON.stringify(x)), T1 = '2026-12-23T10:00:00.000Z', T2 = '2026-12-23T10:05:00.000Z';
const EX = i => ({id: 'e' + i, name: 'Exercício ' + i, sets: '3', reps: '12', load: '20'});
const BASE = () => ({
  agenda: {students: [0, 1].map(i => ({id: 's' + i, name: 'Aluno Fictício ' + i, financeEnabled: true, dueDate: '2026-12-28', monthlyValue: '240,00', lastPaidAt: '2026-11-28T10:00:00.000Z'})), lessons: [{id: 'l1', studentId: 's0', date: '2026-12-23', time: '20:00'}], payments: [], financeExpenses: [{id: 'd1', description: 'Aluguel fictício', amountCents: 10000, date: '2026-12-10', updatedAt: '2026-12-10T10:00:00.000Z', deleted: false}], history: [],
    workoutPlans: [{id: 'p1', studentId: 's0', name: 'Ficha', updatedAt: '2026-12-01T10:00:00.000Z', days: [{id: 'd1', name: 'A', exercises: [EX(1), EX(2)]}]}], workoutExecutions: [], exerciseFavorites: ['f1', 'f2'], waitlist: [{id: 'w1', name: 'Pessoa Fictícia', declinedSlots: ['a']}],
    financeReceiptLedger: [{hash: 'h0', transactionHash: 't0', paymentId: 'pg0'}], workoutFeedbackRequests: [{id: 'fb1', studentId: 's0', status: 'sent', seenAt: null}]},
  assessments: {clients: [{id: 'c0', name: 'Aluno Fictício 0', updatedAt: '2026-12-01T10:00:00.000Z', assessments: [{id: 'av0', data: {weight: 70}}]}]}
});
// O que cada tela do aplicativo grava.
const pagar = (i, T, id, extra = {}) => x => { const s = x.agenda.students[i]; x.agenda.payments.unshift({id, studentId: s.id, studentName: s.name, dueDate: s.dueDate, paidAt: T, amount: s.monthlyValue, ...extra}); Object.assign(s, {lastPaidAt: T, dueDate: '2027-01-28', paymentOverdue: false, overdueDueDate: '', overdueMarkedAt: ''}); x.agenda.history.unshift({id: 'h' + id, at: T, text: 'Pagamento recebido'}); };
const pix = (i, T, id, codigo, extra = {}) => x => { pagar(i, T, id, {method: 'pix', settlesMonthlyFee: true, receipt: {payer: 'Pagador Fictício', paymentDate: T.slice(0, 10), transactionId: codigo}, ...extra})(x); x.agenda.financeReceiptLedger.push({hash: 'h' + id, transactionHash: 't' + codigo, paymentId: id}); };
const atraso = T => x => Object.assign(x.agenda.students[0], {paymentOverdue: true, overdueDueDate: '2026-12-28', overdueMarkedAt: T, archived: true, archivedAt: T, archiveReason: 'payment-overdue', archiveDueDate: '2026-12-28'});
const arquivar = T => x => Object.assign(x.agenda.students[0], {archived: true, archivedAt: T, archiveReason: 'manual', archiveDueDate: ''});
const carga = (i, v, T) => x => { const p = x.agenda.workoutPlans[0]; p.days[0].exercises[i].load = v; p.updatedAt = T; };
const reunir = (M, f, g, base = BASE(), modo = '') => { const x = clone(base), y = clone(base); f(x); g(y); return M.merge(clone(base), x, y, modo); };
const caminhos = r => r.conflicts.map(k => k.path.join('.'));

// [nome, aparelho, conta, o que se espera do resultado, quantas escolhas a 1.12.410 pedia]
const SEM_ESCOLHA = [
  ['mesma ficha, exercícios diferentes', carga(0, '22', T1), carga(1, '30', T2), d => { const p = d.agenda.workoutPlans[0]; assert.deepEqual([p.days[0].exercises.map(e => e.load), p.updatedAt], [['22', '30'], T2]); }, 1],
  ['aluno arquivado nos dois', arquivar(T2), arquivar(T1), d => assert.equal(d.agenda.students[0].archivedAt, T2), 1],
  ['feedback visto nos dois', x => { x.agenda.workoutFeedbackRequests[0].seenAt = T1; }, x => { x.agenda.workoutFeedbackRequests[0].seenAt = T2; }, d => assert.equal(d.agenda.workoutFeedbackRequests[0].seenAt, T2), 1],
  ['avaliação nova do mesmo aluno em cada um', x => { x.assessments.clients[0].assessments.push({id: 'avA', data: {}}); x.assessments.clients[0].updatedAt = T1; }, x => { x.assessments.clients[0].assessments.push({id: 'avB', data: {}}); x.assessments.clients[0].updatedAt = T2; }, d => assert.deepEqual(d.assessments.clients[0].assessments.map(a => a.id).sort(), ['av0', 'avA', 'avB']), 1],
  ['favorito novo em cada um', x => x.agenda.exerciseFavorites.push('f3'), x => x.agenda.exerciseFavorites.push('f4'), d => assert.deepEqual([...d.agenda.exerciseFavorites].sort(), ['f1', 'f2', 'f3', 'f4']), 1],
  ['favorito tirado em um e posto no outro', x => { x.agenda.exerciseFavorites = ['f2']; }, x => x.agenda.exerciseFavorites.push('f4'), d => assert.deepEqual([...d.agenda.exerciseFavorites].sort(), ['f2', 'f4']), 1],
  ['vaga recusada em cada um', x => { x.agenda.waitlist[0].declinedSlots = ['a', 'b']; x.agenda.waitlist[0].updatedAt = T1; }, x => { x.agenda.waitlist[0].declinedSlots = ['a', 'c']; x.agenda.waitlist[0].updatedAt = T2; }, d => assert.deepEqual([...d.agenda.waitlist[0].declinedSlots].sort(), ['a', 'b', 'c']), 2]
];
for (const [nome, f, g, confere, antes] of SEM_ESCOLHA) test('não pede escolha: ' + nome, () => {
  for (const [x, y] of [[f, g], [g, f]]) { const r = reunir(N, x, y); assert.deepEqual(caminhos(r), []); confere(r.data); }
  assert.ok(N.same(reunir(N, f, g).data.agenda.students, reunir(N, g, f).data.agenda.students), 'os dois aparelhos chegam ao mesmo cadastro');
  assert.equal(reunir(A, f, g).conflicts.length, antes, 'CONTROLE: na 1.12.410 o aparelho parava com esta quantidade de escolhas');
});

// O que é decisão do professor continua com ele: mesma pergunta, mesmo lugar, na versão anterior e na nova.
const AINDA_PEDE = [
  ['mesma carga do mesmo exercício', carga(0, '22', T1), carga(0, '25', T2), ['agenda.workoutPlans.p1.days.d1.exercises.e1.load']],
  ['horário da mesma aula', x => { x.agenda.lessons[0].time = '21:00'; }, x => { x.agenda.lessons[0].time = '19:30'; }, ['agenda.lessons.l1.time']],
  ['valor da mensalidade', x => { x.agenda.students[0].monthlyValue = '250,00'; }, x => { x.agenda.students[0].monthlyValue = '260,00'; }, ['agenda.students.s0.monthlyValue']],
  ['vencimento digitado diferente', x => { x.agenda.students[0].dueDate = '2027-01-05'; }, x => { x.agenda.students[0].dueDate = '2027-01-10'; }, ['agenda.students.s0.dueDate']],
  ['aluno excluído em um e mudado no outro', x => { x.agenda.students.shift(); }, x => { x.agenda.students[0].phone = '65999990000'; }, ['agenda.students.s0']],
  ['data da mesma aula', x => { x.agenda.lessons[0].date = '2026-12-24'; }, x => { x.agenda.lessons[0].date = '2026-12-26'; }, ['agenda.lessons.l1.date']]
];
for (const [nome, f, g, onde] of AINDA_PEDE) test('continua sendo escolha do professor: ' + nome, () => {
  const n = reunir(N, f, g), a = reunir(A, f, g), semHora = l => l.filter(k => !/\.updatedAt$/.test(k)); assert.deepEqual(caminhos(n), onde); assert.deepEqual(semHora(caminhos(a)), onde);
  for (const modo of ['local', 'remote']) assert.ok(N.same(semHoras(reunir(N, f, g, BASE(), modo).data), semHoras(reunir(A, f, g, BASE(), modo).data)), 'o resultado da escolha (' + modo + ') é o de antes');
});
const semHoras = d => { const x = clone(d); for (const p of x.agenda.workoutPlans) delete p.updatedAt; return x; };

// ---------- Financeiro: igual à 1.12.410 ----------
// A baixa é sempre dada no APK (Tiago, 23/12/2026), então nada disto acontece no dia a dia dele. Se acontecer, o aplicativo pergunta como sempre
// perguntou: mesmos campos, mesmo resultado sem escolha e com cada uma das duas. Só a hora do arquivamento, que é do aluno, deixou de perguntar.
const despesa = (T, muda) => x => Object.assign(x.agenda.financeExpenses[0], {...muda, updatedAt: T});
const FINANCEIRO = [
  ['mesma mensalidade paga nos dois', pagar(0, T1, 'pA'), pagar(0, T2, 'pB'), 1],
  ['mesma mensalidade, valores diferentes', pagar(0, T1, 'pA'), pagar(0, T2, 'pB', {amount: '200,00'}), 1],
  ['mesma mensalidade, um com comprovante', pix(0, T1, 'pA', 'E1', {amount: '240,00'}), pagar(0, T2, 'pB'), 1],
  ['o mesmo Pix registrado nos dois', pix(0, T1, 'pA', 'E1'), pix(0, T2, 'pB', 'e1 '), 2],
  ['Pix de alunos diferentes', pix(0, T1, 'pA', 'E1'), pix(1, T2, 'pB', 'E2'), 1],
  ['alunos diferentes pagos', pagar(0, T1, 'pA'), pagar(1, T2, 'pB'), 0],
  ['atraso marcado nos dois', atraso(T1), atraso(T2), 1],
  ['pago em um e marcado em atraso no outro', pagar(0, T1, 'pA'), atraso(T2), 3],
  ['mesma despesa, campos diferentes', despesa(T1, {description: 'Aluguel da sala'}), despesa(T2, {amountCents: 12000}), 1],
  ['despesa apagada em um e mudada no outro', despesa(T1, {deleted: true}), despesa(T2, {amountCents: 12000}), 1]
];
const semArquivo = d => { const x = clone(d); for (const s of x.agenda.students) delete s.archivedAt; return x; }, soFinanceiro = l => l.filter(k => !/\.archivedAt$/.test(k));
const difere = M => FINANCEIRO.flatMap(([nome, f, g, pede]) => [[f, g], [g, f]].flatMap(([x, y]) => { const n = reunir(M, x, y), a = reunir(A, x, y);
  return [caminhos(n).join() === soFinanceiro(caminhos(a)).join() && caminhos(n).length === pede, ...['', 'local', 'remote'].map(modo => N.same(semArquivo(reunir(M, x, y, BASE(), modo).data), semArquivo(reunir(A, x, y, BASE(), modo).data)))].every(Boolean) ? [] : [nome]; }));
test('Financeiro: ' + FINANCEIRO.length + ' casos pedem a mesma escolha da 1.12.410 e dão o mesmo resultado', () => assert.deepEqual(difere(N), []));

// ---------- Sorteio: conjuntos e horas em 20 mil casos ----------
test('conjuntos sorteados: o que cada um pôs fica, o que cada um tirou sai; a hora é sempre a mais recente; os dois lados dão o mesmo', () => {
  let n = 20261223; const r = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; }, X = 'abcdefgh'.split(''), sorte = () => X.filter(() => r() < .5), hora = () => new Date(1766484000000 + Math.floor(r() * 1e7)).toISOString();
  for (let i = 0; i < 20000; i++) {
    const [b, l, c] = [sorte(), sorte(), sorte()], [hl, hc] = [hora(), hora()], faz = (v, h) => ({agenda: {exerciseFavorites: v, workoutPlans: [{id: 'p', updatedAt: h}]}, assessments: {clients: []}}), base = faz(b, T1), um = N.merge(base, faz(l, hl), faz(c, hc), ''), dois = N.merge(base, faz(c, hc), faz(l, hl), '');
    const espera = X.filter(v => l.includes(v) && c.includes(v) || !b.includes(v) && (l.includes(v) || c.includes(v)));
    for (const z of [um, dois]) { assert.equal(z.conflicts.length, 0); assert.deepEqual([...z.data.agenda.exerciseFavorites].sort(), espera); assert.equal(z.data.agenda.workoutPlans[0].updatedAt, hl > hc ? hl : hc); }
  }
});
test('data digitada, hora incompleta e lista que não é conjunto continuam com o professor', () => {
  const faz = (k, v) => ({agenda: {students: [{id: 's', [k]: v}]}, assessments: {clients: []}});
  for (const [k, b, l, c] of [['updatedAt', T1, '2026-12-23', T2], ['updatedAt', T1, '', T2], ['paidAt', '', T1, T2], ['startedAt', '', T1, T2], ['repeatDays', [1], [1, 2], [1, 3]], ['exerciseFavorites', ['a'], ['a', 'a'], ['b']], ['exerciseFavorites', ['a'], ['a', 1], ['b']]]) assert.equal(N.merge(faz(k, b), faz(k, l), faz(k, c), '').conflicts.length, 1, k + ' ' + JSON.stringify(l));
});
test('o teste percebe defeitos: cada regra desligada é acusada', () => {
  const com = (de, para) => { const s = bloco(NOVO, 'ap-teacher-sync-core'); assert.equal(s.split(de).length, 2, de); const w = {}, t = s.replace(de, () => para); new Function('globalThis', t.slice(0, t.indexOf('}(globalThis);') + 14))(w); return w.APTeacherSyncModel; };
  assert.equal(reunir(com('if(AP_HORAS.has(k)&&', 'if(!1&&'), carga(0, '22', T1), carga(1, '30', T2)).conflicts.length, 1);
  assert.equal(reunir(com('return Date.parse(l)>Date.parse(c)?l:c;', 'return Date.parse(l)>Date.parse(c)?c:l;'), carga(0, '22', T1), carga(1, '30', T2)).data.agenda.workoutPlans[0].updatedAt, T1);
  assert.deepEqual([...new Set(difere(com('if(/^(payments|finance)/.test(i[1]))return t;', '')))], ['mesma despesa, campos diferentes', 'despesa apagada em um e mudada no outro']);
  assert.ok(difere(com('new Set(["updatedAt",', 'new Set(["lastPaidAt","updatedAt",')).includes('mesma mensalidade paga nos dois'));
});

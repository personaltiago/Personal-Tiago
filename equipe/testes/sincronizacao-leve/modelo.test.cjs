'use strict';
// Sincronização leve (1.12.410): a comparação direta e o atalho da reunião dão SEMPRE a mesma resposta do código anterior.
// Código REAL dos dois pacotes (ap-teacher-sync-core → APTeacherSyncModel); dados fictícios sorteados com semente fixa.
// Uso: PACOTE=<arquivo.agenda.json> node --test equipe/testes/sincronizacao-leve/modelo.test.cjs
const {test} = require('node:test'), assert = require('node:assert/strict');
const {modelo, NOVO, ANTIGO} = require('./comum.cjs');
const N = modelo(NOVO), A = modelo(ANTIGO);

let semente = 20261222;
const r = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 4294967296; };
const um = l => l[Math.floor(r() * l.length)], clone = x => JSON.parse(JSON.stringify(x));
const FOLHAS = [null, true, false, 0, 1, -1, 1.5, 1e21, '', 'a', 'Ação', '1', '10', '😀', '"', '\\', '\n', ' ', ',', '[]', '{}', 'null', 'undefined', '#missing'];
const CHAVES = ['id', 'a', 'b', 'nome', '1', '10', '2', 'á', 'x y', '"'];
function valor(p = 0) {
  const s = r();
  if (p > 3 || s < .45) return um(FOLHAS);
  if (s < .72) return Array.from({length: Math.floor(r() * 4)}, () => valor(p + 1));
  const o = {}; for (let i = Math.floor(r() * 4); i > 0; i--) o[um(CHAVES)] = valor(p + 1); return o;
}
// Muda um ponto qualquer (ou só a ordem das chaves, que não conta como mudança).
function mudar(x) {
  if (Array.isArray(x)) { const y = x.slice(), s = r(); if (!y.length || s < .2) { y.splice(Math.floor(r() * (y.length + 1)), 0, valor(2)); return y; }
    const i = Math.floor(r() * y.length); if (s < .35) y.splice(i, 1); else if (s < .45) y.reverse(); else y[i] = mudar(y[i]); return y; }
  if (x && typeof x === 'object') { const e = Object.entries(x), s = r(); if (!e.length || s < .15) return {...x, [um(CHAVES)]: valor(2)}; if (s < .35) return Object.fromEntries(e.reverse());
    const i = Math.floor(r() * e.length); if (s < .45) e.splice(i, 1); else e[i] = [e[i][0], mudar(e[i][1])]; return Object.fromEntries(e); }
  return um(FOLHAS);
}

test('comparação direta = comparação antiga em 300 mil pares (iguais, quase iguais e diferentes)', () => {
  let iguais = 0;
  for (let i = 0; i < 300000; i++) { const x = valor(), s = r(), y = s < .3 ? clone(x) : s < .8 ? mudar(x) : valor(), e = A.same(x, y); if (e) iguais++; if (N.same(x, y) !== e) assert.fail(JSON.stringify([x, y, e])); }
  assert.ok(iguais > 60000 && iguais < 240000, 'amostra com iguais e diferentes: ' + iguais);
});
test('valores que não são de JSON (undefined, NaN, -0, data, buraco na lista) dão a mesma resposta', () => {
  const X = [undefined, NaN, Infinity, -0, 0, null, '', 'undefined', 'null', [], [undefined], [null], [undefined, undefined], [NaN], [, 1], [undefined, 1], {}, {a: undefined}, {a: null}, {a: NaN}, {b: undefined}, new Date(0), new Date(1), [[]], [[undefined]], [{}], {a: []}, {a: [undefined]}, () => 1, [() => 1], Symbol('x'), [Symbol('x')]];
  let n = 0; for (const x of X) for (const y of X) { n++; assert.equal(N.same(x, y), A.same(x, y), String(n)); }
  assert.equal(n, X.length ** 2);
});

// Agendas parecidas com as de verdade: listas com id, campos, exclusões e marcas.
const reg = (k, i) => ({id: k + i, nome: um(['Ana', 'Bia', 'Caio']), valor: um(['100', '150', '']), obs: um(['', 'x', null]), ...(k === 'x' ? {studentId: 's' + Math.floor(r() * 4), planId: 'p' + Math.floor(r() * 4)} : {}), ...(k === 'p' ? {studentId: 's' + Math.floor(r() * 4), days: [{id: 'd1', exercises: [{id: 'e1', load: um(['10', '20'])}]}]} : {})});
function agenda() {
  const l = (k, n) => Array.from({length: n}, (_, i) => i).filter(() => r() < .8).map(i => reg(k, i));
  return {agenda: {students: l('s', 5), lessons: l('l', 3), payments: l('g', 5), workoutPlans: l('p', 4), workoutExecutions: l('x', 6), occurrenceStatus: {a: um(['feita', 'cancelada'])},
    ...(r() < .3 ? {deletedMarks: {workoutPlans: {['p' + Math.floor(r() * 4)]: '2026-12-0' + (1 + Math.floor(r() * 9))}}} : {}), ...(r() < .2 ? {workoutFeedbackDeleted: {f1: true}, workoutFeedbackRequests: [{id: 'f1'}, {id: 'f2'}]} : {})},
  assessments: {clients: l('c', 2).map(c => ({...c, assessments: [{id: 'av1', peso: um([70, 71])}]}))}, ...(r() < .5 ? {appearance: {version: 1, values: {tema: um(['a', 'b'])}}} : {})};
}
function editar(x) {
  const y = clone(x);
  for (let n = Math.floor(r() * 9); n > 0; n--) { const k = um(['students', 'payments', 'lessons', 'workoutPlans', 'workoutExecutions']), L = y.agenda[k], s = r();
    if (s < .3) L.splice(Math.floor(r() * (L.length + 1)), 0, reg('novo' + k[0], Math.floor(r() * 1e6))); else if (L.length && s < .5) L.splice(Math.floor(r() * L.length), 1); else if (L.length && s < .9) L[Math.floor(r() * L.length)].valor = um(['1', '2', '3']); else L.reverse(); }
  if (r() < .1) y.agenda.deletedMarks = {workoutExecutions: {x1: '2026-12-10'}};
  return y;
}
const comparar = (n, a, rotulo) => { assert.equal(A.stable(n.data), A.stable(a.data), rotulo + ': dados'); assert.equal(A.stable(n.conflicts), A.stable(a.conflicts), rotulo + ': conflitos'); };

test('reunião das alterações dos dois lados: mesmos dados e mesmos conflitos em 6 mil agendas', () => {
  let comConflito = 0;
  for (let i = 0; i < 6000; i++) { const base = agenda(), local = editar(base), conta = editar(base), modo = um(['', 'local', 'remote']), a = A.merge(clone(base), clone(local), clone(conta), modo); if (a.conflicts.length) comConflito++; comparar(N.merge(clone(base), clone(local), clone(conta), modo), a, 'caso ' + i); }
  assert.ok(comConflito > 300, 'a amostra tem conflitos: ' + comConflito);
});
test('conta sem mudança (a base é a própria cópia da conta): o atalho dá o mesmo resultado da reunião completa em 6 mil agendas', () => {
  let mudou = 0;
  for (let i = 0; i < 6000; i++) { const base = agenda(), local = editar(base), antes = A.stable(base), a = A.merge(clone(base), clone(local), clone(base), ''), n = N.merge(base, local, base, '');
    comparar(n, a, 'caso ' + i); assert.equal(n.conflicts.length, 0); assert.equal(A.stable(base), antes, 'a base não é alterada'); if (!A.same(base, local)) mudou++; }
  assert.ok(mudou > 3000, 'a amostra tem alterações locais: ' + mudou);
});
test('primeira sincronização (sem base) continua igual', () => {
  for (let i = 0; i < 1500; i++) { const x = agenda(), y = editar(x); comparar(N.merge(undefined, clone(x), clone(y), ''), A.merge(undefined, clone(x), clone(y), ''), 'caso ' + i); }
});

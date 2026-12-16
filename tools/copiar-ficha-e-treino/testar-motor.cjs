'use strict';
// node --test tools/copiar-ficha-e-treino/testar-motor.cjs — regras da cópia (o que vai e o que fica de fora), sem navegador.
const test = require('node:test'), a = require('node:assert/strict');
const {copiarFicha, copiarDia} = require('./motor.cjs');
const ctx = () => { let i = 0; return {novoId: () => 'novo-' + ++i, hoje: '2026-12-15', agora: '2026-12-15T12:00:00.000Z',
  catalogo: [{id: 'cat-agacho', name: 'Agachamento livre'}], categorias: ['Musculação', 'Cardio'], musculos: ['Quadríceps', 'Panturrilha']}; };
const fonte = () => ({id: 'origem-ficha', studentId: 'origem', name: 'Ficha da Maria Privada', goal: 'Objetivo privado', notes: 'Orientação geral privada',
  weight: '61', age: 30, visibility: 'always', organization: 'week', duration: 60,
  days: [
    {id: 'origem-d1', name: 'PEITO + TRÍCEPS', weekday: 1, notes: 'Orientação do treino privada', exercises: [{id: 'origem-e0', name: 'Supino reto', sets: '3', reps: '10', rest: '60s', load: '30'}]},
    {id: 'origem-d2', name: 'QUADRÍCEPS + PANTURRILHA', weekday: 2, notes: 'Orientação do treino privada', duration: 50, exercises: [
      {id: 'origem-e1', catalogId: 'cat-agacho', name: 'Agachamento livre', muscle: 'Quadríceps', category: 'Musculação', sets: '4', reps: '8 a 12', rest: '1 min 30 s', load: '55/65/75',
        notes: 'Nota privada', observations: 'Observação privada', video: 'https://exemplo.invalid/privado', goalsKg: [55], metaCarga: {inicialKg: 55}, sourceNotes: 'Texto do PDF privado',
        technique: {version: 1, presetId: 'meu-drop', name: 'Drop set', rows: [{sets: 1, reps: '10', load: '60', restSeconds: 0}, {sets: 1, reps: '8', load: '45', restSeconds: 90}], observations: 'Observação privada da técnica'}},
      {id: 'origem-e2', name: 'Leg press 45°', muscle: 'Quadríceps', sets: '3-4', reps: '12', rest: '60s', load: '120'},
      {id: 'origem-e3', name: 'Cadeira extensora', sets: '3', reps: '15', rest: '45s', load: '40'},
      {id: 'origem-e4', name: 'Bicicleta', category: 'Cardio', sets: '1', reps: '10 min', durationSeconds: 600, load: ''},
    ], bisets: [{id: 'origem-g1', exerciseIds: ['origem-e2', 'origem-e3'], rounds: 3, restSeconds: 60, load: '999'}]},
  ]});
const PRIVADO = ['origem-', 'Privad', 'privad', '55/65/75', '"30"', '"120"', '"40"', '"60"', '"45"', '999', 'https:', 'goalsKg', 'metaCarga', 'sourceNotes', 'Objetivo', '"61"'];

test('um treino: preserva nome, ordem, séries, repetições, descansos, técnica, bi-set e cardio; descarta cargas, metas, orientações e observações', () => {
  const src = fonte(), antes = JSON.stringify(src), r = copiarDia(src, 'origem-d2', 'destino', ctx());
  const d = r.day, t = JSON.stringify(r.plan);
  for (const x of PRIVADO) a.ok(!t.includes(x), 'vazou: ' + x);
  a.equal(r.novaFicha, true); a.equal(r.plan.visibility, 'hidden'); a.equal(r.plan.studentId, 'destino'); a.equal(r.plan.name, 'Treino copiado');
  a.equal(r.plan.goal, ''); a.equal(r.plan.notes, ''); a.equal(r.plan.days.length, 1);
  a.equal(d.name, 'QUADRÍCEPS + PANTURRILHA'); a.equal(d.weekday, 2); a.equal(d.notes, ''); a.equal(d.duration, 50);
  a.deepEqual(d.exercises.map(e => e.name), ['Agachamento livre', 'Leg press 45°', 'Cadeira extensora', 'Bicicleta']);
  a.deepEqual(d.exercises.map(e => [e.sets, e.reps, e.rest]), [['4', '8 a 12', '1 min 30 s'], ['3-4', '12', '60s'], ['3', '15', '45s'], ['1', '10 min', '']]);
  a.ok(d.exercises.every(e => e.load === '' && e.notes === '' && e.observations === '' && e.video === ''));
  a.equal(d.exercises[0].catalogId, 'cat-agacho'); a.equal(d.exercises[1].catalogId, '');
  a.equal(d.exercises[0].muscle, 'Quadríceps'); a.equal(d.exercises[3].category, 'Cardio'); a.equal(d.exercises[3].durationSeconds, 600);
  a.deepEqual(d.exercises[0].technique, {version: 1, presetId: 'meu-drop', name: 'Drop set', rows: [{sets: 1, reps: '10', load: '', restSeconds: 0}, {sets: 1, reps: '8', load: '', restSeconds: 90}], observations: ''});
  a.deepEqual(d.bisets.map(g => [g.exerciseIds, g.rounds, g.restSeconds]), [[[d.exercises[1].id, d.exercises[2].id], 3, 60]]);
  a.equal(JSON.stringify(src), antes, 'a ficha de origem não pode mudar');
});

test('um treino para uma ficha existente: entra no fim, sem mudar nada do que já estava nela', () => {
  const alvo = {id: 'alvo', studentId: 'destino', name: 'Ficha do destino', visibility: 'always', goal: 'Meta dele', notes: 'Dele',
    days: [{id: 'dd1', name: 'Treino A', weekday: 1, notes: 'Dele', exercises: [{id: 'de1', name: 'Remada', load: '50'}]}], updatedAt: '2026-01-01T00:00:00.000Z'};
  const antes = JSON.stringify(alvo), r = copiarDia(fonte(), 'origem-d2', 'destino', ctx(), alvo);
  a.equal(r.novaFicha, false); a.equal(r.plan.id, 'alvo'); a.equal(r.plan.days.length, 2);
  a.deepEqual(r.plan.days[0], alvo.days[0]); a.equal(r.plan.days[1].name, 'QUADRÍCEPS + PANTURRILHA');
  for (const k of ['name', 'visibility', 'goal', 'notes', 'studentId']) a.equal(r.plan[k], alvo[k]);
  a.equal(r.plan.updatedAt, '2026-12-15T12:00:00.000Z'); a.equal(JSON.stringify(alvo), antes);
  a.throws(() => copiarDia(fonte(), 'origem-d2', 'destino', ctx(), {...alvo, studentId: 'outro'}), /destino/);
  a.throws(() => copiarDia(fonte(), 'origem-d2', 'destino', ctx(), {...alvo, archived: true}), /destino/);
});

test('ficha completa: todos os treinos na ordem, ficha nova oculta, nada privado', () => {
  const r = copiarFicha(fonte(), 'destino', ctx()), t = JSON.stringify(r.plan);
  for (const x of PRIVADO) a.ok(!t.includes(x), 'vazou: ' + x);
  a.equal(r.plan.visibility, 'hidden'); a.equal(r.plan.organization, 'week'); a.equal(r.plan.duration, 60);
  a.deepEqual(r.plan.days.map(d => [d.name, d.weekday, d.exercises.length]), [['PEITO + TRÍCEPS', 1, 1], ['QUADRÍCEPS + PANTURRILHA', 2, 4]]);
});

test('identificadores todos novos e únicos; técnica inválida fica de fora e é contada', () => {
  const src = fonte(); src.days[1].exercises[1].technique = {name: 'X', rows: [{sets: 0, reps: '', restSeconds: 9}]};
  const r = copiarFicha(src, 'destino', ctx()), ids = [r.plan.id, ...r.plan.days.flatMap(d => [d.id, ...d.exercises.map(e => e.id), ...d.bisets.map(g => g.id)])];
  a.equal(new Set(ids).size, ids.length); a.ok(ids.every(x => x.startsWith('novo-')));
  a.equal(r.tecnicasRevisar, 1); a.equal(r.plan.days[1].exercises[1].technique, undefined);
});

test('textos viram uma linha só, com limite; nome vazio recebe nome de reserva', () => {
  const src = fonte(); src.days[1].name = '  Linha 1\nLinha 2\u2028 '; src.days[1].exercises[0].name = ''; src.days[1].exercises[0].reps = 'x'.repeat(80);
  const d = copiarDia(src, 'origem-d2', 'destino', ctx()).day;
  a.equal(d.name, 'Linha 1 Linha 2'); a.equal(d.exercises[0].name, 'Exercício 1'); a.equal(d.exercises[0].reps.length, 60);
  src.days[1].name = ''; a.equal(copiarDia(src, 'origem-d2', 'destino', ctx()).day.name, 'Treino A');
});

test('recusas: mesmo aluno, ficha arquivada, treino inexistente ou vazio, contexto inválido, bi-set quebrado', () => {
  a.throws(() => copiarFicha(fonte(), 'origem', ctx())); a.throws(() => copiarDia(fonte(), 'origem-d2', 'origem', ctx()));
  a.throws(() => copiarFicha({...fonte(), archived: true}, 'destino', ctx()));
  a.throws(() => copiarDia(fonte(), 'nao-existe', 'destino', ctx()), /não está mais/);
  const vazio = fonte(); vazio.days[1].exercises = []; a.throws(() => copiarDia(vazio, 'origem-d2', 'destino', ctx()), /não tem exercícios/);
  a.throws(() => copiarFicha(fonte(), 'destino', {...ctx(), hoje: 'ontem'}));
  const repetido = ctx(); repetido.novoId = () => 'origem-e1'; a.throws(() => copiarFicha(fonte(), 'destino', repetido), /identificador/);
  const quebrado = fonte(); quebrado.days[1].bisets[0].exerciseIds[1] = 'inexistente';
  a.deepEqual(copiarDia(quebrado, 'origem-d2', 'destino', ctx()).day.bisets, []);
});

'use strict';
// Leitor do treino por texto: "Cardio: esteira — 15 minutos" escrito em cada dia, fora da tabela. Só dados fictícios.
const assert = require('node:assert/strict'), {test} = require('node:test'), fs = require('node:fs'), path = require('node:path');
const P = require('../../../tools/treino-texto/parser.js');
const ler = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const TAB = '| Exercício | Séries | Repetições | Descanso |\n|---|---|---|---|\n| Supino | 3 | 10 | 60 s |\n';
const dia = (letra, linha, antes = '') => '### DIA ' + letra + ' — X\n\n' + antes + '\n\n' + TAB + '\n' + linha + '\n\n';
const avisos = r => r.avisos.filter(a => a.nivel !== 'info').map(a => a.texto);
const card = e => e && [e.nome, e.duracaoMin / 60, e.duracaoMax / 60, e.comoFazer];
const um = linha => { const r = P.analisar(dia('A', linha)); return {c: card(r.dias[0].exercicios.find(e => e.cardio)) || null, avisos: avisos(r)}; };

test('cada dia fica com o seu cardio, por último; dia sem cardio não ganha', () => {
  const r = P.analisar(dia('A', 'Cardio: esteira — 15 minutos. Tempo estimado: 45 minutos.') + dia('B', '') + dia('C', 'Cardio: bicicleta, 20 min.'));
  assert.deepEqual(r.dias.map(d => [d.exercicios.length, card(d.exercicios.find(e => e.cardio)) || null, d.cardioNaTabela]), [[2, ['Esteira', 15, 15, ''], true], [1, null, false], [2, ['Bicicleta', 20, 20, ''], true]]);
  assert.equal(r.dias[0].exercicios.at(-1).cardio, true); assert.equal(r.cardio, null); assert.deepEqual(avisos(r), []);
  assert.match(r.dias[0].notes, /Tempo estimado: 45 minutos/, 'a anotação do dia continua');
});
test('formas de escrever', () => {
  for (const [linha, c] of [['Cardio: 15 minutos de esteira, ritmo leve.', ['Esteira', 15, 15, 'Ritmo leve.']],
    ['Cardio: caminhada na esteira por 10–15 min, ritmo moderado. Manter postura.', ['Caminhada na esteira', 10, 15, 'Ritmo moderado. Manter postura.']],
    ['**Cardio:** elíptico 1 hora', ['Elíptico', 60, 60, '']], ['Cardio: bike 1h30', ['Bike', 90, 90, '']], ['- Cardio: Bicicleta (20 min)', ['Bicicleta', 20, 20, '']],
    ['Cardio: 20 min', ['Cardio', 20, 20, '']], ['Cardio: 5 km em 30 min', ['Cardio', 30, 30, '5 km em 30 min']]]) assert.deepEqual(um(linha), {c, avisos: []}, linha);
  assert.deepEqual(card(P.analisar(dia('A', '', 'Cardio: esteira 15 min')).dias[0].exercicios.at(-1)), ['Esteira', 15, 15, ''], 'antes da tabela');
});
test('não inventa cardio: negação, sem tempo, e o tempo estimado do treino', () => {
  for (const linha of ['Cardio: não.', 'Cardio: sem cardio hoje', 'Tempo estimado: 45 minutos.']) assert.deepEqual(um(linha), {c: null, avisos: []}, linha);
  for (const linha of ['Cardio: esteira. Tempo estimado: 45 minutos.', 'Cardio: esteira\nTempo estimado: 45 minutos']) { const x = um(linha); assert.equal(x.c, null); assert.match(x.avisos.join(), /não tem tempo em minutos/); }
  const dois = um('Cardio: esteira 10 min + bicicleta 10 min'); assert.equal(dois.c[1], 10); assert.match(dois.avisos.join(), /mais de um tempo/);
});
test('cardio já na tabela não duplica', () => {
  const r = P.analisar(dia('A', 'Cardio: esteira 15 min').replace('60 s |\n', '60 s |\n| Esteira | 1 | 12 min | — |\n'));
  assert.deepEqual(r.dias[0].exercicios.filter(e => e.cardio).map(e => e.duracaoMin), [720]);
});
test('com seção geral de cardio: mesmo tempo ou sem tempo no dia, vale a seção; tempo diferente, vale o do dia', () => {
  const geral = '### 5. Cardio e aplicação\n\nModalidade escolhida: caminhada na esteira, por 15 minutos. Manter ritmo confortável.\n';
  const r = P.analisar(dia('A', 'Cardio: esteira 15 min') + dia('B', 'Cardio: esteira 20 min') + dia('C', 'Cardio: após a musculação') + geral);
  assert.equal(r.cardio.duracaoMin, 900); assert.deepEqual(r.dias.map(d => d.exercicios.filter(e => e.cardio).map(e => e.duracaoMin)), [[], [1200], []]);
  assert.deepEqual(avisos(r), []);
});
test('resumo "Cardio semanal" sem modalidade não avisa falta de cardio quando os dias têm o seu', () => {
  assert.deepEqual(avisos(P.analisar(dia('A', 'Cardio: esteira 15 min') + '### Resumo semanal\n\nCardio semanal\n\n90 minutos\n')), []);
});
test('texto com seção geral, sem cardio nos dias: como antes', () => {
  const r = P.analisar(ler('exemplo-ficticio.md')); assert.deepEqual([r.cardio.duracaoMin, r.cardio.duracaoMax], [600, 900]); assert.ok(r.dias.every(d => !d.cardioNaTabela));
});

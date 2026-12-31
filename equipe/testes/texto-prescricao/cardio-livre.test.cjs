'use strict';
// Leitor do treino por texto: cardio do dia sem os dois-pontos, depois do "Como fazer" e com "Cardio" como título. Só dados fictícios.
// Uso: node equipe/testes/texto-prescricao/cardio-livre.test.cjs
const assert = require('node:assert/strict'), {test} = require('node:test');
const P = require('../../../tools/treino-texto/parser.js');
const TAB = '| Exercício | Séries | Repetições | Descanso |\n|---|---|---|---|\n| Supino Reto | 3 | 10 | 60 s |\n\n';
const D = (letra, depois = '', antes = '') => '### DIA ' + letra + ' — X\n\n' + antes + '\n\n' + TAB + depois + '\n\n';
const cards = r => r.dias.map(d => d.exercicios.filter(e => e.cardio).map(e => [e.nome, e.duracaoMin / 60, e.comoFazer]));
const avisos = r => r.avisos.filter(a => a.nivel !== 'info').map(a => a.texto);
const um = linha => { const r = P.analisar(D('A', linha) + D('B')); assert.equal(r.cardio, null, linha); assert.deepEqual(r.dias[1].exercicios.length, 1, linha); return {c: cards(r)[0], a: avisos(r)}; };

test('formas sem os dois-pontos', () => {
  for (const l of ['Cardio 20 minutos', 'Cardio — 20 minutos', 'Cardio - 20 min', '- Cardio 20 minutos', '20 minutos de cardio', 'Cardio pós-treino 20 min', '### Cardio 20 minutos', '**Cardio** 20 minutos']) assert.deepEqual(um(l), {c: [['Cardio', 20, '']], a: []}, l);
  for (const l of ['Cardio esteira 20 minutos', 'Cardio (esteira) 20 min', 'Cardio (esteira, 20 min)', 'Cardio na esteira por 20 minutos', 'Cardio de 20 minutos na esteira', '20 minutos de cardio na esteira', '20 min de esteira',
    'Esteira 20 minutos', 'Esteira: 20 minutos', 'Cardio final: esteira 20 min', '5. Cardio: esteira 20 minutos']) assert.deepEqual(um(l), {c: [['Esteira', 20, '']], a: []}, l);
  assert.deepEqual(um('Esteira — 20 min, ritmo leve').c, [['Esteira', 20, 'Ritmo leve']]);
});
test('o que não é cardio prescrito não vira card', () => {
  for (const l of ['Cardio semanal 90 minutos', 'Cardio informado 20 minutos', 'Cardio não', 'Sem cardio', 'Cardiorrespiratório 20 min', 'Aquecimento: esteira 5 minutos', 'Caminhada do fazendeiro 1 min', 'Descanse 2 min entre exercícios']) assert.deepEqual(um(l), {c: [], a: []}, l);
  for (const antes of ['Aquecimento:\n- Esteira 5 minutos', 'Aquecimento\n\nEsteira 5 minutos', 'Aquecimento\nPolichinelo\nEsteira 5 minutos']) assert.deepEqual([cards(P.analisar(D('A', '', antes))), avisos(P.analisar(D('A', '', antes)))], [[[]], []], antes);
  const r = P.analisar(D('A', 'Esteira 20 minutos', 'Aquecimento: esteira 5 minutos')); assert.deepEqual(cards(r), [[['Esteira', 20, '']]]);
});
test('na dúvida, avisa', () => {
  const antes = P.analisar(D('A', '', 'Esteira 5 minutos')); assert.deepEqual(cards(antes), [[]]); assert.match(avisos(antes).join(), /parece cardio, mas não virou card/);
  assert.match(um('Cardio na esteira').a.join(), /não tem tempo/);
  const dois = um('Cardio: esteira 10 min\nCardio: bike 10 min'); assert.deepEqual(dois.c, [['Esteira', 10, '']]); assert.match(dois.a.join(), /mais de um cardio/);
});
test('depois do "Como fazer", com ou sem linha em branco', () => {
  for (const sep of ['\n\n', '\n']) for (const l of ['Cardio: esteira — 15 minutos', 'Cardio esteira 15 minutos']) {
    const r = P.analisar(D('A', 'Como fazer e observações:\n\n- Supino Reto: desça devagar.' + sep + l) + D('B'));
    assert.deepEqual([cards(r), avisos(r), r.dias[0].exercicios[0].comoFazer], [[[['Esteira', 15, '']], []], [], 'desça devagar.'], JSON.stringify(sep) + l);
  }
});
test('"Cardio" como título em cada dia: cada dia com o seu', () => {
  for (const h of ['Cardio\n', '#### Cardio\n\n', 'Cardio:\n', '**Cardio**\n\n']) {
    const r = P.analisar(D('A', h + '- Modalidade: esteira\n- Tempo: 15 minutos') + D('B', h + 'Bicicleta 20 minutos') + D('C'));
    assert.deepEqual([cards(r), r.cardio, avisos(r)], [[[['Esteira', 15, '']], [['Bicicleta', 20, '']], []], null, []], h);
  }
});
test('seção geral no fim e cardio no topo continuam valendo para todos os dias', () => {
  for (const h of ['### Cardio', '### 5. Cardio e aplicação', 'Cardio']) { const r = P.analisar(D('A') + D('B') + h + '\n\nEsteira por 15 minutos.\n'); assert.deepEqual([cards(r), r.cardio.modalidade, r.cardio.duracaoMin], [[[], []], 'Esteira', 900], h); }
  assert.equal(P.analisar(D('A') + D('B') + '### 5. Cardio — 15 minutos\n').cardio.duracaoMin, 900);
  const t = P.analisar('### Maria Exemplo\n\nCardio 20 minutos\nObjetivo: saúde\n\n' + D('A')); assert.deepEqual([t.cardio.duracaoMin, t.perfil.objetivo], [1200, 'saúde']);
  const i = P.analisar('### Maria Exemplo\n\nCardio informado 20 minutos\nObjetivo: saúde\n\n' + D('A')); assert.deepEqual([i.cardio, i.perfil.objetivo], [null, 'saúde']);
});

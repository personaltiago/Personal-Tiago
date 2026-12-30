'use strict';
// Leitor do treino por texto: tabela com "Séries" e "Repetições" em colunas separadas. Só dados fictícios.
// Uso: node equipe/testes/texto-prescricao/colunas-separadas.test.cjs
const assert = require('node:assert/strict'), {test} = require('node:test'), fs = require('node:fs'), path = require('node:path');
const P = require('../../../tools/treino-texto/parser.js');
const ler = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const tabela = (cab, ...linhas) => P.analisar('### DIA A — Teste\n\n| ' + cab + ' |\n|' + '---|'.repeat(cab.split('|').length) + '\n' + linhas.map(l => '| ' + l + ' |').join('\n') + '\n');
const um = (cab, linha) => { const r = tabela(cab, linha), e = r.dias[0].exercicios[0]; return {...e, avisos: r.avisos.filter(a => a.nivel !== 'info').map(a => a.texto)}; };
const PADRAO = 'Exercício | Séries | Repetições | Descanso';

test('texto inteiro: séries, repetições e descanso de cada exercício, sem aviso', () => {
  const r = P.analisar(ler('colunas-separadas.md'));
  assert.deepEqual(r.dias.map(d => d.exercicios.filter(e => !e.cardio).map(e => [e.series, e.repeticoes, e.descansoMin, e.descansoMax])), [
    [['4', '8-12', 75, 75], ['3', '10-15', 60, 60], ['1', '12-20 por lado', 45, 45]], [['2', '8-12', 75, 75], ['2', '12-15', 60, 60]]]);
  assert.deepEqual(r.avisos.filter(a => a.nivel !== 'info'), []);
});
test('tabela copiada da tela (tabulação)', () => {
  const e = P.analisar('DIA A — Pernas\nExercício\tSéries\tRepetições\tDescanso\nAgachamento Livre\t3\t10\t60 s\n').dias[0].exercicios[0];
  assert.deepEqual([e.series, e.repeticoes, e.descansoMax], ['3', '10', 60]);
});
test('a ordem das colunas vem do cabeçalho; "Reps" também vale', () => {
  const e = um('Exercício | Reps | Séries | Carga | Intervalo', 'Supino | 8–12 | 3 | 20 kg | 1 min');
  assert.deepEqual([e.series, e.repeticoes, e.carga, e.descansoMax, e.avisos], ['3', '8-12', '20 kg', 60, []]);
});
test('sem coluna de descanso, as repetições não viram descanso', () => {
  const e = um('Exercício | Séries | Repetições', 'Supino | 3 | 8–12');
  assert.deepEqual([e.series, e.repeticoes, e.descansoMin, e.descansoMax], ['3', '8-12', 0, 0]);
});
test('número de séries: formas aceitas, e o que não é número avisa sem inventar', () => {
  for (const [celula, esperado] of [['2', '2'], ['02', '2'], ['2x', '2'], ['2 séries', '2'], ['1 série', '1'], ['12', '12'], ['', ''], ['—', ''], ['0', ''], ['2–3', '']]) {
    const e = um(PADRAO, 'Supino | ' + celula + ' | 8–12 | 60 s');
    assert.equal(e.series, esperado, celula); assert.equal(e.repeticoes, '8-12'); assert.equal(e.avisos.length, esperado ? 0 : 1, celula);
  }
  assert.match(um(PADRAO, 'Supino | 3 | — | 60 s').avisos[0], /sem repetições/);
});
test('cardio na tabela continua cardio; exercício com nome parecido, não', () => {
  const c = um(PADRAO, 'Esteira | 1 | 12 min | —'); assert.deepEqual([c.cardio, c.duracaoMin], [true, 720]);
  const a = um(PADRAO, 'Abdominal Bicicleta | 3 | 12–15 | 60 s'); assert.deepEqual([a.cardio, a.series, a.repeticoes], [false, '3', '12-15']);
});
test('coluna única "Séries × repetições" lê como antes', () => {
  const r = P.analisar(ler('exemplo-ficticio.md'));
  assert.deepEqual(r.dias[0].exercicios.map(e => [e.series, e.repeticoes]), [['2', '8-12 por perna'], ['3', '12-15'], ['3', '12-20']]);
  for (const cab of ['Séries × repetições', 'Séries x reps', 'Séries', 'Repetições']) {
    const e = um('Exercício | ' + cab + ' | Descanso', 'Supino | 3 × 8–12 | 60 s'); assert.deepEqual([e.series, e.repeticoes, e.avisos], ['3', '8-12', []], cab);
  }
});

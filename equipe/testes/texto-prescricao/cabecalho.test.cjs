'use strict';
// Leitor do treino por texto: cabeçalho com vários dados na mesma linha, nome com a fase no título e "Cardio informado". Só dados fictícios.
// Uso: node equipe/testes/texto-prescricao/cabecalho.test.cjs
const assert = require('node:assert/strict'), {test} = require('node:test');
const P = require('../../../tools/treino-texto/parser.js');
const dia = (linha = '') => '\n\n### DIA A — Pernas\n\n| Exercício | Séries × repetições | Descanso |\n|---|---|---|\n| Agachamento Livre | 3 × 10 | 60 s |\n\n' + linha + '\n\n### Orientações Gerais\n\n- Beba água.\n';
const ler = (cab, linha) => P.analisar(cab + dia(linha));
const campos = r => Object.fromEntries(Object.values(r.perfil.campos).map(x => [x.rotulo, x.valor]));
const avisos = r => r.avisos.filter(a => a.nivel !== 'info').map(a => a.texto);

test('vários dados na mesma linha: cada um no seu campo', () => {
  assert.deepEqual(campos(ler('Objetivo: emagrecimento, com saúde. Nível operacional: iniciante — sedentária. Frequência: 3 dias. Duração disponível: até 60 minutos. IMC: 27,5.')),
    {Objetivo: 'emagrecimento, com saúde', 'Nível operacional': 'iniciante — sedentária', 'Frequência': '3 dias', 'Duração disponível': 'até 60 minutos', IMC: '27,5'});
  for (const linha of ['Idade: 30 anos, Sexo: feminino, Peso: 70,5 kg, Altura: 1,65 m', 'Idade: 30 anos | Sexo: feminino | Peso: 70,5 kg | Altura: 1,65 m', 'Idade: 30 anos — Sexo: feminino — Peso: 70,5 kg — Altura: 1,65 m',
    '**Idade:** 30 anos • **Sexo:** feminino • **Peso:** 70,5 kg • **Altura:** 1,65 m', 'Idade: 30 anos  Sexo: feminino  Peso: 70,5 kg  Altura: 1,65 m']) {
    const p = ler(linha).perfil; assert.deepEqual([p.idade, p.sexo, p.peso, p.altura], ['30 anos', 'feminino', '70,5 kg', '1,65 m'], linha);
  }
});
test('um dado por linha sai como antes; texto livre não é cortado', () => {
  assert.deepEqual(campos(ler('Objetivo: hipertrofia. Foco: glúteos.\nNível: iniciante.')), {Objetivo: 'hipertrofia. Foco: glúteos.', 'Nível': 'iniciante.'});
  assert.deepEqual(campos(ler('Objetivo: chegar à meta: 5 km')), {Objetivo: 'chegar à meta: 5 km'});
  assert.deepEqual(campos(ler('Frequência: 3 dias. Duração do Cardio: 15 min')), {'Frequência': '3 dias. Duração do Cardio: 15 min'});
  assert.deepEqual(campos(ler('Observações: dor no joelho. Peso: usar leve.')), {'Observações': 'dor no joelho. Peso: usar leve.'});
  assert.deepEqual(campos(ler('Nível: iniciante. Observações: dor. Peso: usar leve.')), {'Nível': 'iniciante', 'Observações': 'dor. Peso: usar leve'});
});
test('nome com a fase no título', () => {
  for (const cab of ['### Maria Exemplo da Silva — FASE 2', '### Maria Exemplo da Silva - Fase 2', '### Maria Exemplo da Silva (Fase 2)', '### Maria Exemplo da Silva FASE II', '### Fase 2 — Maria Exemplo da Silva',
    '### Maria Exemplo da Silva', 'Aluna: Maria Exemplo da Silva — Fase 2', 'Aluna: Maria Exemplo da Silva. Idade: 30 anos. Objetivo: saúde', 'Nome: Maria Exemplo da Silva']) assert.equal(ler(cab).nome, 'Maria Exemplo da Silva', cab);
  for (const cab of ['### Treino feminino — Fase 2', '### Hipertrofia feminina — Fase 2', '### Fase 2', '### Plano de 3 dias', '### Resumo geral — 3 dias']) assert.equal(ler(cab).nome, '', cab);
  assert.equal(ler('### Davi Mesquita Lima').nome, 'Davi Mesquita Lima'); assert.equal(ler('### Maria Semana Dias').nome, 'Maria Semana Dias');
});
test('"Cardio informado" não vira card; "Cardio:" com tempo no cabeçalho vira', () => {
  const x = ler('Nível: iniciante. Cardio informado: 10–15 minutos.'); assert.equal(x.cardio, null); assert.match(avisos(x).join(), /cabeçalho informa cardio/);
  const y = ler('Cardio informado: 10–15 minutos', 'Cardio: esteira — 15 minutos'); assert.equal(y.cardio, null); assert.deepEqual(avisos(y), []);
  assert.deepEqual(y.dias[0].exercicios.filter(e => e.cardio).map(e => [e.nome, e.duracaoMin]), [['Esteira', 900]]);
  const z = ler('Cardio: esteira 20 minutos'); assert.deepEqual([z.cardio.modalidade, z.cardio.duracaoMin], ['Esteira', 1200]);
  assert.equal(ler('Cardio: 20 minutos').cardio.modalidade, 'Cardio'); assert.deepEqual(avisos(ler('Cardio informado: não')), []);
});

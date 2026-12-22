'use strict';
const assert = require('assert');
const { somarMeses, proximaTrocaTreino } = require('./logica.cjs');
const nao = () => false;
const casos = [
  ['16/12 + 3 meses', () => assert.strictEqual(somarMeses('2026-12-16', 3), '2027-03-16')],
  ['31/01 + 1 mês (sem bissexto)', () => assert.strictEqual(somarMeses('2027-01-31', 1), '2027-02-28')],
  ['31/01 + 1 mês (bissexto)', () => assert.strictEqual(somarMeses('2028-01-31', 1), '2028-02-29')],
  ['virada de ano', () => assert.strictEqual(somarMeses('2026-11-30', 3), '2027-02-28')],
  ['cadência 0 = sem lembrete', () => assert.strictEqual(proximaTrocaTreino({ planos: [{ id: 'a', startDate: '2026-12-16' }], cadenciaMeses: 0, hoje: '2026-12-22', arquivada: nao }), null)],
  ['sem ficha', () => assert.strictEqual(proximaTrocaTreino({ planos: [], cadenciaMeses: 3, hoje: '2026-12-22', arquivada: nao }), null)],
  ['usa a ficha mais recente', () => assert.strictEqual(proximaTrocaTreino({ planos: [{ id: 'a', startDate: '2026-09-01' }, { id: 'b', startDate: '2026-12-16' }], cadenciaMeses: 3, hoje: '2026-12-22', arquivada: nao }).fichaId, 'b')],
  ['ignora ficha arquivada', () => assert.strictEqual(proximaTrocaTreino({ planos: [{ id: 'a', startDate: '2026-09-01' }, { id: 'b', startDate: '2026-12-16', archived: true }], cadenciaMeses: 3, hoje: '2026-12-22', arquivada: p => p.archived === true }).fichaId, 'a')],
  ['ignora data inválida', () => assert.strictEqual(proximaTrocaTreino({ planos: [{ id: 'a', startDate: '' }], cadenciaMeses: 3, hoje: '2026-12-22', arquivada: nao }), null)],
  ['vence no dia = atrasado', () => assert.strictEqual(proximaTrocaTreino({ planos: [{ id: 'a', startDate: '2026-09-22' }], cadenciaMeses: 3, hoje: '2026-12-22', arquivada: nao }).atrasado, true)],
  ['ainda não vence', () => assert.strictEqual(proximaTrocaTreino({ planos: [{ id: 'a', startDate: '2026-12-16' }], cadenciaMeses: 3, hoje: '2026-12-22', arquivada: nao }).atrasado, false)],
];
let falhas = 0;
for (const [nome, f] of casos) { try { f(); console.log('ok  ', nome); } catch (e) { falhas++; console.log('FALHA', nome, e.message); } }
console.log(`${casos.length - falhas}/${casos.length} casos passaram`);
process.exit(falhas ? 1 : 0);

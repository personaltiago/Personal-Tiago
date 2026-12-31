'use strict';
// Confere a correção por área "professor-treino-texto-cardio" (agenda-patch/2, professor/exercicios): no "Importar treino por texto", a linha
// "Cardio: esteira — 15 minutos" de cada dia vira o card de cardio daquele dia. Só ap-treino-texto (leitor e aviso da revisão).
// Parte do bloco deixado por professor-treino-texto-colunas (#453). Assinada (#454); não regrava o pacote.
// Uso: node tools/treino-texto-cardio/gerar.cjs. Os testes usam montar(), que não grava nada.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
const id = 'ap-treino-texto', ANTES = '53793b4aa54ce1c409759117ae9567db50e6a6e632367783ba822a967605e112';
const NOME = 'AgendaPersonal-Professor-Treino-Texto-Cardio-Para-Revisar.agenda.json';
const COLUNAS = 'AgendaPersonal-Professor-Treino-Texto-Colunas-Para-Revisar.agenda.json';
// tools/treino-texto/ seguiu adiante (dados do cabeçalho): montar() devolve o pacote registrado, com a integridade conferida.
function montar() {
  const patch = L.lerJson(path.join(L.RAIZ, NOME)), c = patch.changes[0];
  assert.equal(patch.changes.length, 1); assert.equal(c.id, id); assert.equal(c.before, ANTES); assert.equal(c.after, L.sha256(c.content));
  return patch;
}
module.exports = {montar, NOME, COLUNAS};
if (require.main === module) {
  const c = montar().changes[0], bytes = fs.readFileSync(path.join(L.RAIZ, NOME));
  console.log(NOME, L.sha256(bytes), bytes.length, 'bytes'); console.log(id, c.before, '->', c.after);
}

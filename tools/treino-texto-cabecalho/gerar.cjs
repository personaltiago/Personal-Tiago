'use strict';
// Confere a correção por área "professor-treino-texto-cabecalho" (agenda-patch/2, professor/exercicios): no "Importar treino por texto", o
// cabeçalho com vários dados na mesma linha, o nome com a fase no título e o "Cardio informado". Só ap-treino-texto, e nele só o leitor.
// Parte do bloco deixado por professor-treino-texto-cardio (#454). Assinada (#456); não regrava o pacote.
// Uso: node tools/treino-texto-cabecalho/gerar.cjs. Os testes usam montar(), que não grava nada.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
const id = 'ap-treino-texto', ANTES = '7709a64981dbaf6752d1dd6dbc68bb91192ddd7bdaa90a5ff85db743f8c39333';
const NOME = 'AgendaPersonal-Professor-Treino-Texto-Cabecalho-Para-Revisar.agenda.json';
const CARDIO = 'AgendaPersonal-Professor-Treino-Texto-Cardio-Para-Revisar.agenda.json';
// tools/treino-texto/ seguiu adiante (cardio sem dois-pontos): montar() devolve o pacote registrado, com a integridade conferida.
function montar() {
  const patch = L.lerJson(path.join(L.RAIZ, NOME)), c = patch.changes[0];
  assert.equal(patch.changes.length, 1); assert.equal(c.id, id); assert.equal(c.before, ANTES); assert.equal(c.after, L.sha256(c.content));
  return patch;
}
module.exports = {montar, NOME, CARDIO};
if (require.main === module) {
  const c = montar().changes[0], bytes = fs.readFileSync(path.join(L.RAIZ, NOME));
  console.log(NOME, L.sha256(bytes), bytes.length, 'bytes'); console.log(id, c.before, '->', c.after);
}

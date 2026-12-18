'use strict';
const assert = require('node:assert/strict');
module.exports = function trocar(html, antes, depois) {
  assert.equal(html.split(antes).length, 2, 'Trecho ausente ou repetido: ' + antes);
  return html.replace(antes, () => depois);
};

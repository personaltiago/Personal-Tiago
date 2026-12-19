'use strict';
// Pacote completo. Nenhum dos dois blocos está em UpdateAreaPatch.RULES.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const alunos = require('./retomada-389/alunos.cjs');
const painel = require('./retomada-389/painel.cjs');
const conferencia = require('./retomada-389/conferencia.cjs');
const ARQUIVO = 'AgendaPersonal-1.12.389-Retomada-e-Conferencia-Para-Revisar.agenda.json';
const BASE = '7b08d7240621a52c0af951cf6646275de69efb5ee9117d6b8678719f6b2c7cc3';
function gerar(base) {
  assert.equal(base.version, '1.12.388');
  assert.equal(base.sequence, 494);
  assert.ok(!base.agendaSignature);
  assert.equal(lib.sha256(JSON.stringify(base)), BASE);
  const files = {...base.files};
  files['professor.html'] = painel(alunos(files['professor.html']));
  files['index.html'] = conferencia(files['index.html']);
  return {...base, version:'1.12.389', sequence:495, files,
    notes: 'Professor • Ao voltar ao painel, a agenda evita repetir o desenho da tela e monta a lista de alunos quando ela é aberta. Na Conferência, aparecem cinco instalações, incluindo a versão em uso. Toque em “Ver histórico completo” para consultar os outros registros.',
    update: {category:'general', title:'Retomada do painel e histórico de atualizações',
      summary:'Reduz o trabalho ao voltar ao painel. Mostra cinco instalações com opção de consultar o histórico completo.'}};
}
function referencia() {
  return lib.referenciaEfetiva(require('../equipe/canonico/manifesto.json'));
}
if (require.main === module) {
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(path.join(lib.RAIZ, ARQUIVO), json, {flag:'wx'});
  console.log(ARQUIVO, lib.sha256(json), Buffer.byteLength(json));
}
module.exports = {gerar, referencia, ARQUIVO};

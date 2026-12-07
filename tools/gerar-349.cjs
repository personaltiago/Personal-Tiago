'use strict';
// Gera o 1.12.349 / 455 (sem assinatura) a partir da referência 1.12.348 / 454 (assinada).
// Um só bloco novo em professor.html: ap-limite-agenda-aviso (tools/aviso-limite-349/aviso.js): aviso quando a agenda passa de 6 MB (limite de 8 MB do servidor).
// Pedido do Tiago, 06/12/2026 ("Bora continuar a arrumar": AP-013 da auditoria). Reverter = reinstalar o 1.12.348.
// Uso: node tools/gerar-349.cjs [pacote-1.12.348.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.349', SEQUENCE = 455, BASE_VERSION = '1.12.348';
const BASE_SHA = '77259c364429cab591d9a91f206c757ad65694569373465528f4249d370e72e3';
const TITLE = 'Aviso antes de a agenda atingir o limite';
const SUMMARY = 'Avisa quando a agenda passar de 6 MB (limite de 8 MB para salvar na conta).';
const NOTES = 'Professor: faixa de aviso quando a agenda enviada à conta passa de 6 MB, mostrando o tamanho (limite do servidor: 8 MB). Só observa o tamanho; não muda o envio nem os dados. Inclui tudo do 1.12.348.';
const BLOCO = fs.readFileSync(path.join(__dirname, 'aviso-limite-349', 'aviso.js'), 'utf8');
assert.ok(!BLOCO.includes('</script'));
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.347');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files };
  const prof = files['professor.html'];
  assert.equal(prof.split('id="ap-limite-agenda-aviso"').length, 1);
  assert.equal(prof.split('</body>').length, 2, 'professor.html: </body> esperado uma vez');
  const cut = prof.lastIndexOf('</body>');
  files['professor.html'] = prof.slice(0, cut) + '<script id="ap-limite-agenda-aviso">' + BLOCO + '</script>' + prof.slice(cut);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.348-Convite-Pet-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.349-Limite-Agenda-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

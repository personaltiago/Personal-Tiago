'use strict';
// Gera o 1.12.349 / 455 (sem assinatura) a partir da referência 1.12.348 / 454 (assinada).
// Um só bloco novo em index.html (aluno): ap-sem-importar-pdf (tools/sem-importar-pdf-349/sem-pdf.js). Pedido do Tiago, 07/12/2026: o aluno não pode anexar PDF.
// Uso: node tools/gerar-349.cjs [pacote-1.12.348.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.349', SEQUENCE = 455, BASE_VERSION = '1.12.348';
const BASE_SHA = '77259c364429cab591d9a91f206c757ad65694569373465528f4249d370e72e3';
const TITLE = 'Aluno não importa mais PDF';
const SUMMARY = 'Some o botão de importar PDF da Evolução do aluno; as avaliações chegam pelo professor.';
const NOTES = 'Aluno: a tela de Evolução (Avaliações corporais) não tem mais nenhum botão para importar PDF, a escolha de arquivo foi desativada e os textos foram ajustados. As avaliações continuam chegando pelo professor e o que o aluno já importou antes continua guardado e visível. Não mexe no professor, no descanso, nos alarmes, nas notificações nem nos dados. Inclui tudo do 1.12.348.';
const BLOCO = fs.readFileSync(path.join(__dirname, 'sem-importar-pdf-349', 'sem-pdf.js'), 'utf8');
assert.ok(!BLOCO.includes('</script'));
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.348');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files };
  const idx = files['index.html'];
  assert.equal(idx.split('id="ap-sem-importar-pdf"').length, 1);
  const fim = '</script></body></html>';
  const cut = idx.lastIndexOf(fim);
  assert.ok(cut > 0 && idx.length - (cut + fim.length) < 4, 'index.html: fim da página inesperado');
  files['index.html'] = idx.slice(0, cut + '</script>'.length) + '<script id="ap-sem-importar-pdf">' + BLOCO + '</script>' + idx.slice(cut + '</script>'.length);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.348-Convite-Pet-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

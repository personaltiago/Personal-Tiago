'use strict';
// Gera o pacote 1.12.362 (sem assinatura) a partir do 1.12.361 (referência assinada, execução 48224474205).
// Pedido do Tiago (09/12/2026 00:18, "Pode corrigir então"), depois de ver o PDF de uma avaliação real: o guia do professor mostrava o
// peso com arredondamento diferente do relatório (ex.: 42,6 kg no guia e 42,7 kg em "Leitura dos indicadores") e "42,6 kg está 0,5 kg
// acima de 42,2 kg" (a conta mostrada dá 0,4). Causa: o guia usava toFixed (42,65 é 42,6499… em ponto flutuante); o relatório usa
// Intl.NumberFormat pt-BR. Muda só o bloco ap-relatorio-professor de avaliacoes.html: fmt (motor) e br (guia) passam a usar o mesmo
// Intl pt-BR do relatório (tools/relatorio-professor-362/). Cálculos, regras, textos e todo o resto iguais.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');

const VERSION = '1.12.362', SEQUENCE = 468, BASE_VERSION = '1.12.361', BASE_SEQUENCE = 467;
const BASE_SHA = '3b60cfbdd6046ca621736caec6ed18c4edcc8022583e8ed06c85a4e8c5f675dd';
const TITLE = 'Avaliação: mesmo arredondamento no guia do professor';
const SUMMARY = 'O guia do professor no PDF mostra os números com o mesmo arredondamento do resto do relatório.';
const NOTES = 'Professor, PDF da avaliação física, versão do professor: as páginas do guia ("Como ler esta avaliação", "Como explicar ao aluno" e "O que cada número quer dizer") passam a arredondar os números do mesmo jeito que o resto do relatório. Antes, um peso como 42,65 kg aparecia como 42,6 kg no guia e 42,7 kg em "Leitura dos indicadores", e a diferença até o limite do IMC não fechava com os números mostrados. Nenhum cálculo muda. Não muda o PDF do aluno além desse arredondamento, os dados, a sincronização, o descanso, os alarmes nem as notificações. Inclui tudo do 1.12.361.';

const ler = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const BLOCO_ANTES = ler('relatorio-professor-357/relatorio-professor.js') + '\n' + ler('relatorio-professor-358/guia-pdf.js');
const BLOCO_DEPOIS = ler('relatorio-professor-362/relatorio-professor.js') + '\n' + ler('relatorio-professor-362/guia-pdf.js');
assert.ok(!/<\/script/i.test(BLOCO_DEPOIS));

function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.361');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  const velho = '<script id="ap-relatorio-professor">' + BLOCO_ANTES + '</script>';
  assert.equal(files['avaliacoes.html'].split(velho).length, 2, 'bloco ap-relatorio-professor (1.12.361) não encontrado uma vez');
  files['avaliacoes.html'] = files['avaliacoes.html'].replace(velho, () => '<script id="ap-relatorio-professor">' + BLOCO_DEPOIS + '</script>');
  for (const f of ['index.html', 'professor.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.361-Sem-Compartilhar-Relatorio-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.362-Arredondamento-Guia-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json, { flag: 'wx' });
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

'use strict';
// Gera o pacote 1.12.358 (sem assinatura) a partir do 1.12.357 (referência assinada, execução 48053636282).
// Pedido do Tiago (08/12/2026 08:05 e 08:26): letra maior nas páginas do professor do PDF da avaliação, para ler durante a conversa,
// "nem que aumente um pouco de página". Muda só a folha de estilos do guia (fim de pdf-page-layout-source, em avaliacoes.html):
// cada tamanho de letra do guia é multiplicado por --apg-z, que vale 1,6 nas seções do professor (classe apg-prof, posta pelo
// guia-pdf.js no bloco ap-relatorio-professor, para valer também nas folhas de continuação); o resumo do guia vira uma coluna só. A página do aluno ("Entendendo sua avaliação") e todo o resto ficam iguais. A paginação do app quebra as páginas que
// passarem do tamanho, como já fazia.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');

const VERSION = '1.12.358', SEQUENCE = 464, BASE_VERSION = '1.12.357', BASE_SEQUENCE = 463;
const BASE_SHA = '791502a818334421e9f3a6adf8ebc7eac01e2a92787b207d269f4730fdd7ed79';
const TITLE = 'Avaliação: letra maior no guia do professor';
const SUMMARY = 'Letra maior nas páginas do professor do PDF da avaliação, para ler durante a conversa.';
const NOTES = 'Professor, relatório da avaliação física, versão do professor: as páginas "Como ler esta avaliação", "Como explicar ao aluno" e "O que cada número quer dizer" usam letra cerca de 60% maior, e o resumo do guia fica em uma coluna só, para ler durante a conversa com o aluno. O PDF do professor pode ficar com algumas páginas a mais. A versão do aluno não muda. Não muda cálculos, dados, o app do aluno, o descanso, os alarmes nem as notificações. Inclui tudo do 1.12.357.';

const CSS_ANTES = fs.readFileSync(path.join(__dirname, 'relatorio-professor-357', 'guia-pdf.css'), 'utf8').trim();
const CSS_DEPOIS = fs.readFileSync(path.join(__dirname, 'relatorio-professor-358', 'guia-pdf.css'), 'utf8').trim();
assert.ok(!/<\/style/i.test(CSS_DEPOIS));
const MOTOR = fs.readFileSync(path.join(__dirname, 'relatorio-professor-357', 'relatorio-professor.js'), 'utf8');
const BLOCO_ANTES = MOTOR + '\n' + fs.readFileSync(path.join(__dirname, 'relatorio-professor-357', 'guia-pdf.js'), 'utf8');
const BLOCO_DEPOIS = MOTOR + '\n' + fs.readFileSync(path.join(__dirname, 'relatorio-professor-358', 'guia-pdf.js'), 'utf8');
assert.ok(!/<\/script/i.test(BLOCO_DEPOIS));

function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.357');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  const h = files['avaliacoes.html'];
  const velho = '\n' + CSS_ANTES + '</style>';
  assert.equal(h.split(velho).length, 2, 'estilos do guia (1.12.357) não encontrados uma vez');
  let novo = h.replace(velho, () => '\n' + CSS_DEPOIS + '</style>');
  // seções do professor marcadas com apg-prof (guia-pdf.js), para a letra maior valer também nas folhas de continuação
  const blocoVelho = '<script id="ap-relatorio-professor">' + BLOCO_ANTES + '</script>';
  assert.equal(novo.split(blocoVelho).length, 2, 'bloco ap-relatorio-professor (1.12.357) não encontrado uma vez');
  novo = novo.replace(blocoVelho, () => '<script id="ap-relatorio-professor">' + BLOCO_DEPOIS + '</script>');
  files['avaliacoes.html'] = novo;
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.357-Guia-Professor-E-Fotos-Leves-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.358-Guia-Professor-Letra-Maior-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

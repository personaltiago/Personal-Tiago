'use strict';
// Gera o 1.12.347 / 452 (sem assinatura) a partir da referência 1.12.345 / 451 (assinada).
// Troca o conteúdo do bloco ap-render-leve (professor.html): agora também pula Painel/Mais e Reposições quando não estão abertos.
// Pedido do Tiago, 06/12/2026 21:43 ("Pode") depois da medição com CPU 4x mais lenta (salvamento 7 s -> 1,4 s). Reverter = reinstalar o 1.12.346.
// Uso: node tools/gerar-347.cjs [pacote-1.12.346.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.347', SEQUENCE = 453, BASE_VERSION = '1.12.346';
const BASE_SHA = 'a6f5f8e3706e39ee206167c011da3116a7b9fa26fdb0cd90b56a2ca492f11e7f';
const TITLE = 'Salvar ainda mais rápido com muitos alunos';
const SUMMARY = 'Painel e Reposições também só são redesenhados quando abertos.';
const NOTES = 'Desempenho: o Painel e as Reposições também deixam de ser redesenhados a cada salvamento quando não estão abertos (já valia para Semana, Disponibilidade, Treinos, Financeiro e Hoje). O cabeçalho do professor, o ponto de notificação e o selo de mensalidades continuam atualizados. Não muda dados, visual, descanso, alarmes nem notificações. Inclui tudo do 1.12.346 e deve ser instalado no lugar dele.';
const LEVE = fs.readFileSync(path.join(__dirname, 'render-leve-347', 'render-leve.js'), 'utf8');
assert.ok(!LEVE.includes('</script'));
function trocarBloco(html, id, novo, nome) {
  const abre = '<script id="' + id + '">', ini = html.indexOf(abre);
  assert.equal(html.split(abre).length, 2, nome + ': bloco ' + id + ' esperado uma vez');
  const fim = html.indexOf('</script>', ini);
  assert.ok(fim > ini);
  return html.slice(0, ini) + abre + novo + html.slice(fim);
}
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é a referência 1.12.343');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files };
  files['professor.html'] = trocarBloco(files['professor.html'], 'ap-render-leve', LEVE, 'professor.html');
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.346-Busca-Leve-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.347-Painel-Leve-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

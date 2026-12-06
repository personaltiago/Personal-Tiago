'use strict';
// Gera o 1.12.343 / 449 (sem assinatura) a partir da referência 1.12.342 / 448 (assinada em 06/12/2026, SHA-256 do conteúdo conferido).
// Muda só o bloco ap-evolucao-relatorio (index.html): na tela Resumo da Evolução, o anel "Evolução geral" e a frase do troféu
// (antes em branco) passam a ser desenhados, e "% Gordura" deixa de ficar sobreposto aos números. Pedido do Tiago, 06/12/2026 18:49
// ("inventa alguma coisa, alguma frase" para o troféu; "Tá, pode ser" para o anel e a frase propostos).
// Não muda: devedores, relatório compartilhado, descanso, alarmes, notificações, Firebase, login, mascotes.
// Reverter = reinstalar o 1.12.342 assinado.
// Uso: node tools/gerar-343.cjs [pacote-1.12.342.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.343', SEQUENCE = 449, BASE_VERSION = '1.12.342';
const BASE_SHA = '8b50f5032752356459e0dbb587abd9bae612a1385c07beb6150b8cbcc65219b7';
const TITLE = 'Resumo da evolução com anel e frase do troféu';
const SUMMARY = 'Na tela Resumo da Evolução, o anel Evolução geral e a frase do troféu passam a aparecer.';
const NOTES = 'Resumo da evolução: o anel "Evolução geral" mostra quanto a massa magra subiu menos quanto a massa gorda subiu (em %, comparando com a avaliação inicial ou a anterior) e o troféu ganha uma frase conforme o resultado. Também corrige o texto "% Gordura", que ficava por cima dos números. Não muda mais nada. Inclui tudo do 1.12.342 e deve ser instalado no lugar dele.';
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é a referência 1.12.342');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const pkg = { ...base, files: { ...base.files } };
  const html = pkg.files['index.html'];
  const abre = '<script id="ap-evolucao-relatorio">', ini = html.indexOf(abre), fim = html.lastIndexOf('</script></body></html>');
  assert.equal(html.split(abre).length, 2, 'bloco ap-evolucao-relatorio esperado uma vez');
  assert.ok(ini > 0 && fim > ini && html.slice(fim + '</script></body></html>'.length).trim() === '', 'o bloco deve ser o último do index.html');
  const ui = require('./evolucao-342/evolucao.cjs').montarUi();
  pkg.files['index.html'] = html.slice(0, ini) + abre + ui + html.slice(fim);
  return { ...pkg, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.342-Evolucao-E-Devedores-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.343-Resumo-Anel-E-Trofeu-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

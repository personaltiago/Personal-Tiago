'use strict';
// Gera o 1.12.346 / 452 (sem assinatura) a partir da referência 1.12.345 / 451 (assinada).
// Um só bloco novo em professor.html: ap-busca-debounce (tools/busca-debounce-346/busca.js): pesquisas esperam 200 ms de pausa antes de redesenhar a lista.
// Pedido do Tiago, 06/12/2026 21:10 ("vamos continuar com o resto ... esse app tem que ficar bom"), depois de eu apontar as pesquisas sem debounce. Reverter = reinstalar o 1.12.345.
// Uso: node tools/gerar-346.cjs [pacote-1.12.345.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.346', SEQUENCE = 452, BASE_VERSION = '1.12.345';
const BASE_SHA = '97c83f9c55f58b759c207ef19ba090f35900b06a7711f29c8ea3d16e38b97ac2';
const TITLE = 'Pesquisas mais leves';
const SUMMARY = 'As caixas de pesquisa deixam de redesenhar a lista a cada letra.';
const NOTES = 'Desempenho: as pesquisas (alunos, financeiro, treinos, exercícios) esperam uma pequena pausa na digitação e redesenham a lista uma única vez, em vez de a cada letra. Não muda o resultado da pesquisa, o visual, os dados, descanso, alarmes nem notificações. Inclui tudo do 1.12.345 e deve ser instalado no lugar dele.';
const LEVE = fs.readFileSync(path.join(__dirname, 'busca-debounce-346', 'busca.js'), 'utf8');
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
  const fimPagina = '</body>';
  const prof = files['professor.html'];
  assert.equal(prof.split('id="ap-busca-debounce"').length, 1);
  assert.equal(prof.split(fimPagina).length, 2, 'professor.html: </body> esperado uma vez');
  const cut = prof.lastIndexOf(fimPagina);
  files['professor.html'] = prof.slice(0, cut) + '<script id="ap-busca-debounce">' + LEVE + '</script>' + prof.slice(cut);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.345-Render-Leve-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.346-Busca-Leve-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

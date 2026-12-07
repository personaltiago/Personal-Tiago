'use strict';
// Gera o 1.12.345 / 451 (sem assinatura) a partir da referência 1.12.344 / 450 (assinada).
// Um só bloco novo em professor.html: ap-render-leve (tools/render-leve-345/render-leve.js): o renderAll() deixa de redesenhar as telas
// Semana, Disponibilidade, Treinos, Financeiro e Hoje quando elas não estão abertas (o showScreen já as desenha ao entrar).
// Pedido do Tiago, 06/12/2026 20:26 ("pode continuar melhorando"), por causa do app ficar mais pesado a cada aluno. Reverter = reinstalar o 1.12.344.
// Uso: node tools/gerar-345.cjs [pacote-1.12.344.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.345', SEQUENCE = 451, BASE_VERSION = '1.12.344';
const BASE_SHA = 'fa92000810ec1c4d0ed43a5adcef4877a9ec60889600d6014b988328a148198b';
const TITLE = 'App do professor mais rápido com muitos alunos';
const SUMMARY = 'Salvar e navegar ficam bem mais rápidos quando há muitos alunos.';
const NOTES = 'Desempenho do app do professor: a cada salvamento, o app deixa de redesenhar as telas que não estão abertas (Semana, Disponibilidade, Treinos, Financeiro e Hoje); elas são desenhadas ao abrir. Com 300 alunos de teste o salvamento caiu de cerca de 1,2 s para 0,2 s no computador. Não muda dados, descanso, alarmes nem notificações. Inclui tudo do 1.12.344 e deve ser instalado no lugar dele.';
const LEVE = fs.readFileSync(path.join(__dirname, 'render-leve-345', 'render-leve.js'), 'utf8');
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
  assert.equal(prof.split('id="ap-render-leve"').length, 1);
  assert.equal(prof.split(fimPagina).length, 2, 'professor.html: </body> esperado uma vez');
  const cut = prof.lastIndexOf(fimPagina);
  files['professor.html'] = prof.slice(0, cut) + '<script id="ap-render-leve">' + LEVE + '</script>' + prof.slice(cut);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.344-Aviso-Evolucao-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.345-Render-Leve-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

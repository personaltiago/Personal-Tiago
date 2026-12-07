'use strict';
// Gera o 1.12.348 / 454 (sem assinatura) a partir do pacote 1.12.347 / 453 (PR #188, ainda não assinado).
// Um só bloco novo em index.html (aluno): ap-pet-convite (tools/pet-convite-348/convite.js): cartão "Quer um parceiro de treino?" para quem ainda não escolheu pet.
// Pedido do Tiago, 06/12/2026 ("eu quero que apareça essa mensagem ... se ela colocar que não vai ficar normal do jeito que tava"). Reverter = reinstalar o 1.12.347 (ou 1.12.346).
// Uso: node tools/gerar-348.cjs [pacote-1.12.347.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.348', SEQUENCE = 454, BASE_VERSION = '1.12.347';
const BASE_SHA = 'feaac4d8b0ce9cbf4b0e02e6270ad5112bc3230a67d3e196b694ed49d3134188';
const TITLE = 'Convite para escolher o pet';
const SUMMARY = 'Aluno novo vê um cartão convidando a escolher o pet; "Agora não" deixa tudo como estava.';
const NOTES = 'Aluno: quem ainda não escolheu um pet vê, no lugar do botão "+" do pet, um cartão "Quer um parceiro de treino?" com "Quero meu pet" (abre a escolha do pet de sempre) e "Agora não" (ou ×), que deixa o painel como estava e não pergunta de novo. Alunos que já têm pet não veem nada. Não mexe em descanso, alarmes, notificações, dados nem no professor. Inclui tudo do 1.12.347.';
const BLOCO = fs.readFileSync(path.join(__dirname, 'pet-convite-348', 'convite.js'), 'utf8');
assert.ok(!BLOCO.includes('</script'));
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.347');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files };
  const idx = files['index.html'];
  assert.equal(idx.split('id="ap-pet-convite"').length, 1);
  const fim = '</script></body></html>';
  const cut = idx.lastIndexOf(fim);
  assert.ok(cut > 0 && idx.length - (cut + fim.length) < 4, 'index.html: fim da página inesperado');
  files['index.html'] = idx.slice(0, cut + '</script>'.length) + '<script id="ap-pet-convite">' + BLOCO + '</script>' + idx.slice(cut + '</script>'.length);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.347-Painel-Leve-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.348-Convite-Pet-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };

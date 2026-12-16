'use strict';
// Gera o pacote 1.12.371 (sem assinatura) a partir da referência 1.12.369/475 (pacote completo 1.12.368 + complemento
// treino-texto-ficha-completa), montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (16/12/2026): "Publicar só a correção do treino como 1.12.371". Leva aos alunos a correção por área
// treino-abre-em-andamento (PR #278, assinada): ao tocar em Treino com treino iniciado nas últimas 4 horas, abre direto a lista
// de exercícios desse treino; a seta da lista volta para a seleção de treinos. NÃO inclui o 1.12.370 (cardio), que continua só
// proposto. Muda só ap-student-finish-control (index.html), com o mesmo texto da correção assinada. Nada fora dos blocos.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.371', SEQUENCE = 477, BASE_VERSION = '1.12.369', BASE_SEQUENCE = 475;
const TITLE = 'Treino: abre o treino em andamento';
const SUMMARY = 'Ao tocar em Treino com treino iniciado nas últimas 4 horas, abre direto esse treino.';
const NOTES = 'Treino (aluno): ao tocar em Treino com um treino iniciado nas últimas 4 horas, o app abre direto a lista de exercícios desse treino, com o tempo e o progresso salvos. A seta da lista volta para a seleção de treinos. Passado o prazo, a lista de treinos aparece como antes, e o treino continua salvo. Descanso, cronômetros e alarmes não mudam.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ANTES = 'ap-student-finish-control', ANTES_SHA = '775a2c1e1b6327783ee36f6bbc70cd9d78fb925d4e2d75f1376f2b377acb8821';
const DEPOIS_SHA = '891e61a0cc63adb124244a402a122bea5ab91fb3cc3735349b653298a5c25e69';
const RE = (tag, id) => new RegExp('(<' + tag + ' id="' + id + '"[^>]*>)([\\s\\S]*?)(</' + tag + '>)', 'g');
function bloco(html, tag, id) {
  const all = [...html.matchAll(RE(tag, id))];
  assert.equal(all.length, 1, id + ' precisa aparecer uma vez');
  return all[0][2];
}
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  const antes = bloco(files['index.html'], 'script', ANTES);
  assert.equal(sha(antes), ANTES_SHA, ANTES + ': o bloco na base não é o da referência 1.12.369');
  const trecho = fs.readFileSync(path.join(__dirname, 'treino-em-andamento-371', 'trecho.js'), 'utf8');
  const depois = antes.replace(/\n*$/, '') + '\n' + trecho;
  assert.equal(sha(depois), DEPOIS_SHA, ANTES + ': o texto novo não é o da correção assinada treino-abre-em-andamento');
  files['index.html'] = files['index.html'].replace(RE('script', ANTES), (_, a, __, c) => a + depois + c);
  for (const f of ['professor.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() {
  const manifesto = JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'));
  return lib.referenciaEfetiva(manifesto);
}
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.371-Treino-Em-Andamento-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha };

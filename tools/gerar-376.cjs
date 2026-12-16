'use strict';
// Gera o pacote 1.12.376 (sem assinatura) a partir da referência 1.12.375/481 (pacote completo 1.12.373 + complementos
// copiar-ficha-e-treino e evolucao-treinos-online), montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (16/12/2026): "pode fechar o 293 e fazer a pergunta pro aluno". Em vez de o professor descartar treinos longos
// (PR #293, fechado), o aluno confirma o tempo ao finalizar: com mais de 2 horas de treino aberto, o app pergunta
// "Você treinou mesmo 3h 01min?" — [Sim, salvar 3h 01min] ou [Corrigir o tempo] (minutos). O tempo informado é o que fica no
// histórico do aluno, na nuvem e na Evolução do professor (o início salvo passa a ser fim − tempo informado).
// Muda só ap-student-finish-control (index.html). Não mexe em descanso, cronômetros, alarmes nem notificações.
// Pacote completo porque o aluno só recebe pacote completo (publicar-site-aluno.yml aceita só o formato 1).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const { aplicar } = require('./treino-longo-376/gerar-trecho.cjs');
const VERSION = '1.12.376', SEQUENCE = 482, BASE_VERSION = '1.12.375', BASE_SEQUENCE = 481;
const TITLE = 'Treino: confirma o tempo de treinos longos';
const SUMMARY = 'Ao finalizar um treino com mais de 2 horas, o app pergunta se o tempo está certo.';
const NOTES = 'Treino (aluno): ao finalizar um treino que ficou aberto por mais de 2 horas, o app pergunta "Você treinou mesmo 3h 01min?". O aluno confirma ou toca em Corrigir o tempo e informa os minutos. O tempo informado é o que fica no histórico e chega ao professor na Evolução do treino. Descanso, cronômetros e alarmes não mudam.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const BLOCO = 'ap-student-finish-control';
const ANTES_SHA = '253054b2845d5d75b94a4e0b68a33370f126397eb8ce5d3b1d200b1ab0c9be96';
const RE = (tag, id) => new RegExp('(<' + tag + ' id="' + id + '"[^>]*>)([\\s\\S]*?)(</' + tag + '>)', 'g');
function bloco(html, tag, id) {
  const all = [...html.matchAll(RE(tag, id))];
  assert.equal(all.length, 1, id + ' precisa aparecer uma vez');
  return all[0][2];
}
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  const antes = bloco(files['index.html'], 'script', BLOCO);
  assert.equal(sha(antes), ANTES_SHA, BLOCO + ': o bloco na base não é o da referência 1.12.375');
  const depois = aplicar(antes);
  files['index.html'] = files['index.html'].replace(RE('script', BLOCO), (_, a, __, c) => a + depois + c);
  for (const f of ['professor.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() {
  const manifesto = JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'));
  return lib.referenciaEfetiva(manifesto);
}
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.376-Treino-Longo-Confirma-Tempo-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, BLOCO };

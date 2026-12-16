'use strict';
// Gera o pacote 1.12.377 (sem assinatura) a partir da referência 1.12.376/482, montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (16/12/2026): a bike passou da meta e "não registrou nada" na Evolução (aluno e professor). O tempo do cardio é
// gravado desde o 1.12.373, mas a Evolução do aluno (aba Evolução) e "Cargas por exercício" do professor só liam carga e
// repetições. "pode montar a correção do tempo do cardio".
// Muda: ap-progress-sync-source (index.html; só APEvolutionReport/APEvolutionView, a sincronização não muda),
// ap-evolucao-primeira-carga (index.html; cartão de cada exercício: Tempo inicial/atual em min no cardio) e
// ap-teacher-student-progress (professor.html; trecho acrescentado ao fim). avaliacoes e cadastro iguais. Não mexe em
// cronômetros, descanso, alarmes, notificações nem Firebase.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const { aplicar } = require('./cardio-tempo-evolucao-377/aluno-edicoes.cjs');
const cartao = require('./cardio-tempo-evolucao-377/cartao-edicoes.cjs');
const VERSION = '1.12.377', SEQUENCE = 483, BASE_VERSION = '1.12.376', BASE_SEQUENCE = 482;
const TITLE = 'Evolução: tempo do cardio';
const SUMMARY = 'Na Evolução, o cardio aparece pelo tempo feito, com meta e tempo extra.';
const NOTES = 'Evolução (aluno e professor): exercícios de cardio, como bicicleta e esteira, passam a aparecer pelo tempo feito, em minutos, em vez da carga. O aluno vê o gráfico do tempo e, em cada sessão, o tempo feito, a meta e o tempo além da meta. O professor vê o tempo em Cargas por exercício e no PDF, para aulas presenciais e treinos feitos pelo aluno no app. Cronômetros, descanso e alarmes não mudam. Inclui tudo do 1.12.376.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ANTES = {
  'ap-evolucao-primeira-carga': '11e248a098cc38fb664da870d8a6c282bbfebb1821c4ced500fa4ce6375cb72a',
  'ap-progress-sync-source': 'b9aaade7bb2b44d1fa478b0bfc620a8330e05350ecfa944b79fbaf2f10ebeb93',
  'ap-teacher-student-progress': '83acaf7a91c9d9da2beeb68533580b19bbe6e4cab77336629afe3e30c363eb38',
};
const RE = (tag, id) => new RegExp('(<' + tag + ' id="' + id + '"[^>]*>)([\\s\\S]*?)(</' + tag + '>)', 'g');
function bloco(html, id) {
  const all = [...html.matchAll(RE('script', id))];
  assert.equal(all.length, 1, id + ' precisa aparecer uma vez');
  return all[0][2];
}
function trocar(html, id, depois) { return html.replace(RE('script', id), (_, a, __, c) => a + depois + c); }
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  const sync = bloco(files['index.html'], 'ap-progress-sync-source');
  assert.equal(sha(sync), ANTES['ap-progress-sync-source'], 'ap-progress-sync-source: o bloco na base não é o da referência 1.12.376');
  files['index.html'] = trocar(files['index.html'], 'ap-progress-sync-source', aplicar(sync));
  const card = bloco(files['index.html'], 'ap-evolucao-primeira-carga');
  assert.equal(sha(card), ANTES['ap-evolucao-primeira-carga'], 'ap-evolucao-primeira-carga: o bloco na base não é o da referência 1.12.376');
  files['index.html'] = trocar(files['index.html'], 'ap-evolucao-primeira-carga', cartao.aplicar(card));
  const prof = bloco(files['professor.html'], 'ap-teacher-student-progress');
  assert.equal(sha(prof), ANTES['ap-teacher-student-progress'], 'ap-teacher-student-progress: o bloco na base não é o da referência 1.12.376');
  const trecho = fs.readFileSync(path.join(__dirname, 'cardio-tempo-evolucao-377', 'professor-trecho.js'), 'utf8');
  files['professor.html'] = trocar(files['professor.html'], 'ap-teacher-student-progress', prof.replace(/\n*$/, '') + '\n' + trecho);
  for (const f of ['avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() {
  const manifesto = JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'));
  return lib.referenciaEfetiva(manifesto);
}
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.377-Tempo-Do-Cardio-Na-Evolucao-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, bloco };

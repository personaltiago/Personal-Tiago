'use strict';
// Gera o pacote 1.12.379 (sem assinatura) a partir da referência 1.12.378/484, montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (17/12/2026, vídeo do Perfil do aluno): no app do professor, tocar na foto do aluno não deve abrir "Tirar foto /
// Galeria / Remover"; só ampliar a foto num quadrado (não a tela inteira), para ver bem. A foto vem do app do aluno.
// Muda só professor.html: ap-teacher-photo-sync (trecho no fim; o bloco não pertence a nenhuma área do UpdateAreaPatch, por isso
// pacote completo). index, avaliacoes e cadastro iguais. Aluno sem conta vinculada continua com a troca de foto pelo professor.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.379', SEQUENCE = 485, BASE_VERSION = '1.12.378', BASE_SEQUENCE = 484;
const TITLE = 'Perfil do aluno: foto só para ver';
const SUMMARY = 'No Perfil do aluno, tocar na foto amplia a imagem; a foto vem do app do aluno.';
const NOTES = 'Professor: no Perfil do aluno, tocar na foto de um aluno com conta no aplicativo abre a foto ampliada num quadrado, sem as opções de trocar ou remover (a foto vem do app do aluno). Aluno sem conta no aplicativo continua com a troca de foto pelo professor. Inclui tudo do 1.12.378.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ID = 'ap-teacher-photo-sync', ANTES = '885404f2ef8fac24362d995ba52300adc29631dfbfc244cf3f541658cc4de0bd';
const RE = new RegExp('(<script id="' + ID + '"[^>]*>)([\\s\\S]*?)(</script>)', 'g');
function bloco(html) { const all = [...html.matchAll(RE)]; assert.equal(all.length, 1, ID + ' precisa aparecer uma vez'); return all[0][2]; }
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files }, antes = bloco(files['professor.html']);
  assert.equal(sha(antes), ANTES, ID + ': o bloco na base não é o da referência 1.12.378');
  const extra = fs.readFileSync(path.join(__dirname, 'foto-aluno-ver-379', 'trecho.js'), 'utf8');
  assert(!/<\/script/i.test(extra));
  files['professor.html'] = files['professor.html'].replace(RE, (_, a, __, c) => a + antes.replace(/\n*$/, '') + '\n' + extra + c);
  for (const f of ['index.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() { return lib.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'))); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.379-Foto-Do-Aluno-So-Ver-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, bloco };

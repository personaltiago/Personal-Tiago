'use strict';
// Gera o pacote 1.12.380 (sem assinatura) a partir da referência 1.12.379/485, montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (16/12/2026, print da foto no Perfil do aluno): sobra uma faixa branca em volta da foto; quer a foto encaixada.
// Causa: o quadro (#profileAvatarButton) é um <button> com o padding padrão do navegador (1px 6px). Muda só professor.html:
// ap-teacher-photo-sync (trecho no fim, depois do do 1.12.379). index, avaliacoes e cadastro iguais.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.380', SEQUENCE = 486, BASE_VERSION = '1.12.379', BASE_SEQUENCE = 485;
const TITLE = 'Perfil do aluno: foto encaixada';
const SUMMARY = 'A foto do aluno preenche o quadro inteiro do perfil, sem faixa em volta.';
const NOTES = 'Professor: no Perfil do aluno, a foto do aluno passa a preencher o quadro inteiro, sem a faixa que sobrava em volta (branca no tema claro). Inclui tudo do 1.12.379 (foto só para ver).';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ID = 'ap-teacher-photo-sync', ANTES = '3491f1629c171f4e5f72ff3135f48cef1b49c778b10cb5094bb603f7e6ec8d2c';
const RE = new RegExp('(<script id="' + ID + '"[^>]*>)([\\s\\S]*?)(</script>)', 'g');
function bloco(html) { const all = [...html.matchAll(RE)]; assert.equal(all.length, 1, ID + ' precisa aparecer uma vez'); return all[0][2]; }
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files }, antes = bloco(files['professor.html']);
  assert.equal(sha(antes), ANTES, ID + ': o bloco na base não é o da referência 1.12.379');
  const extra = fs.readFileSync(path.join(__dirname, 'foto-aluno-encaixe-380', 'trecho.js'), 'utf8');
  assert(!/<\/script/i.test(extra));
  files['professor.html'] = files['professor.html'].replace(RE, (_, a, __, c) => a + antes.replace(/\n*$/, '') + '\n' + extra + c);
  for (const f of ['index.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() { return lib.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'))); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.380-Foto-Do-Aluno-Encaixada-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, bloco };

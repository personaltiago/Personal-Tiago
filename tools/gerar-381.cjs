'use strict';
// Gera o pacote 1.12.381 (sem assinatura) a partir da referência 1.12.380/486, montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (17/12/2026, prints do catálogo): o mesmo vídeo entrou em "Abdominal Máquina" e "Abdominal Crunches Máquina" sem
// aviso. O aviso do 1.12.202 existia, mas ficava embaixo do campo (fora da tela) e não impedia salvar. Escolha do Tiago: bloquear.
// Muda só professor.html: ap-video-duplicates-ui (trecho no fim). index, avaliacoes e cadastro iguais.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.381', SEQUENCE = 487, BASE_VERSION = '1.12.380', BASE_SEQUENCE = 486;
const TITLE = 'Exercícios: vídeo repetido não salva';
const SUMMARY = 'O mesmo vídeo não pode ser salvo em dois exercícios diferentes.';
const NOTES = 'Professor: ao colocar ou trocar o vídeo de um exercício (catálogo ou ficha), se o mesmo vídeo já estiver em outro exercício, o app não salva, mostra o aviso no lugar certo e diz onde ele já está. Vídeos que já estavam repetidos antes continuam editáveis. Inclui tudo do 1.12.380.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ID = 'ap-video-duplicates-ui', ANTES = '3d9ac64b4d3ce1f0e46a0a8ae64d441481e09175f614aef0cde20c4e611733d2';
const RE = new RegExp('(<script id="' + ID + '"[^>]*>)([\\s\\S]*?)(</script>)', 'g');
function bloco(html) { const all = [...html.matchAll(RE)]; assert.equal(all.length, 1, ID + ' precisa aparecer uma vez'); return all[0][2]; }
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files }, antes = bloco(files['professor.html']);
  assert.equal(sha(antes), ANTES, ID + ': o bloco na base não é o da referência 1.12.380');
  const extra = fs.readFileSync(path.join(__dirname, 'video-repetido-381', 'trecho.js'), 'utf8');
  assert(!/<\/script/i.test(extra));
  files['professor.html'] = files['professor.html'].replace(RE, (_, a, __, c) => a + antes.replace(/\n*$/, '') + '\n' + extra + c);
  for (const f of ['index.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() { return lib.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'))); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.381-Video-Repetido-Nao-Salva-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, bloco };

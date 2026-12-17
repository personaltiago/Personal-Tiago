'use strict';
// Gera o pacote 1.12.383 (sem assinatura) a partir da referência 1.12.382/488, montada por equipe/canonico/lib.cjs como o CI.
// Defeito (teste do backup no emulador, 17/12/2026): restaurar um backup antigo no MESMO aparelho e tocar em Sincronizar apagava da
// conta o que foi feito depois do backup, porque a base da reunião (fora do backup) é a da última sincronização. Pedido do Tiago:
// "Caso algum teste identifique um defeito, documente o problema e prepare a correção em PR separado."
// Muda só professor.html: ap-teacher-sync-core (trecho no fim). index, avaliacoes e cadastro iguais.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.383', SEQUENCE = 489, BASE_VERSION = '1.12.382', BASE_SEQUENCE = 488;
const TITLE = 'Backup restaurado não apaga dados da conta';
const SUMMARY = 'Depois de restaurar um backup, sincronizar não apaga da conta o que foi feito depois dele.';
const NOTES = 'Professor: depois de restaurar um backup completo neste aparelho, a sincronização reúne a agenda restaurada com a conta como num aparelho novo. Pagamentos, treinos e avaliações feitos depois do backup continuam na conta; campo diferente nos dois lados vira escolha, como já acontecia. Inclui tudo do 1.12.382.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ID = 'ap-teacher-sync-core', ANTES = 'a81d61e9e6e1dcee0487fbcc47bfe09ef5a44a0b4db87bbd8e82ddb81e7d01fb';
const RE = new RegExp('(<script id="' + ID + '"[^>]*>)([\\s\\S]*?)(</script>)', 'g');
function bloco(html) { const all = [...html.matchAll(RE)]; assert.equal(all.length, 1, ID + ' precisa aparecer uma vez'); return all[0][2]; }
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files }, antes = bloco(files['professor.html']);
  assert.equal(sha(antes), ANTES, ID + ': o bloco na base não é o da referência 1.12.382');
  const extra = fs.readFileSync(path.join(__dirname, 'backup-base-sincronizacao-383', 'trecho.js'), 'utf8');
  assert(!/<\/script/i.test(extra));
  files['professor.html'] = files['professor.html'].replace(RE, (_, a, __, c) => a + antes.replace(/\n*$/, '') + '\n' + extra + c);
  for (const f of ['index.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() { return lib.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'))); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.383-Backup-Restaurado-Nao-Apaga-Conta-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, bloco };

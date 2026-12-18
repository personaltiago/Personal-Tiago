'use strict';
// Gera o pacote 1.12.383 (sem assinatura) a partir da referência 1.12.382/488, montada por equipe/canonico/lib.cjs como o CI.
// Defeito (teste do backup no emulador, 17/12/2026): restaurar um backup antigo no MESMO aparelho e tocar em Sincronizar apagava da
// conta o que foi feito depois do backup, porque a base da reunião (fora do backup) é a da última sincronização. Pedido do Tiago:
// "Caso algum teste identifique um defeito, documente o problema e prepare a correção em PR separado."
// Muda só professor.html: ap-teacher-sync-core (funções novas no módulo da sincronização e o botão Sincronizar com restauração
// pendente). Revisão pedida pelo Tiago (17/12): a base é preparada e conferida ANTES de qualquer reunião ou envio; se falhar, nada
// é enviado e a pendência continua. index, avaliacoes e cadastro iguais.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.383', SEQUENCE = 489, BASE_VERSION = '1.12.382', BASE_SEQUENCE = 488;
const TITLE = 'Backup restaurado não apaga dados da conta';
const SUMMARY = 'Depois de restaurar um backup, sincronizar não apaga da conta o que foi feito depois dele.';
const NOTES = 'Professor: depois de restaurar um backup completo neste aparelho, ao confirmar Sincronizar o app primeiro prepara a reunião com o que a última sincronização e os dados restaurados têm em comum e só então consulta a conta. Pagamentos, treinos e avaliações feitos depois do backup continuam na conta; o que o backup tem e a conta não tinha volta; o que foi apagado na conta depois da última sincronização continua apagado; campo diferente nos dois lados vira escolha. Se a preparação falhar, nada é enviado e a sincronização continua parada, com aviso. Inclui tudo do 1.12.382.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ID = 'ap-teacher-sync-core', ANTES = 'a81d61e9e6e1dcee0487fbcc47bfe09ef5a44a0b4db87bbd8e82ddb81e7d01fb';
const RE = new RegExp('(<script id="' + ID + '"[^>]*>)([\\s\\S]*?)(</script>)', 'g');
function bloco(html) { const all = [...html.matchAll(RE)]; assert.equal(all.length, 1, ID + ' precisa aparecer uma vez'); return all[0][2]; }
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files }, antes = bloco(files['professor.html']);
  assert.equal(sha(antes), ANTES, ID + ': o bloco na base não é o da referência 1.12.382');
  const funcoes = fs.readFileSync(path.join(__dirname, 'backup-base-sincronizacao-383', 'funcoes.js'), 'utf8').replace(/\n*$/, '');
  assert(!/<\/script/i.test(funcoes));
  const troca = (txt, de, para) => { assert.equal(txt.split(de).length, 2, ID + ': trecho esperado não aparece exatamente uma vez: ' + de.slice(0, 60)); return txt.replace(de, () => para); };
  // (1) funções no módulo da sincronização, antes de j() (mesmo escopo de s, c, T, A, z, N, O, r, e, t).
  let depois = troca(antes, 'function j(){try{if(state.workoutRest', '\n' + funcoes + '\nfunction j(){try{if(state.workoutRest');
  // (2) botão Sincronizar com restauração pendente: prepara a base ANTES de tirar a pendência e de chamar I(); falha = aviso, pendência fica.
  depois = troca(depois, 'if(!confirm("Sincronizar os dados restaurados com a conta? Alterações serão reunidas; campos em conflito exigirão sua escolha."))return;localStorage.removeItem(e)}',
    'if(!confirm("Sincronizar os dados restaurados com a conta? Alterações serão reunidas; campos em conflito exigirão sua escolha."))return;S("Preparando a reunião dos dados restaurados…");return void apRestPreparar().then(()=>{localStorage.removeItem(e);return I()},a=>S(a.message,"error"))}');
  files['professor.html'] = files['professor.html'].replace(RE, (_, a, __, c) => a + depois + c);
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

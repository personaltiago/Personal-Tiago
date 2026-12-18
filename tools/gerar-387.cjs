'use strict';
// Gera o pacote 1.12.387 (sem assinatura): trava da sincronização do professor com Web Locks, com o lease antigo como alternativa.
// Parte do pacote 1.12.383 (PR #323), gerado por tools/gerar-383.cjs sobre a referência registrada. Se o #323, o #328, o #327 ou o
// 1.12.386 forem registrados antes, gerar de novo sobre a nova referência (a troca confere o trecho exato e para se não bater).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const g383 = require('./gerar-383.cjs');
const VERSION = '1.12.387', SEQUENCE = 493, BASE_VERSION = '1.12.383', BASE_SEQUENCE = 489;
const TITLE = 'Sincronização sem espera depois de fechar o app';
const SUMMARY = 'Fechar o app no meio da sincronização não trava a próxima por até 3 minutos.';
const NOTES = 'Professor: a sincronização usa a trava do próprio navegador, que é solta quando a janela fecha. Se o app fechar no meio de uma sincronização, a próxima começa na hora, sem esperar até 3 minutos. Outra janela que está sincronizando de verdade continua protegida. Onde o navegador não tem essa trava, tudo funciona como antes. Inclui tudo do 1.12.383.';
const ID = 'ap-teacher-sync-core';
const ANTIGO = 'async function N(e){return new Promise((a,t)=>{let o=!1;const n=s.transaction("sync","readwrite"),r=n.objectStore("sync"),i=r.get("lease");i.onsuccess=()=>{e?(!i.result||i.result.until<Date.now()||i.result.holder===b)&&(r.put({holder:b,until:Date.now()+18e4},"lease"),o=!0):i.result?.holder===b&&r.delete("lease")},n.oncomplete=()=>a(o),n.onerror=n.onabort=()=>t(Error("Outra janela está sincronizando."))})}';
const RE = new RegExp('(<script id="' + ID + '"[^>]*>)([\\s\\S]*?)(</script>)', 'g');
// Só a troca na página (usado também pelo pacote consolidado, sobre outra base).
function aplicar(entrada) {
  const files = { ...entrada }, all = [...files['professor.html'].matchAll(RE)];
  assert.equal(all.length, 1, ID + ' precisa aparecer uma vez');
  const antes = all[0][2];
  assert.equal(antes.split(ANTIGO).length, 2, ID + ': a função da trava (lease) não é a esperada');
  const novo = fs.readFileSync(path.join(__dirname, 'trava-web-locks-387', 'trava.js'), 'utf8').replace(/\n*$/, '');
  assert(!/<\/script/i.test(novo));
  const depois = antes.replace(ANTIGO, () => '\n' + novo + '\n');
  files['professor.html'] = files['professor.html'].replace(RE, (_, a, __, c) => a + depois + c);
  for (const f of ['index.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], entrada[f]);
  return files;
}
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = aplicar(base.files);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function baseDo383() { return g383.gerar(g383.referencia()); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.387-Sincronizacao-Sem-Espera-Ao-Fechar-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(baseDo383()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, aplicar, baseDo383 };

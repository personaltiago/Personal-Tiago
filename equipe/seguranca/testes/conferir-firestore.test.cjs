'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {check} = require('../conferir-firestore.cjs');

const args = ['--projeto', 'agenda-personal-bdb58'];
const local = readFileSync(resolve(__dirname, '../../../firebase/firestore.rules'), 'utf8');
const snapshot = content => async () => ({source: [{content}]});
async function run(read, expected, message) {
  const lines = [];
  assert.equal(await check(args, {}, read, line => lines.push(line)), expected);
  const output = lines.join('\n');
  assert.match(output, message);
  assert.doesNotMatch(output, /service cloud\.firestore|MARCADOR_PRIVADO/);
  return output;
}

test('regras ativas iguais exigem igualdade de bytes e duas impressões conferíveis', async () => {
  const output = await run(snapshot(local), 0, /idênticas byte a byte/);
  const hashes = output.match(/[a-f0-9]{64}/g);
  assert.equal(hashes.length, 2);
  assert.equal(hashes[0], hashes[1]);
});
test('distingue alteração de conteúdo de mudança de fim de linha', async () => {
  await run(snapshot(local + '// MARCADOR_PRIVADO'), 1, /Arquivos diferentes/);
  await run(snapshot(local.includes('\r\n') ? local.replaceAll('\r\n','\n') : local.replaceAll('\n','\r\n')),
    1, /Apenas finais de linha/);
});
test('erro de leitura e origem ausente, vazia ou ambígua nunca aprovam', async () => {
  await run(async () => { throw Error('MARCADOR_PRIVADO'); }, 2, /Inconclusivo/);
  for (const source of [undefined, [], [{}], [{content: ' '}], [{content: local}, {content: local}]]) {
    await run(async () => ({source}), 2, /Inconclusivo/);
  }
});
test('projeto ausente, divergente, argumento inesperado e emulador impedem consulta', async () => {
  let calls = 0;
  for (const [argv, env] of [[[], {}], [['--projeto','outro'], {}], [[...args,'--publicar'], {}],
    [args,{FIRESTORE_EMULATOR_HOST:'localhost:8089'}], [args,{GCLOUD_PROJECT:'outro'}],
    [args,{GOOGLE_CLOUD_PROJECT:'outro'}]]) {
    assert.equal(await check(argv, env, () => { calls++; }, () => {}), 2);
  }
  assert.equal(calls, 0);
});

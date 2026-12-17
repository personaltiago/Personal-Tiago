'use strict';
// Uso manual no Cloud Shell. O CI injeta uma resposta sintética e não usa credenciais.
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const {createRequire} = require('node:module');
const {resolve} = require('node:path');

const project = 'agenda-personal-bdb58';
const firebase = resolve(__dirname, '../../firebase');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function readActive() {
  const sdk = createRequire(resolve(firebase, 'functions/package.json'));
  const {initializeApp, deleteApp} = sdk('firebase-admin/app');
  const {getSecurityRules} = sdk('firebase-admin/security-rules');
  const app = initializeApp({projectId: project});
  try {
    return await getSecurityRules(app).getFirestoreRuleset();
  } finally {
    await deleteApp(app);
  }
}

async function check(args, env, read = readActive, log = console.log) {
  if (args.length !== 2 || args[0] !== '--projeto' || args[1] !== project) {
    log('Informe apenas --projeto ' + project);
    return 2;
  }
  if (env.FIRESTORE_EMULATOR_HOST || [env.GCLOUD_PROJECT, env.GOOGLE_CLOUD_PROJECT].some(id => id && id !== project)) {
    log('Ambiente com emulador ou projeto diferente. Consulta cancelada.');
    return 2;
  }
  try {
    const local = readFileSync(resolve(firebase, 'firestore.rules'));
    const {source} = await read();
    if (!local.length || !Array.isArray(source) || source.length !== 1 ||
        typeof source[0]?.content !== 'string' || !source[0].content.trim()) {
      log('Inconclusivo. A comparação exige um único arquivo de regras não vazio.');
      return 2;
    }
    const active = Buffer.from(source[0].content, 'utf8');
    log(project + ' / (default) em ' + new Date().toISOString());
    log('SHA-256 local     ' + hash(local));
    log('SHA-256 publicado ' + hash(active));
    if (local.equals(active)) {
      log('Regras idênticas byte a byte.');
      return 0;
    }
    const lf = bytes => bytes.toString('utf8').replace(/\r\n/g, '\n');
    log(lf(local) === lf(active) ? 'Apenas finais de linha diferentes.' :
      'Arquivos diferentes. Revisar antes de qualquer decisão de publicação.');
    return 1;
  } catch {
    // Mensagens do SDK podem conter dados de autenticação ou detalhes do projeto.
    log('Inconclusivo. Confira o arquivo local, a instalação do SDK e o acesso de leitura no Cloud Shell.');
    return 2;
  }
}

if (require.main === module) {
  check(process.argv.slice(2), process.env).then(code => { process.exitCode = code; });
}
module.exports = {check};

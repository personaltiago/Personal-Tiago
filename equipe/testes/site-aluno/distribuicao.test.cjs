'use strict';
// Etapa 2 da saída do ChatGPT: o site gera /api/manifest, /api/bundle/<uuid> e /api/android-installer no formato que o APK aceita.
// Regras copiadas de UpdateManifest.validate (APK 1.213) e AndroidInstaller.show. Uso: node equipe/testes/site-aluno/distribuicao.test.cjs [pacote-assinado]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const {montar, distribuicao} = require('../../../site-aluno/montar.cjs'), {instalador} = require('../../../site-aluno/instalador-android.cjs');
let ok = 0; const t = (nome, f) => { f(); ok++; console.log('OK   ' + nome); };
const RAIZ = path.resolve(__dirname, '../../..');
const PAC_335 = 'AgendaPersonal-1.12.335-Evolucao-Media-Para-Revisar.agenda.json';
// o 1.12.335 foi tirado da raiz em 08/12/2026 (equipe/pacotes-antigos/); procura nas duas pastas
const pac = process.argv[2] || [path.join(RAIZ, PAC_335), path.join(RAIZ, 'equipe/pacotes-antigos', PAC_335)].find(f => require('node:fs').existsSync(f));
const validaApk = v => { // UpdateManifest.validate
  if (!v.available) return true;
  return v.format === 1 && v.appId === 'com.tiagolima.agendapersonal' && v.bridgeVersion === 3 && v.dataSchema === 4 && v.sequence >= 1
    && /^\d+\.\d+\.\d+$/.test(v.version) && v.size >= 1 && v.size <= 32 * 1024 * 1024 && /^[a-f0-9]{64}$/.test(v.sha256) && /^\/api\/bundle\/[a-f0-9-]{36}$/.test(v.bundlePath);
};
const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
montar(pac, saida);
const bytes = fs.readFileSync(pac), pacote = JSON.parse(bytes), m = JSON.parse(fs.readFileSync(path.join(saida, 'api/manifest'), 'utf8'));
t('manifesto aceito pelas regras do APK', () => assert.ok(validaApk(m), JSON.stringify(m)));
t('versão, sequência, tamanho e SHA-256 do pacote', () => { assert.equal(m.version, pacote.version); assert.equal(m.sequence, pacote.sequence); assert.equal(m.size, bytes.length); assert.equal(m.sha256, crypto.createHash('sha256').update(bytes).digest('hex')); });
t('o pacote servido é byte a byte o arquivo assinado', () => assert.ok(fs.readFileSync(path.join(saida, m.bundlePath.slice(1))).equals(bytes)));
t('mesmo pacote → mesmo endereço (sem lixo a cada publicação)', () => { const o = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); assert.equal(distribuicao(pacote, bytes, o).bundlePath, m.bundlePath); });
t('notas com no máximo 1200 caracteres', () => assert.ok(typeof m.notes === 'string' && m.notes.length > 0 && m.notes.length <= 1200));
t('pacote de outro app é recusado', () => assert.throws(() => distribuicao({...pacote, appId: 'outro'}, bytes, fs.mkdtempSync(path.join(os.tmpdir(), 'x-')))));
t('pacote acima de 32 MB é recusado', () => assert.throws(() => distribuicao(pacote, Buffer.alloc(32 * 1024 * 1024 + 1), fs.mkdtempSync(path.join(os.tmpdir(), 'x-')))));
t('site traz cadastro.html e avaliacoes.html (mascote e avaliação do aluno), sem professor.html', () => { assert.equal(fs.readFileSync(path.join(saida, 'cadastro.html'), 'utf8'), pacote.files['cadastro.html']); assert.equal(fs.readFileSync(path.join(saida, 'avaliacoes.html'), 'utf8'), pacote.files['avaliacoes.html']); assert.ok(!fs.existsSync(path.join(saida, 'professor.html'))); });
t('site continua com index.html e versao.json', () => { assert.ok(fs.existsSync(path.join(saida, 'index.html'))); assert.equal(JSON.parse(fs.readFileSync(path.join(saida, 'versao.json'))).sequence, pacote.sequence); });
// Instalador Android: release oficial fictícia no formato do GitHub.
const repo = 'personaltiago/Personal-Tiago', tag = 'android-1.214-conteudo-1.12.335-123', url = 'https://github.com/' + repo + '/releases/download/' + tag + '/AgendaPersonal-Android.apk';
const rel = {tag_name: tag, draft: false, prerelease: false, published_at: '2026-12-02T20:00:00Z', assets: [{name: 'AgendaPersonal-Android.apk', state: 'uploaded', browser_download_url: url, size: 9000000, digest: 'sha256:' + 'a'.repeat(64)}]};
t('instalador: release oficial vira {available, version, size, sha256, url}', () => { const i = instalador(rel, repo); assert.deepEqual([i.available, i.version, i.size, i.sha256, i.url], [true, '1.214', 9000000, 'a'.repeat(64), url]);
  assert.ok(/^\/personaltiago\/Personal-Tiago\/releases\/download\/android-1\.214-conteudo-[0-9.]+-[0-9]+\/AgendaPersonal-Android\.apk$/.test(new URL(i.url).pathname)); });
t('instalador: pré-lançamento é recusado', () => assert.throws(() => instalador({...rel, prerelease: true}, repo)));
t('instalador: sem SHA-256 é recusado', () => assert.throws(() => instalador({...rel, assets: [{...rel.assets[0], digest: null}]}, repo)));
const fb = JSON.parse(fs.readFileSync(path.join(RAIZ, 'site-aluno/firebase.json'), 'utf8')).hosting.headers;
t('Hosting: manifesto e instalador sem cache, pacote imutável', () => {
  const h = s => Object.fromEntries((fb.find(x => x.source === s) || {headers: []}).headers.map(x => [x.key, x.value]));
  assert.equal(h('/api/manifest')['Access-Control-Allow-Origin'], '*'); // o app (origem appassets) lê o manifesto ao publicar
  assert.equal(h('/api/manifest')['Cache-Control'], 'no-store'); assert.equal(h('/api/android-installer')['Cache-Control'], 'no-store'); assert.match(h('/api/bundle/**')['Cache-Control'], /immutable/); });
console.log(`\n${ok} ok, 0 falha(s)`);

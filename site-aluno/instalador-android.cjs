'use strict';
// Escreve /api/android-installer do site (etapa 2 da saída do ChatGPT) a partir da Release oficial mais recente do APK no GitHub,
// com as mesmas conferências do servidor antigo (officialInstaller): tag android-<versão>-conteudo-…, não rascunho nem
// pré-lançamento, arquivo AgendaPersonal-Android.apk enviado, tamanho até 150 MB e SHA-256 do próprio GitHub.
// Uso: gh api repos/<repo>/releases/latest | node site-aluno/instalador-android.cjs <repo> <saida/api/android-installer>
const fs = require('node:fs');
function instalador(release, repo) {
  const tag = release && release.tag_name, nome = 'AgendaPersonal-Android.apk';
  const versao = typeof tag === 'string' && (tag.match(/^android-(\d{1,5}\.\d{1,5})-conteudo-\d+\.\d+\.\d+-\d+$/) || [])[1];
  const asset = Array.isArray(release && release.assets) ? release.assets.find(a => a && a.name === nome) : null;
  const url = 'https://github.com/' + repo + '/releases/download/' + tag + '/' + nome;
  const sha256 = asset && typeof asset.digest === 'string' && asset.digest.startsWith('sha256:') ? asset.digest.slice(7) : '';
  if (!versao || release.draft !== false || release.prerelease !== false || !asset || asset.state !== 'uploaded' || asset.browser_download_url !== url
    || !Number.isSafeInteger(asset.size) || asset.size < 1 || asset.size > 150 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(sha256))
    throw new Error('A publicação oficial mais recente do Android está incompleta.');
  return {available: true, version: versao, size: asset.size, sha256, url, publishedAt: release.published_at || new Date().toISOString()};
}
if (require.main === module) {
  const [repo, saida] = process.argv.slice(2);
  const dados = instalador(JSON.parse(fs.readFileSync(0, 'utf8')), repo);
  fs.mkdirSync(require('node:path').dirname(saida), {recursive: true});
  fs.writeFileSync(saida, JSON.stringify(dados));
  console.log('instalador Android', dados.version, dados.sha256);
}
module.exports = {instalador};

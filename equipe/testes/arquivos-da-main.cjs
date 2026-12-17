'use strict';
// Acha, conferindo o SHA-256, arquivos que o Tiago subiu na raiz da main (pacotes e correções por área) para os testes do pacote 1.12.293.
// Ordem de busca para cada arquivo: a raiz deste clone; equipe/testes/regressao/casos/ (casos guardados fora da raiz); a main do GitHub (origin/main); qualquer commit do histórico que tenha o arquivo
// com esse SHA-256 (git log --all); por fim, para os pacotes históricos retirados da raiz, o commit fixo de equipe/canonico/pacotes-historicos.json. Copia o que achou para a pasta de trabalho e imprime o caminho da cópia.
// Uso:  node equipe/testes/arquivos-da-main.cjs <pasta-de-trabalho> <nome>=<sha256> [<nome>=<sha256> ...]
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {execFileSync} = require('child_process');
const ROOT = path.join(__dirname, '../..');
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const git = args => { try { return execFileSync('git', args, {cwd: ROOT, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore']}); } catch (e) { return null; } };

function locateMain(name, sha256, workDir) {
  fs.mkdirSync(workDir, {recursive: true});
  const target = path.join(workDir, name);
  const accept = bytes => { if (bytes && digest(bytes) === sha256) { fs.writeFileSync(target, bytes); return target; } return null; };
  const inRoot = path.join(ROOT, name);
  if (fs.existsSync(inRoot)) { const found = accept(fs.readFileSync(inRoot)); if (found) return found; }
  // casos de teste guardados fora da raiz (ex.: a Raposinha, retirada da raiz em 22/11/2026 a pedido do Tiago)
  const inCasos = path.join(ROOT, 'equipe/testes/regressao/casos', name);
  if (fs.existsSync(inCasos)) { const found = accept(fs.readFileSync(inCasos)); if (found) return found; }
  for (const ref of ['origin/main', 'main']) { const found = accept(git(['show', ref + ':' + name])); if (found) return found; }
  const commits = (git(['log', '--all', '--format=%H', '--', name]) || Buffer.alloc(0)).toString('utf8').split(/\s+/).filter(Boolean);
  for (const commit of commits) { const found = accept(git(['show', commit + ':' + name])); if (found) return found; }
  // Pacote histórico retirado da raiz (limpeza de 17/12/2026, opção B): busca o commit FIXO de equipe/canonico/pacotes-historicos.json
  // pelo SHA (nunca pelo nome da tag, que é só a âncora protegida) com git fetch --depth 1, só quando o arquivo falta. Clone raso do
  // CI incluído. Aceita só o SHA-256 da lista e o pedido.
  const historico = pacoteHistorico(name, sha256);
  if (historico) {
    if (!git(['cat-file', '-e', historico.commit + '^{commit}'])) git(['fetch', '--no-tags', '--depth=1', 'origin', historico.commit]);
    const found = accept(git(['show', historico.commit + ':' + name])); if (found) return found;
    throw new Error('Não achei ' + name + ' no commit fixo dos pacotes históricos (' + historico.commit.slice(0, 12) + '). Confira a rede e: git fetch --depth 1 origin ' + historico.commit);
  }
  throw new Error('Não achei ' + name + ' com SHA-256 ' + sha256 + ' (nem na raiz, nem na main, nem no histórico). Se o clone é raso: git fetch --unshallow; e: git fetch origin main.');
}

function pacoteHistorico(name, sha256) {
  let lista;
  try { lista = JSON.parse(fs.readFileSync(path.join(ROOT, 'equipe/canonico/pacotes-historicos.json'), 'utf8')); } catch (_) { return null; }
  if (!/^[0-9a-f]{40}$/.test(lista.commit || '')) return null;
  const item = (lista.arquivos || []).find(x => x.arquivo === name);
  return item && item.sha256 === sha256 ? {commit: lista.commit} : null;
}

module.exports = {locateMain};

if (require.main === module) {
  const [, , pasta, ...pares] = process.argv;
  if (!pasta || !pares.length) { console.error('uso: node arquivos-da-main.cjs <pasta> <nome>=<sha256> ...'); process.exit(2); }
  for (const par of pares) { const i = par.lastIndexOf('='); console.log(locateMain(par.slice(0, i), par.slice(i + 1), path.resolve(pasta))); }
}

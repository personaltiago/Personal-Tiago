'use strict';
// Confere equipe/canonico/pacotes-historicos.json (limpeza de 17/12/2026, opção B). Não altera nada no repositório nem no GitHub.
//   node equipe/canonico/conferir-pacotes-historicos.cjs             lista coerente com o manifesto (roda no CI, sem rede)
//   ... --conteudo                                                     + cada arquivo no commit fixo tem o SHA-256 da lista
//                                                                      (busca o commit pelo SHA com git fetch --depth 1 se faltar)
//   ... --tag                                                          + a tag do GitHub aponta para o commit fixo
//   ... --exigir-tag                                                   + reprova se a tag ainda não existir
// A tag só é âncora: os arquivos são buscados pelo SHA do commit e conferidos pelo SHA-256 de cada um, então mover a tag não troca
// conteúdo; mas uma tag apagada ou movida deixa de proteger o commit. Por isso ela precisa do ruleset (TAG-PROTEGIDA.md).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const L = require('./lib.cjs');
const args = process.argv.slice(2), tem = n => args.includes(n);
const git = (a, opt = {}) => execFileSync('git', a, {cwd: L.RAIZ, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', opt.erro ? 'pipe' : 'ignore'], ...opt});
const tentar = a => { try { return git(a); } catch (_) { return null; } };
const falhas = [], avisos = [];

const H = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/pacotes-historicos.json'));
const M = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
if (!/^[0-9a-f]{40}$/.test(H.commit || '')) falhas.push('commit fixo inválido (precisa do SHA completo, 40 caracteres)');
if (!/^pacotes-raiz-\d{4}-\d{2}-\d{2}$/.test(H.tag || '')) falhas.push('nome de tag fora do padrão pacotes-raiz-AAAA-MM-DD');
const nomes = new Set();
for (const x of H.arquivos || []) {
  if (nomes.has(x.arquivo)) falhas.push('repetido: ' + x.arquivo); nomes.add(x.arquivo);
  if (!/^[^/\\]+\.agenda\.json$/.test(x.arquivo || '')) falhas.push('nome inválido (só arquivos .agenda.json da raiz): ' + x.arquivo);
  if (!/^[0-9a-f]{64}$/.test(x.sha256 || '')) falhas.push('SHA-256 inválido: ' + x.arquivo);
}
// Nada de que a referência dependa pode sair da raiz: o CI reconstrói a referência lendo a raiz, do último pacote completo até ela,
// e os testes que abrem pacotes fixos (testar-verificador, mecanismo-real, fumaça…) usam os 16 "manter (CI)" da auditoria.
const fim = M.pacotes.findIndex(p => p.arquivo === M.referencia.arquivo); let ini = fim;
while (ini > 0 && M.pacotes[ini].tipo !== 'pacote-completo') ini--;
const essenciais = new Set(M.pacotes.slice(ini).map(p => p.arquivo));
for (const n of nomes) if (essenciais.has(n)) falhas.push('a lista inclui um passo da referência em diante (precisa ficar na raiz): ' + n);
const classificados = new Map([...M.pacotes, ...(M.correcoes || [])].map(p => [p.arquivo, p.sha256]));
for (const x of H.arquivos || []) {
  const s = classificados.get(x.arquivo);
  if (s === undefined) avisos.push('fora do manifesto (só histórico): ' + x.arquivo);
  else if (s !== x.sha256) falhas.push('SHA-256 diferente do manifesto: ' + x.arquivo);
}

if (tem('--conteudo') && !falhas.length) {
  if (!tentar(['cat-file', '-e', H.commit + '^{commit}'])) {
    try { git(['fetch', '--no-tags', '--depth=1', 'origin', H.commit], {erro: true}); } catch (e) { falhas.push('não consegui buscar o commit fixo ' + H.commit.slice(0, 12) + ': ' + String(e.stderr || e.message).trim().split('\n').pop()); }
  }
  if (!falhas.length) for (const x of H.arquivos) {
    const b = tentar(['cat-file', 'blob', H.commit + ':' + x.arquivo]);
    if (!b) falhas.push('ausente no commit fixo: ' + x.arquivo);
    else if (crypto.createHash('sha256').update(b).digest('hex') !== x.sha256 || b.length !== x.bytes) falhas.push('conteúdo diferente no commit fixo: ' + x.arquivo);
  }
}

if (tem('--tag') || tem('--exigir-tag')) {
  const linhas = String(tentar(['ls-remote', '--tags', 'origin', 'refs/tags/' + H.tag, 'refs/tags/' + H.tag + '^{}']) || '').trim().split('\n').filter(Boolean);
  if (!linhas.length) (tem('--exigir-tag') ? falhas : avisos).push('a tag ' + H.tag + ' ainda não existe no GitHub (criar só com autorização do Tiago, depois do ruleset)');
  else {
    const peel = linhas.find(l => l.endsWith('^{}')) || linhas[0], alvo = peel.split(/\s+/)[0];
    if (alvo !== H.commit) falhas.push(`a tag ${H.tag} aponta para ${alvo.slice(0, 12)}, não para o commit fixo ${H.commit.slice(0, 12)}: NÃO usar; avisar o Tiago`);
    else if (H.tag_criada !== true) avisos.push('a tag existe e confere; marcar tag_criada: true no próximo PR');
  }
}

console.log(`pacotes-historicos.json: ${nomes.size} arquivos, commit fixo ${String(H.commit).slice(0, 12)}, tag ${H.tag}` + (tem('--conteudo') ? ' (conteúdo conferido)' : ''));
for (const a of avisos) console.log('aviso: ' + a);
for (const f of falhas) console.log('FALHA: ' + f);
console.log(falhas.length ? 'RESULTADO: REPROVADO (' + falhas.length + ')' : 'RESULTADO: APROVADO');
process.exit(falhas.length ? 1 : 0);

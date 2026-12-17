'use strict';
// Gera o pacote 1.12.378 (sem assinatura) a partir da referência 1.12.377/483, montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (16/12/2026): no Financeiro, um lugar para ver os alunos que ficaram sem mensalidade (cadastrou e esqueceu o
// vencimento e o valor) e, ali mesmo, colocar o vencimento e quanto ele vai pagar. Sem opção de isentar (ele quer ver todos).
// Muda só professor.html: ap-finance-wallet (trecho no fim) e ap-finance-wallet-css (regras no fim). index, avaliacoes e cadastro
// iguais. Não muda cálculo de atraso, pagamentos, cobrança nem lembretes (salvar usa o mesmo caminho do cadastro do aluno).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.378', SEQUENCE = 484, BASE_VERSION = '1.12.377', BASE_SEQUENCE = 483;
const TITLE = 'Financeiro: alunos sem mensalidade';
const SUMMARY = 'Nova aba no Financeiro com os alunos sem vencimento ou valor, para completar ali mesmo.';
const NOTES = 'Financeiro (professor): nova aba "Sem mensalidade" com os alunos ativos que estão sem vencimento ou sem valor da mensalidade. Toque em "Colocar vencimento e valor", preencha e salve: o aluno passa para as listas do Financeiro e entra nos lembretes. Nada muda nos pagamentos nem no cálculo de atraso. Inclui tudo do 1.12.377.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const DIR = path.join(__dirname, 'financeiro-sem-mensalidade-378');
const ANTES = { 'ap-finance-wallet': '3e09a26bfe4b92e26ad55464e20b14dd9dfabbb32be2db52069e8cc1791a0e91', 'ap-finance-wallet-css': 'b5a7c4d96b930c0f24b8982d839581371661eb81281210b057af66d761c6b32c' };
const RE = (tag, id) => new RegExp('(<' + tag + ' id="' + id + '"[^>]*>)([\\s\\S]*?)(</' + tag + '>)', 'g');
function bloco(html, tag, id) { const all = [...html.matchAll(RE(tag, id))]; assert.equal(all.length, 1, id + ' precisa aparecer uma vez'); return all[0][2]; }
function acrescentar(html, tag, id, extra) {
  const antes = bloco(html, tag, id);
  assert.equal(sha(antes), ANTES[id], id + ': o bloco na base não é o da referência 1.12.377');
  return html.replace(RE(tag, id), (_, a, __, c) => a + antes.replace(/\n*$/, '') + '\n' + extra + c);
}
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  files['professor.html'] = acrescentar(files['professor.html'], 'script', 'ap-finance-wallet', fs.readFileSync(path.join(DIR, 'trecho.js'), 'utf8'));
  files['professor.html'] = acrescentar(files['professor.html'], 'style', 'ap-finance-wallet-css', fs.readFileSync(path.join(DIR, 'estilo.css'), 'utf8'));
  for (const f of ['index.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() { return lib.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'))); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.378-Financeiro-Sem-Mensalidade-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, bloco };

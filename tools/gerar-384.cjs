'use strict';
// Gera o pacote 1.12.384 (sem assinatura) a partir da referência do manifesto, montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (17/12/2026): "Autorizo também preparar, em PR separado e em rascunho, a proteção dos backups com criptografia
// AES-256-GCM, derivação segura de chave por senha, verificação autenticada de integridade e compatibilidade com os backups antigos."
// Achado E3 do teste do backup (PR #320): o arquivo de backup é texto puro, sem senha, e um arquivo forjado com o SHA-256
// recalculado era aceito para a mesma conta.
// Muda só professor.html: bloco novo ap-backup-protegido (tools/backup-protegido-384/protegido.js), logo depois do script da janela
// "Backup completo". Nenhum bloco existente é alterado. index, avaliacoes e cadastro iguais.
// Por que pacote completo e não correção por área: o UpdateAreaPatch do APK só aceita os componentes da lista dele (RULES), e o
// backup completo não está em nenhuma área; um bloco novo fora da lista seria recusado pelo app.
// Numeração: 1.12.383 está proposto no PR #323 (sincronização depois de restaurar). Se o 1.12.383 for aprovado e registrado antes,
// este pacote precisa ser gerado de novo a partir dele (o gerador só insere o bloco novo; confere a base pela referência).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.384', SEQUENCE = 490;
const ARQUIVO = 'AgendaPersonal-1.12.384-Backup-Protegido-Por-Senha-Para-Revisar.agenda.json';
const TITLE = 'Backup protegido por senha';
const SUMMARY = 'O backup completo passa a ser protegido por senha (AES-256); backups antigos continuam abrindo, com confirmação.';
const NOTES = 'Professor: ao criar o backup completo, o app pede uma senha (mínimo 8 caracteres, repetida) e salva o arquivo cifrado com AES-256-GCM. Sem a senha ninguém lê alunos, telefones, fotos, avaliações nem o financeiro, e qualquer alteração no arquivo é recusada. O app não guarda a senha: sem ela o backup não pode ser restaurado.\n\n'
  + 'Restaurar: o app pede a senha do arquivo; senha errada não muda nada. Backups antigos (sem senha) continuam aceitos, com um aviso de que a origem não pode ser confirmada.\n\n'
  + 'Não muda a sincronização, treino, descanso, alarmes, financeiro, login nem o app do aluno.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);
const ID = 'ap-backup-protegido', MARCA = "dialog.id='apFullBackup'";
function gerar(base, versaoBase, sequenciaBase) {
  if (versaoBase) { assert.equal(base.version, versaoBase); assert.equal(base.sequence, sequenciaBase); }
  assert.ok(base.sequence < SEQUENCE, 'a base precisa ser anterior a ' + VERSION);
  const files = { ...base.files }, html = files['professor.html'];
  const codigo = fs.readFileSync(path.join(__dirname, 'backup-protegido-384', 'protegido.js'), 'utf8').replace(/^\n+|\n+$/g, '');
  assert(!/<\/script/i.test(codigo));
  for (const f of Object.keys(files)) assert(!files[f].includes('id="' + ID + '"'), ID + ' já existe em ' + f);
  assert.equal(html.split(MARCA).length, 2, 'a janela do backup completo precisa aparecer uma vez');
  const i = html.indexOf(MARCA), fim = html.indexOf('</script>', i) + '</script>'.length;
  assert(fim > i && html.lastIndexOf('<script', i) > html.lastIndexOf('</script>', i), 'a marca precisa estar dentro de um script');
  files['professor.html'] = html.slice(0, fim) + '\n<script id="' + ID + '">\n' + codigo + '\n</script>' + html.slice(fim);
  for (const f of ['index.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() { return lib.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'))); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, ARQUIVO);
  const json = JSON.stringify(gerar(referencia(), '1.12.382', 488));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, ARQUIVO, ID };

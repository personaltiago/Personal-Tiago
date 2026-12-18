'use strict';
// Gera o pacote CONSOLIDADO 1.12.388 (sequência 494, sem assinatura) a partir da referência registrada no manifesto (1.12.382/488).
// Pedido do Tiago (18/12/2026): uma única atualização com as alterações aprovadas dos PRs #323, #328, #327, #329 e #330.
// Cada parte é aplicada pelo gerador do próprio PR, sem reescrever o código:
//   #323 tools/gerar-383.cjs            backup restaurado não apaga dados da conta (ap-teacher-sync-core)
//   #328 tools/gerar-384.cjs            backup completo protegido por senha (bloco novo ap-backup-protegido)
//   #329 tools/gerar-386.cjs aplicar()  marcas de exclusão de fichas, treinos feitos e avaliações
//   #330 tools/gerar-387.cjs aplicar()  trava da sincronização com Web Locks
//   #327 tools/series-tempo/aplicar.cjs cronômetro das séries, tempo realizado, histórico e evolução em segundos
// Os números 1.12.383 a 1.12.387 ficaram com os PRs individuais (propostos, nunca assinados); por isso o consolidado usa 1.12.388.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const g383 = require('./gerar-383.cjs'), g384 = require('./gerar-384.cjs'), g386 = require('./gerar-386.cjs'), g387 = require('./gerar-387.cjs');
const series = require('./series-tempo/aplicar.cjs');
const refino = require('./refinamento-388/aplicar.cjs'); // ajustes finais pedidos pelo Tiago em 18/12 (histórico por tempo e nomes)
const tempos = require('./tempos-realizados-388/aplicar.cjs'); // origem dos tempos realizados (meta nunca conta como feito), PR #331
const VERSION = '1.12.388', SEQUENCE = 494, BASE_VERSION = '1.12.382', BASE_SEQUENCE = 488;
const ARQUIVO = 'AgendaPersonal-1.12.388-Atualizacao-Consolidada-Para-Revisar.agenda.json';
const TITLE = 'Backup protegido, sincronização segura e cronômetro das séries';
const SUMMARY = 'Backup com senha, restauração que não apaga a conta, exclusões que não voltam, sincronização sem espera e cronômetro das séries com tempo realizado.';
const NOTES = [
  'Professor:',
  '• Backup completo protegido por senha (AES-256). Backups antigos, sem senha, continuam abrindo com confirmação.',
  '• Restaurar um backup e sincronizar não apaga da conta o que foi feito depois do backup; campos diferentes viram escolha.',
  '• Fichas de treino (com os treinos feitos) e avaliações apagadas de propósito não voltam com um backup antigo.',
  '• Fechar o app no meio da sincronização não trava a próxima por até 3 minutos.',
  '• Cronômetro por série nos exercícios por tempo: coluna Realizado (s), histórico e evolução em segundos; a carga continua nos exercícios com peso.',
  'Aluno (site): o mesmo cronômetro por série, com o tempo salvo, o histórico e a cor do tema.',
  'Não muda descanso, alarmes, sons, mascotes, login nem o Financeiro.'
].join('\n');
assert.ok(SUMMARY.length <= 200, 'resumo longo'); assert.ok(NOTES.length <= 4000, 'notas longas');
const ORDEM = ['#323', '#328', '#329', '#330', '#327'];
const PASSOS = {
  '#323': p => g383.gerar(p),                                   // confere base 1.12.382/488 e o bloco da referência
  '#328': p => g384.gerar(p),                                   // confere sequência anterior a 490 e que o bloco ainda não existe
  '#329': p => ({ ...p, files: g386.aplicar(p.files) }),
  '#330': p => ({ ...p, files: g387.aplicar(p.files) }),
  '#327': p => { const app = JSON.parse(JSON.stringify(p)); series(app); return app; }
};
// Ajuste de integração (não é de nenhum PR): o #327 chama APTimedSeries sem guarda no script principal do professor.
// O código anterior sempre usa window.APTimedSeries?. — sem o bloco (ex.: teste oficial verify_reps_by_series.cjs, que
// roda o script em vm sem ap-workout-timed-series) dá ReferenceError. Com o bloco presente o comportamento é idêntico.
const GUARDAS = [
  ["if(APTimedSeries.isTimed(ex.reps)&&APTimedSeries.noLoad(ex.load))prescription.pop();", "if(window.APTimedSeries?.isTimed(ex.reps)&&APTimedSeries.noLoad(ex.load))prescription.pop();"],
  ["ex.reps+(APTimedSeries.isTimed(ex.reps)?'':' rep.')", "ex.reps+(window.APTimedSeries?.isTimed(ex.reps)?'':' rep.')"],
  ["const timedRow=r=>APTimedSeries.isTimed(r.targetReps);", "const timedRow=r=>window.APTimedSeries?.isTimed(r.targetReps);"],
  ["prescribed(ex).some(r=>APTimedSeries.isTimed(r.targetReps))", "prescribed(ex).some(r=>window.APTimedSeries?.isTimed(r.targetReps))"]
];
function guardar(p) {
  let h = p.files['professor.html'];
  for (const [a, b] of GUARDAS) { assert.equal(h.split(a).length, 2, 'guarda: trecho do #327 não encontrado uma única vez: ' + a); h = h.replace(a, () => b); }
  return { ...p, files: { ...p.files, 'professor.html': h } };
}
// opcoes.semTempos: sem o passo da origem dos tempos (refaz o pacote anterior, SHA-256 c3661e2f…, usado só como CONTROLE nos testes).
function gerar(base, ordem = ORDEM, opcoes = {}) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE); assert.ok(!base.agendaSignature);
  let p = base;
  for (const pr of ['#323', ...ordem.filter(x => x !== '#323')]) p = PASSOS[pr](p); // o #323 confere a base, então vai primeiro
  p = guardar(p);
  p = {...p, files: refino.aplicar(p.files)};
  if (!opcoes.semTempos) p = {...p, files: tempos.aplicar(p.files)};
  const { agendaSignature, ...resto } = p;
  return { ...resto, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() { return lib.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'))); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, ARQUIVO);
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), Buffer.byteLength(json));
}
module.exports = { gerar, GUARDAS, guardar, refino, tempos, referencia, ORDEM, PASSOS, VERSION, SEQUENCE, ARQUIVO };

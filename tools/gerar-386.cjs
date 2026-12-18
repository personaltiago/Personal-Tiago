'use strict';
// Gera o pacote 1.12.386 (sem assinatura): marcas de exclusão para fichas de treino, treinos feitos e avaliações (pagamentos e Financeiro não são tocados).
// Parte do pacote 1.12.383 (PR #323), gerado por tools/gerar-383.cjs a partir da referência registrada. Se o #323, o #328 e o #327
// forem registrados antes, a referência muda: gerar de novo sobre ela (as trocas conferem os trechos exatos e param se não baterem).
// Defeito tratado (limite 1 do #323): item apagado de propósito depois do backup e antes da última sincronização voltava junto com o
// backup restaurado, porque a reunião de 3 vias via "só o aparelho tem".
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const g383 = require('./gerar-383.cjs');
const VERSION = '1.12.386', SEQUENCE = 492, BASE_VERSION = '1.12.383', BASE_SEQUENCE = 489;
const TITLE = 'Exclusões intencionais não voltam com o backup';
const SUMMARY = 'Ficha, treino feito e avaliação apagados de propósito não voltam ao restaurar um backup antigo.';
const NOTES = 'Professor: ao apagar uma ficha de treino (com seus treinos feitos) ou uma avaliação, o app guarda uma marca com o código e a data. As marcas vão para a conta, são reunidas entre aparelhos e valem na restauração e na sincronização: um backup antigo não traz de volta o que foi apagado de propósito, e o que é legítimo continua. Não toca em pagamentos, valores, mensalidades nem no Financeiro; a exclusão de aluno continua com o motor de exclusão definitiva, como já era. Aparelhos sem esta versão continuam funcionando e ignoram as marcas. Inclui tudo do 1.12.383.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const D = path.join(__dirname, 'exclusoes-intencionais-386');
const ler = f => fs.readFileSync(path.join(D, f), 'utf8').replace(/\n*$/, '');
const troca = (txt, de, para, rotulo) => { assert.equal(txt.split(de).length, 2, rotulo + ': trecho esperado não aparece exatamente uma vez: ' + de.slice(0, 70)); return txt.replace(de, () => para); };
const reBloco = id => new RegExp('(<script id="' + id + '"[^>]*>)([\\s\\S]*?)(</script>)', 'g');
function umBloco(html, id) { const all = [...html.matchAll(reBloco(id))]; assert.equal(all.length, 1, id + ' precisa aparecer uma vez'); return all[0][2]; }
// Só as trocas nas páginas (usado também pelo pacote consolidado, sobre outra base).
function aplicar(entrada) {
  const files = { ...entrada };
  const comum = ler('comum.js'), modelo = ler('modelo.js'), bloco = ler('bloco.js').replace('//COMUM//', () => comum), ajuda = ler('avaliacoes-ajuda.js');
  for (const t of [comum, modelo, bloco, ajuda]) assert(!/<\/script/i.test(t));
  // --- professor.html
  let p = files['professor.html'];
  // (1) modelo da reunião: união das marcas das três versões, aplicada às três antes de reunir.
  const sync = umBloco(p, 'ap-teacher-sync-core');
  let s = troca(sync, ':e}e.APTeacherSyncModel=Object.freeze({stable:r', ':e}\n' + comum + '\n' + modelo + '\ne.APTeacherSyncModel=Object.freeze({stable:r', 'sync-core');
  s = troca(s, 'f=e=>n(e?.agenda)?{...e,agenda:i(e.agenda,...d)}:e', 'f=e=>n(e?.agenda)?apMarcasSnap({...e,agenda:i(e.agenda,...d)},...d):e', 'sync-core');
  s = troca(s, 'cleanFeedback:i})}(globalThis)', 'cleanFeedback:i,marcas:apUne})}(globalThis)', 'sync-core');
  p = p.replace(reBloco('ap-teacher-sync-core'), (_, a, __, c) => a + s + c);
  // (2) bloco novo antes da sincronização: marcas locais + espelho que sobrevive à restauração.
  p = troca(p, '<script id="ap-teacher-sync-core"', '<script id="ap-exclusoes-marcas">' + bloco + '</script>\n<script id="ap-teacher-sync-core"', 'bloco novo');
  // (3) pontos de exclusão do script principal.
  p = troca(p, "const changes={workoutPlans:remainingPlans,workoutExecutions:remainingExecutions,workoutDrafts:remainingDrafts,...(stopRest?{workoutRest:null}:{})};",
    "const marcasExcl=window.APExclusoes?APExclusoes.marcar({workoutPlans:[plan.id],workoutExecutions:state.workoutExecutions.filter(record=>record.studentId===plan.studentId&&record.planId===plan.id).map(record=>record.id)}):null;\n  const changes={workoutPlans:remainingPlans,workoutExecutions:remainingExecutions,workoutDrafts:remainingDrafts,...(marcasExcl?{deletedMarks:marcasExcl}:{}),...(stopRest?{workoutRest:null}:{})};", 'ficha');
  p = troca(p, "  if(stopRest)cancelNativeWorkoutRest();\n  toast('Ficha apagada.", "  if(marcasExcl)APExclusoes.confirmar(marcasExcl);\n  if(stopRest)cancelNativeWorkoutRest();\n  toast('Ficha apagada.", 'ficha');
  files['professor.html'] = p;
  // --- avaliacoes.html
  let a = files['avaliacoes.html'];
  a = troca(a, 'async function readState() {', 'async function readState() { return apFiltrarMarcas(await readStateBruto()); }\n' + ajuda + '\n  async function readStateBruto() {', 'avaliacoes');
  a = troca(a, "found.client.assessments.splice(index, 1);\n      await writeState(state);\n      return { deleted: true };", "found.client.assessments.splice(index, 1);\n      await writeState(state);\n      apMarcarAvaliacoes([id]);\n      return { deleted: true };", 'avaliacoes');
  a = troca(a, "state.clients.splice(index, 1);\n      await writeState(state);\n      return { deleted: true };", "const [removido] = state.clients.splice(index, 1);\n      await writeState(state);\n      apMarcarAvaliacoes((removido.assessments || []).map(item => item.id));\n      return { deleted: true };", 'avaliacoes');
  files['avaliacoes.html'] = a;
  for (const f of ['index.html', 'cadastro.html']) assert.equal(files[f], entrada[f]);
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
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.386-Exclusoes-Intencionais-Nao-Voltam-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(baseDo383()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, aplicar, baseDo383, sha, umBloco };

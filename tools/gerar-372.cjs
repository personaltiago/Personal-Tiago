'use strict';
// Gera o pacote 1.12.372 (sem assinatura) a partir da referência 1.12.371/477, montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (16/12/2026, opção 3): com um treino em andamento, o cartão do Início mostra ESSE treino (e não o próximo pelo
// dia) e o botão diz "Continuar treino"; tocar nele abre o treino. Mesmo critério da aba Treino (1.12.371): treino iniciado nas
// últimas 4 horas. Muda ap-student-finish-control (expõe a regra como APTreinoEmAndamento) e ap-student-ui (cartão e botão),
// os dois em index.html, área alunos. Nada fora dos blocos. NÃO inclui o 1.12.370 (cardio).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.372', SEQUENCE = 478, BASE_VERSION = '1.12.371', BASE_SEQUENCE = 477;
const TITLE = 'Início: continuar o treino em andamento';
const SUMMARY = 'Com um treino em andamento, o Início mostra esse treino e o botão Continuar treino.';
const NOTES = 'Início (aluno): com um treino iniciado nas últimas 4 horas, o cartão principal mostra esse treino, com o título "Treino em andamento" e o botão "Continuar treino", que abre o treino. Sem treino em andamento, o cartão continua como antes (treino de hoje ou o próximo). Descanso, cronômetros e alarmes não mudam.';
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ANTES = {
  'ap-student-finish-control': '891e61a0cc63adb124244a402a122bea5ab91fb3cc3735349b653298a5c25e69',
  'ap-student-ui': null, // conferido abaixo contra o manifesto da referência
};
const RE = (tag, id) => new RegExp('(<' + tag + ' id="' + id + '"[^>]*>)([\\s\\S]*?)(</' + tag + '>)', 'g');
function bloco(html, id) {
  const all = [...html.matchAll(RE('script', id))];
  assert.equal(all.length, 1, id + ' precisa aparecer uma vez');
  return all[0][2];
}
function editar(texto, id, pares) {
  for (const [velho, novo] of pares) {
    assert.equal(texto.split(velho).length, 2, id + ': trecho esperado não encontrado uma vez: ' + velho.slice(0, 90));
    texto = texto.replace(velho, () => novo);
  }
  return texto;
}
// Expõe a regra da aba Treino (1.12.371) para o Início usar o mesmo critério.
const FINISH = [
  [" global.openExerciseHub=function(){abertoPelaTela=false;",
   " global.APTreinoEmAndamento=treinoEmAndamentoRecente;\n global.openExerciseHub=function(){abertoPelaTela=false;"],
];
// Cartão principal do Início e o toque no botão.
const UI = [
  ['a=o||n?.workout||t[0],s=e.querySelector(".home-today [data-training-name]")',
   'ga=window.APTreinoEmAndamento?.(),gb=ga?t.find(x=>x.id===ga)||null:null,a=gb||o||n?.workout||t[0],s=e.querySelector(".home-today [data-training-name]")'],
  ['el("homeTodayTitle").textContent=o?"Treino de hoje":',
   'el("homeTodayTitle").textContent=gb?"Treino em andamento":o?"Treino de hoje":'],
  ['el("homeStartText").textContent=a?"Iniciar treino":"Aguardando treino"',
   'el("homeStartText").textContent=a?gb?"Continuar treino":"Iniciar treino":"Aguardando treino"'],
  ['const t="Próximo treino"===e?findNextScheduledWorkout(new Date)?.workout:workoutForDay((new Date).getDay())||',
   'const ga=window.APTreinoEmAndamento?.(),t="Próximo treino"===e?findNextScheduledWorkout(new Date)?.workout:(ga?r().find(x=>x.id===ga):null)||workoutForDay((new Date).getDay())||'],
];
function gerar(base, hashesReferencia) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  let i = files['index.html'];
  const fAntes = bloco(i, 'ap-student-finish-control'), uAntes = bloco(i, 'ap-student-ui');
  assert.equal(sha(fAntes), ANTES['ap-student-finish-control'], 'ap-student-finish-control: não é o da referência 1.12.371');
  if (hashesReferencia) assert.equal(sha(uAntes), hashesReferencia, 'ap-student-ui: não é o da referência 1.12.371');
  const fDepois = editar(fAntes, 'ap-student-finish-control', FINISH), uDepois = editar(uAntes, 'ap-student-ui', UI);
  i = i.replace(RE('script', 'ap-student-finish-control'), (_, a, __, c) => a + fDepois + c);
  i = i.replace(RE('script', 'ap-student-ui'), (_, a, __, c) => a + uDepois + c);
  files['index.html'] = i;
  for (const f of ['professor.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() {
  const manifesto = JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'));
  return lib.referenciaEfetiva(manifesto);
}
if (require.main === module) {
  const base = referencia();
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.372-Continuar-Treino-Inicio-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(base, sha(bloco(base.files['index.html'], 'ap-student-ui'))));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, bloco };

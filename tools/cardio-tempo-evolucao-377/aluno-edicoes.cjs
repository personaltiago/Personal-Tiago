'use strict';
// Edições ancoradas no bloco ap-progress-sync-source (index.html, referência 1.12.376): na Evolução do aluno, exercício de cardio
// passa a ser medido pelo tempo feito (minutos) em vez da carga. Só a parte APEvolutionReport/APEvolutionView do bloco; a
// sincronização (APWorkoutSync, normalize, envio) não muda. Cada âncora precisa aparecer exatamente uma vez.
const assert = require('node:assert/strict');
const EDICOES = [
  // Report: o que é cardio e quanto tempo foi feito.
  ["  const exerciseId = exercise => text(exercise?.exerciseId || exercise?.id);\n",
   "  const exerciseId = exercise => text(exercise?.exerciseId || exercise?.id);\n" +
   "  // 1.12.377: cardio é medido pelo tempo feito no cronômetro (meta + tempo extra), não pela carga. No treino do aplicativo só vale\n" +
   "  // performedSeconds (o tempo real); o tempo prescrito nunca conta como feito. Na aula presencial, o tempo das séries por tempo.\n" +
   "  const timedExercise = exercise => (text(exercise?.category).toLocaleLowerCase('pt-BR') === 'cardio' && !exercise?.pair) || Number.isInteger(exercise?.performedSeconds);\n" +
   "  function cardioSeconds(record, sets, teacher) {\n" +
   "    if (Number.isInteger(record?.performedSeconds) && record.performedSeconds > 0 && record.performedSeconds <= 86400) return record.performedSeconds;\n" +
   "    if (!teacher) return null;\n" +
   "    const timed = sets.filter(set => set.done && set.unit === 'seconds' && set.amount > 0);\n" +
   "    return timed.length ? timed.reduce((sum, set) => sum + set.amount, 0) : null;\n" +
   "  }\n"],
  ["      const item = {key, name: text(exercise.name), exerciseId: exerciseId(exercise), exercise, index, retired, entries: []};",
   "      const item = {key, name: text(exercise.name), exerciseId: exerciseId(exercise), exercise, index, retired, timed: timedExercise(exercise), entries: []};"],
  ["        const reps = repetitions.length ? repetitions.reduce((sum, value) => sum + value.amount, 0) : null;\n",
   "        const reps = repetitions.length ? repetitions.reduce((sum, value) => sum + value.amount, 0) : null;\n" +
   "        const seconds = item.timed ? cardioSeconds(record, sets, session.source === 'teacher') : null;\n" +
   "        const goalSeconds = item.timed && Number.isInteger(record.goalSeconds) && record.goalSeconds > 0 ? record.goalSeconds : null;\n"],
  ["incomplete: session.incomplete === true, sets, load, totalReps: reps, value: tab === 'repeticoes' ? reps : load});",
   "incomplete: session.incomplete === true, sets, load, totalReps: reps, seconds, goalSeconds,\n" +
   "          value: item.timed ? (seconds === null ? null : Math.round(seconds / 6) / 10) : tab === 'repeticoes' ? reps : load});"],
  // View: unidade do item que está sendo desenhado (min no cardio).
  ["  const unit = () => evTab === 'repeticoes' ? 'rep' : 'kg';",
   "  let unitItem = null;\n  const unit = () => unitItem?.timed ? 'min' : evTab === 'repeticoes' ? 'rep' : 'kg';"],
  ["  const metric = (label, value, note) =>",
   "  // Espaço que não quebra: \"5 min\" nunca fica partido em duas linhas.\n" +
   "  const spoken = seconds => (host.APCardio?.spoken ? host.APCardio.spoken(seconds) : fmt(Math.round(seconds / 6) / 10) + ' min').replace(/ /g, '\\u00a0');\n" +
   "  const cardioLine = entry => '<ul class=\"ap-ev-sets\"><li><span>Tempo feito</span><span class=\"ap-ev-set-load\"><b>' + (entry.seconds === null ? 'Não registrado' : spoken(entry.seconds)) + '</b></span><span>' +\n" +
   "    (entry.goalSeconds ? 'Meta ' + spoken(entry.goalSeconds) + (entry.seconds > entry.goalSeconds ? ' · ' + spoken(entry.seconds - entry.goalSeconds) + ' a mais' : '') : '') + '</span></li></ul>';\n" +
   "  const metric = (label, value, note) =>"],
  ["(item.filtered.length ? '<p class=\"ap-ev-note\">Cada série compara sua carga com o último registro da mesma série.</p>'",
   "(item.filtered.length ? '<p class=\"ap-ev-note\">' + (item.timed ? 'Tempo feito no cronômetro do cardio em cada sessão (meta e tempo extra).' : 'Cada série compara sua carga com o último registro da mesma série.') + '</p>'"],
  ["(entry.value === null ? 'Sem valor registrado' : signed(entry.delta))",
   "(entry.value === null ? (item.timed ? 'Tempo não registrado' : 'Sem valor registrado') : signed(entry.delta))"],
  ["'<ul class=\"ap-ev-sets\">' + entry.sets.map(",
   "(item.timed ? cardioLine(entry) : '<ul class=\"ap-ev-sets\">' + entry.sets.map("],
  ["+ '</span></li>').join('') + '</ul></section>')",
   "+ '</span></li>').join('') + '</ul>') + '</section>')"],
  ["metric(evTab === 'cargas' ? 'Com carga registrada' : 'Com repetições', fmt(tracked)",
   "metric(evTab === 'cargas' ? (data.items.some(item => item.timed) ? 'Com carga ou tempo' : 'Com carga registrada') : (data.items.some(item => item.timed) ? 'Com repetições ou tempo' : 'Com repetições'), fmt(tracked)"],
  ["    html += '<div class=\"ev-section-heading\"><h2>' + (evTab === 'cargas' ?",
   "    unitItem = chosen;\n    html += '<div class=\"ev-section-heading\"><h2>' + (chosen?.timed ? 'Evolução do tempo do cardio' : evTab === 'cargas' ?"],
  ["    html += '<p class=\"ap-ev-method\">' + (evTab === 'cargas' ?",
   "    html += '<p class=\"ap-ev-method\">' + (chosen?.timed ? 'Tempo feito no cardio em cada sessão, em minutos (meta e tempo extra do cronômetro).' : evTab === 'cargas' ?"],
  ["    html += '<div class=\"ev-chart-panel\">' + evChart(chosen ? chosen.points.map(entry => ({when: entry.when, label: date(entry.when), y: entry.value})) : []) + '</div>';",
   "    const chart = evChart(chosen ? chosen.points.map(entry => ({when: entry.when, label: date(entry.when), y: entry.value})) : []);\n" +
   "    html += '<div class=\"ev-chart-panel\">' + (chosen?.timed ? chart.replace(/>(Carga \\(kg\\)|Repetições)</, '>Tempo (min)<') : chart) + '</div>';"],
  ["    const row = item => {\n",
   "    const row = item => {\n      unitItem = item;\n"],
  ["    root.innerHTML = html; root.prepend(control);",
   "    unitItem = null;\n    root.innerHTML = html; root.prepend(control);"],
];
function aplicar(antes) {
  let texto = antes;
  for (const [de, para] of EDICOES) {
    assert.equal(texto.split(de).length, 2, 'âncora precisa aparecer uma vez: ' + de.slice(0, 80));
    texto = texto.replace(de, () => para);
  }
  return texto;
}
module.exports = { aplicar, EDICOES };

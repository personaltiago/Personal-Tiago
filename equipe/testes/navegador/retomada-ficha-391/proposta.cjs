'use strict';

// Experimento sobre o HTML da 390, em memória. Não grava nem versiona pacotes.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const professor390 = 'a3f8f66213276c595f3d51919a3b4fac7ce15964f28f7e811d7cbeae76c58842';

// Esta função será inserida no script principal do professor. Só a montagem dos
// cartões recebe a consulta. A lista é obtida dentro de withRemoved, para que
// fichas antigas continuem a resolver exercícios retirados do catálogo visível.
function createWorkoutDayLookup() {
  let items, byName;
  function all() {
    return (items ??= workoutCatalogItems());
  }
  function matches(name) {
    if (!byName) {
      byName = new Map();
      for (const item of all()) {
        const aliases = Array.isArray(item.aliases) ? item.aliases : [];
        const keys = new Set([item.name, ...aliases].map(workoutSearchKey));
        // Um item entra uma vez por nome, mantendo homônimos na ordem original.
        for (const key of keys) {
          if (!byName.has(key)) byName.set(key, []);
          byName.get(key).push(item);
        }
      }
    }
    return byName.get(name) || [];
  }
  return { all, matches };
}

function aplicar(html) {
  assert.equal(sha256(html), professor390, 'Base divergente. Rever os trechos antes de aplicar.');
  function trocar(antes, depois, vezes = 1) {
    assert.equal(html.split(antes).length - 1, vezes, 'Trecho ausente ou repetido: ' + antes);
    html = html.replaceAll(antes, () => depois);
  }
  trocar('function workoutExerciseVideoUrl(ex){', 'function workoutExerciseVideoUrl(ex,lookup){');
  trocar('function withWorkoutGuidance(ex={}){', 'function withWorkoutGuidance(ex={},lookup){');
  trocar(
    'const items=workoutCatalogItems(),name=workoutSearchKey(ex.name);',
    'const items=lookup?lookup.all():workoutCatalogItems(),name=workoutSearchKey(ex.name);',
    2,
  );
  trocar(
    'const matches=items.filter(item=>workoutCatalogSameName(ex,item));',
    'const matches=lookup?lookup.matches(name):items.filter(item=>workoutCatalogSameName(ex,item));',
    2,
  );
  trocar(
    'function workoutExerciseCard(original,index,p,day,{running,archived,opened,expandAll}){',
    createWorkoutDayLookup.toString() +
      '\nfunction workoutExerciseCard(original,index,p,day,{running,archived,opened,expandAll},lookup){',
  );
  trocar(
    'APCardioTeacher.card(withWorkoutGuidance(original),index,',
    'APCardioTeacher.card(withWorkoutGuidance(original,lookup),index,',
  );
  trocar(
    'withWorkoutGuidance(original),draft=workoutExerciseDraft(p,day,ex),video=workoutExerciseVideoUrl(ex),',
    'withWorkoutGuidance(original,lookup),draft=workoutExerciseDraft(p,day,ex),video=workoutExerciseVideoUrl(ex,lookup),',
  );
  trocar(
    "  const root=document.getElementById('workoutDayContent'),opened=",
    "  const lookup=createWorkoutDayLookup();\n  const root=document.getElementById('workoutDayContent'),opened=",
  );
  trocar(
    'workoutExerciseCard(ex,index,p,day,{running,archived,opened,expandAll})',
    'workoutExerciseCard(ex,index,p,day,{running,archived,opened,expandAll},lookup)',
  );
  return html;
}

module.exports = { aplicar, sha256 };

// Protótipo B (passo 2 do travamento da ficha): durante a montagem da área online de UM aluno (APStudentModel.makeArea), os itens
// do catálogo de exercícios são montados uma vez só e as chaves de nome de cada item são calculadas uma vez, em vez de a cada
// consulta (duas por exercício de cada ficha). A memória nasce no começo da chamada e é descartada no fim: não guarda nada entre um
// aluno e outro nem entre um envio e outro, então qualquer alteração (ficha, catálogo, cadastro) já vale na próxima montagem.
// A montagem é síncrona; nada muda o estado no meio dela.
// Não grava nada e não muda o que é enviado ao Firebase (o teste de equivalência compara as áreas de todos os alunos).
// workoutAppCatalogExercise é chamada pelo nome global dentro de workoutCatalogItems, por isso a troca alcança os embrulhos que já
// existem (ap-workout-previous-series, ap-workout-corrections) sem mexer neles.
(function () {
  'use strict';
  const model = window.APStudentModel, item = window.workoutAppCatalogExercise, mesmoNome = window.workoutCatalogSameName;
  if (!model || typeof model.makeArea !== 'function' || typeof item !== 'function' || typeof mesmoNome !== 'function' ||
    item.__apCatalogoPorArea || mesmoNome.__apCatalogoPorArea) return;
  let memoria = null, chaves = null;
  const lembrado = function (ex) {
    if (!memoria || !ex || typeof ex !== 'object') return item.apply(this, arguments);
    let pronto = memoria.get(ex);
    if (pronto === undefined) { pronto = item.apply(this, arguments); memoria.set(ex, pronto); }
    return pronto;
  };
  lembrado.__apCatalogoPorArea = true;
  window.workoutAppCatalogExercise = lembrado;
  // Mesmo resultado de workoutCatalogSameName: as chaves do nome e dos apelidos de cada item são calculadas uma vez por montagem.
  const comparar = function (value, template) {
    if (!chaves || !value || !template || typeof template !== 'object') return mesmoNome.apply(this, arguments);
    let doItem = chaves.get(template);
    if (doItem === undefined) {
      doItem = new Set([template.name, ...(Array.isArray(template.aliases) ? template.aliases : [])].map(c => workoutSearchKey(c)));
      chaves.set(template, doItem);
    }
    return doItem.has(workoutSearchKey(value.name));
  };
  comparar.__apCatalogoPorArea = true;
  window.workoutCatalogSameName = comparar;
  const makeArea = function () {
    const dono = memoria === null;
    if (dono) { memoria = new Map(); chaves = new Map(); }
    try { return model.makeArea.apply(this, arguments); }
    finally { if (dono) { memoria = null; chaves = null; } }
  };
  makeArea.__apCatalogoPorArea = true;
  window.APStudentModel = Object.freeze({...model, makeArea});
})();

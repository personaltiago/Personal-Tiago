// Protótipo A (só para teste, não é atualização): guarda o resultado de workoutSearchKey(texto).
// A função é pura: o mesmo texto dá sempre a mesma chave (normalize, sem acentos, minúsculas pt-BR, espaços).
// Nada de dados da agenda fica guardado, então não há risco de mostrar informação velha. Limite de 20.000 textos.
(function () {
  'use strict';
  const original = window.workoutSearchKey;
  if (typeof original !== 'function' || original.__apMemo) return;
  const cache = new Map();
  const memo = function (value) {
    const texto = String(value || '');
    let chave = cache.get(texto);
    if (chave === undefined) {
      if (cache.size >= 20000) cache.clear();
      chave = original(texto);
      cache.set(texto, chave);
    }
    return chave;
  };
  memo.__apMemo = true;
  window.workoutSearchKey = memo;
})();

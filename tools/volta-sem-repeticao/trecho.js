// Volta ao app sem repetição (professor). Medido no aparelho do Tiago (relatório do diagnóstico, 21/12/2026): a cada desbloqueio o
// refreshAgendaState roda DUAS vezes (a segunda de 1,0 a 2,6 s depois da primeira), cada passada relê o banco, redesenha todas as telas
// e reagenda os alarmes: ~150 ms de trabalho idêntico depois que a tela já voltou. Aqui, a segunda passada é dispensada quando:
//   • a anterior terminou há menos de 5 s;
//   • nenhuma outra janela do app gravou nada no armazenamento desde então (evento "storage", que a gravação de outra tela dispara);
//   • é a chamada sem argumentos, a que o desbloqueio faz.
// Nesses casos o banco lido seria o mesmo que já está na memória e na tela. Qualquer outra chamada (primeira, depois de 5 s, depois de uma
// gravação de outra tela, com argumentos, depois de um erro) roda normalmente e por inteiro. Não grava nada; não mexe em dados, alarmes,
// descansos, cronômetros, notificações nem Firebase; a função original continua sendo chamada com os mesmos argumentos e devolve o mesmo.
(function () {
  'use strict';
  if (window.APVoltaSemRepeticao) return;
  const JANELA = 5000;
  let fim = null, sujo = false, rodando = false, puladas = 0;
  window.addEventListener('storage', () => { sujo = true; });
  function instalar() {
    const original = window.refreshAgendaState;
    if (typeof original !== 'function' || original.__apVoltaSemRepeticao) return;
    const nova = function () {
      const t = performance.now();
      if (!rodando && fim !== null && !sujo && arguments.length === 0 && t >= fim && t - fim < JANELA) { puladas++; return; }
      rodando = true;
      try {
        const resultado = original.apply(this, arguments);
        fim = performance.now(); sujo = false;
        return resultado;
      } finally { rodando = false; }
    };
    nova.__apVoltaSemRepeticao = true;
    window.refreshAgendaState = nova;
  }
  window.APVoltaSemRepeticao = Object.freeze({puladas: () => puladas});
  // Fica por fora dos embrulhos dos outros blocos (diagnóstico, pagamento pendente, arquivamento): instala depois que a página termina de carregar.
  if (document.readyState === 'complete') setTimeout(instalar, 50);
  else window.addEventListener('load', () => setTimeout(instalar, 50), {once: true});
})();

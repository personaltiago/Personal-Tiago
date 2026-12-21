// Foco no treino presencial (protótipo C, testes isolados de 21/12/2026). Enquanto a ficha de um dia com execução ativa está aberta
// na tela do professor, a publicação das áreas online dos alunos (bloco data-ap-student-area, 350 ms depois de cada renderAll, save e
// commitWorkoutChange, inclusive na volta do desbloqueio) reaproveita a última área que ELA MESMA montou nesta abertura do app para
// cada aluno, em vez de remontar a de todos. Assim o envio é chamado do mesmo jeito, com o mesmo conteúdo que já tinha sido enviado:
// nada novo sobe enquanto o treino está na tela. Quando o treino termina, é parado, a ficha do dia é fechada ou o app é reaberto, a
// próxima publicação volta a montar tudo do zero com os dados atuais. Outros chamadores (relógio, "tentar de novo") passam ajudantes
// novos a cada chamada e nunca recebem área guardada. Não grava nada; não mexe em dados, alarmes, descanso, cronômetros ou Firebase.
(function () {
  'use strict';
  if (window.__apFocoNoTreino) return;
  window.__apFocoNoTreino = true;
  // Por objeto de ajudantes (o da publicação é um só, criado uma vez): ajudantes → (id do aluno → última área montada).
  const guardadas = new WeakMap();
  function emFoco() {
    try {
      const dialogo = document.getElementById('workoutDayDialog');
      if (!dialogo || !dialogo.classList.contains('open')) return false;
      const plano = currentWorkoutPlan(), dia = currentWorkoutDay();
      return !!plano && !!dia && workoutRunning(plano, dia) === true;
    } catch (_) { return false; }
  }
  function instalar() {
    const modelo = window.APStudentModel;
    if (!modelo || typeof modelo.makeArea !== 'function' || modelo.makeArea.__apFocoNoTreino) return;
    const makeArea = function (estado, aluno, ajudantes) {
      const id = aluno && typeof aluno === 'object' ? aluno.id : undefined;
      const usavel = id !== undefined && !!ajudantes && typeof ajudantes === 'object';
      if (usavel && emFoco()) {
        const doGrupo = guardadas.get(ajudantes);
        if (doGrupo && doGrupo.has(id)) return doGrupo.get(id);
      }
      const area = modelo.makeArea.apply(this, arguments);
      if (usavel) {
        let doGrupo = guardadas.get(ajudantes);
        if (!doGrupo) { doGrupo = new Map(); guardadas.set(ajudantes, doGrupo); }
        doGrupo.set(id, area);
      }
      return area;
    };
    makeArea.__apFocoNoTreino = true;
    window.APStudentModel = Object.freeze({...modelo, makeArea});
  }
  // O último a embrulhar makeArea (ap-feedback-symbol) vem depois deste bloco: instala quando a página termina de carregar.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', instalar, {once: true});
  else instalar();
})();

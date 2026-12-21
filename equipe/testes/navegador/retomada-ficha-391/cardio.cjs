'use strict';
const assert = require('node:assert/strict');
const { abrir, base, candidato } = require('./base.cjs');
const cenario = require('./cenario.cjs');

async function verificar(browser, html, modo) {
  const { p, errors } = await cenario(browser, 'treino-catalogo', html);
  try {
    const passos = await p.evaluate((modo) => {
      const w = frames[0],
        d = w.document,
        k = 'agendaPersonalTL_v1';
      if (w.navigator.onLine) throw Error('Teste requer modo offline');
      window.APaccounts = {
        isTeacher: () => true,
        teacherUid: () => 'professor-ficticio',
        knownAreas: () => [],
        stage() {},
        refreshPreview() {},
        status: () => null,
      };
      const db = JSON.parse(localStorage.getItem(k));
      const ex = {
        id: 'esteira',
        name: 'Caminhada de teste',
        category: 'Cardio',
        durationSeconds: 30,
        cardioMode: modo,
        sets: '1',
        reps: '30 s',
      };
      db.workoutPlans[0].days[0].exercises.unshift(ex);
      localStorage.setItem(k, JSON.stringify(db));
      const passos = [];
      const relogio = () => d.querySelector('#workoutDayContent [data-exercise-id=esteira] .ap-cardio-clock');
      function clicar(acao) {
        const botao = relogio().querySelector('[data-cardio-action=' + acao + ']');
        if (!botao || botao.disabled || botao.hidden) throw Error('Ação indisponível ' + acao);
        botao.click();
      }
      function observar(segundos, esperado, tempo) {
        w.hora = '2026-12-18T09:30:' + String(segundos).padStart(2, '0') + '.000';
        const evento = teste();
        const node = relogio();
        const tela = node?.querySelector('[data-cardio-time]').textContent;
        if (node?.dataset.cardioMode !== modo || node.dataset.state !== esperado || tela !== tempo)
          throw Error(JSON.stringify({ modo, segundos, esperado, tempo, tela, estado: node?.dataset.state }));
        const rascunho = JSON.parse(localStorage.getItem(k)).workoutDrafts['p|dia'];
        passos.push({ estado: node.dataset.state, tela, rascunho, alarmes: evento.alarmes });
      }
      observar(0, 'idle', '00:30');
      clicar('start');
      observar(7, 'running', '00:23');
      clicar('pause');
      observar(12, 'paused', '00:23');
      clicar('start');
      observar(25, 'running', '00:10');
      if (modo === 'fixed') observar(39, 'completed', '00:30');
      else {
        observar(39, 'extra', '00:34');
        clicar('pause');
        observar(49, 'extra-paused', '00:34');
      }
      return passos;
    }, modo);
    assert.deepEqual(errors, []);
    const final = passos.at(-1).rascunho.values.esteira;
    assert.equal(final.done, modo === 'fixed');
    assert.equal(final.series[1].seconds, modo === 'fixed' ? 30 : 34);
    return passos;
  } finally {
    await p.close();
  }
}
(async () => {
  const b = await abrir();
  try {
    const corrigido = candidato('--correcao-a');
    for (const modo of ['fixed', 'goal']) {
      const original = await verificar(b, base['professor.html'], modo);
      const resultado = await verificar(b, corrigido, modo);
      assert.deepEqual(resultado, original);
      console.log(
        'OK',
        modo,
        resultado.map((x) => x.estado + ' ' + x.tela).join(' → '),
        '• registro',
        resultado.at(-1).rascunho.values.esteira.series[1].seconds,
        's',
      );
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

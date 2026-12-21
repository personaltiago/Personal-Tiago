'use strict';
// Comparação offline. Usa apenas o HTML de teste que o PR #340 já contém em memória.
const assert = require('node:assert/strict');
const { abrir, base, sha256 } = require('./base.cjs');
const { aplicar } = require('./proposta.cjs');
const A = require('../../desempenho-treino/correcao-a.cjs');
const cenario = require('./cenario.cjs');
const original = base['professor.html'];
const paginas = { base: original, A: A.aplicar(original, A.montar()), L: aplicar(original) };
assert.equal(sha256(paginas.A), 'dbf1b22577bf3b6b4487fa21d83037b18985d3ca46dc87548a4bf78aae09d9ef');

async function preparar(p, fichas) {
  await p.evaluate((n) => {
    const w = frames[0],
      k = 'agendaPersonalTL_v1',
      db = JSON.parse(localStorage.getItem(k));
    const itens = w.workoutCatalogItems().filter((e) => !e.catalogRemoved);
    const modelo = db.workoutPlans[0];
    db.workoutPlans = db.students.slice(0, n).map((s, i) => {
      const plano = structuredClone(modelo);
      plano.studentId = s.id;
      if (i) plano.id = 'p' + i;
      plano.visibility = 'always';
      plano.days[0].exercises.forEach((ex, j) => {
        const item = itens[(i * 31 + j * 7) % itens.length];
        ex.name = item.name;
        if (j % 2) ex.catalogId = item.id;
        ex.load = i + j + 5 + ' kg';
      });
      return plano;
    });
    localStorage.setItem(k, JSON.stringify(db));
    w.refreshAgendaState();
  }, fichas);
  await p.waitForTimeout(700);
}

async function medir(p, professor) {
  return p.evaluate(async (ativo) => {
    const w = frames[0],
      d = w.document;
    if (w.navigator.onLine) throw Error('O teste requer modo offline');
    const k = 'agendaPersonalTL_v1',
      antes = localStorage.getItem(k);
    const areas = [],
      lotes = [];
    // Intercepta apenas a ponte da página-pai fictícia. Nenhum SDK de rede.
    window.APaccounts = {
      isTeacher: () => ativo,
      teacherUid: () => '',
      stage: (a) => areas.push(a),
      refreshPreview() {},
      knownAreas: () => [],
      status: () => null,
      retry() {},
    };
    const agendar = w.setTimeout;
    const t0 = performance.now(),
      agora = () => +(performance.now() - t0).toFixed(1);
    w.setTimeout = function (fn, ms, ...args) {
      if (ms !== 350 || fn.name !== 'publish') return agendar.call(this, fn, ms, ...args);
      return agendar.call(
        this,
        function (...params) {
          const inicio = agora();
          try {
            return fn.apply(this, params);
          } finally {
            lotes.push({ inicio, fim: agora() });
          }
        },
        ms,
        ...args,
      );
    };
    try {
      // Sondas de disponibilidade da fila JS. Não simulam um toque físico.
      const timer = (ms) => new Promise((resolve) => setTimeout(() => resolve(agora()), ms));
      const cedo = timer(100),
        tarde = timer(1000);
      const ev = teste();
      const imediato = agora();
      const t100 = await cedo,
        t1000 = await tarde;
      await timer(500);
      if (antes !== localStorage.getItem(k)) throw Error('Base modificada');
      return { imediato, t100, t1000, lotes, alarmes: ev.alarmes, areas };
    } finally {
      w.setTimeout = agendar;
      delete window.APaccounts;
    }
  }, professor);
}

(async () => {
  const b = await abrir();
  try {
    console.log(
      JSON.stringify({
        navegador: b.version(),
        sha256: Object.fromEntries(Object.entries(paginas).map(([k, v]) => [k, sha256(v)])),
      }),
    );
    let referencia;
    for (const tela of ['more', 'treino-livre']) {
      for (const [pagina, html] of Object.entries(paginas)) {
        const { p, errors } = await cenario(b, tela, html);
        try {
          await preparar(p, 10);
          const cdp = await p.context().newCDPSession(p);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
          for (const professor of pagina === 'base' ? [false, true, true, true] : [true, true, true]) {
            const { areas, ...medida } = await medir(p, professor);
            assert.equal(medida.alarmes, 2);
            assert.equal(medida.lotes.length, 1);
            assert.equal(areas.length, professor ? 30 : 0);
            const hash = sha256(JSON.stringify(areas));
            if (professor) {
              assert.equal(new Set(areas.map((a) => a.studentId)).size, 30);
              assert.equal(areas.filter((a) => a.plans.length).length, 10);
              assert.equal(
                areas
                  .flatMap((a) => a.plans)
                  .flatMap((p) => p.days)
                  .flatMap((d) => d.exercises).length,
                120,
              );
              referencia ??= hash;
              assert.equal(hash, referencia, 'Saída diferente na área do aluno');
            }
            console.log(JSON.stringify({ tela, pagina, professor, ...medida, hash }));
            assert.deepEqual(errors, []);
          }
        } finally {
          await p.close();
        }
      }
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

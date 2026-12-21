'use strict';
const { abrir } = require('./base.cjs');
const cenario = require('./cenario.cjs');
(async () => {
  const b = await abrir();
  try {
    for (const mode of ['treino', 'more', 'dashboard']) {
      const { p, errors } = await cenario(b, mode);

      const cdp = await p.context().newCDPSession(p);
      await p.evaluate(() => {
        preparar();
        const w = frames[0],
          d = w.document;
        window.proc = {};
        window.policy = 'base';
        for (let k of [
          'renderWorkoutDay',
          'renderWorkoutStudent',
          'renderWorkouts',
          'syncNativeAlarms',
          'renderDashboard',
          'renderAll',
          'refreshAgendaState',
        ]) {
          const f = w[k];
          w[k] = function (...args) {
            if (policy === 'isolar' && k === 'renderWorkoutDay') return;
            const start = performance.now();
            try {
              return f.apply(this, args);
            } finally {
              proc[k] = (proc[k] || 0) + performance.now() - start;
            }
          };
        }
      });
      if (mode === 'treino') {
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.start');
        await p.evaluate(() => {
          for (let i = 0; i < 4; i++) teste();
        });
        const { profile } = await cdp.send('Profiler.stop');
        console.log(
          profile.nodes
            .filter((n) => n.hitCount)
            .sort((a, b) => b.hitCount - a.hitCount)
            .slice(0, 12)
            .map((n) => [n.callFrame.functionName, n.callFrame.lineNumber + 1, n.hitCount]),
        );
      }
      for (const rate of [1, 4]) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        const result = await p.evaluate(
          async ({ mode, rate }) => {
            const sets = mode === 'treino' ? ['base', 'isolar'] : ['base'],
              by = Object.fromEntries(sets.map((k) => [k, []]));
            for (let i = 0; i < (rate === 1 ? 12 : 6); i++) {
              for (let policy of i % 2 ? [...sets].reverse() : sets) {
                await new Promise((r) => requestAnimationFrame(r));
                window.policy = policy;
                window.proc = {};
                let w = frames[0],
                  d = w.document;
                const t = performance.now(),
                  result = teste();
                const ms = performance.now() - t;
                by[policy].push({
                  ms,
                  ...proc,
                  alarmes: result.alarmes,
                  dom: d.querySelector('#workoutDayContent')?.getElementsByTagName('*').length || 0,
                });
              }
            }
            const stats = {};
            for (const [k, rows] of Object.entries(by)) {
              stats[k] = { ciclos: rows.length };
              for (let campo of Object.keys(rows[0])) {
                const vals = rows.map((r) => r[campo] || 0).sort((a, b) => a - b);
                stats[k][campo] = +((vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2).toFixed(2);
              }
            }
            return stats;
          },
          { mode, rate },
        );
        console.log(JSON.stringify({ mode, rate, result, errors: errors.slice(0, 2) }));
      }
      require('node:assert/strict').deepEqual(errors, []);
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

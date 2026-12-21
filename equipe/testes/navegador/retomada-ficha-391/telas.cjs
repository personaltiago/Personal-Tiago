'use strict';
const { abrir } = require('./base.cjs');
const cenario = require('./cenario.cjs');
(async () => {
  const b = await abrir();
  try {
    for (const mode of ['more', 'dashboard', 'workouts', 'treino', 'treino-aberto']) {
      const { p, errors } = await cenario(b, mode);

      const res = await p.evaluate(async () => {
        const w = frames[0],
          d = w.document,
          box = root(),
          quadro = () => new Promise((r) => requestAnimationFrame(r)),
          rows = [];
        let el = d.elementFromPoint(162, 548);
        const chain = [];
        while (el) {
          let cs = w.getComputedStyle(el);
          if (el.clientHeight < el.scrollHeight - 3 || cs.touchAction !== 'auto')
            chain.push([
              el.tagName,
              el.id,
              el.className.slice?.(0, 45),
              el.clientHeight,
              el.scrollHeight,
              cs.overflowY,
              cs.touchAction,
            ]);
          el = el.parentElement;
        }
        preparar();
        await quadro();
        for (let i = 0; i < 30; i++) {
          await quadro();
          rows.push(teste());
        }
        const med = (k) => {
          const sorted = rows.map((row) => row[k]).sort((a,b) => a-b);
          return +((sorted[14] + sorted[15]) / 2).toFixed(1);
        };
        return {
          chain,
          screen: box.className,
          alarmes: rows.map((i) => i.alarmes).reduce((a, b) => a + b),
          med: med('ms'),
          layout: med('layout'),
          substituidos: rows.filter((r) => r.substituido).length,
          scrollReset: rows.filter((r) => r.bef !== r.depois).length,
          first: rows[0],
        };
      });
      const cdp = await p.context().newCDPSession(p),
        touch = (type, y) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 172, y, id: 1 }] : [] });
      let mov = [];
      for (let when of ['sem', 'antes', 'durante']) {
        await p.evaluate(() => preparar());
        await p.waitForTimeout(160);
        const y = await p.evaluate(() => root().scrollTop);
        if (when === 'antes') await p.evaluate(() => teste());
        await touch('touchStart', 558);
        if (when === 'durante') await p.evaluate(() => teste());
        for (let k = 1; k <= 10; k++) {
          await touch('touchMove', 558 - 20 * k);
          await p.waitForTimeout(24);
        }
        await touch('touchEnd');
        await p.waitForTimeout(220);
        mov.push([when, y, await p.evaluate(() => root().scrollTop)]);
      }
      console.log(JSON.stringify({ mode, res, mov, errors: errors.slice(0, 2) }));
      const assert = require('node:assert/strict');
      assert.deepEqual(errors, []);
      assert.equal(res.scrollReset, 0, mode);
      for (const [when, before, after] of mov) {
        assert.ok(after > before, mode + ' / ' + when + ' sem rolagem');
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

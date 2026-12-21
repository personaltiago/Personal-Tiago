'use strict';
const assert = require('node:assert/strict');
const { abrir, base, candidato, sha256 } = require('./base.cjs');
const cenario = require('./cenario.cjs');

async function prepararCenario(browser, mode, html, prototipo) {
  const { p, errors } = await cenario(browser, mode, html);
  const cdp = await p.context().newCDPSession(p);
  // --prototipo reproduz o ensaio inicial que substituía temporariamente duas
  // funções globais. A proposta usa uma consulta local passada para cada cartão.
  await p.evaluate((prototipo) => {
    preparar();
    const w = frames[0],
      d = w.document;
    const dia = w.renderWorkoutDay,
      itens = w.workoutCatalogItems,
      chave = w.workoutSearchKey;

    if (prototipo) {
      w.renderWorkoutDay = function (...args) {
        const origem = w.workoutCatalogItems,
          normalizar = w.workoutSearchKey;
        let lista;
        const cache = new Map();
        w.workoutCatalogItems = function () {
          return (lista ??= origem.call(this));
        };
        w.workoutSearchKey = function (s) {
          if (typeof s !== 'string') return normalizar.call(this, s);
          if (!cache.has(s)) cache.set(s, normalizar.call(this, s));
          return cache.get(s);
        };
        try {
          return dia.apply(this, args);
        } finally {
          w.workoutCatalogItems = origem;
          w.workoutSearchKey = normalizar;
        }
      };
    }
    window.ver = () => {
      const root = d.querySelector('#workoutDayContent'),
        ids = new Map();
      const campos = [...root.querySelectorAll('textarea[id^=apObservation]')];
      if (campos.length !== 12) throw Error('Faltam observações');
      for (const t of campos) {
        if (ids.has(t.id) || t.labels.length !== 1 || t.labels[0].closest('section') !== t.closest('section'))
          throw Error('ID de observação inválido');
        ids.set(t.id, 'apObservation' + ids.size);
      }
      for (const button of root.querySelectorAll('[aria-controls^=apExerciseInstructions]')) {
        const id = button.getAttribute('aria-controls');
        if (
          ids.has(id) ||
          root.querySelectorAll('#' + id).length !== 1 ||
          button.closest('.workout-exercise') !== root.querySelector('#' + id).closest('.workout-exercise')
        )
          throw Error('Referência de instrução inválida');
        ids.set(id, 'apExerciseInstructions' + ids.size);
      }
      return root.innerHTML.replace(
        /(?:apObservation|apExerciseInstructions)[0-9]+/g,
        (x) => ids.get(x) ?? x,
      );
    };
    window.contar = () => {
      let nomes = 0,
        listas = 0,
        unicos = new Set();
      w.workoutCatalogItems = function () {
        listas++;
        return itens.call(this);
      };
      w.workoutSearchKey = function (s) {
        nomes++;
        unicos.add(s);
        return chave.call(this, s);
      };
      try {
        w.renderWorkoutDay();
        return { nomes, listas, unicos: unicos.size, tamanho: itens().length };
      } finally {
        w.workoutCatalogItems = itens;
        w.workoutSearchKey = chave;
      }
    };
  }, prototipo);

  const contagem = await p.evaluate(() => contar());
  return { p, errors, cdp, contagem };
}
function resumo(valores) {
  const v = valores.slice().sort((a, b) => a - b);
  return {
    mediana: +((v[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / 2).toFixed(1),
    amostras: valores,
  };
}
async function medir(browser, mode, html, prototipo, tripla) {
  const original = await prepararCenario(browser, mode, base['professor.html'], false);
  const paginas = [original];
  try {
    if (tripla) paginas.push(await prepararCenario(browser, mode, tripla, false));
    const proposta = await prepararCenario(browser, mode, html, prototipo);
    paginas.push(proposta);
    if (tripla) console.log(JSON.stringify({ mode, contagens: paginas.map((x) => x.contagem) }));
    else console.log(JSON.stringify({ mode, original: original.contagem, proposta: proposta.contagem }));
    // A memoriza os textos sem retirar as chamadas. L deve fazer uma só montagem.
    if (tripla || process.argv[2] === '--correcao-a')
      assert.deepEqual(paginas[1].contagem, original.contagem);
    if (process.argv[2] !== '--correcao-a') {
      assert.equal(proposta.contagem.listas, 1);
      assert.ok(proposta.contagem.nomes < original.contagem.nomes);
    }
    for (const rate of tripla ? [4, 1] : [1, 4]) {
      for (const x of paginas) await x.cdp.send('Emulation.setCPUThrottlingRate', { rate });
      const tempos = paginas.map(() => []);
      // Todas as seis permutações das três páginas, com duas passagens por posição.
      const ordens = tripla
        ? [
            [0, 1, 2],
            [2, 1, 0],
            [1, 2, 0],
            [0, 2, 1],
            [2, 0, 1],
            [1, 0, 2],
          ]
        : Array.from({ length: rate === 1 ? 10 : 5 }, (_, i) => (i % 2 ? [1, 0] : [0, 1]));
      for (const [i, ordem] of ordens.entries()) {
        const telas = [];
        for (const j of ordem) {
          const { p } = paginas[j];
          const resultado = await p.evaluate(async () => {
            await new Promise((r) => requestAnimationFrame(r));
            const t = performance.now(),
              evento = teste(),
              ms = performance.now() - t;
            return { ms, evento, html: ver() };
          });
          assert.equal(resultado.evento.alarmes, 2);
          assert.equal(resultado.evento.depois, resultado.evento.bef);
          tempos[j].push(+resultado.ms.toFixed(1));
          telas[j] = sha256(resultado.html);
        }
        for (const outra of telas.slice(1))
          assert.equal(telas[0], outra, 'A ficha mudou: ' + mode + ', rodada ' + (i + 1));
      }
      if (tripla) console.log(JSON.stringify({ mode, rate, tempos: tempos.map(resumo) }));
      else
        console.log(
          JSON.stringify({
            mode,
            rate,
            pares: ordens.length,
            original: resumo(tempos[0]),
            proposta: resumo(tempos[1]),
          }),
        );
    }
    assert.deepEqual(
      paginas.flatMap((x) => x.errors),
      [],
    );
  } finally {
    for (const x of paginas) await x.p.close();
  }
}
(async () => {
  const prototipo = process.argv[2] === '--prototipo';
  const tripla = process.argv[2] === '--tripla' ? candidato('--correcao-a') : null;
  const html = prototipo ? base['professor.html'] : candidato(tripla ? undefined : process.argv[2]);
  if (prototipo) console.log('Protótipo do ZIP, substituição temporária em memória');
  const browser = await abrir();
  try {
    for (const mode of ['treino-livre', 'treino-catalogo'])
      await medir(browser, mode, html, prototipo, tripla);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

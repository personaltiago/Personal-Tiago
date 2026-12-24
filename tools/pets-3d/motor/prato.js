// Prato servido no chão: cai, quica de leve, esvazia a cada mordida e some depois de vazio. Quem decide a hora de morder é a vontade do pet (alma.js).
const AP_PET_PRATO = (() => {
  'use strict';
  const C = typeof AP_PET_COMIDA === 'object' ? AP_PET_COMIDA : require('./comida.js'), {max, min} = Math, PESO = 30, mix = (a, b, t) => a + (b - a) * t;
  function criar() {
    const p = {tem: false, id: '', x: 0, y: 0, z: 0, vy: 0, giro: 0, r: C.RAIO, resta: 0, caindo: false, vazio: 0, tam: 1};
    p.serve = (id, x, z, y = 2.6, giro = 0) => Object.assign(p, {tem: true, id, x, z, y, giro, vy: 0, resta: 1, caindo: true, vazio: 0, tam: 1});
    p.alto = () => { const b = C.COMIDAS[p.id].boca; return p.y + mix(b[1], b[0], p.resta) * p.r; }; // altura da comida que falta
    p.morde = () => { p.resta = max(0, Math.round((p.resta - 1 / C.MORDIDAS) * C.MORDIDAS) / C.MORDIDAS); return p.resta > 0; };
    p.tira = () => { p.tem = false; p.resta = 0; };
    // vazio: o prato fica um instante e encolhe até sumir
    p.passa = dt => { if (!p.tem) return; if (p.caindo) { p.vy -= PESO * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; if (p.vy < -3) p.vy *= -.24; else { p.vy = 0; p.caindo = false; } } } if (p.resta <= 0) { p.vazio += dt; const t = min(1, max(0, (p.vazio - 1.1) / .32)); p.tam = 1 - t * t; if (t >= 1) p.tira(); } };
    return p;
  }
  return {criar};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_PRATO;

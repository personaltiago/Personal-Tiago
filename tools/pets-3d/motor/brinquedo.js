// Brinquedos: tênis (cabe na boca), basquete, praia e novelo (grandes: ele empurra rolando com o focinho). Raio na medida do pet; a de tênis é desenhada por corpo.js.
const AP_PET_BRINQUEDO = (() => {
  'use strict';
  const T = typeof AP_PET_TRAJE === 'object' ? AP_PET_TRAJE : require('./traje.js'), {malha, grade, tubo, hex, nrm, cruz, sorteio} = T, {sin, cos, asin, PI, abs} = Math, TAU = PI * 2, COURO = 25, PRAIA = 26, LA = 27;
  // quica: quanto volta do chão · rola e grama: freios · ar: resistência (a de praia flutua) · peso: gravidade
  const BOLAS = {
    ball: {raio: .34, quica: .60, rola: 1.4, grama: 1.6, ar: 0, peso: 30},
    basket: {raio: .50, empurra: true, quica: .72, rola: 1.0, grama: 1.4, ar: 0, peso: 30},
    beach: {raio: .62, empurra: true, quica: .62, rola: 1.7, grama: 1.3, ar: .85, peso: 13},
    yarn: {raio: .45, empurra: true, quica: .22, rola: 2.2, grama: 1.9, ar: 0, peso: 30}
  };
  const FAZ = {
    basket(M) { esfera(M, 1, hex('#d9702a'), COURO, .34, 44, 28); },
    beach(M) { esfera(M, 1, [.97, .96, .92], PRAIA, .95, 44, 28); },
    yarn(M) { // a primeira volta cobre a bola inteira; por cima, feixes cruzados, um depois do outro, como quem enrola de verdade
      const r = sorteio(17), C = hex('#cc4661'), f = .046; esfera(M, .86, C.map(c => c * .40), LA, 0, 20, 12);
      [[[.10, 1, .16], 21], [[1, .22, .36], 12], [[-.42, .50, .86], 10], [[.62, -.66, .50], 8], [[.50, .62, -.72], 7], [[-.86, .30, -.20], 5]].forEach(([d, n], k) => {
        const e = nrm(d), a = nrm(cruz(e, abs(e[1]) > .8 ? [1, 0, 0] : [0, 1, 0])), b = cruz(e, a), R = .896 + .0115 * k, L = 2 * asin((f * .94) / R), torto = (r() - .5) * .30; // L: passo entre fios vizinhos, em ângulo
        for (let j = 0; j < n; j++) { const t0 = (j - (n - 1) / 2) * L + torto, fase = r() * TAU, solto = .006 + r() * .008; tubo(M, Array.from({length: 44}, (_, i) => { const t = i / 44 * TAU, h = t0 + solto * sin(t * 2 + fase), z = R * cos(h), y = R * sin(h); return [0, 1, 2].map(i => a[i] * z * cos(t) + b[i] * z * sin(t) + e[i] * y); }), f, [...C.map(c => c * (.93 + r() * .14)), 1], {des: LA, anel: true, q: (u, v) => [u, v]}, 6); }
      });
      for (let i = 0; i < M.k; i++) { const p = [0, 1, 2].map(j => M.p[i * 3 + j]), l = Math.hypot(...p), s = p.reduce((s, v, j) => s + v / l * M.n[i * 3 + j], 0); M.c[i * 4 + 3] = .34 + .66 * Math.min(1, Math.max(0, (s + .15) / .95)); } // entre um fio e outro é mais escuro
    }
  };
  const esfera = (M, r, cor, des, brilho, nu, nv) => { const k0 = M.k; grade(M, (u, v) => { const a = u * TAU, b = v * PI; return [r * sin(b) * sin(a), r * cos(b), r * sin(b) * cos(a)]; }, nu, nv, [...cor, 1], {des, brilho, fecha: true}); for (let i = k0; i < M.k; i++) for (let j = 0; j < 3; j++) M.n[i * 3 + j] = M.p[i * 3 + j] / r; };
  function monta(id) { const M = malha(), k = BOLAS[id].raio; FAZ[id](M); return {id: 'bola-' + id, n: M.k, p: new Float32Array(M.p.map(v => v * k)), nor: M.n, tan: M.t, cor: M.c, mat: M.m, q: M.q, f: new Uint16Array(M.f)}; }
  return {BOLAS, monta, temMalha: id => !!FAZ[id]};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_BRINQUEDO;

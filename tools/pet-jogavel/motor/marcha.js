// Movimentos do bichinho: cada função preenche a pose a partir de fase/tempo. Unidades do espaço do pet.
const AP_PET_MARCHA = (() => {
  'use strict';
  const {limita, suave, mistura} = AP_PET_MOTOR, TAU = Math.PI * 2, frac = v => v - Math.floor(v);
  const COMPASSO = {anda: {NH: 0, NF: .26, FH: .5, FF: .76}, corre: {NH: .02, FH: .12, NF: .52, FF: .64}};
  // passada: distância que o chão percorre num ciclo completo ÷ parte do ciclo em que a pata fica apoiada
  function pata(t, apoio, s, h) {
    if (t < apoio) { const k = t / apoio; return [s * (.5 - k), 0]; }
    const k = (t - apoio) / (1 - apoio), e = k * k * (3 - 2 * k); return [s * (e - .5), h * Math.pow(Math.sin(Math.PI * Math.pow(k, .82)), 1.15)];
  }
  // mede: características da espécie/fase. v: 0 parado .. 1 andando .. 2 correndo. fase: 0..1 do ciclo
  function andar(p, mede, v, fase) {
    const a = limita(v, 0, 1), c = limita(v - 1, 0, 1), apoio = mistura(.62, .42, c), s = mede.passo * mistura(1, 1.55, c) * a, h = mede.ergue * mistura(1, 1.5, c) * a;
    for (const k of AP_PET_MOTOR.PATAS) { const o = mistura(COMPASSO.anda[k], COMPASSO.corre[k], c), q = pata(frac(fase + o), apoio, s, h); p.patas[k][0] += q[0]; p.patas[k][1] += q[1]; }
    const w = fase * TAU;
    p.y += a * (1 - c) * mede.balanco * (Math.cos(2 * w + .6) * .5 - .2) + c * mede.salto * (Math.sin(w + 2.3) * .5 + .28);
    p.ang += a * (1 - c) * .018 * Math.sin(2 * w) + c * .085 * Math.sin(w + .9);
    p.cab += a * (1 - c) * .035 * Math.sin(2 * w + 1.2) + c * -.07 * Math.sin(w + .5);
    p.cy += a * (1 - c) * .004 * Math.sin(2 * w + 2.2);
    p.sy *= 1 + c * .03 * Math.sin(w + 2.3); p.sx *= 1 - c * .03 * Math.sin(w + 2.3);
    p.onda += a * .07 + c * .05; p.cauda += c * -.10;
    p.orelhas[0] += a * .05 * Math.sin(2 * w + .4) + c * .16 * (1 + .5 * Math.sin(w)); p.orelhas[1] += a * .05 * Math.sin(2 * w + .9) + c * .16 * (1 + .5 * Math.sin(w + .6));
    return s / apoio; // chão percorrido por ciclo (evita pata patinando)
  }
  return {andar, frac, TAU};
})();

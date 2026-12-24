// Bola: voa, quica, rola, respeita a borda do lugar e bate no corpo do pet. Na mão, na boca ou no focinho, quem manda é a mão ou o pet.
const AP_PET_BOLA = (() => {
  'use strict';
  const {hypot, abs, exp, cos, sin, max} = Math, PESO = 30, QUICA = .60, ROLA = 1.4, GRAMA = 1.6; // GRAMA: freio constante do chão, é ele que faz a bola parar de vez
  function criar(r = .34) {
    const b = {tem: false, tipo: 'ball', empurra: false, x: 0, y: r, z: 0, vx: 0, vy: 0, vz: 0, r, peso: PESO, quica: QUICA, freio: ROLA, grama: GRAMA, ar: 0, G: [1, 0, 0, 0, 1, 0, 0, 0, 1], parada: true, mao: false, boca: false, pego: 0, de: null, quicou: 9};
    const rola = (dx, dz) => { const d = hypot(dx, dz), a = d / b.r; if (a < 1e-5) return; const u = [dz / d, 0, -dx / d], c = cos(a), s = sin(a), M = b.G, n = []; for (let i = 0; i < 3; i++) { const v = M.slice(i * 3, i * 3 + 3), p = u[0] * v[0] + u[2] * v[2], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n.push(...v.map((q, j) => q * c + x[j] * s + u[j] * p * (1 - c))); } b.G = n; };
    // outro brinquedo: tamanho, quique e freios próprios (AP_PET_BRINQUEDO.BOLAS)
    b.vira = (tipo, o) => Object.assign(b, {tipo, empurra: !!o.empurra, r: o.raio, peso: o.peso, quica: o.quica, freio: o.rola, grama: o.grama, ar: o.ar, G: [1, 0, 0, 0, 1, 0, 0, 0, 1]});
    b.leva = (x, y, z) => { rola(x - b.x, z - b.z); b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = 0; }; // na mão
    b.solta = (vx, vy, vz) => { b.vx = vx; b.vy = vy; b.vz = vz; b.mao = b.boca = false; b.parada = false; b.quicou = 9; };
    // lugar: prende(b) segura na borda · corpo(b): empurra para fora do pet
    b.passa = (dt, lugar, corpo) => {
      b.quicou += dt; if (!b.tem || b.mao || b.boca) return; if (corpo && corpo(b)) b.parada = false; if (b.parada) return; const r = b.r;
      const x = b.x, z = b.z, chao = b.y <= r + .002 && abs(b.vy) < .5; b.vy -= b.peso * dt; if (b.ar && !chao) { const f = exp(-b.ar * dt); b.vx *= f; b.vy *= f; b.vz *= f; } b.y += b.vy * dt; if (chao) { const v = hypot(b.vx, b.vz), f = v > 1e-6 ? max(0, v * exp(-b.freio * dt) - b.grama * dt) / v : 0; b.vx *= f; b.vz *= f; }
      if (b.y < r) { b.y = r; if (b.vy < -2.4 * b.peso / PESO) { b.vy *= -b.quica; b.vx *= .82; b.vz *= .82; b.quicou = 0; } else b.vy = 0; }
      b.x += b.vx * dt; b.z += b.vz * dt; lugar.prende(b); rola(b.x - x, b.z - z); if (b.y <= r && !b.vy && hypot(b.vx, b.vz) < .16) { b.vx = b.vz = 0; b.parada = true; }
    };
    return b;
  }
  return {criar, PESO};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_BOLA;

// Bola: voa, quica, rola, respeita a borda do lugar e bate no corpo do pet. Na mão, na boca ou no focinho, quem manda é a mão ou o pet.
const AP_PET_BOLA = (() => {
  'use strict';
  const {hypot, abs, exp, cos, sin, max, min, sqrt} = Math, PESO = 30, QUICA = .60, ROLA = 1.4, GRAMA = 1.6, EMPURRA = 12, APOIO = .12; // GRAMA: freio constante do chão, é ele que faz a bola parar de vez · EMPURRA: o mais depressa que encostar em alguma coisa a tira do lugar, com uma parte do corpo ou com várias · APOIO: quanto tempo em cima dele até a beira do gramado ceder
  function criar(r = .34) {
    const b = {tem: false, tipo: 'ball', empurra: false, x: 0, y: r, z: 0, vx: 0, vy: 0, vz: 0, r, peso: PESO, quica: QUICA, freio: ROLA, grama: GRAMA, ar: 0, G: [1, 0, 0, 0, 1, 0, 0, 0, 1], parada: true, mao: false, boca: false, pego: 0, de: null, quicou: 9, fora: 0, barrada: 0, apoio: 0, livre: false, mansa: false}; // fora: 1 acabou de ser solta, 2 fora do gramado, voltando · apoio: há quanto tempo está em cima dele, sem tocar o chão · livre: escorregando dele para o chão, sem beira nem patas que a segurem
    const rola = (dx, dz) => { const d = hypot(dx, dz), a = d / b.r; if (a < 1e-5) return; const u = [dz / d, 0, -dx / d], c = cos(a), s = sin(a), M = b.G, n = []; for (let i = 0; i < 3; i++) { const v = M.slice(i * 3, i * 3 + 3), p = u[0] * v[0] + u[2] * v[2], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n.push(...v.map((q, j) => q * c + x[j] * s + u[j] * p * (1 - c))); } b.G = n; };
    // outro brinquedo: tamanho, quique e freios próprios (AP_PET_BRINQUEDO.BOLAS)
    b.vira = (tipo, o) => Object.assign(b, {tipo, empurra: !!o.empurra, r: o.raio, peso: o.peso, quica: o.quica, freio: o.rola, grama: o.grama, ar: o.ar, G: [1, 0, 0, 0, 1, 0, 0, 0, 1]});
    b.leva = (x, y, z) => { b.fora = 0; b.mansa = false; rola(x - b.x, z - b.z); b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = 0; }; // na mão
    b.solta = (vx, vy, vz) => { b.vx = vx; b.vy = vy; b.vz = vz; b.mao = b.boca = false; b.parada = false; b.quicou = 9; b.fora = 1; b.barrada = b.apoio = 0; b.livre = false; };
    // a mão alcança a tela toda, e o gramado não: solta fora dele, a bola volta em curva e cai na beira. Ir para lá de um quadro para o outro seria um salto na tela
    // para onde: o ponto do gramado mais perto. Com o pet bem ali, o ponto livre mais perto ao lado dele; senão ela subiria nele e cairia para fora de novo, sem parar
    const volta = lugar => { const perto = (x, z) => { const c = {x, z, vx: 0, vz: 0, r: b.r}; lugar.prende(c); return c; }, c = perto(b.x, b.z); if (!lugar.pet || b.barrada <= .3) return c; const [X, Z, R] = lugar.pet(), m = R + b.r, longe = q => hypot(q.x - X, q.z - Z); if (longe(c) >= m) return c;
      let k = null; for (let i = 0; i < 24; i++) { const a = i * .2618, w = perto(X + sin(a) * (m + .3), Z + cos(a) * (m + .3)); w.n = hypot(w.x - b.x, w.z - b.z); if (longe(w) >= m && (!k || w.n < k.n)) k = w; } return k || c; };
    function retorna(dt, lugar) {
      const c = volta(lugar), dx = c.x - b.x, dz = c.z - b.z, q = hypot(dx, dz); if (q <= 1.5 * dt) { b.x = c.x; b.z = c.z; b.fora = 0; return; } // chegou, e segue com a velocidade que tem
      if (b.livre) { b.barrada = max(b.barrada, .31); return; } // primeiro o chão; de lá ela volta, passando por ele
      const g = b.peso, alt = max(0, b.y - b.r), nx = dx / q, nz = dz / q, v = b.vx * nx + b.vz * nz; let cai = (b.vy + sqrt(b.vy * b.vy + 2 * g * alt)) / g; // cai: quanto falta para tocar o chão
      if (b.fora === 1) { b.fora = 2; const t = min(.62, q / 6); if (v * cai < q && cai < t && t > .12) { b.vy = t * g / 2 - alt / t; cai = t; } } // solta baixo demais para dar a volta a tempo: sobe um pouco antes
      const tocou = b.quicou < 9 || !alt && b.vy <= 0, falta = (tocou ? min(q / .12, 5) : q / max(cai, .06)) - v; if (falta > 0) { const k = falta * (1 - exp(-dt / .05)); b.vx += nx * k; b.vz += nz * k; if (falta > .5) b.mansa = !tocou; } if (tocou) { b.x += nx * dt; b.z += nz * dt; }
    }
    // lugar: prende(b) segura na borda · corpo(b): empurra para fora do pet. Com ele parado bem no caminho de volta, ela encosta e, se ele não sai, passa por baixo, entre as patas
    b.passa = (dt, lugar, corpo) => {
      b.quicou += dt; if (!b.tem || b.mao || b.boca) return; const o = [b.x, b.y, b.z], bate = !!corpo && !(b.fora && b.barrada > .3 && b.y < b.r + .4) && corpo(b, dt); if (bate) { b.parada = false; if (b.fora) b.barrada += dt; const e = hypot(b.x - o[0], b.y - o[1], b.z - o[2]), k = e > EMPURRA * dt ? EMPURRA * dt / e : 1; if (k < 1) { b.x = o[0] + (b.x - o[0]) * k; b.y = o[1] + (b.y - o[1]) * k; b.z = o[2] + (b.z - o[2]) * k; } } if (b.parada) return; const r = b.r;
      // com ele encostado na beira, a que caía em cima dele ficava entalada no ar, entre o corpo e a beira: agora a beira cede até ela tocar o chão
      if (b.y <= r + .02) b.apoio = 0; else if (!b.livre) b.apoio = b.y > r + .4 ? max(0, b.apoio + (bate ? dt : -dt / 4)) : 0; b.livre = b.apoio > APOIO;
      const x = b.x, z = b.z, chao = b.y <= r + .002 && abs(b.vy) < .5; b.vy -= b.peso * dt; if (b.ar && !chao) { const f = exp(-b.ar * dt); b.vx *= f; b.vy *= f; b.vz *= f; } b.y += b.vy * dt; if (chao) { const v = hypot(b.vx, b.vz), f = v > 1e-6 ? max(0, v * exp(-b.freio * dt) - b.grama * dt) / v : 0; b.vx *= f; b.vz *= f; }
      if (b.y < r) { b.y = r; if (b.vy < -2.4 * b.peso / PESO) { const f = b.mansa ? .5 : .82; b.mansa = false; b.vy *= -b.quica; b.vx *= f; b.vz *= f; b.quicou = 0; } else b.vy = 0; } // a que foi trazida de fora chega mais mansa: para perto de onde caiu
      b.x += b.vx * dt; b.z += b.vz * dt; if (!b.fora && b.livre) { const c = {x: b.x, z: b.z, vx: 0, vz: 0, r}; lugar.prende(c); if (hypot(c.x - b.x, c.z - b.z) > 1e-3) b.fora = 2; } if (b.fora) retorna(dt, lugar); else lugar.prende(b); rola(b.x - x, b.z - z); if (b.y <= r && !b.vy && !b.fora && hypot(b.vx, b.vz) < .16) { b.vx = b.vz = 0; b.parada = true; }
    };
    return b;
  }
  return {criar, PESO};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_BOLA;

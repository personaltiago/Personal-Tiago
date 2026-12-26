// Bola: voa, quica, rola, respeita a borda do lugar e bate no corpo do pet. Na mão, na boca ou no focinho, quem manda é a mão ou o pet.
const AP_PET_BOLA = (() => {
  'use strict';
  const {hypot, abs, exp, cos, sin, max, min, sqrt} = Math, PESO = 30, QUICA = .60, ROLA = 1.4, GRAMA = 1.6, EMPURRA = 12, APOIO = .3, ESCORREGA = 8; // GRAMA: freio constante do chão, é ele que faz a bola parar de vez · EMPURRA: o mais depressa que encostar em alguma coisa a tira do lugar, com uma parte do corpo ou com várias · APOIO: quanto tempo encostada nele no ar, sem sair do lugar, até a beira do gramado ceder · ESCORREGA: com que força ela sai de cima dele depois disso
  function criar(r = .34) {
    const b = {tem: false, tipo: 'ball', empurra: false, x: 0, y: r, z: 0, vx: 0, vy: 0, vz: 0, r, peso: PESO, quica: QUICA, freio: ROLA, grama: GRAMA, ar: 0, G: [1, 0, 0, 0, 1, 0, 0, 0, 1], parada: true, mao: false, boca: false, pego: 0, de: null, quicou: 9, fora: 0, barrada: 0, toque: 9, apoio: 0, ali: [0, 0, 0], livre: false, mansa: false}; // fora: 1 acabou de ser solta, 2 fora do gramado, voltando · toque: há quanto tempo encostou nele · apoio: há quanto tempo está encostada nele no ar, sem sair dali · livre: escorregando dele para o chão, sem beira nem patas que a segurem
    const rola = (dx, dz) => { const d = hypot(dx, dz), a = d / b.r; if (a < 1e-5) return; const u = [dz / d, 0, -dx / d], c = cos(a), s = sin(a), M = b.G, n = []; for (let i = 0; i < 3; i++) { const v = M.slice(i * 3, i * 3 + 3), p = u[0] * v[0] + u[2] * v[2], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n.push(...v.map((q, j) => q * c + x[j] * s + u[j] * p * (1 - c))); } b.G = n; };
    // outro brinquedo: tamanho, quique e freios próprios (AP_PET_BRINQUEDO.BOLAS)
    b.vira = (tipo, o) => Object.assign(b, {tipo, empurra: !!o.empurra, r: o.raio, peso: o.peso, quica: o.quica, freio: o.rola, grama: o.grama, ar: o.ar, G: [1, 0, 0, 0, 1, 0, 0, 0, 1]});
    b.leva = (x, y, z) => { b.fora = 0; b.mansa = false; rola(x - b.x, z - b.z); b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = 0; }; // na mão
    b.solta = (vx, vy, vz) => { b.vx = vx; b.vy = vy; b.vz = vz; b.mao = b.boca = false; b.parada = false; b.quicou = 9; b.fora = 1; b.barrada = b.apoio = 0; b.toque = 9; b.livre = false; };
    // a mão alcança a tela toda, e o gramado não: solta fora dele, a bola volta em curva e cai na beira. Ir para lá de um quadro para o outro seria um salto na tela
    const perto = (lugar, x, z) => { const c = {x, z, vx: 0, vz: 0, r: b.r}; lugar.prende(c); return c; };
    // ele está bem no caminho de volta, sentado ou deitado (ou em pé, e ela não passa): vai para o lugar livre mais perto ao lado dele. Senão entraria embaixo dele e seria empurrada para fora de novo, sem parar
    const desvia = (lugar, c) => { const p = lugar.pet(), m = p.corpo + b.r; if (!p.baixo && b.barrada < .8) return c; const longe = q => hypot(q.x - p.x, q.z - p.z) >= m; if (longe(c)) return c;
      let k = null; for (let i = 0; i < 24; i++) { const a = i * .2618, w = perto(lugar, p.x + sin(a) * (m + .3), p.z + cos(a) * (m + .3)); w.n = hypot(w.x - b.x, w.z - b.z); if (longe(w) && (!k || w.n < k.n)) k = w; } return k || c; };
    function retorna(dt, lugar) {
      let c = perto(lugar, b.x, b.z); if (b.barrada > .3 && lugar.pet) c = desvia(lugar, c); const dx = c.x - b.x, dz = c.z - b.z, q = hypot(dx, dz); if (q <= 1.5 * dt) { b.x = c.x; b.z = c.z; b.fora = 0; return; } // chegou, e segue com a velocidade que tem
      if (b.livre) { b.barrada = max(b.barrada, .31); return; } // primeiro o chão; de lá ela volta, passando por ele
      const g = b.peso, alt = max(0, b.y - b.r), nx = dx / q, nz = dz / q, v = b.vx * nx + b.vz * nz; let cai = (b.vy + sqrt(b.vy * b.vy + 2 * g * alt)) / g; // cai: quanto falta para tocar o chão
      if (b.fora === 1) { b.fora = 2; const t = min(.62, q / 6); if (v * cai < q && cai < t && t > .12) { b.vy = t * g / 2 - alt / t; cai = t; } } // solta baixo demais para dar a volta a tempo: sobe um pouco antes
      const tocou = b.quicou < 9 || !alt && b.vy <= 0, falta = (tocou ? min(q / .12, 5) : q / max(cai, .06)) - v; if (falta > 0) { const k = falta * (1 - exp(-dt / .05)); b.vx += nx * k; b.vz += nz * k; if (falta > .5) b.mansa = !tocou; } if (tocou) { b.x += nx * dt; b.z += nz * dt; }
    }
    // lugar: prende(b) segura na borda · corpo(b): empurra para fora do pet. Com ele parado bem no caminho de volta, ela encosta e, se ele não sai, passa por baixo, entre as patas
    b.passa = (dt, lugar, corpo) => {
      b.quicou += dt; if (!b.tem || b.mao || b.boca) return; const o = [b.x, b.y, b.z], bate = !!corpo && !(b.fora && b.barrada > .3 && b.y < b.r + .4) && corpo(b, dt); if (bate) { b.parada = false; if (b.fora) b.barrada += dt; const e = hypot(b.x - o[0], b.y - o[1], b.z - o[2]), k = e > EMPURRA * dt ? EMPURRA * dt / e : 1; if (k < 1) { b.x = o[0] + (b.x - o[0]) * k; b.y = o[1] + (b.y - o[1]) * k; b.z = o[2] + (b.z - o[2]) * k; } } if (b.parada) return; const r = b.r;
      // com ele encostado na beira, a que caía em cima dele ficava entalada no ar, entre o corpo e a beira: agora a beira cede até ela tocar o chão
      b.toque = bate ? 0 : b.toque + dt; if (b.y <= r + .02) { b.apoio = 0; b.livre = false; } else if (!b.livre) { if (b.toque > .15 || hypot(b.x - b.ali[0], b.y - b.ali[1], b.z - b.ali[2]) > .2) { b.apoio = 0; b.ali = [b.x, b.y, b.z]; } else b.apoio += dt; b.livre = b.apoio > APOIO && b.y > r + .4; }
      if (b.livre && bate && lugar.pet) { const p = lugar.pet(), c = cos(p.psi), s = -sin(p.psi), l = (b.x - p.x) * c + (b.z - p.z) * s < 0 ? -ESCORREGA : ESCORREGA; b.vx += c * l * dt; b.vz += s * l * dt; } // para o lado dele que estiver mais perto; equilibrada bem no meio das costas, ela ficaria ali
      const x = b.x, z = b.z, chao = b.y <= r + .002 && abs(b.vy) < .5; b.vy -= b.peso * dt; if (b.ar && !chao) { const f = exp(-b.ar * dt); b.vx *= f; b.vy *= f; b.vz *= f; } b.y += b.vy * dt; if (chao) { const v = hypot(b.vx, b.vz), f = v > 1e-6 ? max(0, v * exp(-b.freio * dt) - b.grama * dt) / v : 0; b.vx *= f; b.vz *= f; }
      if (b.y < r) { b.y = r; if (b.vy < -2.4 * b.peso / PESO) { const f = b.mansa ? .5 : .82; b.mansa = false; b.vy *= -b.quica; b.vx *= f; b.vz *= f; b.quicou = 0; } else b.vy = 0; } // a que foi trazida de fora chega mais mansa: para perto de onde caiu
      b.x += b.vx * dt; b.z += b.vz * dt; if (!b.fora && b.livre) { const c = {x: b.x, z: b.z, vx: 0, vz: 0, r}; lugar.prende(c); if (hypot(c.x - b.x, c.z - b.z) > 1e-3) b.fora = 2; } if (b.fora) retorna(dt, lugar); else lugar.prende(b); rola(b.x - x, b.z - z); if (b.y <= r && !b.vy && !b.fora && hypot(b.vx, b.vz) < .16) { b.vx = b.vz = 0; b.parada = true; }
    };
    return b;
  }
  return {criar, PESO};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_BOLA;

// Ciscos: o que o pet e a bola levantam do gramado, e os vaga-lumes da noite. Só conta e arranjo; quem desenha é palco.js, com os programas de lugar.js.
// A cor de cada folhinha é a da própria ilustração no ponto de onde ela saiu (o), então ela nunca destoa do gramado em que está.
const AP_PET_CISCO = (() => {
  'use strict';
  const {sin, cos, min, max, hypot, PI, floor, exp} = Math, TETO = 72, LUMES = 17, PESO = 13, AR = 2.4, lim = (v, a, b) => min(b, max(a, v)), degrau = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function criar(semente = 7) {
    // sorteio próprio: não mexe na sequência que decide a vontade do pet
    let s = semente; const sorte = () => (s = (s * 48271) % 2147483647) / 2147483647, entre = (a, b) => a + (b - a) * sorte();
    const folhas = [], lumes = [], pata = [], antes = {v: 0, a: 0, ar: false, bola: 0};
    // uma folhinha: x, y, z e velocidade; a, g: giro; c: meia-volta (vira de lado e afina); t, vida; l, w: tamanho; o: ponto da ilustração de onde saiu; tom
    function solta(q, x, z, dir, forca, naArte) { // dir: [x, z] do empurrão; forca: 0 a 1
      let n = floor(q + sorte()); for (; n > 0; n--) { if (folhas.length >= TETO) folhas.shift(); const a = sorte() * 2 * PI, r = sorte() * .16, e = entre(.35, 1.1) * (.5 + forca), X = x + cos(a) * r, Z = z + sin(a) * r, u = naArte(X, Z);
        folhas.push({x: X, y: .04, z: Z, vx: dir[0] * entre(.5, 1.1) + cos(a) * e, vy: entre(2.9, 5.6) * (.62 + .50 * forca), vz: dir[1] * entre(.5, 1.1) + sin(a) * e * .7, a: sorte() * 2 * PI, g: entre(-7, 7), c: sorte() * 2 * PI, k: entre(5, 11), t: 0, vida: entre(.85, 1.35), l: entre(.13, .24), w: entre(.032, .050), o: [u[0] / 1.5, u[1]], tom: entre(.92, 1.34)}); } }
    // pes: [{x, z, lev}] no mundo · v: velocidade dele · psi: para onde olha · VA, VC: passo e corrida · ar: está pulando · fora: na casinha, comendo ou longe do gramado
    function pisa(dt, {pes, v, psi, VA, VC, ar, fora}, naArte) {
      const a = lim((v - antes.v) / max(dt, .004), -60, 60); antes.a += (a - antes.a) * (1 - exp(-14 * dt)); antes.v = v; const d = [sin(psi), cos(psi)], corre = degrau(VA * 1.12, VC * .85, v), arranca = degrau(.16, .36, antes.a / VC) * degrau(.2, .6, v / VA), freia = degrau(.24, .50, -antes.a / VC) * degrau(VA * .5, VA * 1.2, v);
      pes.forEach((p, i) => { const era = pata[i], no = p.lev < .03; pata[i] = no; if (era === undefined || fora) return; if (era && !no && (corre > .02 || arranca > .02)) solta(2.4 * corre + 2.6 * arranca, p.x, p.z, [-d[0] * v * .30, -d[1] * v * .30], max(corre, arranca), naArte); /* a pata que empurra joga para trás */ else if (no && freia > .02) solta(freia * dt * 16, p.x, p.z, [d[0] * v * .45, d[1] * v * .45], freia, naArte); /* freando, a grama vai para a frente */ });
      if (antes.ar && !ar && !fora) for (const p of pes) solta(2.4, p.x, p.z, [0, 0], .5, naArte); antes.ar = ar; }
    // a bola tocou no chão com velocidade vy (para baixo): a leve quase não mexe na grama
    function quica(b, vy, peso, naArte) { const f = degrau(3, 13, vy) * lim(peso, .15, 1); if (f > .02) solta(2 + 8 * f, b.x, b.z, [b.vx * .22, b.vz * .22], f, naArte); }
    function passa(dt) {
      for (let i = folhas.length - 1; i >= 0; i--) { const p = folhas[i]; p.t += dt; if (p.t >= p.vida) { folhas.splice(i, 1); continue; } if (p.y <= .03 && p.vy <= 0) { p.y = .03; p.vx = p.vz = p.g = p.k = 0; p.t = max(p.t, p.vida - .30); continue; } const f = exp(-AR * dt); p.vy -= PESO * dt; p.vx *= f; p.vy = p.vy > 0 ? p.vy : p.vy * exp(-5.5 * dt); /* caindo, plana */ p.vz *= f; p.c += p.k * dt; p.x += (p.vx + (p.vy < 0 ? sin(p.c * .5) * .5 : 0)) * dt; p.y = max(.03, p.y + p.vy * dt); p.z += p.vz * dt; p.a += p.g * dt; } }
    // vaga-lumes: cada um mora num ponto do gramado, passeia em volta dele e acende por conta própria. onde(i, n): o ponto no mundo
    function povoa(onde) { lumes.length = 0; for (let i = 0; i < LUMES; i++) { const [x, z] = onde((i + .15 + .7 * sorte()) / LUMES, sorte()); lumes.push({x, z, y: entre(.9, 3.6), f: sorte() * 60, r: entre(.5, 1.2), q: entre(.30, .55), p: entre(2.6, 4.6), t: 0}); } }
    const lume = (o, t) => { const h = t + o.f, w = (h % o.p) / o.p, luz = degrau(0, .16, w) * (1 - degrau(.26, .62, w)); return {x: o.x + sin(h * o.q) * o.r + sin(h * o.q * 2.3) * .22, y: o.y + sin(h * o.q * 1.4 + 1) * .38, z: o.z + cos(h * o.q * .8) * o.r * .5, luz}; };
    // arranjo para a placa: seis pontos por folha. p: meio e canto do lado · d: canto (x, y, no espaço do quadrado), altura do canto · o: ponto da ilustração, tom e força
    const CANTOS = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]], F = new Float32Array(TETO * 6 * 11);
    function arranjo(tam = 1) { let n = 0; for (const p of folhas) { const ca = cos(p.a), sa = sin(p.a), vira = cos(p.c), w = p.w * (.35 + .65 * Math.abs(vira)) * tam, l = p.l * tam, f = degrau(0, .05, p.t) * degrau(p.vida, p.vida - .28, p.t); for (const [i, j] of CANTOS) { const x = i * l, y = j * w * 1.6; let q = n++ * 11; F[q++] = p.x; F[q++] = p.y; F[q++] = p.z; F[q++] = x * ca - y * sa; F[q++] = x * sa + y * ca; F[q++] = i; F[q++] = j; F[q++] = p.o[0]; F[q++] = p.o[1]; F[q++] = p.tom * (1 + .16 * vira); F[q] = f; } } return {F, n}; }
    return {folhas, lumes, pisa, quica, passa, povoa, lume, arranjo, solta, limpa() { folhas.length = lumes.length = pata.length = 0; antes.v = antes.a = 0; antes.ar = false; }};
  }
  return {criar, TETO, LUMES};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_CISCO;

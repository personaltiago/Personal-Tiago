// Capa e meias no cartão da tela inicial: pintadas ponto a ponto na medida da própria ilustração, com o tecido e a luz da camiseta (costura.js). A ilustração continua por baixo, sem mudança.
const AP_PET_NOVAS = (() => {
  'use strict';
  const M = AP_PET_MOTOR, K = AP_PET_COSTURA, {limita, suave, mistura, N, borra} = M, {curva, ruido, acaso, le} = K, S = 512, PECAS = {cape: '#b3242b', socks: '#5b9fd0'}, CREME = [239, 231, 216], OURO = [222, 170, 58];
  const cor = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, luzDe = c => (c[0] * .30 + c[1] * .59 + c[2] * .11) / 255, soma = (a, b) => a.map((v, i) => Math.min(1, v + b[i]));
  // por onde a capa cai em cada ilustração: da nuca à ponta da frente (gola), dali à garupa (barra); o resto (fora) passa por trás do contorno do bicho
  const CAPA = {
    'kitten/baby': [{gola: [.40, .455, .395, .53, .378, .60, .362, .665], barra: [.362, .665, .30, .682, .245, .665, .19, .61], fora: [.15, .48, .27, .41]}],
    'kitten/teen': [{gola: [.520, .398, .490, .45, .480, .52, .495, .59], barra: [.495, .59, .58, .625, .67, .622, .76, .575], fora: [.82, .48, .70, .36]}],
    'kitten/adult': [{gola: [.472, .338, .444, .39, .438, .475, .460, .555], barra: [.460, .555, .55, .588, .65, .585, .745, .53], fora: [.80, .40, .66, .29]}],
    'wolf/baby': [{gola: [.395, .50, .390, .58, .375, .65, .362, .70], barra: [.362, .70, .32, .715, .28, .695, .24, .64], fora: [.20, .54, .30, .45]}],
    'wolf/teen': [{gola: [.468, .402, .474, .47, .462, .545, .452, .61], barra: [.452, .61, .38, .632, .31, .612, .245, .54], fora: [.20, .44, .35, .36]}],
    'wolf/adult': [{gola: [.514, .322, .492, .38, .488, .47, .505, .555], barra: [.505, .555, .58, .588, .67, .585, .755, .53], fora: [.81, .40, .65, .29]}],
    'capybara/baby': [{gola: [.728, .528, .716, .57, .725, .64, .752, .72], barra: [.752, .72, .79, .745, .83, .74, .88, .70], fora: [.92, .55, .80, .50]}, {gola: [.262, .505, .264, .56, .252, .64, .232, .71], barra: [.232, .71, .21, .722, .185, .72, .15, .70], fora: [.10, .58, .19, .49]}],
    'capybara/teen': [{gola: [.556, .338, .532, .40, .530, .50, .555, .60], barra: [.555, .60, .66, .645, .78, .640, .915, .575], fora: [.97, .40, .72, .25]}],
    'capybara/adult': [{gola: [.462, .245, .454, .32, .440, .42, .425, .53], barra: [.425, .53, .31, .578, .18, .572, .04, .49], fora: [0, .30, .25, .15]}]
  };
  // tecido: H é a altura do pano, ponto a ponto; m, quanto ele cobre
  const luz = (H, w, h, x, y) => { const xa = Math.max(0, x - 1), xb = Math.min(w - 1, x + 1), ya = Math.max(0, y - 1), yb = Math.min(h - 1, y + 1), gx = (H[y * w + xb] - H[y * w + xa]) / (xb - xa), gy = (H[yb * w + x] - H[ya * w + x]) / (yb - ya), n = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx = -gx * n, ny = -gy * n; return [.37 + .80 * Math.max(0, nx * -.24 + ny * -.62 + n * .745), Math.pow(1 - n, 1.7) * (.55 + .45 * limita(-ny * 1.6, -1, 1)) * .75]; };
  const mascara = (P, r) => borra(M.poligono(P), r), trecho = (L, x, y) => { let m = 1e9, q = 0, c = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], l = Math.hypot(vx, vy) || 1e-6, t = limita(((x - a[0]) * vx + (y - a[1]) * vy) / (l * l), 0, 1), d = Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t); if (d < m) { m = d; q = c + l * t; } c += l; } return [m, q, c]; };

  function capa(pet, chave, tom, cordao) {
    const c = M.tela(S, S), g = c.getContext('2d', {willReadFrequently: true}), t = cor(tom || PECAS.cape), vivo = t.map(v => v * .72), mo = pet.moldes, k0 = pet.r.g3[2] / .13, [e, f] = chave.split('/');
    // ela passa por cima do lombo, da anca e da pata de trás; cauda, cabeça e pata da frente ficam na frente dela
    const corpo = soma(soma(mo.CO, mo.NH), mo.FH).map((v, i) => v * Math.min(1, mo.alfa[i] * 1.6)), frente = mo.NF.map((v, i) => Math.max(0, mo.alfa[i] - corpo[i] - mo.FF[i])), cheio = borra(Float32Array.from(K.passa(K.passa(Uint8Array.from(corpo, v => v > .45 ? 1 : 0), 1, 7), 0, 4)), 2), vol = [borra(cheio.slice(), 6), borra(cheio.slice(), 16)], tapa = borra(Float32Array.from(frente), 1);
    for (const q of pet.r.capa ? [{gola: pet.r.capa[0], barra: pet.r.capa[1], fora: pet.r.capa[2]}] : CAPA[e + '/' + f]) {
      const gola = curva(q.gola), barra = curva(q.barra), xs = [...q.gola, ...q.barra, ...q.fora].filter((_, i) => !(i % 2)), ys = [...q.gola, ...q.barra, ...q.fora].filter((_, i) => i % 2), X0 = Math.max(0, Math.floor(Math.min(...xs) * S) - 4), Y0 = Math.max(0, Math.floor(Math.min(...ys) * S) - 4), X1 = Math.min(S, Math.ceil(Math.max(...xs) * S) + 4), Y1 = Math.min(S, Math.ceil(Math.max(...ys) * S) + 16), w = X1 - X0, h = Y1 - Y0;
      const zona = M.tela(S, S), z = zona.getContext('2d', {willReadFrequently: true}); z.beginPath(); [...gola, ...barra].forEach((p, i) => i ? z.lineTo(...p) : z.moveTo(...p)); for (let i = 0; i < q.fora.length; i += 2) z.lineTo(q.fora[i] * S, q.fora[i + 1] * S); z.closePath(); z.fill(); const Z = z.getImageData(X0, Y0, w, h).data;
      const H = new Float32Array(w * h), A = new Float32Array(w * h), I = g.getImageData(X0, Y0, w, h), D = I.data, alto = trecho(gola, 0, 0)[2], b0 = barra[0], b1 = barra[barra.length - 1], bx = b1[0] - b0[0], by = b1[1] - b0[1], bl = Math.hypot(bx, by);
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
        const px = x + X0 + .5, py = y + Y0 + .5, da = trecho(gola, px, py)[0], db = trecho(barra, px, py)[0], d = Math.min(da, db), dentro = Z[o * 4 + 3] > 127 ? 1 : -1, cx = px - b0[0], cy = py - b0[1], cai = limita(1 - Math.abs(cx * by - cy * bx) / bl / (alto * .95), 0, 1), u = (cx * bx + cy * by) / bl / bl; A[o] = d * dentro; // as pregas abrem da nuca para a barra
        H[o] = S * (.018 * le(vol[0], px, py) + .060 * le(vol[1], px, py)) + S * .0105 * k0 * suave(.05, .9, cai) * Math.min(1, bl / S / .2) * Math.cos((u - .10) * mistura(1.35, 1, cai) * (bl > S * .16 ? 19 : 11) + .5 * Math.sin(u * 5)) + 2.6 * ruido(px / 22, py / 30) + (d < S * .016 * k0 ? 1.6 * Math.sqrt(Math.max(0, 1 - Math.pow(d / (S * .008 * k0) - 1, 2))) : 0);
      }
      const L = S * .014 * k0, resto = (px, py) => 1 - suave(.25, .7, le(tapa, px, py)); for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
        const px = x + X0, py = y + Y0, i = o * 4, no = suave(.40, .62, le(cheio, px, py)) * resto(px, py), m = suave(-1, 1, A[o]) * no, s = A[o] < 0 ? .42 * Math.exp(A[o] / 5.5) * Math.min(1, le(mo.alfa, px, py) * 1.2) * resto(px, py) : 0; if (m <= 0 && s < .02) continue;
        let [l, q] = luz(H, w, h, x, y); l *= 1 + (acaso(px, py) - .5) * .09; l *= 1 - .30 * Math.exp(-Math.max(0, A[o]) / 5); const v = 1 - suave(L - .8, L + .8, A[o]), e = Math.abs(A[o] - L * 1.55); if (e < 1.1) l *= 1 - .20 * (1 - e / 1.1) * (((px + py) % 5) < 3 ? 1 : .25);
        const a = m + s * (1 - m); for (let j = 0; j < 3; j++) D[i + j] = limita((mistura(t[j], vivo[j], v) * l + 255 * [.52, .355, .19][j] * q * .7) * m / a, 0, 255); D[i + 3] = 255 * a;
      }
      g.putImageData(I, X0, Y0);
    }
    if (cordao && !pet.r.v.peito) laco(g, pet, t, k0); return c;
  }
  // cordão no pescoço, com o botão dourado, por cima do peito
  function laco(g, pet, t, k0) {
    const v = pet.r.v.peito || (pet.r.capa ? pet.r.v.gola.slice(2) : pet.r.v.gola), P = curva(v, 8), n = P.length, [gx] = pet.r.g3, desce = S * .012, c = t.map(q => q * .80), risco = (cor, l, dx, dy) => { g.strokeStyle = cor; g.lineWidth = l; g.lineCap = g.lineJoin = 'round'; g.beginPath(); P.forEach((p, i) => { const x = p[0] + dx, y = p[1] + dy + desce; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    const s = M.tela(S, S), f = s.getContext('2d'), al = pet.moldes.alfa, G0 = g; g = f; risco('rgba(24,14,10,.40)', 6.2 * k0, .6, 2.4); risco(`rgb(${c.map(q => q * .62 | 0)})`, 5.6 * k0, .3, .6); risco(`rgb(${c.map(q => q | 0)})`, 4.3 * k0, 0, 0); g.setLineDash([2.2, 3.2]); risco(`rgba(${c.map(q => Math.min(255, q * 1.25 + 40) | 0)},.55)`, 1.6 * k0, -.3, -.9); g.setLineDash([]);
    let b = P[0]; for (const p of P) if (Math.abs(p[0] - gx * S) < Math.abs(b[0] - gx * S)) b = p; const x = b[0], y = b[1] + desce + 1, r = 8.2 * k0, disco = (cor, q, dx = 0, dy = 0) => { g.fillStyle = cor; g.beginPath(); g.arc(x + dx, y + dy, q, 0, 7); g.fill(); };
    disco('rgba(24,14,10,.40)', r + 1.2, .8, 2.6); const m = g.createRadialGradient(x - r * .35, y - r * .5, r * .1, x, y, r); m.addColorStop(0, '#fff0b8'); m.addColorStop(.35, '#ecc04a'); m.addColorStop(1, '#a06f18'); disco(m, r); g.strokeStyle = 'rgba(110,72,12,.65)'; g.lineWidth = 1.1; g.beginPath(); g.arc(x, y, r * .66, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,240,190,.55)'; g.beginPath(); g.arc(x, y + .8, r * .66, .3, 2.6); g.stroke();
    // some onde não há pelo: as pontas entram por trás do pescoço, e a pata erguida passa na frente
    const I = f.getImageData(0, 0, S, S), D = I.data; for (let i = 3, o = 0; o < S * S; i += 4, o++) if (D[i]) D[i] *= suave(.35, .75, le(al, o % S, o / S | 0)) * (pet.r.ombro ? 1 - suave(.25, .7, le(pet.moldes.NF, o % S, o / S | 0)) : 1); f.putImageData(I, 0, 0); G0.drawImage(s, 0, 0);
  }

  const ALTURA = {'kitten/baby': .92, 'kitten/teen': 1.0, 'kitten/adult': 1.02, 'wolf/baby': .90, 'wolf/teen': .98, 'wolf/adult': 1.05, 'capybara/baby': .70, 'capybara/teen': .92, 'capybara/adult': .98}; // cano, em larguras da pata
  const PATA = {'capybara/baby': {NH: [.590, .742]}, 'kitten/baby': {FH: [.495, .575, .80]}}; // capivara sentada: a anca encosta no chão ao lado da pata, e a meia é só da pata. Gatinho: da pata de trás de lá só aparece um pedaço, que nenhum recorte da ilustração separa
  function meias(pet, tom, chave) {
    if (pet.r.meia) return meiasPose(pet, tom);
    const c = M.tela(S, S), g = c.getContext('2d', {willReadFrequently: true}), t = cor(tom || PECAS.socks), mo = pet.moldes, listra = luzDe(t) > .74 ? [70, 84, 104] : CREME, I = g.getImageData(0, 0, S, S), D = I.data;
    let maior = 0; for (const k of ['NF', 'NH', 'FF', 'FH']) {
      const so = PATA[chave] && PATA[chave][k], solta = so && so[2] ? mo[k].map((_, i) => (i / N | 0) / N > so[2] ? Math.max(0, mo.alfa[i] - mo.CO[i] - mo.NF[i] - mo.FF[i] - mo.NH[i]) : 0) : mo[k], m = so ? solta.map((v, i) => v * suave(-.006, .006, Math.min((i % N + .5) / N - so[0], so[1] - (i % N + .5) / N))) : solta, al = mo.alfa, lin = []; let fundo = -1; for (let y = 0; y < N; y++) { let a = N, b = -1, n = 0; for (let x = 0; x < N; x++) if (m[y * N + x] * al[y * N + x] > .5) { if (x < a) a = x; if (x > b) b = x; n++; } lin.push([a, b, n]); if (n > 2) fundo = y; } if (fundo < 0) continue;
      let pata = 0; for (let y = Math.max(0, fundo - Math.round(N * .07)); y <= fundo; y++) pata = Math.max(pata, lin[y][1] - lin[y][0] + 1); const E = S / N, W = pata * E, alto = Math.max(W, maior * .72) * (ALTURA[chave] || .95), topo = (fundo + 1) * E - alto; maior = Math.max(maior, W); // da pata de trás pode aparecer só um pedaço: o cano segue a medida das outras
      // meio da perna, linha a linha, bem alisado: é em volta dele que o tricô gira
      const meio = [], larg = []; for (let y = 0; y < N; y++) { let s = 0, w = 0, n = 0; for (let j = -6; j <= 6; j++) { const q = lin[limita(y + j, 0, fundo)]; if (q[1] >= q[0]) { s += (q[0] + q[1] + 1) / 2; w += q[1] - q[0] + 1; n++; } } meio.push(n ? s / n * E : 0); larg.push(n ? w / n * E / 2 : 1); }
      const outros = new Float32Array(N * N); for (let i = 0; i < outros.length; i++) outros[i] = Math.max(0, al[i] - m[i] * al[i]); const bin = Uint8Array.from(m, (v, i) => v * al[i] > .42 ? 1 : 0), cheio = borra(Float32Array.from(K.passa(bin, 1, 1)), 1), vol = [borra(cheio.slice(), 3), borra(cheio.slice(), 7)], tapa = borra(outros, 1);
      const de = lin.slice(Math.max(0, Math.floor((topo - alto * .12) / E)), fundo + 1), x0 = Math.max(0, Math.floor(Math.min(...de.map(q => q[0])) * E) - 6), x1 = Math.min(S, Math.ceil((Math.max(...de.map(q => q[1])) + 1) * E) + 6), y0 = Math.floor(topo - alto * .12), y1 = Math.min(S, Math.ceil((fundo + 1) * E) + 6), w = x1 - x0, h = y1 - y0, H = new Float32Array(w * h), Q = new Float32Array(w * h), cano = alto * .36;
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) { const px = x + x0, py = y + y0, j = limita(Math.round(py / E), 0, N - 1), u = limita((px - meio[j]) / (larg[j] + 1.5), -1, 1), a = Math.asin(u * .97), v = py - topo - alto * .11 * (1 - u * u) + alto * .06; Q[o] = v; const ca = 1 - suave(cano - 1, cano + 1, v), col = a * 5.4, f = Math.abs((col - Math.floor(col)) * 2 - 1), r = v / (W * .078) - f * .62, tr = Math.sqrt(Math.max(0, 1 - Math.pow((r - Math.floor(r)) * 2 - 1, 2))) * (1 - f * f * f), rib = Math.abs(Math.cos(a * 14)); H[o] = S * (.012 * le(vol[0], px, py) + .046 * le(vol[1], px, py)) + W * .017 * (tr * (1 - ca) + .62 * rib * ca) + W * .030 * ca; }
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
        const px = x + x0, py = y + y0, i = (py * S + px) * 4, v = Q[o], tp = 1 - suave(.20, .6, le(tapa, px, py)), no = suave(.32, .56, le(cheio, px, py)) * tp, mm = suave(-1, 1, v) * no, s = v < 0 ? .45 * Math.exp(v / 3.5) * le(m, px, py) * suave(.55, .95, le(al, px, py)) * tp : 0; if (mm <= 0 && s < .02) continue; let [l, q] = luz(H, w, h, x, y); l *= 1 + (acaso(px, py) - .5) * .08; if (k[0] === 'F') l *= .88; if (v > cano) l *= 1 - .26 * Math.exp(-(v - cano) / 3.5); l *= 1 - .22 * suave(.72, 1, (py - topo) / alto);
        const e = v / cano, li = Math.max(1 - suave(.095, .13, Math.abs(e - .34)), 1 - suave(.095, .13, Math.abs(e - .68))), a = mm + s * (1 - mm), b = D[i + 3] / 255, z = a + b * (1 - a); for (let j = 0; j < 3; j++) D[i + j] = limita(((mistura(t[j], listra[j], li) * l + 255 * [.52, .355, .19][j] * q * .6) * mm + D[i + j] * b * (1 - a)) / z, 0, 255); D[i + 3] = 255 * z;
      }
    }
    g.putImageData(I, 0, 0); return c;
  }
  // nas outras poses cada pé tem o seu cano (r.meia): a linha onde ele termina e, quando o pé encosta na coxa, o contorno do pé. O tricô segue a direção do pé
  function meiasPose(pet, tom) {
    const c = M.tela(S, S), g = c.getContext('2d', {willReadFrequently: true}), t = cor(tom || PECAS.socks), mo = pet.moldes, al = mo.alfa, listra = luzDe(t) > .74 ? [70, 84, 104] : CREME, I = g.getImageData(0, 0, S, S), D = I.data;
    for (const k of ['FH', 'NH', 'FF', 'NF']) { const e = pet.r.meia[k]; if (!e) continue;
      const [ax, ay, bx, by] = e[0].map(v => v * S), W = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / W, uy = (by - ay) / W, pe = e[1] && mascara(e[1], 1), m = pe && pet.r.v.peito ? pe.map((v, i) => v * al[i]) : pe && k === 'FF' ? pe.map((v, i) => v * mo[k][i] * al[i]) : pe ? pe.map((v, i) => v * Math.max(0, al[i] - mo.NF[i] * al[i] - mo.FF[i] * al[i])) : mo[k].map((v, i) => v * al[i]), outros = al.map((v, i) => Math.max(0, v - m[i])), cheio = borra(Float32Array.from(K.passa(Uint8Array.from(m, v => v > .42 ? 1 : 0), 1, 1)), 1), vol = [borra(cheio.slice(), 3), borra(cheio.slice(), 7)], tapa = borra(outros, 1), cano = W * .34;
      let x0 = S, y0 = S, x1 = 0, y1 = 0; const lado = (x, y) => -(x - ax) * uy + (y - ay) * ux; for (let i = 0; i < N * N; i++) if (m[i] > .1) { const x = (i % N) * S / N, y = (i / N | 0) * S / N; if (lado(x, y) < -14) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 <= x0) continue;
      x0 = Math.max(0, x0 - 6 | 0); y0 = Math.max(0, y0 - 6 | 0); x1 = Math.min(S, x1 + 8 | 0); y1 = Math.min(S, y1 + 8 | 0); const w = x1 - x0, h = y1 - y0, H = new Float32Array(w * h), Q = new Float32Array(w * h);
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) { const px = x + x0, py = y + y0, u = limita((((px - ax) * ux + (py - ay) * uy) / W - .5) * 1.75, -1, 1), a = Math.asin(u * .97), v = lado(px, py) - W * .07 * (1 - u * u) + W * .04; Q[o] = v; const ca = 1 - suave(cano - 1, cano + 1, v), col = a * 5.4, f = Math.abs((col - Math.floor(col)) * 2 - 1), r = v / (W * .078) - f * .62, tr = Math.sqrt(Math.max(0, 1 - Math.pow((r - Math.floor(r)) * 2 - 1, 2))) * (1 - f * f * f), rib = Math.abs(Math.cos(a * 14)); H[o] = S * (.012 * le(vol[0], px, py) + .046 * le(vol[1], px, py)) + W * .017 * (tr * (1 - ca) + .62 * rib * ca) + W * .030 * ca; }
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
        const px = x + x0, py = y + y0, i = (py * S + px) * 4, v = Q[o], tp = 1 - suave(.35, .75, le(tapa, px, py)), no = suave(.32, .56, le(cheio, px, py)) * tp, mm = suave(-1, 1, v) * no, s = v < 0 ? .45 * Math.exp(v / 3.5) * le(m, px, py) * suave(.55, .95, le(al, px, py)) * tp : 0; if (mm <= 0 && s < .02) continue; let [l, q] = luz(H, w, h, x, y); l *= 1 + (acaso(px, py) - .5) * .08; if (k[0] === 'F') l *= .88; if (v > cano) l *= 1 - .26 * Math.exp(-(v - cano) / 3.5); l *= 1 - .22 * suave(.70, 1, (py - y0) / h);
        const e = v / cano, li = Math.max(1 - suave(.095, .13, Math.abs(e - .34)), 1 - suave(.095, .13, Math.abs(e - .68))), a = mm + s * (1 - mm), b = D[i + 3] / 255, z = a + b * (1 - a); for (let j = 0; j < 3; j++) D[i + j] = limita(((mistura(t[j], listra[j], li) * l + 255 * [.52, .355, .19][j] * q * .6) * mm + D[i + j] * b * (1 - a)) / z, 0, 255); D[i + 3] = 255 * z;
      }
    }
    g.putImageData(I, 0, 0); return c;
  }
  return {PECAS, capa, meias};
})();

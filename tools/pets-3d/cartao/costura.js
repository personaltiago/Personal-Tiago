// Costura: veste camiseta ou moletom pintando o tecido sobre o atlas do bicho. O pano ganha volume próprio (altura → luz), dobras, golas e barras,
// some com o pelo que ficaria por fora e projeta sombra no que fica descoberto. Não depende da cor da pelagem.
const AP_PET_COSTURA = (() => {
  'use strict';
  const M = AP_PET_MOTOR, {limita, suave, mistura, N, borra} = M, S = 512;
  const curva = (a, n = 4) => { const P = []; for (let i = 0; i < a.length; i += 2) P.push([a[i] * S, a[i + 1] * S]); const o = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3); o.push([f(0), f(1)]); } } o.push(P[P.length - 1]); return o; };
  const acaso = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const ruido = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mistura(mistura(acaso(i, j), acaso(i + 1, j), u), mistura(acaso(i, j + 1), acaso(i + 1, j + 1), u), v); };
  const le = (m, x, y) => { const a = limita(x * N / S - .5, 0, N - 1.001), b = limita(y * N / S - .5, 0, N - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * N + i; return (m[o] * (1 - u) + m[o + 1] * u) * (1 - v) + (m[o + N] * (1 - u) + m[o + N + 1] * u) * v; };
  const vizinho = (m, maior, q) => { const o = new Uint8Array(N * N); for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { let v = m[i]; for (let j = -1; j <= 1 && v !== maior; j++) for (let k = -1; k <= 1; k++) { if (q && j && k) continue; const a = x + k, b = y + j; if ((a < 0 || b < 0 || a >= N || b >= N ? 0 : m[b * N + a]) === maior) { v = maior; break; } } o[i] = v; } return o; };
  const passa = (m, maior, r) => { for (let i = 0; i < r; i++) m = vizinho(m, maior, i & 1); return m; };
  function contorno(mo, al, veste) { // tronco sem falhas estreitas, tufos nem franjas de pelo: o maior pedaço que o pano cobre, com a borda alisada
    const e = (a, b) => a.map((v, i) => v & b[i]); let m = new Uint8Array(N * N); for (let i = 0; i < m.length; i++) m[i] = mo[i] > .5 && al[i] > .42 ? 1 : 0; const corpo = passa(passa(passa(m, 1, 5), 0, 11), 1, 6), dentro = corpo.map((v, i) => v & veste(i));
    m = passa(passa(e(dentro, passa(passa(passa(dentro, 0, 6), 1, 6), 1, 4)), 0, 2), 1, 2);
    const dono = new Int32Array(N * N), fila = new Int32Array(N * N); let n = 0, melhor = 0, tam = 0; for (let s = 0; s < m.length; s++) { if (!m[s] || dono[s]) continue; let a = 0, b = 0; dono[s] = ++n; fila[b++] = s; while (a < b) { const i = fila[a++], x = i % N; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < N - 1], [i - N, i >= N], [i + N, i < N * N - N]]) if (ok && m[j] && !dono[j]) { dono[j] = n; fila[b++] = j; } } if (b > tam) { tam = b; melhor = n; } }
    m = m.map((v, i) => v && dono[i] === melhor ? 1 : 0); const folga = passa(m, 1, 5), o = new Float32Array(N * N); for (let i = 0; i < o.length; i++) o[i] = m[i] || (folga[i] && corpo[i] && !veste(i)) ? 1 : 0; return borra(borra(o, 2), 1);
  }
  const cor = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  // tecidos: pano, debrum (gola/barras) e estampa. {app} = cor do aplicativo
  const MODELOS = {
    shirt:  {manga: 'c', gola: .017, barra: .013, dobra: 2.7, grao: .05, mescla: 0},
    tank:   {manga: '', gola: .017, barra: .013, cava: .015, dobra: 2.4, grao: .05, mescla: 0},
    hoodie: {manga: 'm', gola: .062, barra: .030, dobra: 4.2, grao: .035, mescla: .17, capuz: true}
  };
  // tom: a cor escolhida para a peça, se houver
  function cores(id, app, tom) {
    if (id === 'tank' || tom) { const t = cor(tom || '#d9672b'), l = (t[0] * .30 + t[1] * .59 + t[2] * .11) / 255, v = id === 'hoodie' ? t.map(q => q * .82) : l < .30 ? [233, 227, 214] : [38, 44, 42]; return {pano: t, vies: v, estampa: id === 'hoodie' ? null : v, forro: t.map(q => q * .70), cordao: [236, 232, 222]}; }
    const c = cor(app), l = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255;
    if (id === 'shirt') { const pano = c.map(v => mistura(v, l * 255, .10) * .97); return {pano, vies: l > .42 ? [38, 44, 42] : [240, 240, 234], estampa: l > .42 ? [38, 44, 42] : [244, 244, 238]}; }
    return {pano: [66, 88, 116], vies: [54, 73, 98], estampa: null, forro: c, cordao: [236, 232, 222]};
  }

  function halter(w) { // estampa do peito: um halter
    const c = M.tela(w, w), g = c.getContext('2d', {willReadFrequently: true}), u = w / 24, r = (x, y, a, b, q) => { g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + a, y, x + a, y + b, q); g.arcTo(x + a, y + b, x, y + b, q); g.arcTo(x, y + b, x, y, q); g.arcTo(x, y, x + a, y, q); g.closePath(); g.fill(); };
    g.scale(u, u); g.fillStyle = '#000'; r(8, 10.7, 8, 2.6, .6); r(5.2, 6.2, 3.4, 11.6, 1.2); r(15.4, 6.2, 3.4, 11.6, 1.2); r(2.4, 8.4, 2.3, 7.2, 1); r(19.3, 8.4, 2.3, 7.2, 1); return g.getImageData(0, 0, w, w).data;
  }

  function veste(pet, img, chave, id, app, pano, tom, lisa) { // lisa: sem estampa, que o cachecol ou a gravata cobriria pela metade // pano: tela do tamanho do atlas que recebe só o tecido e a sombra dele, para ir por cima da ilustração parada
    const mod = MODELOS[id], r = pet.r, v = r.v, lado = r.lado, C = cores(id, app, tom), A = pet.atlas.width, k0 = r.g3[2] / .13, saida = M.tela(A, A), sg = saida.getContext('2d', {willReadFrequently: true}); sg.drawImage(pet.atlas, 0, 0); const pg = pano && pano.getContext('2d');
    // caixa de trabalho
    const xs = [], ys = []; for (const a of [v.gola, v.barra, ...(v[mod.manga] || [])]) for (let i = 0; i < a.length; i += 2) { xs.push(a[i] * S); ys.push(a[i + 1] * S); }
    const X0 = Math.max(0, Math.floor(Math.min(...xs)) - 6), Y0 = Math.max(0, Math.floor(Math.min(...ys)) - 6), X1 = Math.min(S, Math.ceil(Math.max(...xs)) + 6), Y1 = Math.min(S, Math.ceil(Math.max(...ys)) + (mod.cava ? 60 : 14)), W = X1 - X0, H = Y1 - Y0, tot = W * H;
    // distâncias com sinal até a gola e a barra
    const dist = (linha, dentro) => { const d = new Float32Array(tot), s = new Float32Array(tot), L = linha.length - 1, comp = [0]; for (let i = 0; i < L; i++) comp.push(comp[i] + Math.hypot(linha[i + 1][0] - linha[i][0], linha[i + 1][1] - linha[i][1]));
      const c = M.tela(W, H), g = c.getContext('2d', {willReadFrequently: true}); g.beginPath(); linha.concat(dentro).forEach((p, i) => i ? g.lineTo(p[0] - X0, p[1] - Y0) : g.moveTo(p[0] - X0, p[1] - Y0)); g.closePath(); g.fill(); const D = g.getImageData(0, 0, W, H).data;
      for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) { const px = x + X0 + .5, py = y + Y0 + .5; let m = 1e9, q = 0; for (let i = 0; i < L; i++) { const a = linha[i], b = linha[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], wx = px - a[0], wy = py - a[1], t = limita((wx * vx + wy * vy) / (vx * vx + vy * vy), 0, 1), ex = wx - vx * t, ey = wy - vy * t, e = ex * ex + ey * ey; if (e < m) { m = e; q = comp[i] + (comp[i + 1] - comp[i]) * t; } } d[o] = Math.sqrt(m) * (D[o * 4 + 3] > 127 ? 1 : -1); s[o] = q; }
      return {d, s, comp: comp[L]}; };
    const estende = l => { const a = l[l.length - 2], b = l[l.length - 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; l.push([b[0] + (b[0] - a[0]) / n * S * .09, b[1] + (b[1] - a[1]) / n * S * .09]); return l; }, gola = curva(v.gola), barra = estende(curva(v.barra)), fr = lado * S, g0 = gola[0], g1 = gola[gola.length - 1], b0 = barra[0], b1 = barra[barra.length - 1];
    const G = dist(gola, [[g1[0] + fr, g1[1]], [g1[0] + fr, S * 2], [g0[0] - fr, S * 2], [g0[0] - fr, g0[1]]]), B = dist(barra, [[b1[0], S * 2], [b1[0] + fr * 2, S * 2], [b0[0] + fr * 2, -S], [b0[0], -S]]);
    // silhueta alisada (o pano não tem pontas de pelo) e volume
    const al = pet.moldes.alfa, liso = borra(al.slice(), 2), infla = m => [borra(m.slice(), 4), borra(m.slice(), 10), borra(m.slice(), 21)], volCorpo = infla(al);
    const volume = (q, x, y) => S * (.012 * le(q[0], x, y) + .042 * le(q[1], x, y) + .098 * le(q[2], x, y));
    const tronco = r.ombro ? pet.moldes.CO.map((q, i) => Math.max(q, pet.moldes.NF[i])) : pet.moldes.CO; // com a pata erguida o pano segue por trás do braço, que senão dividiria o tronco em dois
    const mao = r.mao && [1, 4].map(q => borra(M.poligono(r.mao), q)); // pata erguida de frente: a mão passa por cima do punho e faz sombra nele
    const nf = r.pernas.NF, sx = (v.c[0][0] + v.c[0][2]) / 2 * S, sy = nf.y0 * S;
    const baixo = gola.reduce((p, q) => (r.ombro ? Math.abs(q[0] - r.g3[0] * S) < Math.abs(p[0] - r.g3[0] * S) : q[1] > p[1]) ? q : p), sBaixo = G.comp * gola.indexOf(baixo) / (gola.length - 1), alta = mod.cava && r.cava ? pet.moldes.NF.map((q, i) => ((i / N | 0) + .5) / N > M.linha(r.cava, (i % N + .5) / N) ? q : 0) : pet.moldes.NF, coberta = alta !== pet.moldes.NF && new Float32Array(tot); // r.cava: até onde a cava da regata sobe, no desenho em que o alto da pata encosta na gola
    let est = Math.round(S * .098 * Math.min(1.12, k0)), H0 = C.estampa && !lisa && halter(est), ex0 = r.g3[0] * S - est / 2 - lado * S * .004, ey0 = baixo[1] + S * (.030 + .010 * k0);
    const lg = S * mod.gola * k0, lb = S * mod.barra * Math.min(1.2, k0);
    const F = img && (() => { const c = M.tela(S, S), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, S, S); return g.getImageData(X0, Y0, W, H).data; })();
    // detalhe do pelo (claro/escuro local): faz os fios da nuca caírem sobre a gola
    const lum = new Float32Array(tot), fio = new Float32Array(tot); if (F) { for (let i = 0; i < tot; i++) lum[i] = F[i * 4] * .3 + F[i * 4 + 1] * .59 + F[i * 4 + 2] * .11; for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const o = y * W + x; let s = 0; for (let j = -3; j <= 3; j += 1) s += lum[o + j * W] + lum[o + j] + lum[o + j * W + j] + lum[o + j * W - j]; fio[o] = limita(((lum[o] * 2 + lum[o - 1] + lum[o + 1] + lum[o - W] + lum[o + W]) / 6 - s / 28) / 13, -1, 1); } }

    const semTronco = (x, y) => { const a = Math.round(x) - X0, b = Math.round(y) - Y0; return a < 0 || b < 0 || a >= W || b >= H ? 0 : 1 - suave(-3, 5, B.d[b * W + a]); }; // atrás da barra o tronco não tem pano: o cotovelo é todo da manga
    const pinta = k => {
      const c = pet.camadas.find(q => q.k === k); if (!c) return; const perna = k !== 'CO', perto = k === 'NF', solta = perto && r.ombro, // solta: a pata erguida, na frente da gola e da barra
        molde = pet.moldes[k], ax = Math.round(c.uvc[0] * A), ay = Math.round(c.uvc[1] * A), cw = Math.round((c.uvc[2] - c.uvc[0]) * A), ch = Math.round((c.uvc[3] - c.uvc[1]) * A), ox = Math.round(c.caixa[0] * S), oy = Math.round(c.caixa[1] * S);
      const x0 = Math.max(X0, ox), y0 = Math.max(Y0, oy), x1 = Math.min(X1, ox + cw), y1 = Math.min(Y1, oy + ch), w = x1 - x0, h = y1 - y0; if (w < 4 || h < 4) return;
      const I = sg.getImageData(ax + x0 - ox, ay + y0 - oy, w, h), D = I.data, J = pg && pg.createImageData(w, h), Q = J && J.data; let cheio, vol, m = null;
      if (perna) { cheio = molde.slice(); if (perto) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, f = Math.max(semTronco((x + .5) * S / N, (y + .5) * S / N), suave(-.06, -.012, (y + .5) / N - M.linha(nf.corte, (x + .5) / N))); cheio[i] = f > .02 ? Math.min(1, cheio[i] / f) : 0; } for (let i = 0; i < cheio.length; i++) cheio[i] = Math.min(cheio[i], al[i] > .3 ? 1 : al[i] * 3); m = borra(cheio.slice(), 2); vol = infla(cheio); } else { vol = volCorpo; m = contorno(tronco, al, i => { const x = (i % N) * S / N + 1 - X0, y = (i / N | 0) * S / N + 1 - Y0; return x >= 0 && y >= 0 && x < W && y < H && G.d[y * W + x] > 0 && B.d[y * W + x] > 0 ? 1 : 0; }); }
      const solto = !perna && H0 && !r.ombro && chave.split('/').length > 3, longe = (mod.cava || solto) && (() => { // distância, em pontos da ilustração, até a pata de cá: a cava da regata contorna o ombro
        const d = new Float32Array(N * N).fill(1e9), fora = N * N, ombro = r.ombro ? M.poligono(r.ombro) : alta; for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) if (ombro[i] > .5) d[i] = 0;
        for (let i = 0; i < fora; i++) { const x = i % N; if (x) d[i] = Math.min(d[i], d[i - 1] + 1); if (i >= N) { d[i] = Math.min(d[i], d[i - N] + 1); if (x) d[i] = Math.min(d[i], d[i - N - 1] + 1.414); if (x < N - 1) d[i] = Math.min(d[i], d[i - N + 1] + 1.414); } }
        for (let i = fora - 1; i >= 0; i--) { const x = i % N; if (x < N - 1) d[i] = Math.min(d[i], d[i + 1] + 1); if (i < fora - N) { d[i] = Math.min(d[i], d[i + N] + 1); if (x < N - 1) d[i] = Math.min(d[i], d[i + N + 1] + 1.414); if (x) d[i] = Math.min(d[i], d[i + N - 1] + 1.414); } }
        return borra(d.map(q => Math.min(q, 60) * S / N), 3); })(), cava = mod.cava && longe, lc = S * (mod.cava || 0) * k0, folga = S * .012 * k0;
      const ln = perna && v[mod.manga][perto ? 0 : 1].map(q => q * S), nx = perna && ln[3] - ln[1], ny = perna && -(ln[2] - ln[0]), nl = perna && Math.hypot(nx, ny), sob = perna ? null : borra(alta.slice(), 4), ventre = perna ? null : borra(tronco.map((q, i) => (i / N | 0) / N > nf.y0 - .10 ? q : 1), 4);
      if (solto) { // só nas outras poses: na original a peça fica como foi aprovada. Se a cava, a barra ou a pata cortar o halter, ele vai para o lugar mais perto em que cabe inteiro, de preferência no peito e não nas costas, um pouco menor se preciso; sem lugar, a peça fica lisa
        const sobra = (x, y, f) => { const a = Math.round(x) - X0, b = Math.round(y) - Y0, q = b * W + a; return a < 0 || b < 0 || a >= W || b >= H || le(m, x, y) < .7 ? -99 : Math.min(G.d[q] - lg * f, le(longe, x, y) - folga - lc * f, B.d[q] - lb * f); };
        const cabe = (x, y, e, f, min) => { for (let j = -1; j < 2; j++) for (let i = -2; i < 3; i++) if (sobra(x + i * e * .2, y + j * e * .245 + i * e * .02 * lado, f) < min) return false; return true; }, cx = ex0 + est / 2, cy = ey0 + est / 2;
        if (!cabe(cx, cy, est, 1, 0)) { let v = null; for (const k of [1, .88, .76]) { for (let j = -40; j <= 40; j++) for (let i = -40; i <= 40; i++) { const l = (1 - k) * 1200 + i * i * (i * lado < 0 ? 5 : 1) + j * j; if ((!v || l < v.l) && cabe(cx + i * 2, cy + j * 2, est * k, 1.55, S * .006)) v = {l, k, x: cx + i * 2, y: cy + j * 2}; } } if (v) { est = Math.round(est * v.k); H0 = halter(est); ex0 = v.x - est / 2; ey0 = v.y - est / 2; } else H0 = null; }
      }
      // altura do pano
      const T = new Float32Array(w * h), Ds = new Float32Array(w * h);
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
        const px = x + x0, py = y + y0, q = (py - Y0) * W + px - X0, dg = solta ? 99 : G.d[q], db = solta ? 99 : B.d[q]; let t = volume(vol, px, py) * (perna ? .74 : 1), ds = 99; if (cava) { const e = (le(cava, px, py) - folga) / lc * 2 - 1; if (Math.abs(e) < 1) t += 1.7 * Math.sqrt(1 - e * e); }
        if (perna) { ds = ((px + .5 - ln[0]) * nx + (py + .5 - ln[1]) * ny) / nl; const u = ((px - ln[0]) * -ny + (py - ln[1]) * nx) / nl; ds += 2.6 * Math.sin(limita(u / (nl || 1), 0, 1) * Math.PI) * -1 + 1.3; Ds[o] = ds; }
        // dobras que saem da axila e afrouxam na barriga
        const dx = px - sx, dy = py - sy - S * .06, rr = Math.hypot(dx, dy); if (!perna && rr > 14 && rr < 150) { const an = Math.atan2(dy, dx), cx = dx / rr, cy = dy / rr, f = suave(24, 58, rr) * (1 - suave(76, 158, rr)) * (.10 + 1.15 * ruido(cx * 1.7 + 4.3, cy * 1.7 + 8.1)); t += mod.dobra * f * (Math.cos(an * 5 + rr * .016 + 1.1) * .62 + Math.cos(an * 9 - rr * .024 + 2.7) * .40 + Math.cos(an * 14 + rr * .02 + .4) * .20); }
        if (perna) t += mod.dobra * .62 * ruido(px / 26 + 5, py / 8.5 + (px - x0) / 20) * suave(2, 16, ds);
        if (!perna) t += mod.dobra * .75 * ruido(px / 13, py / 60) * (1 - suave(4, 34, db)) * suave(0, 5, db);
        // gola, barra e punhos
        if (dg > 0 && dg < lg) { const e = (dg / lg) * 2 - 1; t += (mod.capuz ? 9.5 * k0 : 1.7) * Math.pow(1 - e * e, .5); if (mod.capuz) t += 2.2 * ruido(G.s[q] / 17 + 2, dg / 22) * (1 - e * e); }
        const p = perna ? Math.min(ds, 99) : db; if (p > 0 && p < lb) { const e = (p / lb) * 2 - 1; t += (mod.capuz ? 2.4 : 1.1) * Math.sqrt(1 - e * e); if (mod.capuz) t += .75 * Math.cos((perna ? px : B.s[q]) * 1.55); }
        T[o] = t;
      }
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) {
        const px = x + x0, py = y + y0, q = (py - Y0) * W + px - X0, dg = solta ? 99 : G.d[q], db = solta ? 99 : B.d[q], i = o * 4, ds = perna ? Ds[o] : 99, af = D[i + 3] / 255;
        const tufo = mod.capuz ? 1.6 : 2.2, zg = suave(-1.6, 1.6, dg - Math.max(0, fio[q]) * tufo), zb = suave(-1, 1, perna ? db + S * .05 : db), dc = cava ? le(cava, px, py) - folga : 99, zs = perna ? suave(-1, 1, ds) : suave(-1, 1, dc), frente = mao && perna ? le(mao[0], px, py) : 0, z = zg * zb * zs * (1 - frente); if (coberta && !perna) coberta[q] = z;
        // sombra do pano no pelo descoberto
        let ap = 1; if (af > 0 && z < 1) { if (db < 0 && dg > -4 && !(perna && r.ombro)) ap *= 1 - .42 * Math.exp(db / 5); if (dg < 0 && db > -4) ap *= 1 - .26 * Math.exp(dg / 5); if (perna && ds < 0 && dg > 0) ap *= 1 - .50 * Math.exp(ds / 5.5); }
        if (cava && dc < 0 && dg > 0 && db > 0) ap *= 1 - .40 * Math.exp(dc / 5);
        if (frente) ap = mistura(ap, 1, frente);
        if (z <= 0) { if (ap < 1) { D[i] *= ap; D[i + 1] *= ap; D[i + 2] *= ap; if (Q) Q[i + 3] = (1 - ap) * af * 255; } continue; }
        const xa = Math.max(0, x - 1), xb = Math.min(w - 1, x + 1), ya = Math.max(0, y - 1), yb = Math.min(h - 1, y + 1); let gx = (T[y * w + xb] - T[y * w + xa]) / (xb - xa), gy = (T[yb * w + x] - T[ya * w + x]) / (yb - ya), n = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx_ = -gx * n, ny_ = -gy * n;
        let luz = .37 + .80 * Math.max(0, nx_ * -.24 + ny_ * -.62 + n * .745); const beira = Math.pow(1 - n, 1.7), quente = beira * (.55 + .45 * limita(-ny_ * 1.6, -1, 1)) * .75;
        const grao = 1 + (acaso(px, py) - .5) * mod.grao * 2 + (mod.mescla ? (ruido(px * .9, py * .34) - .5) * mod.mescla * 2 : 0); luz *= grao;
        const fg = 1 - suave(lg - .8, lg + .8, dg), fb = 1 - suave(lb - .8, lb + .8, perna ? ds : db), debrum = mod.capuz ? fb * (1 - fg) : Math.max(fg, fb, cava ? 1 - suave(lc - .8, lc + .8, dc) : 0); let R = mistura(C.pano[0], C.vies[0], debrum), V = mistura(C.pano[1], C.vies[1], debrum), Z = mistura(C.pano[2], C.vies[2], debrum);
        if (mod.capuz && dg < lg * .17) { const f = 1 - suave(lg * .10, lg * .17, dg); R = mistura(R, C.forro[0] * .8, f); V = mistura(V, C.forro[1] * .8, f); Z = mistura(Z, C.forro[2] * .8, f); }
        // pespontos ao lado das barras e do debrum
        if (!mod.capuz) { const p = perna ? ds : db; for (const [d, a] of [[p, lb * 1.9], [dg, lg * 1.55], [dc, lc * 1.55]]) { const e = Math.abs(d - a); if (e < 1.1) luz *= 1 - .20 * (1 - e / 1.1) * (((px + py) % 5) < 3 ? 1 : .25); } }
        if (H0 && !perna) { const hx = Math.floor((px - ex0)), hy = Math.floor(py - ey0 - (px - ex0 - est / 2) * .10 * lado); if (hx >= 0 && hy >= 0 && hx < est && hy < est) { const a = H0[(hy * est + hx) * 4 + 3] / 255 * .92; R = mistura(R, C.estampa[0], a); V = mistura(V, C.estampa[1], a); Z = mistura(Z, C.estampa[2], a); } }
        // oclusões: junto à nuca, atrás da perna de cá, no sovaco e na perna de lá
        luz *= 1 - .30 * Math.exp(-Math.max(0, dg) / (mod.capuz ? 4 : 5)); if (mod.capuz) luz *= 1 - .34 * Math.exp(-Math.pow((dg - lg) / 3.2, 2)); if (sob) luz *= (1 - .34 * le(sob, px, py)) * mistura(.66, 1, suave(.50, .97, le(ventre, px, py))); if (mao && perto) luz *= 1 - .42 * le(mao[1], px, py); if (perna && !perto) luz *= .80 - .16 * Math.exp(-Math.max(0, py - r.pernas.FF.y0 * S) / 26);
        R = R * luz + 255 * quente * .52; V = V * luz + 180 * quente * .50; Z = Z * luz + 104 * quente * .46;
        const ls = le(liso, px, py); let dentro = 1; if (perna) { dentro *= suave(.34, .60, le(m, px, py)); if (perto) dentro *= Math.max(1 - suave(-3, 5, db), suave(-.06, -.012, py / S - M.linha(nf.corte, px / S))); } else dentro = suave(.36, .60, le(m, px, py)); const am = perna ? dentro * suave(.36, .60, ls) : dentro; // a barriga do pano termina em borda firme, não no esfumado do pelo
        const kf = af * (1 - z), kp = am * z; let a = kf + kp; const t = a || 1; if (Q) { const kq = (perna ? dentro * suave(.10, .30, ls) : suave(.14, .40, le(m, px, py))) * z, q = kq + kf * (1 - ap), u = kq / (q || 1); Q[i] = limita(R, 0, 255) * u; Q[i + 1] = limita(V, 0, 255) * u; Q[i + 2] = limita(Z, 0, 255) * u; Q[i + 3] = q * 255; if (q > a) a = q; }
        D[i] = (D[i] * ap * kf + limita(R, 0, 255) * kp) / t; D[i + 1] = (D[i + 1] * ap * kf + limita(V, 0, 255) * kp) / t; D[i + 2] = (D[i + 2] * ap * kf + limita(Z, 0, 255) * kp) / t; D[i + 3] = a * 255;
      }
      sg.putImageData(I, ax + x0 - ox, ay + y0 - oy); if (pg) pg.putImageData(J, ax + x0 - ox, ay + y0 - oy);
      if (mod.capuz && k === 'CO' && !v.peito) for (const g of pg ? [sg, pg] : [sg]) cordoes(g, ax - ox, ay - oy);
    };
    const cordoes = (sg, dx, dy) => { // dois cordões com ponteira metálica saindo do capuz
      const P = s => { const t = limita(s / G.comp, 0, 1) * (gola.length - 1), i = Math.min(gola.length - 2, Math.floor(t)), f = t - i; return [mistura(gola[i][0], gola[i + 1][0], f), mistura(gola[i][1], gola[i + 1][1], f)]; }; sg.save(); sg.lineCap = 'round';
      for (const [e, comp, ab] of [[-1, 1.0, .35], [1, .82, .5]]) { const p = P(sBaixo + e * S * .030 * k0), x = p[0] + dx, y = p[1] + dy + lg * .80, L = S * .078 * k0 * comp, q = [x + e * L * .12, y + L * .5, x + e * L * ab * .55, y + L]; const risco = (c, l, ox, oy) => { sg.strokeStyle = c; sg.lineWidth = l; sg.beginPath(); sg.moveTo(x + ox, y + oy); sg.quadraticCurveTo(q[0] + ox, q[1] + oy, q[2] + ox, q[3] + oy); sg.stroke(); };
        risco('rgba(10,16,26,.42)', 4.6 * k0, 1.4, 2); risco('rgb(150,146,136)', 4.0 * k0, .4, .5); risco(`rgb(${C.cordao})`, 2.9 * k0, 0, 0); risco('rgba(255,255,255,.5)', .9, -.6, -.4);
        sg.strokeStyle = '#6f7478'; sg.lineWidth = 4.2 * k0; sg.beginPath(); sg.moveTo(q[2], q[3]); sg.lineTo(q[2] + e * L * .04, q[3] + L * .13); sg.stroke(); sg.strokeStyle = '#d9dde0'; sg.lineWidth = 1.5 * k0; sg.beginPath(); sg.moveTo(q[2] - .8, q[3]); sg.lineTo(q[2] - .8 + e * L * .04, q[3] + L * .13); sg.stroke();
        sg.fillStyle = 'rgba(12,18,28,.7)'; sg.beginPath(); sg.arc(x, y, 2.9 * k0, 0, 7); sg.fill(); }
      sg.restore(); };
    for (const k of mod.cava ? ['CO'] : ['FF', 'CO', 'NF']) pinta(k);
    if (coberta) { // o pano passa por cima do alto da pata: ali ela deixa de recortar a peça
      const c = pet.camadas.find(q => q.k === 'NF'), ax = Math.round(c.uvc[0] * A), ay = Math.round(c.uvc[1] * A), w = Math.round((c.uvc[2] - c.uvc[0]) * A), h = Math.round((c.uvc[3] - c.uvc[1]) * A), ox = Math.round(c.caixa[0] * S) - X0, oy = Math.round(c.caixa[1] * S) - Y0, I = sg.getImageData(ax, ay, w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x + ox >= 0 && y + oy >= 0 && x + ox < W && y + oy < H) I.data[(y * w + x) * 4 + 3] *= 1 - coberta[(y + oy) * W + x + ox]; sg.putImageData(I, ax, ay);
    }
    return saida;
  }
  return {MODELOS, veste, curva, ruido, acaso, le, passa};
})();

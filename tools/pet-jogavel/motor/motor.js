// Motor do bichinho: transforma a ilustração parada em um boneco articulado (malha + camadas) desenhado em WebGL.
// Nada aqui conhece moedas, loja ou tela: recebe a imagem + o esqueleto e devolve vértices para cada pose.
const AP_PET_MOTOR = (() => {
  'use strict';
  const PATAS = ['FH', 'FF', 'NH', 'NF'], N = 256;
  const limita = (v, a, b) => v < a ? a : v > b ? b : v;
  const suave = (a, b, v) => { const t = limita((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mistura = (a, b, t) => a + (b - a) * t;
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---- máscaras ------------------------------------------------------------------------------------------------
  function poligono(pontos) { // pontos 0..1 da imagem -> Float32 N*N (0..1) sem borrão
    const c = tela(N, N), g = c.getContext('2d', {willReadFrequently: true});
    g.fillStyle = '#fff'; g.beginPath();
    for (let i = 0; i < pontos.length; i += 2) g.lineTo(pontos[i] * N, pontos[i + 1] * N);
    g.closePath(); g.fill();
    const d = g.getImageData(0, 0, N, N).data, m = new Float32Array(N * N);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255;
    return m;
  }
  function borra(m, r) { // caixa separável, duas passadas
    if (r < 1) return m;
    const t = new Float32Array(N * N), n = 2 * r + 1;
    for (let volta = 0; volta < 2; volta++) {
      for (let y = 0; y < N; y++) { let s = 0; const o = y * N;
        for (let x = -r; x <= r; x++) s += m[o + limita(x, 0, N - 1)];
        for (let x = 0; x < N; x++) { t[o + x] = s / n; s += m[o + Math.min(N - 1, x + r + 1)] - m[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < N; x++) { let s = 0;
        for (let y = -r; y <= r; y++) s += t[limita(y, 0, N - 1) * N + x];
        for (let y = 0; y < N; y++) { m[y * N + x] = s / n; s += t[Math.min(N - 1, y + r + 1) * N + x] - t[Math.max(0, y - r) * N + x]; } }
    }
    return m;
  }
  function linha(pts, x) { // y da linha quebrada em x
    if (x <= pts[0]) return pts[1];
    for (let i = 2; i < pts.length; i += 2) if (x <= pts[i]) return mistura(pts[i - 1], pts[i + 1], (x - pts[i - 2]) / (pts[i] - pts[i - 2] || 1));
    return pts[pts.length - 1];
  }
  function telaMascara(m) {
    const c = tela(N, N), g = c.getContext('2d'), d = g.createImageData(N, N);
    for (let i = 0; i < m.length; i++) d.data[i * 4 + 3] = Math.round(limita(m[i], 0, 1) * 255);
    g.putImageData(d, 0, 0); return c;
  }

  // ---- montagem ------------------------------------------------------------------------------------------------
  // img: imagem já carregada. rig: esqueleto em coordenadas 0..1 da IMAGEM (use `naImagem` para converter da caixa).
  function naImagem(rig, largura = 512) {
    const [x0, y0, x1, y1] = rig.caixa.map(v => v / largura), w = x1 - x0, h = y1 - y0;
    const P = a => a.map((v, i) => i % 2 ? y0 + v * h : x0 + v * w), E = a => a.map((v, i) => i % 5 === 0 ? x0 + v * w : i % 5 === 1 ? y0 + v * h : i % 5 === 2 ? v * w : i % 5 === 3 ? v * h : v);
    const r = {lado: rig.lado, pernas: {}, tira: rig.tira && P(rig.tira), w, h};
    for (const [k, p] of Object.entries(rig.pernas)) r.pernas[k] = {poli: p.poli && P(p.poli), segue: p.segue && P(p.segue), corte: P(p.corte), y0: y0 + p.y0 * h, pata: P(p.pata),
      doador: p.doador && {poli: P(p.doador.poli), dx: p.doador.dx * w, dy: p.doador.dy * h, escuro: p.doador.escuro}};
    if (rig.cauda) r.cauda = {poli: P(rig.cauda.poli), base: P(rig.cauda.base), ponta: P(rig.cauda.ponta), comp: rig.cauda.comp * h};
    const c = rig.cabeca;
    r.cabeca = {c: P(c.c), r: [c.r[0] * w, c.r[1] * h], pescoco: P(c.pescoco), olhos: E(c.olhos), nariz: P(c.nariz), boca: P(c.boca), queixo: P(c.queixo), orelhas: P(c.orelhas)};
    r.chao = y0 + (rig.base || .985) * h; r.meio = x0 + w * .5;
    return r;
  }

  // deixa só a perna: abre a máscara (tira fiapos da perna vizinha que caíram no polígono), guarda a parte ligada à pata e devolve o pelo da borda
  function soLigado(m, alfa, px, py) {
    const V = [1, -1, N, -N], b = new Uint8Array(N * N), viz = (i, d) => { const j = i + d; return j >= 0 && j < b.length && !((d === 1 && j % N === 0) || (d === -1 && i % N === 0)) ? j : -1; };
    for (let i = 0; i < m.length; i++) b[i] = m[i] * alfa[i] > .35 ? 1 : 0;
    let e = b; for (let k = 0; k < 2; k++) { const n = new Uint8Array(b.length); for (let i = 0; i < n.length; i++) n[i] = e[i] && V.every(d => { const j = viz(i, d); return j < 0 || e[j]; }) ? 1 : 0; e = n; }
    let ini = -1, dist = 1e9; for (let i = 0; i < e.length; i++) if (e[i]) { const d = Math.hypot(i % N - px * N, (i / N | 0) - py * N); if (d < dist) { dist = d; ini = i; } }
    if (ini < 0) return m;
    let alvo = new Uint8Array(b.length); const fila = [ini]; alvo[ini] = 1;
    while (fila.length) { const i = fila.pop(); for (const d of V) { const j = viz(i, d); if (j >= 0 && e[j] && !alvo[j]) { alvo[j] = 1; fila.push(j); } } }
    for (let k = 0; k < 5; k++) { const n = alvo.slice(); for (let i = 0; i < n.length; i++) if (!alvo[i] && (k > 3 || m[i] > 0) && V.some(d => { const j = viz(i, d); return j >= 0 && alvo[j]; })) n[i] = 1; alvo = n; }
    for (let i = 0; i < m.length; i++) if (!alvo[i]) m[i] = 0;
    return m;
  }
  function alfaDe(img) { const c = tela(N, N), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255; return a; }

  function camada(img, mascara, doador) { // imagem recortada pela máscara
    const s = img.naturalWidth || img.width, c = tela(s, s), g = c.getContext('2d');
    g.drawImage(img, 0, 0, s, s); g.globalCompositeOperation = 'destination-in'; g.drawImage(telaMascara(mascara), 0, 0, s, s);
    if (doador) { g.globalCompositeOperation = 'destination-over'; g.drawImage(doador, 0, 0); }
    return c;
  }
  function telaDoador(img, d) {
    const s = img.naturalWidth || img.width, c = tela(s, s), g = c.getContext('2d');
    g.drawImage(img, 0, 0, s, s); g.globalCompositeOperation = 'destination-in'; g.drawImage(telaMascara(borra(poligono(d.poli), 1)), 0, 0, s, s);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(24,14,10,${d.escuro})`; g.fillRect(0, 0, s, s);
    const f = tela(s, s); f.getContext('2d').drawImage(c, d.dx * s, d.dy * s); return f;
  }
  function telaSegue(img, m, zona, passo) { // perna escondida pela vizinha: o pelo visível da borda continua por baixo, só dentro da zona
    const s = img.naturalWidth || img.width, c = tela(s, s), g = c.getContext('2d'), so = camada(img, m.map(v => suave(.6, .9, v))); g.globalCompositeOperation = 'destination-over'; for (let i = 1; i <= 40; i++) g.drawImage(so, i * passo * s / 512, 0); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 3; i++) g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(telaMascara(borra(poligono(zona), 1)), 0, 0, s, s); return c;
  }
  function limites(c) { // caixa 0..1 do que sobrou visível, com folga
    const s = 128, t = tela(s, s), g = t.getContext('2d', {willReadFrequently: true}); g.drawImage(c, 0, 0, s, s);
    const d = g.getImageData(0, 0, s, s).data; let x0 = s, y0 = s, x1 = 0, y1 = 0;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (d[(y * s + x) * 4 + 3] > 2) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    return [Math.max(0, x0 - 2) / s, Math.max(0, y0 - 2) / s, Math.min(s, x1 + 2) / s, Math.min(s, y1 + 2) / s];
  }

  // pálpebra: preenche o olho com o pelo em volta (extensão harmônica das cores do contorno), sem o traço escuro nem o brilho da íris
  function palpebra(img, o, fora) {
    const s = img.naturalWidth || img.width, cx = o[0] * s, cy = o[1] * s, rx = o[2] * s, ry = o[3] * s, co = Math.cos(o[4]), si = Math.sin(o[4]), R = Math.ceil(Math.max(rx, ry) * 1.9) + 2, T = R * 2, x0 = Math.round(cx) - R, y0 = Math.round(cy) - R;
    const c = tela(T, T), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, -x0, -y0, s, s); const I = g.getImageData(0, 0, T, T), d = I.data, A = 48, cor = [];
    for (let a = 0; a < A; a++) { const an = a / A * Math.PI * 2, l = [];
      for (let r = 1.14; r < 1.46; r += .045) { const ex = Math.cos(an) * rx * r, ey = Math.sin(an) * ry * r, X = Math.round(cx + ex * co - ey * si - x0), Y = Math.round(cy + ex * si + ey * co - y0), i = (Y * T + X) * 4; if (X < 0 || Y < 0 || X >= T || Y >= T || d[i + 3] < 200) continue; l.push([d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11, d[i], d[i + 1], d[i + 2]]); }
      l.sort((p, q) => p[0] - q[0]); const m = l.slice(Math.floor(l.length * .4), Math.max(1, Math.ceil(l.length * .9))); cor.push(l.length ? [0, 1, 2, 3].map(k => m.reduce((t, v) => t + v[k], 0) / m.length) : null); }
    for (let a = 0; a < A; a++) if (!cor[a]) for (let k = 1; k < A; k++) { const v = cor[(a + k) % A] || cor[(a - k + A) % A]; if (v) { cor[a] = v.slice(); break; } }
    const med = cor.map((v, a) => { const j = []; for (let k = -5; k <= 5; k++) j.push(cor[(a + k + A) % A][0]); return j.sort((p, q) => p - q)[5]; });
    const limpo = cor.map((v, a) => { if (v[0] > med[a] - 14) return v; for (let k = 1; k < A; k++) for (const q of [a + k, a - k + A * 2]) if (cor[q % A][0] > med[q % A] - 14) return cor[q % A]; return v; });
    const F = []; for (let n = 0; n < 6; n++) { const v = [0, 0, 0, 0, 0, 0]; for (let a = 0; a < A; a++) { const an = a / A * Math.PI * 2 * n; for (let k = 0; k < 3; k++) { v[k] += limpo[a][k + 1] * Math.cos(an); v[k + 3] += limpo[a][k + 1] * Math.sin(an); } } F.push(v.map(x => x * (n ? 2 : 1) / A)); }
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const i = (y * T + x) * 4, ux = x + .5 + x0 - cx, uy = y + .5 + y0 - cy, ex = (ux * co + uy * si) / rx, ey = (-ux * si + uy * co) / ry, r = Math.hypot(ex, ey), an = Math.atan2(ey, ex), q = Math.min(1, r / 1.25), gr = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 5;
      for (let k = 0; k < 3; k++) { let v = F[0][k], p = 1; for (let n = 1; n < 6; n++) { p *= q; v += p * (F[n][k] * Math.cos(n * an) + F[n][k + 3] * Math.sin(n * an)); } d[i + k] = limita(v + gr, 0, 255); }
      { const k = 1 + .38 * Math.pow(Math.max(0, Math.cos(an) * fora), 4); d[i + 3] = Math.min(d[i + 3], 255 * (1 - suave(1.12 * k, 1.36 * k, r))); } }
    g.clearRect(0, 0, T, T); g.putImageData(I, 0, 0);
    return {c, caixa: [x0 / s, y0 / s, (x0 + T) / s, (y0 + T) / s], tom: limpo.reduce((t, v) => t + v[0], 0) / A};
  }

  function montar(img, r) {
    const partes = {}, moldes = {}, doadores = {}, corpo = new Float32Array(N * N).fill(1), alfa = alfaDe(img);
    // abaixo da linha da barriga não há corpo, só pernas
    for (let x = 0; x < N; x++) { const u = (x + .5) / N; let l = -1; for (const k of PATAS) { const c = r.pernas[k].corte, a = c[0], b = c[c.length - 2]; if (r.pernas[k].poli && u >= a && u <= b) l = Math.max(l, linha(c, u)); }
      if (l < 0) { let d = 9; for (const k of PATAS) { const c = r.pernas[k].corte; for (const [q, y] of [[c[0], c[1]], [c[c.length - 2], c[c.length - 1]]]) if (Math.abs(q - u) < d) { d = Math.abs(q - u); l = y; } } }
      for (let y = 0; y < N; y++) corpo[y * N + x] = 1 - suave(.004, .022, (y + .5) / N - l); }
    for (const k of PATAS) {
      const p = r.pernas[k], perto = k[0] === 'N';
      let doador = p.doador && telaDoador(img, p.doador), m;
      if (p.poli) {
        m = borra(poligono(p.poli), 1);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const i = y * N + x; if (!m[i]) continue;
          const d = (y + .5) / N - linha(p.corte, (x + .5) / N);
          corpo[i] *= 1 - m[i] * suave(-.006, .012, d);
          if (perto) m[i] *= suave(-.06, -.012, d); // a perna de cá entra no corpo sem emenda
        }
        soLigado(m, alfa, p.pata[0], p.pata[1] - .02); if (p.segue) doador = telaSegue(img, m, p.segue, r.lado);
        for (let y = N - 1; y > 0 && !p.sola; y--) for (let x = 0; x < N; x++) if (m[y * N + x] * alfa[y * N + x] > .5) { p.sola = (y + 1) / N; break; }
      } else m = new Float32Array(N * N);
      p.sola = p.sola || p.pata[1] + .02;
      moldes[k] = m; doadores[k] = doador;
    }
    let rabo = null, cauda = null; const t = r.tira && borra(poligono(r.tira), 1);
    if (t) { for (let i = 0; i < t.length; i++) corpo[i] *= 1 - t[i]; }
    if (r.cauda) {
      const m = borra(poligono(r.cauda.poli), 1); for (let i = 0; i < m.length; i++) corpo[i] *= 1 - m[i];
      // a cauda continua por baixo do corpo, para não abrir fresta quando balança
      const c = poligono(r.cauda.poli), b = r.cauda.base; rabo = m; for (let v = 0; v < 9; v++) { const n = c.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (!c[i] && Math.hypot(x / N - b[0], y / N - b[1]) < .15 && Math.hypot((x / N - r.cabeca.c[0]) / r.cabeca.r[0], (y / N - r.cabeca.c[1]) / r.cabeca.r[1]) > 1.45 && (c[i - 1] || c[i + 1] || c[i - N] || c[i + N])) n[i] = 1; } c.set(n); }
      cauda = borra(c, 1);
    }
    { // ilhas do corpo (pedaço de cauda que escapou do recorte) voltam para a cauda
      const v = new Uint8Array(N * N); let maior = null; const ilhas = []; for (let i = 0; i < N * N; i++) if (!v[i] && corpo[i] * alfa[i] > .3) { const f = [i], g = []; v[i] = 1; while (f.length) { const j = f.pop(); g.push(j); for (const d of [1, -1, N, -N]) { const q = j + d; if (q >= 0 && q < N * N && !v[q] && corpo[q] * alfa[q] > .3) { v[q] = 1; f.push(q); } } } ilhas.push(g); if (!maior || g.length > maior.length) maior = g; }
      for (const g of ilhas) if (g !== maior) for (const i of g) for (const d of [0, 1, -1, N, -N, N + 1, N - 1, 1 - N, -1 - N]) { const j = i + d; if (j < 0 || j >= N * N || corpo[j] < .02) continue; if (cauda) cauda[j] = Math.max(cauda[j], corpo[j]); corpo[j] = 0; if (rabo) rabo[j] = 1; }
      if (cauda) partes.CA = camada(img, cauda);
    }
    { // pelagem nova desloca um pouco as patas: o que ficou fora de todos os recortes volta para a pata mais próxima
      const dono = new Uint8Array(N * N), solto = new Uint8Array(N * N); let fila = [];
      for (let i = 0; i < N * N; i++) { let c = corpo[i] + (rabo ? rabo[i] : 0) + (t ? t[i] : 0); PATAS.forEach((k, q) => { c += moldes[k][i]; if (moldes[k][i] * alfa[i] > .5) { dono[i] = q + 1; } }); if (c < .75 && alfa[i] > .12 && i > N * N * .55) { solto[i] = 1; dono[i] = 0; } else if (dono[i]) fila.push(i); }
      for (let v = 0; v < 26 && fila.length; v++) { const prox = []; for (const i of fila) for (const d of [1, -1, N, -N]) { const j = i + d; if (j >= 0 && j < N * N && solto[j]) { solto[j] = 0; dono[j] = dono[i]; moldes[PATAS[dono[i] - 1]][j] = 1; prox.push(j); } } fila = prox; }
      for (const k of PATAS) partes[k] = camada(img, moldes[k], doadores[k]);
    }
    if (r.v) { // cabeça em camada própria (acima da linha da gola, com borda de pelo macia): passa por cima do peito, da gola e do colarinho
      const g = r.v.gola, x0 = g[0] < g[g.length - 2] ? -.2 : 1.2, x1 = 1 - x0, h = borra(poligono([x0, g[1], ...g, x1, g[g.length - 1], x1, -.2, x0, -.2]), 2); for (let i = 0; i < h.length; i++) h[i] = suave(.55, .98, h[i]) * corpo[i]; partes.CB = camada(img, h);
    }
    partes.CO = camada(img, corpo); moldes.CO = corpo; moldes.alfa = alfa;
    // atlas 1024x1024 (potência de dois: permite mipmap e reduz serrilhado do bicho longe). Corpo no canto; o resto em prateleiras ao lado e embaixo
    const A = 1024, atlas = tela(A, A), g = atlas.getContext('2d'), s = 512; // pelagens menores são ampliadas: o pano da roupa precisa da resolução
    let px = s + 12, py = 4, alto = 0, baixo = false;
    const vaga = (w, h) => {
      if (px + w + 4 > A) { py += alto + 8; alto = 0; px = baixo ? 4 : s + 12; }
      if (!baixo && py + h > s + 4) { baixo = true; px = 4; py = s + 12; alto = 0; }
      if (px + w + 4 > A || py + h + 4 > A) throw Error('atlas cheio');
      const v = [px, py]; px += w + 8; alto = Math.max(alto, h); return v;
    };
    const camadas = ['FH', 'FF', 'CA', 'CO', 'CB', 'NH', 'NF'].filter(k => partes[k]).map(k => {
      const c = partes[k], b = k === 'CO' ? [0, 0, 1, 1] : limites(c), w = Math.ceil((b[2] - b[0]) * s), h = Math.ceil((b[3] - b[1]) * s), [x, y] = k === 'CO' ? [4, 4] : vaga(w, h);
      g.drawImage(c, b[0] * c.width, b[1] * c.height, (b[2] - b[0]) * c.width, (b[3] - b[1]) * c.height, x, y, w, h);
      return {k, caixa: b, uv: [x / A, y / A, (x + w) / A, (y + h) / A]};
    });
    const olhos = [], O = r.cabeca.olhos, meioX = O.length > 5 ? (O[0] + O[5]) / 2 : r.cabeca.nariz[0], inclina = O.length > 5 ? Math.atan2(O[6] - O[1], O[5] - O[0]) : O[4] * .3;
    for (let i = 0; i < O.length; i += 5) {
      const o = O.slice(i, i + 5), p = palpebra(img, o, Math.sign(o[0] - meioX)), w = p.c.width, h = p.c.height, [x, y] = vaga(w, h); g.drawImage(p.c, x, y);
      const uv = [x / A, y / A, (x + w) / A, (y + h) / A], c = malha({k: 'CO', caixa: p.caixa, uv}, r, 6), e = (uv[2] - uv[0]) / (p.caixa[2] - p.caixa[0]);
      c.k = 'OL'; c.olho = [uv[0] + (o[0] - p.caixa[0]) * e, uv[1] + (o[1] - p.caixa[1]) * e, o[2] * e, o[3] * e]; c.giro = o[4]; c.incl = Math.tan((inclina - o[4]) * .85) * o[2] / o[3]; c.raio = o[3]; c.tom = p.tom; olhos.push(c);
    }
    return {atlas, moldes, camadas: camadas.map(c => malha(c, r)), olhos, r, medidas: medidas(r)};
  }

  // espaço do pet: +x para a frente do bicho, +y para cima, unidade = lado da imagem, origem no chão entre as patas
  function medidas(r) {
    const X = u => (u - r.meio) * r.lado, Y = v => r.chao - v, P = p => [X(p[0]), Y(p[1])], m = {patas: {}, sola: {}};
    for (const k of PATAS) { m.patas[k] = P(r.pernas[k].pata); m.sola[k] = Y(r.pernas[k].sola || r.pernas[k].pata[1] + .02); }
    const c = r.cabeca; m.pescoco = P(c.pescoco); m.cabeca = P(c.c); m.rc = c.r.slice(); m.nariz = P(c.nariz); m.boca = P(c.boca); m.queixo = P(c.queixo);
    m.orelhas = []; for (let i = 0; i < c.orelhas.length; i += 4) m.orelhas.push({ponta: P(c.orelhas.slice(i, i + 2)), base: P(c.orelhas.slice(i + 2, i + 4))});
    m.olhos = []; for (let i = 0; i < c.olhos.length; i += 5) m.olhos.push({c: P(c.olhos.slice(i, i + 2)), r: c.olhos.slice(i + 2, i + 4), giro: c.olhos[i + 4] * r.lado});
    if (r.cauda) { m.cauda = {base: P(r.cauda.base), ponta: P(r.cauda.ponta), comp: r.cauda.comp}; }
    m.quadril = [mistura(m.patas.NH[0], m.patas.FH[0], .4), Y(r.pernas.NH.y0)]; m.ombro = [mistura(m.patas.NF[0], m.patas.FF[0], .4), Y(r.pernas.NF.y0)];
    m.topo = r.h; m.largura = r.w;
    return m;
  }

  function malha(c, r, q) {
    const m = medidas(r), [a0, b0, a1, b1] = c.caixa, passo = c.k === 'CO' ? .026 : .024;
    const nx = q || Math.max(4, Math.round((a1 - a0) / passo)), ny = q || Math.max(4, Math.round((b1 - b0) / passo)), n = (nx + 1) * (ny + 1);
    const pos = new Float32Array(n * 2), uv = new Float32Array(n * 2), P = new Float32Array(n * 8), idx = [];
    const perna = r.pernas[c.k];
    for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k <= nx; k++, i++) {
      const u = mistura(a0, a1, k / nx), v = mistura(b0, b1, j / ny), x = (u - r.meio) * r.lado, y = r.chao - v;
      pos[i * 2] = x; pos[i * 2 + 1] = y; uv[i * 2] = mistura(c.uv[0], c.uv[2], k / nx); uv[i * 2 + 1] = mistura(c.uv[1], c.uv[3], j / ny);
      pesos(P, i * 8, x, y, c.k, perna, r, m);
      if (j < ny && k < nx) { const q = i, w = nx + 1; idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
    }
    // no corpo, as fileiras de baixo são desenhadas primeiro: quando a cabeça abaixa para comer, ela passa na frente do peito
    if (c.k === 'CO') { const l = nx * 6, o = []; for (let j = ny - 1; j >= 0; j--) for (let k = 0; k < l; k++) o.push(idx[j * l + k]); idx.length = 0; for (const v of o) idx.push(v); }
    return {k: c.k, n, caixa: c.caixa, uvc: c.uv, pos, uv, P, idx: new Uint16Array(idx), sai: new Float32Array(n * 4)};
  }
  // pesos por vértice: 0 perna · 1 cabeça · 2 orelha A · 3 orelha B · 4 cauda · 5 rosto (paralaxe) · 6 coxa de cá · 7 ombro de cá
  function pesos(P, o, x, y, k, perna, r, m) {
    if (perna) { const topo = r.chao - perna.y0, pe = m.patas[k][1]; P[o] = limita((topo - y) / (topo - pe), 0, 1.25); }
    if (k === 'CA') { const b = m.cauda.base; P[o + 4] = limita(Math.hypot(x - b[0], y - b[1]) / m.cauda.comp, 0, 1.2); return; }
    if (k === 'CO' || k === 'CB') {
      const cima = y > m.cabeca[1], dx = (x - m.cabeca[0]) / (m.rc[0] * (cima ? 1.45 : 1)), dy = (y - m.cabeca[1]) / (m.rc[1] * (cima ? 2.6 : 1)), d = Math.hypot(dx, dy);
      // na nuca a passagem é mais longa: o pescoço estica no lombo todo em vez de rasgar numa faixa
      P[o + 1] = 1 - suave(.86, 1.42 + .85 * suave(.15, .95, (m.cabeca[0] - x) / m.rc[0]) * (cima ? .55 : 1), d); if (k === 'CB') P[o + 1] = 1;
      m.orelhas.forEach((e, i) => { const vx = e.ponta[0] - e.base[0], vy = e.ponta[1] - e.base[1], l2 = vx * vx + vy * vy, t = ((x - e.base[0]) * vx + (y - e.base[1]) * vy) / l2, lado = Math.abs((x - e.base[0]) * vy - (y - e.base[1]) * vx) / l2;
        P[o + 2 + i] = suave(.05, 1, t) * (1 - suave(.75, 1.1, lado)); });
      const fx = (x - m.nariz[0]) / (m.rc[0] * 1.05), fy = (y - mistura(m.nariz[1], m.cabeca[1], .4)) / (m.rc[1] * 1.25); P[o + 5] = Math.max(0, 1 - fx * fx - fy * fy) * P[o + 1];
      if (k === 'CO') for (const [i, q] of [[6, 'NH'], [7, 'NF']]) { const pp = r.pernas[q], topo = r.chao - pp.y0, pe = m.patas[q][1], w = limita((topo - y) / (topo - pe), 0, 1.2), larg = .085;
        P[o + i] = w * (1 - suave(larg * .8, larg * 1.9, Math.abs(x - m.patas[q][0] - (q === 'NH' ? .02 : 0)))); }
    }
  }

  // ---- pose → vértices -----------------------------------------------------------------------------------------
  const poseNova = () => ({x: 0, y: 0, ang: 0, sx: 1, sy: 1, patas: {FH: [0, 0], FF: [0, 0], NH: [0, 0], NF: [0, 0]}, cab: 0, cx: 0, cy: 0, ce: 1, olhar: [0, 0], cauda: 0, onda: 0, fase: 0, orelhas: [0, 0], respira: 0, pisca: 0, feliz: 0, boca: 0, agacha: 0});
  const curva = w => w * w / (w + .16) * 1.16; // quase reta, com começo macio: a perna balança a partir do quadril

  function transforma(b, m, p, w, o, x, y, k, s, si) {
    let X = x, Y = y; const cab = w[o + 1];
    if (cab > 0) {
      for (let i = 0; i < 2; i++) { const e = w[o + 2 + i]; if (e > 0 && p.orelhas[i]) { const q = m.orelhas[i].base, a = p.orelhas[i] * e, c = Math.cos(a), z = Math.sin(a), ux = X - q[0], uy = Y - q[1]; X = q[0] + ux * c - uy * z; Y = q[1] + ux * z + uy * c; } }
      const f = w[o + 5]; X += p.olhar[0] * f; Y += p.olhar[1] * f;
      if (p.boca) { const jx = (x - m.boca[0]) / .075, jy = (y - (m.boca[1] - .035)) / .05, j = Math.max(0, 1 - jx * jx - jy * jy); Y -= p.boca * .02 * j; }
      const a = p.cab * cab, c = Math.cos(a), z = Math.sin(a), g = mistura(1, p.ce, cab), ux = (X - m.pescoco[0]) * g, uy = (Y - m.pescoco[1]) * g;
      X = m.pescoco[0] + ux * c - uy * z + p.cx * cab; Y = m.pescoco[1] + ux * z + uy * c + p.cy * cab;
    }
    const t = w[o + 4];
    if (t > 0) { const q = m.cauda.base, a = p.cauda * t + p.onda * Math.sin(p.fase - t * 2.2) * t, c = Math.cos(a), z = Math.sin(a), ux = X - q[0], uy = Y - q[1]; X = q[0] + ux * c - uy * z; Y = q[1] + ux * z + uy * c; }
    if (p.respira && k === 'CO') { const d = (x - m.ombro[0] * .3) / .22, e = (y - .34) / .2, r = Math.max(0, 1 - d * d - e * e); Y += p.respira * .008 * r; }
    // corpo: gira em torno do centro e sobe/desce
    { const px = 0, py = m.quadril[1], c = b.c, z = b.z, ux = X - px, uy = Y - py; X = px + ux * c - uy * z + p.x; Y = py + ux * z + uy * c + p.y; }
    const wp = w[o];
    if (wp > 0) { const l = curva(wp), d = p.patas[k], sobe = d[1], jo = 4 * limita(wp, 0, 1) * (1 - limita(wp, 0, 1)), tras = k[1] === 'H';
      let ax = x + d[0], ay = y + sobe;
      if (sobe > 0 && wp > .6) { const q = m.patas[k], a = -Math.min(.85, sobe * 8) * suave(.6, 1, wp), c = Math.cos(a), z = Math.sin(a), ux = x - q[0], uy = y - q[1] - .05; ax += ux * c - uy * z - ux; ay += ux * z + uy * c - uy; }
      X = mistura(X, ax, l > 1 ? 1 : l) + jo * (sobe * (tras ? -.35 : .55) + (tras ? -.4 : .22) * Math.max(0, -p.y)); Y = mistura(Y, ay, l > 1 ? 1 : l);
    } else if (k === 'CO') {
      for (const [i, q] of COXAS) { const e = w[o + i]; if (e > 0) { const l = Math.min(.5, curva(e)), d = p.patas[q]; X += (d[0] - p.x) * l * .85; Y += (Math.max(0, d[1]) - p.y) * l * .6; } }
    }
    s[si] = X * p.sx; s[si + 1] = Y * p.sy;
  }
  const COXAS = [[6, 'NH'], [7, 'NF']];
  function posar(pet, p) {
    const m = pet.medidas, b = {c: Math.cos(p.ang), z: Math.sin(p.ang)};
    for (const c of pet.camadas.concat(p.pisca > .01 ? pet.olhos : [], pet.pecas || [])) for (let i = 0; i < c.n; i++) { transforma(b, m, p, c.P, i * 8, c.pos[i * 2], c.pos[i * 2 + 1], c.k === 'OL' || c.k === 'AC' || c.k === 'CB' ? 'CO' : c.k, c.sai, i * 4); c.sai[i * 4 + 2] = c.uv[i * 2]; c.sai[i * 4 + 3] = c.uv[i * 2 + 1]; }
  }
  // posição de um ponto preso à cabeça/corpo depois da pose (âncora de acessório): devolve [x, y, ângulo, escala]
  const _w = new Float32Array(8), _s = new Float32Array(8);
  function ancora(pet, p, x, y, naCabeca) {
    const m = pet.medidas, b = {c: Math.cos(p.ang), z: Math.sin(p.ang)}; _w.fill(0); if (naCabeca) _w[1] = 1;
    transforma(b, m, p, _w, 0, x, y, 'AN', _s, 0); transforma(b, m, p, _w, 0, x + .05, y, 'AN', _s, 4);
    const dx = _s[4] - _s[0], dy = _s[5] - _s[1]; return [_s[0], _s[1], Math.atan2(dy, dx), Math.hypot(dx, dy) / .05];
  }

  // toque: que ponto da ilustração parada aparece em (x, y) na pose de agora? null onde não há pelo
  function toca(pet, x, y) {
    const r = pet.r, al = pet.moldes.alfa;
    for (let k = pet.camadas.length - 1; k >= 0; k--) {
      const c = pet.camadas[k], s = c.sai, q = c.idx, mo = pet.moldes[c.k];
      for (let i = 0; i < q.length; i += 3) {
        const a = q[i], b = q[i + 1], d = q[i + 2], x0 = s[a * 4], y0 = s[a * 4 + 1], x1 = s[b * 4] - x0, y1 = s[b * 4 + 1] - y0, x2 = s[d * 4] - x0, y2 = s[d * 4 + 1] - y0, D = x1 * y2 - x2 * y1, u = ((x - x0) * y2 - x2 * (y - y0)) / D, v = (x1 * (y - y0) - (x - x0) * y1) / D;
        if (!(u >= 0 && v >= 0 && u + v <= 1)) continue; const w = 1 - u - v, X = c.pos[a * 2] * w + c.pos[b * 2] * u + c.pos[d * 2] * v, Y = c.pos[a * 2 + 1] * w + c.pos[b * 2 + 1] * u + c.pos[d * 2 + 1] * v;
        const o = limita(Math.floor((r.chao - Y) * N), 0, N - 1) * N + limita(Math.floor((r.meio + X * r.lado) * N), 0, N - 1); if (al[o] > .4 && (!mo || mo[o] > .3)) return [X, Y];
      }
    }
    return null;
  }

  return {PATAS, pesos, malha, camada, medidas, naImagem, montar, posar, poseNova, ancora, toca, limita, suave, mistura, tela, borra, poligono, telaMascara, linha, N};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_MOTOR;

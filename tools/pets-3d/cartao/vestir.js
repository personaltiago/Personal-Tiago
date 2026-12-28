// Guarda-roupa: encaixa cada acessório na cabeça, no rosto, na orelha ou no colarinho do bicho e costura camiseta/moletom sobre a própria ilustração.
const AP_PET_ROUPA = (() => {
  'use strict';
  const M = AP_PET_MOTOR, {limita, suave, mistura} = M;
  // onde cada peça prende e o ajuste fino por espécie: [para o lado, para cima, tamanho, giro] em unidades da cabeça (ou do colarinho)
  const PECA = {
    band:   {onde: 'cabeca', orelhas: .12, tinge: true, aj: {kitten: [0, -.02, 1.02, 0], 'kitten/baby': [-.04, -.02, 1.02, 0], wolf: [-.03, .03, .96, 0], 'wolf/adult': [0, -.16, .98, 0], 'wolf/adult/sit': [0, -.08, .98, 0], capybara: [-.04, .09, 1.02, 0], 'capybara/baby': [-.06, .24, 1.0, 0]}},
    cap:    {onde: 'cabeca', orelhas: .06, aj: {kitten: [0, -.06, 1.06, 0], 'kitten/baby': [-.08, -.05, 1.06, .03], wolf: [-.07, .05, 1.0, .03], 'wolf/adult': [.02, .0, .96, 0], capybara: [-.03, .08, 1.0, 0], 'capybara/baby': [-.10, .27, .96, .02], 'capybara/adult': [.03, .25, .82, .11]}},
    beanie: {onde: 'cabeca', orelhas: .06, aj: {kitten: [0, -.08, 1.04, 0], 'kitten/baby': [-.08, -.07, 1.04, .03], wolf: [-.07, .03, .98, .03], 'wolf/adult': [.02, -.02, .92, 0], capybara: [-.04, .0, 1.0, 0], 'capybara/baby': [-.10, .22, .98, .02], 'capybara/adult': [.02, .30, .80, .10]}},
    crown:  {onde: 'cabeca', orelhas: .06, aj: {kitten: [0, -.04, 1.05, -.05], 'kitten/baby': [-.10, -.03, 1.05, .05], wolf: [-.09, .07, 1.0, .05], 'wolf/adult': [.02, .02, 1.0, 0], capybara: [-.02, .0, 1.0, -.05], 'capybara/baby': [-.08, .14, .98, 0], 'capybara/adult': [.02, .24, .84, .10]}},
    bow:    {onde: 'orelha', aj: {capybara: [.04, .46, .92, -.1], 'capybara/adult': [.14, .27, .72, .06], 'capybara/adult/sit': [.09, .46, .72, .06], 'capybara/adult/rest': [.10, .52, .72, 0], 'capybara/adult/play': [.21, .80, .72, -.15], 'capybara/teen/play': [.01, .66, .92, -.1], 'capybara/baby/play': [.01, .66, .92, -.1], 'wolf/teen/afago': [-.10, .26, .94, 0], 'wolf/baby/afago': [-.10, .28, .94, 0], 'kitten/adult/afago': [-.08, .30, .94, 0], 'kitten/teen/afago': [-.08, .30, .94, 0], 'kitten/baby/afago': [-.08, .30, .94, 0]}},
    shades: {onde: 'olhos', aro: .90, aj: {kitten: [0, 0, 1.02, 0], 'kitten/baby': [0, 0, 1.10, 0], 'wolf/baby': [0, .02, 1.10, 0], 'wolf/teen': [0, .02, 1.04, 0]}},
    straw:  {onde: 'cabeca', orelhas: .06, aj: {kitten: [0, -.06, 1.0, 0], 'kitten/baby': [-.08, -.05, 1.0, .03], wolf: [-.07, .05, .96, .03], 'wolf/adult': [.02, .0, .92, 0], capybara: [-.03, .08, .96, 0], 'capybara/baby': [-.10, .27, .92, .02], 'capybara/adult': [.0, .24, .86, .10]}},
    glasses:{onde: 'olhos', aro: .825, aj: {kitten: [0, 0, 1.02, 0], 'kitten/baby': [0, 0, 1.06, 0], 'wolf/baby': [0, .02, 1.06, 0], 'wolf/teen': [0, .02, 1.02, 0]}},
    scarf:  {onde: 'colar', linha: .20, ponta: .46, aj: {kitten: [0, .02, 1.14, 0], wolf: [0, .02, 1.12, 0], capybara: [0, .02, 1.12, 0], 'capybara/adult': [-.04, .02, 1.10, 0]}},
    bandana:{onde: 'colar', linha: .12, ponta: .40, aj: {}},
    bowtie: {onde: 'colar', linha: .17, ponta: .38, aj: {kitten: [0, 0, 1.10, 0], wolf: [0, 0, 1.10, 0], capybara: [0, 0, 1.06, 0]}},
    medal:  {onde: 'colar', linha: .14, ponta: .28, aj: {'capybara/baby': [0, .06, .80, 0]}}
  };
  // centro das lentes no render dos óculos do lobo e do gato, em unidades da cabeça: esquerda, direita, altura
  const LENTE = [-.50, .50, .068];
  // os óculos da capivara são um desenho por ilustração (arte/oculos_capivara.py), sem sombra, em 0..1 da ilustração original. Sombra deles no pelo: uma aberta e outra justa, embaixo da armação: [borrão, para o lado, para baixo, força]
  const SOMBRA = [[.0080, .0008, .0090, .32], [.0024, .0004, .0032, .58]], MARROM = [42, 20, 8];
  const PANO = {f: [[-.99, .385], [-.50, .608], [0, .638], [.49, .608], [.99, .389]], c: [[-.898, .381], [-.464, .509], [-.018, .55], [.417, .556], [.863, .429]], p: [[-.804, .353], [-.393, .486], [.018, .556], [.428, .615], [.851, .535]]}; // o meio do pano da faixa, da ponta esquerda à direita
  // onde a faixa sai de baixo da orelha de cá e onde some na testa do lado de lá: nas outras poses vem no esqueleto. Na capivara adulta a testa é baixa: medida na ilustração original (as outras pelagens seguem o rosto),
  // a faixa sobe em arco (quinto número, em unidades da cabeça) e é mais estreita, para haver pelo entre ela e os óculos
  const FAIXA = {adult: [.603, .131, .834, .117, .08], 'adult/sit': [.541, .172, .826, .134, .09], 'adult/rest': [.553, .298, .850, .206, .08], 'adult/play': [.558, .244, .800, .128, .08]}, FINA = .80;
  const vista = (chave, id) => { const [esp, fase, , pose] = chave.split('/'); return esp !== 'capybara' ? 'f' : id && PECA[id].onde === 'olhos' ? fase + (pose ? '/' + pose : '') : fase === 'adult' ? 'p' : 'c'; };
  // ponto da ilustração original → da pelagem de agora, no rosto da capivara (rosto: arte/oculos_rosto.py)
  const noRosto = ([x, y, c, s], u, v) => [x + u * c - v * s, y + u * s + v * c];
  // contorno em unidades da peça → do pet
  const noPet = (q, L) => { const c = Math.cos(q.a), z = Math.sin(q.a); return L.map(([a, b]) => [q.x + q.s * (a * c - b * z), q.y + q.s * (a * z + b * c)]); };
  // onde a faixa medida aperta a testa: do meio do pano para cima. Os óculos do lobo e do gato não aparecem ali
  // CANTO: a ponta de cá do pano é chanfrada; o canto da lente que passa por fora dela fica inteiro
  const CANTO = .24;
  function testa(pet, chave) { if (!pet.r.faixa) return null; const L = PANO.f, de = L[0][0] + CANTO; return noPet(base(pet, chave, PECA.band), [[de, mistura(L[0][1], L[1][1], CANTO / (L[1][0] - L[0][0]))], ...L.slice(1), [L[L.length - 1][0], 2], [de, 2]]); }
  // de focinho para cima, a lente de lá fica atrás do focinho
  const focinho = pet => { const f = pet.r.focinho, L = []; if (f) for (let i = 0; i < f.length; i += 2) L.push([(f[i] - pet.r.meio) * pet.r.lado, pet.r.chao - f[i + 1]]); return f && L; };
  // e a haste de lá some atrás do rosto: a peça acaba no aro da lente
  const haste = (pet, peca, q) => pet.r.focinho && noPet(q, [[peca.aro, -2], [3, -2], [3, 2], [peca.aro, 2]]);
  // o focinho da capivara, que passa na frente da lente de lá: a linha de cima dele, medida em cada pelagem, e tudo o que está embaixo dela
  function tapa(r, f) { const L = [], S = []; for (let i = 0; i < f.length; i += 2) L.push([f[i], f[i + 1]]); const n = L.length, de = i => i < 0 ? [2 * L[0][0] - L[1][0], 2 * L[0][1] - L[1][1]] : i >= n ? [2 * L[n - 1][0] - L[n - 2][0], 2 * L[n - 1][1] - L[n - 2][1]] : L[i];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k <= 7 + (i === n - 2); k++) { const t = k / 8, [a, b, c, d] = [de(i - 1), L[i], L[i + 1], de(i + 2)]; S.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    return [...S, [L[n - 1][0], L[n - 1][1] + .10], [L[0][0], L[0][1] + .10]].map(([u, v]) => doRosto(r, u, v)); }
  // na mesma cabeça erguida, a aba do chapéu termina na orelha de lá
  const alem = pet => { if (!pet.r.focinho) return null; const x = Math.max(...pet.medidas.orelhas.map(o => o.base[0])) + .015; return [[x, -2], [3, -2], [3, 2], [x, 2]]; };
  // base do encaixe no espaço do pet: {x, y, s, a}
  function base(pet, chave, peca, rosto) {
    const r = pet.r, m = pet.medidas, [esp, fase, , pose] = chave.split('/'), aj = pose && peca.aj[esp + '/' + fase + '/' + pose] || peca.aj[esp + '/' + fase] || peca.aj[esp] || [0, 0, 1, 0], P = (u, v) => [(u - r.meio) * r.lado, r.chao - v];
    let x, y, s, a;
    const A = peca.tinge && rosto && FAIXA[vista(chave, 'shades')], f = A ? [...noRosto(rosto, A[0], A[1]), ...noRosto(rosto, A[2], A[3])] : peca.tinge && r.faixa;
    if (f) { const [p, q] = [P(f[0], f[1]), P(f[2], f[3])], [[i, j], , , , [m, n]] = PANO[vista(chave, 'band')]; s = Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.hypot(m - i, n - j); a = Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.atan2(n - j, m - i); return {x: p[0] - s * (i * Math.cos(a) - j * Math.sin(a)), y: p[1] - s * (i * Math.sin(a) + j * Math.cos(a)), s, a}; }
    if (peca.onde === 'colar') { [x, y] = P(r.g3[0], r.g3[1]); s = r.g3[2]; a = r.g3[3]; }
    else { [x, y] = P(r.h3[0], r.h3[1]); s = r.h3[2]; a = r.h3[3]; }
    if (peca.onde === 'orelha') { const o = m.orelhas.slice().sort((p, q) => p.base[0] - q.base[0])[0]; x = mistura(o.base[0], o.ponta[0], .02) + s * .10; y = mistura(o.base[1], o.ponta[1], .02) + s * .02; a += .22; s *= .62; }
    if (peca.onde === 'olhos') { const o = m.olhos.map(e => e.c).sort((p, q) => p[0] - q[0]), [p, q] = r.lentes ? [P(r.lentes[0], r.lentes[1]), P(r.lentes[2], r.lentes[3])] : o, d = Math.hypot(q[0] - p[0], q[1] - p[1]); x = (p[0] + q[0]) / 2; y = (p[1] + q[1]) / 2; a = Math.atan2(q[1] - p[1], q[0] - p[0]); s = d; }
    // colarinho: a peça desce até a linha em que a cabeça passa por cima do peito, para o queixo nunca cobrir o laço ou a medalha
    if (peca.onde === 'colar') { const g = r.v.peito || r.v.gola, q = []; for (let i = 0; i < g.length; i += 2) q.push([g[i], g[i + 1]]); q.sort((p, k) => p[0] - k[0]); y = r.chao - M.linha(q.flat(), r.g3[0]) - peca.linha * s; }
    s *= aj[2]; a += aj[3]; const c = Math.cos(a), z = Math.sin(a), leva = (dx, dy) => { x += s * (dx * c - dy * z); y += s * (dx * z + dy * c); };
    if (peca.onde === 'olhos') { s /= LENTE[1] - LENTE[0]; leva(-(LENTE[0] + LENTE[1]) / 2, -LENTE[2]); }
    leva(aj[0], aj[1]); return {x, y, s, a};
  }
  // peça: malha 8x8 presa à cabeça (rígida) ou ao peito (acompanha o pelo). fig: {img, b:[x0,y0,x1,y1] em unidades da cabeça}
  // nos óculos da capivara, b vem em 0..1 da ilustração `rosto` diz para onde vai cada ponto dela na pelagem de agora (arte/oculos_rosto.py): [x, y, c, s, [contorno do focinho]], e h é até onde vai a haste, que nunca passa do contorno do pelo
  const noPeito_ = p => p.onde === 'colar', doRosto = (r, u, v) => [u - (r.lado > 0 ? r.meio : 1 - r.meio), r.chao - v];
  function encaixa(pet, chave, id, fig, fonte, comFaixa, faixa) {
    const peca = PECA[id], f = peca.onde === 'olhos' && fig.rosto, o = f && doRosto(pet.r, f[0], f[1]), q = f ? {x: o[0], y: o[1], s: Math.hypot(f[2], f[3]), a: Math.atan2(-f[3], f[2])} : base(pet, chave, peca, fig.rosto); if (f) { const [x0, y0, x1, y1] = fig.b; fig = {...fig, b: [x0, -y1, x1, -y0]}; }
    const [a0, b0, a1, b1] = fig.b, arco = peca.tinge && fig.rosto && FAIXA[vista(chave, 'shades')], n = noPeito_(peca) ? 12 : arco ? 16 : 8, tot = (n + 1) * (n + 1), pos = new Float32Array(tot * 2), uv = new Float32Array(tot * 2), P = new Float32Array(tot * 8), idx = [], c = Math.cos(q.a), z = Math.sin(q.a), noPeito = peca.onde === 'colar';
    const r = pet.r, gola = []; if (noPeito) { const g = r.v.peito || r.v.gola; for (let i = 0; i < g.length; i += 2) gola.push([g[i], g[i + 1]]); gola.sort((p, k) => p[0] - k[0]); }
    const plana = gola.flat(), lim = vista(chave) === 'p' ? [.70, .82] : [.96, .96], puxa = a => { if (!noPeito) return 0; const m = a < 0 ? lim[0] : lim[1], e = Math.min(1.1, Math.abs(a) / m), A = Math.sign(a) * m, x = q.x + q.s * A, y = r.chao - M.linha(plana, r.meio + x * r.lado), alto = ((y - q.y) * c - (x - q.x) * z) / q.s; return limita(alto + .10 - peca.ponta, 0, .7) * Math.pow(suave(.12, 1, e), 1.2); }; // pontas da coleira sobem até a linha da gola e somem sob o queixo
    const meio = PANO.p.flat(), curva = (a, b) => { const m = M.linha(meio, a), t = (a - (meio[0] + meio[8]) / 2) / (meio[8] - meio[0]) * 2; return m + (b - m) * FINA + arco[4] * (1 - Math.min(t * t, 1.4)); };
    for (let j = 0, i = 0; j <= n; j++) for (let k = 0; k <= n; k++, i++) {
      const a = mistura(a0, a1, k / n), b_ = mistura(b1, b0, j / n), b = arco ? curva(a, b_) : b_ + puxa(a); pos[i * 2] = q.x + q.s * (a * c - b * z); pos[i * 2 + 1] = q.y + q.s * (a * z + b * c); uv[i * 2] = k / n; uv[i * 2 + 1] = j / n;
      if (noPeito) M.pesos(P, i * 8, pos[i * 2], pos[i * 2 + 1], 'CO', null, pet.r, pet.medidas); else { P[i * 8 + 1] = 1; P[i * 8 + 5] = peca.onde === 'olhos' ? .92 : .25; }
      if (j < n && k < n) { const w = n + 1; idx.push(i, i + 1, i + w, i + 1, i + w + 1, i + w); }
    }
    return {k: 'AC', n: tot, pos, uv, P, idx: new Uint16Array(idx), sai: new Float32Array(tot * 4), img: apara(pet, chave, peca, q, fig, fonte, f ? [tapa(pet.r, f[4])] : peca.onde === 'olhos' ? [comFaixa && testa(pet, chave), focinho(pet), haste(pet, peca, q)] : peca.onde === 'cabeca' && !peca.tinge && [alem(pet)], faixa), tinge: !!peca.tinge, peito: noPeito, id};
  }
  // média corrida de r pontos para cada lado, numa direção
  const media = (de, para, r, tam, passo, linhas, salto) => { for (let l = 0; l < linhas; l++) { let s = 0, q = 0; const em = i => de[l * salto + i * passo]; for (let i = 0; i <= r && i < tam; i++) { s += em(i); q++; } for (let i = 0; i < tam; i++) { para[l * salto + i * passo] = s / q; if (i + r + 1 < tam) { s += em(i + r + 1); q++; } if (i - r >= 0) { s -= em(i - r); q--; } } } };
  // sombra dos óculos da capivara, só onde há pelo (P). u: pontos da figura por largura da ilustração
  function sombreia(D, P, w, h, u, forca) {
    const n = w * h, luz = new Float32Array(n).fill(1), T = new Float32Array(n), B = new Float32Array(n);
    for (const [s, dx, dy, f] of SOMBRA) {
      for (let i = 0; i < n; i++) T[i] = D[i * 4 + 3] / 255; const r = Math.round(Math.sqrt(6 * s * u * s * u + 1) / 2 - .5), x_ = Math.round(dx * u), y_ = Math.round(dy * u); for (let k = 0; k < 2; k++) { media(T, B, r, w, 1, h, w); media(B, T, r, h, w, w, 1); } // duas médias seguidas por direção dão o borrão s
      for (let y = y_, i = y * w; y < h; y++) for (let x = 0; x < w; x++, i++) if (x >= x_) luz[i] *= 1 - f * forca * T[i - y_ * w - x_];
    }
    for (let i = 0; i < n; i++) { const a = D[i * 4 + 3] / 255, s = (1 - luz[i]) * suave(.55, .95, P[i * 4 + 3] / 255) * (1 - a), t = a + s; if (s) { for (let k = 0; k < 3; k++) D[i * 4 + k] = (D[i * 4 + k] * a + MARROM[k] * s) / t; D[i * 4 + 3] = t * 255; } }
  }
  const recorta = (g, X, some) => { g.globalCompositeOperation = 'destination-out'; for (const L of some || []) if (L) { g.beginPath(); L.map(X).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); } return g.canvas; };
  // recorta a peça para o bicho: orelha na frente, sombra só onde existe pelo e pontas da coleira escondidas nos tufos
  function apara(pet, chave, peca, q, fig, fonte, some, faixa) {
    const [a0, b0, a1, b1] = fig.b, w = fig.img.naturalWidth || fig.img.width, h = fig.img.naturalHeight || fig.img.height, t = M.tela(w, h), g = t.getContext('2d', {willReadFrequently: true}), c = Math.cos(q.a), z = Math.sin(q.a); g.drawImage(fig.img, 0, 0, w, h);
    const X = p => { const dx = (p[0] - q.x) / q.s, dy = (p[1] - q.y) / q.s, a = dx * c + dy * z, b = -dx * z + dy * c; return [(a - a0) / (a1 - a0) * w, (b1 - b) / (b1 - b0) * h]; };
    let pelo = null; if (fonte) {
      const r = pet.r, O = X([(0 - r.meio) * r.lado, r.chao]), U = X([(1 - r.meio) * r.lado, r.chao]), V = X([(0 - r.meio) * r.lado, r.chao - 1]), s = M.tela(w, h), k = s.getContext('2d', {willReadFrequently: true}); k.setTransform(U[0] - O[0], U[1] - O[1], V[0] - O[0], V[1] - O[1], O[0], O[1]); k.drawImage(fonte, 0, 0, 1, 1); pelo = s;
      const S = k.getImageData(0, 0, w, h).data, I = g.getImageData(0, 0, w, h), D = I.data; if (fig.rosto && peca.onde === 'olhos') { k.clearRect(0, 0, 1, 1); if (faixa) k.drawImage(faixa, 0, 1 - faixa.height / faixa.width, 1, faixa.height / faixa.width); const fim = (fig.h - a0) / (a1 - a0) * w, F = k.getImageData(0, 0, w, h).data; for (let i = 3, y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (x < fim) D[i] *= S[i] / 255 * (1 - F[i] / 255); sombreia(D, S, w, h, w / (a1 - a0), peca === PECA.glasses ? .9 : 1); g.putImageData(I, 0, 0); return recorta(g, X, some); }
      const ponta = x => peca.onde === 'colar' && Math.abs(x / w * (a1 - a0) + a0) > .5; // tira da coleira não passa do contorno do pelo
      // solta: nas outras poses, a haste do lobo e do gato acaba no contorno do pelo, sem ponta no ar
      // de perfil, nas outras poses, o peito passa da peça e mostra o que o contorno do pescoço esconde em pé: a sombra da fita de lá, que acaba de repente, e a alça da gravata, que sai de trás do laço
      const pose = chave.split('/').length > 3, novo = pose && vista(chave) === 'p', A = x => x / w * (a1 - a0) + a0, B = y => b1 - y / h * (b1 - b0), solta = pose && peca.onde === 'olhos' ? x => Math.abs(A(x)) > peca.aro : () => false, alca = novo && peca === PECA.bowtie ? (x, y) => Math.max(suave(.195, .225, B(y)) * suave(.74, .78, A(x)), suave(.860, .874, A(x)) * suave(.04, .10, B(y))) : null;
      // a figura dos óculos, do cachecol e do chapéu de palha corta a sombra na borda, e no pelo branco o corte vira um risco reto: nas outras poses a sombra se desfaz entre a peça e a borda
      const maior = y => { let m = 0; for (let x = 0; x < w; x++) m = Math.max(m, D[(y * w + x) * 4 + 3]); return m; }, folga = (y, passo) => { if (!pose || maior(y) <= 8) return 0; let k = 1; while (k < h && maior(y + k * passo) < 235) k++; return Math.min(k, .16 * w / (a1 - a0)); }, cima = folga(0, 1), baixo = folga(h - 1, -1), resta = []; // quanto da sombra fica em cada ponto
      if (novo && peca === PECA.medal) resta.push((x, y) => 1 - suave(.40, .48, A(x)) * suave(-.50, -.36, B(y)));
      if (cima) resta.push((x, y) => suave(0, cima, y)); if (baixo) resta.push((x, y) => suave(0, baixo, h - 1 - y));
      if (pose && peca.onde === 'olhos') resta.push(x => 1 - suave(.84, .99, Math.abs(A(x)))); // a sombra das hastes acaba num corte em pé
      if (r.focinho && peca.onde === 'olhos') resta.push((x, y) => 1 - suave(-.60, -.26, A(x)) * suave(.26, .36, -B(y))); // de focinho para cima, a sombra de baixo da lente de cá se desfaz antes do canto da boca
      if (pose && peca.onde === 'cabeca' && !peca.tinge) for (let x = 0; x < w; x++) for (let y = h - 1; y >= 0; y--) { const i = (y * w + x) * 4, claro = Math.max(D[i], D[i + 1], D[i + 2]); if (D[i + 3] > 200 && claro > 84) break; D[i + 3] *= 1 - .42 * suave(84, 56, claro); } // debaixo da aba, a sombra escurece o pelo sem virar uma mancha preta nas pelagens claras
      for (let i = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (D[i + 3]) { if (alca) D[i + 3] *= 1 - alca(x, y); if (resta.length && D[i + 3] < 235 && Math.max(D[i], D[i + 1], D[i + 2]) < 60) for (const f of resta) D[i + 3] *= f(x, y); const fora = 1 - S[i + 3] / 255; if (fora > .02) { const claro = Math.max(D[i], D[i + 1], D[i + 2]); if (ponta(x) || solta(x)) D[i + 3] *= 1 - fora; else if (D[i + 3] < 235 && claro < 60) D[i + 3] *= 1 - fora * limita((60 - claro) / 30, 0, 1); } }
      g.putImageData(I, 0, 0);
    }
    recorta(g, X, some);
    // nas outras poses, a orelha só esconde o chapéu onde existe orelha: o contorno dela é aproximado, e por fora dele aparecia uma fresta do fundo
    const nova = pelo && !peca.tinge && chave.split('/').length > 3, m = nova && peca.orelhas ? M.tela(w, h) : null, e = m ? m.getContext('2d') : g;
    if (peca.orelhas) for (const o of contornoOrelhas(pet, chave, peca.tinge && pet.r.focinho ? .34 : peca.orelhas)) { const pts = o.map(X), f = w * (chave.startsWith('capybara') ? .005 : .010); for (let k = 5; k >= 0; k--) { e.beginPath(); pts.forEach((p, i) => i ? e.lineTo(...p) : e.moveTo(...p)); e.closePath(); e.lineJoin = 'round'; e.globalAlpha = k ? .30 : 1; e.lineWidth = k * f; if (k) e.stroke(); else e.fill(); } }
    if (m) { e.globalAlpha = 1; e.globalCompositeOperation = 'destination-in'; e.drawImage(pelo, 0, 0); g.globalAlpha = 1; g.drawImage(m, 0, 0); arremata(g, w, h, pelo, w / (a1 - a0)); }
    return t;
  }
  // chapéu cortado pela orelha: sai a ponta da aba (ou a pérola da coroa) que sobrou solta do outro lado, e a sombra na testa se desfaz antes do corte em vez de acabar em linha reta. u: pontos da figura por unidade da cabeça
  function arremata(g, w, h, pelo, u) {
    const I = g.getImageData(0, 0, w, h), D = I.data, P = pelo.getContext('2d').getImageData(0, 0, w, h).data, n = w * h, cheio = (x, y) => x >= 0 && y >= 0 && x < w && y < h, perto = (i, r, f) => { const x = i % w, y = (i - x) / w; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (cheio(x + a, y + b) && f(i + b * w + a)) return true; return false; };
    for (const minimo of [160, 40, 8]) { // primeiro o que só se liga por uma ponte rala; por último, a sobra quase transparente. Ilha só de sombra não é pedaço da peça
      const de = new Uint16Array(n), area = [0], pano = [0]; for (let i = 0; i < n; i++) if (D[i * 4 + 3] > minimo && !de[i]) { const c = area.length, f = [i]; let a = 0, l = 0; de[i] = c; while (f.length) { const j = f.pop(), x = j % w, y = (j - x) / w; a++; if (Math.max(D[j * 4], D[j * 4 + 1], D[j * 4 + 2]) >= 60) l++; for (const [p, q] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { const k = q * w + p; if (cheio(p, q) && !de[k] && D[k * 4 + 3] > minimo) { de[k] = c; f.push(k); } } } area.push(a); pano.push(l); }
      const peca = area.indexOf(Math.max(...area)), solto = i => de[i] && de[i] !== peca && pano[de[i]]; for (let i = 0; i < n; i++) if (D[i * 4 + 3] && de[i] !== peca && perto(i, 2, solto)) D[i * 4 + 3] = 0;
    }
    // o fio ralo que sobra ao longo da orelha: nenhuma figura inteira tem ponto claro e ralo a mais de 3 pontos da parte firme
    const fio = []; for (let i = 0; i < n; i++) if (D[i * 4 + 3] && D[i * 4 + 3] <= 160 && Math.max(D[i * 4], D[i * 4 + 1], D[i * 4 + 2]) >= 60 && !perto(i, 3, j => D[j * 4 + 3] > 160)) fio.push(i); for (const i of fio) D[i * 4 + 3] = 0;
    // fora do pelo a sombra já não existe: ali não há corte a disfarçar
    const r = Math.round(u * .09), T = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0; i < n; i++) T[i] = D[i * 4 + 3] > 8 || P[i * 4 + 3] < 128 ? 1 : 0; media(T, B, r, w, 1, h, w); media(B, T, r, h, w, w, 1);
    const firme = i => D[i * 4 + 3] >= 235, sai = []; for (let i = 0; i < n; i++) if (T[i] < .92 && D[i * 4 + 3] && D[i * 4 + 3] < 235 && Math.max(D[i * 4], D[i * 4 + 1], D[i * 4 + 2]) < 60 && !perto(i, 1, firme)) sai.push(i); for (const i of sai) D[i * 4 + 3] *= suave(.5, .92, T[i]);
    g.putImageData(I, 0, 0);
  }
  // contorno aproximado das orelhas que passam na frente, a partir da ponta e da base (na capivara, só a de cá)
  function contornoOrelhas(pet, chave, desde = .06) {
    const [esp, fase] = chave.split('/'), L = esp === 'wolf' ? (fase === 'adult' ? .31 : .40) : esp === 'kitten' ? .45 : .52, redonda = esp === 'capybara', l0 = pet.medidas.orelhas.slice().sort((p, q) => p.base[0] - q.base[0]);
    return (esp === 'capybara' ? l0.slice(0, 1) : l0).map(o => { const [tx, ty] = o.ponta, [bx, by] = o.base, dx = tx - bx, dy = ty - by, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, pt = (t, s) => [bx + dx * t + nx * s * l, by + dy * t + ny * s * l], p = redonda ? [pt(desde, -L * .8), pt(.30, -L * 1.02), pt(.62, -L * .98), pt(.90, -L * .60), pt(1.03, 0), pt(.90, L * .60), pt(.62, L * .98), pt(.30, L * 1.02), pt(desde, L * .8)] : [pt(desde, -L), pt(.35, -L * .92), pt(.72, -L * .55), pt(1.02, 0), pt(.72, L * .55), pt(.35, L * .92), pt(desde, L)]; return p; });
  }
  return {PECA, vista, encaixa, contornoOrelhas};
})();

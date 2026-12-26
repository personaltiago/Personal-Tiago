// Comidas em 3D: tigela, cesta e o que vai dentro, modeladas aqui mesmo. A boca da tigela tem raio 1; quem desenha (corpo.js) usa a mesma luz do pet.
const AP_PET_COMIDA = (() => {
  'use strict';
  const T = typeof AP_PET_TRAJE === 'object' ? AP_PET_TRAJE : require('./traje.js'), {malha, grade, tubo, esfera, hex, som, sub, pt, nrm, cruz, mix, suave, lim, pot, sorteio} = T, {sin, cos, sqrt, abs, min, max, PI, floor, round} = Math, TAU = PI * 2;
  // desenhos próprios da comida, lidos por FS_PECA
  const LISO = 0, FIO = 10, ESMALTE = 13, ASSADO = 14, ESCAMA = 15, GRAO = 16, XADREZ = 17, MACA = 18, POLPA = 19, VIME = 20, FOLHA = 21, CASCA = 22, MORANGO = 23, BANANA = 24;
  // enche/anima: o mesmo valor do jogo anterior. boca: altura do bocado com o prato cheio e no fim, na medida da tigela
  const COMIDAS = {
    racao: {enche: 30, anima: 4, cor: [.60, .37, .20], boca: [.56, .36]},
    fruit: {enche: 34, anima: 10, cor: [.86, .22, .18], cesta: true, boca: [.80, .56]},
    melon: {enche: 36, anima: 12, cor: [.90, .28, .30], favorita: 'capybara', boca: [.95, .50]},
    bowl: {enche: 52, anima: 12, cor: [.90, .74, .48], boca: [.57, .37]},
    fish: {enche: 56, anima: 14, cor: [.62, .74, .80], favorita: 'kitten', boca: [.76, .62]},
    meat: {enche: 62, anima: 14, cor: [.55, .27, .15], favorita: 'wolf', boca: [.84, .70]}
  };
  const RAIO = .80, MORDIDAS = 4;

  const rot = (x, y, z) => { const [a, b, c, d, e, f] = [cos(x), sin(x), cos(y), sin(y), cos(z), sin(z)]; return v => { let p = [v[0] * e - v[1] * f, v[0] * f + v[1] * e, v[2]]; p = [p[0], p[1] * a - p[2] * b, p[1] * b + p[2] * a]; return [p[0] * c + p[2] * d, p[1], -p[0] * d + p[2] * c]; }; }; // gira em z, depois x, depois y
  const poe = (M, k0, p, R = v => v, e = 1) => T.leva(M, k0, v => som(p, R(v), e), R);
  // normais para fora de um centro (peças fechadas) ou para um lado
  const paraFora = (M, k0, c) => { for (let i = k0; i < M.k; i++) { const n = [M.n[i * 3], M.n[i * 3 + 1], M.n[i * 3 + 2]], d = [M.p[i * 3] - c[0], M.p[i * 3 + 1] - c[1], M.p[i * 3 + 2] - c[2]]; if (pt(n, d) < 0) for (let j = 0; j < 3; j++) M.n[i * 3 + j] *= -1; } };
  // torno: gira um perfil [[raio, altura], ...] em volta do eixo
  function torno(M, pf, cor, mt = {}, nu = 40, sub_ = 2) { const n = pf.length - 1, L = (v, j) => { const s = lim(v, 0, 1) * n, i = min(n - 1, floor(s)), t = s - i, q = k => pf[lim(k, 0, n)][j]; return .5 * (2 * q(i) + (q(i + 1) - q(i - 1)) * t + (2 * q(i - 1) - 5 * q(i) + 4 * q(i + 1) - q(i + 2)) * t * t + (3 * q(i) - q(i - 1) - 3 * q(i + 1) + q(i + 2)) * t * t * t); }; grade(M, (u, v) => { const a = u * TAU, r = max(0, L(v, 0)); return [r * sin(a), L(v, 1), r * cos(a)]; }, nu, n * sub_, cor, {fecha: true, vira: true, ...mt}); }
  // molde: uma peça pequena copiada muitas vezes
  const molde = faz => { const m = malha(); faz(m); return m; };
  function clona(M, m, p, R, e, cor) {
    const E = typeof e === 'number' ? [e, e, e] : e, k0 = M.k, X = R([1, 0, 0]), Y = R([0, 1, 0]), Z = R([0, 0, 1]), G = (L, x, y, z, a, b, c) => L.push(X[0] * x + Y[0] * y + Z[0] * z + a, X[1] * x + Y[1] * y + Z[1] * z + b, X[2] * x + Y[2] * y + Z[2] * z + c);
    for (let i = 0; i < m.k; i++) { const a = i * 3, b = i * 4, x = m.n[a] / E[0], y = m.n[a + 1] / E[1], z = m.n[a + 2] / E[2], l = Math.hypot(x, y, z) || 1; G(M.p, m.p[a] * E[0], m.p[a + 1] * E[1], m.p[a + 2] * E[2], p[0], p[1], p[2]); G(M.n, x / l, y / l, z / l, 0, 0, 0); G(M.t, m.t[a], m.t[a + 1], m.t[a + 2], 0, 0, 0); if (cor) M.c.push(cor[0], cor[1], cor[2], m.c[b + 3]); else M.c.push(m.c[b], m.c[b + 1], m.c[b + 2], m.c[b + 3]); M.m.push(m.m[b], m.m[b + 1], m.m[b + 2], m.m[b + 3]); M.q.push(m.q[i * 2], m.q[i * 2 + 1]); }
    for (const f of m.f) M.f.push(k0 + f); M.k += m.k;
  }
  // o que é igual em todos os pratos (louça, salada, cesto) é feito uma vez e copiado
  const feitas = {}, mesma = (M, k, faz) => clona(M, feitas[k] || (feitas[k] = molde(faz)), [0, 0, 0], v => v, 1);

  // ---- louça
  const BOCA_Y = .56; // altura da borda
  function tigela(M) {
    const Y = y => y * BOCA_Y / .655;
    torno(M, [[0, 0], [.46, 0], [.525, .012], [.55, .05], [.66, .12], [.84, .28], [.95, .46], [.995, .60], [1.0, .635], [.985, .656], [.965, .660]].map(([r, y]) => [r, Y(y)]), hex('#efe6d6'), {des: ESMALTE, brilho: .62, q: (u, v) => [u, v]}, 56, 2);
    torno(M, [[.965, .660], [.945, .648], [.930, .60], [.88, .46], [.76, .28], [.55, .15], [.28, .115], [0, .11]].map(([r, y]) => [r, Y(y)]), hex('#5f9aa0'), {brilho: .75}, 56, 2);
  }
  function folha(M, p, R, t, cor) { const k0 = M.k; grade(M, (u, v) => { const k = u, w = .42 * t * pot(sin(PI * min(1, k * .92 + .08)), .8), s = (v - .5) * 2; return [s * w, .20 * t * sin(k * 2.6) + .13 * t * s * s + .035 * t * sin(k * 9 + s * 2), k * t * 1.3]; }, 9, 6, (u, v) => [...cor.map(c => c * mix(.80, 1.12, u)), 1], {des: FOLHA, brilho: .18, vira: true, q: (u, v) => [(v - .5) * 2, u]}); poe(M, k0, p, R); }
  function salada(M) { const V = hex('#5c9a3e'), r = sorteio(8); torno(M, [[.90, .44], [.60, .50], [.30, .525], [0, .53]], [...hex('#4c8433'), .8], {des: FOLHA, vira: false}, 30, 2); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r() * .2, d = .62 + r() * .16; folha(M, [d * sin(a), .50 + r() * .02, d * cos(a)], rot(-.10 - r() * .30, a, 0), .25 + r() * .11, V.map(c => c * (.86 + r() * .28))); } }

  // espalha peças num monte, sem encavalar: faz(p) põe uma e devolve o raio dela
  function espalha(n, r, {altura, raio, base}, faz) { const L = []; for (let i = 0; i < n * 26 && L.length < n; i++) { const q = raio * sqrt(r()), a = r() * TAU, p = [q * sin(a), base + altura * (1 - (q / raio) ** 2) + (r() - .5) * .04, q * cos(a)]; if (L.every(l => (l[0] - p[0]) ** 2 + (l[1] - p[1]) ** 2 + (l[2] - p[2]) ** 2 > l[3] ** 2)) L.push([...p, faz(p)]); } }
  // altura e raio do monte dentro da tigela conforme o que sobrou (0 a 1)
  const monte = s => ({base: mix(.20, .43, pot(s, .6)), altura: mix(.06, .25, s), raio: mix(.42, .80, pot(s, .55))});
  const cama = (M, m, cor, des) => torno(M, [[m.raio * 1.09, m.base - .05], [m.raio * .8, m.base + m.altura * .30 - .05], [m.raio * .4, m.base + m.altura * .8 - .05], [0, m.base + m.altura - .05]], cor, {des, vira: false}, 30, 2);

  const RACAO = ['#9a5a2c', '#ae6b35', '#824824', '#bb7a40'].map(hex);
  const F = {
    racao(M, s) {
      const r = sorteio(41), m = monte(s), an = molde(m => grade(m, (u, v) => { const a = u * TAU, b = v * TAU; return [(.080 + .043 * cos(b)) * cos(a), .043 * sin(b), (.080 + .043 * cos(b)) * sin(a)]; }, 14, 7, [1, 1, 1], {des: GRAO, fecha: true, fechaV: true, vira: true})),
        os = molde(m => { grade(m, (u, v) => { const t = u * 2 - 1, b = v * TAU, p = pot(abs(t), 2.6), f = sqrt(max(0, 1 - pot(abs(t), 9))), w = (.040 + .046 * p) * f, x = .104 * t + (abs(cos(b)) > .5 ? .018 * Math.sign(t) * p * f : 0); return [x, .044 * f * sin(b), w * cos(b)]; }, 12, 8, [1, 1, 1], {des: GRAO, fechaV: true}); paraFora(m, 0, [0, 0, 0]); }), al = molde(m => esfera(m, [0, 0, 0], .094, [1, 1, 1], {des: GRAO}, 10, 7, [1.05, .60, .86]));
      if (s <= 0) return; cama(M, m, [...hex('#5f3418'), .55], GRAO); espalha(round(24 + 92 * s), r, m, p => { const k = r(), e = .92 + r() * .22; clona(M, k < .42 ? an : k < .68 ? os : al, p, rot((r() - .5) * 1.5, r() * TAU, (r() - .5) * 1.5), e, RACAO[floor(r() * 4)].map(c => c * (.92 + r() * .16))); return .128 * e; });
    },
    bowl(M, s) { // arroz, frango, cenoura e ervilha
      if (s <= 0) return; const r = sorteio(3), m = monte(s), g = molde(m => esfera(m, [0, 0, 0], 1, [...hex('#f7f0dd'), 1], {des: LISO, brilho: .22}, 5, 4, [.023, .023, .064])); cama(M, m, [...hex('#f3ead2'), .86], LISO);
      for (let i = 0, n = round(240 + 520 * s); i < n; i++) { const q = m.raio * 1.02 * sqrt(r()), a = r() * TAU; clona(M, g, [q * sin(a), m.base + m.altura * (1 - (q / m.raio) ** 2) - .025 + r() * .035, q * cos(a)], rot((r() - .5) * .9, r() * TAU, 0), 1); }
      const cu = molde(m => { grade(m, (u, v) => { const a = u * TAU, b = v * PI, n = 5, x = sin(b) * cos(a), y = cos(b), z = sin(b) * sin(a), l = .064 / Math.pow(abs(x) ** n + abs(y) ** n + abs(z) ** n, 1 / n); return [x * l, y * l * .86, z * l]; }, 14, 9, [1, 1, 1], {brilho: .35, fecha: true}); paraFora(m, 0, [0, 0, 0]); }), er = molde(m => esfera(m, [0, 0, 0], .062, [1, 1, 1], {brilho: .45}, 10, 7)), fr = molde(m => { grade(m, (u, v) => { const a = u * TAU, b = v * PI, l = .118 * (1 + .10 * sin(a * 2 + b * 2) + .045 * sin(a * 4 - b * 3 + 1)); return [l * 1.25 * sin(b) * cos(a), l * .66 * cos(b), l * .88 * sin(b) * sin(a)]; }, 16, 10, [1, 1, 1], {des: ASSADO, brilho: .30, fecha: true}); paraFora(m, 0, [0, 0, 0]); });
      const CE = hex('#ee7a22'), ER = hex('#64a23a'), FR = hex('#dfa15c'); espalha(round(8 + 34 * s), r, {...m, raio: m.raio * .93}, p => { const k = r(), R = rot((r() - .5) * .9, r() * TAU, (r() - .5) * .9), c = x => x.map(v => v * (.93 + r() * .14)); if (k < .40) { clona(M, er, som(p, [0, .035, 0]), R, .94 + r() * .16, c(ER)); return .150; } if (k < .72) { clona(M, cu, som(p, [0, .035, 0]), R, .95 + r() * .15, c(CE)); return .165; } clona(M, fr, som(p, [0, .045, 0]), R, .95 + r() * .25, c(FR)); return .26; });
    },
    melon(M, s) {
      const n = [0, 1, 1, 2, 3][round(s * 4)]; if (!n) return; const POL = [[0, '#f0494c'], [.25, '#ee4549'], [.5, '#e73f47'], [.70, '#e4404a'], [.80, '#ec6a66'], [.855, '#f5b8a2'], [.885, '#f4ead0'], [.93, '#dfeabb'], [.965, '#a9cc74']].map(([r, c]) => [r, hex(c)]), A = 66 * PI / 180, esp = .155, CASCA_ = hex('#3a7a34'), PRETO = hex('#1d1512'), r = sorteio(9);
      const fatia = (p, R, e, come) => { const k0 = M.k, cor = v => { const x = v * 8, i = min(7, floor(x)), a = POL[i][1], b = POL[i + 1][1], t = x - i; return [...a.map((c, j) => mix(c, b[j], t)), 1]; }, rr = v => { const x = v * 8, i = min(7, floor(x)); return mix(POL[i][0], POL[i + 1][0], x - i); }, corte = a => come ? .40 + .05 * sin(a * 17) + .10 * pot(abs(sin(a * 5.2 + .5)), .7) : 0;
        const ponto = (u, v, y) => { const a = -PI / 2 + (u - .5) * A, q = max(rr(v), corte(a)); return [q * cos(a), q * sin(a), y]; };
        for (const l of [-1, 1]) { const k = M.k; grade(M, (u, v) => ponto(u, v, l * (esp - .012 * pot(abs(u * 2 - 1), 14))), 16, 8, (u, v) => cor(v), {des: POLPA, brilho: .38}); for (let i = k; i < M.k; i++) { M.n[i * 3] = 0; M.n[i * 3 + 1] = 0; M.n[i * 3 + 2] = l; } }
        for (const l of [0, 1]) { const k = M.k, a = -PI / 2 + (l - .5) * A, nn = [-sin(a) * (l ? 1 : -1), cos(a) * (l ? 1 : -1), 0]; grade(M, (u, v) => ponto(l, v, mix(-esp, esp, u)), 3, 8, (u, v) => cor(v), {des: POLPA, brilho: .38}); for (let i = k; i < M.k; i++) for (let j = 0; j < 3; j++) M.n[i * 3 + j] = nn[j]; }
        if (come) { const k = M.k; grade(M, (u, v) => { const a = -PI / 2 + (u - .5) * A, q = corte(a) - .03 * sin(v * PI); return [q * cos(a), q * sin(a), mix(-esp, esp, v)]; }, 24, 4, [...POL[2][1], .95], {des: POLPA, brilho: .5}); for (let i = k; i < M.k; i++) { M.n[i * 3] *= Math.sign(M.n[i * 3 + 1]) || 1; M.n[i * 3 + 1] = abs(M.n[i * 3 + 1]); } }
        const c0 = M.k; grade(M, (u, v) => { const a = -PI / 2 + (u - .5) * A, w = v * PI, z = -cos(w), e = pot(z, .55), q = .962 + .050 * pot(sin(w), .55); return [q * cos(a), q * sin(a), e * esp * 1.01]; }, 20, 8, [...CASCA_, 1], {des: CASCA, brilho: .55, q: (u, v) => [u, v]}); for (let i = c0; i < M.k; i++) if (M.n[i * 3] * M.p[i * 3] + M.n[i * 3 + 1] * M.p[i * 3 + 1] < 0) for (let j = 0; j < 3; j++) M.n[i * 3 + j] *= -1;
        for (const l of [-1, 1]) for (const [q, k] of [[.36, 2], [.53, 3], [.69, 4]]) for (let j = 0; j < k; j++) { const a = -PI / 2 + (j - (k - 1) / 2) * A / (k + .35) + (r() - .5) * .08; if (q < corte(a) + .05) continue; const s0 = M.k; esfera(M, [0, 0, 0], .036, [...PRETO, 1], {brilho: .8}, 8, 6, [.62, 1.08, .34]); poe(M, s0, [q * cos(a), q * sin(a), l * (esp + .002)], rot(0, 0, a + PI / 2)); }
        poe(M, k0, p, v => R([v[0], v[1], v[2]]), e); };
      fatia([-.24, 1.20, .22], rot(-.20, .24, .14), .98, round(s * 4) === 1); if (n > 1) fatia([.32, 1.24, -.10], rot(-.14, -.26, -.20), 1.0); if (n > 2) fatia([-.06, 1.24, -.42], rot(-.03, .05, .06), .98);
    },
    fish(M, s) {
      const lv = round(s * 4), AZ = hex('#3f7c9f'), LA = hex('#b4d0da'), BA = hex('#f6f1e6'), NA = hex('#7aa6ba'); mesma(M, 'salada', salada);
      const um = (p, R, e, meio) => { const k0 = M.k, t0 = meio ? .46 : 0, raio = t => t < .10 ? .245 * sqrt(max(0, 1 - (1 - t / .10) ** 2)) * mix(.8, 1, t / .10) : max(.056, mix(.245, .39, suave(.10, .42, t)) * mix(1, .15, suave(.42, 1.0, t))), cz = t => .03 * sin(t * 3);
        grade(M, (u, v) => { const t = mix(t0, 1, u), a = v * TAU, q = raio(t); return [mix(-1, .86, t), q * sin(a) + cz(t), q * .58 * cos(a)]; }, meio ? 16 : 34, 22, (u, v) => { const y = sin(v * TAU), c = y > .15 ? LA.map((c, j) => mix(c, AZ[j], suave(.15, .85, y))) : BA.map((c, j) => mix(c, LA[j], suave(-.55, .15, y))); return [...c, 1]; }, {des: ESCAMA, brilho: .62, fechaV: true, q: (u, v) => [mix(t0, 1, u) * 21, v * 26]});
        const c0 = M.k; if (meio) { grade(M, (u, v) => { const a = u * TAU, q = raio(t0) * v; return [mix(-1, .86, t0) - .04 * (1 - v * v), q * sin(a) + cz(t0), q * .56 * cos(a)]; }, 20, 4, (u, v) => { const c = hex('#eda796'), d = hex('#f6d3c4'); return [...c.map((x, j) => mix(d[j], x, abs(sin(v * 9)))), 1]; }, {des: POLPA, brilho: .4, fecha: true}); for (let i = c0; i < M.k; i++) { M.n[i * 3] = -1; M.n[i * 3 + 1] = M.n[i * 3 + 2] = 0; } }
        paraForaEixo(M, k0, c0); const nad = (faz, nu, nv) => grade(M, faz, nu, nv, (u, v) => [...NA.map(c => c * mix(1.12, .72, v)), 1], {des: FOLHA, brilho: .3, q: (u, v) => [(u - .5) * 2, v * .9]});
        nad((u, v) => { const y = (u - .5) * 2, x = .78 + v * (.42 * pot(abs(y), .7) + .12); return [x, y * mix(.05, .36, pot(v, .8)) + cz(1), .012 * sin(u * 9 + v * 4)]; }, 10, 5); if (!meio) nad((u, v) => { const x = mix(-.30, .40, u), h = .34 - .10 * u; return [x + v * .12, h - .04 + v * .22 * pot(sin(PI * min(1, u * .8 + .2)), .7), .01 * sin(u * 12)]; }, 9, 3);
        if (!meio) for (const l of [-1, 1]) { nad((u, v) => { const y = (u - .5); return [-.36 + v * .28, -.05 + y * mix(.10, .24, v) - v * .05, l * (.205 + .07 * v)]; }, 6, 4); { const k1 = M.k; tubo(M, [[-1.0, -.055, 0], [-.965, -.085, l * .06], [-.88, -.115, l * .105]], .011, [...hex('#3c5a68'), 1], {}, 5); } esfera(M, [-.74, .070, l * .134], .074, [...hex('#e9cf7c'), 1], {brilho: .6}, 12, 8, [1, 1, .42]); esfera(M, [-.744, .070, l * .152], .046, [...hex('#14100e'), 1], {brilho: 1}, 10, 7, [1, 1, .40]); }
        poe(M, k0, p, R, e); };
      const paraForaEixo = (M, a, b) => { for (let i = a; i < b; i++) { const n = [M.n[i * 3 + 1], M.n[i * 3 + 2]], q = [M.p[i * 3 + 1] - .02, M.p[i * 3 + 2]]; if (n[0] * q[0] + n[1] * q[1] < 0) for (let j = 0; j < 3; j++) M.n[i * 3 + j] *= -1; } };
      const A = [[-.02, .74, .20], rot(-.30, .10, -.05)], B = [[.06, .80, -.24], rot(.26, PI + .22, .05)]; if (lv > 1) um(A[0], A[1], .92); else if (lv === 1) um(A[0], A[1], .92, true); if (lv > 3) um(B[0], B[1], .84); else if (lv === 3) um(B[0], B[1], .84, true);
    },
    meat(M, s) {
      mesma(M, 'salada', salada); const OS = [...hex('#f4ead6'), 1], CA = hex('#b8672f'), k0 = M.k, corte = mix(.82, -1.3, s), R = rot(.05, .16, -.10);
      if (s > 0) { grade(M, (u, v) => { const x = mix(-.80, .80, u), a = v * TAU, q = 1 + .10 * sin(x * 3.1 + a) * cos(a * 2 + x * 2) + .04 * sin(a * 3 + x * 7), f = mix(.30, 1, suave(corte - .02, corte + .20 + .10 * sin(a * 3 + 1), x)), r = .46 * pot(sin(PI * min(1, max(0, u * .90 + .05))), .42) * (1 + .05 * sin(u * 9)) * q * f; return [x, r * sin(a) * .94, r * cos(a)]; }, 34, 22, (u, v) => { const x = mix(-.80, .80, u); const m = 1 - suave(corte + .02, corte + .28, x), D = hex('#9c5a3c'); return [...CA.map((c, j) => mix(c, D[j], m)), 1]; }, {des: ASSADO, brilho: .46, fechaV: true}); for (let i = k0; i < M.k; i++) if (M.n[i * 3 + 1] * M.p[i * 3 + 1] + M.n[i * 3 + 2] * M.p[i * 3 + 2] < 0) for (let j = 0; j < 3; j++) M.n[i * 3 + j] *= -1; }
      const o0 = M.k; tubo(M, [[-1.12, 0, 0], [-.6, 0, 0], [0, 0, 0], [.6, 0, 0], [1.12, 0, 0]], .105, OS, {brilho: .3}, 12); for (const x of [-1, 1]) for (const [y, z] of [[.055, .085], [-.045, -.085]]) esfera(M, [x * 1.16, y, z], .135, OS, {brilho: .3}, 12, 8); poe(M, k0, [0, .84, .03], R, .96);
    },
    fruit(M, s) {
      const lv = round(s * 4), V1 = hex('#c79251'), V2 = hex('#a26d38'), Y = BOCA_Y / .635, S = 22, H = 7;
      mesma(M, 'cesto', M => { for (let k = 0; k < H; k++) { const y = (.05 + k * .083) * Y, r0 = mix(.62, .90, pot(k / (H - 1), .8)); tubo(M, Array.from({length: 88}, (_, i) => { const a = i / 88 * TAU, r = r0 + .030 * cos(a * S + k * PI); return [r * sin(a), y, r * cos(a)]; }), .046, [...(k % 2 ? V1 : V2), 1], {des: VIME, anel: true}, 6); }
      for (let i = 0; i < S; i++) { const a = i / S * TAU; tubo(M, [[.58, .01], [.76, .26], [.89, .50], [.92, .60]].map(([r, y]) => [r * sin(a), y * Y, r * cos(a)]), .026, [...V2.map(c => c * .82), 1], {des: VIME}, 5); }
      for (const f of [0, 1]) tubo(M, Array.from({length: 112}, (_, i) => { const a = i / 112 * TAU, w = a * 14 + f * PI, r = .93 + .036 * cos(w); return [r * sin(a), .635 * Y + .036 * sin(w), r * cos(a)]; }), .046, [...(f ? V1 : V2.map(c => c * 1.12)), 1], {des: VIME, anel: true}, 6);
      torno(M, [[0, .04], [.60, .05], [.76, .28], [.88, .55]].map(([r, y]) => [r, y * Y]), [...V2, .7], {des: VIME, vira: false}, 30, 2); });
      const alto = lv > 2 ? .50 : lv > 0 ? .42 : .30, rp = mix(.56, .845, pot(alto / .56, .85)); /* o pano cabe dentro do cesto na altura dele */ torno(M, [[rp, alto - .03], [rp * .86, alto + .03], [.48, alto + .05], [.24, alto + .04], [0, alto + .045]], [1, 1, 1], {des: XADREZ, vira: false}, 40, 3); for (let i = 0, k = M.k - 41 * 13; i < 41 * 13; i++, k++) { const x = M.p[k * 3], z = M.p[k * 3 + 2]; M.p[k * 3 + 1] += .020 * sin(x * 9 + 1) * cos(z * 8); M.q[k * 2] = x; M.q[k * 2 + 1] = z; }
      if (!lv) return; const FO = hex('#569c3c'), CB = [...hex('#5a3a1e'), 1];
      const maca = (p, r, R) => { const k0 = M.k; torno(M, [[0, -.80], [.18, -.86], [.45, -.84], [.72, -.62], [.92, -.22], [1.0, .18], [.95, .54], [.74, .80], [.46, .90], [.22, .84], [.08, .70], [0, .62]], (u, v) => [...hex('#cf2620'), mix(1, .5, suave(.84, .98, v))], {des: MACA, brilho: .80, q: (u, v) => [u, v]}, 30, 2); tubo(M, [[0, .62, 0], [.02, .82, 0], [.06, 1.0, .02], [.13, 1.18, .03]], .045, CB, {}, 6); poe(M, k0, p, R, r); folha(M, som(p, R([.06 * r, .95 * r, 0])), v => R(rot(-.30, 1.9, 0)(v)), .62 * r, FO); };
      const morango = (p, r, R) => { const k0 = M.k; torno(M, [[0, -1.12], [.14, -1.08], [.36, -.86], [.58, -.46], [.76, .02], [.78, .36], [.62, .60], [.34, .68], [0, .66]], [...hex('#d9222b'), 1], {des: MORANGO, brilho: .70, q: (u, v) => [u, v]}, 22, 2); poe(M, k0, p, R, r); for (let i = 0; i < 7; i++) folha(M, som(p, R([0, .62 * r, 0])), v => R(rot(.18, i / 7 * TAU, 0)(v)), .56 * r, FO); };
      const banana = (p, R, e) => { const k0 = M.k, P = Array.from({length: 15}, (_, i) => { const a = (200 + i * 10) * PI / 180; return [cos(a) * .62, sin(a) * .62, 0]; }), rs = [.42, .72, .92, 1.04, 1.1, 1.12, 1.12, 1.12, 1.10, 1.05, .96, .80, .56, .38, .30]; tubo(M, P, u => { const x = u * 14, i = min(13, floor(x)); return .150 * mix(rs[i], rs[i + 1], x - i); }, (u, v) => { const c = hex('#f3c93c'), t = hex('#6a4c22'), k = max(suave(.06, .0, u), suave(.93, 1, u)); return [...c.map((x, j) => mix(x, t[j], k)), 1]; }, {des: BANANA, brilho: .30, q: (u, v) => [u, v]}, 12); tubo(M, [P[14], som(P[14], [.03, .12, 0])], .044, CB, {}, 6); poe(M, k0, p, R, e); };
      const mir = molde(m => esfera(m, [0, 0, 0], .088, (u, v) => [...hex(v < .13 ? '#1d2748' : '#41559a'), v > .13 && v < .2 ? .7 : 1], {brilho: .22}, 12, 8, [1, .93, 1])), y = alto - .50, mirt = L => L.forEach(([a, b, c]) => clona(M, mir, [a, b + y, c], rot(a * 2, b * 9, c * 2), 1));
      banana([.18, 1.02 + y, -.28], rot(-.16, .22, -.10), .90); if (lv > 1) banana([.26, .97 + y, -.12], rot(.12, .10, -.06), .90); if (lv > 3) maca([-.36, .87 + y, -.04], .36, rot(.22, .3, .16));
      morango([-.04, .74 + y, .42], .27, rot(1.85, .10, 0)); if (lv > 1) morango([.44, .75 + y, .26], .26, rot(1.70, .75, 0)); if (lv > 2) morango([-.52, .72 + y, .38], .23, rot(1.8, -.7, 0));
      mirt([[.24, .66, .62], [.60, .66, .50], [.12, .66, .70]]); if (lv > 1) mirt([[-.28, .66, .64], [.72, .70, .06], [.17, .86, .14]]); if (lv > 2) mirt([[-.72, .66, .22], [-.62, .66, .56], [.42, .64, .66]]);
    }
  };

  // sombra entre as peças: um mapa de alturas visto de cima diz quanto de céu cada ponto perde para os vizinhos
  const MEIOS = [[.33, .33], [.5, .5], [.5, 0], [0, .5]];
  function assa(M) {
    const N = 112, L = 1.35, B = 20, W = N + B * 2, E = N / 2 / L, H = new Float32Array(W * W), i = v => lim(floor((v + L) * E), 0, N - 1) + B, sobe = (x, y, z) => { const q = i(z) * W + i(x); if (y > H[q]) H[q] = y; }; // B: moldura vazia, para as amostras não saírem do mapa
    for (let k = 0; k < M.k; k++) sobe(M.p[k * 3], M.p[k * 3 + 1], M.p[k * 3 + 2]);
    for (let k = 0; k < M.f.length; k += 3) { const a = M.f[k] * 3, b = M.f[k + 1] * 3, c = M.f[k + 2] * 3, P = M.p, x = P[a], z = P[a + 2]; if (max(abs(P[b] - x), abs(P[c] - x), abs(P[b + 2] - z), abs(P[c + 2] - z)) * E < 1) continue; for (const [u, v] of MEIOS) { const w = 1 - u - v; sobe(x * u + P[b] * v + P[c] * w, P[a + 1] * u + P[b + 1] * v + P[c + 1] * w, z * u + P[b + 2] * v + P[c + 2] * w); } }
    const D = [], R = [], K = []; for (const [r, n, p] of [[.045, 6, .7], [.11, 8, 1], [.24, 8, .9]]) for (let k = 0; k < n; k++) { const a = (k + r * 7) / n * TAU; D.push(round(r * cos(a) * E) * W + round(r * sin(a) * E)); R.push(1 / r); K.push(p / n / 2.6 / 1.25); }
    for (let k = 0; k < M.k; k++) { const a = k * 3, y = M.p[a + 1] + M.n[a + 1] * .02, q = i(M.p[a + 2] + M.n[a + 2] * .02) * W + i(M.p[a] + M.n[a] * .02); let s = 0; for (let j = 0; j < D.length; j++) { const h = (H[q + D[j]] - y) * R[j] - .06; if (h > 0) s += K[j] * (h < 1.25 ? h : 1.25); } const n = M.n[a + 1], chao = n < 0 ? -.22 * n : 0; M.c[k * 4 + 3] = lim(M.c[k * 4 + 3] * (1 - .80 * min(1, s * 1.25)) * (1 - chao), .06, 1); }
  }
  // a malha pronta para a placa, com a tigela do tamanho pedido. resta: 0 a 1
  function monta(id, resta, raio = RAIO) {
    const M = malha(), c = COMIDAS[id], s = lim(round(resta * MORDIDAS) / MORDIDAS, 0, 1); if (!c.cesta) mesma(M, 'tigela', tigela); F[id](M, s); assa(M); const p = new Float32Array(M.p.map(v => v * raio)); if (M.k > 65535) throw Error('comida grande demais'); return {id: 'comida-' + id, n: M.k, p, nor: M.n, tan: M.t, cor: M.c, mat: M.m, q: M.q, f: new Uint16Array(M.f)};
  }
  return {COMIDAS, RAIO, MORDIDAS, BOCA_Y, monta, molde, clona, torno, rot, poe};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_COMIDA;

// Roupas e acessórios em 3D: cada peça é construída sobre o contorno da cabeça e do pescoço do próprio bicho, então assenta em qualquer corpo e aparece certa de todos os lados.
const AP_PET_TRAJE = (() => {
  'use strict';
  const {sin, cos, sqrt, abs, min, max, atan2, PI} = Math, TAU = PI * 2, lim = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, pot = (v, e) => Math.sign(v) * Math.pow(abs(v), e);
  const som = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = sqrt(pt(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], tira = (v, n) => nrm(som(v, n, -pt(v, n)));
  const hex = h => { const n = parseInt(h.slice(1), 16), f = v => Math.pow(v / 255, 1); return [f(n >> 16), f(n >> 8 & 255), f(n & 255)]; }, sorteio = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const LISO = 0, FLOR = 1, BOLINHA = 2, CANELADO = 3, FELPA = 4, TECIDO = 5, GOMO = 6, HALTER = 7, LENTE = 8, LISTRA = 9, FIO = 10;

  // ---- malha: vértices com cor, sombra própria, material e desenho do tecido
  function malha() { return {p: [], n: [], t: [], c: [], m: [], q: [], f: [], k: 0, solta: []}; }
  // superfície paramétrica f(u,v); cor(u,v) devolve [r,g,b,sombra]; mt = {brilho, metal, des, q(u,v)}
  function grade(M, fn, nu, nv, cor, mt = {}) {
    const fecha = !!mt.fecha, k0 = M.k, e = .5 / max(nu, nv) * .5, C = typeof cor === 'function' ? cor : () => cor, P = (u, v) => fn(fecha ? u - Math.floor(u) : lim(u, 0, 1), mt.fechaV ? v - Math.floor(v) : lim(v, 0, 1));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = fn(fecha && i === nu ? 0 : u, mt.fechaV && j === nv ? 0 : v), a = sub(P(u + e, v), P(u - e, v)), b = sub(P(u, v + e), P(u, v - e)); let n = cruz(a, b); if (pt(n, n) < 1e-16) n = mt.eixo || [0, 1, 0]; n = nrm(n); if (mt.vira) n = [-n[0], -n[1], -n[2]]; M.p.push(...p); M.n.push(...n); M.t.push(...(pt(a, a) > 1e-14 ? nrm(a) : [1, 0, 0])); const c = C(u, v); M.c.push(c[0], c[1], c[2], c[3] === undefined ? 1 : c[3]); M.m.push(mt.brilho || 0, mt.metal || 0, (mt.des || 0) / 255, (mt.x || 0)); M.q.push(...(mt.q ? mt.q(u, v) : [u, v])); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = k0 + i * (nv + 1) + j, b = a + nv + 1; M.f.push(a, b, b + 1, a, b + 1, a + 1); } M.k += (nu + 1) * (nv + 1);
  }
  function tubo(M, pts, r, cor, mt = {}, lados = 6) { const n = pts.length, F = [], R = typeof r === 'function' ? r : () => r; let up = [0, 1, 0]; for (let i = 0; i < n; i++) { const d = nrm(sub(pts[mt.anel ? (i + 1) % n : min(n - 1, i + 1)], pts[mt.anel ? (i - 1 + n) % n : max(0, i - 1)])); if (abs(pt(up, d)) > .95) up = [d[2], d[0], d[1]]; const x = tira(up, d); up = x; F.push([x, cruz(d, x)]); }
    const m = mt.anel ? n : n - 1; grade(M, (u, v) => { const s = u * m, i = min(m - 1, Math.floor(s + 1e-6)), k = s - i, a = i % n, b = (i + 1) % n, w = v * TAU, q = [0, 1, 2].map(j => mix(pts[a][j], pts[b][j], k)), x = nrm([0, 1, 2].map(j => mix(F[a][0][j], F[b][0][j], k))), y = nrm([0, 1, 2].map(j => mix(F[a][1][j], F[b][1][j], k))), h = R(u); return som(som(q, x, cos(w) * h), y, sin(w) * h); }, m, lados, cor, {...mt, fechaV: true, vira: !mt.vira}); }
  function esfera(M, c, r, cor, mt = {}, nu = 12, nv = 8, esc = [1, 1, 1]) { grade(M, (u, v) => { const a = u * TAU, b = v * PI; return [c[0] + r * esc[0] * sin(b) * sin(a), c[1] + r * esc[1] * cos(b), c[2] + r * esc[2] * sin(b) * cos(a)]; }, nu, nv, cor, {...mt, fecha: true, vira: true}); }
  // pano solto que encosta no corpo: afasta da pele de verdade (d) os vértices da grade que ficariam por baixo dela, sem deixar degrau
  function pousa(p, N, [nu, nv, cima, baixo], d) { // cima e baixo: a folga do lado de fora e a do avesso dobrado, que fica por dentro
    const L = nv + 1, V = [], cx = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < nu * L; i++) for (let j = 0; j < 3; j++) { cx[j] = min(cx[j], p[i * 3 + j]); cx[j + 3] = max(cx[j + 3], p[i * 3 + j]); }
    for (let i = 0; i < d.n; i++) if (d.ext[i * 4 + 3] < 16 && [0, 1, 2].every(j => d.pos[i * 3 + j] > cx[j] - .3 && d.pos[i * 3 + j] < cx[j + 3] + .3)) V.push(i);
    for (const alisa of [4, 1, 0]) {
      let D = new Float32Array(nu * L * 3); for (let i = 0; i < nu; i++) for (let j = 0; j < L; j++) { const peso = suave(.28, .44, j / nv), folga = mix(cima, baixo, suave(.64, .80, j / nv)); if (!peso) continue; const q = (i * L + j) * 3, a = p[q], b = p[q + 1], c = p[q + 2]; let m2 = 9; for (const k of V) { const e = (d.pos[k * 3] - a) ** 2 + (d.pos[k * 3 + 1] - b) ** 2 + (d.pos[k * 3 + 2] - c) ** 2; if (e < m2) m2 = e; } let n = [0, 0, 0], h = 0, t = 0; for (const k of V) { const x = a - d.pos[k * 3], y = b - d.pos[k * 3 + 1], z = c - d.pos[k * 3 + 2], e = x * x + y * y + z * z - m2; if (e > .06) continue; const g = Math.exp(-e / .012), A = d.nor[k * 4] / 127, B = d.nor[k * 4 + 1] / 127, E = d.nor[k * 4 + 2] / 127; n = [n[0] + g * A, n[1] + g * B, n[2] + g * E]; h += g * (x * A + y * B + z * E); t += g; } h /= t || 1; if (h < folga) { n = nrm(n); for (let l = 0; l < 3; l++) D[q + l] = n[l] * (folga - h) * peso; } }
      for (let r = 0; r < alisa; r++) { const X = new Float32Array(D.length); for (let i = 0; i < nu; i++) for (let j = 0; j < L; j++) for (let l = 0; l < 3; l++) { const v = (a, b) => D[(((a + nu) % nu) * L + max(0, min(nv, b))) * 3 + l]; X[(i * L + j) * 3 + l] = v(i, j) * .4 + (v(i - 1, j) + v(i + 1, j)) * .2 + (v(i, j - 1) + v(i, j + 1)) * .1; } D = X; }
      for (let i = 0; i < D.length; i++) p[i] += D[i];
    }
    for (let j = 0; j < L * 3; j++) p[nu * L * 3 + j] = p[j]; const P = (i, j) => { const q = (((i + nu) % nu) * L + max(0, min(nv, j))) * 3; return [p[q], p[q + 1], p[q + 2]]; };
    for (let i = 0; i <= nu; i++) for (let j = 0; j < L; j++) { const n = nrm(cruz(sub(P(i + 1, j), P(i - 1, j)), sub(P(i, j + 1), P(i, j - 1)))); for (let l = 0; l < 3; l++) N[(i * L + j) * 3 + l] = n[l]; }
  }
  // leva os vértices desde k0 por uma transformação rígida com escala
  function leva(M, k0, f, g) { for (let i = k0; i < M.k; i++) { const p = f([M.p[i * 3], M.p[i * 3 + 1], M.p[i * 3 + 2]]), n = nrm(g([M.n[i * 3], M.n[i * 3 + 1], M.n[i * 3 + 2]])), t = nrm(g([M.t[i * 3], M.t[i * 3 + 1], M.t[i * 3 + 2]])); for (let j = 0; j < 3; j++) { M.p[i * 3 + j] = p[j]; M.n[i * 3 + j] = n[j]; M.t[i * 3 + j] = t[j]; } } }
  const girX = a => { const c = cos(a), s = sin(a); return v => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };

  // ---- contorno do bicho: tabelas de raio lidas com interpolação suave
  function contorno(m) {
    const V = m.vest, bin = (t, k) => { const s = atob(t), a = new Float32Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) / k; return a; }, CR = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const le = (T, nl) => (a, y) => { a = abs(a - TAU * Math.round(a / TAU)) / PI * 16; y = lim(y, 0, nl - 1.001); const i = min(15, Math.floor(a)), j = Math.floor(y), u = a - i, v = y - j, q = (x, l) => T[lim(l, 0, nl - 1) * 17 + (x < 0 ? -x : x > 16 ? 32 - x : x)], L = l => CR(q(i - 1, l), q(i, l), q(i + 1, l), q(i + 2, l), u); return CR(L(j - 1), L(j), L(j + 1), L(j + 2), v); };
    const rc = le(bin(V.mapaCab, 120), 16), rp = le(bin(V.cil, 150), 24), cc = V.cc, [n0, ex] = V.eixo, fr = [0, -ex[2], ex[1]];
    const cab = (a, e, o = 0) => { const d = [cos(e) * sin(a), sin(e), cos(e) * cos(a)]; return som(cc, d, rc(a, (e * 180 / PI + 60) / 10) + o); }; // unidades de cabeça
    const h0 = lim((m.olhos[1] - .80 * m.s - n0[1]) / ex[1], -.12, .42); let hb = h0 + .10; while (hb < .72 && rp(PI, (hb + 1.5) * 10) > rp(PI / 2, (hb + 1.5) * 10) * 1.12 + .04) hb += .02;
    const teto = max(rp(PI / 2, (h0 + 1.5) * 10), rp(PI, (hb + 1.5) * 10)) * 1.06, raio = (a, h) => { const r = rp(a, (h + 1.5) * 10), k = suave(1.2, 1.9, abs(a - TAU * Math.round(a / TAU))); return k > 0 && r > teto ? mix(r, teto + (1 - Math.exp(-(r - teto) * 3)) * .10, k) : r; }, linha = (a, sobe = 0) => h0 + (hb - h0 + sobe) * (1 - cos(a)) * .5;
    const col = (a, h, o = 0) => { const d = [sin(a), fr[1] * cos(a), fr[2] * cos(a)]; return som(som(n0, ex, h), d, raio(a, h) + o); }; // unidades do corpo
    const nor = (f, a, h) => { const e = .03, x = sub(f(a + e, h), f(a - e, h)), y = sub(f(a, h + e), f(a, h - e)); return nrm(cruz(x, y)); }, raioDe = p => { const d = sub(p, cc), l = sqrt(pt(d, d)); return l - rc(atan2(d[0], d[2]), (Math.asin(lim(d[1] / l, -1, 1)) * 180 / PI + 60) / 10); };
    return {V, cc, cr: V.cr, cab, col, nCab: (a, e) => nor(cab, a, e), nCol: (a, h) => nor(col, a, h), h0, hb, linha, raioDe, n0, ex, fr, rp, rc, s: m.s, O: m.olhos, m};
  }
  // chapéu: acha a altura e a inclinação em que a boca dele encosta na cabeça na frente, atrás e dos lados
  function assenta(C, rx, rz, z0, afunda, incl = 0) {
    const pos = (a, y, t) => som(som(C.cc, [0, y, z0]), girX(-t)([rx * sin(a), 0, rz * cos(a)])), folga = (y, t) => { let s = 0; for (let i = 0; i < 12; i++) s += C.raioDe(pos(i / 12 * TAU, y, t)); return s / 12; }; let t = 0, y = .5;
    for (let r = 0; r < 6; r++) { let a = -.2, b = 1.6; for (let i = 0; i < 16; i++) { const c = (a + b) / 2; if (folga(c, t) > 0) b = c; else a = c; } y = (a + b) / 2; t += lim((C.raioDe(pos(PI, y, t)) - C.raioDe(pos(0, y, t))) / (2 * rz) * .7, -.2, .2); }
    return {y: y - afunda, t: t + incl};
  }

  function tampa(M, C, a, rx, rz, z0) { const v = girX(a.t); M.dentro = p => { const q = v(sub(sub(p, C.cc), [0, a.y, z0])); return q[1] > -.03 && (q[0] / rx) ** 2 + (q[2] / rz) ** 2 < 1; }; }

  // ---- peças
  const AZUL = hex('#2a4d78'), CREME = hex('#f1e9da'), OURO = hex('#f0b63c'), MOSTARDA = hex('#dc9d2a'), LA = hex('#f2e7d0');
  const PECA = {
    cap: {onde: 'cabeca', faz(M, C, aj) {
      const k = C.cr[0] * aj.k, rx = .62, rz = .64 * C.cr[2] / C.cr[0], H = .50, a0 = assenta(C, rx * k, rz * k, aj.z * k, .05 * k + aj.y, aj.t), k0 = M.k, g = (az, la) => { const c = pot(cos(la), .82); return [rx * c * sin(az), H * sin(la), rz * c * cos(az)]; };
      for (let i = 0; i < 6; i++) { const c = (i + .5) * PI / 3, cr = i === 0 || i === 5 ? CREME : AZUL; grade(M, (u, v) => { const p = g(c + mix(-PI / 6, PI / 6, u), v * PI / 2), e = 1 + .022 * pot(sin(u * PI), .6) * cos(v * PI / 2); return [p[0] * e, p[1], p[2] * e]; }, 7, 9, (u, v) => [...cr, mix(.80, 1, suave(0, .25, v))], {des: GOMO, q: (u, v) => [u, v * 8]}); }
      esfera(M, [0, H + .012, 0], .045, AZUL, {des: TECIDO}, 10, 6, [1, .55, 1]);
      const aba = (u, w) => { const t = mix(-1.13, 1.13, u), b = g(t, 0), cr = .47 * pot(max(0, cos(t * 1.02)), .55), v = cos(w * TAU) * .5 + .5, z = b[2] + cr * v, x = b[0] + sin(t) * .36 * cr * v; return [x, -.20 * pot(v, 1.2) * cr - .10 * (x / rx) ** 2 * (.35 + .65 * v) + sin(w * TAU) * .020, z]; };
      grade(M, aba, 30, 14, (u, w) => [...AZUL, sin(w * TAU) < -.2 ? .55 : 1], {des: GOMO, x: 1, q: (u, w) => [.5, (cos(w * TAU) * .5 + .5)], fechaV: true, vira: true});
      grade(M, (u, v) => { const az = (u - .5) * .74, la = mix(.26, .72, v), p = g(az, la), n = nrm([p[0] / rx ** 2, p[1] / H ** 2, p[2] / rz ** 2]); return som(p, n, .024); }, 8, 5, [...AZUL, 1], {des: HALTER, q: (u, v) => [(u - .5) * 2.3, (v - .5) * 2.0]});
      tampa(M, C, a0, rx * k, rz * k, aj.z * k); const r = girX(-a0.t); leva(M, k0, p => { const q = r([p[0] * k, p[1] * k, p[2] * k]); return som(som(C.cc, [0, a0.y, aj.z * k]), q); }, r);
    }},
    beanie: {onde: 'cabeca', faz(M, C, aj) {
      const k = C.cr[0] * aj.k, rx = .62, rz = .66 * C.cr[2] / C.cr[0], H = .66, a0 = assenta(C, rx * k, rz * k, aj.z * k, .09 * k + aj.y, aj.t), k0 = M.k, N = 36, g = (az, la) => { const c = pot(cos(la), .90); return [rx * c * sin(az), H * pot(sin(la), .86), rz * c * cos(az)]; };
      for (const [a, b, c, n] of [[0, .30, MOSTARDA, 4], [.30, .41, LA, 2], [.41, .48, MOSTARDA, 1], [.48, .54, LA, 1], [.54, 1, MOSTARDA, 7]]) grade(M, (u, v) => g(u * TAU, pot(mix(a, b, v), .92) * PI / 2), 48, n, (u, v) => [...c, mix(.72, 1, suave(.02, .22, mix(a, b, v)))], {des: CANELADO, x: 0, fecha: true, q: (u, v) => [u * N, mix(a, b, v) * 9]});
      grade(M, (u, v) => { const az = u * TAU, w = v * TAU, p = g(az, .02), h = pot(sin(w), .42) * .105, d = pot(cos(w), .42) * .045 + .052, n = nrm([p[0], 0, p[2]]); return [p[0] + n[0] * d, p[1] + .055 + h, p[2] + n[2] * d]; }, 48, 12, [...MOSTARDA, 1], {des: CANELADO, fecha: true, fechaV: true, vira: true, q: (u, v) => [u * N, v * 4]});
      const r = sorteio(5), B = [0, H + .10, 0]; esfera(M, B, .105, [...LA, .62], {des: FIO}, 10, 7);
      for (let i = 0; i < 420; i++) { const z = r() * 2 - 1, a = r() * TAU, h = sqrt(1 - z * z), d = [h * cos(a), z, h * sin(a)], x = tira([r() - .5, r() - .5, r() - .5], d), L = .175 * (.86 + r() * .22), cai = [0, -.03 * r(), 0], o = .82 + r() * .2, n = nrm(som(d, x, .3)), i0 = M.k; for (const [q, w] of [[.5, -1], [.5, 1], [1, 0]]) { M.p.push(...som(som(som(B, d, L * q), x, w * .013), cai, q)); M.n.push(...n); M.t.push(...x); M.c.push(LA[0] * o, LA[1] * o, LA[2] * o, mix(.6, 1, q)); M.m.push(0, 0, FIO / 255, 0); M.q.push(w, q); } M.f.push(i0, i0 + 1, i0 + 2); M.k += 3; }
      tampa(M, C, a0, rx * k, rz * k, aj.z * k); const g2 = girX(-a0.t); leva(M, k0, p => som(som(C.cc, [0, a0.y, aj.z * k]), g2([p[0] * k, p[1] * k, p[2] * k])), g2);
    }},
    crown: {onde: 'cabeca', faz(M, C, aj) {
      const k = C.cr[0] * aj.k, rx = .46, rz = .43, a0 = assenta(C, rx * k, rz * k, aj.z * k, .035 * k + aj.y, aj.t), k0 = M.k, N = 7, mt = {brilho: .75, metal: 1}, alt = az => { const t = (az * N / TAU) % 1, q = 1 - abs(t - .5) * 2; return .19 + .27 * pot(q, 1.2); }, raio = h => 1 + .20 * pot(h / .5, 1.3);
      const face = (d, vira) => grade(M, (u, v) => { const az = u * TAU, h = alt(az) * v, e = raio(h); return [(rx * e + d) * sin(az), h, (rz * e + d) * cos(az)]; }, N * 10, 5, (u, v) => [...OURO, d < 0 ? .62 : 1], {...mt, fecha: true, vira}); face(.014, true); face(-.014, false);
      tubo(M, Array.from({length: N * 10}, (_, i) => { const az = i / (N * 10) * TAU, h = alt(az), e = raio(h); return [rx * e * sin(az), h, rz * e * cos(az)]; }), .015, [...OURO, 1], {...mt, anel: true}, 5);
      for (const [h, r] of [[.0, .032], [.150, .017]]) tubo(M, Array.from({length: 42}, (_, i) => { const a = i / 42 * TAU, e = raio(h) + .02; return [rx * e * sin(a), h, rz * e * cos(a)]; }), r, [...OURO, 1], {...mt, anel: true}, 7);
      for (let i = 0; i < N; i++) { const a = (i + .5) / N * TAU, h = alt(a), e = raio(h); esfera(M, [rx * e * sin(a), h + .030, rz * e * cos(a)], .040, [.97, .94, .90, 1], {brilho: .7}, 9, 6); const b = i / N * TAU + TAU / N * .5; esfera(M, [(rx * 1.05 + .012) * sin(b), .076, (rz * 1.05 + .012) * cos(b)], .043, i % 2 ? [.78, .10, .20, 1] : [.16, .36, .78, 1], {brilho: 1}, 9, 6, [1, 1.1, 1]); }
      tampa(M, C, a0, rx * k * .98, rz * k * .98, aj.z * k); const g = girX(-a0.t); leva(M, k0, p => som(som(C.cc, [0, a0.y, aj.z * k]), g([p[0] * k, p[1] * k, p[2] * k])), g);
    }},
    band: {onde: 'cabeca', faz(M, C, aj, cor) {
      const L = .118 * aj.k, G = .046, el = a => { const c = cos(a); return aj.lado + (c > 0 ? (aj.testa - aj.lado) * pot(c, 1.25) : (aj.lado - aj.nuca) * c); };
      grade(M, (u, v) => { const a = u * TAU, w = v * TAU, x = pot(cos(w), .42), h = pot(sin(w), .62), e = el(a) + x * L / C.rc(a, (el(a) * 180 / PI + 60) / 10); return C.cab(a, e, h * G * (1 + .08 * sin(a * 9 + x * 2)) + G * .75 + .016); }, 72, 16, (u, v) => { const x = pot(cos(v * TAU), .42); return [...cor, sin(v * TAU) < -.1 ? .5 : 1 - .16 * suave(.7, 1, abs(x))]; }, {des: FELPA, x: 1, fecha: true, fechaV: true, q: (u, v) => [u * 40, pot(cos(v * TAU), .42)]});
    }},
    bow: {onde: 'cabeca', faz(M, C, aj) {
      const R = hex('#dd4a72'), k = aj.k * .50, k0 = M.k, mt = {des: TECIDO, brilho: .06};
      for (const s of [-1, 1]) {
        grade(M, (u, v) => { const t = u * TAU, ab = sin(u * PI), w = (.075 + .175 * pot(ab, .8)), y = (v - .5) * 2 * w + .035 * ab, dob = .026 * sin((v - .5) * 13 + s * .6) * (1 - pot(ab, 1.4) * .75); return [s * (.05 + .50 * pot(ab, .75)), y, .10 + .13 * sin(t) * pot(ab, .5) - dob]; }, 22, 8, (u, v) => [...R, mix(.60, 1, suave(0, .45, sin(u * PI))) * (.86 + .14 * abs(cos((v - .5) * 7)))], mt);
        grade(M, (u, v) => { const w = .055 + .085 * u, x = s * (.03 + .23 * u + .05 * sin(u * 3)); return [x + (v - .5) * 2 * w * .92, -.05 - .50 * u + (v - .5) * 2 * w * .42 * s + .09 * (1 - abs(v - .5) * 2) * pot(u, 8), .045 + .03 * sin(u * 4 + v * 2)]; }, 10, 6, (u, v) => [...R, mix(.62, 1, suave(0, .35, u))], mt);
      }
      esfera(M, [0, 0, .13], .100, [...R, 1], mt, 12, 8, [.92, 1.08, .72]);
      const P = C.cab(aj.a, aj.e, .02), n = nrm(som(nrm(som(C.nCab(aj.a, aj.e), [0, 0, .75])), [0, .10, 0])), up = tira([Math.sign(-aj.a) * .22, 1, 0], n), x = cruz(up, n), g = v => som(som([x[0] * v[0], x[1] * v[0], x[2] * v[0]], up, v[1]), n, v[2]); leva(M, k0, p => som(P, g(p), k), g);
    }},
    shades: {onde: 'cabeca', faz(M, C, aj) {
      const o = C.m.olho, s = C.s, ex = o.c[0] / s, ey = o.c[1] / s, d = ex * aj.d, L = aj.L, A = L * .82, PR = [.085, .085, .095, 1], gi = o.yaw * PI / 180, R = o.r / s, curva = x => -.42 * max(0, x - .06) ** 2 - max(0, Math.tan(gi) - .27) * max(0, x - ex * .55), base = o.c[2] / s + R * cos(gi) + aj.z - curva(ex + R * sin(gi)), zf = x => base + curva(x), // a lente passa logo à frente do olho, seja qual for o ângulo dele
        y0 = ey + aj.y;
      const cont = (t, sd, e = 1) => { const c = cos(t), q = sin(t), nn = 2.9, r = Math.pow(pot(abs(c), nn) + pot(abs(q), nn), -1 / nn); let x = c * r * L * e, y = q * r * A * e; x *= 1 + .10 * (y / A); y += .03 * (x * sd / L) * (y > 0 ? 1 : .2); return [x, y]; };
      for (const sd of [-1, 1]) { const cx = sd * d, W = (x, y, dz = 0) => { const X = cx + x; return [X, y0 + y, zf(abs(X)) + dz]; };
        tubo(M, Array.from({length: 40}, (_, i) => { const [x, y] = cont(i / 40 * TAU, sd); return W(x, y, .012); }), .034 * L / .27, PR, {brilho: .9, anel: true}, 8);
        const i0 = M.k; grade(M, (u, v) => { const [x, y] = cont(u * TAU, sd, v); return W(x, y, .016 + .022 * (1 - v * v)); }, 32, 4, [.10, .09, .10, 1], {brilho: 1, des: LENTE, fecha: true, q: (u, v) => { const [x, y] = cont(u * TAU, sd, v); return [x / L, y / A]; }, eixo: [0, 0, 1]});
        for (let i = i0; i < M.k; i++) { const n = nrm([M.q[i * 2] * .16 + sd * .22, M.q[i * 2 + 1] * .16, 1]); for (let j = 0; j < 3; j++) M.n[i * 3 + j] = n[j]; } // vidro liso até o centro
        const a0 = W(sd * L * 1.0, A * .52), pts = [a0]; for (let i = 1; i <= 7; i++) { const az = mix(aj.az, 1.75, i / 7) * sd, e = Math.asin(lim((y0 + A * .52 - C.cc[1]) / .8, -.6, .6)); const p = C.cab(az, e, .035); pts.push(i === 1 ? [0, 1, 2].map(j => mix(a0[j], p[j], .6)) : p); } tubo(M, pts, .022, PR, {brilho: .8}, 6); }
      tubo(M, [-1, -.5, 0, .5, 1].map(t => { const x = t * (d - L * .94); return [x, y0 + A * .36 + .030 * (1 - t * t), zf(abs(x)) + .015 + aj.ponte * (1 - t * t)]; }), .026 * L / .27, PR, {brilho: .9}, 7);
    }},
    bandana: {onde: 'colo', faz(M, C, aj, cor, fora) {
      const V = hex('#b3242b'), S = C.s * aj.k, h0 = C.h0 + aj.y, linha = a => C.linha(a) + aj.y, top = 1.35, ponta = .98 * S;
      grade(M, (u, v) => { const x = u * 2 - 1, a = x * top, e = pot(v, 1.05), az = a * (1 - e), h = mix(linha(a), h0 - ponta, e), b = sin(v * PI) * (1 - pot(abs(x), 1.6)); return C.col(az, h, fora + .055 + .07 * b * S + .030 * S * sin(x * 9 + v * 2) * (1 - v) * (.4 + .6 * v)); }, 30, 18, (u, v) => [...V, mix(.70, 1, suave(0, .16, v))], {des: FLOR, q: (u, v) => { const x = (u * 2 - 1) * top * (1 - pot(v, 1.05)); return [x * .95, v * 1.25]; }});
      grade(M, (u, v) => { const a = (u - .5) * TAU, w = v * TAU, e = .078 * S * (1 + .13 * sin(w * 2 + a * 9) + .06 * sin(a * 17)), p = C.col(a, linha(a), fora + .045 + e * (1 + cos(w))); return som(p, C.ex, e * sin(w) * 1.05 + .01); }, 64, 9, (u, v) => [...V, cos(v * TAU) < -.3 ? .6 : 1], {des: FLOR, fecha: true, fechaV: true, q: (u, v) => [u * 6, v * .5]});
    }},
    bowtie: {onde: 'colo', faz(M, C, aj, cor, fora) {
      const N = hex('#24467a'), E = hex('#1e3a68'), S = C.s * aj.k, h0 = C.h0 + aj.y, linha = a => C.linha(a) + aj.y * (.5 + .5 * cos(a)); // só a frente desce
      grade(M, (u, v) => { const a = (u - .5) * TAU, w = v * TAU, p = C.col(a, linha(a), fora + .035 + .020 * S * pot(cos(w), .6)); return som(p, C.ex, .055 * S * pot(sin(w), .45)); }, 56, 8, (u, v) => [...E, 1], {des: TECIDO, fecha: true, fechaV: true, q: (u, v) => [u * 20, v]});
      const k0 = M.k; for (const s of [-1, 1]) { grade(M, (u, v) => { const a = v * TAU, x = s * (.045 + .42 * u), h = mix(.085, .225, pot(u, .75)) * (1 + .05 * sin(u * 8)), w = mix(.055, .115, sin(min(1, u * 1.05) * PI * .5)) * (1 - pot(u, 7) * .62), y = pot(sin(a), .70) * h; return [x, y, pot(cos(a), .9) * w - .022 * sin(y * 34) * pot(1 - u, 1.3)]; }, 12, 18, (u, v) => [...N, mix(.62, 1, suave(0, .4, u))], {des: BOLINHA, brilho: .10, fechaV: true, vira: s > 0, q: (u, v) => [u * .42 * s, sin(v * TAU) * .2]});
        grade(M, (u, v) => { const a = v * TAU, h = .225 * u; return [s * (.465 + .012 * (1 - u * u)), pot(sin(a), .7) * h, pot(cos(a), .9) * .046 * u]; }, 3, 18, [...N, .9], {des: BOLINHA, q: (u, v) => [.42 * s, sin(v * TAU) * .2], vira: s > 0}); }
      esfera(M, [0, 0, .02], .094, [...E, 1], {des: TECIDO, brilho: .08}, 12, 8, [.82, 1.18, 1]);
      const P = C.col(0, h0, fora + .035 + .10 * S), n = nrm(som(C.nCol(0, h0), [0, .10, 0])), up = tira([0, 1, 0], n), x = cruz(up, n), g = v => som(som([x[0] * v[0], x[1] * v[0], x[2] * v[0]], up, v[1]), n, v[2]), k = S * .92; leva(M, k0, p => som(P, g(p), k), g); M.solta.push([k0, M.k]);
    }},
    medal: {onde: 'colo', faz(M, C, aj, cor, fora) {
      const S = C.s * aj.k, h0 = C.h0 + aj.y, hd = h0 - (aj.desce || .52) * S, w = .088 * S;
      for (const s of [-1, 1]) grade(M, (u, v) => { const t = u, a = s * mix(PI, .03, pot(t, .85)), h = mix(C.hb + .03, hd, pot(t, 1.35)), q = (v - .5) * 2 * w, p = C.col(a, h, fora + .050 + .012 * (s > 0 ? 1 : 0) * t), f = suave(1.3, .3, abs(a)); return som(som(p, C.ex, q * mix(1, .60, f)), [-s * .80 * q * f, 0, 0]); }, 34, 6, (u, v) => [1, 1, 1, 1], {des: LISTRA, brilho: .12, q: (u, v) => [v, u * 12]});
      const k0 = M.k, o = {brilho: .8, metal: 1}, pr = [[0, .030], [.185, .030], [.200, .034], [.212, .050], [.232, .058], [.250, .050], [.258, .020], [.258, -.02], [.24, -.035], [0, -.035]];
      grade(M, (u, v) => { const j = v * 9, i = min(8, Math.floor(j)), r = mix(pr[i][0], pr[i + 1][0], j - i), z = mix(pr[i][1], pr[i + 1][1], j - i), a = u * TAU; return [r * sin(a), r * cos(a), z]; }, 32, 18, [...OURO, 1], {...o, fecha: true, vira: true, eixo: [0, 0, 1]});
      { const st = (r, a, z) => [r * sin(a), r * cos(a), z]; for (let i = 0; i < 10; i++) { const a = i * PI / 5, b = (i + 1) * PI / 5, A = st(i % 2 ? .062 : .150, a, .034), B = st(i % 2 ? .150 : .062, b, .034), T = [0, 0, .080], n = nrm(cruz(sub(B, A), sub(T, A))), nn = n[2] < 0 ? n.map(v => -v) : n, i0 = M.k; for (const p of [A, B, T]) { M.p.push(...p); M.n.push(...nn); M.t.push(1, 0, 0); M.c.push(...OURO.map(v => min(1, v * 1.08)), 1); M.m.push(.6, 1, 0, 0); M.q.push(0, 0); } M.f.push(i0, i0 + 1, i0 + 2); M.k += 3; } }
      tubo(M, Array.from({length: 16}, (_, i) => { const a = i / 16 * TAU; return [.075 * cos(a), .300 + .075 * sin(a), .005]; }), .018, [...OURO, 1], {...o, anel: true}, 6);
      const P = C.col(0, hd - .27 * S, fora + .075), n = nrm(som(C.nCol(0, hd - .27 * S), [0, .40, .55])), up = tira([0, 1, 0], n), x = cruz(up, n), g = v => som(som([x[0] * v[0], x[1] * v[0], x[2] * v[0]], up, v[1]), n, v[2]), k = S * .86; leva(M, k0, p => som(P, g(p), k), g); M.solta.push([k0, M.k]);
    }},
    // capuz caído nas costas e cordões: a parte do moletom que não acompanha o contorno do corpo
    capuz: {onde: 'colo', faz(M, C, aj, cor) {
      const Z = hex('#3c5f88'), S = C.s * aj.k, linha = a => C.linha(a) - (.10 + .10 * (.5 + .5 * cos(a))) * S; // na frente a gola desce, para o queixo ficar livre; atrás o capuz pousa nas costas, sem afundar nelas
      grade(M, (u, v) => { const a = (u - .5) * TAU, c = .5 - .5 * cos(a), tr = pot(c, 1.6), w = v * PI * 1.62 - .55, R = mix(.10, .27, tr) * S, cai = mix(.02, .34, tr) * S, e = R * (1 - cos(w)) * .5 * 1.5, k = sin(w) * R * .9 - cai * pot(max(0, 1 - cos(w)) * .5, 1.4), rug = .012 * S * sin(a * 7 + v * 5) + .010 * S * sin(a * 13 - v * 8); return C.col(a, linha(a) + k * .92 + .02, .035 + e + rug * suave(0, .3, v)); }, 60, 16, (u, v) => { const d = v < .22, a = (u - .5) * TAU; return d ? [...cor, mix(.55, .92, v / .22)] : [...Z, 1 - .12 * suave(.8, 1, v) - .10 * (.5 + .5 * sin(a * 7 + v * 5))]; }, {des: TECIDO, fecha: true, q: (u, v) => [u * 30, v * 8]}); M.pousa = [60, 16, .155, .085];
      for (const s of [-1, 1]) { const a = s * .30, h = linha(a) - .06 * S, L = .52 * S, pts = Array.from({length: 9}, (_, i) => { const t = i / 8; return C.col(a * (1 + .18 * t), h - L * t, .15 * S * (1 - t) + .118); }); tubo(M, pts, .017 * S, [...LA, 1], {des: FIO}, 5); const f = pts[8], g = pts[7], d = nrm(sub(f, g)); tubo(M, [f, som(f, d, .09 * S)], .021 * S, [.80, .80, .82, 1], {brilho: .8, metal: 1}, 6); }
    }}
  };
  // ajustes por bicho: k tamanho, y afunda, z para trás (negativo), t inclina para trás; colo: h altura da linha no pescoço, sobe quanto sobe atrás
  const AJ = {
    cap: {_: {k: 1, y: 0, z: .02, t: .10}, capybara: {k: .96, y: 0, z: .02, t: .06}, 'wolf/adult': {k: .94, y: 0, z: .0, t: .10}},
    beanie: {_: {k: 1, y: 0, z: -.04, t: .16}, 'wolf/adult': {k: .94, y: 0, z: -.04, t: .16}, capybara: {k: .96, y: 0, z: -.04, t: .14}},
    crown: {_: {k: 1, y: 0, z: -.04, t: .10}},
    band: {_: {k: 1, testa: .70, lado: .16, nuca: .02}, capybara: {k: .95, testa: .80, lado: .20, nuca: .04}},
    bow: {_: {k: 1, a: -.62, e: .98}, capybara: {k: .95, a: -.62, e: .90}},
    shades: {_: {d: 1.10, L: .275, y: .015, z: .010, az: .95, ponte: 0}, 'wolf/baby': {d: 1.12, L: .300, y: .01, z: .010, az: .95, ponte: 0}, 'kitten/baby': {d: 1.12, L: .300, y: .01, z: .010, az: .95, ponte: 0}, capybara: {d: 1.06, L: .285, y: .015, z: .050, az: 1.05, ponte: 0}, 'capybara/adult': {d: 1.10, L: .235, y: .02, z: .075, az: 1.15, ponte: .04}},
    bandana: {_: {k: .80, y: 0}, 'wolf/baby': {k: .66, y: 0}, 'kitten/baby': {k: .64, y: 0}, 'capybara/baby': {k: .78, y: -.04}, capybara: {k: .92, y: -.04}, 'capybara/adult': {k: 1.0, y: -.10}},
    bowtie: {_: {k: .84, y: -.02}, capybara: {k: .96, y: -.10}, 'capybara/teen': {k: 1.04, y: -.26}, 'capybara/baby': {k: .92, y: -.36}, 'capybara/adult': {k: 1.12, y: -.20}, 'wolf/adult': {k: 1.0, y: -.06}, 'kitten/adult': {k: .92, y: -.05}},
    medal: {_: {k: .84, y: 0}, 'wolf/baby': {k: .76, y: 0, desce: .30}, 'kitten/baby': {k: .78, y: 0, desce: .32}, 'capybara/baby': {k: .84, y: -.04, desce: .40}, capybara: {k: .92, y: -.04}, 'capybara/adult': {k: 1.05, y: -.10}, 'wolf/adult': {k: 1.0, y: 0}, 'kitten/adult': {k: .95, y: 0}},
    capuz: {_: {k: .80}, 'wolf/adult': {k: 1.0}, 'kitten/adult': {k: .92}, 'capybara/adult': {k: .92}}
  };
  function pano(m, C, id, cor) {
    const V = m.vest, p = V.peito, J = n => m.ossos.find(o => o.nome === n).p, om = J('bracoE'), co = J('antebracoE'), pu = J('maoE'), an = J('coxaE'), mo = id === 'hoodie', L = V.lombo;
    const plano = (F, K, dentro) => { let n = nrm([0, -(K[2] - F[2]), K[1] - F[1]]), d = -pt(n, F); if (pt(n, dentro) + d < 0) { n = n.map(v => -v); d = -d; } return [...n, d]; }, fundo = p[1] - p[4], F = C.col(0, C.h0 - (mo ? .11 : .05)), K = C.col(PI, C.hb - (mo ? .05 : .03)), zt = min(mix(om[2], an[2], mo ? .80 : .68), K[2] - (mo ? .62 : .46) * m.s ** .5 * (m.especie === 'capybara' ? 1.75 : 1)), zb = min(mix(om[2], an[2], mo ? .56 : .45), om[2] - pu[2] * 0 - .42), ys = mo ? mix(co[1], pu[1], .52) : min(fundo - .10, co[1] - .06);
    return {pl: [plano(F, K, [0, p[1] - p[4] * .4, p[2]]), plano([0, L[1] - L[4], zb], [0, L[1] + L[4], zt], [0, p[1], p[2]]), [0, 1, 0, -ys]], fo: mo ? [.060, -.012, .10] : [.046, .016, .13], larg: mo ? [.02, .20, .20] : [.070, .075, .065], cor: mo ? hex('#3c5f88') : cor, barra: mo ? hex('#345479') : hex('#2b2d30'), mo, perna: [co[0], co[2]], eixo: [L[1], p[2] - .1], logo: [0, mix(F[1], fundo, .50), .30 * m.s ** .5, p[2] + p[5] * .2]};
  }
  const ajuste = (id, m) => { const [esp] = [m.especie], ch = m.nome.replace('_', '/'), A = AJ[id] || {}; return {...A._, ...A[esp], ...A[ch]}; };
  return {PECA, AJ, ajuste, pano, contorno, assenta, pousa, malha, grade, tubo, esfera, leva, hex, som, sub, pt, nrm, cruz, tira, mix, suave, lim, LISO, FLOR, BOLINHA, CANELADO, FELPA, TECIDO, GOMO, HALTER, LENTE, LISTRA, FIO};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_TRAJE;

// Som do Brincar: o barulho de cada lugar e a voz do pet, quando fica bravo e no carinho. Nenhum áudio gravado: tudo é calculado no aparelho, então não pesa no pacote nem depende de licença.
// É um som à parte do áudio do treino: não encosta no descanso, nos alarmes nem na música, e fecha junto com a tela.
//   camada(nome, sorte), canto(nome, sorte), voz(especie, fase, humor, sorte) → uma onda de 24 kHz · criar({mudo}) → {acorda, lugar, pet, voz, cala, mudo, pausa, fim}
// Os números das tabelas saíram de uma busca dentro da faixa de cada bicho, com um classificador treinado em gravações reais dizendo o que cada tentativa parece (prova/som.py).
const AP_PET_SOM = (function fabrica() {
  'use strict';
  const T = 24000, PI2 = Math.PI * 2, {sin, cos, exp, min, max, pow, tan, tanh, PI, round, sqrt} = Math, macio = e => e * e * (3 - 2 * e);
  const semente = s => () => ((s = (s * 48271) % 2147483647) / 2147483647), nova = seg => new Float32Array(seg * T | 0), ruido = (n, r) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; };
  const soma = (a, b, g = 1, em = 0) => { for (let i = 0, n = min(b.length, a.length - em); i < n; i++) a[i + em] += b[i] * g; return a; }, forca = x => { let s = 0; for (const v of x) s += v * v; return sqrt(s / x.length) || 1; }, nivela = (x, alvo) => { const g = alvo / forca(x); for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
  // filtro que aceita a frequência mudando no caminho. t: 0 passa-baixa, 1 passa-faixa, 2 passa-alta
  function filtra(x, t, f, q = .7) { const y = new Float32Array(x.length), m = typeof f === 'function', k = 1 / q; let a = 0, b = 0, g = 0, h = 0; for (let i = 0; i < x.length; i++) { if (!(i & 15) && (m || !i)) { g = tan(PI * min(m ? f(i / T) : f, T * .45) / T); h = 1 / (1 + g * (g + k)); } const c = x[i] - b, v = h * (a + g * c), w = b + g * v; a = 2 * v - a; b = 2 * w - b; y[i] = t === 1 ? v * k : t ? x[i] - k * v - w : w; } return y; }
  // rajada: vai macia de um sorteio a outro, v vezes por segundo
  const rajada = (v, r) => { const p = []; return t => { const k = t * v, i = k | 0; while (p.length < i + 2) p.push(r()); return p[i] + (p[i + 1] - p[i]) * macio(k - i); }; };
  // longe: algumas voltas do som nas árvores, para o bicho ficar no fundo da paisagem e não dentro do celular
  function longe(x, k) { const y = nova(x.length / T + .5); soma(y, x); [[.031, .5], [.047, .42], [.071, .36], [.113, .3], [.167, .22], [.241, .15], [.347, .09]].forEach(([t, g]) => soma(y, x, g * k, t * T | 0)); return y; }

  // garganta: pulsos com tremor e sopro, passando por três ressonâncias. n sílabas de d segundos, tom em três pontos (f0, f1, f2), F1..F3 a boca, am/ad o rosnado, sub a meia-voz
  function garganta(P, r) {
    const n = round(P.n), X = nova(n * P.d + (n - 1) * P.gap + .05); let j1 = 0, j2 = 0;
    for (let s = 0; s < n; s++) {
      const m = s & 1 ? P.alt : 1, N = P.d * T | 0, x = new Float32Array(N), v = P.v * (.92 + .16 * r()); let p = 0, a = 1, par = 0;
      for (let i = 0; i < N; i++) {
        const k = i / N; if (!(i & 31)) { j1 += (r() * 2 - 1 - j1) * .09; j2 += (r() * 2 - 1 - j2) * .5; }
        p += (k < v ? P.f0 + (P.f1 - P.f0) * sin(PI / 2 * k / v) : P.f1 + (P.f2 - P.f1) * (1 - cos(PI / 2 * (k - v) / (1 - v)))) * m * (1 + P.jit * (j1 * 2.2 + j2 * .5)) / T; if (p >= 1) { p -= 1; par ^= 1; a = (par ? 1 - P.sub : 1) * (1 - P.jit * 1.2 * r()); }
        const pu = p < P.ab ? .5 - .5 * cos(PI2 * p / P.ab) : 0, dp = p < P.ab ? sin(PI2 * p / P.ab) * (p > P.ab / 2 ? 1.6 : 1) : 0;
        x[i] = (dp * a * (1 - P.so) + (r() * 2 - 1) * P.so * (.12 + .88 * pu) * 1.5) * (1 - P.ad * (.5 + .5 * sin(PI2 * P.am * (i / T) + j1 * 3))) * macio(min(1, k / P.at) * min(1, (1 - k) / P.re)) * (s & 1 ? P.ga : 1);
      }
      const y = new Float32Array(N); [[P.F1, P.q, 1], [P.F2, P.q * 1.4, P.g2], [P.F3, P.q * 1.6, P.g3]].forEach(([f, q, g]) => soma(y, filtra(x, 1, f, q), g)); soma(X, filtra(filtra(y, 0, P.co), 2, P.F1 * .35), 1, s * (P.d + P.gap) * T | 0);
    }
    nivela(X, .12); for (let i = 0; i < X.length; i++) X[i] = tanh(X[i]); return X;
  }
  // pássaro: n notas de d segundos, cada uma escorregando de tom (sw, cu), com trinado (tr, tv)
  function ave(P, r) {
    const l = []; let t = .02, w = 0; for (let k = round(P.n); k--;) { const d = P.d * (1 + P.vd * (r() * 2 - 1)), f = P.f * (1 + P.sp * w); l.push([t, d, f, f * (1 + P.sw * (r() < P.sd ? 1 : -1)), .55 + .45 * r()]); t += d + P.gap * (1 + P.vd * (r() * 2 - 1)); w = max(-1, min(1, w * .5 + (r() * 2 - 1))); }
    const x = nova(t + .05); for (const [em, d, a, b, g] of l) { const N = d * T | 0, o = em * T | 0; let p = 0; for (let i = 0; i < N; i++) { const k = i / N; p += PI2 * a * pow(b / a, k) * (1 + P.cu * sin(PI * k)) * (1 + P.tr * sin(PI2 * P.tv * i / T)) / T; x[o + i] += (sin(p) + P.h * sin(2 * p) + P.h * P.h * sin(3 * p)) * g * min(1, k / P.at) * pow(1 - k, P.de); } } return longe(x, P.lo);
  }

  // ---------------- camadas: o fundo contínuo. S segundos de volta, mais meio segundo que emenda no começo
  const CAMADA = {
    grilo(P, r, S) { const x = nova(S); for (let q = 0; q < round(P.q); q++) { const f = P.f * (1 + P.sp * (r() * 2 - 1)), v = P.v * (.8 + .4 * r()), g = q ? pow(r(), 1.5) * .7 + .1 : 1, b = round(P.b), N = P.pl * T | 0; for (let t = r() / v; t < S; t += (1 + .06 * (r() - .5)) / v) for (let j = 0; j < b; j++) for (let i = 0, o = (t + j * P.pp) * T | 0; i < N && o + i < x.length; i++) x[o + i] += (sin(PI2 * f * (1 - .03 * i / N) * i / T) + P.h * sin(2 * PI2 * f * i / T)) * pow(sin(PI * i / N), 1.2) * g * (.6 + .4 * (j + 1) / b); } nivela(x, .05); return soma(x, nivela(filtra(ruido(x.length, r), 0, P.nf, .6), P.ng * .05)); },
    folha(P, r, S) {
      const N = S * T | 0, R = rajada(P.v1, r), Q = rajada(P.v2, r), x = filtra(ruido(N, r), 1, t => P.f * (.8 + .4 * R(t)), P.q), y = new Float32Array(N); for (let i = 0; i < N; i++) { const t = i / T; x[i] *= (1 - P.a1 + P.a1 * pow(R(t), 1.5) * 2) * (1 - P.a2 + P.a2 * pow(Q(t), 2) * 2.5); } nivela(x, .05);
      for (let k = P.de * S | 0; k--;) { const o = r() * N | 0, L = P.gl * (.5 + r()) * T, g = pow(r(), 3) * R(o / T); for (let i = 0; i < L * 4 && o + i < N; i++) y[o + i] += (r() * 2 - 1) * g * exp(-i / L) * min(1, i / 8); }
      soma(x, nivela(filtra(y, 1, P.gf, P.gq), .05 * P.gg)); return soma(x, nivela(filtra(ruido(N, r), 0, t => P.wf * (.6 + .8 * R(t))), .05 * P.wg));
    },
    agua(P, r, S) { const N = S * T | 0, x = nivela(filtra(filtra(ruido(N, r), 1, P.f, P.q), 2, P.hp), .05 * P.ng), y = new Float32Array(N); for (let k = P.de * S | 0; k--;) { const o = r() * N | 0, f = P.f0 * pow(P.f1 / P.f0, r()), d = P.dc * (.5 + r()) / f + .002, g = .05 + pow(r(), P.gp); let p = 0; for (let i = 0; i < d * 6 * T && o + i < N; i++) { const t = i / T; p += PI2 * f * (1 + P.up * t / d) / T; y[o + i] += sin(p) * g * exp(-t / d) * min(1, t * 900); } } return soma(x, nivela(y, .05)); },
    // três ondas por volta, nenhuma igual à outra: cresce de longe, quebra e volta puxando a areia
    mar(P, r, S) { const N = S * T | 0, O = [[.12, 1], [.44, .68], [.76, .86]].map(([a, g]) => [a * S, g]), E = t => { let e = 0; for (const [em, g] of O) for (const v of [-S, 0, S]) { const u = t - em - v; if (u > -P.su && u < 12) e = max(e, g * (u < 0 ? pow(1 + u / P.su, 2) : exp(-u / P.ca))); } return P.fu + (1 - P.fu) * e; }, R = rajada(9, r), x = filtra(ruido(N, r), 0, t => P.lo + P.hi * pow(E(t), P.ex), .6), y = filtra(ruido(N, r), 1, P.ef); for (let i = 0; i < N; i++) { const e = E(i / T); x[i] = x[i] * (.1 + e) * (.85 + .3 * R(i / T)) + y[i] * P.eg * e * e; } return filtra(x, 2, P.hp); },
    vento(P, r, S) { const N = S * T | 0, R = rajada(P.v1, r), Q = rajada(P.v2, r), a = nivela(filtra(filtra(ruido(N, r), 0, t => P.lo + P.hi * R(t), P.q0), 2, P.hp), .05), b = nivela(filtra(ruido(N, r), 1, t => P.bf * (.75 + .5 * (.6 * R(t) + .4 * Q(t))), P.bq), .05 * P.bg); for (let i = 0; i < N; i++) { const t = i / T, e = .15 + .85 * pow(R(t), P.ex); a[i] = (a[i] + b[i] * R(t) * 1.6) * e * (1 - P.fl + P.fl * Q(t)); } return a; }
  };
  // [segundos da volta, atraso do outro ouvido]: a mesma onda nos dois lados, fora de compasso, abre o som sem calcular duas vezes. O mar chega quase junto nos dois
  const VOLTA = {grilo: [13, 6.1], folha: [11, 5.3], agua: [9, 4.3], mar: [19, .13], vento: [15, 7.1]};
  const FUNDO = {
    grilo: {q: 2, f: 5200, sp: .0599, v: 1.94, b: 4, pp: .0288, pl: .00704, h: .173, nf: 2500, ng: .05},
    folha: {v1: .779, v2: 12.2, f: 3920, q: .637, a1: .381, a2: .653, de: 55.5, gl: .00496, gf: 2610, gq: 1.11, gg: .424, wf: 421, wg: .0214},
    agua: {f: 634, q: .75, hp: 186, ng: 1.5, de: 449, f0: 432, f1: 3500, dc: 11.9, up: .305, gp: 3.24},
    mar: {em: 2.14, su: 2.4, ca: 1.54, fu: .172, lo: 393, hi: 2190, ex: 1.44, ef: 2540, eg: .325, hp: 154},
    vento: {v1: .768, v2: 9, lo: 150, hi: 310, q0: 1.19, hp: 66.2, bf: 720, bq: 3.54, bg: 0, ex: .806, fl: .4}
  };
  const CANTO = {
    canta: {n: 5, d: .0765, gap: .0543, vd: .216, f: 3800, sp: .348, sw: .169, sd: .857, cu: .35, tr: .06, tv: 66.9, h: .208, at: .4, de: 1.28, lo: .189},
    pia: {n: 4, d: .0953, gap: .08, vd: .311, f: 4760, sp: .0271, sw: .0895, sd: .841, cu: .35, tr: .0327, tv: 70, h: .242, at: .147, de: .841, lo: .104},
    trina: {n: 13, d: .0511, gap: .0328, vd: .2, f: 4790, sp: .0552, sw: .12, sd: .873, cu: .346, tr: .000488, tv: 38.6, h: .131, at: .34, de: 1.38, lo: .221},
    coruja: {d: .362, n: 2, gap: .286, alt: .996, ga: .676, f0: 320, f1: 379, f2: 300, v: .27, jit: .049, sub: .017, ab: .8, so: .192, am: 45, ad: .082, F1: 342, F2: 711, F3: 1200, q: 5.74, g2: .0257, g3: .0168, at: .165, re: .554, co: 7820},
    gaivota: {d: .522, n: 4, gap: .0884, alt: 1.1, ga: .831, f0: 816, f1: 1320, f2: 1070, v: .337, jit: .102, sub: .305, ab: .326, so: .546, am: 22.5, ad: .566, F1: 2300, F2: 3850, F3: 5600, q: 5, g2: .529, g3: .603, at: .206, re: .481, co: 4580},
    sapo: {d: .289, n: 2, gap: .25, alt: 1, ga: 1, f0: 109, f1: 44.7, f2: 79.5, v: .696, jit: .162, sub: .219, ab: .381, so: .49, am: 20.3, ad: .242, F1: 973, F2: 2130, F3: 3600, q: 7.95, g2: 1.03, g3: .0536, at: .396, re: .549, co: 2480}
  };
  // [garganta, força]; mais de uma, uma depois da outra. Gato: ronrona; bravo, resmunga e bufa. Lobo: gemidinho; bravo, rosna. Capivara: assobios curtos; brava, late
  const VOZ = {
    kitten: {carinho: [[{d: .75, n: 3, gap: 0, alt: 1.04, ga: .584, f0: 25.7, f1: 25.9, f2: 25.7, v: .529, jit: .0728, sub: .447, ab: 1, so: .95, am: 29.3, ad: .355, F1: 434, F2: 1010, F3: 4000, q: 4.37, g2: .97, g3: .351, at: .344, re: .46, co: 2690}, .10]],
      bravo: [[{d: .983, n: 1, gap: .03, alt: 1, ga: 1, f0: 263, f1: 713, f2: 338, v: .275, jit: .162, sub: 0, ab: .3, so: .2, am: 19.2, ad: .6, F1: 832, F2: 2570, F3: 5340, q: 4.03, g2: .211, g3: .8, at: .319, re: .599, co: 6500}, .11], [{d: .972, n: 1, gap: .03, alt: 1, ga: 1, f0: 103, f1: 125, f2: 80.8, v: .343, jit: .168, sub: .376, ab: 1, so: .824, am: 27.9, ad: 0, F1: 1000, F2: 4220, F3: 5000, q: 4.88, g2: .926, g3: .8, at: .155, re: .178, co: 9160}, .10]]},
    wolf: {carinho: [[{d: .354, n: 2, gap: .25, alt: 1.07, ga: 1, f0: 381, f1: 1170, f2: 798, v: .25, jit: .0659, sub: .2, ab: .429, so: .156, am: 34.3, ad: .2, F1: 788, F2: 1530, F3: 2990, q: 2.1, g2: 1.06, g3: .677, at: .0757, re: .357, co: 2290}, .085]],
      bravo: [[{d: 1.01, n: 1, gap: .03, alt: 1, ga: 1, f0: 63.6, f1: 131, f2: 78.7, v: .724, jit: .315, sub: .402, ab: .61, so: .0664, am: 32.3, ad: .254, F1: 496, F2: 1350, F3: 3020, q: 5, g2: .363, g3: .49, at: .05, re: .258, co: 3040}, .13]]},
    capybara: {carinho: [[{d: .187, n: 5, gap: .105, alt: 1.01, ga: .882, f0: 437, f1: 1100, f2: 678, v: .429, jit: .08, sub: .111, ab: .3, so: .02, am: 24.1, ad: .25, F1: 1330, F2: 2080, F3: 3500, q: 2.64, g2: .733, g3: .596, at: .284, re: .598, co: 4090}, .08]],
      bravo: [[{d: .199, n: 3, gap: .228, alt: .961, ga: .893, f0: 146, f1: 480, f2: 119, v: .426, jit: .24, sub: .141, ab: .4, so: .0945, am: 33, ad: .117, F1: 772, F2: 1480, F3: 3210, q: 4.76, g2: 1.06, g3: .594, at: .154, re: .6, co: 2700}, .12]]}
  };
  function camada(nome, r) { const S = VOLTA[nome][0], c = T >> 1, x = CAMADA[nome](FUNDO[nome], r, S + .5), n = x.length - c, y = x.slice(0, n); for (let i = 0; i < c; i++) { const k = i / c * PI / 2; y[i] = x[i] * sin(k) + x[n + i] * cos(k); } return nivela(y, .05); }
  function canto(nome, r) { const P = CANTO[nome]; return borda(nivela(P.sw === undefined ? longe(garganta(P, r), .5) : ave(P, r), .05)); }
  function borda(x) { for (let i = 0, n = x.length, c = T * .012; i < n; i++) x[i] *= min(1, i / 60, (n - 1 - i) / c); return x; } // começa e acaba em zero: sem estalo
  // o filhote fala mais fino e um pouco mais curto. O ronronar quase não muda de passo com a idade: muda a boca. O gatinho bravo sobe pouco: mais fino, parece bebê chorando
  const FASE = {baby: 1.55, teen: 1.22, adult: 1};
  function voz(especie, fase, humor, r) {
    const k = FASE[fase] || 1, partes = VOZ[especie][humor].map(([P, g]) => { const Q = {...P, d: P.d * pow(k, -.2)}, t = P.f1 < 40 ? pow(k, .2) : pow(k, especie === 'kitten' ? .35 : humor === 'carinho' ? .6 : 1) * (.96 + .08 * r()), b = pow(k, P.f1 < 40 ? .2 : humor === 'carinho' ? .3 : .45); for (const c of ['f0', 'f1', 'f2']) Q[c] *= t; for (const c of ['F1', 'F2', 'F3']) Q[c] = min(9500, Q[c] * b); return borda(nivela(garganta(Q, r), g)); });
    const x = new Float32Array(partes.reduce((s, p) => s + p.length, 0)); let em = 0; for (const p of partes) { x.set(p, em); em += p.length; } return x;
  }

  // ---------------- cada lugar: camadas [nome, força, ritmo] e o que aparece de vez em quando [nome, de quantos segundos, até quantos, força]
  const DIA = {
    'home-yard': [[['folha', .7, 1], ['vento', .35, 1]], [['pia', 5, 13, .7], ['canta', 12, 27, .7]]], 'home-bamboo': [[['agua', .75, 1.12], ['folha', .5, 1.12]], [['trina', 11, 25, .6], ['pia', 14, 30, .5]]],
    'home-forest': [[['folha', .7, .88], ['vento', .5, 1]], [['canta', 7, 16, .8], ['trina', 11, 25, .65], ['pia', 9, 22, .55]]], 'home-lake': [[['agua', .75, .78], ['vento', .35, .9]], [['canta', 12, 28, .6], ['sapo', 15, 32, .5]]],
    'home-cabin': [[['vento', .9, 1.05], ['folha', .35, .8]], [['trina', 13, 30, .5], ['pia', 14, 34, .5]]], 'home-beach': [[['mar', 1.3, 1]], [['gaivota', 12, 30, .5]]],
    'home-snow': [[['vento', .62, .92]], [['pia', 22, 50, .4]]], 'home-autumn': [[['folha', .95, 1.06], ['agua', .3, 1], ['vento', .3, 1]], [['pia', 12, 28, .55], ['canta', 20, 44, .45]]]
  };
  // à noite os pássaros calam, o lugar abaixa e entram os grilos, a coruja e o sapo. Na neve não há grilo; na praia, eles ficam ao longe
  function toca(id, noite) {
    if (id === 'home-night') return [[['grilo', .7, 1], ['agua', .3, .78], ['vento', .25, .9]], [['coruja', 16, 38, .6], ['sapo', 10, 24, .45]]]; const d = DIA[id] || DIA['home-yard']; if (!noite) return d;
    const grilo = {'home-snow': 0, 'home-beach': .3}[id] ?? .65, molhado = d[0].some(c => c[0] === 'agua'); return [[...d[0].map(([n, g, v]) => [n, g * .6, v]), ...(grilo ? [['grilo', grilo, 1]] : [])], [...(id === 'home-beach' ? [] : [['coruja', 18, 44, .55]]), ...(molhado && id !== 'home-autumn' ? [['sapo', 9, 22, .45]] : [])]];
  }

  function criar({mudo = false} = {}) {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext, r = semente(1 + Date.now() % 1e9), nada = () => {}, entre = (a, b) => a + (b - a) * r();
    let ctx = null, saida = null, onde = null, chave = '', vivo = true, parado = false, camas = {}, prontas = {}, relogio = [], fala = null, vez = 0, quem = null, falas = {}, op = null, pedidos = {}, n = 0; const quieto = () => mudo || parado;
    // as ondas são calculadas fora da tela, para o desenho não engasgar; onde isso não existe, aqui mesmo
    function pede(f, ...a) {
      const aqui = () => new Promise(ok => setTimeout(() => ok(api[f](...a.slice(0, -1), semente(a[a.length - 1]))), 30));
      if (op === null) { try { const u = URL.createObjectURL(new Blob([`const A=(${fabrica})(),s=A.semente;onmessage=e=>{const [n,f,a]=e.data,x=A[f](...a.slice(0,-1),s(a[a.length-1]));postMessage([n,x],[x.buffer])}`], {type: 'text/javascript'})); op = new Worker(u); URL.revokeObjectURL(u); op.onmessage = e => { const p = pedidos[e.data[0]]; delete pedidos[e.data[0]]; if (p) p.ok(e.data[1]); }; op.onerror = e => { if (e.preventDefault) e.preventDefault(); op = false; for (const k in pedidos) { const p = pedidos[k]; delete pedidos[k]; p.aqui().then(p.ok); } }; } catch (_) { op = false; } }
      return op ? new Promise(ok => { pedidos[++n] = {ok, aqui}; op.postMessage([n, f, a]); }) : aqui();
    }
    const sorte = () => 1 + (r() * 2e9 | 0), buffer = x => { const b = ctx.createBuffer(1, x.length, T); b.getChannelData(0).set(x); return b; };
    // só existe se o som estiver ligado: mudo, nada é criado nem calculado
    function liga() { if (ctx || !C || quieto() || !vivo) return !!ctx; try { ctx = new C(); saida = ctx.createGain(); saida.gain.value = 1.6; const L = ctx.createDynamicsCompressor(); L.threshold.value = -9; L.ratio.value = 8; saida.connect(L); L.connect(ctx.destination); } catch (_) { ctx = null; } return !!ctx; }
    const passa = (g, v, seg) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + seg); }, lado = (s, p) => { if (!ctx.createStereoPanner) return s; const q = ctx.createStereoPanner(); q.pan.value = p; s.connect(q); return q; };
    function solta(k) { const c = camas[k]; delete camas[k]; passa(c.g, 0, 1.4); for (const s of c.s) try { s.stop(ctx.currentTime + 1.5); } catch (_) {} }
    function deita(k, g, v) { const G = ctx.createGain(), D = VOLTA[k.split('@')[0]], b = prontas[k.split('@')[0]], em = r() * b.duration; G.gain.value = 0; G.connect(saida); const s = [-.75, .75].map((p, i) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = v; lado(s, p).connect(G); s.start(0, (em + i * D[1]) % b.duration); return s; }); camas[k] = {s, g: G}; passa(G, g * .75, 1.8); }
    function poe() {
      if (!onde || !ctx || quieto()) return; const novo = onde.id + (onde.noite ? '*' : ''); if (novo === chave) return; chave = novo; const minha = ++vez, [L, E] = toca(onde.id, onde.noite), nome = ([k, , v]) => k + '@' + v, quer = L.map(nome); for (const k in camas) if (!quer.includes(k)) solta(k);
      relogio.forEach(clearTimeout); relogio = [];
      for (const c of L) { const k = nome(c); if (camas[k]) passa(camas[k].g, c[1] * .75, 1.4); else Promise.resolve(prontas[c[0]] || (prontas[c[0]] = pede('camada', c[0], sorte()).then(x => prontas[c[0]] = vivo && ctx ? buffer(x) : null))).then(b => { if (b && vivo && minha === vez && !camas[k]) deita(k, c[1], c[2]); }); }
      for (const [k, a, b, g] of E) { const marca = (x, y) => relogio.push(setTimeout(async () => { if (minha !== vez || !vivo) return; if (ctx.state === 'running') { const x = await pede('canto', k, sorte()); if (minha === vez && vivo && ctx.state === 'running') solo(buffer(x), g, entre(-.65, .65)); } marca(a, b); }, entre(x, y) * 1000)); marca(2, b * .6); }
    }
    function solo(b, g, p) { const s = ctx.createBufferSource(), G = ctx.createGain(); s.buffer = b; G.gain.value = g; lado(s, p).connect(G); G.connect(saida); s.start(); return {s, g: G, ate: ctx.currentTime + b.duration}; }
    // três de cada humor, prontas antes do primeiro toque; a que tocou é trocada por outra
    function ensaia() { if (!quem || !ctx || quieto() || falas.de === quem.join()) return; const de = quem.join(); falas = {de, bravo: [], carinho: []}; for (let i = 0; i < 3; i++) for (const h of ['bravo', 'carinho']) nova_(h); }
    function nova_(h) { const f = falas; pede('voz', ...quem, h, sorte()).then(x => { if (vivo && ctx && f === falas) f[h].push(buffer(x)); }); }
    const eu = {
      acorda() { if (!liga() || quieto()) return; if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(nada); } poe(); ensaia(); },
      lugar(id, noite) { onde = {id, noite: !!noite}; poe(); }, pet(especie, fase) { quem = [especie, fase]; ensaia(); },
      // uma voz por vez: a nova cala a anterior. Com `livre`, só fala se estiver calado: é assim que o carinho se repete enquanto dura
      voz(h, livre) { if (!ctx || quieto() || ctx.state !== 'running' || !falas[h] || !falas[h].length) return false; if (livre && fala && ctx.currentTime < fala.ate + (quem[0] === 'kitten' ? .02 : .55)) return false; eu.cala(.06); const b = falas[h].shift(); nova_(h); fala = solo(b, 1, 0); fala.humor = h; return true; },
      cala(seg = .3, h) { if (!fala || !ctx || (h && fala.humor !== h)) return; const f = fala; fala = null; if (ctx.currentTime >= f.ate) return; passa(f.g, 0, seg); try { f.s.stop(ctx.currentTime + seg + .02); } catch (_) {} },
      mudo(l) { mudo = !!l; eu.pausa(parado); },
      // mudo, ou aplicativo em segundo plano: o som para de verdade, sem gastar bateria
      pausa(l) { parado = !!l; if (!quieto()) return eu.acorda(); if (ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(nada); } },
      fim() { if (!vivo) return; vivo = false; vez++; relogio.forEach(clearTimeout); if (op) op.terminate(); pedidos = {}; if (!ctx) return; const c = ctx; passa(saida, 0, .15); setTimeout(() => { try { const p = c.close(); if (p && p.catch) p.catch(nada); } catch (_) {} }, 200); },
      estado: () => ({ctx: ctx ? ctx.state : 'sem', mudo, parado, camas: Object.keys(camas), chave, separado: !!op, prontas: falas.bravo ? [falas.bravo.length, falas.carinho.length] : [0, 0], fala: fala && ctx && ctx.currentTime < fala.ate ? fala.humor : ''}), saida: () => saida, ctx: () => ctx
    };
    return eu;
  }
  const api = {criar, camada, canto, voz, toca, semente, T, CAMADAS: Object.keys(VOLTA), CANTOS: Object.keys(CANTO), VOZES: Object.keys(VOZ)}; return api;
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_SOM;

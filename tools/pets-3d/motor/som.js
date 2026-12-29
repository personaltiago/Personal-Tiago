// Som do Brincar: silêncio com um canto de pássaro raro e distante, e a voz do pet, quando fica bravo e no carinho. Nenhum áudio gravado: tudo é calculado no aparelho, então não pesa no pacote nem depende de licença.
// É um som à parte do áudio do treino: não encosta no descanso, nos alarmes nem na música, e fecha junto com a tela.
//   canto(nome, sorte), voz(especie, fase, humor, sorte) → uma onda de 24 kHz · criar({mudo}) → {acorda, lugar, pet, voz, cala, mudo, pausa, fim}
// Os números das tabelas saíram de uma busca dentro da faixa de cada bicho, com um classificador treinado em gravações reais dizendo o que cada tentativa parece (prova/som.py).
const AP_PET_SOM = (function fabrica() {
  'use strict';
  const T = 24000, PI2 = Math.PI * 2, {sin, cos, exp, min, max, pow, tan, tanh, PI, round, sqrt} = Math, macio = e => e * e * (3 - 2 * e);
  const semente = s => () => ((s = (s * 48271) % 2147483647) / 2147483647), nova = seg => new Float32Array(seg * T | 0), ruido = (n, r) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; };
  const soma = (a, b, g = 1, em = 0) => { for (let i = 0, n = min(b.length, a.length - em); i < n; i++) a[i + em] += b[i] * g; return a; }, forca = x => { let s = 0; for (const v of x) s += v * v; return sqrt(s / x.length) || 1; }, nivela = (x, alvo) => { const g = alvo / forca(x); for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
  // filtro que aceita a frequência mudando no caminho. t: 0 passa-baixa, 1 passa-faixa, 2 passa-alta
  function filtra(x, t, f, q = .7) { const y = new Float32Array(x.length), m = typeof f === 'function', k = 1 / q; let a = 0, b = 0, g = 0, h = 0; for (let i = 0; i < x.length; i++) { if (!(i & 15) && (m || !i)) { g = tan(PI * min(m ? f(i / T) : f, T * .45) / T); h = 1 / (1 + g * (g + k)); } const c = x[i] - b, v = h * (a + g * c), w = b + g * v; a = 2 * v - a; b = 2 * w - b; y[i] = t === 1 ? v * k : t ? x[i] - k * v - w : w; } return y; }
  // longe: o canto chega sem os agudos e misturado às voltas dele nas árvores, para o pássaro ficar no fundo da paisagem e não dentro do celular
  function longe(x, grave = 700, eco = .5) { const y = nova(x.length / T + 1.3); soma(y, x, .55); for (let i = 1; i < 15; i++) soma(y, x, eco * pow(.8, i), (.023 * i + .0041 * i * i) * T | 0); return filtra(filtra(y, 0, 3600), 2, grave); }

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
  // mordida: a comida estala em caquinhos (ruído quebradiço) e a boca abafa. As mastigadas caem quando a boca do desenho fecha: .10 e .40 s depois da dentada
  function mordida(so, P, r) {
    const x = new Float32Array((so ? .30 : .74) * T | 0), e = new Float32Array(x.length);
    const fecha = (em, g, k) => { for (let i = 0, n = max(3, P.n * k | 0); i < n; i++) { const u = pow(r(), P.cedo), o = (em + u * P.dura * (.6 + .4 * k)) * T | 0, a = g * pow(r(), P.aspero) * (1 - .6 * u), s = P.seca * (.4 + 1.2 * r()) * T, N = s * 6 | 0; for (let j = 0; j < N && o + j < e.length; j++) e[o + j] += a * exp(-j / s) * min(1, j / 5); } };
    fecha(.004, 1, 1); if (!so) { fecha(.10, P.m1, .5); fecha(.40, P.m2, .8); }
    for (let i = 0; i < x.length; i++) x[i] = e[i] * (2 * r() - 1);
    // a boca abre entre uma mastigada e outra: estalinho molhado, de som que sobe
    const y = new Float32Array(x.length); if (!so) for (const em of [.245, .555]) { const o = em * T | 0, n = P.md * T | 0, z = new Float32Array(n); for (let i = 0; i < n; i++) z[i] = (r() * 2 - 1) * exp(-i / n * 4) * min(1, i / 24); const w = filtra(z, 1, t => P.M1 + (P.M2 - P.M1) * t / P.md, 5); for (let i = 0; i < n && o + i < y.length; i++) y[o + i] += w[i] * P.molha; }
    const a = filtra(x, 1, P.F1, P.q), b = filtra(x, 1, P.F2, P.q * 1.5), c = filtra(x, 0, P.abafa); for (let i = 0; i < x.length; i++) x[i] = a[i] + P.g2 * b[i] + P.g3 * c[i] + y[i];
    return x;
  }
  // bocejo: puxa o ar com a boca abrindo, solta num gemidinho que cai de tom e termina com a boca fechando
  function boceja(P, k, r) {
    const N = 1.62 * T | 0, x = new Float32Array(N), s = P.puxa * T | 0; let p = 0, j = 0;
    const abre = i => { const u = i / N; return u < .45 ? sin(PI / 2 * u / .45) : cos(PI / 2 * (u - .45) / .55); };
    for (let i = 0; i < N; i++) { if (!(i & 63)) j += (r() * 2 - 1 - j) * .08; const u = i / N;
      if (i < s) x[i] = (r() * 2 - 1) * P.ar * pow(sin(PI * i / s), 1.5);
      const o = i - s * .82; if (o > 0) { const v = o / (N - s * .82), f = k * (v < P.pico ? P.f0 + (P.f1 - P.f0) * sin(PI / 2 * v / P.pico) : P.f1 * pow(P.f2 / P.f1, pow((v - P.pico) / (1 - P.pico), .8))) * (1 + j * P.jit); p = (p + f / T) % 1; const g = p < P.ab ? sin(PI2 * p / P.ab) * (p > P.ab / 2 ? 1.6 : 1) : 0, e = min(1, v / .14) * pow(1 - v, P.some); x[i] += (g * (1 - P.so) + (r() * 2 - 1) * P.so * (P.so < 1 && p >= P.ab ? .3 : 1)) * e; } }
    const m = pow(k, .4), y = new Float32Array(N); [[P.F1a, P.F1b, P.q, 1], [P.F2a, P.F2b, P.q * 1.4, P.g2], [P.F3, P.F3, P.q * 1.6, P.g3]].forEach(([a, b, q, g]) => { const z = filtra(x, 1, t => m * (a + (b - a) * abre(t * T)), q); for (let i = 0; i < N; i++) y[i] += g * z[i]; });
    return y;
  }
  // pássaro: n notas de d segundos, cada uma escorregando de tom (sw, cu), com trinado (tr, tv)
  function ave(P, r) {
    const l = []; let t = .02, w = 0; for (let k = round(P.n); k--;) { const d = P.d * (1 + P.vd * (r() * 2 - 1)), f = P.f * (1 + P.sp * w); l.push([t, d, f, f * (1 + P.sw * (r() < P.sd ? 1 : -1)), .55 + .45 * r()]); t += d + P.gap * (1 + P.vd * (r() * 2 - 1)); w = max(-1, min(1, w * .5 + (r() * 2 - 1))); }
    const x = nova(t + .05); for (const [em, d, a, b, g] of l) { const N = d * T | 0, o = em * T | 0; let p = 0; for (let i = 0; i < N; i++) { const k = i / N; p += PI2 * a * pow(b / a, k) * (1 + P.cu * sin(PI * k)) * (1 + P.tr * sin(PI2 * P.tv * i / T)) / T; x[o + i] += (sin(p) + P.h * sin(2 * p) + P.h * P.h * sin(3 * p)) * g * min(1, k / P.at) * pow(1 - k, P.de); } } return longe(x);
  }

  const CANTO = {
    canta: {n: 5, d: .0765, gap: .0543, vd: .216, f: 3800, sp: .348, sw: .169, sd: .857, cu: .35, tr: .06, tv: 66.9, h: .208, at: .4, de: 1.28},
    pia: {n: 4, d: .0953, gap: .08, vd: .311, f: 4760, sp: .0271, sw: .0895, sd: .841, cu: .35, tr: .0327, tv: 70, h: .242, at: .147, de: .841},
    trina: {n: 13, d: .0511, gap: .0328, vd: .2, f: 4790, sp: .0552, sw: .12, sd: .873, cu: .346, tr: .000488, tv: 38.6, h: .131, at: .34, de: 1.38},
    coruja: {d: .362, n: 2, gap: .286, alt: .996, ga: .676, f0: 320, f1: 379, f2: 300, v: .27, jit: .049, sub: .017, ab: .8, so: .192, am: 45, ad: .082, F1: 342, F2: 711, F3: 1200, q: 5.74, g2: .0257, g3: .0168, at: .165, re: .554, co: 7820}
  };
  // [garganta, força]; mais de uma, uma depois da outra. Gato: ronrona; bravo, resmunga. Lobo: latidinho alegre; bravo, rosna. Capivara: ronco baixinho; brava, grunhe. As de nome com número são as outras opções da demonstração
  const VOZ = {
    kitten: {carinho: [[{d: .75, n: 3, gap: 0, alt: 1.04, ga: .584, f0: 25.7, f1: 25.9, f2: 25.7, v: .529, jit: .0728, sub: .447, ab: 1, so: .95, am: 29.3, ad: .355, F1: 434, F2: 1010, F3: 4000, q: 4.37, g2: .97, g3: .351, at: .344, re: .46, co: 2690}, .10]],
      bravo: [[{d: .983, n: 1, gap: .03, alt: 1, ga: 1, f0: 263, f1: 713, f2: 338, v: .275, jit: .162, sub: 0, ab: .3, so: .2, am: 19.2, ad: .6, F1: 832, F2: 2570, F3: 5340, q: 4.03, g2: .211, g3: .8, at: .319, re: .599, co: 6500}, .11]]},
    wolf: {carinho: [[{d: .17, n: 2, gap: .251, alt: 1.03, ga: .95, f0: 264, f1: 550, f2: 240, v: .616, jit: .0734, sub: .284, ab: .3, so: .45, am: 22.5, ad: .103, F1: 774, F2: 1320, F3: 3500, q: 4.91, g2: .386, g3: .114, at: .05, re: .674, co: 2500}, .07]],
      carinho2: [[{d: .18, n: 3, gap: .196, alt: 1.06, ga: .7, f0: 800, f1: 1040, f2: 541, v: .278, jit: .0754, sub: .144, ab: .6, so: .439, am: 41.3, ad: .0754, F1: 1210, F2: 2230, F3: 4200, q: 5, g2: 1.04, g3: .701, at: .337, re: .594, co: 3490}, .06]],
      carinho3: [[{d: .17, n: 2, gap: .251, alt: 1.03, ga: .95, f0: 264, f1: 550, f2: 240, v: .616, jit: .0734, sub: .284, ab: .3, so: .45, am: 22.5, ad: .103, F1: 774, F2: 1320, F3: 3500, q: 4.91, g2: .386, g3: .114, at: .05, re: .674, co: 2500}, 0]],
      bravo: [[{d: 1.01, n: 1, gap: .03, alt: 1, ga: 1, f0: 63.6, f1: 131, f2: 78.7, v: .724, jit: .315, sub: .402, ab: .61, so: .0664, am: 32.3, ad: .254, F1: 496, F2: 1350, F3: 3020, q: 5, g2: .363, g3: .49, at: .05, re: .258, co: 3040}, .13]]},
    capybara: {carinho: [[{d: .573, n: 2, gap: .0319, alt: 1.08, ga: .881, f0: 21, f1: 22.2, f2: 15.2, v: .709, jit: .111, sub: .6, ab: .813, so: .646, am: 34.5, ad: .6, F1: 454, F2: 1060, F3: 3000, q: 4.51, g2: .719, g3: .444, at: .288, re: .519, co: 2330}, .09]],
      carinho2: [[{d: .22, n: 3, gap: .0898, alt: .978, ga: .739, f0: 110, f1: 170, f2: 80, v: .515, jit: .35, sub: .249, ab: .821, so: .478, am: 23.9, ad: .579, F1: 423, F2: 979, F3: 2890, q: 4.98, g2: 1.03, g3: .644, at: .374, re: .531, co: 1800}, .06]],
      bravo: [[{d: .288, n: 2, gap: .11, alt: 1, ga: .724, f0: 119, f1: 176, f2: 98, v: .251, jit: .326, sub: .553, ab: .9, so: .6, am: 24.8, ad: .499, F1: 469, F2: 1360, F3: 3100, q: 5, g2: 1.17, g3: .431, at: .15, re: .52, co: 2200}, .11]],
      bravo2: [[{d: 1, n: 1, gap: .03, alt: 1, ga: 1, f0: 86.8, f1: 118, f2: 85.2, v: .517, jit: .31, sub: 0, ab: .662, so: .163, am: 33, ad: .344, F1: 468, F2: 768, F3: 2490, q: 4.54, g2: 1.19, g3: .71, at: .228, re: .18, co: 2300}, .11]],
      bravo3: [[{d: .4, n: 2, gap: .179, alt: .897, ga: .724, f0: 35.2, f1: 99.2, f2: 36.7, v: .25, jit: .208, sub: .588, ab: .901, so: .609, am: 30.7, ad: .000491, F1: 400, F2: 1180, F3: 3710, q: 4.07, g2: .914, g3: .42, at: .143, re: .526, co: 3600}, .11]]}
  };
  const BOCA = {
    come: {n: 69, cedo: .93, dura: .17, aspero: 2.37, seca: .0015, F1: 1790, F2: 3560, q: 1.41, g2: 1.11, g3: .4, abafa: 1000, m1: .7, m2: .69, md: .1, M1: 897, M2: 1050, molha: .67},
    come2: {n: 44, cedo: .87, dura: .18, aspero: 2.49, seca: .0028, F1: 300, F2: 3120, q: .84, g2: 1.2, g3: 0, abafa: 6000, m1: .59, m2: .5, md: .0954, M1: 872, M2: 1090, molha: .46},
    boceja: {puxa: .38, ar: .57, pico: .12, f0: 463, f1: 661, f2: 256, jit: .25, ab: .5, so: .23, some: .88, F1a: 421, F1b: 1110, F2a: 1080, F2b: 1900, F3: 3340, q: 4.5, g2: .37, g3: .31}
  };
  function canto(nome, r) { const P = CANTO[nome]; return borda(nivela(P.sw === undefined ? longe(garganta(P, r), 80, .05) : ave(P, r), .02)); }
  function borda(x) { for (let i = 0, n = x.length, c = T * .012; i < n; i++) x[i] *= min(1, i / 60, (n - 1 - i) / c); return x; } // começa e acaba em zero: sem estalo
  // o filhote fala mais fino e um pouco mais curto. O ronronar quase não muda de passo com a idade: muda a boca. O gatinho bravo sobe pouco: mais fino, parece bebê chorando
  const FASE = {baby: 1.55, teen: 1.22, adult: 1};
  // sons da boca, iguais para todos: o bocejo só muda de tom com o bicho e a idade; a mordida, nem isso. Pegar a bola é uma dentada só, mais baixa
  const TOM = {kitten: 1.35, wolf: 1, capybara: .95}, DEBOCA = /^(come|pega|boceja)/;
  function boca(especie, fase, h, r) {
    if (h.startsWith('boceja')) return borda(nivela(boceja(BOCA[h], TOM[especie] * pow(FASE[fase] || 1, .5) * (.96 + .08 * r()), r), .06));
    const so = h.startsWith('pega'), x = mordida(so, BOCA[h.replace('pega', 'come')], r), alto = x.reduce((m, v) => max(m, v, -v), 1e-6), g = (so ? .16 : .30) / alto; for (let i = 0; i < x.length; i++) x[i] *= g; return borda(x);
  }
  function voz(especie, fase, humor, r) {
    if (DEBOCA.test(humor)) return boca(especie, fase, humor, r);
    // bufada é sopro: quase não muda com o tamanho do corpo
    const k = pow(FASE[fase] || 1, humor === 'bravo3' ? .15 : 1), partes = VOZ[especie][humor].map(([P, g]) => { const Q = {...P, d: P.d * pow(k, -.2)}, t = P.f1 < 40 ? pow(k, .2) : pow(k, especie === 'kitten' ? .35 : humor.startsWith('carinho') ? .6 : 1) * (.96 + .08 * r()), b = pow(k, P.f1 < 40 ? .2 : humor.startsWith('carinho') ? .3 : .45); for (const c of ['f0', 'f1', 'f2']) Q[c] *= t; for (const c of ['F1', 'F2', 'F3']) Q[c] = min(9500, Q[c] * b); return borda(nivela(garganta(Q, r), g)); });
    const x = new Float32Array(partes.reduce((s, p) => s + p.length, 0)); let em = 0; for (const p of partes) { x.set(p, em); em += p.length; } return x;
  }

  // ---------------- o que aparece em cada lugar: nada toca o tempo todo. De 25 a 70 segundos entre um canto e outro. De noite, só a coruja; no mar, só um pio
  const CANTAM = {'home-beach': ['pia'], 'home-snow': ['pia'], 'home-bamboo': ['trina', 'pia'], 'home-forest': ['canta', 'trina', 'pia']}, PAUSA = [25, 70];
  const toca = (id, noite) => noite || id === 'home-night' ? ['coruja'] : CANTAM[id] || ['pia', 'canta'];

  function criar({mudo = false} = {}) {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext, r = semente(1 + Date.now() % 1e9), nada = () => {}, entre = (a, b) => a + (b - a) * r();
    let ctx = null, saida = null, onde = null, chave = '', vivo = true, parado = false, relogio = 0, cantos = 0, mordidas = 0, opcao = {}, fala = null, vez = 0, quem = null, falas = {}, op = null, pedidos = {}, n = 0; const quieto = () => mudo || parado;
    // as ondas são calculadas fora da tela, para o desenho não engasgar; onde isso não existe, aqui mesmo
    function pede(f, ...a) {
      const aqui = () => new Promise(ok => setTimeout(() => ok(api[f](...a.slice(0, -1), semente(a[a.length - 1]))), 30));
      if (op === null) { try { const u = URL.createObjectURL(new Blob([`const A=(${fabrica})(),s=A.semente;onmessage=e=>{const [n,f,a]=e.data,x=A[f](...a.slice(0,-1),s(a[a.length-1]));postMessage([n,x],[x.buffer])}`], {type: 'text/javascript'})); op = new Worker(u); URL.revokeObjectURL(u); op.onmessage = e => { const p = pedidos[e.data[0]]; delete pedidos[e.data[0]]; if (p) p.ok(e.data[1]); }; op.onerror = e => { if (e.preventDefault) e.preventDefault(); op = false; for (const k in pedidos) { const p = pedidos[k]; delete pedidos[k]; p.aqui().then(p.ok); } }; } catch (_) { op = false; } }
      return op ? new Promise(ok => { pedidos[++n] = {ok, aqui}; op.postMessage([n, f, a]); }) : aqui();
    }
    const sorte = () => 1 + (r() * 2e9 | 0), buffer = x => { const b = ctx.createBuffer(1, x.length, T); b.getChannelData(0).set(x); return b; };
    // só existe se o som estiver ligado: mudo, nada é criado nem calculado
    function liga() { if (ctx || !C || quieto() || !vivo) return !!ctx; try { ctx = new C(); ctx.onstatechange = () => { if (vivo && ctx) poe(); }; saida = ctx.createGain(); saida.gain.value = 1.6; const L = ctx.createDynamicsCompressor(); L.threshold.value = -9; L.ratio.value = 8; saida.connect(L); L.connect(ctx.destination); } catch (_) { ctx = null; } return !!ctx; }
    const passa = (g, v, seg) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + seg); }, lado = (s, p) => { if (!ctx.createStereoPanner) return s; const q = ctx.createStereoPanner(); q.pan.value = p; s.connect(q); return q; };
    // o primeiro canto vem entre 6 e 12 segundos, para se saber que o som está ligado; depois, raro
    function poe() { if (!onde || !ctx || quieto() || ctx.state !== 'running') return; /* a espera só conta com o som ligado de fato, depois do primeiro toque */ const novo = onde.id + (onde.noite ? '*' : ''); if (novo === chave) return; chave = novo; marca(++vez, 6, 12); }
    function marca(minha, a, b) { clearTimeout(relogio); relogio = setTimeout(async () => { if (minha !== vez || !vivo) return; if (ctx.state === 'running') { const L = toca(onde.id, onde.noite), x = await pede('canto', L[r() * L.length | 0], sorte()); if (minha === vez && vivo && ctx.state === 'running') { solo(buffer(x), entre(.7, 1), entre(-.7, .7)); cantos++; } } if (minha === vez && vivo) marca(minha, ...PAUSA); }, entre(a, b) * 1000); }
    function solo(b, g, p) { const s = ctx.createBufferSource(), G = ctx.createGain(); s.buffer = b; G.gain.value = g; lado(s, p).connect(G); G.connect(saida); s.start(); return {s, g: G, ate: ctx.currentTime + b.duration}; }
    // três de cada humor, prontas antes do primeiro toque; a que tocou é trocada por outra
    function ensaia() { if (!quem || !ctx || quieto() || falas.de === quem.join()) return; const de = quem.join(); falas = {de, bravo: [], carinho: [], boceja: [], come: [], pega: []}; for (let i = 0; i < 3; i++) for (const h of ['bravo', 'carinho', 'come', 'boceja', 'pega']) if (i < 2 || h !== 'boceja') nova_(h); }
    function nova_(h) { const f = falas; pede('voz', ...quem, h + (opcao[(DEBOCA.test(h) ? 'todos' : quem[0]) + h] || ''), sorte()).then(x => { if (vivo && ctx && f === falas) f[h].push(buffer(x)); }); }
    const eu = {
      acorda() { if (!liga() || quieto()) return; if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(nada); } poe(); ensaia(); },
      lugar(id, noite) { onde = {id, noite: !!noite}; poe(); }, pet(especie, fase) { quem = [especie, fase]; ensaia(); },
      // uma voz por vez: a nova cala a anterior. Com `livre`, só fala se estiver calado: é assim que o carinho se repete enquanto dura
      voz(h, livre) { if (!ctx || quieto() || ctx.state !== 'running' || !falas[h] || !falas[h].length) return false; if (livre && fala && ctx.currentTime < fala.ate + ({kitten: .02, wolf: 2.2}[quem[0]] || .55)) return false; eu.cala(.06); const b = falas[h].shift(); nova_(h); fala = solo(b, 1, 0); fala.humor = h; return true; },
      // mordida: som curto, por cima da voz, sem calar o carinho de quem come
      morde(h) { if (!ctx || quieto() || ctx.state !== 'running' || !falas[h] || !falas[h].length) return false; const b = falas[h].shift(); nova_(h); solo(b, entre(.8, 1), 0); mordidas++; return true; },
      cala(seg = .3, h) { if (!fala || !ctx || (h && fala.humor !== h)) return; const f = fala; fala = null; if (ctx.currentTime >= f.ate) return; passa(f.g, 0, seg); try { f.s.stop(ctx.currentTime + seg + .02); } catch (_) {} },
      // opções de voz da demonstração: escolhe e já toca, com qualquer pet na tela
      prova(especie, h, qual, calado) { opcao[especie + h] = qual; falas = {}; ensaia(); if (calado) return true; if (!liga() || quieto()) return false; eu.acorda(); pede('voz', especie === 'todos' ? quem ? quem[0] : 'capybara' : especie, quem ? quem[1] : 'adult', h + qual, sorte()).then(x => { if (vivo && ctx) { eu.cala(.06); fala = solo(buffer(x), 1, 0); fala.humor = h; } }); return true; },
      canta() { if (!liga() || quieto()) return false; eu.acorda(); const L = toca(onde.id, onde.noite); pede('canto', L[r() * L.length | 0], sorte()).then(x => { if (vivo && ctx) solo(buffer(x), .85, .4); }); return true; },
      mudo(l) { mudo = !!l; eu.pausa(parado); },
      // mudo, ou aplicativo em segundo plano: o som para de verdade, sem gastar bateria
      pausa(l) { parado = !!l; if (!quieto()) return eu.acorda(); if (ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(nada); } },
      fim() { if (!vivo) return; vivo = false; vez++; clearTimeout(relogio); if (op) op.terminate(); pedidos = {}; if (!ctx) return; const c = ctx; passa(saida, 0, .15); setTimeout(() => { try { const p = c.close(); if (p && p.catch) p.catch(nada); } catch (_) {} }, 200); },
      estado: () => ({ctx: ctx ? ctx.state : 'sem', mudo, parado, cantos, mordidas, chave, separado: !!op, prontas: falas.bravo ? [falas.bravo.length, falas.carinho.length] : [0, 0], fala: fala && ctx && ctx.currentTime < fala.ate ? fala.humor : ''}), saida: () => saida, ctx: () => ctx
    };
    return eu;
  }
  const api = {criar, canto, voz, toca, semente, T, CANTOS: Object.keys(CANTO), VOZES: Object.keys(VOZ)}; return api;
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_SOM;

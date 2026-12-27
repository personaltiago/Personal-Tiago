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
    shades: {onde: 'olhos', aj: {kitten: [0, 0, 1.02, 0], 'kitten/baby': [0, 0, 1.10, 0], 'wolf/baby': [0, .02, 1.10, 0], 'wolf/teen': [0, .02, 1.04, 0], capybara: [0, 0, 1, 0], 'capybara/baby': [0, 0, .94, 0]}},
    straw:  {onde: 'cabeca', orelhas: .06, aj: {kitten: [0, -.06, 1.0, 0], 'kitten/baby': [-.08, -.05, 1.0, .03], wolf: [-.07, .05, .96, .03], 'wolf/adult': [.02, .0, .92, 0], capybara: [-.03, .08, .96, 0], 'capybara/baby': [-.10, .27, .92, .02], 'capybara/adult': [.0, .24, .86, .10]}},
    glasses:{onde: 'olhos', aj: {kitten: [0, 0, 1.02, 0], 'kitten/baby': [0, 0, 1.06, 0], 'wolf/baby': [0, .02, 1.06, 0], 'wolf/teen': [0, .02, 1.02, 0], capybara: [0, 0, 1, 0], 'capybara/baby': [0, 0, .96, 0]}},
    scarf:  {onde: 'colar', linha: .20, ponta: .46, aj: {kitten: [0, .02, 1.14, 0], wolf: [0, .02, 1.12, 0], capybara: [0, .02, 1.12, 0], 'capybara/adult': [-.04, .02, 1.10, 0]}},
    bandana:{onde: 'colar', linha: .12, ponta: .40, aj: {}},
    bowtie: {onde: 'colar', linha: .17, ponta: .38, aj: {kitten: [0, 0, 1.10, 0], wolf: [0, 0, 1.10, 0], capybara: [0, 0, 1.06, 0]}},
    medal:  {onde: 'colar', linha: .14, ponta: .28, aj: {'capybara/baby': [0, .06, .80, 0]}}
  };
  // centro das lentes no render dos óculos, em unidades da cabeça: [esquerda, direita, altura]
  // na capivara adulta de pé, a de lá fica na beira do rosto: distância até ela, em unidades da cabeça
  const PERFIL = [.735, .075], LENTE = {f: [-.50, .50, .068], c: [-.115, .849, -.034], p: [-.002, .925, .072]};
  const PANO = {f: [[-.99, .385], [-.50, .608], [0, .638], [.49, .608], [.99, .389]], c: [[-.898, .381], [-.464, .509], [-.018, .55], [.417, .556], [.863, .429]], p: [[-.804, .353], [-.393, .486], [.018, .556], [.428, .615], [.851, .535]]}; // o meio do pano da faixa, da ponta esquerda à direita
  // onde a faixa sai de baixo da orelha de cá e onde some na testa do lado de lá: nas outras poses vem no esqueleto; na adulta de pé, medido em cada desenho
  const FAIXA = {original: [.605, .124, .840, .123], chocolate: [.585, .142, .826, .134], sand: [.578, .146, .820, .134], ash: [.588, .140, .830, .130], ivory: [.583, .144, .822, .132]};
  const vista = (chave, id) => (id === 'shades' || id === 'glasses') && /^capybara\/.*\/play$/.test(chave) || chave.startsWith('capybara/adult') ? 'p' : chave.startsWith('capybara') ? 'c' : 'f';
  const medida = (r, chave) => { const [esp, fase, cor, pose] = chave.split('/'); return r.faixa || !pose && esp === 'capybara' && fase === 'adult' && FAIXA[cor]; };
  // onde a faixa medida aperta a testa: do meio do pano para cima. Os óculos não aparecem ali (nem além da ponta de lá, quando o focinho está para cima)
  function testa(pet, chave) { if (!medida(pet.r, chave)) return null; const q = base(pet, chave, PECA.band), c = Math.cos(q.a), z = Math.sin(q.a), L = PANO[vista(chave, 'band')], n = L.length - 1; return [...L, ...(pet.r.focinho ? [[L[n][0], -2], [3, -2], [3, 2]] : [[L[n][0], 2]]), [L[0][0], 2]].map(([a, b]) => [q.x + q.s * (a * c - b * z), q.y + q.s * (a * z + b * c)]); }
  // de focinho para cima, a lente de lá fica atrás do focinho
  const focinho = pet => { const f = pet.r.focinho, L = []; if (f) for (let i = 0; i < f.length; i += 2) L.push([(f[i] - pet.r.meio) * pet.r.lado, pet.r.chao - f[i + 1]]); return f && L; };
  // na mesma cabeça erguida, a aba do chapéu termina na orelha de lá
  const alem = pet => { if (!pet.r.focinho) return null; const x = Math.max(...pet.medidas.orelhas.map(o => o.base[0])) + .015; return [[x, -2], [3, -2], [3, 2], [x, 2]]; };
  // base do encaixe no espaço do pet: {x, y, s, a}
  function base(pet, chave, peca) {
    const r = pet.r, m = pet.medidas, [esp, fase, , pose] = chave.split('/'), aj = pose && peca.aj[esp + '/' + fase + '/' + pose] || peca.aj[esp + '/' + fase] || peca.aj[esp] || [0, 0, 1, 0], P = (u, v) => [(u - r.meio) * r.lado, r.chao - v];
    let x, y, s, a;
    const f = peca.tinge && medida(r, chave);
    if (f) { const [p, q] = [P(f[0], f[1]), P(f[2], f[3])], [[i, j], , , , [m, n]] = PANO[vista(chave, 'band')]; s = Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.hypot(m - i, n - j); a = Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.atan2(n - j, m - i); return {x: p[0] - s * (i * Math.cos(a) - j * Math.sin(a)), y: p[1] - s * (i * Math.sin(a) + j * Math.cos(a)), s, a}; }
    if (peca.onde === 'colar') { [x, y] = P(r.g3[0], r.g3[1]); s = r.g3[2]; a = r.g3[3]; }
    else { [x, y] = P(r.h3[0], r.h3[1]); s = r.h3[2]; a = r.h3[3]; }
    if (peca.onde === 'orelha') { const o = m.orelhas.slice().sort((p, q) => p.base[0] - q.base[0])[0]; x = mistura(o.base[0], o.ponta[0], .02) + s * .10; y = mistura(o.base[1], o.ponta[1], .02) + s * .02; a += .22; s *= .62; }
    if (peca.onde === 'olhos') { const o = m.olhos.map(e => e.c).sort((p, q) => p[0] - q[0]), k = Math.cos(a), t = Math.sin(a), [p, q] = r.lentes ? [P(r.lentes[0], r.lentes[1]), P(r.lentes[2], r.lentes[3])] : o.length > 1 ? o : [o[0], [o[0][0] + s * (PERFIL[0] * k - PERFIL[1] * t), o[0][1] + s * (PERFIL[0] * t + PERFIL[1] * k)]], d = Math.hypot(q[0] - p[0], q[1] - p[1]); x = (p[0] + q[0]) / 2; y = (p[1] + q[1]) / 2; a = Math.atan2(q[1] - p[1], q[0] - p[0]); s = d; }
    // colarinho: a peça desce até a linha em que a cabeça passa por cima do peito, para o queixo nunca cobrir o laço ou a medalha
    if (peca.onde === 'colar') { const g = r.v.peito || r.v.gola, q = []; for (let i = 0; i < g.length; i += 2) q.push([g[i], g[i + 1]]); q.sort((p, k) => p[0] - k[0]); y = r.chao - M.linha(q.flat(), r.g3[0]) - peca.linha * s; }
    s *= aj[2]; a += aj[3]; const c = Math.cos(a), z = Math.sin(a), leva = (dx, dy) => { x += s * (dx * c - dy * z); y += s * (dx * z + dy * c); };
    if (peca.onde === 'olhos') { const l = LENTE[vista(chave, 'shades')]; s /= l[1] - l[0]; leva(-(l[0] + l[1]) / 2, -l[2]); }
    leva(aj[0], aj[1]); return {x, y, s, a};
  }
  // peça: malha 8x8 presa à cabeça (rígida) ou ao peito (acompanha o pelo). fig: {img, b:[x0,y0,x1,y1] em unidades da cabeça}
  const noPeito_ = p => p.onde === 'colar';
  function encaixa(pet, chave, id, fig, fonte, comFaixa) {
    const peca = PECA[id], q = base(pet, chave, peca), [a0, b0, a1, b1] = fig.b, n = noPeito_(peca) ? 12 : 8, tot = (n + 1) * (n + 1), pos = new Float32Array(tot * 2), uv = new Float32Array(tot * 2), P = new Float32Array(tot * 8), idx = [], c = Math.cos(q.a), z = Math.sin(q.a), noPeito = peca.onde === 'colar';
    const r = pet.r, gola = []; if (noPeito) { const g = r.v.peito || r.v.gola; for (let i = 0; i < g.length; i += 2) gola.push([g[i], g[i + 1]]); gola.sort((p, k) => p[0] - k[0]); }
    const plana = gola.flat(), lim = vista(chave) === 'p' ? [.70, .82] : [.96, .96], puxa = a => { if (!noPeito) return 0; const m = a < 0 ? lim[0] : lim[1], e = Math.min(1.1, Math.abs(a) / m), A = Math.sign(a) * m, x = q.x + q.s * A, y = r.chao - M.linha(plana, r.meio + x * r.lado), alto = ((y - q.y) * c - (x - q.x) * z) / q.s; return limita(alto + .10 - peca.ponta, 0, .7) * Math.pow(suave(.12, 1, e), 1.2); }; // pontas da coleira sobem até a linha da gola e somem sob o queixo
    for (let j = 0, i = 0; j <= n; j++) for (let k = 0; k <= n; k++, i++) {
      const a = mistura(a0, a1, k / n), b = mistura(b1, b0, j / n) + puxa(a); pos[i * 2] = q.x + q.s * (a * c - b * z); pos[i * 2 + 1] = q.y + q.s * (a * z + b * c); uv[i * 2] = k / n; uv[i * 2 + 1] = j / n;
      if (noPeito) M.pesos(P, i * 8, pos[i * 2], pos[i * 2 + 1], 'CO', null, pet.r, pet.medidas); else { P[i * 8 + 1] = 1; P[i * 8 + 5] = peca.onde === 'olhos' ? .92 : .25; }
      if (j < n && k < n) { const w = n + 1; idx.push(i, i + 1, i + w, i + 1, i + w + 1, i + w); }
    }
    return {k: 'AC', n: tot, pos, uv, P, idx: new Uint16Array(idx), sai: new Float32Array(tot * 4), img: apara(pet, chave, peca, q, fig, fonte, peca.onde === 'olhos' ? [comFaixa && testa(pet, chave), focinho(pet)] : peca.onde === 'cabeca' && !peca.tinge && [alem(pet)]), tinge: !!peca.tinge, peito: noPeito, id};
  }
  // recorta a peça para o bicho: orelha na frente, sombra só onde existe pelo e pontas da coleira escondidas nos tufos
  function apara(pet, chave, peca, q, fig, fonte, some) {
    const [a0, b0, a1, b1] = fig.b, w = fig.img.naturalWidth || fig.img.width, h = fig.img.naturalHeight || fig.img.height, t = M.tela(w, h), g = t.getContext('2d', {willReadFrequently: true}), c = Math.cos(q.a), z = Math.sin(q.a); g.drawImage(fig.img, 0, 0, w, h);
    const X = p => { const dx = (p[0] - q.x) / q.s, dy = (p[1] - q.y) / q.s, a = dx * c + dy * z, b = -dx * z + dy * c; return [(a - a0) / (a1 - a0) * w, (b1 - b) / (b1 - b0) * h]; };
    let pelo = null; if (fonte) {
      const r = pet.r, O = X([(0 - r.meio) * r.lado, r.chao]), U = X([(1 - r.meio) * r.lado, r.chao]), V = X([(0 - r.meio) * r.lado, r.chao - 1]), s = M.tela(w, h), k = s.getContext('2d', {willReadFrequently: true}); k.setTransform(U[0] - O[0], U[1] - O[1], V[0] - O[0], V[1] - O[1], O[0], O[1]); k.drawImage(fonte, 0, 0, 1, 1); pelo = s;
      const S = k.getImageData(0, 0, w, h).data, I = g.getImageData(0, 0, w, h), D = I.data, haste = peca.onde === 'olhos' && vista(chave, 'shades') !== 'f' ? (LENTE[vista(chave, 'shades')][0] - .36 - a0) / (a1 - a0) * w : -1;
      const ponta = x => peca.onde === 'colar' && Math.abs(x / w * (a1 - a0) + a0) > .5; // tira da coleira não passa do contorno do pelo
      // de perfil, nas outras poses, o peito passa da peça e mostra o que o contorno do pescoço esconde em pé: a sombra da fita de lá, que acaba de repente, e a alça da gravata, que sai de trás do laço
      const pose = chave.split('/').length > 3, novo = pose && vista(chave) === 'p', A = x => x / w * (a1 - a0) + a0, B = y => b1 - y / h * (b1 - b0), alca = novo && peca === PECA.bowtie ? (x, y) => Math.max(suave(.195, .225, B(y)) * suave(.74, .78, A(x)), suave(.860, .874, A(x)) * suave(.04, .10, B(y))) : null;
      // a figura dos óculos, do cachecol e do chapéu de palha corta a sombra na borda, e no pelo branco o corte vira um risco reto: nas outras poses a sombra se desfaz entre a peça e a borda
      const maior = y => { let m = 0; for (let x = 0; x < w; x++) m = Math.max(m, D[(y * w + x) * 4 + 3]); return m; }, folga = (y, passo) => { if (!pose || maior(y) <= 8) return 0; let k = 1; while (k < h && maior(y + k * passo) < 235) k++; return Math.min(k, .16 * w / (a1 - a0)); }, cima = folga(0, 1), baixo = folga(h - 1, -1), resta = []; // quanto da sombra fica em cada ponto
      if (novo && peca === PECA.medal) resta.push((x, y) => 1 - suave(.40, .48, A(x)) * suave(-.50, -.36, B(y)));
      if (cima) resta.push((x, y) => suave(0, cima, y)); if (baixo) resta.push((x, y) => suave(0, baixo, h - 1 - y));
      if (pose && peca.onde === 'olhos' && vista(chave, 'shades') === 'f') resta.push(x => 1 - suave(.84, .99, Math.abs(A(x)))); // de frente, a sombra das hastes acaba num corte em pé
      for (let i = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (D[i + 3]) { if (alca) D[i + 3] *= 1 - alca(x, y); if (resta.length && D[i + 3] < 235 && Math.max(D[i], D[i + 1], D[i + 2]) < 60) for (const f of resta) D[i + 3] *= f(x, y); const fora = 1 - S[i + 3] / 255; if (fora > .02) { const claro = Math.max(D[i], D[i + 1], D[i + 2]); if (x < haste || ponta(x)) D[i + 3] *= 1 - fora; else if (D[i + 3] < 235 && claro < 60) D[i + 3] *= 1 - fora * limita((60 - claro) / 30, 0, 1); } }
      g.putImageData(I, 0, 0);
    }
    g.globalCompositeOperation = 'destination-out'; for (const L of some || []) if (L) { g.beginPath(); L.map(X).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); }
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
    const r = Math.round(u * .09), T = new Float32Array(n), B = new Float32Array(n), passa = (de, para, tam, passo, linhas, salto) => { for (let l = 0; l < linhas; l++) { let s = 0, q = 0; const em = i => de[l * salto + i * passo]; for (let i = 0; i <= r && i < tam; i++) { s += em(i); q++; } for (let i = 0; i < tam; i++) { para[l * salto + i * passo] = s / q; if (i + r + 1 < tam) { s += em(i + r + 1); q++; } if (i - r >= 0) { s -= em(i - r); q--; } } } };
    for (let i = 0; i < n; i++) T[i] = D[i * 4 + 3] > 8 || P[i * 4 + 3] < 128 ? 1 : 0; passa(T, B, w, 1, h, w); passa(B, T, h, w, w, 1);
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

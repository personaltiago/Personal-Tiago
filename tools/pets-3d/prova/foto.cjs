// Fotografa os bichos em qualquer pose e ângulo, com a luz da demonstração.
//   node prova/foto.cjs saida.png '{"lado":600,"cols":3,"cel":[{"b":"capybara/adult","v":[giro,altura],"r":"return {senta:1}","t":3,"p":"original"}]}'   (ou @arquivo.json)
const {chromium} = require('playwright'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const [saida, opt] = process.argv.slice(2), o = Object.assign({lado: 600, cols: 3, alto: 5.4, cy: 2.3, tex: 2048, fundo: [.545, .635, .765]}, JSON.parse(opt[0] === '@' ? fs.readFileSync(opt.slice(1), 'utf8') : opt));
const TY = {'<f4': 'Float32Array', '|u1': 'Uint8Array', '<u2': 'Uint16Array', '<i2': 'Int16Array', '|i1': 'Int8Array'}, DIR = o.dados || path.join(R, 'dados/corpos');
(async () => {
  const M = {}; for (const c of o.cel) if (!M[c.b]) { const f = path.join(DIR, c.b.replace('/', '_')); M[c.b] = [JSON.parse(fs.readFileSync(f + '.json', 'utf8')), fs.readFileSync(f + '.bin').toString('base64')]; }
  const W = o.lado * o.cols, A = o.lado * Math.ceil(o.cel.length / o.cols), nav = await chromium.launch({args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await nav.newPage({viewport: {width: W, height: A}});
  p.on('pageerror', e => console.log('ERRO', e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'log' || (/WebGL/.test(m.text()) && !/ReadPixels/.test(m.text()))) console.log(m.text().slice(0, 1500)); });
  await p.setContent(`<body style="margin:0"><canvas id=c width=${W} height=${A} style="display:block"></canvas>`); for (const x of ['corpo.js', 'pintores.js', 'caras.js', 'mexe.js', 'luz.js', 'traje.js']) await p.addScriptTag({path: path.join(R, 'motor', x)});
  await p.evaluate(([MM, o, TY]) => {
    const g = c.getContext('webgl', {antialias: true, depth: true, preserveDrawingBuffer: true, premultipliedAlpha: true}), C = AP_PET_CORPO.criar(g, AP_PET_PINTORES), X = AP_PET_MEXE, pr = {}, tx = {};
    for (const k in MM) { const [H, b] = MM[k], s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const m = {...H, campos: {}}; for (const [q, w] of Object.entries(H.campos)) m.campos[q] = new globalThis[TY[w.t]](u.buffer, w.o, w.q); pr[k] = C.carrega(m); }
    for (const q of o.cel) { const [e, f] = q.b.split('/'); q.cara = {...AP_PET_CARAS.de(e, f, q.p || 'original'), ...(q.cara || {})}; const k = q.b + (q.p || ''); q.tex = tx[k] || (tx[k] = C.pinta(pr[q.b], e, q.cara, o.tex)); }
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, c.width, c.height); g.clearColor(...o.fundo, 1); g.clear(16640); const dt = 1 / 90;
    o.cel.forEach((q, i) => { const M = pr[q.b], m = M.m, bi = X.criar(m), rot = new Function('t', 'e', 'bi', 'X', 'S', 'm', q.r || 'return {}'), S = {}; let k = {}, t = 0; const T = q.t ?? 2.5; while (t < T) { k = rot(t, bi.e, bi, X, S, m) || {}; k.v = k.v || 0; k.w = k.w || 0; k.corre = k.corre || 0; bi.passa(dt, k); t += dt; }
      const L = o.lado, w = q.v || [30, 8], cam = AP_PET_LUZ.camera({giro: w[0], altura: w[1], alvo: [q.cx || 0, q.cy ?? o.cy, q.cz || 0], alto: q.alto || o.alto, dist: 22, prop: 1}), luz = AP_PET_LUZ.de(cam, o.sol);
      const h = bi.ix.cabeca * 12, B = bi.ossos, ww = [0, 1, 2].map(j => cam.olho[j] - B[h + 3 + j * 4]), l = [0, 1, 2].map(j => B[h + j] * ww[0] + B[h + 4 + j] * ww[1] + B[h + 8 + j] * ww[2]), ca = {...q.cara, ...(k.cara || {})}; ca.mira = AP_PET_CARAS.mira(m, ca, l.map((v, j) => (v - m.olhos[j]) / m.s));
      if (q.veste) C.veste(M, AP_PET_TRAJE.monta(m, M.d, q.veste, q.corRoupa || [.961, .129, .510], Object.fromEntries(Object.entries(q.cores || {}).map(([k, v]) => [k, [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16) / 255)])))); else C.despe(M); const e = {tex: q.tex, ossos: bi.ossos, VP: cam.VP, olho: cam.olho, labio: bi.e.labio, vento: q.vento, px: (q.alto || o.alto) / L, luz, cara: ca}; e.sombra = o.semSombra ? null : C.sombra(M, e, o.mapa || 2048); g.viewport((i % o.cols) * L, c.height - L * (1 + (i / o.cols | 0)), L, L);
      if (!o.semChao) C.chao(M, e, {pes: bi.pernas.map(p => [p.onde ? p.onde[0] : p.p[0], (p.onde ? p.onde[2] : p.p[2]) + .08, p.lev || 0, .85]), corpo: [0, 0, 1]}); C.desenha(M, e); if (q.diz) console.log(q.b, JSON.stringify(new Function('bi', 'm', 'M', 'C', 'return ' + q.diz)(bi, m, M, C))); });
    g.finish();
  }, [M, o, TY]); await p.screenshot({path: saida}); await nav.close();
})();

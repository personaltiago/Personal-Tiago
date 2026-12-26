'use strict';
// Figuras de comida, brinquedo e casinha para as gavetas do jogo, fotografadas do próprio modelo 3D: node tools/pets-3d/app/vitrine.cjs  →  dados/vitrine.json
// Saem prontas no pacote, para a gaveta abrir sem esperar a placa. `--conferir` diz se os modelos mudaram depois das fotos.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), R = path.join(__dirname, '..'), SAIDA = path.join(R, 'dados/vitrine.json'), FONTES = ['corpo', 'luz', 'traje', 'comida', 'brinquedo', 'casinha'].map(n => 'motor/' + n + '.js'), le = f => fs.readFileSync(path.join(R, f), 'utf8');
const LUZ = 'dados/casinhas.json', fonte = () => crypto.createHash('sha256').update([...FONTES, LUZ].map(le).join('\n')).digest('hex');
module.exports = {fonte, SAIDA};
if (require.main === module) (async () => {
  if (process.argv.includes('--conferir')) { const ok = JSON.parse(fs.readFileSync(SAIDA, 'utf8')).fonte === fonte(); console.log(ok ? 'figuras em dia com os modelos' : 'os modelos mudaram: rode node tools/pets-3d/app/vitrine.cjs'); process.exit(ok ? 0 : 1); }
  const {chromium} = require('playwright'), nav = await chromium.launch({args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await nav.newPage();
  p.on('pageerror', e => { console.error(e.message); process.exitCode = 1; }); await p.setContent('<canvas id="c"></canvas><script>' + FONTES.map(le).join('\n') + ';AP_PET_CASINHA.recebe(' + le(LUZ) + ')</script>');
  const itens = await p.evaluate(async () => {
    const F = 3, g = c.getContext('webgl', {antialias: true, depth: true, alpha: true, preserveDrawingBuffer: true}), C = AP_PET_CORPO.criar(g, {}), Lz = AP_PET_LUZ, CM = AP_PET_COMIDA, BR = AP_PET_BRINQUEDO, CS = AP_PET_CASINHA, r = {};
    for (const id of [...Object.keys(CM.COMIDAS), ...Object.keys(BR.BOLAS)]) {
      const bola = BR.BOLAS[id], [w, h] = bola ? [156, 156] : [228, 174], x = bola ? (BR.temMalha(id) ? BR.monta(id) : null) : CM.monta(id, 1), v = {giro: -24, altura: bola ? 14 : 27, alvo: [0, 0, 0], alto: bola ? bola.raio * 2.06 : 1, dist: 22, prop: w / h}; c.width = w * F; c.height = h * F;
      if (!bola) { const M = Lz.camera(v).R, a = [9, 9], b = [-9, -9]; for (let i = 0; i < x.p.length; i += 3) for (let j = 0; j < 2; j++) { const q = M[j] * x.p[i] + M[4 + j] * x.p[i + 1] + M[8 + j] * x.p[i + 2]; a[j] = Math.min(a[j], q); b[j] = Math.max(b[j], q); } v.alvo = Lz.vira(M, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]); v.alto = Math.max(b[1] - a[1], (b[0] - a[0]) / v.prop) * 1.03; }
      const cam = Lz.camera(v), e = {VP: cam.VP, olho: cam.olho, luz: Lz.de(cam), px: v.alto / (h * F), sombra: null, cara: {}, ossos: new Float32Array(312)}, B = new Float32Array(312); B.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w * F, h * F); g.clearColor(0, 0, 0, 0); g.clear(16640);
      if (x) { const q = C.peca(x); C.soltos(e, [{L: [q], ossos: B}]); C.largaPeca(q); } else C.bola(e, {pos: [0, 0, 0], raio: bola.raio, G: [.80, .52, -.30, -.60, .70, -.39, .01, .49, .87], giro: 0, noChao: 0});
      r[id] = foto(w, h); if (r[id].startsWith('data:')) throw Error('webp');
    }
    // casinhas: de três quartos, com a mesma sombra que elas têm no jogo. A de pano leva também a máscara do pano (id:m), para a carta mostrar a cor escolhida
    for (const id of Object.keys(CS.CASINHAS)) {
      const [w, h] = [228, 174], m = CS.monta(id), v = {giro: -27, altura: 11, alvo: [0, 0, 0], alto: 1, dist: 34, prop: w / h, perto: 14, longe: 14}, M = Lz.camera(v).R, a = [99, 99], b = [-99, -99]; c.width = w * F; c.height = h * F;
      for (let i = 0; i < m.p.length; i += 3) for (let j = 0; j < 2; j++) { const q = M[j] * m.p[i] + M[4 + j] * m.p[i + 1] + M[8 + j] * m.p[i + 2]; a[j] = Math.min(a[j], q); b[j] = Math.max(b[j], q); } v.alvo = Lz.vira(M, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]); v.alto = Math.max(b[1] - a[1], (b[0] - a[0]) / v.prop) * 1.03;
      const cam = Lz.camera(v), luz = Lz.de(cam, {sol: [-.62, .70, .55]}), B = new Float32Array(312), q = C.peca(m), {casco, fundo} = CS.CASINHAS[id], alto = Math.max(...casco.map(p => p[1])), larg = Math.max(...casco.map(p => Math.abs(p[0]))); B.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
      const S = C.mapa([q], luz.sol.dir, [0, alto / 2, -fundo / 2 + .2], Math.hypot(alto / 2, larg, fundo / 2 + .4) + .1, 1024), toca = {porta: [0, 0, 0], rumo: [0, 0, 1], breu: 0, luz: 1, sombra: S, SC: S.V, frente: S, SF: S.V, lume: null}, e = {VP: cam.VP, olho: cam.olho, luz, px: v.alto / (h * F), sombra: null, cara: {}, ossos: new Float32Array(312), toca};
      const tira = () => { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w * F, h * F); g.clearColor(0, 0, 0, 0); g.clear(16640); C.soltos(e, [{L: [q], ossos: B}]); }; tira(); r[id] = foto(w, h);
      if (m.fator) { const pontos = tom => { C.recolore(q, CS.tinge(m, tom).cor); tira(); const t = document.createElement('canvas'); t.width = w; t.height = h; const k = t.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(c, 0, 0, w, h); return [t, k, k.getImageData(0, 0, w, h)]; }, A = pontos([.8, .8, .8]), Z = pontos([.12, .12, .12]), D = A[2].data; for (let i = 0; i < D.length; i += 4) { const l = Math.max(D[i], D[i + 1], D[i + 2]), d = l ? (l - Math.max(Z[2].data[i], Z[2].data[i + 1], Z[2].data[i + 2])) / l : 0; D[i] = D[i + 3] > 20 ? Math.round(255 * Math.min(1, Math.max(0, (d - .08) / .30))) : 0; D[i + 1] = D[i + 2] = 0; D[i + 3] = 255; } A[1].putImageData(A[2], 0, 0); r[id + ':m'] = A[0].toDataURL('image/webp', .8).replace(/^data:image\/webp;base64,/, ''); }
      C.largaPeca(q);
    }
    return r;
    function foto(w, h) { g.finish(); let a = c, L = w * F; while (L > w) { L = Math.max(w, L / 2); const t = document.createElement('canvas'); t.width = L; t.height = L * h / w; const k = t.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(a, 0, 0, t.width, t.height); a = t; } return a.toDataURL('image/webp', .84).replace(/^data:image\/webp;base64,/, ''); }
  });
  await nav.close(); if (process.exitCode) return; fs.writeFileSync(SAIDA, JSON.stringify({fonte: fonte(), itens}) + '\n'); console.log(Object.entries(itens).map(([k, v]) => k + ' ' + (v.length * .75 / 1024).toFixed(1) + ' KB').join(' · '), '| total', (fs.statSync(SAIDA).size / 1024).toFixed(0) + ' KB');
})();

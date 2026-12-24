'use strict';
// Tira de quadros da cena com o tempo simulado (não espera em tempo real): abre um bicho por página, roda o roteiro e fotografa os instantes pedidos.
//   node prova/roteiro.cjs saida.png '[{"chave":"wolf/teen/original","casa":"home-yard","usa":{},"lado":300,"cols":6,"faz":[[0,"C.vai(.9,.8,true)"]],"em":[0,.3,.6],"tela":[390,844],"zoom":1.5,"mede":"return C.b.faz"}]'
// `faz`: [segundo, código com C (cena) e b (bicho)]; `em`: segundos fotografados; `zoom`: recorte em volta do bicho (0 = tela toda). Cada item vira uma faixa.
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process'), os = require('node:os'), {chromium} = require('playwright'), A = require('./artes.cjs'), {texto} = require('../app/empacota.cjs'), modelo = require('../app/modelo.cjs'), {corpo} = require('./cena.cjs');
async function roteiros(L) {
  const nav = await chromium.launch({args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), motor = texto(), loja = modelo(A.bloco('index.html', 'ap-student-mascot-model').texto), R = [], fila = L.map((o, i) => [o, i]);
  await Promise.all(Array.from({length: Math.min(4, L.length)}, async () => { while (fila.length) {
    const [o, i] = fila.shift(), [w, h] = o.tela || [390, 844], p = await nav.newPage({viewport: {width: w, height: h}, deviceScaleFactor: o.dpr || 1}), erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error' || (/webgl/i.test(m.text()) && !/Performance|ReadPixels/.test(m.text()))) erros.push(m.text().slice(0, 300)); });
    await p.setContent('<!doctype html><body style="margin:0"></body>'); await p.addScriptTag({content: loja}); await p.addScriptTag({content: motor}); const [especie, fase] = o.chave.split('/');
    const saiu = await p.evaluate(async o => {
      const M = APMascotModel, J = AP_PET_BRINCAR; let s = {...M.fresh(3), species: o.especie, name: 'Nino', coins: 640, owned: ['ball', ...Object.values(o.usa || {})], equipped: {...M.fresh(3).equipped, ...(o.usa || {}), home: o.casa}, rewards: []};
      J.jogo.abrir({chave: o.chave, corpo: async () => o.corpo, guarda: true, figuras: J.figuras, catalogo: M.catalog, estado: () => s, cor: o.cor || '#f52283', fundo: {id: o.casa, uri: o.fundo}, hoje: () => M.dateKey(Date.now()), cuidado: () => ({dica: 2, em: Date.now()}), guardar() {}, aplicar: () => ({ok: true}), fechou() {}});
      const T0 = performance.now(); await new Promise((ok, ruim) => { const v = () => { if (performance.now() - T0 > 25000) { ruim(Error('a cena não abriu: ' + (document.querySelector('.apj-espera')?.textContent || ''))); return; } if (J.jogo.aberto().cena()) { J.jogo.aberto().cena().desliga(); ok(); } else setTimeout(v, 10); }; v(); }); await new Promise(r => setTimeout(r, 60)); const C = J.jogo.aberto().cena(), b = C.b, abriu = Math.round(performance.now() - T0); C.desliga();
      if (o.semente !== undefined) { let n = o.semente || 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; }
      if (o.comida) window.__comida = await J.objetos.comida(C.G, J.figuras, o.comida, o.especie); if (o.bola) window.__bola = J.objetos.bola(o.bola);
      const tela = document.querySelector('.apj-cena'), D = tela.width / tela.clientWidth, lado = o.lado || 300, cols = o.cols || o.em.length, F = document.createElement('canvas'), alt = o.zoom === 0 ? Math.round(lado * tela.clientHeight / tela.clientWidth) : lado; F.width = lado * cols; F.height = alt * Math.ceil(o.em.length / cols); const g = F.getContext('2d'), dt = 1 / 60, faz = (o.faz || []).slice(), diz = [], quadro = o.quadro ? new Function('C', 'b', 'S', 'dt', 't', o.quadro) : null, S = {}; let t = 0;
      g.font = '12px sans-serif';
      for (let k = 0; k < o.em.length;) {
        while (faz.length && faz[0][0] <= t + 1e-6) { const f = faz.shift(); const r = new Function('C', 'b', 'J', 'S', f[1])(C, b, J, S); if (r !== undefined && typeof r !== 'object') diz.push(r); }
        if (t >= o.em[k] - 1e-6) { C.desenha(); const e = C.ku() * (C.tela(1, 0)[0] - C.tela(0, 0)[0]) * 6.4 * (o.zoom || 1), [x, y] = C.tela(b.u, b.v); const X = k % cols * lado, Y = (k / cols | 0) * alt; if (o.zoom === 0) g.drawImage(tela, X, Y, lado, alt); else g.drawImage(tela, (x - e / 2) * D, (y - e * .80) * D, e * D, e * D, X, Y, lado, lado); if (o.nota !== false) { g.fillStyle = '#fff'; g.fillText(o.em[k].toFixed(2) + ' s · ' + b.faz, X + 6, Y + 14); } k++; continue; }
        C.passa(dt); t += dt; if (quadro) quadro(C, b, S, dt, t);
      }
      return {uri: F.toDataURL('image/png'), diz, abriu, mede: o.mede ? new Function('C', 'b', 'S', o.mede)(C, b, S) : null};
    }, {...o, especie, corpo: corpo(especie, fase), casa: o.casa || 'home-yard', fundo: A.casa(o.casa || 'home-yard')});
    R[i] = {foto: Buffer.from(saiu.uri.split(',')[1], 'base64'), erros, diz: saiu.diz, mede: saiu.mede, abriu: saiu.abriu}; await p.close();
  } })); await nav.close(); return R;
}
const FOLHA = `
import sys
from PIL import Image
F=[Image.open(f).convert('RGB') for f in sys.argv[2:]]; S=Image.new('RGB',(max(f.width for f in F),sum(f.height for f in F))); y=0
for f in F: S.paste(f,(0,y)); y+=f.height
S.save(sys.argv[1])`;
module.exports = {roteiros};
if (require.main === module) (async () => { const [saida, x] = process.argv.slice(2), L = JSON.parse(fs.existsSync(x) ? fs.readFileSync(x, 'utf8') : x), t = Date.now(), R = await roteiros(L), d = fs.mkdtempSync(path.join(os.tmpdir(), 'rot-')); cp.execFileSync('python3', ['-I', '-c', FOLHA, saida, ...R.map((r, i) => { const f = path.join(d, i + '.png'); fs.writeFileSync(f, r.foto); return f; })]); fs.rmSync(d, {recursive: true}); R.forEach((r, i) => { if (r.erros.length || r.diz.length || r.mede !== null) console.log(L[i].chave, r.diz.join(' '), r.mede === null ? '' : JSON.stringify(r.mede), r.erros.slice(0, 4).join(' | ')); }); console.log(L.length + ' roteiros em ' + ((Date.now() - t) / 1000).toFixed(1) + ' s'); })();

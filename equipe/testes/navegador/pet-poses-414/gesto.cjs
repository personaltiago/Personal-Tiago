'use strict';
// Carinho e toque do lobo e do gato sentados: o aplicativo troca a ilustração por instantes, e a roupa tem de trocar junto. A leitura de cada quadro está em gesto-pagina.js.
const FONTE = require('node:fs').readFileSync(require('node:path').join(__dirname, 'gesto-pagina.js'), 'utf8').replace(/^\/\/.*\n/gm, '').trim();
const pronto = (p, ms = 30000) => p.waitForFunction(() => Object.keys(localStorage).some(k => k.startsWith('agenda_pet_roupa_v1_') && JSON.parse(localStorage.getItem(k))?.g), null, {timeout: ms, polling: 50});
const olha = (p, inicio = '') => p.evaluate(`(${FONTE})(${JSON.stringify(inicio)})`);
// dedo de verdade (eventos de toque do navegador) sobre o corpo do pet: um risco faz carinho; um toque curto, a pata
async function dedo(r, tipo) {
  const c = await r.ctx.newCDPSession(r.p), q = await r.p.locator('#apMascotHome image[data-mascot-photo]').boundingBox(), x = q.x + q.width * .5, y = q.y + q.height * .62, manda = (type, l) => c.send('Input.dispatchTouchEvent', {type, touchPoints: l.map(([x, y]) => ({x, y}))});
  await manda('touchStart', [[x, y]]); if (tipo === 'risco') for (let i = 1; i <= 12; i++) { await new Promise(s => setTimeout(s, 45)); await manda('touchMove', [[x + 14 * Math.sin(i * .8), y - i]]); } else await new Promise(s => setTimeout(s, 60)); await manda('touchEnd', []); await c.detach();
}
// O que foi pintado: cor do tecido na área do pet em cada quadro que o navegador mostrou, comparada com a do pet parado (1 = toda a roupa à vista)
async function pintado(r, faz) {
  const c = await r.ctx.newCDPSession(r.p), q = await r.p.locator('#apMascotHome image[data-mascot-photo]').boundingBox(), Q = []; c.on('Page.screencastFrame', f => { Q.push(f.data); c.send('Page.screencastFrameAck', {sessionId: f.sessionId}).catch(() => {}); });
  await c.send('Page.startScreencast', {format: 'png', everyNthFrame: 1}); await new Promise(s => setTimeout(s, 200)); const m = await faz(); await new Promise(s => setTimeout(s, 200)); await c.send('Page.stopScreencast'); await c.detach(); const p = await r.ctx.newPage();
  const l = await p.evaluate(async ([Q, q, larg]) => { const o = []; for (const d of Q) { const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob()), k = b.width / larg, t = new OffscreenCanvas(Math.round(q.width * k), Math.round(q.height * k)), g = t.getContext('2d', {willReadFrequently: true}); g.drawImage(b, -q.x * k, -q.y * k); const D = g.getImageData(0, 0, t.width, t.height).data; let s = 0; for (let i = 0; i < D.length; i += 4) s += Math.max(0, (D[i] + D[i + 2]) / 2 - D[i + 1] - 24); o.push(s); } return o; }, [Q, q, r.p.viewportSize().width]); await p.close(); return {...m, pintados: l.length, menosRoupa: +(Math.min(...l) / l[0]).toFixed(2)};
}
module.exports = {pronto, olha, dedo, pintado};

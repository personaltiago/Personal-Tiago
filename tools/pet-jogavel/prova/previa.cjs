'use strict';
// Prova da prévia montada (previa/site) como no celular: página servida por HTTP, toques e arrastos de verdade, fotos e erros.
//   node previa/monta.cjs && node prova/previa.cjs pasta_das_fotos [passos.json]
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), {chromium} = require('playwright');
const SITE = path.join(__dirname, '../previa/site'), TIPO = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8'};
const servidor = () => new Promise(ok => { const s = http.createServer((q, r) => { const f = path.join(SITE, path.basename(q.url.split('?')[0]) || 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': TIPO[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r); }); s.listen(0, '127.0.0.1', () => ok(s)); });
const PADRAO = [
  {nome: 'claro', tema: 'light', tela: [390, 844], passos: [['foto', 'pagina'], ['abre'], ['foto', 'abriu'], ['toque', .25, .62], ['espera', 1500], ['foto', 'passeio'], ['gaveta', 'comida'], ['foto', 'comida'], ['acao'], ['espera', 3200], ['foto', 'comendo'], ['espera', 2500], ['gaveta', 'roupas'], ['item', 'cap'], ['espera', 600], ['foto', 'bone'], ['arrasta', .5, .35, .82, .35], ['foto', 'girou'], ['arrasta', .5, .3, .5, .5], ['foto', 'cima'], ['fecha'], ['foto', 'cartao']]},
  {nome: 'escuro', tema: 'dark', tela: [360, 740], prepara: [['especies', 'wolf'], ['fases', 'adult'], ['lugares', 'home-night']], passos: [['foto', 'pagina'], ['abre'], ['foto', 'abriu'], ['gaveta', 'bola'], ['foto', 'bola'], ['arrasta', .5, .55, .7, .2], ['espera', 2200], ['foto', 'buscando'], ['fecha']]},
  {nome: 'deitado', tema: 'light', tela: [844, 390], prepara: [['especies', 'capybara'], ['fases', 'baby']], passos: [['abre'], ['foto', 'abriu'], ['gaveta', 'roupas'], ['foto', 'roupas'], ['fecha']]}
];
(async () => {
  const pasta = process.argv[2], L = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : PADRAO; fs.mkdirSync(pasta, {recursive: true});
  const s = await servidor(), url = `http://127.0.0.1:${s.address().port}/`, b = await chromium.launch({args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}); let ruim = 0;
  await Promise.all(L.map(async o => {
    const [w, h] = o.tela, ctx = await b.newContext({viewport: {width: w, height: h}, deviceScaleFactor: o.dpr || 1.5, hasTouch: true, isMobile: true, colorScheme: o.tema}), p = await ctx.newPage(), erros = [], t0 = Date.now(), diz = (...x) => console.log(o.nome.padEnd(8), ((Date.now() - t0) / 1000).toFixed(1).padStart(5) + 's', ...x);
    p.on('pageerror', e => erros.push(e.stack || e.message)); p.on('console', m => { if (m.type() === 'error' || (/webgl/i.test(m.text()) && !/Performance/.test(m.text()))) erros.push(m.text().slice(0, 300)); }); p.on('requestfailed', r => erros.push('falhou ' + r.url()));
    const c = await ctx.newCDPSession(p), dedo = (type, x, y) => c.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]});
    const faz = {
      foto: async n => { await p.screenshot({path: path.join(pasta, `${o.nome}-${n}.png`)}); }, espera: ms => p.waitForTimeout(ms),
      abre: async () => { const t = Date.now(); await p.tap('#brincar'); await p.waitForSelector('#apPetJogo.pronto', {timeout: 60000}); diz('abriu em', Date.now() - t, 'ms'); await p.waitForTimeout(700); },
      toque: (x, y) => p.touchscreen.tap(x * w, y * h), gaveta: async g => { await p.tap(`[data-gaveta=${g}]`); await p.waitForTimeout(600); }, item: async i => { await p.locator(`[data-item=${i}]`).scrollIntoViewIfNeeded(); await p.tap(`[data-item=${i}]`); }, acao: () => p.tap('.apj-acao'),
      arrasta: async (x, y, X, Y) => { await dedo('touchStart', x * w, y * h); for (let i = 1; i <= 12; i++) { await dedo('touchMove', (x + (X - x) * i / 12) * w, (y + (Y - y) * i / 12) * h); await p.waitForTimeout(30); } await dedo('touchEnd'); await p.waitForTimeout(500); },
      fecha: async () => { await p.tap('.apj-fecha'); await p.waitForSelector('#apPetJogo', {state: 'detached', timeout: 8000}); await p.waitForTimeout(500); }, js: f => p.evaluate(f).then(r => diz(JSON.stringify(r)))
    };
    try { await p.goto(url); await p.waitForFunction(() => document.getElementById('foto').naturalWidth > 0, null, {timeout: 20000}); for (const [id, k] of o.prepara || []) { await p.tap(`#${id} [data-k="${k}"]`); await p.waitForTimeout(400); } for (const [q, ...a] of o.passos) await faz[q](...a); } catch (e) { erros.push('PASSO ' + e.message.split('\n')[0]); await p.screenshot({path: path.join(pasta, o.nome + '-parou.png')}).catch(() => {}); }
    const larg = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (larg > 0) erros.push('rola para o lado: ' + larg); diz(erros.length ? 'ERROS ' + erros.join(' | ') : 'ok'); ruim += erros.length; await ctx.close();
  })); await b.close(); s.close(); process.exitCode = ruim ? 1 : 0;
})();

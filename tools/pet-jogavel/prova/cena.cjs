'use strict';
// Folha de provas da cena de brincar, só com o motor (sem o aplicativo em volta). Cada item abre uma cena, faz o que `faz` manda e fotografa.
//   node prova/cena.cjs saida.png colunas '[{"chave":"wolf/adult/original","usa":{"body":"hoodie"},"casa":"home-lake","faz":"C.faz('dorme')","espera":900,"recorte":"pet"}]'
//   node prova/cena.cjs saida.png colunas --todas '{"usa":{"head":"cap","body":"shirt"},"recorte":"pet"}'      (as 48 combinações de pet, fase e pelagem)
// Outros campos: tela [390,844], dpr, claro, calmo, cor, moedas, cuidado, premios, gaveta, item, lado (tamanho de cada recorte na folha). `faz` recebe C (cena) e J (jogo aberto).
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), cp = require('node:child_process'), {chromium} = require('playwright'), A = require('./artes.cjs'), {texto} = require('../app/empacota.cjs'), modelo = require('../app/modelo.cjs');
const FOLHA = `
import sys
from PIL import Image
c, lado = int(sys.argv[2]), int(sys.argv[3]); F = [Image.open(f).convert('RGB') for f in sys.argv[4:]]
if lado: F = [f.resize((lado, round(f.height * lado / f.width)), Image.LANCZOS) for f in F]
w, h = max(f.width for f in F), max(f.height for f in F); S = Image.new('RGB', (c * w, -(-len(F) // c) * h), (24, 26, 28))
for i, f in enumerate(F): S.paste(f, (i % c * w, i // c * h))
S.save(sys.argv[1])`;
async function provas(L, {nav, paralelo = 4} = {}) {
  const b = nav || await chromium.launch({args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), motor = texto(), loja = modelo(A.bloco('index.html', 'ap-student-mascot-model').texto), R = [], fila = L.map((o, i) => [o, i]);
  await Promise.all(Array.from({length: Math.min(paralelo, L.length)}, async () => { while (fila.length) {
    const [o, i] = fila.shift(), [w, h] = o.tela || [390, 844], ctx = await b.newContext({viewport: {width: w, height: h}, deviceScaleFactor: o.dpr || 1, hasTouch: true, isMobile: true, reducedMotion: o.calmo ? 'reduce' : 'no-preference'}), p = await ctx.newPage(), erros = [];
    p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error' || (/webgl/i.test(m.text()) && !/Performance/.test(m.text()))) erros.push(m.text().slice(0, 200)); });
    const [especie, fase, pelo] = o.chave.split('/'), sentado = o.chave.startsWith('capybara/baby'), chave = [especie, sentado ? 'teen' : fase, pelo].join('/');
    await p.setContent('<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"></body>'); await p.addScriptTag({content: loja}); await p.addScriptTag({content: motor});
    const ms = await p.evaluate(async o => { const M = APMascotModel, J = AP_PET_BRINCAR, t = performance.now(); window.S = {...M.fresh(3), species: o.especie, name: o.nome || 'Nino', coins: o.moedas ?? 640, owned: ['ball', ...Object.values(o.usa || {}), ...(o.tem || [])], equipped: {...M.fresh(3).equipped, ...(o.usa || {}), home: o.casa}, rewards: o.premios ? [{key: 't', day: M.dateKey(Date.now()), week: M.weekKey(Date.now()), xp: 0, coins: 100}] : []};
      J.jogo.abrir({chave: o.corpo, rig: J.rigs[o.corpo], tamanho: o.sentado ? .72 : undefined, cabeca: o.sentado ? 1.18 : undefined, figuras: J.figuras, catalogo: M.catalog, estado: () => S, cor: o.cor || '#f52283', claro: !!o.claro, imagem: async () => o.uri, fundo: {id: o.casa, uri: o.fundo}, hoje: () => M.dateKey(Date.now()), cuidado: () => o.cuidado || {dica: 2, em: Date.now()}, guardar() {}, aplicar(l) { let r; for (const [a, i] of l) { r = M.change(S, a, i, Date.now()); if (!r.ok) return r; S = r.state; } return r; }, fechou() {}});
      await new Promise(ok => { const v = () => document.querySelector('#apPetJogo.pronto') || /conseguiu|carregou/.test(document.querySelector('.apj-espera')?.textContent) ? ok() : setTimeout(v, 20); v(); }); return Math.round(performance.now() - t); }, {...o, especie, corpo: chave, sentado, casa: o.casa || 'home-yard', uri: A.retrato(chave), fundo: A.casa(o.casa || 'home-yard')});
    if (o.gaveta) { await p.tap(`[data-gaveta=${o.gaveta}]`); await p.waitForTimeout(450); if (o.item) { await p.tap(`[data-item=${o.item}]`); await p.waitForTimeout(450); } }
    const saiu = o.faz ? await p.evaluate(f => { const J = AP_PET_BRINCAR.jogo.aberto(), C = J.cena(), r = new Function('C', 'J', f.includes('return') ? f : 'return ' + f)(C, J); return r === undefined || typeof r === 'object' ? null : r; }, o.faz) : null; await p.waitForTimeout(o.espera ?? 500); const extra = o.mede ? await p.evaluate(f => { const J = AP_PET_BRINCAR.jogo.aberto(), C = J.cena(); return new Function('C', 'J', 'return ' + f)(C, J); }, o.mede) : null;
    const corte = o.recorte === 'pet' ? await p.evaluate(() => { const C = AP_PET_BRINCAR.jogo.aberto().cena(), E = C.tela(1, 0)[0] - C.tela(0, 0)[0], e = E * C.escalaPet(), [x, y] = C.tela(C.b.u, C.b.v); return [x - e * .62, y - e * 1.12, e * 1.24, e * 1.24]; }) : o.recorte;
    let clip; if (corte) { const x = Math.max(0, corte[0]), y = Math.max(0, corte[1]); clip = {x, y, width: Math.max(20, Math.min(w - x, corte[2])), height: Math.max(20, Math.min(h - y, corte[3]))}; } R[i] = {foto: await p.screenshot({clip}), erros, saiu, extra, ms, o}; await ctx.close();
  } })); if (!nav) await b.close(); return R;
}
const TODAS = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, '../dados/rigs.json'), 'utf8')));
function folha(R, saida, colunas, lado) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-')), F = R.map((r, i) => { const f = path.join(d, i + '.png'); fs.writeFileSync(f, r.foto); return f; }); cp.execFileSync('python3', ['-I', '-c', FOLHA, saida, String(colunas), String(lado || 0), ...F]); fs.rmSync(d, {recursive: true}); }
module.exports = {provas, folha, TODAS};
if (require.main === module) (async () => { const [saida, colunas, ...r] = process.argv.slice(2), L = r[0] === '--todas' ? TODAS.map(chave => ({...JSON.parse(r[1] || '{}'), chave})) : JSON.parse(fs.existsSync(r[0]) ? fs.readFileSync(r[0], 'utf8') : r[0]), t = Date.now(), R = await provas(L);
  folha(R, saida, colunas, L[0].lado); R.forEach((x, i) => { if (x.erros.length || x.saiu !== null || x.extra !== null) console.log(i, L[i].chave, x.saiu ?? '', x.extra ?? '', x.erros.join(' | ')); }); console.log(R.length + ' cenas em ' + Math.round((Date.now() - t) / 1000) + ' s; abrir: ' + Math.max(...R.map(x => x.ms)) + ' ms no pior caso'); })();

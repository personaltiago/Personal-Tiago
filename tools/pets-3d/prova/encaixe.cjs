// Encaixe na tela: em 10 telas × 9 corpos × 6 ambientes, com e sem cada gaveta, o pet inteiro (do chapéu mais alto às patas) na parte livre, e a ilustração cobrindo tudo o que se vê.
//   node prova/encaixe.cjs [pagina.html] [telas: 0,1,2…]   (antes: node demo/monta.cjs)
// Cada gaveta abre com o pet num canto do gramado, e o item é tocado na hora, antes de ele chegar. Metade das vezes há uma bola no canto oposto: parada, ou com ele buscando quando o guarda-roupa abre.
// O jogo anda sem desenhar, em passos de 50 ms: o que se mede é onde a câmera e o pet param, não a velocidade desta máquina.
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2), ARQ = args.find(a => a.endsWith('.html')) || path.join(__dirname, '../demo/pets-3d.html'), QUAIS = args.find(a => /^\d(,\d)*$/.test(a));
const TELAS = [[320, 568, true], [360, 640, true], [390, 844, true], [412, 915, true], [844, 390, true], [667, 375, true], [820, 1180, true], [1280, 800, false], [1366, 650, false], [1536, 730, false]];
const PETS = ['capybara', 'wolf', 'kitten'], FASES = ['baby', 'teen', 'adult'], CASAS = ['home-yard', 'home-bamboo', 'home-forest', 'home-lake', 'home-cabin', 'home-night'];
const GAVETAS = {comida: 'racao', brinquedos: 'basket', roupas: 'hoodie'}; // em cada gaveta, o item de descrição mais comprida: é com ele que ela fica mais alta

// dentro da página: um corpo, os seis ambientes
const UM = async ([especie, fase, CASAS, GAVETAS]) => {
  const CANTOS = [[.62, .99], [1.4, .99], [.1, .99], [1.4, .6]]; let vez = 0; const D = DEMO, v = D.v, quadros = async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, pausa = ms => new Promise(r => setTimeout(r, ms)), out = []; let gorro = null;
  for (const lugar of CASAS) {
    v.fase = fase; v.lugar = lugar; v.pet = D.M.read({...v.pet, species: especie, xp: {baby: 0, teen: 700, adult: 1900}[fase], coins: 900, equipped: {...v.pet.equipped, head: '', face: '', neck: '', body: ''}}); await D.aplica();
    const P = D.P, al = P.pet.alma, m = P.pet.m, anda = s => { for (let i = 0; i < s * 20; i++) P.vive(.05); }; P.est.parado = true;
    if (!gorro) { gorro = [0, 0, 0]; for (const k of AP_PET_TRAJE.monta(m, P.pet.M.d, {head: 'beanie'}, [1, 1, 1]).pecas) { const a = k.p || k.pos || k.v; for (let i = 0; i < a.length; i += 3) if (a[i + 1] > gorro[1]) gorro = [a[i], a[i + 1], a[i + 2]]; } }
    const mede = g => {
      const r = q => document.querySelector(q).getBoundingClientRect(), G = g && r('.apj-gaveta'), lado = G && G.left > innerWidth * .3, barra = Math.max(...[...document.querySelectorAll('.apj-topo>*')].map(q => q.getBoundingClientRect().bottom)), piso = Math.min(r('.apj-doca').top, G && !lado ? G.top : 1e9), direita = lado ? G.left : innerWidth;
      const patas = P.pet.bi.pernas.map(q => P.projeta(al.noMundo(q.onde))), alto = P.projeta(al.noMundo(P.pet.bi.ponto('cabeca', g === 'roupas' ? gorro : [0, m.topoP[1], m.topoP[2]]))), x = [P.projeta(P.cabeca()), alto, ...patas].map(q => q[0]);
      out.push({lugar, g: g || 'gramado', em: al.S.estado, embaixo: piso - Math.max(...patas.map(q => q[1])), encima: alto[1] - barra, lado: Math.min(...x, ...x.map(q => direita - q)), arte: (([u, v, w, h]) => Math.min(u / w * innerWidth, v / h * innerHeight, (1 - u - w) / w * innerWidth, (1 - v) / h * innerHeight - (G && !lado ? G.top : innerHeight)) + .5)(P.recorte())}); // arte: quantos pontos de ilustração sobram para fora da parte visível
    };
    anda(3); mede('');
    for (const g in GAVETAS) {
      const poe = c => al.lugar.dentro(...al.lugar.noMundo(...c)), k = vez + (vez >> 2), c = poe(CANTOS[k % 4]); [al.S.x, al.S.z] = c; if (vez++ % 2) { P.poeBola('ball'); const q = poe(CANTOS[(k + 1) % 4]); Object.assign(P.bola, {x: q[0], z: q[1], y: P.bola.r}); P.bola.solta(0, 0, 0); if (g === 'roupas') al.brinca(P.bola); anda(g === 'roupas' ? 1.2 + vez % 3 : .4); }
      document.querySelector(`[data-gaveta=${g}]`).click(); await quadros(2); document.querySelector(`[data-item=${GAVETAS[g]}]`).click(); await pausa(40); await quadros(2); anda(12); mede(g); D.J.volta(); if (P.bola.tem) P.tiraBola(); await pausa(300); anda(1);
    }
    P.est.parado = false;
  }
  return out;
};

(async () => {
  const s = http.createServer((q, w) => { w.setHeader('content-type', 'text/html; charset=utf-8'); w.end(fs.readFileSync(ARQ)); }); await new Promise(r => s.listen(0, '127.0.0.1', r)); let certas = 0, falhas = 0;
  const n = await chromium.launch({args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  for (const i of (QUAIS || TELAS.map((_, i) => i).join()).split(',').map(Number)) {
    const [w, h, movel] = TELAS[i], t0 = Date.now(), c = await n.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 1, hasTouch: true, isMobile: movel}), p = await c.newPage(), erros = [], folga = {}, ruins = []; p.on('pageerror', e => erros.push(e.message));
    await p.goto(`http://127.0.0.1:${s.address().port}/?guarda&nivel=4`); await p.waitForFunction(() => window.DEMO && DEMO.P && DEMO.P.pet && DEMO.P.pet.alma, null, {timeout: 120000}); await p.addStyleTag({content: '*,*::before,*::after{transition:none!important;animation:none!important}'});
    for (const e of PETS) for (const f of FASES) for (const q of await p.evaluate(UM, [e, f, CASAS, GAVETAS])) {
      const o = folga[q.g] = folga[q.g] || {embaixo: 1e9, encima: 1e9, lado: 1e9}; for (const k in o) o[k] = Math.min(o[k], Math.round(q[k])); if (Math.min(q.embaixo, q.encima, q.lado, q.arte) >= 0) certas++; else { falhas++; ruins.push(`${e}/${f}, ${q.lugar}, ${q.g} (${q.em}): embaixo ${q.embaixo.toFixed(0)}, em cima ${q.encima.toFixed(0)}, dos lados ${q.lado.toFixed(0)}, ilustração ${q.arte.toFixed(1)}`); } }
    if (erros.length) { falhas++; ruins.push(erros[0]); }
    console.log(`${ruins.length ? '  FALHOU ' : '  certo  '}${w} × ${h}: 9 corpos, 6 ambientes, gramado e 3 gavetas  [menor folga, em pontos: ${Object.entries(folga).map(([g, o]) => `${g} ${o.embaixo} embaixo, ${o.encima} em cima, ${o.lado} dos lados`).join('; ')}]  ${Math.round((Date.now() - t0) / 1000)} s`); for (const r of ruins) console.log('           ' + r); await c.close();
  }
  await n.close(); s.close(); console.log(`encaixe: ${certas} certas, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
})();

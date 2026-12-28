// Encaixe na tela: em 16 telas × 9 corpos × 9 ambientes, com e sem cada gaveta, o pet inteiro (do chapéu mais alto às patas) na parte livre, e a ilustração cobrindo tudo o que se vê.
// No gramado, também deitado e se espreguiçando de frente na linha mais baixa: a ponta das patas acima da barra.
// Também os três chamados dos cantos (abajur, setinha e círculo): inteiros na tela, com 44 pontos ou mais, sem encostar em barra, botão ou aviso, e fora de cena com a gaveta aberta. O estúdio, fundo liso do motor que só as provas abrem, entra só com o enquadramento.
//   node prova/encaixe.cjs [pagina.html] [telas: 0,1,2…]   (antes: node demo/monta.cjs)
// Cada gaveta abre com o pet num canto do gramado, e o item é tocado na hora, antes de ele chegar. Metade das vezes há uma bola no canto oposto: parada, ou com ele buscando quando o guarda-roupa abre.
// O jogo anda sem desenhar, em passos de 50 ms: o que se mede é onde a câmera e o pet param, não a velocidade desta máquina.
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2), ARQ = args.find(a => a.endsWith('.html')) || path.join(__dirname, '../demo/pets-3d.html'), QUAIS = args.find(a => /^\d+(,\d+)*$/.test(a));
const TELAS = [[320, 568, true], [360, 640, true], [390, 844, true], [412, 915, true], [844, 390, true], [667, 375, true], [820, 1180, true], [1280, 800, false], [1366, 650, false], [1536, 730, false],
  [740, 304, true], [800, 280, true], [667, 331, true], [568, 320, true], [390, 844, true, [47, 0, 34, 0]], [844, 390, true, [0, 47, 21, 47]]]; // deitado com a barra do navegador (as quatro mais baixas) e iPhone com a faixa do sistema: em cima, à direita, embaixo e à esquerda
const so = (k, l) => process.env[k] ? process.env[k].split(',') : l, PETS = ['capybara', 'wolf', 'kitten'], FASES = so('FASES', ['baby', 'teen', 'adult']), CASAS = so('CASAS', ['home-yard', 'home-bamboo', 'home-forest', 'home-lake', 'home-cabin', 'home-night', 'home-beach', 'home-snow', 'home-autumn']); // FASES=adult CASAS=home-cabin: uma conferida rápida
const GAVETAS = {comida: 'racao', brinquedos: 'basket', roupas: 'hoodie', casinha: 'den-wood'}; // em cada gaveta, o item de descrição mais comprida: é com ele que ela fica mais alta

// dentro da página: um corpo, os seis ambientes
const UM = async ([especie, fase, CASAS, GAVETAS]) => {
  const CANTOS = [[.62, .99], [1.4, .99], [.1, .99], [1.4, .6]]; let vez = 0; const D = DEMO, v = D.v, quadros = async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, pausa = ms => new Promise(r => setTimeout(r, ms)), out = []; let gorro = null;
  for (const lugar of CASAS) {
    v.fase = fase; v.lugar = lugar; v.pet = D.M.read({...v.pet, species: especie, xp: {baby: 0, teen: 700, adult: 1900}[fase], coins: 900, equipped: {...v.pet.equipped, head: '', face: '', neck: '', body: '', back: '', feet: '', den: ''}}); await D.aplica();
    const P = D.P, al = P.pet.alma, m = P.pet.m, anda = s => { for (let i = 0; i < s * 20; i++) P.vive(.05); }; P.est.parado = true;
    if (!gorro) { gorro = [0, 0, 0]; for (const k of AP_PET_TRAJE.monta(m, P.pet.M.d, {head: 'beanie'}, [1, 1, 1]).pecas) { const a = k.p || k.pos || k.v; for (let i = 0; i < a.length; i += 3) if (a[i + 1] > gorro[1]) gorro = [a[i], a[i + 1], a[i + 2]]; } }
    // gaveta das casinhas: quem tem de caber na parte livre é a casinha, da ponta do telhado ao chão.
    const medeToca = () => { const r = q => document.querySelector(q).getBoundingClientRect(), G = r('.apj-gaveta'), troca = G.right < innerWidth * .7, lado = troca || G.left > innerWidth * .3, esquerda = troca ? G.right : 0 /* no Quintal ela abre à esquerda, porque a casinha fica à direita */, barra = Math.max(...[...document.querySelectorAll('.apj-topo>*')].map(q => q.getBoundingClientRect().bottom)), piso = Math.min(r('.apj-doca').top, lado ? 1e9 : G.top), direita = lado && !troca ? G.left : innerWidth;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let y = -160; y < innerHeight + 160; y += 5) for (let x = -160; x < innerWidth + 160; x += 5) { const t = P.naToca(x, y); if (t && !t.pintada) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
      out.push({lugar, g: 'casinha', em: al.S.estado, embaixo: x1 < 0 ? -99 : piso - y1, encima: y0 - barra, lado: Math.min(x0 - esquerda, direita - x1), arte: (([u, v, w, h]) => Math.min(u / w * innerWidth, (v + .135) / h * innerHeight, (1 - u - w) / w * innerWidth, (1.30 - v) / h * innerHeight - (lado ? innerHeight : G.top)) + .5)(P.recorte())}); };
    const mede = g => {
      const r = q => document.querySelector(q).getBoundingClientRect(), G = g && r('.apj-gaveta'), lado = G && G.left > innerWidth * .3, barra = Math.max(...[...document.querySelectorAll('.apj-topo>*')].map(q => q.getBoundingClientRect().bottom)), piso = Math.min(r('.apj-doca').top, G && !lado ? G.top : 1e9), direita = lado ? G.left : innerWidth;
      const patas = P.pet.bi.pernas.map(q => P.projeta(al.noMundo(q.onde))), alto = P.projeta(al.noMundo(P.pet.bi.ponto('cabeca', g === 'roupas' ? gorro : [0, m.topoP[1], m.topoP[2]]))), x = [P.projeta(P.cabeca()), alto, ...patas].map(q => q[0]);
      out.push({lugar, g: g || 'gramado', em: al.S.estado, embaixo: piso - Math.max(...patas.map(q => q[1])), encima: alto[1] - barra, lado: Math.min(...x, ...x.map(q => direita - q)), arte: (([u, v, w, h]) => Math.min(u / w * innerWidth, (v + .135) / h * innerHeight, (1 - u - w) / w * innerWidth, (1.30 - v) / h * innerHeight - (G && !lado ? G.top : innerHeight)) + .5)(P.recorte())}); // arte: quantos pontos de ilustração sobram para fora da parte visível, contando o gramado a mais embaixo e o céu esticado em cima
    };
    anda(3); mede('');
    { // deitado e se espreguiçando bem de frente, na linha mais baixa do gramado (e o pouco que ele passa dela ao frear) e no meio: nem a ponta das patas fica atrás da barra
      const c = m.campos, V = []; for (let i = 0; i < m.n; i++) { let k = 0; for (let j = 1; j < 4; j++) if (c.pes[i * 4 + j] > c.pes[i * 4 + k]) k = j; const o = m.ossos[c.oss[i * 4 + k]].nome; if (/^(mao|pe|dedos)[ED]$/.test(o)) V.push([o, [0, 1, 2].map(j => c.pos[i * 3 + j] / m.esc)]); }
      const barra = document.querySelector('.apj-doca').getBoundingClientRect().top, [e, d] = al.lugar.faixa(.86); let menor = 1e9, em = V.length > 200 ? '' : 'sem patas para medir'; al.livre(false);
      for (const [pose, k, linha] of [['LieDown', .15, .99], ['Stretch', .5, .99], ['LieDown', .85, .99], ['LieDown', .5, .74]]) { al.pede('Idle'); anda(2.5); const q = al.lugar.dentro(...al.lugar.noMundo(e + (d - e) * k, linha)); if (linha > .9) q[1] += .25; for (let i = 0; i < 40; i++) { const o = P.visor().olho; Object.assign(al.S, {x: q[0], z: q[1], v: 0, w: 0, psi: Math.atan2(o[0] - q[0], o[2] - q[1])}); anda(.05); } al.pede(pose); for (let i = 0; i < 10; i++) { anda(.3); const y = barra - Math.max(...V.map(([o, w]) => P.projeta(al.noMundo(P.pet.bi.ponto(o, w)))[1])); if (y < menor) { menor = y; em = `${pose} em ${linha}`; } } }
      al.pede('Idle'); anda(2.5); al.livre(true); out.push({lugar, g: 'patas na linha da frente', em, embaixo: V.length > 200 ? menor : -99}); }
    for (const g in GAVETAS) {
      const poe = c => al.lugar.dentro(...al.lugar.noMundo(...c)), k = vez + (vez >> 2), c = poe(CANTOS[k % 4]); [al.S.x, al.S.z] = c; if (vez++ % 2) { P.poeBola('ball'); const q = poe(CANTOS[(k + 1) % 4]); Object.assign(P.bola, {x: q[0], z: q[1], y: P.bola.r}); P.bola.solta(0, 0, 0); if (g === 'roupas') al.brinca(P.bola); anda(g === 'roupas' ? 1.2 + vez % 3 : .4); }
      if (g === 'casinha') P.casinha(GAVETAS[g], true); /* já de pé: quem monta a malha é o laço de desenho, parado aqui. A subida dela é coberta em demo.cjs e no teste do aplicativo */
      document.querySelector(`[data-gaveta=${g}]`).click(); await quadros(2); document.querySelector(`[data-item=${GAVETAS[g]}]`).click(); await pausa(40); await quadros(2); anda(12); g === 'casinha' ? medeToca() : mede(g); D.J.volta(); if (P.bola.tem) P.tiraBola(); await pausa(300); anda(1);
    }
    P.est.parado = false;
  }
  return out;
};

// os três chamados: onde estão, com o aviso mais comprido na tela e com cada gaveta aberta
const CANTOS_ = async () => {
  const D = DEMO, P = D.P, pausa = ms => new Promise(r => setTimeout(r, ms)), out = [], B = [...document.querySelectorAll('.apj-canto')], nome = b => b.dataset.canto, vis = b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden' && !b.closest('[hidden]'), R = b => b.getBoundingClientRect(), cruza = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;
  const aviso = document.querySelector('.apj-recado'), era = aviso.innerHTML, ve = aviso.className; aviso.textContent = 'Toque de novo no abajur quando quiser acordar Bartolomeu, que está dormindo.'; aviso.classList.add('ve'); await pausa(60);
  const outros = [...document.querySelectorAll('.apj-topo>*,.apj-doca,#abre')].filter(vis).map(b => [b.id || b.className, R(b)]).concat([['aviso', R(aviso)]]), ruim = []; outros.forEach(([q, o], i) => { for (const [k, d] of outros.slice(i + 1)) if (cruza(o, d)) ruim.push(`${q} em cima de ${k}`); });
  if (B.length !== 3) ruim.push(B.length + ' chamados'); for (const b of B) { const r = R(b), n = nome(b); if (!vis(b)) ruim.push(n + ' escondido'); if (Math.min(r.width, r.height) < 44) ruim.push(`${n} com ${Math.min(r.width, r.height)} pontos`); if (r.left < 0 || r.top < 0 || r.right > innerWidth + .5 || r.bottom > innerHeight + .5) ruim.push(n + ' fora da tela'); for (const [q, o] of outros) if (cruza(r, o) && !(n === 'abajur' && /doca/.test(q))) ruim.push(n + ' encosta em ' + q); for (const o of B) if (o !== b && cruza(r, R(o))) ruim.push(n + ' encosta em ' + nome(o)); const m = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!m || m.closest('.apj-canto') !== b) ruim.push(n + ' tapado por ' + (m && m.className)); }
  out.push(['gramado', ruim.length ? ruim.join(', ') : true]); aviso.innerHTML = era; aviso.className = ve;
  for (const g of ['comida', 'brinquedos', 'roupas', 'casinha']) { document.querySelector(`[data-gaveta=${g}]`).click(); await pausa(120); const q = B.filter(vis).map(nome); out.push(['gaveta de ' + g, q.length ? 'ainda à vista: ' + q.join() : true]); D.J.volta(); await pausa(300); } if (B.filter(vis).length !== 3) out.push(['depois das gavetas', 'não voltaram']); return out;
};
// o estúdio não tem gramado: a câmera se afasta o que faltar para o pet caber entre as barras, solto e no guarda-roupa com a coroa
const ESTUDIO = async ([especie, fase]) => {
  const D = DEMO, v = D.v, pausa = ms => new Promise(r => setTimeout(r, ms)); v.fase = fase; v.lugar = 'estudio'; v.pet = D.M.read({...v.pet, species: especie, xp: {baby: 0, teen: 700, adult: 1900}[fase], coins: 900, equipped: {...v.pet.equipped, head: '', face: '', neck: '', body: '', back: '', feet: '', den: ''}}); await D.aplica(); const P = D.P, al = P.pet.alma, m = P.pet.m, anda = s => { for (let i = 0; i < s * 20; i++) P.vive(.05); }; P.est.parado = true; P.movimento(false); al.arruma && al.arruma();
  const coroa = [0, 0, 0]; for (const k of AP_PET_TRAJE.monta(m, P.pet.M.d, {head: 'crown'}, [1, 1, 1]).pecas) { const a = k.p || k.pos || k.v; for (let i = 0; i < a.length; i += 3) if (a[i + 1] > coroa[1]) coroa.splice(0, 3, a[i], a[i + 1], a[i + 2]); }
  const mede = g => { const r = q => document.querySelector(q).getBoundingClientRect(), G = g && r('.apj-gaveta'), lado = G && G.left > innerWidth * .3, barra = Math.max(...[...document.querySelectorAll('.apj-topo>*')].map(q => q.getBoundingClientRect().bottom)), piso = Math.min(r('.apj-doca').top, G && !lado ? G.top : 1e9), direita = lado ? G.left : innerWidth, patas = P.pet.bi.pernas.map(q => P.projeta(al.noMundo(q.onde))), alto = P.projeta(al.noMundo(P.pet.bi.ponto('cabeca', g ? coroa : [0, m.topoP[1], m.topoP[2]]))), x = [P.projeta(P.cabeca()), alto, ...patas].map(q => q[0]); return [piso - Math.max(...patas.map(q => q[1])), alto[1] - barra, Math.min(...x, ...x.map(q => direita - q))]; };
  anda(4); const a = mede(''); document.querySelector('[data-gaveta=roupas]').click(); await pausa(60); document.querySelector('[data-item=crown]').click(); await pausa(60); anda(8); const b = mede('roupas'); D.J.volta(); await pausa(300); P.movimento(true); P.est.parado = false; const ruim = [['solto', a], ['guarda-roupa', b]].filter(([, q]) => Math.min(...q) < 0).map(([n, q]) => `${n} (embaixo, em cima, dos lados) ${q.map(v => v.toFixed(0)).join(', ')}`); return ruim.length ? ruim.join('; ') : true;
};

(async () => {
  const s = http.createServer((q, w) => { w.setHeader('content-type', 'text/html; charset=utf-8'); w.end(fs.readFileSync(ARQ)); }); await new Promise(r => s.listen(0, '127.0.0.1', r)); let certas = 0, falhas = 0;
  const n = await chromium.launch({args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  for (const i of (QUAIS || TELAS.map((_, i) => i).join()).split(',').map(Number)) {
    const [w, h, movel, faixa] = TELAS[i], t0 = Date.now(), c = await n.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 1, hasTouch: true, isMobile: movel}), p = await c.newPage(), erros = [], folga = {}, ruins = []; p.on('pageerror', e => erros.push(e.message));
    if (faixa) { const [top, right, bottom, left] = faixa; await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', {insets: {top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left}}); }
    await p.goto(`http://127.0.0.1:${s.address().port}/?guarda&nivel=4`); await p.waitForFunction(() => window.DEMO && DEMO.P && DEMO.P.pet && DEMO.P.pet.alma, null, {timeout: 120000}); await p.addStyleTag({content: '*,*::before,*::after{transition:none!important;animation:none!important}'});
    for (const e of PETS) for (const f of FASES) for (const q of await p.evaluate(UM, [e, f, CASAS, GAVETAS])) {
      const o = folga[q.g] = folga[q.g] || {embaixo: 1e9, encima: 1e9, lado: 1e9}; for (const k in o) if (k in q) o[k] = Math.min(o[k], Math.round(q[k])); if (Math.min(q.embaixo, q.encima ?? 0, q.lado ?? 0, q.arte ?? 0) >= 0) certas++; else { falhas++; ruins.push(`${e}/${f}, ${q.lugar}, ${q.g} (${q.em}): embaixo ${q.embaixo.toFixed(0)}, ${q.arte === undefined ? '' : `em cima ${q.encima.toFixed(0)}, dos lados ${q.lado.toFixed(0)}, ilustração ${q.arte.toFixed(1)}`}`); } }
    for (const [q, v] of await p.evaluate(CANTOS_)) if (v === true) certas++; else { falhas++; ruins.push('chamados, ' + q + ': ' + v); }
    for (const e of PETS) for (const f of FASES) { const v = await p.evaluate(ESTUDIO, [e, f]); if (v === true) certas++; else { falhas++; ruins.push(`${e}/${f}, estúdio: ${v}`); } }
    if (erros.length) { falhas++; ruins.push(erros[0]); }
    console.log(`${ruins.length ? '  FALHOU ' : '  certo  '}${w} × ${h}${faixa ? ' com a faixa do iPhone' : ''}: ${PETS.length * FASES.length} corpos, ${CASAS.length} ambientes, gramado e 4 gavetas  [menor folga, em pontos: ${Object.entries(folga).map(([g, o]) => `${g} ${o.embaixo} embaixo` + (o.encima < 1e9 ? `, ${o.encima} em cima, ${o.lado} dos lados` : '')).join('; ')}]  ${Math.round((Date.now() - t0) / 1000)} s`); for (const r of ruins) console.log('           ' + r); await c.close();
  }
  await n.close(); s.close(); console.log(`encaixe: ${certas} certas, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
})();

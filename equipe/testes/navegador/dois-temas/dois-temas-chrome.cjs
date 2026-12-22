'use strict';
// "Só os temas Metal 3D e Roxo Profundo" (professor-dois-temas) no Chromium: páginas reais da referência, dados vazios, sem rede.
// Uso (da raiz): node equipe/testes/navegador/dois-temas/dois-temas-chrome.cjs [pasta-das-capturas]
// Bancada: Chromium headless, não é o Xiaomi.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../../..'); process.chdir(RAIZ);
const L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs'));
const base = L.referenciaEfetiva(L.lerJson('equipe/canonico/manifesto.json'));
const novo = L.aplicarCorrecao(base, L.lerJson('AgendaPersonal-Professor-Dois-Temas-Para-Revisar.agenda.json'));
// Só no teste: a tela "Personalizar" abre sem a conta do professor.
const trava = 'if(A()&&typeof M==="function")M()'; if (novo.files['index.html'].split(trava).length !== 2) throw Error('trava não encontrada');
const paginas = {'/': '<!doctype html>', '/antes.html': base.files['professor.html'], '/prof.html': novo.files['professor.html'], '/aval.html': novo.files['avaliacoes.html'],
  '/index.html': novo.files['index.html'].replace(trava, () => 'M()')};
const fotos = process.argv[2];
let total = 0, falhas = 0;
const ok = (n, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + n + (v ? '' : ' :: ' + JSON.stringify(d))); };
const DOIS = ['Metal 3D TL', 'Roxo Profundo 3D'];
(async () => {
  const srv = http.createServer((q, r) => { const h = paginas[q.url]; r.writeHead(h ? 200 : 404, {'content-type': 'text/html; charset=utf-8'}); r.end(h || ''); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port, nav = await chromium.launch();
  const abrir = async (salvo, largura = 393) => { const c = await nav.newContext({viewport: {width: largura, height: 851}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR'});
    await c.route(u => u.hostname !== '127.0.0.1' && /^http/.test(u.protocol), r => r.abort()); const pg = await c.newPage(), erros = []; pg.on('pageerror', e => erros.push(e.message));
    await pg.goto(U + '/'); await pg.evaluate(s => { for (const k in s) localStorage.setItem(k, JSON.stringify(s[k])); }, salvo); return {c, pg, erros}; };
  const D = 'agendaPersonalTL_design_v1', I = 'agendaPersonalTL_icon_finish_v1', B = 'ap_professor_marca_159_professor_teste';
  const estado = pg => pg.evaluate(() => [document.documentElement.dataset.agendaDesign, document.documentElement.dataset.agendaCardStyle, document.documentElement.dataset.agendaIconFinish]);
  try {
    await Promise.all([[null, 'deep-tl'], ['current', 'deep-tl'], ['neon-tl', 'deep-tl'], ['pro-tl', 'deep-tl'], ['metal-tl', 'metal-tl'], ['deep-tl', 'deep-tl']].map(async ([t, quer]) => {
      const cores = {version: 1, id: 'custom', name: 'Minhas cores', primary: '#112233', secondary: '#445566', background: '#0d0e12'};
      const {c, pg, erros} = await abrir({...(t && {[D]: {version: 1, id: t, metalColors: cores}}), [I]: {version: 1, id: 'matte', cards: 'colored'}});
      await pg.goto(U + '/prof.html'); await pg.waitForTimeout(700); const a = await estado(pg);
      ok(`salvo ${t || 'nada'}: painel em ${quer}, cartões no fundo do tema, ícones foscos mantidos`, a.join() === quer + ',theme,matte', a);
      if (t) ok(`salvo ${t}: cores guardadas do Metal continuam`, await pg.evaluate(k => JSON.parse(localStorage.getItem(k)).metalColors.primary, D) === '#112233');
      await pg.goto(U + '/aval.html'); await pg.waitForTimeout(500); ok(`salvo ${t || 'nada'}: Avaliações em ${quer}`, (await estado(pg)).slice(0, 2).join() === quer + ',theme', await estado(pg));
      ok(`salvo ${t || 'nada'}: sem erro de JS`, !erros.length, erros); await c.close(); }));
    // Controle: sem a correção as opções estão lá (o teste enxerga a diferença).
    const olhar = pg => pg.evaluate(() => { openColorPanel(); const v = e => e.getClientRects().length > 0; return {temas: [...document.querySelectorAll('[data-app-design]')].filter(v).map(e => e.querySelector('strong').textContent),
      cartoes: [...document.querySelectorAll('[data-card-style]')].filter(v).length, foscos: [...document.querySelectorAll('[data-icon-finish]')].filter(v).length}; });
    { const {c, pg} = await abrir({}); await pg.goto(U + '/antes.html'); await pg.waitForTimeout(500); const o = await olhar(pg); ok('controle: antes, 5 temas e 2 opções de cartões', o.temas.length === 5 && o.cartoes === 2, o); await c.close(); }
    for (const w of [320, 393]) { const {c, pg, erros} = await abrir({[D]: {version: 1, id: 'deep-tl'}}, w); await pg.goto(U + '/prof.html'); await pg.waitForTimeout(500); const o = await olhar(pg);
      ok(w + ' px: painel de cores só com os dois temas', o.temas.join() === DOIS.join() && o.cartoes === 0 && o.foscos === 2, o);
      const l = await pg.evaluate(() => ['metal-tl', 'deep-tl'].map(i => { const e = document.querySelector(`[data-app-design="${i}"]`), r = e.getBoundingClientRect(); return [r.left, r.width, e.scrollWidth <= e.clientWidth]; }));
      ok(w + ' px: cartões na mesma largura, sem corte', l[0].join() === l[1].join() && l[0][2], l);
      await pg.evaluate(() => document.querySelector('[data-app-design="metal-tl"]').scrollIntoView({block: 'start'})); await pg.waitForTimeout(400);
      if (fotos) await pg.screenshot({path: `${fotos}/painel-${w}.png`});
      await pg.click('[data-app-design="metal-tl"]'); ok(w + ' px: trocar para o Metal', (await estado(pg))[0] === 'metal-tl'); await pg.click('[data-app-design="deep-tl"]'); ok(w + ' px: voltar ao Roxo Profundo', (await estado(pg))[0] === 'deep-tl' && !erros.length, erros); await c.close(); }
    { // Tela "Personalizar", na página de fora, com o painel aberto por baixo.
      const {c, pg, erros} = await abrir({[D]: {version: 1, id: 'neon-tl'}, [I]: {version: 1, id: 'theme', cards: 'colored'}, [B]: {name: 'Professor Fictício', design: 'neon', completed: true}});
      await pg.goto(U + '/index.html'); await pg.waitForTimeout(1200); const antesErros = erros.length;
      await pg.evaluate(async h => { const f = document.createElement('iframe'); f.srcdoc = h; f.style.cssText = 'width:100%;height:400px'; const p = new Promise(r => f.onload = r); document.body.appendChild(f); await p; }, novo.files['professor.html']);
      await pg.waitForTimeout(700); await pg.evaluate(() => APeditTeacherBrand()); await pg.waitForTimeout(500);
      const o = await pg.evaluate(() => { const v = e => e.getClientRects().length > 0, q = s => [...document.querySelectorAll('#apTeacherSetup ' + s)]; return {temas: q('#apsDesigns button').filter(v).map(e => e.textContent.trim()), marcado: q('#apsDesigns [aria-pressed=true]').map(e => e.textContent.trim()), cartoes: q('[data-setup-cards]').filter(v).length, foscos: q('[data-setup-finish]').filter(v).length, texto: q('[data-setup-text]').filter(v).length}; });
      ok('Personalizar: só os dois temas, sem "Cor dos cartões"', o.temas.join() === DOIS.join() && o.cartoes === 0 && o.foscos === 2 && o.texto === 3, o); ok('Personalizar: Roxo Profundo marcado', o.marcado.join() === DOIS[1], o.marcado);
      await pg.evaluate(() => document.querySelector('#apsDesigns').scrollIntoView({block: 'center'})); await pg.waitForTimeout(300); if (fotos) await pg.screenshot({path: fotos + '/personalizar.png'});
      await pg.evaluate(() => { [...document.querySelectorAll('#apsDesigns button')].find(e => /Metal/.test(e.textContent)).click(); document.getElementById('apsSave').click(); }); await pg.waitForTimeout(300);
      const s = await pg.evaluate(([d, i]) => [JSON.parse(localStorage.getItem(d)).id, JSON.parse(localStorage.getItem(i)).cards], [D, I]); ok('Personalizar: salvar com o Metal grava o Metal', s.join() === 'metal-tl,theme', s);
      ok('Personalizar: nenhum erro de JS novo', erros.length === antesErros, erros); await c.close(); }
  } finally { await nav.close(); srv.close(); }
  console.log(`${total - falhas}/${total}`); process.exit(falhas ? 1 : 0);
})();

'use strict';
// 1.12.422: a Personalização rola com o dedo e fica legível no tema claro. Toques de verdade (touchStart/Move/End), aluno fictício, sem rede. Confere:
//  1) o dedo sobe e desce a tela inteira em 320, 360 e 412 px, nos dois temas, também depois de mexer numa chave; a 1.12.421 reprova;
//  2) mexer numa opção não faz a tela pular, e a opção é gravada; 3) a entrada rola em celular pequeno; Início, que já rolava, continua rolando;
//  4) a tela não anda de lado e a proteção contra "puxar para atualizar" segue no html; 5) contraste mínimo de 4,5 em cinco cores, nos dois temas.
// Uso: node equipe/testes/navegador/personalizacao-422/personalizacao-chrome.cjs [pacote.agenda.json]   (TELAS=<pasta> salva as fotos)
const fs = require('node:fs'), path = require('node:path'), {chromium} = require('playwright');
const {VELHO, NOVO, site, pagina, auditar, PL} = require('../cores-claras-422/cores-claras-chrome.cjs'), TELAS = process.env.TELAS;
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 1500))); };
async function arrasta(page, cdp, dy) { // dy negativo: o dedo sobe e a página desce
  const x = 6, h = page.viewportSize().height, y0 = Math.round(h * (dy < 0 ? .8 : .25)), toque = (type, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]});
  await toque('touchStart', y0); for (let i = 1; i <= 15; i++) { await toque('touchMove', y0 + dy * i / 15); await page.waitForTimeout(16); } await toque('touchEnd'); await page.waitForTimeout(250);
}
async function abre(br, dir, {modo = 'escuro', cor = '#8439d6', largura = 390, altura = 844}) {
  const {ctx, page, erros} = await pagina(br, dir, largura); await page.setViewportSize({width: largura, height: altura});
  await page.evaluate(({plans, modo, cor}) => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', studentUid: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, plans}};
    window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'uid-ficticio'})}; APstudentUI.activate(); profileSettings(); chooseColor(cor); chooseMode(modo);
  }, {plans: PL, modo, cor}); await page.waitForTimeout(300);
  return {ctx, page, erros, cdp: await ctx.newCDPSession(page)};
}
const y = page => page.evaluate(() => Math.round(scrollY)), fim = page => page.evaluate(() => Math.round(document.documentElement.scrollHeight - innerHeight));
async function rolagem(br, dir, o) {
  const {ctx, page, erros, cdp} = await abre(br, dir, o), r = {fim: await fim(page)}, ate = async dy => { for (let i = 0; i < 6; i++) await arrasta(page, cdp, dy); return y(page); };
  r.baixo = await ate(-400); r.salvar = await page.evaluate(() => { const b = document.querySelector('#genderNext .continue-btn').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }); r.cima = await ate(400);
  await page.evaluate(() => document.getElementById('soundToggle').closest('.switch').scrollIntoView({block: 'center', behavior: 'instant'})); const antes = await y(page);
  await page.locator('#soundToggle').locator('..').tap(); await page.waitForTimeout(250); r.pulo = await y(page) - antes; r.gravou = await page.evaluate(() => prefs().sound === false); r.volta = await ate(400);
  Object.assign(r, await page.evaluate(() => { scrollTo(80, 0); const lado = scrollX; scrollTo(0, 0); return {lado, trava: getComputedStyle(document.documentElement).overscrollBehaviorY, corpo: getComputedStyle(document.body).overflowY}; }));
  await page.evaluate(() => route('home')); await arrasta(page, cdp, -300); r.inicio = await page.evaluate(() => homeScroll.scrollTop); r.erros = erros; await ctx.close(); return r;
}
async function entrada(br, dir) {
  const {ctx, page} = await pagina(br, dir, 360); await page.setViewportSize({width: 360, height: 560}); const cdp = await ctx.newCDPSession(page), f = await fim(page);
  for (const dy of [-400]) await arrasta(page, cdp, dy * .8); const v = await y(page); await arrasta(page, cdp, 300); const c = await y(page); await ctx.close(); return {fim: f, baixo: v, cima: c};
}
async function cores(br, dir, o) {
  const {ctx, page, erros} = await abre(br, dir, {...o, altura: 1130}); const baixos = (await page.evaluate(auditar)).filter(x => !/mini-(?:widgets|bars)/.test(x[1])), /* desenho das miniaturas de tema, não é texto */ foto = await page.screenshot(); await ctx.close(); return {baixos, foto, erros};
}
(async () => {
  const velho = site(VELHO), novo = site(NOVO), br = await chromium.launch({args: ['--no-sandbox']}), r = {}, fila = [];
  const pede = (k, f) => fila.push(async () => { r[k] = await f(); });
  for (const largura of [320, 360, 412]) for (const modo of ['claro', 'escuro']) pede(`rola ${largura} ${modo}`, () => rolagem(br, novo, {largura, modo}));
  pede('rola velho', () => rolagem(br, velho, {largura: 412, modo: 'claro'})); pede('entrada novo', () => entrada(br, novo)); pede('entrada velho', () => entrada(br, velho));
  const CORES = {roxo: '#8439d6', amarelo: '#ffd43d', ciano: '#06d0d2', verde: '#00d98d', laranja: '#ff942e'};
  for (const modo of ['claro', 'escuro']) for (const n of Object.keys(CORES)) for (const [lado, d] of [['velho', velho], ['novo', novo]]) pede(`${modo} ${n} ${lado}`, () => cores(br, d, {modo, cor: CORES[n]}));
  await Promise.all([0, 1, 2, 3].map(async () => { for (let f; f = fila.shift();) await f(); }));
  for (const largura of [320, 360, 412]) for (const modo of ['claro', 'escuro']) { const k = `rola ${largura} ${modo}`, x = r[k];
    ver(k + ': o dedo leva até o fim, mostra "Salvar e continuar" e volta ao topo', x.fim > 100 && Math.abs(x.baixo - x.fim) <= 2 && x.salvar && x.cima === 0, x);
    ver(k + ': mexer na chave grava, não pula a tela e ainda dá para subir', x.gravou && x.pulo === 0 && x.volta === 0, x);
    ver(k + ': não anda de lado, "puxar para atualizar" segue travado e o Início rola', x.lado === 0 && x.trava === 'none' && x.corpo === 'visible' && x.inicio > 50 && !x.erros.length, x); }
  ver('controle: na 1.12.421 o dedo não rola a Personalização', r['rola velho'].baixo === 0 && r['rola velho'].fim > 100 && r['rola velho'].volta > 0 && r['rola velho'].inicio > 100, r['rola velho']);
  ver('entrada em celular pequeno: rola até o fim e volta', r['entrada novo'].fim > 20 && Math.abs(r['entrada novo'].baixo - r['entrada novo'].fim) <= 2 && r['entrada novo'].cima === 0, r['entrada novo']);
  ver('controle: na 1.12.421 a entrada não rola', r['entrada velho'].baixo === 0, r['entrada velho']);
  for (const n of Object.keys(CORES)) { ver(`claro ${n}: nenhum texto apagado`, !r[`claro ${n} novo`].baixos.length, r[`claro ${n} novo`].baixos); ver(`claro ${n}, controle: a 1.12.421 tem texto apagado`, r[`claro ${n} velho`].baixos.length >= 3, r[`claro ${n} velho`].baixos); }
  for (const n of Object.keys(CORES)) { const a = r[`escuro ${n} velho`].baixos.map(x => x[1]), b = r[`escuro ${n} novo`].baixos; ver(`escuro ${n}: nenhum texto apagado novo${n === 'roxo' ? '' : ', e nenhum sobrando'}`, b.every(x => a.includes(x[1])) && (n === 'roxo' || !b.length), b); }
  const mesa = await br.newPage(), dif = await mesa.evaluate(async fotos => { const [a, b] = await Promise.all(fotos.map(async f => { const i = new Image(); i.src = 'data:image/png;base64,' + f; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; })); let m = a.length === b.length ? 0 : 999; for (let k = 0; k < a.length; k++) m = Math.max(m, Math.abs(a[k] - b[k])); return m; }, ['velho', 'novo'].map(l => r['escuro roxo ' + l].foto.toString('base64')));
  ver('escuro roxo: tela igual à da 1.12.421 (só o branco das letras de botão muda, até 12 níveis em 255)', dif <= 12, dif);
  if (TELAS) for (const k of Object.keys(r)) if (r[k].foto) fs.writeFileSync(path.join(TELAS, 'pers ' + k + '.png'), r[k].foto);
  await br.close(); for (const d of [velho, novo]) fs.rmSync(d, {recursive: true});
  console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

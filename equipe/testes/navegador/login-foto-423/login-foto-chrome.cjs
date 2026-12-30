'use strict';
// 1.12.423: o login rola em tela pequena ou deitada e a janela "Sua foto de perfil" fica arrumada. Toques de verdade, dados fictícios, sem rede. Confere:
//  1) aluno e professor, em cinco tamanhos: o dedo alcança "Entrar" e o aviso de erro e volta ao topo; onde já cabia, a tela sai igual ponto por ponto;
//  2) tocar em "Entrar" depois de rolar envia o formulário uma vez, com o que foi digitado; 3) janela da foto, aberta pela Personalização e pelo Perfil: X no canto,
//  título e explicação em linhas separadas, "Ajustar recorte" só com foto, tudo alcançável deitado, fecha no X. A 1.12.422 reprova.
// Uso: node equipe/testes/navegador/login-foto-423/login-foto-chrome.cjs [pacote.agenda.json]   (TELAS=<pasta> salva as fotos)
const fs = require('node:fs'), path = require('node:path'), {chromium} = require('playwright');
const {pacote, site, pagina, PL} = require('../cores-claras-422/cores-claras-chrome.cjs'), TELAS = process.env.TELAS;
const NOVO = path.resolve(process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || pacote(423));
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 900))); };
async function dedo(page, cdp, dy, n = 5) { const {width: w, height: h} = page.viewportSize(), toque = (type, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x: w / 2, y}]});
  for (let k = 0; k < n; k++) { const y0 = h * (dy < 0 ? .8 : .2); await toque('touchStart', y0); for (let i = 1; i <= 9; i++) { await toque('touchMove', y0 + dy * h * .55 * i / 9); await page.waitForTimeout(9); } await toque('touchEnd'); await page.waitForTimeout(80); } }
const dentro = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; };
async function abre(br, dir, [w, h]) { const {ctx, page, erros} = await pagina(br, dir, w); await page.setViewportSize({width: w, height: h}); return {ctx, page, erros, cdp: await ctx.newCDPSession(page)}; }
async function login(br, dir, tam, quem) {
  const {ctx, page, erros, cdp} = await abre(br, dir, tam); await page.evaluate(q => showLogin(q), quem); await page.waitForTimeout(250); const r = {foto: await page.screenshot(), sobra: await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)};
  await dedo(page, cdp, -1); r.entrar = await page.evaluate(dentro, '.login .primary');
  await page.evaluate(() => { const e = document.getElementById('apAccountStatus'); e.hidden = false; e.textContent = 'E-mail ou senha incorretos. Confira os dados e tente novamente.'; }); await dedo(page, cdp, -1); r.aviso = await page.evaluate(dentro, '#apAccountStatus'); r.fotoAviso = await page.screenshot();
  await dedo(page, cdp, 1); r.topo = await page.evaluate(() => scrollY); r.lado = await page.evaluate(() => { scrollTo(60, 0); return scrollX; }); r.erros = erros; await ctx.close(); return r;
}
async function envia(br, dir) {
  const {ctx, page, cdp} = await abre(br, dir, [320, 568]); await page.evaluate(() => showLogin('Aluno')); const pedidos = []; page.on('request', q => { if (/signInWithPassword/.test(q.url())) pedidos.push(q.postDataJSON()); }); // a rede do teste é bloqueada: o pedido é visto e não sai
  await page.locator('.login input[type=email]').fill('ficticio@exemplo.com'); await page.locator('.login input[type=password]').fill('Ficticia1'); await dedo(page, cdp, -1); const b = await page.evaluate(() => { const r = document.querySelector('.login .primary').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.touchscreen.tap(...b); await page.waitForTimeout(200); await page.waitForTimeout(400); await ctx.close(); return pedidos;
}
async function foto(br, dir, de, tam) {
  const {ctx, page, erros, cdp} = await abre(br, dir, tam);
  await page.evaluate(({plans, de}) => { window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', studentUid: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, plans}}; window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'uid-ficticio'})}; APstudentUI.activate();
    if (de === 'Personalização') { profileSettings(); openProfilePhoto(); } else { route('profile'); document.querySelector('.profile-camera').click(); } }, {plans: PL, de}); await page.waitForTimeout(300);
  const r = await page.evaluate(() => { const c = s => document.querySelector(s).getBoundingClientRect(), p = c('.profile-photo-dialog-panel'), x = c('.photo-close'), f = c('.photo-modal-preview');
    return {x: Math.round(p.right - x.right), topo: Math.round(x.top - p.top), largura: x.width, cobre: x.left < f.right && x.right > f.left && x.bottom > f.top, separados: [...document.querySelectorAll('#profilePhotoDialog .photo-source-option')].filter(b => b.checkVisibility()).map(b => b.querySelector('small').getBoundingClientRect().top >= b.querySelector('strong').getBoundingClientRect().bottom - 1), ajustar: document.getElementById('adjustStudentPhoto').checkVisibility()}; });
  r.foto = await page.screenshot(); await page.evaluate(() => { for (const id of ['adjustStudentPhoto', 'removeProfilePhoto']) document.getElementById(id).hidden = false; }); r.comFoto = await page.evaluate(() => document.getElementById('adjustStudentPhoto').checkVisibility());
  await dedo(page, cdp, -1, 3); r.remover = await page.evaluate(dentro, '#removeProfilePhoto'); await dedo(page, cdp, 1, 3); r.fechar = await page.evaluate(dentro, '.photo-close');
  if (r.fechar) await page.locator('.photo-close').tap(); r.fechou = await page.evaluate(() => document.getElementById('profilePhotoDialog').hidden); r.erros = erros; await ctx.close(); return r;
}
(async () => {
  const dirs = {velho: site(pacote(422)), novo: site(NOVO)}, br = await chromium.launch({args: ['--no-sandbox']}), r = {}, fila = [], pede = (k, f) => fila.push(async () => { r[k] = await f(); });
  const TAM = [[320, 568], [360, 560], [360, 640], [740, 340], [393, 852]], FOTO = [[360, 640], [740, 340]];
  for (const l of ['velho', 'novo']) { for (const t of TAM) for (const q of ['Aluno', 'Professor']) pede(`${l} ${q} ${t}`, () => login(br, dirs[l], t, q)); for (const t of FOTO) for (const de of ['Personalização', 'Perfil']) pede(`${l} foto ${de} ${t}`, () => foto(br, dirs[l], de, t)); }
  pede('envia', () => envia(br, dirs.novo)); await Promise.all([0, 1, 2, 3].map(async () => { for (let f; f = fila.shift();) await f(); }));
  for (const t of TAM) for (const q of ['Aluno', 'Professor']) { const n = r[`novo ${q} ${t}`], v = r[`velho ${q} ${t}`], {foto: _, fotoAviso: __, ...x} = n;
    ver(`login ${q} ${t.join('x')}: alcança "Entrar" e o aviso, volta ao topo, não anda de lado`, n.entrar && n.aviso && n.topo === 0 && n.lado === 0 && !n.erros.length, x);
    if (t[1] >= 640) ver(`login ${q} ${t.join('x')}: tela igual à da 1.12.422, sem sobra`, n.foto.equals(v.foto) && n.sobra <= 0, x); }
  for (const t of ['320,568', '360,560', '740,340']) ver(`controle: na 1.12.422, ${t}, "Entrar" não é alcançado`, !r['velho Aluno ' + t].entrar);
  ver('controle: na 1.12.422, 360x640, o aviso de erro fica cortado', !r['velho Aluno 360,640'].aviso);
  ver('tocar em "Entrar" depois de rolar envia uma vez o que foi digitado', r.envia.length === 1 && r.envia[0].email === 'ficticio@exemplo.com' && r.envia[0].password === 'Ficticia1', r.envia);
  for (const t of FOTO) for (const de of ['Personalização', 'Perfil']) { const {foto: _, ...x} = r[`novo foto ${de} ${t}`];
    ver(`foto pela ${de}, ${t.join('x')}: X no canto, textos separados, "Ajustar recorte" só com foto`, x.x < 14 && x.topo < 14 && x.largura >= 40 && !x.cobre && x.separados.length === 2 && x.separados.every(Boolean) && !x.ajustar && x.comFoto, x);
    ver(`foto pela ${de}, ${t.join('x')}: tudo alcançável e fecha no X`, x.remover && x.fechar && x.fechou && !x.erros.length, x); }
  const c = r['velho foto Personalização 360,640']; ver('controle: na 1.12.422 o X cobre a foto, os textos grudam e "Ajustar recorte" aparece sem foto', c.cobre && c.separados.includes(false) && c.ajustar, {...c, foto: 0});
  if (TELAS) for (const k of Object.keys(r)) for (const f of ['foto', 'fotoAviso']) if (r[k][f]) fs.writeFileSync(path.join(TELAS, `${k} ${f}.png`), r[k][f]);
  await br.close(); for (const d of Object.values(dirs)) fs.rmSync(d, {recursive: true});
  console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

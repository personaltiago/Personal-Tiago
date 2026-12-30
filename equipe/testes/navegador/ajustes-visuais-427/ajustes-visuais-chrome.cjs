'use strict';
// 1.12.427: tela do pet, "Enquadrar foto" e busca do professor. Páginas reais, dados fictícios, sem rede; a 1.12.426 é o controle e precisa reprovar.
// Uso: node equipe/testes/navegador/ajustes-visuais-427/ajustes-visuais-chrome.cjs [pacote.agenda.json]   (TELAS=<pasta> salva as fotos)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(root, 'site-aluno/montar.cjs')), H = require('../backup-base-sincronizacao-383/backup-base-chrome.cjs');
const pacote = n => path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json')));
const P = {velho: pacote(426), novo: path.resolve(process.argv.find(a => a.endsWith('.agenda.json')) || pacote(427))}, TELAS = process.env.TELAS; if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const site = p => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(p, d); return d; };
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 900))); };
const foto = (page, n) => TELAS ? page.screenshot({path: path.join(TELAS, n + '.png')}) : null, espera = (p, ms) => p.waitForTimeout(ms);
const FICHA = [{id: 'f1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: [{id: 'e0', name: 'Agachamento', muscles: 'Geral', rows: [{reps: '10', load: 20, rest: 60}]}]}]}];
// contraste entre a letra e o fundo do próprio botão
const contraste = s => { const e = document.querySelector(s), c = getComputedStyle(e), v = new OffscreenCanvas(1, 1).getContext('2d', {willReadFrequently: true}), rgb = x => { v.fillStyle = x; v.fillRect(0, 0, 1, 1); return [...v.getImageData(0, 0, 1, 1).data].slice(0, 3); }, l = x => { const [r, g, b] = rgb(x).map(n => (n /= 255) <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, a = l(c.color), b = l(c.backgroundColor); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };

async function aluno(br, dir, nome, {tam, modo, cor}) {
  const ctx = await br.newContext({viewport: {width: tam[0], height: tam[1]}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', deviceScaleFactor: TELAS ? 2 : 1, reducedMotion: 'reduce'}), page = await ctx.newPage(), erros = [], r = {erros, pet: {}};
  page.on('pageerror', e => erros.push(e.message.slice(0, 200)));
  await page.route('**/*', x => { const u = new URL(x.request().url()); if (u.hostname !== 'localhost') return x.abort(); const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? x.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : x.fulfill({status: 404, body: ''}); });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForFunction(() => window.APstudentUI && window.APStudentFinish && window.APmascot, null, {timeout: 60000});
  await page.evaluate(({plans, modo, cor}) => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício'}, plans}}; window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'uid-ficticio'}), isTeacher: () => false};
    let s = APMascotModel.fresh(3); for (const d of [1, 2, 8, 9, 15, 16]) { const t = new Date(2026, 10, 1 + d, 10).getTime(); s = APMascotModel.reward(s, {id: 't' + d, startedAt: t, finishedAt: t + 3600000, incomplete: false, exerciseRecords: [{done: [true]}]}, 3).state; }
    for (const [a, i] of [['species', 'kitten'], ['name', 'Mimi'], ['buy', 'cap'], ['use', 'cap']]) s = APMascotModel.change(s, a, i).state; APStudentPet.save(s);
    savePref('mode', modo); savePref('color', cor); APstudentUI.activate(); dispatchEvent(new Event('ap-student-ready')); route('home');
  }, {plans: FICHA, modo, cor}); await espera(page, 900);
  await page.evaluate(() => APmascot.open()); await espera(page, 700);
  for (const aba of await page.evaluate(() => [...document.querySelectorAll('#apMascot .ap-mascot-tabs button')].map(b => b.textContent.trim()))) {
    await page.locator('#apMascot .ap-mascot-tabs button', {hasText: aba}).first().click(); await espera(page, 350);
    r.pet[aba] = await page.evaluate(() => { const x = [...document.querySelectorAll('#apMascot button:disabled')].map(b => ({uso: /em uso/i.test(b.textContent), t: b.textContent.trim().slice(0, 30), op: +getComputedStyle(b).opacity})); return {uso: x.filter(b => b.uso), outros: x.filter(b => !b.uso)}; });
    await page.evaluate(() => document.querySelector('#apMascot .ap-mascot-tabs').scrollIntoView({block: 'start'})); await foto(page, `${nome} pet ${aba}`);
  }
  r.marca = await page.evaluate(() => { const v = new OffscreenCanvas(1, 1).getContext('2d'); v.fillStyle = getComputedStyle(document.querySelector('#apMascot [aria-pressed=true]')).borderTopColor; v.fillRect(0, 0, 1, 1); return 'rgb(' + [...v.getImageData(0, 0, 1, 1).data].slice(0, 3) + ')'; }); r.moeda = await page.evaluate(() => getComputedStyle(document.querySelector('#apMascot .ap-mascot-balance svg')).color);
  await page.evaluate(() => APmascot.close());
  const jpg = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 900; const g = c.getContext('2d'); g.fillStyle = '#69b'; g.fillRect(0, 0, 600, 900); g.fillStyle = '#e8b896'; g.beginPath(); g.arc(300, 330, 120, 0, 7); g.fill(); g.fillStyle = '#734'; g.fillRect(170, 460, 260, 440); return c.toDataURL('image/jpeg').split(',')[1]; });
  await page.evaluate(() => openProfilePhoto()); await page.locator('#profilePhotoGallery').setInputFiles({name: 'f.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64')}); await page.waitForFunction(() => !document.getElementById('apStudentPhotoCrop').hidden); await espera(page, 300); await foto(page, nome + ' recorte');
  r.letra = await page.evaluate(contraste, '.ap-student-crop-save');
  r.caixas = await page.evaluate(() => { const q = s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; return {salvar: q('.ap-student-crop-save'), fechar: q('.ap-student-crop header button'), tela: q('#apStudentCropCanvas'), zoom: q('#apStudentCropZoom'), w: innerWidth, h: innerHeight, sobra: (e => e.scrollHeight - e.clientHeight)(document.querySelector('.ap-student-crop-sheet'))}; });
  const [x0, y0, x1, y1] = r.caixas.tela, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dentro = b => b[0] >= 0 && b[1] >= 0 && b[2] <= r.caixas.w && b[3] <= r.caixas.h; r.cabe = ['salvar', 'fechar', 'zoom', 'tela'].every(k => dentro(r.caixas[k])); r.proporcao = (x1 - x0) / (y1 - y0);
  if (r.cabe || tam[1] > tam[0]) { // arrasta o círculo, dá zoom e salva com toques: a parte escolhida precisa sair no centro
    await page.locator('#apStudentCropZoom').fill('3'); await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - (y1 - y0) * (120 / 900) * (528 / 560), {steps: 6}); await page.mouse.up();
    await page.locator('.ap-student-crop-save').tap(); await espera(page, 500);
    r.salvo = await page.evaluate(async () => { const s = savedProfilePhoto(); if (!s) return null; const i = new Image(); i.src = s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return {w: i.width, h: i.height, meio: [...c.getImageData(i.width / 2, i.height / 2, 1, 1).data].slice(0, 3)}; });
  }
  await ctx.close(); return r;
}
async function professor(br, html, nome, desenho, fundo) {
  const ctx = await H.contexto({newContext: o => br.newContext({...o, deviceScaleFactor: TELAS ? 2 : 1})}, html, H.conta()), erros = [], cor = {version: 1, id: 'custom', primary: '#9333ea', secondary: '#9762c5', background: fundo};
  await ctx.addInitScript(({d, cor}) => { localStorage.setItem('agendaPersonalTL_design_v1', JSON.stringify({version: 1, id: d, neonColors: cor, metalColors: cor, proColors: cor, deepColors: cor})); localStorage.setItem('agendaPersonalTL_theme_v1', JSON.stringify(cor)); }, {d: desenho, cor});
  const page = await H.abrirApp(ctx, erros), r = {erros, busca: {}};
  for (const [tela, id] of [['students-archived', 'studentSearch'], ['finance', 'financeSearch']]) {
    await page.evaluate(t => { showScreen(t); const c = document.getElementById('apFeedbackTeacherCount'); if (c) { c.textContent = '1 novo'; document.getElementById('apFeedbackTeacherEntry').classList.add('has-unread'); } scrollTo(0, 0); }, tela); await espera(page, 500); await foto(page, nome + ' ' + tela);
    const le = () => page.evaluate(id => { const e = document.getElementById(id), c = getComputedStyle(e), p = getComputedStyle(e.closest('.module-search')); return {visivel: e.checkVisibility(), sombra: c.boxShadow, fundo: c.backgroundColor, altura: e.offsetHeight, contorno: p.boxShadow}; }, id);
    r.busca[id] = await le(); if (await page.locator('#' + id).isVisible()) { await page.locator('#' + id).focus(); r.busca[id].foco = await le(); }
    if (id === 'studentSearch') r.novo = await page.evaluate(() => { const e = document.querySelector('#apFeedbackTeacherCount'); return getComputedStyle(e).color; });
  }
  await ctx.close(); return r;
}
const lum = c => { const [r, g, b] = c.match(/\d+/g).slice(0, 3).map(n => (n /= 255) <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, K = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
const ALUNO = {'em pé, claro, amarelo': {tam: [390, 844], modo: 'claro', cor: '#ffd43d'}, 'em pé, escuro, roxo': {tam: [390, 844], modo: 'escuro', cor: '#9634cf'}, 'pequeno, claro, ciano': {tam: [320, 568], modo: 'claro', cor: '#06d0d2'}, 'deitado, escuro': {tam: [740, 360], modo: 'escuro', cor: '#ffd43d'}, 'deitado pequeno, claro': {tam: [568, 320], modo: 'claro', cor: '#138cff'}};
const PROF = {'metal claro': ['metal-tl', '#f6f4fa'], 'metal escuro': ['metal-tl', '#060609'], 'pro claro': ['pro-tl', '#f6f4fa'], 'neon claro': ['neon-tl', '#f6f4fa']};
(async () => {
  const br = await chromium.launch({args: ['--no-sandbox']}), dirs = {}, prof = {}, r = {}; for (const l of ['velho', 'novo']) { dirs[l] = site(P[l]); prof[l] = JSON.parse(fs.readFileSync(P[l], 'utf8')).files['professor.html']; }
  const fila = []; for (const l of ['velho', 'novo']) { for (const [n, o] of Object.entries(ALUNO)) fila.push([l + ' ' + n, () => aluno(br, dirs[l], l + ' ' + n, o)]); for (const [n, a] of Object.entries(PROF)) fila.push([l + ' ' + n, () => professor(br, prof[l], l + ' ' + n, ...a)]); }
  await Promise.all(Array.from({length: 5}, async () => { while (fila.length) { const [n, f] = fila.shift(); try { r[n] = await f(); } catch (e) { ver(n + ': completou', false, e.message); } } }));
  for (const [n, o] of Object.entries(ALUNO)) { const a = r['novo ' + n], v = r['velho ' + n]; if (!a || !v) continue; const uso = Object.values(a.pet).flatMap(x => x.uso), outros = x => Object.values(x.pet).map(y => y.outros);
    ver(`pet, ${n}: o que está em uso aparece inteiro (${uso.length})`, uso.length >= 2 && uso.every(b => b.op === 1), a.pet); ver(`pet, ${n}: o indisponível continua como antes`, JSON.stringify(outros(a)) === JSON.stringify(outros(v)), outros(a));
    if (o.modo === 'claro') ver(`pet, ${n}: a marcação se vê no branco`, K(a.marca, 'rgb(247,248,244)') >= 3 && a.moeda === v.moeda, [a.marca, a.moeda]); else ver(`pet, ${n}: cores iguais às de antes`, a.marca === v.marca && a.moeda === v.moeda, [a.marca, v.marca]);
    ver(`recorte, ${n}: botão legível`, a.letra >= (o.cor === '#138cff' ? 3 : 4.5), a.letra); ver(`recorte, ${n}: tudo na tela, foto sem deformar`, a.cabe && a.caixas.sobra <= 0 && Math.abs(a.proporcao - 640 / 560) < .02, a.caixas);
    ver(`recorte, ${n}: arrastar, zoom e salvar`, a.salvo && a.salvo.w === 512 && a.salvo.h === 512 && Math.abs(a.salvo.meio[0] - 232) < 12, a.salvo); ver(`${n}: sem erro`, !a.erros.length, a.erros); }
  for (const n of Object.keys(PROF)) { const a = r['novo ' + n], v = r['velho ' + n]; if (!a || !v) continue; const b = Object.values(a.busca);
    ver(`busca, ${n}: sem caixa dentro, inclusive digitando`, b.every(x => x.visivel && x.sombra === 'none' && x.fundo === 'rgba(0, 0, 0, 0)' && x.foco.sombra === 'none' && x.foco.contorno !== 'none'), a.busca); ver(`busca, ${n}: mesma altura`, b.every((x, i) => x.altura === Object.values(v.busca)[i].altura));
    ver(`"1 novo", ${n}`, /claro/.test(n) ? K(a.novo, 'rgb(255,255,255)') >= 4.5 : a.novo === v.novo, a.novo); ver(`professor, ${n}: sem erro`, !a.erros.length, a.erros); }
  const c = r['velho em pé, claro, amarelo'], d = r['velho deitado, escuro'], m = r['velho metal claro'];
  ver('controle: a 1.12.426 apaga o que está em uso, tem botão ilegível, corta o recorte deitado, mostra a caixa na busca e o rosa', c && d && m && Object.values(c.pet).flatMap(x => x.uso).every(b => b.op === .5) && c.letra < 2 && !d.cabe && m.busca.studentSearch.sombra !== 'none' && K(m.novo, 'rgb(255,255,255)') < 2, [c?.letra, d?.cabe, m?.busca, m?.novo]);
  await br.close(); for (const x of Object.values(dirs)) fs.rmSync(x, {recursive: true}); console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

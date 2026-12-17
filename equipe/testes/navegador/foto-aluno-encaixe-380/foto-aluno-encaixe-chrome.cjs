'use strict';
// Teste no Chromium do 1.12.380 (Perfil do aluno: foto encaixada no quadro). Página real do professor, dados fictícios, sem rede.
// Uso: node equipe/testes/navegador/foto-aluno-encaixe-380/foto-aluno-encaixe-chrome.cjs [pacote] [--telas <pasta>]
// CONTROLE: no 1.12.379 (fixo) a foto fica 70x80 dentro do quadro 84x84 e o roteiro precisa reprovar.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.380-Foto-Do-Aluno-Encaixada-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

async function professor(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'pt-BR', deviceScaleFactor: 2});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#c0392b'; g.fillRect(0, 0, 320, 320);
    const aluno = (id, name, extra) => ({id, name, studentType: 'online', phone: '', location: '', notes: '', financeEnabled: false, photoDataUrl: '', trainingDocuments: [], ...extra});
    state.students.push(aluno('s1', 'Aluna Com Foto', {firebaseUid: 'u1', photoDataUrl: c.toDataURL('image/jpeg', .9)}),
      aluno('s2', 'Bruno Presencial', {studentType: 'presencial'}), aluno('s3', 'Carla Presencial', {studentType: 'presencial', photoDataUrl: c.toDataURL('image/jpeg', .9)}));
    save();
  });
  const medir = id => page.evaluate(id => {
    if (typeof closeDialog === 'function') closeDialog('studentProfileDialog'); openStudentProfile(id);
    const b = document.getElementById('profileAvatarButton'), i = document.getElementById('profileAvatarImage'), t = document.getElementById('profileAvatarInitials'), k = b.querySelector('.camera-badge');
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b), bw = parseFloat(cs.borderLeftWidth) || 0;
    const ir = i.hidden ? null : i.getBoundingClientRect(), tr = t.hidden ? null : t.getBoundingClientRect(), kr = k.getBoundingClientRect();
    const topo = kr.width ? document.elementFromPoint(kr.x + kr.width / 2, kr.y + kr.height / 2) : null;
    return {caixa: [r.width, r.height], borda: bw, foto: ir && [ir.x - r.x, ir.y - r.y, ir.width, ir.height].map(v => +v.toFixed(1)),
      iniciais: tr && [Math.round(tr.x + tr.width / 2 - r.x), Math.round(tr.y + tr.height / 2 - r.y)], camera: getComputedStyle(k).display, cameraPorCima: !!topo && k.contains(topo)};
  }, id);
  const a = await medir('s1');
  const dentro = a.caixa[0] - 2 * a.borda;
  conferir('foto preenche o quadro inteiro (sem faixa em volta)', a.foto && Math.abs(a.foto[0] - a.borda) < .6 && Math.abs(a.foto[1] - a.borda) < .6 && Math.abs(a.foto[2] - dentro) < .6 && Math.abs(a.foto[3] - dentro) < .6, JSON.stringify(a));
  if (telas && !mudo) { fs.mkdirSync(telas, {recursive: true}); await page.locator('#profileAvatarButton').screenshot({path: path.join(telas, 'foto-encaixada.png')}); }
  const b = await medir('s2');
  conferir('sem foto: iniciais no centro do quadro', b.iniciais && Math.abs(b.iniciais[0] - b.caixa[0] / 2) <= 2 && Math.abs(b.iniciais[1] - b.caixa[1] / 2) <= 2, JSON.stringify(b));
  const c = await medir('s3');
  conferir('aluno sem conta com foto: ícone da câmera continua por cima da foto', c.camera !== 'none' && c.cameraPorCima && c.foto && Math.abs(c.foto[2] - dentro) < .6, JSON.stringify(c));
  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.379-Foto-Do-Aluno-So-Ver-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await professor(browser, pacote.files['professor.html']);
    const reais = falhas; mudo = true; falhas = 0;
    try { await professor(browser, anterior.files['professor.html']); } catch (_) { falhas++; }
    const ctl = falhas; mudo = false; falhas = reais;
    console.log('Controle: página do professor do ' + anterior.version + ' (anterior à mudança)');
    conferir('controle: no ' + anterior.version + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

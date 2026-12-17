'use strict';
// Teste no Chromium do 1.12.379 (Perfil do aluno: foto só para ver). Página real do professor, dados fictícios, sem rede.
// Uso: node equipe/testes/navegador/foto-aluno-ver-379/foto-aluno-ver-chrome.cjs [pacote] [--telas <pasta>]
// CONTROLE: o mesmo roteiro no 1.12.378 (anterior à mudança, fixo) precisa reprovar: lá tocar na foto abre "Tirar foto / Galeria".
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.379-Foto-Do-Aluno-So-Ver-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };
const foto = async (page, nome) => { if (telas && !mudo) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };

async function professor(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: telas ? 2 : 1});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.clock.install({time: new Date('2026-12-17T12:00:00Z')});
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.clock.runFor(1500);
  await page.evaluate(() => {
    // Foto fictícia: quadrado desenhado no canvas (nenhuma foto real).
    const c = document.createElement('canvas'); c.width = c.height = 320; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 320, 320); gr.addColorStop(0, '#5b2a86'); gr.addColorStop(1, '#e0a36b'); g.fillStyle = gr; g.fillRect(0, 0, 320, 320);
    g.fillStyle = '#f4d7c0'; g.beginPath(); g.arc(160, 130, 62, 0, 7); g.fill(); g.beginPath(); g.arc(160, 330, 120, 0, 7); g.fill();
    const foto = c.toDataURL('image/jpeg', .85);
    const aluno = (id, name, extra) => ({id, name, studentType: 'online', phone: '', location: '', notes: '', financeEnabled: false, startDate: '', photoDataUrl: '', workoutInactive: false, trainingDocuments: [], ...extra});
    state.students.push(aluno('s1', 'Aluna Com Foto', {firebaseUid: 'uidFoto1', photoDataUrl: foto, photoRemoteRevision: 'r1'}),
      aluno('s2', 'Aluno Sem Foto', {firebaseUid: 'uidSemFoto2'}),
      aluno('s3', 'Aluno Presencial', {studentType: 'presencial'}));
    save();
  });
  const abrirPerfil = async id => { await page.evaluate(id => openStudentProfile(id), id); await page.clock.runFor(300); };
  const estado = () => page.evaluate(() => ({
    opcoes: document.getElementById('studentPhotoDialog').classList.contains('open'),
    ver: !!document.querySelector('#apStudentPhotoView.open'),
    img: document.querySelector('#apStudentPhotoView.open img')?.getAttribute('src')?.slice(0, 22) || '',
    nome: document.querySelector('#apStudentPhotoView.open figcaption')?.textContent || '',
    camera: getComputedStyle(document.querySelector('#profileAvatarButton .camera-badge')).display,
    rotulo: document.getElementById('profileAvatarButton').getAttribute('aria-label'),
    perfil: document.getElementById('studentProfileDialog').classList.contains('open')}));
  // 1. Aluno com conta e foto: tocar só amplia.
  await abrirPerfil('s1');
  let e = await estado();
  conferir('aluno com conta: sem o ícone da câmera e rótulo "Ver foto do aluno"', e.camera === 'none' && e.rotulo === 'Ver foto do aluno', JSON.stringify(e));
  await foto(page, 'perfil-aluno-com-foto');
  await page.click('#profileAvatarButton'); await page.clock.runFor(300);
  e = await estado();
  conferir('tocar na foto abre a foto ampliada (não abre Tirar foto / Galeria / Remover)', e.ver && !e.opcoes && e.img === 'data:image/jpeg;base64' && e.nome === 'Aluna Com Foto', JSON.stringify(e));
  const caixa = await page.evaluate(() => { const r = document.querySelector('#apStudentPhotoView figure').getBoundingClientRect(), i = document.querySelector('#apStudentPhotoView img').getBoundingClientRect(); return {w: Math.round(r.width), h: Math.round(r.height), iw: Math.round(i.width), ih: Math.round(i.height), top: Math.round(r.top), vw: innerWidth, vh: innerHeight}; });
  conferir('a foto fica num quadrado centralizado, sem ocupar a tela inteira', caixa.iw === caixa.ih && caixa.w < caixa.vw && caixa.h < caixa.vh * .7 && caixa.top > 80, JSON.stringify(caixa));
  await foto(page, 'foto-ampliada');
  await page.click('#apStudentPhotoView .ap-photo-view-close'); await page.clock.runFor(200);
  e = await estado();
  conferir('o × fecha só a foto; o Perfil do aluno continua aberto', !e.ver && e.perfil, JSON.stringify(e));
  await page.click('#profileAvatarButton'); await page.clock.runFor(200);
  await page.mouse.click(20, 820); await page.clock.runFor(200);
  e = await estado();
  conferir('tocar fora da foto também fecha só a foto', !e.ver && e.perfil, JSON.stringify(e));
  await page.click('#profileAvatarButton'); await page.clock.runFor(200);
  await page.keyboard.press('Escape'); await page.clock.runFor(200);
  e = await estado();
  conferir('voltar (Esc) fecha a foto antes do perfil', !e.ver && e.perfil, JSON.stringify(e));
  const gravada = await page.evaluate(() => state.students.find(s => s.id === 's1').photoDataUrl.slice(0, 22));
  conferir('a foto do aluno não muda', gravada === 'data:image/jpeg;base64');
  // 2. Aluno com conta sem foto: aviso, nada abre.
  await page.evaluate(() => closeDialog('studentProfileDialog')); await abrirPerfil('s2');
  await page.click('#profileAvatarButton'); await page.clock.runFor(300);
  e = await estado();
  const aviso = await page.evaluate(() => document.body.innerText.includes('quando o aluno colocar no aplicativo dele'));
  conferir('aluno com conta sem foto: avisa que a foto vem do app dele e não abre a troca', !e.ver && !e.opcoes && aviso && e.camera === 'none', JSON.stringify(e));
  // 3. Aluno sem conta: continua com a troca (o professor põe a foto).
  await page.evaluate(() => closeDialog('studentProfileDialog')); await abrirPerfil('s3');
  e = await estado();
  conferir('aluno sem conta: mantém o ícone da câmera e o rótulo "Alterar foto do aluno"', e.camera !== 'none' && e.rotulo === 'Alterar foto do aluno', JSON.stringify(e));
  await page.click('#profileAvatarButton'); await page.clock.runFor(300);
  e = await estado();
  conferir('aluno sem conta: tocar abre Tirar foto / Galeria como antes', e.opcoes && !e.ver, JSON.stringify(e));
  // 4. Fechar o perfil com a foto aberta fecha os dois.
  await page.evaluate(() => { closeDialog('studentPhotoDialog'); closeDialog('studentProfileDialog'); }); await abrirPerfil('s1');
  await page.click('#profileAvatarButton'); await page.clock.runFor(200);
  await page.evaluate(() => closeDialog('studentProfileDialog')); await page.clock.runFor(200);
  e = await estado();
  conferir('fechar o perfil com a foto aberta fecha os dois', !e.ver && !e.perfil, JSON.stringify(e));
  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.378-Financeiro-Sem-Mensalidade-Para-Revisar.agenda.json'));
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

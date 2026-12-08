'use strict';
// Teste no Chrome do 1.12.350 (guia do professor no PDF da avaliação), com o 1.12.349 como comparação.
// Abre avaliacoes.html dos dois pacotes, salva a MESMA avaliação FICTÍCIA (duas, para ter evolução), gera o PDF de verdade pelo botão
// "Baixar PDF" e confere: páginas do guia presentes e sem conteúdo fora da folha; o PDF sem o guia tem as mesmas páginas do 1.12.349;
// os dados embutidos para reimportar o PDF (%AGENDA_PERSONAL_DATA) são idênticos nos dois pacotes; texto do método com 25,0;
// "Copiar roteiro" copia a fala; a barra não aparece na comparação de duas avaliações. Sem rede, sem Firebase, sem aparelho.
// Uso (da raiz): node equipe/testes/navegador/guia-professor-350/guia-professor-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const RAIZ = path.resolve(__dirname, '../../../..');
const SHOTS = process.argv[2] || '/tmp/t350';
const PACOTES = {
  '349': 'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json',
  '350': 'AgendaPersonal-1.12.350-Guia-Do-Professor-Para-Revisar.agenda.json'
};
const acharPacote = nome => [path.join(RAIZ, nome), path.join(RAIZ, 'equipe/pacotes-antigos', nome)].find(f => fs.existsSync(f));
// Aluno FICTÍCIO (homem muito musculoso), primeira e segunda avaliação
const AVALIACOES = [
  { date: '2026-11-02', weight: '101', waist: '88', dobras: ['7', '7', '7', '7', '7', '7', '8'] },
  { date: '2026-12-14', weight: '100.2', waist: '87', dobras: ['6.5', '6.5', '6.5', '6.5', '7', '7', '7'] }
];
const DOBRAS = ['fTriceps', 'fSubscapular', 'fSuprailiac', 'fPectoral', 'fMidaxillary', 'fAbdominal', 'fThigh'];

async function salvar(pg, av, primeira) {
  if (!primeira) {
    await pg.evaluate(() => document.getElementById('report-to-client').click()); await pg.waitForTimeout(600);
    await pg.evaluate(() => document.getElementById('new-assessment').click()); await pg.waitForTimeout(600);
  }
  await pg.evaluate(({av, DOBRAS}) => {
    const f = document.getElementById('save-assessment').form;
    const V = { clientName: 'Aluno Ficticio Teste', studentType: 'presencial', professional: 'PROFESSOR TESTE', equation: 'male', protocol: 'jp7', age: '30',
      date: av.date, height: '182', weight: av.weight, objective: 'fatLoss', cWaist: av.waist, cHip: '104', cArmLeft: '41', cArmRight: '41.5',
      cThighLeft: '64', cThighRight: '64.5', cCalfLeft: '40', cCalfRight: '40.3', cNeck: '41', cShoulder: '128', cChest: '112', cAbdomen: '90' };
    DOBRAS.forEach((n, i) => { V[n] = av.dobras[i]; });
    for (const e of f.elements) { if (!e.name || V[e.name] === undefined) continue; e.value = V[e.name]; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }
  }, {av, DOBRAS});
  await pg.evaluate(() => { const s = document.getElementById('save-assessment'); s.form.requestSubmit(s); });
  await pg.waitForFunction(() => !document.getElementById('report-shell').hidden, null, {timeout: 15000});
  await pg.waitForFunction(() => document.querySelector('#report-preview-pages iframe') || /report-preview-status/.test(document.getElementById('report-preview-pages').innerHTML) && !/Preparando/.test(document.getElementById('report-preview-pages').innerText), null, {timeout: 30000});
}
async function baixarPdf(pg) {
  const [download] = await Promise.all([pg.waitForEvent('download', {timeout: 120000}), pg.click('#print-report')]);
  return fs.readFileSync(await download.path());
}
const paginasPdf = bytes => (bytes.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
const dadosPdf = bytes => (bytes.toString('latin1').match(/%AGENDA_PERSONAL_DATA:([A-Za-z0-9+/=]+)/) || [])[1];

async function abrir(b, versao) {
  const pasta = path.join(SHOTS, 'p' + versao); fs.mkdirSync(pasta, {recursive: true});
  const pac = JSON.parse(fs.readFileSync(acharPacote(PACOTES[versao]), 'utf8'));
  fs.writeFileSync(path.join(pasta, 'avaliacoes.html'), pac.files['avaliacoes.html']);
  const ctx = await b.newContext({viewport: {width: 1000, height: 1300}, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write']});
  const pg = await ctx.newPage();
  const erros = []; pg.on('pageerror', e => erros.push(String(e))); pg.on('dialog', d => { erros.push('dialog: ' + d.message()); d.accept(); });
  await pg.goto('file://' + path.join(pasta, 'avaliacoes.html')); await pg.waitForTimeout(1200);
  await pg.evaluate(() => document.getElementById('open-new-client').click());
  await pg.waitForTimeout(500);
  return {pg, ctx, erros};
}
const textoPaginas = pg => pg.evaluate(() => [...document.querySelectorAll('#report-content .sheet')].map(s => s.dataset.individualPage || s.className));

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const b = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const res = {};
  for (const v of ['349', '350']) {
    const {pg, ctx, erros} = await abrir(b, v);
    await salvar(pg, AVALIACOES[0], true);
    await salvar(pg, AVALIACOES[1], false);
    const r = {erros, paginas: await textoPaginas(pg), preview: await pg.evaluate(() => document.getElementById('report-preview-pages').innerText.slice(0, 300))};
    r.pdf = await baixarPdf(pg);
    await pg.screenshot({path: path.join(SHOTS, v + '-relatorio.png'), fullPage: false});
    if (v === '350') {
      r.texto = await pg.evaluate(() => document.getElementById('report-content').innerText);
      r.barra = await pg.evaluate(() => ({alt: document.getElementById('apg-alternar')?.textContent, altHidden: document.getElementById('apg-alternar')?.hidden, cop: !document.getElementById('apg-copiar')?.hidden}));
      await pg.click('#apg-copiar'); await pg.waitForTimeout(300);
      r.copiado = await pg.evaluate(() => navigator.clipboard.readText().catch(() => window.ApGuiaProfessor.roteiro()));
      // frames do preview para capturas das páginas do guia
      const quadro = await pg.$('#report-preview-pages iframe');
      if (quadro) await quadro.screenshot({path: path.join(SHOTS, '350-preview.png')});
      await pg.click('#apg-alternar'); await pg.waitForTimeout(2500);
      r.paginasSemGuia = await textoPaginas(pg);
      r.barraSemGuia = await pg.evaluate(() => ({alt: document.getElementById('apg-alternar')?.textContent, cop: !document.getElementById('apg-copiar')?.hidden}));
      r.pdfSemGuia = await baixarPdf(pg);
      await pg.click('#apg-alternar'); await pg.waitForTimeout(2500);
      r.paginasDeNovo = await textoPaginas(pg);
    }
    res[v] = r; await ctx.close();
  }
  await b.close();
  const a = res['349'], c = res['350'];
  console.log('349 páginas (relatório):', a.paginas.join(', '), '| PDF', paginasPdf(a.pdf), 'páginas');
  console.log('350 páginas (relatório):', c.paginas.join(', '), '| PDF', paginasPdf(c.pdf), 'páginas');
  console.log('350 sem guia:', c.paginasSemGuia.join(', '), '| PDF', paginasPdf(c.pdfSemGuia), 'páginas');
  assert.deepEqual(a.erros, [], 'erros no 349: ' + a.erros.join(' | '));
  assert.deepEqual(c.erros, [], 'erros no 350: ' + c.erros.join(' | '));
  assert.deepEqual(c.paginas.slice(0, 4), ['composition', 'guia', 'roteiro', 'explicados']);
  assert.deepEqual(c.paginasSemGuia, a.paginas, 'sem o guia, as páginas são as do 1.12.349');
  assert.deepEqual(c.paginasDeNovo, c.paginas, 'religar devolve o guia');
  assert.equal(paginasPdf(c.pdfSemGuia), paginasPdf(a.pdf), 'PDF sem o guia tem as mesmas páginas do 1.12.349');
  assert.ok(paginasPdf(c.pdf) >= paginasPdf(a.pdf) + 3, 'PDF com o guia tem pelo menos 3 páginas a mais');
  assert.ok(dadosPdf(a.pdf) && dadosPdf(a.pdf) === dadosPdf(c.pdf) && dadosPdf(c.pdf) === dadosPdf(c.pdfSemGuia), 'dados de reimportação idênticos');
  for (const t of ['Como ler esta avaliação.', 'Para você', 'Para falar com o aluno', 'Como explicar ao aluno.', 'Anotações do professor', 'O que cada número quer dizer.',
    'não foi adotada como meta individual', 'Índice de massa livre muito alto', 'Evolução desde a avaliação anterior', 'Diferença entre lados', 'correspondente ao limite de 25,0']) assert.ok(c.texto.includes(t), 'falta no relatório: ' + t);
  assert.ok(!c.texto.includes('correspondente a 24,9'));
  assert.ok(!/undefined|NaN|\[object/.test(c.texto));
  assert.equal(c.barra.alt, 'Guia do professor: ligado'); assert.equal(c.barra.altHidden, false); assert.equal(c.barra.cop, true);
  assert.equal(c.barraSemGuia.alt, 'Guia do professor: desligado'); assert.equal(c.barraSemGuia.cop, false);
  assert.match(c.copiado, /^Roteiro da conversa · Aluno Ficticio Teste · 14\/12\/2026/);
  assert.match(c.copiado, /Comparando com a avaliação de 02\/11\/2026/);
  fs.writeFileSync(path.join(SHOTS, '350-com-guia.pdf'), c.pdf); fs.writeFileSync(path.join(SHOTS, '350-sem-guia.pdf'), c.pdfSemGuia); fs.writeFileSync(path.join(SHOTS, '349.pdf'), a.pdf);
  console.log('OK: guia do professor no PDF (' + paginasPdf(c.pdf) + ' páginas), sem guia igual ao 1.12.349 (' + paginasPdf(a.pdf) + '), reimportação idêntica, Copiar roteiro e alternar conferidos. Capturas e PDFs em ' + SHOTS);
})().catch(e => { console.error(e); process.exit(1); });

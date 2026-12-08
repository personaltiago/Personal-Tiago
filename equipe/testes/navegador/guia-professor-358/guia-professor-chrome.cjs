'use strict';
// Teste no Chrome do 1.12.357 (guia do professor no PDF da avaliação), com o 1.12.349 como comparação.
// Abre avaliacoes.html dos dois pacotes, salva a MESMA avaliação FICTÍCIA (duas, para ter evolução), gera o PDF de verdade pelo botão
// "Baixar PDF" e confere: a versão do aluno (padrão) tem só a página "Entendendo sua avaliação", sem nada que é só do professor, e o
// nome de sempre; a versão do professor tem o guia completo e o arquivo termina em _PROFESSOR; nenhuma página com conteúdo fora da
// folha; os dados embutidos para reimportar o PDF (%AGENDA_PERSONAL_DATA) são idênticos nos dois pacotes e nas duas versões;
// texto do método com 25,0; "Copiar roteiro" copia a fala. Sem rede, sem Firebase, sem aparelho.
// Uso (da raiz): node equipe/testes/navegador/guia-professor-357/guia-professor-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const RAIZ = path.resolve(__dirname, '../../../..');
const SHOTS = process.argv[2] || '/tmp/t358';
const PACOTES = {
  '349': 'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json',
  '350': 'AgendaPersonal-1.12.358-Guia-Professor-Letra-Maior-Para-Revisar.agenda.json'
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
  const bytes = fs.readFileSync(await download.path()); bytes.nome = download.suggestedFilename(); return bytes;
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
      const texto = () => pg.evaluate(() => document.getElementById('report-content').innerText);
      r.textoAluno = await texto();
      r.barra = await pg.evaluate(() => ({alt: document.getElementById('apg-alternar')?.textContent, altHidden: document.getElementById('apg-alternar')?.hidden, cop: !document.getElementById('apg-copiar')?.hidden}));
      await pg.click('#apg-copiar'); await pg.waitForTimeout(300);
      r.copiado = await pg.evaluate(() => navigator.clipboard.readText().catch(() => window.ApGuiaProfessor.roteiro()));
      const quadro = await pg.$('#report-preview-pages iframe');
      if (quadro) await quadro.screenshot({path: path.join(SHOTS, '350-preview-aluno.png')});
      await pg.click('#apg-alternar'); await pg.waitForTimeout(2500);
      r.paginasProfessor = await textoPaginas(pg);
      r.textoProfessor = await texto();
      r.barraProfessor = await pg.evaluate(() => document.getElementById('apg-alternar')?.textContent);
      r.pdfProfessor = await baixarPdf(pg);
      await pg.click('#apg-alternar'); await pg.waitForTimeout(2500);
      r.paginasDeNovo = await textoPaginas(pg);
    }
    res[v] = r; await ctx.close();
  }
  await b.close();
  fs.writeFileSync(path.join(SHOTS, 'aluno.pdf'), res['350'].pdf); fs.writeFileSync(path.join(SHOTS, 'professor.pdf'), res['350'].pdfProfessor);
  console.log('páginas PDF: 349', paginasPdf(res['349'].pdf), '| aluno', paginasPdf(res['350'].pdf), '| professor', paginasPdf(res['350'].pdfProfessor), '|', res['350'].paginasProfessor.join(','));
  const a = res['349'], c = res['350'];
  console.log('349 páginas (relatório):', a.paginas.join(', '), '| PDF', paginasPdf(a.pdf), 'páginas');
  console.log('357 versão do aluno:', c.paginas.join(', '), '| PDF', paginasPdf(c.pdf), 'páginas |', c.pdf.nome);
  console.log('357 versão do professor:', c.paginasProfessor.join(', '), '| PDF', paginasPdf(c.pdfProfessor), 'páginas |', c.pdfProfessor.nome);
  assert.deepEqual(a.erros, [], 'erros no 349: ' + a.erros.join(' | '));
  assert.deepEqual(c.erros, [], 'erros no 357: ' + c.erros.join(' | '));
  assert.deepEqual(c.paginas, ['composition', 'aluno', ...a.paginas.slice(1)], 'versão do aluno: síntese, Entendendo sua avaliação e as páginas de sempre');
  assert.deepEqual(c.paginasProfessor.slice(0, 4), ['composition', 'guia', 'roteiro', 'explicados']);
  assert.deepEqual(c.paginasProfessor.slice(4), a.paginas.slice(1));
  assert.deepEqual(c.paginasDeNovo, c.paginas, 'voltar à versão do aluno');
  assert.equal(paginasPdf(c.pdf), paginasPdf(a.pdf) + 1, 'versão do aluno: uma página a mais que o 1.12.349');
  assert.ok(paginasPdf(c.pdfProfessor) >= paginasPdf(a.pdf) + 3);
  assert.equal(c.pdf.nome, a.pdf.nome, 'versão do aluno com o nome de sempre');
  assert.equal(c.pdfProfessor.nome, a.pdf.nome.replace(/\.pdf$/, '_PROFESSOR.pdf'));
  assert.ok(dadosPdf(a.pdf) && dadosPdf(a.pdf) === dadosPdf(c.pdf) && dadosPdf(c.pdf) === dadosPdf(c.pdfProfessor), 'dados de reimportação idênticos');
  for (const t of ['Entendendo sua avaliação.', 'Seu resultado', 'Comparando com a avaliação de 02/11/2026', 'Seu objetivo', 'Próximos passos', 'correspondente ao limite de 25,0'])
    assert.ok(c.textoAluno.includes(t), 'falta na versão do aluno: ' + t);
  for (const t of ['Para você', 'PARA VOCÊ', 'Para falar com o aluno', 'PARA FALAR', 'Como ler esta avaliação', 'O que conferir', 'Anotações do professor', 'Índice de massa livre', 'erro de medida'])
    assert.ok(!c.textoAluno.includes(t), 'a versão do aluno não pode ter: ' + t);
  for (const t of ['Como ler esta avaliação.', 'Para você', 'Para falar com o aluno', 'Como explicar ao aluno.', 'Anotações do professor', 'O que cada número quer dizer.',
    'não foi adotada como meta individual', 'Índice de massa livre muito alto', 'Evolução desde a avaliação anterior', 'Diferença entre lados']) assert.ok(c.textoProfessor.includes(t), 'falta na versão do professor: ' + t);
  assert.ok(!c.textoAluno.includes('correspondente a 24,9'));
  assert.ok(!/undefined|NaN|\[object/.test(c.textoAluno + c.textoProfessor));
  assert.equal(c.barra.alt, 'PDF: versão do aluno'); assert.equal(c.barra.altHidden, false); assert.equal(c.barra.cop, true);
  assert.equal(c.barraProfessor, 'PDF: versão do professor');
  assert.match(c.copiado, /^Roteiro da conversa · Aluno Ficticio Teste · 14\/12\/2026/);
  fs.writeFileSync(path.join(SHOTS, '350-aluno.pdf'), c.pdf); fs.writeFileSync(path.join(SHOTS, '350-professor.pdf'), c.pdfProfessor); fs.writeFileSync(path.join(SHOTS, '349.pdf'), a.pdf);
  console.log('OK: versão do aluno (' + paginasPdf(c.pdf) + ' páginas, só as falas, nome de sempre) e do professor (' + paginasPdf(c.pdfProfessor) + ' páginas, _PROFESSOR), reimportação idêntica. PDFs em ' + SHOTS);
})().catch(e => { console.error(e); process.exit(1); });

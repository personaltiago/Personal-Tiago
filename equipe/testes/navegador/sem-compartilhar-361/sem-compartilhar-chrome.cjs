'use strict';
// Teste no Chrome do 1.12.361 (relatório da avaliação sem o "Compartilhar"), com o 1.12.360 como comparação.
// Abre avaliacoes.html dos dois pacotes, salva as MESMAS duas avaliações FICTÍCIAS e confere:
//  - a barra do relatório (individual e comparação) é a do 1.12.360 sem o botão #share-report, com "Baixar PDF" e os botões do guia;
//  - os PDFs (versão do aluno, versão do professor e comparação) baixados pelo "Baixar PDF" têm o mesmo número de páginas, o mesmo
//    nome e os mesmos dados de reimportação (%AGENDA_PERSONAL_DATA) nos dois pacotes; e as imagens das páginas são as mesmas;
//  - o "Compartilhar" de cada avaliação no histórico continua mandando o mesmo texto (navigator.share interceptado);
//  - nenhum erro de página. Sem rede, sem Firebase, sem aparelho.
// Uso (da raiz): node equipe/testes/navegador/sem-compartilhar-361/sem-compartilhar-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const RAIZ = path.resolve(__dirname, '../../../..');
const SHOTS = process.argv[2] || '/tmp/t361';
const PACOTES = {'360': 'AgendaPersonal-1.12.360-Exclusao-Definitiva-Para-Revisar.agenda.json', '361': 'AgendaPersonal-1.12.361-Sem-Compartilhar-Relatorio-Para-Revisar.agenda.json'};
const AVALIACOES = [
  {date: '2026-11-02', weight: '101', waist: '88', dobras: ['7', '7', '7', '7', '7', '7', '8']},
  {date: '2026-12-14', weight: '100.2', waist: '87', dobras: ['6.5', '6.5', '6.5', '6.5', '7', '7', '7']}
];
const DOBRAS = ['fTriceps', 'fSubscapular', 'fSuprailiac', 'fPectoral', 'fMidaxillary', 'fAbdominal', 'fThigh'];
let ok = 0, falhas = 0; const conferir = (nome, cond, det = '') => { cond ? ok++ : falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (det ? ' — ' + det : '')); };

async function salvar(pg, av, primeira) {
  if (!primeira) {
    await pg.evaluate(() => document.getElementById('report-to-client').click()); await pg.waitForTimeout(600);
    await pg.evaluate(() => document.getElementById('new-assessment').click()); await pg.waitForTimeout(600);
  }
  await pg.evaluate(({av, DOBRAS}) => {
    const f = document.getElementById('save-assessment').form;
    const V = {clientName: 'Aluno Ficticio Teste', studentType: 'presencial', professional: 'PROFESSOR TESTE', equation: 'male', protocol: 'jp7', age: '30',
      date: av.date, height: '182', weight: av.weight, objective: 'fatLoss', cWaist: av.waist, cHip: '104', cArmLeft: '41', cArmRight: '41.5',
      cThighLeft: '64', cThighRight: '64.5', cCalfLeft: '40', cCalfRight: '40.3', cNeck: '41', cShoulder: '128', cChest: '112', cAbdomen: '90'};
    DOBRAS.forEach((n, i) => { V[n] = av.dobras[i]; });
    for (const e of f.elements) { if (!e.name || V[e.name] === undefined) continue; e.value = V[e.name]; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }
  }, {av, DOBRAS});
  await pg.evaluate(() => { const s = document.getElementById('save-assessment'); s.form.requestSubmit(s); });
  await pg.waitForFunction(() => !document.getElementById('report-shell').hidden, null, {timeout: 15000});
  await pg.waitForTimeout(2500);
}
async function baixarPdf(pg) {
  const [download] = await Promise.all([pg.waitForEvent('download', {timeout: 120000}), pg.click('#print-report')]);
  const bytes = fs.readFileSync(await download.path()); return {bytes, nome: download.suggestedFilename()};
}
const paginasPdf = b => (b.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
const dadosPdf = b => (b.toString('latin1').match(/%AGENDA_PERSONAL_DATA:([A-Za-z0-9+/=]+)/) || [])[1];
// imagens das páginas (fluxos JPEG), sem datas e identificadores do arquivo
const imagensPdf = b => { const s = b.toString('latin1'), r = []; const re = /stream\r?\n/g; let m; while ((m = re.exec(s))) { const fim = s.indexOf('endstream', m.index); const c = b.subarray(m.index + m[0].length, fim); if (c[0] === 0xff && c[1] === 0xd8) r.push(crypto.createHash('sha256').update(c).digest('hex').slice(0, 16)); } return r; };
const barra = pg => pg.evaluate(() => [...document.querySelectorAll('#report-shell .toolbar-actions > *')].filter(b => !b.hidden).map(b => (b.id || '?') + ':' + b.textContent.trim()));

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const res = {};
  for (const v of ['360', '361']) {
    const pasta = path.join(SHOTS, 'p' + v); fs.mkdirSync(pasta, {recursive: true});
    const pac = JSON.parse(fs.readFileSync(path.join(RAIZ, PACOTES[v]), 'utf8'));
    fs.writeFileSync(path.join(pasta, 'avaliacoes.html'), pac.files['avaliacoes.html']);
    const ctx = await nav.newContext({viewport: {width: 1000, height: 1300}, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write']});
    const pg = await ctx.newPage(); const erros = [];
    pg.on('pageerror', e => erros.push(String(e))); pg.on('dialog', d => { erros.push('dialog: ' + d.message()); d.accept(); });
    await pg.addInitScript(() => { window.__compartilhado = []; Object.defineProperty(navigator, 'share', {configurable: true, value: async d => { window.__compartilhado.push({title: d.title, text: d.text, arquivos: (d.files || []).map(f => f.name + ':' + f.type)}); }}); });
    await pg.goto('file://' + path.join(pasta, 'avaliacoes.html')); await pg.waitForTimeout(1200);
    await pg.evaluate(() => document.getElementById('open-new-client').click()); await pg.waitForTimeout(500);
    await salvar(pg, AVALIACOES[0], true); await salvar(pg, AVALIACOES[1], false);
    const r = {erros};
    r.barraIndividual = await barra(pg);
    r.pdfAluno = await baixarPdf(pg);
    await pg.screenshot({path: path.join(SHOTS, v + '-barra-individual.png'), clip: {x: 0, y: 0, width: 1000, height: 260}});
    await pg.click('#apg-alternar'); await pg.waitForTimeout(2500);
    r.pdfProfessor = await baixarPdf(pg);
    await pg.click('#apg-alternar'); await pg.waitForTimeout(1500);
    // histórico: "Compartilhar" de uma avaliação (texto-resumo)
    await pg.evaluate(() => document.getElementById('report-to-client').click()); await pg.waitForTimeout(800);
    await pg.evaluate(() => document.querySelector('[data-share-assessment]').click()); await pg.waitForTimeout(800);
    r.compartilhadoHistorico = await pg.evaluate(() => window.__compartilhado.slice());
    // comparação das duas avaliações
    await pg.evaluate(() => document.querySelector('[data-compare-direct]').click()); await pg.waitForTimeout(3500);
    r.barraComparacao = await barra(pg);
    r.pdfComparacao = await baixarPdf(pg);
    await pg.screenshot({path: path.join(SHOTS, v + '-barra-comparacao.png'), clip: {x: 0, y: 0, width: 1000, height: 260}});
    res[v] = r; await ctx.close();
  }
  await nav.close();
  const a = res['360'], b = res['361'];
  conferir('nenhum erro de página no 1.12.360', !a.erros.length, a.erros.join(' | '));
  conferir('nenhum erro de página no 1.12.361', !b.erros.length, b.erros.join(' | '));
  conferir('1.12.360 tinha o Compartilhar na barra do relatório', a.barraIndividual.some(x => x.startsWith('share-report:')), a.barraIndividual.join(', '));
  conferir('1.12.361: barra individual = a do 1.12.360 sem o Compartilhar', JSON.stringify(b.barraIndividual) === JSON.stringify(a.barraIndividual.filter(x => !x.startsWith('share-report:'))), b.barraIndividual.join(', '));
  conferir('1.12.361: barra da comparação = a do 1.12.360 sem o Compartilhar', JSON.stringify(b.barraComparacao) === JSON.stringify(a.barraComparacao.filter(x => !x.startsWith('share-report:'))), b.barraComparacao.join(', '));
  conferir('1.12.361: "Baixar PDF" e os botões do guia continuam', b.barraIndividual.some(x => /^print-report:Baixar PDF/.test(x)) && b.barraIndividual.some(x => x.startsWith('apg-copiar:')) && b.barraIndividual.some(x => x.startsWith('apg-alternar:')));
  for (const [nome, k] of [['versão do aluno', 'pdfAluno'], ['versão do professor', 'pdfProfessor'], ['comparação', 'pdfComparacao']]) {
    const x = a[k], y = b[k];
    conferir('PDF ' + nome + ': mesmo nome', x.nome === y.nome, y.nome);
    conferir('PDF ' + nome + ': mesmo número de páginas', paginasPdf(x.bytes) === paginasPdf(y.bytes) && paginasPdf(y.bytes) > 0, paginasPdf(x.bytes) + ' = ' + paginasPdf(y.bytes));
    conferir('PDF ' + nome + ': mesmos dados de reimportação', dadosPdf(x.bytes) === dadosPdf(y.bytes), dadosPdf(y.bytes) ? 'presentes' : 'ausentes nos dois');
    const ix = imagensPdf(x.bytes), iy = imagensPdf(y.bytes);
    conferir('PDF ' + nome + ': mesmas imagens de página', ix.length > 0 && JSON.stringify(ix) === JSON.stringify(iy), ix.length + ' imagens');
    fs.writeFileSync(path.join(SHOTS, '361-' + k + '.pdf'), y.bytes);
  }
  conferir('histórico: o Compartilhar da avaliação continua mandando o mesmo texto, sem arquivo', b.compartilhadoHistorico.length === 1 && JSON.stringify(b.compartilhadoHistorico) === JSON.stringify(a.compartilhadoHistorico) && !b.compartilhadoHistorico[0].arquivos.length, JSON.stringify(b.compartilhadoHistorico[0] || {}).slice(0, 120));
  console.log('\n' + ok + ' conferências OK, ' + falhas + ' falha(s). Capturas e PDFs em ' + SHOTS);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

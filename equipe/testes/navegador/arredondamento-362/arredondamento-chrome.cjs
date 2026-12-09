'use strict';
// Teste no Chrome do 1.12.362 (mesmo arredondamento no guia do professor), com o 1.12.361 como comparação. Dados FICTÍCIOS.
//  - Caso comum (pesos de uma casa): os PDFs (aluno e professor) saem idênticos ao 1.12.361 imagem por imagem.
//  - Caso do defeito (aluna fictícia com 42,65 kg, 151 cm): no 1.12.361 o guia mostra 42,6 kg e "Leitura dos indicadores" 42,7 kg;
//    no 1.12.362 os dois mostram 42,7 kg e "X kg está Y kg acima do limite (Z kg)" fecha com os números mostrados.
// Uso (da raiz): node equipe/testes/navegador/arredondamento-362/arredondamento-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const RAIZ = path.resolve(__dirname, '../../../..');
const SHOTS = process.argv[2] || '/tmp/t362';
const PACOTES = {'361': 'AgendaPersonal-1.12.361-Sem-Compartilhar-Relatorio-Para-Revisar.agenda.json', '362': 'AgendaPersonal-1.12.362-Arredondamento-Guia-Para-Revisar.agenda.json'};
const COMUM = [
  {sexo: 'male', nome: 'Aluno Ficticio Teste', date: '2026-11-02', weight: '101', height: '182', age: '30', waist: '88', hip: '104', obj: 'fatLoss', dobras: ['7', '7', '7', '7', '7', '7', '8']},
  {sexo: 'male', nome: 'Aluno Ficticio Teste', date: '2026-12-14', weight: '100.2', height: '182', age: '30', waist: '87', hip: '104', obj: 'fatLoss', dobras: ['6.5', '6.5', '6.5', '6.5', '7', '7', '7']}
];
const DEFEITO = [{sexo: 'female', nome: 'Aluna Ficticia Arredondamento', date: '2026-10-19', weight: '42.65', height: '151', age: '31', waist: '64', hip: '83.5', obj: 'muscleGain', dobras: ['10.1', '5.8', '5', '5.2', '5.3', '5.9', '20.8']}];
const DOBRAS = ['fTriceps', 'fSubscapular', 'fSuprailiac', 'fPectoral', 'fMidaxillary', 'fAbdominal', 'fThigh'];
let ok = 0, falhas = 0; const conferir = (nome, cond, det = '') => { cond ? ok++ : falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (det ? ' — ' + det : '')); };
async function salvar(pg, av, primeira) {
  if (!primeira) {
    await pg.evaluate(() => document.getElementById('report-to-client').click()); await pg.waitForTimeout(600);
    await pg.evaluate(() => document.getElementById('new-assessment').click()); await pg.waitForTimeout(600);
  }
  await pg.evaluate(({av, DOBRAS}) => {
    const f = document.getElementById('save-assessment').form;
    const V = {clientName: av.nome, studentType: 'presencial', professional: 'PROFESSOR TESTE', equation: av.sexo, protocol: 'jp7', age: av.age,
      date: av.date, height: av.height, weight: av.weight, objective: av.obj, cWaist: av.waist, cHip: av.hip, cArmLeft: '22', cArmRight: '22',
      cThighLeft: '43.2', cThighRight: '43', cCalfLeft: '27.5', cCalfRight: '28.4', cNeck: '29', cShoulder: '87', cChest: '77', cAbdomen: '68'};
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
const imagensPdf = b => { const s = b.toString('latin1'), r = []; const re = /stream\r?\n/g; let m; while ((m = re.exec(s))) { const fim = s.indexOf('endstream', m.index); const c = b.subarray(m.index + m[0].length, fim); if (c[0] === 0xff && c[1] === 0xd8) r.push(crypto.createHash('sha256').update(c).digest('hex').slice(0, 16)); } return r; };
async function rodar(nav, v, avaliacoes) {
  const pasta = path.join(SHOTS, 'p' + v); fs.mkdirSync(pasta, {recursive: true});
  const pac = JSON.parse(fs.readFileSync(path.join(RAIZ, PACOTES[v]), 'utf8'));
  fs.writeFileSync(path.join(pasta, 'avaliacoes.html'), pac.files['avaliacoes.html']);
  const ctx = await nav.newContext({viewport: {width: 1000, height: 1300}, acceptDownloads: true});
  const pg = await ctx.newPage(); const erros = []; pg.on('pageerror', e => erros.push(String(e))); pg.on('dialog', d => { erros.push('dialog: ' + d.message()); d.accept(); });
  await pg.goto('file://' + path.join(pasta, 'avaliacoes.html')); await pg.waitForTimeout(1200);
  await pg.evaluate(() => document.getElementById('open-new-client').click()); await pg.waitForTimeout(500);
  for (let i = 0; i < avaliacoes.length; i++) await salvar(pg, avaliacoes[i], i === 0);
  const r = {erros, pesoGuardado: await pg.evaluate(() => { try { return JSON.parse(JSON.stringify(window.__apUltimaAvaliacao || null)); } catch { return null; } })};
  r.pdfAluno = await baixarPdf(pg);
  await pg.click('#apg-alternar'); await pg.waitForTimeout(2500);
  r.textoProfessor = await pg.evaluate(() => document.getElementById('report-content').innerText);
  r.pdfProfessor = await baixarPdf(pg);
  await ctx.close(); return r;
}
(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const comum = {}, def = {};
  for (const v of ['361', '362']) { comum[v] = await rodar(nav, v, COMUM); def[v] = await rodar(nav, v, DEFEITO); }
  await nav.close();
  for (const v of ['361', '362']) conferir('nenhum erro de página no 1.12.' + v, !comum[v].erros.length && !def[v].erros.length, [...comum[v].erros, ...def[v].erros].join(' | '));
  for (const k of ['pdfAluno', 'pdfProfessor']) {
    const a = comum['361'][k], b = comum['362'][k];
    conferir('caso comum, ' + k + ': mesmo nome e mesmas páginas', a.nome === b.nome && paginasPdf(a.bytes) === paginasPdf(b.bytes), paginasPdf(b.bytes) + ' páginas');
    conferir('caso comum, ' + k + ': mesmas imagens de página', JSON.stringify(imagensPdf(a.bytes)) === JSON.stringify(imagensPdf(b.bytes)), imagensPdf(b.bytes).length + ' imagens');
  }
  const t1 = def['361'].textoProfessor, t2 = def['362'].textoProfessor;
  const pesos = t => [...new Set((t.match(/(?<![\d,])42,[67](?!\d)/g) || []))].sort(); // o peso (42,65 kg) mostrado com uma casa; 42,2 é o limite do IMC
  conferir('1.12.361 reproduz o defeito: o mesmo peso aparece com dois valores', JSON.stringify(pesos(t1)) === JSON.stringify(['42,6', '42,7']), pesos(t1).join(' / '));
  conferir('1.12.362: o peso aparece com um valor só (42,7 kg)', JSON.stringify(pesos(t2)) === JSON.stringify(['42,7']), pesos(t2).join(' / '));
  const m = t2.match(/O peso \(([\d,]+) kg\) está ([\d,]+) kg acima do limite inferior da faixa do IMC \(([\d,]+) kg\)/), n = s => Number(s.replace(',', '.'));
  conferir('1.12.362: a conta do limite do IMC fecha com os números mostrados', !!m && Math.round((n(m[1]) - n(m[3])) * 10) / 10 === n(m[2]), m ? m[0] : 'frase não encontrada');
  const m1 = t1.match(/O peso \(([\d,]+) kg\) está ([\d,]+) kg acima do limite inferior da faixa do IMC \(([\d,]+) kg\)/);
  conferir('1.12.361: a mesma conta não fechava (prova do defeito)', !!m1 && Math.round((n(m1[1]) - n(m1[3])) * 10) / 10 !== n(m1[2]), m1 ? m1[0] : 'frase não encontrada');
  conferir('caso do defeito: mesmo número de páginas no PDF do professor', paginasPdf(def['361'].pdfProfessor.bytes) === paginasPdf(def['362'].pdfProfessor.bytes), paginasPdf(def['362'].pdfProfessor.bytes) + ' páginas');
  fs.writeFileSync(path.join(SHOTS, '362-defeito-professor.pdf'), def['362'].pdfProfessor.bytes); fs.writeFileSync(path.join(SHOTS, '361-defeito-professor.pdf'), def['361'].pdfProfessor.bytes);
  console.log('\n' + ok + ' conferências OK, ' + falhas + ' falha(s). PDFs em ' + SHOTS);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

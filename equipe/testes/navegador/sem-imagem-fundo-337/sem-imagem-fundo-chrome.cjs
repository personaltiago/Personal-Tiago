'use strict';
// Teste do 1.12.337: a linha "Imagem de fundo" some da Personalização do aluno; o resto continua. Dados fictícios, sem rede.
// Uso: node equipe/testes/navegador/sem-imagem-fundo-337/sem-imagem-fundo-chrome.cjs [pasta]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t337';
const P337 = 'AgendaPersonal-1.12.337-Sem-Imagem-De-Fundo-Para-Revisar.agenda.json', P336 = 'AgendaPersonal-1.12.336-Publicar-Pelo-GitHub-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
(async () => {
  const novo = JSON.parse(fs.readFileSync(path.join(RAIZ, P337), 'utf8')), velho = JSON.parse(fs.readFileSync(path.join(RAIZ, P336), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', novo.version === '1.12.337' && novo.sequence === 443 && !('agendaSignature' in novo));
  const h = novo.files['index.html'], i = h.indexOf('<script id="ap-sem-imagem-fundo">');
  conferir('só um bloco novo no index.html', Object.keys(velho.files).every(f => f === 'index.html' || novo.files[f] === velho.files[f]) && h.slice(0, i) + h.slice(h.indexOf('</script>', i) + 9) === velho.files['index.html']);
  const paginas = {'/337.html': h, '/336.html': velho.files['index.html']};
  const srv = http.createServer((q, r) => { const c = paginas[q.url.split('?')[0]]; if (!c) { r.writeHead(404); return r.end(); } r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); r.end(c); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const abrir = async url => {
    const c = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR'});
    const pg = await c.newPage(); pg.on('pageerror', e => erros.push(url + ': ' + e.message)); await pg.route(/^https:/, r => r.abort());
    await pg.goto('http://127.0.0.1:' + srv.address().port + url); await pg.waitForTimeout(700);
    await pg.evaluate(() => {
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluno-teste', profile: {name: 'Aluna Teste', gender: 'Feminino'}, area: {version: 2, enabled: true, plans: [], trainer: {name: 'Tiago Teste'}}};
      window.dispatchEvent(new Event('ap-student-ready')); try { APstudentUI.repaint(); } catch (e) {}
    });
    await pg.waitForTimeout(300); return {pg, c};
  };
  const linhas = pg => pg.evaluate(() => {
    const b = document.querySelector('button.setting-row[onclick="openBackgrounds()"]');
    const tela = b && b.closest('section,.screen,main') || document;
    const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
    return {fundoExiste: !!b, fundoVisivel: vis(b) || (b && getComputedStyle(b).display !== 'none'), outras: [...tela.querySelectorAll('.setting strong, .setting-row strong')].filter(e => getComputedStyle(e.closest('.setting,.setting-row')).display !== 'none').map(e => e.textContent.trim())};
  });
  let {pg, c} = await abrir('/336.html');
  const antes = await linhas(pg); await c.close();
  ({pg, c} = await abrir('/337.html'));
  const depois = await linhas(pg);
  conferir('1.12.336 (antes): "Imagem de fundo" aparece', antes.fundoExiste && antes.fundoVisivel, JSON.stringify(antes));
  conferir('1.12.337: "Imagem de fundo" escondida', depois.fundoExiste && !depois.fundoVisivel && !depois.outras.includes('Imagem de fundo'), JSON.stringify(depois.outras));
  conferir('as outras opções continuam iguais', JSON.stringify(depois.outras) === JSON.stringify(antes.outras.filter(t => t !== 'Imagem de fundo')), JSON.stringify(depois.outras));
  await pg.evaluate(() => { try { route('customize'); } catch (e) {} try { route('settings'); } catch (e) {} });
  await pg.waitForTimeout(400);
  await pg.evaluate(() => document.querySelector('button.setting-row[onclick="openBackgrounds()"]')?.closest('.screen,section')?.scrollIntoView());
  await pg.screenshot({path: SHOTS + '/337-personalizacao.png', fullPage: false});
  await c.close();
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); srv.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

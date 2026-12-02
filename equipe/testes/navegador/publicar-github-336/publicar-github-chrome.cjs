'use strict';
// Teste do 1.12.336: botão Publicar da Central de atualizações pede ao GitHub (workflow publicar-site-aluno.yml) e espera o site
// confirmar a versão; nada vai ao servidor do ChatGPT. Página real, GitHub e site simulados, chave FICTÍCIA, sem rede.
// Uso: node equipe/testes/navegador/publicar-github-336/publicar-github-chrome.cjs [pasta]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t336';
const P336 = 'AgendaPersonal-1.12.336-Publicar-Pelo-GitHub-Para-Revisar.agenda.json', P335 = 'AgendaPersonal-1.12.335-Evolucao-Media-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const CHAVE = 'github_pat_' + 'A1b2C3d4E5f6G7h8I9j0'.repeat(3);
(async () => {
  const novo = JSON.parse(fs.readFileSync(path.join(RAIZ, P336), 'utf8')), velho = JSON.parse(fs.readFileSync(path.join(RAIZ, P335), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', novo.version === '1.12.336' && novo.sequence === 442 && !('agendaSignature' in novo));
  const tira = h => { const i = h.indexOf('<script id="ap-distribution-controls">'); return h.slice(0, i) + h.slice(h.indexOf('</script>', i) + 9); };
  conferir('só o bloco ap-distribution-controls do index.html muda', Object.keys(velho.files).every(f => f === 'index.html' || novo.files[f] === velho.files[f]) && tira(novo.files['index.html']) === tira(velho.files['index.html']));
  const bloco = (() => { const h = novo.files['index.html'], i = h.indexOf('<script id="ap-distribution-controls">'); return h.slice(i, h.indexOf('</script>', i)); })();
  conferir('o bloco não aponta mais para o ChatGPT', !/chatgpt\.site/.test(bloco));
  const servidor = http.createServer((req, res) => { res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(novo.files['index.html']); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [], chamadas = [];
  const abrir = async (github, site) => {
    const c = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR'});
    const pg = await c.newPage(); pg.on('pageerror', e => erros.push(e.message));
    await pg.route(/^https:/, async r => {
      const u = r.request().url(); chamadas.push(r.request().method() + ' ' + u);
      if (u.startsWith('https://api.github.com/')) return github(r);
      if (u.startsWith('https://agenda-personal-bdb58.web.app/api/manifest')) return site(r);
      return r.abort();
    });
    await pg.clock.install();
    await pg.goto('http://127.0.0.1:' + servidor.address().port + '/'); await pg.waitForTimeout(800);
    await pg.evaluate(texto => {
      window.__aplicado = [];
      window.Android = Object.assign(window.Android || {}, {getPublishableUpdate: () => texto, getUpdateStatus: () => JSON.stringify({installedSequence: 442, manifest: null}), applyPublishedUpdate: m => window.__aplicado.push(m)});
      window.APaccounts = Object.freeze({...window.APaccounts, isTeacher: () => true});
    }, JSON.stringify(novo));
    return {pg, c};
  };
  const manifesto = (v, s) => ({available: true, format: 1, appId: 'com.tiagolima.agendapersonal', bridgeVersion: 3, dataSchema: 4, version: v, sequence: s, size: 100, sha256: 'a'.repeat(64), bundlePath: '/api/bundle/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', notes: '', publishedAt: '2026-12-02T22:00:00Z'});
  // 1) Caminho feliz.
  let pedido = null, consultas = 0;
  let {pg, c} = await abrir(async r => { pedido = {body: JSON.parse(r.request().postData()), auth: r.request().headers()['authorization'], url: r.request().url()}; await r.fulfill({status: 204, body: '', headers: {'access-control-allow-origin': '*'}}); },
    async r => { consultas++; await r.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify(consultas < 2 ? manifesto('1.12.335', 441) : manifesto('1.12.336', 442))}); });
  await pg.evaluate(() => APupdates.openPublisher()); await pg.waitForTimeout(300);
  conferir('sem chave salva: o campo da chave aparece', await pg.evaluate(() => !document.getElementById('apPublishKey').hidden));
  await pg.screenshot({path: SHOTS + '/336-chave.png'});
  await pg.fill('#apPublishKeyInput', 'abc'); await pg.click('#apPublishKeySave');
  conferir('chave inválida é recusada e não é guardada', await pg.evaluate(() => !localStorage.getItem('ap-publicacao-github') && /não parece/.test(document.getElementById('apPublishStatus').textContent)));
  await pg.fill('#apPublishKeyInput', CHAVE); await pg.click('#apPublishKeySave');
  conferir('chave válida é guardada só no aparelho e o campo fecha', await pg.evaluate(k => localStorage.getItem('ap-publicacao-github') === k && document.getElementById('apPublishKey').hidden, CHAVE));
  await pg.click('#apPublishCurrent'); await pg.clock.runFor(100); await pg.waitForTimeout(200);
  conferir('"Usar a versão deste aparelho" seleciona 1.12.336', await pg.evaluate(() => /1\.12\.336/.test(document.getElementById('apPublishSelected').textContent) && !document.getElementById('apPublishSend').disabled));
  await pg.fill('#apPublishNotes', 'Publicar pelo GitHub');
  await pg.click('#apPublishSend'); await pg.waitForTimeout(300);
  conferir('pede ao GitHub: workflow publicar-site-aluno.yml, ramo main, versão e notas', pedido && /\/repos\/personaltiago\/Personal-Tiago\/actions\/workflows\/publicar-site-aluno\.yml\/dispatches$/.test(pedido.url) && pedido.body.ref === 'main' && pedido.body.inputs.versao === '1.12.336' && pedido.body.inputs.notas === 'Publicar pelo GitHub', JSON.stringify(pedido && pedido.body));
  conferir('com a chave do aparelho', pedido && pedido.auth === 'Bearer ' + CHAVE);
  await pg.screenshot({path: SHOTS + '/336-publicando.png'});
  await pg.clock.runFor(11000); await pg.waitForTimeout(200); await pg.clock.runFor(11000); await pg.waitForTimeout(400);
  const fim = await pg.evaluate(() => ({titulo: document.getElementById('apPublishProgressTitle').textContent, status: document.getElementById('apPublishStatus').textContent}));
  conferir('espera o site mostrar a versão e conclui', fim.titulo === 'Publicação concluída' && /1\.12\.336 confirmada/.test(fim.status), JSON.stringify(fim));
  conferir('não reinstala neste aparelho (já está na versão)', await pg.evaluate(() => window.__aplicado.length === 0));
  await pg.screenshot({path: SHOTS + '/336-concluida.png'});
  await c.close();
  // 2) Chave recusada pelo GitHub.
  ({pg, c} = await abrir(async r => r.fulfill({status: 401, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: '{"message":"Bad credentials"}'}), async r => r.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify(manifesto('1.12.335', 441))})));
  await pg.evaluate(k => localStorage.setItem('ap-publicacao-github', k), CHAVE);
  await pg.evaluate(() => APupdates.openPublisher()); await pg.click('#apPublishCurrent'); await pg.clock.runFor(100); await pg.waitForTimeout(200);
  await pg.click('#apPublishSend'); await pg.waitForTimeout(400);
  const r2 = await pg.evaluate(() => ({titulo: document.getElementById('apPublishProgressTitle').textContent, status: document.getElementById('apPublishStatus').textContent, chave: !document.getElementById('apPublishKey').hidden, enviar: !document.getElementById('apPublishSend').disabled}));
  conferir('GitHub recusa a chave: erro claro, campo da chave aberto, botão volta', r2.titulo === 'Publicação não confirmada' && /recusou a chave/.test(r2.status) && r2.chave && r2.enviar, JSON.stringify(r2));
  await c.close();
  conferir('nenhuma chamada ao servidor do ChatGPT', !chamadas.some(u => /chatgpt\.site/.test(u)), chamadas.filter(u => /chatgpt/.test(u)).join(' | '));
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

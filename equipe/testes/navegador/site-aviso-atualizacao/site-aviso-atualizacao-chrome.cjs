'use strict';
// Teste do aviso de versão nova no site do aluno (site-aluno/montar.cjs, bloco ap-site-aluno-atualiza). Dados FICTÍCIOS, sem rede.
// Uso: node equipe/testes/navegador/site-aviso-atualizacao/site-aviso-atualizacao-chrome.cjs <pacote-assinado.agenda.json> [pasta]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {montar} = require('../../../../site-aluno/montar.cjs');
const PACOTE = process.argv[2], SHOTS = process.argv[3] || '/tmp/t-site-atualiza';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
(async () => {
  if (!PACOTE) { console.error('informe o pacote'); process.exit(2); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(PACOTE, dir); fs.mkdirSync(SHOTS, {recursive: true});
  // Versão "nova" fictícia: o mesmo pacote com versão 9.9.9 e sequência +1 (só para o teste; não é publicada).
  const p2 = JSON.parse(fs.readFileSync(PACOTE, 'utf8')); p2.version = '9.9.9'; p2.sequence += 1; const f2 = path.join(os.tmpdir(), 'pacote-novo-' + process.pid + '.json'); fs.writeFileSync(f2, JSON.stringify(p2));
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'site2-')); const avisos = []; const w = console.warn; console.warn = m => avisos.push(m); montar(f2, dir2); console.warn = w; let servir = dir;
  const atual = JSON.parse(fs.readFileSync(path.join(dir, 'versao.json'), 'utf8'));
  let noAr = {...atual}, cargas = 0;
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/versao.json') { r.writeHead(200, {'Content-Type': 'application/json'}); return r.end(JSON.stringify(noAr)); }
    if (u === '/' ) { cargas++; r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); return r.end(fs.readFileSync(path.join(servir, 'index.html'))); }
    r.writeHead(404); r.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const URL = 'http://localhost:' + srv.address().port + '/';
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const c = await nav.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true, locale: 'pt-BR'});
  // Aberto pelo ícone: no navegador comum só existe a tela de instalar, sem o app por trás (site-instalar-direto/sem-piscar-chrome.cjs).
  await c.addInitScript(() => Object.defineProperty(navigator, 'standalone', {get: () => true}));
  const pg = await c.newPage(); const erros = []; pg.on('pageerror', e => erros.push(e.message)); await pg.route('https://**', r => r.abort());
  const entrar = async () => { await pg.waitForTimeout(700); await pg.evaluate(() => { window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluno-teste', profile: {name: 'Aluna Teste'}, area: {version: 2, enabled: true, plans: [], trainer: {name: 'Tiago Teste'}}}; window.dispatchEvent(new Event('ap-student-ready')); APstudentUI.repaint(); route('home'); }); await pg.waitForTimeout(400); };
  const estado = () => pg.evaluate(() => ({aviso: !!document.getElementById('apSiteAtualiza'), sino: APnotifications.unread(), site: window.__AP_SITE_VERSAO, flag: window.__AP_SITE_ALUNO}));
  await pg.goto(URL); await entrar();
  let e = await estado();
  conferir('página sabe a própria versão', e.site.sequence === atual.sequence && e.site.version === atual.version && e.site.indice === atual.indice && /^[0-9a-f]{64}$/.test(atual.indice) && e.flag === true, JSON.stringify(e.site));
  conferir('mesma versão no ar: sem aviso e sem item no sininho', !e.aviso && e.sino === 0, JSON.stringify(e));
  // Versão nova só do app do professor (index.html igual): o aluno não vê aviso.
  noAr = {version: '9.9.8', sequence: atual.sequence + 1, sha256: 'y', indice: atual.indice};
  await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pg.waitForTimeout(600);
  e = await estado();
  conferir('mudança só do professor: aluno sem aviso e sem item no sininho', !e.aviso && e.sino === 0, JSON.stringify(e));
  // Publica versão nova que muda a página do aluno; o aluno volta para o app (visibilitychange).
  noAr = {version: '9.9.9', sequence: atual.sequence + 1, sha256: 'x', indice: 'outro'};
  await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pg.waitForTimeout(600);
  e = await estado();
  conferir('versão nova: aparece "Nova versão do aplicativo"', e.aviso && /Nova versão do aplicativo/.test(await pg.locator('#apSiteAtualiza').innerText()), JSON.stringify(e));
  conferir('versão nova: aviso entra no sininho', e.sino === 1 && await pg.evaluate(() => { APnotifications.open(); return /Atualização do aplicativo disponível[\s\S]*9\.9\.9/.test(document.getElementById('apStudentNotificationList').innerText); }));
  await pg.evaluate(() => APnotifications.close());
  await pg.screenshot({path: SHOTS + '/aviso-versao-nova.png'});
  await pg.click('#apSiteAtualiza [data-a="nao"]'); await pg.waitForTimeout(200);
  conferir('"Agora não" esconde o aviso', !(await estado()).aviso);
  await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pg.waitForTimeout(600);
  conferir('voltar para o app mostra o aviso de novo', (await estado()).aviso);
  const antes = cargas;
  await Promise.all([pg.waitForNavigation(), pg.click('#apSiteAtualiza [data-a="sim"]')]);
  conferir('"Atualizar agora" recarrega o app', cargas === antes + 1, cargas + ' cargas');
  // Depois do recarregamento já com a versão nova no ar e na página: nada aparece.
  noAr = {...atual};
  await pg.goto(URL); await entrar();
  e = await estado();
  conferir('versão em dia depois de atualizar: sem aviso', !e.aviso, JSON.stringify(e));
  // Botão "Baixar atualização" do sininho recarrega no site.
  noAr = {version: '9.9.9', sequence: atual.sequence + 1, sha256: 'x', indice: 'outro'};
  await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pg.waitForTimeout(600);
  await pg.click('#apSiteAtualiza [data-a="nao"]');
  const antes2 = cargas;
  await Promise.all([pg.waitForNavigation(), pg.evaluate(() => { APnotifications.open(); [...document.querySelectorAll('#apStudentNotificationList .ap-notif-action')].find(b => /Baixar/.test(b.textContent)).click(); })]);
  conferir('"Baixar atualização" do sininho recarrega o app', cargas === antes2 + 1, cargas + ' cargas');
  // Atualização de verdade: o site passa a servir a versão nova; depois de recarregar, o aviso antigo do sininho sai e entra "Aplicativo atualizado".
  servir = dir2;
  await pg.goto(URL); await entrar();
  e = await estado();
  const lista = await pg.evaluate(() => { APnotifications.open(); const t = document.getElementById('apStudentNotificationList').innerText; APnotifications.close(); return t; });
  conferir('depois de atualizar: página na versão nova, sem aviso', e.site.version === '9.9.9' && !e.aviso, JSON.stringify(e));
  conferir('sininho: o aviso "disponível" vira "Aplicativo atualizado"', /Aplicativo atualizado[\s\S]*Versão 9\.9\.9 instalada/.test(lista) && !/Baixar atualização|disponível/.test(lista), lista.replace(/\s+/g, ' ').slice(0, 300));
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); srv.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

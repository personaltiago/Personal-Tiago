'use strict';
// Teste da tela "Instalar" do site do aluno (site-aluno/montar.cjs, bloco ap-site-aluno-instalar) e da prévia do link (og:).
// Sem rede. Uso: node equipe/testes/navegador/site-instalar-direto/site-instalar-direto-chrome.cjs <pacote-assinado.agenda.json> [pasta]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {montar} = require('../../../../site-aluno/montar.cjs');
const PACOTE = process.argv[2], SHOTS = process.argv[3] || '/tmp/t-site-instalar';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(PACOTE, dir); fs.mkdirSync(SHOTS, {recursive: true});
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const og = k => (html.match(new RegExp('<meta property="og:' + k + '" content="([^"]*)"')) || [])[1];
  conferir('prévia do link: título, texto e foto do ícone', og('title') === 'Agenda Personal — Instale no seu celular' && /instalar/.test(og('description')) && og('image') === 'https://agenda-personal-bdb58.web.app/icon-512.png' && fs.existsSync(path.join(dir, 'icon-512.png')));
  const tipos = {'.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json'};
  const srv = http.createServer((q, r) => { let f = q.url.split('?')[0]; f = path.join(dir, f === '/' ? 'index.html' : f); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'Content-Type': tipos[path.extname(f)] || 'application/octet-stream'}); r.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const URL = 'http://localhost:' + srv.address().port + '/';
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const abrir = async (opts = {}, init) => { const c = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', ...opts}); if (init) await c.addInitScript(init); const pg = await c.newPage(); pg.on('pageerror', e => erros.push(e.message)); await pg.route('https://**', r => r.abort()); await pg.goto(URL); await pg.waitForTimeout(700); return {c, pg}; };
  const tela = pg => pg.evaluate(() => { const t = document.getElementById('apSiteInstalar'); return t ? t.innerText.replace(/\s+/g, ' ').trim() : ''; });
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14; 23078PND5G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
  // Android dentro do WhatsApp: o navegador não oferece instalação; a tela aparece e "Instalar" abre o Chrome (intent).
  let {c, pg} = await abrir({userAgent: ANDROID}, () => { window.__apNavegar = u => { window.__navegou = u; }; });
  conferir('Android (WhatsApp): aparece a tela "Instalar", sem "Continuar sem instalar"', /^Agenda Personal Instale o app do aluno no seu celular\. Instalar$/.test(await tela(pg)), await tela(pg));
  await pg.screenshot({path: SHOTS + '/android-instalar.png'});
  await pg.click('#apSiteInstalar [data-i="instalar"]'); await pg.waitForTimeout(150);
  const nav1 = await pg.evaluate(() => window.__navegou || '');
  conferir('Android (WhatsApp): "Instalar" abre o mesmo endereço no Chrome', /^intent:\/\/localhost:\d+\/\?instalar=1#Intent;scheme=https;package=com\.android\.chrome;S\.browser_fallback_url=https%3A%2F%2Flocalhost%3A\d+%2F%3Finstalar%3D1;end$/.test(nav1), nav1);
  await c.close();
  // Android no Chrome: o navegador oferece a instalação (beforeinstallprompt).
  ({c, pg} = await abrir({userAgent: ANDROID}));
  await pg.evaluate(() => { const e = new Event('beforeinstallprompt', {cancelable: true}); window.__chamou = 0; e.prompt = () => { window.__chamou++; return Promise.resolve(); }; e.userChoice = Promise.resolve({outcome: 'accepted'}); window.dispatchEvent(e); window.__evento = e; });
  await pg.waitForTimeout(200);
  conferir('Android (Chrome): a pergunta do sistema fica para o botão (preventDefault)', await pg.evaluate(() => window.__evento.defaultPrevented) && /Instalar$/.test(await tela(pg)));
  await pg.click('#apSiteInstalar [data-i="instalar"]'); await pg.waitForTimeout(200);
  conferir('Android (Chrome): tocar em Instalar abre a pergunta do sistema', await pg.evaluate(() => window.__chamou === 1));
  conferir('Android (Chrome): aceitou → "Pronto! … ícone AP"', /Pronto! O app está sendo instalado/.test(await tela(pg)), await tela(pg));
  await pg.screenshot({path: SHOTS + '/android-pronto.png'});
  await c.close();
  // Android: veio do WhatsApp para o Chrome (?instalar=1), o Chrome não oferece e confirma que o app já está instalado.
  ({c, pg} = await abrir({userAgent: ANDROID}));
  await pg.addInitScript(() => { navigator.getInstalledRelatedApps = async () => [{platform: 'webapp', url: location.origin + '/manifest.webmanifest'}]; });
  await pg.goto(URL + '?instalar=1'); await pg.waitForTimeout(3000);
  conferir('Android: no Chrome sem oferta e o Chrome confirma instalado → "abra pelo ícone AP", sem continuar', /O app já está instalado neste celular\. Abra pelo ícone AP na sua tela inicial\.$/.test(await tela(pg)) && !(await pg.$('#apSiteInstalar [data-i="pular"]')), await tela(pg));
  await c.close();
  // Android: Chrome sem oferta e sem app instalado (ex.: aluna com o app antigo do ChatGPT): passos pelo menu ⋮, nunca "já instalado".
  ({c, pg} = await abrir({userAgent: ANDROID}));
  await pg.addInitScript(() => { navigator.getInstalledRelatedApps = async () => []; });
  await pg.goto(URL + '?instalar=1'); await pg.waitForTimeout(3000);
  conferir('Android: Chrome sem oferta e nada instalado → passos do menu ⋮ (Instalar app), sem dizer "já instalado"', /Para instalar pelo Chrome:.*três pontinhos.*Instalar app.*Não precisa apagar o app antigo/.test(await tela(pg)) && !/já está instalado/.test(await tela(pg)), await tela(pg));
  await pg.screenshot({path: SHOTS + '/android-menu-chrome.png'});
  await c.close();
  // Computador (nem Android nem iPhone) sem oferta: nada aparece.
  ({c, pg} = await abrir({isMobile: false, hasTouch: false}));
  await pg.waitForTimeout(2600);
  conferir('computador: "abra este link no seu celular", sem continuar', /O app do aluno é para o celular/.test(await tela(pg)) && !(await pg.$('#apSiteInstalar [data-i="pular"]')), await tela(pg));
  await c.close();
  // Reserva do Tiago: ?navegador=1 deixa usar no navegador.
  ({c, pg} = await abrir({userAgent: ANDROID}));
  await pg.goto(URL + '?navegador=1'); await pg.waitForTimeout(2800);
  conferir('reserva ?navegador=1: sem tela de instalar, login acessível', (await tela(pg)) === '' && await pg.evaluate(() => !!document.querySelector('input[type="email"], input[type="password"]')));
  await c.close();
  // iPhone (Safari 18): o passo a passo, sem saída para usar no navegador. Os outros aparelhos estão em guia-iphone-chrome.cjs.
  ({c, pg} = await abrir({userAgent: IPHONE}));
  conferir('iPhone: os 3 toques do iOS 18 e "Já instalou? Abra sempre por este ícone", sem continuar', /^Agenda Personal Instale em 3 toques 1 Compartilhar embaixo, no meio da tela 2 Adicionar à Tela de Início arraste a lista para cima 3 Adicionar Adicionar em cima, no canto direito Já instalou\? Abra sempre por este ícone, na tela do seu iPhone\. Não achou algum botão\?/.test(await tela(pg)) && !(await pg.$('#apSiteInstalar [data-i="pular"]')), await tela(pg));
  await pg.screenshot({path: SHOTS + '/iphone-instalar.png'});
  await c.close();
  // Já instalado (aberto pelo ícone): nada aparece.
  ({c, pg} = await abrir({userAgent: IPHONE}, () => { Object.defineProperty(navigator, 'standalone', {get: () => true}); }));
  conferir('app instalado (iPhone, pelo ícone): nada aparece', (await tela(pg)) === '');
  await c.close();
  ({c, pg} = await abrir({userAgent: ANDROID}, () => { const m = window.matchMedia; window.matchMedia = q => q === '(display-mode: standalone)' ? {matches: true, media: q, addEventListener() {}, removeEventListener() {}} : m.call(window, q); }));
  await pg.evaluate(() => { const e = new Event('beforeinstallprompt', {cancelable: true}); e.prompt = () => Promise.resolve(); e.userChoice = Promise.resolve({outcome: 'accepted'}); window.dispatchEvent(e); });
  await pg.waitForTimeout(150);
  conferir('app instalado (Android, pelo ícone): nada aparece', (await tela(pg)) === '');
  await c.close();
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); srv.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

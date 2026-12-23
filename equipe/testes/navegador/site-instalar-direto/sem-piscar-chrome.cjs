'use strict';
// Tela de instalar do site do aluno sem piscar (site-aluno/montar.cjs, bloco ap-site-aluno-instalar). Vídeo do Tiago no iPhone,
// 23/12/2026: o link mostrava por um instante "Como deseja acessar?", com o cartão Professor, antes das instruções.
// Serve o site em ritmo de internet lenta e anota, a cada quadro, o que a pessoa vê em 45 pontos da tela. O controle negativo devolve
// o bloco ao fim do arquivo, onde ele ficava: se o teste não acusar, reprova. Sem rede e sem dados de aluno. O motor do Safari tem
// teste próprio (sem-piscar-webkit.py); nenhum dos dois substitui o aparelho.
// Uso: node equipe/testes/navegador/site-instalar-direto/sem-piscar-chrome.cjs <pacote-assinado.agenda.json> [pasta das imagens]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {montar} = require('../../../../site-aluno/montar.cjs');
const [PACOTE, IMAGENS] = process.argv.slice(2);
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; 23078PND5G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const TIPOS = {'.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json'};
let ok = 0, falhas = 0;
const conferir = (nome, certo, detalhe = '') => { if (certo) ok++; else falhas++; console.log((certo ? 'OK    ' : 'FALHA ') + nome + (detalhe ? ' — ' + detalhe : '')); };
const esperar = ms => new Promise(r => setTimeout(r, ms));

// Só as mudanças: [ms, o que está à vista, botão Instalar].
function olhar() {
  const log = window.__quadros = []; let ultimo = '';
  const ver = () => {
    const tela = document.getElementById('apSiteInstalar'), vistos = new Set();
    for (let i = 1; i < 10; i++) for (let j = 1; j < 6; j++) {
      const e = document.elementFromPoint(innerWidth * j / 6, innerHeight * i / 10);
      if (tela && e && tela.contains(e)) vistos.add('INSTALAR');
      else if (e && e.closest('.screen')) vistos.add('ENTRADA' + (document.querySelector('.choice:nth-child(2)')?.getBoundingClientRect().width ? ' com Professor' : ''));
      else if (e && e !== document.body && e !== document.documentElement) vistos.add('outro: ' + (e.id || e.className || e.tagName));
      else vistos.add('vazio');
    }
    const b = tela && tela.querySelector('[data-i="instalar"]');
    const agora = [[...vistos].sort().join(' + '), b ? (b.disabled ? 'apagado' : 'aceso') + ' "' + b.textContent + '"' : ''];
    if (agora.join() !== ultimo) { log.push([Math.round(performance.now()), ...agora]); ultimo = agora.join(); }
    requestAnimationFrame(ver);
  };
  requestAnimationFrame(ver);
}
const resumo = q => q.map(([ms, v, b]) => ms + ' ms ' + v + (b ? ' (' + b + ')' : '')).join(' | ');
// O evento do Chrome que oferece a instalação, com a resposta da pessoa já decidida.
const oferecer = (pg, resposta) => pg.evaluate(r => {
  const e = new Event('beforeinstallprompt', {cancelable: true}); window.__perguntou = window.__perguntou || 0;
  e.prompt = () => { window.__perguntou++; return Promise.resolve(); }; e.userChoice = Promise.resolve({outcome: r}); window.dispatchEvent(e);
}, resposta);

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(PACOTE, dir); if (IMAGENS) fs.mkdirSync(IMAGENS, {recursive: true});
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const bloco = (html.match(/<script id="ap-site-aluno-instalar">[\s\S]*?<\/script>/) || [])[0] || '';
  const servidores = [];
  const servir = async (texto, kbps) => {
    const corpo = Buffer.from(texto);
    const srv = http.createServer((q, r) => {
      const u = q.url.split('?')[0], f = path.join(dir, u);
      if (u !== '/') { if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream'}); return r.end(fs.readFileSync(f)); }
      r.writeHead(200, {'Content-Type': TIPOS['.html']}); if (!kbps) return r.end(corpo);
      let i = 0; const passo = Math.round(kbps * 1024 / 50), t = setInterval(() => { if (i >= corpo.length) { clearInterval(t); return r.end(); } r.write(corpo.subarray(i, i += passo)); }, 20);
      q.on('close', () => clearInterval(t));
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r)); servidores.push(srv); return 'http://localhost:' + srv.address().port + '/';
  };
  // Lento: 4,1 MB em 1,7 s, o de uma conexão de uns 10 Mb/s com o arquivo comprimido.
  const LENTO = await servir(html, 2400), RAPIDO = await servir(html);
  const ANTIGO = await servir(html.replace(bloco, () => '').replace(/<\/body><\/html>\s*$/, () => bloco + '</body></html>'), 2400);
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const abrir = async (ua, endereco, antes) => {
    const c = await nav.newContext({viewport: ua ? {width: 390, height: 844} : {width: 1280, height: 800}, deviceScaleFactor: IMAGENS ? 2 : 1, isMobile: !!ua, hasTouch: !!ua, locale: 'pt-BR', ...(ua ? {userAgent: ua} : {})});
    const fora = []; await c.route('https://**', r => { fora.push(r.request().url()); r.abort(); });
    if (antes) await c.addInitScript(antes); await c.addInitScript(olhar);
    const pg = await c.newPage(); pg.on('pageerror', e => erros.push(e.message));
    await pg.goto(endereco, {waitUntil: 'commit'});
    const ler = () => pg.evaluate(() => ({q: window.__quadros, dcl: performance.timing.domContentLoadedEventStart - performance.timing.navigationStart, app: typeof window.APaccounts, h1: document.querySelector('.screen h1')?.textContent || '',
      tela: (document.getElementById('apSiteInstalar')?.innerText || '').replace(/\s+/g, ' ').trim(), busca: location.search,
      salvar: ['link[rel=manifest]', 'link[rel=apple-touch-icon]', 'meta[name=apple-mobile-web-app-title][content="Agenda Personal"]', 'meta[name=apple-mobile-web-app-capable]', 'meta[name=viewport]'].every(s => document.head.querySelectorAll(s).length === 1)}));
    return {pg, fora, ler, foto: async n => { if (IMAGENS) await pg.screenshot({path: path.join(IMAGENS, n + '.png')}); }, pronto: async (ms = 300) => { await pg.waitForLoadState('load'); await esperar(ms); return ler(); }, fim: () => c.close()};
  };
  const soInstalar = r => r.q.length > 0 && r.q.every(x => x[1] === 'INSTALAR') && r.q[0][0] < r.dcl / 2;

  const casos = [
    async () => {
      for (const busca of ['?instalar=1', '']) {
        const p = await abrir(IPHONE, LENTO + busca), r = await p.pronto(); await p.foto('iphone' + (busca ? '-link' : ''));
        conferir('iPhone, link /' + busca + ': só a tela de instalar, do primeiro ao último quadro, antes de metade do download', soInstalar(r) && /Para instalar no iPhone:/.test(r.tela), resumo(r.q) + ' | fim do download ' + r.dcl + ' ms');
        conferir('iPhone, link /' + busca + ': o app não carrega por trás nem consulta a conta; o que o iPhone lê para salvar continua na página', r.app === 'undefined' && !p.fora.length && r.salvar, 'consultas: ' + p.fora.length);
        await p.fim();
      }
    },
    async () => {
      const p = await abrir(ANDROID, LENTO + '?instalar=1', () => { window.__apNavegar = u => { window.__navegou = u; }; navigator.getInstalledRelatedApps = async () => []; });
      await p.pg.waitForSelector('#apSiteInstalar [data-i="instalar"]'); await p.pg.click('#apSiteInstalar [data-i="instalar"]', {force: true}); await p.foto('android-carregando');
      const cedo = await p.pg.evaluate(() => window.__navegou || ''), r = await p.pronto(); await p.foto('android');
      const botoes = r.q.map(x => x[2]);
      conferir('Android, link /?instalar=1: só a tela de instalar, do primeiro ao último quadro', soInstalar(r), resumo(r.q) + ' | fim do download ' + r.dcl + ' ms');
      conferir('Android: o botão espera apagado, avisa depois de 1,2 s e acende só no fim do download', botoes.join() === 'apagado "Instalar",apagado "Carregando…",aceso "Instalar"' && r.q[2][0] >= r.dcl - 20);
      conferir('Android: tocar no botão apagado não faz nada', cedo === '', cedo);
      await esperar(2700);
      conferir('Android sem oferta: depois de 2,5 s, os passos do menu ⋮', /Para instalar pelo Chrome:/.test((await p.ler()).tela));
      await oferecer(p.pg, 'accepted'); await esperar(150);
      conferir('Android, oferta que chega depois: volta o botão, já aceso', (await p.ler()).q.at(-1)[2] === 'aceso "Instalar"');
      await p.pg.click('#apSiteInstalar [data-i="instalar"]'); await esperar(150);
      conferir('Android, oferta que chega depois: Instalar abre a pergunta e termina em "Pronto!"', await p.pg.evaluate(() => window.__perguntou) === 1 && /Pronto! O app está sendo instalado/.test((await p.ler()).tela));
      await p.fim();
    },
    async () => {
      const p = await abrir(ANDROID, RAPIDO + '?instalar=1', () => { navigator.getInstalledRelatedApps = async () => []; }); await p.pronto(0);
      await oferecer(p.pg, 'accepted'); await p.pg.click('#apSiteInstalar [data-i="instalar"]'); await esperar(3000);
      conferir('Android, quem instala em menos de 2,5 s: o "Pronto!" não é trocado pelos passos do menu', /Pronto! O app está sendo instalado/.test((await p.ler()).tela), (await p.ler()).tela.slice(0, 60)); await p.fim();
    },
    async () => {
      const p = await abrir(ANDROID, RAPIDO + '?instalar=1', () => { window.__apNavegar = u => { window.__navegou = u; }; navigator.getInstalledRelatedApps = async () => []; }); await p.pronto(0);
      await oferecer(p.pg, 'dismissed'); await p.pg.click('#apSiteInstalar [data-i="instalar"]'); await esperar(3000);
      const r = await p.ler(); await p.pg.click('#apSiteInstalar [data-i="instalar"]');
      conferir('Android, quem cancela a pergunta: o botão continua ali e abre o link de novo no Chrome', r.q.at(-1)[2] === 'aceso "Instalar"' && /^intent:\/\/.*\?instalar=1#Intent;/.test(await p.pg.evaluate(() => window.__navegou || ''))); await p.fim();
    },
    async () => {
      const p = await abrir(null, LENTO), r = await p.pronto(); await esperar(2700); const d = await p.ler(); await p.foto('computador');
      conferir('computador: nenhum quadro com a entrada do app, nem nos 2,5 s de espera pela oferta', soInstalar(d) && r.tela === 'Agenda Personal' && /O app do aluno é para o celular/.test(d.tela), resumo(d.q)); await p.fim();
    },
    async () => {
      const p = await abrir(IPHONE, RAPIDO + '?navegador=1'), r = await p.pronto();
      conferir('reserva ?navegador=1: abre o app', r.app === 'object' && !r.tela && r.h1 === 'Área do aluno', r.h1); await p.fim();
    },
    async () => {
      const p = await abrir(IPHONE, RAPIDO + '?cadastro=1'), r = await p.pronto(900);
      const campos = await p.pg.evaluate(() => document.getElementById('apPublicRegistrationFrame')?.contentDocument?.querySelectorAll('input,select,textarea').length || 0);
      conferir('cadastro público ?cadastro=1: o formulário continua por cima, com os campos', campos === 10 && r.q.at(-1)[1] === 'outro: apPublicRegistrationFrame', campos + ' campos'); await p.fim();
    },
    async () => {
      const p = await abrir(IPHONE, RAPIDO, () => Object.defineProperty(navigator, 'standalone', {get: () => true})), r = await p.pronto();
      conferir('iPhone, aberto pelo ícone: abre o app, com o Google na entrada', r.app === 'object' && !r.tela && r.h1 === 'Área do aluno' && /Google/.test(await p.pg.evaluate(() => document.querySelector('.screen').innerText)), r.h1); await p.fim();
    },
    async () => {
      // O navegador só avisa que é o app instalado depois de a tela de instalar já ter entrado.
      const p = await abrir(ANDROID, RAPIDO, () => {
        const m = window.matchMedia, modo = new EventTarget(); modo.matches = false; window.matchMedia = q => q === '(display-mode: standalone)' ? modo : m.call(window, q);
        if (!location.search) setTimeout(() => { modo.matches = true; modo.dispatchEvent(new Event('change')); }, 400);
      });
      await p.pg.waitForURL('**/?navegador=1', {timeout: 8000}).catch(() => {}); const r = await p.pronto();
      conferir('aberto pelo ícone com aviso atrasado do navegador: reabre sozinho no app', r.busca === '?navegador=1' && r.app === 'object' && !r.tela, r.busca); await p.fim();
    },
    async () => {
      const p = await abrir(IPHONE, ANTIGO + '?instalar=1'), r = await p.pronto(); await p.fim();
      conferir('controle: com o bloco no fim do arquivo, o teste acusa a entrada com o cartão Professor', !!bloco && !soInstalar(r) && r.q.some(x => /ENTRADA com Professor/.test(x[1])), resumo(r.q));
    }
  ];
  // Quatro de cada vez: com tudo junto, o ritmo do download deixaria de valer.
  await Promise.all([0, 1, 2, 3].map(async () => { while (casos.length) await casos.shift()(); }));
  conferir('nenhum erro de página', !erros.length, erros.join(' | '));
  await nav.close(); servidores.forEach(s => s.close()); fs.rmSync(dir, {recursive: true, force: true});
  console.log(`\n${ok} ok, ${falhas} falha(s).${IMAGENS ? ' Imagens em ' + IMAGENS : ''}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

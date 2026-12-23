'use strict';
// Passo a passo de instalar no iPhone (site-aluno/instalar-iphone.cjs). Pedido do Tiago, 23/12/2026: que consiga até quem não entende.
// Para cada iPhone confere o caminho (os botões mudam com a versão), se tudo cabe sem rolar, se a lista termina acima do menu do iPhone
// (a pessoa continua lendo com ele aberto) e se a seta cai no botão de verdade. As medidas da barra e do menu vêm do vídeo do Tiago
// (iOS 26, 430 pontos de largura); nas outras telas são estimadas por ele. Sem rede e sem dados de aluno. Não substitui o aparelho.
// Com a pasta do agenda-personal-distribuicao, confere também a página do link (instalar.html): no iPhone ela pula direto para cá.
// Uso: node equipe/testes/navegador/site-instalar-direto/guia-iphone-chrome.cjs <pacote-assinado.agenda.json> [pasta das imagens | -] [pasta do agenda-personal-distribuicao]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {montar} = require('../../../../site-aluno/montar.cjs');
const [PACOTE, PASTA, DISTRIBUICAO] = process.argv.slice(2), IMAGENS = PASTA && PASTA !== '-' ? PASTA : '';
const KIT = 'AppleWebKit/605.1.15 (KHTML, like Gecko) ', SITE = 'https://agenda-personal-bdb58.web.app/', LINK = 'https://personaltiago.github.io/agenda-personal-distribuicao/instalar.html?v=180';
const safari = v => `Mozilla/5.0 (iPhone; CPU iPhone OS ${v < 26 ? String(v.toFixed(1)).replace('.', '_') : '18_7'} like Mac OS X) ${KIT}Version/${v.toFixed(1)} Mobile/15E148 Safari/604.1`;
const outro = resto => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ${KIT}${resto}`, mac = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${KIT}Version/26.1 Safari/605.1.15`;
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; 23078PND5G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const FIM_NOVO = ['Ver Mais', 'Adicionar à Tela de Início', 'Adicionar'], FIM_ANTIGO = FIM_NOVO.slice(1);
const CAMINHO = {
  pontinhos: ['Três pontinhos', 'Compartilhar', ...FIM_NOVO], risquinhos: ['Três risquinhos', 'Compartilhar', ...FIM_NOVO], barra: ['Compartilhar', ...FIM_ANTIGO],
  ipad: ['Compartilhar', ...FIM_NOVO], ipadAntigo: ['Compartilhar', ...FIM_ANTIGO], chrome: ['Compartilhar', ...FIM_ANTIGO], fora: ['Três pontinhos', 'Abrir no Safari']
};
// [nome, navegador, tela, o que o alto da tela e a barra do navegador ocupam, caminho].
const APARELHOS = [
  ['iPhone do vídeo (430 de largura), iOS 26', safari(26.1), [430, 932], [59, 101], 'pontinhos'],
  ['iPhone 17 Pro Max, iOS 26', safari(26.1), [440, 956], [62, 104], 'pontinhos'], ['iPhone 17, iOS 26', safari(26.1), [402, 874], [62, 104], 'pontinhos'],
  ['iPhone 14, iOS 26', safari(26.1), [390, 844], [47, 104], 'pontinhos'], ['iPhone 13 mini, iOS 26', safari(26.1), [375, 812], [50, 104], 'pontinhos'],
  ['iPhone SE, iOS 26', safari(26.1), [375, 667], [20, 82], 'pontinhos'], ['iPhone 13 mini com zoom, iOS 26', safari(26.1), [320, 693], [40, 104], 'pontinhos'],
  ['iPhone SE com zoom, iOS 26', safari(26.1), [320, 568], [20, 82], 'pontinhos'], ['iPhone 17 Pro Max, iOS 27', safari(27), [440, 956], [62, 104], 'risquinhos'],
  ['iPhone SE, iOS 27', safari(27), [375, 667], [20, 82], 'risquinhos'], ['iPhone 14, iOS 18', safari(18.5), [390, 844], [47, 133], 'barra'],
  ['iPhone SE, iOS 15', safari(15.6), [375, 667], [20, 100], 'barra'], ['iPhone SE com zoom, iOS 16', safari(16.6), [320, 568], [20, 100], 'barra'],
  ['iPhone 14 pedindo site de computador', mac, [390, 844], [47, 104], 'pontinhos'], ['iPad, iOS 26', mac, [820, 1180], [100, 0], 'ipad'],
  ['iPad, iOS 12', `Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) ${KIT}Version/12.1 Mobile/15E148 Safari/604.1`, [768, 1024], [70, 0], 'ipadAntigo'],
  ['Chrome no iPhone', outro('CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1'), [402, 874], [112, 80], 'chrome'],
  ['Instagram no iPhone', outro('Mobile/22F76 Instagram 400.0.0.29.70'), [402, 874], [106, 84], 'fora'], ['Edge no iPhone', outro('Version/18.0 EdgiOS/143.0 Mobile/15E148 Safari/604.1'), [390, 844], [47, 133], 'fora']
];
let ok = 0, falhas = 0;
const conferir = (nome, certo, detalhe = '') => { if (certo) ok++; else falhas++; console.log((certo ? 'OK    ' : 'FALHA ') + nome + (detalhe ? ' — ' + detalhe : '')); };
const esperar = ms => new Promise(r => setTimeout(r, ms));

function medir() {
  const tela = document.getElementById('apSiteInstalar'), caixa = e => e.getBoundingClientRect(), visivel = e => !!e && caixa(e).height > 0, lista = tela.querySelector('ol'), seta = tela.querySelector('.gi-seta'), r = seta && caixa(seta);
  return {titulo: tela.querySelector('h1').textContent, passos: [...lista.querySelectorAll('.gi-nome')].map(e => e.textContent), numeros: [...lista.querySelectorAll('.gi-n')].map(e => e.textContent).join(''),
    rola: Math.max(tela.scrollHeight - tela.clientHeight, document.documentElement.scrollHeight - innerHeight, tela.scrollWidth - innerWidth), linhas: [...lista.children].map(e => caixa(e).bottom),
    // Texto ou figura maior que o próprio espaço.
    estoura: [...tela.querySelectorAll('.gi-nome,.gi-onde,.gi-fig,.gi-balao,li,h1,p')].filter(e => visivel(e) && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || caixa(e).right > innerWidth + .5 || [...e.children].some(f => caixa(f).right > caixa(e).right + .5 || caixa(f).left < caixa(e).left - .5))).map(e => e.className || e.tagName),
    alvo: (tela.querySelector('.gi-balao svg') || lista.querySelector('svg')).innerHTML === lista.querySelector('svg').innerHTML,
    seta: visivel(seta) ? [r.left + r.width / 2, innerHeight - r.bottom] : null, ajuda: visivel(tela.querySelector('details')) ? caixa(tela.querySelector('details')).bottom : 0, balao: visivel(tela.querySelector('.gi-balao')) ? caixa(tela.querySelector('.gi-balao')).top : 0};
}
// O que a tela precisa cumprir em cada aparelho; devolve o que estiver errado.
function erradoEm(m, [, , [largura, altura], [topo], caminho]) {
  const e = [], esperado = CAMINHO[caminho];
  if (m.passos.join() !== esperado.join()) e.push('passos ' + m.passos.join(' > '));
  if (m.numeros !== '12345'.slice(0, esperado.length) || m.titulo !== (caminho === 'fora' ? 'Primeiro, abra no Safari' : 'Instale em ' + esperado.length + ' toques')) e.push('título ' + m.titulo + ', números ' + m.numeros);
  if (m.rola > 0) e.push('rola ' + m.rola);
  if (m.estoura.length) e.push('estoura ' + m.estoura.join());
  // Menu Compartilhar aberto: 410 pontos no vídeo, mais 12 de folga; até o iOS 18, estimado em 55% da tela. Nas telas baixas basta ver o
  // passo seguinte; no menor iPhone com zoom (568) não sobra espaço, e nada é exigido.
  if (/pontinhos|risquinhos|barra/.test(caminho) && altura > 600) {
    const antigo = caminho === 'barra', acima = m.linhas.filter(y => topo + y <= altura - (antigo ? altura * .55 : 422)).length;
    if (acima < (altura > 800 ? esperado.length : antigo ? 2 : 3)) e.push('o menu do iPhone cobre a lista a partir do passo ' + (acima + 1));
  }
  const alvo = {pontinhos: largura * (1 - 56 / 430), risquinhos: 113, barra: largura / 2}[caminho];
  if (alvo ? !m.seta || Math.abs(m.seta[0] - alvo) > 2 || m.seta[1] < -4 || m.seta[1] > 12 : m.seta) e.push('seta ' + JSON.stringify(m.seta));
  if (!m.alvo) e.push('o desenho do balão não é o do passo 1');
  if (alvo && m.balao < m.ajuda) e.push('o balão cobre a ajuda');
  return e;
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(PACOTE, dir); if (IMAGENS) fs.mkdirSync(IMAGENS, {recursive: true});
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND']}), erros = [];
  const abrir = async ([, ua, [largura, altura], [topo, base]], {endereco = SITE + '?instalar=1', antes, ...resto} = {}) => {
    const toque = ua !== null, c = await nav.newContext({viewport: {width: largura, height: altura - topo - base}, screen: {width: largura, height: altura}, deviceScaleFactor: IMAGENS ? 2 : 1, isMobile: toque, hasTouch: toque, locale: 'pt-BR', colorScheme: 'dark', ...(ua ? {userAgent: ua} : {}), ...resto});
    await c.addInitScript(t => Object.defineProperty(navigator, 'maxTouchPoints', {get: () => t}), toque ? 5 : 0); if (antes) await c.addInitScript(antes);
    await c.route('**/*', r => {
      const u = new URL(r.request().url()), nome = u.pathname.replace(/^\/(agenda-personal-distribuicao|Personal-Tiago)\//, '/'), pasta = u.origin + '/' === SITE || /^\/Personal-Tiago\//.test(u.pathname) ? dir : DISTRIBUICAO, f = pasta && path.join(pasta, nome === '/' ? 'index.html' : nome);
      return f && fs.existsSync(f) ? r.fulfill({path: f}) : r.abort();
    });
    const p = await c.newPage(); p.on('pageerror', e => erros.push(e.message)); await p.goto(endereco); await p.waitForSelector('#apSiteInstalar, #go'); await esperar(150); return {p, fim: () => c.close()};
  };
  const foto = (p, nome) => IMAGENS ? p.screenshot({path: path.join(IMAGENS, nome.replace(/[^\wÀ-ÿ]+/g, '-') + '.png')}) : null;
  const IOS26 = APARELHOS[2], casos = APARELHOS.map(a => async () => {
    const {p, fim} = await abrir(a), m = await p.evaluate(medir), e = erradoEm(m, a); await foto(p, a[0]); await fim();
    conferir(a[0] + ': ' + m.passos.join(' > '), !e.length, e.join('; ') || 'lista até ' + Math.round(m.linhas.at(-1)) + (m.seta ? ', seta em ' + Math.round(m.seta[0]) : ''));
  });
  casos.push(async () => {
    const {p, fim} = await abrir(IOS26), fala = async () => (await p.innerText('.gi-balao')).replace(/\s+/g, ' '), normal = '1 Toque em aqui embaixo', resposta = '1 Isto é só o desenho. Toque em aqui embaixo', antes = await fala();
    await p.tap('ol li:nth-child(3)'); const noDesenho = await fala(), larga = erradoEm(await p.evaluate(medir), IOS26); await esperar(4700); const depois = await fala(); await p.tap('.gi-balao');
    conferir('tocar no desenho ou no balão: explica onde está o botão e volta ao texto', antes === normal && noDesenho === resposta && depois === normal && await fala() === resposta && !larga.length, [antes, noDesenho, depois, ...larga].join(' | ')); await fim();
  }, async () => {
    const {p, fim} = await abrir(IOS26); await p.tap('summary'); const m = await p.evaluate(medir), texto = await p.innerText('details'); await foto(p, 'ajuda aberta');
    await p.evaluate(() => { const t = document.getElementById('apSiteInstalar'); t.scrollTop = 9999; }); const fimAVista = await p.evaluate(() => document.querySelector('details p:last-child').getBoundingClientRect().bottom <= innerHeight);
    conferir('"Não achou algum botão?": abre as quatro saídas, a seta sai da frente e só a caixa de dentro rola', /na barra\?.*passo 3.*encolheu\?.*Ver Mais\?.*Editar Ações/s.test(texto) && !m.seta && !m.estoura.length && fimAVista && await p.evaluate(() => scrollY === 0 && document.documentElement.scrollHeight === innerHeight)); await fim();
  }, async () => {
    const fora = APARELHOS.find(a => a[4] === 'fora'), r = [];
    for (const antes of [() => { navigator.clipboard.writeText = async t => { window.__copiou = t; }; }, () => { Object.defineProperty(navigator, 'clipboard', {value: undefined}); document.execCommand = () => { window.__copiou = document.activeElement.value; return true; }; }, () => { navigator.clipboard.writeText = () => Promise.reject(Error('não')); }]) {
      const {p, fim} = await abrir(fora, {antes}); await p.tap('[data-i="copiar"]'); await esperar(100); r.push(await p.evaluate(() => (window.__copiou || '') + ' ' + document.querySelector('[data-i="copiar"]').textContent)); await fim();
    }
    conferir('dentro de outro aplicativo: Copiar o link funciona, também em iPhone antigo, e avisa se não der', r.join() === `${SITE}?instalar=1 Link copiado,${SITE}?instalar=1 Link copiado, Não deu para copiar`, r.join(' | '));
  }, async () => {
    const {p, fim} = await abrir(['', safari(26.1), [844, 390], [0, 50]]), m = await p.evaluate(medir); await foto(p, 'deitado');
    conferir('celular deitado: pede para deixar em pé e não aponta para o lugar errado', !m.seta && !m.estoura.length && /Deixe o celular em pé/.test(await p.innerText('#apSiteInstalar'))); await fim();
  }, async () => {
    const cor = async colorScheme => { const {p, fim} = await abrir(IOS26, {colorScheme}), r = await p.$$eval('.gi-fig', l => l.map(e => getComputedStyle(e).backgroundColor)); await foto(p, 'iPhone claro ' + colorScheme); await fim(); return r; }, escuro = await cor('dark'), claro = await cor('light');
    conferir('figuras no claro e no escuro, como o menu do iPhone; a barra do Safari fica escura nos dois', claro[0] === escuro[0] && claro.slice(1).every((c, i) => c === 'rgb(242, 242, 247)' && escuro[i + 1] === 'rgb(44, 44, 46)'), claro.join(' ') + ' / ' + escuro.join(' '));
  }, async () => {
    const {p, fim} = await abrir(IOS26); await p.addStyleTag({content: '.gi li{min-height:84px!important}.gi-direita .gi-seta{right:40%!important}'}); const e = erradoEm(await p.evaluate(medir), IOS26);
    conferir('controle: com a lista esticada e a seta fora do lugar, o teste acusa as duas coisas', e.some(x => /cobre a lista/.test(x)) && e.some(x => /^seta/.test(x)), e.join('; ')); await fim();
  });
  if (DISTRIBUICAO) casos.push(async () => {
    // Anota se a página do link chegou a mostrar alguma coisa antes do salto.
    const antes = () => { if (location.hostname !== 'personaltiago.github.io') return; const ver = () => { if (document.body && getComputedStyle(document.body).display !== 'none') window.name = 'apareceu'; requestAnimationFrame(ver); }; ver(); };
    for (const a of [IOS26, APARELHOS.find(x => x[4] === 'ipad'), APARELHOS.find(x => x[4] === 'fora')]) {
      const {p, fim} = await abrir(a, {endereco: LINK, antes}); await p.waitForSelector('#apSiteInstalar'); const e = erradoEm(await p.evaluate(medir), a);
      conferir('link, ' + a[0] + ': vai direto para o passo a passo, sem mostrar a página do meio', p.url() === SITE + '?instalar=1' && await p.evaluate(() => window.name) === '' && !e.length, p.url() + (e.length ? ' ' + e.join('; ') : '')); await fim();
    }
  }, async () => {
    for (const [nome, ua] of [['Android', ANDROID], ['computador', null]]) {
      const {p, fim} = await abrir([nome, ua, [412, 915], [50, 65]], {endereco: LINK}), texto = await p.innerText('main'); await foto(p, 'link ' + nome); await p.click('#iphone'); const iphone = await p.innerText('main');
      conferir('link, ' + nome + ': a página continua, com o caminho do Android; a aba iPhone não manda salvar esta página', p.url() === LINK && /Instale o app no seu Android.*toque em Instalar\..*Continuar no Chrome/s.test(texto) && /Instale o app no seu iPhone.*Ver o passo a passo/s.test(iphone) && !/toque em Compartilhar|escolha Adicionar/.test(iphone)); await fim();
    }
  });
  await Promise.all([0, 1, 2, 3].map(async () => { while (casos.length) await casos.shift()(); }));
  conferir('nenhum erro de página', !erros.length, erros.join(' | '));
  await nav.close(); fs.rmSync(dir, {recursive: true, force: true});
  console.log(`\n${ok} ok, ${falhas} falha(s).${DISTRIBUICAO ? '' : ' Página do link não conferida (faltou a pasta).'}${IMAGENS ? ' Imagens em ' + IMAGENS : ''}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

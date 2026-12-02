'use strict';
// Teste do 1.12.332 (mensalidade vencida bloqueia o aluno no dia seguinte, sem o professor arquivar), com o 1.12.331 como comparação.
// Página real do aluno, relógio fixo em 02/12/2026, dados FICTÍCIOS, sem rede.
// Uso: node equipe/testes/navegador/bloqueio-atraso-332/bloqueio-atraso-chrome.cjs [pasta]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t332';
const P332 = 'AgendaPersonal-1.12.332-Bloqueio-Atraso-Para-Revisar.agenda.json', P331 = 'AgendaPersonal-1.12.331-Evolucao-Sem-Fotos-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const cobranca = (dueDate, extra = {}) => ({enabled: true, amountCents: 15000, dueDate, startDate: '2026-01-10', manualOverdue: false, pixKey: '65999990000', history: [], ...extra});
const area = billing => ({version: 2, enabled: true, plans: [{id: 'p1', name: 'Treino', days: []}], trainer: {name: 'Tiago Teste'}, billing});
(async () => {
  const p332 = JSON.parse(fs.readFileSync(path.join(RAIZ, P332), 'utf8')), p331 = JSON.parse(fs.readFileSync(path.join(RAIZ, P331), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  const html = p332.files['index.html'], i = html.indexOf('<script id="ap-bloqueio-atraso">');
  conferir('versão e sequência', p332.version === '1.12.332' && p332.sequence === 438 && !('agendaSignature' in p332));
  conferir('só index.html muda, com um bloco novo', Object.keys(p331.files).every(f => f === 'index.html' || p332.files[f] === p331.files[f]) && html.slice(0, i) + html.slice(html.indexOf('</script>', i) + 9) === p331.files['index.html']);
  const paginas = {'/332.html': html, '/331.html': p331.files['index.html']};
  const servidor = http.createServer((req, res) => { const c = paginas[req.url.split('?')[0]]; if (c === undefined) { res.writeHead(404); return res.end(); } res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(c); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const abrir = async (url, ar, role = 'student') => {
    const c = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'});
    const pg = await c.newPage(); pg.on('pageerror', e => erros.push(url + ': ' + e.message)); await pg.route('https://**', r => r.abort());
    await pg.clock.setFixedTime(new Date('2026-12-02T10:00:00-04:00'));
    await pg.goto(BASE + url); await pg.waitForTimeout(600);
    await pg.evaluate(([ar, role]) => { window.__AP_STUDENT_CONTEXT = {role, storageId: 'aluno-teste', profile: {name: 'Aluna Teste'}, area: ar}; window.dispatchEvent(new Event('ap-student-ready')); APstudentUI.repaint(); route('home'); }, [ar, role]);
    await pg.waitForTimeout(300); return {pg, c};
  };
  const estado = pg => pg.evaluate(() => { const el = document.getElementById('apStudentAccessBlocked'); const vis = !!el && !el.hidden && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 100; return {bloqueado: vis, texto: vis ? el.innerText : '', enabled: window.__AP_STUDENT_CONTEXT.area.enabled}; });
  const casos = [['venceu ontem (01/12) → bloqueia', cobranca('2026-12-01'), true], ['vence hoje (02/12) → não bloqueia', cobranca('2026-12-02'), false], ['vence amanhã → não bloqueia', cobranca('2026-12-03'), false],
    ['atraso marcado pelo professor (vence hoje) → bloqueia', cobranca('2026-12-02', {manualOverdue: true}), true], ['cobrança desligada, vencido → não bloqueia', {enabled: false}, false], ['sem vencimento → não bloqueia', cobranca(''), false]];
  for (const [nome, b, esperado] of casos) {
    const {pg, c} = await abrir('/332.html', area(b)); const v = await estado(pg);
    conferir(nome, v.bloqueado === esperado, JSON.stringify({bloqueado: v.bloqueado, enabled: v.enabled}));
    if (esperado && nome.startsWith('venceu ontem')) {
      conferir('tela mostra Mensalidade pendente, valor, vencimento e Pix', /Mensalidade pendente/i.test(v.texto) && /150,00/.test(v.texto) && /01\/12\/2026/.test(v.texto) && /65999990000/.test(v.texto), v.texto.slice(0, 200));
      conferir('sem WhatsApp do professor: botão continua como antes (chave Pix)', await pg.evaluate(() => document.querySelector('#apStudentAccessBlocked a[href^="https://wa.me/"]')?.href.startsWith('https://wa.me/5565999990000?text=')));
      await pg.evaluate(() => { window.__AP_STUDENT_CONTEXT.area = {...window.__AP_STUDENT_CONTEXT.area, trainer: {name: 'Tiago Teste', whatsapp: '5565988887777'}}; APstudentUI.repaint(); APStudentAccess.refresh(); }); await pg.waitForTimeout(200);
      conferir('com WhatsApp do professor: "Já paguei" vai para ele, com a mensagem', await pg.evaluate(() => { const a = document.querySelector('#apStudentAccessBlocked a[href^="https://wa.me/"]'); return !!a && a.href.startsWith('https://wa.me/5565988887777?text=') && decodeURIComponent(a.href).includes('vencimento 01/12/2026'); }));
      await pg.screenshot({path: SHOTS + '/332-bloqueio.png'});
      // Visual = imagem do Tiago (02/12): tela cheia, opaca; só o vermelho muda com o tema; sem "Atualizações do aplicativo".
      await pg.waitForFunction(() => { const i = document.querySelector('#apStudentAccessBlocked .apb-st>img'); return i && i.complete && i.naturalWidth > 0 && !i.classList.contains('v'); }, null, {timeout: 8000});
      const vis = await pg.evaluate(() => { const el = document.getElementById('apStudentAccessBlocked'), r = el.getBoundingClientRect();
        const pts = [[10, 10], [200, 400], [400, 900], [20, 880]].map(([x, y]) => el.contains(document.elementFromPoint(x, y)));
        return {img: el.querySelector('.apb-st>img').naturalWidth, cheia: r.top <= 0 && r.left <= 0 && r.width >= innerWidth && r.height >= innerHeight, cobre: pts.every(Boolean),
          z: +getComputedStyle(el).zIndex, rgb: el.style.getPropertyValue('--apb-rgb'), valor: el.querySelector('.apb-val')?.innerText, linhas: [...el.querySelectorAll('.apb-tx')].map(n => n.innerText),
          botoes: [...el.querySelectorAll('.apb-hs')].map(b => b.textContent.trim()), atualizacoes: !!el.querySelector('[data-access-action="updates"]'), largura: el.querySelector('.apb-st').getBoundingClientRect().width}; });
      conferir('tela = imagem com valor, vencimento e chave do aluno', vis.img === 1122 && vis.valor === 'R$\u00a0150,00' && vis.linhas.join('|') === 'Vencimento em 01/12/2026|Chave Pix: 65999990000', JSON.stringify(vis));
      conferir('botões: copiar, WhatsApp e sair; sem Atualizações', vis.botoes.join('|') === 'Copiar chave Pix|Já paguei, avisar no WhatsApp|Sair da conta' && !vis.atualizacoes, JSON.stringify(vis.botoes));
      conferir('ocupa a tela inteira e nada por baixo aparece', vis.cheia && vis.cobre && vis.z >= 2147483000 && vis.largura === 412, JSON.stringify(vis));
      conferir('cor padrão do tema (azul) aplicada', vis.rgb === '19,140,255', vis.rgb);
      // Pixel de uma parte vermelha da imagem (borda do botão do WhatsApp) deve seguir o tema; o preto do fundo não muda.
      const px = () => pg.evaluate(() => new Promise(ok => { const i = document.querySelector('#apStudentAccessBlocked .apb-st>img'), c = document.createElement('canvas'); c.width = 1122; c.height = 1402; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const a = x.getImageData(190, 1085, 1, 1).data, z = x.getImageData(625, 1215, 1, 1).data; ok({btn: [a[0], a[1], a[2]], fundo: [z[0], z[1], z[2]]}); }));
      const p0 = await px();
      // As 8 cores de tema do app (index.html, #themes): o botão do WhatsApp na imagem fica com o matiz do tema (±12°).
      const matiz = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h; };
      for (const [cor, nome] of [['#f52283', 'rosa'], ['#f0444a', 'vermelho'], ['#ff942e', 'laranja'], ['#ffd43d', 'amarelo'], ['#00d98d', 'verde'], ['#06d0d2', 'ciano'], ['#138cff', 'azul'], ['#8f35df', 'roxo']]) {
        const rgb = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16)).join(',');
        await pg.evaluate(c => { savePref('color', c); APOverdueBlock.design(); }, cor);
        await pg.waitForFunction(r => { const el = document.getElementById('apStudentAccessBlocked'), i = el.querySelector('.apb-st>img'); return el.style.getPropertyValue('--apb-rgb') === r && i && i.complete && !i.classList.contains('v'); }, rgb, {timeout: 8000});
        const p1 = await px(), alvo = matiz(rgb.split(',').map(Number)), dif = Math.abs(((matiz(p1.btn) - alvo + 540) % 360) - 180);
        conferir('tema ' + nome + ' (' + cor + '): partes coloridas na cor do tema, fundo preto igual', dif <= 12 && Math.max(...p1.btn) > 120 && Math.max(...p1.fundo) < 60, JSON.stringify({...p1, dif: Math.round(dif)}));
        await pg.screenshot({path: SHOTS + '/332-bloqueio-' + nome + '.png'});
      }
      await pg.setViewportSize({width: 360, height: 640}); await pg.waitForTimeout(250);
      conferir('celular pequeno: sem estourar a largura', await pg.evaluate(() => { const el = document.getElementById('apStudentAccessBlocked'); return el.scrollWidth <= innerWidth && [...el.querySelectorAll('.apb-tx,.apb-val')].every(n => n.getBoundingClientRect().right <= el.querySelector('.apb-st').getBoundingClientRect().right); }));
      await pg.screenshot({path: SHOTS + '/332-bloqueio-pequeno.png'});
      await pg.setViewportSize({width: 412, height: 915}); await pg.evaluate(() => { savePref('color', '#138cff'); APOverdueBlock.design(); }); await pg.waitForTimeout(300);
      conferir('iniciar treino fica bloqueado', await pg.evaluate(() => { try { return beginExerciseWorkout('p1') === null; } catch (e) { return 'erro ' + e.message; } }) === true);
      // Professor registra o pagamento: chega área nova com vencimento em janeiro.
      await pg.evaluate(ar => { window.__AP_STUDENT_CONTEXT.area = ar; APstudentUI.repaint(); window.APStudentAccess.refresh(); }, area(cobranca('2027-01-01')));
      await pg.waitForTimeout(200);
      conferir('pagamento registrado (vencimento novo) → libera', !(await estado(pg)).bloqueado);
    }
    await c.close();
  }
  {
    const {pg, c} = await abrir('/332.html', area(cobranca('2026-12-01')), 'preview'); conferir('prévia do professor não bloqueia', !(await estado(pg)).bloqueado); await c.close();
  }
  {
    const {pg, c} = await abrir('/331.html', area(cobranca('2026-12-01'))); conferir('1.12.331 (antes): vencido ontem entrava normal', !(await estado(pg)).bloqueado); await c.close();
  }
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

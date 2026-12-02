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
      conferir('tela mostra Mensalidade pendente, valor, vencimento e Pix', /Mensalidade pendente/i.test(v.texto) && /150,00/.test(v.texto) && /01\/12\/2026/.test(v.texto) && /65999990000/.test(v.texto) && /Já paguei/.test(v.texto), v.texto.slice(0, 200));
      conferir('sem WhatsApp do professor: botão continua como antes (chave Pix)', await pg.evaluate(() => document.querySelector('#apStudentAccessBlocked a[href^="https://wa.me/"]')?.href.startsWith('https://wa.me/5565999990000?text=')));
      await pg.evaluate(() => { window.__AP_STUDENT_CONTEXT.area = {...window.__AP_STUDENT_CONTEXT.area, trainer: {name: 'Tiago Teste', whatsapp: '5565988887777'}}; APstudentUI.repaint(); APStudentAccess.refresh(); }); await pg.waitForTimeout(200);
      conferir('com WhatsApp do professor: "Já paguei" vai para ele, com a mensagem', await pg.evaluate(() => { const a = document.querySelector('#apStudentAccessBlocked a[href^="https://wa.me/"]'); return !!a && a.href.startsWith('https://wa.me/5565988887777?text=') && decodeURIComponent(a.href).includes('vencimento 01/12/2026'); }));
      await pg.screenshot({path: SHOTS + '/332-bloqueio.png'});
      // Visual da imagem do Tiago (02/12): tela cheia, opaca, na cor do tema do aluno.
      const vis = await pg.evaluate(() => { const el = document.getElementById('apStudentAccessBlocked'), r = el.getBoundingClientRect();
        const pts = [[10, 10], [200, 400], [400, 900], [20, 880]].map(([x, y]) => el.contains(document.elementFromPoint(x, y)));
        return {design: !!el.querySelector('.apb-w > .apb-hero .apb-shield') && el.querySelectorAll('.apb-hero .apb-p').length === 2 && el.querySelector('.apb-w > .apb-ban') && el.querySelector('.apb-w > .apb-card'), cheia: r.top <= 0 && r.left <= 0 && r.width >= innerWidth && r.height >= innerHeight, cobre: pts.every(Boolean),
          z: +getComputedStyle(el).zIndex, rgb: el.style.getPropertyValue('--apb-rgb'), titulo: el.querySelector('h1')?.innerText, botoes: [...el.querySelectorAll('.apb-btn')].map(b => b.innerText.trim())}; });
      conferir('visual novo: escudo, faixa, cartão Pix e botões', vis.design && /MENSALIDADE PENDENTE|Mensalidade pendente/i.test(vis.titulo) && vis.botoes.join('|') === 'Copiar chave Pix|Já paguei, avisar no WhatsApp|Atualizações do aplicativo|Sair da conta', JSON.stringify(vis.botoes));
      conferir('ocupa a tela inteira e nada por baixo aparece', vis.cheia && vis.cobre && vis.z >= 2147483000, JSON.stringify(vis));
      conferir('cor padrão do tema (azul) aplicada', vis.rgb === '19,140,255', vis.rgb);
      for (const [cor, rgb, nome] of [['#e11d48', '225,29,72', 'vermelho'], ['#22c55e', '34,197,94', 'verde'], ['#a855f7', '168,85,247', 'roxo'], ['#facc15', '250,204,21', 'amarelo']]) {
        await pg.evaluate(c => { savePref('color', c); APOverdueBlock.design(); }, cor); await pg.waitForTimeout(150);
        const v2 = await pg.evaluate(() => { const el = document.getElementById('apStudentAccessBlocked'); return {rgb: el.style.getPropertyValue('--apb-rgb'), on: getComputedStyle(el.querySelector('.apb-wa')).color}; });
        conferir('tema ' + nome + ' muda a cor da tela', v2.rgb === rgb, v2.rgb);
        if (nome === 'amarelo') conferir('tema claro: texto do botão fica escuro (legível)', v2.on === 'rgb(18, 17, 22)', v2.on);
        await pg.screenshot({path: SHOTS + '/332-bloqueio-' + nome + '.png'});
      }
      await pg.setViewportSize({width: 360, height: 640}); await pg.waitForTimeout(150);
      conferir('celular pequeno: título numa linha e sem estourar a largura', await pg.evaluate(() => { const el = document.getElementById('apStudentAccessBlocked'), h = el.querySelector('h1'); return h.getBoundingClientRect().height < 50 && el.scrollWidth <= innerWidth; }));
      await pg.screenshot({path: SHOTS + '/332-bloqueio-pequeno.png', fullPage: false});
      await pg.setViewportSize({width: 412, height: 915}); await pg.evaluate(() => savePref('color', '#138cff'));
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

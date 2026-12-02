'use strict';
// Teste do 1.12.330 (aluno fala com o professor pelo WhatsApp; ícone do grupo com o nome "Grupo"), com o 1.12.329 como comparação.
// Professor (Chrome, professor.html real): campo "Seu WhatsApp" no perfil, validação e gravação. Professor (Node): o número vai na
// área do aluno. Aluno (Chrome, index.html real): botão no cartão "Seu profissional" e rótulo do grupo. Dados FICTÍCIOS.
// Uso: node equipe/testes/navegador/contato-professor-330/contato-professor-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t330';
const P330 = 'AgendaPersonal-1.12.330-Contato-Professor-Para-Revisar.agenda.json', P329 = 'AgendaPersonal-1.12.329-Avaliacao-Automatica-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const tira = (html, id) => { const i = html.indexOf('<script id="' + id + '">'); return html.slice(0, i) + html.slice(html.indexOf('</script>', i) + 9); };
(async () => {
  const p330 = JSON.parse(fs.readFileSync(path.join(RAIZ, P330), 'utf8')), p329 = JSON.parse(fs.readFileSync(path.join(RAIZ, P329), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', p330.version === '1.12.330' && p330.sequence === 436 && !('agendaSignature' in p330));
  conferir('só index.html e professor.html mudam', Object.keys(p329.files).every(f => ['index.html', 'professor.html'].includes(f) || p330.files[f] === p329.files[f]));
  conferir('index = 1.12.329 + um bloco', tira(p330.files['index.html'], 'ap-contato-professor') === p329.files['index.html']);
  conferir('professor = 1.12.329 + um bloco', tira(p330.files['professor.html'], 'ap-contato-professor-campo').replace('</script>\n\n</body>', '</script>\n</body>') === p329.files['professor.html']);

  // ---------- Professor (Node): número vai na área ----------
  const html = p330.files['index.html'], i = html.indexOf('<script id="ap-contato-professor">');
  const codigo = html.slice(i + '<script id="ap-contato-professor">'.length, html.indexOf('</script>', i));
  const enviados = [], numero = {v: '5565999990000'};
  const conhecidas = [{studentId: 's1', enabled: true, trainer: {name: 'Tiago'}}, {studentId: 's2', enabled: true, trainer: {name: 'Tiago', whatsapp: '5565999990000'}}];
  const janela = {APaccounts: Object.freeze({isTeacher: () => true, knownAreas: () => conhecidas, stage: a => enviados.push(a)}), addEventListener() {}};
  const painel = {APtrainerWhatsapp: () => numero.v};
  const documento = {readyState: 'complete', visibilityState: 'visible', hidden: false, addEventListener() {}, getElementById: id => id === 'apPreviewTeacher' ? {contentWindow: painel} : null, head: {appendChild() {}}, createElement: () => ({})};
  let tick = null;
  const ctx = vm.createContext({window: janela, document: documento, setTimeout: () => 0, setInterval: f => { tick = f; }, MutationObserver: class { observe() {} }, console});
  try { vm.runInContext(codigo, ctx); } catch (e) { /* parte do aluno precisa do DOM real */ }
  janela.APaccounts.stage({studentId: 's1', enabled: true, trainer: {name: 'Tiago', cref: 'X'}});
  conferir('professor: envio do treino leva o WhatsApp', enviados[0]?.trainer?.whatsapp === '5565999990000' && enviados[0].trainer.cref === 'X');
  enviados.length = 0; tick();
  conferir('professor: primeira leitura reenvia só quem não tem o número', enviados.length === 1 && enviados[0].studentId === 's1');
  enviados.length = 0; tick();
  conferir('professor: sem mudança, não reenvia', enviados.length === 0);
  numero.v = ''; enviados.length = 0; tick();
  conferir('professor: número apagado → reenvia todos sem o campo', enviados.length === 2 && enviados.every(a => !('whatsapp' in a.trainer)));

  // ---------- Chrome ----------
  const paginas = {'/330.html': html, '/329.html': p329.files['index.html'], '/330-prof.html': p330.files['professor.html']};
  const servidor = http.createServer((req, res) => { const c = paginas[req.url.split('?')[0]]; if (c === undefined) { res.writeHead(404); return res.end(); } res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(c); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const pagina = async url => { const c = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'}); const pg = await c.newPage(); pg.on('pageerror', e => erros.push(url + ': ' + e.message)); pg.on('dialog', d => d.accept()); await pg.goto(BASE + url); await pg.waitForTimeout(700); return {pg, c}; };

  // Professor real
  {
    const {pg, c} = await pagina('/330-prof.html');
    await pg.evaluate(() => openTrainerProfile()); await pg.waitForTimeout(300);
    const campo = await pg.evaluate(() => { const i = document.getElementById('trainerWhatsapp'); const r = i?.getBoundingClientRect(); return {existe: !!i, visivel: !!r && r.width > 100, ordem: !!i && document.getElementById('trainerCref').compareDocumentPosition(i) === 4, dica: document.getElementById('trainerWhatsappHint').textContent}; });
    conferir('professor: campo "Seu WhatsApp" depois do CREF', campo.existe && campo.visivel && campo.ordem, JSON.stringify(campo));
    await pg.fill('#trainerName', 'Tiago Teste'); await pg.fill('#trainerWhatsapp', '65 9999');
    await pg.evaluate(() => document.querySelector('#trainerProfileForm [type=submit]').click()); await pg.waitForTimeout(300);
    const inval = await pg.evaluate(() => ({wa: state.trainerProfile?.whatsapp, dica: document.getElementById('trainerWhatsappHint').textContent, aberto: document.getElementById('trainerProfileDialog')?.classList.contains('open') ?? null}));
    conferir('professor: número incompleto não salva e avisa', !inval.wa && /DDD/.test(inval.dica), JSON.stringify(inval));
    await pg.fill('#trainerWhatsapp', '(65) 99999-0000');
    await pg.screenshot({path: SHOTS + '/330-professor-campo.png'});
    await pg.evaluate(() => document.querySelector('#trainerProfileForm [type=submit]').click()); await pg.waitForTimeout(300);
    const salvo = await pg.evaluate(() => ({wa: state.trainerProfile?.whatsapp, nome: state.trainerProfile?.name, fn: window.APtrainerWhatsapp(), disco: JSON.parse(localStorage.getItem(DB_KEY) || '{}').trainerProfile?.whatsapp}));
    conferir('professor: salva 5565999990000 junto com o perfil', salvo.wa === '5565999990000' && salvo.nome === 'Tiago Teste' && salvo.fn === '5565999990000' && salvo.disco === '5565999990000', JSON.stringify(salvo));
    await pg.evaluate(() => openTrainerProfile()); await pg.waitForTimeout(200);
    conferir('professor: ao reabrir, mostra (65) 99999-0000', await pg.inputValue('#trainerWhatsapp') === '(65) 99999-0000');
    await c.close();
  }
  // Aluno real
  const area = (wa, grupo = true) => ({version: 2, enabled: true, plans: [], trainer: {name: 'Tiago Teste', subtitle: 'Personal Trainer', ...(wa ? {whatsapp: wa} : {}), ...(grupo ? {groupLink: 'https://chat.whatsapp.com/AbCdEfGhIj12345'} : {})}});
  const entrar = (pg, ar) => pg.evaluate(ar => { window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluno-teste', profile: {name: 'Aluna Teste'}, area: ar}; window.dispatchEvent(new Event('ap-student-ready')); APstudentUI.repaint(); route('home'); }, ar);
  {
    const {pg, c} = await pagina('/330.html');
    await pg.evaluate(() => { window.__abertos = []; window.open = u => { window.__abertos.push(u); return null; }; });
    await entrar(pg, area('5565999990000')); await pg.waitForTimeout(300);
    const v = await pg.evaluate(() => { const b = document.querySelector('#apHomeProfessional .ap-professional-whatsapp'), r = b?.getBoundingClientRect(), bar = document.getElementById('apHomeProfessional').getBoundingClientRect(), g = document.getElementById('apGroupButton'), it = document.getElementById('apGroupProfileOption'); return {botao: !!b && r.right <= bar.right && r.width >= 44, rotulo: b?.getAttribute('aria-label'), perfil: !!document.querySelector('#apProfileProfessional .ap-professional-whatsapp'), grupoTopo: !!g && getComputedStyle(g).display !== 'none', grupoPessoas: !!g?.querySelector('circle') && !g.querySelector('path[fill-rule]'), item: it?.textContent.replace(/\s+/g, ' ').trim(), itemPessoas: !!it?.querySelector('.ap-profile-wa-icon circle'), depoisAval: /Minhas avaliações/.test(it?.previousElementSibling?.textContent || '')}; });
    conferir('aluno: WhatsApp do professor no cartão "Seu profissional" (Início)', v.botao && v.rotulo === 'Falar com Tiago no WhatsApp', JSON.stringify(v));
    conferir('aluno: WhatsApp do professor também no cartão do Perfil', v.perfil);
    conferir('aluno: grupo continua no topo, com ícone de pessoas', v.grupoTopo && v.grupoPessoas);
    conferir('aluno: "Grupo da turma" no Perfil, com ícone de pessoas, depois de Minhas avaliações', /Grupo da turma/.test(v.item || '') && v.itemPessoas && v.depoisAval);
    await pg.screenshot({path: SHOTS + '/330-aluno-inicio.png'});
    await pg.click('#apHomeProfessional .ap-professional-whatsapp');
    await pg.click('#apGroupButton');
    await pg.evaluate(() => { route('profile'); }); await pg.waitForTimeout(200);
    await pg.evaluate(() => document.getElementById('apGroupProfileOption').scrollIntoView({block: 'center'}));
    await pg.screenshot({path: SHOTS + '/330-aluno-perfil.png'});
    await pg.click('#apGroupProfileOption');
    const abertos = await pg.evaluate(() => window.__abertos);
    conferir('aluno: toques abrem wa.me do professor e o grupo (topo e Perfil)', abertos[0] === 'https://wa.me/5565999990000' && abertos[1] === 'https://chat.whatsapp.com/AbCdEfGhIj12345' && abertos[2] === abertos[1], JSON.stringify(abertos));
    await entrar(pg, area('', false)); await pg.waitForTimeout(200);
    conferir('aluno: sem número e sem grupo, nada aparece', await pg.evaluate(() => !document.querySelector('.ap-professional-whatsapp') && !document.getElementById('apGroupProfileOption') && !document.getElementById('apGroupButton')));
    await entrar(pg, area('')); await pg.waitForTimeout(200);
    conferir('aluno: sem número do professor, sem botão (grupo continua)', await pg.evaluate(() => !document.querySelector('.ap-professional-whatsapp') && !!document.getElementById('apGroupProfileOption')));
    await entrar(pg, area('javascript:alert(1)')); await pg.waitForTimeout(200);
    conferir('aluno: número inválido é ignorado', !(await pg.evaluate(() => !!document.querySelector('.ap-professional-whatsapp'))));
    await entrar(pg, {...area('5565999990000'), enabled: false}); await pg.waitForTimeout(200);
    conferir('aluno: aluno bloqueado não vê professor nem grupo', await pg.evaluate(() => !document.querySelector('.ap-professional-whatsapp') && !document.getElementById('apGroupProfileOption')));
    await c.close();
  }
  {
    const {pg, c} = await pagina('/329.html'); await entrar(pg, area('5565999990000')); await pg.waitForTimeout(300);
    conferir('1.12.329 (antes): grupo com símbolo do WhatsApp e sem contato do professor', await pg.evaluate(() => !!document.querySelector('#apGroupButton path[fill-rule]') && !document.querySelector('.ap-professional-whatsapp')));
    await c.close();
  }
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Teste do 1.12.329 (avaliação física aparece sozinha para o aluno), com o 1.12.328 como comparação. Sozinho: lê os pacotes da
// raiz. Parte 1 (Node): o lado do professor, com APaccounts e painel do professor de mentira, confere o resumo que vai na área do
// aluno. Parte 2 (Chrome): a página real do aluno recebendo essa área. Aluna e avaliações FICTÍCIAS; sem rede, Firebase nem aparelho.
// Uso: node equipe/testes/navegador/avaliacao-automatica-329/avaliacao-automatica-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t329';
const P329 = 'AgendaPersonal-1.12.329-Avaliacao-Automatica-Para-Revisar.agenda.json', P328 = 'AgendaPersonal-1.12.328-Aluno-So-Dias-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const dobras = f => ({triceps: f, subscapular: f, suprailiac: f, pectoral: f, midaxillary: f, abdominal: f, thigh: f});
const CLIENTE = {agendaStudentId: 's1', equation: 'female', assessments: [
  {id: 'a2', date: '2026-11-27', createdAt: '2', data: {weight: 66, age: 30, equation: 'female', folds: dobras(14), circumference: {waist: 74, hip: 100, armRight: 29}, notes: 'PRIVADO', anamnesis: 'PRIVADO', photos: {front: 'data:image/jpeg;base64,AAA'}}},
  {id: 'a1', date: '2026-09-10', createdAt: '1', data: {weight: 70, age: 30, equation: 'female', folds: dobras(18), circumference: {waist: 79, hip: 104, armRight: 30}}}]};
// Conta da área de avaliações (skinfoldResult, JP7 feminino + Siri), escrita de novo aqui para conferir.
const gordura = (soma, idade) => 495 / (1.097 - .00046971 * soma + .00000056 * soma * soma - .00012828 * idade) - 450;
(async () => {
  const p329 = JSON.parse(fs.readFileSync(path.join(RAIZ, P329), 'utf8')), p328 = JSON.parse(fs.readFileSync(path.join(RAIZ, P328), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', p329.version === '1.12.329' && p329.sequence === 435 && !('agendaSignature' in p329));
  conferir('só index.html muda', Object.keys(p328.files).every(f => f === 'index.html' || p329.files[f] === p328.files[f]));
  const html = p329.files['index.html'], i = html.indexOf('<script id="ap-avaliacao-automatica">');
  conferir('index = 1.12.328 + um bloco novo', i > 0 && html.slice(0, i) + html.slice(html.indexOf('</script>', i) + 9) === p328.files['index.html']);
  const codigo = html.slice(i + '<script id="ap-avaliacao-automatica">'.length, html.indexOf('</script>', i));

  // ---------- Parte 1: professor ----------
  const enviados = [];
  let conhecidas = [{version: 2, studentId: 's1', studentUid: 'uidAluna', enabled: true, plans: []}, {version: 2, studentId: 's2', studentUid: 'uidOutro', enabled: true, plans: []}];
  const painel = {studentById: id => ({id, name: id}), readEvaluationWorkspace: async () => ({clients: [CLIENTE]}),
    linkedEvaluationClient: (clients, s) => clients.find(c => c.agendaStudentId === s.id) || null};
  const ouvintes = {};
  const janela = {APaccounts: Object.freeze({isTeacher: () => true, knownAreas: () => conhecidas, stage: a => { enviados.push(a); return {state: 'pending'}; }, status: () => null}),
    addEventListener: (n, f) => { ouvintes[n] = f; }};
  const documento = {readyState: 'complete', visibilityState: 'visible', hidden: false, addEventListener() {}, getElementById: id => id === 'apPreviewTeacher' ? {contentWindow: painel} : null};
  const ctx = vm.createContext({window: janela, document: documento, setTimeout: () => 0, setInterval: () => 0, console});
  vm.runInContext(codigo, ctx);
  await janela.APassessmentSync.refresh();
  const a = enviados.find(x => x.studentId === 's1'), b = enviados.find(x => x.studentId === 's2');
  conferir('professor: a área da aluna é reenviada com as avaliações', !!a && Array.isArray(a.assessments) && a.assessments.length === 2, JSON.stringify(a?.assessments));
  conferir('professor: aluno sem avaliação não é reenviado', !b);
  conferir('professor: ordem por data (setembro → novembro)', a?.assessments.map(r => r.date).join() === '2026-09-10,2026-11-27');
  const fat = Math.round(gordura(98, 30) * 10) / 10;
  conferir('professor: gordura igual à conta da área de avaliações', a?.assessments[1].fat === fat, a?.assessments[1].fat + ' vs ' + fat);
  conferir('professor: massa magra = peso − gordura', a?.assessments[1].lean === Math.round((66 - 66 * fat / 100) * 10) / 10);
  conferir('professor: perímetros vão (cintura, quadril, braço)', JSON.stringify(a?.assessments[1].circumference) === '{"armRight":29,"waist":74,"hip":100}');
  const texto = JSON.stringify(a);
  conferir('professor: não vai foto, anamnese, observação nem dobra', !/PRIVADO|base64|folds|triceps|photos|notes/.test(texto), texto);
  conferir('professor: resumo pequeno (< 2 KB para 2 avaliações)', JSON.stringify(a.assessments).length < 2000);
  enviados.length = 0; janela.APaccounts.stage({version: 2, studentId: 's1', studentUid: 'uidAluna', enabled: true, plans: [{id: 'p'}]});
  conferir('professor: envio normal do treino já leva as avaliações', enviados[0]?.assessments?.length === 2 && enviados[0].plans.length === 1);
  enviados.length = 0; janela.APaccounts.stage({version: 2, studentId: 's1', studentUid: 'uidAluna', enabled: false, plans: [], assessments: [{}]});
  conferir('professor: aluno bloqueado/arquivado não recebe avaliações', enviados[0] && !('assessments' in enviados[0]));
  enviados.length = 0; await janela.APassessmentSync.refresh();
  conferir('professor: sem mudança, não reenvia', enviados.length === 0);

  // ---------- Parte 2: aluno no Chrome ----------
  const area = {version: 2, enabled: true, plans: [], assessments: a.assessments};
  const paginas = {'/329.html': html, '/328.html': p328.files['index.html']};
  const servidor = http.createServer((req, res) => { const c = paginas[req.url.split('?')[0]]; if (c === undefined) { res.writeHead(404); return res.end(); } res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(c); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const abrir = async (url, ar) => {
    const c = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    const pg = await c.newPage(); await pg.clock.setFixedTime(new Date('2026-12-01T13:00:00-04:00'));
    pg.on('pageerror', e => erros.push(url + ': ' + e.message));
    await pg.goto(BASE + url); await pg.waitForTimeout(600);
    await pg.evaluate(ar => { window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluno-teste', profile: {name: 'Aluna Teste', gender: 'Feminino'}, area: ar}; window.dispatchEvent(new Event('ap-student-ready')); route('assessments'); }, ar);
    await pg.waitForTimeout(200);
    return {pg, c};
  };
  const ler = pg => pg.evaluate(() => {
    const s = document.getElementById('assessmentsScreen'), body = document.getElementById('assBody'), vis = e => !!e && getComputedStyle(e).display !== 'none';
    return {texto: body.innerText, datas: [...body.querySelectorAll('.ass-date-card:not(.add) .date')].map(e => e.textContent), importarTopo: vis(s.querySelector('.ass-new')),
      importarData: vis(body.querySelector('.ass-date-card.add')), opcoes: [...body.querySelectorAll('.ass-section select.ass-select option')].map(o => o.textContent)};
  });
  let {pg, c} = await abrir('/329.html', area);
  let v = await ler(pg);
  conferir('aluno: as duas avaliações aparecem sem PDF', JSON.stringify(v.datas) === '["10/09/2026","27/11/2026"]', JSON.stringify(v.datas));
  conferir('aluno: aviso "Avaliações do seu professor", sem "Sem integração ao Firebase"', /Avaliações do seu professor/.test(v.texto) && !/Sem integração/.test(v.texto));
  conferir('aluno: some "Importar PDF" do topo e da linha de datas', !v.importarTopo && !v.importarData);
  conferir('aluno: some o quadro "duas formas" e "Nenhuma medida extraída"', !/duas formas|Nenhuma medida/.test(v.texto));
  conferir('aluno: Resumo mostra peso 70 → 66 e cintura 79 → 74', /70 kg[\s\S]*66 kg/.test(v.texto) && /79 cm[\s\S]*74 cm/.test(v.texto));
  conferir('aluno: Resumo sem quadros de foto vazios', !/Foto não cadastrada/.test(v.texto));
  await pg.screenshot({path: SHOTS + '/329-resumo.png', fullPage: true});
  await pg.evaluate(() => assTabChange('medidas')); v = await ler(pg);
  conferir('aluno: Medidas lista cintura, quadril, peso, massa magra, gordura e braço direito', ['Cintura', 'Quadril', 'Peso', 'Massa magra estimada', 'Gordura corporal', 'Braço direito'].every(t => v.opcoes.includes(t)) && !v.opcoes.includes('Água corporal'), JSON.stringify(v.opcoes));
  await pg.evaluate(() => assChangeMetric('armRight')); v = await ler(pg);
  conferir('aluno: gráfico do braço direito (30 → 29)', /30[\s\S]*29/.test(v.texto) && !/não está informada/.test(v.texto));
  await pg.screenshot({path: SHOTS + '/329-medidas.png', fullPage: true});
  await pg.evaluate(() => assTabChange('composicao')); v = await ler(pg);
  conferir('aluno: % Composição com gordura e massa magra, sem texto de PDF', /Gordura corporal/.test(v.texto) && /Massa magra/.test(v.texto) && !/PDF/.test(v.texto), v.texto.slice(0, 400));
  await pg.screenshot({path: SHOTS + '/329-composicao.png', fullPage: true});
  const abaFotos = await pg.evaluate(() => { const b = document.querySelector('[data-asstab="fotos"]'); return getComputedStyle(b).display; });
  conferir('aluno: aba Fotos some (fotos vão pelo WhatsApp)', abaFotos === 'none');
  await pg.evaluate(() => assTabChange('fotos')); v = await ler(pg);
  conferir('aluno: se cair na aba Fotos, volta ao Resumo', await pg.evaluate(() => assTab) === 'resumo' && /Comparativo geral/.test(v.texto));
  // Nova avaliação chega com a tela aberta: atualiza sozinha.
  await pg.evaluate(ar => { assTabChange('resumo'); window.__AP_STUDENT_CONTEXT.area = {...ar, assessments: [...ar.assessments, {date: '2026-12-01', weight: 65, fat: null, lean: null, circumference: {waist: 72}}]}; APstudentUI.repaint(); }, area);
  v = await ler(pg);
  conferir('aluno: avaliação nova aparece sozinha com a tela aberta', v.datas.at(-1) === '01/12/2026', JSON.stringify(v.datas));
  // Dado adulterado não entra.
  await pg.evaluate(ar => { window.__AP_STUDENT_CONTEXT.area = {...ar, assessments: [{date: '2026-12-01', weight: '<img src=x onerror=alert(1)>', fat: null, lean: null, circumference: {}}]}; APstudentUI.repaint(); }, area);
  v = await ler(pg);
  conferir('aluno: sem avaliação do professor, a aba Fotos volta', await pg.evaluate(() => getComputedStyle(document.querySelector('[data-asstab="fotos"]')).display) !== 'none');
  conferir('aluno: dado inválido é ignorado (volta ao vazio)', v.datas.length === 0 && /Nenhuma avaliação ainda/.test(v.texto) && /aparece aqui sozinha/.test(v.texto), v.texto.slice(0, 300));
  await pg.screenshot({path: SHOTS + '/329-vazio.png', fullPage: true});
  await c.close();
  ({pg, c} = await abrir('/328.html', area)); v = await ler(pg);
  conferir('1.12.328 (antes): reproduz o print — pede PDF, nenhuma medida', /Sem integração/.test(v.texto) && /Nenhuma medida/.test(v.texto) && v.datas.length === 0);
  await pg.screenshot({path: SHOTS + '/328-antes.png', fullPage: true}); await c.close();
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

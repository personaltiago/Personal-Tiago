'use strict';
// 1.12.421: tirar as fotos antigas de academia não muda nenhuma tela. Cada tela do aluno é fotografada na 1.12.420 (controle) e na 1.12.421 e
// comparada ponto por ponto (tolera 2 níveis de cor em 255, o arredondamento das camadas translúcidas). Uma diferença é esperada, e só ela: depois de trocar o
// tema, o aluno sem foto via um rosto de banco no retrato da tela inicial; agora vê as iniciais. Aluno fictício, sem rede: a capa do vídeo é respondida por uma imagem fixa. Site montado como na publicação.
// Uso: node equipe/testes/navegador/sem-fotos-antigas-421/sem-fotos-antigas-chrome.cjs [pacote.agenda.json]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(root, 'site-aluno/montar.cjs')), L = require(path.join(root, 'equipe/canonico/lib.cjs')), args = process.argv.slice(2);
const pacote = n => path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json')));
const VELHO = pacote(420), NOVO = path.resolve(args.find(a => a.endsWith('.agenda.json')) || pacote(421));
const site = p => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(p, d); return d; };
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 700))); };
const CAPA = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#2a7"/><circle cx="240" cy="180" r="90" fill="#fc3"/></svg>');
const treino = (id, name, weekday, video) => ({id, name, weekday, exercises: ['Agachamento', 'Remada', 'Supino'].map((n, i) => ({id: id + i, name: n, muscles: 'Geral', video: video && i !== 1 ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' : '', rows: [{reps: '10', load: 20, rest: 60}]}))});
const ficha = video => [{id: 'f1', name: 'Ficha fictícia', organization: 'sequence', days: ['A', 'B', 'C', 'D', 'E'].map((l, i) => treino('d' + l, 'Treino ' + l, i + 1, video))}];
const FICHAS = {'com vídeo': ficha(true), 'sem vídeo': ficha(false), 'sem ficha': []};
const LARGURA = 390, ALTURA = 844;

async function pagina(br, dir) {
  const ctx = await br.newContext({viewport: {width: LARGURA, height: ALTURA}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', reducedMotion: 'reduce'}), page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 200))); await page.clock.setFixedTime(new Date('2026-12-30T14:00:00Z'));
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'i.ytimg.com') return r.fulfill({body: CAPA, contentType: 'image/svg+xml'}); if (u.hostname !== 'localhost') return r.abort(); const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : r.fulfill({status: 404, body: ''}); });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForFunction(() => window.APstudentUI && window.APStudentFinish, null, {timeout: 60000});
  return {ctx, page, erros};
}
async function percorre(br, dir, genero, plans, claro) {
  const {ctx, page, erros} = await pagina(br, dir), telas = {};
  const foto = async nome => { await page.addStyleTag({content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'}); await page.waitForTimeout(150); telas[nome] = await page.screenshot(); };
  await page.waitForTimeout(800); await foto('entrada');
  await page.evaluate(({plans, genero}) => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício', gender: genero}, plans}};
    window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'uid-ficticio'})}; APstudentStorage.setItem('agenda_demo_genero', genero); APstudentUI.activate(); renderHome();
  }, {plans, genero});
  if (claro) await page.evaluate(() => document.querySelector('[data-mode="claro"]').click());
  await foto('inicio');
  for (const a of ['Meus treinos', 'Minha evolução', 'Minha agenda', 'Pagamentos', 'Perfil']) { await page.evaluate(a => homeAction(a), a); await foto(a); }
  if (plans.length) for (const i of [0, 2]) {
    await page.evaluate(i => openExerciseHub(workoutsForProfile()[i].id), i); await foto('treino ' + i);
    for (const n of [0, 1]) { await page.evaluate(n => openExerciseDetail(n), n); await foto('treino ' + i + ', exercício ' + n); }
    await page.evaluate(() => { beginExerciseWorkout(); const d = exStore(), s = d.active[exActiveId]; s.done = {0: [true], 1: [true], 2: [true]}; exSave(d); finishExerciseWorkout(); }); await foto('finalizar ' + i);
    await page.selectOption('#exFinishIntensity', 'Muito Leve'); await page.tap('#exFinishConfirm'); await page.waitForTimeout(150);
    await page.evaluate(() => homeAction('Minha evolução')); await foto('evolução depois do treino ' + i);
  }
  // Nenhuma imagem quebrada em nenhuma parte do documento.
  const quebradas = await page.evaluate(() => [...document.images].filter(i => i.getAttribute('src') && i.complete && !i.naturalWidth).map(i => i.className + ' ' + i.src.slice(0, 60)));
  await ctx.close(); return {telas, erros, quebradas};
}

(async () => {
  const velho = site(VELHO), novo = site(NOVO), novoClaro = site(NOVO), br = await chromium.launch({args: ['--no-sandbox']}), tam = d => fs.statSync(path.join(d, 'index.html')).size, indice = d => L.lerJson(path.join(d, 'versao.json')).indice;
  // As cores do tema claro também mudam na 1.12.421 (tema-claro-421). Nos casos do claro, só o bloco delas sai da cópia, para medir a retirada das fotos sozinha.
  { const f = path.join(novoClaro, 'index.html'), h = fs.readFileSync(f, 'utf8'), sem = h.replace(/<style id="ap-tema-claro-legivel-css">[\s\S]*?<\/style>/, ''); ver('o bloco do tema claro foi separado para este teste', sem.length < h.length); fs.writeFileSync(f, sem); }
  ver('a página do aluno fica pelo menos 500 KB menor', tam(velho) - tam(novo) > 500000, tam(velho) - tam(novo)); ver('o site avisa os alunos da versão nova', indice(velho) !== indice(novo));
  // Caixa da diferença entre duas telas, ou null. Os pontos são lidos num canvas do próprio navegador.
  const mesa = await br.newPage(), compara = (a, b) => mesa.evaluate(async ([a, b]) => { const le = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
    const x = await le(a), y = await le(b); let c = null; for (let k = 0; k < x.data.length; k++) if (Math.abs(x.data[k] - y.data[k]) > 2) { const p = k >> 2, u = p % x.width, v = p / x.width | 0; c = c ? [Math.min(c[0], u), Math.min(c[1], v), Math.max(c[2], u), Math.max(c[3], v)] : [u, v, u, v]; } return c; }, [a.toString('base64'), b.toString('base64')]);
  const casos = []; for (const g of ['Feminino', 'Masculino']) for (const f of Object.keys(FICHAS)) for (const claro of [false, true]) casos.push([g, f, claro]);
  await Promise.all([0, 1, 2].map(async k => { for (let i = k; i < casos.length; i += 3) {
    const [g, f, claro] = casos[i], nome = g + ', ' + f + ', ' + (claro ? 'claro' : 'escuro'), a = await percorre(br, velho, g, FICHAS[f], claro), b = await percorre(br, claro ? novoClaro : novo, g, FICHAS[f], claro);
    const nomes = Object.keys(a.telas), diferentes = []; let retrato = false;
    for (const n of nomes) { if (a.telas[n].equals(b.telas[n])) continue; const c = await compara(a.telas[n], b.telas[n]); if (!c) continue; if (claro && n === 'inicio' && c[0] >= 316 && c[1] >= 24 && c[2] <= 368 && c[3] <= 76) retrato = true; else diferentes.push(n + ' ' + c); }
    if (claro) ver(nome + ': trocar o tema não põe mais um rosto de banco no retrato', retrato);
    if (process.env.TELAS) for (const n of nomes.filter(n => !a.telas[n].equals(b.telas[n]))) { fs.writeFileSync(path.join(process.env.TELAS, nome + '-' + n + '-antes.png'), a.telas[n]); fs.writeFileSync(path.join(process.env.TELAS, nome + '-' + n + '-depois.png'), b.telas[n]); }
    ver(nome + ': ' + nomes.length + ' telas iguais, ponto por ponto', nomes.length === Object.keys(b.telas).length && !diferentes.length, diferentes); ver(nome + ': as telas são diferentes entre si (o teste andou pelo app)', new Set(nomes.map(n => a.telas[n].toString('base64'))).size >= 6);
    ver(nome + ': sem erro de JavaScript e sem imagem quebrada', !b.erros.length && !b.quebradas.length, {erros: b.erros, quebradas: b.quebradas});
  } }));
  // Controle: a comparação enxerga uma foto que falta. Sem o fundo da entrada, que está em uso, a tela tem de sair diferente.
  { const f = path.join(novo, 'index.html'), h = fs.readFileSync(f, 'utf8'), furado = h.replace(/(\.hero\{[^}]*)url\("data:image\/jpeg;base64,[^"]*"\)/, '$1none'); ver('controle: o fundo da entrada foi tirado de propósito', furado.length < h.length - 100000);
    const x = await pagina(br, velho); await x.page.waitForTimeout(800); const antes = await x.page.screenshot(); await x.ctx.close(); fs.writeFileSync(f, furado); const y = await pagina(br, novo); await y.page.waitForTimeout(800); const depois = await y.page.screenshot(); await y.ctx.close(); ver('controle: a comparação acusa a falta', !!(await compara(antes, depois))); }
  await br.close(); for (const d of [velho, novo, novoClaro]) fs.rmSync(d, {recursive: true});
  console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

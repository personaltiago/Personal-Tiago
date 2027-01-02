'use strict';
// 1.12.428: aba Músculos do exercício com o corpo e o músculo em destaque. Página real do site do aluno, dados fictícios, sem rede; a 1.12.427 é o controle.
// Uso: node equipe/testes/navegador/musculos-corpo-428/musculos-corpo-chrome.cjs [pacote.agenda.json]   (TELAS=<pasta> salva as fotos; MOTOR=webkit usa o motor do Safari, se instalado)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), pw = require('playwright'), root = path.resolve(__dirname, '../../../..');
const {montar} = require(path.join(root, 'site-aluno/montar.cjs')), pacote = n => path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json')));
const novo = path.resolve(process.argv.find(a => a.endsWith('.agenda.json')) || pacote(428)), TELAS = process.env.TELAS; if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const site = p => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(p, d); return d; };
const ABDOMEN_DE_COSTAS = +(Number(JSON.parse(fs.readFileSync(novo, 'utf8')).version.split('.')[2]) >= 436);
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d)?.slice(0, 600))); };
const ex = (id, name, muscles, mais = {}) => ({id, name, muscles, rows: [{reps: '12', load: 20, rest: 45}, {reps: '12', load: 20, rest: 45}], ...mais});
// os músculos do catálogo do professor (22 nomes) e o que cada um precisa acender: [frente, costas]
const CATALOGO = { // a partir da 1.12.436 o oblíquo também é desenhado de costas (ver ABDOMEN_DE_COSTAS)
  'Quadríceps': [1, 0], 'Ombros': [1, 1], 'Dorsal': [0, 1], 'Abdômen': [1, 0], 'Bíceps': [1, 0], 'Tríceps': [0, 1], 'Peito': [1, 0], 'Posterior de coxa': [0, 1], 'Glúteos': [0, 1], 'Panturrilhas': [1, 1], 'Coluna torácica': [0, 1],
  'Antebraço': [1, 1], 'Quadril': [1, 1], 'Adutores': [1, 0], 'Trapézio': [1, 1], 'Lombar': [0, 1], 'Cervical': [0, 1], 'Flexores do quadril': [1, 0], 'Corpo inteiro': [1, 1], 'Coluna': [0, 1], 'Tornozelo': [1, 1], 'Inferiores': [1, 1]};
const FICHA = [{id: 'f1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: [
  ex('e0', 'Supino Inclinado Articulado', 'Peito'), ex('e1', 'Exercício sem músculo', ''), ex('e2', 'Exercício com nome livre', 'Músculo <b>inventado</b>'),
  ex('e3', 'Rosca direta', 'Bíceps', {pair: 'p1', technique: 'Bi-set'}), ex('e4', 'Tríceps corda', 'Tríceps', {pair: 'p1', technique: 'Bi-set'}), ex('e5', 'Rosca inversa', 'Antebraço, Bíceps')]}]}];
const CASOS = {'em pé, claro, amarelo, homem': {tam: [390, 844], modo: 'claro', cor: '#fad75c', sexo: 'Masculino'}, 'em pé, escuro, roxo, mulher': {tam: [390, 844], modo: 'escuro', cor: '#9634cf', sexo: 'Feminino'},
  'pequeno, claro, ciano, mulher': {tam: [320, 568], modo: 'claro', cor: '#06d0d2', sexo: 'Feminino'}, 'deitado, escuro, azul, homem': {tam: [740, 360], modo: 'escuro', cor: '#138cff', sexo: 'Masculino'}};
async function rodar(br, dir, nome, c) {
  const ctx = await br.newContext({viewport: {width: c.tam[0], height: c.tam[1]}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', deviceScaleFactor: TELAS ? 2 : 1}), page = await ctx.newPage(), r = {erros: [], abas: {}};
  page.on('pageerror', e => r.erros.push(e.message.slice(0, 200))); page.on('console', m => m.type() === 'error' && /ap-musculos/.test(m.text()) && r.erros.push(m.text()));
  await page.route('**/*', x => { const u = new URL(x.request().url()); if (u.hostname !== 'localhost') return x.abort(); const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? x.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : x.fulfill({status: 404, body: ''}); });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForFunction(() => window.APstudentUI && window.APStudentFinish, null, {timeout: 60000});
  await page.evaluate(({plans, c}) => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício'}, plans}}; window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'uid-ficticio'}), isTeacher: () => false};
    APstudentStorage.setItem('agenda_demo_genero', c.sexo); savePref('mode', c.modo); savePref('color', c.cor); APstudentUI.activate(); dispatchEvent(new Event('ap-student-ready')); openExerciseHub(workoutsForProfile()[0].id); beginExerciseWorkout();
  }, {plans: FICHA, c}); await page.waitForTimeout(500);
  const aba = async t => { await page.locator('#exerciseScreen [data-extab=' + t + ']').tap(); await page.waitForTimeout(120); };
  const ler = () => page.evaluate(() => { const a = document.getElementById('exTabContent'), f = [...a.querySelectorAll('figure')]; return {titulo: document.getElementById('exExerciseTitle').textContent.trim(), texto: a.innerText.replace(/\s+/g, ' ').trim(), n: f.length, acende: f.map(x => [...new Set([...x.querySelectorAll('clipPath path')].map(p => p.dataset.muscle))]), html: a.querySelector('b') ? 'marca' : '',
    cabe: f.every(x => { const b = x.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.width > 90; }), lateral: document.documentElement.scrollWidth - innerWidth, letra: Math.min(...[...a.querySelectorAll('h3,p,figcaption,small')].map(e => parseFloat(getComputedStyle(e).fontSize)))}; });
  // ponto da tela dentro do peito (homem) e fora, na foto: prova que a cor aparece mesmo, e não só no código
  const cor = async () => { const cx = await page.locator('#exTabContent figure svg').first(); if (!await cx.count()) return null; const png = (await cx.screenshot()).toString('base64'); return page.evaluate(async b => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const g = new OffscreenCanvas(i.width, i.height).getContext('2d'); g.drawImage(i, 0, 0); const p = (x, y) => { const d = g.getImageData((x - 50) / 262 * i.width, (y - 12) / 520 * i.height, 1, 1).data; return [d[0], d[1], d[2]]; }; return {peito: p(160, 128), coxa: p(140, 290)}; }, png); };
  for (let i = 0; i < 6; i++) { await page.evaluate(i => openExerciseDetail(i), i); await page.waitForTimeout(150); await aba('muscles'); r.abas[i] = await ler(); if (i === 0) { r.cor = await cor(); } if (TELAS && [0, 1, 3].includes(i)) { await page.evaluate(() => document.querySelector('#exExerciseTitle').scrollIntoView()); await page.screenshot({path: path.join(TELAS, nome + ' ' + i + '.png')}); } }
  // salvar carga e marcar série com a aba aberta: o desenho é o mesmo elemento (não pisca) e o registro é gravado
  await page.evaluate(() => openExerciseDetail(0)); await aba('muscles');
  r.marca = await page.evaluate(() => { const antes = document.querySelector('#exTabContent .ex-info-body'); saveExerciseLoad(0, 0, '42'); renderExerciseDetail(false); return {mesmo: antes === document.querySelector('#exTabContent .ex-info-body'), carga: exLoads(exGetSession(), exActiveId, 0, 2)[0]}; });
  await aba('video'); r.video = await page.evaluate(() => !!document.querySelector('#exTabContent .ex-media') && !document.querySelector('.ap-corpo')); await aba('description'); r.desc = await page.evaluate(() => /Como executar/.test(document.getElementById('exTabContent').innerText) && !document.querySelector('.ap-corpo')); await aba('muscles'); r.volta = (await ler()).n;
  r.catalogo = await page.evaluate(nomes => window.APMusculosCorpo && Object.fromEntries(['Masculino', 'Feminino'].map(s => { APstudentStorage.setItem('agenda_demo_genero', s); return [s, Object.fromEntries(nomes.map(n => { const t = document.createElement('div'); t.innerHTML = APMusculosCorpo.montar([{name: 'x', muscles: n}]); return [n, [...t.querySelectorAll('figure')].map(f => +!!f.querySelector('clipPath path'))]; }))]; })), Object.keys(CATALOGO));
  await ctx.close(); return r;
}
(async () => {
  const motor = process.env.MOTOR || 'chromium', br = await pw[motor].launch(), [dv, dn] = [site(pacote(427)), site(novo)], [velho, ...todos] = await Promise.all([rodar(br, dv, 'controle', Object.values(CASOS)[0]), ...Object.entries(CASOS).map(([n, c]) => rodar(br, dn, n, c))]);
  ver('controle: a 1.12.427 mostra a frase vazia e nenhum desenho', /Siga os músculos/.test(velho.abas[0].texto) && velho.abas[0].n === 0, velho.abas[0]);
  Object.entries(CASOS).forEach(([n, c], k) => { const r = todos[k], a = r.abas;
    ver(n + ': sem erro de página', !r.erros.length, r.erros);
    ver(n + ': supino mostra Peito, frente e costas, só o peito aceso', /Peito/.test(a[0].texto) && a[0].n === 2 && a[0].acende[0].join() === 'chest' && !a[0].acende[1].length, a[0]);
    ver(n + ': a frase antiga saiu', Object.values(a).every(x => !/Siga os músculos/.test(x.texto)));
    ver(n + ': cabe na tela, sem rolagem lateral', a[0].cabe && a[0].lateral <= 0 && a[0].letra >= 11, a[0]);
    const {peito: p, coxa: q} = r.cor, vivo = x => Math.max(...x) - Math.min(...x); ver(n + ': na foto, o peito tem cor e a coxa não', vivo(p) > 70 && vivo(q) < 40, r.cor);
    ver(n + ': sem músculo cadastrado diz "Não informado", sem desenho', /Não informado/.test(a[1].texto) && a[1].n === 0, a[1]);
    ver(n + ': nome livre aparece como texto, sem desenho e sem virar código', /<b>inventado<\/b>/.test(a[2].texto) && !a[2].html && a[2].n === 0, a[2]);
    for (const i of [3, 4]) ver(n + ': bi-set (' + (i - 2) + 'º) mostra os dois exercícios, na ordem do título', (i === 3 ? /Rosca direta \+ Tríceps corda$/ : /Tríceps corda \+ Rosca direta$/).test(a[i].titulo) && (i === 3 ? /Rosca direta Bíceps Tríceps corda Tríceps/ : /Tríceps corda Tríceps Rosca direta Bíceps/).test(a[i].texto) && a[i].acende[0].includes('biceps') && a[i].acende[1].includes('triceps'), a[i]);
    ver(n + ': dois músculos no mesmo exercício', a[5].acende[0].includes('forearms') && a[5].acende[0].includes('biceps'), a[5]);
    ver(n + ': salvar carga não refaz o desenho e grava', r.marca.mesmo && Number(r.marca.carga) === 42, r.marca);
    ver(n + ': Vídeo e Descrição iguais, e voltar redesenha', r.video && r.desc && r.volta === 2, [r.video, r.desc, r.volta]);
  });
  for (const s of ['Masculino', 'Feminino']) for (const [n, quer] of Object.entries(CATALOGO)) { const v = todos[0].catalogo[s][n], certo = n === 'Abdômen' ? [1, ABDOMEN_DE_COSTAS] : quer; ver('catálogo, ' + s + ': ' + n, v.join() === certo.join(), v); }
  await br.close(); console.log(`${total - falhas}/${total} (${motor})`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

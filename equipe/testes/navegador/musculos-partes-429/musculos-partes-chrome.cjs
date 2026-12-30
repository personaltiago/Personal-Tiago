'use strict';
// 1.12.429: a parte mais exigida do músculo na aba Músculos (peito, ombro, tríceps). Página real do site do aluno, dados fictícios, sem rede; a 1.12.428 é o controle.
// Mede a cor na foto do desenho: a parte forte precisa estar mais acesa que o resto do mesmo músculo. Também passa os 681 exercícios do catálogo pela regra.
// Uso: node equipe/testes/navegador/musculos-partes-429/musculos-partes-chrome.cjs [pacote.agenda.json]   (TELAS=<pasta> salva as fotos)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright'), root = path.resolve(__dirname, '../../../..');
const {montar} = require(path.join(root, 'site-aluno/montar.cjs')), pacote = n => path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json')));
const novo = path.resolve(process.argv.find(a => a.endsWith('.agenda.json')) || pacote(429)), TELAS = process.env.TELAS; if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const site = p => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(p, d); return d; };
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d)?.slice(0, 500))); };
const ex = (id, name, muscles, mais = {}) => ({id, name, muscles, rows: [{reps: '12', load: 20, rest: 45}], ...mais}), bi = p => ({pair: p, technique: 'Bi-set'});
// pontos no lado esquerdo do desenho, [vista, x, y]: um na parte forte e um no resto do mesmo músculo
const CASOS = [
  ['Supino Inclinado Articulado', 'Peito', 'mais a parte de cima', {Masculino: [['front', 152, 115], ['front', 152, 148]], Feminino: [['front', 160, 128], ['front', 160, 160]]}],
  ['Supino Declinado com Halteres', 'Peito', 'mais a parte de baixo', {Masculino: [['front', 152, 148], ['front', 152, 115]], Feminino: [['front', 160, 160], ['front', 160, 128]]}],
  ['Elevação Frontal com Halteres', 'Ombros', 'mais a parte da frente', {Masculino: [['front', 125, 118], ['front', 105, 130]], Feminino: [['front', 140, 131], ['front', 125, 142]]}],
  ['Elevação Lateral com Halteres', 'Ombros', 'mais a parte do lado', {Masculino: [['front', 105, 130], ['front', 125, 118]], Feminino: [['front', 125, 142], ['front', 140, 131]]}],
  ['Face Pull', 'Ombros', 'mais a parte de trás', {Masculino: [['back', 121, 118], ['back', 101, 131]], Feminino: [['back', 136, 130], ['back', 120, 140]]}],
  ['Tríceps Francês com Halteres', 'Tríceps', 'mais a cabeça longa', {Masculino: [['back', 114, 160], ['back', 98, 158]], Feminino: [['back', 128, 162], ['back', 117, 165]]}],
  ['Tríceps na Polia com Corda', 'Tríceps', 'mais a cabeça lateral', {Masculino: [['back', 98, 158], ['back', 114, 160]], Feminino: [['back', 117, 165], ['back', 128, 162]]}],
  ['Supino Reto com Halteres', 'Peito', '', {Masculino: [['front', 152, 115], ['front', 152, 148]], Feminino: [['front', 160, 128], ['front', 160, 160]]}]];
const FICHA = [{id: 'f1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: [...CASOS.map(([n, m], i) => ex('e' + i, n, m)),
  ex('b1', 'Supino Reto', 'Peito', bi('p1')), ex('b2', 'Crucifixo Inclinado com Halteres', 'Peito', bi('p1')), ex('b3', 'Supino Inclinado Smith', 'Peito', bi('p2')), ex('b4', 'Tríceps na Polia Barra W', 'Tríceps', bi('p2'))]}]}];
async function rodar(br, dir, nome, sexo, cor, tam) {
  const ctx = await br.newContext({viewport: {width: tam[0], height: tam[1]}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', deviceScaleFactor: 2}), page = await ctx.newPage(), r = {erros: [], ex: []};
  page.on('pageerror', e => r.erros.push(e.message.slice(0, 200))); page.on('console', m => m.type() === 'error' && /ap-musculos/.test(m.text()) && r.erros.push(m.text()));
  await page.route('**/*', x => { const u = new URL(x.request().url()); if (u.hostname !== 'localhost') return x.abort(); const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? x.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : x.fulfill({status: 404, body: ''}); });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForFunction(() => window.APstudentUI && window.APStudentFinish, null, {timeout: 60000});
  await page.evaluate(({plans, sexo, cor}) => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício'}, plans}}; window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'uid-ficticio'}), isTeacher: () => false};
    APstudentStorage.setItem('agenda_demo_genero', sexo); savePref('mode', 'claro'); savePref('color', cor); APstudentUI.activate(); dispatchEvent(new Event('ap-student-ready')); openExerciseHub(workoutsForProfile()[0].id); beginExerciseWorkout();
  }, {plans: FICHA, sexo, cor}); await page.waitForTimeout(400);
  for (let i = 0; i < CASOS.length + 4; i++) {
    await page.evaluate(i => openExerciseDetail(i), i); await page.locator('#exerciseScreen [data-extab=muscles]').tap(); await page.waitForTimeout(150);
    const o = await page.evaluate(() => { const a = document.getElementById('exTabContent'); return {texto: a.innerText.replace(/\s+/g, ' ').trim(), partes: [...a.querySelectorAll('mask')].map(m => m.id), repetidos: (x => x.length - new Set(x).size)([...a.querySelectorAll('[id]')].map(e => e.id)), lateral: document.documentElement.scrollWidth - innerWidth}; });
    const pontos = CASOS[i]?.[3][sexo]; if (pontos) { const fotos = {}; for (const v of ['front', 'back']) fotos[v] = (await page.locator('#exTabContent figure svg').nth(+(v === 'back')).screenshot()).toString('base64');
      // viveza da cor em cada ponto e no espelho dele, do lado direito do corpo
      o.vivo = await page.evaluate(async ({fotos, pontos, eixo}) => { const g = {}; for (const v in fotos) { const i = new Image(); i.src = 'data:image/png;base64,' + fotos[v]; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); g[v] = [c, i.width / 262, i.height / 520]; }
        return pontos.map(([v, x, y]) => [x, 2 * eixo - x].map(x => { const [c, kx, ky] = g[v], d = c.getImageData((x - 50) * kx - 1, (y - 12) * ky - 1, 3, 3).data; let r = [0, 0, 0]; for (let k = 0; k < 36; k += 4) r = r.map((n, j) => n + d[k + j] / 9); return Math.round(Math.max(...r) - Math.min(...r)); })); }, {fotos, pontos, eixo: sexo === 'Masculino' ? 180.7 : 181.5}); }
    if (TELAS && [0, 3, 6, 10].includes(i)) { await page.evaluate(() => document.querySelector('#exExerciseTitle').scrollIntoView()); await page.screenshot({path: path.join(TELAS, nome + ' ' + i + '.png')}); }
    r.ex.push(o);
  }
  r.catalogo = await page.evaluate(l => window.APMusculosCorpo?.parte && l.map(([n, m]) => APMusculosCorpo.regioes(m).map(g => APMusculosCorpo.parte(n, g)).join('')), LISTA); await ctx.close(); return r;
}
const LISTA = [...JSON.parse(fs.readFileSync(novo, 'utf8')).files['professor.html'].matchAll(/"name":"([^"]+)","muscle":"([^"]*)","muscles":\[[^\]]*\],"category":"([^"]+)"/g)].map(m => m.slice(1));
(async () => {
  const br = await chromium.launch(), dn = site(novo), T = {'homem, amarelo': ['Masculino', '#fad75c', [390, 844]], 'mulher, roxo, tela pequena': ['Feminino', '#9634cf', [320, 568]], 'mulher, ciano': ['Feminino', '#06d0d2', [412, 915]]};
  const [velho, ...todos] = await Promise.all([rodar(br, site(pacote(428)), 'controle', ...Object.values(T)[0]), ...Object.entries(T).map(([n, a]) => rodar(br, dn, n, ...a))]);
  ver('controle: a 1.12.428 acende o peito inteiro no inclinado e não diz a parte', !/mais a/.test(velho.ex[0].texto) && velho.ex[0].vivo[0][0] / velho.ex[0].vivo[1][0] < 1.3, velho.ex[0]);
  Object.keys(T).forEach((n, k) => { const r = todos[k]; ver(n + ': sem erro de página', !r.erros.length, r.erros); ver(n + ': sem rolagem lateral e sem identificador repetido', r.ex.every(e => e.lateral <= 0 && !e.repetidos), r.ex.map(e => [e.lateral, e.repetidos]));
    CASOS.forEach(([nome,, texto], i) => { const e = r.ex[i], [forte, fraco] = e.vivo;
      if (!texto) return ver(`${n}: ${nome}: músculo inteiro, sem dizer parte`, !/mais a/.test(e.texto) && !e.partes.length && forte.every((f, j) => f / fraco[j] < 1.3 && fraco[j] > 60), e);
      ver(`${n}: ${nome}: "${texto}"`, e.texto.includes(texto), e.texto); ver(`${n}: ${nome}: a parte acende mais que o resto, dos dois lados`, forte.every((f, j) => f > 60 && f > fraco[j] * 1.8) && fraco.every(f => f > 8), e.vivo); });
    const [a, b, c, d] = r.ex.slice(CASOS.length); for (const e of [a, b]) ver(n + ': bi-set com um exercício de peito inteiro acende o peito inteiro', !e.partes.length && /mais a parte de cima/.test(e.texto), e);
    for (const e of [c, d]) ver(n + ': bi-set de peito e tríceps mostra as duas partes', e.partes.some(p => /peitoCima/.test(p)) && e.partes.some(p => /tricepsLateral/.test(p)), e); });
  const conta = {}; LISTA.forEach((e, i) => { const p = todos[0].catalogo[i]; if (p) conta[p] = (conta[p] || 0) + 1; });
  ver('catálogo: 681 exercícios', LISTA.length === 681, LISTA.length); ver('catálogo: quantos em cada parte', JSON.stringify(conta, Object.keys(conta).sort()) === JSON.stringify({ombroFrente: 37, ombroLado: 14, ombroTras: 9, peitoBaixo: 5, peitoCima: 13, tricepsLateral: 6, tricepsLonga: 16}), conta);
  ver('catálogo: alongamento e mobilidade nunca ganham parte', LISTA.every((e, i) => !/Alongamento|Mobilidade/.test(e[2]) || !todos[0].catalogo[i])); ver('catálogo: só peito, ombro e tríceps ganham parte', LISTA.every((e, i) => !todos[0].catalogo[i] || ['Peito', 'Ombros', 'Tríceps'].includes(e[1])));
  await br.close(); console.log(`${total - falhas}/${total}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

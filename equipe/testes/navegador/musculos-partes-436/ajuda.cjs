'use strict';
// Ajudantes dos testes da 1.12.436 (partes dos músculos no cadastro). Páginas reais do pacote, dados FICTÍCIOS, sem rede.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright');
const raiz = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(raiz, 'site-aluno/montar.cjs')), gerador = require(path.join(raiz, 'tools/gerar-436.cjs'));
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', O = 'https://t.local/', DB = 'agendaPersonalTL_v1', TELEFONE = {isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'};
// o pacote testado: o da linha de comando; senão, o que o gerador monta agora. O controle é a referência 1.12.435.
const arg = process.argv.slice(2).find(a => a.endsWith('.agenda.json')), novo = arg ? JSON.parse(fs.readFileSync(arg, 'utf8')) : gerador.pacote, hoje = gerador.base;
const TELAS = process.env.TELAS; if (TELAS) fs.mkdirSync(TELAS, {recursive: true});

const ex = (id, name, muscle, extra = {}) => ({id, name, muscle, category: 'Musculação', sets: '3', reps: '10–12', load: '20 kg', rest: '60 s', video: '', notes: '', observations: '', ...extra});
const aluno = (i, nome, genero) => ({id: 'f' + i, name: nome, phone: '(69) 90000-000' + i, studentType: 'online', gender: genero, firebaseUid: 'alunoFicticio000' + (i + 1)});
const ficha = (id, studentId, dia, exercises) => ({id, studentId, name: 'Treino Exemplo', organization: 'sequence', startDate: '2026-12-01', days: [{id: dia, name: 'Treino A', exercises}]});
const agenda = () => ({students: [aluno(0, 'Maria Exemplo da Silva', 'Feminino'), aluno(1, 'João Exemplo Souza', 'Masculino')], lessons: [], payments: [], workoutExecutions: [], exerciseCatalog: [], exerciseCatalogOverrides: {},
  workoutPlans: [ficha('p0', 'f0', 'd0', [ex('x1', 'Supino reto com barra', 'Peito'), ex('x2', 'Exercício inventado do professor', 'Peito')]), ficha('p1', 'f1', 'd1', [ex('y1', 'Supino reto com barra', 'Peito')])]});

async function professor(pacote, {dados = agenda(), tam = [393, 851], dpr = 1} = {}) {
  const b = await chromium.launch(), c = await b.newContext({viewport: {width: tam[0], height: tam[1]}, deviceScaleFactor: dpr, ...TELEFONE}), erros = []; c.setDefaultTimeout(15000);
  await c.addInitScript(T => { window.APaccounts = {isTeacher: () => true, teacherUid: () => T, getPublicationToken: () => Promise.resolve('x'), retry() {}, logout() {}, registrationSdk: () => null}; }, T);
  await c.route('**/*', r => { const u = r.request().url(); if (u === O + '?vazio') return r.fulfill({contentType: 'text/html', body: '<title>v</title>'}); if (u === O) return r.fulfill({contentType: 'text/html', body: pacote.files['professor.html']}); return r.abort(); });
  const v = await c.newPage(); await v.goto(O + '?vazio'); await v.evaluate(([DB, A]) => localStorage.setItem(DB, JSON.stringify(A)), [DB, dados]); await v.close();
  const p = await c.newPage(); p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => { erros.push('janela do sistema: ' + d.message()); d.accept(); }); p.on('console', m => m.type() === 'error' && /musculos/.test(m.text()) && erros.push(m.text()));
  const pronta = () => p.waitForFunction(() => typeof openWorkoutCatalog === 'function' && typeof APStudentModel === 'object' && document.readyState === 'complete', null, {timeout: 60000}).then(() => p.waitForTimeout(700));
  await p.goto(O); await pronta();
  const area = s => p.evaluate(s => { const h = {pixKey: '', video: workoutExerciseVideoUrl, visible: workoutPlanVisible, groups: window.workoutBisetGroups, shared: window.workoutBisetExercisePrescription, prescription: window.workoutTechniqueRoundPrescription}; return JSON.parse(JSON.stringify(APStudentModel.makeArea(state, state.students.find(x => x.id === s), h))); }, s);
  // o ponto mais longe das bordas de um alvo (uma parte, ou o músculo que não tem partes), do lado esquerdo da figura
  const miolo = (g, vista, parte) => p.evaluate(([g, v, parte]) => {
    document.querySelector(`#apMusculosCampo [data-vista=${v === 'costas' ? 'back' : 'front'}]`).click(); const svg = document.querySelectorAll('#apMusculosCampo figure svg')[v === 'costas' ? 1 : 0]; svg.scrollIntoView({block: 'center'});
    const b = svg.getBoundingClientRect(), dono = (x, y) => { const q = document.elementFromPoint(x, y)?.closest?.('.ap-musc-alvo [data-parte]'); return !!q && q.dataset.muscle === g && (parte === undefined || q.dataset.parte === parte); }; let m = null;
    for (let y = b.top; y < b.bottom; y += 2) for (let x = b.left; x < b.left + b.width / 2; x += 2) if (dono(x, y)) { let d = 0; while (d < 15 && [0, 1, 2, 3, 4, 5, 6, 7].every(i => dono(x + (d + 1) * Math.cos(i * Math.PI / 4), y + (d + 1) * Math.sin(i * Math.PI / 4)))) d++; if (!m || d > m[2]) m = [x, y, d, document.elementFromPoint(x, y).closest('[data-parte]').dataset.parte]; }
    return m; }, [g, vista, parte]);
  const toque = async (g, vista, parte) => { const q = await miolo(g, vista, parte); if (!q) throw Error('sem ponto para ' + g + ' ' + (parte || '') + ' ' + vista); await p.touchscreen.tap(q[0], q[1]); await p.waitForTimeout(60); return q; };
  const marcado = g => p.evaluate(g => { const m = APMusculos.ler(APMusculosCadastro.marca()) || APMusculos.automatico(document.getElementById('workoutExerciseMuscle').value, ''); return [...m.fortes, ...m.fracos].some(([x]) => x === g || x === '*'); }, g);
  return {b, p, erros, area, pronta,
    miolo, toque, // um toque só, na parte pedida
    // marca o músculo inteiro (um toque e "Inteiro") ou, se ele já está aceso, tira
    tocar: async (g, vista = 'frente') => {
      const tinha = await marcado(g), q = await toque(g, vista); if (!tinha) { const b = p.locator(`.ap-musc-partes [data-regiao=${g}][data-parte=""]`); if (await b.count()) { await b.tap(); await p.waitForTimeout(60); } return; }
      for (let i = 0; i < 3 && await marcado(g); i++) await toque(g, vista, q[3]); },
    catalogo: async id => { await p.evaluate(c => openCatalogExerciseEditor(c || ''), id); await p.waitForTimeout(250); },
    ficha: async (plano, dia, exId = '') => { await p.evaluate(([a, d, e]) => { workoutStudentId = state.workoutPlans.find(x => x.id === a).studentId; workoutPlanId = a; workoutDayId = d; openWorkoutExerciseEditor(e); }, [plano, dia, exId]); await p.waitForTimeout(250); },
    corpo: async () => { if (!await p.locator('#apMusculosAberto').isVisible()) { await p.locator('.ap-musc-topo').tap(); await p.waitForTimeout(120); } },
    tela: () => p.evaluate(() => ({marca: APMusculosCadastro.marca(), grupo: document.getElementById('workoutExerciseMuscle').value, resumo: document.querySelector('.ap-musc-topo').innerText.trim(), aberto: !document.getElementById('apMusculosAberto').hidden, partes: [...document.querySelectorAll('.ap-musc-partes button[aria-pressed=true]')].map(b => b.dataset.regiao + ':' + b.dataset.parte).join()})),
    nome: n => p.locator('#workoutExerciseName').fill(n),
    salvar: async () => { await p.evaluate(() => document.getElementById('workoutExerciseForm').requestSubmit()); await p.waitForTimeout(250); return p.evaluate(() => !document.getElementById('workoutExerciseDialog').classList.contains('open')); },
    estado: () => p.evaluate(() => JSON.parse(JSON.stringify({cat: state.exerciseCatalog, over: state.exerciseCatalogOverrides, planos: state.workoutPlans}))),
    idDe: n => p.evaluate(n => workoutCatalogItems().find(x => workoutSearchKey(x.name) === workoutSearchKey(n))?.id || '', n)};
}

const pastas = new Map(), site = pacote => { if (!pastas.has(pacote)) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')), f = path.join(d, 'p.agenda.json'); fs.writeFileSync(f, JSON.stringify(pacote)); montar(f, path.join(d, 'site')); fs.rmSync(f); pastas.set(pacote, path.join(d, 'site')); } return pastas.get(pacote); };
process.on('exit', () => { for (const d of pastas.values()) fs.rmSync(path.dirname(d), {recursive: true, force: true}); });
async function siteDoAluno(pacote, area, {sexo = 'Feminino', cor = '#9634cf', modo = 'claro', tam = [393, 851], dpr = 1} = {}) {
  const dir = site(pacote), b = await chromium.launch(), c = await b.newContext({viewport: {width: tam[0], height: tam[1]}, deviceScaleFactor: dpr, ...TELEFONE}), p = await c.newPage(), erros = []; c.setDefaultTimeout(20000);
  p.on('pageerror', e => erros.push(e.message)); p.on('console', m => m.type() === 'error' && /ap-musculos/.test(m.text()) && erros.push(m.text()));
  await p.route('**/*', x => { const u = new URL(x.request().url()); if (u.hostname !== 'localhost') return x.abort(); const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? x.fulfill({path: f}) : x.fulfill({status: 404, body: ''}); });
  await p.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => window.APstudentUI && window.APStudentFinish, null, {timeout: 60000});
  await p.evaluate(({area, sexo, cor, modo}) => { window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area}; window.APaccounts = {...window.APaccounts, isTeacher: () => false};
    APstudentStorage.setItem('agenda_demo_genero', sexo); savePref('mode', modo); savePref('color', cor); APstudentUI.activate(); dispatchEvent(new Event('ap-student-ready')); openExerciseHub(workoutsForProfile()[0].id); beginExerciseWorkout?.(); }, {area, sexo, cor, modo}); await p.waitForTimeout(500);
  const musculos = async i => { await p.evaluate(i => openExerciseDetail(i), i); await p.locator('#exerciseScreen [data-extab=muscles]').tap(); await p.waitForTimeout(250); return p.evaluate(() => document.getElementById('exTabContent').innerText.replace(/\s+/g, ' ').trim()); };
  return {b, p, erros, musculos};
}

// roda os casos em paralelo (até 4 páginas por vez, para não sobrecarregar) e conta as conferências
async function rodar(casos) {
  const t0 = Date.now(), filtro = process.argv.slice(2).find(a => !a.endsWith('.json')), fila = casos.filter(([n]) => !filtro || n.includes(filtro)); let total = 0, falhas = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { for (let c; (c = fila.shift());) { const [nome, f] = c, linhas = []; let n = 0;
    const ver = (o, v, d) => { n++; if (!v) linhas.push(o + (d === undefined ? '' : ' :: ' + JSON.stringify(d)?.slice(0, 500))); };
    try { await f(ver); } catch (e) { n++; linhas.push('parou: ' + String(e.message).slice(0, 400)); }
    total += n; falhas += linhas.length; console.log((linhas.length ? 'FALHOU ' : 'OK     ') + nome + ' ' + (n - linhas.length) + '/' + n + linhas.map(l => '\n       - ' + l).join('')); } }));
  console.log(`${total - falhas}/${total} (chromium, ${Math.round((Date.now() - t0) / 1000)} s, pacote ${novo.version})`); process.exitCode = falhas ? 1 : 0;
}
module.exports = {novo, hoje, TELAS, T, ex, aluno, ficha, agenda, professor, siteDoAluno, rodar};

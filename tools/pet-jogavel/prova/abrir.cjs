'use strict';
// Abre as páginas REAIS com o jogo no Chromium, sem rede e com dados FICTÍCIOS. aluno(): área do aluno já ativa. professor(): o painel do professor dentro
// do aplicativo, com uma conta de mentira no lugar do Firebase. PAGINAS=pasta usa páginas já montadas (node prova/paginas.cjs pasta).
const fs = require('node:fs'), path = require('node:path'), {chromium} = require('playwright');
const ORIGEM = 'http://agenda.test', PROFESSOR = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1'; // identificador público, o mesmo dos outros testes
let paginas = null; const html = () => paginas || (paginas = process.env.PAGINAS ? Object.fromEntries(['index.html', 'professor.html', 'avaliacoes.html', 'cadastro.html'].map(n => [n, fs.readFileSync(path.join(process.env.PAGINAS, n), 'utf8')])) : require('./paginas.cjs')());
const navegador = () => chromium.launch({args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const pet = p => { const u = p.usa || {}, casa = p.casa || 'home-yard'; return {schema: 1, species: p.especie || 'kitten', name: p.nome || 'Nino', goal: 3, xp: {baby: 100, teen: 900, adult: 2000}[p.fase || 'teen'], xpSpent: 0, colorShop: 1, coins: p.moedas ?? 740, colors: p.cor ? {[p.especie]: p.cor} : {}, poses: p.pose ? {[p.especie]: p.pose} : {},
  owned: ['home-yard', casa, ...(p.cor ? ['color-' + p.especie + '-' + p.cor] : []), ...(p.pose ? ['pose-' + p.especie + '-' + p.pose] : []), ...Object.values(u), ...(p.tem || [])], food: p.comida || {}, equipped: {home: casa, ...u}, rewards: p.premios || [], weeks: {}, events: [], messageRotation: {}, petRevision: 1, ...(p.mais || {})}; };
const PLANOS = [{id: 'p1', name: 'Ficha fictícia', organization: 'week', days: [
  {id: 'd1', name: 'Peito e tríceps', weekday: 1, exercises: [{id: 'e1', name: 'Supino', muscles: 'Peito', rows: [{reps: '10', load: 40, rest: 60}]}]},
  {id: 'd2', name: 'Costas', weekday: 3, exercises: [{id: 'e3', name: 'Remada', muscles: 'Costas', rows: [{reps: '10', load: 30, rest: 60}]}]},
  {id: 'd3', name: 'Pernas', weekday: 5, exercises: [{id: 'e4', name: 'Agachamento', muscles: 'Quadríceps', rows: [{reps: '10', load: 50, rest: 60}]}]}]}];
async function pagina(o) {
  const nav = o.nav || await navegador(), ctx = await nav.newContext({viewport: o.tela || {width: 390, height: 844}, isMobile: !o.mesa, hasTouch: !o.mesa, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: o.dpr || 1, reducedMotion: o.calmo ? 'reduce' : 'no-preference'}), p = await ctx.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message.slice(0, 300) + '\n' + String(e.stack).slice(0, 500))); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|net::/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  const P = html(); await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin !== ORIGEM) return r.abort(); const f = u.pathname === '/' ? 'index.html' : u.pathname.slice(1); return P[f] ? r.fulfill({contentType: 'text/html; charset=utf-8', body: P[f]}) : f === 'vazio' ? r.fulfill({contentType: 'text/html', body: '<!doctype html>'}) : r.abort(); });
  if (o.antes) await ctx.addInitScript(o.antes); if (o.guardado) { await p.goto(ORIGEM + '/vazio'); await p.evaluate(g => { for (const k in g) localStorage.setItem(k, typeof g[k] === 'string' ? g[k] : JSON.stringify(g[k])); }, o.guardado); }
  return {nav, ctx, p, erros, fecha: () => o.nav ? ctx.close() : nav.close()};
}
async function aluno(o = {}) {
  const r = await pagina(o), {p} = r; await p.goto(ORIGEM + '/', {waitUntil: 'domcontentloaded', timeout: 90000}); await p.waitForFunction(() => window.APmascot && window.APstudentUI, null, {timeout: 60000});
  await p.evaluate(([planos, pet, modo, id]) => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: id, profile: {name: 'Aluno Fictício', gender: 'Feminino'}, area: {version: 2, enabled: true, plans: planos}};
    if (pet) APstudentStorage.setItem('agenda_demo_pet_v1', JSON.stringify(pet)); if (modo) savePref('mode', modo); APstudentUI.activate(); route('home');
  }, [PLANOS, o.pet === null ? null : pet(o.pet || {}), o.modo || null, o.id || 'aluno-teste']);
  if (o.pet !== null && !o.semArte) await p.waitForFunction(() => APMascotArt.ready() && document.querySelector('#apMascotHome image[data-mascot-photo]'), null, {timeout: 60000}); return r;
}
async function professor(o = {}) {
  const r = await pagina({...o, guardado: {ap_professor_marca_159_professor_teste: {name: 'Professor Fictício', completed: true}, ['agenda_teacher_mascot_v1_' + PROFESSOR]: o.pet === null ? null : pet(o.pet || {}), ...(o.guardado || {})}, antes: `(() => { if (window !== top) return; const conta = {uid: '${PROFESSOR}', email: 'professor@exemplo.test', getIdToken: async () => 'x'}, auth = {currentUser: conta, authStateReady: async () => {}}; let ouve = null;
    const nada = new Proxy({getDoc: async () => ({exists: () => false, data: () => null}), getDocs: async () => ({docs: [], forEach() {}}), onSnapshot: () => () => {}}, {get: (a, k) => k === 'then' ? undefined : k in a ? a[k] : () => ({}), has: () => true, ownKeys: () => ['getFirestore', 'doc', 'getDoc', 'getDocs', 'collection', 'query', 'where', 'onSnapshot', 'setDoc'], getOwnPropertyDescriptor: () => ({enumerable: true, configurable: true})});
    const sdk = [{getApps: () => [], initializeApp: () => ({name: '[DEFAULT]'})}, {getAuth: () => auth, onAuthStateChanged: (a, f) => { ouve = f; setTimeout(() => f(auth.currentUser), 0); return () => {}; }, signOut: async () => { auth.currentUser = null; ouve && ouve(null); }}, nada]; Object.defineProperty(window, 'APloadFirebase', {get: () => async () => sdk, set() {}}); })();`});
  const {p} = r; await p.goto(ORIGEM + '/', {waitUntil: 'domcontentloaded', timeout: 90000}); await p.waitForFunction(() => window.APaccounts?.isTeacher() && document.getElementById('apPreviewTeacher')?.contentDocument?.getElementById('apTeacherMascotOpen'), null, {timeout: 60000});
  r.painel = p.frameLocator('#apPreviewTeacher'); r.quadro = p.frame({url: 'about:srcdoc'}); if (o.pet !== null) await p.waitForFunction(() => APMascotArt.ready() && document.getElementById('apPreviewTeacher').contentDocument.querySelector('#apTeacherMascotOpen image[data-mascot-photo]'), null, {timeout: 60000}); return r;
}
const roupa = r => r.p.waitForFunction(() => (document.getElementById('apPreviewTeacher')?.contentDocument?.querySelector('#apTeacherMascotOpen') || document.getElementById('apMascotHome'))?.querySelector('[data-pet-roupa]'), null, {timeout: 30000});
const jogar = async r => { r.painel ? await r.painel.locator('#apTeacherMascotOpen .ap-habitat-play').tap() : await r.p.tap('#apMascotHome .ap-habitat-play'); await r.p.waitForSelector('#apPetJogo.pronto', {timeout: 60000}); };
module.exports = {aluno, professor, navegador, pet, roupa, jogar, PROFESSOR, html, usa: p => { paginas = p; }};

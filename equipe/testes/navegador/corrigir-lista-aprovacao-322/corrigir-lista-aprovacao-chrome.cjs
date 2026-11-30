'use strict';
// Teste no Chrome da correção 1.12.322 ("Alunos para aprovar" não carregava — "O cadastro online ainda não permite esta
// operação. Confira as permissões do Firebase."). Sozinho: lê os pacotes da raiz, serve a página real do professor num
// servidor local e troca os módulos do Firebase (importados de gstatic) por um dublê que simula a regra de segurança
// publicada em 28/11 (list exige professorId == professor E perfil == "aluno"). Sem rede, Firebase de verdade ou aparelho.
//
// Reproduz o bug no 1.12.320 (consulta só com professorId: a regra nega a lista inteira, exatamente como na tela real do
// Tiago) e confirma a correção no 1.12.322 (consulta com os dois filtros: a regra permite, a lista carrega e o cadastro
// pendente aparece). Professor e aluno FICTÍCIOS.
// Uso: node equipe/testes/navegador/corrigir-lista-aprovacao-322/corrigir-lista-aprovacao-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..');
const SHOTS = process.argv[2] || '/tmp/t322';
const P320 = 'AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json';
const P322 = 'AgendaPersonal-1.12.322-Corrigir-Lista-Aprovacao-Para-Revisar.agenda.json';
const TEACHER_UID = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1'; // mesmo UID fixo que está em professor.html (const e=...)
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };

// Dublê dos três módulos do Firebase (https://www.gstatic.com/firebasejs/10.14.1/...) que professor.html importa
// dinamicamente quando a página roda sozinha (window.parent===window). Simula a regra "list" publicada: só entrega os
// documentos se a consulta provar, com os próprios filtros, que todo resultado tem perfil=="aluno" — exatamente como o
// Firestore de verdade se comporta (regras de "list" não filtram resultado, só provam a consulta).
const FIREBASE_APP_JS = `
  export function initializeApp(config){ window.__mock.initializeAppCalls++; return {name:'[DEFAULT]', config}; }
  export function getApps(){ return []; }
`;
const FIREBASE_AUTH_JS = `
  export function getAuth(app){
    const auth = {currentUser: window.__mock.loggedIn ? {uid: window.__mock.teacherUid} : null};
    window.__mock.auth = auth;
    return auth;
  }
  export function onAuthStateChanged(auth, cb){ setTimeout(cb, 0); return () => {}; }
  export async function signInWithEmailAndPassword(auth, email, password){
    if (email !== window.__mock.teacherEmail || password !== window.__mock.teacherPassword) throw Object.assign(new Error('Senha incorreta.'), {code: 'auth/invalid-credential'});
    auth.currentUser = {uid: window.__mock.teacherUid};
    return {user: auth.currentUser};
  }
  export async function signOut(auth){ auth.currentUser = null; }
`;
const FIREBASE_FIRESTORE_JS = `
  export function getFirestore(app){ return {}; }
  export function collection(db, name){ return {__collection: name}; }
  export function where(field, op, value){ return {field, op, value}; }
  export function query(collRef, ...wheres){ return {collRef, wheres}; }
  export async function getDocs(q){
    window.__mock.lastQueryWheres = q.wheres.map(w => ({field: w.field, op: w.op, value: w.value}));
    const temProfessor = q.wheres.some(w => w.field === 'professorId' && w.op === '==' && w.value === window.__mock.teacherUid);
    const temPerfilAluno = q.wheres.some(w => w.field === 'perfil' && w.op === '==' && w.value === 'aluno');
    // A regra publicada em 28/11 é: allow list: if teacher() && relatedStudent(resource.data), com relatedStudent exigindo
    // perfil=="aluno". Para uma consulta de LISTA, o Firestore nega tudo se a consulta não conseguir provar isso sozinha —
    // não filtra documento por documento. É esse comportamento que o dublê reproduz abaixo.
    if (!(temProfessor && temPerfilAluno)) {
      throw Object.assign(new Error('Missing or insufficient permissions.'), {code: 'permission-denied', name: 'FirebaseError'});
    }
    return {docs: window.__mock.pendingDocs.map(d => ({id: d.uid, data: () => ({...d})}))};
  }
`;

const PENDING_DOC = {uid: 'aluno-pendente-1', nome: 'Beatriz Pendente', email: 'beatriz@teste.invalido', whatsapp: '65999990000', perfil: 'aluno', professorId: TEACHER_UID, ativo: false};

(async () => {
  const pacote = f => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
  const p320 = pacote(P320), p322 = pacote(P322);
  const g = require(path.join(RAIZ, 'tools/gerar-corrigir-lista-aprovacao-1.12.322.cjs'));
  fs.mkdirSync(SHOTS, {recursive: true});

  // ---------------------------------------------------------------- 0. O que mudou
  conferir('a consulta antiga (1.12.320) tem só professorId', p320.files['professor.html'].includes(g.OLD_QUERY) && !p320.files['professor.html'].includes(g.NEW_QUERY));
  conferir('a consulta corrigida (1.12.322) tem professorId e perfil=="aluno"', p322.files['professor.html'].includes(g.NEW_QUERY));
  conferir('fora do professor.html, os dois pacotes são idênticos', ['index.html', 'avaliacoes.html', 'cadastro.html'].every(f => p320.files[f] === p322.files[f]));
  conferir('versão e sequência do 1.12.322', p322.version === '1.12.322' && p322.sequence === 428 && !('agendaSignature' in p322));

  const paginas = {'/320.html': p320.files['professor.html'], '/322.html': p322.files['professor.html']};
  const servidor = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    const c = paginas[url];
    if (c === undefined) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end(c);
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const URL = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];

  const nova = async (url, rotulo) => {
    const ctx = await navegador.newContext({viewport: {width: 393, height: 873}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(rotulo + ': ' + e.message));
    pg.on('dialog', d => d.accept());
    // Dublê do Firebase: intercepta os três módulos que professor.html importa de gstatic quando roda sozinho
    // (window.parent===window), antes de qualquer outra rota de rede.
    await pg.route('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js', route => route.fulfill({contentType: 'text/javascript', body: FIREBASE_APP_JS}));
    await pg.route('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js', route => route.fulfill({contentType: 'text/javascript', body: FIREBASE_AUTH_JS}));
    await pg.route('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js', route => route.fulfill({contentType: 'text/javascript', body: FIREBASE_FIRESTORE_JS}));
    await pg.addInitScript(({pendingDoc, teacherUid}) => {
      window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
      window.Android = {syncLessonAlarms: () => true};
      window.__mock = {loggedIn: true, teacherUid, teacherEmail: 'professor@teste.invalido', teacherPassword: 'x', pendingDocs: [pendingDoc], lastQueryWheres: null, initializeAppCalls: 0, auth: null};
      if (!localStorage.getItem('agendaPersonalTL_v1')) localStorage.setItem('agendaPersonalTL_v1', JSON.stringify({students: [], lessons: [], occurrenceStatus: {}, payments: [], history: [], workoutDrafts: {}, lessonTimers: {}, workoutExecutions: [], workoutPlans: []}));
    }, {pendingDoc: PENDING_DOC, teacherUid: TEACHER_UID});
    await pg.goto(URL + url);
    await pg.waitForTimeout(600);
    return {ctx, pg};
  };

  const abrirAprovacoes = async pg => {
    await pg.evaluate(() => window.openStudentApprovals());
    await pg.waitForTimeout(900);
    return pg.evaluate(() => ({
      erroLista: document.querySelector('#registrationContactsList .registration-empty, #registrationContactsView .registration-empty')?.textContent || null,
      erroStatus: document.getElementById('registrationStatus')?.textContent || null,
      consulta: window.__mock.lastQueryWheres,
      cartoes: [...document.querySelectorAll('#registrationContactsList .registration-contact')].map(a => ({nome: a.querySelector('strong')?.textContent, status: a.querySelector('.registration-contact-status')?.textContent})),
    }));
  };

  // ---------------------------------------------------------------- A. 1.12.320 (como estava): reproduz o bug relatado
  {
    const {ctx, pg} = await nova('/320.html', '320');
    const r = await abrirAprovacoes(pg);
    conferir('1.12.320: a consulta enviada ao Firestore só filtra professorId (sem perfil)', Array.isArray(r.consulta) && r.consulta.length === 1 && r.consulta[0].field === 'professorId', JSON.stringify(r.consulta));
    conferir('1.12.320: o card da lista mostra "Não foi possível carregar os cadastros."', r.erroLista === 'Não foi possível carregar os cadastros.', JSON.stringify(r));
    conferir('1.12.320: a regra nega a lista inteira — mensagem de permissão, igual à tela real do Tiago', r.erroStatus === 'O cadastro online ainda não permite esta operação. Confira as permissões do Firebase.', JSON.stringify(r));
    conferir('1.12.320: nenhum cadastro pendente aparece (a lista nem chegou a carregar)', r.cartoes.length === 0, JSON.stringify(r.cartoes));
    await pg.screenshot({path: SHOTS + '/320-erro-permissao.png'});
    await ctx.close();
  }

  // ---------------------------------------------------------------- B. 1.12.322 (corrigido): a lista carrega
  {
    const {ctx, pg} = await nova('/322.html', '322');
    const r = await abrirAprovacoes(pg);
    conferir('1.12.322: a consulta enviada ao Firestore filtra professorId E perfil=="aluno"', Array.isArray(r.consulta) && r.consulta.length === 2 && r.consulta.some(w => w.field === 'professorId') && r.consulta.some(w => w.field === 'perfil' && w.value === 'aluno'), JSON.stringify(r.consulta));
    conferir('1.12.322: sem mensagem de erro de permissão', r.erroLista === null && r.erroStatus === null, JSON.stringify(r));
    conferir('1.12.322: o cadastro pendente aparece na lista, "Aguardando aprovação"', r.cartoes.length === 1 && r.cartoes[0].nome === 'Beatriz Pendente' && r.cartoes[0].status === 'Aguardando aprovação', JSON.stringify(r.cartoes));
    await pg.screenshot({path: SHOTS + '/322-lista-carregada.png'});
    await ctx.close();
  }

  conferir('sem erro de JavaScript nas páginas', erros.length === 0, erros.slice(0, 5).join(' | '));
  await navegador.close(); servidor.close();
  console.log('\n' + ok + '/' + (ok + falhas) + ' verificações' + (falhas ? ' — ' + falhas + ' FALHA(S)' : ''));
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

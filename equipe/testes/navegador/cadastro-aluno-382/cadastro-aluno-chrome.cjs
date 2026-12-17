'use strict';
// Teste no Chromium do 1.12.382 (aluno corrige o próprio cadastro; o professor recebe). Páginas reais do pacote, dados
// FICTÍCIOS, sem rede: o Firebase é simulado na página (o mesmo formato de módulos que window.APloadFirebase devolve).
// As regras do Firestore são testadas à parte, no emulador oficial (firebase/security/test/cadastro-aluno-corrige.test.cjs).
// CONTROLE: no 1.12.381 o mesmo "Salvar alterações" não muda o nome mostrado (o defeito do print) e o roteiro precisa reprovar.
// Uso: node equipe/testes/navegador/cadastro-aluno-382/cadastro-aluno-chrome.cjs [pacote-1.12.382] [--telas <pasta>]
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const P382 = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.382-Aluno-Corrige-Cadastro-Para-Revisar.agenda.json');
const P381 = path.join(root, 'AgendaPersonal-1.12.381-Video-Repetido-Nao-Salva-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0, total = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { total++; if (!ok) falhas++; if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); return ok; };
const tira = (html, id) => { const i = html.indexOf('<script id="' + id + '">'); return i < 0 ? html : html.slice(0, i) + html.slice(html.indexOf('</script>', i) + 9); };
const tiraComQuebra = (html, id) => { const i = html.indexOf('\n<script id="' + id + '">'); return i < 0 ? html : html.slice(0, i) + html.slice(html.indexOf('</script>', i) + 9); };
const UID = 'aluna-ficticia-382', T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1';

// Firebase simulado do lado do aluno (módulos app, auth, firestore).
function fakeAluno({uid, dados}) {
  window.__db = {usuarios: {[uid]: dados}}; window.__writes = []; window.__modo = 'ok';
  const firestore = {
    getFirestore: () => ({}), doc: (db, c, id) => ({c, id}), serverTimestamp: () => '__HORA_DO_SERVIDOR__',
    getDoc: async r => ({exists: () => !!window.__db[r.c][r.id], data: () => { const d = {...window.__db[r.c][r.id]}; if (typeof d.dadosAlteradosEm === 'number') { const n = d.dadosAlteradosEm; d.dadosAlteradosEm = {toMillis: () => n}; } return d; }}),
    updateDoc: async (r, patch) => {
      if (window.__modo === 'negado') { const e = Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; }
      window.__writes.push({c: r.c, id: r.id, patch: {...patch}});
      Object.assign(window.__db[r.c][r.id], patch, {dadosAlteradosEm: Date.now()});
    }
  };
  window.APloadFirebase = async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: {uid}})}, firestore];
}
const contexto = (role) => ({role, storageId: role === 'student' ? 'aluna-ficticia-382' : 'preview_x', profile: {name: 'Aluna Cadastro Ficticia', email: 'aluna.ficticia@example.invalid', phone: '(69) 99999-0000', birth: '1990-05-10', gender: 'Feminino'},
  area: {version: 2, professorId: 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', studentId: 's1', studentUid: 'aluna-ficticia-382', enabled: true, archived: false, plans: [], trainer: {name: 'Professor Teste'},
    profile: {name: 'Aluna Agenda Ficticia', email: 'aluna.ficticia@example.invalid', phone: '69999990000', birth: '1990-05-10', gender: 'Feminino', type: 'online', photo: '', goal: ''}}});

async function abrir(browser, html, init) {
  const ctx = await browser.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Porto_Velho', deviceScaleFactor: telas ? 2 : 1});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept());
  if (init) await page.addInitScript(init);
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.waitForTimeout(1500);
  return {page, ctx, erros};
}
async function entrarAluno(page, dados, role = 'student', perfil = null) {
  const c = contexto(role); if (perfil) Object.assign(c.profile, perfil);
  await page.evaluate(([fake, uid, dados, ctx]) => {
    eval('(' + fake + ')')({uid, dados});
    window.__avisos = []; const t = toast; toast = function (m, ...r) { window.__avisos.push(String(m)); return t(m, ...r); };
    window.__AP_STUDENT_CONTEXT = ctx;
    window.APstudentUI.activate(ctx.role === 'preview');
    window.dispatchEvent(new Event('ap-student-ready'));
  }, [fakeAluno.toString(), UID, dados, c]);
  await page.waitForTimeout(300);
  await page.evaluate(() => route('profile'));
  await page.waitForTimeout(200);
}
const nomeNaTela = page => page.evaluate(() => document.getElementById('profileDisplayName').textContent);
async function salvar(page, campos) {
  await page.evaluate(() => profileEdit('personal'));
  for (const [k, v] of Object.entries(campos)) await page.fill('#profileEditorForm [name="' + k + '"]', v);
  await page.evaluate(() => { window.__avisos.length = 0; document.querySelector('#profileEditorForm button[type=submit]').click(); });
  await page.waitForTimeout(400);
  return page.evaluate(() => ({aberto: !document.getElementById('profileEditor').hidden, avisos: [...window.__avisos], writes: window.__writes.map(w => w.patch)}));
}
const dadosIniciais = {nome: 'Aluna Cadastro Ficticia', email: 'aluna.ficticia@example.invalid', whatsapp: '(69) 99999-0000', nascimento: '1990-05-10', genero: 'Feminino', perfil: 'aluno', ativo: true, professorId: T};

async function aluno(browser, html, versao) {
  const {page, ctx, erros} = await abrir(browser, html);
  // O SDK empacotado do próprio pacote tem o que o bloco usa (getApps, getAuth, getFirestore, doc, getDoc, updateDoc, serverTimestamp).
  const sdk = await page.evaluate(async () => { try { const [a, b, c] = await window.APloadFirebase(); return [typeof a.getApps, typeof b.getAuth, ...['getFirestore', 'doc', 'getDoc', 'updateDoc', 'serverTimestamp'].map(k => typeof c[k])].every(t => t === 'function'); } catch (e) { return 'erro: ' + e.message; } });
  if (versao === '382') conferir('aluno: o SDK empacotado tem updateDoc e serverTimestamp', sdk === true, String(sdk));
  await entrarAluno(page, {...dadosIniciais});
  if (versao === '382') {
    conferir('aluno que nunca corrigiu: perfil continua com o nome da agenda (como antes)', await nomeNaTela(page) === 'Aluna Agenda Ficticia', await nomeNaTela(page));
    await page.evaluate(() => profileEdit('personal'));
    const form = await page.evaluate(() => { const f = document.getElementById('profileEditorForm'); return {nota: document.getElementById('profileEditorNote').textContent, email: f.elements.email.readOnly, nome: f.elements.name.readOnly, fone: f.elements.phone.required, max: f.elements.birth.max}; });
    conferir('aluno: aviso novo, e-mail travado, nome livre, telefone obrigatório, nascimento até hoje', /professor recebe/.test(form.nota) && !/navegador de teste/.test(form.nota) && form.email && !form.nome && form.fone && /^\d{4}-\d{2}-\d{2}$/.test(form.max), JSON.stringify(form));
    if (telas) await page.screenshot({path: path.join(telas, '382-aluno-editar.png')});
    await page.evaluate(() => profileCloseEditor());
    // Validações: nada vai ao servidor.
    let r = await salvar(page, {name: 'x'});
    conferir('aluno: nome inválido não salva', r.aberto && r.writes.length === 0 && r.avisos.includes('Informe o seu nome completo.'), JSON.stringify(r));
    r = await salvar(page, {name: 'Aluna Corrigida Ficticia', phone: '123'});
    conferir('aluno: telefone sem DDD não salva', r.aberto && r.writes.length === 0 && /DDD/.test(r.avisos.join()), JSON.stringify(r));
    r = await salvar(page, {phone: '69988887777', birth: '2099-01-01'});
    // O próprio navegador barra (max = hoje); sem essa trava, o bloco avisa. Nos dois casos nada vai ao servidor.
    const barrou = await page.evaluate(() => document.getElementById('profileEditorForm').elements.birth.validity.rangeOverflow);
    conferir('aluno: nascimento no futuro não salva', r.aberto && r.writes.length === 0 && (barrou || r.avisos.includes('Confira a data de nascimento.')), JSON.stringify(r));
    await page.evaluate(() => { const f = document.getElementById('profileEditorForm'); f.elements.birth.removeAttribute('max'); window.__avisos.length = 0; f.querySelector('button[type=submit]').click(); });
    await page.waitForTimeout(300);
    conferir('aluno: sem a trava do navegador, o bloco também barra o futuro', await page.evaluate(() => window.__writes.length === 0 && window.__avisos.includes('Confira a data de nascimento.')));
    await page.evaluate(() => profileCloseEditor());
    // Sem internet.
    await ctx.setOffline(true);
    r = await salvar(page, {name: 'Aluna Corrigida Ficticia'});
    conferir('aluno: sem internet avisa e não finge que salvou', r.aberto && r.writes.length === 0 && /Sem internet/.test(r.avisos.join()) && await nomeNaTela(page) === 'Aluna Agenda Ficticia', JSON.stringify(r));
    await ctx.setOffline(false); await page.evaluate(() => profileCloseEditor());
    // Regras ainda não publicadas (servidor recusa).
    await page.evaluate(() => { window.__modo = 'negado'; });
    r = await salvar(page, {name: 'Aluna Corrigida Ficticia'});
    conferir('aluno: servidor recusa → aviso claro, editor aberto, nome igual', r.aberto && r.writes.length === 0 && /ainda não aceita/.test(r.avisos.join()) && await nomeNaTela(page) === 'Aluna Agenda Ficticia', JSON.stringify(r));
    await page.evaluate(() => { window.__modo = 'ok'; profileCloseEditor(); });
    // Só a cidade: fica no aparelho, nada vai ao servidor.
    r = await salvar(page, {city: 'Cidade Ficticia - RO'});
    conferir('aluno: mudar só a cidade não grava no servidor', !r.aberto && r.writes.length === 0 && r.avisos.includes('Perfil atualizado.') && await page.evaluate(() => document.getElementById('profileCity').textContent) === 'Cidade Ficticia - RO', JSON.stringify(r));
    // Objetivo continua como antes.
    await page.evaluate(() => profileEdit('goal'));
    await page.fill('#profileEditorForm [name="goal"]', 'Força'); await page.fill('#profileEditorForm [name="initialWeight"]', '70'); await page.fill('#profileEditorForm [name="targetWeight"]', '65'); await page.fill('#profileEditorForm [name="months"]', '4');
    await page.evaluate(() => document.querySelector('#profileEditorForm button[type=submit]').click()); await page.waitForTimeout(200);
    conferir('aluno: Editar objetivo continua igual (só no aparelho)', await page.evaluate(() => window.__writes.length === 0 && document.getElementById('profileEditor').hidden && document.getElementById('profileGoalName').textContent === 'Força'));
  }
  // O caso do print: corrigir o nome e o telefone.
  const r = await salvar(page, {name: '  Aluna   Corrigida Ficticia ', phone: '69988887777'});
  const tela = {nome: await nomeNaTela(page), fone: await page.evaluate(() => document.getElementById('profilePhone').textContent)};
  if (versao === '381') { await ctx.close(); return {r, tela, erros}; }
  conferir('aluno: salvar grava nome, telefone formatado, nascimento e a hora do servidor no cadastro', r.writes.length === 1 && JSON.stringify(r.writes[0]) === JSON.stringify({nome: 'Aluna Corrigida Ficticia', whatsapp: '(69) 98888-7777', nascimento: '1990-05-10', dadosAlteradosEm: '__HORA_DO_SERVIDOR__'}), JSON.stringify(r.writes));
  conferir('aluno: editor fecha e avisa que o professor recebe', !r.aberto && r.avisos.at(-1) === 'Cadastro atualizado. O seu professor recebe a correção.', JSON.stringify(r.avisos));
  conferir('aluno: o perfil mostra o nome e o telefone corrigidos', tela.nome === 'Aluna Corrigida Ficticia' && tela.fone === '(69) 98888-7777', JSON.stringify(tela));
  conferir('aluno: feedback e demais telas usam o nome corrigido', await page.evaluate(() => profileData().name) === 'Aluna Corrigida Ficticia');
  if (telas) await page.screenshot({path: path.join(telas, '382-aluno-perfil-corrigido.png')});
  // Abrir o app de novo (outra sessão): o cadastro já corrigido vence a área antiga.
  const dadosDepois = await page.evaluate(uid => ({...window.__db.usuarios[uid]}), UID);
  await ctx.close();
  {
    const {page, ctx, erros: e2} = await abrir(browser, html);
    // ctx.profile vem do cadastro (como o app faz ao entrar); a área ainda tem o nome antigo.
    await entrarAluno(page, {...dadosDepois}, 'student', {name: dadosDepois.nome, phone: dadosDepois.whatsapp});
    await page.waitForTimeout(300); await page.evaluate(() => profileRender());
    conferir('aluno: ao abrir de novo, mostra o cadastro corrigido mesmo com a área antiga', await nomeNaTela(page) === 'Aluna Corrigida Ficticia', await nomeNaTela(page));
    erros.push(...e2); await ctx.close();
  }
  // Prévia do professor: dados travados.
  {
    const {page, ctx, erros: e3} = await abrir(browser, html);
    await entrarAluno(page, {...dadosIniciais}, 'preview');
    await page.evaluate(() => profileEdit('personal'));
    const p = await page.evaluate(() => { const f = document.getElementById('profileEditorForm'); return ['name', 'birth', 'email', 'phone'].every(k => f.elements[k].readOnly) && /Prévia do professor/.test(document.getElementById('profileEditorNote').textContent); });
    conferir('prévia do professor: nome, nascimento, e-mail e telefone travados', p);
    erros.push(...e3); await ctx.close();
  }
  return {r, tela, erros};
}

// Professor: Firebase simulado pela ponte (window.parent.APaccounts; na página solta, parent === window).
function initProfessor() {
  window.__usuarios = {}; window.__updates = []; window.__staged = [];
  const r = {db: {}, collection: () => ({}), where: () => ({}), query: () => ({}), doc: (db, c, id) => ({c, id}),
    getDocs: async () => ({docs: Object.entries(window.__usuarios).map(([id, d]) => ({id, data: () => ({...d})}))}),
    updateDoc: async (ref, patch) => { window.__updates.push({id: ref.id, patch: {...patch}}); Object.assign(window.__usuarios[ref.id], patch); }};
  window.APaccounts = Object.freeze({isTeacher: () => true, teacherUid: () => 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', registrationSdk: async () => r,
    stage: a => window.__staged.push(JSON.parse(JSON.stringify(a))), refreshPreview() {}, knownAreas: () => [], status: () => ({state: 'sent', message: ''}), retry() {}});
}
async function professor(browser, html) {
  const {page, ctx, erros} = await abrir(browser, html, initProfessor);
  const ts = n => ({toMillis: () => n});
  await page.evaluate(([UID]) => {
    window.__avisos = []; const t = toast; toast = function (m, ...r) { window.__avisos.push(String(m)); return t(m, ...r); };
    state.students.push({id: 's-ficticio-382', name: 'Aluna Agenda Ficticia', phone: '69999990000', photoDataUrl: '', location: '', notes: '', financeEnabled: false, startDate: '', dueDate: '', monthlyValue: '', paymentReminderDays: 3, trainingDocuments: [], studentType: 'online', firebaseUid: UID, email: 'aluna.ficticia@example.invalid', birthDate: '1990-05-10', gender: 'Feminino'});
    save();
  }, [UID]);
  const rodar = async () => { await page.evaluate(() => window.APcadastroAlunoRecebe.run()); await page.waitForTimeout(300); };
  const aluna = () => page.evaluate(() => { const s = state.students.find(s => s.id === 's-ficticio-382'); return {name: s.name, phone: s.phone, birthDate: s.birthDate}; });
  // Aluno que nunca corrigiu: nada muda.
  await page.evaluate(([UID, d]) => { window.__usuarios[UID] = d; }, [UID, {...dadosIniciais, nome: 'Outro Nome Do Cadastro'}]);
  await rodar();
  conferir('professor: aluno que nunca corrigiu não muda a agenda nem o cadastro', (await aluna()).name === 'Aluna Agenda Ficticia' && (await page.evaluate(() => window.__updates.length)) === 0);
  // O aluno corrigiu.
  await page.evaluate(([UID]) => { Object.assign(window.__usuarios[UID], {nome: 'Aluna Corrigida Ficticia', whatsapp: '(69) 98888-7777', dadosAlteradosEm: {toMillis: () => 1000}}); window.__staged.length = 0; window.__avisos.length = 0; }, [UID]);
  await rodar(); await page.waitForTimeout(500);
  const depois = await aluna();
  conferir('professor: a agenda recebe nome e WhatsApp corrigidos', depois.name === 'Aluna Corrigida Ficticia' && depois.phone === '(69) 98888-7777' && depois.birthDate === '1990-05-10', JSON.stringify(depois));
  const hist = await page.evaluate(() => state.history[0]?.text);
  conferir('professor: histórico registra a correção', hist === 'Cadastro corrigido pelo aluno · Aluna Corrigida Ficticia (nome, WhatsApp) · antes: Aluna Agenda Ficticia', hist);
  conferir('professor: aviso na tela', (await page.evaluate(() => window.__avisos)).includes('Aluna Corrigida Ficticia corrigiu o cadastro. A agenda foi atualizada.'));
  conferir('professor: gravado no aparelho (agenda)', await page.evaluate(() => JSON.parse(localStorage.getItem(DB_KEY)).students.find(s => s.id === 's-ficticio-382').name) === 'Aluna Corrigida Ficticia');
  const area = await page.evaluate(UID => window.__staged.filter(a => a.studentUid === UID).at(-1)?.profile, UID);
  conferir('professor: a área do aluno é republicada com o nome corrigido', area?.name === 'Aluna Corrigida Ficticia' && area?.phone === '(69) 98888-7777', JSON.stringify(area));
  conferir('professor: não grava no cadastro ao receber', (await page.evaluate(() => window.__updates.length)) === 0);
  if (telas) { await page.evaluate(() => showScreen?.('dashboard')); await page.screenshot({path: path.join(telas, '382-professor-aviso.png')}); }
  // Sem mudança nova: nada acontece.
  await page.evaluate(() => { window.__avisos.length = 0; }); await rodar();
  conferir('professor: sem correção nova, nada muda', (await page.evaluate(() => window.__avisos.length + window.__updates.length)) === 0);
  // O professor muda o nome na agenda depois: vai para o cadastro do aluno (só o nome).
  await page.evaluate(() => { state.students.find(s => s.id === 's-ficticio-382').name = 'Aluna Nome Do Professor'; save(); });
  await page.waitForTimeout(3800);
  const up = await page.evaluate(() => window.__updates);
  conferir('professor: mudança do professor na agenda vai ao cadastro do aluno (só o que mudou)', up.length === 1 && JSON.stringify(up[0].patch) === JSON.stringify({nome: 'Aluna Nome Do Professor'}), JSON.stringify(up));
  await rodar();
  conferir('professor: depois disso, nada se repete', (await page.evaluate(() => window.__updates.length)) === 1 && (await aluna()).name === 'Aluna Nome Do Professor');
  // O aluno corrige de novo (nascimento), com um valor inválido no nome: o nome da agenda fica.
  await page.evaluate(([UID]) => { Object.assign(window.__usuarios[UID], {nome: 'x', nascimento: '1990-06-11', dadosAlteradosEm: {toMillis: () => 2000}}); }, [UID]);
  await rodar();
  const nova = await aluna();
  conferir('professor: nova correção do aluno entra; valor inválido do servidor é ignorado', nova.name === 'Aluna Nome Do Professor' && nova.birthDate === '1990-06-11', JSON.stringify(nova));
  // Cadastro ligado a dois alunos da agenda: não mexe em nenhum.
  await page.evaluate(([UID]) => { const s = state.students.find(s => s.id === 's-ficticio-382'); state.students.push({...s, id: 's-ficticio-382-b', name: 'Cópia Ficticia'}); save(); Object.assign(window.__usuarios[UID], {nome: 'Nome Que Nao Deve Entrar', nascimento: '1990-06-11', dadosAlteradosEm: {toMillis: () => 3000}}); }, [UID]);
  await rodar();
  conferir('professor: vínculo duplicado não é alterado', (await aluna()).name === 'Aluna Nome Do Professor');
  await ctx.close();
  return erros;
}

(async () => {
  const p382 = JSON.parse(fs.readFileSync(P382, 'utf8')), p381 = JSON.parse(fs.readFileSync(P381, 'utf8'));
  if (telas) fs.mkdirSync(telas, {recursive: true});
  conferir('versão 1.12.382 / 488, sem assinatura', p382.version === '1.12.382' && p382.sequence === 488 && !('agendaSignature' in p382));
  conferir('index = 1.12.381 + o bloco ap-aluno-corrige-cadastro', tira(p382.files['index.html'], 'ap-aluno-corrige-cadastro') === p381.files['index.html']);
  conferir('professor = 1.12.381 + o bloco ap-cadastro-aluno-recebe', tiraComQuebra(p382.files['professor.html'], 'ap-cadastro-aluno-recebe') === p381.files['professor.html']);
  conferir('avaliações e cadastro iguais ao 1.12.381', p382.files['avaliacoes.html'] === p381.files['avaliacoes.html'] && p382.files['cadastro.html'] === p381.files['cadastro.html']);
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    const a = await aluno(browser, p382.files['index.html'], '382');
    const e = await professor(browser, p382.files['professor.html']);
    conferir('nenhum erro de página', a.erros.length === 0 && e.length === 0, [...a.erros, ...e].join(' | '));
    // Controle negativo: o 1.12.381 reproduz o defeito (o nome não muda e não vai ao servidor).
    mudo = true; const antes = falhas;
    const c = await aluno(browser, p381.files['index.html'], '381');
    const reproduz = c.tela.nome === 'Aluna Agenda Ficticia' && (await Promise.resolve(c.r.writes.length)) === 0;
    falhas = antes; mudo = false;
    conferir('CONTROLE: no 1.12.381 o nome salvo não muda na tela (o defeito do print)', reproduz, JSON.stringify(c.tela));
  } finally { await browser.close(); }
  console.log('\n' + (total - falhas) + ' ok, ' + falhas + ' falha(s)' + (telas ? '. Capturas em ' + telas : ''));
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

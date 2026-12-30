'use strict';
// Teste no Chromium da correção professor-prazo-arquivados sobre a 1.12.423. Página real do professor, sincronização e backup reais, conta
// fictícia no próprio teste (a do backup-base-383) mais a leitura direta do Firestore que a limpeza usa. Alunos inventados, nenhuma rede.
// Uso: node equipe/testes/navegador/prazo-arquivados/prazo-arquivados-chrome.cjs [pasta das telas]
const fs = require('node:fs'), path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const H = require('../backup-base-sincronizacao-383/backup-base-chrome.cjs'), {conta, contexto, abrirApp, comAppFechado, fim, exportarBackup, escolherBackup, DB_KEY, AVAL} = H;
const TELAS = process.argv[2] || '', T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', FS = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const base = L.lerJson(path.join(root, 'AgendaPersonal-1.12.423-Login-E-Janela-Da-Foto-Para-Revisar.agenda.json')).files['professor.html']; // antes da correção
const patch = JSON.parse(fs.readFileSync(path.join(root, 'AgendaPersonal-Professor-Prazo-Arquivados-Para-Revisar.agenda.json'), 'utf8'));
let novo = base; for (const c of patch.changes) { const b = L.blocos(novo).get(c.id); if (b.hash !== c.after) novo = novo.slice(0, b.inicio) + c.content + novo.slice(b.fim); }
let falhas = 0, certos = 0; const conferir = (nome, ok, d = '') => { console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + String(d).slice(0, 500))); ok ? certos++ : falhas++; };

const dia = n => { const d = new Date(Date.now() - n * 864e5); return d.toISOString(); }, data = n => dia(n).slice(0, 10);
const FOTO = m => 'data:image/jpeg;base64,/9j/' + m.repeat(12); // marca própria de cada aluno, para procurar em todo lugar
const AV = (id, n, m, fotos) => ({id, date: data(n), data: {weight: 70, notes: 'nota' + m}, photos: Array.from({length: fotos}, () => FOTO(m)), createdAt: dia(n)});
const al = (id, name, extra = {}) => ({id, name, studentType: 'presencial', phone: '', ...extra}), arq = (n, extra = {}) => ({archived: true, archivedAt: dia(n), archiveReason: 'manual', ...extra});
const S = () => ({students: [al('f-ana', 'Ana Fictícia', arq(48, {photoDataUrl: FOTO('PERF')})), al('f-bia', 'Bia Fictícia', arq(10)), al('f-caio', 'Caio Fictício'), al('f-dani', 'Dani Fictícia', {archived: true}),
    al('f-edu', 'Edu Fictício', arq(90)), al('f-gil', 'Gil Fictício', arq(60, {phone: '65999990000'})), al('f-iva', 'Iva Fictícia', arq(70))],
  lessons: [{id: 'f-aula', studentId: 'f-ana', date: data(60), time: '07:00', duration: 60, repeat: 'none', status: 'realizada'}],
  workoutPlans: [{id: 'f-ficha', studentId: 'f-ana', name: 'Treino A', days: []}], workoutExecutions: [{id: 'f-ex', studentId: 'f-ana', planId: 'f-ficha', date: data(60)}],
  payments: [{id: 'f-pg', studentId: 'f-ana', studentName: 'Ana Fictícia', dueDate: data(60), paidAt: data(60), amount: '150,00', method: 'pix'}]});
const AV0 = () => ({clients: [{id: 'c-ana', name: 'Ana Fictícia', agendaStudentId: 'f-ana', profileNote: 'notaANAA', assessments: [AV('a1', 200, 'ANAA', 2), AV('a2', 100, 'ANAA', 1)]},
  {id: 'c-bia', name: 'Bia Fictícia', agendaStudentId: 'f-bia', assessments: [AV('b1', 90, 'BIAA', 1)]}, {id: 'c-caio', name: 'Caio Fictício', agendaStudentId: 'f-caio', assessments: [AV('d1', 90, 'CAIO', 2)]},
  {id: 'c-dani', name: 'Dani Fictícia', agendaStudentId: 'f-dani', assessments: [AV('e1', 300, 'DANI', 0)]}, {id: 'c-gil', name: 'Gil Fictício', phone: '(65) 99999-0000', assessments: [AV('g1', 300, 'GILL', 1)]},
  {id: 'c-iva', name: 'Iva Fictícia', assessments: [AV('i1', 300, 'IVAA', 1)]}]});

// Firestore como a limpeza o lê: ponteiro, revisão atual e a anterior, a partir da conta fictícia.
function firestore(c) {
  const f = {revs: new Map(), ptr: null, apagados: [], cair: false};
  const olhar = () => { if (c.atual && f.ptr?.revision !== c.atual.revision) { const velho = f.ptr?.anterior; f.revs.set(c.atual.revision, JSON.stringify({revision: c.atual.revision, snapshot: c.atual.snapshot})); f.ptr = {revision: c.atual.revision, anterior: f.ptr?.revision || '', partes: 1}; if (velho) f.revs.delete(velho); } };
  const valor = v => typeof v === 'number' ? {integerValue: String(v)} : {stringValue: v}, doc = (nome, o) => ({name: 'projects/x/databases/(default)/documents/' + nome, fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)])), updateTime: '2026-12-30T00:00:00Z'});
  f.rota = r => { const q = r.request(), u = new URL(q.url()), p = decodeURIComponent(u.pathname).split('/documents/')[1] || ''; olhar();
    const json = (status, b) => r.fulfill({status, contentType: 'application/json', headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE'}, body: JSON.stringify(b)}); if (q.method() === 'OPTIONS') return json(200, {}); if (f.cair) return r.abort(); const pre = 'professor/' + T + '/';
    if (p === pre + 'agenda/atual' && q.method() === 'GET') return f.ptr ? json(200, doc(p, f.ptr)) : json(404, {});
    const m = p.match(/revisoes\/([^/]+)(\/partes(?:\/(\d+))?)?$/); if (!p.startsWith(pre) || !m) return json(403, {});
    const [, rev, partes, n] = m, texto = f.revs.get(rev);
    if (q.method() === 'DELETE') { if (rev === f.ptr.revision) return json(403, {}); f.apagados.push(p); if (!partes) f.revs.delete(rev); return json(200, {}); }
    if (partes && n === undefined) return json(200, {documents: texto ? [doc(p + '/0', {dado: texto})] : []});
    return texto ? json(200, doc(p, partes ? {dado: texto} : {partes: 1})) : json(404, {}); };
  f.olhar = olhar; return f;
}
async function aparelho(browser, html, c, f, semente = true, extra = {}) {
  // O fetch do navegador é guardado antes da bancada trocá-lo: a leitura do Firestore passa direto para a conta fictícia.
  const nav = {newContext: async o => { const x = await browser.newContext(o); await x.addInitScript(() => { window.__fetchOriginal = window.fetch; }); return x; }};
  const ctx = await contexto(nav, html, c), erros = [];
  await ctx.addInitScript(({T, sair}) => { const app = Object.getOwnPropertyDescriptor(window, 'fetch'); Object.defineProperty(window, 'fetch', {configurable: true, set: app.set, get: () => (u, i) => String(u?.url || u).startsWith('https://firestore.googleapis.com/') ? window.__fetchOriginal.call(window, u, i) : app.get.call(window)(u, i)}); window.APaccounts = {...window.APaccounts, teacherUid: () => sair ? '' : T, isTeacher: () => !sair, registrationSdk: async () => ({...Object.fromEntries(['collection', 'query', 'where', 'doc', 'limit', 'orderBy'].map(k => [k, () => ({})])), onSnapshot: () => () => {}, auth: {currentUser: sair ? null : {uid: T, getIdToken: async () => 'token-ficticio'}}})}; }, {T, sair: !!extra.sair});
  await ctx.route(u => u.hostname === 'firestore.googleapis.com' && !/:(listen|runQuery|batchGet|commit)/.test(u.pathname), f.rota);
  if (semente) await comAppFechado(ctx, ({DB_KEY, AVAL, S, AV0}) => new Promise((ok, no) => { localStorage.setItem(DB_KEY, JSON.stringify(S)); const q = indexedDB.open(AVAL, 1); q.onupgradeneeded = () => q.result.createObjectStore('records');
    q.onsuccess = () => { const t = q.result.transaction('records', 'readwrite'); t.objectStore('records').put(AV0, 'workspace'); t.oncomplete = () => { q.result.close(); const v = indexedDB.open('__teste_v2', 2); v.onsuccess = () => { v.result.close(); ok(); }; }; t.onerror = no; }; }), {DB_KEY, AVAL, S: S(), AV0: AV0()});
  let page; if (extra.sair) { page = await ctx.newPage(); page.on('pageerror', e => erros.push(e.message)); page.on('dialog', d => d.accept()); await page.goto('https://t.local/'); await page.waitForFunction(() => window.APUpdateSafety !== undefined || document.readyState === 'complete'); }
  else page = await abrirApp(ctx, erros);
  return {ctx, page, erros, c, f};
}
const sinc = async page => page.evaluate(async () => { for (let i = 0; i < 4; i++) { while (APTeacherSync.status().busy) await new Promise(r => setTimeout(r, 100)); await APTeacherSync.sync(); } return {...APTeacherSync.status(), texto: document.querySelector('#apTeacherSync p')?.textContent}; });
const avals = page => page.evaluate(async () => (await readEvaluationWorkspace()).clients);
const arquivados = async page => { await page.evaluate(async () => { showScreen('students-archived'); await APPrazoArquivados.ler(); }); return page.evaluate(() => document.getElementById('apPrazo')?.innerText || ''); };
const abrir = (page, sid) => page.locator('#apPrazo [data-prazo-aluno="' + sid + '"] button').click();
const confirmar = async page => { await page.locator('#apPrazoJanela [data-prazo-sim]').click(); await page.waitForFunction(() => /certo|erro/.test(document.querySelector('#apPrazoJanela .ap-prazo-status').dataset.tipo), null, {timeout: 90000}); return page.evaluate(() => document.querySelector('#apPrazoJanela .ap-prazo-status').textContent); };
const fechar = page => page.locator('#apPrazoJanela .ap-prazo-acoes [data-prazo-fechar]').click();
const tela = async (page, nome) => { if (TELAS) await page.screenshot({path: path.join(TELAS, nome + '.png')}); };
// Procura a marca em tudo o que o aparelho guarda: localStorage, sessionStorage e todos os bancos.
const procurar = (page, marca) => page.evaluate(async marca => { const achou = []; for (const s of [localStorage, sessionStorage]) for (const k of Object.keys(s)) if (s.getItem(k).includes(marca)) achou.push(k);
  for (const {name} of await indexedDB.databases()) { const db = await new Promise(ok => { const q = window.__abrirOriginal.call(indexedDB, name); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); if (!db) continue;
    for (const loja of db.objectStoreNames) { const v = await new Promise(ok => { const q = db.transaction(loja).objectStore(loja).getAll(); q.onsuccess = () => ok(q.result); }); if (JSON.stringify(v).includes(marca)) achou.push(name + '/' + loja); } db.close(); } return achou; }, marca);
const abrirItem = (page, item, janela) => page.evaluate(({item, janela}) => { const b = document.getElementById(item), d = () => document.getElementById(janela)?.open; for (let i = 0; i < 2 && !d(); i++) b.click(); }, {item, janela});

(async () => {
  if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
  const browser = await chromium.launch(), cenas = []; // cada cena tem aparelho e conta próprios: rodam juntas
  // Controle: sem a correção, nada disso existe.
  cenas.push(async () => { const c = conta(), x = await aparelho(browser, base, c, firestore(c)); const r = await x.page.evaluate(() => { showScreen('students-archived'); return !!window.APPrazoArquivados || !!document.getElementById('apPrazo'); }); conferir('CONTROLE: sem a correção não há aviso', !r); await x.ctx.close(); });

  // 1. Contas de data, aviso e limpeza completa.
  cenas.push(async () => { const c = conta(), f = firestore(c), x = await aparelho(browser, novo, c, f), {page, erros} = x; await sinc(page);
    const p = (a, hoje) => page.evaluate(([a, h]) => APPrazoArquivados.prazo(a, h), [a, hoje]), a = d => ({archived: true, archivedAt: d});
    conferir('prazo: arquivado 31/01/2027 vai até 28/02/2027', (await p(a('2027-01-31T15:00:00Z'), '2027-02-28')).fim === '2027-02-28');
    conferir('prazo: no último dia ainda não venceu; no dia seguinte, sim', (await p(a('2027-01-31T15:00:00Z'), '2027-02-28')).vencido === false && (await p(a('2027-01-31T15:00:00Z'), '2027-03-01')).vencido === true);
    conferir('prazo: vale o dia de Cuiabá (01:30 UTC ainda é o dia anterior)', (await p(a('2026-12-01T01:30:00Z'), '2026-12-30')).inicio === '2026-11-30');
    conferir('prazo: aluno ativo não tem prazo', (await p({archived: false, archivedAt: '2020-01-01T00:00:00Z'}, '2026-12-30')) === null);
    await page.evaluate(async () => { showScreen('dashboard'); await APPrazoArquivados.ler(); });
    conferir('Painel avisa: 4 arquivados há mais de um mês', /^4 alunos arquivados há mais de um mês/.test(await page.evaluate(() => document.getElementById('apPrazoPainel')?.innerText || '')), await page.evaluate(() => document.getElementById('apPrazoPainel')?.innerText));
    await page.evaluate(() => document.getElementById('apPrazoPainel').scrollIntoView({block: 'center'})); await tela(page, '1-painel');
    await page.locator('#apPrazoPainel button').click(); await page.waitForFunction(() => currentScreen === 'students' && studentsArchiveView);
    const t = await arquivados(page);
    conferir('Arquivados: lista Ana (2 avaliações e 3 fotos), Dani, Gil e Iva', /Ana Fictícia[^]*2 avaliações e 3 fotos/.test(t) && /Dani[^]*Sem a data/.test(t) && /Gil Fictício[^]*1 avaliação e 1 foto/.test(t) && /Iva[^]*sem ligação/.test(t), t);
    conferir('Arquivados: Edu (sem ficha) e Caio (ativo) não aparecem; Bia é a próxima', !/Edu|Caio/.test(t) && /Próximo: Bia Fictícia/.test(t), t);
    await page.evaluate(() => document.getElementById('apPrazo').scrollIntoView({block: 'start'})); await page.mouse.wheel(0, -90); await tela(page, '2-arquivados');
    const antesAv = JSON.stringify(await avals(page)); await abrir(page, 'f-ana'); await page.waitForTimeout(300); await tela(page, '3-confirmar');
    const j = await page.evaluate(() => document.getElementById('apPrazoJanela').innerText); conferir('janela diz o que sai e o que fica', /2 avaliações físicas/.test(j) && /3 fotos/.test(j) && /Cadastro e foto de perfil/.test(j) && /Pagamentos/.test(j) && /Não tem volta/.test(j), j);
    await fechar(page); conferir('cancelar não apaga nada', JSON.stringify(await avals(page)) === antesAv);
    await abrir(page, 'f-dani'); conferir('sem data: o botão só libera depois de confirmar o mês', await page.locator('#apPrazoJanela [data-prazo-sim]').isDisabled()); await page.locator('#apPrazoJanela input').check(); conferir('sem data: liberado depois da confirmação', await page.locator('#apPrazoJanela [data-prazo-sim]').isEnabled()); await tela(page, '4-sem-data'); await fechar(page);
    // backup de antes, para tentar trazer de volta depois
    await page.evaluate(() => showScreen('more')); await abrirItem(page, 'moreFullBackup', 'apFullBackup'); const arquivo = await exportarBackup(page); await page.keyboard.press('Escape');
    // segundo aparelho, já sincronizado, que ainda tem tudo
    const y = await aparelho(browser, novo, c, f, false); await sinc(y.page); conferir('segundo aparelho recebeu as avaliações', (await avals(y.page)).length === 6);
    const estado = () => page.evaluate(() => JSON.stringify({s: state.students, l: state.lessons, w: state.workoutPlans, e: state.workoutExecutions, p: state.payments})), antes = await estado(), outros = JSON.stringify((await avals(page)).filter(k => k.id !== 'c-ana'));
    f.olhar(); await arquivados(page); await abrir(page, 'f-ana'); const msg = await confirmar(page); await tela(page, '5-feito');
    conferir('Ana: apagado e conferido na conta', msg === 'Apagado e conferido.', msg); await fechar(page);
    conferir('cadastro, foto de perfil, aulas, treinos e pagamentos iguais', await estado() === antes);
    conferir('fichas de avaliação dos outros alunos iguais, letra por letra', JSON.stringify(await avals(page)) === outros);
    const ondeAna = await procurar(page, 'ANAA'); conferir('nenhuma foto ou nota da Ana em nenhum lugar deste aparelho', ondeAna.length === 0, ondeAna);
    conferir('conta: nem a cópia atual nem a anterior têm a Ana', ![...f.revs.values()].some(v => v.includes('ANAA')) && f.revs.has(c.atual.revision), [...f.revs.keys()]);
    conferir('conta: as marcas de excluído foram', !!c.atual.snapshot.agenda.deletedMarks?.assessments?.a1 && !!c.atual.snapshot.agenda.deletedMarks?.assessments?.a2);
    conferir('histórico registra a limpeza', /Fotos e avaliações apagadas, um mês em Arquivados · Ana Fictícia/.test(await page.evaluate(() => state.history[0]?.text)));
    conferir('Ana saiu do aviso e os outros ficam', !/Ana/.test(await arquivados(page)) && /Gil/.test(await arquivados(page)));
    await sinc(y.page); conferir('segundo aparelho: a Ana some sozinha', (await avals(y.page)).every(k => k.id !== 'c-ana') && !(await procurar(y.page, 'ANAA')).length, await procurar(y.page, 'ANAA')); conferir('segundo aparelho sem erro', !y.erros.length, y.erros); await y.ctx.close();
    // backup antigo restaurado
    await page.evaluate(() => showScreen('more')); await abrirItem(page, 'moreFullBackup', 'apFullBackup'); await escolherBackup(page, arquivo); const rec = page.waitForEvent('framenavigated', {predicate: q => q === page.mainFrame(), timeout: 60000}); await page.locator('#apFullBackup [data-restore]').click(); await rec;
    await page.waitForFunction(() => typeof APTeacherSync === 'object' && !!document.getElementById('moreTeacherSync'), null, {timeout: 60000}); await abrirItem(page, 'moreTeacherSync', 'apTeacherSyncDialog'); await page.locator('#apTeacherSync .teacher-sync-actions button').first().click();
    let r = await fim(page); if (r.kind === 'conflict') { await page.locator('#apTeacherSync .teacher-sync-actions button').first().click(); await page.locator('#apTeacherSyncReview [data-choice="remote"]').click(); r = await fim(page); } await page.keyboard.press('Escape'); await sinc(page);
    const volta = (await avals(page)).find(k => k.id === 'c-ana'); conferir('backup antigo restaurado não traz as avaliações nem as fotos da Ana', !volta?.assessments?.length && !(await procurar(page, 'ANAA'.repeat(2))).length, JSON.stringify(volta)?.slice(0, 200));
    const depois = await arquivados(page); conferir('se a ficha vazia voltar com o backup, o aviso a mostra de novo', !volta || /Ana Fictícia[^]*sem medidas/.test(depois), depois);
    // reativar cancela
    await page.evaluate(() => { toggleStudentArchive('f-gil'); }); conferir('reativar tira o aluno do aviso', !/Gil/.test(await arquivados(page)));
    conferir('sem erro de JavaScript', !erros.length, erros); await x.ctx.close(); });

  // 2. Recusas: nada pode ser apagado.
  cenas.push(async () => { const c = conta(), f = firestore(c), x = await aparelho(browser, novo, c, f), {page, ctx, erros} = x; await sinc(page); f.olhar(); await arquivados(page); const antes = JSON.stringify(await avals(page)), igual = async () => JSON.stringify(await avals(page)) === antes;
    await abrir(page, 'f-ana'); await ctx.setOffline(true); let m = await confirmar(page); conferir('sem internet: recusa e nada é apagado', /Sem internet/.test(m) && await igual(), m); await ctx.setOffline(false);
    f.cair = true; m = await confirmar(page); conferir('conta não responde: recusa e nada é apagado', /Nada foi apagado/.test(m) && await igual(), m); f.cair = false;
    // outro aparelho reativa a Ana enquanto a janela está aberta aqui
    const s2 = JSON.parse(JSON.stringify(c.atual.snapshot)), ana = s2.agenda.students.find(s => s.id === 'f-ana'); ana.archived = false; ana.archivedAt = ''; c.atual = {revision: require('node:crypto').randomUUID(), snapshot: s2};
    m = await confirmar(page); conferir('reativada em outro aparelho: recusa e nada é apagado', /Nada foi apagado/.test(m) && await igual(), m); await fechar(page); await sinc(page);
    conferir('depois de sincronizar, a Ana reativada sai do aviso', !/Ana/.test(await arquivados(page)));
    // a internet cai depois de apagar aqui: diz a verdade e a sincronização seguinte leva a exclusão
    await abrir(page, 'f-gil'); const post = c.rota; c.rota = r => r.request().method() === 'POST' ? r.abort() : post(r); m = await confirmar(page); conferir('queda depois de apagar: avisa que a conta sai depois', /Apagado neste aparelho/.test(m) && !(await avals(page)).some(k => k.id === 'c-gil'), m); c.rota = post; await fechar(page);
    await sinc(page); conferir('a sincronização seguinte tira da conta', !JSON.stringify(c.atual.snapshot).includes('GILL')); conferir('sem erro de JavaScript nas recusas', !erros.length, erros); await ctx.close(); });

  // 3. Letra grande, celular pequeno e tema claro.
  for (const [nome, larg, alt, claro, escala] of [['claro', 390, 844, true, 1], ['pequeno-letra-grande', 320, 568, false, 1.3]]) cenas.push(async () => { const c = conta(), x = await aparelho(browser, novo, c, firestore(c)), {page} = x; await page.setViewportSize({width: larg, height: alt});
    if (claro) await page.evaluate(() => chooseTeacherAppearance('light')); await page.evaluate(e => document.documentElement.style.setProperty('--ap-ts', e), escala); await arquivados(page); await page.evaluate(() => document.getElementById('apPrazo').scrollIntoView({block: 'start'})); await tela(page, '6-' + nome);
    conferir(nome + ': nada passa da largura', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#apPrazo *')].every(e => e.getBoundingClientRect().right <= innerWidth)));
    await abrir(page, 'f-ana'); await page.waitForTimeout(300); await tela(page, '7-' + nome + '-janela'); await page.locator('#apPrazoJanela [data-prazo-sim]').scrollIntoViewIfNeeded(); const b = await page.locator('#apPrazoJanela [data-prazo-sim]').boundingBox(); conferir(nome + ': dá para chegar ao botão Apagar', b && b.y >= 0 && b.y + b.height <= alt && b.height >= 44, JSON.stringify(b)); await x.ctx.close(); });
  await Promise.all(cenas.map(f => f())); await browser.close(); console.log(falhas ? 'REPROVADO ' + falhas : 'APROVADO ' + certos + '/' + certos); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

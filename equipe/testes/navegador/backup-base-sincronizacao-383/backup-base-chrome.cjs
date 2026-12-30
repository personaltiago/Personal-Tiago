'use strict';
// Teste no Chromium do 1.12.383 (backup restaurado não apaga dados da conta). Fluxo REAL da página do professor: botões "Criar e
// salvar backup", "Restaurar os dados conferidos", "Sincronizar agora" e a escolha de conflito, com dados fictícios. A conta é um
// servidor fictício no próprio teste (mesmas respostas da ponte: GET available/revision/snapshot; POST com baseRevision velho = 409).
// Nenhuma rede: qualquer outro pedido é recusado e contado. Sem esperas fixas: cada passo espera o evento ou o texto da tela.
// Uso: node equipe/testes/navegador/backup-base-sincronizacao-383/backup-base-chrome.cjs [pacote]
// CONTROLE: o mesmo roteiro na página do 1.12.382 (anterior à mudança) precisa reprovar.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.383-Backup-Restaurado-Nao-Apaga-Conta-Para-Revisar.agenda.json');
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', BANCO = 'agenda-teacher-sync-' + T, PENDENTE = 'agenda_backup_restored_pending_sync_v1_' + T;
const DB_KEY = 'agendaPersonalTL_v1', AVAL = 'tiago-lima-avaliacoes-v1', ORIGEM = 'https://t.local/';
const CONTA = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site/api/teacher-agenda';
let falhas = 0, mudo = false, externos = 0;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 400))); if (!ok) falhas++; return ok; };
const T0 = Date.now(), dbg = process.env.DEBUG ? t => console.error(((Date.now() - T0) / 1000).toFixed(1) + 's ' + t) : () => {};
const info = t => { if (!mudo) console.log('INFO ' + t); };

// Conta fictícia (o que a ponte responde ao app). modo.travarGet: a consulta nunca responde (interrupção).
function conta() {
  const c = {atual: null, log: [], modo: {}};
  c.rota = async route => {
    const q = route.request(), m = q.method(); c.log.push(m);
    if (m === 'GET' && c.modo.travarGet) return; // fica pendente até a página fechar
    const json = (status, b) => route.fulfill({status, contentType: 'application/json', body: JSON.stringify(b)}).catch(() => {});
    if (m === 'GET') return json(200, c.atual ? {available: true, revision: c.atual.revision, snapshot: c.atual.snapshot} : {available: false});
    if (m === 'POST') {
      const b = JSON.parse(q.postData());
      if ((b.baseRevision ?? null) !== (c.atual?.revision ?? null)) return json(409, {error: 'Outro aparelho enviou mudanças.'});
      c.atual = {revision: crypto.randomUUID(), snapshot: b.snapshot};
      return json(200, {saved: true, revision: c.atual.revision});
    }
    return route.abort();
  };
  return c;
}

// Antes dos scripts da página: conta do professor fictícia e falhas de IndexedDB comandadas por localStorage.__teste_falha.
function preparo({T, BANCO}) {
  window.APaccounts = {isTeacher: () => true, teacherUid: () => T, getPublicationToken: () => Promise.resolve('token-ficticio'), retry() {}, logout() {}, registrationSdk: () => null};
  // A ponte (ap-servidor-firebase) troca window.fetch e atende /api/teacher-agenda falando com o Firestore. Aqui a conta é o
  // servidor fictício do teste: só esse endereço passa direto para a rede do Chromium (interceptada); o resto continua na ponte.
  // O caminho ponte -> Firestore é testado no emulador (firebase/security/test/backup-restauracao.test.cjs).
  const rede = window.fetch; let ponte = rede; window.__fetchOriginal = rede; // para testes que atendem o Firestore no próprio teste
  Object.defineProperty(window, 'fetch', {configurable: true, get: () => (input, init) => {
    const u = typeof input === 'string' ? input : input?.url || String(input);
    return (u.includes('/api/teacher-agenda') ? rede : ponte).call(window, input, init); }, set: f => { ponte = f; }});
  const falha = () => { try { return JSON.parse(localStorage.getItem('__teste_falha') || '{}'); } catch (_) { return {}; } };
  const abrir = IDBFactory.prototype.open, gravar = IDBObjectStore.prototype.put;
  window.__abrirOriginal = abrir; // leituras do próprio teste não passam pelas falhas
  IDBFactory.prototype.open = function (nome, ...r) {
    const f = falha();
    if (nome === BANCO && f.abrir === 'erro') { window.__falhou = (window.__falhou || 0) + 1; return abrir.call(this, '__teste_v2', 1); } // VersionError real
    if (nome === BANCO && f.abrir === 'trava') { window.__travou = true; return {}; } // pedido que nunca responde
    return abrir.call(this, nome, ...r);
  };
  IDBObjectStore.prototype.put = function (v, k) {
    const req = gravar.call(this, v, k);
    if (this.name === 'sync' && k === 'base' && falha().gravar === 'erro') { window.__falhou = (window.__falhou || 0) + 1; this.transaction.abort(); }
    return req;
  };
}

// Dados fictícios. S0: antes do backup. Depois do backup: pagamento, treino e avaliação novos; valor de P1 editado; D2 apagado
// (e sincronizado). Na conta, depois da última sincronização deste aparelho (outro aparelho): D1 apagado e um pagamento novo.
const P = (id, valor, data) => ({id, studentId: 'f-ana', studentName: 'Ana Fictícia', dueDate: data, paidAt: data, amount: valor, method: 'pix'}); // formato do app (registrar pagamento)
const AV = (id, data) => ({id, date: data, data: {weight: 70}, photos: [], createdAt: data + 'T10:00:00.000Z'});
const S0 = {students: [{id: 'f-ana', name: 'Ana Fictícia', studentType: 'online'}], lessons: [], workoutPlans: [{id: 'f-ficha', studentId: 'f-ana', name: 'Treino A', days: []}],
  payments: [P('f-pg-1', 150, '2026-12-01'), P('f-pg-d1', 90, '2026-12-02'), P('f-pg-d2', 80, '2026-12-03')], workoutExecutions: [{id: 'f-ex-1', studentId: 'f-ana', date: '2026-12-01'}]};
const AV0 = {clients: [{id: 'f-cli', name: 'Ana Fictícia', agendaStudentId: 'f-ana', assessments: [AV('f-av-1', '2026-12-01')]}]};

const ehPagina = u => u === ORIGEM || u.startsWith(ORIGEM + '?') || u.startsWith(ORIGEM + '#');
async function contexto(browser, html, c) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, timezoneId: 'America/Cuiaba', locale: 'pt-BR', acceptDownloads: true});
  await ctx.addInitScript(preparo, {T, BANCO});
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u === ORIGEM + '?vazio') return r.fulfill({contentType: 'text/html', body: '<!doctype html><title>vazio</title>'});
    if (ehPagina(u)) return r.fulfill({contentType: 'text/html', body: html});
    if (u.startsWith(CONTA)) return c.rota(r);
    externos++; return r.abort();
  });
  return ctx;
}
async function abrirApp(ctx, erros) {
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push((e.stack || e.message).slice(0, 500)));
  page.on('dialog', d => d.accept().catch(() => {})); // "Sincronizar os dados restaurados com a conta?" → OK
  await page.goto(ORIGEM, {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.waitForFunction(() => typeof APTeacherSync === 'object' && !!document.getElementById('moreTeacherSync'), null, {timeout: 60000});
  return page;
}
// Mexe no armazenamento com a agenda FECHADA (página vazia da mesma origem), para o app não regravar o estado antigo.
async function comAppFechado(ctx, fn, arg) {
  const p = await ctx.newPage(); await p.goto(ORIGEM + '?vazio');
  const r = await p.evaluate(fn, arg); await p.close(); return r;
}
const LER = async ({BANCO, PENDENTE, DB_KEY}) => {
  const base = await new Promise(res => { const q = (window.__abrirOriginal || IDBFactory.prototype.open).call(indexedDB, BANCO); q.onupgradeneeded = () => { q.transaction.abort(); };
    q.onerror = () => res(undefined); q.onsuccess = () => { const db = q.result; if (!db.objectStoreNames.contains('sync')) { db.close(); return res(null); }
      const g = db.transaction('sync').objectStore('sync').get('base'); g.onsuccess = () => { db.close(); res(g.result ?? null); }; }; });
  return {base, pendente: localStorage.getItem(PENDENTE), agenda: JSON.parse(localStorage.getItem(DB_KEY) || 'null')};
};
const ler = page => page.evaluate(LER, {BANCO, PENDENTE, DB_KEY});
// Itens do menu Mais: um toque seleciona, o segundo abre (como no aparelho).
const abrirItem = (page, item, janela) => page.evaluate(({item, janela}) => { const b = document.getElementById(item), d = () => document.getElementById(janela)?.open;
  for (let i = 0; i < 2 && !d(); i++) b.click(); if (!d()) throw Error('o item ' + item + ' não abriu ' + janela); }, {item, janela});
async function sincronizarPeloBotao(page, {duplo = false} = {}) {
  await abrirItem(page, 'moreTeacherSync', 'apTeacherSyncDialog');
  const b = page.locator('#apTeacherSync .teacher-sync-actions button').first();
  await b.click();
  if (duplo) await b.click({force: true});
}
// Estado final da janela de sincronização (sem tempo fixo): vinculada, conflito ou erro, e nada em andamento.
const fim = page => page.waitForFunction(() => { const c = document.getElementById('apTeacherSync'); if (!c || APTeacherSync.status().busy) return false;
  const t = c.querySelector('p').textContent; return c.dataset.kind === 'conflict' || c.dataset.kind === 'error' || /^Agenda vinculada|^Agenda enviada|^Outra janela/.test(t) ? {kind: c.dataset.kind, texto: t} : false; }, null, {timeout: 60000}).then(h => h.jsonValue());
async function escolherConta(page) {
  if (!await page.evaluate(() => document.getElementById('apTeacherSyncDialog')?.open)) await abrirItem(page, 'moreTeacherSync', 'apTeacherSyncDialog'); // a sincronização automática não abre a janela
  await page.locator('#apTeacherSync .teacher-sync-actions button').first().click(); // "Revisar alterações"
  const campos = await page.locator('#apTeacherSyncConflictFields').innerText();
  await page.locator('#apTeacherSyncReview [data-choice="remote"]').click();
  return campos;
}

// A partir do 1.12.384 (#328) o backup completo pede senha ao criar e ao restaurar. Se a janela de senha abrir, o teste digita uma
// senha fictícia; nas versões sem senha ela nunca abre e nada muda. Sem espera fixa: corrida entre o download/prévia e a janela.
const SENHA_FICTICIA = 'senha-ficticia-7Q!';
const senhaAbre = page => page.waitForFunction(() => document.getElementById('apBackupSenha')?.open === true, null, {timeout: 120000}).then(() => true);
async function exportarBackup(page) {
  const dl = page.waitForEvent('download', {timeout: 120000});
  await page.locator('#apFullBackup [data-export]').click();
  if (await Promise.race([dl.then(() => false), senhaAbre(page)])) {
    await page.locator('#apBackupSenha [data-senha]').fill(SENHA_FICTICIA); await page.locator('#apBackupSenha [data-confirma]').fill(SENHA_FICTICIA); await page.locator('#apBackupSenha [data-ok]').click();
  }
  return fs.readFileSync(await (await dl).path());
}
async function escolherBackup(page, arquivo) {
  await page.locator('#apFullBackup [data-file]').setInputFiles({name: 'backup-ficticio.json', mimeType: 'application/json', buffer: arquivo});
  const previa = page.waitForFunction(() => /Criado em/.test(document.querySelector('#apFullBackup [data-preview]').textContent), null, {timeout: 120000}).then(() => false);
  if (await Promise.race([previa, senhaAbre(page)])) { await page.locator('#apBackupSenha [data-senha]').fill(SENHA_FICTICIA); await page.locator('#apBackupSenha [data-ok]').click(); await previa; }
}

// Monta o aparelho até o backup restaurado (antes de tocar Sincronizar). Tudo pelos botões do app.
async function ateRestaurar(browser, html) {
  const c = conta(), erros = [], ctx = await contexto(browser, html, c);
  await comAppFechado(ctx, ({DB_KEY, AVAL, S0, AV0}) => { localStorage.setItem(DB_KEY, JSON.stringify(S0)); localStorage.setItem(AVAL, JSON.stringify(AV0));
    return new Promise(res => { const q = indexedDB.open('__teste_v2', 2); q.onsuccess = () => { q.result.close(); res(); }; }); }, {DB_KEY, AVAL, S0, AV0});
  dbg('semeado');
  let page = await abrirApp(ctx, erros);
  dbg('app aberto');
  // 1) primeira sincronização (conta vazia): envia S0.
  await sincronizarPeloBotao(page); dbg('sync 1 clicado'); const r1 = await fim(page); dbg('sync 1 ' + JSON.stringify(r1));
  // 2) backup pelo botão real (download do arquivo).
  await abrirItem(page, 'moreFullBackup', 'apFullBackup');
  const arquivo = await exportarBackup(page); dbg('backup ' + arquivo.length);
  await page.close();
  // 3) depois do backup: pagamento, treino e avaliação novos; valor de P1 editado; D2 apagado. Sincroniza.
  await comAppFechado(ctx, async ({DB_KEY, AVAL}) => {
    const a = JSON.parse(localStorage.getItem(DB_KEY));
    a.payments = a.payments.filter(p => p.id !== 'f-pg-d2').map(p => p.id === 'f-pg-1' ? {...p, amount: 180} : p);
    a.payments.push({id: 'f-pg-depois', studentId: 'f-ana', studentName: 'Ana Fictícia', dueDate: '2026-12-16', paidAt: '2026-12-16', amount: 150, method: 'pix'});
    a.workoutExecutions.push({id: 'f-ex-depois', studentId: 'f-ana', date: '2026-12-16'});
    localStorage.setItem(DB_KEY, JSON.stringify(a));
    await new Promise((res, rej) => { const q = indexedDB.open(AVAL); q.onsuccess = () => { const db = q.result, tx = db.transaction('records', 'readwrite'), s = tx.objectStore('records'), g = s.get('workspace');
      g.onsuccess = () => { const w = g.result; w.clients[0].assessments.push({id: 'f-av-depois', date: '2026-12-16', data: {weight: 69}, photos: [], createdAt: '2026-12-16T10:00:00.000Z'}); s.put(w, 'workspace'); };
      tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); }; q.onerror = () => rej(q.error); });
  }, {DB_KEY, AVAL});
  page = await abrirApp(ctx, erros);
  dbg('app reaberto'); await sincronizarPeloBotao(page); const r2 = await fim(page); dbg('sync 2 ' + JSON.stringify(r2));
  const depoisSync = await ler(page);
  await page.close();
  // 4) outro aparelho, depois da última sincronização deste: apaga D1 e registra outro pagamento.
  const s = JSON.parse(JSON.stringify(c.atual.snapshot));
  s.agenda.payments = s.agenda.payments.filter(p => p.id !== 'f-pg-d1').concat([{id: 'f-pg-outro', studentId: 'f-ana', studentName: 'Ana Fictícia', dueDate: '2026-12-17', paidAt: '2026-12-17', amount: 70, method: 'pix'}]);
  c.atual = {revision: crypto.randomUUID(), snapshot: s};
  // 5) restauração pelo botão real; a página recarrega sozinha.
  page = await abrirApp(ctx, erros);
  await abrirItem(page, 'moreFullBackup', 'apFullBackup');
  await escolherBackup(page, arquivo);
  const recarregou = page.waitForEvent('framenavigated', {predicate: f => f === page.mainFrame(), timeout: 60000});
  await page.locator('#apFullBackup [data-restore]').click();
  await recarregou; dbg('recarregou');
  await page.waitForFunction(() => typeof APTeacherSync === 'object' && !!document.getElementById('moreTeacherSync'), null, {timeout: 60000});
  return {c, ctx, page, erros, r1, r2, depoisSync, logAntes: c.log.length};
}

function conferirConta(rotulo, c, local) {
  const a = c.atual.snapshot.agenda, ids = a.payments.map(p => p.id), av = c.atual.snapshot.assessments.clients[0]?.assessments.map(x => x.id) || [];
  conferir(rotulo + ': o pagamento feito depois do backup continua na conta', ids.includes('f-pg-depois'), ids.join(','));
  conferir(rotulo + ': o treino feito depois do backup continua na conta', a.workoutExecutions.some(e => e.id === 'f-ex-depois'), JSON.stringify(a.workoutExecutions.map(e => e.id)));
  conferir(rotulo + ': a avaliação feita depois do backup continua na conta', av.includes('f-av-depois'), av.join(','));
  conferir(rotulo + ': o valor editado depois do backup não volta em silêncio ao antigo (escolha: conta)', a.payments.find(p => p.id === 'f-pg-1')?.amount === 180, JSON.stringify(a.payments.find(p => p.id === 'f-pg-1')));
  conferir(rotulo + ': o pagamento registrado por outro aparelho continua', ids.includes('f-pg-outro'), ids.join(','));
  conferir(rotulo + ': o que foi apagado na conta depois da última sincronização continua apagado', !ids.includes('f-pg-d1'), ids.join(','));
  if (local) conferir(rotulo + ': o aparelho recebe a agenda reunida', local.agenda?.payments?.some(p => p.id === 'f-pg-depois') && local.agenda?.workoutExecutions?.some(e => e.id === 'f-ex-depois'), JSON.stringify(local.agenda?.payments?.map(p => p.id)));
  return ids;
}
async function concluir(page) {
  let r = await fim(page), campos = '';
  if (r.kind === 'conflict') { campos = await escolherConta(page); r = await fim(page); }
  return {r, campos};
}

async function cenarioFluxo(browser, html, {duplo = false} = {}) {
  const x = await ateRestaurar(browser, html), {c, page, erros} = x;
  const rotulo = duplo ? 'toque duplo' : 'fluxo real';
  if (!duplo) {
    conferir('preparo: Sincronizar pelo botão envia a agenda à conta vazia', /vinculada/.test(x.r1.texto), JSON.stringify(x.r1));
    conferir('preparo: sincronização normal (sem restauração) guarda a base com os dados novos', x.depoisSync.base?.snapshot?.agenda?.payments?.some(p => p.id === 'f-pg-depois'), JSON.stringify(x.depoisSync.base?.snapshot?.agenda?.payments?.map(p => p.id)));
    const depois = await ler(page);
    conferir('depois de restaurar: a pendência está gravada e a agenda é a do backup', depois.pendente === 'true' && !depois.agenda.payments.some(p => p.id === 'f-pg-depois'), JSON.stringify({p: depois.pendente}));
    await page.evaluate(() => APTeacherSync.sync()); // tentativa automática: com a pendência, não consulta nem envia
    conferir('com a restauração pendente, a sincronização automática não fala com a conta', c.log.length === x.logAntes, c.log.slice(x.logAntes).join(','));
  }
  const gets0 = c.log.filter(m => m === 'GET').length;
  await sincronizarPeloBotao(page, {duplo}); // imediatamente, sem espera
  const primeiro = await fim(page);
  const getsPrimeira = c.log.filter(m => m === 'GET').length - gets0;
  let campos = '', r = primeiro;
  if (r.kind === 'conflict') { campos = await escolherConta(page); r = await fim(page); }
  conferir(rotulo + ': a sincronização termina vinculada', /vinculada/.test(r.texto), JSON.stringify({primeiro, r}));
  if (duplo) conferir('toque duplo: uma só preparação e uma só consulta à conta na primeira rodada', getsPrimeira === 1, 'GETs: ' + getsPrimeira);
  else conferir('fluxo real: o único conflito é o valor editado dos dois lados (Valor)', primeiro.kind === 'conflict' && /Valor/.test(campos) && !/Removido/.test(campos), JSON.stringify({primeiro, campos}));
  const local = await ler(page);
  const ids = conferirConta(rotulo, c, local);
  conferir(rotulo + ': a pendência foi retirada', local.pendente === null, String(local.pendente));
  if (!duplo) info('pagamento apagado depois do backup e ANTES da última sincronização (f-pg-d2): ' + (ids.includes('f-pg-d2') ? 'volta com o backup (sem marca de exclusão não dá para distinguir de dado perdido; igual ao 1.12.382)' : 'não volta'));
  conferir(rotulo + ': sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await x.ctx.close();
}

async function cenarioFalha(browser, html, tipo) {
  const x = await ateRestaurar(browser, html), {c, page, erros} = x;
  const antes = await ler(page);
  await page.evaluate(f => localStorage.setItem('__teste_falha', JSON.stringify(f)), tipo === 'abrir' ? {abrir: 'erro'} : {gravar: 'erro'});
  const rot = tipo === 'abrir' ? 'falha ao abrir o IndexedDB' : 'falha ao gravar no IndexedDB';
  for (let i = 1; i <= 2; i++) { // tentativas repetidas com a falha
    await sincronizarPeloBotao(page);
    const r = await fim(page);
    conferir(rot + ` (tentativa ${i}): aviso de bloqueio, sem silêncio`, r.kind === 'error' && /bloqueada/.test(r.texto) && /Nada foi enviado/.test(r.texto), JSON.stringify(r));
  }
  await page.evaluate(() => APTeacherSync.sync());
  const falhou = await page.evaluate(() => (window.__falhou || 0) >= 2);
  await page.evaluate(() => localStorage.removeItem('__teste_falha')); // a leitura do teste também passaria pela falha
  const meio = await ler(page);
  conferir(rot + ': nada foi consultado nem enviado à conta', c.log.length === x.logAntes, c.log.slice(x.logAntes).join(','));
  conferir(rot + ': a pendência continua (sincronização automática parada)', meio.pendente === 'true', String(meio.pendente));
  conferir(rot + ': a base guardada não mudou', JSON.stringify(meio.base) === JSON.stringify(antes.base));
  conferir(rot + ': a falha aconteceu de fato', falhou);
  await sincronizarPeloBotao(page);
  const {r} = await concluir(page);
  conferir(rot + ': depois de resolvida, nova tentativa sincroniza', /vinculada/.test(r.texto), JSON.stringify(r));
  conferirConta(rot, c, await ler(page));
  conferir(rot + ': sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await x.ctx.close();
}

async function cenarioInterrupcao(browser, html, quando) {
  const x = await ateRestaurar(browser, html), {c, ctx, erros} = x; let page = x.page;
  const antes = await ler(page), rot = quando === 'preparo' ? 'interrupção durante a preparação' : 'interrupção durante a consulta à conta';
  if (quando === 'preparo') await page.evaluate(() => localStorage.setItem('__teste_falha', JSON.stringify({abrir: 'trava'})));
  else c.modo.travarGet = true;
  const gets = c.log.filter(m => m === 'GET').length;
  await sincronizarPeloBotao(page);
  if (quando === 'preparo') await page.waitForFunction(() => window.__travou === true, null, {timeout: 30000});
  else for (let i = 0; i < 1200 && c.log.filter(m => m === 'GET').length === gets; i++) await new Promise(r => setTimeout(r, 25)); // espera o pedido chegar
  await page.close(); // o app é fechado no meio
  const meio = await comAppFechado(ctx, LER, {BANCO, PENDENTE, DB_KEY});
  if (quando === 'preparo') {
    conferir(rot + ': a pendência continua e a base não mudou', meio.pendente === 'true' && JSON.stringify(meio.base) === JSON.stringify(antes.base), JSON.stringify({p: meio.pendente}));
    await comAppFechado(ctx, () => localStorage.removeItem('__teste_falha'));
  } else {
    conferir(rot + ': a consulta chegou à conta antes de fechar', c.log.filter(m => m === 'GET').length > gets);
    conferir(rot + ': a base preparada não tem o que só a conta tinha (não parece apagado no aparelho)', meio.pendente === null && !meio.base?.snapshot?.agenda?.payments?.some(p => p.id === 'f-pg-depois') && meio.base?.snapshot?.agenda?.payments?.some(p => p.id === 'f-pg-d1'), JSON.stringify({p: meio.pendente, b: meio.base?.snapshot?.agenda?.payments?.map(p => p.id)}));
    conferir(rot + ': nada foi enviado antes da interrupção', c.log.lastIndexOf('POST') < x.logAntes, c.log.join(','));
    c.modo.travarGet = false;
  }
  page = await abrirApp(ctx, erros); // reabre o app
  if (quando === 'preparo') await sincronizarPeloBotao(page); // pendência: o professor toca de novo
  let {r} = await concluir(page); // na consulta: a sincronização automática retoma sozinha
  if (/^Outra janela/.test(r.texto)) {
    // Comportamento anterior, não mudado: a trava da sincronização (lease) da janela fechada vale 3 min. Simula os 3 min.
    info(rot + ': ao reabrir logo em seguida, a sincronização espera a trava da janela fechada (até 3 min; igual ao 1.12.382)');
    await page.close();
    await comAppFechado(ctx, BANCO => new Promise(res => { const q = (window.__abrirOriginal || IDBFactory.prototype.open).call(indexedDB, BANCO);
      q.onsuccess = () => { const tx = q.result.transaction('sync', 'readwrite'), st = tx.objectStore('sync'), g = st.get('lease'); g.onsuccess = () => { if (g.result) st.put({...g.result, until: 0}, 'lease'); }; tx.oncomplete = () => { q.result.close(); res(); }; }; }), BANCO);
    page = await abrirApp(ctx, erros);
    ({r} = await concluir(page));
  }
  conferir(rot + ': ao reabrir, a sincronização termina vinculada', /vinculada/.test(r.texto), JSON.stringify(r));
  conferirConta(rot, c, await ler(page));
  conferir(rot + ': sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

async function cenarioAparelhoNovo(browser, html) {
  // O mesmo backup restaurado num aparelho que nunca sincronizou (sem base): reúne unindo os dois lados, como antes.
  const x = await ateRestaurar(browser, html), {c, ctx} = x;
  await x.page.close();
  const dados = await comAppFechado(ctx, ({DB_KEY, AVAL}) => new Promise(res => { const q = indexedDB.open(AVAL); q.onsuccess = () => { const g = q.result.transaction('records').objectStore('records').get('workspace'); g.onsuccess = () => res({agenda: localStorage.getItem(DB_KEY), aval: JSON.stringify(g.result)}); }; }), {DB_KEY, AVAL});
  await ctx.close();
  const erros = [], novo = await contexto(browser, html, c);
  await comAppFechado(novo, ({DB_KEY, AVAL, PENDENTE, dados}) => { localStorage.setItem(DB_KEY, dados.agenda); localStorage.setItem(AVAL, dados.aval); localStorage.setItem(PENDENTE, 'true'); }, {DB_KEY, AVAL, PENDENTE, dados});
  const page = await abrirApp(novo, erros);
  await sincronizarPeloBotao(page);
  const {r} = await concluir(page);
  conferir('aparelho novo: a sincronização termina vinculada', /vinculada/.test(r.texto), JSON.stringify(r));
  const ids = c.atual.snapshot.agenda.payments.map(p => p.id);
  conferir('aparelho novo: os dados mais novos da conta continuam', ids.includes('f-pg-depois') && ids.includes('f-pg-outro'), ids.join(','));
  info('aparelho novo: pagamento apagado na conta depois do backup (f-pg-d1) ' + (ids.includes('f-pg-d1') ? 'volta (sem base não há como saber que foi apagado; igual ao 1.12.382)' : 'não volta'));
  conferir('aparelho novo: sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await novo.close();
}

async function roteiro(browser, html) {
  const passo = async (nome, f) => { let t; try { await Promise.race([f(), new Promise((_, rej) => { t = setTimeout(() => rej(Error('tempo esgotado (180 s)')), 180000); })]); } catch (e) { conferir(nome + ': roteiro completo', false, e.message.split('\n')[0]); } finally { clearTimeout(t); } };
  await passo('fluxo real', () => cenarioFluxo(browser, html));
  await passo('toque duplo', () => cenarioFluxo(browser, html, {duplo: true}));
  await passo('falha ao abrir', () => cenarioFalha(browser, html, 'abrir'));
  await passo('falha ao gravar', () => cenarioFalha(browser, html, 'gravar'));
  await passo('interrupção na preparação', () => cenarioInterrupcao(browser, html, 'preparo'));
  await passo('interrupção na consulta', () => cenarioInterrupcao(browser, html, 'consulta'));
  await passo('aparelho novo', () => cenarioAparelhoNovo(browser, html));
}

if (require.main === module) (async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.382-Aluno-Corrige-Cadastro-Para-Revisar.agenda.json'));
  // Rede isolada: proxy inexistente e nenhum nome resolve; o que o teste atende é respondido antes da rede.
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-features=NetworkPrediction', '--dns-prefetch-disable'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await roteiro(browser, pacote.files['professor.html']);
    if (!process.argv.includes('--sem-controle')) {
      const reais = falhas; mudo = true; falhas = 0;
      await roteiro(browser, anterior.files['professor.html']);
      const ctl = falhas; mudo = false; falhas = reais;
      console.log('Controle: página do professor do ' + anterior.version + ' (anterior à mudança)');
      conferir('controle: no ' + anterior.version + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
    }
  } finally { await browser.close(); }
  console.log('Pedidos fora do app recusados (fontes, Firebase etc.): ' + externos + '; nenhum saiu do Chromium.');
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
module.exports = {conta, contexto, abrirApp, comAppFechado, ler, sincronizarPeloBotao, fim, ateRestaurar, exportarBackup, escolherBackup, S0, AV0, DB_KEY, AVAL, pacoteArq};

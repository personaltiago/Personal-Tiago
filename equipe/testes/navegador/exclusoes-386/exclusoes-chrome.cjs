'use strict';
// Teste no Chromium do 1.12.386 (exclusões intencionais não voltam com o backup). Dados FICTÍCIOS, conta fictícia no próprio teste,
// nenhuma rede. Usa as funções reais do app para apagar (apagar ficha = deleteArchivedWorkoutPlan; excluir aluno = deleteStudent) e os
// botões reais para backup, restauração e sincronização. CONTROLE: o mesmo roteiro no pacote 1.12.383 precisa reprovar.
// Uso: node equipe/testes/navegador/exclusoes-386/exclusoes-chrome.cjs [pacote]
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const H = require('../backup-base-sincronizacao-383/backup-base-chrome.cjs');
const {conta, contexto, abrirApp, comAppFechado, ler, fim, exportarBackup, escolherBackup, DB_KEY, AVAL} = H;
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.386-Exclusoes-Intencionais-Nao-Voltam-Para-Revisar.agenda.json');
const controleArq = path.join(root, 'AgendaPersonal-1.12.383-Backup-Restaurado-Nao-Apaga-Conta-Para-Revisar.agenda.json');
// Controle: o 1.12.383 (sem as marcas) quando está na raiz; senão a referência do manifesto (também sem as marcas).
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const lerControle = () => fs.existsSync(controleArq) ? JSON.parse(fs.readFileSync(controleArq, 'utf8')) : L.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(root, 'equipe/canonico/manifesto.json'), 'utf8')));
const ESPELHO = 'agenda_marcas_exclusao_v1_R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 400))); if (!ok) falhas++; return ok; };
const P = (id, aluno, valor, data, extra = {}) => ({id, studentId: aluno, studentName: aluno === 'f-ana' ? 'Ana Fictícia' : 'Bia Fictícia', dueDate: data, paidAt: data, amount: valor, method: 'pix', ...extra});
const S1 = () => ({students: [{id: 'f-ana', name: 'Ana Fictícia', studentType: 'online'}, {id: 'f-bia', name: 'Bia Fictícia', studentType: 'online'}], lessons: [],
  workoutPlans: [{id: 'f-ficha', studentId: 'f-ana', name: 'Treino A', days: []}, {id: 'f-ficha2', studentId: 'f-ana', name: 'Treino B', days: []}, {id: 'f-ficha-b', studentId: 'f-bia', name: 'Treino da Bia', days: []}],
  payments: [P('f-pg-1', 'f-ana', '150,00', '2026-12-01'), P('f-pg-b1', 'f-bia', '200,00', '2026-12-02'), P('f-pg-b2', 'f-bia', '200,00', '2026-11-02', {receipt: {documentId: 'doc-ficticio'}})],
  workoutExecutions: [{id: 'f-ex-1', studentId: 'f-ana', planId: 'f-ficha', date: '2026-12-01'}, {id: 'f-ex-2', studentId: 'f-ana', planId: 'f-ficha2', date: '2026-12-02'}, {id: 'f-ex-b', studentId: 'f-bia', planId: 'f-ficha-b', date: '2026-12-02'}]});
const AV0 = {clients: [{id: 'f-cli', name: 'Ana Fictícia', agendaStudentId: 'f-ana', assessments: [{id: 'f-av-1', date: '2026-12-01', data: {weight: 70}, photos: [], createdAt: '2026-12-01T10:00:00.000Z'}, {id: 'f-av-2', date: '2026-12-02', data: {weight: 69}, photos: [], createdAt: '2026-12-02T10:00:00.000Z'}]}]};
const abrirItem = (page, item, janela) => page.evaluate(({item, janela}) => { const b = document.getElementById(item), d = () => document.getElementById(janela)?.open; for (let i = 0; i < 2 && !d(); i++) b.click(); if (!d()) throw Error('o item ' + item + ' não abriu ' + janela); }, {item, janela});
async function sincronizar(page) { await abrirItem(page, 'moreTeacherSync', 'apTeacherSyncDialog'); await page.locator('#apTeacherSync .teacher-sync-actions button').first().click(); let r = await fim(page);
  if (r.kind === 'conflict') { await page.locator('#apTeacherSync .teacher-sync-actions button').first().click(); await page.locator('#apTeacherSyncReview [data-choice="remote"]').click(); r = await fim(page); } return r; }
async function baixarBackup(page) { await abrirItem(page, 'moreFullBackup', 'apFullBackup'); const arquivo = await exportarBackup(page); await page.keyboard.press('Escape').catch(() => {}); return arquivo; }
async function restaurar(page, arquivo) { await abrirItem(page, 'moreFullBackup', 'apFullBackup');
  await escolherBackup(page, arquivo);
  const rec = page.waitForEvent('framenavigated', {predicate: f => f === page.mainFrame(), timeout: 60000}); await page.locator('#apFullBackup [data-restore]').click(); await rec;
  await page.waitForFunction(() => typeof APTeacherSync === 'object' && !!document.getElementById('moreTeacherSync'), null, {timeout: 60000}); }
const ids = (a, k) => (a[k] || []).map(x => x.id).sort().join(',');
const semear = (ctx) => comAppFechado(ctx, ({DB_KEY, AVAL, S, AV0}) => { localStorage.setItem(DB_KEY, JSON.stringify(S)); localStorage.setItem(AVAL, JSON.stringify(AV0));
  return new Promise(res => { const q = indexedDB.open('__teste_v2', 2); q.onsuccess = () => { q.result.close(); res(); }; }); }, {DB_KEY, AVAL, S: S1(), AV0});
// Apaga com as funções reais do app (a confirmação do navegador é aceita).
const apagarFicha = (page, pid) => page.evaluate(id => { workoutStudentId = state.workoutPlans.find(p => p.id === id).studentId; deleteArchivedWorkoutPlan(id, true); return !state.workoutPlans.some(p => p.id === id); }, pid);
const excluirAluno = (page, sid) => page.evaluate(id => { deleteStudent(id); return !state.students.some(s => s.id === id); }, sid);

async function preparar(browser, html, rot) {
  const c = conta(), erros = [], ctx = await contexto(browser, html, c); await semear(ctx);
  let page = await abrirApp(ctx, erros);
  const r1 = await sincronizar(page); conferir(rot + ': primeira sincronização envia a agenda', /vinculada/.test(r1.texto), JSON.stringify(r1));
  const arquivo = await baixarBackup(page);
  return {c, ctx, page, erros, arquivo};
}
// A: apagou DEPOIS do backup e sincronizou antes de restaurar (o caso do limite 1 do 1.12.383).
async function cenarioSincronizado(browser, html) {
  const x = await preparar(browser, html, 'A'), {c, ctx, erros} = x; let {page} = x;
  conferir('A: ficha apagada pela função real do app', await apagarFicha(page, 'f-ficha2'));
  const r2 = await sincronizar(page); conferir('A: a exclusão é sincronizada', /vinculada|enviada/.test(r2.texto), JSON.stringify(r2));
  const s = c.atual.snapshot.agenda;
  conferir('A: a conta recebeu as marcas (ficha e treino feito)', !!s.deletedMarks?.workoutPlans?.['f-ficha2'] && !!s.deletedMarks?.workoutExecutions?.['f-ex-2'], JSON.stringify(s.deletedMarks));
  // depois do backup, dado legítimo novo (pagamento, treino feito)
  await page.evaluate(() => { state.payments.unshift({id: 'f-pg-novo', studentId: 'f-ana', studentName: 'Ana Fictícia', dueDate: '2026-12-16', paidAt: '2026-12-16', amount: '150,00', method: 'pix'}); state.workoutExecutions.push({id: 'f-ex-novo', studentId: 'f-ana', planId: 'f-ficha', date: '2026-12-16'}); save(); });
  await sincronizar(page);
  await restaurar(page, x.arquivo);
  const aposRestaurar = await ler(page);
  conferir('A: depois de restaurar, a agenda do aparelho já não traz a ficha apagada (o espelho local a retira)', !ids(aposRestaurar.agenda, 'workoutPlans').includes('f-ficha2'), ids(aposRestaurar.agenda, 'workoutPlans'));
  const r3 = await sincronizar(page); conferir('A: sincronizar o backup restaurado termina vinculado', /vinculada/.test(r3.texto), JSON.stringify(r3));
  const a = c.atual.snapshot.agenda, local = (await ler(page)).agenda;
  for (const [rot, ag] of [['conta', a], ['aparelho', local]]) {
    conferir('A ' + rot + ': a ficha apagada não voltou', ids(ag, 'workoutPlans') === 'f-ficha,f-ficha-b', ids(ag, 'workoutPlans'));
    conferir('A ' + rot + ': o treino feito da ficha apagada não voltou e os legítimos ficam', ids(ag, 'workoutExecutions') === 'f-ex-1,f-ex-b,f-ex-novo', ids(ag, 'workoutExecutions'));
    conferir('A ' + rot + ': pagamentos legítimos intactos (inclusive o novo)', ids(ag, 'payments') === 'f-pg-1,f-pg-b1,f-pg-b2,f-pg-novo', ids(ag, 'payments'));
  }
  conferir('A: valores dos pagamentos não mudaram', JSON.stringify(a.payments.filter(p => p.id !== 'f-pg-novo').map(p => [p.id, p.amount]).sort()) === JSON.stringify([['f-pg-1', '150,00'], ['f-pg-b1', '200,00'], ['f-pg-b2', '200,00']]), JSON.stringify(a.payments.map(p => [p.id, p.amount])));
  conferir('A: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// B: apagou DEPOIS do backup e NÃO sincronizou: o espelho fora do backup protege a exclusão que ainda só existe neste aparelho.
async function cenarioNaoSincronizado(browser, html) {
  const x = await preparar(browser, html, 'B'), {c, ctx, erros} = x; let {page} = x;
  await apagarFicha(page, 'f-ficha2'); const espelho = await page.evaluate(k => localStorage.getItem(k), ESPELHO);
  conferir('B: a marca fica no espelho local fora do backup', /f-ficha2/.test(espelho || ''), String(espelho));
  await restaurar(page, x.arquivo);
  const depois = await ler(page);
  conferir('B: depois de restaurar, a exclusão ainda não sincronizada continua valendo no aparelho', !ids(depois.agenda, 'workoutPlans').includes('f-ficha2') && !ids(depois.agenda, 'workoutExecutions').includes('f-ex-2'), ids(depois.agenda, 'workoutPlans') + ' / ' + ids(depois.agenda, 'workoutExecutions'));
  await sincronizar(page);
  conferir('B: a conta também não recebe a ficha de volta', ids(c.atual.snapshot.agenda, 'workoutPlans') === 'f-ficha,f-ficha-b', ids(c.atual.snapshot.agenda, 'workoutPlans'));
  conferir('B: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// C: pagamentos e Financeiro nunca são tocados: nenhuma tela apaga um pagamento isolado e a exclusão de aluno usa o motor de exclusão
// definitiva (já protegido e testado no emulador). Uma marca de pagamento (forjada ou futura) é ignorada.
async function cenarioPagamentos(browser, html) {
  const c = conta(), erros = [], ctx = await contexto(browser, html, c); await semear(ctx);
  await comAppFechado(ctx, ({k}) => localStorage.setItem(k, JSON.stringify({payments: {'f-pg-1': '2026-12-10T00:00:00.000Z', 'f-pg-b1': '2026-12-10T00:00:00.000Z'}, workoutPlans: {}})), {k: ESPELHO});
  const page = await abrirApp(ctx, erros); const a = (await ler(page)).agenda;
  conferir('C: marca de pagamento no espelho é ignorada: todos os pagamentos continuam, com os mesmos valores', JSON.stringify(a.payments.map(p => [p.id, p.amount]).sort()) === JSON.stringify([['f-pg-1', '150,00'], ['f-pg-b1', '200,00'], ['f-pg-b2', '200,00']]), JSON.stringify(a.payments.map(p => [p.id, p.amount])));
  await sincronizar(page); conferir('C: e a conta recebe os pagamentos todos', ids(c.atual.snapshot.agenda, 'payments') === 'f-pg-1,f-pg-b1,f-pg-b2', ids(c.atual.snapshot.agenda, 'payments'));
  conferir('C: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// E1: avaliações, pelo botão real "Apagar avaliação" da página das avaliações: a marca é gravada depois da exclusão.
async function cenarioAvaliacaoTela(browser, htmlAv) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR'}), erros = [];
  await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith('https://t.local/')) return r.fulfill({contentType: 'text/html', body: u.includes('vazio') ? '<!doctype html><title>v</title>' : htmlAv}); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message.slice(0, 200))); p.on('dialog', d => d.accept().catch(() => {}));
  await p.goto('https://t.local/?vazio'); await p.evaluate(({S, AV0}) => { localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(S)); localStorage.setItem('tiago-lima-avaliacoes-v1', JSON.stringify(AV0)); }, {S: S1(), AV0});
  await p.goto('https://t.local/', {waitUntil: 'domcontentloaded'}); await p.locator('[data-client]').first().waitFor({timeout: 30000}).catch(() => {});
  await p.evaluate(() => new Promise((res, rej) => { const q = indexedDB.open('tiago-lima-avaliacoes-v1'); q.onsuccess = () => { const db = q.result, tx = db.transaction('records', 'readwrite'); tx.objectStore('records').put(JSON.parse(localStorage.getItem('tiago-lima-avaliacoes-v1')), 'workspace'); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); }; q.onerror = () => rej(q.error); }));
  await p.reload({waitUntil: 'domcontentloaded'}); await p.locator('[data-client]').first().click({timeout: 30000}); await p.locator('[data-delete-assessment="f-av-2"]').first().waitFor({timeout: 30000});
  await p.locator('[data-delete-assessment="f-av-2"]').first().click();
  await p.waitForFunction(k => !!localStorage.getItem(k) || document.querySelectorAll('[data-delete-assessment]').length === 1, ESPELHO, {timeout: 30000}).catch(() => {});
  await p.waitForFunction(() => document.querySelectorAll('[data-delete-assessment]').length === 1, null, {timeout: 30000}).catch(() => {});
  const r = await p.evaluate(k => ({m: localStorage.getItem(k), restam: [...document.querySelectorAll('[data-delete-assessment]')].map(b => b.dataset.deleteAssessment)}), ESPELHO);
  conferir('E1: apagar a avaliação pelo botão real grava a marca com a data (fora do backup)', /"f-av-2":"20\d\d-/.test(r.m || ''), String(r.m));
  conferir('E1: a outra avaliação continua e a apagada some da lista', r.restam.join() === 'f-av-1', r.restam.join());
  conferir('E1: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// E2: a avaliação apagada (marca no espelho) não volta pela restauração de um backup antigo nem para a conta.
async function cenarioAvaliacaoRestaurada(browser, html) {
  const x = await preparar(browser, html, 'E2'), {c, ctx, erros} = x; await x.page.close();
  await comAppFechado(ctx, ({AVAL, k}) => { localStorage.setItem(k, JSON.stringify({assessments: {'f-av-2': '2026-12-18T00:00:00.000Z'}}));
    return new Promise((res, rej) => { const q = indexedDB.open(AVAL); q.onsuccess = () => { const db = q.result, tx = db.transaction('records', 'readwrite'), s = tx.objectStore('records'), g = s.get('workspace');
      g.onsuccess = () => { const w = g.result; w.clients[0].assessments = w.clients[0].assessments.filter(a => a.id !== 'f-av-2'); s.put(w, 'workspace'); }; tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); }; q.onerror = () => rej(q.error); }); }, {AVAL, k: ESPELHO});
  let page = await abrirApp(ctx, erros); await restaurar(page, x.arquivo);
  const r = await sincronizar(page); conferir('E2: sincronizar depois de restaurar termina vinculado', /vinculada/.test(r.texto), JSON.stringify(r));
  const av = c.atual.snapshot.assessments.clients[0].assessments.map(a => a.id).join();
  conferir('E2: a avaliação apagada não volta para a conta e a legítima fica', av === 'f-av-1', av);
  conferir('E2: a conta recebeu a marca da avaliação', !!c.atual.snapshot.agenda.deletedMarks?.assessments?.['f-av-2'], JSON.stringify(c.atual.snapshot.agenda.deletedMarks));
  conferir('E2: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// D: falha ao gravar a exclusão (armazenamento cheio): nenhuma marca, nada some.
async function cenarioFalhaGravar(browser, html) {
  const c = conta(), erros = [], ctx = await contexto(browser, html, c); await semear(ctx); const page = await abrirApp(ctx, erros);
  await page.evaluate(() => { const g = Storage.prototype.setItem; window.__g = g; Storage.prototype.setItem = function (k, v) { if (k === 'agendaPersonalTL_v1') throw new DOMException('cheio', 'QuotaExceededError'); return g.call(this, k, v); }; });
  const sumiu = await apagarFicha(page, 'f-ficha2').catch(() => 'erro');
  await page.evaluate(() => { Storage.prototype.setItem = window.__g; });
  const espelho = await page.evaluate(k => localStorage.getItem(k), ESPELHO);
  conferir('D: com o salvamento falhando, a ficha continua e nenhuma marca é gravada', sumiu === false && !espelho && (await ler(page)).agenda.workoutPlans.some(p => p.id === 'f-ficha2'), JSON.stringify({sumiu, espelho}));
  await ctx.close();
}
async function roteiro(browser, html, htmlAv) {
  const passo = async (nome, f) => { let t; try { await Promise.race([f(), new Promise((_, rej) => { t = setTimeout(() => rej(Error('tempo esgotado (180 s)')), 180000); })]); } catch (e) { conferir(nome + ': roteiro completo', false, e.message.split('\n')[0]); } finally { clearTimeout(t); } };
  await passo('A', () => cenarioSincronizado(browser, html)); await passo('B', () => cenarioNaoSincronizado(browser, html)); await passo('C', () => cenarioPagamentos(browser, html)); await passo('D', () => cenarioFalhaGravar(browser, html));
  await passo('E1', () => cenarioAvaliacaoTela(browser, htmlAv)); await passo('E2', () => cenarioAvaliacaoRestaurada(browser, html));
}
if (require.main === module) (async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8')), controle = lerControle();
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-features=NetworkPrediction', '--dns-prefetch-dis' + 'able'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version); await roteiro(browser, pacote.files['professor.html'], pacote.files['avaliacoes.html']);
    if (!process.argv.includes('--sem-controle')) { const reais = falhas; mudo = true; falhas = 0; await roteiro(browser, controle.files['professor.html'], controle.files['avaliacoes.html']); const ctl = falhas; mudo = false; falhas = reais;
      console.log('Controle: página do professor do ' + controle.version + ' (sem as marcas)'); conferir('controle: no ' + controle.version + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0); }
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

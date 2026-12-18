'use strict';
// Investigação (não é teste de aprovação da proteção): o que acontece com as marcas de exclusão do 1.12.388 quando OUTRO aparelho do
// mesmo professor ainda roda uma versão anterior (a referência 1.12.382, sem as marcas). Dados e conta FICTÍCIOS, sem rede.
//   V1  o aparelho antigo só sincroniza (sem restaurar): as marcas continuam na conta?
//   V2  o aparelho antigo restaura um backup feito ANTES da exclusão e sincroniza: a ficha volta? as marcas somem da conta?
//   V3  depois do V2, o aparelho novo (com o espelho local) sincroniza: a ficha sai de novo e as marcas voltam para a conta?
//   V4  um terceiro aparelho novo SEM espelho (instalação nova) depois do V2: a ficha apagada volta para ele?
// O roteiro registra o comportamento observado e reprova só se ele mudar em relação ao documentado no relatório da integração.
// Uso: node equipe/testes/navegador/integracao-388/versao-antiga-chrome.cjs [pacote]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const H = require('../backup-base-sincronizacao-383/backup-base-chrome.cjs');
const {contexto, abrirApp, comAppFechado, ler, exportarBackup, escolherBackup, DB_KEY, AVAL} = H;
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const G = require(path.join(root, 'tools/gerar-388.cjs'));
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, G.ARQUIVO);
let falhas = 0;
const registrar = (nome, observado, esperado) => { const ok = JSON.stringify(observado) === JSON.stringify(esperado); console.log((ok ? 'OK ' : 'MUDOU ') + nome + ' -> ' + JSON.stringify(observado) + (ok ? '' : ' (documentado: ' + JSON.stringify(esperado) + ')')); if (!ok) falhas++; };
function conta() {
  const c = {atual: null};
  c.rota = async route => { const q = route.request(), m = q.method(), json = (s, b) => route.fulfill({status: s, contentType: 'application/json', body: JSON.stringify(b)}).catch(() => {});
    if (m === 'GET') return json(200, c.atual ? {available: true, revision: c.atual.revision, snapshot: c.atual.snapshot} : {available: false});
    if (m !== 'POST') return route.abort();
    const b = JSON.parse(q.postData()); if ((b.baseRevision ?? null) !== (c.atual?.revision ?? null)) return json(409, {error: 'Outro aparelho enviou mudanças.'});
    c.atual = {revision: crypto.randomUUID(), snapshot: b.snapshot}; return json(200, {saved: true, revision: c.atual.revision}); };
  return c;
}
const S1 = {students: [{id: 'f-ana', name: 'Ana Fictícia', studentType: 'online'}], lessons: [], payments: [],
  workoutPlans: [{id: 'f-ficha', studentId: 'f-ana', name: 'Treino A', days: []}, {id: 'f-ficha2', studentId: 'f-ana', name: 'Treino B', days: []}],
  workoutExecutions: [{id: 'f-ex-2', studentId: 'f-ana', planId: 'f-ficha2', date: '2026-12-02'}]};
const AV0 = {clients: []};
const abrirItem = (page, item, janela) => page.evaluate(({item, janela}) => { const b = document.getElementById(item), d = () => document.getElementById(janela)?.open; for (let i = 0; i < 2 && !d(); i++) b.click(); if (!d()) throw Error('o item ' + item + ' não abriu ' + janela); }, {item, janela});
const fim = page => page.waitForFunction(() => { const c = document.getElementById('apTeacherSync'); if (!c || APTeacherSync.status().busy) return false; const t = c.querySelector('p').textContent;
  return c.dataset.kind === 'conflict' || c.dataset.kind === 'error' || /^Agenda vinculada|^Agenda enviada|^Outra janela/.test(t) ? {kind: c.dataset.kind, texto: t} : false; }, null, {timeout: 60000}).then(h => h.jsonValue());
const diagnostico = page => page.evaluate(() => ({status: (() => { try { return APTeacherSync.status(); } catch (e) { return String(e); } })(),
  janela: !!document.getElementById('apTeacherSyncDialog')?.open, cartao: document.getElementById('apTeacherSync')?.dataset.kind || '', texto: document.querySelector('#apTeacherSync p')?.textContent || '',
  botoes: [...document.querySelectorAll('#apTeacherSync .teacher-sync-actions button')].map(b => ({texto: b.textContent.trim(), desabilitado: b.disabled, visivel: b.offsetParent !== null})),
  online: navigator.onLine, webLocks: !!navigator.locks, oculto: document.hidden, agora: new Date().toISOString()}));
async function sincronizar(page) { const botao = page.locator('#apTeacherSync .teacher-sync-actions button').first();
  // a janela pode ter sido aberta e fechada pela sincronização automática ao recarregar: reabre até o botão ficar visível
  for (let i = 0; i < 3 && !await botao.isVisible(); i++) { if (!await page.evaluate(() => document.getElementById('apTeacherSyncDialog')?.open)) await abrirItem(page, 'moreTeacherSync', 'apTeacherSyncDialog'); await botao.waitFor({state: 'visible', timeout: 10000}).catch(() => {}); }
  // Diagnóstico (ordem complementar de 18/12, item 8): o mesmo prazo de 30 s do clique, mas, se o botão não ficar disponível, a falha
  // diz por quê (sincronização em andamento, botão desabilitado ou escondido, janela, texto do cartão), em vez de só "Timeout".
  const pronto = await page.waitForFunction(() => { const b = document.querySelector('#apTeacherSync .teacher-sync-actions button');
    return !!b && !b.disabled && b.offsetParent !== null && !APTeacherSync.status().busy; }, null, {timeout: 30000}).then(() => true, () => false);
  if (!pronto) throw Error('DIAGNÓSTICO: botão Sincronizar indisponível por 30 s: ' + JSON.stringify(await diagnostico(page)));
  await botao.click(); let r = await fim(page);
  if (r.kind === 'conflict') { await page.locator('#apTeacherSync .teacher-sync-actions button').first().click(); await page.locator('#apTeacherSyncReview [data-choice="remote"]').click(); r = await fim(page); } return r; }
async function restaurar(page, arquivo) { await abrirItem(page, 'moreFullBackup', 'apFullBackup'); await escolherBackup(page, arquivo);
  const rec = page.waitForEvent('framenavigated', {predicate: f => f === page.mainFrame(), timeout: 60000}); await page.locator('#apFullBackup [data-restore]').click(); await rec;
  await page.waitForFunction(() => typeof APTeacherSync === 'object' && !!document.getElementById('moreTeacherSync'), null, {timeout: 60000}); }
const aparelho = async (browser, html, c, semente) => { const erros = [], ctx = await contexto(browser, html, c);
  if (semente) await comAppFechado(ctx, ({DB_KEY, AVAL, S, AV0}) => { localStorage.setItem(DB_KEY, JSON.stringify(S)); localStorage.setItem(AVAL, JSON.stringify(AV0)); }, {DB_KEY, AVAL, S: semente, AV0});
  return {ctx, erros, page: await abrirApp(ctx, erros)}; };
const fichas = ag => (ag?.workoutPlans || []).map(p => p.id).sort().join(',');
const marcas = ag => Object.keys(ag?.deletedMarks?.workoutPlans || {}).sort().join(',');

(async () => {
  const novo = JSON.parse(fs.readFileSync(pacoteArq, 'utf8')).files['professor.html'];
  const ref = L.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(root, 'equipe/canonico/manifesto.json'), 'utf8')));
  const antigo = ref.files['professor.html'];
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-features=NetworkPrediction', '--dns-prefetch-dis' + 'able']});
  try {
    console.log('Aparelho novo: 1.12.388 · aparelho antigo: ' + ref.version);
    const c = conta();
    const B = await aparelho(browser, antigo, c, S1); await sincronizar(B.page);            // antigo envia a agenda
    await abrirItem(B.page, 'moreFullBackup', 'apFullBackup'); const backupAntigo = await exportarBackup(B.page); await B.page.keyboard.press('Escape').catch(() => {});
    const A = await aparelho(browser, novo, c, null); await sincronizar(A.page);             // novo recebe a agenda
    await A.page.evaluate(() => { workoutStudentId = 'f-ana'; deleteArchivedWorkoutPlan('f-ficha2', true); }); await sincronizar(A.page);
    registrar('antes: conta depois da exclusão no aparelho novo (fichas | marcas)', [fichas(c.atual.snapshot.agenda), marcas(c.atual.snapshot.agenda)], ['f-ficha', 'f-ficha2']);
    // V1
    await B.page.evaluate(() => { state.students[0].phone = '0000-0000'; save(); }); await sincronizar(B.page);
    registrar('V1: aparelho antigo edita outra coisa e sincroniza (fichas | marcas na conta)', [fichas(c.atual.snapshot.agenda), marcas(c.atual.snapshot.agenda)], ['f-ficha', 'f-ficha2']);
    // V2
    await restaurar(B.page, backupAntigo); await sincronizar(B.page);
    registrar('V2: aparelho antigo restaura backup de antes da exclusão e sincroniza (fichas | marcas na conta)', [fichas(c.atual.snapshot.agenda), marcas(c.atual.snapshot.agenda)], ['f-ficha,f-ficha2', '']);
    // V4 (antes do V3, para ver a conta como o aparelho antigo a deixou)
    const C = await aparelho(browser, novo, c, null); await sincronizar(C.page);
    registrar('V4: aparelho novo instalado agora, sem espelho (fichas no aparelho)', fichas((await ler(C.page)).agenda), 'f-ficha,f-ficha2');
    await C.ctx.close();
    // V3
    await A.page.reload({waitUntil: 'domcontentloaded'}); await A.page.waitForFunction(() => typeof APTeacherSync === 'object' && !!document.getElementById('moreTeacherSync'), null, {timeout: 60000});
    await sincronizar(A.page);
    registrar('V3: aparelho novo com espelho sincroniza depois (fichas | marcas na conta)', [fichas(c.atual.snapshot.agenda), marcas(c.atual.snapshot.agenda)], ['f-ficha', 'f-ficha2']);
    registrar('sem erro de JavaScript nos aparelhos novo e antigo', [A.erros.length, B.erros.length], [0, 0]);
    await A.ctx.close(); await B.ctx.close();
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: O COMPORTAMENTO MUDOU (' + falhas + ')' : 'RESULTADO: comportamento igual ao documentado'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Teste no Chromium do 1.12.387 (trava da sincronização com Web Locks). Dados FICTÍCIOS, conta fictícia no próprio teste, nenhuma
// rede. Várias janelas da mesma agenda no mesmo navegador (mesmo armazenamento e mesmas travas), botão real "Sincronizar agora".
// CONTROLE: o mesmo roteiro na página do 1.12.383 (só o lease de 3 min) precisa reprovar.
// Uso: node equipe/testes/navegador/trava-web-locks-387/trava-chrome.cjs [pacote]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const H = require('../backup-base-sincronizacao-383/backup-base-chrome.cjs');
const {contexto, abrirApp, comAppFechado, S0, AV0, DB_KEY, AVAL} = H;
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.387-Sincronizacao-Sem-Espera-Ao-Fechar-Para-Revisar.agenda.json');
const controleArq = path.join(root, 'AgendaPersonal-1.12.383-Backup-Restaurado-Nao-Apaga-Conta-Para-Revisar.agenda.json');
// Controle: o 1.12.383 (só o lease) quando está na raiz; senão a referência do manifesto (também só o lease).
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const lerControle = () => fs.existsSync(controleArq) ? JSON.parse(fs.readFileSync(controleArq, 'utf8')) : L.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(root, 'equipe/canonico/manifesto.json'), 'utf8')));
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', BANCO = 'agenda-teacher-sync-' + T;
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 400))); if (!ok) falhas++; return ok; };
// Conta fictícia com porta: c.segurar = true deixa a consulta (GET) parada até c.soltar(); c.cair = n derruba as próximas n consultas.
function conta() {
  const c = {atual: null, log: [], segurar: false, cair: 0, parados: []};
  const responder = (route, q) => { const m = q.method(), json = (s, b) => route.fulfill({status: s, contentType: 'application/json', body: JSON.stringify(b)}).catch(() => {});
    if (m === 'GET') return json(200, c.atual ? {available: true, revision: c.atual.revision, snapshot: c.atual.snapshot} : {available: false});
    const b = JSON.parse(q.postData()); if ((b.baseRevision ?? null) !== (c.atual?.revision ?? null)) return json(409, {error: 'Outro aparelho enviou mudanças.'});
    c.atual = {revision: crypto.randomUUID(), snapshot: b.snapshot}; return json(200, {saved: true, revision: c.atual.revision}); };
  c.rota = async route => { const q = route.request(), m = q.method(); c.log.push(m);
    if (m === 'GET' && c.cair > 0) { c.cair--; return route.abort('internetdisconnected').catch(() => {}); }
    if (m === 'GET' && c.segurar) { c.parados.push(() => responder(route, q)); return; }
    if (m === 'GET' || m === 'POST') return responder(route, q); return route.abort(); };
  c.soltar = () => { c.segurar = false; const p = c.parados.splice(0); p.forEach(f => f()); };
  return c;
}
const abrirItem = (page, item, janela) => page.evaluate(({item, janela}) => { const b = document.getElementById(item), d = () => document.getElementById(janela)?.open; for (let i = 0; i < 2 && !d(); i++) b.click(); if (!d()) throw Error('o item ' + item + ' não abriu ' + janela); }, {item, janela});
async function tocar(page) { if (!await page.evaluate(() => document.getElementById('apTeacherSyncDialog')?.open)) await abrirItem(page, 'moreTeacherSync', 'apTeacherSyncDialog'); await page.locator('#apTeacherSync .teacher-sync-actions button').first().click(); }
const estado = page => page.evaluate(() => ({busy: APTeacherSync.status().busy, texto: document.querySelector('#apTeacherSync p')?.textContent || '', kind: document.getElementById('apTeacherSync')?.dataset.kind || ''}));
const fim = page => page.waitForFunction(() => { const c = document.getElementById('apTeacherSync'); if (!c || APTeacherSync.status().busy) return false; const t = c.querySelector('p').textContent;
  return c.dataset.kind === 'error' || /^Agenda vinculada|^Agenda enviada|^Outra janela/.test(t) ? {kind: c.dataset.kind, texto: t} : false; }, null, {timeout: 60000}).then(h => h.jsonValue());
const ocupado = page => page.waitForFunction(() => APTeacherSync.status().busy, null, {timeout: 30000});
const semear = ctx => comAppFechado(ctx, ({DB_KEY, AVAL, S0, AV0}) => { localStorage.setItem(DB_KEY, JSON.stringify(S0)); localStorage.setItem(AVAL, JSON.stringify(AV0));
  return new Promise(res => { const q = indexedDB.open('__teste_v2', 2); q.onsuccess = () => { q.result.close(); res(); }; }); }, {DB_KEY, AVAL, S0, AV0});
const gravarLease = (ctx, lease) => comAppFechado(ctx, ({BANCO, lease}) => new Promise((res, rej) => { const q = indexedDB.open(BANCO, 1); q.onupgradeneeded = () => { if (!q.result.objectStoreNames.contains('sync')) q.result.createObjectStore('sync'); };
  q.onsuccess = () => { const db = q.result, tx = db.transaction('sync', 'readwrite'); tx.objectStore('sync').put({...lease, until: Date.now() + 170000}, 'lease'); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); }; q.onerror = () => rej(q.error); }), {BANCO, lease});
async function novo(browser, html, opcoes = {}) { const c = conta(), erros = [], ctx = await contexto(browser, html, c); if (opcoes.semLocks) await ctx.addInitScript(() => { try { delete Navigator.prototype.locks; } catch (_) {} try { Object.defineProperty(navigator, 'locks', {value: undefined}); } catch (_) {} }); await semear(ctx); return {c, ctx, erros}; }

// W1: fechamento inesperado no meio da sincronização: a próxima janela começa na hora (sem esperar 3 min).
async function cenarioFechamento(browser, html) {
  const {c, ctx, erros} = await novo(browser, html);
  const a = await abrirApp(ctx, erros); c.segurar = true; await tocar(a); await ocupado(a);
  await a.close(); c.parados.splice(0); c.segurar = false; // janela fechada com a consulta pendente: ninguém solta o lease
  const b = await abrirApp(ctx, erros), t0 = Date.now(); await tocar(b); const r = await fim(b);
  conferir('W1: depois de fechar a janela no meio da sincronização, a próxima termina vinculada na hora', /vinculada/.test(r.texto) && Date.now() - t0 < 30000, JSON.stringify(r));
  conferir('W1: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// W2: outra janela viva sincronizando NÃO é interrompida; a segunda espera e consegue depois.
async function cenarioJanelaAtiva(browser, html) {
  const {c, ctx, erros} = await novo(browser, html);
  const a = await abrirApp(ctx, erros), b = await abrirApp(ctx, erros);
  c.segurar = true; await tocar(a); await ocupado(a);
  await tocar(b); const rb = await fim(b);
  conferir('W2: com outra janela sincronizando, a segunda não entra (Outra janela está sincronizando)', /^Outra janela/.test(rb.texto), JSON.stringify(rb));
  conferir('W2: a primeira continua sincronizando (não foi interrompida)', (await estado(a)).busy === true, JSON.stringify(await estado(a)));
  c.soltar(); const ra = await fim(a);
  conferir('W2: a primeira termina vinculada', /vinculada/.test(ra.texto), JSON.stringify(ra));
  await tocar(b); const rb2 = await fim(b);
  conferir('W2: depois que a primeira termina, a segunda sincroniza normalmente', /vinculada/.test(rb2.texto), JSON.stringify(rb2));
  conferir('W2: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// W3: toques simultâneos em duas janelas: só uma fala com a conta por vez.
async function cenarioSimultaneo(browser, html) {
  const {c, ctx, erros} = await novo(browser, html);
  const a = await abrirApp(ctx, erros), b = await abrirApp(ctx, erros); c.segurar = true;
  await Promise.all([tocar(a), tocar(b)]);
  await Promise.race([ocupado(a), ocupado(b)]);
  const [ea, eb] = [await estado(a), await estado(b)];
  const gets = c.log.filter(m => m === 'GET').length; // a consulta parada já conta ao chegar
  c.soltar(); const [ra, rb] = await Promise.all([fim(a), fim(b)]);
  const vinculadas = [ra, rb].filter(r => /vinculada/.test(r.texto)).length, recusadas = [ra, rb].filter(r => /^Outra janela/.test(r.texto)).length;
  conferir('W3: toques ao mesmo tempo: uma janela sincroniza e a outra é avisada; nenhuma consulta dupla', vinculadas === 1 && recusadas === 1 && gets === 1, JSON.stringify({ra, rb, gets, ea, eb}));
  conferir('W3: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// W4: perda de conexão durante a consulta: aviso de erro, trava solta, nova tentativa imediata funciona.
async function cenarioConexao(browser, html) {
  const {c, ctx, erros} = await novo(browser, html);
  const a = await abrirApp(ctx, erros); c.cair = 1; await tocar(a); const r1 = await fim(a);
  conferir('W4: sem internet, a sincronização para com aviso de erro', r1.kind === 'error', JSON.stringify(r1));
  await tocar(a); const r2 = await fim(a);
  conferir('W4: a nova tentativa logo em seguida funciona (a trava foi solta)', /vinculada/.test(r2.texto), JSON.stringify(r2));
  const presas = await a.evaluate(async () => navigator.locks ? (await navigator.locks.query()).held.length : 0);
  conferir('W4: nenhuma trava do navegador fica presa depois de terminar', presas === 0, String(presas));
  conferir('W4: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// W5: lease deixado por uma versão anterior (sem wl): respeitado como antes; lease de janela desta versão (wl) que morreu: assumido.
async function cenarioLeases(browser, html) {
  let {c, ctx, erros} = await novo(browser, html);
  await gravarLease(ctx, {holder: 'janela-versao-anterior'}); let a = await abrirApp(ctx, erros); await tocar(a); let r = await fim(a);
  conferir('W5: lease de uma versão anterior (sem a trava do navegador) é respeitado até vencer', /^Outra janela/.test(r.texto), JSON.stringify(r)); await ctx.close();
  ({c, ctx, erros} = await novo(browser, html));
  await gravarLease(ctx, {holder: 'janela-morta-desta-versao', wl: true}); a = await abrirApp(ctx, erros); await tocar(a); r = await fim(a);
  conferir('W5: lease de uma janela desta versão que morreu (wl) é assumido na hora', /vinculada/.test(r.texto), JSON.stringify(r));
  conferir('W5: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
// W6: navegador sem navigator.locks: comportamento antigo (só o lease), sem erro.
async function cenarioSemLocks(browser, html) {
  let {c, ctx, erros} = await novo(browser, html, {semLocks: true});
  let a = await abrirApp(ctx, erros);
  conferir('W6: o ambiente do teste está sem navigator.locks', await a.evaluate(() => !globalThis.navigator?.locks?.request));
  await tocar(a); let r = await fim(a); conferir('W6: sem a trava do navegador, sincroniza normalmente pelo lease', /vinculada/.test(r.texto), JSON.stringify(r));
  await tocar(a); r = await fim(a); conferir('W6: e de novo, na mesma janela', /vinculada/.test(r.texto), JSON.stringify(r)); await ctx.close();
  ({c, ctx, erros} = await novo(browser, html, {semLocks: true}));
  await gravarLease(ctx, {holder: 'outra-janela', wl: true}); a = await abrirApp(ctx, erros); await tocar(a); r = await fim(a);
  conferir('W6: sem a trava do navegador, um lease válido de outra janela é respeitado (alternativa segura)', /^Outra janela/.test(r.texto), JSON.stringify(r));
  conferir('W6: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
async function roteiro(browser, html) {
  const passo = async (nome, f) => { let t; try { await Promise.race([f(), new Promise((_, rej) => { t = setTimeout(() => rej(Error('tempo esgotado (180 s)')), 180000); })]); } catch (e) { conferir(nome + ': roteiro completo', false, e.message.split('\n')[0]); } finally { clearTimeout(t); } };
  await passo('W1', () => cenarioFechamento(browser, html)); await passo('W2', () => cenarioJanelaAtiva(browser, html)); await passo('W3', () => cenarioSimultaneo(browser, html));
  await passo('W4', () => cenarioConexao(browser, html)); await passo('W5', () => cenarioLeases(browser, html)); await passo('W6', () => cenarioSemLocks(browser, html));
}
if (require.main === module) (async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8')), controle = lerControle();
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9', '--host-resolver-rules=MAP * ~NOTFOUND'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' · Chromium ' + browser.version()); await roteiro(browser, pacote.files['professor.html']);
    if (!process.argv.includes('--sem-controle')) { const reais = falhas; mudo = true; falhas = 0; await roteiro(browser, controle.files['professor.html']); const ctl = falhas; mudo = false; falhas = reais;
      console.log('Controle: página do professor do ' + controle.version + ' (só o lease de 3 min)'); conferir('controle: no ' + controle.version + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0); }
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

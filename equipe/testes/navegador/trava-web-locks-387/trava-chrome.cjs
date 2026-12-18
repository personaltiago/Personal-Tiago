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
  const c = {atual: null, log: [], segurar: false, cair: 0, parados: [], chegadas: [], concorrentes: 0, esperas: [], gravacoes: []};
  const responder = (route, q) => { const m = q.method(), json = (s, b) => route.fulfill({status: s, contentType: 'application/json', body: JSON.stringify(b)}).catch(() => {});
    if (m === 'GET') return json(200, c.atual ? {available: true, revision: c.atual.revision, snapshot: c.atual.snapshot} : {available: false});
    const b = JSON.parse(q.postData()); if ((b.baseRevision ?? null) !== (c.atual?.revision ?? null)) return json(409, {error: 'Outro aparelho enviou mudanças.'});
    c.atual = {revision: crypto.randomUUID(), snapshot: b.snapshot}; return json(200, {saved: true, revision: c.atual.revision}); };
  c.rota = async route => { const q = route.request(), m = q.method(); c.log.push(m);
    if (m === 'GET') { let pagina = null; try { pagina = q.frame().page(); } catch (_) {} // qual janela consultou
      if (c.parados.length) c.concorrentes++; // segunda consulta enquanto a primeira está parada no servidor: detectada na hora
      c.chegadas.push({pagina, t: Date.now()}); for (const w of c.esperas.splice(0)) w(); }
    if (m === 'POST') { try { c.gravacoes.push(JSON.parse(q.postData()).baseRevision ?? null); } catch (_) { c.gravacoes.push('ilegível'); } }
    if (m === 'GET' && c.cair > 0) { c.cair--; return route.abort('internetdisconnected').catch(() => {}); }
    if (m === 'GET' && c.segurar) { c.parados.push(() => responder(route, q)); return; }
    if (m === 'GET' || m === 'POST') return responder(route, q); return route.abort(); };
  c.soltar = () => { c.segurar = false; const p = c.parados.splice(0); p.forEach(f => f()); };
  // Espera, por evento, a n-ésima consulta chegar à conta fictícia; prazo definido antes (sem pausa arbitrária).
  c.esperarConsulta = (n, prazo) => new Promise((res, rej) => { const ok = () => c.chegadas.length >= n;
    if (ok()) return res(c.chegadas[n - 1]); const tm = setTimeout(() => rej(Error('nenhuma consulta ' + n + ' chegou à conta em ' + prazo + ' ms')), prazo);
    const w = () => ok() ? (clearTimeout(tm), res(c.chegadas[n - 1])) : c.esperas.push(w); c.esperas.push(w); });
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
// Correção (18/12/2026, run 50223013358): a versão anterior contava as consultas logo depois de ver "busy" numa janela. O app marca
// busy e mostra "Consultando…" ANTES de abrir o IndexedDB, pegar a trava, ler base e diário e pedir o token; a consulta só sai depois.
// Em máquina lenta a contagem saía 0 (corrida do próprio teste). Agora tudo é medido por eventos: chegada da consulta na conta,
// fim de cada janela, travas do navegador. Prazos fixos abaixo. A exigência continua: exatamente UMA consulta.
const W3_PRAZO_CONSULTA = 30000, W3_PRAZO_FIM = 60000, W3_PRAZO_TRAVA_FECHADA = 10000;
const travasPresas = page => page.isClosed() ? Promise.resolve(0) : page.evaluate(async () => navigator.locks ? (await navigator.locks.query()).held.length : 0);
async function observarSimultaneo(browser, html, opcoes = {}) {
  const {ordem = 'ab', soltarEmMs = 0, cpu = 1, interromper = false, antes = null} = opcoes;
  const {c, ctx, erros} = await novo(browser, html);
  const a = await abrirApp(ctx, erros), b = await abrirApp(ctx, erros), nome = p => p === a ? 'A' : p === b ? 'B' : '?';
  if (cpu > 1) for (const p of [a, b]) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', {rate: cpu});
  if (antes) await antes({a, b, c, ctx});
  const o = {opcoes: {ordem, soltarEmMs, cpu, interromper}, erros};
  try {
    c.segurar = true;
    await Promise.all((ordem === 'ab' ? [a, b] : [b, a]).map(tocar)); // os dois toques ao mesmo tempo
    const primeira = await c.esperarConsulta(1, W3_PRAZO_CONSULTA);       // a consulta chegou de fato e está parada no servidor
    const dono = primeira.pagina === a ? a : primeira.pagina === b ? b : null; o.dono = nome(dono);
    const outra = dono === a ? b : a;
    o.outra = await fim(outra);                                           // a outra janela termina enquanto a consulta está parada
    o.consultasComAPrimeiraParada = c.chegadas.length; o.donoOcupado = (await estado(dono)).busy;
    if (interromper) { await dono.close(); c.parados.splice(0); c.segurar = false; o.donoFim = {kind: 'fechada', texto: 'janela fechada no meio'};
      // O navegador solta a trava da janela fechada quando destrói o documento (assíncrono): espera essa condição, com prazo fixo.
      // A espera roda dentro da outra janela (navigator.locks.query é assíncrono; waitForFunction com função async daria "verdadeiro"
      // na hora, porque uma Promise é verdadeira). Devolve o tempo até a trava sumir, ou null se não sumir no prazo.
      o.travaLiberadaEmMs = await outra.evaluate(async prazo => { const t0 = performance.now();
        while (performance.now() - t0 < prazo) { if ((await navigator.locks.query()).held.length === 0) return Math.round(performance.now() - t0); await new Promise(r => setTimeout(r, 25)); }
        return null; }, W3_PRAZO_TRAVA_FECHADA); }
    else { if (soltarEmMs) await new Promise(r => setTimeout(r, soltarEmMs)); c.soltar(); o.donoFim = await fim(dono); }
    o.consultasTotal = c.chegadas.length; o.concorrentes = c.concorrentes; o.gravacoes = c.gravacoes.slice();
    o.alunosNaConta = c.atual?.snapshot?.agenda?.students?.length ?? null;
    o.travas = await travasPresas(a) + await travasPresas(b);
    await tocar(outra); o.depois = await fim(outra);                       // trava e lease soltos: a outra janela sincroniza de novo
  } catch (e) { o.excecao = e.message.split('\n')[0]; }
  await ctx.close(); return o;
}
// Avaliador puro (também usado nos controles negativos): devolve a lista de problemas encontrados.
function avaliarW3(o) {
  const p = [], vinc = r => /^Agenda vinculada|^Agenda enviada/.test(r?.texto || ''), recusa = r => /^Outra janela/.test(r?.texto || '');
  if (o.excecao) p.push('roteiro interrompido: ' + o.excecao);
  if (!o.dono || o.dono === '?') p.push('não foi possível saber qual janela consultou');
  if (!recusa(o.outra)) p.push('a outra janela não recebeu o aviso "Outra janela está sincronizando" (' + (o.outra?.texto || '—') + ')');
  if (o.consultasComAPrimeiraParada !== 1) p.push('consultas com a primeira parada: ' + o.consultasComAPrimeiraParada + ' (esperado exatamente 1)');
  if (o.concorrentes) p.push(o.concorrentes + ' consulta(s) concorrente(s) detectada(s)');
  if (o.donoOcupado !== true) p.push('a janela que consultou não estava mais sincronizando com a consulta parada');
  if (!o.opcoes?.interromper) {
    if (!vinc(o.donoFim)) p.push('a janela que consultou não terminou vinculada (' + (o.donoFim?.texto || '—') + ')');
    if (o.consultasTotal !== 1) p.push('consultas no total: ' + o.consultasTotal + ' (esperado 1)');
    if (o.gravacoes?.length !== 1 || o.gravacoes[0] !== null) p.push('gravações: ' + JSON.stringify(o.gravacoes) + ' (esperada 1, sobre a conta vazia)');
    if (o.alunosNaConta !== 1) p.push('dados finais da conta: ' + o.alunosNaConta + ' aluno(s) (esperado 1)');
  } else { if (o.consultasTotal !== 1 || o.gravacoes?.length) p.push('janela fechada no meio: consultas ' + o.consultasTotal + ', gravações ' + JSON.stringify(o.gravacoes));
    if (o.travaLiberadaEmMs === null || o.travaLiberadaEmMs === undefined) p.push('a trava da janela fechada não foi solta em ' + W3_PRAZO_TRAVA_FECHADA + ' ms'); }
  if (o.travas !== 0) p.push(o.travas + ' trava(s) do navegador presa(s) no fim');
  if (!vinc(o.depois)) p.push('a nova sincronização depois do fim não passou (' + (o.depois?.texto || '—') + ')');
  if (o.erros?.length) p.push('erro de JavaScript: ' + o.erros.join(' | '));
  return p;
}
async function cenarioSimultaneo(browser, html) {
  const o = await observarSimultaneo(browser, html), p = avaliarW3(o), vinc = r => /vinculada/.test(r?.texto || '');
  conferir('W3: toques ao mesmo tempo: uma janela sincroniza e a outra é avisada; nenhuma consulta dupla', [o.donoFim, o.outra].filter(vinc).length === 1 && /^Outra janela/.test(o.outra?.texto || '') && o.consultasComAPrimeiraParada === 1 && o.consultasTotal === 1 && !o.concorrentes, JSON.stringify(o));
  conferir('W3: a consulta chegou à conta e ficou parada; a outra janela foi recusada sem consultar', o.consultasComAPrimeiraParada === 1 && o.donoOcupado === true && !o.concorrentes, JSON.stringify(o));
  conferir('W3: no fim, 1 consulta, 1 gravação legítima (sobre a conta vazia) e a conta com o aluno', p.filter(x => /consultas no total|gravações|dados finais/.test(x)).length === 0, p.join(' | '));
  conferir('W3: travas soltas no fim e nova sincronização funciona', p.filter(x => /trava|nova sincronização/.test(x)).length === 0, p.join(' | '));
  conferir('W3: sem erro de JavaScript', !o.erros.length, o.erros.join(' | '));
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
module.exports = {observarSimultaneo, avaliarW3, W3_PRAZO_CONSULTA, W3_PRAZO_FIM, lerControle, novo, tocar, estado, fim, ocupado, travasPresas, roteiro};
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

'use strict';
// Teste de integração no Chromium do 1.12.388 (atualização consolidada): as correções juntas, num mesmo roteiro, pelos botões reais.
// Dados e conta FICTÍCIOS, criados no próprio teste; nenhuma rede (só o servidor fictício da conta, interceptado).
//   I1  backup com senha (#328) -> apagar ficha (#329) + pagamento novo -> sincronizar -> restaurar o backup com a senha (#328 + #323)
//       -> sincronizar: a ficha apagada não volta, o pagamento novo fica, o treino com segundos e cargas (#327) volta igual.
//   I2  mesma restauração, mas a sincronização dela é interrompida (janela fechada no meio) e outra janela termina: a trava do
//       navegador (#330) solta na hora e a proteção da restauração (#323) e as marcas (#329) continuam valendo na outra janela.
//   I3  duas janelas: enquanto uma sincroniza o backup restaurado, a outra é avisada e não grava por cima (#330 + #323).
// CONTROLES: o mesmo roteiro precisa reprovar na referência (1.12.382) e no pacote só do #329 (sem senha e sem a trava).
// Uso: node equipe/testes/navegador/integracao-388/integracao-chrome.cjs [pacote] [--sem-controle]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const H = require('../backup-base-sincronizacao-383/backup-base-chrome.cjs');
const {contexto, abrirApp, comAppFechado, ler, exportarBackup, escolherBackup, DB_KEY, AVAL} = H;
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const G = require(path.join(root, 'tools/gerar-388.cjs'));
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, G.ARQUIVO);
const ESPELHO = 'agenda_marcas_exclusao_v1_R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 400))); if (!ok) falhas++; return ok; };

// Conta fictícia com porta: c.segurar = true deixa a consulta (GET) parada até c.soltar() (ou para sempre, se a janela fechar).
function conta() {
  const c = {atual: null, log: [], segurar: false, parados: []};
  const responder = (route, q) => { const m = q.method(), json = (s, b) => route.fulfill({status: s, contentType: 'application/json', body: JSON.stringify(b)}).catch(() => {});
    if (m === 'GET') return json(200, c.atual ? {available: true, revision: c.atual.revision, snapshot: c.atual.snapshot} : {available: false});
    const b = JSON.parse(q.postData()); if ((b.baseRevision ?? null) !== (c.atual?.revision ?? null)) return json(409, {error: 'Outro aparelho enviou mudanças.'});
    c.atual = {revision: crypto.randomUUID(), snapshot: b.snapshot}; return json(200, {saved: true, revision: c.atual.revision}); };
  c.rota = async route => { const q = route.request(), m = q.method(); c.log.push(m);
    if (m === 'GET' && c.segurar) { c.parados.push(() => responder(route, q)); return; }
    if (m === 'GET' || m === 'POST') return responder(route, q); return route.abort(); };
  c.soltar = () => { c.segurar = false; c.parados.splice(0).forEach(f => f()); };
  return c;
}

// Dados fictícios. Um exercício por tempo com os segundos realizados por série (#327) e um convencional com carga.
const P = (id, valor, data) => ({id, studentId: 'f-ana', studentName: 'Ana Fictícia', dueDate: data, paidAt: data, amount: valor, method: 'pix'});
const DIA = {id: 'f-dia', name: 'A', exercises: [{id: 'f-prancha', name: 'Prancha', sets: '3', reps: '40s', load: ''}, {id: 'f-prancha-c', name: 'Prancha com anilha', sets: '2', reps: '30s', load: '10'}, {id: 'f-agach', name: 'Agachamento', sets: '3', reps: '12', load: '20'}]};
const REGISTROS = [{exerciseId: 'f-prancha', rounds: [1, 2, 3], done: [true, true, true], seriesSeconds: [42, 38, 35], loads: ['', '', '']},
  {exerciseId: 'f-prancha-c', rounds: [1, 2], done: [true, true], seriesSeconds: [31, 29], loads: ['10', '12']},
  {exerciseId: 'f-agach', rounds: [1, 2, 3], done: [true, true, true], loads: ['20', '22,5', '25'], reps: ['12', '10', '8']}];
const S1 = () => ({students: [{id: 'f-ana', name: 'Ana Fictícia', studentType: 'online'}], lessons: [],
  workoutPlans: [{id: 'f-ficha', studentId: 'f-ana', name: 'Treino A', days: [DIA]}, {id: 'f-ficha2', studentId: 'f-ana', name: 'Treino B', days: []}],
  payments: [P('f-pg-1', '150,00', '2026-12-01'), P('f-pg-2', '150,00', '2026-11-01')],
  workoutExecutions: [{id: 'f-ex-1', studentId: 'f-ana', planId: 'f-ficha', dayId: 'f-dia', date: '2026-12-01', exerciseRecords: REGISTROS}, {id: 'f-ex-2', studentId: 'f-ana', planId: 'f-ficha2', date: '2026-12-02'}]});
const AV0 = {clients: [{id: 'f-cli', name: 'Ana Fictícia', agendaStudentId: 'f-ana', assessments: [{id: 'f-av-1', date: '2026-12-01', data: {weight: 70}, photos: [], createdAt: '2026-12-01T10:00:00.000Z'}]}]};

const abrirItem = (page, item, janela) => page.evaluate(({item, janela}) => { const b = document.getElementById(item), d = () => document.getElementById(janela)?.open; for (let i = 0; i < 2 && !d(); i++) b.click(); if (!d()) throw Error('o item ' + item + ' não abriu ' + janela); }, {item, janela});
async function tocar(page) { if (!await page.evaluate(() => document.getElementById('apTeacherSyncDialog')?.open)) await abrirItem(page, 'moreTeacherSync', 'apTeacherSyncDialog'); await page.locator('#apTeacherSync .teacher-sync-actions button').first().click(); }
const fim = page => page.waitForFunction(() => { const c = document.getElementById('apTeacherSync'); if (!c || APTeacherSync.status().busy) return false; const t = c.querySelector('p').textContent;
  return c.dataset.kind === 'conflict' || c.dataset.kind === 'error' || /^Agenda vinculada|^Agenda enviada|^Outra janela/.test(t) ? {kind: c.dataset.kind, texto: t} : false; }, null, {timeout: 60000}).then(h => h.jsonValue());
const ocupado = page => page.waitForFunction(() => APTeacherSync.status().busy, null, {timeout: 30000});
async function sincronizar(page) { await tocar(page); let r = await fim(page);
  if (r.kind === 'conflict') { await page.locator('#apTeacherSync .teacher-sync-actions button').first().click(); await page.locator('#apTeacherSyncReview [data-choice="remote"]').click(); r = await fim(page); } return r; }
async function baixarBackup(page) { await abrirItem(page, 'moreFullBackup', 'apFullBackup'); const a = await exportarBackup(page); await page.keyboard.press('Escape').catch(() => {}); return a; }
async function restaurar(page, arquivo) { await abrirItem(page, 'moreFullBackup', 'apFullBackup'); await escolherBackup(page, arquivo);
  const rec = page.waitForEvent('framenavigated', {predicate: f => f === page.mainFrame(), timeout: 60000}); await page.locator('#apFullBackup [data-restore]').click(); await rec;
  await page.waitForFunction(() => typeof APTeacherSync === 'object' && !!document.getElementById('moreTeacherSync'), null, {timeout: 60000}); }
const ids = (a, k) => (a?.[k] || []).map(x => x.id).sort().join(',');
const semear = ctx => comAppFechado(ctx, ({DB_KEY, AVAL, S, AV0}) => { localStorage.setItem(DB_KEY, JSON.stringify(S)); localStorage.setItem(AVAL, JSON.stringify(AV0));
  return new Promise(res => { const q = indexedDB.open('__teste_v2', 2); q.onsuccess = () => { q.result.close(); res(); }; }); }, {DB_KEY, AVAL, S: S1(), AV0});
const apagarFicha = (page, pid) => page.evaluate(id => { workoutStudentId = state.workoutPlans.find(p => p.id === id).studentId; deleteArchivedWorkoutPlan(id, true); return !state.workoutPlans.some(p => p.id === id); }, pid);
const pagamentoNovo = page => page.evaluate(() => { state.payments.unshift({id: 'f-pg-novo', studentId: 'f-ana', studentName: 'Ana Fictícia', dueDate: '2026-12-16', paidAt: '2026-12-16', amount: '150,00', method: 'pix'}); save(); });

// Até o backup restaurado (antes de sincronizá-lo): sincroniza, faz o backup com senha, apaga a ficha, registra pagamento, sincroniza, restaura.
async function ateRestaurar(browser, html, rot) {
  const c = conta(), erros = [], ctx = await contexto(browser, html, c); await semear(ctx);
  const page = await abrirApp(ctx, erros);
  conferir(rot + ': primeira sincronização envia a agenda', /vinculada/.test((await sincronizar(page)).texto));
  const arquivo = await baixarBackup(page), texto = arquivo.toString('utf8');
  conferir(rot + ': o arquivo do backup é criptografado (nenhum nome, pagamento ou segundos legíveis)', !/Ana Fict|f-pg-1|seriesSeconds|Prancha/.test(texto), texto.slice(0, 160));
  conferir(rot + ': ficha apagada pela função real do app', await apagarFicha(page, 'f-ficha2'));
  await pagamentoNovo(page);
  conferir(rot + ': a exclusão e o pagamento novo são sincronizados', /vinculada|enviada/.test((await sincronizar(page)).texto));
  conferir(rot + ': a conta tem as marcas (ficha e treino feito dela)', !!c.atual.snapshot.agenda.deletedMarks?.workoutPlans?.['f-ficha2'] && !!c.atual.snapshot.agenda.deletedMarks?.workoutExecutions?.['f-ex-2'], JSON.stringify(c.atual.snapshot.agenda.deletedMarks));
  await restaurar(page, arquivo);
  return {c, ctx, erros, page};
}
function conferirConta(rot, c, local) {
  for (const [onde, ag] of [['conta', c.atual?.snapshot?.agenda], ['aparelho', local]]) {
    conferir(rot + ' ' + onde + ': a ficha apagada não voltou', ids(ag, 'workoutPlans') === 'f-ficha', ids(ag, 'workoutPlans'));
    conferir(rot + ' ' + onde + ': o treino feito da ficha apagada não voltou; o legítimo fica', ids(ag, 'workoutExecutions') === 'f-ex-1', ids(ag, 'workoutExecutions'));
    conferir(rot + ' ' + onde + ': pagamentos intactos, inclusive o registrado depois do backup', ids(ag, 'payments') === 'f-pg-1,f-pg-2,f-pg-novo', ids(ag, 'payments'));
    const ex = (ag?.workoutExecutions || []).find(e => e.id === 'f-ex-1');
    conferir(rot + ' ' + onde + ': segundos realizados e cargas do treino (tempo, tempo com carga, convencional) voltam iguais', JSON.stringify(ex?.exerciseRecords) === JSON.stringify(REGISTROS), JSON.stringify(ex?.exerciseRecords));
    const fic = (ag?.workoutPlans || []).find(p => p.id === 'f-ficha');
    // o app acrescenta weekday ao abrir a ficha (normalização já existente na referência); os exercícios precisam ficar iguais
    conferir(rot + ' ' + onde + ': a ficha com exercícios por tempo e carga fica igual', fic?.days?.length === 1 && JSON.stringify(fic.days[0].exercises) === JSON.stringify(DIA.exercises), JSON.stringify(fic?.days));
  }
  const pg = (c.atual?.snapshot?.agenda?.payments || []).map(p => [p.id, p.amount]).sort();
  conferir(rot + ': valores dos pagamentos não mudaram', JSON.stringify(pg) === JSON.stringify([['f-pg-1', '150,00'], ['f-pg-2', '150,00'], ['f-pg-novo', '150,00']]), JSON.stringify(pg));
  const av = (c.atual?.snapshot?.assessments?.clients?.[0]?.assessments || []).map(a => a.id).join();
  conferir(rot + ': avaliações intactas', av === 'f-av-1', av);
}
async function cenarioI1(browser, html) {
  const {c, ctx, erros, page} = await ateRestaurar(browser, html, 'I1');
  const r = await sincronizar(page); conferir('I1: sincronizar o backup restaurado termina vinculado', /vinculada/.test(r.texto), JSON.stringify(r));
  conferirConta('I1', c, (await ler(page)).agenda);
  conferir('I1: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
async function cenarioI2(browser, html) {
  const {c, ctx, erros, page} = await ateRestaurar(browser, html, 'I2');
  c.segurar = true; await tocar(page); await ocupado(page);
  await page.close(); c.parados.splice(0); c.segurar = false; // fechada no meio da sincronização do backup restaurado
  const b = await abrirApp(ctx, erros), t0 = Date.now(); const r = await sincronizar(b), dt = Date.now() - t0;
  conferir('I2: a outra janela sincroniza na hora depois do fechamento inesperado (sem esperar 3 min)', /vinculada/.test(r.texto) && dt < 30000, JSON.stringify({r, dt}));
  conferirConta('I2', c, (await ler(b)).agenda);
  conferir('I2: nenhuma trava do navegador fica presa', await b.evaluate(async () => navigator.locks ? (await navigator.locks.query()).held.length === 0 : true));
  conferir('I2: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
async function cenarioI3(browser, html) {
  const {c, ctx, erros, page} = await ateRestaurar(browser, html, 'I3');
  const b = await abrirApp(ctx, erros);
  c.segurar = true; await tocar(page); await ocupado(page);
  await tocar(b); const rb = await fim(b);
  conferir('I3: enquanto a janela restaurada sincroniza, a outra é avisada e não grava por cima', /^Outra janela/.test(rb.texto), JSON.stringify(rb));
  c.soltar(); const ra = await fim(page);
  conferir('I3: a janela restaurada termina vinculada', /vinculada/.test(ra.texto), JSON.stringify(ra));
  const rb2 = await sincronizar(b); conferir('I3: depois, a outra janela sincroniza normalmente', /vinculada/.test(rb2.texto), JSON.stringify(rb2));
  conferirConta('I3', c, (await ler(b)).agenda);
  conferir('I3: sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await ctx.close();
}
async function roteiro(browser, html) {
  const passo = async (nome, f) => { let t; try { await Promise.race([f(), new Promise((_, rej) => { t = setTimeout(() => rej(Error('tempo esgotado (240 s)')), 240000); })]); } catch (e) { conferir(nome + ': roteiro completo', false, e.message.split('\n')[0]); } finally { clearTimeout(t); } };
  await passo('I1', () => cenarioI1(browser, html)); await passo('I2', () => cenarioI2(browser, html)); await passo('I3', () => cenarioI3(browser, html));
}
if (require.main === module) (async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const REF = L.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(root, 'equipe/canonico/manifesto.json'), 'utf8')));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-features=NetworkPrediction', '--dns-prefetch-dis' + 'able'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version); await roteiro(browser, pacote.files['professor.html']);
    if (!process.argv.includes('--sem-controle')) {
      const so329 = G.PASSOS['#329'](G.PASSOS['#323'](REF)); // pacote só do #329 (sobre o #323), sem a senha do #328 e sem a trava do #330
      for (const [nome, pk] of [['referência ' + REF.version, REF], ['só o #329 (sem senha e sem a trava)', so329]]) {
        const reais = falhas; mudo = true; falhas = 0; await roteiro(browser, pk.files['professor.html']); const ctl = falhas; mudo = false; falhas = reais;
        conferir('controle: na ' + nome + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
      }
    }
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

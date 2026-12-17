'use strict';
// Teste no Chromium do 1.12.383 (backup restaurado não apaga dados da conta). Página real do professor, dados fictícios, sem rede.
// Uso: node equipe/testes/navegador/backup-base-sincronizacao-383/backup-base-chrome.cjs [pacote]
// Defeito: com um backup antigo restaurado no MESMO aparelho, a base da reunião (agenda-teacher-sync-{T} / sync / base) era a da
// última sincronização; tocar em Sincronizar apagava da conta o que foi feito depois do backup (firebase/security/test/
// backup-restauracao.test.cjs reproduz no emulador). A reunião abaixo usa o APTeacherSyncModel da própria página e a base que sobra
// no banco depois de abrir o app, exatamente o que a função de sincronizar lê.
// CONTROLE: o mesmo roteiro no 1.12.382 (anterior à mudança, fixo) precisa reprovar.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.383-Backup-Restaurado-Nao-Apaga-Conta-Para-Revisar.agenda.json');
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', BANCO = 'agenda-teacher-sync-' + T, PENDENTE = 'agenda_backup_restored_pending_sync_v1_' + T;
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

// Agendas fictícias: S1 = a do backup; S2 = a da conta depois do backup (pagamento, treino e avaliação novos).
const AG = (pagamentos, treinos) => ({students: [{id: 'f-ana', name: 'Ana Fictícia', studentType: 'online'}], payments: pagamentos, workoutExecutions: treinos, workoutPlans: [{id: 'f-ficha', studentId: 'f-ana', name: 'Treino A'}], lessons: []});
const P1 = {id: 'f-pg-1', studentId: 'f-ana', amount: 150, paidAt: '2026-12-01'}, PN = {id: 'f-pg-depois', studentId: 'f-ana', amount: 150, paidAt: '2026-12-16'};
const E1 = {id: 'f-ex-1', studentId: 'f-ana'}, EN = {id: 'f-ex-depois', studentId: 'f-ana'};
const AV = extra => ({clients: [{id: 'f-cli', agendaStudentId: 'f-ana', evaluations: [{date: '2026-12-01', weight: 70}, ...extra]}]});

async function cenario(browser, html, {pendente, comBanco}) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  // Estado do aparelho depois da última sincronização (base com S2) e do backup restaurado (agenda = S1), antes de reabrir.
  await page.evaluate(async ({BANCO, PENDENTE, pendente, comBanco, base}) => {
    if (comBanco) await new Promise((res, rej) => { const q = indexedDB.open(BANCO, 1); q.onupgradeneeded = () => q.result.createObjectStore('sync');
      q.onsuccess = () => { const tx = q.result.transaction('sync', 'readwrite'), s = tx.objectStore('sync'); s.put(base, 'base'); s.put({holder: 'outra-janela', until: 1}, 'lease'); tx.oncomplete = () => { q.result.close(); res(); }; tx.onerror = () => rej(tx.error); }; q.onerror = () => rej(q.error); });
    if (pendente) localStorage.setItem(PENDENTE, 'true'); else localStorage.removeItem(PENDENTE);
  }, {BANCO, PENDENTE, pendente, comBanco, base: {revision: '11111111-1111-4111-8111-111111111111', snapshot: {agenda: AG([P1, PN], [E1, EN]), assessments: AV([{date: '2026-12-16', weight: 69}])}}});
  await page.reload({waitUntil: 'domcontentloaded', timeout: 90000});
  await page.waitForFunction(() => typeof APTeacherSyncModel === 'object' && typeof blankState === 'function', null, {timeout: 30000});
  await page.waitForTimeout(800);
  const r = await page.evaluate(async ({BANCO, S1, S2}) => {
    const existe = (await indexedDB.databases()).some(d => d.name === BANCO);
    let base = null, lease = null;
    if (existe) await new Promise(res => { const q = indexedDB.open(BANCO); q.onsuccess = () => { const db = q.result; if (!db.objectStoreNames.contains('sync')) { db.close(); return res(); }
      const tx = db.transaction('sync'), s = tx.objectStore('sync'), b = s.get('base'), l = s.get('lease'); tx.oncomplete = () => { base = b.result ?? null; lease = l.result ?? null; db.close(); res(); }; }; });
    // A mesma conta do sincronizar: base ?? agenda vazia; local = agenda restaurada; conta = S2. Conflito: o professor escolhe "conta".
    const M = APTeacherSyncModel, d = M.snapshot(S1.agenda, S1.assessments), conta = M.snapshot(S2.agenda, S2.assessments);
    let t = M.merge(base?.snapshot || M.snapshot(blankState(), {clients: []}), d, conta, '');
    const conflitos = t.conflicts.length; if (conflitos) t = M.merge(base?.snapshot || M.snapshot(blankState(), {clients: []}), d, conta, 'remote');
    const a = t.data;
    return {existe, base: !!base, lease: !!lease, conflitos, pagamento: a.agenda.payments.some(p => p.id === 'f-pg-depois'), treino: a.agenda.workoutExecutions.some(e => e.id === 'f-ex-depois'),
      avaliacao: a.assessments.clients.some(c => c.evaluations.some(e => e.date === '2026-12-16')), antigo: a.agenda.payments.some(p => p.id === 'f-pg-1')};
  }, {BANCO, S1: {agenda: AG([P1], [E1]), assessments: AV([])}, S2: {agenda: AG([P1, PN], [E1, EN]), assessments: AV([{date: '2026-12-16', weight: 69}])}});
  await ctx.close();
  return {...r, erros};
}

async function roteiro(browser, html) {
  let r = await cenario(browser, html, {pendente: true, comBanco: true});
  conferir('backup restaurado (pendente): ao abrir, a base da reunião é descartada', r.existe && !r.base, JSON.stringify(r));
  conferir('as outras chaves do banco de sincronização ficam (lease)', r.lease, JSON.stringify(r));
  conferir('sincronizar depois reúne sem perder o pagamento feito depois do backup', r.pagamento && r.antigo, JSON.stringify(r));
  conferir('... nem o treino', r.treino, JSON.stringify(r));
  conferir('... nem a avaliação (campo nos dois lados vira escolha; escolhendo a conta, fica)', r.avaliacao, JSON.stringify(r));
  conferir('sem erro de JavaScript (pendente)', r.erros.length === 0, r.erros.join(' | '));
  r = await cenario(browser, html, {pendente: false, comBanco: true});
  conferir('sem backup restaurado: a base continua (a sincronização normal não muda)', r.base && r.lease, JSON.stringify(r));
  conferir('sem erro de JavaScript (normal)', r.erros.length === 0, r.erros.join(' | '));
  r = await cenario(browser, html, {pendente: true, comBanco: false});
  conferir('backup restaurado em aparelho que nunca sincronizou: o banco não é criado', !r.existe, JSON.stringify(r));
  conferir('sem erro de JavaScript (sem banco)', r.erros.length === 0, r.erros.join(' | '));
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.382-Aluno-Corrige-Cadastro-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await roteiro(browser, pacote.files['professor.html']);
    const reais = falhas; mudo = true; falhas = 0;
    try { await roteiro(browser, anterior.files['professor.html']); } catch (_) { falhas++; }
    const ctl = falhas; mudo = false; falhas = reais;
    console.log('Controle: página do professor do ' + anterior.version + ' (anterior à mudança)');
    conferir('controle: no ' + anterior.version + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

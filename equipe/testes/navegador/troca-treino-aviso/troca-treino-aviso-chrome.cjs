'use strict';
// Teste no Chromium da correção "professor-troca-treino-aviso". Página real do professor, dados fictícios, sem rede, relógio fixo.
// Uso: node equipe/testes/navegador/troca-treino-aviso/troca-treino-aviso-chrome.cjs [--telas <pasta>]
const path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), telas = args.includes('--telas') ? args[args.indexOf('--telas') + 1] : null;
process.chdir(root);
const M = L.lerJson('equipe/canonico/manifesto.json'), passo = M.pacotes.find(p => p.arquivo === 'AgendaPersonal-Professor-Troca-Treino-WhatsApp-Para-Revisar.agenda.json');
M.referencia = {arquivo: passo.arquivo, sha256: passo.sha256, versao_efetiva: passo.versao, sequencia_efetiva: passo.sequencia}; // base fixa: com a #363
const base = L.referenciaEfetiva(M), sem = base.files['professor.html'];
const com = L.aplicarCorrecao(base, L.lerJson('AgendaPersonal-Professor-Troca-Treino-Aviso-Para-Revisar.agenda.json')).files['professor.html'];
let total = 0, falhas = 0;
const conferir = (nome, obtido, esperado = true) => {
  total++; const ok = JSON.stringify(obtido) === JSON.stringify(esperado); if (!ok) falhas++;
  console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok ? '' : '\n  obtido   ' + JSON.stringify(obtido) + '\n  esperado ' + JSON.stringify(esperado)));
};
const aluno = (id, name, extra = {}) => ({id, name, studentType: 'online', phone: '69 90000-0000', location: '', notes: '', financeEnabled: false, startDate: '', dueDate: '', monthlyValue: '', paymentReminderDays: 3, ...extra});
const ficha = (id, studentId, startDate, extra = {}) => ({id, studentId, name: 'Ficha ' + id, organization: 'week', visibility: 'always', startDate, endDate: '', days: [{id: id + 'd', name: 'Treino A', weekday: 1, exercises: []}], ...extra});
const ESTADO = {
  students: [
    aluno('ana', 'Ana Teste da Silva', {workoutSwapMonths: 3, financeEnabled: true, monthlyValue: '20', startDate: '2026-12-16', dueDate: '2027-01-16'}), // vence hoje
    aluno('bia', 'Bia Teste', {workoutSwapMonths: 3}),      // vence amanhã
    aluno('caio', 'Caio Teste', {workoutSwapMonths: 2, phone: ''}), // atrasado, sem telefone
    aluno('duda', 'Duda Teste'),                            // sem lembrete
    aluno('edu', 'Edu Teste', {workoutSwapMonths: 1, archived: true}),
    aluno('fabi', 'Fabi Teste', {workoutSwapMonths: 1}),    // ficha nova: ainda não
    aluno('gil', 'Gil Teste', {workoutSwapMonths: 1}),      // só ficha arquivada
    aluno('hugo', 'Hugo Teste', {workoutSwapMonths: 1}),    // ficha nova oculta em preparo não conta
    aluno('iara', 'Iara Teste'), aluno('nina', 'Nina Teste', {workoutSwapMonths: 0}),
  ],
  workoutPlans: [ficha('i1', 'iara', '2026-12-16'), ficha('n1', 'nina', '2026-01-10'), ficha('a1', 'ana', '2026-09-22'), ficha('b1', 'bia', '2026-09-23'), ficha('c1', 'caio', '2026-08-10'), ficha('d1', 'duda', '2026-01-10'), ficha('e1', 'edu', '2026-01-10'),
    ficha('f1', 'fabi', '2026-01-10'), ficha('f2', 'fabi', '2026-12-10'), ficha('g1', 'gil', '2026-01-10', {archived: true}), ficha('h1', 'hugo', '2026-11-20'), ficha('h2', 'hugo', '2026-12-20', {visibility: 'hidden'})],
  lessons: [], occurrenceStatus: {}, payments: [], history: [], trainerProfile: {name: 'Professor Teste', subtitle: 'Personal', cref: ''},
};
(async () => {
  const nav = await chromium.launch({args: ['--no-sandbox']}), erros = [];
  async function abrir(body, {dia = '2026-12-22', estado = ESTADO, ponte = true, largura = 390, apk = 217, liberado = true, toque = false} = {}) {
    const ctx = await nav.newContext({viewport: {width: largura, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: telas ? 2 : 1, timezoneId: 'America/Cuiaba', locale: 'pt-BR'}), pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(e.message)); pg.dialogos = []; pg.on('dialog', d => { pg.dialogos.push(d.message()); d.accept(); });
    await pg.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({contentType: 'text/html', body}) : r.abort());
    await pg.addInitScript(([e, ponte, apk, liberado, toque]) => {
      if (!localStorage.getItem('agendaPersonalTL_v1')) localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(e));
      localStorage.setItem('agendaAutoArchive_v1', JSON.stringify({since: '2026-12-01', backlogAsked: true}));
      window.__zap = []; window.open = u => { window.__zap.push(u); return null; };
      window.Android = {syncLessonAlarms: () => true, ...(ponte ? {openWhatsAppMessage: (f, m) => { window.__zap.push([f, m]); }, openWhatsApp: (f, n) => { window.__zap.push([f, 'Olá, ' + n + '.']); }} : {})};
      // Ponte do Android 1.217: guarda o que a página pede.
      window.__troca = {listas: [], testes: 0, ajustes: 0, toque, liberado, aceita: true};
      if (apk >= 217) Object.assign(window.Android, {getSwapNoticeVersion: () => 1, getSwapNoticeStatus: () => JSON.stringify({versao: 1, liberado: __troca.liberado, exato: true, quando: 0, alunos: 0}),
        syncSwapNotices: j => { __troca.listas.push(j); return __troca.aceita; }, testSwapNotice: () => { __troca.testes++; return true; }, openSwapNoticeSettings: () => { __troca.ajustes++; }, takeSwapNoticeOpen: () => { const t = __troca.toque; __troca.toque = false; return t; }});
      window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
    }, [estado, ponte, apk, liberado, toque]);
    await pg.clock.install({time: new Date(dia + 'T09:00:00-04:00')});
    await pg.goto('http://localhost/', {waitUntil: 'domcontentloaded', timeout: 60000}); await pg.clock.runFor(1500);
    await pg.evaluate(() => showScreen('dashboard')); await pg.clock.runFor(500);
    return pg;
  }
  const cartao = pg => pg.evaluate(() => [...document.querySelectorAll('#apTrocaTreino .ap-troca-linha')].map(l => l.querySelector('.ap-troca-nome').innerText.replace(/\s*\n\s*/g, ' | ')));
  const foto = async (pg, nome) => { if (telas) { await pg.clock.runFor(400); await pg.screenshot({path: path.join(telas, nome + '.png')}); } };
  const linha = (pg, id, acao) => pg.locator(`[data-troca-aluno="${id}"] [data-troca="${acao}"]`);
  const guardado = (pg, id) => pg.evaluate(id => JSON.parse(localStorage.getItem('agendaPersonalTL_v1')).students.find(s => s.id === id), id);

  const listas = pg => pg.evaluate(() => __troca.listas.map(j => JSON.parse(j)));
  const sair = async pg => { await pg.evaluate(() => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange')); }); };
  const voltar = async pg => { await pg.evaluate(() => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => false}); document.dispatchEvent(new Event('visibilitychange')); }); await pg.clock.runFor(300); };
  const abrirLista = async pg => { await pg.locator('.ap-troca-topo [data-troca="todos"]').tap(); await pg.clock.runFor(300); };
  const aberta = pg => pg.evaluate(() => [document.getElementById('apTrocaTodos')?.classList.contains('open') === true, dialogStack.filter(d => d.id === 'apTrocaTodos').length]);

  const antes = await abrir(sem); await antes.clock.runFor(5000); await sair(antes); conferir('CONTROLE: a versão instalada não manda prazos', (await listas(antes)).length, 0);
  const pg = await abrir(com); conferir('nada é mandado durante a partida', (await listas(pg)).length, 0);
  await pg.clock.runFor(3500); const [l] = await listas(pg), por = Object.fromEntries(l.avisos.map(a => [a.id, a]));
  conferir('manda uma lista só, na versão 1', [(await listas(pg)).length, l.versao], [1, 1]);
  conferir('datas: no prazo, o dia em que venceu; os outros, o próximo prazo', l.avisos.map(a => a.id + ' ' + a.data), ['duda 2026-10-10', 'caio 2026-12-10', 'ana 2026-12-22', 'hugo 2026-12-20', 'bia 2026-12-23', 'fabi 2027-01-10', 'iara 2027-03-16']);
  conferir('fora da lista: arquivado, sem ficha ativa e "Não lembrar"', ['edu', 'gil', 'nina'].some(i => por[i]), false);
  conferir('textos e telefone', [por.bia.nome, por.bia.texto, por.bia.fone, por.caio.fone], ['Bia Teste', '3 meses com a mesma ficha.', '69 90000-0000', '']);
  conferir('a mensagem já vai com o tempo que o aluno terá no dia', [por.iara.mensagem.includes('Já faz 3 meses'), por.fabi.mensagem.includes('Já faz 1 mês que')], [true, true]);
  conferir('Duda, já atrasada: o tempo de hoje, igual ao Painel', [por.duda.texto, por.duda.mensagem.includes('Já faz 11 meses')], ['11 meses com a mesma ficha.', true]);
  await sair(pg); await voltar(pg); await sair(pg); await voltar(pg); conferir('sem mudança, não manda de novo', (await listas(pg)).length, 1);

  await abrirLista(pg); conferir('estado na lista', await pg.locator('#apTrocaAviso').innerText().then(t => t.replace(/\s*\n\s*/g, ' | ')), 'O celular avisa às 9h do dia da troca, mesmo com o app fechado. | Testar');
  await foto(pg, '1-lista-com-aviso');
  await pg.locator('#apTrocaAviso button').tap(); conferir('Testar pede o teste ao Android', await pg.evaluate(() => [__troca.testes, __troca.ajustes]), [1, 0]);
  await pg.locator('.ap-troca-item[data-troca-aluno="iara"] select').selectOption('5'); await pg.locator('.ap-troca-item[data-troca-aluno="bia"] select').selectOption('0'); await pg.clock.runFor(200); await sair(pg);
  const depois = (await listas(pg)).at(-1).avisos; conferir('mudou o prazo: ao sair do app vai a lista nova', [(await listas(pg)).length, depois.find(a => a.id === 'iara').data, depois.some(a => a.id === 'bia')], [2, '2027-05-16', false]);
  await voltar(pg); await pg.locator('#apTrocaTodos .close').tap(); await pg.clock.runFor(200); await linha(pg, 'ana', 'falei').tap(); await pg.clock.runFor(300); await sair(pg);
  conferir('"Já falei": passa para o prazo seguinte', (await listas(pg)).at(-1).avisos.find(a => a.id === 'ana').data, '2027-03-22');
  await voltar(pg); await pg.evaluate(() => { __troca.aceita = false; }); await abrirLista(pg); await pg.locator('.ap-troca-item[data-troca-aluno="iara"] select').selectOption('6'); await sair(pg); await voltar(pg); await pg.evaluate(() => { __troca.aceita = true; }); const n = (await listas(pg)).length; await sair(pg);
  conferir('se o Android recusar, tenta de novo', (await listas(pg)).length, n + 1);
  await voltar(pg); await pg.evaluate(() => { state.students = []; }); const n2 = (await listas(pg)).length; await sair(pg); conferir('conta ainda sem alunos: não apaga os prazos', (await listas(pg)).length, n2);

  // Toque no aviso
  const p1 = await abrir(com, {toque: true}); await p1.clock.runFor(3500); conferir('app fechado: o toque no aviso abre a lista', await aberta(p1), [true, 1]);
  await p1.evaluate(() => { __troca.toque = true; window.dispatchEvent(new Event('ap-swap-open')); }); await p1.clock.runFor(300); conferir('com a lista já aberta: não abre duas', await aberta(p1), [true, 1]);
  const p2 = await abrir(com); await p2.clock.runFor(3500); conferir('sem toque: não abre sozinha', await aberta(p2), [false, 0]);
  await p2.evaluate(() => { __troca.toque = true; window.dispatchEvent(new Event('ap-swap-open')); }); await p2.clock.runFor(300); conferir('app aberto: o sinal do Android abre a lista', await aberta(p2), [true, 1]);
  const p3 = await abrir(com); await p3.clock.runFor(3500); await sair(p3); await p3.evaluate(() => { __troca.toque = true; }); await voltar(p3); conferir('app em segundo plano: abre ao voltar', await aberta(p3), [true, 1]);

  // Notificações bloqueadas
  const p4 = await abrir(com, {liberado: false}); await abrirLista(p4); conferir('bloqueado: explica e oferece liberar', await p4.locator('#apTrocaAviso').innerText().then(t => /bloqueadas/.test(t) && /Liberar/.test(t)));
  await foto(p4, '2-bloqueado'); await p4.locator('#apTrocaAviso button').tap(); conferir('Liberar abre os ajustes do Android', await p4.evaluate(() => [__troca.ajustes, __troca.testes]), [1, 0]);
  await sair(p4); await p4.evaluate(() => { __troca.liberado = true; }); await voltar(p4); conferir('ao voltar liberado, o estado se atualiza', await p4.locator('#apTrocaAviso button').innerText(), 'Testar');

  // APK antigo e fora do aplicativo: tudo como na versão anterior
  for (const [nome, op, apagar] of [['APK 1.216', {apk: 216}, false], ['fora do aplicativo', {apk: 216, ponte: false}, true]]) {
    const p = await abrir(com, op); if (apagar) await p.evaluate(() => { delete window.Android; }); await p.clock.runFor(3500); await sair(p); await voltar(p); await abrirLista(p);
    conferir(nome + ': lista funciona, sem falar do aviso', [await p.locator('#apTrocaAviso').isVisible(), await p.locator('.ap-troca-item .iconbtn').count(), (await listas(p)).length], [false, 9, 0]);
  }
  for (const largura of [320, 390]) { const p = await abrir(com, {largura}); await abrirLista(p); conferir(largura + ' px: nada cortado', await p.evaluate(() => [...document.querySelectorAll('#apTrocaTodos .sheet *')].filter(e => e.getClientRects().length).every(e => e.getBoundingClientRect().right <= innerWidth))); }
  conferir('nenhum erro de página', erros, []);
  await nav.close(); console.log(`${total - falhas}/${total}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

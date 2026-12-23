'use strict';
// Teste no Chromium da correção "professor-troca-treino-whatsapp". Página real do professor, dados fictícios, sem rede, relógio fixo.
// Uso: node equipe/testes/navegador/troca-treino-whatsapp/troca-treino-whatsapp-chrome.cjs [--telas <pasta>]
const path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), telas = args.includes('--telas') ? args[args.indexOf('--telas') + 1] : null;
process.chdir(root);
const M = L.lerJson('equipe/canonico/manifesto.json'), passo = M.pacotes.find(p => p.arquivo === 'AgendaPersonal-Professor-Troca-Treino-Padrao-Para-Revisar.agenda.json');
M.referencia = {arquivo: passo.arquivo, sha256: passo.sha256, versao_efetiva: passo.versao, sequencia_efetiva: passo.sequencia}; // base fixa: com a #360
const base = L.referenciaEfetiva(M), sem = base.files['professor.html'];
const com = L.aplicarCorrecao(base, L.lerJson('AgendaPersonal-Professor-Troca-Treino-WhatsApp-Para-Revisar.agenda.json')).files['professor.html'];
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
  async function abrir(body, {dia = '2026-12-22', estado = ESTADO, ponte = true, largura = 390} = {}) {
    const ctx = await nav.newContext({viewport: {width: largura, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: telas ? 2 : 1, timezoneId: 'America/Cuiaba', locale: 'pt-BR'}), pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(e.message)); pg.dialogos = []; pg.on('dialog', d => { pg.dialogos.push(d.message()); d.accept(); });
    await pg.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({contentType: 'text/html', body}) : r.abort());
    await pg.addInitScript(([e, ponte]) => {
      if (!localStorage.getItem('agendaPersonalTL_v1')) localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(e));
      localStorage.setItem('agendaAutoArchive_v1', JSON.stringify({since: '2026-12-01', backlogAsked: true}));
      window.__zap = []; window.open = u => { window.__zap.push(u); return null; };
      window.Android = {syncLessonAlarms: () => true, ...(ponte ? {openWhatsAppMessage: (f, m) => { window.__zap.push([f, m]); }, openWhatsApp: (f, n) => { window.__zap.push([f, 'Olá, ' + n + '.']); }} : {})};
      window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
    }, [estado, ponte]);
    await pg.clock.install({time: new Date(dia + 'T09:00:00-04:00')});
    await pg.goto('http://localhost/', {waitUntil: 'domcontentloaded', timeout: 60000}); await pg.clock.runFor(1500);
    await pg.evaluate(() => showScreen('dashboard')); await pg.clock.runFor(500);
    return pg;
  }
  const cartao = pg => pg.evaluate(() => [...document.querySelectorAll('#apTrocaTreino .ap-troca-linha')].map(l => l.querySelector('.ap-troca-nome').innerText.replace(/\s*\n\s*/g, ' | ')));
  const foto = async (pg, nome) => { if (telas) { await pg.clock.runFor(400); await pg.screenshot({path: path.join(telas, nome + '.png')}); } };
  const linha = (pg, id, acao) => pg.locator(`[data-troca-aluno="${id}"] [data-troca="${acao}"]`);
  const guardado = (pg, id) => pg.evaluate(id => JSON.parse(localStorage.getItem('agendaPersonalTL_v1')).students.find(s => s.id === id), id);

  const ultimo = pg => pg.evaluate(() => __zap.at(-1)), icone = (pg, id) => pg.locator(`.ap-troca-item[data-troca-aluno="${id}"] .iconbtn`);
  const abrirLista = async pg => { await pg.locator('.ap-troca-topo [data-troca="todos"]').tap(); await pg.clock.runFor(300); };
  const TROCA = (nome, t) => `Oi, ${nome}! Tudo bem? Já faz ${t} que você está com o mesmo treino. Quer que eu monte um treino novo para você?`;

  const antes = await abrir(sem); await abrirLista(antes); conferir('CONTROLE: na versão instalada a lista não tem WhatsApp', await antes.locator('.ap-troca-item .iconbtn').count(), 0);
  const pg = await abrir(com); await abrirLista(pg);
  conferir('os 9 alunos da lista têm o ícone', [await pg.locator('.ap-troca-item').count(), await pg.locator('.ap-troca-item .iconbtn svg.wa-icon').count()], [9, 9]);
  conferir('nome acessível', await icone(pg, 'ana').getAttribute('aria-label'), 'WhatsApp de Ana Teste da Silva');
  await foto(pg, '1-lista');
  await icone(pg, 'ana').tap(); conferir('no prazo (3 meses): mensagem de troca', await ultimo(pg), ['69 90000-0000', TROCA('Ana', '3 meses')]);
  await icone(pg, 'hugo').tap(); conferir('no prazo (1 mês escolhido): mensagem de troca', await ultimo(pg), ['69 90000-0000', TROCA('Hugo', '1 mês')]);
  await icone(pg, 'bia').tap(); conferir('fora do prazo: só abre a conversa', await ultimo(pg), ['69 90000-0000', 'Olá, Bia Teste.']);
  await icone(pg, 'gil').tap(); conferir('sem ficha ativa: só abre a conversa', await ultimo(pg), ['69 90000-0000', 'Olá, Gil Teste.']);
  await icone(pg, 'nina').tap(); conferir('"Não lembrar": só abre a conversa', await ultimo(pg), ['69 90000-0000', 'Olá, Nina Teste.']);
  conferir('tocar no ícone abre uma conversa por toque e não muda o prazo', [await pg.evaluate(() => __zap.length), (await guardado(pg, 'ana')).workoutSwapMonths, (await guardado(pg, 'bia')).workoutSwapAck === undefined], [5, 3, true]);
  await pg.locator('.ap-troca-item[data-troca-aluno="iara"] select').selectOption('4'); await pg.clock.runFor(200);
  conferir('mudar o prazo continua funcionando', (await guardado(pg, 'iara')).workoutSwapMonths, 4);
  await pg.locator('.ap-troca-item[data-troca-aluno="hugo"] select').selectOption('2'); await pg.clock.runFor(200); await icone(pg, 'hugo').tap();
  conferir('quem saiu do prazo passa a abrir só a conversa', await ultimo(pg), ['69 90000-0000', 'Olá, Hugo Teste.']);
  await pg.locator('.ap-troca-editar').tap(); await pg.clock.runFor(300); await pg.locator('#apTrocaTexto').fill('Oi {nome}, {tempo}!'); await pg.locator('#apTrocaMensagem [type=submit]').tap(); await pg.clock.runFor(300);
  await icone(pg, 'ana').tap(); conferir('usa a mensagem editada', await ultimo(pg), ['69 90000-0000', 'Oi Ana, 3 meses!']);
  await icone(pg, 'caio').tap(); await pg.clock.runFor(400);
  conferir('sem telefone: fecha a lista e abre o cadastro do telefone, sem WhatsApp', await pg.evaluate(() => [document.getElementById('apTrocaTodos').classList.contains('open'), currentProfileStudentId, dialogStack.length > 0, __zap.length]), [false, 'caio', true, 7]);

  const p1 = await abrir(com); await p1.locator('#apTrocaTreino').scrollIntoViewIfNeeded(); await foto(p1, '2-painel');
  conferir('cartão do Painel igual, agora com o ícone', [(await cartao(p1)).map(x => x.split(' ')[0]), await p1.locator('#apTrocaTreino [data-troca="chamar"] .wa-icon').count()], [['Duda', 'Caio', 'Ana'], 2]);
  await linha(p1, 'duda', 'chamar').tap(); conferir('botão do Painel: mensagem de troca', await ultimo(p1), ['69 90000-0000', TROCA('Duda', '11 meses')]);
  await linha(p1, 'duda', 'falei').tap(); await p1.clock.runFor(300); conferir('"Já falei" continua', (await cartao(p1)).map(x => x.split(' ')[0]), ['Caio', 'Ana', 'Hugo']);

  const pw = await abrir(com, {ponte: false}); await pw.evaluate(() => { delete window.Android; }); await abrirLista(pw); await icone(pw, 'ana').tap();
  conferir('sem o aplicativo: abre o wa.me', (await ultimo(pw)).startsWith('https://wa.me/5569900000000?text=Oi%2C%20Ana!'));
  for (const largura of [320, 360, 390]) {
    const p = await abrir(com, {largura}); await abrirLista(p); if (largura === 320) await foto(p, '3-lista-320');
    conferir(largura + ' px: nada cortado, ícone com 44 px e sem cobrir o prazo', await p.evaluate(() => [
      [...document.querySelectorAll('#apTrocaTodos .sheet *')].filter(e => e.getClientRects().length).every(e => e.getBoundingClientRect().right <= innerWidth),
      [...document.querySelectorAll('.ap-troca-item')].every(l => { const b = l.querySelector('.iconbtn').getBoundingClientRect(), s = l.querySelector('select').getBoundingClientRect(); return b.width >= 44 && b.height >= 44 && s.right <= b.left; })]), [true, true]);
  }
  conferir('nenhum erro de página', erros, []);
  await nav.close(); console.log(`${total - falhas}/${total}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

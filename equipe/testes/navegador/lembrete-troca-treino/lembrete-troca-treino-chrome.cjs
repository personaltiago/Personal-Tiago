'use strict';
// Teste no Chromium da correção "professor-lembrete-troca-treino". Página real do professor, dados fictícios, sem rede, relógio fixo.
// Uso: node equipe/testes/navegador/lembrete-troca-treino/lembrete-troca-treino-chrome.cjs [--telas <pasta>]
const path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), telas = args.includes('--telas') ? args[args.indexOf('--telas') + 1] : null;
process.chdir(root);
const M = L.lerJson('equipe/canonico/manifesto.json'), passo = M.pacotes.find(p => p.versao === '1.12.402' && p.tipo === 'pacote-completo');
M.referencia = {arquivo: passo.arquivo, sha256: passo.sha256, versao_efetiva: passo.versao, sequencia_efetiva: passo.sequencia}; // base fixa: 1.12.402
const base = L.referenciaEfetiva(M), sem = base.files['professor.html'];
const com = L.aplicarCorrecao(base, L.lerJson('AgendaPersonal-Professor-Lembrete-Troca-Treino-Para-Revisar.agenda.json')).files['professor.html'];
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
  ],
  workoutPlans: [ficha('a1', 'ana', '2026-09-22'), ficha('b1', 'bia', '2026-09-23'), ficha('c1', 'caio', '2026-08-10'), ficha('d1', 'duda', '2026-01-10'), ficha('e1', 'edu', '2026-01-10'),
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
      window.Android = {syncLessonAlarms: () => true, ...(ponte ? {openWhatsAppMessage: (f, m) => { window.__zap.push([f, m]); }} : {})};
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

  const antes = await abrir(sem); conferir('CONTROLE: sem a correção não há cartão nem campo', await antes.evaluate(() => [!!document.getElementById('apTrocaTreino'), !!document.getElementById('studentWorkoutSwap')]), [false, false]);
  const pg = await abrir(com);
  conferir('Painel: só quem chegou no prazo, há mais tempo no mesmo treino primeiro', await cartao(pg), ['Caio Teste | Mesmo treino há 4 meses, desde 10/08/2026', 'Ana Teste da Silva | Mesmo treino há 3 meses, desde 22/09/2026', 'Hugo Teste | Mesmo treino há 1 mês, desde 20/11/2026']);
  await pg.locator('#apTrocaTreino').scrollIntoViewIfNeeded(); await foto(pg, '1-painel');
  conferir('cartão não passa da largura da tela', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#apTrocaTreino *')].every(e => e.getBoundingClientRect().right <= innerWidth)));
  await linha(pg, 'ana', 'chamar').tap();
  conferir('um toque abre o WhatsApp dela com a mensagem', await pg.evaluate(() => __zap), [['69 90000-0000', 'Oi, Ana! Tudo bem? Já faz 3 meses que você está com o mesmo treino. Quer que eu monte um treino novo para você?']]);
  conferir('abrir o WhatsApp não tira o lembrete', (await cartao(pg)).length, 3);
  await linha(pg, 'ana', 'falei').tap(); await pg.clock.runFor(300);
  conferir('"Já falei" confirma com a próxima data e tira só ela', [pg.dialogos.at(-1).includes('22/03/2027'), (await cartao(pg)).length], [true, 2]);
  await linha(pg, 'caio', 'chamar').tap(); await pg.clock.runFor(300);
  conferir('sem telefone: abre o cadastro do WhatsApp', await pg.evaluate(() => [__zap.length, currentProfileStudentId, document.querySelector('.dialog.open .student-phone-form, #studentPhoneDialog.open') !== null || dialogStack.length > 1]), [1, 'caio', true]);
  await pg.evaluate(() => { while (dialogStack.length) closeDialog(dialogStack.at(-1).id); });

  // Cadastro
  await pg.evaluate(() => openStudentProfile('duda')); conferir('perfil sem lembrete', await pg.locator('#profileWorkoutSwap span').innerText(), 'Sem lembrete');
  await pg.locator('#profileWorkoutSwap button').tap(); await pg.clock.runFor(300);
  await pg.locator('#studentWorkoutSwap').scrollIntoViewIfNeeded(); await foto(pg, '2-cadastro');
  conferir('Editar abre em "Não lembrar"', await pg.locator('#studentWorkoutSwap').inputValue(), '0');
  await pg.locator('#studentWorkoutSwap').selectOption('3'); await pg.locator('#studentSubmitButton').tap(); await pg.clock.runFor(500);
  const dudaDepois = await guardado(pg, 'duda'), {workoutSwapMonths, workoutSwapAck, ...resto} = dudaDepois;
  conferir('salvar grava 3 meses', workoutSwapMonths, 3); 
  await antes.evaluate(() => openEditStudent('duda')); await antes.locator('#studentSubmitButton').tap(); await antes.clock.runFor(500);
  conferir('o resto do cadastro fica igual ao salvo pelo app sem a correção', resto, await guardado(antes, 'duda'));
  await pg.evaluate(() => openStudentProfile('duda')); conferir('perfil mostra o lembrete', await pg.locator('#profileWorkoutSwap span').innerText(), 'A cada 3 meses · trocar agora');
  await pg.locator('#profileWorkoutSwap').scrollIntoViewIfNeeded(); await foto(pg, '3-perfil');
  const anaAntes = await guardado(pg, 'ana');
  await pg.evaluate(() => openEditStudent('ana')); conferir('Editar mostra o valor salvo', await pg.locator('#studentWorkoutSwap').inputValue(), '3');
  await pg.locator('#studentSubmitButton').tap(); await pg.clock.runFor(500);
  conferir('salvar outro dado não apaga o lembrete, o "Já falei" nem o financeiro', await pg.evaluate(id => { const s = JSON.parse(localStorage.getItem('agendaPersonalTL_v1')).students.find(x => x.id === id); return [s.workoutSwapMonths, s.workoutSwapAck, s.startDate, s.dueDate, s.monthlyValue]; }, 'ana'), [3, anaAntes.workoutSwapAck, '2026-12-16', '2027-01-16', '20']);
  await pg.evaluate(() => openEditStudent('bia')); await pg.locator('#studentWorkoutSwap').selectOption('1'); await pg.locator('#studentType').selectOption('');
  await pg.evaluate(() => document.getElementById('studentForm').dispatchEvent(new Event('submit', {bubbles: true, cancelable: true})));
  conferir('cadastro recusado não grava o lembrete', (await guardado(pg, 'bia')).workoutSwapMonths, 3);
  await pg.evaluate(() => { while (dialogStack.length) closeDialog(dialogStack.at(-1).id); });
  await pg.evaluate(() => openNewStudent()); conferir('aluno novo começa em "Não lembrar"', await pg.locator('#studentWorkoutSwap').inputValue(), '0');
  await pg.locator('#studentName').fill('Ivo Teste'); await pg.locator('#studentType').selectOption('online'); await pg.locator('#studentFinanceEnabled').selectOption('false'); await pg.locator('#studentWorkoutSwap').selectOption('2');
  await pg.locator('#studentSubmitButton').tap(); await pg.clock.runFor(500);
  conferir('aluno novo é gravado uma vez, com o lembrete', await pg.evaluate(() => state.students.filter(s => s.name === 'Ivo Teste').map(s => s.workoutSwapMonths)), [2]);

  // Mensagem
  await pg.evaluate(() => showScreen('dashboard')); await pg.clock.runFor(300);
  await pg.locator('[data-troca="mensagem"]').tap(); await pg.clock.runFor(300); await foto(pg, '4-mensagem');
  await pg.locator('#apTrocaTexto').fill('E aí {nome}, {tempo} de treino! $& <b>'); await pg.locator('#apTrocaMensagem [type=submit]').tap(); await pg.clock.runFor(300);
  await linha(pg, 'hugo', 'chamar').tap();
  conferir('mensagem editada vale para todos', await pg.evaluate(() => __zap.at(-1)[1]), 'E aí Hugo, 1 mês de treino! $& <b>');
  conferir('perfil do professor preservado', await pg.evaluate(() => [state.trainerProfile.name, state.trainerProfile.subtitle]), ['Professor Teste', 'Personal']);
  conferir('nada do lembrete vai para o aluno', await pg.evaluate(() => state.students.filter(s => s.archived !== true).some(s => /workoutSwap/.test(JSON.stringify(APStudentModel.makeArea(state, s))))), false);
  await pg.reload({waitUntil: 'domcontentloaded'}); await pg.clock.runFor(1500); await pg.evaluate(() => showScreen('dashboard'));
  conferir('fechar e abrir o app mantém tudo', await pg.evaluate(() => [state.students.find(s => s.id === 'duda').workoutSwapMonths, state.students.find(s => s.id === 'ana').workoutSwapAck.start, state.trainerProfile.workoutSwapMessage]), [3, '2026-09-22', 'E aí {nome}, {tempo} de treino! $& <b>']);
  conferir('Painel depois de reabrir', (await cartao(pg)).map(t => t.split(' ')[0]), ['Duda', 'Caio', 'Hugo']);
  const salvo = await pg.evaluate(() => JSON.parse(localStorage.getItem('agendaPersonalTL_v1')));

  // Outros dias
  const p2 = await abrir(com, {dia: '2027-03-21', estado: salvo}); conferir('véspera do próximo ciclo: Ana ainda fora', (await p2.evaluate(() => APTrocaTreino.situacao(studentById('ana')).devido)), false);
  const p3 = await abrir(com, {dia: '2027-03-22', estado: salvo}); conferir('no ciclo seguinte ela volta', await p3.evaluate(() => { const s = APTrocaTreino.situacao(studentById('ana')); return [s.devido, s.passados]; }), [true, 6]);
  conferir('mostra 3 e o resto em "Ver mais"', [(await cartao(p3)).length, /^Ver mais [1-9]/.test(await p3.locator('.ap-troca-mais').innerText())], [3, true]);
  await p3.locator('.ap-troca-mais').tap(); conferir('"Ver mais" abre a lista toda', (await cartao(p3)).length > 3);
  await p3.evaluate(f => { commitWorkoutChange({workoutPlans: [...state.workoutPlans, f]}, 'x'); renderDashboard(); }, ficha('a2', 'ana', '2027-03-22'));
  conferir('ficha nova tira o lembrete e recomeça a contagem', await p3.evaluate(() => { const s = APTrocaTreino.situacao(studentById('ana')); return [s.devido, s.proximo]; }), [false, '2027-06-22']);
  conferir('fim de mês: 31/01 + 1 = 28/02; 30/11 + 3 = 28/02; bissexto 29/02', await p3.evaluate(() => [['2027-01-31', 1], ['2026-11-30', 3], ['2028-01-31', 1]].map(a => APTrocaTreino.somarMeses(...a))), ['2027-02-28', '2027-02-28', '2028-02-29']);
  const p4 = await abrir(com, {ponte: false, largura: 320}); await linha(p4, 'ana', 'chamar').tap();
  conferir('sem a ponte do Android: link do WhatsApp com 55', (await p4.evaluate(() => __zap[0])).startsWith('https://wa.me/5569900000000?text=Oi%2C%20Ana'));
  conferir('320 px: nada cortado', await p4.evaluate(() => [...document.querySelectorAll('#apTrocaTreino *')].every(e => e.getBoundingClientRect().right <= innerWidth)));
  await p4.locator('#apTrocaTreino').scrollIntoViewIfNeeded(); await foto(p4, '5-painel-320');
  const p5 = await abrir(com, {estado: {...ESTADO, students: [aluno('z', 'Zeca Teste')], workoutPlans: []}}); conferir('ninguém no prazo: o Painel fica como era', await p5.evaluate(() => !!document.getElementById('apTrocaTreino')), false);
  conferir('nenhum erro de página', erros, []);
  await nav.close(); console.log(`${total - falhas}/${total}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

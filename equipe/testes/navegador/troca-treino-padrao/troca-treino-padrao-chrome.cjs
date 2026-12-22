'use strict';
// Teste no Chromium da correção "professor-troca-treino-padrao". Página real do professor, dados fictícios, sem rede, relógio fixo.
// Uso: node equipe/testes/navegador/troca-treino-padrao/troca-treino-padrao-chrome.cjs [--telas <pasta>]
const path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), telas = args.includes('--telas') ? args[args.indexOf('--telas') + 1] : null;
process.chdir(root);
const M = L.lerJson('equipe/canonico/manifesto.json'), passo = M.pacotes.find(p => p.arquivo === 'AgendaPersonal-Professor-Lembrete-Troca-Treino-Para-Revisar.agenda.json');
M.referencia = {arquivo: passo.arquivo, sha256: passo.sha256, versao_efetiva: passo.versao, sequencia_efetiva: passo.sequencia}; // base fixa: com a #359
const base = L.referenciaEfetiva(M), sem = base.files['professor.html'];
const com = L.aplicarCorrecao(base, L.lerJson('AgendaPersonal-Professor-Troca-Treino-Padrao-Para-Revisar.agenda.json')).files['professor.html'];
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

  const lista = pg => pg.evaluate(() => [...document.querySelectorAll('.ap-troca-item')].map(l => l.querySelector('strong').textContent.split(' ')[0] + ': ' + l.querySelector('.ap-troca-data').textContent + ' [' + l.querySelector('select').value + ']'));
  const antes = await abrir(sem); conferir('CONTROLE: na versão instalada, quem não escolheu não tem lembrete nem lista', await antes.evaluate(() => [APTrocaTreino.situacao(studentById('duda')), !!document.querySelector('[data-troca="todos"]')]), [null, false]);
  const pg = await abrir(com);
  conferir('Painel: Duda, que nunca escolheu, entra com 3 meses', await cartao(pg), ['Duda Teste | Mesmo treino há 11 meses, desde 10/01/2026', 'Caio Teste | Mesmo treino há 4 meses, desde 10/08/2026', 'Ana Teste da Silva | Mesmo treino há 3 meses, desde 22/09/2026']);
  conferir('o resto do prazo fica em "Ver todos"', await pg.locator('.ap-troca-mais').innerText(), 'Mais 1 no prazo');
  await pg.locator('.ap-troca-topo [data-troca="todos"]').tap(); await pg.clock.runFor(300);
  conferir('lista: no prazo, próximos por data, sem ficha e não lembrar; arquivado fora', await lista(pg), ['Duda: Trocar agora (11 meses) [3]', 'Caio: Trocar agora (4 meses) [2]', 'Ana: Trocar agora (3 meses) [3]', 'Hugo: Trocar agora (1 mês) [1]',
    'Bia: Trocar em 23/12/2026 [3]', 'Fabi: Trocar em 10/01/2027 [1]', 'Iara: Trocar em 16/03/2027 [3]', 'Gil: Sem ficha ativa [1]', 'Nina: Sem lembrete [0]']);
  await foto(pg, '1-lista');
  conferir('abrir a lista não grava nada', (await guardado(pg, 'duda')).workoutSwapMonths === undefined);
  await pg.locator('[data-troca-aluno="duda"] select').last().selectOption('6'); await pg.clock.runFor(200);
  conferir('mudar para 6 meses grava e a linha acompanha', [(await guardado(pg, 'duda')).workoutSwapMonths, (await lista(pg))[0]], [6, 'Duda: Trocar agora (11 meses) [6]']);
  await pg.locator('.ap-troca-item[data-troca-aluno="iara"] select').selectOption('4'); await pg.locator('.ap-troca-item[data-troca-aluno="caio"] select').selectOption('0'); await pg.clock.runFor(200);
  conferir('4 meses muda a data; "Não lembrar" desliga', (await lista(pg)).filter(l => /Iara|Caio/.test(l)), ['Caio: Sem lembrete [0]', 'Iara: Trocar em 16/04/2027 [4]']);
  conferir('o Painel atrás acompanha', (await cartao(pg)).map(x => x.split(' ')[0]), ['Duda', 'Ana', 'Hugo']);
  await pg.locator('.ap-troca-editar').tap(); await pg.clock.runFor(300); await pg.locator('#apTrocaTexto').fill('Oi {nome}, {tempo}!'); await pg.locator('#apTrocaMensagem [type=submit]').tap(); await pg.clock.runFor(300);
  conferir('salvar a mensagem volta para a lista', await pg.evaluate(() => dialogStack.map(d => d.id)), ['apTrocaTodos']);
  await pg.locator('#apTrocaTodos .close').tap(); await pg.clock.runFor(200);
  await linha(pg, 'ana', 'chamar').tap(); conferir('WhatsApp com a mensagem', await pg.evaluate(() => __zap), [['69 90000-0000', 'Oi Ana, 3 meses!']]);
  await linha(pg, 'ana', 'falei').tap(); await pg.clock.runFor(300); conferir('"Já falei" tira do Painel', [pg.dialogos.at(-1).includes('22/03/2027'), (await cartao(pg)).length], [true, 2]);

  // Cadastro
  await pg.evaluate(() => openEditStudent('bia')); conferir('Editar mostra 3 meses', await pg.locator('#studentWorkoutSwap').inputValue(), '3');
  await pg.locator('#studentWorkoutSwap').selectOption('5'); await pg.locator('#studentSubmitButton').tap(); await pg.clock.runFor(500);
  conferir('Editar grava 5 meses', (await guardado(pg, 'bia')).workoutSwapMonths, 5);
  await pg.evaluate(() => openEditStudent('nina')); conferir('"Não lembrar" escolhido antes continua', await pg.locator('#studentWorkoutSwap').inputValue(), '0');
  await pg.locator('#studentSubmitButton').tap(); await pg.clock.runFor(500); conferir('salvar outro dado não religa', (await guardado(pg, 'nina')).workoutSwapMonths, 0);
  await pg.evaluate(() => { while (dialogStack.length) closeDialog(dialogStack.at(-1).id); openNewStudent(); }); conferir('aluno novo já vem com 3 meses', await pg.locator('#studentWorkoutSwap').inputValue(), '3');
  await pg.locator('#studentName').fill('Ivo Teste'); await pg.locator('#studentType').selectOption('online'); await pg.locator('#studentFinanceEnabled').selectOption('false'); await pg.locator('#studentWorkoutSwap').selectOption('0');
  await pg.locator('#studentSubmitButton').tap(); await pg.clock.runFor(500); conferir('aluno novo com "Não lembrar" é respeitado', await pg.evaluate(() => state.students.filter(s => s.name === 'Ivo Teste').map(s => s.workoutSwapMonths)), [0]);
  conferir('nada do lembrete vai para o aluno', await pg.evaluate(() => state.students.filter(s => s.archived !== true).some(s => /workoutSwap/.test(JSON.stringify(APStudentModel.makeArea(state, s))))), false);
  conferir('financeiro da Ana intacto', await pg.evaluate(() => { const s = studentById('ana'); return [s.startDate, s.dueDate, s.monthlyValue]; }), ['2026-12-16', '2027-01-16', '20']);
  await pg.reload({waitUntil: 'domcontentloaded'}); await pg.clock.runFor(1500);
  conferir('fechar e abrir o app mantém as escolhas', await pg.evaluate(() => ['duda', 'iara', 'caio', 'bia', 'nina'].map(i => studentById(i).workoutSwapMonths)), [6, 4, 0, 5, 0]);

  // Ninguém no prazo, 320 px e muitos alunos
  const p2 = await abrir(com, {largura: 320, estado: {...ESTADO, students: [aluno('iara', 'Iara Teste de Sobrenome Comprido')], workoutPlans: [ficha('i1', 'iara', '2026-12-16')]}});
  conferir('ninguém no prazo: mostra o próximo', await p2.locator('.ap-troca-proximo').innerText(), 'Ninguém no prazo. O próximo é Iara Teste de Sobrenome Comprido, em 16/03/2027.');
  await p2.locator('#apTrocaTreino').scrollIntoViewIfNeeded(); await foto(p2, '2-painel-proximo');
  await p2.locator('.ap-troca-topo [data-troca="todos"]').tap(); await p2.clock.runFor(300);
  conferir('320 px: lista sem corte', await p2.evaluate(() => [...document.querySelectorAll('#apTrocaTodos .sheet *')].filter(e => e.getClientRects().length).every(e => e.getBoundingClientRect().right <= innerWidth)));
  const p3 = await abrir(com, {estado: {...ESTADO, students: [aluno('z', 'Zeca Teste')], workoutPlans: []}}); conferir('sem ficha nenhuma: sem cartão', await p3.evaluate(() => !!document.getElementById('apTrocaTreino')), false);
  conferir('meses completos iguais aos do cálculo antigo em 3.000 datas', await p3.evaluate(() => {
    const antigo = (i, h) => { let n = 0; while (APTrocaTreino.somarMeses(i, n + 1) <= h) n++; return n; }, dia = n => new Date(Date.UTC(2024, 0, 1 + n)).toISOString().slice(0, 10); let erradas = 0;
    for (let k = 0; k < 3000; k++) { const inicio = dia(k * 7 % 1100), hoje = dia(k * 13 % 1400); state.workoutPlans = [{id: 'x', studentId: 'z', startDate: inicio, days: [{}]}]; if (APTrocaTreino.situacao({id: 'z'}, hoje).passados !== antigo(inicio, hoje)) erradas++; }
    state.workoutPlans = []; return erradas; }), 0);
  const muitos = {...ESTADO, students: Array.from({length: 150}, (_, i) => aluno('m' + i, 'Aluno ' + i)), workoutPlans: Array.from({length: 600}, (_, i) => ficha('w' + i, 'm' + i % 150, '2026-0' + (1 + i % 9) + '-10', {archived: i >= 150}))};
  const medir = async pagina => { const p = await abrir(pagina, {estado: muitos}); await p.clock.resume(); return p.evaluate(() => { const t = []; for (let i = 0; i < 15; i++) { const a = performance.now(); renderDashboard(); t.push(performance.now() - a); } return t.sort((a, b) => a - b)[7]; }); };
  const mAntes = await medir(sem), mDepois = await medir(com); console.log(`       Painel com 150 alunos e 600 fichas: ${mAntes.toFixed(1)} ms antes, ${mDepois.toFixed(1)} ms depois (Chromium, computador)`);
  conferir('Painel com 150 alunos: até 5 ms a mais', mDepois - mAntes < 5);
  conferir('nenhum erro de página', erros, []);
  await nav.close(); console.log(`${total - falhas}/${total}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

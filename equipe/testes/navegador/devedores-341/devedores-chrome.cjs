'use strict';
// Teste no Chrome do 1.12.341: o app não arquiva mais sozinho quem está em atraso; o cartão de quem deve tem Marcar pago e Excluir aluno.
// Dados fictícios, sem rede. Data fixa em Cuiaba: segunda 07/12/2026. Compara o 1.12.340 (antes) com o 1.12.341 (depois).
// Preparação: extraia professor.html dos dois pacotes para /tmp/t341/<340|341>-professor.html e sirva a pasta:
//   (cd /tmp/t341 && python3 -m http.server 8799 --bind 127.0.0.1)
// Uso: node devedores-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const SHOTS = process.argv[2] || '/tmp/t341';
const ESPERA = 7500; // o app confere 6 s depois de abrir
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
const aluno = (id, nome, extra) => ({id, name: nome + ' Teste', studentType: 'presencial', financeEnabled: true, monthlyValue: '150', paymentReminderDays: 3, ...extra});
const ESTADO = () => ({
  students: [
    aluno('ana', 'Ana', {dueDate: '2026-12-09'}),   // vence em 2 dias (próximos 3 dias)
    aluno('bia', 'Bia', {dueDate: '2026-12-01'}),   // 6 dias de atraso
    aluno('car', 'Carla', {dueDate: '2026-11-10'}), // 27 dias de atraso
    aluno('edu', 'Edu', {financeEnabled: false, dueDate: ''}),
    aluno('fe', 'Fernanda', {dueDate: '2026-11-01', archived: true, archivedAt: '2026-11-05T12:00:00.000Z', archiveReason: 'manual'}),
    aluno('gui', 'Gui', {dueDate: '2026-11-20', archived: true, archivedAt: '2026-11-26T12:00:00.000Z', archiveReason: 'payment-auto'}),
  ],
  lessons: [], occurrenceStatus: {}, payments: [], history: [], workoutPlans: [],
});
(async () => {
  const navegador = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  async function abrir(versao, marcador = {since: '2026-11-01', backlogAsked: true}) {
    const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    await ctx.clock.setFixedTime(new Date('2026-12-07T12:00:00-04:00'));
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(versao + ': ' + e.message));
    await pg.addInitScript(([e, m]) => {
      if (!localStorage.getItem('agendaPersonalTL_v1')) localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(e));
      localStorage.setItem('agendaAutoArchive_v1', JSON.stringify(m));
      window.__confirmacoes = [];
      window.Android = {syncLessonAlarms: () => true};
      window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
      window.confirm = m => { window.__confirmacoes.push(String(m)); return true; };
    }, [ESTADO(), marcador]);
    await pg.goto('http://127.0.0.1:8799/' + versao + '-professor.html');
    await pg.waitForTimeout(ESPERA);
    return pg;
  }
  const estado = pg => pg.evaluate(() => ({
    arquivados: state.students.filter(s => s.archived === true).map(s => s.id + ':' + (s.archiveReason || '')).sort(),
    janela: !!document.querySelector('#apAutoArchiveDialog.open'),
    historico: state.history.map(h => h.text),
  }));
  async function financeEmAtraso(pg) {
    await pg.evaluate(() => { navigateToScreen('finance'); setFinanceView('overdue'); });
    await pg.waitForTimeout(600);
    return pg.evaluate(() => [...document.querySelectorAll('#financeList .finance-card')].map(c => ({
      id: c.dataset.studentId, botoes: [...c.querySelectorAll('button')].map(b => b.textContent.trim().replace(/\s+/g, ' ')),
    })));
  }

  // ANTES (1.12.340): confirma que o teste enxerga o defeito — arquiva sozinho Bia e Carla.
  const antes = await abrir('340'); const eAntes = await estado(antes);
  conferir('1.12.340 arquivava sozinho quem passou de 5 dias (Bia e Carla)', eAntes.arquivados.includes('bia:payment-auto') && eAntes.arquivados.includes('car:payment-auto'), JSON.stringify(eAntes.arquivados));
  // Segunda abertura do 1.12.340 sem o arquivamento automático disparar, só para ver o botão antigo no cartão.
  const antes2 = await abrir('340', {since: '2026-12-07', backlogAsked: true});
  const cartoesAntes = await financeEmAtraso(antes2);
  conferir('1.12.340 mostrava "Arquivar por atraso" no cartão de quem deve', JSON.stringify(cartoesAntes).includes('Arquivar por atraso'), JSON.stringify(cartoesAntes.map(c => c.botoes)));

  // DEPOIS (1.12.341)
  const dep = await abrir('341'); const eDep = await estado(dep);
  conferir('ninguém é arquivado sozinho', !eDep.arquivados.includes('bia:payment-auto') && !eDep.arquivados.includes('car:payment-auto'), JSON.stringify(eDep.arquivados));
  conferir('o arquivado manual continua arquivado', eDep.arquivados.includes('fe:manual'));
  conferir('o arquivado por atraso de antes continua arquivado', eDep.arquivados.includes('gui:payment-auto'));
  conferir('nenhuma janela de decisão abre', eDep.janela === false);
  conferir('nada entra no histórico', eDep.historico.length === 0, JSON.stringify(eDep.historico));
  const abaAtraso = await dep.evaluate(() => { navigateToScreen('finance'); setFinanceView('overdue'); return new Promise(r => setTimeout(() => r(document.getElementById('financeOverdueTabCount').textContent), 500)); });
  conferir('a aba Em atraso lista 4 (Bia e Carla ativas; Fernanda e Gui já arquivados)', abaAtraso === '4', 'contagem=' + abaAtraso);
  const cartoes = await financeEmAtraso(dep);
  const devedores = cartoes.filter(c => c.id === 'bia' || c.id === 'car');
  conferir('Bia e Carla estão entre os cartões em atraso', devedores.length === 2, JSON.stringify(cartoes.map(c => c.id)));
  conferir('o cartão de quem deve tem "Marcar pago" e "Excluir aluno"', devedores.every(c => c.botoes.some(b => b.includes('Marcar pago')) && c.botoes.some(b => b.includes('Excluir aluno'))), JSON.stringify(devedores[0]?.botoes));
  conferir('nenhum cartão tem "Arquivar por atraso"', !JSON.stringify(cartoes).includes('Arquivar por atraso'));
  await dep.locator('#financeList .finance-card[data-student-id="bia"]').screenshot({path: SHOTS + '/captura-cartao-em-atraso.png'});
  const prox = await dep.evaluate(() => { setFinanceView('soon'); return new Promise(r => setTimeout(() => r([...document.querySelectorAll('#financeList .finance-card')].map(c => c.dataset.studentId)), 500)); });
  conferir('a aba "próximos 3 dias" continua listando quem vai vencer (Ana)', prox.length === 1 && prox[0] === 'ana', JSON.stringify(prox));

  // Marcar pago e Excluir continuam funcionando
  await dep.evaluate(() => setFinanceView('overdue')); await dep.waitForTimeout(400);
  await dep.evaluate(() => { const c = [...document.querySelectorAll('#financeList .finance-card')].find(x => x.dataset.studentId === 'car'); [...c.querySelectorAll('button')].find(b => b.textContent.includes('Excluir aluno')).click(); });
  await dep.waitForTimeout(500);
  const apos = await dep.evaluate(() => ({alunos: state.students.map(s => s.id), confirmacoes: window.__confirmacoes}));
  conferir('Excluir aluno pede confirmação e remove só a Carla', apos.confirmacoes.length === 1 && !apos.alunos.includes('car') && apos.alunos.includes('bia') && apos.alunos.length === 5, JSON.stringify(apos.alunos));
  await dep.evaluate(() => { const c = [...document.querySelectorAll('#financeList .finance-card')].find(x => x.dataset.studentId === 'bia'); if (c) [...c.querySelectorAll('button')].find(b => b.textContent.includes('Marcar pago')).click(); });
  await dep.waitForTimeout(800);

  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await navegador.close();
  console.log('\n' + ok + ' ok, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
})();

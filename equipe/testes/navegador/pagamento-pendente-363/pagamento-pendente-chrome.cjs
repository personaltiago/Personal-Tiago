'use strict';
// Teste no Chrome do 1.12.363: mensalidade vencida leva o aluno para "Pagamento pendente" sem arquivar, pausa as aulas (agenda,
// horário livre, despertador) e mostra o aviso diário. Compara 1.12.362 (antes) e 1.12.363 (depois). Data fixa: quarta, 09/12/2026,
// 10h em Cuiabá. Preparação: extraia professor.html dos dois pacotes para <pasta>/362-professor.html e <pasta>/363-professor.html e
// sirva a pasta: (cd <pasta> && python3 -m http.server 8799 --bind 127.0.0.1). Uso: node pagamento-pendente-chrome.cjs [pasta-das-capturas]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const SHOTS = process.argv[2] || '/tmp/t363';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };

// Dados fictícios. Quarta = 3.
const semanal = (id, studentId, time) => ({id, studentId, date: '2026-11-04', time, duration: 60, type: 'Presencial', location: '', lead: 15, repeat: 'weekly', repeatDays: [3], notes: ''});
const ESTADO = {
  students: [
    {id: 'jes', name: 'Jessica Teste', phone: '69999990001', studentType: 'presencial', financeEnabled: true, startDate: '2026-11-08', dueDate: '2026-12-08', monthlyValue: '200'},
    {id: 'ana', name: 'Ana Teste', phone: '69999990002', studentType: 'presencial', financeEnabled: true, startDate: '2026-11-09', dueDate: '2026-12-09', monthlyValue: '200'},
    {id: 'bia', name: 'Bia Teste', phone: '69999990003', studentType: 'online', financeEnabled: true, startDate: '2026-12-05', dueDate: '2027-01-05', monthlyValue: '150'},
    {id: 'man', name: 'Marcos Teste', phone: '69999990004', studentType: 'online', financeEnabled: true, startDate: '2026-11-20', dueDate: '2026-12-20', monthlyValue: '150', paymentOverdue: true, overdueDueDate: '2026-12-20', overdueMarkedAt: '2026-12-08T12:00:00.000Z'},
    {id: 'fer', name: 'Fernanda Ferias', phone: '69999990005', studentType: 'presencial', financeEnabled: true, startDate: '2026-10-01', dueDate: '2026-11-01', monthlyValue: '200', archived: true, archivedAt: '2026-11-02T12:00:00.000Z', archiveReason: 'manual'},
    {id: 'old', name: 'Otavio Antigo', phone: '69999990006', studentType: 'presencial', financeEnabled: true, startDate: '2026-10-05', dueDate: '2026-11-05', monthlyValue: '200', archived: true, archivedAt: '2026-11-11T12:00:00.000Z', archiveReason: 'payment-overdue', archiveDueDate: '2026-11-05', paymentOverdue: true, overdueDueDate: '2026-11-05'},
    {id: 'sem', name: 'Sergio Sem Cobranca', studentType: 'presencial', financeEnabled: false},
  ],
  lessons: [semanal('l-jes', 'jes', '17:45'), semanal('l-ana', 'ana', '16:00'), semanal('l-bia', 'bia', '19:00'), semanal('l-man', 'man', '07:00'), semanal('l-sem', 'sem', '08:30')],
  occurrenceStatus: {'l-jes|2026-12-02': 'realizada'},
  payments: [], history: [], workoutPlans: [],
};

(async () => {
  const navegador = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  async function abrir(versao) {
    const ctx = await navegador.newContext({viewport: {width: 412, height: 900}, deviceScaleFactor: 2, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    await ctx.clock.install({time: new Date('2026-12-09T10:00:00-04:00')});
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(versao + ': ' + e.message));
    await pg.addInitScript(e => {
      if (!localStorage.getItem('agendaPersonalTL_v1')) localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(e));
      window.__alarmes = []; window.__whats = [];
      window.Android = {syncLessonAlarms: p => { window.__alarmes.push(JSON.parse(p)); return true; }, openWhatsAppMessage: (fone, msg) => { window.__whats.push([fone, msg]); }};
      window.confirm = () => true;
    }, ESTADO);
    await pg.goto('http://127.0.0.1:8799/' + versao + '-professor.html');
    await ctx.clock.runFor(3000);
    return {pg, ctx};
  }
  const medir = pg => pg.evaluate(() => {
    const ids = l => l.map(x => x.lesson.studentId + '@' + x.date);
    const ultimo = window.__alarmes[window.__alarmes.length - 1] || {lessons: [], occurrenceStatus: {}};
    showScreen('students-presencial');
    const presencial = [...document.querySelectorAll('#studentList [data-student-id]')].map(x => x.dataset.studentId);
    showScreen('students-online');
    const online = [...document.querySelectorAll('#studentList [data-student-id]')].map(x => x.dataset.studentId);
    showScreen('students-payment-pending');
    const pendente = [...document.querySelectorAll('#studentList [data-student-id]')].map(x => x.dataset.studentId);
    const vazio = document.getElementById('studentList').innerText;
    showScreen('students-archived');
    const arquivados = [...document.querySelectorAll('#studentList [data-student-id]')].map(x => x.dataset.studentId);
    showScreen('today');
    return {
      presencial, online, pendente, arquivados, vazio,
      contPresencial: document.getElementById('studentsPresencialCount').textContent,
      contOnline: document.getElementById('studentsOnlineCount').textContent,
      contPendente: document.getElementById('studentsPaymentPendingCount').textContent,
      hoje: ids(occurrences(new Date(2026, 11, 9), 1)),
      passado: ids(occurrences(new Date(2026, 11, 2), 1)),
      ocupados: blockingOccurrencesOnDate('2026-12-09').map(x => x.lesson.studentId),
      conflito: (candidateConflict({id: 'novo', studentId: 'ana', date: '2026-12-09', time: '17:45', duration: 60, repeat: 'weekly', repeatDays: [3]}, '') || {}).lesson?.studentId || null,
      alarmeAulas: (ultimo.lessons || []).map(l => l.studentId).sort(),
      st: ultimo.occurrenceStatus || {},
      salvo: JSON.parse(localStorage.getItem('agendaPersonalTL_v1')).occurrenceStatus,
      arquivadoJes: state.students.find(s => s.id === 'jes').archived === true,
      totalAlunos: state.students.length, totalAulas: state.lessons.length,
    };
  });
  const avisoAberto = pg => pg.evaluate(() => { const d = document.getElementById('apPagamentoPendenteAviso'); return d && d.classList.contains('open') ? d.innerText : ''; });

  // Antes: 1.12.362.
  const a = await abrir('362');
  const antes = await medir(a.pg);
  conferir('1.12.362: a aluna vencida ontem continua em Presencial (o defeito relatado)', antes.presencial.includes('jes'), antes.presencial.join(','));
  conferir('1.12.362: Pagamento pendente só tem o arquivado por atraso', antes.pendente.join() === 'old', antes.contPendente);
  conferir('1.12.362: a aula vencida está na agenda de hoje', antes.hoje.includes('jes@2026-12-09'));

  // Depois: 1.12.363.
  const {pg, ctx} = await abrir('363');
  await ctx.clock.runFor(5000);
  const textoAviso = await avisoAberto(pg);
  await pg.locator('#apPagamentoPendenteAviso > .sheet').screenshot({path: SHOTS + '/363-aviso.png'});
  conferir('aviso ao abrir: aparece com as 2 mensalidades vencidas (não arquivadas)', /2 mensalidades vencidas/.test(textoAviso) && textoAviso.includes('Jessica Teste') && textoAviso.includes('Marcos Teste'), textoAviso.replace(/\n/g, ' | ').slice(0, 200));
  conferir('aviso: não lista o arquivado de férias nem o arquivado antigo', !textoAviso.includes('Fernanda') && !textoAviso.includes('Otavio'));
  conferir('aviso: detalhe da Jessica', textoAviso.includes('Venceu em 08/12/2026 · 1 dia · aulas em pausa'));
  await pg.locator('#apPagamentoPendenteAviso [data-pp="charge"][data-student-id="jes"]').click();
  const whats = await pg.evaluate(() => window.__whats);
  conferir('aviso: Cobrar abre o WhatsApp com a mensagem de cobrança da aluna', whats.length === 1 && whats[0][0] === '69999990001' && /venceu em 08\/12\/2026/.test(whats[0][1]), JSON.stringify(whats[0] || null).slice(0, 120));
  await pg.locator('#apPagamentoPendenteAviso [data-pp="close"]').first().click();
  await pg.evaluate(() => refreshAgendaState());
  await ctx.clock.runFor(6000);
  conferir('aviso: não volta no mesmo dia', !(await avisoAberto(pg)));

  const d = await medir(pg);
  conferir('Presencial: só a que vence hoje e a sem cobrança', d.presencial.sort().join() === 'ana,sem', d.presencial.join(','));
  conferir('Online: só a que está em dia', d.online.join() === 'bia', d.online.join(','));
  conferir('Pagamento pendente: vencida ontem, atraso marcado e o arquivado antigo', d.pendente.sort().join() === 'jes,man,old', d.pendente.join(',') + ' · ' + d.contPendente);
  conferir('Arquivados: só os arquivados (férias e antigo); a vencida não é arquivada', d.arquivados.sort().join() === 'fer,old' && !d.arquivadoJes);
  conferir('contadores das abas', d.contPresencial === '2 alunos' && d.contOnline === '1 aluno' && d.contPendente === '3 alunos', [d.contPresencial, d.contOnline, d.contPendente].join(' / '));
  conferir('agenda de hoje: sem a aula da vencida nem a do atraso marcado', d.hoje.sort().join() === 'ana@2026-12-09,bia@2026-12-09,sem@2026-12-09', d.hoje.join(','));
  conferir('histórico: aula realizada da vencida continua em 02/12', d.passado.includes('jes@2026-12-02'), d.passado.join(','));
  conferir('horário livre: 17:45 de hoje não está ocupado', !d.ocupados.includes('jes'), d.ocupados.join(','));
  conferir('conflito: marcar outra aluna às 17:45 de quarta não acusa a vencida', d.conflito === null, String(d.conflito));
  conferir('despertador: hoje e a próxima da vencida vão como cancelada', d.st['l-jes|2026-12-09'] === 'cancelada' && d.st['l-jes|2026-12-16'] === 'cancelada');
  conferir('despertador: a que vence hoje toca hoje e pausa a partir da próxima', !d.st['l-ana|2026-12-09'] && d.st['l-ana|2026-12-16'] === 'cancelada');
  conferir('despertador: a em dia toca até o vencimento e pausa depois dele', !d.st['l-bia|2026-12-30'] && !d.st['l-bia|2026-12-16'] && d.st['l-bia|2027-01-06'] === 'cancelada', ['2026-12-30', '2027-01-06'].map(x => d.st['l-bia|' + x]).join(','));
  conferir('despertador: aluno sem cobrança não é afetado', !Object.keys(d.st).some(k => k.startsWith('l-sem|')));
  conferir('despertador: realizada continua realizada', d.st['l-jes|2026-12-02'] === 'realizada');
  conferir('nada gravado: estado salvo sem os cancelamentos do despertador', JSON.stringify(d.salvo) === JSON.stringify({'l-jes|2026-12-02': 'realizada'}), JSON.stringify(d.salvo));
  conferir('nada apagado: alunos e aulas', d.totalAlunos === 7 && d.totalAulas === 5);
  await pg.evaluate(() => showScreen('students-payment-pending'));
  await pg.waitForTimeout(300);
  await pg.screenshot({path: SHOTS + '/363-pagamento-pendente.png'});

  // Pagou: volta sozinho.
  await pg.evaluate(() => markPaymentPaid('jes'));
  const p = await medir(pg);
  conferir('pagou: volta para Presencial e sai do Pagamento pendente', p.presencial.includes('jes') && !p.pendente.includes('jes'), p.presencial.join(',') + ' / ' + p.pendente.join(','));
  conferir('pagou: aula de hoje volta para a agenda', p.hoje.includes('jes@2026-12-09'));
  conferir('pagou: despertador de hoje liberado, pausa depois do novo vencimento (08/01)', !p.st['l-jes|2026-12-09'] && !p.st['l-jes|2027-01-06'] && p.st['l-jes|2027-01-13'] === 'cancelada');
  conferir('sem erros de página', !erros.length, erros.join(' | ').slice(0, 300));
  await navegador.close();
  console.log(`\n${ok} OK, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

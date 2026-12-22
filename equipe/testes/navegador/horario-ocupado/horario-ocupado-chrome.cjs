'use strict';
// Teste no Chromium da correção "agenda-horario-ocupado-pagamento": pagamento, aviso, decisões, interrupções e alarmes. Cada cena usa
// a tela do app (botões, formulários e janelas). CONTROLE = a mesma cena na versão sem a correção.
// Uso: node equipe/testes/navegador/horario-ocupado/horario-ocupado-chrome.cjs [--cena <início do nome>] [--parte 1/2]
const {sem, com, aluno, mensal, aula, estado, agenda, doAluno, toca, guardado, aviso, recado, cartao, historico, semIds, iniciar, placar} = require('./apoio.cjs');
const args = process.argv.slice(2), {cena, rodar} = placar();
let T; // navegador

// 22/12/2026 é terça. Jessica venceu em 15/12: aulas em pausa, horário livre.
const jes = extra => aluno('jes', 'Jessica Teste', mensal('2026-12-15', extra)), ser = aluno('ser', 'Sergio Teste'), car = aluno('car', 'Carla Teste'), bru = aluno('bru', 'Bruno Teste'), edu = aluno('edu', 'Edu Teste'), duda = aluno('duda', 'Duda Teste');
const serie = aula('a-jes', 'jes', [1, 3, 5], '17:45', '2026-08-03', {location: 'Academia Teste', notes: 'Trazer toalha', lead: 30});
const quartaDoSergio = aula('a-ser', 'ser', [3], '17:45', '2026-12-16');
const todos = [jes(), ser, car, bru, edu, duda];
const dias = (sid, hora, ...datas) => datas.map(d => d + ' ' + hora + ' ' + sid);
const SEG = ['2026-12-28', '2027-01-04', '2027-01-11'], QUA = ['2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13'], QUI = ['2026-12-24', '2026-12-31', '2027-01-07', '2027-01-14'], SEX = ['2026-12-25', '2027-01-01', '2027-01-08', '2027-01-15'];
const pagos = async pg => (await guardado(pg)).payments.map(p => [p.studentId, p.dueDate, p.amount]);
const criarAula = (...a) => T.criarAula(...a), editarAula = (...a) => T.editarAula(...a);

cena('1. Fluxo inteiro: venceu, o horário foi dado a outro, pagou', async conferir => {
  const E = estado([jes(), ser, bru], [serie, aula('a-bru', 'bru', [2, 4], '17:00', '2026-12-01')]), roteiro = async pg => {
    const livre = doAluno(await agenda(pg), 'jes'), criou = await criarAula(pg, 'ser', 3, '17:45', '2026-12-23'); await T.pagar(pg, 'jes'); return {livre, criou}; };
  const a = await T.abrir(sem, E), ra = await roteiro(a), b = await T.abrir(com, E), rb = await roteiro(b);
  conferir('CONTROLE: sem a correção, os dois caem às 17:45 de quarta e nada avisa', [(await agenda(a, 2)).filter(x => x.includes('17:45')), await aviso(a)], [['2026-12-23 17:45 jes', '2026-12-23 17:45 ser'], null]);
  conferir('vencida: as aulas saem da agenda e o horário fica livre, como antes', [ra, rb], Array(2).fill({livre: [], criou: 'Aula salva; avisos atualizados.'}));
  const ga = semIds(await guardado(a)), gb = semIds(await guardado(b)), nova = gb.lessons.find(l => l.studentId === 'ser').id;
  conferir('pagamento registrado uma vez, com o vencimento avançado', [await pagos(b), gb.students[0].dueDate], [[['jes', '2026-12-15', '240']], '2027-01-15']);
  const {lessonReturns, history, ...resto} = gb, {history: hs, ...restoSem} = ga; conferir('pagamento, alunos, aulas e situações ficam iguais aos da versão sem a correção', [resto, history.slice(1)], [restoSem, hs]);
  conferir('grava só a retenção da quarta, sem nomes', lessonReturns, {hold: {'a-jes|3|2026-12-23||17:45|60': true}, shared: {}, past: {}});
  conferir('histórico', history[0].text, 'Horário ocupado · Jessica Teste · quarta às 17:45, com Sergio Teste');
  conferir('aviso', await aviso(b), 'Horário ocupado | × | Pagamento registrado. Próximo vencimento: 15/01/2027. | Este horário de Jessica Teste está com outro aluno. Fica fora da agenda, sem despertador, até você decidir. | Quarta, 17:45 às 18:45 | Toda semana, a partir de 23/12/2026 | Sergio Teste | 17:45 às 18:45 | Outro horário | Manter os dois | Já na agenda: segunda e sexta às 17:45. Se você fechar, o pagamento continua registrado e o lembrete fica no Painel. | Decidir depois');
  const ag = await agenda(b); conferir('segunda e sexta voltaram sozinhas; quarta é só do Sergio', [doAluno(ag, 'jes'), doAluno(ag, 'ser')], [dias('jes', '17:45', ...SEG, ...SEX).sort(), dias('ser', '17:45', ...QUA)]);
  conferir('o celular toca exatamente o que está na agenda', await toca(b), ag.sort()); conferir('confirmações: só a do pagamento', b.dialogos.length, 1); if (!nova) conferir('aula do Sergio', nova);
});

cena('2. Pagamento sem choque: nada muda', async conferir => {
  for (const [nome, E] of [['em dia, pagou adiantado', estado([jes({dueDate: '2026-12-28'}), ser], [serie, aula('a-ser', 'ser', [2], '17:45', '2026-12-01')])], ['atrasado, horário livre', estado([jes(), ser], [serie, aula('a-ser', 'ser', [2], '17:45', '2026-12-01')])],
    ['atrasado, vizinhos encostados', estado([jes(), ser, car], [serie, aula('a-ser', 'ser', [1, 3, 5], '18:45', '2026-12-16'), aula('a-car', 'car', [1, 3, 5], '17:00', '2026-12-16', {duration: 45})])],
    ['atrasado, o outro também está em pausa', estado([jes(), aluno('ser', 'Sergio Teste', mensal('2026-12-10'))], [serie, quartaDoSergio])], ['aluno sem aula', estado([jes(), ser], [quartaDoSergio])]]) {
    const a = await T.abrir(sem, E), b = await T.abrir(com, E); await T.pagar(a, 'jes'); await T.pagar(b, 'jes');
    conferir(nome + ': dados gravados iguais aos da versão sem a correção', semIds(await guardado(b)), semIds(await guardado(a)));
    conferir(nome + ': agenda, alarmes e recado iguais; nenhum aviso', [await agenda(b), await toca(b), await recado(b), await aviso(b)], [await agenda(a), await toca(a), await recado(a), null]);
    conferir(nome + ': nenhum cartão no Painel', await cartao(b), null);
  }
});

cena('3. Horários parcialmente sobrepostos', async conferir => {
  const pg = await T.abrir(com, estado(todos, [serie, aula('a-car', 'car', [5], '18:30', '2026-12-18'), aula('a-edu', 'edu', [1], '16:30', '2026-12-21', {duration: 90}), aula('a-bru', 'bru', [1], '18:45', '2026-12-21'), aula('a-duda', 'duda', [3], '17:00', '2026-12-16', {duration: 45})])); await T.pagar(pg, 'jes');
  const t = await aviso(pg); conferir('sexta com a Carla (15 min) e segunda com o Edu (15 min); quem só encosta não conta', [t.includes('2 horários ocupados'), t.includes('Carla Teste | 18:30 às 19:30 | 15 min em comum'), t.includes('Edu Teste | 16:30 às 18:00 | 15 min em comum'), /Bruno|Duda/.test(t)], [true, true, true, false]);
  conferir('quarta voltou', doAluno(await agenda(pg), 'jes'), dias('jes', '17:45', ...QUA));
  const v = await T.abrir(com, estado([jes()], [serie, aula('a-vis', '', null, '18:00', '2026-12-28', {guestName: 'Visitante Teste'})])); await T.pagar(v, 'jes');
  conferir('visitante sem cadastro também ocupa o horário', [(await aviso(v)).split(' | ').slice(4, 10), doAluno(await agenda(v), 'Visitante Teste').length], [['Segunda, 28/12/2026, 17:45 às 18:45', 'Só nessa data', 'Visitante Teste', '18:00 às 19:00', '45 min em comum', 'Outro horário'], 1]);
});

cena('4. Vários dias, várias aulas e vários alunos', async conferir => {
  const pg = await T.abrir(com, estado(todos, [serie, aula('a-jes2', 'jes', [2], '07:00', '2026-08-04', {duration: 90}), aula('a-jes3', 'jes', null, '09:00', '2026-12-26'), aula('a-ser', 'ser', [1, 3], '17:45', '2026-12-16'), aula('a-car', 'car', [5], '18:00', '2026-12-18'),
    aula('a-edu', 'edu', [2], '08:00', '2026-12-22'), aula('a-bru', 'bru', null, '09:30', '2026-12-26'), aula('a-duda', 'duda', null, '18:00', '2027-01-06'), {...aula('a-exp', '', null, '18:15', '2026-12-25'), guestName: 'Visitante Teste'}])); await T.pagar(pg, 'jes');
  conferir('todos os choques, em ordem, com dia, horário e aluno (inclusive aula experimental)', await aviso(pg), '5 horários ocupados | × | Pagamento registrado. Próximo vencimento: 15/01/2027. | Estes horários de Jessica Teste estão com outros alunos. Ficam fora da agenda, sem despertador, até você decidir. | ' +
    'Quarta, 17:45 às 18:45 | Toda semana, a partir de 23/12/2026 | Sergio Teste | 17:45 às 18:45 | Duda Teste | 18:00 às 19:00 | Só em 06/01/2027 | 45 min em comum | Outro horário | Manter todos | ' +
    'Sexta, 17:45 às 18:45 | Toda semana, a partir de 25/12/2026 | Carla Teste | 18:00 às 19:00 | 45 min em comum | Visitante Teste | 18:15 às 19:15 | Só em 25/12/2026 | 30 min em comum | Outro horário | Manter todos | ' +
    'Sábado, 26/12/2026, 09:00 às 10:00 | Só nessa data | Bruno Teste | 09:30 às 10:30 | 30 min em comum | Outro horário | Manter os dois | ' +
    'Segunda, 17:45 às 18:45 | Toda semana, a partir de 28/12/2026 | Sergio Teste | 17:45 às 18:45 | Outro horário | Manter os dois | ' +
    'Terça, 07:00 às 08:30 | Toda semana, a partir de 29/12/2026 | Edu Teste | 08:00 às 09:00 | 30 min em comum | Outro horário | Manter os dois | Se você fechar, o pagamento continua registrado e o lembrete fica no Painel. | Decidir depois');
  conferir('nada dela na agenda nem no celular (só a de hoje às 07:00, que já passou)', [doAluno(await agenda(pg), 'jes'), doAluno(await toca(pg), 'jes')], Array(2).fill(['2026-12-22 07:00 jes']));
  conferir('Painel', await cartao(pg), 'Horários ocupados | Jessica Teste | Quarta, sexta e segunda às 17:45; sábado, 26/12/2026 às 09:00; terça às 07:00 | Resolver');
});

cena('5. Atendimento compartilhado: manter os dois', async conferir => {
  const E = estado([jes(), ser], [serie, quartaDoSergio]), pg = await T.abrir(com, E); await T.pagar(pg, 'jes'); const antes = await guardado(pg), ag = await agenda(pg);
  pg.aceitar = false; await T.botao(pg, 'a-jes|3', 'manter');
  conferir('pede confirmação com dia, horários e nomes', pg.dialogos.at(-1), 'Manter os dois no mesmo horário?\n\nQuarta\n17:45 às 18:45 · Jessica Teste\n17:45 às 18:45 · Sergio Teste\n\nAs aulas ficam juntas na agenda e cada aluno continua com o próprio aviso no celular.');
  conferir('cancelou: nada muda e o aviso continua aberto', [await guardado(pg), await agenda(pg), (await aviso(pg)).startsWith('Horário ocupado')], [antes, ag, true]);
  pg.aceitar = true; await T.botao(pg, 'a-jes|3', 'manter');
  conferir('confirmou: fecha o aviso e diz o que fez', [await aviso(pg), await recado(pg)], [null, 'Jessica Teste e Sergio Teste ficam juntos: quarta às 17:45.']);
  const g = await guardado(pg); conferir('guarda o par e nada mais', [g.lessonReturns, g.lessons, g.payments.length, g.history[0].text], [{hold: {}, shared: {'a-jes|a-ser|3|17:45|60|17:45|60': true}, past: {}}, antes.lessons, 1, 'Horário compartilhado · Jessica Teste e Sergio Teste · quarta às 17:45']);
  conferir('os dois na agenda e no celular, uma vez cada', [(await agenda(pg)).filter(x => x.startsWith('2026-12-23')), (await toca(pg)).filter(x => x.startsWith('2026-12-23')), await cartao(pg)], [['2026-12-23 17:45 jes', '2026-12-23 17:45 ser'], ['2026-12-23 17:45 jes', '2026-12-23 17:45 ser'], null]);
  conferir('editar o local da aula do Sergio continua possível', await editarAula(pg, 'a-ser', {lessonLocation: 'Parque Teste'}), 'Alterações salvas; avisos atualizados.');
  conferir('mudar o horário dele para outro que bate com ela é recusado', await editarAula(pg, 'a-ser', {lessonTime: '17:30'}), 'Horário ocupado: 23/12/2026 · 17:45–18:45 · Jessica Teste. Escolha outro horário.'); await pg.evaluate(() => closeDialog('lessonDialog'));
  // Venceu de novo e pagou: a decisão continua valendo.
  const local = await pg.evaluate(() => ({agendaHorarioVolta_v1: localStorage.getItem('agendaHorarioVolta_v1')})), m = await T.abrir(com, await guardado(pg), {agora: '2027-01-19T10:00:00-04:00', local});
  const fora = doAluno(await agenda(m, 7, '2027-01-19'), 'jes'); await T.pagar(m, 'jes'); conferir('no mês seguinte: pausa, paga e volta ao horário dividido, sem perguntar de novo', [fora, await aviso(m), (await agenda(m, 7, '2027-01-19')).filter(x => x.startsWith('2027-01-20')), await pagos(m)],
    [[], null, ['2027-01-20 17:45 jes', '2027-01-20 17:45 ser'], [['jes', '2027-01-15', '240'], ['jes', '2026-12-15', '240']]]);
});

cena('6. Outro horário para o dia da série', async conferir => {
  const pg = await T.abrir(com, estado([jes(), ser, bru], [serie, quartaDoSergio, aula('a-bru', 'bru', [2, 4], '17:00', '2026-12-01')])); await T.pagar(pg, 'jes'); await T.botao(pg, 'a-jes|3', 'outro');
  const form = T.item(pg, 'a-jes|3'), livres = () => form.locator('[data-hv="livre"]').allInnerTexts();
  conferir('abre no mesmo dia, mostra quem ocupa e os 6 livres mais próximos', [await form.locator('.ap-hv-estado').innerText(), await livres()], ['Ocupado: Sergio Teste, 17:45 às 18:45.', ['16:00', '16:30', '16:45', '18:45', '19:00', '19:30']]);
  await form.locator('[name="dia"]').selectOption('4'); conferir('trocou o dia: livres de quinta, encostados na aula do Bruno', await livres(), ['15:30', '16:00', '18:00', '18:30', '19:00', '19:30']);
  const antes = await guardado(pg); conferir('horário de outro aluno: mostra quem está', await T.outroHorario(pg, 'a-jes|3', '2', '17:30'), 'Ocupado: Bruno Teste, 17:00 às 18:00.');
  conferir('… e recusa ao salvar, sem mudar nada', [await recado(pg), await guardado(pg)], ['Horário ocupado: 22/12/2026 · 17:00–18:00 · Bruno Teste. Escolha outro horário.', antes]);
  await form.locator('[name="dia"]').selectOption('4'); await form.locator('[data-hv="livre"]', {hasText: '18:00'}).tap(); conferir('escolheu 18:00 de quinta', [await form.locator('.ap-hv-estado').innerText(), await form.locator('[aria-pressed="true"]').allInnerTexts()], ['Livre. Começa em 24/12/2026.', ['18:00']]);
  await form.locator('button[type="submit"]').tap(); await pg.clock.runFor(300);
  const g = await guardado(pg), ag = await agenda(pg); conferir('salvou, fechou e disse a partir de quando', [await aviso(pg), await recado(pg), g.history[0].text], [null, 'Jessica Teste mudou para quinta às 18:00, a partir de 24/12/2026.', 'Horário mudado · Jessica Teste · quarta às 17:45 → quinta às 18:00']);
  conferir('três aulas por semana, como antes, sem choque', [doAluno(ag, 'jes'), doAluno(ag, 'ser')], [[...dias('jes', '17:45', ...SEG, ...SEX), ...dias('jes', '18:00', ...QUI)].sort(), dias('ser', '17:45', ...QUA)]);
  conferir('o celular toca o mesmo', await toca(pg), [...ag].sort());
  const {id, date, time, repeatDays, ...resto} = g.lessons.at(-1), {id: i0, date: d0, time: t0, repeatDays: r0, ...original} = serie; conferir('a aula nova leva local, aviso, duração e observações', [resto, repeatDays], [original, [4]]);
  conferir('as quartas passadas continuam na agenda', doAluno(await agenda(pg, 14, '2026-12-01'), 'jes'), dias('jes', '17:45', '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14'));
  conferir('nada pendente', [g.lessonReturns.hold, await cartao(pg), g.payments.length], [{}, null, 1]);
});

cena('7. Outro horário: único dia da série', async conferir => {
  const so = aula('a-jes', 'jes', [3], '17:45', '2026-08-05'), pg = await T.abrir(com, estado([jes(), ser], [so, quartaDoSergio], {occurrenceStatus: {'a-jes|2026-12-09': 'realizada', 'a-jes|2026-12-02': 'cancelada'}})); await T.pagar(pg, 'jes'); await T.outroHorario(pg, 'a-jes|3', '5', '09:00');
  conferir('sextas 09:00', [doAluno(await agenda(pg), 'jes'), await toca(pg)], [dias('jes', '09:00', ...SEX), [...dias('jes', '09:00', ...SEX), ...dias('ser', '17:45', ...QUA)].sort()]);
  conferir('passado preservado com as situações', await pg.evaluate(() => occurrences(parseDate('2026-11-23'), 22).map(o => o.date + ' ' + o.status)), ['2026-11-25 agendada', '2026-12-02 cancelada', '2026-12-09 realizada']);
  const nunca = await T.abrir(com, estado([jes(), ser], [aula('a-jes', 'jes', [3], '17:45', '2026-12-23'), quartaDoSergio])); await T.pagar(nunca, 'jes'); await T.outroHorario(nunca, 'a-jes|3', '3', '19:00');
  conferir('série que ainda não tinha começado: a própria aula muda, sem sobra', (await guardado(nunca)).lessons.map(l => [l.id, l.date, l.time, l.repeat, l.repeatDays]), [['a-jes', '2026-12-23', '19:00', 'weekly', [3]], ['a-ser', '2026-12-16', '17:45', 'weekly', [3]]]);
});

cena('8. O choque só começa daqui a algumas semanas', async conferir => {
  const pg = await T.abrir(com, estado([jes(), ser], [serie, aula('a-ser', 'ser', [3], '17:45', '2027-01-06')], {occurrenceStatus: {'a-jes|2026-12-23': 'confirmada'}})); await T.pagar(pg, 'jes');
  conferir('as quartas antes do choque voltaram', doAluno(await agenda(pg), 'jes').filter(x => QUA.some(d => x.startsWith(d))), dias('jes', '17:45', '2026-12-23', '2026-12-30'));
  conferir('diz o que continua no horário de antes', await T.outroHorario(pg, 'a-jes|3', '4', '18:00'), 'Livre. Começa em 07/01/2027. As aulas até 30/12/2026 continuam no horário de antes.');
  conferir('nenhuma semana perde nem dobra aula', [doAluno(await agenda(pg), 'jes'), doAluno(await toca(pg), 'jes')], Array(2).fill([...dias('jes', '17:45', ...SEG, ...SEX, '2026-12-23', '2026-12-30'), ...dias('jes', '18:00', '2027-01-07', '2027-01-14')].sort()));
  conferir('a confirmação de 23/12 foi junto', await pg.evaluate(() => occurrences(parseDate('2026-12-23'), 1).map(o => o.status)), ['confirmada']);
  // Férias: três semanas seguidas canceladas não escondem o choque que vem depois delas.
  const canceladas = (id, ...datas) => ({occurrenceStatus: Object.fromEntries(datas.map(d => [id + '|' + d, 'cancelada']))}), f = await T.abrir(com, estado([jes(), ser], [serie, quartaDoSergio], canceladas('a-ser', ...QUA.slice(0, 3)))); await T.pagar(f, 'jes');
  conferir('Sergio de férias por três quartas: ela volta nelas, e o aviso conta a partir da seguinte', [(await aviso(f))?.includes('Quarta, 17:45 às 18:45 | Toda semana, a partir de 13/01/2027 | Sergio Teste'), doAluno(await agenda(f), 'jes').filter(x => QUA.some(d => x.startsWith(d)))], [true, dias('jes', '17:45', ...QUA.slice(0, 3))]);
  const g = await T.abrir(com, estado([jes(), ser, bru], [serie, quartaDoSergio], canceladas('a-jes', ...SEX.slice(0, 3)))); await T.pagar(g, 'jes'); await g.locator('#apHorarioVolta .close').tap();
  conferir('Jessica de férias por três sextas: a sexta continua sendo dela', await criarAula(g, 'bru', 5, '17:45', '2026-12-23'), 'Horário ocupado: 15/01/2027 · 17:45–18:45 · Jessica Teste. Escolha outro horário.');
});

cena('9. Choque em uma data só', async conferir => {
  const E = estado([jes(), bru], [serie, aula('a-jes2', 'jes', null, '09:00', '2026-12-26'), aula('a-bru', 'bru', null, '18:00', '2026-12-30'), aula('a-bru2', 'bru', null, '09:30', '2026-12-26')], {occurrenceStatus: {'a-jes2|2026-12-26': 'confirmada'}}), pg = await T.abrir(com, E); await T.pagar(pg, 'jes');
  conferir('só as duas datas saem', [doAluno(await agenda(pg), 'jes'), Object.keys((await guardado(pg)).lessonReturns.hold).sort()], [dias('jes', '17:45', ...SEG, ...SEX, ...QUA.filter(d => d !== '2026-12-30')).sort(), ['a-jes2|2026-12-26|2026-12-26||09:00|60', 'a-jes|2026-12-30|2026-12-30||17:45|60']]);
  conferir('horário que já passou é recusado', [await T.outroHorario(pg, 'a-jes|2026-12-30', '2026-12-22', '08:00'), await recado(pg)], ['Esse horário já passou.', 'Escolha um horário que ainda não passou.']);
  await T.outroHorario(pg, 'a-jes|2026-12-30', '2026-12-31', '10:00'); let g = await guardado(pg), nova = g.lessons.find(l => l.date === '2026-12-31');
  conferir('data da série: vira reposição, como na tela de reposição, sem deixar pendência', [nova.repeat, nova.time, nova.notes, g.occurrenceStatus[nova.id + '|2026-12-31'], g.occurrenceStatus['a-jes|2026-12-30'], g.dismissedMakeups], ['none', '10:00', 'Reposição de 2026-12-30. Trazer toalha', 'reposicao', 'cancelada', {'a-jes|2026-12-30': true}]);
  conferir('o aviso segue com a outra', (await aviso(pg)).startsWith('Horário ocupado | × | Pagamento registrado.'), true); await T.outroHorario(pg, 'a-jes2|2026-12-26', '2026-12-27', '08:00'); g = await guardado(pg);
  conferir('aula avulsa: muda no lugar e leva a confirmação', [g.lessons.filter(l => l.id === 'a-jes2').map(l => [l.date, l.time]), g.occurrenceStatus['a-jes2|2026-12-27'], 'a-jes2|2026-12-26' in g.occurrenceStatus], [[['2026-12-27', '08:00']], 'confirmada', false]);
  conferir('agenda e celular', [doAluno(await agenda(pg), 'jes'), doAluno(await toca(pg), 'jes'), await aviso(pg)], [...Array(2).fill([...dias('jes', '17:45', ...SEG, ...SEX, ...QUA.filter(d => d !== '2026-12-30')), '2026-12-27 08:00 jes', '2026-12-31 10:00 jes'].sort()), null]);
});

cena('10. Fechar o aviso não perde o pagamento nem reativa nada', async conferir => {
  const E = estado([jes(), ser], [serie, quartaDoSergio]), certa = [...dias('jes', '17:45', ...SEG, ...SEX), ...dias('ser', '17:45', ...QUA)].sort();
  for (const [nome, fechar] of [['no ×', pg => pg.locator('#apHorarioVolta .close').tap()], ['em "Decidir depois"', pg => pg.locator('#apHorarioVolta', {hasText: 'Decidir'}).getByText('Decidir depois').tap()], ['com Esc', pg => pg.keyboard.press('Escape')],
    ['com o voltar do Android', pg => pg.evaluate(() => handleAgendaSystemBack())], ['com "Voltar" da barra', pg => pg.locator('#previousPageButton').tap()], ['com "Painel" da barra', pg => pg.locator('#panelReturnButton').tap()]]) {
    const pg = await T.abrir(com, E); await T.pagar(pg, 'jes'); const antes = await guardado(pg), aberto = !!await aviso(pg); await fechar(pg); await pg.clock.runFor(4000);
    conferir(nome + ': fechou; dados iguais; agenda e celular sem o choque; lembrete no Painel', [aberto, await aviso(pg), await guardado(pg), (await agenda(pg)).sort(), await toca(pg), await cartao(pg)], [true, null, antes, certa, certa, 'Horário ocupado | Jessica Teste | Quarta às 17:45 · com Sergio Teste | Resolver']);
    await T.reabrir(pg); conferir(nome + ': reabrindo o app, tudo igual e o aviso não volta sozinho', [await guardado(pg), await aviso(pg), (await agenda(pg)).sort(), await toca(pg), (await cartao(pg)) !== null], [antes, null, certa, certa, true]);
  }
  const pg = await T.abrir(com, E); await T.pagar(pg, 'jes'); await pg.locator('#apHorarioVolta .close').tap(); await pg.evaluate(() => showScreen('dashboard')); await pg.locator('#apHorarioPendente button').tap(); await pg.clock.runFor(300);
  conferir('"Resolver" do Painel abre o aviso sem repetir o pagamento', (await aviso(pg)).replace(/ \| Quarta.*/, ''), 'Horário ocupado | × | Este horário de Jessica Teste está com outro aluno. Fica fora da agenda, sem despertador, até você decidir.');
  await pg.locator('#apHorarioVolta .close').tap(); await pg.evaluate(() => openStudentProfile('jes')); await pg.clock.runFor(300);
  conferir('perfil: uma linha com "Resolver"', await pg.locator('#profileHorarioVolta').allInnerTexts().then(l => l.map(t => t.replace(/\s*\n\s*/g, ' | '))), ['Horário ocupado | Quarta às 17:45 · com Sergio Teste | Resolver']);
  await pg.locator('#profileHorarioVolta button').tap(); await pg.clock.runFor(300); await T.outroHorario(pg, 'a-jes|3', '3', '19:00'); conferir('resolvido pelo perfil: a linha some e o perfil continua aberto', [await pg.locator('#profileHorarioVolta').count(), await pg.evaluate(() => dialogStack.map(d => d.id))], [0, ['studentProfileDialog']]);
});

cena('11. Interrupção durante o processo', async conferir => {
  const E = estado([jes(), ser], [serie, quartaDoSergio]), certa = [...dias('jes', '17:45', ...SEG, ...SEX), ...dias('ser', '17:45', ...QUA)].sort(), chave = 'a-jes|3|2026-12-23||17:45|60';
  // O app morre logo depois de o pagamento ser gravado: nenhuma outra gravação acontece.
  const a = await T.abrir(com, E); await a.evaluate(() => { const grava = Storage.prototype.setItem; let pago = false; Storage.prototype.setItem = function (k, v) { if (pago) return; grava.call(this, k, v); if (k === 'agendaPersonalTL_v1' && JSON.parse(v).payments.length) pago = true; }; }); await T.pagar(a, 'jes');
  const meio = await guardado(a); conferir('gravado até a morte: o pagamento, sem a retenção', [meio.payments.length, meio.students[0].dueDate, 'lessonReturns' in meio], [1, '2027-01-15', false]);
  await T.reabrir(a); const depois = await guardado(a); conferir('ao reabrir: percebe a volta, tira a quarta e avisa sem abrir janela', [depois.lessonReturns.hold, (await agenda(a)).sort(), await toca(a), await aviso(a), await recado(a)], [{[chave]: true}, certa, certa, null, 'Horário ocupado: Jessica Teste, quarta às 17:45. Resolva no Painel.']);
  conferir('um pagamento só, e o lembrete no Painel', [await pagos(a), (await cartao(a)) !== null], [[['jes', '2026-12-15', '240']], true]);
  await T.reabrir(a); conferir('reabrir de novo não repete nada', [(await guardado(a)).history.length, (await guardado(a)).lessonReturns], [depois.history.length, depois.lessonReturns]);
  // Recarregou com o aviso aberto, no meio da escolha.
  const b = await T.abrir(com, E); await T.pagar(b, 'jes'); await T.botao(b, 'a-jes|3', 'outro'); const gb = await guardado(b); await T.reabrir(b); conferir('fechou no meio da escolha: nada perdido, nada mudado', [await guardado(b), (await agenda(b)).sort()], [gb, certa]);
  // Sem espaço para gravar o pagamento: comportamento atual, e nada muda na agenda.
  const c = await T.abrir(com, E), encher = pg => pg.evaluate(() => { window.__grava = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'agendaPersonalTL_v1') throw new DOMException('cheio', 'QuotaExceededError'); return __grava.call(this, k, v); }; });
  await encher(c); await T.pagar(c, 'jes'); conferir('sem espaço: o app diz que não salvou, nada foi pago e nenhum aviso abre', [await recado(c), await guardado(c), await aviso(c), doAluno(await agenda(c), 'jes')], ['Não foi possível salvar. O pagamento anterior foi mantido.', E, null, []]);
  const h = await T.abrir(com, E); await T.pagar(h, 'jes'); await h.locator('#apHorarioVolta .close').tap(); const pendente = await guardado(h); await encher(h); await T.pagar(h, 'jes');
  conferir('já havia pendência e o pagamento seguinte não coube: o aviso não abre dizendo que foi registrado', [await recado(h), await guardado(h), await aviso(h)], ['Não foi possível salvar. O pagamento anterior foi mantido.', pendente, null]);
  // Só a segunda gravação falha.
  const d = await T.abrir(com, E); await d.evaluate(() => { window.__grava = Storage.prototype.setItem; let n = 0; Storage.prototype.setItem = function (k, v) { if (k === 'agendaPersonalTL_v1' && JSON.parse(v).payments.length && n++) throw new DOMException('cheio', 'QuotaExceededError'); return __grava.call(this, k, v); }; }); await T.pagar(d, 'jes');
  conferir('faltou espaço só para a retenção: pagamento salvo, choque fora da agenda e do celular, aviso aberto', [(await guardado(d)).payments.length, 'lessonReturns' in await guardado(d), (await agenda(d)).sort(), await toca(d), !!await aviso(d)], [1, false, certa, certa, true]);
  await T.botao(d, 'a-jes|3', 'manter'); conferir('a decisão não finge que salvou', await recado(d), 'Não foi possível salvar. A agenda não mudou; tente novamente.');
  await T.outroHorario(d, 'a-jes|3', '3', '19:00'); conferir('… nem a troca de horário', [await recado(d), (await agenda(d)).sort()], ['Não foi possível salvar. A agenda não mudou; tente novamente.', certa]);
  await d.evaluate(() => { Storage.prototype.setItem = __grava; syncNativeAlarms(); }); conferir('voltou a caber: a retenção é gravada na conferência seguinte', (await guardado(d)).lessonReturns.hold, {[chave]: true});
});

cena('12. Pix com comprovante', async conferir => {
  const pg = await T.abrir(com, estado([jes(), ser], [serie, quartaDoSergio])); await pg.evaluate(() => { showScreen('finance'); setFinanceView('overdue'); openFinanceReceipt('jes'); });
  await pg.locator('#receiptFile').setInputFiles({name: 'comprovante.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')});
  await pg.waitForFunction(() => !document.getElementById('receiptFields').disabled || !document.getElementById('receiptManual').hidden); await pg.evaluate(() => document.getElementById('receiptManual').click()); await pg.waitForFunction(() => !document.getElementById('receiptFields').disabled);
  await pg.evaluate(() => { const v = (i, x) => { const e = document.getElementById(i); e.value = x; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }; v('receiptPayer', 'Jessica Teste'); v('receiptAmount', '240,00'); v('receiptPaymentDate', '2026-12-22');
    for (const i of ['receiptConfirmPayer', 'receiptConfirmAmount', 'receiptConfirmDate']) document.getElementById(i).click(); document.getElementById('financeReceiptForm').requestSubmit(); });
  await pg.waitForFunction(() => state.payments.length > 0 && !document.getElementById('financeReceiptDialog').classList.contains('open')); await pg.clock.runFor(300);
  conferir('a baixa pelo Pix também confere o horário', [(await aviso(pg)).startsWith('Horário ocupado | × | Pagamento registrado. Próximo vencimento: 15/01/2027.'), await pg.evaluate(() => dialogStack.map(d => d.id)), await recado(pg)], [true, ['apHorarioVolta'], null]);
  const g = await guardado(pg); conferir('um pagamento, com o comprovante', [g.payments.length, g.payments[0].method, g.payments[0].receipt.payer, g.financeReceiptLedger.length], [1, 'pix', 'Jessica Teste', 1]);
});

cena('13. Continua vencido, arquivado e correções de cadastro', async conferir => {
  const E = venc => estado([jes({dueDate: venc}), ser], [serie, quartaDoSergio]), a = await T.abrir(com, E('2026-11-20'), {local: {agendaPagamentoPendenteAviso_v1: '2026-12-22'}}); await T.pagar(a, 'jes');
  conferir('dois meses atrasados, pagou um: continua em pausa, sem aviso', [await aviso(a), doAluno(await agenda(a), 'jes'), 'lessonReturns' in await guardado(a)], [null, [], false]); await T.pagar(a, 'jes');
  conferir('pagou o segundo: agora sim, avisa', [(await aviso(a))?.includes('Próximo vencimento: 20/01/2027.'), (await pagos(a)).length], [true, 2]);
  const arq = {archived: true, archivedAt: '2026-12-17T12:00:00.000Z', archiveReason: 'payment-overdue', archiveDueDate: '2026-12-15', paymentOverdue: true, overdueDueDate: '2026-12-15'}, b = await T.abrir(com, estado([jes(arq), ser], [serie, quartaDoSergio])); await T.pagar(b, 'jes');
  conferir('arquivado por falta de pagamento: pagar não reativa nem avisa, como hoje', [await aviso(b), (await guardado(b)).students[0].archived, doAluno(await agenda(b), 'jes')], [null, true, []]);
  await b.evaluate(() => { const x = document.createElement('button'); x.id = 'reativar'; x.style = 'position:fixed;top:0;left:0;z-index:999;width:60px;height:60px'; x.onclick = () => toggleStudentArchive('jes'); document.body.append(x); }); await b.locator('#reativar').tap(); await b.clock.runFor(300);
  conferir('ao reativar: a confirmação atual lista o choque e o aviso abre para resolver', [b.dialogos.at(-1).includes('Atenção: quarta-feira 17:45 bate com Sergio Teste.'), (await aviso(b))?.startsWith('Horário ocupado | × | Este horário de Jessica Teste está com outro aluno.'), (await agenda(b)).filter(x => x.startsWith('2026-12-23'))], [true, true, ['2026-12-23 17:45 ser']]);
  const manual = {...arq, archiveReason: 'manual', paymentOverdue: false, dueDate: '2027-01-15'}, E2 = estado([jes(manual), ser], [serie, quartaDoSergio]), c = await T.abrir(sem, E2), d = await T.abrir(com, E2); for (const pg of [c, d]) { await pg.evaluate(() => toggleStudentArchive('jes')); await pg.clock.runFor(300); }
  conferir('arquivado pelo professor (sem relação com pagamento): igual à versão atual', [semIds(await guardado(d)).lessons, await agenda(d), d.dialogos, await aviso(d)], [semIds(await guardado(c)).lessons, await agenda(c), c.dialogos, null]);
  const e = await T.abrir(com, E('2026-12-15')); await e.evaluate(() => { openEditStudent('jes'); document.getElementById('studentDueDate').value = '2027-01-10'; document.getElementById('studentForm').requestSubmit(); }); await e.clock.runFor(300);
  conferir('vencimento corrigido no cadastro: avisa, sem falar em pagamento', [(await aviso(e))?.startsWith('Horário ocupado | × | Este horário'), (await pagos(e)).length], [true, 0]);
  const f = await T.abrir(com, estado([jes({...arq, dueDate: '2027-01-15', overdueDueDate: '2027-01-15'}), ser], [serie, quartaDoSergio])); await f.evaluate(() => { showScreen('finance'); setFinanceView('overdue'); }); await f.locator('.finance-card[data-student-id="jes"] button', {hasText: 'Retirar atraso'}).tap(); await f.clock.runFor(300);
  conferir('atraso retirado de quem está arquivado: continua arquivado e fora da agenda, sem aviso', [(await guardado(f)).students[0].archived, doAluno(await agenda(f), 'jes'), await aviso(f)], [true, [], null]);
});

cena('14. O horário ficou livre de novo', async conferir => {
  const E = estado([jes(), ser, bru], [serie, quartaDoSergio]), volta = dias('jes', '17:45', ...SEG, ...QUA, ...SEX).sort();
  const a = await T.abrir(com, E); await T.pagar(a, 'jes'); await a.locator('#apHorarioVolta .close').tap(); await editarAula(a, 'a-ser', {lessonTime: '19:00'}); await a.clock.runFor(3000);
  conferir('o Sergio mudou de horário: a quarta volta e o professor é avisado', [doAluno(await agenda(a), 'jes'), doAluno(await toca(a), 'jes'), await recado(a), (await guardado(a)).history[0].text, (await guardado(a)).lessonReturns.hold, await cartao(a)], [volta, volta, 'Horário livre de novo: Jessica Teste voltou para quarta às 17:45.', 'Horário livre de novo · Jessica Teste · quarta às 17:45', {}, null]);
  const b = await T.abrir(com, E); await T.pagar(b, 'jes'); await b.locator('#apHorarioVolta .close').tap(); await b.evaluate(() => { openEditLesson('a-ser'); deleteEditingLesson(); }); await b.clock.runFor(3000); conferir('a aula do Sergio foi excluída: volta', [doAluno(await agenda(b), 'jes'), await recado(b)], [volta, 'Horário livre de novo: Jessica Teste voltou para quarta às 17:45.']);
  const c = await T.abrir(com, E); await T.pagar(c, 'jes'); await c.locator('#apHorarioVolta .close').tap(); await c.evaluate(() => deleteStudent('jes')); await c.locator('#studentDeleteDialog [data-apx-input]').fill('EXCLUIR'); await c.locator('#studentDeleteDialog [data-apx-go]').tap(); await c.waitForFunction(() => !state.students.some(s => s.id === 'jes')); const some = await cartao(c); await c.evaluate(() => showScreen('today'));
  conferir('aluna excluída definitivamente: nenhuma sobra, nem no histórico', [some, (await guardado(c)).lessonReturns, (await historico(c)).some(t => t.includes('Jessica'))], [null, {hold: {}, shared: {}, past: {}}, false]);
  const d = await T.abrir(com, E); await T.pagar(d, 'jes'); await d.locator('#apHorarioVolta .close').tap(); await editarAula(d, 'a-jes', {lessonTime: '06:00'}); conferir('mudou o horário dela na tela de edição: nada fica retido', [doAluno(await agenda(d), 'jes'), (await guardado(d)).lessonReturns.hold, await cartao(d)], [dias('jes', '06:00', ...SEG, ...QUA, ...SEX).sort(), {}, null]);
  const f = await T.abrir(com, estado([jes(), ser, duda], [serie, quartaDoSergio, aula('a-duda', 'duda', null, '18:00', '2027-01-06')])); await T.pagar(f, 'jes'); await f.locator('#apHorarioVolta .close').tap(); await editarAula(f, 'a-ser', {lessonTime: '19:00'}); const semDuda = volta.filter(x => !x.startsWith('2027-01-06'));
  conferir('o Sergio saiu, mas a Duda ocupa uma data: a série volta e só essa data continua fora', [doAluno(await agenda(f), 'jes'), doAluno(await toca(f), 'jes'), await cartao(f)], [semDuda, semDuda, 'Horário ocupado | Jessica Teste | Quarta, 06/01/2027 às 17:45 · com Duda Teste | Resolver']);
  // O horário retido não fica reservado: dá para usar a vaga dele fora do choque.
  const e = await T.abrir(com, estado([jes(), ser, bru], [serie, aula('a-ser', 'ser', [3], '18:30', '2026-12-16')])); await T.pagar(e, 'jes'); await e.locator('#apHorarioVolta .close').tap(); conferir('a vaga continua livre para outro aluno', await criarAula(e, 'bru', 3, '17:30', '2026-12-23'), 'Aula salva; avisos atualizados.');
  await e.locator('#apHorarioPendente button').tap().catch(() => {}); conferir('e o aviso passa a mostrar os dois', await e.evaluate(() => APHorarioVolta.pendencias('jes')), [{aula: 'a-jes', dia: '3', de: '2026-12-23', com: ['Sergio Teste', 'Bruno Teste']}]);
});

cena('15. Quem pagou primeiro fica com o horário', async conferir => {
  const dois = estado([jes(), aluno('ser', 'Sergio Teste', mensal('2026-12-18'))], [serie, quartaDoSergio]), pg = await T.abrir(com, dois); await T.pagar(pg, 'jes'); conferir('Jessica paga: o Sergio está em pausa, ela volta inteira', [await aviso(pg), doAluno(await agenda(pg), 'jes').length], [null, 11]);
  await T.pagar(pg, 'ser'); conferir('Sergio paga depois: o aviso é dele', [(await aviso(pg))?.includes('Este horário de Sergio Teste está com outro aluno.'), doAluno(await agenda(pg), 'ser'), doAluno(await agenda(pg), 'jes').length], [true, [], 11]);
  const junto = await T.abrir(com, dois); await junto.evaluate(() => { state.students = state.students.map(s => ({...s, dueDate: '2027-01-15', lastPaidAt: s.id === 'jes' ? '2026-12-22T13:00:00.000Z' : '2026-12-22T12:00:00.000Z'})); renderAll(); syncNativeAlarms(); });
  conferir('os dois chegam pagos ao mesmo tempo (sincronização): sai só quem pagou por último', [doAluno(await agenda(junto), 'ser').length, doAluno(await agenda(junto), 'jes').filter(x => x.startsWith('2026-12-23'))], [4, []]);
});

cena('16. Aula de hoje, virada do dia e decisão dias depois', async conferir => {
  const hoje = [aula('a-jes', 'jes', [2], '11:00', '2026-08-04'), aula('a-ser', 'ser', [2], '11:00', '2026-12-22')], a = await T.abrir(com, estado([jes(), ser], hoje)); await T.pagar(a, 'jes');
  conferir('10:00, aula às 11:00: a de hoje já não toca para os dois', [(await toca(a, 1)), (await aviso(a)).includes('Toda semana, a partir de 22/12/2026')], [['2026-12-22 11:00 ser'], true]);
  for (const agora of ['11:00', '11:30']) { const antes = new Date(Date.parse('2026-12-22T' + agora + ':00-04:00') - 60000).toISOString(), b = await T.abrir(com, estado([jes(), ser], hoje), {agora: antes}); await b.evaluate(() => localStorage.setItem('agendaPagamentoPendenteAviso_v1', '2026-12-22')); await T.pagar(b, 'jes');
    conferir(agora + ', a aula das 11:00 já começou: conta a partir da próxima', (await aviso(b)).includes('Toda semana, a partir de 29/12/2026'), true); }
  const c = await T.abrir(com, estado([jes({dueDate: '2026-12-22'}), ser], [serie]), {agora: '2026-12-22T23:58:00-04:00', local: {agendaPagamentoPendenteAviso_v1: '2026-12-22'}}), antes = doAluno(await agenda(c), 'jes').length; await c.clock.runFor(180000); await c.evaluate(() => { localStorage.setItem('agendaPagamentoPendenteAviso_v1', '2026-12-23'); });
  const pausa = doAluno(await agenda(c), 'jes').length, criou = await criarAula(c, 'ser', 3, '17:45', '2026-12-23'); await T.pagar(c, 'jes'); conferir('app aberto na virada: pausa à meia-noite, horário dado, pagou, avisa', [antes, pausa, criou, (await aviso(c))?.startsWith('Horário ocupado')], [11, 0, 'Aula salva; avisos atualizados.', true]);
  const d = await T.abrir(com, estado([jes(), ser], [serie, quartaDoSergio])); await T.pagar(d, 'jes'); const local = await d.evaluate(() => ({agendaHorarioVolta_v1: localStorage.getItem('agendaHorarioVolta_v1')})), e = await T.abrir(com, await guardado(d), {agora: '2027-01-04T10:00:00-04:00', local});
  await e.evaluate(() => APHorarioVolta.abrir('jes')); await T.botao(e, 'a-jes|3', 'manter'); conferir('decidiu em 04/01: as quartas em que ela ficou fora não aparecem como dadas; as próximas voltam', doAluno(await agenda(e), 'jes').filter(x => QUA.some(q => x.startsWith(q))), dias('jes', '17:45', '2027-01-06', '2027-01-13'));
  conferir('fica registrado o período fora', (await guardado(e)).lessonReturns.hold, {'a-jes|3|2026-12-23|2027-01-03': true});
});

cena('17. Backup em recuperação e nomes com sinais', async conferir => {
  const E = estado([jes(), ser], [serie, quartaDoSergio]), chave = 'agenda_backup_restored_pending_sync_v1_conta', fora = pg => pg.evaluate(() => [Object.keys(state.lessonReturns?.hold || {}), JSON.parse(localStorage.getItem('agendaHorarioVolta_v1')).fora]), voltou = "state.students[0].dueDate = '2027-01-15'; syncNativeAlarms();";
  const a = await T.abrir(com, E); await a.evaluate('globalThis.APBackupRestoring = true; ' + voltou); conferir('recuperação de backup em andamento: nada é conferido nem gravado', [await fora(a), 'lessonReturns' in await guardado(a)], [[[], {jes: 1}], false]);
  await a.evaluate(() => { globalThis.APBackupRestoring = false; dispatchEvent(new Event('ap-backup-ready')); }); await a.clock.runFor(100); conferir('terminou a recuperação: confere e avisa', [await fora(a), await recado(a)], [[['a-jes|3|2026-12-23||17:45|60'], {}], 'Horário ocupado: Jessica Teste, quarta às 17:45. Resolva no Painel.']);
  const c = await T.abrir(com, E, {local: {[chave]: 'true'}}); await T.pagar(c, 'jes'); conferir('backup restaurado, ainda sem reunir com a conta: pagar abre o aviso do mesmo jeito', [(await aviso(c))?.startsWith('Horário ocupado'), await fora(c)], [true, [['a-jes|3|2026-12-23||17:45|60'], {}]]);
  const d = await T.abrir(com, E, {local: {[chave]: 'true'}}); await d.evaluate(`localStorage.removeItem('${chave}'); ` + voltou); conferir('a reunião com a conta troca os dados: não é ninguém voltando, nada é retido', await fora(d), [[], {}]);
  const mau = '<img src=x onerror="window.__xss=1"> "A" & \'B\'', b = await T.abrir(com, estado([jes({name: mau}), aluno('ser', mau)], [serie, quartaDoSergio])); await T.pagar(b, 'jes'); await T.botao(b, 'a-jes|3', 'outro'); await b.locator('#apHorarioVolta .close').tap(); await cartao(b); await b.evaluate(() => openStudentProfile('jes')); await b.clock.runFor(300);
  conferir('nome com HTML aparece como texto no aviso, no cartão e no perfil', [await b.evaluate(() => window.__xss), await b.locator('#apHorarioVolta img, #apHorarioPendente img, #profileHorarioVolta img').count(), await b.locator('#profileHorarioVolta span').innerText()], [null, 0, 'Quarta às 17:45 · com ' + mau].map(x => x === null ? undefined : x).map(x => x === undefined ? null : x));
});

cena('18. Textos nas outras telas', async conferir => {
  const pg = await T.abrir(com, estado([jes(), ser], [serie, aula('a-jes2', 'jes', [2], '06:00', '2026-08-04'), quartaDoSergio])); await T.pagar(pg, 'jes'); await pg.locator('#apHorarioVolta .close').tap(); await pg.evaluate(() => { openStudentProfile('jes'); openStudentLessons('jes'); renderStudentLessons(); }); await pg.clock.runFor(200);
  conferir('Aulas e horários: a nota só na aula com choque', await pg.locator('.ap-hv-fora').allInnerTexts(), ['Fora da agenda: quarta (com Sergio Teste).']);
  await pg.evaluate(() => openEditLesson('a-jes')); await pg.clock.runFor(200); conferir('Editar aula', (await pg.locator('#lessonSavedReference').innerText()).endsWith('Fora da agenda: quarta (com Sergio Teste).'), true);
  await pg.evaluate(() => openEditLesson('a-jes2')); conferir('Editar a outra aula: sem nota', (await pg.locator('#lessonSavedReference').innerText()).includes('Fora da agenda'), false);
});

(async () => {
  T = await iniciar(); const opcao = n => args.includes(n) ? args[args.indexOf(n) + 1] : null, r = await rodar(opcao('--cena'), opcao('--parte'));
  const limpo = T.erros.length === 0; console.log('\n' + (limpo ? 'OK     ' : 'FALHOU ') + 'nenhum erro de página e nenhuma falha contida' + (limpo ? '' : ': ' + [...new Set(T.erros)].join(' || ').slice(0, 900))); await T.nav.close();
  console.log(`\n${r.total + 1 - r.falhas - !limpo}/${r.total + 1} verificações`); process.exit(r.falhas || !limpo ? 1 : 0);
})();

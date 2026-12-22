'use strict';
// Dois aparelhos do professor com a sincronização REAL do app (botão "Sincronizar agora", reunião em três vias, escolha de conflito).
// A conta é um servidor fictício dentro do teste, com as respostas da ponte (GET com a revisão atual; POST com revisão velha = 409).
// O modelo da conta vem de backup-base-sincronizacao-383. Uso: node …/dois-aparelhos-chrome.cjs [--cena <início do nome>] [--parte 1/2]
const crypto = require('node:crypto');
const {sem, com, aluno, mensal, aula, estado, agenda, doAluno, toca, guardado, aviso, recado, cartao, historico, iniciar, placar} = require('./apoio.cjs');
const args = process.argv.slice(2), {cena, rodar} = placar(); let T;
const PROFESSOR = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', CONTA = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site/api/teacher-agenda', PENDENTE = 'agenda_backup_restored_pending_sync_v1_' + PROFESSOR;

// Validador da ponte do app (ap-servidor-firebase): o que a conta real recusaria, esta recusa.
const inicio = com.indexOf('function validateTeacherSnapshot(snapshot){'), validar = new Function('ApiError', 'TEACHER_AGENDA_MAX', com.slice(inicio, com.indexOf('\n}\n', inicio) + 2) + ';return validateTeacherSnapshot;')(class extends Error {}, 8388608);
function conta() {
  const c = {atual: null, envios: 0, perderResposta: false};
  c.rota = async r => {
    const q = r.request(), json = (status, b) => r.fulfill({status, contentType: 'application/json', body: JSON.stringify(b)}).catch(() => {});
    if (q.method() === 'GET') return json(200, c.atual ? {available: true, ...c.atual} : {available: false});
    const b = JSON.parse(q.postData()); if ((b.baseRevision ?? null) !== (c.atual?.revision ?? null)) return json(409, {error: 'Outro aparelho enviou mudanças.'});
    try { validar(b.snapshot); } catch (e) { return json(422, {error: String(e.message || e)}); }
    c.atual = {revision: crypto.randomUUID(), snapshot: b.snapshot}; c.envios++; if (c.perderResposta) { c.perderResposta = false; return r.abort(); } // gravou, mas a internet caiu antes da resposta
    return json(200, {saved: true, revision: c.atual.revision});
  };
  return c;
}
async function aparelho(c, body, dados, opcoes = {}) {
  const pg = await T.abrir(body, dados, {...opcoes, preparar: async pg => {
    pg.semInternet = pg.soRecebe = false; await pg.route(CONTA + '**', r => pg.semInternet || pg.soRecebe && r.request().method() === 'POST' ? r.abort() : c.rota(r));
    await pg.addInitScript(uid => {
      window.APaccounts = {isTeacher: () => true, teacherUid: () => uid, getPublicationToken: () => Promise.resolve('token-ficticio'), retry() {}, logout() {}, registrationSdk: () => null, stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null};
      // A ponte do Firebase troca window.fetch; só o endereço da conta passa direto para o servidor fictício.
      const direto = window.fetch; let ponte = direto;
      Object.defineProperty(window, 'fetch', {configurable: true, get: () => (input, init) => (String(input?.url || input).includes('/api/teacher-agenda') ? direto : ponte).call(window, input, init), set: f => { ponte = f; }});
    }, PROFESSOR);
  }});
  pg.conta = c; await pg.waitForFunction(() => typeof APTeacherSync === 'object' && globalThis.APBackupRestoring === false); return pg;
}
const ocioso = pg => pg.waitForFunction(() => !APTeacherSync.status().busy);
const situacao = pg => pg.evaluate(() => { const c = document.getElementById('apTeacherSync'); return c.dataset.kind + ': ' + c.querySelector('p').textContent; });
// Mais → Sincronizar → "Sincronizar agora", até o aparelho e a conta pararem de trocar dados.
async function sincronizar(pg) {
  for (let i = 0; i < 7; i++) {
    const antes = pg.conta.atual?.revision; await ocioso(pg);
    await pg.evaluate(() => { const d = document.getElementById('apTeacherSyncDialog'); showScreen('more'); if (!d?.open) APTeacherSync.open(); }); await pg.locator('#apTeacherSync .teacher-sync-actions button').first().tap();
    await ocioso(pg); await pg.clock.runFor(1000); await ocioso(pg); // 0,9 s: o envio automático que uma mudança deixa marcado
    const s = await situacao(pg); if (!/^info: Agenda vinculada/.test(s) || i && pg.conta.atual?.revision === antes) { await pg.evaluate(() => document.getElementById('apTeacherSyncDialog').close()); return s.replace(/ · .*/, ''); }
  }
  return 'NÃO PARA DE ENVIAR';
}
// "Revisar alterações" → "Manter minhas alterações" (local) ou "Usar as da conta" (remote).
async function escolher(pg, lado) {
  await pg.evaluate(() => { if (!document.getElementById('apTeacherSyncDialog').open) APTeacherSync.open(); }); await pg.locator('#apTeacherSync .teacher-sync-actions button').first().tap();
  const campos = await pg.locator('#apTeacherSyncConflictFields').innerText(); await pg.locator(`#apTeacherSyncReview [data-choice="${lado}"]`).tap(); await ocioso(pg); await pg.evaluate(() => document.getElementById('apTeacherSyncDialog').close()); return campos;
}
const OK = 'info: Agenda vinculada à conta. ';
const vinculada = s => s.startsWith(OK);
// Tudo o que os dois aparelhos sincronizam, sem depender da ordem das listas com id (o histórico) nem dos campos.
const ordenado = v => Array.isArray(v) ? (v[0]?.id ? [...v].sort((a, b) => a.id < b.id ? -1 : 1) : v).map(ordenado) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ordenado(v[k])])) : v;
const dados = async pg => { const {workoutRest, lessonTimers, workoutDrafts, trainerProfile, ...g} = await guardado(pg); return ordenado(g); };
// Reúne até os dois terem o mesmo; depois disso, mais uma rodada não pode enviar nada novo.
async function reunir(conferir, nome, ...pgs) {
  const respostas = []; for (const pg of [...pgs, ...pgs]) respostas.push(await sincronizar(pg));
  const envios = pgs[0].conta.envios; for (const pg of pgs) await sincronizar(pg);
  const [x, y] = [await dados(pgs[0]), await dados(pgs[1])], diferentes = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map(k => [k, x[k], y[k]]);
  conferir(nome + ': a sincronização termina, os aparelhos ficam iguais e param de enviar', [respostas.every(vinculada) || respostas, diferentes, pgs[0].conta.envios - envios], [true, [], 0]);
}

const jes = extra => aluno('jes', 'Jessica Teste', mensal('2026-12-15', extra)), ser = aluno('ser', 'Sergio Teste'), car = aluno('car', 'Carla Teste');
const serie = aula('a-jes', 'jes', [1, 3, 5], '17:45', '2026-08-03'), doSergio = aula('a-ser', 'ser', [3], '17:45', '2026-12-16'), daCarla = aula('a-car', 'car', [2], '09:00', '2026-12-01');
const QUA = ['2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13'], dias = (sid, hora, ...d) => d.map(x => x + ' ' + hora + ' ' + sid);
const quartas = async (pg, sid) => doAluno(await agenda(pg), sid).filter(x => QUA.includes(x.slice(0, 10))), pagos = async pg => (await guardado(pg)).payments.map(p => [p.studentId, p.dueDate]);
// Os dois aparelhos já com a mesma agenda.
async function par(lessons, {bodyA = com, bodyB = com, students = [jes(), ser, car], extra} = {}) {
  const c = conta(), a = await aparelho(c, bodyA, estado(students, lessons, extra)); await sincronizar(a); const b = await aparelho(c, bodyB, null); await sincronizar(b); return {c, a, b};
}
const PEND = 'a-jes|3', PAGO = [['jes', '2026-12-15']];

cena('1. Um aparelho recebe o pagamento; o outro resolve', async conferir => {
  const {c, a, b} = await par([serie, doSergio, daCarla]); conferir('preparo: o segundo aparelho recebeu a agenda da conta', [(await guardado(b)).students.length, (await guardado(b)).lessons.length], [3, 3]);
  await T.pagar(a, 'jes'); conferir('aviso aberto no primeiro', !!(await aviso(a)));
  await a.clock.runFor(1000); await ocioso(a); const conta1 = c.atual.snapshot.agenda;
  conferir('com o aviso ainda aberto, o pagamento e a pendência já estão na conta', [conta1.payments.length, conta1.students.find(s => s.id === 'jes').dueDate, conta1.lessonReturns], [1, '2027-01-15', {hold: {'a-jes|3|2026-12-23||17:45|60': true}, shared: {}, past: {}}]);
  await sincronizar(b); conferir('segundo aparelho: nenhuma janela se abre sozinha; o lembrete está no Painel', [await aviso(b), await cartao(b)], [null, 'Horário ocupado | Jessica Teste | Quarta às 17:45 · com Sergio Teste | Resolver']);
  conferir('segundo aparelho: quarta só do Sergio, na tela e no celular', [await quartas(b, 'jes'), (await toca(b)).filter(x => QUA.includes(x.slice(0, 10)))], [[], dias('ser', '17:45', ...QUA)]);
  await b.locator('#apHorarioPendente [data-hv-aluno="jes"]').tap(); await b.clock.runFor(300); await T.botao(b, PEND, 'manter'); await a.locator('#apHorarioVolta .btn.ghost.full').tap(); await a.clock.runFor(300);
  await reunir(conferir, 'depois de manter os dois', b, a);
  for (const [nome, pg] of [['primeiro', a], ['segundo', b]]) conferir(nome + ': os dois na quarta, uma vez cada, na tela e no celular; sem lembrete', [await quartas(pg, 'jes'), await quartas(pg, 'ser'), (await toca(pg)).filter(x => QUA.includes(x.slice(0, 10))), await cartao(pg)], [dias('jes', '17:45', ...QUA), dias('ser', '17:45', ...QUA), QUA.flatMap(d => [...dias('jes', '17:45', d), ...dias('ser', '17:45', d)]), null]);
  conferir('um pagamento e cada fato uma vez no histórico', [await pagos(a), (await historico(a)).filter(t => /^Horário|^Pagamento/.test(t)).sort()], [PAGO, ['Horário compartilhado · Jessica Teste e Sergio Teste · quarta às 17:45', 'Horário ocupado · Jessica Teste · quarta às 17:45, com Sergio Teste', 'Pagamento recebido · Jessica Teste · próximo vencimento 15/01/2027']]);
});

for (const [n, primeiro] of [['2', 'pagou'], ['3', 'deu o horário']]) cena(n + '. Sem internet: um recebe o pagamento, o outro dá o horário; sincroniza antes quem ' + primeiro, async conferir => {
  const {a, b} = await par([serie, daCarla]); a.semInternet = b.semInternet = true;
  await T.pagar(a, 'jes'); conferir('no primeiro o horário parecia livre: volta sem aviso', [await aviso(a), (await quartas(a, 'jes')).length], [null, 4]);
  conferir('no segundo ela ainda está vencida: o app deixa dar o horário', await T.criarAula(b, 'ser', 3, '17:45', '2026-12-23'), 'Aula salva; avisos atualizados.'); a.semInternet = b.semInternet = false;
  const ordem = primeiro === 'pagou' ? [a, b] : [b, a]; await sincronizar(ordem[0]); await sincronizar(ordem[1]); const r = await recado(ordem[1]);
  conferir('quem recebe por último percebe o choque e avisa, sem abrir janela', [r, await aviso(ordem[1])], ['Horário ocupado: Jessica Teste, quarta às 17:45. Resolva no Painel.', null]);
  await reunir(conferir, 'reunião', ...ordem);
  for (const pg of [a, b]) conferir('quarta só do Sergio; segunda e sexta dela; lembrete no Painel', [await quartas(pg, 'jes'), await quartas(pg, 'ser'), doAluno(await agenda(pg), 'jes').length, (await toca(pg)).filter(x => QUA.includes(x.slice(0, 10))), await cartao(pg)], [[], dias('ser', '17:45', ...QUA), 7, dias('ser', '17:45', ...QUA), 'Horário ocupado | Jessica Teste | Quarta às 17:45 · com Sergio Teste | Resolver']);
  conferir('um pagamento; o choque uma vez no histórico', [await pagos(b), (await historico(b)).filter(t => t.startsWith('Horário')).length], [PAGO, 1]);
});

cena('4. Os dois resolvem ao mesmo tempo, sem internet', async conferir => {
  for (const [nome, fa, fb, jesNaQuarta, extra] of [
    ['os dois mantêm', pg => T.botao(pg, PEND, 'manter'), pg => T.botao(pg, PEND, 'manter'), 4, []],
    ['os dois escolhem quinta 18:00', pg => T.outroHorario(pg, PEND, '4', '18:00'), pg => T.outroHorario(pg, PEND, '4', '18:00'), 0, dias('jes', '18:00', '2026-12-24', '2026-12-31', '2027-01-07', '2027-01-14')],
    ['um mantém, o outro escolhe quinta 18:00', pg => T.botao(pg, PEND, 'manter'), pg => T.outroHorario(pg, PEND, '4', '18:00'), 0, dias('jes', '18:00', '2026-12-24', '2026-12-31', '2027-01-07', '2027-01-14')]]) {
    const {a, b} = await par([serie, doSergio]); await T.pagar(a, 'jes'); await a.evaluate(() => closeDialog('apHorarioVolta')); await a.clock.runFor(300); await sincronizar(a); await sincronizar(b); a.semInternet = b.semInternet = true;
    for (const [pg, f] of [[a, fa], [b, fb]]) { await pg.evaluate(() => APHorarioVolta.abrir('jes')); await f(pg); } a.semInternet = b.semInternet = false; await reunir(conferir, nome, a, b);
    for (const pg of [a, b]) conferir(nome + ': nenhuma aula dobrada, nenhuma perdida', [(await quartas(pg, 'jes')).length, (await quartas(pg, 'ser')).length, doAluno(await agenda(pg), 'jes').filter(x => x.includes('18:00')), await cartao(pg), (await toca(pg)).length === (await agenda(pg)).length], [jesNaQuarta, 4, extra, null, true]);
    await a.context().close(); await b.context().close();
  }
});

cena('5. Os dois escolhem horários diferentes: o app pergunta qual vale', async conferir => {
  for (const escolha of ['local', 'remote']) {
    const {a, b} = await par([serie, doSergio]); await T.pagar(a, 'jes'); await a.evaluate(() => closeDialog('apHorarioVolta')); await a.clock.runFor(300); await sincronizar(a); await sincronizar(b); a.semInternet = b.semInternet = true;
    for (const [pg, d, h] of [[a, '4', '18:00'], [b, '2', '19:00']]) { await pg.evaluate(() => APHorarioVolta.abrir('jes')); await T.outroHorario(pg, PEND, d, h); } a.semInternet = b.semInternet = false; await sincronizar(a);
    conferir('o segundo aparelho mostra a escolha, sem substituir nada', [(await sincronizar(b)).startsWith('conflict: H'), doAluno(await agenda(b), 'jes').some(x => x.includes('19:00'))], [true, true]);
    await escolher(b, escolha); await reunir(conferir, 'escolha ' + escolha, b, a); const hora = escolha === 'local' ? '19:00' : '18:00';
    for (const pg of [a, b]) { const l = doAluno(await agenda(pg), 'jes'); conferir('escolha ' + escolha + ': uma aula nova só, no horário escolhido', [l.filter(x => /1[89]:00/.test(x)).map(x => x.slice(11, 16)), (await quartas(pg, 'jes')).length, (await guardado(pg)).lessons.length], [Array(4).fill(hora).slice(0, l.filter(x => /1[89]:00/.test(x)).length), 0, 3]); }
    await a.context().close(); await b.context().close();
  }
});

cena('6. Um aparelho ainda sem a correção', async conferir => {
  const {a, b} = await par([serie, doSergio, daCarla], {bodyB: sem}); await T.pagar(b, 'jes');
  conferir('no antigo, o pagamento devolve a aula por cima, como hoje', (await quartas(b, 'jes')).length, 4); await sincronizar(b); await sincronizar(a);
  conferir('o atualizado recebe o pagamento, tira a quarta da agenda e avisa', [await quartas(a, 'jes'), await recado(a), await aviso(a)], [[], 'Horário ocupado: Jessica Teste, quarta às 17:45. Resolva no Painel.', null]);
  await reunir(conferir, 'atualizado e antigo', a, b);
  conferir('o antigo edita outra aula e não apaga a pendência', [await T.editarAula(b, 'a-car', {lessonTime: '10:00'}), await sincronizar(b).then(vinculada), await sincronizar(a).then(vinculada), Object.keys((await guardado(a)).lessonReturns.hold), (await guardado(a)).lessons.find(l => l.id === 'a-car').time, await cartao(a)], ['Alterações salvas; avisos atualizados.', true, true, ['a-jes|3|2026-12-23||17:45|60'], '10:00', 'Horário ocupado | Jessica Teste | Quarta às 17:45 · com Sergio Teste | Resolver']);
  conferir('o antigo tira o Sergio desse horário', await T.editarAula(b, 'a-ser', {lessonTime: '19:00'}), 'Alterações salvas; avisos atualizados.'); await sincronizar(b); await sincronizar(a); await a.clock.runFor(2800);
  conferir('no atualizado a quarta dela volta sozinha, com recado', [(await quartas(a, 'jes')).length, await recado(a), await cartao(a)], [4, 'Horário livre de novo: Jessica Teste voltou para quarta às 17:45.', null]);
  await reunir(conferir, 'fim', a, b); conferir('um pagamento', await pagos(a), PAGO);
});

cena('7. Interrupções da sincronização', async conferir => {
  const {c, a, b} = await par([serie, doSergio]); a.semInternet = true; await T.pagar(a, 'jes'); await T.reabrir(a); await a.waitForFunction(() => typeof APTeacherSync === 'object');
  conferir('fechou o app antes de enviar: pagamento e pendência continuam no aparelho', [await pagos(a), await cartao(a), c.atual.snapshot.agenda.payments.length], [PAGO, 'Horário ocupado | Jessica Teste | Quarta às 17:45 · com Sergio Teste | Resolver', 0]);
  a.semInternet = false; c.perderResposta = true; const s = await sincronizar(a); conferir('a conta gravou, mas a resposta se perdeu: o app avisa', [s, c.atual.snapshot.agenda.payments.length], ['error: Sem conexão com a conta. A agenda continua salva neste aparelho.', 1]);
  await reunir(conferir, 'nova tentativa', a, b); conferir('nada dobrou', [await pagos(a), await pagos(b), (await historico(b)).filter(t => t.startsWith('Horário')).length, (await guardado(b)).lessons.length], [PAGO, PAGO, 1, 2]);
});

cena('8. Backup restaurado, ainda sem reunir com a conta', async conferir => {
  const {a, b} = await par([serie, doSergio]); a.semInternet = true; const quarta = 'Horário ocupado | Jessica Teste | Quarta às 17:45 · com Sergio Teste | Resolver';
  await a.evaluate(k => localStorage.setItem(k, 'true'), PENDENTE); await T.reabrir(a); await a.waitForFunction(() => typeof APTeacherSync === 'object'); await T.pagar(a, 'jes');
  conferir('pagou com a reunião pendente: o aviso abre do mesmo jeito', [!!(await aviso(a)), await quartas(a, 'jes'), await pagos(a)], [true, [], PAGO]); await a.evaluate(() => closeDialog('apHorarioVolta')); await a.clock.runFor(300);
  // Depois de um backup, campo diferente da conta vira escolha (1.12.383): aqui, os do pagamento que só este aparelho tem.
  a.semInternet = false; const s1 = await sincronizar(a), campos = await escolher(a, 'local'); conferir('a reunião pede confirmação e mostra a escolha dos campos do pagamento', [a.dialogos.length, s1.startsWith('conflict: H'), /[Vv]encimento/.test(campos) || campos, await a.evaluate(k => localStorage.getItem(k), PENDENTE)], [2, true, true, null]); await reunir(conferir, 'depois da reunião', a, b);
  conferir('pendência igual nos dois', [await cartao(a), await cartao(b), await pagos(b)], [quarta, quarta, PAGO]);
  // Backup de antes do pagamento, numa conta em que os dois já estavam juntos por decisão antiga (sem a correção).
  const junto = estado([jes({dueDate: '2027-01-15', lastPaidAt: '2026-12-16T12:00:00.000Z'}), ser], [serie, doSergio], {payments: [{id: 'p1', studentId: 'jes', studentName: 'Jessica Teste', dueDate: '2026-12-15', paidAt: '2026-12-16T12:00:00.000Z', amount: '240'}]});
  const c2 = conta(), x = await aparelho(c2, com, junto); await sincronizar(x); x.semInternet = true;
  await x.evaluate(([k, velho]) => { localStorage.setItem(k, 'true'); localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(velho)); }, [PENDENTE, estado([jes(), ser], [serie, doSergio])]); await T.reabrir(x); await x.waitForFunction(() => typeof APTeacherSync === 'object');
  conferir('backup antigo: ela aparece vencida', await quartas(x, 'jes'), []); x.semInternet = false; let s = await sincronizar(x);
  if (s.startsWith('conflict')) { await escolher(x, 'remote'); s = await sincronizar(x); }
  conferir('a reunião traz o pagamento da conta e não desfaz o que já estava combinado', [vinculada(s), (await quartas(x, 'jes')).length, (await guardado(x)).lessonReturns, await cartao(x)], [true, 4, undefined, null]);
});

cena('9. O pagamento vem de um terceiro aparelho, ainda sem a correção', async conferir => {
  const {c, a, b} = await par([serie, doSergio]), t = await aparelho(c, sem, null); await sincronizar(t); await T.pagar(t, 'jes'); await sincronizar(t);
  // Os dois percebem a volta por conta própria; o primeiro não consegue enviar a pendência dele, e o segundo já decide.
  a.soRecebe = true; await sincronizar(a); await sincronizar(b); conferir('cada um tira a quarta da agenda e avisa', [await quartas(a, 'jes'), await cartao(a), await quartas(b, 'jes'), await cartao(b)], [[], 'Horário ocupado | Jessica Teste | Quarta às 17:45 · com Sergio Teste | Resolver', [], 'Horário ocupado | Jessica Teste | Quarta às 17:45 · com Sergio Teste | Resolver']);
  await b.evaluate(() => APHorarioVolta.abrir('jes')); await T.botao(b, PEND, 'manter'); await sincronizar(b); a.soRecebe = false; await sincronizar(a); await a.clock.runFor(2800); const r = await recado(a); await reunir(conferir, 'reunião', a, b);
  for (const [nome, pg] of [['primeiro', a], ['segundo', b]]) conferir(nome + ': vale a decisão, sem dizer que o horário ficou livre', [(await quartas(pg, 'jes')).length, (await quartas(pg, 'ser')).length, await cartao(pg), /livre/.test(r || ''), (await historico(pg)).some(x => x.startsWith('Horário livre')), await pagos(pg)], [4, 4, null, false, false, PAGO]);
});

cena('10. Os dois repõem a mesma data e mudam o mesmo dia da série, sem internet', async conferir => {
  const {a, b} = await par([serie, aula('a-ser', 'ser', null, '17:45', '2026-12-30'), aula('a-car', 'car', [3], '17:45', '2027-01-13')]); await T.pagar(a, 'jes'); await a.evaluate(() => closeDialog('apHorarioVolta')); await a.clock.runFor(300); await sincronizar(a); await sincronizar(b); a.semInternet = b.semInternet = true;
  for (const pg of [a, b]) { await pg.evaluate(() => APHorarioVolta.abrir('jes')); await T.outroHorario(pg, 'a-jes|2026-12-30', '2026-12-31', '18:00'); await T.outroHorario(pg, PEND, '4', '19:00'); } a.semInternet = b.semInternet = false; await reunir(conferir, 'reunião', a, b);
  for (const [nome, pg] of [['primeiro', a], ['segundo', b]]) { const g = await guardado(pg), dela = g.lessons.filter(l => l.studentId === 'jes'); conferir(nome + ': cada aula uma vez, a cancelada e a reposta inclusive', [dela.map(l => l.date + ' ' + l.time + ' ' + l.repeatDays.join('') + ' ' + (g.occurrenceStatus[l.id + '|' + l.date] || '')).sort(), g.lessons.length, await cartao(pg)],
    [['2026-08-03 17:45 15 ', '2026-12-23 17:45  ', '2026-12-30 17:45  cancelada', '2026-12-31 18:00  reposicao', '2027-01-06 17:45  ', '2027-01-14 19:00 4 '], 8, null]); }
});

(async () => {
  T = await iniciar(); const opcao = n => args.includes(n) ? args[args.indexOf(n) + 1] : null, r = await rodar(opcao('--cena'), opcao('--parte')), erros = [...new Set(T.erros)];
  console.log((erros.length ? 'FALHOU ' : 'OK     ') + 'nenhum erro de página e nenhuma falha contida' + (erros.length ? ': ' + erros.join(' || ').slice(0, 900) : ''));
  console.log((r.total - r.falhas) + '/' + r.total + ' verificações'); await T.nav.close(); process.exit(r.falhas || erros.length ? 1 : 0);
})();

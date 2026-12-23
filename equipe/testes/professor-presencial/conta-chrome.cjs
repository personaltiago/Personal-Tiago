'use strict';
// Teste da página publicada do app presencial, LIGADA À CONTA (montar-site.cjs), no Chromium, com o emulador oficial do Firestore, as
// regras reais e dados FICTÍCIOS (nuvem-falsa.cjs). O ponto central: a agenda da conta só pode mudar no que o treino presencial faz.
// Uso (da raiz): node equipe/testes/professor-presencial/conta-chrome.cjs [--parte entrada|pagamento|treino|sair|aula|toque|feedback|juncao|abertura|voltar] [--controle] [--telas pasta]
//   Sem --parte roda todas. --controle: tira da página a proteção "compor" e o dia pago; as partes de treino, junção e pagamento TÊM de reprovar.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const N = require('./nuvem-falsa.cjs');
const RAIZ = path.resolve(__dirname, '../../..'), arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const TELAS = arg('--telas'), PARTE = arg('--parte'), CONTROLE = process.argv.includes('--controle');
const DB = 'agendaPersonalTL_v1', pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'presencial-'));
let falhas = 0; const ok = (c, t) => { if (!c) falhas++; console.log((c ? '  ok    ' : '  FALHA ') + t); };
const estavel = x => Array.isArray(x) ? x.map(estavel) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, estavel(x[k])])) : x;
const igual = (a, b) => JSON.stringify(estavel(a)) === JSON.stringify(estavel(b));
const espera = async (f, t = 15000) => { const fim = Date.now() + t; for (;;) { if (await f()) return true; if (Date.now() > fim) return false; await new Promise(r => setTimeout(r, 200)); } };

(async () => {
  execFileSync('node', [path.join(RAIZ, 'tools/professor-presencial/montar-site.cjs'), pasta]);
  let pagina = fs.readFileSync(path.join(pasta, 'index.html'), 'utf8');
  if (CONTROLE) { const t = 'snapshot = compor(base.snapshot, corpo.snapshot)'; if (pagina.split(t).length !== 2) throw Error('controle'); pagina = pagina.replace(t, 'snapshot = corpo.snapshot');
    const d = ', pagoAte: pagoAte(s)})'; if (pagina.split(d).length !== 2) throw Error('controle'); pagina = pagina.replace(d, '})'); }
  let lenta = false;
  const srv = http.createServer((q, s) => { const f = path.basename(q.url.split('?')[0]) || 'index.html'; if (f === 'index.html') { s.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
      if (!lenta) return s.end(pagina); // lenta: em pedaços, para a página aparecer pela metade, como na internet do celular
      const bytes = Buffer.from(pagina), n = 12; let i = 0; const manda = () => { s.write(bytes.subarray(i * bytes.length / n | 0, (i + 1) * bytes.length / n | 0)); if (++i < n) setTimeout(manda, 150); else s.end(); }; return manda(); }
    if (f === 'vazia') { s.writeHead(200, {'Content-Type': 'text/html'}); return s.end('<title>vazia</title>'); }
    const p = path.join(pasta, f); if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, {'Content-Type': f.endsWith('.png') ? 'image/png' : 'text/plain'}); s.end(fs.readFileSync(p)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/', nuvem = await N.abrir(8100 + process.pid % 800), b = await chromium.launch({args: ['--autoplay-policy=user-gesture-required']});
  const novo = async op => { const ctx = await b.newContext({viewport: {width: 393, height: 852}, deviceScaleFactor: TELAS ? 2 : 1, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'}), c = await nuvem.ligar(ctx, base, op), erros = []; ctx.erros = erros; return {ctx, c, erros}; };
  const abrir = async ({ctx, erros}) => { const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept()); await p.goto(base); return p; };
  const entrar = async (p, senha = 'senha-de-teste') => { await p.locator('#apPresEmail').waitFor({timeout: 15000}); await p.fill('#apPresEmail', 'professor@exemplo.test'); await p.fill('#apPresSenha', senha); await p.locator('#apPresPorta [type=submit]').tap(); };
  const pronto = p => p.waitForFunction(() => document.getElementById('apPresPorta')?.hidden && document.querySelector('.ap-pres-situacao')?.dataset.apSituacao === 'ok' && !APTeacherSync.status().busy, null, {timeout: 20000});
  const foto = async (p, n) => { if (TELAS) { await p.waitForTimeout(350); await p.screenshot({path: path.join(TELAS, n + '.png')}); } };
  const treinar = async p => { // pela tela, como o professor faz
    await p.locator('.workout-student-choice').first().tap(); await p.locator('#workoutStudentDialog button:has-text("Abrir treino"):visible').first().tap();
    await p.locator('button:has-text("Iniciar treino presencial"):visible').tap(); await p.waitForTimeout(400);
    for (let j = 0; j < 3; j++) await p.locator('#workoutDayContent input[data-series-field="load"]').nth(j).fill('42,5');
    for (let j = 1; j <= 3; j++) await p.locator(`#workoutDayContent input[aria-label^="Concluir série ${j}"]`).first().check({force: true});
  };
  const finalizar = p => p.evaluate(() => { openWorkoutExecution(); document.getElementById('workoutExecutionForm').requestSubmit(); });
  // Tudo da conta que o presencial não pode mudar.
  const resto = s => { const {agenda: {workoutExecutions, workoutPlans, history, workoutFeedbackRequests, ...a}, ...r} = s; return {...r, a, exec: workoutExecutions.filter(e => ['ex-on', 'ex-s1'].includes(e.id)), planos: workoutPlans.map(({days, ...p}) => ({...p, days: days.map(({exercises, ...d}) => ({...d, ex: exercises.map(({load, loadsUpdatedAt, loadsSource, ...e}) => e)}))}))}; };

  const partes = {
    async entrada() {
      await nuvem.limpar(); const antes = N.agenda(), rev = await nuvem.gravar(antes), s = await novo();
      const p0 = await s.ctx.newPage(); await p0.goto(base + 'vazia'); // aparelho que tinha a versão anterior, com alunos de exemplo
      await p0.evaluate(k => localStorage.setItem(k, JSON.stringify({students: [{id: 'ex-s0', name: 'Exemplo 01', studentType: 'presencial'}], workoutPlans: [], workoutExecutions: [{id: 'velho', studentId: 'ex-s0'}]})), DB); await p0.close();
      const p = await abrir(s); await entrar(p, 'errada');
      ok(await espera(() => p.locator('[data-aviso]:has-text("E-mail ou senha incorretos")').count()), 'senha errada: avisa e não entra'); await foto(p, '1-entrada');
      const gg = p.locator('[data-google]'); ok(await gg.isVisible(), 'botão Entrar com o Google na entrada'); await gg.tap(); ok(await espera(async () => await gg.isEnabled() && await p.locator('[data-aviso][data-tipo=erro]').count() > 0), 'Google fora do ar: avisa e deixa tentar de novo ou usar a senha'); s.c.fora.length = 0;
      await entrar(p); await pronto(p); await foto(p, '2-lista');
      ok(await p.locator('#apFeedbackTeacherEntry').isVisible() && (await p.locator('#apFeedbackTeacherEntry').boundingBox()).y < 260 && Math.abs((await p.locator('#apFeedbackTeacherEntry').boundingBox()).width - (await p.locator('.workout-student-choice').first().boundingBox()).width) < 4, 'botão Feedbacks logo na entrada');
      const v = await p.evaluate(async () => { const t = JSON.stringify(localStorage), dbs = (await indexedDB.databases()).map(d => d.name); let base = ''; await new Promise(k => { const r = indexedDB.open('agenda-teacher-sync-R2EmnDVcvMWt7TjPxOP6DjW1VOn1'); r.onsuccess = () => { const q = r.result.transaction('sync').objectStore('sync').get('base'); q.onsuccess = () => { base = JSON.stringify(q.result); r.result.close(); k(); }; }; }); return {n: state.students.length, vis: document.querySelectorAll('.workout-student-choice').length, t: t + base, dbs}; });
      ok(v.n === 15 && v.vis === 15, 'só os 15 presenciais da conta (' + v.vis + ')');
      ok(!/ex-s0|velho/.test(v.t), 'alunos de exemplo da versão anterior apagados');
      ok(!/Online Exemplo|pg1|Espera Exemplo|laudo\.pdf|"300"|Avaliação Exemplo|Verde do APK/.test(v.t), 'online, financeiro, documentos, avaliações e visual não ficam neste celular');
      await p.waitForTimeout(1500); const d = await nuvem.ler();
      ok(d.revision === rev && s.c.agendaGravada === 0, 'abrir não grava nada na conta');
      const lidas = s.c.agendaLida; await p.evaluate(() => { APPresencialConta.agora(); }); await p.waitForTimeout(1500);
      ok(s.c.agendaLida === lidas && s.c.ponteiro >= 1, 'sem novidade: consulta só o ponteiro, sem baixar a agenda');
      await p.locator('#headerProfileButton').tap(); await foto(p, '3-ajustes'); await p.locator('[data-acao=cores]').tap(); await foto(p, '4-cores');
      const topo = await p.locator('#colorPresetGrid').boundingBox(); ok(topo.y < 300 && await p.evaluate(() => innerHeight - document.querySelector('.color-panel-footer').getBoundingClientRect().bottom < 4), 'cores prontas aparecem logo ao abrir o painel');
      await p.locator('#colorCustomTab').tap(); const campo = await p.locator('#colorPrimaryHex').boundingBox(); ok(campo.y < 450, 'Personalizar mostra os campos de cor sem rolar'); await foto(p, '5-personalizar');
      await p.fill('#colorPrimaryHex', '#3561ff'); await p.locator('#colorPrimaryHex').blur(); await p.locator('button:has-text("Salvar cores"):visible').tap(); await p.waitForTimeout(1500);
      await p.goto(base); await pronto(p); ok(await p.evaluate(() => AgendaColors.get().primary.toLowerCase()) === '#3561ff', 'cor salva continua ao reabrir, sem pedir senha de novo');
      ok(igual((await nuvem.ler()).snapshot, antes), 'a cor não vai para a conta nem muda o visual do APK');
      await p.locator('#headerProfileButton').tap(); await p.locator('[data-acao=sair]').tap(); await p.locator('#apPresEmail').waitFor({timeout: 15000});
      ok(await p.evaluate(async k => !/Aluno Exemplo/.test(localStorage.getItem(k) || '') && !(await indexedDB.databases()).some(d => d.name.startsWith('agenda-teacher-sync')), DB), 'sair apaga os alunos deste celular');
      const o = await novo({uid: 'outraContaQualquer0000000000'}), q = await abrir(o); await entrar(q); ok(await espera(() => q.locator('[data-aviso]:has-text("Use a conta do professor")').count()), 'conta que não é do professor é recusada');
      ok(!s.c.fora.length && !o.c.fora.length, 'nenhum outro endereço chamado ' + s.c.fora.slice(0, 2)); ok(!s.erros.length && !o.erros.length, 'sem erros de JavaScript ' + s.erros.slice(0, 2));
      await s.ctx.close(); await o.ctx.close();
    },
    async pagamento() { // quem não pagou sai de Ativos, como na lista do APK, fica em Inativos com o motivo e volta quando o pagamento é registrado lá
      const muda = (a, id, v) => Object.assign(a.agenda.students.find(s => s.id === id), v), naTela = p => p.locator('#workoutStudentList .workout-student-choice').evaluateAll(l => l.map(e => e.dataset.studentId).sort().join()), fica = (p, l) => espera(async () => await naTela(p) === l, CONTROLE ? 4000 : 15000), volta = p => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
      const situacao = (p, v) => p.selectOption('#workoutStatusFilter', v), cartao = (p, id) => p.locator(`.workout-student-choice[data-student-id="${id}"]`), texto = async (p, id) => (await cartao(p, id).innerText({timeout: 4000})).replace(/\s+/g, ' '), ficha = p => p.evaluate(() => document.getElementById('workoutStudentDialog').classList.contains('open')), brasil = d => d.split('-').reverse().join('/');
      await nuvem.limpar(); const a = N.agenda({presenciais: 9, fichas: 9, dias: 2}), marcado = {paymentOverdue: true, overdueMarkedAt: N.dia(0) + 'T12:00:00.000Z'};
      muda(a, 's1', {dueDate: N.dia(-1)}); muda(a, 's2', {dueDate: N.dia(0)}); muda(a, 's3', {...marcado, overdueDueDate: a.agenda.students[3].dueDate}); muda(a, 's4', {financeEnabled: false, dueDate: N.dia(-90)}); muda(a, 's5', {dueDate: ''}); muda(a, 's6', {...marcado, overdueDueDate: a.agenda.students[6].dueDate, archived: true, archiveReason: 'payment-overdue'}); muda(a, 's7', {workoutInactive: true}); muda(a, 's8', {dueDate: N.dia(-60), archived: true, archiveReason: 'manual'}); // s6: "Marcar atraso" no APK também arquiva; s8 saiu da academia
      a.agenda.lessons = ['s0', 's1'].map(id => ({id: 'l' + id, studentId: id, date: N.dia(0), time: '23:00', duration: 60, type: 'Treino individual', location: '', lead: 15, repeat: 'none', repeatDays: [], notes: ''})); await nuvem.gravar(a);
      // O relógio do celular pula um dia quando o teste pede.
      const celular = async () => { const z = await novo(); await z.ctx.addInitScript(() => { const D = Date; window.__dias = 0; window.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(D.now() + window.__dias * 864e5); } static now() { return D.now() + window.__dias * 864e5; } }; }); const p = await abrir(z); await entrar(p); await pronto(p); return {...z, p}; }, amanha = p => p.evaluate(() => { window.__dias = 1; document.dispatchEvent(new Event('visibilitychange')); });
      const s = await celular(), {p} = s; ok(await fica(p, 's0,s2,s4,s5') && await p.locator('#workoutStatusFilter').inputValue() === 'active', 'abre em Ativos, com quem está em dia, vence hoje, não tem controle ou vencimento; sem quem venceu ontem, tem o atraso marcado, foi arquivado ou desativado (' + await naTela(p) + ')'); await foto(p, '9-ativos');
      ok(await cartao(p, 's0').locator('.ap-student-lesson-time').count() === 1, 'a aula de hoje aparece no cartão de quem está em dia');
      await situacao(p, 'inactive'); ok(await fica(p, 's1,s3,s6,s7'), 'Inativos: venceu ontem, atraso marcado, arquivado por atraso e desativado nos treinos; sem o arquivado por outro motivo (' + await naTela(p) + ')'); await foto(p, '9-inativos');
      ok((await texto(p, 's1')).endsWith('Pagamento pendente Venceu em ' + brasil(N.dia(-1)) + ' · 1 dia') && (await texto(p, 's3')).endsWith('Pagamento pendente Atraso marcado') && (await texto(p, 's6')).endsWith('Pagamento pendente Atraso marcado') && !/Pagamento/.test(await texto(p, 's7')) && await cartao(p, 's7').locator('.arrow svg').count() === 0, 'cada um com o motivo; o desativado nos treinos continua como era: ' + await texto(p, 's1'));
      await cartao(p, 's1').tap(); await p.waitForTimeout(500); ok(!await ficha(p) && await p.locator(':text("Treino bloqueado até você marcar pago")').first().isVisible() && await p.evaluate(() => { openWorkoutStudent('s3'); return !document.getElementById('workoutStudentDialog').classList.contains('open'); }), 'tocar em quem não pagou explica e não abre a ficha');
      await cartao(p, 's6').tap(); ok(await espera(() => p.locator(':text("até você marcar pago e reativar o aluno no aplicativo do professor")').first().isVisible(), 4000), 'no arquivado por atraso o aviso diz as duas coisas que faltam');
      await cartao(p, 's7').tap(); await p.waitForTimeout(400); ok(await ficha(p), 'o desativado nos treinos abre, como antes'); await p.evaluate(() => closeDialog('workoutStudentDialog'));
      await situacao(p, ''); ok(await fica(p, 's0,s1,s2,s3,s4,s5,s6,s7'), 'Todos: todos, menos o arquivado por outro motivo (' + await naTela(p) + ')'); await situacao(p, 'active');
      await p.fill('#workoutSearch', 'Aluno Exemplo 02'); ok(await fica(p, '') && await p.locator('#workoutStudentList :text("mude para Todos")').isVisible(), 'procurar em Ativos quem não pagou: nenhum aluno, com a dica de mudar para Todos'); await situacao(p, ''); ok(await fica(p, 's1'), 'em Todos a busca acha'); await situacao(p, 'active'); await p.fill('#workoutSearch', '');
      ok(await p.evaluate(() => state.students.length === 9 && state.workoutPlans.length === 9 && state.students.every(s => !s.monthlyValue && !s.dueDate && !s.financeEnabled)), 'ficha e cadastro de quem não pagou continuam guardados, sem valor de mensalidade'); ok(igual((await nuvem.ler()).snapshot, a), 'nada muda na conta');
      const b = structuredClone(a); muda(b, 's1', {dueDate: N.dia(29), lastPaidAt: N.dia(0) + 'T15:00:00.000Z'}); muda(b, 's0', {...marcado, overdueDueDate: a.agenda.students[0].dueDate}); muda(b, 's6', {dueDate: N.dia(30), paymentOverdue: false, overdueDueDate: ''}); await p.evaluate(() => APPresencialConta.agora()); await p.waitForTimeout(1500); await nuvem.gravar(b); let t0 = Date.now(); await volta(p); // acabou de consultar a conta, foi ao APK e voltou
      ok(await fica(p, 's1,s2,s4,s5') && Date.now() - t0 < 8000, 'no APK um pagou e outro foi marcado em atraso: ao voltar para cá, um aparece e o outro some, sem esperar os 30 s (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
      ok(await cartao(p, 's1').locator('.ap-student-lesson-time').count() === 1, 'quem pagou volta com a aula de hoje no cartão'); await situacao(p, 'inactive'); ok(await fica(p, 's0,s3,s6,s7') && !/Hoje|agora/.test(await texto(p, 's0')), 'os dois trocaram de lugar em Inativos, e a aula de quem não pagou não aparece'); ok((await texto(p, 's6')).endsWith('Arquivado por atraso Falta reativar o aluno'), 'pago no APK, mas ainda arquivado lá: continua em Inativos e diz o que falta'); await situacao(p, 'active');
      await cartao(p, 's5').tap(); await p.waitForTimeout(400); const aberta = await ficha(p); // a ficha dele está aberta quando o vencimento passa
      muda(b, 's5', {dueDate: N.dia(-1)}); muda(b, 's6', {archived: false, archiveReason: ''}); await volta(p); await p.waitForTimeout(7000); await nuvem.gravar(b); t0 = Date.now(); // internet lenta: o APK ainda enviava quando esta tela abriu
      ok(await fica(p, 's1,s2,s4,s6') && Date.now() - t0 < 6000, 'o envio do APK só termina 7 s depois de abrir esta tela: um some e o reativado volta na conferida seguinte (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)'); ok(aberta && !await ficha(p), 'e a ficha dele, que estava aberta sem treino, fecha');
      // Vence hoje e está treinando na virada do dia: só some depois de finalizar.
      await p.evaluate(() => { openWorkoutStudent('s2'); selectWorkoutPlan('p2'); openWorkoutDay('d2-0'); }); await p.locator('button:has-text("Iniciar treino presencial"):visible').tap(); await p.waitForTimeout(400); await p.locator('#workoutDayContent input[aria-label^="Concluir série 1"]').first().check({force: true});
      await amanha(p); await p.waitForTimeout(2500); ok(await naTela(p) === 's1,s2,s4,s6', 'virou o dia com o treino aberto: o aluno continua até finalizar');
      await finalizar(p); await p.waitForTimeout(800); ok(await fica(p, 's1,s4,s6'), 'treino finalizado: agora some (' + await naTela(p) + ')'); ok(await espera(async () => (await nuvem.ler()).snapshot.agenda.workoutExecutions.some(e => e.studentId === 's2')), 'o treino dele chegou à conta');
      // Outro celular, na virada do dia e sem nada novo na conta: a ficha dele está aberta, sem treino, com uma janela por cima.
      const t = await celular(), q = t.p, janelas = () => q.evaluate(() => [...document.querySelectorAll('.dialog.open')].map(d => d.id).sort().join()); ok(await fica(q, 's1,s2,s4,s6'), 'no dia do vencimento o aluno ainda aparece');
      await cartao(q, 's2').tap(); await q.evaluate(() => openDialog('workoutHistoryDialog')); await amanha(q); ok(await fica(q, 's1,s4,s6'), 'no dia seguinte some sozinho, sem mudança na conta (' + await naTela(q) + ')'); await q.waitForTimeout(1500);
      ok(await janelas() === 'workoutHistoryDialog,workoutStudentDialog', 'a janela que estava aberta sobre a ficha não fecha sozinha (' + await janelas() + ')'); await q.evaluate(() => closeDialog('workoutHistoryDialog')); await volta(q); ok(await espera(async () => !await janelas(), 5000), 'fechada a janela, a ficha dele também fecha');
      ok(await q.evaluate(() => { const todos = state.students; state.students = todos.filter(s => s.id === 's2'); renderWorkouts(); const t = document.getElementById('workoutStudentList').textContent.trim(); state.students = todos; renderWorkouts(); return t; }) === 'Nenhum aluno ativo.Quem não pagou está em Inativos.', 'sem ninguém ativo, a lista diz onde está quem não pagou');
      for (const z of [p, q]) await z.waitForFunction(() => !APTeacherSync.status().busy); await q.waitForTimeout(1500);
      ok(!s.erros.length && !t.erros.length && !s.c.fora.length, 'sem erros ' + [...s.erros, ...t.erros, ...s.c.fora].slice(0, 2)); await s.ctx.close(); await t.ctx.close();
    },
    async treino() {
      await nuvem.limpar(); const antes = N.agenda(); await nuvem.gravar(antes); const s = await novo(), p = await abrir(s); await entrar(p); await pronto(p);
      await treinar(p); await foto(p, '6-treino');
      ok(await p.evaluate(() => { const e = APPresencialDescanso.estado(); return !!e?.ok && e.fim === state.workoutRest?.endAt && e.duracao > 60; }), 'marcar a série inicia o descanso e já arma o aviso da tela bloqueada');
      await p.evaluate(() => openWorkoutRest(currentWorkoutDay().exercises[0].id)); await p.fill('#workoutRestSeconds', '6'); await p.locator('#workoutRestDialog button[type=submit]').tap(); await p.waitForTimeout(700);
      const r = await p.evaluate(() => ({e: APPresencialDescanso.estado(), m: navigator.mediaSession.metadata && {t: navigator.mediaSession.metadata.title, a: navigator.mediaSession.metadata.artist}}));
      ok(r.e?.ok && r.e.posicao > 0 && Math.abs(r.e.duracao - 6.9) < .3, 'descanso: áudio tocando com a duração do descanso + aviso (' + r.e?.duracao?.toFixed(1) + ' s)');
      ok(/^0:0[56]$/.test(r.m?.t) && /^Aluno · ./.test(r.m?.a), 'cartão da tela bloqueada: ' + r.m?.t + ' | ' + r.m?.a);
      const conta = []; for (let i = 0; i < 6; i++) { conta.push(await p.evaluate(() => navigator.mediaSession.metadata?.title)); await p.waitForTimeout(500); } ok(new Set(conta).size >= 3 && conta.join() === [...conta].sort().reverse().join(), 'cronômetro do cartão em contagem regressiva: ' + [...new Set(conta)].join(' ')); await foto(p, '7-descanso');
      await p.evaluate(() => { window.__bipes = 0; const A = window.AudioContext; window.AudioContext = class extends A { constructor() { super(); window.__bipes++; } }; });
      await p.waitForTimeout(4600); ok(await p.evaluate(() => window.__bipes === 0 && APPresencialDescanso.estado()?.tipo === 'aula' && /^(60:00|59:\d\d)$/.test(navigator.mediaSession.metadata?.title)), 'fim do descanso: um aviso só, e o cartão volta ao tempo da aula');
      await p.evaluate(() => openWorkoutRest(currentWorkoutDay().exercises[0].id)); await p.fill('#workoutRestSeconds', '60'); await p.locator('#workoutRestDialog button[type=submit]').tap(); await p.waitForTimeout(500);
      await p.evaluate(() => stopWorkoutRest()); ok(await p.evaluate(() => APPresencialDescanso.estado()?.tipo !== 'descanso'), 'cancelar o descanso cancela o aviso');
      const lidas = s.c.agendaLida; ok(s.c.agendaGravada === 0, 'nada enviado durante o treino');
      // O APK muda a conta no meio do treino.
      const apk = structuredClone(antes); apk.agenda.students[2].phone = '65888880000'; apk.agenda.payments.push({id: 'pg2', studentId: 's1', amount: '310'}); await nuvem.gravar(apk);
      await p.evaluate(() => APPresencialConta.agora()); await p.waitForTimeout(1500); ok(s.c.agendaLida === lidas && await p.evaluate(() => state.students.find(x => x.id === 's2').phone) === '65999990000', 'mudança do APK durante o treino: espera, sem baixar nada');
      const olhou = s.c.ponteiro; for (let i = 0; i < 3; i++) { await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(2200); } ok(s.c.ponteiro === olhou, 'desbloquear o celular três vezes no meio do treino: nenhuma consulta a mais à conta');
      await finalizar(p); ok(await espera(async () => (await nuvem.ler()).snapshot.agenda.workoutExecutions.length === 3), 'treino finalizado chega à conta'); await p.waitForTimeout(3500);
      const d = (await nuvem.ler()).snapshot, n = d.agenda.workoutExecutions[0];
      ok(n.studentId === 's0' && n.exercises[0].performedSets.every(x => /42[,.]5/.test(String(x.load))), 'com as cargas feitas (42,5 nas 3 séries)');
      ok(/42,5/.test(d.agenda.workoutPlans[0].days[0].exercises[0].load), 'carga da ficha atualizada, como no APK');
      ok(d.agenda.history.some(h => h.id === 'h1') && d.agenda.history.some(h => /^Treino executado/.test(h.text)), 'histórico somado ao da conta');
      ok(igual(resto(d), resto(apk)), 'todo o resto da conta igual: online, financeiro, documentos, avaliações, visual e a mudança do APK');
      ok(await espera(() => p.evaluate(() => state.students.find(x => x.id === 's2').phone === '65888880000')), 'depois do treino, a mudança do APK entra aqui');
      const g = s.c.agendaGravada; await p.evaluate(() => APPresencialConta.agora()); await p.waitForTimeout(2500); ok(s.c.agendaGravada === g && g === 1, 'um envio só, sem repetição (' + s.c.agendaGravada + ')');
      ok(d.agenda.workoutFeedbackRequests?.length === 1 && d.agenda.workoutFeedbackRequests[0].studentId === 's0', 'feedback do treino chega à conta, como no APK');
      // Segundo treino do dia, com outra mudança do APK no meio.
      const apk2 = (await nuvem.ler()).snapshot; apk2.agenda.students[3].phone = '65777770000'; await p.goto(base); await pronto(p); await nuvem.gravar(apk2);
      await p.locator('.workout-student-choice').nth(1).tap(); await p.locator('#workoutStudentDialog button:has-text("Abrir treino"):visible').first().tap(); await p.locator('button:has-text("Iniciar treino presencial"):visible').tap(); await p.waitForTimeout(300);
      await p.locator('#workoutDayContent input[aria-label^="Concluir série 1"]').first().check({force: true}); await finalizar(p);
      ok(await espera(async () => (await nuvem.ler()).snapshot.agenda.workoutExecutions.length === 4) && await p.evaluate(() => APTeacherSync.status().conflicts === 0), 'segundo treino do dia chega à conta, sem conflito');
      const d2 = (await nuvem.ler()).snapshot; ok(igual(resto(d2), resto(apk2)) && d2.agenda.workoutFeedbackRequests.length === 2, 'e o resto da conta continua igual');
      ok(!s.c.fora.length && !s.erros.length, 'sem outros endereços e sem erros ' + [...s.c.fora, ...s.erros].slice(0, 2)); await s.ctx.close();
    },
    // Finalizar o treino e guardar o celular em seguida: a tela apaga e o app sai da frente antes de o envio começar. Só funciona com a
    // sincronização da 1.12.411 em diante; montada sobre a 1.12.410, o treino esperava o professor reabrir este app.
    async sair() {
      await nuvem.limpar(); const antes = N.agenda(); await nuvem.gravar(antes); const s = await novo(), p = await abrir(s), n = antes.agenda.workoutExecutions.length, tela = apagada => p.evaluate(a => {
        for (const [k, v] of [['hidden', a], ['visibilityState', a ? 'hidden' : 'visible']]) Object.defineProperty(document, k, {configurable: true, get: () => v}); document.dispatchEvent(new Event('visibilitychange')); }, apagada);
      await entrar(p); await pronto(p); await treinar(p); await tela(true); await p.waitForTimeout(2500); await tela(false); await p.waitForTimeout(1500);
      ok(s.c.agendaGravada === 0, 'apagar a tela no meio do treino não envia nada');
      await finalizar(p); await p.waitForTimeout(200); const antesDeSair = s.c.agendaGravada, t0 = Date.now(); await tela(true);
      const foi = await espera(async () => (await nuvem.ler()).snapshot.agenda.workoutExecutions.length === n + 1, 5000); ok(foi && antesDeSair === 0, 'finalizar e apagar a tela em seguida: o treino chega à conta sem reabrir (' + (foi ? Date.now() - t0 + ' ms' : 'não chegou') + ')');
      await tela(false); await p.waitForTimeout(3500); await p.evaluate(() => APPresencialConta.agora()); await p.waitForTimeout(1500); const d = (await nuvem.ler()).snapshot;
      ok(d.agenda.workoutExecutions.length === n + 1 && d.agenda.workoutFeedbackRequests?.length === 1 && s.c.agendaGravada === 1, 'na volta, nada repetido: um treino, um feedback e um envio (' + s.c.agendaGravada + ')');
      ok(igual(resto(d), resto(antes)) && await p.evaluate(() => APTeacherSync.status().conflicts === 0), 'o resto da conta continua igual, sem conflito');
      ok(!s.c.fora.length && !s.erros.length, 'sem outros endereços e sem erros ' + [...s.c.fora, ...s.erros].slice(0, 2)); await s.ctx.close();
    },
    async aula() { // despertador do fim da aula
      await nuvem.limpar(); await nuvem.gravar(N.agenda({fichas: 2, dias: 2})); const s = await novo(), p = await abrir(s); await entrar(p); await pronto(p);
      await p.evaluate(() => { window.__bipes = 0; const A = window.AudioContext; window.AudioContext = class extends A { constructor() { super(); window.__bipes++; } };
        window.__maior = 0; window.__feitos = 0; const Au = window.Audio; window.Audio = function (...a) { return window.__el = new Au(...a); }; const u = URL.createObjectURL; URL.createObjectURL = b => { if (b?.type === 'audio/wav') { window.__wav = b; window.__feitos++; window.__maior = Math.max(window.__maior, b.size); } return u.call(URL, b); };
        // Volume (rms) do áudio armado entre dois instantes, em segundos.
        window.__rms = async (a, b) => { const x = new Int16Array(await __wav.slice(44).arrayBuffer()).subarray(a * 32000 | 0, b * 32000 | 0); return Math.sqrt(x.reduce((t, v) => t + v * v, 0) / x.length) / 32768; }; });
      const est = () => p.evaluate(() => APPresencialDescanso.estado()), titulo = () => p.evaluate(() => navigator.mediaSession.metadata?.title), fimEm = ms => p.evaluate(ms => { const t = Object.values(state.lessonTimers)[0]; t.endAt = Date.now() + ms; t.notified = false; }, ms);
      const descansar = async n => { await p.evaluate(() => openWorkoutRest(currentWorkoutDay().exercises[0].id)); await p.fill('#workoutRestSeconds', String(n)); await p.locator('#workoutRestDialog button[type=submit]').tap(); };
      await p.locator('.workout-student-choice').first().tap(); await p.locator('#workoutStudentDialog button:has-text("Abrir treino"):visible').first().tap(); await p.locator('button:has-text("Iniciar treino presencial"):visible').tap(); await p.waitForTimeout(1300);
      let e = await est(); ok(e?.tipo === 'aula' && e.ok && e.tocando && /^(60:00|59:5\d)$/.test(await titulo()), 'aula iniciada: cartão com o tempo da aula (' + await titulo() + ')');
      ok(await p.evaluate(() => __maior < 20e6), 'áudio em trechos de até 5 min, sem pesar'); ok(await p.locator('text=O despertador toca mesmo com a tela bloqueada').count() > 0, 'o treino diz que o despertador toca bloqueado');
      const feitos = () => p.evaluate(() => __feitos), n0 = await feitos(); await p.evaluate(() => { window.__sumiu = 0; window.__v = setInterval(() => { if (!navigator.mediaSession.metadata) window.__sumiu++; }, 5); __el.currentTime = __el.duration - .5; }); await p.waitForTimeout(1500); e = await est();
      ok(e?.ok && e.tocando && e.posicao < 3 && await feitos() === n0 + 1 && await p.evaluate(() => (clearInterval(__v), __sumiu)) === 0, 'fim de um trecho: o seguinte emenda sem o cartão sumir');
      await p.evaluate(() => __el.pause()); await fimEm(1200); await p.waitForTimeout(2600); e = await est(); ok(e?.tocando && await titulo() === 'Fim da aula', 'música pausou o áudio no começo da aula: o despertador toca assim mesmo no fim');
      await p.evaluate(() => { __el.pause(); }); await fimEm(-65000); await p.waitForTimeout(1200); ok((await est())?.tocando, 'relógio da página atrasado em 1 min: ainda desperta');
      await fimEm(3600000); await p.waitForTimeout(900);
      const n1 = await feitos(); await p.evaluate(() => { state.workoutRest = {studentId: 's0', planId: 'p0', dayId: 'd0-0', exerciseId: 'x', exercise: 'X', student: 'Aluno', endAt: Date.now() + 700000, notified: false}; }); await p.waitForTimeout(1800);
      ok(await feitos() - n1 <= 1, 'descanso acima de 10 min não refaz o áudio sem parar'); await p.evaluate(() => { state.workoutRest = null; });
      await fimEm(3000); await p.waitForTimeout(900); e = await est(); ok(e?.aula === e?.fim && Math.abs(e.duracao - 23) < 1, 'últimos minutos: despertador já dentro do áudio');
      ok(await p.evaluate(async () => await __rms(0, 1.5) < .001 && await __rms(4, 20) > .2), 'silêncio antes, despertador forte por 20 s'); await p.waitForTimeout(3200);
      e = await est(); ok(e?.tocando && await titulo() === 'Fim da aula' && await p.evaluate(() => __bipes) === 0, 'fim da aula: despertador tocando, cartão "Fim da aula"'); await foto(p, '12-fim-da-aula');
      await p.locator('button:has-text("Encerrar aviso"):visible').first().tap(); await p.waitForTimeout(900); ok(!await est() && await p.evaluate(() => Object.keys(state.lessonTimers).length === 0), 'Encerrar aviso cala na hora');
      // O caso do Tiago: a aula acaba no meio de um descanso, e outro descanso já tinha terminado antes.
      const nova = ms => p.evaluate(ms => { const d = Object.values(state.workoutDrafts)[0]; state.lessonTimers = {[d.timerKey || 'k']: {lessonId: 'x', studentId: 's0', planId: 'p0', dayId: 'd0-0', standalone: true, startedAt: Date.now() - 3600000, endAt: Date.now() + ms, duration: 60, native: false, notified: false}}; }, ms);
      await descansar(2); await p.waitForTimeout(3800); await nova(4000); await descansar(30); await p.waitForTimeout(700); e = await est();
      ok(e?.tipo === 'descanso' && e.aula > 0 && e.aula < e.fim, 'aula acaba no meio do descanso: despertador vai no áudio do descanso'); await p.waitForTimeout(4200); ok((await est())?.tocando && await titulo() === 'Fim da aula' && await p.evaluate(async () => await __rms(5, 20) > .2), 'e toca na hora, com o descanso correndo');
      await p.evaluate(() => { state.lessonTimers = {}; }); await p.waitForTimeout(900); e = await est(); ok(e?.tipo === 'descanso' && !e.aula && /^0:\d\d$/.test(await titulo()), 'encerrar a aula não derruba o descanso: ' + await titulo());
      await p.evaluate(() => stopWorkoutRest()); await nova(60000); await p.waitForTimeout(900); await p.evaluate(() => { __el.pause(); }); await fimEm(1500); await p.waitForTimeout(2900);
      e = await est(); ok(e?.tocando && await titulo() === 'Fim da aula', 'outro som tinha pausado o áudio: o despertador toca assim mesmo');
      await p.evaluate(() => { const a = Object.values(state.lessonTimers)[0], fim = Date.now() + 1200; state.lessonTimers = {...state.lessonTimers, [Object.keys(state.lessonTimers)[0]]: {...a, endAt: fim}, outra: {...a, endAt: fim + 300}}; }); await p.waitForTimeout(2600);
      const n2 = await feitos(); for (let i = 0; i < 2; i++) { await p.evaluate(() => { if (APPresencialDescanso.estado()) __el.currentTime = __el.duration - .3; }); await p.waitForTimeout(1300); } await p.waitForTimeout(1500);
      ok(!await est() && await feitos() - n2 <= 1, 'duas aulas acabando juntas: cada uma avisa uma vez e para'); await p.evaluate(() => { delete state.lessonTimers.outra; }); await fimEm(1000);
      await p.locator('#workoutDayContent input[data-series-field="load"]').first().fill('40'); await p.locator('#workoutDayContent input[aria-label^="Concluir série 1"]').first().check({force: true}); await p.evaluate(() => stopWorkoutRest()); await p.waitForTimeout(1800); ok((await est())?.tocando, 'despertador tocando antes de finalizar');
      await finalizar(p); await p.waitForTimeout(1200); ok(!await est(), 'finalizar o treino cala o despertador e tira o cartão'); ok(!s.erros.length, 'sem erros ' + s.erros.slice(0, 2)); await s.ctx.close();
    },
    async toque() { // toque próprio do fim da aula
      await nuvem.limpar(); await nuvem.gravar(N.agenda({fichas: 2, dias: 2})); const s = await novo(), p = await abrir(s); await entrar(p); await pronto(p);
      const espia = () => p.evaluate(() => { const u = URL.createObjectURL; URL.createObjectURL = b => { if (b?.type === 'audio/wav') window.__wav = b; return u.call(URL, b); };
        // Força de uma nota (Hz) no áudio armado, a partir de um instante.
        window.__nota = async (hz, em) => { const x = new Int16Array(await __wav.slice(44).arrayBuffer()).subarray(em * 32000 | 0, (em + .5) * 32000 | 0); let a = 0, b = 0; x.forEach((v, i) => { a += v * Math.cos(2 * Math.PI * hz * i / 32000); b += v * Math.sin(2 * Math.PI * hz * i / 32000); }); return Math.hypot(a, b) * 2 / x.length / 32768; }; });
      await espia();
      const onda = (hz, seg, ganho) => { const n = 44100 * seg, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(ganho * 32767 * Math.sin(2 * Math.PI * hz * i / 44100)), 44 + i * 2); return b; };
      const abrirToque = async () => { await p.locator('#headerProfileButton').tap(); await p.locator('[data-acao=toque]').tap(); }, nome = () => p.locator('[data-toque-nome]').textContent(), por = (n, b, t = 'audio/wav') => p.locator('#apPresToque input').setInputFiles({name: n, mimeType: t, buffer: b});
      await abrirToque(); ok(/^Sinal padrão/.test(await nome()) && !await p.locator('[data-toque=padrao]').isVisible(), 'sem escolha: sinal padrão');
      await por('nota.txt.mp3', Buffer.from('isto não é áudio'), 'audio/mpeg'); await espera(() => p.locator('text=Não foi possível ler esse áudio').count()); ok(/^Sinal padrão/.test(await nome()), 'arquivo que não é áudio: avisa e mantém o anterior');
      await por('mudo.wav', onda(500, 1, 0)); ok(await espera(() => p.locator('text=Esse áudio está sem som').count()), 'áudio mudo é recusado');
      await por('Meu toque.wav', onda(5000, 2, .1)); ok(await espera(async () => await nome() === 'Meu toque'), 'toque escolhido aparece com o nome: ' + await nome()); await foto(p, '13-toque');
      await p.locator('[data-toque=ouvir]').tap(); await p.waitForTimeout(500); ok(await p.locator('[data-toque=ouvir]').textContent() === 'Parar' && await p.evaluate(() => __nota(5000, .5)) > .7, 'Ouvir toca o arquivo, com volume cheio mesmo gravado baixo');
      await p.locator('#apPresAjustes [data-fechar]').tap(); await p.waitForTimeout(400); ok(!await p.evaluate(() => APPresencialToque.tocando()), 'fechar os ajustes para a amostra');
      await p.reload(); await pronto(p); await espia(); await p.waitForTimeout(500); ok(await p.evaluate(() => APPresencialToque.nome()) === 'Meu toque', 'continua escolhido depois de fechar e abrir');
      await p.locator('.workout-student-choice').first().tap(); await p.locator('#workoutStudentDialog button:has-text("Abrir treino"):visible').first().tap(); await p.locator('button:has-text("Iniciar treino presencial"):visible').tap(); await p.waitForTimeout(900);
      const fimEm = ms => p.evaluate(ms => { const t = Object.values(state.lessonTimers)[0]; t.endAt = Date.now() + ms; t.notified = false; }, ms), est = () => p.evaluate(() => APPresencialDescanso.estado());
      await fimEm(3000); await p.waitForTimeout(1000); let e = await est(); ok(Math.abs(e?.duracao - 123) < 1.5, 'fim da aula: repete por até 2 min, como no APK (' + Math.round(e?.duracao) + ' s)');
      ok(await p.evaluate(async () => await __nota(5000, 4) > .7 && await __nota(5000, 100) > .7 && await __nota(988, 4) < .05), 'toca o arquivo escolhido, repetido, e não o sinal padrão'); await p.waitForTimeout(2600); ok((await est())?.tocando, 'tocando no fim da aula');
      await p.evaluate(() => { openWorkoutRest(currentWorkoutDay().exercises[0].id); }); await fimEm(4000); await p.fill('#workoutRestSeconds', '30'); await p.locator('#workoutRestDialog button[type=submit]').tap(); await p.waitForTimeout(900); e = await est();
      ok(e?.tipo === 'descanso' && e.aula && await p.evaluate(() => __nota(5000, 6)) > .7, 'aula acabando no meio do descanso: também toca o arquivo');
      await p.evaluate(() => { stopWorkoutRest(); state.lessonTimers = {}; }); await p.waitForTimeout(800); ok(!await est(), 'encerrar cala');
      await p.evaluate(() => { while (dialogStack.length) closeDialog(dialogStack.at(-1)?.id || dialogStack.at(-1)); }); await p.waitForTimeout(700); await abrirToque(); await p.locator('[data-toque=padrao]').tap(); ok(await espera(async () => /^Sinal padrão/.test(await nome())), 'Usar o padrão volta ao sinal'); ok(!s.erros.length, 'sem erros ' + s.erros.slice(0, 2)); await s.ctx.close();
    },
    async feedback() {
      const antes = N.agenda({fichas: 3, dias: 2}); await nuvem.limpar(); antes.agenda.students[0].firebaseUid = 'contaS0'; antes.agenda.students.find(x => x.id === 'on1').firebaseUid = 'contaOn1'; antes.appearance.profile = {name: 'Professor Exemplo', feedbackName: 'Marca Exemplo'};
      await nuvem.gravar(antes); await nuvem.aluno('contaS0'); await nuvem.aluno('contaOn1'); await nuvem.treinoOnline('contaOn1', 'Comentário online');
      const s = await novo(), p = await ctxVoltar(s); await entrar(p); await pronto(p);
      const conta = () => p.locator('#apFeedbackTeacherCount').textContent();
      ok(await espera(async () => await conta() === '1 novo'), 'feedback de aluno online chega sozinho: ' + await conta()); ok(await p.locator('.workout-student-choice').count() === 15, 'a lista continua só com presenciais'); await foto(p, '9-feedback-lista');
      await p.waitForTimeout(1500); ok(s.c.agendaGravada === 0, 'receber feedback não grava na conta');
      // Treino finalizado: o pedido sai na hora para o aluno.
      await treinar(p); const lidas = s.c.caixa; await p.evaluate(() => APFeedbackTeacher.refresh(false)); await p.waitForTimeout(800); ok(s.c.caixa === lidas, 'durante o treino nenhum feedback é buscado');
      await finalizar(p); let f; await espera(async () => { f = (await nuvem.ler()).snapshot.agenda.workoutFeedbackRequests?.[0]; return f && await nuvem.feedback('contaS0', f.id); }); ok(!!await nuvem.feedback('contaS0', f?.id), 'treino finalizado: pedido de feedback entregue ao aluno');
      await p.waitForTimeout(2500); await nuvem.responder('contaS0', f.id, 'Senti bem o peito hoje'); await p.goto(base); await pronto(p);
      ok(await espera(async () => await conta() === '2 novos'), 'resposta do presencial chega: ' + await conta());
      await p.locator('#apFeedbackTeacherEntry').tap(); await p.waitForTimeout(700); const t = await p.locator('#apFeedbackTeacherList').textContent();
      ok(/Senti bem o peito hoje/.test(t) && /Comentário online/.test(t) && /Online Exemplo/.test(t), 'painel mostra presencial e online'); ok(!await p.locator('[data-feedback-action=profile]:visible').count(), 'sem atalho para o perfil do aluno'); await foto(p, '10-feedback-painel');
      await p.evaluate(() => { window.__envio = null; navigator.canShare = () => true; navigator.share = async d => { window.__envio = {tipo: d.files[0].type, n: d.files.length, bytes: d.files[0].size}; }; });
      await p.locator('#apFeedbackTeacherList article:has-text("Senti bem") [data-feedback-action=image]').tap(); await p.locator('[data-share-feedback]').tap(); await p.waitForTimeout(600); const e = await p.evaluate(() => window.__envio);
      ok(e?.tipo === 'image/png' && e.bytes > 20000, 'Compartilhar abre o menu do celular com a imagem (' + e?.bytes + ' bytes)'); ok(await p.evaluate(() => APFeedbackName()) === 'Marca Exemplo', 'cartão com o nome escolhido no APK'); await foto(p, '11-feedback-imagem');
      const abertas = () => p.evaluate(() => [...document.querySelectorAll('dialog[open]')].map(d => d.id).join('>')), volta = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(400); };
      await volta(); ok(await abertas() === 'apFeedbackTeacher', 'voltar: da imagem para os feedbacks'); 
      const n = s.c.agendaGravada; for (const x of ['Senti bem', 'Comentário online']) await p.locator(`#apFeedbackTeacherList article:has-text("${x}") [data-feedback-action=read]`).tap();
      await volta(); ok(await abertas() === '' && p.url() === base, 'voltar: dos feedbacks para a lista'); ok(await conta() === '0 novos', 'marcados como lidos');
      ok(await espera(async () => s.c.agendaGravada > n && !!(await nuvem.ler()).snapshot.agenda.workoutFeedbackRequests.find(x => x.id === f.id)?.seenAt), 'a marca de lido chega à conta'); await p.waitForTimeout(1500);
      const d = (await nuvem.ler()).snapshot; ok(igual(resto(d), resto(antes)) && !d.agenda.workoutFeedbackRequests.some(x => x.source === 'online'), 'resto da conta igual; o online fica para o APK buscar');
      // O APK recebeu as mesmas respostas por conta própria, com outra ordem e sem a marca de lido.
      const r = await p.evaluate(({antes, d, id}) => { const M = APTeacherSyncModel, base = M.snapshot(antes.agenda, antes.assessments), on = state.workoutFeedbackRequests.find(x => x.source === 'online'), local = structuredClone(base); local.agenda.workoutFeedbackRequests = [{...on, seenAt: null}]; const m = M.merge(base, local, M.snapshot(d.agenda, d.assessments)); return {c: m.conflicts.length, ids: m.data.agenda.workoutFeedbackRequests.map(x => x.id).length}; }, {antes, d, id: f.id});
      ok(r.c === 0 && r.ids === 2, 'no APK a reunião não tem conflito');
      const apk = structuredClone(d), on = await p.evaluate(() => state.workoutFeedbackRequests.find(x => x.source === 'online')); apk.agenda.workoutFeedbackRequests = [{...on, seenAt: '2026-12-21T10:00:00.000Z'}, ...apk.agenda.workoutFeedbackRequests.map(x => ({...x, seenAt: '2026-12-21T11:00:00.000Z'}))]; await nuvem.gravar(apk);
      await p.goto(base); await pronto(p); await p.waitForTimeout(3000); ok(await p.evaluate(() => APTeacherSync.status().conflicts === 0) && await conta() === '0 novos' && igual((await nuvem.ler()).snapshot, apk), 'APK com outra ordem e outra hora de leitura: sem conflito e sem regravar');
      // Apagar aqui vale na conta, sem ressuscitar.
      await p.locator('#apFeedbackTeacherEntry').tap(); await p.waitForTimeout(400); await p.locator('#apFeedbackTeacherList article:has-text("Comentário online") [data-feedback-action=delete]').tap(); await p.locator('#apFeedbackDeleteConfirm').tap(); await p.waitForTimeout(300); await volta();
      ok(await espera(async () => { const a = (await nuvem.ler()).snapshot.agenda; return a.workoutFeedbackDeleted?.[on.id] === true && a.workoutFeedbackRequests.length === 1; }), 'feedback apagado aqui sai da conta'); await p.goto(base); await pronto(p); await p.waitForTimeout(3000); ok(await p.evaluate(() => APFeedbackTeacher.rows().length) === 1, 'e não volta');
      ok(!s.c.fora.length && !s.erros.length, 'sem outros endereços e sem erros ' + [...s.c.fora, ...s.erros].slice(0, 2)); await s.ctx.close();
    },
    async juncao() {
      await nuvem.limpar(); const antes = N.agenda({fichas: 3, dias: 2}); await nuvem.gravar(antes); const s = await novo(), p = await abrir(s); await entrar(p); await pronto(p);
      // Sem internet ao finalizar.
      await treinar(p); s.c.semRede = true; await finalizar(p); await p.waitForTimeout(2500);
      ok(await p.evaluate(() => state.workoutExecutions.length === 2 && document.querySelector('.ap-pres-situacao').dataset.apSituacao === 'alerta'), 'sem internet: treino guardado e aviso na tela'); await foto(p, '8-sem-internet');
      ok((await nuvem.ler()).snapshot.agenda.workoutExecutions.length === 2, 'sem internet: nada na conta ainda');
      // Enquanto isso o APK mudou a conta.
      const apk = structuredClone(antes); apk.agenda.students.push({...antes.agenda.students[0], id: 'novo', name: 'Aluno Novo Exemplo'}); await nuvem.gravar(apk);
      s.c.semRede = false; await p.evaluate(() => dispatchEvent(new Event('online')));
      ok(await espera(async () => (await nuvem.ler()).snapshot.agenda.workoutExecutions.length === 3), 'internet voltou: treino enviado'); await p.waitForTimeout(3000);
      let d = (await nuvem.ler()).snapshot; ok(igual(resto(d), resto(apk)), 'aluno criado no APK nesse meio-tempo continua na conta');
      // O APK grava no mesmo instante em que este app envia: o envio é recusado, reunido e refeito.
      const apk2 = structuredClone(d); apk2.agenda.payments.push({id: 'pg9', studentId: 's2', amount: '280'}); let correu = false;
      s.c.antesDePonteiro = async () => { correu = true; await nuvem.gravar(apk2); };
      await p.evaluate(() => { const r = structuredClone(state.workoutExecutions[0]); r.id = 'ex-corrida'; commitWorkoutChange({workoutExecutions: [r, ...state.workoutExecutions]}); });
      await espera(() => correu); await p.waitForTimeout(1500); await p.evaluate(() => APPresencialConta.agora());
      ok(await espera(async () => (await nuvem.ler()).snapshot.agenda.workoutExecutions.some(e => e.id === 'ex-corrida')) && igual(resto((await nuvem.ler()).snapshot), resto(apk2)), 'APK gravando no mesmo instante: os dois lados são mantidos'); await p.waitForTimeout(2500); d = (await nuvem.ler()).snapshot;
      // O navegador perde a agenda local, mas não a cópia de referência da sincronização: não pode virar "apagou tudo".
      await p.evaluate(k => localStorage.removeItem(k), DB); await p.goto(base); await pronto(p); await p.waitForTimeout(2500);
      ok(igual((await nuvem.ler()).snapshot, d) && await p.evaluate(() => state.students.length === 16), 'memória do navegador limpa: a conta fica igual e os alunos voltam');
      await p.evaluate(() => { state.students = []; state.workoutPlans = []; state.workoutExecutions = []; save(); }); await p.waitForTimeout(4000);
      ok(igual((await nuvem.ler()).snapshot, d), 'agenda local esvaziada por erro: nada é apagado da conta');
      // Conta sem agenda: este app nunca cria uma.
      await nuvem.limpar(); const v = await novo(), q = await abrir(v); await entrar(q); ok(await espera(() => q.locator('[data-aviso]:has-text("ainda não tem a agenda")').count()) && !(await nuvem.ler()), 'conta sem agenda: explica e não grava');
      ok(!s.c.fora.length && !s.erros.length && !v.erros.length, 'sem outros endereços e sem erros ' + [...s.c.fora, ...s.erros].slice(0, 2)); await s.ctx.close(); await v.ctx.close();
    },
    async abertura() { // nada do painel do APK aparece ao entrar
      await nuvem.limpar(); await nuvem.gravar(N.agenda({fichas: 2, dias: 2})); const s = await novo(), p = await s.ctx.newPage(); p.on('pageerror', e => s.erros.push(e.message));
      await p.addInitScript(() => { const v = window.__v = {quadros: 0, cobertos: 0, painel: 0, verde: 0, saiu: 0, fim: ''};
        const ver = () => { const r = document.documentElement; if (r && document.body) { v.quadros++; const a = r.getAttribute('data-ap-abrindo'), c = getComputedStyle(r, '::before');
          if (a === '' && c.position === 'fixed' && c.opacity === '1' && c.visibility === 'visible' && parseFloat(c.height) >= innerHeight) v.cobertos++;
          else { v.saiu ||= performance.now(); if (typeof currentScreen === 'undefined' || currentScreen !== 'workouts') v.painel++; const e = document.querySelector('.brand .ap-app-symbol'); if (!e?.style.getPropertyValue('--ap-sym-img')) v.verde++; } } requestAnimationFrame(ver); }; requestAnimationFrame(ver); });
      const medir = async (n, volta) => { lenta = true; const ida = p.goto(base); ida.catch(() => {}); await p.waitForTimeout(1300); const meio = await p.screenshot(); if (TELAS) fs.writeFileSync(path.join(TELAS, '14-abrindo-' + n + '.png'), meio);
        const temPainel = await p.evaluate(() => !!document.querySelector('.topbar')); await ida; lenta = false; await espera(() => p.evaluate(() => !document.documentElement.hasAttribute('data-ap-abrindo'))); const v = await p.evaluate(() => ({...__v, pronto: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd}));
        ok(temPainel && v.cobertos > 10, n + ': coberta enquanto a página carrega (' + v.cobertos + ' quadros)'); ok(v.painel === 0 && v.verde === 0, n + ': nenhum quadro com o painel ou o emblema verde');
        ok(v.saiu - v.pronto < 1000, n + ': entra logo que fica pronta (' + Math.round(v.saiu - v.pronto) + ' ms)'); await foto(p, '15-aberta-' + n); };
      await medir('primeira vez'); ok(await p.locator('#apPresEmail').isVisible(), 'primeira vez: mostra a entrada'); await entrar(p); await pronto(p);
      await medir('de volta'); ok(await p.locator('.workout-student-choice').first().isVisible() && await p.evaluate(() => document.elementFromPoint(196, 60) !== document.documentElement), 'de volta: lista de alunos, sem nada por cima'); await pronto(p);
      ok(!s.erros.length, 'sem erros ' + s.erros.slice(0, 2)); await s.ctx.close();
    },
    async voltar() {
      await nuvem.limpar(); await nuvem.gravar(N.agenda({fichas: 2, dias: 2})); const s = await novo(), p = await ctxVoltar(s); await entrar(p); await pronto(p);
      const pilha = () => p.evaluate(() => dialogStack.map(d => d.id).join('>')), volta = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(350); };
      await p.locator('.workout-student-choice').first().tap(); await p.locator('#workoutStudentDialog button:has-text("Abrir treino"):visible').first().tap(); await p.waitForTimeout(300);
      ok(await pilha() === 'workoutStudentDialog>workoutDayDialog', 'aluno e treino abertos'); await volta(); ok(await pilha() === 'workoutStudentDialog', 'voltar: do treino para a ficha'); await volta();
      ok(await pilha() === '' && await p.evaluate(() => currentScreen === 'workouts' && location.pathname === '/'), 'voltar: da ficha para a lista, com o app aberto');
      await p.locator('.workout-student-choice').first().tap(); await p.waitForTimeout(200); await p.locator('#workoutStudentDialog .close').first().tap(); await p.waitForTimeout(400);
      ok(await p.evaluate(() => history.state.apNivel === 0), 'fechar pelo × também acerta o histórico');
      await p.evaluate(() => { openWorkoutStudent('s0'); closeDialog('workoutStudentDialog'); openWorkoutStudent('s1'); }); await p.waitForTimeout(400); ok(await p.evaluate(() => history.state.apNivel === 1), 'trocar de janela em seguida não acumula entradas');
      await p.goto(base); await pronto(p); await p.locator('#headerProfileButton').tap(); await p.waitForTimeout(300); await volta(); ok(await pilha() === '' && p.url() === base, 'voltar fecha os ajustes');
      await p.evaluate(() => showScreen('dashboard')); ok(await p.evaluate(() => currentScreen) === 'workouts', 'nada leva ao painel escondido');
      for (let i = 0; i < 3 && p.url() === base; i++) await volta().catch(() => {}); await p.waitForTimeout(500); ok(!p.url().startsWith(base) || p.url().endsWith('vazia'), 'na lista, voltar sai do app'); ok(!s.erros.length, 'sem erros ' + s.erros.slice(0, 2)); await s.ctx.close();
    }
  };
  const ctxVoltar = async s => { const p = await s.ctx.newPage(); p.on('pageerror', e => s.erros.push(e.message)); await p.goto(base + 'vazia'); await p.goto(base); return p; };
  try { for (const [n, f] of Object.entries(partes)) if (!PARTE || PARTE === n) { console.log(n); await f(); } }
  catch (e) { falhas++; console.log('  FALHA parou: ' + String(e.stack || e).slice(0, 700)); }
  finally { nuvem.fechar(); await b.close(); srv.close(); fs.rmSync(pasta, {recursive: true}); }
  console.log(falhas ? `REPROVADO (${falhas})` : 'APROVADO'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

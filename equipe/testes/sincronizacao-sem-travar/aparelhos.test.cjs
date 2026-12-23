'use strict';
// Sincronização sem travar (1.12.411), 2ª parte: aparelhos simulados com os blocos REAIS do pacote e uma conta falsa em memória
// (equipe/testes/sincronizacao-leve/aparelho.cjs). Prova três comportamentos novos do núcleo:
// - o envio que a conta aceitou sem o aparelho saber é reconhecido na volta: nem escolha contra ele mesmo, nem registro apagado que volta;
// - com treino ou tela de edição aberta, o que foi salvo vai para a conta mesmo havendo algo para receber, e nada é aplicado por cima;
// - o que o professor grava direto no aparelho avisa a sincronização; cronômetro, descanso e série não avisam.
// CONTROLE: os mesmos casos na 1.12.410. Dados FICTÍCIOS, sem rede e sem navegador.
// Uso: PACOTE=<arquivo.agenda.json> node --test equipe/testes/sincronizacao-sem-travar/aparelhos.test.cjs
const {test} = require('node:test'), assert = require('node:assert/strict');
const {T, NOVO, bloco, comBloco, passo} = require('../sincronizacao-leve/comum.cjs'), {conta, aparelho, vazio, clone, DB_KEY} = require('../sincronizacao-leve/aparelho.cjs');
const ANTES = passo('AgendaPersonal-1.12.410-Sincronizacao-Leve-Para-Revisar.agenda.json'), PENDENTE = 'agenda_backup_restored_pending_sync_v1_' + T;
const inicial = () => ({...vazio(), students: [1, 2, 3].map(i => ({id: 's' + i, name: 'Aluno ' + i, phone: '', firebaseUid: 'conta' + i})), payments: [{id: 'g1', studentId: 's1', amount: '150,00'}, {id: 'g2', studentId: 's2', amount: '150,00'}]});
async function dois(pacote, outro = pacote) {
  const c = conta(), a = aparelho(c, pacote), b = aparelho(c, outro); a.guardado.set(DB_KEY, JSON.stringify(inicial())); a.abrir(); await a.sync(); await b.abrir().sync(); return {c, a, b};
}
const fone = (x, v) => { x.state.students[0].phone = v; x.save(); }, PONTEIRO = {metodo: 'PATCH', fim: '/agenda/atual', depois: true};
const naConta = c => c.agenda().agenda, tem = (ag, id) => ag.payments.some(p => p.id === id), ficaIgual = async (...L) => { for (let i = 0; i < 3; i++) for (const x of L) await x.sync(); };

// Como o envio fica sem resposta: o Android fecha o aplicativo; ou a internet cai com ele aberto. Se só a resposta se perde, a ponte já confere
// sozinha na conta; aqui a internet continua fora também nessa conferência, que é quando o aparelho fica sem saber.
const QUEDAS = {
  'o Android fecha o aplicativo': {cai: x => x.matar(), volta: x => x.abrir()},
  'a internet cai na resposta e continua fora': {cai: x => { x.rede = false; throw Error('Failed to fetch'); }, volta: x => { x.rede = true; }}
};
async function interrompido(pacote, queda, depois, {emSeguida = null} = {}) {
  const m = await dois(pacote), {c, a, b} = m; fone(a, '111'); (a.state.payments).unshift({id: 'novo', studentId: 's1', amount: '10,00'}); a.save();
  a.durante = {...PONTEIRO, f: () => queda.cai(a)}; await a.sync(); a.durante = null; assert.equal(naConta(c).students[0].phone, '111', 'a conta aceitou o envio'); assert.notEqual(a.base()?.revision, c.banco.get('professor/' + T + '/agenda/atual').fields.revision.stringValue, 'o aparelho não ficou sabendo');
  queda.volta(a); depois(a); if (emSeguida) await emSeguida(m); await a.sync(); const conflitos = a.conflitos(); await ficaIgual(a, b); return {...m, conflitos};
}
for (const [nome, queda] of Object.entries(QUEDAS)) {
  test('envio sem resposta (' + nome + '): mudar o mesmo campo de novo não pede escolha, e o registro apagado não volta', async () => {
    const depois = x => { x.state.payments = x.state.payments.filter(p => p.id !== 'novo'); fone(x, '222'); };
    const {c, a, b, conflitos} = await interrompido(NOVO, queda, depois); assert.equal(conflitos, 0);
    for (const ag of [naConta(c), a.agenda(), b.agenda(), a.state]) { assert.equal(ag.students[0].phone, '222'); assert.equal(tem(ag, 'novo'), false); }
    const antes = await interrompido(ANTES, queda, depois); assert.equal(antes.conflitos, 1, 'CONTROLE: a 1.12.410 pedia uma escolha contra o próprio aparelho');
    const soApaga = x => { x.state.payments = x.state.payments.filter(p => p.id !== 'novo'); x.save(); };
    assert.equal(tem(naConta((await interrompido(NOVO, queda, soApaga)).c), 'novo'), false); assert.equal(tem(naConta((await interrompido(ANTES, queda, soApaga)).c), 'novo'), true, 'CONTROLE: na 1.12.410 o registro apagado voltava');
  });
  test('envio sem resposta (' + nome + '), e o envio seguinte também falha: a base recuperada não se perde', async () => {
    const {c, a, conflitos} = await interrompido(NOVO, queda, x => fone(x, '222'), {emSeguida: async ({a}) => { a.durante = {metodo: 'PATCH', fim: '/partes/0', f: () => { throw Error('Failed to fetch'); }}; await a.sync(); a.durante = null; fone(a, '333'); }});
    assert.equal(conflitos, 0); assert.equal(naConta(c).students[0].phone, '333');
  });
}
test('envio que NÃO chegou à conta: segue como sempre, sem reconhecer o que não existe', async () => {
  const {c, a, b} = await dois(NOVO); fone(a, '111'); a.durante = {metodo: 'PATCH', fim: '/agenda/atual', f: () => a.matar()}; await a.sync(); a.durante = null; assert.equal(naConta(c).students[0].phone, '');
  a.abrir(); await b.sync(); b.state.students[1].phone = '999'; b.save(); await b.sync(); await ficaIgual(a, b); for (const ag of [naConta(c), a.agenda(), b.agenda()]) assert.deepEqual(ag.students.map(s => s.phone), ['111', '999', '']);
});
test('envio sem resposta e outro aparelho envia por cima: nada se perde', async () => {
  const {c, a, b} = await interrompido(NOVO, QUEDAS['o Android fecha o aplicativo'], () => {}, {emSeguida: async ({b}) => { await b.sync(); b.state.payments.unshift({id: 'doB', studentId: 's2', amount: '20,00'}); b.save(); await b.sync(); }});
  for (const ag of [naConta(c), a.agenda(), b.agenda()]) { assert.ok(tem(ag, 'doB') && tem(ag, 'novo')); assert.equal(ag.students[0].phone, '111'); }
});
test('envio sem resposta e backup antigo restaurado: o que foi feito depois do backup não é apagado da conta', async () => {
  const caso = async pacote => {
    const {c, a} = await dois(pacote), backup = clone(a.agenda()); a.state.payments.unshift({id: 'depois', studentId: 's1', amount: '30,00'}); fone(a, '111'); a.durante = {...PONTEIRO, f: () => a.matar()}; await a.sync(); a.durante = null; assert.ok(tem(naConta(c), 'depois'));
    a.guardado.set(DB_KEY, JSON.stringify(backup)); a.guardado.set(PENDENTE, 'true'); a.abrir(); await a.sync(); assert.ok(tem(naConta(c), 'depois'), 'restaurado e pendente: nada é enviado');
    a.w.confirm = () => true; await a.w.__restaurar(); a.guardado.delete(PENDENTE); await a.sync(); for (let i = 0; i < 2; i++) { await a.escolher('remote'); await a.sync(); } return tem(naConta(c), 'depois');
  };
  const com = p => comBloco(p, 'ap-teacher-sync-core', s => s.replace('window.APTeacherSync=Object.freeze({', () => 'window.__restaurar=apRestPreparar;window.APTeacherSync=Object.freeze({'));
  assert.equal(await caso(com(NOVO)), true); const semEsquecer = comBloco(com(NOVO), 'ap-teacher-sync-core', s => { const x = 'await z(s,"sync","envio",void 0);const b='; assert.equal(s.split(x).length, 2); return s.replace(x, 'const b='); });
  assert.equal(await caso(semEsquecer), false, 'CONTROLE: sem esquecer o envio, a restauração apagaria da conta');
});

// ---------- Treino ou tela de edição aberta ----------
for (const tela of ['treino', 'edicao']) test('com ' + (tela === 'treino' ? 'treino em andamento' : 'uma tela de edição aberta') + ' e algo para receber: o que foi salvo vai para a conta e nada é aplicado por cima', async () => {
  const caso = async pacote => {
    const {c, a, b} = await dois(pacote); if (tela === 'treino') a.state.workoutDrafts = {'p|d': {active: true, series: 1}}; else a.tela = 'edicao'; a.save(); await a.sync();
    b.state.payments.unshift({id: 'doB', studentId: 's2', amount: '20,00'}); b.save(); await b.sync(); a.state.payments.unshift({id: 'doA', studentId: 's1', amount: '10,00'}); a.save(); await a.sync();
    const r = {naConta: tem(naConta(c), 'doA'), contaCompleta: tem(naConta(c), 'doB'), porCima: tem(a.state, 'doB') || tem(a.agenda(), 'doB'), treino: tela !== 'treino' || a.state.workoutDrafts['p|d'].series === 1};
    fone(a, '111'); await a.sync(); r.segundo = naConta(c).students[0].phone; const envios = c.enviou; for (let i = 0; i < 5; i++) await a.sync(); r.paraDeEnviar = c.enviou === envios; r.conflitos = a.conflitos();
    a.state.workoutDrafts = {}; a.tela = null; a.save(); await ficaIgual(a, b); r.fim = [naConta(c), a.agenda(), a.state, b.agenda()].every(x => tem(x, 'doA') && tem(x, 'doB') && x.students[0].phone === '111'); return r;
  };
  assert.deepEqual(await caso(NOVO), {naConta: true, contaCompleta: true, porCima: false, treino: true, segundo: '111', paraDeEnviar: true, conflitos: 0, fim: true});
  const antes = await caso(ANTES); assert.deepEqual([antes.naConta, antes.segundo, antes.fim], [false, '', true], 'CONTROLE: a 1.12.410 esperava o treino terminar');
});

// O app presencial (#350) é esta mesma página com ganchos no núcleo (montar-site.cjs, no branch daquele PR). Um deles diz "sincronizou" quando a
// base é confirmada, e daí em diante ele só consulta a conta de novo se ela mudar. Dizer isso com algo ainda para receber deixaria esse algo de
// fora até a mudança seguinte de outro aparelho.
const GANCHO = 'o.oncomplete=()=>{c=e,', BASE_JA = 'async function apGuardarBase(e){await z(s,"sync","base",e),c=e}', umaVez = (s, de, para) => { assert.equal(s.split(de).length, 2, de); return s.replace(de, () => para); };
const comGancho = comBloco(NOVO, 'ap-teacher-sync-core', s => umaVez(s, GANCHO, GANCHO + 'window.__sincronizou?.(e.revision),')), treina = x => { x.state.workoutDrafts = {'p|d': {active: true}}; x.save(); };
const FALTA_RECEBER = {
  'o treino começa durante o envio': async ({a}) => { fone(a, '111'); a.durante = {...PONTEIRO, f: () => treina(a)}; },
  'o próprio envio é reconhecido com o treino aberto': async ({a}) => { fone(a, '111'); a.durante = {...PONTEIRO, f: () => a.matar()}; await a.sync(); a.durante = null; a.abrir(); treina(a); }
};
for (const [nome, prepara] of Object.entries(FALTA_RECEBER)) test('app presencial, ' + nome + ': "sincronizou" só é dito depois de receber', async () => {
  const caso = async pacote => {
    const m = await dois(pacote), {c, a, b} = m, ditos = []; b.state.payments.unshift({id: 'doB', studentId: 's2', amount: '20,00'}); b.save(); await b.sync(); await prepara(m); a.w.__sincronizou = r => ditos.push(r); await a.sync(); a.durante = null;
    assert.ok(naConta(c).students[0].phone === '111' && !tem(a.state, 'doB'), 'enviado, e a mudança do outro aparelho ainda por receber'); const cedo = ditos.length;
    a.state.workoutDrafts = {}; a.save(); await a.sync(); assert.ok(tem(a.state, 'doB') && tem(a.agenda(), 'doB')); assert.equal(ditos.at(-1), c.banco.get('professor/' + T + '/agenda/atual').fields.revision.stringValue); return cedo;
  };
  assert.equal(await caso(comGancho), 0); assert.ok(await caso(comBloco(comGancho, 'ap-teacher-sync-core', s => umaVez(s, BASE_JA, 'async function apGuardarBase(e){await P(e)}'))) > 0, 'CONTROLE: com a base confirmada antes de receber, o aviso sairia cedo');
});

test('escolha de verdade: um aviso só na tela do professor; no app presencial, que tem o aviso dele, nenhum', async () => {
  const caso = async presencial => {
    const {a, b} = await dois(NOVO), recados = []; fone(b, '222'); await b.sync(); a.w.toast = m => recados.push(m); if (presencial) a.w.APPresencialConta = {}; fone(a, '111'); for (let i = 0; i < 4; i++) await a.sync(); assert.equal(a.conflitos(), 1);
    await a.escolher('local'); await b.sync(); b.state.students[0].phone = '444'; b.save(); await b.sync(); fone(a, '333'); for (let i = 0; i < 3; i++) await a.sync(); assert.equal(a.conflitos(), 1); return recados.length; // resolvida a primeira, uma escolha nova avisa de novo
  };
  assert.deepEqual([await caso(false), await caso(true)], [2, 0]);
});

// ---------- A gravação avisa ----------
// localStorage de verdade tem o setItem na classe Storage: aqui o aparelho ganha uma, como no navegador. O relógio de 900 ms é do teste.
function comStorage(pacote) {
  const c = conta(), dados = new Map(), fila = []; class Storage { getItem(k) { return dados.has(k) ? dados.get(k) : null; } setItem(k, v) { dados.set(k, String(v)); } removeItem(k) { dados.delete(k); } }
  const original = Storage.prototype.setItem, loja = new Storage(), a = aparelho(c, pacote); a.guardado.get = k => dados.get(k); a.guardado.set = (k, v) => { dados.set(k, String(v)); return a.guardado; }; a.guardado.delete = k => dados.delete(k); a.guardado.set(DB_KEY, JSON.stringify(inicial()));
  return {c, a, dados, loja, Storage, original, fila};
}
async function gravou(pacote, f) {
  const m = comStorage(pacote), avisos = []; const src = bloco(pacote, 'ap-teacher-sync-core'), ini = src.indexOf('const apSoDaqui='), fim = src.indexOf('// 1.12.411. Envio aceito pela conta'); assert.ok(ini > 0 && fim > ini);
  // Relógio do teste: passa(ms) roda, na ordem, o que vence até lá (inclusive o que for marcado no caminho).
  let agora = 0, nT = 0; const state = inicial(), timers = new Map(), w = {localStorage: m.loja, Storage: m.Storage, DB_KEY, state, document: {hidden: false}, R: () => { avisos.push(agora); }, setTimeout: (g, ms) => { timers.set(++nT, [agora + ms, g]); return nT; }, clearTimeout: i => timers.delete(i)};
  const {apEscrever, apAnotar} = new Function('w', 'with(w){' + src.slice(ini, fim) + ';apVigiar();return{apEscrever,apAnotar}}')(w), grava = x => m.loja.setItem(DB_KEY, JSON.stringify(x));
  const passa = ms => { const ate = agora + ms; for (;;) { const [id, v] = [...timers].filter(([, v]) => v[0] <= ate).sort((x, y) => x[1][0] - y[1][0] || x[0] - y[0])[0] || []; if (!v) break; timers.delete(id); agora = Math.max(agora, v[0]); v[1](); } agora = ate; };
  f({state, grava, loja: m.loja, apEscrever, apAnotar, passa, w}); passa(60000); return avisos;
}
// O que se espera: em que momento (ms) o professor grava e em que momento a sincronização é avisada.
const JA = [0], NADA = [];
const GRAVACOES = [
  ['a tela grava e depois troca o campo (aula, pagamento, horários)', ({state, grava}) => { const lessons = [{id: 'l1'}]; grava({...state, lessons}); state.lessons = lessons; }, JA],
  ['a tela muda o aluno no lugar (tipo, WhatsApp, local)', ({state, grava}) => { state.students[0].phone = '1'; grava(state); }, JA],
  ['a tela troca o campo só bem depois de gravar', ({state, grava}) => { grava({...state, nota: 'x'}); }, JA],
  ['três gravações seguidas: um aviso', ({state, grava}) => { for (let i = 0; i < 3; i++) { state.payments = [{id: 'n' + i}]; grava(state); } }, JA],
  ['cronômetro da aula', ({state, grava}) => { const lessonTimers = {a: 1}; grava({...state, lessonTimers}); state.lessonTimers = lessonTimers; }, NADA],
  ['série do treino', ({state, grava}) => { const workoutDrafts = {'p|d': {active: true}}; grava({...state, workoutDrafts}); state.workoutDrafts = workoutDrafts; }, NADA],
  ['descanso', ({state, grava}) => { const workoutRest = {endAt: 9}; grava({...state, workoutRest}); state.workoutRest = workoutRest; }, NADA],
  ['descanso marcado como avisado, no lugar', ({state, grava, apAnotar}) => { state.workoutRest = {endAt: 9}; apAnotar(); state.workoutRest.notified = true; grava(state); }, NADA],
  ['série e descanso juntos', ({state, grava}) => { state.workoutDrafts = {'p|d': {active: true}}; grava(state); state.workoutRest = {endAt: 9}; grava(state); }, NADA],
  ['treino finalizado (execução e rascunho juntos)', ({state, grava}) => { state.workoutDrafts = {}; state.workoutExecutions = [{id: 'x'}]; grava(state); }, JA],
  ['aluno mudado no lugar e, na mesma gravação, uma aula trocada', ({state, grava}) => { state.students[0].phone = '1'; state.lessons = [{id: 'l1'}]; grava(state); }, JA],
  ['treino inteiro: 30 séries e 30 descansos, um a um: nenhum aviso até finalizar', ({state, grava, passa}) => { for (let i = 0; i < 30; i++) { state.workoutDrafts = {'p|d': {active: true, series: i}}; grava(state); passa(1000); state.workoutRest = {endAt: i}; grava(state); passa(60000); } state.workoutDrafts = {}; state.workoutRest = null; state.workoutExecutions = [{id: 'x'}]; grava(state); }, [30 * 61000]],
  ['outra chave do aparelho', ({loja}) => loja.setItem('agenda_outra', '1'), NADA],
  ['a própria sincronização aplicando a conta', ({state, apEscrever, apAnotar}) => { apEscrever(JSON.stringify(state)); state.students = []; apAnotar(); }, NADA]
];
for (const [nome, f, espera] of GRAVACOES) test('gravação: ' + nome + (espera === JA ? ' → avisa na hora' : espera === NADA ? ' → não avisa' : ''), async () => assert.deepEqual(await gravou(NOVO, f), espera));
test('gravação: a função original continua valendo (mesmo resultado, mesmo erro de espaço)', async () => {
  await gravou(NOVO, ({loja, grava, state}) => { grava(state); assert.equal(loja.getItem(DB_KEY), JSON.stringify(state)); assert.equal(loja.setItem('k', 'v'), undefined); });
  await assert.rejects(gravou(NOVO, ({w, grava, state}) => { Object.defineProperty(state, 'x', {enumerable: true, get() { throw Error('QuotaExceededError'); }}); grava(state); }), /Quota/);
});

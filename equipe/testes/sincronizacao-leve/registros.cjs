'use strict';
// Roteiros em que cada registro é acompanhado pelo id, do nascimento ao fim. NÃO comparam versões: conferem o que o professor espera.
//   perdidos   registro criado e não apagado que falta na conta ou num dos dois aparelhos (no que está gravado ou na tela)
//   voltaram   registro apagado que reapareceu
//   valores    campo que não ficou com o último valor de quem mexeu nele (cada aparelho mexe só nos seus campos)
//   conflitos  escolha pedida ao professor: como os dois nunca mexem no mesmo campo, todo conflito aqui é falso
// Dados FICTÍCIOS; os blocos são os reais do pacote (aparelho.cjs).
const assert = require('node:assert/strict');
const {T, bloco} = require('./comum.cjs'), {conta, aparelho, vazio, sorteio, DB_KEY} = require('./aparelho.cjs');
// A correção do 3º defeito no núcleo: qual base fica guardada depois do envio (tools/sincronizacao-leve/aplicar.cjs).
const CORRECAO = 'bs=z||e.same(u,d)?y:apBase(m.revision,d);';
// Da 1.12.411 em diante o aparelho reconhece, na volta, o próprio envio que a conta aceitou sem ele saber. O app presencial não: a página dele
// refaz o que envia (compor), então a conta não fica igual ao que o núcleo mandou, e ele segue como na 1.12.410.
const RECONHECE = new Map(), reconhece = p => { if (!RECONHECE.has(p)) RECONHECE.set(p, bloco(p, 'ap-teacher-sync-core').includes('apRetomar(')); return RECONHECE.get(p); };

// Em que pontos do envio o código fica esperando a rede: partes da revisão nova, ponteiro da conta e evolução dos alunos.
const ENVIO = ['/partes/0', '/agenda/atual', '/evolucao/atual'];
const TODAS = ['payments', 'lessons', 'workoutExecutions', 'workoutPlans', 'students', 'financeExpenses', 'waitlist', 'history', 'workoutFeedbackRequests', 'avaliacoes'];
// O que cada aplicativo cria, apaga, muda e recebe. Exclusão de aluno tem regra e testes próprios (aparelhos.test.cjs).
const APK = {op: {}, cria: TODAS, recebe: TODAS, apaga: ['payments', 'lessons', 'workoutExecutions', 'workoutPlans', 'financeExpenses', 'waitlist', 'workoutFeedbackRequests'], muda: ['cadastro', 'carga', 'visual']};
// App presencial (#350): de propósito, não recebe financeiro, lista de espera, histórico, avaliações nem visual, e só envia treino
// finalizado (com o pedido de feedback e a linha do histórico), feedback e carga (conta-presencial.js, no branch daquele PR).
const PRESENCIAL = {op: {presencial: true}, cria: ['treino', 'workoutFeedbackRequests'], recebe: ['lessons', 'workoutExecutions', 'workoutPlans', 'students', 'workoutFeedbackRequests'], apaga: ['workoutExecutions', 'workoutFeedbackRequests'], muda: ['carga'], confere: ['cadastro', 'carga']};
const VISUAL = {A: 'agendaPersonalTL_theme_v1', B: 'agendaPersonalTL_design_v1'}, CADASTRO = {A: 'phone', B: 'notes'};

const inicial = () => ({...vazio(), students: [1, 2, 3].map(i => ({id: 's' + i, name: 'Aluno ' + i, studentType: 'presencial', firebaseUid: 'conta' + i, phone: '', notes: ''})), payments: [{id: 'g0', studentId: 's1', amount: '150'}], financeExpenses: [], waitlist: [], history: [], workoutFeedbackRequests: [novo('workoutFeedbackRequests', 'f0', 1)],
  workoutPlans: [{id: 'p0', studentId: 's1', name: 'Ficha', days: [{id: 'd1', exercises: [{id: 'eA', load: ''}, {id: 'eB', load: ''}]}]}], workoutExecutions: [{id: 'x0', studentId: 's1', planId: 'p0', finishedAt: '2026-12-01T10:00:00.000Z'}]});
function novo(lista, id, n) {
  const studentId = 's' + (1 + n % 3), date = '2026-12-' + String(1 + n % 27).padStart(2, '0'), hora = date + 'T10:00:00.000Z';
  return {payments: {id, studentId, amount: '10'}, lessons: {id, studentId, date, time: '10:00'}, workoutExecutions: {id, studentId, planId: 'p0', date, finishedAt: hora, exercises: []}, workoutPlans: {id, studentId, name: id, days: []}, students: {id, name: id, studentType: 'presencial'},
    financeExpenses: {id, amount: '5'}, waitlist: {id, name: id}, history: {id, at: hora, text: id}, workoutFeedbackRequests: {id, uid: 'conta1', studentId: 's1', status: 'sent', createdAt: hora}, avaliacoes: {id, data: {weight: n}}}[lista];
}

// Dois aparelhos na mesma conta, já sincronizados. pacotes e perfis: [o do A, o do B].
async function mundo(pacotes, perfis = [APK, APK], androidNoB = false, op = {}) {
  const relogio = {agora: Date.parse('2026-12-22T12:00:00Z')}, c = conta(), m = {c, relogio, n: 0, registros: new Map(), valores: new Map(), conflitos: [], semBase: 0, sobra: 0, noMeio: 0, log: []};
  ['A', 'B'].forEach((quem, i) => { m[quem] = Object.assign(aparelho(c, pacotes[i], null, {relogio, ...perfis[i].op, ...op}), {quem, perfil: perfis[i], reconhece: perfis[i] === APK && reconhece(pacotes[i]), android: perfis[i] === APK && (!i || androidNoB)}); });
  m.outro = x => x === m.A ? m.B : m.A; m.A.guardado.set(DB_KEY, JSON.stringify(inicial()));
  for (const x of [m.A, m.B]) { x.abrir(); await x.sossegar(); await x.sync(); }
  return m;
}
// ---------- O que o professor (ou o próprio app) faz num aparelho ----------
function criar(m, x, lista) {
  if (lista === 'treino') { for (const l of ['workoutExecutions', 'workoutFeedbackRequests', 'history']) criar(m, x, l); return; }
  const id = x.quem + (++m.n) + '-' + lista, r = novo(lista, id, m.n); m.registros.set(id, {lista, apagado: false});
  if (lista !== 'avaliacoes') { (x.state[lista] ||= []).unshift(r); return x.save(); }
  const v = x.aval(); let perfil = v.clients.find(k => k.id === 'av-' + x.quem); if (!perfil) v.clients.push(perfil = {id: 'av-' + x.quem, name: 'Perfil ' + x.quem, assessments: []}); perfil.assessments.unshift(r); x.porAval(v);
}
function apagar(m, x, r) {
  const vivos = [...m.registros].filter(([id, k]) => !k.apagado && x.perfil.apaga.includes(k.lista) && (x.state[k.lista] || []).some(y => y.id === id)); if (!vivos.length) return;
  const [id, k] = r.um(vivos); k.apagado = true; x.state[k.lista] = x.state[k.lista].filter(y => y.id !== id);
  if (['workoutPlans', 'workoutExecutions'].includes(k.lista)) ((x.state.deletedMarks ||= {})[k.lista] ||= {})[id] = '2026-12-22T10:00:00.000Z'; // a marca que o aplicativo grava ao apagar ficha e treino
  if (k.lista === 'workoutFeedbackRequests') (x.state.workoutFeedbackDeleted ||= {})[id] = true; x.save();
}
function mudar(m, x, campo) {
  const v = x.quem + (++m.n); m.valores.set(campo + x.quem, v);
  if (campo === 'visual') x.w.localStorage.setItem(VISUAL[x.quem], JSON.stringify(v)); else if (campo === 'cadastro') x.state.students.find(s => s.id === 's1')[CADASTRO[x.quem]] = v; else x.state.workoutPlans.find(p => p.id === 'p0').days[0].exercises.find(e => e.id === 'e' + x.quem).load = v;
  x.save();
}
function treino(x) { const on = Object.values(x.state.workoutDrafts).some(d => d.active); x.state.workoutDrafts = on ? {} : {'p0|d1': {active: true, n: 1}}; x.save(); }
// Avaliações e visual só são salvos com a tela deles aberta, e com ela aberta o núcleo não aplica nada da conta. Abrir, preencher e
// salvar leva segundos: cabe enquanto o núcleo espera a conta, mas não nos milésimos em que ele lê ou grava no aparelho (depressa).
function mexer(m, x, r, depressa = false) {
  const fora = depressa ? [x.tela !== 'avaliacoes' && 'avaliacoes', x.tela !== 'edicao' && 'visual'] : [], pode = l => l.filter(k => !fora.includes(k)), k = r();
  if (k < .62) criar(m, x, r.um(pode(x.perfil.cria))); else if (k < .72) criar(m, x, 'workoutFeedbackRequests'); else if (k < .86) apagar(m, x, r); else mudar(m, x, r.um(pode(x.perfil.muda)));
}

// ---------- Uma sincronização, com o que acontece no meio dela ----------
//   meio: ações nos pontos do envio; instante(nome): chamado em toda espera do código; fecha: fecha e abre o app logo depois.
async function sincronizar(m, x, {meio = [], instante = null, fecha = false} = {}) {
  const naConta = m.c.banco.get('professor/' + T + '/agenda/atual')?.fields.revision.stringValue, antes = x.base()?.revision;
  if (x.semResposta && x.rede && x.semResposta !== naConta) { m.sobra++; x.semResposta = null; } // outro aparelho enviou antes de este reconhecer o próprio envio
  m.relogio.agora += 40000; x.aceita = null; x.durante = meio.length ? meio : null; x.instante = instante; await x.sync(); const sobrou = x.durante; x.durante = x.instante = null; if (x.semResposta && x.base()?.revision !== antes) x.semResposta = null; // reconheceu
  if (x.aceita && x.base()?.revision !== x.aceita) { m.semBase++; if (x.reconhece) x.semResposta = x.aceita; else m.sobra++; } // a conta aceitou o envio e o aparelho não chegou a guardar a base dele
  if (x.vida.morta || fecha) { x.tela = null; x.abrir(); await x.sossegar(); }
  for (const y of [m.A, m.B]) if (y.conflitos()) { m.conflitos.push(y.quem); await y.escolher('local'); }
  return !sobrou; // todas as ações pedidas aconteceram
}
const noMeio = (m, f) => () => { m.noMeio++; f(); };

// ---------- Conferência final ----------
async function conferir(m) {
  // Sem treino, sem tela aberta e com internet, os dois sincronizam até nada mais mudar.
  const aparelhos = [m.A, m.B], foto = () => JSON.stringify([m.c.agenda(), ...aparelhos.map(x => [x.agenda(), x.aval()])]); let antes = '', rodadas = 0;
  for (const x of aparelhos) { x.rede = true; x.tela = null; x.state.workoutDrafts = {}; x.save(); } for (; rodadas < 12; rodadas++) { for (const x of aparelhos) await sincronizar(m, x); const f = foto(); if (f === antes) break; antes = f; }
  const s = m.c.agenda(), visualDe = x => Object.fromEntries(Object.values(VISUAL).map(k => [k, JSON.parse(x.w.localStorage.getItem(k))])), tudo = ['cadastro', 'carga', 'visual'];
  const lugares = [{onde: 'conta', agenda: s.agenda, aval: s.assessments, visual: {[VISUAL.A]: s.appearance?.values.theme, [VISUAL.B]: s.appearance?.values.design}, recebe: TODAS, confere: tudo}];
  for (const x of aparelhos) for (const [nome, agenda] of [['gravado', x.agenda()], ['na tela', x.state]]) lugares.push({onde: x.quem + ' ' + nome, agenda, aval: x.aval(), visual: visualDe(x), recebe: x.perfil.recebe, confere: x.perfil.confere || tudo});
  const F = {perdidos: [], voltaram: [], valores: [], conflitos: m.conflitos, semBase: m.semBase, sobra: m.sobra, noMeio: m.noMeio, rodadas, registros: m.registros.size};
  for (const l of lugares) { // feedback com a marca de apagado conta como apagado: o painel do aplicativo não o mostra
    for (const [id, {lista, apagado}] of m.registros) if (l.recebe.includes(lista)) { const tem = lista === 'avaliacoes' ? l.aval.clients.some(k => k.assessments.some(a => a.id === id)) : (l.agenda[lista] || []).some(r => r.id === id) && !(lista === 'workoutFeedbackRequests' && l.agenda.workoutFeedbackDeleted?.[id]); if (tem === apagado) F[apagado ? 'voltaram' : 'perdidos'].push(id + ' · ' + l.onde); }
    for (const [k, v] of m.valores) { const campo = k.slice(0, -1), quem = k.at(-1); if (!l.confere.includes(campo)) continue;
      const tem = campo === 'visual' ? l.visual[VISUAL[quem]] : campo === 'cadastro' ? l.agenda.students.find(s => s.id === 's1')?.[CADASTRO[quem]] : l.agenda.workoutPlans.find(p => p.id === 'p0')?.days[0].exercises.find(e => e.id === 'e' + quem)?.load; if (tem !== v) F.valores.push(k + ' · ' + l.onde + ': ' + tem + ' em vez de ' + v); }
  }
  return F;
}

// ---------- O caso do pedido (22/12/2026) ----------
// O outro aparelho mudou a conta; este tem alteração, reúne os dados e envia; durante o envio entra mais uma gravação neste aparelho.
//   de: quem envia; ponto: em que pedido do envio; autor: 'professor' (um registro de cada tipo e os campos dele) ou 'app' (chega um feedback)
//   fim: 'segue aberto', 'fechado logo depois' ou 'encerrado antes de guardar a base' (o Android fecha o app com o envio já aceito)
const AUTORES = ['professor', 'app'], FINS = ['segue aberto', 'fechado logo depois', 'encerrado antes de guardar a base'];
async function umEnvio(pacotes, perfis, {de = 'A', ponto, autor, fim}) {
  const m = await mundo(pacotes, perfis), x = m[de], y = m.outro(x), encerra = fim === FINS[2], cada = (z, campos = true) => { for (const l of z.perfil.cria) criar(m, z, l); if (campos) for (const k of z.perfil.muda) mudar(m, z, k); };
  cada(y); await sincronizar(m, y); cada(x);
  // Até a 1.12.410, encerrado antes de guardar a base, mudar de novo o mesmo campo pedia uma escolha: nessas versões, aqui só registros.
  const meio = [{metodo: 'PATCH', fim: ponto, f: noMeio(m, () => autor === 'app' ? criar(m, x, 'workoutFeedbackRequests') : cada(x, !encerra || x.reconhece))}]; if (encerra) meio.push({metodo: 'PATCH', fim: ponto === ENVIO[0] ? ENVIO[1] : ponto, depois: true, f: () => x.matar()});
  const aconteceu = await sincronizar(m, x, {meio, fecha: fim === FINS[1]}); return {...await conferir(m), aconteceu};
}

// ---------- Roteiros sorteados ----------
//   grava: em quais aparelhos entra gravação no meio da sincronização; instantes: chance de gravar em CADA espera do código (banco e rede)
//   interrompe: o Android pode encerrar o app com o envio já aceito, e um treino ou uma tela de edição pode abrir ou fechar no meio dele
async function roteiro(semente, pacotes, {perfis = [APK, APK], grava = ['A', 'B'], instantes = .06, interrompe = true, passos = 24} = {}) {
  const r = sorteio(semente), m = await mundo(pacotes, perfis, semente % 2 === 0);
  for (let i = 0; i < passos; i++) {
    const x = m[r.um(['A', 'B'])], y = m.outro(x), k = r();
    if (k < .38) mexer(m, x, r);
    else if (k < .82) {
      const meio = [], pode = grava.includes(x.quem); let instante = null;
      if (pode && r() < .6) for (const fim of ENVIO) if (r() < .5) meio.push({metodo: 'PATCH', fim, f: noMeio(m, () => { const depressa = !x.esperaConta(); mexer(m, x, r, depressa); if (r() < .3) mexer(m, x, r, depressa); })});
      if (r() < .15) meio.push({metodo: 'PATCH', fim: r.um(ENVIO.slice(0, 2)), f: async () => { mexer(m, y, r); await y.sync(); }}); // o outro aparelho envia no meio deste envio
      if (interrompe && r() < .12) meio.push({metodo: 'PATCH', fim: r.um(ENVIO.slice(1)), depois: true, f: () => x.matar()});
      if (pode && r() < .7) instante = () => {
        if (r() >= instantes) return; m.noMeio++; const depressa = !x.esperaConta(), q = r();
        if (interrompe && q < .15) treino(x); else if (interrompe && q < .3 && (x.tela || !depressa)) x.tela = x.tela ? null : r.um(['avaliacoes', 'edicao']); else mexer(m, x, r, depressa);
      };
      await sincronizar(m, x, {meio, instante, fecha: r() < .3}); if (r() < .7) x.tela = null;
    } else if (k < .87) { x.abrir(); await x.sossegar(); } else if (k < .92) x.rede = !x.rede; else if (k < .97) treino(x); else for (const z of [m.A, m.B, m.A, m.B]) await sincronizar(m, z);
  }
  return conferir(m);
}
// Vários roteiros; devolve o total e os que reprovaram, com a semente de cada um.
async function rodada(n, semente, pacotes, op) {
  const t = {roteiros: n, registros: 0, noMeio: 0, semBase: 0, comSobra: 0, instaveis: 0, perdidos: [], voltaram: [], valores: [], conflitos: []};
  for (let i = 0; i < n; i++) { const f = await roteiro(semente + i, pacotes, op); t.registros += f.registros; t.noMeio += f.noMeio; if (f.semBase) t.semBase++; if (f.sobra) t.comSobra++; if (f.rodadas > 11) t.instaveis++; for (const k of ['perdidos', 'voltaram', 'valores', 'conflitos']) if (f[k].length) t[k].push({semente: semente + i, sobra: f.sobra, o: f[k].slice(0, 4)}); }
  return t;
}
// O que se exige de uma rodada. A sobra conhecida (cabeçalho de nada-se-perde.test.cjs) só é tolerada nos roteiros em que ela pode acontecer.
function exigir(t) {
  console.log('  ' + t.roteiros + ' roteiros, ' + t.registros + ' registros, ' + t.noMeio + ' gravações no meio da sincronização · em ' + t.semBase + ' o aparelho não guardou a base de um envio aceito (em ' + t.comSobra + ' com a sobra conhecida): ' + t.voltaram.length + ' com registro apagado que voltou, ' + t.conflitos.length + ' com escolha à toa');
  assert.deepEqual({perdidos: t.perdidos, valores: t.valores, instaveis: t.instaveis}, {perdidos: [], valores: [], instaveis: 0});
  assert.deepEqual([...t.voltaram, ...t.conflitos].filter(x => !x.sobra), []);
  assert.ok(t.noMeio > t.roteiros * 5 && t.semBase < t.roteiros * .7, 'a amostra tem gravações no meio, e roteiros em que toda base foi guardada');
}
module.exports = {APK, PRESENCIAL, TODAS, mundo, mexer, treino, conferir, ENVIO, AUTORES, FINS, CORRECAO, umEnvio, roteiro, rodada, exigir};

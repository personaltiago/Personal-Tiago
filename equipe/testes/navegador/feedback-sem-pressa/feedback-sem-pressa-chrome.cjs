'use strict';
// Teste no Chromium da correção "professor-feedback-sem-pressa": as regras pedidas pelo Tiago (21/12/2026), com a página real do professor,
// o APFeedbackSync real e o Firestore simulado (bancada.cjs), relógio controlado. O app de antes serve de controle: precisa quebrar as regras.
// Uso (da raiz): node equipe/testes/navegador/feedback-sem-pressa/feedback-sem-pressa-chrome.cjs
const B = require('./bancada.cjs');
const AGORA = Date.now(), MIN = 60000;
let falhas = 0;
const linhas = [];
const conferir = (nome, ok, d = '') => { linhas.push((ok ? 'OK     ' : 'FALHOU ') + nome + (ok ? '' : ' :: ' + String(d).slice(0, 500))); if (!ok) falhas++; };
const novo = async (S, pagina = '/depois.html', op = {}) => {
  const N = B.nuvem({alunos: 4, treinos: 5, feedbacks: 3, agora: AGORA}), d = B.agenda({alunos: 4, agora: AGORA}); if (op.dados) op.dados(d);
  const T = await B.abrir(S, pagina, N, d, {relogio: true, agora: AGORA});
  const ler = async (ms, passo) => { const n = N.c.pedidos; await T.passar(ms, passo); return N.c.pedidos - n; };
  const itens = () => T.ev(() => state.workoutFeedbackRequests || []);
  const gravados = () => T.ev(() => JSON.parse(localStorage.getItem(DB_KEY)).workoutFeedbackRequests || []);
  const treino = (k, inicio = 0) => T.ev(([k, i]) => { state.workoutDrafts[k] = {active: true, startedAt: Date.now() - i, sessionId: 'x', values: {}}; }, [k, inicio]);
  const fimTreino = k => T.ev(k => { delete state.workoutDrafts[k]; }, k);
  return {...T, N, ler, itens, gravados, treino, fimTreino};
};
const RODADA = 8; // 4 alunos × (feedback + sessões)
const treinar = T => T.ev(() => { showScreen('workouts'); openWorkoutStudent('s0'); selectWorkoutPlan('p0'); openWorkoutDay('d0_0'); startWorkoutSession(); });
const finalizar = T => T.ev(() => { const p = currentWorkoutPlan(), d = currentWorkoutDay(), k = workoutDraftKey(p.id, d.id), dr = state.workoutDrafts[k];
  commitWorkoutChange({workoutDrafts: {...state.workoutDrafts, [k]: {...dr, values: {...dr.values, [d.exercises[0].id]: {done: true, sets: '3', reps: '12', load: '31'}}}}});
  openWorkoutExecution(); saveWorkoutExecution({preventDefault() {}}); return state.workoutExecutions.length; });

const partes = {
  async ritmo(S) {
    const T = await novo(S);
    conferir('ao abrir o app: nada nos primeiros 9 s, busca completa depois', await T.ler(9000, 1000) === 0 && await T.ler(4000, 1000) === RODADA, T.N.c.pedidos);
    conferir('painel fechado: nenhuma busca nos 14 min seguintes', await T.ler(14 * MIN) === 0); conferir('painel fechado: uma busca ao passar dos 15 min', await T.ler(90000) === RODADA);
    await T.ocultar(true); await T.passar(20 * MIN, 60000); await T.ocultar(false);
    conferir('ao desbloquear com busca vencida: nada nos primeiros 9 s', await T.ler(9000, 1000) === 0); conferir('… e uma busca depois que o app voltou', await T.ler(3000, 1000) === RODADA);
    await T.ocultar(true); await T.ocultar(false); conferir('desbloquear de novo logo depois: nenhuma busca', await T.ler(MIN) === 0);
    await T.ev(() => { window.dispatchEvent(new Event('ap-central-sync')); window.dispatchEvent(new Event('online')); dispatchEvent(new Event('ap-backup-ready')); });
    conferir('sincronização central, internet e cópia de segurança respeitam o intervalo', await T.ler(MIN) === 0);
    await T.ev(() => APFeedbackTeacher.open()); await T.passar(2000, 1000); const n0 = T.N.c.pedidos;
    const v = []; for (let i = 0; i < 12; i++) v.push(await T.ler(30000)); const buscas = v.filter(Boolean).length;
    conferir('painel aberto: uma busca a cada 2 min (6 min = 3)', buscas >= 2 && buscas <= 3 && v.every(x => x === 0 || x === RODADA), v.join(' ') + ' ' + n0);
    const a = T.N.c.pedidos; await T.ev(() => document.getElementById('apFeedbackTeacherRefresh').click()); await T.quieto(); conferir('Atualizar busca na hora', T.N.c.pedidos - a === RODADA, T.N.c.pedidos - a);
    const b = T.N.c.pedidos; await T.ev(() => document.getElementById('apFeedbackTeacherRefresh').click()); await T.quieto(); conferir('Atualizar de novo em seguida também busca', T.N.c.pedidos - b === RODADA);
    conferir('o painel mostra a hora da busca', /^Atualizado em/.test(await T.ev(() => document.getElementById('apFeedbackTeacherStatus').textContent)));
    await T.ev(() => { window.__professor = false; }); conferir('sem a conta do professor: nenhuma busca', await T.ler(20 * MIN, 30000) === 0);
    conferir('ritmo sem erro de JavaScript', !T.erros.length, T.erros.join(' | ')); await T.ctx.close();
  },
  async treino(S) {
    const T = await novo(S); await T.passar(15000);
    await T.treino('p1|d1_0'); conferir('treino ativo: nenhuma busca em 40 min', await T.ler(40 * MIN, 30000) === 0);
    await T.ev(() => APFeedbackTeacher.open()); conferir('treino ativo com painel aberto: nenhuma busca automática, com aviso', await T.ler(5 * MIN) === 0 && /Treino ou descanso em andamento/.test(await T.ev(() => document.getElementById('apFeedbackTeacherStatus').textContent)));
    const a = T.N.c.pedidos; await T.ev(() => document.getElementById('apFeedbackTeacherRefresh').click()); await T.quieto(); conferir('treino ativo: Atualizar busca, porque foi pedido', T.N.c.pedidos - a === RODADA);
    await T.ev(() => document.getElementById('apFeedbackTeacher').close()); await T.passar(16 * MIN, 30000); await T.fimTreino('p1|d1_0');
    conferir('treino terminou: a busca vencida acontece', await T.ler(35000) === RODADA);
    // Descanso válido sem a marca de treino ativo (ficha antiga com séries marcadas): só o descanso segura a busca.
    await T.ev(() => { state.workoutDrafts[workoutDraftKey('p1', 'd1_0')] = {startedAt: Date.now(), sessionId: 'x', values: {x100: {done: true}}}; });
    await T.passar(12 * MIN, 30000); await T.ev(() => { state.workoutRest = {studentId: 's1', planId: 'p1', dayId: 'd1_0', exerciseId: 'x100', duration: 1200, endAt: Date.now() + 3 * 60000}; }); await T.passar(1000, 1000);
    const antes = T.N.c.pedidos; await T.ev(() => { state.workoutRest = {studentId: 's1', planId: 'p1', dayId: 'd1_0', exerciseId: 'x100', duration: 1200, endAt: Date.now() + 20 * 60000}; }); await T.passar(18 * MIN, 30000);
    conferir('descanso ativo: nenhuma busca', T.N.c.pedidos === antes && await T.ev(() => state.workoutRest?.endAt > Date.now()), (T.N.c.pedidos - antes) + ' ' + await T.ev(() => JSON.stringify(state.workoutRest))); await T.ev(() => { state.workoutRest = null; delete state.workoutDrafts[workoutDraftKey('p1', 'd1_0')]; }); conferir('descanso acabou: volta a buscar', await T.ler(35000) === RODADA);
    await T.treino('p2|d2_0', 7 * 60 * MIN); conferir('treino esquecido aberto há 7 h não para os feedbacks', await T.ler(16 * MIN, 30000) === RODADA); await T.fimTreino('p2|d2_0');
    // Treino começa com a busca em andamento: para no meio e recomeça depois.
    await T.passar(12 * MIN, 30000); T.N.estado.atraso = 400; const c = T.N.c.pedidos; let meio = 0;
    // Para no instante em que a busca começa: outro salto de 30 s venceria o prazo de rede dela.
    for (let i = 0, p = 0; i < 12 && !p; i++) { await T.pg.clock.fastForward(30000); for (let k = 0; k < 5 && !p; k++) p = await T.ev(() => window.__pend); }
    await T.treino('p1|d1_0'); await T.quieto(); meio = T.N.c.pedidos - c; T.N.estado.atraso = 0;
    conferir('treino começa durante a busca: ela para no meio', meio > 0 && meio < RODADA, meio); conferir('… não continua durante o treino', await T.ler(5 * MIN) === 0);
    await T.fimTreino('p1|d1_0'); conferir('… e é refeita inteira depois', await T.ler(35000) === RODADA);
    conferir('treino sem erro de JavaScript', !T.erros.length, T.erros.join(' | ')); await T.ctx.close();
  },
  async pedido(S) {
    const T = await novo(S); await T.passar(15000);
    await T.treino('p1|d1_0'); await treinar(T); const l0 = T.N.c.pedidos, n = await finalizar(T); await T.passar(1000, 500); const [id] = T.N.c.criados;
    conferir('treino finalizado (com outro ainda ativo): pedido sai em menos de 1 s', n === 1 && T.N.c.criados.length === 1 && /^fb_/.test(id), JSON.stringify(T.N.c.criados));
    conferir('… sem buscar feedbacks junto', T.N.c.pedidos === l0); conferir('… e fica marcado como enviado', (await T.gravados()).find(x => x.id === id)?.status === 'sent');
    await T.fimTreino('p1|d1_0');
    // Falhas: tenta de novo, com espera crescente, sem duplicar.
    T.N.estado.falharCriar = 3; await treinar(T); await finalizar(T); await T.passar(1000, 500);
    conferir('envio falhou: fica pendente', T.N.c.criados.length === 1 && (await T.itens()).some(x => x.status === 'error') && T.N.estado.falharCriar === 2, T.N.estado.falharCriar);
    await T.passar(35000); conferir('tenta de novo em até 30 s', T.N.estado.falharCriar === 1, T.N.estado.falharCriar); await T.passar(65000); conferir('… depois em 1 min', T.N.estado.falharCriar === 0, T.N.estado.falharCriar);
    await T.passar(150000); conferir('… e entrega quando o serviço volta, uma vez só', T.N.c.criados.length === 2 && new Set(T.N.c.criados).size === 2 && !(await T.itens()).some(x => x.status === 'error'), JSON.stringify(T.N.c.criados));
    // Sem internet, com treino ativo.
    await T.ctx.setOffline(true); await treinar(T); await finalizar(T); await T.passar(40000); conferir('sem internet: o pedido fica guardado no aparelho', T.N.c.criados.length === 2 && (await T.gravados()).filter(x => x.status === 'queued').length === 1);
    await T.treino('p1|d1_0'); await T.ctx.setOffline(false); await T.pg.waitForTimeout(100); await T.passar(1500, 500); conferir('internet voltou, mesmo com treino ativo: sai logo', T.N.c.criados.length === 3, T.N.c.criados.length); await T.fimTreino('p1|d1_0');
    // Finaliza enquanto uma busca está em andamento.
    T.N.estado.atraso = 120; await T.ev(() => { void APFeedbackTeacher.refresh(); }); await treinar(T); await finalizar(T); await T.pg.clock.runFor(1000); await T.quieto(); T.N.estado.atraso = 0; await T.passar(1000, 500);
    conferir('finalizar durante uma busca: o pedido sai assim que ela termina', T.N.c.criados.length === 4, T.N.c.criados.length);
    // "Tentar envio" do painel.
    T.N.estado.falharCriar = 1; await treinar(T); await finalizar(T); await T.passar(1000, 500); const e = (await T.itens()).find(x => x.status === 'error'); await T.ev(id => APFeedbackTeacher.retry(id), e?.id); await T.passar(1000, 500);
    conferir('Tentar envio envia na hora', !!e && T.N.c.criados.length === 5, T.N.c.criados.length);
    conferir('nenhum pedido em dobro', new Set(T.N.c.criados).size === 5 && new Set((await T.itens()).map(x => x.id)).size === (await T.itens()).length);
    conferir('pedido sem erro de JavaScript', !T.erros.length, T.erros.join(' | ')); await T.ctx.close();
  },
  async dados(S) {
    // O mesmo roteiro antes e depois: mesmos feedbacks, resto da agenda igual, mesmos alarmes.
    const rodar = async pagina => { const T = await novo(S, pagina); await T.passar(40000); await treinar(T); await finalizar(T); await T.passar(35000); await T.ev(() => APFeedbackTeacher.refresh()); await T.quieto();
      const r = await T.ev(() => { const {workoutFeedbackRequests: f, ...resto} = JSON.parse(localStorage.getItem(DB_KEY)); return {f, exec: resto.workoutExecutions.length, desc: JSON.stringify(resto.workoutRest || null), rasc: Object.keys(resto.workoutDrafts).length, alunos: JSON.stringify(resto.students), fichas: JSON.stringify(resto.workoutPlans), alarmes: window.__alarmes}; }); r.f = r.f.map(x => ({...x, id: x.id.startsWith('fb_antigo') || x.source === 'online' ? x.id : 'novo'})).sort((a, b) => a.id < b.id ? -1 : 1).map(x => x.id === 'novo' ? {id: 'novo', status: x.status, aluno: x.studentId} : x); await T.ctx.close(); return JSON.stringify(r); };
    const [x, y] = await Promise.all([rodar('/antes.html'), rodar('/depois.html')]);
    conferir('mesmo roteiro antes e depois: feedbacks, treinos, fichas, alunos, descanso e alarmes iguais', x === y, x.slice(0, 200) + ' ≠ ' + y.slice(0, 200)); conferir('… com 33 feedbacks (12 presenciais, 20 online, 1 novo)', JSON.parse(y).f.length === 33, JSON.parse(y).f.length);
    const T = await novo(S); await T.passar(15000); await treinar(T); await finalizar(T); await T.passar(1000, 500); const id = T.N.c.criados[0]; T.N.responder('conta0', id, 'Gostei muito');
    await T.passar(16 * MIN, 30000); let v = (await T.itens()).filter(z => z.id === id); conferir('resposta do aluno chega sozinha, uma vez, como nova', v.length === 1 && v[0].response?.comment === 'Gostei muito' && !v[0].seenAt, JSON.stringify(v));
    await T.passar(32 * MIN, 30000); conferir('buscas repetidas não duplicam nem somem com nada', (await T.itens()).length === 33 && new Set((await T.itens()).map(z => z.id)).size === 33, (await T.itens()).length);
    const online = (await T.itens()).find(z => z.source === 'online').id; await T.ev(() => { showScreen('students'); APFeedbackTeacher.open(); }); await T.passar(1000, 500);
    for (const q of [id, online]) { await T.ev(q => { document.querySelector('#apFeedbackTeacherList [data-feedback-id="' + q + '"] [data-feedback-action=delete]').click(); document.getElementById('apFeedbackDeleteConfirm').click(); }, q); }
    conferir('apagar tira da lista', (await T.itens()).length === 31); await T.ev(() => document.getElementById('apFeedbackTeacherRefresh').click()); await T.quieto(); await T.ev(() => document.getElementById('apFeedbackTeacher').close()); await T.passar(32 * MIN, 30000);
    conferir('apagado não volta depois de Atualizar e de buscas automáticas', (await T.itens()).length === 31 && !(await T.itens()).some(z => [id, online].includes(z.id)));
    // Apagar com a busca em andamento.
    T.N.estado.atraso = 80; const outro = (await T.itens()).find(z => z.source === 'online').id; await T.ev(() => { APFeedbackTeacher.open(); void APFeedbackTeacher.refresh(); });
    await T.ev(q => { document.querySelector('#apFeedbackTeacherList [data-feedback-id="' + q + '"] [data-feedback-action=delete]').click(); document.getElementById('apFeedbackDeleteConfirm').click(); }, outro); await T.quieto(); T.N.estado.atraso = 0;
    conferir('apagado durante uma busca não volta', (await T.itens()).length === 30 && !(await T.gravados()).some(z => z.id === outro));
    T.N.estado.falharLer = true; await T.ev(() => document.getElementById('apFeedbackTeacherRefresh').click()); await T.quieto(); conferir('serviço fora do ar: nada some', (await T.itens()).length === 30 && /não puderam ser atualizados/.test(await T.ev(() => document.getElementById('apFeedbackTeacherStatus').textContent)));
    T.N.estado.falharLer = false; await T.ev(() => { document.getElementById('apFeedbackTeacher').close(); window.dispatchEvent(new Event('online')); }); conferir('busca que falhou é refeita quando a internet volta', await T.ler(2000, 1000) === RODADA);
    conferir('dados sem erro de JavaScript', !T.erros.length, T.erros.join(' | ')); await T.ctx.close();
    const banco = await novo(S); await banco.passar(15000); await banco.ev(() => { window.__grav = 0; const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === DB_KEY) window.__grav++; return f.apply(this, arguments); }; }); await banco.passar(20 * MIN, 30000); await banco.ev(() => APFeedbackTeacher.refresh()); await banco.quieto();
    conferir('sem novidade, a agenda não é regravada', await banco.ev(() => window.__grav) === 0); await banco.ctx.close();
  },
  async controle(S) {
    const T = await novo(S, '/antes.html'); await T.passar(40000); await T.ocultar(true); await T.ocultar(false); const volta = await T.ler(2000, 500); await T.treino('p1|d1_0'); const treino = await T.ler(2 * MIN);
    conferir('controle: o app de antes busca logo ao desbloquear (' + volta + ' pedidos) e durante o treino (' + treino + ' em 2 min)', volta === RODADA && treino === 4 * RODADA); await T.ctx.close();
  }
};
(async () => {
  const S = await B.servir();
  try { await Promise.all(Object.entries(partes).map(async ([nome, f]) => { try { await f(S); } catch (e) { conferir(nome + ' terminou', false, e.stack); } })); } finally { await S.fechar(); }
  console.log(linhas.join('\n') + '\n' + (falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO (' + linhas.length + ')'));
  process.exit(falhas ? 1 : 0);
})();

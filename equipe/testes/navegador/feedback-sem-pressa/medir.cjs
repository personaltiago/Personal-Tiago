'use strict';
// Mede o peso da busca de feedbacks ANTES e DEPOIS da correção, na bancada (Firestore simulado, 10 alunos com conta).
// A) uma hora de uso com relógio controlado: pedidos, documentos lidos e dados baixados. B) tempo de processador por rodada e na volta ao
// app, em tempo real, com a CPU 4× mais lenta. Uso (da raiz): node equipe/testes/navegador/feedback-sem-pressa/medir.cjs [trafego | processador [treinos por aluno]]
const B = require('./bancada.cjs');
const mediana = v => [...v].sort((a, b) => a - b)[v.length >> 1];
const AGORA = Date.now();
// O "antes" repete a mesma rodada a cada 30 s: 10 min medidos × 6. O "depois" é a hora inteira.
async function hora(S, pagina, treinos, treinando, d) {
  const vezes = pagina === '/antes.html' ? 6 : 1;
  const N = B.nuvem({treinos, agora: AGORA});
  const T = await B.abrir(S, pagina, N, d, {relogio: true, agora: AGORA});
  await T.saltar(60000); if (treinando) await T.ev(() => { state.workoutDrafts['p0|d0_0'] = {active: true, startedAt: Date.now(), sessionId: 'x', values: {}}; });
  N.zerar(); await T.saltar(36e5 / vezes); await T.ctx.close(); return {pedidos: N.c.pedidos * vezes, documentos: N.c.documentos * vezes, bytes: N.c.bytes * vezes};
}
// As duas páginas ficam abertas e se alternam, para o ruído da máquina cair igual nas duas.
async function processador(S, treinos) {
  const dados = await B.jaRecebida(S, {treinos, agora: AGORA}, B.agenda({execucoes: 900, agora: AGORA}));
  const lado = async pagina => {
    const N = B.nuvem({treinos, agora: AGORA}), T = await B.abrir(S, pagina, N, dados, {agora: AGORA}), cdp = await T.ctx.newCDPSession(T.pg);
    await cdp.send('Performance.enable'); await T.pg.waitForTimeout(2500); await T.ev(() => APFeedbackTeacher.refresh()); await T.pg.waitForTimeout(3000); // primeira carga, fora da conta
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    await T.ev(() => { window.__longas = []; new PerformanceObserver(l => { for (const x of l.getEntries()) window.__longas.push(x.duration); }).observe({type: 'longtask'}); });
    const ler = async () => (await cdp.send('Performance.getMetrics')).metrics.find(x => x.name === 'TaskDuration').value * 1000;
    const janela = async (ms, f) => { await T.ev(() => { window.__longas.length = 0; }); const d0 = N.c.documentos, a = await ler(); if (f) await f(); await T.pg.waitForTimeout(ms); const cpu = await ler() - a; return {cpu, longas: await T.ev(() => window.__longas.reduce((a, b) => a + b, 0)), docs: N.c.documentos - d0}; };
    return {T, janela, v: {parado: [], rodada: [], volta: []}};
  };
  const lados = [await lado('/antes.html'), await lado('/depois.html')], banco = await lados[0].T.ev(() => localStorage.getItem(DB_KEY).length);
  for (let i = 0; i < 6; i++) for (const {T, janela, v} of i % 2 ? [...lados].reverse() : lados) {
    if (i < 4) { v.parado.push(await janela(1200)); v.rodada.push(await janela(1200, () => T.ev(() => { void APFeedbackTeacher.refresh(); }))); }
    await T.ocultar(true); await T.pg.waitForTimeout(200); v.volta.push(await janela(2500, () => T.ocultar(false)));
  }
  const m = (l, k, c) => Math.round(mediana(l.v[k].map(x => x[c]))), [a, d] = lados;
  console.log(`  ${treinos} treinos por aluno, banco ${Math.round(banco / 1024)} KB: uma busca completa ${m(a, 'rodada', 'cpu') - m(a, 'parado', 'cpu')} → ${m(d, 'rodada', 'cpu') - m(d, 'parado', 'cpu')} ms (tarefas longas ${m(a, 'rodada', 'longas')} → ${m(d, 'rodada', 'longas')} ms)`);
  console.log(`     2,5 s depois de voltar ao app: processador ${m(a, 'volta', 'cpu')} → ${m(d, 'volta', 'cpu')} ms · tarefas longas ${m(a, 'volta', 'longas')} → ${m(d, 'volta', 'longas')} ms · leituras ${m(a, 'volta', 'docs')} → ${m(d, 'volta', 'docs')}`);
  console.log(`     cada volta: ${a.v.volta.map(x => Math.round(x.cpu)).join(' ')} → ${d.v.volta.map(x => Math.round(x.cpu)).join(' ')}`);
  for (const l of lados) await l.T.ctx.close();
}
const parte = process.argv[2] || 'tudo';
(async () => {
  const S = await B.servir();
  try {
    if (parte !== 'processador') {
    const casos = []; for (const treinos of [20, 60, 120]) for (const treinando of [false, true]) if (treinos === 60 || !treinando) casos.push([treinos, treinando]);
    const linhas = await Promise.all([20, 60, 120].map(async t => { const d = await B.jaRecebida(S, {treinos: t, agora: AGORA}, B.agenda({agora: AGORA})), r = [];
      for (const [x, tr] of casos) if (x === t) r.push([t, tr, await hora(S, '/antes.html', t, tr, d), await hora(S, '/depois.html', t, tr, d)]); return r; })).then(x => x.flat());
    console.log('A) Uma hora com o app na frente, painel fechado (10 alunos, 20 feedbacks cada)');
    for (const [t, tr, a, d] of linhas) console.log(`  ${t} treinos online por aluno${tr ? ', TREINO ATIVO' : ''}: pedidos ${a.pedidos} → ${d.pedidos} · leituras ${a.documentos} → ${d.documentos} · baixado ${(a.bytes / 1048576).toFixed(1)} → ${(d.bytes / 1048576).toFixed(1)} MB`);
    }
    if (parte === 'trafego') return;
    console.log('B) Processador, CPU 4× mais lenta (mediana; antes → depois)');
    for (const t of process.argv[3] ? [Number(process.argv[3])] : [20, 60, 120]) await processador(S, t);
  } finally { await S.fechar(); }
})().catch(e => { console.error(e); process.exit(1); });

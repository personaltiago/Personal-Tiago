'use strict';
// Motor da cópia de treino do professor (ficha completa ou um dia). Puro: não lê nem grava o estado do app.
// Vai junto: exercícios (nome, vínculo com o catálogo, grupo muscular e categoria), ordem, séries, repetições, técnicas
// (sem carga e sem observação), descansos, bi-sets, duração do cardio, nome e dia da semana do treino.
// Não vai: cargas e metas (load, inclusive das linhas da técnica), orientações da ficha e do treino, observações e notas do
// exercício, vídeos próprios, nome/objetivo/medidas da ficha, identificadores da origem, execuções, rascunhos e feedbacks
// (esses nem estão dentro da ficha). Tudo o que não está na lista do que vai é descartado (lista de inclusão, não de exclusão).
function inteiro(n, min, max) { const s = String(n ?? '').trim(); return /^\d+$/.test(s) && Number(s) >= min && Number(s) <= max ? Number(s) : null; }
// Uma linha só, sem caracteres de controle, com tamanho máximo (os mesmos limites que o app aceita no editor).
function linha(s, max) {
  const t = String(s ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, max).trim();
}
const seguro = (s, opcoes) => opcoes.includes(String(s ?? '')) ? String(s) : '';
const series = s => { const t = linha(s, 12); return /^\d{1,3}(?:\s*[-–]\s*\d{1,3})?$/.test(t) && !/^0+$/.test(t) ? t : ''; };

// Mesma validação da técnica salva pelo app (ap-workout-corrections): nome até 120, 1 a 20 linhas (100 no bi-set da dupla),
// séries 1..100 (soma até 100), repetições até 60, descanso 0..3600 s. Carga e observações saem vazias.
function tecnica(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const nome = linha(raw.name, 120), compartilhada = raw.sharedBiSet === true;
  if (!nome || !Array.isArray(raw.rows) || !raw.rows.length || raw.rows.length > (compartilhada ? 100 : 20)) return null;
  const rows = raw.rows.map(r => {
    const sets = inteiro(r?.sets, 1, 100), reps = linha(r?.reps, 60), restSeconds = inteiro(r?.restSeconds, 0, 3600);
    return sets && reps && restSeconds !== null ? {sets, reps, load: '', restSeconds} : null;
  });
  if (rows.includes(null) || rows.reduce((n, r) => n + r.sets, 0) > 100) return null;
  const presetId = typeof raw.presetId === 'string' && raw.presetId.length <= 100 ? raw.presetId : '';
  return {version: 1, presetId, name: nome, rows, observations: '', ...(compartilhada ? {sharedBiSet: true} : {})};
}

function contexto(c) {
  if (!c || typeof c.novoId !== 'function' || !/^\d{4}-\d{2}-\d{2}$/.test(c.hoje ?? '') || typeof c.agora !== 'string' || !Number.isFinite(Date.parse(c.agora)))
    throw Error('Não foi possível preparar a cópia.');
  const catalogo = new Set((c.catalogo || []).map(t => t && t.id).filter(x => typeof x === 'string' && x));
  return {novoId: c.novoId, hoje: c.hoje, agora: c.agora, catalogo, categorias: c.categorias || [], musculos: c.musculos || []};
}

// Um dia copiado, com identificadores novos. "indice" só serve para o nome de reserva ("Treino B") quando o dia não tem nome.
function copiarDiaInterno(d, indice, ctx, criarId, conta) {
  if (!d || typeof d.id !== 'string' || !Array.isArray(d.exercises)) throw Error('Treino de origem inválido.');
  const mapa = new Map();
  const exercises = d.exercises.map((e, i) => {
    if (!e || typeof e.id !== 'string' || !e.id || mapa.has(e.id)) throw Error('Exercício de origem inválido.');
    const id = criarId(); mapa.set(e.id, id);
    const catalogId = typeof e.catalogId === 'string' && ctx.catalogo.has(e.catalogId) ? e.catalogId : '';
    const tec = tecnica(e.technique);
    if (e.technique && !tec) conta.tecnicasRevisar++;
    if (!catalogId) conta.foraDoCatalogo++;
    const durationSeconds = inteiro(e.durationSeconds, 1, 86400);
    return {id, catalogId, name: linha(e.name, 160) || 'Exercício ' + (i + 1),
      muscle: seguro(e.muscle, ctx.musculos), category: seguro(e.category, ctx.categorias),
      sets: series(e.sets), reps: linha(e.reps, 60), rest: linha(e.rest, 40), load: '',
      video: '', notes: '', observations: '', ...(durationSeconds ? {durationSeconds} : {}), ...(tec ? {technique: tec} : {})};
  });
  const usados = new Set();
  const bisets = (Array.isArray(d.bisets) ? d.bisets : []).flatMap(g => {
    const es = g?.exerciseIds;
    if (!Array.isArray(es) || es.length !== 2 || es[0] === es[1] || es.some(k => !mapa.has(k) || usados.has(k))) return [];
    const rounds = inteiro(g.rounds, 1, 100), restSeconds = inteiro(g.restSeconds, 0, 3600);
    if (rounds === null || restSeconds === null) return [];
    es.forEach(k => usados.add(k));
    return [{id: criarId(), exerciseIds: es.map(k => mapa.get(k)), rounds, restSeconds}];
  });
  const duration = inteiro(d.duration, 1, 480), weekday = inteiro(d.weekday, 0, 6);
  return {id: criarId(), name: linha(d.name, 160) || 'Treino ' + (indice < 26 ? String.fromCharCode(65 + indice) : String(indice + 1)),
    notes: '', weekday, exercises, bisets, ...(duration ? {duration} : {})};
}

function validarOrigem(source, destino) {
  if (!source?.id || typeof source.studentId !== 'string' || !source.studentId || typeof destino !== 'string' || !destino ||
      destino === source.studentId || source.archived === true || !Array.isArray(source.days) || !source.days.length)
    throw Error('Origem ou destino inválido.');
}
function gerador(ctx, source) {
  const ids = new Set([source.id, ...source.days.flatMap(d => [d?.id, ...(d?.exercises || []).map(e => e?.id), ...(d?.bisets || []).map(g => g?.id)])]);
  return () => {
    const n = ctx.novoId();
    if (typeof n !== 'string' || !n || ids.has(n)) throw Error('Não foi possível gerar um identificador para a cópia.');
    ids.add(n); return n;
  };
}
function fichaNova(source, destino, days, ctx, criarId) {
  const plan = {id: criarId(), studentId: destino, name: 'Treino copiado', goal: '', notes: '', organization: source.organization === 'week' ? 'week' : 'sequence',
    archived: false, visibility: 'hidden', startDate: ctx.hoje, endDate: '', autoArchive: false, createdAt: ctx.agora, updatedAt: ctx.agora, days};
  const duration = inteiro(source.duration, 1, 480); if (duration) plan.duration = duration;
  return plan;
}

// Ficha completa → ficha nova, oculta, do destino.
function copiarFicha(source, destino, opcoes) {
  validarOrigem(source, destino);
  const ctx = contexto(opcoes), criarId = gerador(ctx, source), conta = {foraDoCatalogo: 0, tecnicasRevisar: 0};
  const days = source.days.map((d, i) => copiarDiaInterno(d, i, ctx, criarId, conta));
  if (!days.some(d => d.exercises.length)) throw Error('Esta ficha não tem exercícios para copiar.');
  return {plan: fichaNova(source, destino, days, ctx, criarId), ...conta};
}

// Um dia da ficha. destino.planoId vazio → ficha nova oculta com só esse treino; senão → o treino entra no FIM da ficha indicada
// (que precisa ser do destino e não arquivada). Nada da ficha existente é alterado além de ganhar o treino novo.
function copiarDia(source, diaId, destino, opcoes, fichaDestino = null) {
  validarOrigem(source, destino);
  const indice = source.days.findIndex(d => d?.id === diaId);
  if (indice < 0) throw Error('O treino escolhido não está mais nesta ficha.');
  if (!source.days[indice].exercises?.length) throw Error('Este treino não tem exercícios para copiar.');
  const ctx = contexto(opcoes), criarId = gerador(ctx, source), conta = {foraDoCatalogo: 0, tecnicasRevisar: 0};
  // Identificadores únicos em todo o estado: quem chama passa novoId que já evita os de todas as fichas (inclusive a de destino).
  if (fichaDestino && (fichaDestino.studentId !== destino || fichaDestino.archived === true || !Array.isArray(fichaDestino.days)))
    throw Error('A ficha de destino não está disponível.');
  const day = copiarDiaInterno(source.days[indice], fichaDestino ? fichaDestino.days.length : 0, ctx, criarId, conta);
  if (fichaDestino) return {plan: {...fichaDestino, days: [...fichaDestino.days, day], updatedAt: ctx.agora}, day, novaFicha: false, ...conta};
  return {plan: fichaNova(source, destino, [day], ctx, criarId), day, novaFicha: true, ...conta};
}

module.exports = {copiarFicha, copiarDia, linha};

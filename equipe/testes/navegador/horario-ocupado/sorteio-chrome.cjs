'use strict';
// Agendas sorteadas: em cada caso, alunos vencidos pagam e o resultado é conferido por força bruta, dia a dia, sem usar as contas da
// correção. Só o desenho das telas é desligado (as cenas de tela estão em horario-ocupado-chrome.cjs); o resto é o app.
// Uso: node equipe/testes/navegador/horario-ocupado/sorteio-chrome.cjs [--casos 120] [--semente 1]
const {sem, com, estado, aluno, iniciar} = require('./apoio.cjs');
const args = process.argv.slice(2), num = (n, p) => args.includes(n) ? Number(args[args.indexOf(n) + 1]) : p, CASOS = num('--casos', 120), SEMENTE = num('--semente', 1);
// Horas diferentes do relógio: manhã comum, fim do domingo, virada do ano, fim de fevereiro e fim da tarde. A página para 1 minuto depois:
// três delas caem na hora exata em que uma aula pode começar.
const RELOGIOS = ['2026-12-22T09:59:00-04:00', '2026-12-27T23:40:00-04:00', '2026-12-31T19:44:00-04:00', '2027-02-26T07:14:00-04:00', '2026-12-23T17:50:00-04:00', '2027-01-01T00:20:00-04:00'];

function provar([casos, semente, original]) {
  let s = semente * 7919 + 17; const sorte = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const n = (a, b) => a + Math.floor(sorte() * (b - a + 1)), um = l => l[n(0, l.length - 1)], chance = p => sorte() < p, falhas = [], contas = {casos: 0, comChoque: 0, itens: 0, mantidos: 0, mudados: 0, choquesDaTela: 0, candidatas: 0, candidatasTratadas: 0};
  const choqueOriginal = (0, eval)('(' + original + ')'), copia = v => JSON.parse(JSON.stringify(v));
  renderAll = () => {}; window.renderAll = renderAll; window.confirm = () => true; toast = () => {};
  const HOJE = iso(new Date()), AGORA = new Date().getHours() * 60 + new Date().getMinutes(), dia = k => { const d = parseDate(HOJE); d.setDate(d.getDate() + k); return iso(d); };
  const min = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), futuro = (data, l) => data > HOJE || data === HOJE && min(l.time) > AGORA, bate = (a, b) => min(a.time) < min(b.time) + Number(b.duration) && min(b.time) < min(a.time) + Number(a.duration);
  const naSerie = (l, data) => l.repeat === 'none' ? l.date === data : data >= l.date && l.repeatDays.includes(parseDate(data).getDay());
  // Agenda visível, dia a dia, pela função do app que todas as telas usam.
  const visivel = (de, ate) => { const m = new Map(); for (const o of occurrences(parseDate(dia(de)), ate - de + 1)) { if (o.status === 'cancelada') continue; if (!m.has(o.date)) m.set(o.date, []); m.get(o.date).push(o); } return m; };
  const falhou = (caso, que, dados) => { if (falhas.length < 12) falhas.push({caso, que, dados}); };
  for (let caso = 1; caso <= casos; caso++) {
    contas.casos++;
    // ---- agenda sorteada: quem está em dia só entra em horário que o app aceita; os vencidos já tinham as aulas deles.
    const voltam = n(1, 2), ids = ['v1', 'v2'].slice(0, voltam), outros = Array.from({length: n(2, 6)}, (_, i) => 'o' + i);
    const nova = (id, sid) => { const semanal = chance(.75), dias = [...new Set(Array.from({length: n(1, 3)}, () => n(0, 6)))].sort(), m = n(24, 80) * 15;
      return {id, studentId: sid, date: dia(semanal ? n(-70, 20) : n(-6, 40)), time: minutesToTime(m), duration: um([30, 45, 60, 60, 60, 90]), type: 'Presencial', location: '', lead: 15, repeat: semanal ? 'weekly' : 'none', repeatDays: semanal ? dias : [], notes: ''}; };
    for (const k of Object.keys(state)) delete state[k];
    Object.assign(state, normalizeState({students: [...ids, ...outros].map(i => ({id: i, name: 'Aluno ' + i, studentType: 'presencial', financeEnabled: ids.includes(i), startDate: '2026-01-01', dueDate: ids.includes(i) ? dia(-n(1, 25)) : '', monthlyValue: '200'})), lessons: [], occurrenceStatus: {}, payments: [], history: [], workoutPlans: []}));
    const deles = []; for (const i of ids) for (let k = n(1, 3); k--;) { const l = nova('a-' + i + '-' + k, i); if (!deles.some(x => bate(x, l) && Array.from({length: 130}, (_, q) => dia(q - 70)).some(d => naSerie(x, d) && naSerie(l, d)))) deles.push(l); }
    state.lessons = [...deles];
    for (const o of outros) for (let k = n(1, 4); k--;) { const alvo = chance(.6) && deles.length ? um(deles) : null, l = nova('a-' + o + '-' + k, o); if (alvo) { l.time = minutesToTime(Math.max(0, min(alvo.time) + um([-45, -30, -15, 0, 0, 0, 15, 30, 45, 60]))); if (alvo.repeat !== 'none' && l.repeat !== 'none') l.repeatDays = [...new Set([um(alvo.repeatDays), ...l.repeatDays])].sort(); if (alvo.repeat === 'none' && l.repeat === 'none') l.date = alvo.date; }
      if (!candidateConflict(l)) state.lessons.push(l); }
    for (const l of state.lessons) for (let k = n(0, 3); k--;) { const d = dia(n(-14, 30)); if (naSerie(l, d)) state.occurrenceStatus[l.id + '|' + d] = um(d < HOJE ? ['realizada', 'cancelada', 'confirmada'] : ['cancelada', 'confirmada']); }
    for (const l of state.lessons) if (l.repeat !== 'none' && chance(.2)) for (let k = 0, fim = n(14, 60); k <= fim; k++) if (naSerie(l, dia(k))) state.occurrenceStatus[l.id + '|' + dia(k)] = 'cancelada'; // férias
    localStorage.removeItem('agendaHorarioVolta_v1'); localStorage.setItem(DB_KEY, JSON.stringify(state)); __zerar(); APHorarioVolta.conferir();
    const aulas0 = copia(state.lessons), situacoes0 = copia(state.occurrenceStatus), outros0 = visivel(-20, 120), titulo = 'caso ' + caso;
    if (state.lessonReturns) falhou(titulo, 'reteve algo antes de alguém voltar', state.lessonReturns);
    // ---- pagam, um depois do outro
    ids.forEach((i, k) => { const st = studentById(i), due = dia(n(5, 40)), at = new Date(Date.now() - 60000 * (voltam - k)).toISOString(); commitFinanceChange(st, {lastPaidAt: at, dueDate: due, paymentOverdue: false}, 'Pagamento recebido · ' + st.name, {id: 'p' + i, studentId: i, studentName: st.name, dueDate: st.dueDate, paidAt: at, amount: '200'}); });
    if (state.payments.length !== voltam) falhou(titulo, 'pagamentos', state.payments); if (JSON.stringify(state.lessons) !== JSON.stringify(aulas0) || JSON.stringify(state.occurrenceStatus) !== JSON.stringify(situacoes0)) falhou(titulo, 'mexeu em aulas ou situações');
    const conferirAgenda = (quando, aceitos = new Set()) => {
      const v = visivel(0, 120); let ruins = 0; const achados = new Map();
      for (const [data, lista] of v) for (let a = 0; a < lista.length; a++) for (let b = a + 1; b < lista.length; b++) { const x = lista[a].lesson, y = lista[b].lesson; if (x.studentId === y.studentId || !bate(x, y)) continue;
        const dela = [x, y].filter(l => ids.includes(l.studentId)); if (!dela.some(l => futuro(data, l)) || aceitos.has([x.id, y.id].sort().join('~') + '~' + data) || aceitos.has([x.id, y.id].sort().join('~') + '~' + parseDate(data).getDay())) continue; if (!ruins++) achados.set(data, [x.id, x.time, y.id, y.time]); }
      if (ruins) falhou(titulo, quando + ': ainda há aulas sobrepostas', [...achados]);
      // o que os outros alunos tinham continua igual
      for (const [data, lista] of outros0) { const antes = lista.filter(o => !ids.includes(o.lesson.studentId)).map(o => o.lesson.id + o.lesson.time + o.status).sort().join(), depois = (visivelTudo.get(data) || []).filter(o => !ids.includes(o.lesson.studentId)).map(o => o.lesson.id + o.lesson.time + o.status).sort().join(); if (antes !== depois) { falhou(titulo, quando + ': mudou a agenda de outro aluno em ' + data, [antes, depois]); break; } }
      return v;
    };
    let visivelTudo = visivel(-20, 120); conferirAgenda('depois de pagar');
    // ---- força bruta: em cada dia da semana (ou data) de cada aula deles, com quem ela bateria se voltasse. Quem pagou primeiro tem a vez.
    const ordem = [...ids].reverse(), esperado = new Map(), fora = new Set(), some = (l, data) => !naSerie(l, data) || ['cancelada', 'realizada'].includes(state.occurrenceStatus[l.id + '|' + data]);
    const comQuem = (l, data) => aulas0.filter(o => o.studentId !== l.studentId && naSerie(o, data) && state.occurrenceStatus[o.id + '|' + data] !== 'cancelada' && !fora.has(o.id + '|' + data) && bate(l, o)).map(o => o.id);
    const DIAS = 7 * 60; for (const i of ordem) for (const l of aulas0.filter(x => x.studentId === i)) {
      const series = new Map(), datas = new Map(); for (let k = 0; k <= DIAS; k++) { const data = dia(k); if (some(l, data) || !futuro(data, l)) continue; for (const o of comQuem(l, data)) { const outra = aulas0.find(x => x.id === o);
        if (l.repeat !== 'none' && outra.repeat !== 'none') { const w = String(parseDate(data).getDay()); if (!series.has(w)) series.set(w, {de: data, com: new Set()}); series.get(w).com.add(o); } else { if (!datas.has(data)) datas.set(data, new Set()); datas.get(data).add(o); } } }
      const fim = new Map(series); for (const [data, com] of datas) { const w = String(parseDate(data).getDay()), x = series.get(w); if (x && x.de <= data) for (const o of com) x.com.add(o); else fim.set(data, {de: data, com}); }
      for (const [d, x] of fim) { esperado.set(l.id + '|' + d, {de: x.de, com: [...x.com].sort()}); for (let k = 0; k <= DIAS; k++) { const data = dia(k); if (data >= x.de && naSerie(l, data) && (d.length === 1 ? String(parseDate(data).getDay()) === d : data === d)) fora.add(l.id + '|' + data); } } }
    const obtido = new Map(ids.flatMap(i => APHorarioVolta.pendencias(i)).map(p => [p.aula + '|' + p.dia, {de: p.de, com: p.com}])), nomes = x => ({de: x.de, com: [...new Set(x.com.map(o => 'Aluno ' + aulas0.find(l => l.id === o).studentId))].sort()});
    const ordenar = (m, f) => JSON.stringify([...m].map(([k, x]) => [k, f(x)]).sort((a, b) => a[0] < b[0] ? -1 : 1)); if (ordenar(esperado, nomes) !== ordenar(obtido, x => ({de: x.de, com: [...x.com].sort()}))) falhou(titulo, 'lista de choques', {esperado: ordenar(esperado, nomes), obtido: ordenar(obtido, x => x)});
    if (esperado.size) contas.comChoque++; contas.itens += esperado.size;
    // ---- o que some da agenda é só o que tem choque; o celular recebe o mesmo que a tela
    for (let k = 0; k <= 120; k++) { const data = dia(k), lista = (visivelTudo.get(data) || []).map(o => o.lesson.id); for (const l of deles) if (naSerie(l, data) && !['cancelada'].includes(state.occurrenceStatus[l.id + '|' + data])) { const vis = lista.includes(l.id), deve = !fora.has(l.id + '|' + data) || state.occurrenceStatus[l.id + '|' + data] === 'realizada'; if (vis !== deve) { falhou(titulo, 'visível ≠ esperado em ' + data, [l.id, vis, deve]); k = 999; break; } } }
    const android = quando => { syncNativeAlarms(); const p = __android.at(-1), v = visivel(0, 62); if (new Set(p.lessons.map(l => l.id)).size !== p.lessons.length || p.lessons.some(l => !l.id || l.repeat === 'weekly' && !l.repeatDays.length)) falhou(titulo, quando + ': o Android recusaria a agenda', p.lessons);
      for (let k = 0; k <= 62; k++) { const data = dia(k), toca = p.lessons.filter(l => naSerie(l, data) && futuro(data, l) && !['cancelada', 'realizada'].includes(p.occurrenceStatus[l.id + '|' + data])).map(l => l.id).sort().join(), vence = l => { const st = studentById(l.studentId); return st?.financeEnabled && data > st.dueDate; }, tela = (v.get(data) || []).filter(o => o.status !== 'realizada' && futuro(data, o.lesson) && !vence(o.lesson)).map(o => o.lesson.id).sort().join(); if (toca !== tela) { falhou(titulo, quando + ': celular ≠ tela em ' + data, [toca, tela]); break; } } }; android('depois de pagar');
    // ---- repetir a conferência não muda nada
    const antes = JSON.stringify(state); for (let k = 0; k < 3; k++) syncNativeAlarms(); if (JSON.stringify(state) !== antes) falhou(titulo, 'a conferência repetida mudou algo');
    if (localStorage.getItem(DB_KEY) !== antes) falhou(titulo, 'gravado ≠ memória');
    // ---- candidatas sorteadas: sem aula retida ou dividida na conta, resposta idêntica à original; com elas, a da força bruta
    const r = state.lessonReturns, tratadas = new Set(Object.keys(r?.hold || {}).map(k => k.split('|')[0]));
    for (let k = 0; k < 6; k++) { const c = nova('cand', um(outros)); if (chance(.5) && deles.length) { const a = um(deles); c.time = a.time; if (c.repeat !== 'none') c.repeatDays = [...(a.repeatDays.length ? a.repeatDays : c.repeatDays)]; }
      contas.candidatas++; const novo = candidateConflict(c), velho = choqueOriginal(c); if (!tratadas.size || velho && !tratadas.has(velho.lesson.id)) { if (JSON.stringify(novo && [novo.lesson.id, novo.date]) !== JSON.stringify(velho && [velho.lesson.id, velho.date])) falhou(titulo, 'candidateConflict mudou sem motivo', [c, novo, velho]); continue; }
      if (velho) contas.candidatasTratadas++; const semTratadas = (() => { const l = state.lessons; state.lessons = l.filter(x => !tratadas.has(x.id)); try { return !!choqueOriginal(c); } finally { state.lessons = l; } })();
      let bruto = semTratadas; for (let q = 0; !bruto && q <= DIAS; q++) { const data = dia(q); if (naSerie(c, data)) bruto = (visivel(q, q).get(data) || []).some(o => tratadas.has(o.lesson.id) && bate(o.lesson, c)); } if (c.repeat === 'none' && c.date < HOJE) continue; if (!!novo !== bruto) falhou(titulo, 'candidateConflict ≠ força bruta', [c, novo && [novo.lesson.id, novo.date], bruto]); }
    // ---- o professor resolve tudo, em ordem sorteada
    const passado0 = visivel(-20, -1), aceitos = new Set();
    // Aulas que vêm das séries dele em cada uma das 20 semanas do calendário depois da de hoje e da do começo das séries. Nenhuma mudança de dia pode
    // perder nem dobrar uma. A única que troca de semana é a aula avulsa que o professor leva para outra data, e só da semana velha para a nova.
    const daSerie = l => aulas0.some(o => o.repeat !== 'none' && (l.id === o.id || l.id.startsWith(o.id + '-')));
    const semana = (i, data) => { const de = agendaWeekStart(parseDate([HOJE, ...aulas0.filter(l => l.studentId === i && l.repeat !== 'none').map(l => l.date)].sort().at(-1))); return Math.floor(Math.round((parseDate(data) - de) / 864e5) / 7); };
    const porSemana = i => { const c = Array(21).fill(0), dele = state.lessons.filter(l => l.studentId === i && daSerie(l)); for (let k = 0; k < 230; k++) { const data = dia(k), w = semana(i, data); if (w >= 1 && w <= 20) for (const l of dele) if (isOccurrence(l, data) && statusOf(l, data) !== 'reposicao') c[w]++; } return c; };
    const semanas = Object.fromEntries(ids.map(i => [i, porSemana(i)]));
    for (let volta = 0; volta < 60; volta++) { const i = ids.find(x => APHorarioVolta.pendencias(x).length); if (!i) break; APHorarioVolta.abrir(i); const p = um(APHorarioVolta.pendencias(i)), item = document.querySelector('[data-hv-item="' + p.aula + '|' + p.dia + '"]'), a = state.lessons.find(l => l.id === p.aula);
      if (chance(.4)) { for (const o of state.lessons) if (o.studentId !== i && bate(o, a)) { aceitos.add([a.id, o.id].sort().join('~') + '~' + p.dia); if (p.dia.length === 1) for (let k = 0; k <= DIAS; k++) if (o.repeat === 'none' && String(parseDate(o.date).getDay()) === p.dia) { aceitos.add([a.id, o.id].sort().join('~') + '~' + o.date); break; } } item.querySelector('[data-hv="manter"]').click(); contas.mantidos++; }
      else { item.querySelector('[data-hv="outro"]').click(); let ok = false; for (let t = 0; t < 30 && !ok; t++) { const form = document.querySelector('.ap-hv-novo'); if (!form) { ok = true; break; } form.elements.dia.value = p.dia.length === 1 ? String(n(0, 6)) : dia(n(0, 20)); form.elements.dia.dispatchEvent(new Event('input', {bubbles: true})); const l = [...form.querySelectorAll('[data-hv="livre"]')]; if (!l.length) continue; um(l).click();
          if (!form.querySelector('.ap-hv-estado.livre')) falhou(titulo, 'ofereceu horário que não está livre', [form.elements.dia.value, form.elements.hora.value]); contas.choquesDaTela++; const q = APHorarioVolta.pendencias(i).length, para = form.elements.dia.value, trocaSemana = p.dia.length > 1 && a.repeat === 'none' && daSerie(a); form.requestSubmit(); ok = APHorarioVolta.pendencias(i).length < q;
          if (ok && trocaSemana) for (const [data, x] of [[p.dia, -1], [para, 1]]) { const w = semana(i, data); if (w >= 1 && w <= 20) semanas[i][w] += x; } } if (!ok) { falhou(titulo, 'não conseguiu mudar', p); break; } contas.mudados++; }
      closeDialog('apHorarioVolta'); }
    if (ids.some(i => APHorarioVolta.pendencias(i).length)) falhou(titulo, 'sobrou pendência'); visivelTudo = visivel(-20, 120); conferirAgenda('depois de resolver', aceitos); android('depois de resolver');
    for (const i of ids) if (porSemana(i).join() !== semanas[i].join()) falhou(titulo, 'uma semana perdeu ou dobrou aula de ' + i, [semanas[i].join(), porSemana(i).join()]);
    for (const [data, lista] of passado0) { const f = l => l.map(o => o.lesson.studentId + o.lesson.time + o.status).sort().join(); if (f(lista) !== f(visivelTudo.get(data) || [])) { falhou(titulo, 'mudou o passado em ' + data, [f(lista), f(visivelTudo.get(data) || [])]); break; } }
    if (Object.keys(state.lessonReturns?.hold || {}).some(k => !k.split('|')[3])) falhou(titulo, 'retenção aberta sem pendência', state.lessonReturns.hold); if (state.payments.length !== voltam) falhou(titulo, 'pagamentos no fim', state.payments.length);
  }
  return {falhas, contas};
}

(async () => {
  const T = await iniciar(), base = estado([aluno('x', 'X')], []), a = await T.abrir(sem, base), original = await a.evaluate(() => candidateConflict.toString()); await a.close();
  // A memória da correção é particular; o teste zera a cópia em RAM pela porta que o app usa: um backup por reunir com a conta.
  const zerar = () => { window.__zerar = () => { const k = 'agenda_backup_restored_pending_sync_v1_t'; localStorage.setItem(k, 'true'); APHorarioVolta.conferir(); localStorage.removeItem(k); }; };
  let ruim = 0; const soma = {};
  const fila = RELOGIOS.map((agora, i) => ({agora, i})); await Promise.all([0, 1, 2].map(async () => { for (let x; (x = fila.shift());) {
    const pg = await T.abrir(com, base, {agora: x.agora}); await pg.evaluate(zerar); const {falhas, contas} = await pg.evaluate(provar, [Math.ceil(CASOS / RELOGIOS.length), SEMENTE * 100 + x.i, original]); await pg.context().close();
    ruim += falhas.length; for (const [k, v] of Object.entries(contas)) soma[k] = (soma[k] || 0) + v; console.log((falhas.length ? 'FALHOU ' : 'OK     ') + x.agora + ': ' + JSON.stringify(contas)); for (const f of falhas.slice(0, 4)) console.log('   ' + JSON.stringify(f).slice(0, 1500));
  } })); const erros = [...new Set(T.erros)]; if (erros.length) { ruim++; console.log('FALHOU erros de página: ' + erros.join(' || ').slice(0, 900)); }
  console.log((ruim ? 'FALHOU ' : 'OK     ') + 'total: ' + JSON.stringify(soma)); await T.nav.close(); process.exit(ruim ? 1 : 0);
})();

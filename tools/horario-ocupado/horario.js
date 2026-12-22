// Horário ocupado na volta do aluno (autorizado pelo Tiago, 22/12/2026). Só no app do professor. A pausa por mensalidade (1.12.363)
// deixa o horário livre; se outro aluno entrava nele, o pagamento devolvia as aulas por cima, sem avisar. Agora a aula em choque fica
// fora da agenda (não ocupa horário, não toca) até o professor escolher outro horário ou manter os dois. O pagamento é gravado antes,
// pelo código de sempre, e não depende de nada daqui.
// Grava só state.lessonReturns = {hold, shared, past}: conjuntos de chaves com valor true, sem nomes, que dois aparelhos reúnem sem conflito.
//   hold    aula|dia|de||hora|duração               fora da agenda a partir de "de", sem decisão (dia: 0 a 6 na série, ou uma data)
//           aula|dia|de|até                         decidido: os dias em que a aula ficou fora não aparecem no passado como agendados
//   shared  aulaA|aulaB|dia|horaA|durA|horaB|durB   par mantido no mesmo horário; vale enquanto nenhuma das duas mudar
//   past    aula|dia|de|até                         dia da semana que saiu da série: as aulas antigas continuam na agenda passada
// A memória deste aparelho (localStorage) só guarda quem estava fora por mensalidade, para reconhecer a volta mesmo se o app fechar no meio.
(function () {
  'use strict';
  if (window.APHorarioVolta) return;
  const MEMORIA = 'agendaHorarioVolta_v1', AVISO = 'apHorarioVolta', CARTAO = 'apHorarioPendente';
  const SEMANAS = 60, DIAS_NO_ANDROID = 62, DIAS_CONFERINDO = 60;
  const hojeIso = () => iso(new Date()), somarDias = (data, n) => { const d = parseDate(data); d.setDate(d.getDate() + n); return iso(d); };
  const diaDaSemana = data => parseDate(data).getDay(), maior = (a, b) => a > b ? a : b;
  const semanal = aula => aula.repeat !== 'none', diasDe = aula => aula.repeatDays || [], serie = dia => dia.length === 1;
  function jaComecou(data, hora) { const d = new Date(), hoje = iso(d); return data < hoje || data === hoje && timeToMinutes(hora) <= d.getHours() * 60 + d.getMinutes(); }

  let fonte, indice;
  function ler() {
    const r = state.lessonReturns; if (indice && r === fonte) return indice;
    const porAula = campo => {
      const mapa = new Map();
      for (const [k, v] of Object.entries(r?.[campo] || {})) if (v === true) {
        const [aula, dia, de, ate, hora, dur] = k.split('|'); if (!mapa.has(aula)) mapa.set(aula, []);
        mapa.get(aula).push({k, aula, dia, de, ate, hora, dur});
      }
      return mapa;
    };
    const pares = new Set(Object.keys(r?.shared || {}).filter(k => r.shared[k] === true));
    fonte = r;
    return indice = {hold: porAula('hold'), past: porAula('past'), pares, emPar: new Set([...pares].flatMap(k => k.split('|').slice(0, 2)))};
  }
  const guardar = mudanca => { state.lessonReturns = {hold: {}, shared: {}, past: {}, ...state.lessonReturns, ...mudanca}; };
  const chaveAberta = (aula, dia, de) => [aula.id, dia, de, '', aula.time, aula.duration].join('|');
  const cobre = (x, data) => data >= x.de && (serie(x.dia) ? Number(x.dia) === diaDaSemana(data) : x.dia === data);
  const vale = (h, aula) => h.hora === aula.time && h.dur === String(aula.duration); // mudou o horário da aula: a retenção não vale mais
  const abertas = (aula, dia) => (ler().hold.get(aula.id) || []).filter(h => !h.ate && (dia === undefined || h.dia === dia));
  const retida = (aula, data) => (ler().hold.get(aula.id) || []).some(h => cobre(h, data) && (h.ate ? data <= h.ate : vale(h, aula)));

  // ---------- Regras da agenda: as funções do app continuam mandando; aqui só entra o que está em lessonReturns. ----------
  const ocultaAntes = archivedLessonHidden;
  archivedLessonHidden = function (aula, data) {
    return ocultaAntes.apply(this, arguments) || !!aula && retida(aula, data) && !['realizada', 'cancelada'].includes(statusOf(aula, data));
  };
  const aconteceAntes = isOccurrence;
  isOccurrence = function (aula, data) {
    return aconteceAntes.apply(this, arguments) || (ler().past.get(aula.id) || []).some(p => cobre(p, data) && data <= p.ate);
  };
  // Só na cópia que vai para o despertador do Android, como na pausa por mensalidade: o estado salvo não muda.
  const copiaAntes = paymentPauseStatuses;
  paymentPauseStatuses = function (lessons) {
    const out = copiaAntes.apply(this, arguments), hoje = hojeIso();
    for (const aula of lessons) if (abertas(aula).length) for (let i = 0; i <= DIAS_NO_ANDROID; i++) {
      const data = somarDias(hoje, i), k = occurrenceKey(aula.id, data);
      if (retida(aula, data) && isOccurrence(aula, data) && out[k] !== 'realizada') out[k] = 'cancelada';
    }
    return out;
  };
  // Formulário de aula, reposição e reativação perguntam aqui: aula fora da agenda não ocupa horário e par mantido não é choque.
  // Só muda a resposta das aulas que estão em lessonReturns, e para elas conta de hoje em diante.
  const choqueAntes = candidateConflict;
  candidateConflict = function (candidata, ignorar = '') {
    const r = ler(); if (!r.hold.size && !r.pares.size && !r.past.size) return choqueAntes.apply(this, arguments);
    const todas = state.lessons, tratada = aula => r.hold.has(aula.id) || r.emPar.has(aula.id) || r.past.has(aula.id), hoje = hojeIso();
    let lista = todas;
    try {
      for (;;) {
        state.lessons = lista; const c = choqueAntes.call(this, candidata, ignorar); state.lessons = todas;
        if (!c) return null;
        const outra = todas.find(l => l.id === c.lesson.id); if (!tratada(outra) && !tratada(candidata)) return {lesson: outra, date: c.date};
        const emSerie = semanal(candidata) && semanal(outra);
        const livre = data => data < hoje && semanal(candidata) || statusOf(outra, data) === 'cancelada' || retida(outra, data) || retida(candidata, data) || mantidas(candidata, outra, data);
        let data = emSerie && c.date < hoje ? firstWeekdayOnOrAfter(hoje, diaDaSemana(c.date)) : c.date;
        if (emSerie) for (let i = 0; i < SEMANAS && livre(data); i++) data = somarDias(data, 7);
        if (!livre(data)) return {lesson: outra, date: data};
        const resto = emSerie ? c.lesson.repeatDays.filter(d => d !== diaDaSemana(c.date)) : [];
        lista = lista.flatMap(l => l.id !== outra.id ? [l] : resto.length ? [{...l, repeatDays: resto}] : []);
      }
    } finally { state.lessons = todas; }
  };

  // ---------- Choques ----------
  const comum = (a, b) => Math.min(slotEnd(a.time, a.duration), slotEnd(b.time, b.duration)) - Math.max(timeToMinutes(a.time), timeToMinutes(b.time)); // minutos
  const chavePar = (a, b, dia) => { const [x, y] = a.id < b.id ? [a, b] : [b, a]; return [x.id, y.id, dia, x.time, x.duration, y.time, y.duration].join('|'); };
  function mantidas(a, b, data) { const {pares} = ler(); return pares.size > 0 && (pares.has(chavePar(a, b, String(diaDaSemana(data)))) || pares.has(chavePar(a, b, data))); }
  // Mesma regra de blockingOccurrencesOnDate, para uma aula e um dia.
  const ocupa = (aula, data) => isOccurrence(aula, data) && statusOf(aula, data) !== 'cancelada' && !archivedLessonHidden(aula, data);
  // Onde as duas se encontram a partir de `desde`: um dia da semana (série com série) ou uma data (quando uma delas é avulsa).
  function encontros(aula, outra, desde) {
    if (aula.id === outra.id || aula.studentId === outra.studentId || !(comum(aula, outra) > 0)) return [];
    const livre = data => !isOccurrence(aula, data) || ['realizada', 'cancelada'].includes(statusOf(aula, data)) || !ocupa(outra, data) || mantidas(aula, outra, data);
    if (!semanal(aula) || !semanal(outra)) {
      const data = semanal(aula) ? outra.date : aula.date;
      return data >= desde && !livre(data) ? [{outra, dia: data, de: data}] : [];
    }
    return diasDe(aula).filter(d => diasDe(outra).includes(d)).flatMap(d => {
      let data = firstWeekdayOnOrAfter(maior(desde, maior(aula.date, outra.date)), d);
      for (let i = 0; i < SEMANAS && livre(data); i++) data = somarDias(data, 7);
      return livre(data) ? [] : [{outra, dia: String(d), de: data}];
    });
  }
  // O que precisa ficar fora para a aula não cair sobre a de outro aluno: dia → {de, choques}. `so` limita aos pares com uma destas aulas.
  function ocupados(aula, so) {
    const hoje = hojeIso(), desde = jaComecou(hoje, aula.time) ? somarDias(hoje, 1) : hoje, dias = new Map();
    const somar = (dia, c) => { const x = dias.get(dia); if (!x) dias.set(dia, {de: c.de, choques: [c]}); else { x.choques.push(c); if (c.de < x.de) x.de = c.de; } };
    const achados = state.lessons.filter(l => !so || so.has(l.id) || so.has(aula.id)).flatMap(l => encontros(aula, l, desde));
    for (const c of achados) if (serie(c.dia)) somar(c.dia, c);
    for (const c of achados) if (!serie(c.dia)) { const semana = String(diaDaSemana(c.dia)); somar(dias.get(semana)?.de <= c.dia ? semana : c.dia, c); }
    return dias;
  }
  // Uma pendência por aula e dia, na ordem em que acontecem.
  function pendencias(sid) {
    const lista = [];
    for (const aula of state.lessons) if (aula.studentId === sid && abertas(aula).length) {
      const dias = ocupados(aula);
      for (const dia of new Set(abertas(aula).filter(h => vale(h, aula)).map(h => h.dia))) {
        const x = dias.get(dia); if (x) lista.push({id: aula.id + '|' + dia, aula, dia, desde: abertas(aula, dia).map(h => h.de).sort()[0], de: x.de, choques: x.choques});
      }
    }
    return lista.sort((a, b) => (a.de + a.aula.time).localeCompare(b.de + b.aula.time));
  }

  // ---------- Quem voltou da pausa por mensalidade ----------
  const situacao = s => s.archived === true ? /^payment-/.test(s.archiveReason || '') ? 'pagamento' : 'arquivado' : paymentPaused(s) ? 'pagamento' : 'agenda';
  const porPagamento = (a, b) => String(a.lastPaidAt || '').localeCompare(String(b.lastPaidAt || '')) || String(a.id).localeCompare(String(b.id));
  function fechar(hold, h) {
    const hoje = hojeIso(), ate = jaComecou(hoje, h.hora) ? hoje : somarDias(hoje, -1);
    delete hold[h.k]; if (h.de <= ate) hold[[h.aula, h.dia, h.de, ate].join('|')] = true;
  }
  let memoria = null, porGravar = false, conferindo = false, pagando = '';
  function lembrada() {
    if (!memoria) try { const m = JSON.parse(localStorage.getItem(MEMORIA) || 'null'); if (m?.fora && m.voltou && m.aulas) memoria = m; } catch (_) {}
    return memoria;
  }
  function parado() {
    if (globalThis.APBackupRestoring === true || !state.students.length) return true;
    try { return !!window.parent?.__AP_STUDENT_CONTEXT; } catch (_) { return false; }
  }
  // Backup restaurado e ainda não reunido com a conta (pode ficar assim por muito tempo). A memória recomeça ao entrar e ao sair desse
  // estado: a troca dos dados não é ninguém voltando. O que for pago nesse meio-tempo é conferido como sempre.
  function restaurado() {
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('agenda_backup_restored_pending_sync_v1_') && localStorage.getItem(k) === 'true') return 1; } } catch (_) {}
    return 0;
  }
  // Retenções cujo motivo acabou: aula excluída, horário mudado ou horário que voltou a ficar livre.
  function soltar() {
    const soltos = [], aulas = new Map(state.lessons.map(l => [l.id, l])), dono = h => studentById(aulas.get(h.aula)?.studentId) || {id: ''};
    for (const h of [...ler().hold.values()].flat().filter(h => !h.ate && aulas.has(h.aula)).sort((a, b) => porPagamento(dono(a), dono(b)))) {
      const aula = aulas.get(h.aula), dias = ocupados(aula);
      const existe = vale(h, aula) && (serie(h.dia) ? semanal(aula) && diasDe(aula).includes(Number(h.dia)) : isOccurrence(aula, h.dia));
      if (existe && (dias.has(h.dia) || !serie(h.dia) && dias.has(String(diaDaSemana(h.dia))))) continue;
      const hold = {...state.lessonReturns.hold}, datas = existe && serie(h.dia) ? [...dias.keys()].filter(d => !serie(d) && String(diaDaSemana(d)) === h.dia) : [];
      fechar(hold, h); for (const d of datas) hold[chaveAberta(aula, d, d)] = true; // só restou choque em data avulsa: a série volta, a data não
      guardar({hold});
      const mantido = [...ler().pares].some(k => { const [x, y, dia] = k.split('|'); return dia === h.dia && (x === aula.id || y === aula.id); }); // o outro aparelho manteve os dois
      if (existe && !mantido && !datas.length && (serie(h.dia) || !jaComecou(h.dia, aula.time)) && situacao(dono(h)) === 'agenda') soltos.push({aula, dia: h.dia});
    }
    // Aula que não existe mais não deixa chave para trás.
    for (const campo of ['hold', 'shared', 'past']) {
      const chaves = Object.keys(state.lessonReturns[campo] || {}), ficam = chaves.filter(k => k.split('|').slice(0, campo === 'shared' ? 2 : 1).every(x => aulas.has(x)));
      if (ficam.length < chaves.length) guardar({[campo]: Object.fromEntries(ficam.map(k => [k, true]))});
    }
    return soltos;
  }
  function segurar(sid, so) {
    const novos = [];
    for (const aula of state.lessons) if (aula.studentId === sid) for (const [dia, x] of ocupados(aula, so)) {
      if (abertas(aula, dia).some(h => vale(h, aula)) || !serie(dia) && retida(aula, dia)) continue;
      guardar({hold: {...state.lessonReturns?.hold, [chaveAberta(aula, dia, x.de)]: true}}); novos.push({aula, dia, choques: x.choques});
    }
    return novos;
  }
  function conferir() {
    if (conferindo || parado()) return;
    conferindo = true;
    try {
      const backup = restaurado(), antes = lembrada()?.backup === backup ? memoria : null, hoje = hojeIso(), limite = somarDias(hoje, -DIAS_CONFERINDO);
      const inicio = state.lessonReturns, agora = {backup, fora: {}, voltou: {}, aulas: {}};
      for (const l of state.lessons) agora.aulas[l.id] = [l.date, l.time, l.duration, l.repeat, diasDe(l).join('')].join('|');
      for (const s of state.students) {
        const onde = situacao(s); if (onde === 'pagamento') agora.fora[s.id] = 1;
        else if (onde === 'agenda' && antes?.fora[s.id]) agora.voltou[s.id] = hoje;
        else if (onde === 'agenda' && antes?.voltou[s.id] >= limite) agora.voltou[s.id] = antes.voltou[s.id];
      }
      const soltos = inicio ? soltar() : [], linhas = soltos.map(x => 'Horário livre de novo · ' + nome(x.aula) + ' · ' + quando(x)), avisos = [];
      // Quem acabou de voltar é conferido com a agenda inteira. Quem voltou há pouco, só com aulas que mudaram desde a última conferência:
      // é o outro aparelho dando o horário a alguém ao mesmo tempo. Se dois voltam juntos, fica com o horário quem pagou primeiro.
      const mudadas = new Set(antes ? Object.keys(agora.aulas).filter(k => antes.aulas[k] !== agora.aulas[k]) : []);
      for (const s of state.students.filter(s => agora.voltou[s.id]).sort((a, b) => porPagamento(b, a))) {
        const novos = antes.fora[s.id] ? segurar(s.id) : mudadas.size ? segurar(s.id, mudadas) : []; if (!novos.length) continue;
        if (s.id !== pagando) avisos.push({sid: s.id, texto: s.name + ', ' + horarios(novos)});
        linhas.push('Horário ocupado · ' + s.name + ' · ' + novos.map(n => quando(n) + ', com ' + juntar(nomes(n.choques))).join('; '));
      }
      if (state.lessonReturns !== inicio || porGravar) {
        state.history = [...linhas.map(text => ({id: id(), at: new Date().toISOString(), text})), ...state.history];
        // Sem espaço para gravar, a retenção vale na tela e a memória não avança: a próxima conferência, ou a próxima abertura, grava.
        try { localStorage.setItem(DB_KEY, JSON.stringify(state)); porGravar = false; } catch (_) { porGravar = true; }
        redesenhar(); try { window.APTeacherSync?.changed?.(); } catch (_) {}
      }
      if (!porGravar) { const texto = JSON.stringify(agora); if (texto !== JSON.stringify(memoria)) try { localStorage.setItem(MEMORIA, texto); } catch (_) {} memoria = agora; }
      if (avisos.length) {
        const toque = /^(?:click|submit)$/.test(window.event?.type || ''); // foi o professor, neste aparelho: atraso retirado, cadastro corrigido, aluno reativado
        if (toque) mostrar(avisos[0].sid); else setTimeout(toast, 0, 'Horário ocupado: ' + avisos.map(a => a.texto).join('; ') + '. Resolva no Painel.', 6500);
      }
      if (soltos.length) setTimeout(toast, 2700, 'Horário livre de novo: ' + juntar(soltos.map(x => nome(x.aula) + ' voltou para ' + quando(x))) + '.', 5200); // depois do recado da própria ação
    } finally { conferindo = false; }
  }
  const comCuidado = f => { try { return f(); } catch (e) { console.warn('Horário ocupado', e); } };
  const mostrar = (sid, pago) => setTimeout(() => comCuidado(() => abrir(sid, pago)), 0); // depois que a tela da ação terminar
  // Todo caminho que muda aluno ou aula termina aqui: a conferência vem antes, e o Android já recebe a agenda conferida.
  const alarmes = syncNativeAlarms;
  syncNativeAlarms = function () { comCuidado(conferir); return alarmes.apply(this, arguments); };
  const pagar = commitFinanceChange;
  commitFinanceChange = function (aluno, mudancas, texto, pagamento) {
    comCuidado(conferir); // memória em dia antes de o vencimento mudar
    const sid = pagamento && pagamento.settlesMonthlyFee !== false ? aluno.id : ''; let resultado;
    pagando = sid; try { resultado = pagar.apply(this, arguments); } finally { pagando = ''; }
    if (sid && resultado !== null) comCuidado(() => { if (doAluno(studentById(sid)).length) mostrar(sid, true); }); // null: nada foi gravado
    return resultado;
  };

  // ---------- Decisões do professor: uma gravação só, com o histórico. ----------
  function gravar(mudancas, texto, recado) {
    if (globalThis.APBackupRestoring === true) return false;
    const history = [{id: id(), at: new Date().toISOString(), text: texto}, ...state.history];
    try { localStorage.setItem(DB_KEY, JSON.stringify({...state, ...mudancas, history})); }
    catch (_) { toast('Não foi possível salvar. A agenda não mudou; tente novamente.', 6500); return false; }
    Object.assign(state, mudancas, {history}); redesenhar(); const resultado = syncNativeAlarms();
    try { window.APTeacherSync?.changed?.(); } catch (_) {}
    alarmFeedback(resultado, recado, recado); return true;
  }
  function manter(p) {
    const {aula} = p, todos = juntar([nome(aula), ...nomes(p.choques)]);
    if (!confirm('Manter ' + (nomes(p.choques).length > 1 ? 'todos' : 'os dois') + ' no mesmo horário?\n\n' + maiuscula(noDia(p)) + '\n' + [aula, ...p.choques.map(c => c.outra)].map(l => faixa(l) + ' · ' + nome(l)).join('\n') +
      '\n\nAs aulas ficam juntas na agenda e cada aluno continua com o próprio aviso no celular.')) return false;
    const hold = {...state.lessonReturns.hold}, shared = {...state.lessonReturns.shared};
    for (const h of abertas(aula, p.dia)) fechar(hold, h);
    for (const c of p.choques) shared[chavePar(aula, c.outra, c.dia)] = true;
    return gravar({lessonReturns: {...state.lessonReturns, hold, shared}}, 'Horário compartilhado · ' + todos + ' · ' + quando(p), todos + ' ficam juntos: ' + quando(p) + '.');
  }
  // A aula nova. Na série, começa na semana do primeiro choque: cada aula que saiu ganha uma no lugar, sem semana dobrada.
  // O id sai igual nos dois aparelhos para a mesma mudança: se os dois resolverem sem internet, não nascem duas aulas. O da reposição leva
  // um "r" para não tomar o nome da aula cancelada, que vira avulsa se a série mudar de dia depois.
  function novaAula(p, escolhido, hora) {
    const {aula} = p; if (!serie(p.dia)) return {...aula, id: semanal(aula) ? aula.id + '-r-' + p.dia : aula.id, date: escolhido, time: hora, repeat: 'none', repeatDays: []};
    const semanaDoChoque = iso(agendaWeekStart(parseDate(p.desde)));
    let inicio = firstWeekdayOnOrAfter(maior(maior(hojeIso(), aula.date), semanaDoChoque), Number(escolhido)); if (jaComecou(inicio, hora)) inicio = somarDias(inicio, 7);
    return {...aula, id: aula.id + '-' + p.dia + '-' + p.desde, date: inicio, time: hora, repeatDays: [Number(escolhido)]};
  }
  // Quem decide é o mesmo candidateConflict do formulário de aula. Sem id: as retenções da aula antiga não valem para a nova.
  const choqueDaNova = (p, nova) => candidateConflict({...nova, id: ''}, semanal(p.aula) ? '' : p.aula.id);
  // As aulas do horário antigo antes do primeiro choque. As que ainda vão acontecer continuam como estão.
  function antesDoChoque(p) {
    const datas = []; if (serie(p.dia)) for (let d = firstWeekdayOnOrAfter(p.aula.date, Number(p.dia)); d < p.desde; d = somarDias(d, 7)) datas.push(d);
    return {passadas: datas.filter(d => jaComecou(d, p.aula.time)), proximas: datas.filter(d => !jaComecou(d, p.aula.time)), ultima: datas.at(-1)};
  }
  function mudar(p, escolhido, hora) {
    const {aula} = p, nova = availabilityTimeValid(hora) && (serie(p.dia) || validWorkoutDate(escolhido)) ? novaAula(p, escolhido, hora) : null;
    if (!nova) { toast('Informe o dia e o horário.'); return false; }
    if (jaComecou(nova.date, hora)) { toast('Escolha um horário que ainda não passou.'); return false; }
    const choque = choqueDaNova(p, nova); if (choque) { toast('Horário ocupado: ' + conflictMessage(choque) + '. Escolha outro horário.', 6500); return false; }
    const hold = {...state.lessonReturns.hold}, past = {...state.lessonReturns.past}, occurrenceStatus = {...state.occurrenceStatus}, dismissedMakeups = {...state.dismissedMakeups};
    for (const h of abertas(aula, p.dia)) delete hold[h.k];
    const levar = (de, para) => { for (const mapa of [occurrenceStatus, dismissedMakeups]) if (Object.hasOwn(mapa, de)) { mapa[para] = mapa[de]; delete mapa[de]; } };
    let antiga, extras = [];
    if (!serie(p.dia) && semanal(aula)) { // uma data da série: cancelada e reposta, como na tela de reposição
      const k = occurrenceKey(aula.id, p.dia); occurrenceStatus[k] = 'cancelada'; dismissedMakeups[k] = true; occurrenceStatus[occurrenceKey(nova.id, nova.date)] = 'reposicao';
      antiga = aula; extras = [{...nova, notes: 'Reposição de ' + p.dia + '. ' + (aula.notes || '')}];
    } else if (!serie(p.dia)) { // aula avulsa: muda no lugar, com a situação dela
      antiga = nova; if (nova.date !== aula.date) levar(occurrenceKey(aula.id, aula.date), occurrenceKey(aula.id, nova.date));
    } else {
      const resto = diasDe(aula).filter(d => d !== Number(p.dia)), {passadas, proximas, ultima} = antesDoChoque(p);
      if (passadas.length) past[[aula.id, p.dia, aula.date, passadas.at(-1)].join('|')] = true;
      // Sem outro dia na série, a aula antiga fica só com a última data; sem nenhuma aula anterior, ela mesma muda de horário.
      antiga = resto.length ? {...aula, repeatDays: resto} : ultima ? {...aula, date: ultima, repeat: 'none', repeatDays: []} : {...nova, id: aula.id};
      for (const d of proximas) if (resto.length || d !== ultima) { const avulsa = {...aula, id: aula.id + '-' + d, date: d, repeat: 'none', repeatDays: []}; levar(occurrenceKey(aula.id, d), occurrenceKey(avulsa.id, d)); extras.push(avulsa); }
      if (resto.length || ultima) extras.push({...nova});
    }
    for (const x of extras) if (state.lessons.some(l => l.id === x.id)) { const de = occurrenceKey(x.id, x.date); x.id = id(); levar(de, occurrenceKey(x.id, x.date)); }
    const novo = {aula: nova, dia: serie(p.dia) ? String(escolhido) : nova.date};
    return gravar({lessons: [...state.lessons.map(l => l.id === aula.id ? antiga : l), ...extras], occurrenceStatus, dismissedMakeups, lessonReturns: {...state.lessonReturns, hold, past}},
      'Horário mudado · ' + nome(aula) + ' · ' + quando(p) + ' → ' + quando(novo), nome(aula) + ' mudou para ' + quando(novo) + (serie(p.dia) ? ', a partir de ' + fmtDate(nova.date) : '') + '.');
  }
  // Até 6 horários livres no dia escolhido, os mais próximos do antigo. Vêm da consulta "Horários livres", que respeita os limites de
  // atendimento: de 30 em 30 minutos e encostados nas aulas do dia.
  function livres(p, escolhido) {
    const duracao = Number(p.aula.duration), alvo = timeToMinutes(p.aula.time), pontos = [], lista = [];
    for (const {start, end} of freeAttendanceWindows(novaAula(p, escolhido, p.aula.time).date, '05:00', '23:00'))
      for (let m = start; m + duracao <= end; m++) if (m === start || m % 30 === 0 || m + duracao === end) pontos.push(m);
    for (const m of pontos.sort((a, b) => Math.abs(a - alvo) - Math.abs(b - alvo) || a - b)) {
      const nova = novaAula(p, escolhido, minutesToTime(m)); if (!jaComecou(nova.date, nova.time) && !choqueDaNova(p, nova)) lista.push(nova.time); if (lista.length === 6) break;
    }
    return lista.sort();
  }

  // ---------- Textos ----------
  const nome = aula => lessonParticipant(aula)?.name || 'Aluno', nomes = choques => [...new Set(choques.map(c => nome(c.outra)))];
  const maiuscula = t => t.replace(/^./, c => c.toUpperCase()), faixa = aula => aula.time + ' às ' + minutesToTime(slotEnd(aula.time, aula.duration));
  const juntar = lista => lista.length < 2 ? lista.join('') : lista.slice(0, -1).join(', ') + ' e ' + lista.at(-1);
  const diaCurto = d => longDays[d].split('-')[0], noDia = p => serie(p.dia) ? diaCurto(Number(p.dia)) : diaCurto(diaDaSemana(p.dia)) + ', ' + fmtDate(p.dia);
  const quando = p => noDia(p) + ' às ' + p.aula.time;
  // [{aula, dia}] → "segunda e quarta às 17:45; sexta às 18:00"
  function horarios(lista) {
    const horas = new Map(); for (const p of lista) horas.set(p.aula.time, [...(horas.get(p.aula.time) || []), noDia(p)]);
    return [...horas].map(([hora, dias]) => juntar(dias) + ' às ' + hora).join('; ');
  }
  const resumo = lista => { const com = nomes(lista.flatMap(p => p.choques)); return maiuscula(horarios(lista)) + (com.length === 1 ? ' · com ' + com[0] : ''); };
  // Os horários do aluno que já estão na agenda, para o professor saber o que voltou.
  const naAgenda = sid => horarios(state.lessons.filter(l => l.studentId === sid).sort((a, b) => a.time.localeCompare(b.time)).flatMap(aula => semanal(aula) ? [...diasDe(aula)].sort().map(d => ({aula, dia: String(d)}))
    .filter(p => !abertas(aula, p.dia).some(h => vale(h, aula))) : !jaComecou(aula.date, aula.time) && ocupa(aula, aula.date) ? [{aula, dia: aula.date}] : []));

  // ---------- Telas ----------
  let alunoAberto = '', editando = '', acabouDePagar = false;
  function pendentes() {
    const abertos = new Set([...ler().hold.values()].flat().filter(h => !h.ate).map(h => h.aula)); if (!abertos.size) return [];
    const donos = new Set(state.lessons.filter(l => abertos.has(l.id)).map(l => l.studentId));
    return state.students.filter(s => donos.has(s.id) && situacao(s) === 'agenda').map(s => ({aluno: s, lista: pendencias(s.id)})).filter(x => x.lista.length);
  }
  function redesenhar() { renderAll(); if (currentProfileStudentId) renderStudentProfile(); if (document.getElementById(AVISO)?.classList.contains('open')) desenhar(); }
  function janela() {
    let d = document.getElementById(AVISO); if (d) return d;
    d = document.createElement('div'); d.id = AVISO; d.className = 'dialog'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'apHorarioVoltaTitulo');
    d.innerHTML = '<div class="sheet"><div class="sheet-head"><h3 id="apHorarioVoltaTitulo"></h3><button class="close" type="button" data-hv="fechar" aria-label="Fechar">×</button></div>' +
      '<p class="ap-hv-pago" hidden></p><p class="ap-hv-texto"></p><ul class="ap-hv-lista"></ul><p class="ap-hv-nota"></p><button class="btn ghost full" type="button" data-hv="fechar">Decidir depois</button></div>';
    d.addEventListener('click', evento => {
      const botao = evento.target.closest('[data-hv]'); if (!botao) return;
      const acao = botao.dataset.hv, p = pendencias(alunoAberto).find(x => x.id === botao.closest('[data-hv-item]')?.dataset.hvItem);
      if (acao === 'fechar') closeDialog(AVISO);
      else if (acao === 'outro') { editando = p?.id || ''; desenhar(); d.querySelector('.ap-hv-novo')?.scrollIntoView({block: 'nearest'}); }
      else if (acao === 'cancelar') { editando = ''; desenhar(); }
      else if (acao === 'livre' && p) { const form = botao.closest('form'); form.elements.hora.value = botao.textContent; conferirNovo(form, p, false); }
      else if (acao === 'manter' && p) manter(p);
    });
    const emEdicao = () => pendencias(alunoAberto).find(x => x.id === editando);
    d.addEventListener('input', evento => { const form = evento.target.closest('.ap-hv-novo'), p = form && emEdicao(); if (p) conferirNovo(form, p, evento.target.name === 'dia'); });
    d.addEventListener('submit', evento => { const form = evento.target.closest('.ap-hv-novo'), p = form && emEdicao(); evento.preventDefault(); if (p) mudar(p, form.elements.dia.value, form.elements.hora.value); });
    document.body.append(d); return d;
  }
  // Situação do horário digitado e, quando muda o dia, os horários livres dele.
  function conferirNovo(form, p, mudouDia) {
    const escolhido = form.elements.dia.value, hora = form.elements.hora.value, estado = form.querySelector('.ap-hv-estado'), diaCerto = serie(p.dia) || validWorkoutDate(escolhido);
    if (mudouDia) {
      const lista = diaCerto ? livres(p, escolhido) : [], onde = !diaCerto ? 'nesse dia' : !serie(p.dia) ? 'em ' + fmtDate(escolhido) : (['0', '6'].includes(escolhido) ? 'no ' : 'na ') + diaCurto(Number(escolhido));
      form.querySelector('.ap-hv-livres').innerHTML = '<span>' + (lista.length ? 'Livres ' : 'Sem horário livre ') + onde + '</span>' + (lista.length ? '<div>' + lista.map(h => '<button class="btn ghost" type="button" data-hv="livre">' + h + '</button>').join('') + '</div>' : '');
    }
    for (const b of form.querySelectorAll('[data-hv="livre"]')) b.setAttribute('aria-pressed', String(b.textContent === hora));
    estado.className = 'ap-hv-estado'; if (!diaCerto || !availabilityTimeValid(hora)) { estado.textContent = 'Informe o dia e o horário.'; return; }
    const nova = novaAula(p, escolhido, hora), passou = jaComecou(nova.date, hora), choque = !passou && choqueDaNova(p, nova), {proximas} = antesDoChoque(p);
    estado.classList.add(choque || passou ? 'ocupado' : 'livre');
    estado.textContent = passou ? 'Esse horário já passou.' : choque ? 'Ocupado: ' + nome(choque.lesson) + ', ' + faixa(choque.lesson) + '.' : !serie(p.dia) ? 'Livre.' : 'Livre. Começa em ' + fmtDate(nova.date) + '.' +
      (!proximas.length ? '' : proximas.length === 1 ? ' A aula de ' + fmtDate(proximas[0]) + ' continua no horário de antes.' : ' As aulas até ' + fmtDate(proximas.at(-1)) + ' continuam no horário de antes.');
  }
  function formulario(p) {
    const campo = serie(p.dia) ? '<select name="dia">' + [1, 2, 3, 4, 5, 6, 0].map(d => '<option value="' + d + '"' + (String(d) === p.dia ? ' selected' : '') + '>' + maiuscula(diaCurto(d)) + '</option>').join('') + '</select>'
      : '<input name="dia" type="date" required min="' + hojeIso() + '" value="' + hesc(p.dia) + '">';
    return '<form class="ap-hv-novo"><div class="ap-hv-campos"><label class="field"><span>' + (serie(p.dia) ? 'Dia' : 'Data') + '</span>' + campo + '</label><label class="field"><span>Horário</span><input name="hora" type="time" required value="' + hesc(p.aula.time) + '"></label></div>' +
      '<p class="ap-hv-estado" role="status"></p><div class="ap-hv-livres"></div><div class="ap-hv-acoes"><button class="btn primary" type="submit">Salvar horário</button><button class="btn ghost" type="button" data-hv="cancelar">Cancelar</button></div></form>';
  }
  function desenharItem(p) {
    const quem = c => '<li><span>' + hesc(nome(c.outra)) + '</span><span>' + hesc(faixa(c.outra)) + (serie(p.dia) && !serie(c.dia) ? '<small>Só em ' + fmtDate(c.dia) + '</small>' : '') +
      (comum(p.aula, c.outra) < Number(p.aula.duration) ? '<small>' + comum(p.aula, c.outra) + ' min em comum</small>' : '') + '</span></li>';
    return '<li data-hv-item="' + hesc(p.id) + '"><strong>' + hesc(maiuscula(noDia(p)) + ', ' + faixa(p.aula)) + '</strong><small>' + (serie(p.dia) ? 'Toda semana, a partir de ' + fmtDate(p.de) : 'Só nessa data') + '</small><ul>' + p.choques.map(quem).join('') + '</ul>' +
      (p.id === editando ? formulario(p) : '<div class="ap-hv-acoes"><button class="btn primary" type="button" data-hv="outro">Outro horário</button><button class="btn ghost" type="button" data-hv="manter">Manter ' + (nomes(p.choques).length > 1 ? 'todos' : 'os dois') + '</button></div>') + '</li>';
  }
  function desenhar() {
    const d = janela(), aluno = studentById(alunoAberto), lista = aluno ? pendencias(aluno.id) : [];
    if (!lista.length) { closeDialog(AVISO); return false; }
    if (!lista.some(p => p.id === editando)) editando = '';
    const um = lista.length === 1, voltaram = naAgenda(aluno.id), pago = d.querySelector('.ap-hv-pago');
    d.querySelector('h3').textContent = um ? 'Horário ocupado' : lista.length + ' horários ocupados';
    pago.hidden = !acabouDePagar; if (acabouDePagar) pago.innerHTML = uiIcon('check') + '<span>Pagamento registrado. <span>Próximo vencimento: ' + fmtDate(aluno.dueDate) + '.</span></span>';
    d.querySelector('.ap-hv-texto').innerHTML = (um ? 'Este horário' : 'Estes horários') + ' de <b>' + hesc(aluno.name || 'Aluno') + '</b> ' + (um ? 'está' : 'estão') + ' com ' + (nomes(lista.flatMap(p => p.choques)).length > 1 ? 'outros alunos' : 'outro aluno') +
      '. ' + (um ? 'Fica' : 'Ficam') + ' fora da agenda, sem despertador, até você decidir.';
    d.querySelector('.ap-hv-lista').innerHTML = lista.map(desenharItem).join('');
    d.querySelector('.ap-hv-nota').textContent = (voltaram ? 'Já na agenda: ' + voltaram + '. ' : '') + (acabouDePagar ? 'Se você fechar, o pagamento continua registrado e o lembrete fica no Painel.' : 'Se você fechar, o lembrete continua no Painel.');
    const form = d.querySelector('.ap-hv-novo'); if (form) conferirNovo(form, lista.find(p => p.id === editando), true);
    return true;
  }
  function abrir(sid, pago = false) {
    alunoAberto = sid; editando = ''; acabouDePagar = pago; if (!desenhar()) return false;
    const recado = document.getElementById('toast'); if (pago && /^(?:Pagamento registrado|Mensalidade quitada)/.test(recado?.textContent)) recado.classList.remove('show'); // o aviso já diz isso, e o recado cobriria os botões
    openDialog(AVISO); return true;
  }
  function desenharCartao() {
    const hoje = document.querySelector('#screen-dashboard .home-today'), grupos = pendentes(); let c = document.getElementById(CARTAO);
    if (!grupos.length || !hoje) { c?.remove(); return; }
    if (!c) { c = document.createElement('section'); c.id = CARTAO; c.className = 'home-card home-card-wide'; c.setAttribute('aria-labelledby', 'apHorarioPendenteTitulo'); }
    if (hoje.nextElementSibling !== c) hoje.after(c);
    c.innerHTML = '<h3 id="apHorarioPendenteTitulo">' + titulo(grupos.flatMap(x => x.lista)) + '</h3>' + grupos.map(({aluno, lista}) => '<div class="ap-hv-linha"><div><strong>' + hesc(aluno.name || 'Aluno') + '</strong><span>' + hesc(resumo(lista)) +
      '</span></div><button class="btn primary" type="button" data-hv-aluno="' + hesc(aluno.id) + '">Resolver</button></div>').join('');
  }
  const titulo = lista => lista.length === 1 ? 'Horário ocupado' : 'Horários ocupados';
  document.addEventListener('click', evento => { const sid = evento.target.closest?.('[data-hv-aluno]')?.dataset.hvAluno; if (sid) abrir(sid); });
  const doAluno = s => s && ler().hold.size && situacao(s) === 'agenda' ? pendencias(s.id) : [];
  const foraDaAula = aula => { const lista = doAluno(aula && studentById(aula.studentId)).filter(p => p.aula.id === aula.id); return lista.length ? 'Fora da agenda: ' + juntar(lista.map(p => noDia(p) + ' (com ' + juntar(nomes(p.choques)) + ')')) + '.' : ''; };
  // Depois da função original, sem mudar o que ela faz nem o que devolve.
  const depois = (funcao, f) => { const antes = window[funcao]; window[funcao] = function (...args) { const r = antes.apply(this, args); comCuidado(() => f(...args)); return r; }; };
  depois('renderDashboard', desenharCartao);
  depois('renderStudentProfile', () => {
    const s = currentProfileStudent(), lista = doAluno(s); if (!lista.length) return;
    document.getElementById('profileContactData').insertAdjacentHTML('afterbegin', '<div class="profile-contact-row" id="profileHorarioVolta"><div><b>' + titulo(lista) + '</b><span>' + hesc(resumo(lista)) + '</span></div><button class="btn" type="button" data-hv-aluno="' + hesc(s.id) + '">Resolver</button></div>');
  });
  depois('renderStudentLessons', () => {
    for (const b of document.querySelectorAll('#studentLessonsList [data-lesson-id]')) {
      const texto = foraDaAula(state.lessons.find(l => l.id === b.dataset.lessonId)); if (texto) b.querySelector('small').insertAdjacentHTML('afterend', '<small class="ap-hv-fora">' + hesc(texto) + '</small>');
    }
  });
  depois('openEditLesson', lid => { const texto = foraDaAula(state.lessons.find(l => l.id === lid)); if (texto) document.getElementById('lessonSavedReference').textContent += ' ' + texto; });

  window.APHorarioVolta = Object.freeze({conferir: () => comCuidado(conferir), abrir, pendencias: sid => pendencias(sid).map(p => ({aula: p.aula.id, dia: p.dia, de: p.de, com: nomes(p.choques)}))});
  // O app desenha a primeira tela e manda a agenda ao Android antes deste bloco existir: com algo guardado, faz de novo.
  if (ler().hold.size || ler().past.size) comCuidado(renderAll);
  const comecar = () => { comCuidado(conferir); if (ler().hold.size) comCuidado(syncNativeAlarms); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', comecar); else comecar();
  addEventListener('ap-backup-ready', comecar); // até aqui o app ainda conferia se um backup ficou pela metade, e nada é gravado
})();

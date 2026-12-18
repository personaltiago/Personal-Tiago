// Dentro de ap-student-ui. O índice aponta para o snapshot congelado da sessão.
const seriesTime = (() => {
  const valid = n => Number.isInteger(n) && n > 0 && n <= 86400;
  const timed = row => isTimed(row?.reps);
  const matches = (clock, ex, index, round) =>
    clock && clock.exerciseId === ex.id && clock.index === index && clock.round === round;
  const elapsed = start => Math.min(86400, Math.max(0, Math.floor((Date.now() - start) / 1000)));

  function previous(ex) {
    const local = exStore().history || [];
    const sessions = window.APTeacherEvolution?.sessions(local) || local;
    for (const session of sessions) {
      if (session.id !== exActiveId) continue;
      const record = session.exerciseRecords?.find(r => r.exerciseId === ex.id && r.done?.some(Boolean));
      if (!record) continue;
      const result = new Map();
      record.done.forEach((done, i) => {
        const n = session.source === 'teacher' && record.units?.[i] === 'seconds'
          ? Number(record.targets?.[i]) : record.seriesSeconds?.[i];
        if (done && valid(n)) result.set(record.rounds?.[i] || i + 1, n);
      });
      return result;
    }
    return new Map();
  }

  function decorate(table, index, session) {
    const ex = exercisesFor(exActiveId)[index];
    table.classList.remove('ap-seconds');
    if (!ex || APCardio.is(ex) || !ex.rows.some(timed)) return;
    table.classList.add('ap-seconds');
    const all = ex.rows.every(timed);
    const only = (row, i) => timed(row) && !(row.load > 0 || session?.loads?.[index]?.[i] > 0);
    const headers = ['Série', all ? 'Cronômetro' : 'Rep. / tempo', 'Último treino',
      ex.rows.every(only) ? 'Realizado (s)' : ex.rows.some(only) ? 'Realizado' : 'Carga (kg)', 'Feito'];
    table.querySelector('.ex-load-head').innerHTML = headers.map(h => '<span>'+h+'</span>').join('');
    const last = previous(ex);
    const checks = exChecks(session, index, ex.sets);
    const editable = session && window.__AP_STUDENT_CONTEXT?.role === 'student';
    table.querySelectorAll('.ex-load-row').forEach((node, i) => {
      const row = ex.rows[i], weight = node.querySelector('.ex-weight');
      const prior = document.createElement('span');
      prior.className = 'ap-prior';
      prior.textContent = timed(row) && last.has(i+1) ? last.get(i+1)+' s' : '—';
      weight.before(prior);
      if (!timed(row)) return;
      const done = checks[i], clock = session?.seriesClock;
      const active = !!matches(clock, ex, index, i);
      const saved = session?.seriesSeconds?.[index]?.[i];
      const n = active ? elapsed(clock.startedAt) : !done ? 0 : valid(saved) ? saved : null;
      const action = done ? 'Feito' : active ? 'Parar' : 'Iniciar';
      const cell = node.querySelector('.ex-reps');
      cell.innerHTML = '<button type="button" class="ap-stopwatch" aria-pressed="'+active+
        '" aria-label="'+action+' cronômetro da série '+(i+1)+'" data-round="'+i+'" data-index="'+index+
        '" '+(!editable || done ? 'disabled' : '')+'>'+(n===null?'—':n+' s')+'</button><small>'+action+'</small>';
      const button = cell.firstElementChild;
      if (active) button.dataset.start = clock.startedAt;
      button.onclick = () => toggleExerciseSet(index,i,true);
      if (only(row,i)) {
        const output = document.createElement('output');
        output.setAttribute('aria-label','Segundos realizados na série '+(i+1));
        output.textContent = n ?? '—';
        weight.replaceWith(output);
      }
    });
  }

  function render() {
    const session = exGetSession(), pair = biSetCompanionIndex(exIndex);
    const list = exercisesFor(exActiveId), ex = list[exIndex];
    const single = el('exSingleLoadTable');
    if (pair !== null) {
      single.classList.remove("ap-seconds");
      const a = biSetSourceIndex(exIndex), ids = [a,list[a].paired];
      el('exPairTables').querySelectorAll('.ex-load-table').forEach((table,i) => decorate(table,ids[i],session));
      if (ids.some(i => list[i].rows.some(timed))) el('exPairTables').querySelector('.ex-pair-instruction').textContent = 'Alterne os exercícios e descanse após a dupla.';
    } else {
      decorate(single,exIndex,session);
      if (single.classList.contains('ap-seconds')) el('exPrescription').textContent =
        'Séries: '+ex.sets+' × '+ex.reps+' • Descanso: '+ex.rest+' s';
    }
  }

  // Só entra depois da validação da próxima série (inclusive A/B).
  // Ao parar, o mesmo exSave grava segundos, conclusão e descanso.
  function transition(data, session, ex, index, round, undo, button) {
    const clock = session.seriesClock;
    if (clock && !matches(clock,ex,index,round)) {
      toast('Pare o cronômetro da série em andamento.'); return false;
    }
    if (!timed(ex.rows[round])) return true;
    if (undo) {
      if (session.seriesSeconds?.[index]) session.seriesSeconds[index][round] = null;
      return true;
    }
    if (clock) {
      const n = elapsed(clock.startedAt);
      if (!valid(n)) { toast('Aguarde pelo menos 1 segundo.'); return false; }
      session.seriesSeconds ??= {};
      session.seriesSeconds[index] ??= Array(ex.sets).fill(null);
      session.seriesSeconds[index][round] = n;
      delete session.seriesClock;
      return true;
    }
    if (!button) { toast('Inicie o cronômetro desta série.'); return false; }
    if (session.restUntil > Date.now()) { toast('Aguarde o fim do descanso.'); return false; }
    if (Object.values(session.cardio||{}).some(c => ['running','extra'].includes(c.status))) {
      toast('Pause o cardio antes de iniciar a série.'); return false;
    }
    session.seriesClock = {exerciseId:ex.id,index,round,startedAt:Date.now()};
    if (exSave(data)) renderExerciseDetail(false);
    return false;
  }

  function tick() {
    for (const button of document.querySelectorAll('#exerciseScreen .ap-stopwatch[data-start]')) {
      const n = elapsed(Number(button.dataset.start));
      if (button.textContent === n+' s') continue;
      button.textContent = n+' s';
      const output = button.closest('.ex-load-row').querySelector('output');
      if (output) output.textContent = n;
    }
  }
  setInterval(tick,200);
  document.addEventListener('visibilitychange',tick);
  return {render,transition};
})();

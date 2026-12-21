'use strict';
const { base } = require('./base.cjs');
const idx = base['index.html'];
const forward = idx.match(
  /window\.syncNativeAlarms=function\(\)\{try\{t\.hasAttribute.*?catch\(e\)\{\}\}/,
)[0];
const app =
  '<iframe width="390" height="844"></iframe><script>const t=document.querySelector("iframe");' +
  forward +
  '</script>';
async function cenario(b, mode, html = base['professor.html']) {
  const n = 30,
    p = await b.newPage({
      hasTouch: true,
      viewport: { width: 410, height: 870 },
      serviceWorkers: 'block',
      timezoneId: 'America/Cuiaba',
    });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) =>
    r.request().url() === 'https://local.test/'
      ? r.fulfill({ contentType: 'text/html', body: app })
      : r.abort(),
  );
  await p.addInitScript((n) => {
    if (top !== window) {
      window.payloads = [];
      window.inspect = 0;
      window.Android = {
        getAlarmStatus() {
          window.inspect++;
          return '{}';
        },
        syncLessonAlarms(raw) {
          payloads.push(raw);
          return true;
        },
      };

      const students = Array.from({ length: n }, (_, i) => ({
        id: 's' + i,
        name: 'Teste ' + i,
        studentType: 'presencial',
        financeEnabled: false,
        dueDate: '2026-12-18',
        monthlyValue: 100,
        startDate: '2026-09-01',
      }));
      const lessons = students.map((s, i) => ({
        id: 'l' + i,
        studentId: s.id,
        date: '2026-09-01',
        repeat: 'weekly',
        repeatDays: i % 2 ? [2, 4, 6] : [1, 3, 5],
        time: String(10 + (i % 10)) + ':00',
        duration: 60,
      }));
      localStorage.setItem(
        'agendaPersonalTL_v1',
        JSON.stringify({
          students,
          lessons,
          workoutPlans: [
            {
              id: 'p',
              studentId: 's0',
              name: 'Ficha',
              days: [
                {
                  id: 'dia',
                  name: 'Treino A',
                  weekday: 5,
                  exercises: Array.from({ length: 12 }, (_, i) => ({
                    id: 'e' + i,
                    name: 'Teste Exercicio ' + i,
                    sets: 4,
                    reps: '10',
                    rest: 60,
                  })),
                },
              ],
            },
          ],
        }),
      );
      // Congela só a data civil. performance.now e a fila de quadros continuam reais.
      const NativeDate = Date;
      window.hora = '2026-12-18T09:30:00.000';
      window.Date = class extends NativeDate {
        constructor(...args) {
          super(...(args.length ? args : [window.hora]));
        }
        static now() {
          return +new NativeDate(window.hora);
        }
      };
    }
  }, n);
  await p.goto('https://local.test/');
  await p.context().setOffline(true);
  await p.evaluate((html) => (document.querySelector('iframe').srcdoc = html), html);
  await p.waitForFunction(() => typeof frames[0].showScreen === 'function', null, { timeout: 6500 });
  await p.waitForTimeout(600);
  await p.evaluate((mode) => {
    const w = frames[0],
      d = w.document,
      wo = mode.startsWith('treino');
    w.showScreen(wo ? 'workouts' : mode);
    if (wo) {
      if (mode === 'treino-catalogo') {
        const items = w.workoutCatalogItems().filter((x) => !x.catalogRemoved);
        const data = JSON.parse(localStorage.getItem('agendaPersonalTL_v1'));
        data.workoutPlans[0].days[0].exercises.forEach((ex, i) => {
          ex.catalogId = items[i].id;
          ex.name = items[i].name;
        });
        data.workoutDrafts = { 'p|dia': { active: true, values: {}, startedAt: w.Date.now() - 120000 } };
        localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(data));
        w.refreshAgendaState();
      }
      w.openWorkoutStudent('s0');
      w.selectWorkoutPlan('p');
      w.openWorkoutDay('dia');
      if (mode === 'treino-aberto') w.expandWorkoutExercises();
    }
    window.root = () => (wo ? d.querySelector('#workoutDayDialog .sheet') : d.scrollingElement);
    window.preparar = () => {
      let el = root();
      el.scrollTop = Math.min(150, (el.scrollHeight - el.clientHeight) / 4);
      return el.scrollTop;
    };
    window.teste = () => {
      const target = d.elementFromPoint(162, 548),
        bef = root().scrollTop;
      w.payloads.length = w.inspect = 0;
      const ini = performance.now();
      syncNativeAlarms();
      d.dispatchEvent(new Event('visibilitychange'));
      w.dispatchEvent(new Event('focus'));
      w.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
      const fim = performance.now(),
        depois = root().scrollTop;
      return {
        alarmes: w.payloads.length,
        consultas: w.inspect,
        substituido: !target.isConnected,
        ms: fim - ini,
        layout: performance.now() - fim,
        bef,
        depois,
      };
    };
  }, mode);
  await p.waitForTimeout(220);
  return { p, errors };
}
module.exports = cenario;

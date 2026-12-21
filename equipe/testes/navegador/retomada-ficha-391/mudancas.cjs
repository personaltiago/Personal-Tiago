'use strict';
const assert = require('node:assert/strict');
const { abrir, base, candidato, sha256: hash } = require('./base.cjs');
async function executar(browser, html, modo) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: 'America/Cuiaba',
    serviceWorkers: 'block',
  });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  try {
    await p.route('**/*', (r) =>
      r.request().url() === 'https://local.test/'
        ? r.fulfill({ contentType: 'text/html', body: html })
        : r.abort(),
    );
    await p.addInitScript(() => {
      const Real = Date;
      window.instante = +new Real('2026-12-18T23:58:00');
      window.Date = class extends Real {
        constructor(...args) {
          super(...(args.length ? args : [instante]));
        }
        static now() {
          return instante;
        }
      };
      window.avisos = [];
      window.Android = {
        syncLessonAlarms(json) {
          avisos.push(json);
          return true;
        },
        getAlarmStatus() {
          return '{}';
        },
      };
      const alunos = [
        { id: 'a', name: 'Aluno Rubi' },
        { id: 'b', name: 'Aluno Jade' },
      ].map((x) => ({ ...x, studentType: 'presencial', financeEnabled: false }));
      const exercicio = {
        id: 'e',
        catalogId: 'c1',
        name: 'Elevação Teste',
        sets: '3',
        reps: '10',
        load: '17 kg',
        rest: '60',
      };
      const dias = alunos.map((x, i) => ({
        id: 'p' + x.id,
        studentId: x.id,
        name: 'Plano ' + x.id,
        days: [
          {
            id: 'd',
            name: 'Treino ' + x.id,
            weekday: 5,
            exercises: [
              { ...exercicio, load: i ? '23 kg' : '17 kg' },
              { id: 'tempo', name: 'Prancha teste', sets: '2', reps: '30 s', load: '', rest: '60' },
            ],
          },
        ],
      }));
      const cat = [
        { id: 'c1', name: 'Elevação Teste', notes: 'Instrução âmbar', video: 'https://youtu.be/aaaaaaaaaaa' },
        {
          id: 'c2',
          name: 'Remada Teste',
          notes: 'Instrução turquesa',
          video: 'https://youtu.be/bbbbbbbbbbb',
        },
      ];
      localStorage.setItem(
        'agendaPersonalTL_v1',
        JSON.stringify({ students: alunos, lessons: [], workoutPlans: dias, exerciseCatalog: cat }),
      );
    });
    await p.goto('https://local.test/');
    await p.context().setOffline(true);
    await p.waitForFunction(() => typeof window.renderWorkoutDay === 'function');
    await p.waitForTimeout(300);
    const rows = await p.evaluate((modo) => {
      const chave = 'agendaPersonalTL_v1',
        rows = [];
      const exigir = (cond, msg) => {
        if (!cond) throw Error(modo + ' • ' + msg);
      };
      const ler = () => JSON.parse(localStorage.getItem(chave));
      const gravar = (data) => localStorage.setItem(chave, JSON.stringify(data));
      const selecionar = (id) => {
        openWorkoutStudent(id);
        selectWorkoutPlan('p' + id);
        openWorkoutDay('d');
      };
      const root = document.querySelector('#workoutDayContent');
      const dia = window.renderWorkoutDay,
        itens = window.workoutCatalogItems,
        busca = window.workoutSearchKey;
      if (modo === 'controle') {
        // Simula o defeito de reter o catálogo entre reaberturas.
        let antiga;
        window.renderWorkoutDay = function (...args) {
          window.workoutCatalogItems = function () {
            return (antiga ??= itens.call(this));
          };
          try {
            return dia.apply(this, args);
          } finally {
            window.workoutCatalogItems = itens;
          }
        };
      }
      showScreen('workouts');
      selecionar('a');
      function registrar(nome, alterar, positivo, negativo = [], validar = () => {}) {
        const data = ler(),
          ex = data.workoutPlans[0].days[0].exercises[0];
        alterar(data, ex, data.exerciseCatalog);
        gravar(data);
        const jsonAntes = localStorage.getItem(chave);
        avisos.length = 0;
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('focus'));
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
        const d = document;
        exigir(root.isConnected && d.querySelector('#workoutDayDialog.open'), nome + ' ficha invisível');
        const obs = [...root.querySelectorAll('textarea[id^="apObservation"]')];
        exigir(
          obs.length === 2 &&
            obs.every(
              (t) => t.labels?.length === 1 && t.labels[0].closest('section') === t.closest('section'),
            ),
          nome + ' observações',
        );
        for (const btn of root.querySelectorAll('[aria-controls^=apExerciseInstructions]')) {
          const alvo = d.getElementById(btn.getAttribute('aria-controls'));
          exigir(
            alvo && alvo.closest('.workout-exercise') === btn.closest('.workout-exercise'),
            nome + ' instruções',
          );
        }
        const marcacao = root.innerHTML.replace(/(apObservation|apExerciseInstructions)\d+/g, '$1#');
        for (const termo of positivo) exigir(marcacao.includes(termo), nome + ' faltou ' + termo);
        for (const termo of negativo) exigir(!marcacao.includes(termo), nome + ' sobrou ' + termo);
        validar(root, data);
        exigir(jsonAntes === localStorage.getItem(chave), nome + ' gravação imprevista');
        exigir(
          window.workoutCatalogItems === itens && window.workoutSearchKey === busca,
          nome + ' funções não restauradas',
        );
        const campos = [...root.querySelectorAll('input,select,textarea')].map((el) => [
          el.value,
          el.checked,
          el.disabled,
        ]);
        rows.push({
          nome,
          marcacao,
          campos,
          rest: d.getElementById('workoutRestCounter')?.textContent,
          avisos: [...avisos],
          dados: ler(),
        });
      }
      const nada = () => {};
      registrar('inicial', nada, ['Aluno Rubi', '17 kg', 'Instrução âmbar', 'aaaaaaaaaaa']);
      registrar(
        'renomear apenas o catálogo',
        (_, ex, cat) => {
          cat[0].name = 'Nome novo isolado';
        },
        ['Elevação Teste'],
        ['Instrução âmbar', 'aaaaaaaaaaa'],
      );
      registrar(
        'trocar vínculo',
        (_, ex, cat) => {
          ex.name = cat[1].name;
          ex.catalogId = 'c2';
        },
        ['Remada Teste', 'Instrução turquesa', 'bbbbbbbbbbb'],
        ['aaaaaaaaaaa'],
      );
      registrar(
        'editar séries e carga',
        (_, ex) => {
          ex.sets = '5';
          ex.load = '41 kg';
        },
        ['41 kg'],
        ['17 kg'],
        (r) => {
          exigir(/5\s*×\s*10/.test(r.textContent), 'séries desatualizadas');
        },
      );
      registrar(
        'substituir vídeo e instruções',
        (_, ex, cat) => {
          cat[1].video = 'https://youtu.be/ccccccccccc';
          cat[1].notes = 'Ajuste coral';
        },
        ['ccccccccccc', 'Ajuste coral'],
        ['bbbbbbbbbbb', 'Instrução turquesa'],
      );
      registrar(
        'remover vídeo',
        (_, ex, cat) => {
          cat[1].video = '';
        },
        ['Ajuste coral'],
        ['ccccccccccc'],
      );
      closeDialog('workoutStudentDialog');
      selecionar('b');
      registrar('trocar aluno', nada, ['Aluno Jade', '23 kg'], ['Aluno Rubi', '41 kg', 'Ajuste coral']);
      closeDialog('workoutStudentDialog');
      selecionar('a');
      registrar(
        'voltar ao primeiro aluno',
        nada,
        ['Aluno Rubi', '41 kg', 'Ajuste coral'],
        ['Aluno Jade', '23 kg'],
      );
      registrar(
        'substituir base local com os mesmos IDs',
        (data, ex, cat) => {
          data.students[0].name = 'Aluno Safira';
          cat[1].notes = 'Orientação nova base';
          ex.load = '36 kg';
        },
        ['Aluno Safira', '36 kg', 'Orientação nova base'],
        ['Aluno Rubi', '41 kg', 'Ajuste coral'],
      );
      registrar(
        'apelidos equivalentes e item removido da vitrine',
        (_, ex, cat) => {
          delete ex.catalogId;
          ex.name = ' ÂNGULO   exclusivo  ';
          cat[1].catalogRemoved = true;
          cat[1].aliases = ['angulo exclusivo', 'Ângulo Exclusivo'];
          cat[1].video = 'https://youtu.be/ddddddddddd';
        },
        ['Orientação nova base', 'ddddddddddd'],
      );
      registrar(
        'homônimos sem vínculo',
        (_, ex, cat) => {
          cat.push({
            id: 'c3',
            name: 'Angulo exclusivo',
            notes: 'outro homônimo',
            video: 'https://youtu.be/eeeeeeeeeee',
          });
        },
        ['36 kg'],
        ['Orientação nova base', 'outro homônimo', 'ddddddddddd', 'eeeeeeeeeee'],
      );
      registrar(
        'vínculo desambigua homônimos',
        (_, ex) => {
          ex.catalogId = 'c3';
        },
        ['outro homônimo', 'eeeeeeeeeee'],
        ['Orientação nova base', 'ddddddddddd'],
      );
      registrar(
        'instruções e vídeo próprios prevalecem',
        (_, ex) => {
          ex.notes = 'Prescrição exclusiva';
          ex.video = 'https://youtu.be/fffffffffff';
        },
        ['Prescrição exclusiva', 'fffffffffff'],
        ['outro homônimo', 'eeeeeeeeeee'],
      );
      const k = 'workout:pa:d|2026-12-18';
      function contador(esperado) {
        const lido = root.querySelector('.workout-countdown .timer-count')?.textContent;
        exigir(lido === esperado, 'cronômetro de treino: ' + lido + ' esperado ' + esperado);
      }
      registrar(
        'cronômetro de treino ativo',
        (data) => {
          const t = Date.now();
          data.lessonTimers = {
            [k]: {
              lessonId: 'workout:pa:d',
              date: '2026-12-18',
              studentId: 'a',
              planId: 'pa',
              dayId: 'd',
              standalone: true,
              startedAt: t - 60000,
              endAt: t + 3540000,
              duration: 60,
              native: true,
              notified: false,
            },
          };
          data.workoutDrafts = {
            'pa|d': { active: true, sessionId: 'sessao', timerKey: k, values: {}, startedAt: t - 60000 },
          };
        },
        ['Treino em andamento'],
        [],
        () => contador('59:00'),
      );
      instante += 10000;
      registrar(
        'cronômetro de série ativo',
        (data) => {
          data.workoutDrafts['pa|d'].seriesClock = {
            token: 'c',
            exerciseId: 'tempo',
            studentId: 'a',
            planId: 'pa',
            dayId: 'd',
            round: 1,
            part: '',
            groupId: '',
            sessionId: 'sessao',
            startedAt: Date.now() - 7000,
          };
        },
        [],
        [],
        (r) => {
          contador('58:50');
          exigir(
            r.querySelector('[data-time-clock][aria-pressed=true] [data-clock-value]')?.textContent === '7 s',
            'tempo da série incorreto',
          );
        },
      );
      instante += 10000;
      registrar(
        'descanso ativo',
        (data) => {
          data.workoutDrafts['pa|d'].seriesClock = null;
          data.workoutRest = {
            id: 'r',
            studentId: 'a',
            planId: 'pa',
            dayId: 'd',
            exerciseId: 'e',
            student: 'Aluno Safira',
            exercise: 'Remada Teste',
            seconds: 60,
            endAt: Date.now() + 45000,
            native: true,
            notified: false,
          };
        },
        [],
        [],
        () => {
          contador('58:40');
          updateWorkoutSessionLabels();
          exigir(
            document.getElementById('workoutRestCounter').textContent === '0:45',
            'descanso diferente de 45 s',
          );
        },
      );
      instante += 110000;
      registrar(
        'virada de dia com relógio ativo',
        (data) => {
          data.workoutRest = null;
        },
        ['Aluno Safira'],
        [],
        () => {
          exigir(new Date().getDate() === 19, 'data');
          contador('56:50');
        },
      );
      return rows;
    }, modo);
    assert.deepEqual(erros, []);
    return rows;
  } finally {
    await p.close();
  }
}
(async () => {
  const b = await abrir();
  try {
    const rows = await executar(b, base['professor.html'], 'original');
    await assert.rejects(
      executar(b, base['professor.html'], 'controle'),
      /controle • renomear apenas o catálogo sobrou Instrução âmbar/,
    );
    console.log('Controle negativo confirmado. Uma lista mantida entre desenhos exibiu instruções antigas.');
    const resultado = await executar(b, candidato(process.argv[2]), 'proposta');
    assert.equal(resultado.length, rows.length);
    for (const [i, r] of rows.entries()) {
      for (const k of Object.keys(r))
        assert.equal(hash(JSON.stringify(resultado[i][k])), hash(JSON.stringify(r[k])), r.nome + ' / ' + k);
      console.log('OK', i + 1, r.nome);
    }
    console.log('Total de estados equivalentes:', rows.length);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

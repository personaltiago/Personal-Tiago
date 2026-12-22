'use strict';
// Apoio dos testes da correção "agenda-horario-ocupado-pagamento": página real do professor no Chromium, dados fictícios, relógio
// fixo e nenhuma rede. O Android é uma ponte fictícia que guarda a agenda recebida; `toca` aplica a mesma regra do AlarmScheduler.
const path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), L = require(path.join(root, 'equipe/canonico/lib.cjs')); process.chdir(root);
const ARQUIVO = 'AgendaPersonal-Agenda-Horario-Ocupado-Pagamento-Para-Revisar.agenda.json', M = L.lerJson('equipe/canonico/manifesto.json');
const passo = M.pacotes.find(p => p.arquivo === 'AgendaPersonal-Professor-Troca-Treino-Aviso-Para-Revisar.agenda.json');
M.referencia = {arquivo: passo.arquivo, sha256: passo.sha256, versao_efetiva: passo.versao, sequencia_efetiva: passo.sequencia}; // base fixa: com a #365
const base = L.referenciaEfetiva(M), sem = base.files['professor.html'], com = L.aplicarCorrecao(base, L.lerJson(ARQUIVO)).files['professor.html'];
const AGORA = '2026-12-22T10:00:00-04:00'; // terça-feira

const aluno = (id, name, extra = {}) => ({id, name, studentType: 'presencial', phone: '69 90000-0000', location: '', notes: '', photoDataUrl: '', financeEnabled: false, startDate: '', dueDate: '', monthlyValue: '', paymentReminderDays: 3, trainingDocuments: [], importedTrainingProfile: null, ...extra});
const mensal = (dueDate, extra = {}) => ({financeEnabled: true, startDate: '2026-08-01', dueDate, monthlyValue: '240', ...extra});
const aula = (id, studentId, dias, time, date, extra = {}) => ({id, studentId, date, time, duration: 60, type: 'Presencial', location: '', lead: 15, repeat: dias ? 'weekly' : 'none', repeatDays: dias || [], notes: '', ...extra});
const estado = (students, lessons, extra = {}) => ({students, lessons, occurrenceStatus: {}, dismissedMakeups: {}, payments: [], history: [{id: 'h1', at: '2026-12-01T12:00:00.000Z', text: 'Registro antigo'}], workoutPlans: [], trainerProfile: {name: 'Professor Teste', subtitle: 'Personal', cref: ''}, ...extra});

// Agenda do aparelho, vista pelas funções do próprio app: "2026-12-23 17:45 jes". 25 dias: até 15/01/2027, o vencimento seguinte
// (depois dele o celular já recebe as aulas em pausa, regra da 1.12.363).
const agenda = (pg, dias = 25, de = '2026-12-22') => pg.evaluate(([de, dias]) => occurrences(parseDate(de), dias).filter(o => o.status !== 'cancelada').map(o => o.date + ' ' + o.lesson.time + ' ' + (o.lesson.studentId || o.lesson.guestName)), [de, dias]);
const doAluno = (lista, sid) => lista.filter(x => x.endsWith(' ' + sid));
// O que tocaria no celular: última agenda recebida pelo Android, sem as aulas canceladas e realizadas (regra do AlarmScheduler).
const toca = (pg, dias = 25, de = '2026-12-22') => pg.evaluate(([de, dias]) => {
  const p = __android.at(-1), out = []; if (new Set(p.lessons.map(l => l.id)).size !== p.lessons.length) return ['ID REPETIDO'];
  if (p.lessons.some(l => !l.id || l.repeat === 'weekly' && !l.repeatDays?.length)) return ['AULA QUE O ANDROID RECUSA'];
  for (let i = 0; i < dias; i++) { const d = parseDate(de); d.setDate(d.getDate() + i); const data = iso(d);
    for (const l of p.lessons) if ((l.repeat === 'weekly' ? data >= l.date && l.repeatDays.includes(d.getDay()) : l.date === data) && !['cancelada', 'realizada'].includes(p.occurrenceStatus[l.id + '|' + data])) out.push(data + ' ' + l.time + ' ' + (l.studentId || l.guestName)); }
  return out.sort();
}, [de, dias]);
const guardado = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('agendaPersonalTL_v1')));
const aviso = pg => pg.evaluate(() => { const d = document.getElementById('apHorarioVolta'); return d?.classList.contains('open') ? d.innerText.replace(/\s*\n\s*/g, ' | ').trim() : null; });
const recado = pg => pg.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : null; });
const cartao = pg => pg.evaluate(() => { showScreen('dashboard'); return document.getElementById('apHorarioPendente')?.innerText.replace(/\s*\n\s*/g, ' | ').trim() || null; });
const historico = async pg => (await guardado(pg)).history.map(h => h.text);
const semIds = valor => JSON.parse(JSON.stringify(valor, (k, v) => k === 'id' && typeof v === 'string' && /^[a-z0-9]{12,}$/.test(v) ? '#' : v));

async function iniciar({escala = 1} = {}) {
  const nav = await chromium.launch({args: ['--no-sandbox', '--lang=pt-BR'], env: {...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR'}}), erros = [];
  async function abrir(body, dados, {agora = AGORA, largura = 390, altura = 844, local = {}, contexto, preparar} = {}) {
    const ctx = contexto || await nav.newContext({viewport: {width: largura, height: altura}, isMobile: true, hasTouch: true, deviceScaleFactor: escala, timezoneId: 'America/Cuiaba', locale: 'pt-BR'}), pg = await ctx.newPage(); pg.setDefaultTimeout(9000);
    pg.on('pageerror', e => erros.push(e.message)); pg.on('console', m => { if (m.type() === 'warning' && /Horário ocupado/.test(m.text())) erros.push('falha contida: ' + m.text()); });
    pg.dialogos = []; pg.aceitar = true; pg.on('dialog', d => { pg.dialogos.push(d.message()); return pg.aceitar ? d.accept() : d.dismiss(); });
    await pg.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({contentType: 'text/html', body}) : r.abort());
    await pg.addInitScript(([dados, local, dia]) => {
      if (dados && !localStorage.getItem('agendaPersonalTL_v1')) { localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(dados)); for (const [k, v] of Object.entries(local)) localStorage.setItem(k, v); }
      if (!localStorage.getItem('agendaPagamentoPendenteAviso_v1')) localStorage.setItem('agendaPagamentoPendenteAviso_v1', dia); // o aviso diário de vencidos tem teste próprio
      if (!localStorage.getItem('agendaAutoArchive_v1')) localStorage.setItem('agendaAutoArchive_v1', JSON.stringify({since: '2026-11-01', backlogAsked: true}));
      window.__android = []; window.Android = {syncLessonAlarms: j => { window.__android.push(JSON.parse(j)); return true; }};
      window.APaccounts = {isTeacher: () => true, teacherUid: () => '', stage() {}, refreshPreview() {}, knownAreas: () => [], status: () => null, retry() {}};
    }, [dados, local, agora.slice(0, 10)]);
    if (preparar) await preparar(pg);
    await pg.clock.install({time: new Date(agora)});
    await pg.goto('http://localhost/', {waitUntil: 'domcontentloaded', timeout: 60000}); await pg.clock.pauseAt(new Date(Date.parse(agora) + 60000)); // daqui em diante o relógio só anda com runFor
    return pg;
  }
  // Nova aula semanal pela tela "Nova aula", a partir de uma data. Devolve o recado do app.
  const criarAula = async (pg, sid, diaSemana, hora, data) => {
    await pg.evaluate(([sid, dia, hora, data]) => { const $ = i => document.getElementById(i), muda = e => e.dispatchEvent(new Event('change', {bubbles: true})); openLessonAt(data, hora, 60);
      $('lessonStudent').value = sid; muda($('lessonStudent')); $('lessonRepeat').value = 'weekly'; muda($('lessonRepeat'));
      document.querySelectorAll('#lessonForm input[type=checkbox]').forEach(x => { if (/^[0-6]$/.test(x.value)) x.checked = x.value === String(dia); }); $('lessonForm').requestSubmit(); }, [sid, diaSemana, hora, data]);
    await pg.clock.runFor(200); return recado(pg);
  };
  const editarAula = async (pg, id, campos) => { await pg.evaluate(([id, campos]) => { openEditLesson(id); for (const [k, v] of Object.entries(campos)) document.getElementById(k).value = v; document.getElementById('lessonForm').requestSubmit(); }, [id, campos]); await pg.clock.runFor(200); return recado(pg); };
  const reabrir = async pg => { await pg.reload({waitUntil: 'domcontentloaded'}); await pg.evaluate(() => new Promise(r => globalThis.APBackupRestoring === true ? addEventListener('ap-backup-ready', r, {once: true}) : r())); await pg.clock.runFor(1500); };
  // "Marcar pago" na tela Financeiro, pelo botão.
  const pagar = async (pg, sid) => {
    await pg.evaluate(sid => { showScreen('finance'); setFinanceView(financeStatus(studentById(sid)).kind === 'overdue' ? 'overdue' : 'current'); }, sid); await pg.clock.runFor(300);
    await pg.locator(`.finance-card[data-student-id="${sid}"] button`, {hasText: 'Marcar pago'}).tap(); await pg.clock.runFor(300);
  };
  const item = (pg, id) => pg.locator(`#apHorarioVolta [data-hv-item="${id}"]`);
  const botao = async (pg, id, acao) => { await item(pg, id).locator(`[data-hv="${acao}"]`).first().tap(); await pg.clock.runFor(300); };
  const outroHorario = async (pg, id, dia, hora) => {
    if (!await item(pg, id).locator('form').count()) await botao(pg, id, 'outro');
    const campo = item(pg, id).locator('[name="dia"]'); if (dia !== null) await (await campo.evaluate(e => e.tagName) === 'SELECT' ? campo.selectOption(dia) : campo.fill(dia));
    await item(pg, id).locator('[name="hora"]').fill(hora); const situacao = await item(pg, id).locator('.ap-hv-estado').innerText();
    await item(pg, id).locator('button[type="submit"]').tap(); await pg.clock.runFor(300); return situacao;
  };
  return {nav, erros, abrir, reabrir, pagar, criarAula, editarAula, item, botao, outroHorario};
}

// Cada cena abre a própria página. Rodam três por vez; a saída sai na ordem do arquivo.
function placar() {
  const cenas = []; let total = 0, falhas = 0;
  return {cena: (nome, f) => cenas.push({nome, f, linhas: []}), async rodar(filtro, parte) {
    const [p, de] = (parte || '1/1').split('/').map(Number), fila = cenas.filter((c, i) => (!filtro || c.nome.startsWith(filtro)) && i % de === p - 1), todas = [...fila];
    await Promise.all((de > 1 ? [0, 1] : [0, 1, 2]).map(async () => { for (let c; (c = fila.shift());) {
      const conferir = (nome, obtido, esperado = true) => { total++; const ok = JSON.stringify(obtido) === JSON.stringify(esperado); if (!ok) falhas++;
        c.linhas.push((ok ? 'OK     ' : 'FALHOU ') + nome + (ok ? '' : '\n         obtido   ' + JSON.stringify(obtido) + '\n         esperado ' + JSON.stringify(esperado))); return ok; };
      try { await c.f(conferir); } catch (e) { conferir('a cena terminou sem erro', String(e.stack || e).slice(0, 600), ''); }
    } }));
    for (const c of todas) console.log('\n' + c.nome + '\n' + c.linhas.join('\n'));
    return {total, falhas};
  }};
}
module.exports = {root, L, base, sem, com, ARQUIVO, AGORA, aluno, mensal, aula, estado, agenda, doAluno, toca, guardado, aviso, recado, cartao, historico, semIds, iniciar, placar};

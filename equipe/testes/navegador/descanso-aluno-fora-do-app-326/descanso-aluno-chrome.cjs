'use strict';
// Teste no Chrome do 1.12.326 (descanso do aluno avisa fora do app), com o 1.12.325 como comparação. Sozinho: lê os pacotes
// da raiz e serve a página real do aluno num servidor local. Aluno, treino e ponte Android FICTÍCIOS (a ponte só registra as
// chamadas). Sair/voltar do app é simulado pelo evento visibilitychange. O toque real com a tela bloqueada só se confere no aparelho.
// Uso: node equipe/testes/navegador/descanso-aluno-fora-do-app-326/descanso-aluno-chrome.cjs
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..');
const P326 = 'AgendaPersonal-1.12.326-Descanso-Aluno-Fora-Do-App-Para-Revisar.agenda.json';
const P325 = 'AgendaPersonal-1.12.325-Treino-Em-Dupla-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };

const androidFalso = () => {
  const r = window.__ponte = {start: [], cancel: []};
  window.Android = {startStudentRest: (deadline, texto) => { r.start.push({deadline, texto}); return true; }, cancelStudentRest: d => { r.cancel.push(d); }};
};
const exercicio = n => ({id: 'e' + n, name: n === 0 ? 'Agachamento' : 'Exercício ' + n, muscles: 'Glúteo', rows: [{reps: '12', load: null, rest: 60}]});
const AREA = {enabled: true, plans: [{id: 'p1', name: 'Ficha', organization: 'week', days: [{id: 'd0', name: 'Glúteo', weekday: 1, exercises: [exercicio(0), exercicio(1)]}]}]};

(async () => {
  const pacote = f => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
  const p326 = pacote(P326), p325 = pacote(P325);
  conferir('versão e sequência', p326.version === '1.12.326' && p326.sequence === 432 && !('agendaSignature' in p326));
  conferir('só index.html muda', Object.keys(p325.files).every(f => f === 'index.html' || p326.files[f] === p325.files[f]));
  const g = require(path.join(RAIZ, 'tools/gerar-descanso-aluno-fora-do-app-1.12.326.cjs'));
  conferir('index.html = 1.12.325 + só o bloco novo', p326.files['index.html'].replace(g.JS, '') === p325.files['index.html']);

  const paginas = {'/326.html': p326.files['index.html'], '/325.html': p325.files['index.html']};
  const servidor = http.createServer((req, res) => {
    const corpo = paginas[req.url.split('?')[0]];
    if (corpo === undefined) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(corpo);
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [];
  const abrir = async (url, rotulo, {android = true, papel = 'student'} = {}) => {
    const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
    const pg = await ctx.newPage();
    await pg.clock.install({time: new Date('2026-12-07T09:00:00-04:00')});
    pg.on('pageerror', e => erros.push(rotulo + ': ' + e.message));
    if (android) await pg.addInitScript(androidFalso);
    await pg.addInitScript(() => { let oculto = false; Object.defineProperty(document, 'hidden', {configurable: true, get: () => oculto});
      Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => oculto ? 'hidden' : 'visible'});
      window.__visivel = v => { oculto = !v; document.dispatchEvent(new Event('visibilitychange')); }; });
    await pg.goto(BASE + url); await pg.clock.runFor(800);
    // Aluno com um treino iniciado e o descanso de 60 s do Agachamento começando agora.
    await pg.evaluate(([area, papel]) => {
      window.__AP_STUDENT_CONTEXT = {role: papel, storageId: 'aluno-teste', area};
      window.dispatchEvent(new Event('ap-student-ready'));
      const id = APStudentModel.workouts(area)[0].id; exActiveId = id; exIndex = 0;
      const store = exStore(); store.active[id] = {startedAt: Date.now(), loads: {}, done: {}, lastExercise: null, id};
      store.active[id].restUntil = Date.now() + 60000; exSave(store);
    }, [AREA, papel]);
    await pg.clock.runFor(700);
    return {ctx, pg};
  };
  const estado = pg => pg.evaluate(() => { const s = exStore().active[exActiveId]; return {ponte: window.__ponte, until: s?.restUntil, cue: s?.workoutAudioCue, agendado: window.APStudentRestNative?.agendado?.() ?? null}; });

  // ---------------------------------------------------------------- A. Sai do app e volta antes do fim
  {
    const {ctx, pg} = await abrir('/326.html', 'aluno 326');
    let e = await estado(pg);
    conferir('com o app aberto: nenhum alarme nativo (o som do app cuida)', e.ponte.start.length === 0 && e.cue && e.cue.end === false, JSON.stringify(e.cue));
    await pg.evaluate(() => __visivel(false)); e = await estado(pg);
    conferir('ao sair do app: agenda o aviso nativo para o fim do descanso', e.ponte.start.length === 1 && e.ponte.start[0].deadline === e.until && e.ponte.start[0].texto === 'Volte ao treino · Agachamento', JSON.stringify(e.ponte.start));
    conferir('ao sair do app: o som do app fica marcado como já avisado (não toca atrasado)', e.cue.end === true && e.agendado?.deadline === e.until);
    await pg.evaluate(() => __visivel(false)); e = await estado(pg);
    conferir('sair de novo sem voltar não agenda duas vezes', e.ponte.start.length === 1);
    await pg.clock.runFor(20000);
    await pg.evaluate(() => __visivel(true)); e = await estado(pg);
    conferir('voltar antes do fim: cancela o aviso nativo e devolve o fim ao som do app', e.ponte.cancel.length === 1 && e.ponte.cancel[0] === e.until && e.cue.end === false && e.agendado === null);
    await pg.clock.runFor(41000); e = await estado(pg);
    conferir('com o app aberto no fim: o som do app marca o fim (toca uma vez, sem alarme nativo)', e.cue.end === true && e.ponte.start.length === 1, JSON.stringify(e.cue));
    await ctx.close();
  }
  // ---------------------------------------------------------------- B. Sai do app e só volta depois do fim
  {
    const {ctx, pg} = await abrir('/326.html', 'aluno 326 b');
    await pg.evaluate(() => __visivel(false));
    await pg.clock.runFor(90000);
    await pg.evaluate(() => __visivel(true)); await pg.clock.runFor(1500);
    const e = await estado(pg);
    conferir('voltar depois do fim: não cancela (o nativo já tocou) e o som do app não toca atrasado', e.ponte.start.length === 1 && e.ponte.cancel.length === 0 && e.cue.end === true && e.agendado === null, JSON.stringify(e));
    await ctx.close();
  }
  // ---------------------------------------------------------------- C. Onde não deve fazer nada
  {
    const {ctx, pg} = await abrir('/326.html', 'sem android', {android: false});
    await pg.evaluate(() => __visivel(false)); const e = await estado(pg);
    conferir('sem a ponte Android (iPhone/navegador): nada muda', !e.ponte && e.cue.end === false, JSON.stringify(e.cue));
    await ctx.close();
  }
  {
    const {ctx, pg} = await abrir('/326.html', 'professor', {papel: 'teacher'});
    await pg.evaluate(() => __visivel(false)); const e = await estado(pg);
    conferir('fora do papel de aluno: não agenda nada', e.ponte.start.length === 0);
    await ctx.close();
  }
  // ---------------------------------------------------------------- D. Comparação: 1.12.325 (antes) não avisava fora do app
  {
    const {ctx, pg} = await abrir('/325.html', 'aluno 325');
    await pg.evaluate(() => __visivel(false)); const e = await estado(pg);
    conferir('1.12.325 (antes): ao sair do app, nenhum aviso nativo era agendado', e.ponte.start.length === 0);
    await ctx.close();
  }

  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await navegador.close(); servidor.close();
  console.log(`\n${ok} ok, ${falhas} falha(s).`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

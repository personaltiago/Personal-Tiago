'use strict';
// 1.12.425: os treinos já enviados voltam da conta em outro aparelho. Site do aluno montado como na publicação, aluno fictício, sem rede; a conta é simulada em
// memória e as páginas usam o código real (envio pela ponte, bloco ap-treinos-da-conta, telas). As regras e a consulta são provadas em firebase/security/test/treinos-da-conta.test.cjs.
// Controle: a 1.12.423, onde o celular novo abre com o histórico vazio. Uso: node …/treinos-da-conta-chrome.cjs [pacote] [--telas=<pasta>]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(root, 'site-aluno/montar.cjs')), args = process.argv.slice(2);
const TELAS = args.find(a => a.startsWith('--telas='))?.slice(8); if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const pacote = n => path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json')));
const site = p => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(p, d); return d; };
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 700))); };
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', U = 'uid-ficticio', V = 'uid-outro', FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';
const FICHA = [{id: 'f1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: ['Agachamento', 'Remada'].map((name, i) => ({id: 'e' + i, name, muscles: 'Geral', rows: [{reps: '10', load: 20, rest: 60}]}))}]}];
const val = v => typeof v === 'boolean' ? {booleanValue: v} : {stringValue: String(v)}, campos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
const novaConta = () => new Map([U, V].map(u => ['usuarios/' + u, campos({perfil: 'aluno', professorId: T, ativo: true, nome: 'Aluno Fictício'})]));
const DIA = 86400000, treino = (n, extra = {}) => ({id: 'f1~d1', startedAt: Date.now() - (n + 3) * DIA, finishedAt: Date.now() - (n + 3) * DIA + 3000000, durationMs: 3000000, workoutName: 'Treino A', intensity: 'Moderada', comment: '', incomplete: false, exerciseRecords: [{exerciseId: 'e0', name: 'Agachamento', sets: 1, reps: '10', targets: ['10'], loads: [40 + n], done: [true], ...extra}]});
let serie = 0; const guarda = (conta, uid, w, em) => conta.set('usuarios/' + uid + '/sessoes/' + (++serie).toString(16).padStart(64, '0'), campos({uid, professorId: T, recordKey: 'k' + serie, receivedAt: new Date(em || w.finishedAt + 1000).toISOString(), json: JSON.stringify({workout: w})}));

async function celular(br, dir, conta, {uid = U, foto = '', antes, area = true, modo = {}} = {}) {
  const log = {consultas: 0, lidos: 0, envios: 0}, ctx = await br.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', deviceScaleFactor: TELAS ? 2 : 1}), page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 200)));
  await page.route('**/*', async r => {
    const q = r.request(), u = new URL(q.url());
    if (u.hostname === 'firestore.googleapis.com') {
      const H = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*,authorization,content-type', 'access-control-allow-methods': '*'}, J = (status, o) => r.fulfill({status, headers: H, contentType: 'application/json', body: JSON.stringify(o)});
      const k = decodeURIComponent(u.pathname).split('/documents/')[1] || '', m = q.method(), doc = n => ({name: 'projects/p/databases/(default)/documents/' + n, fields: conta.get(n), updateTime: '2026-12-30T00:00:00Z'});
      if (m === 'OPTIONS') return J(200, {});
      if (k.endsWith(':runQuery')) {
        log.consultas++; if (modo.falha) return J(503, {}); if (modo.espera) await modo.espera;
        const s = q.postDataJSON().structuredQuery, pre = k.slice(0, -9) + '/sessoes/', ord = n => conta.get(n).receivedAt.stringValue + '|' + n, at = s.startAt;
        const lim = at && at.values[0].stringValue + (at.values[1] ? '|' + at.values[1].referenceValue.split('/documents/')[1] : '');
        const docs = [...conta.keys()].filter(n => n.startsWith(pre)).sort((a, b) => ord(a) < ord(b) ? -1 : 1).filter(n => !at || (at.before ? ord(n) >= lim : ord(n) > lim)).slice(0, s.limit);
        log.lidos += docs.length; return J(200, docs.length ? docs.map(n => ({document: doc(n)})) : [{readTime: 'x'}]);
      }
      if (m === 'GET') { if (conta.has(k)) return J(200, doc(k)); if (k.split('/').length % 2) return J(200, {documents: [...conta.keys()].filter(x => x.startsWith(k + '/') && !x.slice(k.length + 1).includes('/')).map(doc)}); return J(404, {}); }
      const f = (q.postDataJSON() || {}).fields; if (m === 'POST') { log.envios++; const n = k + '/' + u.searchParams.get('documentId'); if (conta.has(n)) return J(409, {}); conta.set(n, f); return J(200, doc(n)); }
      conta.set(k, f); return J(200, doc(k));
    }
    if (u.hostname !== 'localhost') return r.abort();
    const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : r.fulfill({status: 404, body: ''});
  });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForFunction(() => window.APstudentUI && window.APStudentFinish, null, {timeout: 60000});
  await page.evaluate(({plans, uid, foto, area, antes}) => {
    window.__avisos = []; const t0 = toast; toast = m => { window.__avisos.push(m); return t0(m); };
    window.__entra = (id) => {
      const tok = 'x.' + btoa(JSON.stringify({user_id: id, sub: id})).replace(/=/g, '') + '.assinatura-de-teste-0123456789';
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: id, profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: area, studentId: 's1', profile: {name: 'Aluno Fictício', photo: foto}, plans}};
      window.APaccounts = {...window.APaccounts, context: () => ({storageId: id}), isTeacher: () => false, getPhotoToken: async () => tok};
      dispatchEvent(new Event('ap-account-changed')); APstudentUI.activate();
    };
    __entra(uid); if (antes) { const d = exStore(); Object.assign(d, antes); APstudentStorage.setItem(exStorageKey(), JSON.stringify(d)); }
    dispatchEvent(new Event('ap-student-ready'));
  }, {plans: FICHA, uid, foto, area, antes});
  return {ctx, page, log, erros, modo};
}
const olha = page => page.evaluate(() => ({n: exStore().history.length, h: exStore().history, ativos: exStore().active, pet: exStore().mascot, foto: savedProfilePhoto(), avisos: window.__avisos}));
const calmo = page => page.waitForTimeout(2500);
const tela = (page, nome) => TELAS ? page.screenshot({path: path.join(TELAS, nome + '.png')}) : null;
const feitos = async page => { await page.evaluate(() => { wsTab = 'done'; route('workouts'); }); await page.waitForTimeout(300); return page.evaluate(() => [...document.querySelectorAll('#wsCards .ap-history-card')].filter(e => e.getBoundingClientRect().height).length); };

const casos = {
  async 'troca de celular'(br, velho, novo) {
    const conta = novaConta(), a = await celular(br, novo, conta);
    await a.page.evaluate(() => { openExerciseHub(workoutsForProfile()[0].id); beginExerciseWorkout(); const d = exStore(), s = d.active[exActiveId]; s.startedAt -= 30 * 60000; s.loads = {0: [33], 1: [27.5]}; s.done = {0: [true], 1: [true]}; exSave(d); finishExerciseWorkout(); });
    await a.page.selectOption('#exFinishIntensity', 'Moderada'); await a.page.tap('#exFinishConfirm'); await calmo(a.page);
    const x = await olha(a.page); ver('celular antigo: o treino é salvo e enviado', x.n === 1 && a.log.envios === 1, a.log);
    const c = await celular(br, velho, conta); await calmo(c.page); ver('controle, 1.12.423: no celular novo o histórico abre vazio', (await olha(c.page)).n === 0); ver('controle, 1.12.423: a tela de treinos feitos fica sem nenhum', await feitos(c.page) === 0); await tela(c.page, 'antes');
    const b = await celular(br, novo, conta, {foto: FOTO}); await calmo(b.page); const y = await olha(b.page), r = y.h[0] || {};
    ver('celular novo: o treino voltou', y.n === 1 && r.startedAt === x.h[0].startedAt && r.finishedAt === x.h[0].finishedAt, y);
    ver('celular novo: com as cargas, a intensidade e o nome', JSON.stringify(r.exerciseRecords?.map(e => e.loads)) === '[[33],[27.5]]' && r.intensity === 'Moderada' && r.workoutName === x.h[0].workoutName, r);
    ver('celular novo: não reenvia o que veio da conta', b.log.envios === 0, b.log); ver('celular novo: avisa uma vez', y.avisos.filter(m => /trazido da sua conta/.test(m)).length === 1, y.avisos);
    ver('celular novo: o pet não ganha pontos pelo treino que voltou', !y.pet || y.pet.xp === 0, y.pet); ver('celular novo: a foto vem pela ficha publicada, sem este bloco', y.foto === FOTO);
    ver('celular novo: aparece em treinos feitos', await feitos(b.page) === 1); await tela(b.page, 'depois');
    await b.page.evaluate(() => route('history')); await b.page.waitForTimeout(1200); const ev = await b.page.evaluate(() => document.getElementById('historyScreen').innerText); ver('celular novo: a Evolução mostra o exercício', /Agachamento|1 treino|33/.test(ev), ev); await tela(b.page, 'evolucao');
    ver('sem erro de JavaScript', !a.erros.length && !b.erros.length, [a.erros, b.erros]);
  },
  async 'juntar sem perder'(br, velho, novo) {
    const conta = novaConta(), comum = treino(1), daqui = treino(0, {name: 'Só daqui'}); for (const w of [comum, treino(2), treino(5)]) guarda(conta, U, w);
    const pet = {schema: 1, species: 'cat', name: 'Mimi', goal: 3, xp: 700, coins: 50}, emCurso = {'f1~d1': {startedAt: Date.now() - 600000, loads: {0: [55]}, done: {0: [false]}, lastExercise: null}};
    const b = await celular(br, novo, conta, {antes: {history: [daqui, {...comum, marcaLocal: 1, seriesSeconds: 9}], active: emCurso, mascot: pet}}); await calmo(b.page); const y = await olha(b.page);
    ver('junta os dois lados sem repetir', y.n === 4, y.n); ver('em ordem, do mais novo para o mais antigo', y.h.every((r, i) => !i || y.h[i - 1].finishedAt >= r.finishedAt));
    ver('o registro que já existia aqui não é trocado', y.h.filter(r => r.marcaLocal === 1).length === 1); ver('o treino em andamento fica igual', JSON.stringify(y.ativos) === JSON.stringify(emCurso), y.ativos);
    ver('o pet fica igual', y.pet?.xp === 700 && y.pet?.coins === 50 && y.pet?.name === 'Mimi', y.pet);
    const antes = b.log.consultas; await b.page.evaluate(() => { for (let i = 0; i < 5; i++) document.dispatchEvent(new Event('visibilitychange')); APTreinosDaConta.buscar(); }); await calmo(b.page); ver('voltar ao app várias vezes não consulta a conta de novo', b.log.consultas === antes, b.log);
    guarda(conta, U, treino(-2), Date.now() - 1000); await b.page.evaluate(() => dispatchEvent(new Event('online'))); await calmo(b.page); const z = await olha(b.page);
    ver('segundo aparelho: o treino novo chega', z.n === 5, z.n); ver('segundo aparelho: chega sem novo aviso', z.avisos.filter(m => /da sua conta/.test(m)).length === 1, z.avisos);
  },
  async 'cardio e volume'(br, velho, novo) {
    const conta = novaConta(); guarda(conta, U, treino(1, {name: 'Esteira', reps: '20 min', targets: ['20 min'], loads: [null], performedSeconds: 1500, goalSeconds: 1200})); for (let n = 2; n < 122; n++) guarda(conta, U, treino(n));
    const b = await celular(br, novo, conta); await calmo(b.page); const y = await olha(b.page); ver('121 treinos em três páginas', y.n === 121 && b.log.consultas === 3, [y.n, b.log]); ver('aviso com a quantidade', y.avisos.includes('121 treinos seus foram trazidos da sua conta.'), y.avisos);
    ver('o cardio volta com o tempo na tela', await feitos(b.page) === 121 && /Esteira 25/.test(await b.page.evaluate(() => document.querySelector('#wsCards').innerText)));
    guarda(conta, U, treino(-2), Date.now() - 1000); const lidos = b.log.lidos; await b.page.evaluate(() => dispatchEvent(new Event('online'))); await calmo(b.page);
    // 48 horas de folga para relógio atrasado: relê os dois ou três últimos, não os 121
    ver('depois da primeira vez, lê só os últimos', (await olha(b.page)).n === 122 && b.log.lidos - lidos <= 4, b.log.lidos - lidos);
  },
  async 'falhas'(br, velho, novo) {
    const conta = novaConta(); guarda(conta, U, treino(1)); const modo = {falha: true}, b = await celular(br, novo, conta, {modo}); await calmo(b.page); let y = await olha(b.page);
    ver('conta fora do ar: nada muda e nenhum aviso', y.n === 0 && !y.avisos.length && !b.erros.length, [y, b.erros]); modo.falha = false; await b.page.evaluate(() => dispatchEvent(new Event('online'))); await calmo(b.page); ver('quando volta, os treinos chegam', (await olha(b.page)).n === 1);
    const c = await celular(br, novo, conta, {area: false}); await calmo(c.page); ver('aluno sem acesso liberado: não consulta', c.log.consultas === 0);
    // Aparelho sem espaço: o que existia fica, e nada quebra.
    const d = await celular(br, novo, conta, {modo: {falha: true}, antes: {history: [treino(9)], active: {}}}); await calmo(d.page);
    await d.page.evaluate(() => { const s = APstudentStorage; window.APstudentStorage = {...s, setItem() { throw Error('cheio'); }}; }).catch(() => {}); d.modo.falha = false; await d.page.evaluate(() => dispatchEvent(new Event('online'))); await calmo(d.page); y = await olha(d.page); ver('sem espaço: o histórico que existia fica inteiro', y.n === 1 && y.h[0].exerciseRecords[0].loads[0] === 49 && d.log.consultas > 1 && !d.erros.length, [y.n, d.erros]);
  },
  async 'troca de conta'(br, velho, novo) {
    const conta = novaConta(); guarda(conta, U, treino(1)); guarda(conta, V, treino(2)); guarda(conta, V, treino(3)); let solta; const modo = {espera: new Promise(r => { solta = r; })}, b = await celular(br, novo, conta, {modo}); await b.page.waitForTimeout(1200);
    ver('a consulta da primeira conta está no meio', b.log.consultas === 1, b.log); await b.page.evaluate(v => { __entra(v); dispatchEvent(new Event('ap-student-ready')); }, V); solta(); await calmo(b.page); let y = await olha(b.page);
    ver('outra conta entra no meio: só recebe os treinos dela', y.n === 2 && y.h.every(r => [42, 43].includes(r.exerciseRecords[0].loads[0])), y.h); await b.page.evaluate(v => { __entra(v); }, U); y = await olha(b.page); ver('a primeira conta não ficou com treino da outra', y.h.every(r => r.exerciseRecords[0].loads[0] === 41), y.h);
  },
};
(async () => {
  const novoP = path.resolve(args.find(a => a.endsWith('.agenda.json')) || pacote(425)), velho = site(pacote(423)), novo = site(novoP), br = await chromium.launch({args: ['--no-sandbox']});
  const r = await Promise.allSettled(Object.entries(casos).map(([n, f]) => f(br, velho, novo).catch(e => { throw Error(n + ': ' + e.message); })));
  for (const x of r) if (x.status === 'rejected') ver('caso completo', false, x.reason.message);
  await br.close(); for (const d of [velho, novo]) fs.rmSync(d, {recursive: true});
  console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

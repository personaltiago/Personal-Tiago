'use strict';
// 1.12.426: o pet do aluno vai junto na troca de celular. Site montado como na publicação, aluno fictício, sem rede, conta simulada em memória; páginas e telas reais.
// As regras e a gravação são provadas em firebase/security/test/pet-na-conta.test.cjs; a junção, em equipe/testes/pet-na-conta/juntar.test.cjs.
// Controle: a 1.12.425, onde o celular novo abre sem pet. Uso: node …/pet-na-conta-chrome.cjs [pacote] [--telas=<pasta>]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(root, 'site-aluno/montar.cjs')), args = process.argv.slice(2);
const TELAS = args.find(a => a.startsWith('--telas='))?.slice(8); if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const pacote = n => path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json')));
const site = p => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(p, d); return d; };
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 700))); };
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', U = 'uid-ficticio', V = 'uid-outro';
const FICHA = [{id: 'f1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: ['Agachamento', 'Remada'].map((name, i) => ({id: 'e' + i, name, muscles: 'Geral', rows: [{reps: '10', load: 20, rest: 60}]}))}]}];
const campos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'boolean' ? {booleanValue: v} : {stringValue: String(v)}]));
let relogio = 0; const novaConta = () => { const m = new Map(); for (const u of [U, V]) m.set('usuarios/' + u, {fields: campos({perfil: 'aluno', professorId: T, ativo: true, nome: 'Aluno Fictício'}), t: 't' + (++relogio)}); return m; };
const petDe = (conta, uid = U) => { const d = conta.get('usuarios/' + uid + '/pet/atual'); return d && JSON.parse(d.fields.json.stringValue); };

async function celular(br, dir, conta, {uid = U, antes, visivel, modo = {}} = {}) {
  const log = {leu: 0, gravou: 0, recusou: 0}, ctx = await br.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', deviceScaleFactor: TELAS ? 2 : 1}), page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 200)));
  await page.route('**/*', async r => {
    const q = r.request(), u = new URL(q.url());
    if (u.hostname === 'firestore.googleapis.com') {
      const H = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*,authorization,content-type', 'access-control-allow-methods': '*'}, J = (status, o) => r.fulfill({status, headers: H, contentType: 'application/json', body: JSON.stringify(o)});
      const k = decodeURIComponent(u.pathname).split('/documents/')[1] || '', m = q.method(), doc = n => ({name: 'projects/p/databases/(default)/documents/' + n, fields: conta.get(n).fields, updateTime: conta.get(n).t});
      if (m === 'OPTIONS') return J(200, {}); if (u.pathname.endsWith(':runQuery')) return J(200, [{readTime: 'x'}]);
      if (k.endsWith('/pet/atual') && m === 'GET') { log.leu++; if (modo.negado) { log.recusou++; return J(403, {error: {status: 'PERMISSION_DENIED'}}); } if (modo.falha) return J(503, {}); if (modo.espera) await modo.espera; }
      if (u.pathname.endsWith(':commit')) { const w = q.postDataJSON().writes[0], n = w.update.name.split('/documents/')[1], tem = conta.get(n), c = w.currentDocument; if (modo.falha) return J(503, {}); if (c.exists === false ? tem : !tem || tem.t !== c.updateTime) { log.recusou++; return J(400, {error: {status: 'FAILED_PRECONDITION'}}); } log.gravou++; conta.set(n, {fields: w.update.fields, t: 't' + (++relogio)}); return modo.perde ? r.abort() : J(200, {writeResults: [{}]}); }
      if (m === 'GET') { if (conta.has(k)) return J(200, doc(k)); if (k.split('/').length % 2) return J(200, {documents: [...conta.keys()].filter(x => x.startsWith(k + '/') && !x.slice(k.length + 1).includes('/')).map(doc)}); return J(404, {}); }
      const f = (q.postDataJSON() || {}).fields, n = m === 'POST' ? k + '/' + u.searchParams.get('documentId') : k; conta.set(n, {fields: f, t: 't' + (++relogio)}); return J(200, doc(n));
    }
    if (u.hostname !== 'localhost') return r.abort();
    const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : r.fulfill({status: 404, body: ''});
  });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForFunction(() => window.APstudentUI && window.APStudentFinish && window.APmascot, null, {timeout: 60000});
  await page.evaluate(({plans, uid, antes, visivel}) => {
    window.__entra = id => {
      const tok = 'x.' + btoa(JSON.stringify({user_id: id, sub: id})).replace(/=/g, '') + '.assinatura-de-teste-0123456789';
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: id, profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício'}, plans}};
      window.APaccounts = {...window.APaccounts, context: () => ({storageId: id}), isTeacher: () => false, getPhotoToken: async () => tok}; dispatchEvent(new Event('ap-account-changed')); APstudentUI.activate();
    };
    window.__treina = (dia, id = 't' + dia) => { const t = new Date(2026, 10, 1 + dia, 10).getTime(); APStudentPet.save(APMascotModel.reward(APStudentPet.read(3), {id, startedAt: t, finishedAt: t + 3600000, incomplete: false, exerciseRecords: [{done: [true]}]}, 3).state); };
    window.__faz = (...l) => { for (const [a, i] of l) { const r = APMascotModel.change(APStudentPet.read(3), a, i); if (!r.ok) throw Error(a + ' ' + i + ': ' + r.error); if (!APStudentPet.save(r.state)) throw Error('salvar'); } };
    __entra(uid); if (antes) new Function(antes)(); if (visivel) localStorage.setItem('agenda_pet_visible_v1_' + uid, visivel); dispatchEvent(new Event('ap-student-ready')); route('home');
  }, {plans: FICHA, uid, antes, visivel});
  return {ctx, page, log, erros, modo};
}
const PET = "for (const d of [1, 2, 8, 9, 15]) __treina(d); __faz(['species', 'kitten'], ['name', 'Mimi'], ['buy', 'cap'], ['use', 'cap'], ['buy', 'fruit'])"; // 5 treinos, 500 moedas − 150 − 25
const olha = page => page.evaluate(() => ({p: APStudentPet.read(3), cartao: document.getElementById('apMascotHome')?.innerText || '', convite: !!document.getElementById('apPetConvite'), desenho: document.getElementById('apMascotHome')?.dataset.mascotSpecies || '', visivel: APmascot.isEnabled()}));
const calmo = (page, ms = 2500) => page.waitForTimeout(ms), volta = page => page.evaluate(() => dispatchEvent(new Event('online')));
const tela = (page, nome) => TELAS ? page.screenshot({path: path.join(TELAS, nome + '.png')}) : null;
const inteiro = p => p.species === 'kitten' && p.name === 'Mimi' && p.coins === 325 && p.xp === 500 && p.equipped.head === 'cap' && p.food.fruit === 1;

const casos = {
  async 'troca de celular'(br, velho, novo) {
    const conta = novaConta(), a = await celular(br, novo, conta, {antes: PET}); await calmo(a.page); ver('celular antigo: ao abrir, o pet é guardado na conta', a.log.gravou === 1 && inteiro(petDe(conta) || {equipped: {}, food: {}}), [a.log, petDe(conta)]); ver('celular antigo: o pet fica igual', inteiro((await olha(a.page)).p));
    const c = await celular(br, velho, conta); await calmo(c.page); const x = await olha(c.page); ver('controle, 1.12.425: o celular novo abre sem pet e convida a escolher', x.p.species === '' && x.convite, x); await tela(c.page, 'antes');
    const b = await celular(br, novo, conta); await calmo(b.page); const y = await olha(b.page); ver('celular novo: o pet volta com nível, moedas, nome, boné e comida', inteiro(y.p), y.p); ver('celular novo: aparece no início, sem o convite', y.desenho === 'kitten' && !y.convite, y); ver('celular novo: só leu, não regravou', b.log.gravou === 0, b.log); await b.page.waitForTimeout(1500); await tela(b.page, 'depois');
    await b.page.evaluate(() => __faz(['buy', 'fruit'])); await b.page.waitForFunction(() => false, null, {timeout: 22000}).catch(() => {}); ver('compra no celular novo vai para a conta sozinha', petDe(conta).food.fruit === 2 && petDe(conta).coins === 300 && b.log.gravou === 1, [b.log, petDe(conta).food]);
    await volta(a.page); await calmo(a.page); const z = await olha(a.page); ver('e chega ao outro aparelho', z.p.food.fruit === 2 && z.p.coins === 300, z.p); const g = a.log.gravou + b.log.gravou; for (let i = 0; i < 3; i++) for (const q of [a, b]) { await volta(q.page); await calmo(q.page, 500); } ver('parados, os dois aparelhos não ficam regravando', a.log.gravou + b.log.gravou === g, [a.log, b.log]); ver('sem erro de JavaScript', !a.erros.length && !b.erros.length, [a.erros, b.erros]);
  },
  async 'pet vazio não apaga o verdadeiro'(br, velho, novo) {
    const conta = novaConta(); { const a = await celular(br, novo, conta, {antes: PET}); await calmo(a.page); await a.ctx.close(); }
    const modo = {falha: true}, b = await celular(br, novo, conta, {modo, antes: '__treina(15); __treina(16)'}); await calmo(b.page); ver('sem resposta da conta: o pet novo e vazio não é enviado', b.log.gravou === 0); modo.falha = false; await volta(b.page); await calmo(b.page); const y = (await olha(b.page)).p;
    ver('com a conta de volta: vale o pet verdadeiro, com o treino novo e sem repetir o antigo', y.species === 'kitten' && y.name === 'Mimi' && y.xp === 600 && y.coins === 425 && y.rewards.length === 6, y); ver('e a conta recebe o resultado', petDe(conta).xp === 600, petDe(conta));
  },
  async 'dois aparelhos sem internet'(br, velho, novo) {
    const conta = novaConta(), a = await celular(br, novo, conta, {antes: PET}); await calmo(a.page); const b = await celular(br, novo, conta); await calmo(b.page); a.modo.falha = b.modo.falha = true;
    await a.page.evaluate(() => { __treina(22); __faz(['buy', 'bandana']); }); await b.page.evaluate(() => { __treina(23); __faz(['name', 'Tigre'], ['use', 'fruit']); }); a.modo.falha = b.modo.falha = false; for (const q of [a, b, a]) { await volta(q.page); await calmo(q.page); }
    const x = (await olha(a.page)).p, y = (await olha(b.page)).p; ver('os dois ficam com os dois treinos, a compra, o nome novo e a comida servida', [x, y].every(p => p.xp === 700 && p.coins === 425 && p.owned.includes('bandana') && p.name === 'Tigre' && p.food.fruit === 0), [x, y]);
    a.modo.perde = true; await a.page.evaluate(() => __faz(['buy', 'fruit'])); await volta(a.page); await calmo(a.page); a.modo.perde = false; await a.page.evaluate(() => __faz(['buy', 'fruit'])); await volta(a.page); await calmo(a.page); const z = (await olha(a.page)).p; ver('resposta perdida no meio: nada é cobrado duas vezes', z.food.fruit === 2 && z.coins === 375 && petDe(conta).coins === 375, [z.food, z.coins, petDe(conta).coins]);
  },
  async 'permissão, janela e preferências'(br, velho, novo) {
    const conta = novaConta(), n = await celular(br, novo, conta, {antes: PET, modo: {negado: true}}); await calmo(n.page, 14000); ver('regra ainda não publicada: o pet segue no aparelho, sem erro e sem insistir', inteiro((await olha(n.page)).p) && !n.erros.length && n.log.leu <= 3 && n.log.gravou === 0, [n.log, n.erros]); await n.ctx.close();
    const a = await celular(br, novo, conta, {antes: PET, visivel: 'false'}); await calmo(a.page); const b = await celular(br, novo, conta); await calmo(b.page); const y = await olha(b.page); ver('quem tinha ocultado o pet continua com ele oculto', inteiro(y.p) && y.visivel === false, y);
    await b.page.evaluate(() => APmascot.open()); await a.page.evaluate(() => __faz(['name', 'Outro'])); await volta(a.page); await calmo(a.page); await volta(b.page); await calmo(b.page); ver('com a janela do pet aberta, nada muda debaixo do dedo', (await olha(b.page)).p.name === 'Mimi'); await b.page.evaluate(() => APmascot.close()); await volta(b.page); await calmo(b.page); ver('ao fechar, a mudança chega', (await olha(b.page)).p.name === 'Outro');
  },
  async 'troca de conta e aluno sem pet'(br, velho, novo) {
    const conta = novaConta(); { const a = await celular(br, novo, conta, {antes: PET}); await calmo(a.page); await a.ctx.close(); }
    let solta; const modo = {espera: new Promise(r => { solta = r; })}, b = await celular(br, novo, conta, {modo}); await calmo(b.page, 1000); ver('a leitura da primeira conta está no meio', b.log.leu === 1); await b.page.evaluate(v => { __entra(v); dispatchEvent(new Event('ap-student-ready')); }, V); solta(); await calmo(b.page); const y = await olha(b.page);
    ver('outra conta entra no meio: não recebe o pet alheio', y.p.species === '' && y.p.xp === 0, y.p); ver('aluno sem pet: nada é gravado na conta', !petDe(conta, V) && b.log.gravou === 0, b.log);
  },
};
(async () => {
  const novoP = path.resolve(args.find(a => a.endsWith('.agenda.json')) || pacote(426)), velho = site(pacote(425)), novo = site(novoP), br = await chromium.launch({args: ['--no-sandbox']});
  const r = await Promise.allSettled(Object.entries(casos).map(([n, f]) => f(br, velho, novo).catch(e => { throw Error(n + ': ' + e.message); })));
  for (const x of r) if (x.status === 'rejected') ver('caso completo', false, x.reason.message);
  await br.close(); for (const d of [velho, novo]) fs.rmSync(d, {recursive: true});
  console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// Conta do professor de mentira para os testes do app presencial: emulador oficial do Firestore com as REGRAS REAIS
// (firebase/firestore.rules), login simulado e agenda FICTÍCIA. Nada sai para a internet: qualquer outro endereço é bloqueado e anotado.
// Emulador: o mesmo .jar e SHA-256 de firebase/security/run-emulator.cjs (baixado uma vez em ~/.cache/firebase/emulators).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const EXERCICIOS = require('./exercicios-exemplo.json');
const RAIZ = path.resolve(__dirname, '../../..'), UID = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', PROJETO = 'demo-presencial', PARTE = 250000;
const PROD = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const JAR = path.join(os.homedir(), '.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar'), JAR_SHA = '9b6498b7f62714d67f48f59b3818883cd682dbcd46b9f59511de81c97bb5166c';
const sha = x => crypto.createHash('sha256').update(x).digest('hex'), b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = uid => { const t = Math.floor(Date.now() / 1000); return b64({alg: 'none', typ: 'JWT'}) + '.' + b64({iss: 'https://securetoken.google.com/' + PROJETO, aud: PROJETO, sub: uid, user_id: uid, auth_time: t, iat: t, exp: t + 3600, email: 'professor@exemplo.test', firebase: {identities: {}, sign_in_provider: 'password'}}) + '.c2ln'; };

// Data em Cuiabá daqui a n dias. As mensalidades vencem daqui a 20: com data fixa, os alunos sumiriam da lista quando ela passasse.
const dia = n => new Date(Date.now() + n * 864e5 - 4 * 36e5).toISOString().slice(0, 10);
// Agenda no formato que o APK grava: presenciais, online, financeiro, documentos, avaliações e visual.
function agenda({presenciais = 15, fichas = 10, dias = 10, porTreino = 7} = {}) {
  const base = i => ({photoDataUrl: '', financeEnabled: true, startDate: '2026-01-05', dueDate: dia(20), monthlyValue: '300', paymentReminderDays: 3, trainingDocuments: [{id: 'doc' + i, name: 'laudo.pdf'}], importedTrainingProfile: null, phone: '65999990000'});
  const students = [...Array.from({length: presenciais}, (_, a) => ({id: 's' + a, name: 'Aluno Exemplo ' + String(a + 1).padStart(2, '0'), studentType: 'presencial', ...base(a)})),
    {id: 'on1', name: 'Online Exemplo', studentType: 'online', ...base('on')}];
  const plano = (a, sid) => ({id: 'p' + a, studentId: sid, name: 'Ficha de exemplo', organization: 'week', visibility: 'always', startDate: '2026-12-01', archived: false,
    days: Array.from({length: dias}, (_, d) => ({id: `d${a}-${d}`, name: 'Treino ' + String.fromCharCode(65 + d), weekday: d % 7, exercises: Array.from({length: porTreino}, (_, j) => { const e = EXERCICIOS[(j + d * porTreino) % EXERCICIOS.length]; return {id: `x${a}-${d}-${j}`, name: e.name, catalogId: e.id, sets: '3', reps: '12', load: '20', rest: '60s'}; })}))});
  return {agenda: {students, lessons: [], occurrenceStatus: {}, dismissedMakeups: {}, history: [{id: 'h1', at: '2026-12-20T10:00:00.000Z', text: 'Histórico do APK'}],
      payments: [{id: 'pg1', studentId: 's0', amount: '300', date: '2026-12-01'}], financeExpenses: [{id: 'g1', amount: '50'}], waitlist: [{id: 'w1', name: 'Espera Exemplo'}],
      workoutPlans: [...Array.from({length: fichas}, (_, a) => plano(a, 's' + a)), plano('on', 'on1')],
      workoutExecutions: [{id: 'ex-on', studentId: 'on1', planId: 'pon', dayId: 'don-0', date: '2026-12-10', finishedAt: '2026-12-10T10:00:00.000Z', exercises: []},
        {id: 'ex-s1', studentId: 's1', planId: 'p1', planName: 'Ficha de exemplo', dayId: 'd1-0', dayName: 'Treino A', date: '2026-12-15', finishedAt: '2026-12-15T10:00:00.000Z', recordedAt: '2026-12-15T10:00:00.000Z', exercises: [{exerciseId: 'x1-0-0', name: EXERCICIOS[0].name, sets: '3', reps: '12', load: '20'}]}],
      exerciseCatalog: [], exerciseCatalogOverrides: {}, exerciseFavorites: []},
    assessments: {clients: [{id: 'av1', name: 'Avaliação Exemplo', assessments: [{id: 'a1', mass: '70'}]}]},
    appearance: {version: 1, values: {brand: null, theme: {version: 1, id: 'custom', name: 'Verde do APK', primary: '#18a558', secondary: '#0d7a3e', background: '#080b0a'}, design: null, backgrounds: null, iconFinish: null, teacherText: null, mascot: null, petVisible: null}, profile: {name: 'Professor Exemplo'}}};
}

async function abrir(porta = 8093) {
  if (!fs.existsSync(JAR) || sha(fs.readFileSync(JAR)) !== JAR_SHA) throw Error('Baixe o emulador rodando firebase/security/run-emulator.cjs uma vez: ' + JAR);
  const p = spawn('java', ['-jar', JAR, '--host', '127.0.0.1', '--port', String(porta), '--project_id', PROJETO, '--rules', path.join(RAIZ, 'firebase/firestore.rules')], {stdio: 'ignore'});
  const http = 'http://127.0.0.1:' + porta, EMU = `${http}/v1/projects/${PROJETO}/databases/(default)/documents`;
  for (let i = 0; ; i++) { try { await fetch(http); break; } catch (e) { if (i > 200 || p.exitCode !== null) throw Error('emulador não iniciou'); await new Promise(r => setTimeout(r, 150)); } }
  const dono = {Authorization: 'Bearer owner', 'Content-Type': 'application/json'};
  const campos = o => ({fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'boolean' ? {booleanValue: v} : Number.isInteger(v) ? {integerValue: String(v)} : {stringValue: String(v)}]))});
  const doc = async c => { const r = await fetch(EMU + '/' + c, {headers: dono}); if (r.status === 404) return null; const f = (await r.json()).fields || {}; return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.stringValue ?? v.booleanValue ?? Number(v.integerValue)])); };
  const pôr = async (c, o) => { const r = await fetch(EMU + '/' + c, {method: 'PATCH', headers: dono, body: JSON.stringify(campos(o))}); if (!r.ok) throw Error(c + ' ' + await r.text()); };
  return {
    http, UID, fechar: () => p.kill('SIGKILL'),
    limpar: () => fetch(`${http}/emulator/v1/projects/${PROJETO}/databases/(default)/documents`, {method: 'DELETE'}),
    // O que o APK faz ao sincronizar: revisão nova em partes e o ponteiro para ela.
    async gravar(snapshot) {
      const ant = await doc(`professor/${UID}/agenda/atual`), revision = crypto.randomUUID(), updatedAt = new Date().toISOString(), t = JSON.stringify({revision, updatedAt, snapshot}), partes = Math.ceil(t.length / PARTE);
      await pôr(`professor/${UID}/revisoes/${revision}`, {updatedAt, partes, exclusoesN: 0});
      for (let i = 0; i < partes; i++) await pôr(`professor/${UID}/revisoes/${revision}/partes/${i}`, {dado: t.slice(i * PARTE, (i + 1) * PARTE)});
      await pôr(`professor/${UID}/agenda/atual`, {revision, updatedAt, mutationId: crypto.randomUUID(), digest: sha(JSON.stringify(snapshot)), partes, anterior: ant?.revision || '', partesAnterior: ant?.partes || 0, exclusoesN: 0});
      return revision;
    },
    async ler() {
      const a = await doc(`professor/${UID}/agenda/atual`); if (!a) return null; let t = '';
      for (let i = 0; i < a.partes; i++) t += (await doc(`professor/${UID}/revisoes/${a.revision}/partes/${i}`)).dado;
      return JSON.parse(t);
    },
    // Contas de aluno: cadastro aprovado, treino online com comentário e resposta a um pedido de feedback (o que o app do aluno grava).
    aluno: uid => pôr('usuarios/' + uid, {perfil: 'aluno', professorId: UID, ativo: true}),
    feedback: (uid, id) => doc(`usuarios/${uid}/feedback/${id}`),
    async treinoOnline(uid, comentario, intensidade = 'Intensa') {
      const fim = Date.now() - 3600000, w = {id: 'w' + fim, startedAt: fim - 2400000, finishedAt: fim, incomplete: false, workoutName: 'Treino online A', intensity: intensidade, comment: comentario, exerciseRecords: [{exerciseId: 'e1', name: 'Agachamento', reps: '12', loads: [20], done: [true]}]}, recordKey = JSON.stringify([w.id, w.startedAt, w.finishedAt]);
      await pôr(`usuarios/${uid}/sessoes/${sha(recordKey)}`, {uid, professorId: UID, recordKey, receivedAt: new Date().toISOString(), json: JSON.stringify({workout: w})});
    },
    async responder(uid, id, comment, intensity = 'Moderada') {
      const d = await doc(`usuarios/${uid}/feedback/${id}`); await pôr(`usuarios/${uid}/feedback/${id}`, {...d, respondido: true, resposta: JSON.stringify({intensity, comment, publicationBasis: 'contract', mutationId: 'm-' + id, receivedAt: new Date().toISOString()})});
    },
    // Liga o navegador à conta de mentira. Devolve os contadores.
    async ligar(ctx, base, {uid = UID, senha = 'senha-de-teste'} = {}) {
      const c = {fora: [], agendaLida: 0, agendaGravada: 0, ponteiro: 0, bytes: 0, semRede: false, caixa: 0};
      const json = (r, o, status = 200) => r.fulfill({status, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify(o)});
      await ctx.route(u => !String(u).startsWith(base) && /^http/.test(String(u)), async r => {
        const q = r.request(), u = q.url();
        if (c.semRede) return r.abort('internetdisconnected');
        if (u.startsWith('https://identitytoolkit.googleapis.com/') || u.startsWith('https://securetoken.googleapis.com/')) {
          if (q.method() === 'OPTIONS') return r.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}});
          if (/signInWithPassword/.test(u)) return q.postDataJSON().password === senha ? json(r, {idToken: token(uid), refreshToken: 'r', expiresIn: '3600', localId: uid, email: 'professor@exemplo.test', registered: true}) : json(r, {error: {code: 400, message: 'INVALID_LOGIN_CREDENTIALS'}}, 400);
          if (/lookup/.test(u)) return json(r, {users: [{localId: uid, email: 'professor@exemplo.test', emailVerified: true, providerUserInfo: []}]});
          return json(r, {id_token: token(uid), access_token: token(uid), refresh_token: 'r', expires_in: '3600', user_id: uid});
        }
        if (u.startsWith(PROD)) {
          if (q.method() === 'OPTIONS') return r.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}});
          if (/\/agenda\/atual\?mask/.test(u)) c.ponteiro++; else if (/\/partes\/0/.test(u)) q.method() === 'GET' ? c.agendaLida++ : c.agendaGravada += q.method() === 'PATCH' ? 1 : 0;
          if (/\/(feedback|sessoes)\?pageSize/.test(u)) c.caixa++;
          let alvo = EMU + u.slice(PROD.length), init = {method: q.method(), headers: {Authorization: q.headers().authorization || '', 'Content-Type': 'application/json'}, body: q.postData() || undefined};
          // O emulador 1.22.0 não entende currentDocument.updateTime na URL do PATCH: a mesma gravação condicional vai por :commit.
          const i = alvo.indexOf('?currentDocument.updateTime=');
          if (i > 0) { init = {...init, method: 'POST', body: JSON.stringify({writes: [{update: {name: `projects/${PROJETO}/databases/(default)/documents/` + decodeURIComponent(alvo.slice(EMU.length + 1, i)), fields: JSON.parse(init.body).fields}, currentDocument: {updateTime: decodeURIComponent(alvo.slice(i + 28))}}]})}; alvo = EMU + ':commit'; }
          // Outro aparelho grava exatamente antes do ponteiro deste.
          if (c.antesDePonteiro && /agenda\/atual/.test(u) && q.method() === 'PATCH') { const g = c.antesDePonteiro; c.antesDePonteiro = null; await g(); }
          const x = await fetch(alvo, init), corpo = await x.text(); c.bytes += corpo.length;
          return r.fulfill({status: x.status, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: corpo});
        }
        c.fora.push(u.slice(0, 120)); return r.abort();
      });
      return c;
    }
  };
}
module.exports = {dia, abrir, agenda, UID};

'use strict';
// Testes sem rede do aviso do fim do descanso no site do aluno (descanso-push.cjs).
// Uso: node site-aluno/testar-descanso-push.cjs [pacote.agenda.json]
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {aplicarAvisoDescanso, initialize, serviceWorker, css, row, script, FUNCAO} = require('./descanso-push.cjs');
const {aplicarMargemSuperior} = require('./ajuste-tela.cjs');
let n = 0; const ok = (nome) => { n++; console.log('OK ' + nome); };

// 1. Inserção no HTML real do pacote (junto com o ajuste de tela, como o montar.cjs faz).
const base = process.argv[2] || path.join(__dirname, '..', 'AgendaPersonal-1.12.364-Descanso-Som-Volta-Para-Revisar.agenda.json');
const raw = fs.readFileSync(base, 'utf8'), html = JSON.parse(raw).files['index.html'];
const comTela = aplicarMargemSuperior(html), comAviso = aplicarAvisoDescanso(comTela);
assert.equal(comAviso.split('id="apRestPushToggle"').length, 2);
assert.equal(comAviso.replace(row, '').replace('<style id="ap-site-aluno-descanso-push-css">' + css + '</style><script id="ap-site-aluno-descanso-push">' + script + '</script>', ''), comTela);
assert.ok(comAviso.indexOf(row) > comAviso.indexOf('id="profileScreen"'));
assert.throws(() => aplicarAvisoDescanso(comAviso));
assert.throws(() => aplicarAvisoDescanso(html.replace('restUntil', 'x').replace(/restUntil/g, 'x')));
assert.equal(fs.readFileSync(base, 'utf8'), raw);
ok('inserção no HTML real, reversível e sem mexer no pacote');
new vm.Script(script); new vm.Script(serviceWorker);
ok('script da página e service worker sem erro de sintaxe');
assert.equal(/addEventListener\('fetch'/.test(serviceWorker), false);
assert.equal(/caches\./.test(serviceWorker), false);
ok('service worker sem cache e sem interceptar páginas');

// 2. Comportamento com uma página de mentira.
function pagina({suporta = true, permissao = 'granted', ativo = true, hidden = false} = {}) {
  const store = new Map(), chamadas = [], intervalos = [], ouvintes = {};
  let agora = 1_800_000_000_000, active = {};
  const attrs = new Map(), status = {textContent: ''};
  let clique = null;
  const button = {setAttribute: (k, v) => attrs.set(k, v), addEventListener: (k, f) => { if (k === 'click') clique = f; }};
  const doc = {hidden, getElementById: id => id === 'apRestPushToggle' ? button : id === 'apRestPushStatus' ? status : null};
  const sub = {toJSON: () => ({endpoint: 'https://web.push.apple.com/x', keys: {p256dh: 'p', auth: 'a'}}), unsubscribe: async () => true};
  const reg = {pushManager: {getSubscription: async () => null, subscribe: async () => sub}};
  const win = {
    document: doc, top: null, __AP_STUDENT_CONTEXT: {role: 'student', storageId: 'u1'},
    localStorage: {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)},
    navigator: suporta ? {userAgent: 'iPhone', serviceWorker: {register: async () => reg, ready: Promise.resolve(reg), getRegistration: async () => reg}} : {userAgent: 'iPhone'},
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    setInterval: f => intervalos.push(f),
    addEventListener: (k, f) => { ouvintes[k] = f; },
    APloadFirebase: async () => [{getApps: () => [{name: '[DEFAULT]'}]}, {getAuth: () => ({currentUser: {getIdToken: async () => 'tok'}})}],
    fetch: async (url, opt) => {
      const corpo = opt?.body ? JSON.parse(opt.body) : null;
      chamadas.push({url, corpo, keepalive: !!opt?.keepalive, auth: opt?.headers?.Authorization});
      if (String(url).includes('acao=chave')) return {ok: true, json: async () => ({publicKey: 'BAAA'})};
      return {ok: true, status: 200, json: async () => ({ok: true})};
    },
    exStore: () => ({active, history: []}),
    exSave: d => { active = d.active; },
  };
  win.top = win;
  if (suporta) { win.PushManager = function () {}; win.Notification = {permission: permissao, requestPermission: async () => permissao}; }
  if (ativo) store.set('ap_descanso_push_v1', '1');
  const Real = Date.now; Date.now = () => agora;
  initialize(win, FUNCAO);
  return {
    win, store, chamadas, attrs, status, ouvintes,
    clicar: () => clique(),
    tick: async (ms = 1000) => { agora += ms; for (const f of intervalos) await f(); await new Promise(r => setImmediate(r)); },
    descanso: (id, fim) => { active = fim ? {[id]: {restUntil: fim}} : {}; },
    agora: () => agora, cue: id => active[id]?.workoutAudioCue,
    esconder: (h) => { doc.hidden = h; },
    fim: () => { Date.now = Real; },
  };
}
const acoes = p => p.chamadas.filter(c => c.corpo).map(c => c.corpo.acao);

(async () => {
  // Ativar no Perfil: pede permissão, inscreve e manda o aviso de teste.
  let p = pagina({ativo: false});
  assert.equal(p.attrs.get('aria-pressed'), 'false');
  await p.clicar(); await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(acoes(p), ['inscrever', 'testar']);
  assert.equal(p.chamadas.find(c => c.corpo?.acao === 'inscrever').auth, 'Bearer tok');
  assert.equal(p.store.get('ap_descanso_push_v1'), '1');
  assert.equal(p.attrs.get('aria-pressed'), 'true');
  assert.match(p.status.textContent, /ativado/);
  p.fim(); ok('ativar: permissão, inscrição e aviso de teste');

  // Permissão negada: continua desligado e explica.
  p = pagina({ativo: false, permissao: 'denied'});
  await p.clicar(); await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(acoes(p), []); assert.equal(p.attrs.get('aria-pressed'), 'false'); assert.match(p.status.textContent, /Permita/);
  p.fim(); ok('permissão negada: não liga');

  // iPhone sem o site instalado: sem PushManager, pede para instalar.
  p = pagina({ativo: false, suporta: false});
  await p.clicar(); assert.match(p.status.textContent, /tela de início/);
  p.fim(); ok('iPhone pelo navegador: orienta instalar na tela de início');

  // Começou um descanso: agenda uma vez; com a tela ligada, cancela 2 s antes do fim (o som do app toca).
  p = pagina();
  const fim = p.agora() + 60_000;
  p.descanso('A', fim);
  await p.tick(); await p.tick();
  assert.deepEqual(acoes(p), ['agendar']);
  const ag = p.chamadas.find(c => c.corpo?.acao === 'agendar');
  assert.equal(ag.corpo.fim, fim); assert.equal(ag.keepalive, true); assert.equal(ag.corpo.texto, 'Volte ao treino');
  await p.tick(57_500);
  assert.deepEqual(acoes(p), ['agendar', 'cancelar']);
  assert.equal(p.store.has('ap_descanso_push_pend_v1'), false);
  p.fim(); ok('tela ligada: agenda e cancela antes do fim (sem aviso em dobro)');

  // Tela bloqueada: o aviso fica agendado; ao voltar depois do fim, o som atrasado do app é marcado como já avisado.
  p = pagina();
  const fim2 = p.agora() + 30_000;
  p.descanso('A', fim2);
  await p.tick();
  p.esconder(true); await p.tick(40_000);
  assert.deepEqual(acoes(p), ['agendar']);
  p.esconder(false); p.ouvintes.visibilitychange();
  assert.equal(p.cue('A').end, true);
  assert.equal(p.store.has('ap_descanso_push_pend_v1'), false);
  p.fim(); ok('tela bloqueada: aviso fica no servidor e o som atrasado não toca');

  // Pulou o descanso: cancela. Novo descanso: troca.
  p = pagina();
  p.descanso('A', p.agora() + 60_000); await p.tick();
  p.descanso('A', null); await p.tick();
  p.descanso('B', p.agora() + 90_000); await p.tick();
  assert.deepEqual(acoes(p), ['agendar', 'cancelar', 'agendar']);
  p.fim(); ok('descanso pulado cancela; descanso novo agenda de novo');

  // Desligado, professor ou dentro do APK: não faz nada.
  for (const ajuste of [w => w.store.set('ap_descanso_push_v1', '0'), w => { w.win.__AP_STUDENT_CONTEXT = {role: 'teacher'}; }, w => { w.win.Android = {}; }]) {
    p = pagina(); ajuste(p);
    if (p.store.get('ap_descanso_push_v1') === '0') { p.fim(); p = pagina({ativo: false}); }
    p.descanso('A', p.agora() + 60_000); await p.tick();
    assert.deepEqual(acoes(p), []);
    p.fim();
  }
  ok('desligado, professor ou APK: nenhum pedido ao servidor');

  // Permissão tirada nos ajustes do celular: aparece desligado.
  p = pagina({permissao: 'default'});
  assert.equal(p.attrs.get('aria-pressed'), 'false'); assert.equal(p.store.get('ap_descanso_push_v1'), '0');
  p.fim(); ok('permissão tirada: mostra desligado');

  console.log(n + ' verificações aprovadas. Teste no iPhone e no Android ainda necessário.');
})().catch(e => { console.error(e); process.exit(1); });

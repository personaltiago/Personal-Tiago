'use strict';
// Testes sem rede do aviso do fim do descanso do aluno (node --test test/).
const test = require('node:test');
const assert = require('node:assert/strict');
const webpush = require('web-push');
const descanso = require('../descanso');
const {TEACHER} = require('../avisos');

const P256 = 'B' + 'A'.repeat(86); // 87 caracteres, como uma chave p256dh de verdade
const AUTH = 'a'.repeat(22);
const APPLE = {endpoint: 'https://web.push.apple.com/QGx1bmEtdGVzdGU', keys: {p256dh: P256, auth: AUTH}};

test('só aluno deste professor usa o aviso', () => {
  assert.equal(descanso.alunoValido({perfil: 'aluno', professorId: TEACHER}), true);
  assert.equal(descanso.alunoValido({perfil: 'professor', professorId: TEACHER}), false);
  assert.equal(descanso.alunoValido({perfil: 'aluno', professorId: 'outro'}), false);
  assert.equal(descanso.alunoValido(null), false);
});

test('inscrição: aceita Apple e Google, recusa serviço desconhecido e chaves ruins', () => {
  assert.deepEqual(descanso.validarInscricao(APPLE), APPLE);
  assert.ok(descanso.validarInscricao({...APPLE, endpoint: 'https://fcm.googleapis.com/fcm/send/abc:def'}));
  for (const ruim of [
    {...APPLE, endpoint: 'https://exemplo.com/push'},
    {...APPLE, endpoint: 'http://web.push.apple.com/x'},
    {...APPLE, endpoint: 'https://web.push.apple.com.exemplo.com/x'},
    {...APPLE, keys: {p256dh: 'curta', auth: AUTH}},
    {...APPLE, keys: {p256dh: P256, auth: 'a b'}},
    {}, null,
  ]) assert.throws(() => descanso.validarInscricao(ruim), e => e.codigo === 'invalid-argument');
});

test('agendamento: só entre 2 s e 1 hora à frente; texto limpo', () => {
  const agora = 1_800_000_000_000;
  assert.deepEqual(descanso.validarAgendamento({fim: agora + 90_000, texto: 'Volte ao treino · Supino'}, agora), {fim: agora + 90_000, texto: 'Volte ao treino · Supino'});
  assert.equal(descanso.validarAgendamento({fim: agora + 5000, texto: '<b>x</b>\n\ny'}, agora).texto, 'b x /b y');
  assert.equal(descanso.validarAgendamento({fim: agora + 5000}, agora).texto, 'Volte ao treino');
  assert.equal(descanso.validarAgendamento({fim: agora + 5000, texto: 'x'.repeat(500)}, agora).texto.length, 120);
  for (const fim of [agora, agora + 1000, agora + 3_600_001, 'abc', 1.5, NaN])
    assert.throws(() => descanso.validarAgendamento({fim}, agora));
});

test('no máximo um pedido a cada 1,5 s', () => {
  assert.equal(descanso.podeAgendar({}, 10_000), true);
  assert.equal(descanso.podeAgendar({ultimoPedido: 9_000}, 10_000), false);
  assert.equal(descanso.podeAgendar({ultimoPedido: 8_500}, 10_000), true);
  assert.equal(descanso.podeAgendar({ultimoPedido: 20_000}, 10_000), true); // relógio voltou: não trava o aluno
});

test('a tarefa só avisa se ainda for o descanso pendente', () => {
  const reg = {inscricao: APPLE, pendente: {fim: 5, tarefa: 't1', texto: 'x'}};
  assert.equal(descanso.tarefaValida(reg, {fim: 5, tarefa: 't1'}), true);
  assert.equal(descanso.tarefaValida(reg, {fim: 5, tarefa: 't0'}), false); // trocado por outro descanso
  assert.equal(descanso.tarefaValida({inscricao: APPLE}, {fim: 5, tarefa: 't1'}), false); // cancelado
  assert.equal(descanso.tarefaValida({pendente: reg.pendente}, {fim: 5, tarefa: 't1'}), false); // sem inscrição
});

test('ids de tarefa não se repetem e servem para a fila', () => {
  const a = descanso.idTarefa('u', 1), b = descanso.idTarefa('u', 1);
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]{1,500}$/);
});

test('conteúdo, opções de envio e chaves', () => {
  assert.deepEqual(JSON.parse(descanso.conteudo('Volte ao treino', 7)), {tipo: 'descanso', titulo: 'Descanso terminou', texto: 'Volte ao treino', fim: 7});
  const chaves = webpush.generateVAPIDKeys();
  assert.deepEqual(descanso.lerChaves(JSON.stringify(chaves)), chaves);
  assert.throws(() => descanso.lerChaves(''));
  const o = descanso.opcoesEnvio(chaves, 'https://agenda-personal-bdb58.web.app');
  assert.equal(o.urgency, 'high');
  assert.equal(o.TTL, 120);
  // A biblioteca aceita as opções e monta o pedido para a Apple sem mandar nada.
  const pedido = webpush.generateRequestDetails(APPLE_REAL(), descanso.conteudo('x', 1), o);
  assert.equal(pedido.method, 'POST');
  assert.equal(pedido.headers.Urgency, 'high');
  assert.equal(pedido.headers.Topic, 'descanso');
  assert.ok(String(pedido.headers.Authorization).startsWith('vapid t='));
  assert.equal(descanso.inscricaoMorta({statusCode: 410}), true);
  assert.equal(descanso.inscricaoMorta({statusCode: 500}), false);
});

// Inscrição com chaves de curva elíptica de verdade (a biblioteca criptografa o conteúdo com elas).
function APPLE_REAL() {
  const crypto = require('node:crypto');
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  return {endpoint: APPLE.endpoint, keys: {p256dh: ecdh.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url')}};
}

test('as duas funções do descanso: endereço em São Paulo, fila com no máximo 2 tentativas', () => {
  const f = require('../index.js');
  const http = f.descansoAluno.__endpoint, fila = f.descansoAlunoFim.__endpoint;
  assert.deepEqual(http.region, ['southamerica-east1']);
  assert.deepEqual(http.httpsTrigger, {});
  assert.deepEqual(fila.region, ['southamerica-east1']);
  assert.equal(fila.taskQueueTrigger.retryConfig.maxAttempts, 2);
  assert.deepEqual(http.secretEnvironmentVariables.map(s => s.key), ['DESCANSO_PUSH_CHAVES']);
});

function resposta() {
  const r = {status: 0, corpo: null, headers: {}};
  r.status = function (s) { r.codigo = s; return r; };
  r.json = c => { r.corpo = c; return r; };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; };
  r.getHeader = k => r.headers[k.toLowerCase()];
  r.set = r.setHeader; r.vary = () => {}; r.end = () => r; r.on = () => {};
  return r;
}
function pedido(metodo, {origem = 'https://agenda-personal-bdb58.web.app', query = {}, corpo = {}, auth = ''} = {}) {
  const h = {origin: origem, authorization: auth};
  return {method: metodo, query, body: corpo, headers: h, get: k => h[k.toLowerCase()], header: k => h[k.toLowerCase()], url: '/', on: () => {}};
}

test('o endereço recusa origem estranha, método errado e pedido sem conta', async () => {
  const chaves = webpush.generateVAPIDKeys();
  process.env.DESCANSO_PUSH_CHAVES = JSON.stringify(chaves);
  try {
    const f = require('../index.js');
    const run = (req) => new Promise(ok => { const r = resposta(); const fim = r.json; r.json = c => { fim(c); ok(r); return r; }; f.descansoAluno(req, r); });
    let r = await run(pedido('GET', {origem: 'https://exemplo.com', query: {acao: 'chave'}}));
    assert.equal(r.codigo, 403);
    r = await run(pedido('GET', {query: {acao: 'chave'}}));
    assert.equal(r.codigo, 200);
    assert.equal(r.corpo.publicKey, chaves.publicKey);
    assert.equal(JSON.stringify(r.corpo).includes(chaves.privateKey), false);
    r = await run(pedido('PUT'));
    assert.equal(r.codigo, 405);
    r = await run(pedido('POST', {corpo: {acao: 'agendar', fim: Date.now() + 60_000}}));
    assert.equal(r.codigo, 401);
  } finally { delete process.env.DESCANSO_PUSH_CHAVES; }
});

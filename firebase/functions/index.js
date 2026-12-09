'use strict';

// Funções do Firebase do Agenda Personal: avisos no celular do professor e aviso do fim do descanso do aluno.
//  - avisoNovoCadastro: aluno novo em usuarios/{uid} (perfil aluno, ativo false) → "Novo cadastro" no celular do professor.
//  - registrarAparelho: o app do professor (APK 1.211 ou mais novo) guarda o endereço de push do celular.
//  - testarAviso: o botão "Testar aviso" manda um aviso de teste para os aparelhos do professor.
//  - descansoAluno e descansoAlunoFim: aviso do fim do descanso no celular do aluno (veja abaixo).
// Publicar: firebase/publicar.sh (Cloud Shell do console do Firebase). Não mexe nas regras do Firestore.

const {onDocumentCreated} = require('firebase-functions/v2/firestore');
const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {logger} = require('firebase-functions');
const {initializeApp} = require('firebase-admin/app');
const {getFirestore, FieldValue} = require('firebase-admin/firestore');
const {getMessaging} = require('firebase-admin/messaging');
const avisos = require('./avisos');

initializeApp();

// O gatilho do Firestore precisa ficar na mesma região do banco; publicar.sh descobre e grava regiao.json.
let regiaoDoBanco = 'us-central1';
try { regiaoDoBanco = require('./regiao.json').firestore || regiaoDoBanco; } catch (_) { /* sem o arquivo: us-central1 (banco nam5) */ }
const REGIAO_APP = 'southamerica-east1'; // as funções que o app chama (endereço fixo no app)
const comum = {maxInstances: 2, memory: '256MiB', timeoutSeconds: 30};

exports.avisoNovoCadastro = onDocumentCreated({...comum, document: 'usuarios/{uid}', region: regiaoDoBanco}, async event => {
  const aviso = avisos.novoCadastro(event.data?.data());
  if (!aviso) return;
  const r = await avisos.enviar(getFirestore(), getMessaging(), aviso, event.params.uid);
  logger.info('Aviso de novo cadastro', r);
});

function soProfessor(request) {
  if (request.auth?.uid !== avisos.TEACHER) throw new HttpsError('permission-denied', 'Só a conta do professor pode usar os avisos.');
}

exports.registrarAparelho = onCall({...comum, region: REGIAO_APP}, async request => {
  soProfessor(request);
  let aparelho;
  try { aparelho = avisos.validarAparelho(request.data); } catch (_) { throw new HttpsError('invalid-argument', 'Aparelho inválido.'); }
  await avisos.aparelhos(getFirestore()).doc(avisos.chave(aparelho.token)).set({...aparelho, atualizadoEm: FieldValue.serverTimestamp()});
  return {ok: true};
});

exports.testarAviso = onCall({...comum, region: REGIAO_APP}, async request => {
  soProfessor(request);
  const r = await avisos.enviar(getFirestore(), getMessaging(), {
    titulo: 'Teste do aviso',
    texto: 'Se isto apareceu na tela bloqueada, os avisos de cadastro estão funcionando.',
    tipo: 'teste',
  });
  logger.info('Aviso de teste', r);
  return r;
});

// ── Aviso do fim do descanso no celular do aluno (pedido do Tiago, 09/12/2026) ──────────────────────────────────────────────
//  - descansoAluno: o site do aluno pede a chave pública, guarda a inscrição de push, agenda e cancela o aviso do descanso.
//  - descansoAlunoFim: a fila (Cloud Tasks) chama na hora do fim; se o descanso ainda vale, manda a notificação (Web Push).
// Dados em descansoPush/{uid}: inscrição de push do aparelho e o descanso pendente. Só as funções leem e gravam ali.
const {onRequest} = require('firebase-functions/v2/https');
const {onTaskDispatched} = require('firebase-functions/v2/tasks');
const {defineSecret} = require('firebase-functions/params');
const {getAuth} = require('firebase-admin/auth');
const {getFunctions} = require('firebase-admin/functions');
const webpush = require('web-push');
const descanso = require('./descanso');

const CHAVES_PUSH = defineSecret('DESCANSO_PUSH_CHAVES'); // {"publicKey","privateKey"} (VAPID); publicar.sh cria
const ASSUNTO_PUSH = 'https://agenda-personal-bdb58.web.app';
const FILA_FIM = `locations/${REGIAO_APP}/functions/descansoAlunoFim`;

function responder(res, status, corpo) { res.status(status).json(corpo); }

async function alunoDaRequisicao(req) {
  const m = /^Bearer (.{20,4096})$/.exec(String(req.get('authorization') || ''));
  if (!m) throw Object.assign(new Error('Entre na sua conta.'), {status: 401});
  let conta;
  try { conta = await getAuth().verifyIdToken(m[1]); } catch (_) { throw Object.assign(new Error('Entre na sua conta.'), {status: 401}); }
  const usuario = await getFirestore().collection('usuarios').doc(conta.uid).get();
  if (!descanso.alunoValido(usuario.exists ? usuario.data() : null)) throw Object.assign(new Error('Só alunos usam este aviso.'), {status: 403});
  return conta.uid;
}

async function apagarTarefa(id) {
  if (!id) return;
  try { await getFunctions().taskQueue(FILA_FIM).delete(id); } catch (e) { logger.debug('Tarefa do descanso não apagada', {codigo: e?.code}); }
}

exports.descansoAluno = onRequest({...comum, region: REGIAO_APP, secrets: [CHAVES_PUSH], cors: [...descanso.ORIGENS]}, async (req, res) => {
  const origem = String(req.get('origin') || '');
  if (origem && !descanso.ORIGENS.has(origem)) return responder(res, 403, {erro: 'Origem não permitida.'});
  if (req.method === 'GET' && req.query.acao === 'chave') {
    return responder(res, 200, {publicKey: descanso.lerChaves(CHAVES_PUSH.value()).publicKey});
  }
  if (req.method !== 'POST') return responder(res, 405, {erro: 'Método não permitido.'});
  try {
    const uid = await alunoDaRequisicao(req);
    const ref = getFirestore().collection(descanso.COLECAO).doc(uid);
    const corpo = req.body && typeof req.body === 'object' ? req.body : {};
    const agora = Date.now();

    if (corpo.acao === 'inscrever') {
      const inscricao = descanso.validarInscricao(corpo.inscricao);
      await ref.set({inscricao, inscritoEm: FieldValue.serverTimestamp()}, {merge: true});
      return responder(res, 200, {ok: true});
    }
    if (corpo.acao === 'desinscrever') {
      const atual = (await ref.get()).data();
      await apagarTarefa(atual?.pendente?.tarefa);
      await ref.delete();
      return responder(res, 200, {ok: true});
    }
    if (corpo.acao === 'agendar') {
      const pedido = descanso.validarAgendamento(corpo, agora);
      const atual = (await ref.get()).data();
      if (!atual?.inscricao) return responder(res, 409, {erro: 'Ative o aviso do descanso no Perfil.'});
      if (atual.pendente?.fim === pedido.fim) return responder(res, 200, {ok: true, repetido: true});
      if (!descanso.podeAgendar(atual, agora)) return responder(res, 429, {erro: 'Aguarde um instante.'});
      const tarefa = descanso.idTarefa(uid, pedido.fim);
      await ref.set({pendente: {fim: pedido.fim, texto: pedido.texto, tarefa}, ultimoPedido: agora}, {merge: true});
      await apagarTarefa(atual.pendente?.tarefa);
      await getFunctions().taskQueue(FILA_FIM).enqueue({uid, fim: pedido.fim, tarefa}, {id: tarefa, scheduleTime: new Date(pedido.fim)});
      return responder(res, 200, {ok: true});
    }
    if (corpo.acao === 'cancelar') {
      const fim = Number(corpo.fim);
      const atual = (await ref.get()).data();
      if (atual?.pendente && (!Number.isFinite(fim) || atual.pendente.fim === fim)) {
        await ref.update({pendente: FieldValue.delete()});
        await apagarTarefa(atual.pendente.tarefa);
      }
      return responder(res, 200, {ok: true});
    }
    if (corpo.acao === 'testar') {
      const atual = (await ref.get()).data();
      if (!atual?.inscricao) return responder(res, 409, {erro: 'Ative o aviso do descanso no Perfil.'});
      if (!descanso.podeAgendar(atual, agora)) return responder(res, 429, {erro: 'Aguarde um instante.'});
      await ref.set({ultimoPedido: agora}, {merge: true});
      const chaves = descanso.lerChaves(CHAVES_PUSH.value());
      await webpush.sendNotification(atual.inscricao, JSON.stringify({tipo: 'teste', titulo: 'Aviso do descanso ativado',
        texto: 'Assim o celular avisa quando o descanso terminar.'}), descanso.opcoesEnvio(chaves, ASSUNTO_PUSH));
      return responder(res, 200, {ok: true});
    }
    return responder(res, 400, {erro: 'Pedido inválido.'});
  } catch (e) {
    const status = e.status || (e.codigo === 'invalid-argument' || e.codigo === 'out-of-range' ? 400 : e.statusCode === 410 || e.statusCode === 404 ? 410 : 500);
    if (status >= 500) logger.error('Descanso do aluno', {mensagem: e?.message});
    return responder(res, status, {erro: status >= 500 ? 'Falha no servidor.' : e.message});
  }
});

exports.descansoAlunoFim = onTaskDispatched({
  ...comum, region: REGIAO_APP, secrets: [CHAVES_PUSH],
  retryConfig: {maxAttempts: 2, minBackoffSeconds: 5},
  rateLimits: {maxConcurrentDispatches: 20},
}, async request => {
  const dados = request.data || {};
  if (typeof dados.uid !== 'string' || !dados.uid) return;
  const ref = getFirestore().collection(descanso.COLECAO).doc(dados.uid);
  const registro = (await ref.get()).data();
  if (!descanso.tarefaValida(registro, dados)) return; // cancelado, trocado por outro descanso ou sem inscrição
  if (Date.now() - dados.fim > 2 * 60 * 1000) { await ref.update({pendente: FieldValue.delete()}); return; } // passou da hora
  try {
    await webpush.sendNotification(registro.inscricao, descanso.conteudo(registro.pendente.texto, dados.fim),
      descanso.opcoesEnvio(descanso.lerChaves(CHAVES_PUSH.value()), ASSUNTO_PUSH));
  } catch (e) {
    if (descanso.inscricaoMorta(e)) { await ref.delete(); return; }
    throw e; // a fila tenta de novo uma vez (o pendente continua, então a nova tentativa vale)
  }
  await ref.update({pendente: FieldValue.delete()});
});

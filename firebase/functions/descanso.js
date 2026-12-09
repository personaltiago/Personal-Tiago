'use strict';

// Aviso do fim do descanso no celular do aluno (site instalado, iPhone e Android), com a tela bloqueada.
// Pedido do Tiago (09/12/2026): com a tela desligada o navegador congela o site e o som do descanso só toca quando a tela
// volta. O aviso passa a vir do servidor: o site marca o fim do descanso, o servidor manda a notificação na hora (Web Push).
// Regras puras, sem Firebase aqui dentro, para testar sem rede.

const crypto = require('node:crypto');
const {TEACHER} = require('./avisos');

const COLECAO = 'descansoPush'; // descansoPush/{uid do aluno}: só as funções gravam e leem (regras do Firestore negam tudo)
const MIN_MS = 2000; // descanso que termina em menos de 2 s não vale aviso
const MAX_MS = 60 * 60 * 1000; // nem descanso de mais de 1 hora (o app também não aceita)
const INTERVALO_MS = 1500; // um pedido de agendamento a cada 1,5 s por aluno, no máximo
const ORIGENS = new Set(['https://agenda-personal-bdb58.web.app', 'https://agenda-personal-bdb58.firebaseapp.com']);
// Serviços de push dos navegadores (Apple, Google, Mozilla, Microsoft). Endereço fora daqui é recusado.
const SERVICOS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /^android\.googleapis\.com$/];
const B64URL = /^[A-Za-z0-9_-]+$/;

function erro(codigo, texto) {
  const e = new Error(texto);
  e.codigo = codigo;
  return e;
}

// A conta que pediu é um aluno deste professor?
function alunoValido(usuario) {
  return !!usuario && usuario.perfil === 'aluno' && usuario.professorId === TEACHER;
}

function validarInscricao(dados) {
  const s = dados && typeof dados === 'object' ? dados : {};
  let url;
  try { url = new URL(String(s.endpoint || '')); } catch (_) { throw erro('invalid-argument', 'Endereço de push inválido.'); }
  if (url.protocol !== 'https:' || !SERVICOS.some(r => r.test(url.hostname)) || String(s.endpoint).length > 2048) {
    throw erro('invalid-argument', 'Serviço de push não reconhecido.');
  }
  const p256dh = String(s.keys?.p256dh || ''), auth = String(s.keys?.auth || '');
  if (!B64URL.test(p256dh) || p256dh.length < 80 || p256dh.length > 120 || !B64URL.test(auth) || auth.length < 16 || auth.length > 40) {
    throw erro('invalid-argument', 'Chaves de push inválidas.');
  }
  return {endpoint: String(s.endpoint), keys: {p256dh, auth}};
}

// Só letras, números e pontuação comum; sem quebras. O nome do exercício vai para a tela bloqueada.
function limparTexto(texto) {
  const t = String(texto ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return t || 'Volte ao treino';
}

function validarAgendamento(dados, agora) {
  const fim = Number(dados?.fim);
  if (!Number.isSafeInteger(fim)) throw erro('invalid-argument', 'Fim do descanso inválido.');
  if (fim < agora + MIN_MS || fim > agora + MAX_MS) throw erro('out-of-range', 'Fim do descanso fora do intervalo.');
  return {fim, texto: limparTexto(dados?.texto)};
}

// Identificador da tarefa: não dá para adivinhar e não se repete (a fila não aceita reusar um nome por um tempo).
function idTarefa(uid, fim) {
  return 'd' + crypto.createHash('sha256').update(uid + ':' + fim + ':' + crypto.randomBytes(12).toString('hex')).digest('hex').slice(0, 40);
}

// Pode agendar agora? Evita rajada de pedidos do mesmo aluno.
function podeAgendar(registro, agora) {
  const ultimo = Number(registro?.ultimoPedido) || 0;
  return agora - ultimo >= INTERVALO_MS || agora < ultimo;
}

// A tarefa que chegou ainda é a pendente deste aluno? (Cancelado ou trocado por outro descanso: não avisa.)
function tarefaValida(registro, tarefa) {
  const p = registro?.pendente;
  return !!p && !!tarefa && p.tarefa === tarefa.tarefa && p.fim === tarefa.fim && !!registro.inscricao;
}

// O que o celular recebe. O service worker do site mostra a notificação com esses dados.
function conteudo(texto, fim) {
  return JSON.stringify({tipo: 'descanso', titulo: 'Descanso terminou', texto: limparTexto(texto), fim});
}

// Opções do envio: urgente e curta. Se o aviso não chegar em 2 minutos, não serve mais.
function opcoesEnvio(chaves, assunto) {
  return {
    TTL: 120,
    urgency: 'high',
    topic: 'descanso',
    vapidDetails: {subject: assunto, publicKey: chaves.publicKey, privateKey: chaves.privateKey},
  };
}

// Endereço que o serviço de push diz que não existe mais (o aluno desinstalou ou tirou a permissão).
function inscricaoMorta(e) {
  const s = Number(e?.statusCode);
  return s === 404 || s === 410;
}

function lerChaves(texto) {
  let c;
  try { c = JSON.parse(String(texto || '')); } catch (_) { c = null; }
  if (!c || !B64URL.test(String(c.publicKey || '')) || !B64URL.test(String(c.privateKey || ''))) throw new Error('Chaves do push ausentes.');
  return {publicKey: c.publicKey, privateKey: c.privateKey};
}

module.exports = {
  COLECAO, MIN_MS, MAX_MS, INTERVALO_MS, ORIGENS,
  alunoValido, validarInscricao, limparTexto, validarAgendamento, idTarefa, podeAgendar, tarefaValida, conteudo, opcoesEnvio,
  inscricaoMorta, lerChaves,
};

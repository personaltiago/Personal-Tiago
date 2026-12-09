'use strict';
// Aviso do fim do descanso com a tela bloqueada (pedido do Tiago, 09/12/2026). Só na cópia do site do aluno; não altera o pacote.
// Com a tela desligada, o iPhone e o Android congelam o site e o som do descanso só toca quando a tela volta. Aqui o site marca
// o fim do descanso no servidor (função descansoAluno) e o servidor manda a notificação na hora (Web Push, iPhone 16.4+ com o
// site na tela de início, e Android). Ligado pelo aluno em Perfil → Aviso do descanso.
//  - Começou um descanso: agenda o aviso. Pulou ou encerrou antes: cancela.
//  - Tela ligada no fim do descanso: cancela 2 s antes e o som do app toca como sempre (sem aviso em dobro).
//  - Voltou depois do fim, com o aviso já entregue: o som atrasado do app não toca.

const FUNCAO = 'https://southamerica-east1-agenda-personal-bdb58.cloudfunctions.net/descansoAluno';

const css = '#apRestPushToggle .ap-safe-switch{flex:0 0 40px;width:40px;height:24px;border-radius:14px;border:1px solid currentColor;position:relative;opacity:.65}\n'
  + '#apRestPushToggle .ap-safe-switch:after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:currentColor}\n'
  + '#apRestPushToggle[aria-pressed="true"] .ap-safe-switch{opacity:1;background:var(--prof-accent,#f52283);border-color:var(--prof-accent,#f52283);color:#fff}\n'
  + '#apRestPushToggle[aria-pressed="true"] .ap-safe-switch:after{left:19px}\n'
  + '#apRestPushToggle[aria-busy="true"]{opacity:.6}\n'
  + '#apRestPushToggle:focus-visible{outline:2px solid var(--prof-accent,#f52283);outline-offset:2px}';

const row = '<button id="apRestPushToggle" type="button" class="profile-option" aria-pressed="false"><span aria-hidden="true">'
  + '<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
  + '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg></span>'
  + '<div><strong>Aviso do descanso</strong><small id="apRestPushStatus">Avisa com a tela bloqueada: desativado</small></div>'
  + '<span class="ap-safe-switch" aria-hidden="true"></span></button>';

const anchor = '<button type="button" class="profile-option" onclick="profileSettings()">';

// Service worker só para mostrar a notificação e abrir o app ao tocar. Sem cache: não muda como o site carrega.
const serviceWorker = `'use strict';
// Agenda Personal — aviso do fim do descanso (site do aluno). Só notificações; não guarda nem intercepta páginas.
self.addEventListener('install',function(){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim())});
self.addEventListener('push',function(e){
  var d={};try{d=e.data?e.data.json():{}}catch(_){d={}}
  var titulo=String(d.titulo||'Descanso terminou').slice(0,80),texto=String(d.texto||'Volte ao treino').slice(0,160);
  e.waitUntil(self.registration.showNotification(titulo,{body:texto,tag:'ap-descanso',renotify:true,icon:'/icon-192.png',badge:'/icon-192.png',vibrate:[300,150,300,150,300],data:{fim:Number(d.fim)||0,tipo:String(d.tipo||'')}}));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(lista){
    for(var i=0;i<lista.length;i++){if('focus' in lista[i])return lista[i].focus()}
    return self.clients.openWindow?self.clients.openWindow('/'):null;
  }));
});
`;

const initialize = function initialize(win, FUNCAO) {
  'use strict';
  const doc = win.document, LIGADO = 'ap_descanso_push_v1', PEND = 'ap_descanso_push_pend_v1', ANTES_MS = 2000;
  const button = doc.getElementById('apRestPushToggle'), status = doc.getElementById('apRestPushStatus');
  if (!button || !status) return;
  const ls = {get(k) { try { return win.localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { v == null ? win.localStorage.removeItem(k) : win.localStorage.setItem(k, v); } catch (_) {} }};
  const nav = win.navigator;
  const suporta = () => 'serviceWorker' in nav && 'PushManager' in win && 'Notification' in win;
  const ios = /iP(hone|ad|od)/.test(nav.userAgent || '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  let ligado = ls.get(LIGADO) === '1', ocupado = false, enviando = false;

  function pintar(texto) {
    button.setAttribute('aria-pressed', String(ligado));
    button.setAttribute('aria-busy', String(ocupado));
    status.textContent = texto || ('Avisa com a tela bloqueada: ' + (ligado ? 'ativado' : 'desativado'));
  }
  function aluno() { try { return win.top === win && win.__AP_STUDENT_CONTEXT?.role === 'student' && !win.Android; } catch (_) { return false; } }
  async function token() {
    if (typeof win.APloadFirebase !== 'function') throw new Error('sem-login');
    const [app, auth] = await win.APloadFirebase();
    const a = app.getApps().find(x => x.name === '[DEFAULT]'), u = a && auth.getAuth(a).currentUser;
    if (!u) throw new Error('sem-login');
    return u.getIdToken();
  }
  async function pedir(corpo, manter) {
    const t = await token();
    const r = await win.fetch(FUNCAO, {method: 'POST', keepalive: !!manter, headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + t}, body: JSON.stringify(corpo)});
    if (!r.ok) { const e = new Error('http-' + r.status); e.status = r.status; throw e; }
    return r.json();
  }
  function b64(s) { const p = '='.repeat((4 - s.length % 4) % 4), b = win.atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }

  async function ativar() {
    if (!suporta()) {
      pintar(ios ? 'Instale o site na tela de início para usar o aviso' : 'Este navegador não mostra avisos');
      return;
    }
    // O iPhone só pergunta a permissão no toque: o pedido vem antes de qualquer espera.
    const permissao = win.Notification.requestPermission();
    ocupado = true; pintar('Ativando…');
    try {
      if (await permissao !== 'granted') { ligado = false; ocupado = false; pintar('Permita as notificações para ativar'); return; }
      const reg = await nav.serviceWorker.register('/sw-descanso.js', {scope: '/'});
      await nav.serviceWorker.ready;
      const chave = await win.fetch(FUNCAO + '?acao=chave').then(r => r.ok ? r.json() : Promise.reject(new Error('chave')));
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(chave.publicKey)});
      await pedir({acao: 'inscrever', inscricao: sub.toJSON()});
      ligado = true; ls.set(LIGADO, '1'); ocupado = false; pintar();
      try { await pedir({acao: 'testar'}); } catch (_) {}
    } catch (e) {
      ligado = false; ls.set(LIGADO, '0'); ocupado = false;
      pintar(e && e.message === 'sem-login' ? 'Entre na sua conta para ativar' : 'Não deu para ativar. Tente de novo.');
    }
  }
  async function desativar() {
    ocupado = true; pintar('Desativando…');
    ligado = false; ls.set(LIGADO, '0'); ls.set(PEND, null);
    try { await pedir({acao: 'desinscrever'}); } catch (_) {}
    try { const reg = await nav.serviceWorker?.getRegistration('/'); const sub = await reg?.pushManager?.getSubscription(); await sub?.unsubscribe(); } catch (_) {}
    ocupado = false; pintar();
  }
  button.addEventListener('click', () => { if (ocupado) return; ligado ? desativar() : ativar(); });

  // ── Descanso ──
  function pendente() { try { const v = JSON.parse(ls.get(PEND) || 'null'); return v && Number.isFinite(v.fim) ? v : null; } catch (_) { return null; } }
  function descansoAtivo(agora) {
    let melhor = null;
    try {
      if (typeof win.exStore !== 'function') return null;
      for (const [id, s] of Object.entries(win.exStore().active || {})) {
        const fim = Number(s?.restUntil) || 0;
        if (fim > agora + 2500 && fim <= agora + 3600000 && (!melhor || fim < melhor.fim)) melhor = {id, fim};
      }
    } catch (_) {}
    return melhor;
  }
  function nomeDoExercicio(id) {
    // exActiveId e exIndex são "let" da página (não ficam em window): lidos pelo nome, como no descanso nativo (1.12.326).
    try { if (typeof exActiveId !== 'undefined' && id === exActiveId && typeof win.exercisesFor === 'function') { const e = win.exercisesFor(id)[exIndex]; if (e?.name) return String(e.name).slice(0, 80); } } catch (_) {}
    return '';
  }
  // Marca o fim deste descanso como já avisado no registro de som do app (o mesmo que o descanso nativo do APK faz).
  function marcarAvisado(fim) {
    try {
      const dados = win.exStore(); let mudou = false;
      for (const s of Object.values(dados.active || {})) {
        if (Number(s?.restUntil) !== fim) continue;
        const cue = s.workoutAudioCue?.version === 1 ? s.workoutAudioCue : {version: 1, until: fim, start: true, end: false};
        if (cue.until === fim && cue.end !== true) { s.workoutAudioCue = {...cue, until: fim, end: true}; mudou = true; }
      }
      if (mudou) win.exSave(dados);
    } catch (_) {}
  }
  async function cancelar(p) {
    ls.set(PEND, null);
    try { await pedir({acao: 'cancelar', fim: p.fim}, true); } catch (_) {}
  }
  async function conferir() {
    if (!ligado || enviando || !aluno()) return;
    const agora = Date.now(), d = descansoAtivo(agora), p = pendente();
    // Passou do fim com o aviso agendado: o celular já avisou. Com a tela desligada, espera a volta (visibilitychange marca).
    if (p && p.fim <= agora) { if (!doc.hidden) { marcarAvisado(p.fim); ls.set(PEND, null); } return; }
    if (p && !doc.hidden && p.fim - agora <= ANTES_MS) { enviando = true; await cancelar(p); enviando = false; return; }
    if (p && (!d || d.fim !== p.fim)) { enviando = true; await cancelar(p); enviando = false; if (!d) return; }
    if (d && (!p || p.fim !== d.fim) && d.fim - agora > ANTES_MS) {
      enviando = true;
      try {
        const nome = nomeDoExercicio(d.id);
        await pedir({acao: 'agendar', fim: d.fim, texto: nome ? 'Volte ao treino · ' + nome : 'Volte ao treino'}, true);
        ls.set(PEND, JSON.stringify({fim: d.fim}));
      } catch (e) {
        if (e && e.status === 409) { ligado = false; ls.set(LIGADO, '0'); pintar('Ative o aviso de novo'); }
      }
      enviando = false;
    }
  }
  // Voltou com a tela ligada depois do fim: o aviso já veio pelo celular, então o som atrasado do app não toca.
  // Escuta na janela, em captura, para rodar antes do som do app (que escuta no document).
  win.addEventListener('visibilitychange', () => {
    const p = pendente();
    if (!doc.hidden && p && p.fim <= Date.now()) { marcarAvisado(p.fim); ls.set(PEND, null); }
    if (doc.hidden) conferir();
  }, true);
  win.addEventListener('pagehide', () => { conferir(); });
  win.setInterval(conferir, 1000);
  pintar();
  // Inscrição perdida (permissão tirada nos ajustes do celular): mostra desativado.
  if (ligado && (!suporta() || win.Notification.permission !== 'granted')) { ligado = false; ls.set(LIGADO, '0'); pintar(); }
  win.APRestPush = Object.freeze({pendente, ligado: () => ligado});
};

const script = '(function(){(' + initialize.toString() + ')(window,' + JSON.stringify(FUNCAO) + ')})();';

function aplicarAvisoDescanso(source) {
  if (typeof source !== 'string') throw new Error('index.html inválido');
  if (source.includes('id="apRestPushToggle"') || source.includes('id="ap-site-aluno-descanso-push"')) throw new Error('Aviso do descanso já presente');
  if (source.split(anchor).length !== 2) throw new Error('Âncora Configurações do perfil não encontrada uma única vez');
  for (const nome of ['function exStore(', 'function exSave(', 'restUntil', 'workoutAudioCue', 'window.APloadFirebase=']) {
    if (!source.includes(nome)) throw new Error('Estrutura do descanso mudou: ' + nome);
  }
  const fim = source.lastIndexOf('</body></html>');
  if (fim < 0 || source.slice(fim).trim() !== '</body></html>') throw new Error('Fim do index.html inesperado');
  const comBotao = source.replace(anchor, () => row + anchor);
  const corte = comBotao.lastIndexOf('</body></html>');
  return comBotao.slice(0, corte) + '<style id="ap-site-aluno-descanso-push-css">' + css + '</style><script id="ap-site-aluno-descanso-push">' + script + '</script>' + comBotao.slice(corte);
}

module.exports = {aplicarAvisoDescanso, initialize, serviceWorker, css, row, anchor, script, FUNCAO};

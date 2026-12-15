'use strict';
// Alarme do fim do descanso com a tela bloqueada (pedido do Tiago, 09/12/2026). Só na cópia servida do site do aluno; o pacote
// assinado e o APK não mudam.
//
// Por quê: com a tela bloqueada, o iPhone congela a página e pausa o Web Audio; o som do fim só tocava ao desbloquear. Um áudio
// comum (elemento <audio>) continua tocando bloqueado (teste do Tiago em iPhone, 09/12 15:29, página /teste-descanso.html).
// Como: ao começar o descanso (toque do aluno), o site monta um único áudio WAV = silêncio pelo tempo do descanso + o som do fim
// que o aluno usa hoje (som do professor, opção escolhida ou sinal padrão), já no volume dos avisos, e toca no elemento <audio>.
// O alarme toca no fim mesmo com a página congelada.
//  - Tocou: o fim deste descanso é marcado como avisado (workoutAudioCue.end, o mesmo registro do descanso nativo 1.12.326), e o
//    som antigo do fim não toca de novo.
//  - Pulou, mudou ou terminou o treino antes do fim: o áudio é cancelado.
//  - O celular recusou o áudio: nada é marcado e vale o jeito de antes.
//  - Voltou depois do fim e o áudio não chegou ao alarme (interrompido): toca o som do fim do jeito de antes, uma vez.
// Não roda dentro do APK (window.Android), para o professor nem em descansos de mais de 10 min.
//
// Música no treino (pedido do Tiago, 15/12/2026). No iPhone, o áudio que toca com a tela bloqueada pausa a música do aluno, e o
// iPhone não deixa um site ter as duas coisas (testes do Tiago no iPhone, 15/12, página teste-musica.html: os tipos que misturam
// com a música congelam com a tela bloqueada; trocar de tipo ao bloquear não funciona). Por isso, uma opção no Perfil, desligada
// por padrão e só no iPhone: ligada, o alarme pede ao iPhone o tipo de som "ambient" (mistura com a música, que continua) e mantém
// a tela acesa durante o descanso (Screen Wake Lock), para a página não congelar. Se o aluno bloquear a tela mesmo assim, o aviso
// toca ao desbloquear (o mesmo caminho de "voltou depois do fim"). Desligada, tudo funciona como antes. No Android a opção não
// aparece: lá a música e o alarme já tocam juntos (teste do Tiago, 15/12).

const initialize = function initialize(win) {
  'use strict';
  const doc = win.document, A = win.APWorkoutAudio;
  if (!A || typeof win.exSave !== 'function' || typeof win.exStore !== 'function' || typeof win.Audio !== 'function') return;
  const RATE = 16000, MAX_DESCANSO_S = 600, MAX_ALARME_S = 30, MIN_S = 1.5;
  const CHAVE_MUSICA = 'ap_site_aluno_musica_treino_v1';
  let el = null, armado = null, som = null, preparando = null, pedido = 0, trava = null, tipoMudado = false;

  // Opção "Música no treino": só no iPhone/iPad com navigator.audioSession (iOS 16.4+).
  function iphone() {
    try {
      const n = win.navigator || {}, ua = n.userAgent || '';
      return (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1)) && !!n.audioSession;
    } catch (_) { return false; }
  }
  // Se o armazenamento recusar, a escolha vale até fechar o app.
  let musicaMemoria = null;
  function preferenciaMusica() {
    if (musicaMemoria !== null) return musicaMemoria;
    try { return win.localStorage.getItem(CHAVE_MUSICA) === '1'; } catch (_) { return false; }
  }
  function modoMusica() { return iphone() && preferenciaMusica(); }
  function ajustarSessao(musica) {
    try {
      const s = win.navigator.audioSession;
      if (!s) return;
      if (musica) { if (s.type !== 'ambient') s.type = 'ambient'; tipoMudado = true; }
      else if (tipoMudado) { s.type = 'auto'; tipoMudado = false; }
    } catch (_) {}
  }
  function soltarTela() { const t = trava; trava = null; if (t) { try { Promise.resolve(t.release()).catch(() => {}); } catch (_) {} } }
  async function manterTela() {
    try {
      if (trava || !win.navigator?.wakeLock || doc.hidden) return;
      const t = await win.navigator.wakeLock.request('screen');
      if (!armado || !modoMusica() || trava) { try { Promise.resolve(t.release()).catch(() => {}); } catch (_) {} return; }
      trava = t;
      try { t.addEventListener('release', () => { if (trava === t) trava = null; }); } catch (_) {}
    } catch (_) {}
  }

  function aluno() { try { return win.top === win && win.__AP_STUDENT_CONTEXT?.role === 'student' && !!win.__AP_STUDENT_CONTEXT.storageId && !win.Android; } catch (_) { return false; } }
  function store() { try { return win.exStore() || {active: {}}; } catch (_) { return {active: {}}; } }

  // WAV PCM 16 bits mono: silêncio + alarme (já com volume).
  function wav(silencioS, pcm) {
    const sil = Math.max(0, Math.round(silencioS * RATE)), n = sil + pcm.length;
    const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < pcm.length; i++) { const x = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + (sil + i) * 2, Math.round(x * 32767), true); }
    return buf;
  }
  // Sinal padrão: três bipes de 880 Hz, como o som padrão do app.
  function sinalPadrao(vol) {
    const out = new Float32Array(Math.round(RATE * 0.9)), nivel = 0.35 * vol / 100;
    for (let k = 0; k < 3; k++) {
      const ini = Math.round(k * 0.32 * RATE), len = Math.round(0.23 * RATE);
      for (let i = 0; i < len; i++) { const env = Math.min(1, i / 240, (len - i) / 800); out[ini + i] = nivel * env * Math.sin(2 * Math.PI * 880 * i / RATE); }
    }
    return out;
  }
  // Mesmo som que o app tocaria no fim do descanso (ap-workout-audio: escolha do aluno, senão o do professor, senão o padrão).
  function escolha() {
    let o = {}, st = {};
    try { o = A.options('rest') || {}; st = A.status() || {}; } catch (_) {}
    const sel = o.removed ? 'default' : (o.selected || 'auto');
    const extra = (o.extra || []).find(x => x.slot === sel);
    const vol = Number.isFinite(st.volume) ? st.volume : 100;
    return {sel, vol, chave: [sel, sel === 'auto' ? st.kinds?.rest?.revision || '' : extra?.revision || '', vol, st.owner || ''].join('|')};
  }
  function lerEscolhaSalva(slot) {
    return new Promise(resolve => {
      try {
        const id = win.__AP_STUDENT_CONTEXT?.storageId, r = win.indexedDB.open('agenda_workout_audio_v1', 1);
        r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (_) {} resolve(null); };
        r.onerror = r.onblocked = () => resolve(null);
        r.onsuccess = () => {
          const db = r.result;
          try {
            const q = db.transaction('records', 'readonly').objectStore('records').get('student:' + id + ':rest-choice');
            q.onsuccess = () => { const v = q.result; db.close(); resolve(v?.kind === slot && v.data instanceof ArrayBuffer ? v.data : null); };
            q.onerror = () => { db.close(); resolve(null); };
          } catch (_) { db.close(); resolve(null); }
        };
      } catch (_) { resolve(null); }
    });
  }
  async function decodificar(bytes, vol) {
    const C = win.OfflineAudioContext || win.webkitOfflineAudioContext;
    if (!C) return null;
    const ctx = new C(1, RATE, RATE);
    const b = await new Promise((ok, erro) => { const p = ctx.decodeAudioData(bytes.slice(0), ok, erro); if (p && p.then) p.then(ok, erro); });
    const n = Math.min(b.length, Math.round(MAX_ALARME_S * b.sampleRate)), out = new Float32Array(Math.round(n * RATE / b.sampleRate));
    const canais = []; for (let c = 0; c < b.numberOfChannels; c++) canais.push(b.getChannelData(c));
    for (let i = 0; i < out.length; i++) {
      const j = Math.min(n - 1, Math.floor(i * b.sampleRate / RATE)); let s = 0;
      for (const ch of canais) s += ch[j];
      out[i] = s / canais.length * vol / 100;
    }
    return out;
  }
  async function preparar() {
    if (!aluno()) return;
    const e = escolha();
    if (som?.chave === e.chave || preparando === e.chave) return;
    preparando = e.chave; const meu = ++pedido;
    try {
      let bytes = null;
      if (e.sel === 'auto') { const f = await A.localFile('rest'); bytes = f ? await f.arrayBuffer() : null; }
      else if (e.sel !== 'default') { bytes = await lerEscolhaSalva(e.sel); if (!bytes) { if (meu === pedido) som = null; return; } }
      let pcm = null;
      if (bytes) { try { pcm = await decodificar(bytes, e.vol); } catch (_) { pcm = null; } }
      else if (e.vol > 0) pcm = sinalPadrao(e.vol);
      if (meu === pedido) som = pcm && pcm.length ? {chave: e.chave, pcm} : null;
    } catch (_) { if (meu === pedido) som = null; }
    finally { if (preparando === e.chave) preparando = null; }
  }

  function elemento() {
    if (!el) { el = new win.Audio(); el.preload = 'auto'; try { el.setAttribute('playsinline', ''); } catch (_) {} el.addEventListener('ended', () => limpar()); }
    return el;
  }
  function limpar() {
    const a = armado; armado = null;
    soltarTela();
    if (!a) return;
    try { if (el) { el.pause(); el.removeAttribute('src'); el.load(); } } catch (_) {}
    try { win.URL.revokeObjectURL(a.url); } catch (_) {}
  }
  function marcar(fim) {
    try {
      const dados = store(); let mudou = false;
      for (const s of Object.values(dados.active || {})) {
        if (Number(s?.restUntil) !== fim) continue;
        const cue = s.workoutAudioCue?.version === 1 && s.workoutAudioCue.until === fim ? s.workoutAudioCue : {version: 1, until: fim, start: true, end: false};
        if (cue.end !== true) { s.workoutAudioCue = {...cue, end: true}; mudou = true; }
      }
      if (mudou) win.exSave(dados);
    } catch (_) {}
  }
  function armar(id, fim, audio) {
    limpar();
    const t0 = Date.now(), sil = (fim - t0) / 1000;
    let url;
    try { url = win.URL.createObjectURL(new win.Blob([wav(sil, audio.pcm)], {type: 'audio/wav'})); } catch (_) { return; }
    const musica = modoMusica();
    const a = elemento(), meu = {id, fim, url, sil, ok: false, musica};
    armado = meu;
    ajustarSessao(musica);
    // Com a música, o cartão "Descanso" na tela bloqueada não deve tomar o lugar do app de música.
    if (!musica) {
      try {
        if (win.navigator?.mediaSession && typeof win.MediaMetadata === 'function') win.navigator.mediaSession.metadata = new win.MediaMetadata({title: 'Descanso', artist: 'Agenda Personal'});
      } catch (_) {}
    }
    a.src = url;
    let p;
    try { p = a.play(); } catch (_) { limpar(); return; }
    if (musica) manterTela();
    Promise.resolve(p).then(() => {
      if (armado !== meu) return;
      const atraso = (Date.now() - t0) / 1000;
      if (atraso > 0.05) { try { a.currentTime = Math.min(atraso, sil); } catch (_) {} }
      meu.ok = true; marcar(fim);
    }, () => { if (armado === meu) limpar(); });
  }
  // Com a música, o iPhone congela o áudio se a tela bloquear; ao voltar antes do fim, o áudio retomaria de onde parou e o alarme
  // atrasaria pelo tempo bloqueado. Realinha a posição ao relógio do descanso (só no modo música; o jeito padrão não muda).
  function realinhar(agora) {
    try {
      if (!el || el.ended) return;
      const esperado = armado.sil - (armado.fim - agora) / 1000;
      if (Math.abs(el.currentTime - esperado) > 0.75) el.currentTime = Math.max(0, esperado);
      if (el.paused) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
    } catch (_) {}
  }
  function chegouAoAlarme() { try { return !!el && (el.ended || el.currentTime > armado.sil); } catch (_) { return false; } }
  // Confere se o descanso armado ainda é o mesmo; arma um descanso novo.
  function conferir(antes) {
    if (!aluno()) { if (armado) limpar(); return; }
    const agora = Date.now(), ativos = store().active || {};
    if (armado) {
      const s = ativos[armado.id];
      if (!s || Number(s.restUntil) !== armado.fim) limpar();
      else if (agora >= armado.fim && !doc.hidden) {
        if (armado.ok && !chegouAoAlarme()) { try { A.play('rest').catch(() => {}); } catch (_) {} }
        if (!armado.ok || !chegouAoAlarme() || el?.ended) limpar();
      } else if (armado.musica && armado.ok && !doc.hidden) realinhar(agora);
    }
    if (!antes) return;
    // O som padrão pode ser preparado no próprio toque, mesmo no primeiro descanso.
    const e = escolha();
    if (som?.chave !== e.chave) preparar();
    // O primeiro toque precisa armar o <audio> no gesto do aluno. Se o som
    // personalizado ainda estiver carregando, usa o sinal padrão neste descanso.
    const audio = som?.chave === e.chave ? som : (e.vol > 0 ? {chave: e.chave, pcm: sinalPadrao(e.vol)} : null);
    if (!audio) return;
    for (const [id, s] of Object.entries(ativos)) {
      const fim = Number(s?.restUntil) || 0;
      if (fim === (Number(antes[id]) || 0) || (armado && armado.fim === fim)) continue;
      if (fim - agora > MIN_S * 1000 && fim - agora <= MAX_DESCANSO_S * 1000) { armar(id, fim, audio); break; }
    }
  }

  const anterior = win.exSave;
  win.exSave = function (data) {
    let antes = null;
    if (aluno()) { antes = {}; for (const [id, s] of Object.entries(store().active || {})) antes[id] = Number(s?.restUntil) || 0; }
    const r = anterior.apply(this, arguments);
    if (r !== false && antes) { try { conferir(antes); } catch (_) {} }
    return r;
  };
  // Botão "Música no treino" no Perfil. Vale a partir do próximo descanso.
  function opcaoMusica() {
    const b = doc.getElementById ? doc.getElementById('apSiteMusicaToggle') : null, st = doc.getElementById ? doc.getElementById('apSiteMusicaStatus') : null;
    if (!b || !st) return;
    if (!iphone()) { b.hidden = true; return; }
    b.hidden = false;
    const pintar = () => {
      const on = preferenciaMusica();
      b.setAttribute('aria-pressed', String(on));
      st.textContent = on ? 'Ligada: a música segue; deixe a tela ligada' : 'Desligada: o aviso pausa sua música';
    };
    pintar();
    b.addEventListener('click', () => { musicaMemoria = !preferenciaMusica(); try { win.localStorage.setItem(CHAVE_MUSICA, musicaMemoria ? '1' : '0'); } catch (_) {} pintar(); });
  }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) { conferir(null); preparar(); if (armado?.musica) manterTela(); } });
  win.addEventListener('ap-student-ready', () => { preparar(); });
  win.addEventListener('ap-account-changed', () => { limpar(); som = null; setTimeout(preparar, 1500); });
  try { A.subscribe(() => { setTimeout(preparar, 0); }); } catch (_) {}
  win.setInterval(() => { if (!doc.hidden) conferir(null); }, 1000);
  try { opcaoMusica(); } catch (_) {}
  preparar();
  setTimeout(preparar, 2000);
  win.APRestAlarm = Object.freeze({armado: () => armado && {...armado}, pronto: () => !!som, preparar, musica: modoMusica, _wav: wav});
};

const script = '(function(){(' + initialize.toString() + ')(window)})();';

// Linha "Música no treino" no Perfil, logo antes de Configurações (a mesma âncora do ajuste de tela, #219). Começa escondida; o
// script só a mostra no iPhone com navigator.audioSession.
const anchor = '<button type="button" class="profile-option" onclick="profileSettings()">';
const row = '<button id="apSiteMusicaToggle" type="button" class="profile-option" aria-pressed="false" hidden><span aria-hidden="true"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5.5l11-2V16"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg></span><div><strong>Música no treino</strong><small id="apSiteMusicaStatus">Desligada: o aviso pausa sua música</small></div><span class="ap-musica-switch" aria-hidden="true"></span></button>';
const css = '#apSiteMusicaToggle[hidden]{display:none!important}\n#apSiteMusicaToggle .ap-musica-switch{flex:0 0 40px;width:40px;height:24px;border-radius:14px;border:1px solid currentColor;position:relative;opacity:.65}\n#apSiteMusicaToggle .ap-musica-switch:after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:currentColor}\n#apSiteMusicaToggle[aria-pressed="true"] .ap-musica-switch{opacity:1;background:var(--prof-accent,#f52283);border-color:var(--prof-accent,#f52283);color:#fff}\n#apSiteMusicaToggle[aria-pressed="true"] .ap-musica-switch:after{left:19px}\n#apSiteMusicaToggle:focus-visible{outline:2px solid var(--prof-accent,#f52283);outline-offset:2px}';

function aplicarAlarmeDescanso(source) {
  if (typeof source !== 'string') throw new Error('index.html inválido');
  if (source.includes('id="ap-site-aluno-alarme-descanso"') || source.includes('id="apSiteMusicaToggle"')) throw new Error('Alarme do descanso já presente');
  for (const nome of ['function exStore(', 'function exSave(', 'restUntil', 'workoutAudioCue', 'id="ap-student-workout-audio"', 'global.APWorkoutAudio=Object.freeze(', 'localFile', "'agenda_workout_audio_v1'", "diskKey=(key,kind)=>key+':'+kind", "kind+'-choice'"]) {
    if (!source.includes(nome)) throw new Error('Estrutura do descanso mudou: ' + nome);
  }
  if (source.split(anchor).length !== 2) throw new Error('Âncora Configurações do perfil não encontrada uma única vez');
  const fim = source.lastIndexOf('</body></html>');
  if (fim < 0 || source.slice(fim).trim() !== '</body></html>') throw new Error('Fim do index.html inesperado');
  const comLinha = source.replace(anchor, () => row + anchor);
  const corte = comLinha.lastIndexOf('</body></html>');
  return comLinha.slice(0, corte) + '<style id="ap-site-aluno-musica-css">' + css + '</style><script id="ap-site-aluno-alarme-descanso">' + script + '</script>' + comLinha.slice(corte);
}

module.exports = {aplicarAlarmeDescanso, initialize, script, row, css, anchor};

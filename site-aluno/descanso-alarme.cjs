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
// com a música congelam com a tela bloqueada; trocar de tipo ao bloquear não funciona). Por isso, uma escolha no Perfil, só no
// iPhone, com duas opções e um texto curto embaixo (pedido do Tiago, 15/12, depois de testar a primeira versão, que era um
// interruptor liga/desliga):
//  - "Priorizar o aviso" (padrão): tudo como antes; o aviso toca com a tela bloqueada e a música pausa no descanso.
//  - "Priorizar a música": o alarme pede ao iPhone o tipo de som "ambient" (mistura com a música, que continua) e mantém a tela
//    acesa durante o descanso (Screen Wake Lock), para a página não congelar. Se o aluno bloquear a tela mesmo assim, o aviso toca
//    ao desbloquear (o mesmo caminho de "voltou depois do fim").
// A escolha fica guardada na mesma chave da primeira versão ('1' = música), então quem já tinha ligado continua com a música.
// Correção (15/12, noite: no teste do Tiago com aluno, "Priorizar a música" não tocou o aviso nem com a tela ligada): o modo
// música passa a seguir a página de teste que funcionou no iPhone ("TELA ACESA" + ambient): o próprio áudio toca o alarme até o
// fim, sem ser cortado; se ficou para trás (tela bloqueada, interrupção), pula direto para o alarme no mesmo áudio, em vez de
// cortar e tocar o som reserva do app (Web Audio), que pode não sair com a música de outro app tocando; o realinhamento só
// acontece ao voltar para a página (não a cada segundo); e o alarme sai mais alto (pico de 95% do volume dos avisos), porque
// toca por cima da música. O modo padrão ("Priorizar o aviso") não muda.
// No Android a escolha não aparece: lá a música e o alarme já tocam juntos (teste do Tiago, 15/12).

const initialize = function initialize(win) {
  'use strict';
  const doc = win.document, A = win.APWorkoutAudio;
  if (!A || typeof win.exSave !== 'function' || typeof win.exStore !== 'function' || typeof win.Audio !== 'function') return;
  const RATE = 16000, MAX_DESCANSO_S = 600, MAX_ALARME_S = 30, MIN_S = 1.5;
  const CHAVE_MUSICA = 'ap_site_aluno_musica_treino_v1';
  let el = null, armado = null, som = null, preparando = null, pedido = 0, trava = null, tipoMudado = false;

  // Escolha "Música no treino": só no iPhone/iPad com navigator.audioSession.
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
  // Modo música: o alarme toca por cima da música, então sobe até o pico de 95% do volume dos avisos (no máximo 4x; nunca abaixa).
  function alto(pcm, vol) {
    let pico = 0;
    for (let i = 0; i < pcm.length; i++) { const x = Math.abs(pcm[i]); if (x > pico) pico = x; }
    const ganho = pico > 0 ? Math.min(4, 0.95 * vol / 100 / pico) : 1;
    if (!(ganho > 1)) return pcm;
    const out = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] * ganho;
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
    const t0 = Date.now(), sil = (fim - t0) / 1000, musica = modoMusica();
    const pcm = musica ? alto(audio.pcm, escolha().vol) : audio.pcm;
    let url;
    try { url = win.URL.createObjectURL(new win.Blob([wav(sil, pcm)], {type: 'audio/wav'})); } catch (_) { return; }
    const a = elemento(), meu = {id, fim, url, sil, ok: false, musica, dur: pcm.length / RATE, pulou: 0};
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
  // Modo música, no fim do descanso com a página visível: o próprio áudio toca o alarme. Se ele ficou para trás, pula direto para o
  // alarme (uma vez) e retoma; só usa o som reserva do app se o iPhone recusar o áudio. Limpa ao terminar o áudio ('ended') ou,
  // por segurança, se ele não terminar até a duração do alarme + 10 s depois do pulo.
  function fimMusica(agora) {
    const a = armado;
    if (!el || el.ended) { limpar(); return; }
    if (a.pulou) { if (agora > a.pulou + (a.dur + 10) * 1000) limpar(); return; }
    a.pulou = agora;
    try { if (el.currentTime < a.sil) el.currentTime = a.sil; } catch (_) {}
    if (!el.paused) return;
    let p;
    try { p = el.play(); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).catch(() => { if (armado === a) { try { A.play('rest').catch(() => {}); } catch (_) {} limpar(); } });
  }
  function chegouAoAlarme() { try { return !!el && (el.ended || el.currentTime > armado.sil); } catch (_) { return false; } }
  // Confere se o descanso armado ainda é o mesmo; arma um descanso novo.
  function conferir(antes, voltou) {
    if (!aluno()) { if (armado) limpar(); return; }
    const agora = Date.now(), ativos = store().active || {};
    if (armado) {
      const s = ativos[armado.id];
      if (!s || Number(s.restUntil) !== armado.fim) limpar();
      else if (agora >= armado.fim && !doc.hidden) {
        if (armado.musica && armado.ok) fimMusica(agora);
        else {
          if (armado.ok && !chegouAoAlarme()) { try { A.play('rest').catch(() => {}); } catch (_) {} }
          if (!armado.ok || !chegouAoAlarme() || el?.ended) limpar();
        }
      } else if (voltou && armado.musica && armado.ok && !doc.hidden) realinhar(agora);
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
  // "Música no treino" no Perfil: linha que abre o painel com as duas escolhas, como o "Ícone do feedback". Vale a partir do
  // próximo descanso.
  function opcaoMusica() {
    const g = id => (doc.getElementById ? doc.getElementById(id) : null);
    const abrir = g('apSiteMusicaOpen'), painel = g('apSiteMusicaPanel'), st = g('apSiteMusicaStatus');
    if (!abrir || !painel || !st) return;
    if (!iphone()) { abrir.hidden = true; painel.hidden = true; return; }
    abrir.hidden = false;
    const pintar = () => {
      const musica = preferenciaMusica();
      for (const r of painel.querySelectorAll('input[name="apSiteMusicaModo"]')) r.checked = r.value === (musica ? 'musica' : 'aviso');
      st.textContent = musica ? 'Prioridade: música (deixe a tela acesa)' : 'Prioridade: aviso do descanso';
    };
    pintar();
    try {
      const ch = abrir.querySelector('[data-profile-icon="chevron"]');
      if (ch && !ch.firstChild && typeof win.profileSymbol === 'function') ch.innerHTML = win.profileSymbol('chevron');
    } catch (_) {}
    abrir.addEventListener('click', () => {
      const abrindo = painel.hidden;
      painel.hidden = !abrindo;
      abrir.setAttribute('aria-expanded', String(abrindo));
      if (!abrindo) return;
      pintar();
      try {
        const suave = !(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
        painel.focus({preventScroll: true});
        painel.scrollIntoView({block: 'nearest', behavior: suave ? 'smooth' : 'auto'});
      } catch (_) {}
    });
    painel.addEventListener('change', ev => {
      const r = ev.target;
      if (!r || r.name !== 'apSiteMusicaModo') return;
      musicaMemoria = r.value === 'musica';
      try { win.localStorage.setItem(CHAVE_MUSICA, musicaMemoria ? '1' : '0'); } catch (_) {}
      pintar();
    });
    win.addEventListener('ap-account-changed', () => { painel.hidden = true; abrir.setAttribute('aria-expanded', 'false'); });
  }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) { conferir(null, true); preparar(); if (armado?.musica) manterTela(); } });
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

// "Música no treino" no Perfil, logo antes de Configurações (a mesma âncora do ajuste de tela, #219): a linha e o painel das duas
// escolhas, no padrão do "Ícone do feedback" (profile-option + profile-panel, ícone de 27 px na cor de destaque). Começam
// escondidos; o script só os mostra no iPhone com navigator.audioSession.
const anchor = '<button type="button" class="profile-option" onclick="profileSettings()">';
const opcao = (valor, titulo, texto) => '<label class="ap-musica-opcao"><input type="radio" name="apSiteMusicaModo" value="' + valor + '"><span class="ap-musica-face"><span class="ap-musica-marca" aria-hidden="true"></span><span><strong>' + titulo + '</strong><small>' + texto + '</small></span></span></label>';
const row = '<button id="apSiteMusicaOpen" type="button" class="profile-option" aria-expanded="false" aria-controls="apSiteMusicaPanel" hidden>'
  + '<span class="ap-musica-icone" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></span>'
  + '<div><strong>Música no treino</strong><small id="apSiteMusicaStatus">Prioridade: aviso do descanso</small></div><span class="profile-chevron" data-profile-icon="chevron"></span></button>'
  + '<section id="apSiteMusicaPanel" class="profile-panel ap-musica-panel" tabindex="-1" aria-labelledby="apSiteMusicaTitulo" hidden><h2 id="apSiteMusicaTitulo">O que priorizar no descanso?</h2>'
  + '<div class="ap-musica-opcoes" role="radiogroup" aria-labelledby="apSiteMusicaTitulo">'
  + opcao('aviso', 'Priorizar o aviso', 'Toca mesmo com a tela bloqueada. Sua música pausa no descanso.')
  + opcao('musica', 'Priorizar a música', 'A música continua e o aviso toca junto. Deixe a tela acesa e o iPhone fora do silencioso.')
  + '</div><p>No iPhone, o aviso não toca junto com a música quando a tela está bloqueada. Em “Priorizar a música”, se você bloquear a tela, o aviso só toca quando você desbloquear.</p></section>';
const css = [
  '#apSiteMusicaOpen[hidden],#apSiteMusicaPanel[hidden]{display:none!important}',
  '#profileScreen .profile-option>.ap-musica-icone{display:inline-grid;place-items:center;flex:none}',
  '#profileScreen .profile-option>.ap-musica-icone svg{width:27px;height:27px;color:var(--prof-accent,#f52283);flex:none}',
  '#profileScreen .profile-panel.ap-musica-panel{display:grid;gap:10px;margin:0;padding:14px}',
  '.ap-musica-panel h2{margin:0;font-size:1.05em}',
  '.ap-musica-panel p{margin:0;font-size:12px;line-height:1.35;color:#c2ccd7}',
  '.ap-musica-opcoes{display:grid;gap:8px}',
  '.ap-musica-opcao{position:relative;display:block;-webkit-tap-highlight-color:transparent}',
  '.ap-musica-opcao input{position:absolute;top:0;right:0;bottom:0;left:0;z-index:2;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}',
  '.ap-musica-face{display:flex;align-items:flex-start;gap:12px;border:1px solid #2a414f;border-radius:11px;padding:12px 13px}',
  '.ap-musica-marca{position:relative;flex:none;width:18px;height:18px;margin-top:1px;border:2px solid #5b7080;border-radius:50%}',
  '.ap-musica-face strong{display:block;font-size:14px;margin-bottom:4px}',
  '.ap-musica-face small{display:block;font-size:11px;line-height:1.3;color:#c2ccd7}',
  '.ap-musica-opcao input:checked+.ap-musica-face{border-color:var(--prof-accent,#f52283);box-shadow:inset 0 0 0 1px var(--prof-accent,#f52283)}',
  '.ap-musica-opcao input:checked+.ap-musica-face .ap-musica-marca{border-color:var(--prof-accent,#f52283)}',
  '.ap-musica-opcao input:checked+.ap-musica-face .ap-musica-marca:after{content:"";position:absolute;top:3px;right:3px;bottom:3px;left:3px;border-radius:50%;background:var(--prof-accent,#f52283)}',
  '.ap-musica-opcao input:focus-visible+.ap-musica-face{outline:2px dashed var(--prof-accent,#f52283);outline-offset:3px}',
  '#profileScreen.profile-light .ap-musica-panel p,#profileScreen.profile-light .ap-musica-face small{color:#526271}',
  '#profileScreen.profile-light .ap-musica-face{border-color:#d5dee5}',
  '#profileScreen.profile-light .ap-musica-marca{border-color:#9aa8b4}',
].join('\n');

function aplicarAlarmeDescanso(source) {
  if (typeof source !== 'string') throw new Error('index.html inválido');
  if (source.includes('id="ap-site-aluno-alarme-descanso"') || source.includes('id="apSiteMusicaOpen"')) throw new Error('Alarme do descanso já presente');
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

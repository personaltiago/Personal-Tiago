// Descanso na tela bloqueada, no app do professor presencial (pedido do Tiago, 21/12/2026: "não tá aparecendo o contador quando eu
// bloqueio a tela"). Um site não pode desenhar sobre a tela bloqueada como o APK; o que o Android mostra ali é o cartão do
// tocador. Ao iniciar o descanso, a página toca um áudio com a duração exata dele (silêncio + o som do fim): o título do cartão é o
// cronômetro em contagem regressiva (Tiago, 21/12/2026: "mostrar só o cronômetro") e o som toca no fim mesmo com a página parada.
// É a mesma técnica do site do aluno (site-aluno/descanso-alarme.cjs), que não muda. O descanso e o cronômetro do app não mudam:
// este trecho só observa state.workoutRest.
(function (global) {
  'use strict';
  if (!global.__AP_PRESENCIAL_SITE || global.APPresencialDescanso) return;
  const TAXA = 16000, MAX = 600, doc = global.document;
  // 40 Hz a -66 dB: inaudível no celular e no fone, mas o Chrome conta como som tocando e não segura o relógio da página bloqueada.
  const FUNDO = 16;
  let el = null, armado = null, som = null, chaveSom = '';

  function sinal(volume) { // três bipes, como o som padrão
    const s = new Float32Array(Math.round(TAXA * 0.9));
    for (let k = 0; k < 3; k++) for (let i = 0, ini = Math.round(k * .32 * TAXA), n = Math.round(.23 * TAXA); i < n; i++) s[ini + i] = .5 * volume * Math.min(1, i / 240, (n - i) / 800) * Math.sin(2 * Math.PI * 880 * i / TAXA);
    return s;
  }
  const volume = () => { const v = global.APWorkoutAudio?.status?.().volume; return Number.isFinite(v) ? v / 100 : 1; };
  // O som de descanso escolhido pelo professor, já baixado pelo app; sem ele, o sinal padrão.
  async function preparar() {
    try {
      const A = global.APWorkoutAudio, chave = A?.status?.().kinds?.rest?.revision + '|' + volume(); if (!A || chave === chaveSom) return;
      const arq = await A.localFile('rest'); if (!arq) { som = null; chaveSom = chave; return; }
      const b = await new OfflineAudioContext(1, TAXA, TAXA).decodeAudioData(await arq.arrayBuffer()), n = Math.min(b.length, TAXA * 30), pcm = new Float32Array(n), v = volume();
      for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) pcm[i] += d[i] / b.numberOfChannels * v; }
      som = pcm; chaveSom = chave;
    } catch (_) { som = null; }
  }
  function wav(segundos, pcm) {
    const sil = Math.round(segundos * TAXA), n = sil + pcm.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), t = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    t(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, TAXA, true); v.setUint32(28, TAXA * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * 2, true);
    const fundo = new Int16Array(buf, 44, sil); for (let i = 0; i < sil; i++) fundo[i] = Math.round(FUNDO * Math.sin(2 * Math.PI * 40 * i / TAXA));
    new Int16Array(buf, 44 + sil * 2).set(Int16Array.from(pcm, x => Math.max(-1, Math.min(1, x)) * 32767));
    return new Blob([buf], {type: 'audio/wav'});
  }
  function limpar() {
    const a = armado; armado = null; if (!a) return;
    try { el.pause(); el.removeAttribute('src'); el.load(); } catch (_) {}
    URL.revokeObjectURL(a.url);
    try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } catch (_) {}
  }
  const falta = fim => { const s = Math.max(0, Math.ceil((fim - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function contar() { // só troca o título; a imagem do cartão não é recarregada
    if (!armado) return;
    try { const m = navigator.mediaSession.metadata, t = falta(armado.fim); if (m && m.title !== t) m.title = t; } catch (_) {}
  }
  function cartao(r) {
    try {
      const m = navigator.mediaSession;
      m.metadata = new MediaMetadata({title: falta(r.endAt), artist: String(r.student || '').trim().split(/\s+/)[0] + ' · ' + r.exercise, artwork: [{src: '/icon-512.png', sizes: '512x512', type: 'image/png'}]});
      // Pausar pelo cartão ou pelo fone calaria o aviso: o descanso só para dentro do app.
      for (const acao of ['pause', 'stop', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack']) try { m.setActionHandler(acao, acao === 'pause' ? () => { el?.play().catch(() => {}); } : null); } catch (_) {}
    } catch (_) {}
  }
  function armar(r) {
    limpar();
    const inicio = Date.now(), s = (r.endAt - inicio) / 1000; if (s < 1.5 || s > MAX) return;
    if (!el) { el = new Audio(); el.preload = 'auto'; el.addEventListener('timeupdate', contar); el.addEventListener('ended', () => { if (armado) { ultimo = armado.fim; limpar(); } }); }
    const meu = armado = {fim: r.endAt, s, ok: false, url: URL.createObjectURL(wav(s, som || sinal(volume())))};
    el.src = meu.url; cartao(r);
    el.play().then(() => { if (armado !== meu) return; const atraso = (Date.now() - inicio) / 1000; if (atraso > .1) el.currentTime = Math.min(atraso, s); meu.ok = true; }, () => { if (armado === meu) limpar(); });
  }
  let ultimo = 0; // fim do último descanso cujo som já tocou inteiro
  function observar() {
    const r = state.workoutRest;
    if (armado && r?.endAt !== armado.fim) limpar();
    if (r && r.endAt > Date.now() && armado?.fim !== r.endAt) armar(r);
  }
  const salvar = global.saveWorkoutRest; // já com os embrulhos do app
  global.saveWorkoutRest = function () { const x = salvar.apply(this, arguments); observar(); preparar(); return x; };
  const parar = global.stopWorkoutRest;
  global.stopWorkoutRest = function () { const x = parar.apply(this, arguments); observar(); return x; };
  // O áudio já toca o fim: o bipe do app só entra se ele não tocou.
  const bipe = global.workoutRestBeep;
  global.workoutRestBeep = function () {
    const r = state.workoutRest, fim = r?.endAt;
    if (fim && fim <= Date.now()) {
      if (ultimo === fim) return;
      if (armado?.fim === fim && armado.ok && !el.paused && el.currentTime >= armado.s - 1.5) return;
      if (armado?.fim === fim) limpar();
    }
    return bipe.apply(this, arguments);
  };
  const rotulos = global.updateWorkoutSessionLabels;
  global.updateWorkoutSessionLabels = function () {
    const x = rotulos.apply(this, arguments), st = doc.getElementById('workoutRestStatus');
    if (armado?.ok && st && /^Mantenha/.test(st.textContent)) st.textContent = 'O aviso toca mesmo com a tela bloqueada.';
    return x;
  };
  // Descanso trocado ou cancelado por outro caminho (finalizar, trocar de treino).
  setInterval(() => { if (armado && state.workoutRest?.endAt !== armado.fim) limpar(); else contar(); }, 500);
  try { global.APWorkoutAudio?.subscribe(() => setTimeout(preparar, 0)); } catch (_) {}
  setTimeout(preparar, 3000);
  global.APPresencialDescanso = Object.freeze({estado: () => armado && {fim: armado.fim, ok: armado.ok, duracao: el.duration, posicao: el.currentTime}, wav});
})(globalThis);

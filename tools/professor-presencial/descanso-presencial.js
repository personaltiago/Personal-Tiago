// Descanso na tela bloqueada, no app do professor presencial (pedido do Tiago, 21/12/2026: "não tá aparecendo o contador quando eu
// bloqueio a tela"). Um site não pode desenhar sobre a tela bloqueada como o APK; o que o Android mostra ali é o cartão do
// tocador. Ao iniciar o descanso, a página toca um áudio com a duração exata dele (silêncio + o som do fim): o título do cartão é o
// cronômetro em contagem regressiva (Tiago, 21/12/2026: "mostrar só o cronômetro") e o som toca no fim mesmo com a página parada.
// É a mesma técnica do site do aluno (site-aluno/descanso-alarme.cjs), que não muda. O descanso e o cronômetro do app não mudam:
// este trecho só observa state.workoutRest e state.lessonTimers.
// Fim da aula (Tiago, 21/12/2026: "quando finalizou a aula não despertou"): no APK quem desperta é o alarme do Android; na página o app
// só dava um bipe de 0,3 s. Agora, com o cronômetro da aula correndo e sem descanso, o cartão mostra o tempo da aula, em trechos de até
// 5 min de áudio, e o último traz 20 s de despertador. Se a aula acaba no meio de um descanso, o despertador vai no áudio dele.
(function (global) {
  'use strict';
  if (!global.__AP_PRESENCIAL_SITE || global.APPresencialDescanso) return;
  const TAXA = 32000, MAX = 600, TRECHO = 300, ALARME = 20, REPETE = 120, ATRASO = 180, doc = global.document;
  // 40 Hz a -66 dB: inaudível no celular e no fone, mas o Chrome conta como som tocando e não segura o relógio da página bloqueada.
  const FUNDO = 16;
  let el = null, armado = null, som = null, chaveSom = '', alarme = null, chaveAlarme = -1;
  let vibrou = 0, tratado = 0, bipado = 0, esperar = 0; // aula já vibrada; descanso já avisado; nova tentativa de tocar
  // Aulas cujo fim já foi avisado; guardadas na sessão para não despertar de novo se a página recarregar.
  const CHAVE = 'ap-presencial-aula-avisada', avisadas = new Set(); try { JSON.parse(sessionStorage.getItem(CHAVE) || '[]').forEach(x => avisadas.add(x)); } catch (_) {}
  const avisar = fim => { avisadas.add(fim); try { sessionStorage.setItem(CHAVE, JSON.stringify([...avisadas].slice(-20))); } catch (_) {} };

  function sinal(volume) { // três bipes, como o som padrão
    const s = new Float32Array(Math.round(TAXA * 0.9));
    for (let k = 0; k < 3; k++) for (let i = 0, ini = Math.round(k * .32 * TAXA), n = Math.round(.23 * TAXA); i < n; i++) s[ini + i] = .5 * volume * Math.min(1, i / 240, (n - i) / 800) * Math.sin(2 * Math.PI * 880 * i / TAXA);
    return s;
  }
  const volume = () => { const v = global.APWorkoutAudio?.status?.().volume; return Number.isFinite(v) ? v / 100 : 1; };
  // Toque próprio do fim da aula (Tiago, 22/12/2026: "não foi [...] aquele toque personalizado que tem no APK"). O do APK fica só no
  // armazenamento do Android e não vai para a conta; aqui o arquivo é escolhido uma vez e fica neste celular, já convertido. Repete até
  // encerrar, por no máximo 2 min, como a notificação do APK. Sem toque escolhido: dois tons alternados, por 20 s.
  let toque = null; // {nome, pcm: Int16Array}
  const guardar = (modo, f) => new Promise((ok, erro) => {
    const r = indexedDB.open('ap-presencial-toque', 1); r.onupgradeneeded = () => r.result.createObjectStore('t'); r.onerror = () => erro(r.error);
    r.onsuccess = () => { const db = r.result, tx = db.transaction('t', modo), q = f(tx.objectStore('t')); tx.oncomplete = () => { db.close(); ok(q.result); }; tx.onerror = tx.onabort = () => { db.close(); erro(tx.error); }; };
  });
  function trocar(novo) { toque = novo; alarme = null; if (armado?.aula) { limpar(); observar(); } }
  async function escolher(arquivo) {
    if (!arquivo?.size || arquivo.size > 8 * 1024 * 1024) throw Error('Escolha um áudio de até 8 MB.');
    let b; try { b = await new OfflineAudioContext(1, TAXA, TAXA).decodeAudioData(await arquivo.arrayBuffer()); } catch (_) { throw Error('Não foi possível ler esse áudio. Escolha outro arquivo.'); }
    const n = Math.min(b.length, TAXA * REPETE), x = new Float32Array(n); let pico = 0;
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / b.numberOfChannels; }
    for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(x[i]));
    if (n < TAXA / 10 || pico < .005) throw Error('Esse áudio está sem som. Escolha outro arquivo.');
    const novo = {nome: String(arquivo.name || 'Áudio').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 80), pcm: Int16Array.from(x, v => v * Math.min(8, .95 / pico) * 32767)};
    try { await guardar('readwrite', t => t.put(novo, 'aula')); } catch (_) { throw Error('Não foi possível salvar o toque neste celular.'); }
    try { navigator.storage?.persist?.(); } catch (_) {}
    trocar(novo); return novo.nome;
  }
  async function usarPadrao() { await guardar('readwrite', t => t.delete('aula')); trocar(null); }
  // Amostra de até 10 s, em outro elemento: não mexe no áudio da aula.
  let amostra = null;
  function pararAmostra() { const a = amostra; amostra = null; if (a) { a.el.pause(); URL.revokeObjectURL(a.url); a.fim(); } }
  function ouvir(fim) {
    pararAmostra(); const url = URL.createObjectURL(wav(Math.min(10, toque ? Math.max(1, toque.pcm.length / TAXA) : 10), [[0, despertador()]])), meu = amostra = {el: new Audio(url), url, fim};
    meu.el.onended = () => { if (amostra === meu) pararAmostra(); }; meu.el.play().catch(() => { if (amostra === meu) pararAmostra(); });
  }
  const duracao = () => toque ? REPETE : ALARME;
  function despertador() {
    const v = volume(); if (alarme && chaveAlarme === v) return alarme;
    if (toque) {
      const p = toque.pcm, passo = Math.max(p.length, TAXA), s = new Float32Array(REPETE * TAXA);
      for (let o = 0; o < s.length; o += passo) for (let i = 0; i < p.length && o + i < s.length; i++) s[o + i] = p[i] / 32768 * v;
      chaveAlarme = v; return alarme = s;
    }
    const s = new Float32Array(ALARME * TAXA), n = Math.round(.2 * TAXA);
    for (let c = 0; c < ALARME; c++) [[0, 988], [.24, 1319], [.48, 988], [.72, 1319]].forEach(([t, hz]) => {
      const ini = Math.round((c + t) * TAXA); for (let i = 0; i < n; i++) s[ini + i] = .8 * v * Math.min(1, i / 160, (n - i) / 500) * Math.sin(2 * Math.PI * hz * i / TAXA);
    });
    chaveAlarme = v; return alarme = s;
  }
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
  function wav(segundos, sons) { // fundo inaudível com a duração pedida + cada som no seu instante
    const n = Math.ceil(segundos * TAXA), buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), t = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    t(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, TAXA, true); v.setUint32(28, TAXA * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * 2, true);
    const x = new Int16Array(buf, 44), ciclo = TAXA / 40;
    for (let i = 0; i < Math.min(ciclo, n); i++) x[i] = Math.round(FUNDO * Math.sin(2 * Math.PI * i / ciclo));
    for (let feito = ciclo; feito < n; feito *= 2) x.copyWithin(feito, 0, Math.min(feito, n - feito));
    for (const [em, pcm] of sons) for (let i = 0, o = Math.round(em * TAXA); i < pcm.length && o + i < n; i++) x[o + i] = Math.max(-32767, Math.min(32767, x[o + i] + pcm[i] * 32767));
    return new Blob([buf], {type: 'audio/wav'});
  }
  function soltar() { const a = armado; armado = null; if (a) URL.revokeObjectURL(a.url); return a; }
  function limpar() {
    if (soltar()) calar();
  }
  function calar() {
    try { el.pause(); el.removeAttribute('src'); el.load(); } catch (_) {}
    try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } catch (_) {}
  }
  const falta = fim => { const s = Math.max(0, Math.ceil((fim - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function contar() { // só troca o título; a imagem do cartão não é recarregada
    if (!armado) return;
    try { const m = navigator.mediaSession.metadata, t = armado.aula && armado.aula <= Date.now() ? 'Fim da aula' : falta(armado.fim); if (m && m.title !== t) m.title = t; } catch (_) {}
    if (armado.aula && armado.aula <= Date.now() && vibrou !== armado.aula) { vibrou = armado.aula; try { navigator.vibrate?.([500, 250, 500, 250, 500]); } catch (_) {} }
  }
  function cartao(fim, nome, texto, aula) {
    try {
      const m = navigator.mediaSession, primeiro = String(nome || '').trim().split(/\s+/)[0];
      m.metadata = new MediaMetadata({title: falta(fim), artist: [primeiro, texto].filter(Boolean).join(' · '), artwork: [{src: '/icon-512.png', sizes: '512x512', type: 'image/png'}]});
      try { if (aula) m.setPositionState({duration: aula.total, position: Math.min(aula.total, Math.max(0, aula.total - (fim - Date.now()) / 1000)), playbackRate: 1}); else m.setPositionState(); } catch (_) {}
      // Pausar pelo cartão ou pelo fone calaria o aviso: só vale para calar o despertador da aula, quando ele já está tocando.
      const pausa = () => { if (armado?.aula && armado.aula <= Date.now()) { avisar(armado.aula); limpar(); } else el?.play().catch(() => {}); };
      for (const acao of ['pause', 'stop', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack']) try { m.setActionHandler(acao, acao === 'pause' ? pausa : null); } catch (_) {}
    } catch (_) {}
  }
  // Aula com cronômetro correndo, ou que acabou de acabar e ainda não foi avisada nem encerrada.
  const aulas = () => Object.values(state.lessonTimers || {}).filter(t => t && Number.isFinite(Number(t.endAt)));
  const aulaAtual = () => aulas().filter(t => t.endAt > Date.now() - ATRASO * 1000 && !avisadas.has(t.endAt)).sort((a, b) => a.endAt - b.endAt)[0];
  function tocar(dados, segundos, sons, aoVivo) {
    const inicio = Date.now();
    if (!el) { el = new Audio(); el.preload = 'auto'; el.addEventListener('timeupdate', contar); el.addEventListener('ended', () => { const a = soltar(); if (!a) return; if (a.tipo === 'descanso') tratado = a.fim; if (a.aula) avisar(a.aula); observar(); if (!armado) calar(); /* sem intervalo entre os trechos: o cartão não some */ }); }
    const meu = armado = {...dados, ok: false, url: URL.createObjectURL(wav(segundos, sons))};
    el.src = meu.url; aoVivo();
    el.play().then(() => { if (armado !== meu) return; const atraso = (Date.now() - inicio) / 1000; if (atraso > .1) el.currentTime = Math.min(atraso, segundos); meu.ok = true; }, () => { if (armado === meu) { limpar(); esperar = Date.now() + 10000; } });
  }
  function armarDescanso(r) {
    limpar();
    const agora = Date.now(), s = (r.endAt - agora) / 1000; if (s < 1.5 || s > MAX) return false;
    const aviso = som || sinal(volume()), janela = r.endAt + aviso.length / TAXA * 1000, t = aulaAtual(), junto = t && t.endAt <= janela, em = junto ? Math.max(0, (t.endAt - agora) / 1000) : 0;
    tocar({tipo: 'descanso', fim: r.endAt, s, janela, em, aula: junto ? t.endAt : 0}, Math.max(s + aviso.length / TAXA, junto ? em + duracao() : 0), junto ? [[s, aviso], [em, despertador()]] : [[s, aviso]], () => cartao(r.endAt, r.student, r.exercise));
    return true;
  }
  function armarAula(t) {
    limpar();
    const falta = (t.endAt - Date.now()) / 1000, em = Math.max(0, falta), final = em <= TRECHO, inicio = Number(t.startedAt), total = Math.max(1, em, inicio > 0 ? (t.endAt - inicio) / 1000 : (Number(t.duration) || 0) * 60);
    tocar({tipo: 'aula', fim: t.endAt, s: em, em, aula: final ? t.endAt : 0}, final ? em + duracao() : TRECHO, final ? [[em, despertador()]] : [], () => cartao(t.endAt, studentById(t.studentId)?.name, 'Aula', {total}));
  }
  // O áudio armado ainda é o certo?
  function vale(a) {
    const r = state.workoutRest, agora = Date.now();
    if (a.aula && !aulas().some(t => t.endAt === a.aula)) return false; // aula encerrada: cala o despertador
    if (a.tipo === 'descanso') return r?.endAt === a.fim && (a.aula || !aulas().some(t => t.endAt > agora && t.endAt <= a.janela));
    return !(r?.endAt > agora && r.endAt - agora <= MAX * 1000) && aulas().some(t => t.endAt === a.fim) && !(aulaAtual()?.endAt < a.fim);
  }
  function observar() {
    const agora = Date.now(), soou = armado?.aula && armado.ok ? el.currentTime - armado.em : 0;
    if (armado && !vale(armado)) { if (soou > 0) avisar(armado.aula); limpar(); }
    // Outro som do celular (música, ligação) pausou o áudio: no fim da aula o despertador toca assim mesmo, a não ser que já tenha soado.
    if (armado?.ok && el.paused && !el.ended && aulaAtual()?.endAt <= agora) { if (soou > 3) avisar(armado.aula); limpar(); }
    if (armado || Date.now() < esperar || navigator.userActivation?.hasBeenActive === false) return;
    const r = state.workoutRest, t = aulaAtual();
    if (r && r.endAt > Date.now() && armarDescanso(r)) return;
    if (t && !(r && r.endAt > Date.now() && r.endAt - Date.now() < 1500)) armarAula(t);
  }
  const salvar = global.saveWorkoutRest; // já com os embrulhos do app
  global.saveWorkoutRest = function () { const x = salvar.apply(this, arguments); esperar = 0; observar(); preparar(); return x; };
  const parar = global.stopWorkoutRest;
  global.stopWorkoutRest = function () { const x = parar.apply(this, arguments); observar(); return x; };
  // O app usa o mesmo bipe para o fim do descanso e o fim da aula. O da aula é sempre o despertador daqui; o do descanso só entra se o
  // áudio não tocou.
  const bipe = global.workoutRestBeep;
  global.workoutRestBeep = function () {
    const r = state.workoutRest, fim = r?.endAt;
    if (!(fim && fim <= Date.now() && r.notified && bipado !== fim)) { setTimeout(observar, 0); return; }
    bipado = fim;
    if (tratado === fim) return;
    if (armado?.tipo === 'descanso' && armado.fim === fim && armado.ok && !el.paused && el.currentTime >= armado.s - 1.5) return;
    if (armado?.fim === fim) limpar();
    return bipe.apply(this, arguments);
  };
  const ajuda = global.lessonTimerHelp;
  global.lessonTimerHelp = function () { const t = ajuda.apply(this, arguments); return armado?.ok && !el.paused && /^Mantenha esta página/.test(t) ? 'O despertador toca mesmo com a tela bloqueada.' : t; };
  const rotulos = global.updateWorkoutSessionLabels;
  global.updateWorkoutSessionLabels = function () {
    const x = rotulos.apply(this, arguments), st = doc.getElementById('workoutRestStatus');
    if (armado?.ok && st && /^Mantenha/.test(st.textContent)) st.textContent = 'O aviso toca mesmo com a tela bloqueada.';
    return x;
  };
  // Iniciar ou encerrar a aula, trocar ou cancelar o descanso por qualquer caminho.
  setInterval(() => { observar(); contar(); }, 500);
  doc.addEventListener('pointerdown', () => { esperar = 0; }, true);
  try { global.APWorkoutAudio?.subscribe(() => setTimeout(preparar, 0)); } catch (_) {}
  setTimeout(preparar, 3000);
  guardar('readonly', t => t.get('aula')).then(t => { if (!toque && t?.pcm?.length) trocar(t); }, () => {});
  global.APPresencialToque = Object.freeze({nome: () => toque?.nome || '', escolher, usarPadrao, ouvir, parar: pararAmostra, tocando: () => !!amostra});
  global.APPresencialDescanso = Object.freeze({estado: () => armado && {tipo: armado.tipo, fim: armado.fim, aula: armado.aula, ok: armado.ok, tocando: !el.paused, duracao: el.duration, posicao: el.currentTime}});
})(globalThis);

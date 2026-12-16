'use strict';
// Testes do alarme do fim do descanso (descanso-alarme.cjs), sem navegador: janela simulada com exStore/exSave, o registro
// workoutAudioCue como o bloco ap-student-workout-audio grava, APWorkoutAudio e o elemento <audio>.
// Uso: node site-aluno/testar-descanso-alarme.cjs [index.html real para conferir a montagem]
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {initialize, aplicarAlarmeDescanso, script, row, css, anchor} = require('./descanso-alarme.cjs');

const espera = (ms = 0) => new Promise(r => setTimeout(r, ms));
let falhas = 0, total = 0;
async function caso(nome, fn) {
  total++;
  try { await fn(); console.log('ok   ' + nome); } catch (e) { falhas++; console.log('FALHA ' + nome + ': ' + (e && e.stack || e)); }
}

function janela({papel = 'student', android = false, playFalha = false, sel = 'default', volume = 80, removed = false, iphone = false, audioSession = iphone, wakeLock = iphone, musica = null, armazenamentoFalha = false} = {}) {
  const listeners = {}, docListeners = {}, ticks = [];
  const guardado = new Map(); if (musica !== null) guardado.set('ap_site_aluno_musica_treino_v1', musica);
  const travas = [], sessao = audioSession ? {type: 'auto', tipos: []} : null;
  if (sessao) { let t = 'auto'; Object.defineProperty(sessao, 'type', {get: () => t, set: v => { t = v; sessao.tipos.push(v); }}); }
  // Perfil: linha "Música no treino", painel com as duas escolhas (rádios) e o texto de estado.
  const abrir = {hidden: true, attrs: {}, ev: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(k, f) { this.ev[k] = f; }, querySelector: () => null};
  const radios = ['aviso', 'musica'].map(value => ({name: 'apSiteMusicaModo', value, checked: false}));
  const painel = {hidden: true, ev: {}, focou: 0, querySelectorAll: () => radios, addEventListener(k, f) { this.ev[k] = f; }, focus() { this.focou++; }, scrollIntoView() {}};
  const status = {textContent: ''};
  let dados = {active: {}};
  const tocados = [], audios = [];
  class FakeAudio {
    constructor() { this.src = ''; this.paused = true; this.currentTime = 0; this.ended = false; this.ev = {}; this.pauses = 0; audios.push(this); }
    setAttribute() {} removeAttribute(k) { if (k === 'src') this.src = ''; } load() {}
    addEventListener(k, f) { this.ev[k] = f; }
    play() { if (playFalha) return Promise.reject(new Error('NotAllowedError')); this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; this.pauses++; }
  }
  const urls = new Map(); let nUrl = 0;
  const win = {
    top: null, Android: android ? {} : undefined,
    __AP_STUDENT_CONTEXT: {role: papel, storageId: 'aluno1'},
    document: {hidden: false, addEventListener(k, f) { (docListeners[k] = docListeners[k] || []).push(f); },
      getElementById: id => ({apSiteMusicaOpen: abrir, apSiteMusicaPanel: painel, apSiteMusicaStatus: status})[id] || null},
    localStorage: {getItem: k => { if (armazenamentoFalha) throw new Error('negado'); return guardado.has(k) ? guardado.get(k) : null; }, setItem: (k, v) => { if (armazenamentoFalha) throw new Error('negado'); guardado.set(k, String(v)); }},
    MediaMetadata: class { constructor(m) { Object.assign(this, m); } },
    addEventListener(k, f) { (listeners[k] = listeners[k] || []).push(f); },
    setInterval(f) { ticks.push(f); return 0; },
    Audio: FakeAudio,
    Blob: class { constructor(partes) { this.size = partes.reduce((n, p) => n + p.byteLength, 0); this.partes = partes; } },
    URL: {createObjectURL(b) { const u = 'blob:' + (++nUrl); urls.set(u, b); return u; }, revokeObjectURL(u) { urls.delete(u); }},
    navigator: {
      userAgent: iphone ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1' : 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
      maxTouchPoints: 5, mediaSession: {metadata: null},
      ...(sessao ? {audioSession: sessao} : {}),
      ...(wakeLock ? {wakeLock: {request: async tipo => { const t = {tipo, solto: false, ev: {}, release() { this.solto = true; return Promise.resolve(); }, addEventListener(k, f) { this.ev[k] = f; }}; travas.push(t); return t; }}} : {}),
    },
    APWorkoutAudio: {
      options: () => ({selected: sel, removed, extra: []}),
      status: () => ({volume, owner: 'student:aluno1', kinds: {rest: {revision: 'r1'}}}),
      localFile: async () => null,
      play: async k => { tocados.push(k); return true; },
      subscribe() {},
    },
    exStore: () => JSON.parse(JSON.stringify(dados)),
  };
  win.top = win;
  // exSave como o ap-student-workout-audio deixa: grava e registra o cue do descanso.
  win.exSave = function (d) {
    for (const s of Object.values(d.active || {})) {
      const until = Number(s.restUntil) || 0;
      if (!until) continue;
      if (!(s.workoutAudioCue?.version === 1 && s.workoutAudioCue.until === until)) s.workoutAudioCue = {version: 1, until, start: true, end: until <= Date.now()};
    }
    dados = JSON.parse(JSON.stringify(d)); return true;
  };
  return {win, tocados, audios, urls, listeners, docListeners, tick: () => ticks.forEach(f => f()), abrir, painel, radios, status, travas, sessao, guardado, get dados() { return dados; }, set hidden(v) { win.document.hidden = v; }};
}
async function iniciar(j) { initialize(j.win); await j.win.APRestAlarm.preparar(); }
// Toque do aluno numa das duas escolhas do painel (o navegador marca o rádio e dispara "change").
function escolher(j, valor) { const r = j.radios.find(x => x.value === valor); j.radios.forEach(x => { x.checked = x === r; }); j.painel.ev.change({target: r}); }
const marcado = j => j.radios.filter(x => x.checked).map(x => x.value).join(',');
// Executa f com o relógio em t (ms).
function em(t, f) { const real = Date.now; Date.now = () => t; try { return f(); } finally { Date.now = real; } }
// Pico do alarme no WAV entregue ao <audio> (0 a 1).
function picoWav(j, url) { const b = j.urls.get(url), v = new DataView(b.partes[0]); let m = 0; for (let o = 44; o + 1 < v.byteLength; o += 2) m = Math.max(m, Math.abs(v.getInt16(o, true))); return m / 32767; }
function descanso(j, seg) { const d = j.win.exStore(); d.active.t1 = {...(d.active.t1 || {}), restUntil: Date.now() + seg * 1000}; j.win.exSave(d); return d.active.t1.restUntil; }

(async () => {
  await caso('arma o alarme ao começar o descanso e marca o fim como avisado', async () => {
    const j = janela(); await iniciar(j);
    assert.ok(j.win.APRestAlarm.pronto(), 'som preparado');
    const fim = descanso(j, 60); await espera(5);
    const a = j.win.APRestAlarm.armado();
    assert.ok(a && a.fim === fim && a.ok, 'armado e tocando');
    assert.equal(j.audios.length, 1); assert.equal(j.audios[0].paused, false);
    assert.equal(j.dados.active.t1.workoutAudioCue.end, true, 'som antigo do fim não toca de novo');
  });
  await caso('primeiro descanso com som padrão e gravação sem retorno explícito', async () => {
    const j = janela();
    const salvar = j.win.exSave;
    j.win.exSave = dados => { salvar(dados); };
    initialize(j.win);
    const fim = descanso(j, 30);
    assert.equal(j.audios.length, 1);
    assert.equal(j.audios[0].paused, false, 'play chamado durante o início do descanso');
    await espera();
    assert.equal(j.win.APRestAlarm.armado().fim, fim);
  });
  await caso('WAV com silêncio pelo tempo do descanso e o alarme no fim', async () => {
    const j = janela({volume: 50}); await iniciar(j);
    descanso(j, 30); await espera(5);
    const blob = j.urls.get(j.audios[0].src), v = new DataView(blob.partes[0]);
    assert.equal(String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)), 'RIFF');
    assert.equal(v.getUint32(24, true), 16000);
    const n = v.getUint32(40, true) / 2, sil = Math.round(30 * 16000);
    assert.ok(Math.abs(n - (sil + Math.round(16000 * 0.9))) < 200, 'duração ≈ descanso + alarme');
    let max = 0; for (let i = 0; i < sil - 400; i += 97) max = Math.max(max, Math.abs(v.getInt16(44 + i * 2, true)));
    assert.equal(max, 0, 'silêncio antes do fim');
    let pico = 0; for (let i = sil; i < n; i++) pico = Math.max(pico, Math.abs(v.getInt16(44 + i * 2, true)));
    assert.ok(pico > 4000 && pico < 0.35 * 32767 * 0.5 + 50, 'alarme no volume dos avisos (50%)');
  });
  await caso('pular o descanso cancela o alarme', async () => {
    const j = janela(); await iniciar(j);
    descanso(j, 60); await espera(5);
    const url = j.audios[0].src, d = j.win.exStore(); d.active.t1.restUntil = 0; j.win.exSave(d);
    assert.equal(j.win.APRestAlarm.armado(), null); assert.ok(j.audios[0].paused); assert.ok(!j.urls.has(url), 'áudio liberado');
  });
  await caso('trocar o descanso arma o novo e cancela o antigo', async () => {
    const j = janela(); await iniciar(j);
    descanso(j, 60); await espera(5); const fim2 = descanso(j, 90); await espera(5);
    assert.equal(j.win.APRestAlarm.armado().fim, fim2); assert.equal(j.urls.size, 1);
  });
  await caso('terminar o treino cancela o alarme', async () => {
    const j = janela(); await iniciar(j);
    descanso(j, 60); await espera(5); j.win.exSave({active: {}});
    assert.equal(j.win.APRestAlarm.armado(), null);
  });
  await caso('celular recusou o áudio: não marca, vale o jeito de antes', async () => {
    const j = janela({playFalha: true}); await iniciar(j);
    descanso(j, 60); await espera(5);
    assert.equal(j.win.APRestAlarm.armado(), null); assert.equal(j.dados.active.t1.workoutAudioCue.end, false);
  });
  await caso('voltou depois do fim sem o áudio chegar ao alarme: toca o som do fim uma vez', async () => {
    const j = janela(); await iniciar(j);
    const fim = descanso(j, 2); await espera(5);
    j.audios[0].currentTime = 0.3; // interrompido
    const real = Date.now; Date.now = () => fim + 5000;
    try { j.docListeners.visibilitychange.forEach(f => f()); } finally { Date.now = real; }
    assert.deepEqual(j.tocados, ['rest']); assert.equal(j.win.APRestAlarm.armado(), null);
  });
  await caso('voltou depois do fim com o alarme tocado: não toca de novo', async () => {
    const j = janela(); await iniciar(j);
    const fim = descanso(j, 2); await espera(5);
    j.audios[0].ended = true; j.audios[0].currentTime = 3;
    const real = Date.now; Date.now = () => fim + 5000;
    try { j.docListeners.visibilitychange.forEach(f => f()); } finally { Date.now = real; }
    assert.deepEqual(j.tocados, []);
  });
  await caso('não roda no APK (Android), para professor nem em descanso de mais de 10 min', async () => {
    for (const op of [{android: true}, {papel: 'teacher'}]) {
      const j = janela(op); await iniciar(j); descanso(j, 60); await espera(5);
      assert.equal(j.audios.length, 0, JSON.stringify(op));
    }
    const j = janela(); await iniciar(j); descanso(j, 700); await espera(5);
    assert.equal(j.audios.length, 0, 'descanso longo');
  });
  await caso('volume zero sem som do professor: não arma (sem som para tocar)', async () => {
    const j = janela({volume: 0}); await iniciar(j); descanso(j, 60); await espera(5);
    assert.equal(j.audios.length, 0);
  });
  await caso('música desligada no iPhone: funciona como antes (cartão Descanso, sem mudar o tipo de som, sem tela acesa)', async () => {
    const j = janela({iphone: true}); await iniciar(j);
    descanso(j, 60); await espera(5);
    assert.ok(j.win.APRestAlarm.armado().ok);
    assert.deepEqual(j.sessao.tipos, [], 'tipo de som intocado');
    assert.equal(j.travas.length, 0, 'sem tela acesa');
    assert.equal(j.win.navigator.mediaSession.metadata.title, 'Descanso');
    assert.equal(j.abrir.hidden, false, 'linha aparece no iPhone');
    assert.equal(j.painel.hidden, true, 'painel começa fechado');
    assert.equal(marcado(j), 'aviso', 'padrão: priorizar o aviso');
    assert.equal(j.status.textContent, 'Prioridade: aviso do descanso');
  });
  await caso('música ligada no iPhone: mistura com a música, sem cartão Descanso, tela acesa só durante o descanso', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    const fim = descanso(j, 60); await espera(5);
    const a = j.win.APRestAlarm.armado();
    assert.ok(a && a.ok && a.fim === fim && a.musica, 'armado no modo música');
    assert.equal(j.sessao.type, 'ambient');
    assert.equal(j.win.navigator.mediaSession.metadata, null, 'não toma o cartão do app de música');
    assert.equal(j.travas.length, 1); assert.equal(j.travas[0].tipo, 'screen'); assert.equal(j.travas[0].solto, false);
    assert.equal(j.dados.active.t1.workoutAudioCue.end, true, 'som antigo não repete');
    const d = j.win.exStore(); d.active.t1.restUntil = 0; j.win.exSave(d);
    assert.equal(j.travas[0].solto, true, 'tela liberada ao pular o descanso');
    assert.equal(j.win.APRestAlarm.armado(), null);
  });
  await caso('música ligada: fim do áudio libera a tela', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    descanso(j, 30); await espera(5);
    j.audios[0].ended = true; j.audios[0].ev.ended();
    assert.equal(j.travas[0].solto, true); assert.equal(j.win.APRestAlarm.armado(), null);
  });
  await caso('música ligada e tela bloqueada: ao desbloquear depois do fim, o próprio áudio pula para o alarme (sem som reserva)', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    const fim = descanso(j, 2); await espera(5);
    const a = j.audios[0], sil = j.win.APRestAlarm.armado().sil;
    a.currentTime = 0.4; a.paused = true; // o iPhone congela o áudio que mistura com a música
    em(fim + 8000, () => j.docListeners.visibilitychange.forEach(f => f()));
    assert.equal(a.currentTime, sil, 'pulou para o começo do alarme'); assert.equal(a.paused, false, 'voltou a tocar');
    assert.deepEqual(j.tocados, [], 'sem o som reserva do app');
    em(fim + 9000, () => j.tick());
    assert.equal(a.currentTime, sil, 'pula uma vez só'); assert.deepEqual(j.tocados, []);
    a.ended = true; a.ev.ended();
    assert.equal(j.win.APRestAlarm.armado(), null); assert.ok(j.travas.every(t => t.solto), 'nenhuma tela acesa sobrando');
  });
  await caso('música ligada, tela ligada: áudio um pouco atrasado no fim pula para o alarme em vez de ser cortado', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    const fim = descanso(j, 30); await espera(5);
    const a = j.audios[0], sil = j.win.APRestAlarm.armado().sil;
    a.currentTime = sil - 0.4; // 0,4 s atrás do relógio, tocando
    em(fim + 300, () => j.tick());
    assert.equal(a.currentTime, sil); assert.equal(a.paused, false);
    assert.deepEqual(j.tocados, [], 'não corta nem toca o som reserva');
    assert.ok(j.win.APRestAlarm.armado(), 'continua armado até o fim do áudio');
  });
  await caso('música ligada: se o iPhone recusar retomar o áudio no fim, toca o som reserva uma vez', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    const fim = descanso(j, 30); await espera(5);
    const a = j.audios[0]; a.paused = true; a.play = () => Promise.reject(new Error('NotAllowedError'));
    em(fim + 500, () => j.tick()); await espera(5);
    assert.deepEqual(j.tocados, ['rest']); assert.equal(j.win.APRestAlarm.armado(), null);
  });
  await caso('música ligada: se o áudio não terminar depois do pulo, limpa por segurança', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    const fim = descanso(j, 30); await espera(5);
    const dur = j.win.APRestAlarm.armado().dur;
    em(fim + 500, () => j.tick());
    em(fim + 500 + (dur + 9) * 1000, () => j.tick()); assert.ok(j.win.APRestAlarm.armado(), 'ainda espera');
    em(fim + 500 + (dur + 11) * 1000, () => j.tick()); assert.equal(j.win.APRestAlarm.armado(), null);
    assert.deepEqual(j.tocados, []);
  });
  await caso('música ligada: não mexe na posição do áudio a cada segundo com a tela ligada (só ao voltar para a página)', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    const fim = descanso(j, 60); await espera(5);
    const a = j.audios[0]; a.currentTime = 10;
    em(fim - 30000, () => j.tick());
    assert.equal(a.currentTime, 10, 'o relógio de 1 s não realinha');
  });
  await caso('música ligada: alarme mais alto (pico de 95% do volume dos avisos); jeito padrão com o volume de antes', async () => {
    const m = janela({iphone: true, musica: '1'}); await iniciar(m); descanso(m, 30); await espera(5);
    const d = janela({iphone: true}); await iniciar(d); descanso(d, 30); await espera(5);
    const pm = picoWav(m, m.win.APRestAlarm.armado().url), pd = picoWav(d, d.win.APRestAlarm.armado().url);
    assert.ok(Math.abs(pm - 0.95 * 0.8) < 0.01, 'música: ' + pm.toFixed(3));
    assert.ok(Math.abs(pd - 0.35 * 0.8) < 0.01, 'padrão: ' + pd.toFixed(3));
  });
  await caso('música ligada e volta à página antes do fim: pede a tela acesa de novo', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    descanso(j, 60); await espera(5);
    j.travas[0].solto = true; j.travas[0].ev.release(); // o iPhone solta a tela acesa ao sair da página
    j.docListeners.visibilitychange.forEach(f => f()); await espera(5);
    assert.equal(j.travas.length, 2); assert.equal(j.travas[1].solto, false);
  });
  await caso('música ligada e tela bloqueada no meio do descanso: ao voltar antes do fim, realinha o alarme ao relógio', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    const fim = descanso(j, 60); await espera(5);
    const a = j.audios[0], sil = j.win.APRestAlarm.armado().sil;
    a.currentTime = 10; a.paused = true; // congelado 20 s com a tela bloqueada
    const real = Date.now; Date.now = () => fim - 30000;
    try { j.docListeners.visibilitychange.forEach(f => f()); } finally { Date.now = real; }
    assert.ok(Math.abs(a.currentTime - (sil - 30)) < 0.01, 'posição = tempo real do descanso');
    assert.equal(a.paused, false, 'voltou a tocar');
    assert.ok(j.win.APRestAlarm.armado(), 'continua armado'); assert.deepEqual(j.tocados, []);
  });
  await caso('música desligada: nunca mexe na posição do áudio (jeito padrão intacto)', async () => {
    const j = janela({iphone: true}); await iniciar(j);
    const fim = descanso(j, 60); await espera(5);
    j.audios[0].currentTime = 10;
    const real = Date.now; Date.now = () => fim - 30000;
    try { j.docListeners.visibilitychange.forEach(f => f()); } finally { Date.now = real; }
    assert.equal(j.audios[0].currentTime, 10);
  });
  await caso('voltar para "Priorizar o aviso" volta ao jeito de antes a partir do próximo descanso', async () => {
    const j = janela({iphone: true, musica: '1'}); await iniciar(j);
    assert.equal(marcado(j), 'musica', 'quem já tinha ligado a primeira versão continua com a música');
    descanso(j, 60); await espera(5);
    assert.equal(j.sessao.type, 'ambient');
    escolher(j, 'aviso');
    assert.equal(j.guardado.get('ap_site_aluno_musica_treino_v1'), '0'); assert.equal(marcado(j), 'aviso');
    assert.equal(j.status.textContent, 'Prioridade: aviso do descanso');
    descanso(j, 90); await espera(5);
    assert.equal(j.sessao.type, 'auto', 'volta ao tipo padrão');
    assert.equal(j.win.navigator.mediaSession.metadata.title, 'Descanso');
    assert.ok(j.travas.every(t => t.solto), 'tela acesa liberada');
  });
  await caso('"Priorizar a música" grava a escolha; armazenamento recusado vale até fechar', async () => {
    const j = janela({iphone: true}); await iniciar(j);
    escolher(j, 'musica');
    assert.equal(j.guardado.get('ap_site_aluno_musica_treino_v1'), '1'); assert.equal(marcado(j), 'musica');
    assert.equal(j.status.textContent, 'Prioridade: música (deixe a tela acesa)');
    j.painel.ev.change({target: {name: 'outro', value: 'aviso'}});
    assert.equal(j.guardado.get('ap_site_aluno_musica_treino_v1'), '1', 'ignora mudança de outro campo');
    const k = janela({iphone: true, armazenamentoFalha: true}); await iniciar(k);
    escolher(k, 'musica'); descanso(k, 60); await espera(5);
    assert.ok(k.win.APRestAlarm.armado().musica); assert.equal(k.sessao.type, 'ambient');
  });
  await caso('Android e iPhone sem audioSession: opção escondida e preferência ignorada', async () => {
    for (const op of [{musica: '1'}, {iphone: true, audioSession: false, musica: '1'}]) {
      const j = janela(op); await iniciar(j);
      descanso(j, 60); await espera(5);
      assert.equal(j.abrir.hidden, true, JSON.stringify(op)); assert.equal(j.painel.hidden, true, JSON.stringify(op));
      assert.ok(!j.win.APRestAlarm.armado().musica);
      assert.equal(j.travas.length, 0);
      assert.equal(j.win.navigator.mediaSession.metadata.title, 'Descanso');
    }
  });
  await caso('a linha abre e fecha o painel; trocar de conta fecha', async () => {
    const j = janela({iphone: true}); await iniciar(j);
    j.abrir.ev.click();
    assert.equal(j.painel.hidden, false); assert.equal(j.abrir.attrs['aria-expanded'], 'true'); assert.equal(j.painel.focou, 1);
    j.abrir.ev.click();
    assert.equal(j.painel.hidden, true); assert.equal(j.abrir.attrs['aria-expanded'], 'false');
    j.abrir.ev.click(); j.listeners['ap-account-changed'].forEach(f => f());
    assert.equal(j.painel.hidden, true); assert.equal(j.abrir.attrs['aria-expanded'], 'false');
  });
  await caso('iPhone sem tela acesa (iOS antigo): mistura com a música mesmo assim, sem erro', async () => {
    const j = janela({iphone: true, wakeLock: false, musica: '1'}); await iniciar(j);
    descanso(j, 60); await espera(5);
    assert.ok(j.win.APRestAlarm.armado().ok); assert.equal(j.sessao.type, 'ambient');
  });
  await caso('montagem: insere uma vez e recusa estrutura diferente', async () => {
    const minimo = "function exStore(){} function exSave(){} restUntil workoutAudioCue <script id=\"ap-student-workout-audio\"> global.APWorkoutAudio=Object.freeze( localFile 'agenda_workout_audio_v1' diskKey=(key,kind)=>key+':'+kind kind+'-choice' <div id=\"profileScreen\">" + anchor + "Configurações</button></div></body></html>";
    const out = aplicarAlarmeDescanso(minimo);
    assert.equal(out.split('id="ap-site-aluno-alarme-descanso"').length, 2);
    assert.equal(out.split('id="apSiteMusicaOpen"').length, 2, 'linha da música uma vez');
    assert.equal(out.split('id="apSiteMusicaPanel"').length, 2, 'painel uma vez');
    assert.equal(row.split('name="apSiteMusicaModo"').length, 3, 'duas escolhas');
    assert.ok(row.indexOf('value="aviso"') < row.indexOf('value="musica"'), 'aviso primeiro');
    assert.ok(out.indexOf(row) < out.indexOf(anchor), 'linha antes de Configurações');
    assert.equal(row.split(' hidden>').length, 3, 'linha e painel começam escondidos');
    assert.equal(out.replace(row, '').replace('<style id="ap-site-aluno-musica-css">' + css + '</style>', '').replace(/<script id="ap-site-aluno-alarme-descanso">[\s\S]*<\/script>/, ''), minimo, 'só acrescenta, não altera o resto');
    assert.throws(() => aplicarAlarmeDescanso(minimo.replace(anchor, '')), /Âncora/);
    assert.throws(() => aplicarAlarmeDescanso(out), /já presente/);
    assert.throws(() => aplicarAlarmeDescanso(minimo.replace('workoutAudioCue', '')), /mudou/);
    new Function(script);
  });
  const real = process.argv[2];
  if (real) await caso('montagem no index.html real', async () => {
    const out = aplicarAlarmeDescanso(fs.readFileSync(real, 'utf8'));
    assert.ok(out.endsWith('</body></html>') || out.trim().endsWith('</body></html>'));
  });
  console.log(`\n${total - falhas}/${total} aprovados`);
  process.exit(falhas ? 1 : 0);
})();

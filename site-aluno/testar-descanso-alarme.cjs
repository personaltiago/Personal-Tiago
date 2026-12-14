'use strict';
// Testes do alarme do fim do descanso (descanso-alarme.cjs), sem navegador: janela simulada com exStore/exSave, o registro
// workoutAudioCue como o bloco ap-student-workout-audio grava, APWorkoutAudio e o elemento <audio>.
// Uso: node site-aluno/testar-descanso-alarme.cjs [index.html real para conferir a montagem]
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {initialize, aplicarAlarmeDescanso, script} = require('./descanso-alarme.cjs');

const espera = (ms = 0) => new Promise(r => setTimeout(r, ms));
let falhas = 0, total = 0;
async function caso(nome, fn) {
  total++;
  try { await fn(); console.log('ok   ' + nome); } catch (e) { falhas++; console.log('FALHA ' + nome + ': ' + (e && e.stack || e)); }
}

function janela({papel = 'student', android = false, playFalha = false, sel = 'default', volume = 80, removed = false} = {}) {
  const listeners = {}, docListeners = {};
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
    document: {hidden: false, addEventListener(k, f) { (docListeners[k] = docListeners[k] || []).push(f); }},
    addEventListener(k, f) { (listeners[k] = listeners[k] || []).push(f); },
    setInterval() { return 0; },
    Audio: FakeAudio,
    Blob: class { constructor(partes) { this.size = partes.reduce((n, p) => n + p.byteLength, 0); this.partes = partes; } },
    URL: {createObjectURL(b) { const u = 'blob:' + (++nUrl); urls.set(u, b); return u; }, revokeObjectURL(u) { urls.delete(u); }},
    navigator: {},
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
  return {win, tocados, audios, urls, docListeners, get dados() { return dados; }, set hidden(v) { win.document.hidden = v; }};
}
async function iniciar(j) { initialize(j.win); await j.win.APRestAlarm.preparar(); }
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
  await caso('montagem: insere uma vez e recusa estrutura diferente', async () => {
    const minimo = "function exStore(){} function exSave(){} restUntil workoutAudioCue <script id=\"ap-student-workout-audio\"> global.APWorkoutAudio=Object.freeze( localFile 'agenda_workout_audio_v1' diskKey=(key,kind)=>key+':'+kind kind+'-choice' </body></html>";
    const out = aplicarAlarmeDescanso(minimo);
    assert.equal(out.split('id="ap-site-aluno-alarme-descanso"').length, 2);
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

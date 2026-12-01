(function (global) {
 'use strict';
 const audio = global.APWorkoutAudio;
 if (!audio || typeof exSave !== 'function') return;
 const save = exSave, RATE = 16000, MAX_SECONDS = 600, GRACE_MS = 1500;
 let track = null, generation = 0, ticking = false;
 const context = () => global.__AP_STUDENT_CONTEXT;
 const enabled = () => { try { return (typeof prefs !== 'function' || prefs().sound !== false) && audio.options?.('rest')?.blocked !== true; } catch (_) { return false; } };
 const validAccount = owner => context()?.role === 'student' && context()?.storageId === owner && context()?.area?.enabled !== false;
 const cueOf = session => session?.workoutAudioCue?.version === 1 ? session.workoutAudioCue : null;

 // One finite media file contains the waiting period followed by the end cue.
 // The media engine reaches the cue without a JavaScript timer calling play().
 // This is best effort browser playback, not an OS alarm or a Web Push scheduler.
 function wave(seconds, sound) {
  const delay = Math.max(0, Math.ceil(seconds * RATE));
  const count = sound?.length || Math.round(RATE * .88);
  const buffer = new ArrayBuffer(44 + (delay + count) * 2), view = new DataView(buffer);
  const ascii = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  ascii(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true); ascii(8, 'WAVE'); ascii(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  ascii(36, 'data'); view.setUint32(40, (delay + count) * 2, true);
  for (let i = 0; i < count; i++) {
   const t = i / RATE, beat = t % .32;
   const envelope = beat < .015 ? .18 * beat / .015 : beat <= .18 ? .18 : beat < .23 ? .18 * (.23 - beat) / .05 : 0;
   const sample = sound ? sound[i] : Math.sin(2 * Math.PI * 880 * t) * envelope;
   view.setInt16(44 + (delay + i) * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true);
  }
  return new Blob([buffer], {type: 'audio/wav'});
 }
 function status(message) {
  const button = document.getElementById('exRestButton');
  if (!button) return;
  let node = document.getElementById('apWebRestStatus');
  if (!node) { node = document.createElement('p'); node.id = 'apWebRestStatus'; node.setAttribute('role', 'status'); button.after(node); }
  node.textContent = message;
 }
 function mediaState(active) {
  try {
   const session = navigator.mediaSession;
   if (!session) return;
   if (!active) { session.playbackState = 'none'; session.metadata = null; session.setPositionState?.(); for (const action of ['play', 'pause', 'stop']) session.setActionHandler(action, null); return; }
   session.metadata = new MediaMetadata({title: 'Descanso do treino', artist: active.label || 'Agenda Personal', album: 'Agenda Personal', artwork: [{src: new URL('/app/icon.png', document.baseURI).href, sizes: '512x512', type: 'image/png'}]});
   session.playbackState = 'playing';
   // The OS owns progress rendering; no per-second notification replacement.
   session.setPositionState?.({duration: active.duration, position: Math.min(active.duration, Math.max(0, (Date.now() - active.startedAt) / 1000)), playbackRate: 1});
   session.setActionHandler('pause', cancelCurrent);
   session.setActionHandler('stop', cancelCurrent);
   session.setActionHandler('play', () => {});
  } catch (_) { /* Media Session is optional. */ }
 }
 async function notification(active, finished = false) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
  try {
   const registration = await navigator.serviceWorker.ready;
   if (generation !== active.generation || !validAccount(active.owner)) return;
   await registration.showNotification(finished ? 'Descanso concluído' : 'Descanso do treino', {
    body: finished ? 'Você já pode continuar o treino.' : 'Termina às ' + new Date(active.until).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit', second: '2-digit'}),
    tag: 'agenda-personal-rest', icon: '/app/icon.png', badge: '/app/icon-192.png',
    silent: true, renotify: false, data: {url: '/app/', token: active.token, finished}
   });
   // A cancellation can happen while showNotification is awaiting the browser.
   if (generation !== active.generation || !validAccount(active.owner)) for (const n of await registration.getNotifications({tag: 'agenda-personal-rest'})) if (n.data?.token === active.token) n.close();
  } catch (_) { /* Permission failure must not stop or reset the workout. */ }
 }
 function closeNotification(token, keepCompleted) {
  if (!navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then(async registration => {
   for (const n of await registration.getNotifications({tag: 'agenda-personal-rest'})) if (n.data?.token === token && !(keepCompleted && n.data?.finished)) n.close();
  }).catch(() => {});
 }
 function release(keepCompleted = false) {
  generation++;
  const old = track; track = null;
  if (old) {
   old.player.onended = old.player.onerror = null;
   old.player.pause(); old.player.removeAttribute('src'); old.player.load(); URL.revokeObjectURL(old.url);
   closeNotification(old.token, keepCompleted);
  }
  mediaState(null);
  if (old && !keepCompleted) status('');
 }
 function cancelCurrent() {
  const old = track;
  if (!old || !validAccount(old.owner)) { release(); return; }
  const data = exStore(), session = data.active?.[old.id];
  if (session?.restUntil === old.until) { session.restUntil = 0; delete session.workoutAudioCue; exSave(data); }
  else release();
  paint();
 }
 function paint() { try { if (typeof updateExerciseTick === 'function') updateExerciseTick(); } catch (_) {} }
 async function selectedSound() {
  const file = await audio.restFile?.(); if (!file) return null;
  const C = global.AudioContext || global.webkitAudioContext;
  if (!C) return null;
  const decoder = new C();
  try {
   const buffer = await decoder.decodeAudioData(await file.arrayBuffer());
   if (!Number.isFinite(buffer.duration) || buffer.duration <= 0) return null;
   if (buffer.duration > 60) return {foreground: true};
   const samples = new Float32Array(Math.ceil(buffer.duration * RATE));
   for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] += (data[Math.min(data.length - 1, Math.floor(i * buffer.sampleRate / RATE))] || 0) / buffer.numberOfChannels;
   }
   return samples;
  } finally { decoder.close().catch(() => {}); }
 }
 function labelOf(session) {
  const index = session.apAutoRestSeries?.exercise ?? session.lastExercise;
  return session.workoutSnapshot?.exercises?.[index]?.name || '';
 }
 function start(id, session, owner) {
  release();
  const until = Number(session.restUntil), seconds = (until - Date.now()) / 1000;
  if (!(seconds > 0) || !validAccount(owner)) return;
  if (seconds > MAX_SECONDS) { status('Para descansos acima de 10 minutos, mantenha o app aberto para ouvir o aviso.'); return; }
  const player = new Audio(), url = URL.createObjectURL(wave(seconds));
  const active = {id, owner, until, player, url, generation, token: crypto.randomUUID(), label: labelOf(session), duration: seconds, startedAt: Date.now(), playing: false};
  track = active;
  notification(active);
  if (!enabled()) { status('Som do descanso desativado nas preferências.'); return; }
  player.preload = 'auto'; player.src = url;
  player.onended = () => { if (track === active) { active.ended = true; tick(); release(true); } };
  player.onerror = () => { if (track === active) { active.playing = false; status('Não foi possível preparar o som. Mantenha o app aberto e tente iniciar o descanso novamente.'); } };
  // Call play synchronously in the same user gesture as "Feito" / "Iniciar descanso".
  player.play().then(() => {
   if (track !== active || !validAccount(owner)) return;
   active.playing = true; mediaState(active);
   status('Descanso em andamento. O celular pode interromper o som em segundo plano.');
   selectedSound().then(sound => {
    if (!sound || track !== active || !validAccount(owner) || until <= Date.now() || !enabled()) return;
    if (sound.foreground) { player.pause(); active.playing = false; mediaState(null); status('Para ouvir este áudio longo, mantenha o app aberto.'); return; }
    const next = URL.createObjectURL(wave((until - Date.now()) / 1000, sound));
    player.src = next; URL.revokeObjectURL(active.url); active.url = next;
    player.play().catch(() => { if (track === active) { active.playing = false; status('O celular bloqueou o som. Mantenha o app aberto para ouvir o aviso.'); } });
   }).catch(() => {});
  }).catch(() => { if (track === active) { active.playing = false; status('O celular bloqueou o som. Toque em Parar e inicie o descanso novamente.'); } });
  paint();
 }
 exSave = function (data) {
  const account = context();
  if (account?.role !== 'student') return save.apply(this, arguments);
  let previous; try { previous = exStore(); } catch (_) { previous = {active: {}}; }
  const now = Date.now(), starts = [];
  for (const [id, session] of Object.entries(data?.active || {})) {
   const until = Number(session.restUntil) || 0;
   if (!until) continue;
   if (cueOf(session)?.until !== until) session.workoutAudioCue = {version: 1, until, start: true, end: until <= now};
   if (until > now && until !== Number(previous.active?.[id]?.restUntil)) starts.push([id, session]);
  }
  const result = save.apply(this, arguments);
  if (result !== true || !validAccount(account.storageId)) return result;
  if (track && (!data.active?.[track.id] || Number(data.active[track.id].restUntil) !== track.until)) release();
  for (const [id, session] of starts) {
   try { audio.prime(); start(id, session, account.storageId); audio.play('pause').catch(() => {}); }
   catch (_) { release(); status('Não foi possível preparar o som em segundo plano. Mantenha o app aberto.'); }
  }
  paint(); return result;
 };
 function tick() {
  const account = context();
  if (ticking) return;
  if (!validAccount(account?.storageId)) { if (track) release(); return; }
  ticking = true;
  try {
   const data = exStore(), now = Date.now(); let changed = false, playFallback = false;
   if (track && (!data.active?.[track.id] || data.active[track.id].restUntil !== track.until)) release();
   if (track && !enabled()) { release(); }
   for (const session of Object.values(data.active || {})) {
    const until = Number(session.restUntil) || 0; if (!until) continue;
    const cue = cueOf(session);
    if (!cue || cue.until !== until) { session.workoutAudioCue = {version: 1, until, start: true, end: until <= now}; changed = true; continue; }
    if (cue.end || until > now) continue;
    session.workoutAudioCue = {...cue, end: true}; changed = true;
    const running = track?.until === until && track.playing && (!track.player.paused || track.player.ended || track.ended);
    // Do not resume a suspended media file at its old position or ring minutes late.
    const aligned = running && Math.abs(track.player.currentTime - (now - track.startedAt) / 1000) < 1.5;
    if (!aligned) { if (track?.until === until) release(); if (!document.hidden && now - until <= GRACE_MS) playFallback = true; }
    else notification(track, true);
    status('Descanso concluído.');
   }
   if (changed && save(data) === true && validAccount(account.storageId) && playFallback) audio.play('rest').catch(() => {});
   if (changed) paint();
  } finally { ticking = false; }
 }
 function visible() {
  if (document.hidden) return;
  if (track && track.until <= Date.now() && Math.abs(track.player.currentTime - (Date.now() - track.startedAt) / 1000) > 1.5) release();
  tick(); paint();
 }
 function permissionControl() {
  const button = document.getElementById('exRestButton');
  if (!button || document.getElementById('apWebRestPermission') || typeof Notification === 'undefined' || Notification.permission !== 'default') return;
  const control = document.createElement('button'); control.type = 'button'; control.id = 'apWebRestPermission'; control.textContent = 'Ativar avisos de descanso';
  control.className = button.className.replace(/\brunning\b/g, '').trim();
  control.onclick = async () => { try { if (await Notification.requestPermission() === 'granted') { control.remove(); if (track) notification(track); } else status('Avisos bloqueados nas configurações do navegador.'); } catch (_) { status('Este navegador não liberou os avisos.'); } };
  button.after(control);
 }
 global.APStudentWorkoutAudio = Object.freeze({tick});
 document.addEventListener('visibilitychange', visible);
 global.addEventListener('ap-student-ready', tick);
 global.addEventListener('ap-account-changed', () => release());
 try { if (global.parent !== global) global.parent.addEventListener('ap-account-changed', () => release()); } catch (_) {}
 global.addEventListener('pagehide', () => release());
 document.addEventListener('click', permissionControl);
 setInterval(tick, 500);
})(window);

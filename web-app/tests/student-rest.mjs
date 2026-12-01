import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../web/student-rest.js', import.meta.url), 'utf8');
const flush = async () => { for (let n = 0; n < 15; n++) await Promise.resolve(); };
function fixture({denied=false,saveOK=true,sound=true}={}) {
 let now=100000, data={active:{workout:{startedAt:now,restUntil:0,lastExercise:0,workoutSnapshot:{exercises:[{name:'Exercício fictício'}]}}}}, fallback=0;
 const players=[],blobs=[],revoked=[],nodes=new Map(),events={},notices=[];
 const create=()=>({textContent:'',setAttribute(){},after(node){nodes.set(node.id,node)},remove(){nodes.delete(this.id)}});
 nodes.set('exRestButton',create());
 const document={hidden:false,getElementById:id=>nodes.get(id),createElement:create,addEventListener:(name,fn)=>{(events[name]??=[]).push(fn)}};
 const media={setPositionState(){},setActionHandler(){}};
 class Audio {
  paused=true;plays=0;started=0;duration=60.88;
  constructor(){players.push(this)}
  get currentTime(){return Math.min(this.duration,(now-this.started)/1000)}
  play(){this.plays++;if(denied)return Promise.reject(Error('NotAllowed'));this.paused=false;this.started=now;return Promise.resolve()}
  pause(){this.paused=true} removeAttribute(){} load(){}
 }
 const registration={async showNotification(title,options){notices.push({title,...options,close(){this.closed=true}})},async getNotifications(){return notices.filter(n=>!n.closed)}};
 const host={console,structuredClone,Blob,DataView,ArrayBuffer,Float32Array,URL:class extends URL{static createObjectURL(blob){blobs.push(blob);return 'blob:fake'+blobs.length}static revokeObjectURL(url){revoked.push(url)}},Audio,crypto,MediaMetadata:class{constructor(fields){Object.assign(this,fields)}},
  Date:class extends Date{static now(){return now}},Notification:{permission:'granted'},navigator:{mediaSession:media,serviceWorker:{ready:Promise.resolve(registration)}},
  document,setInterval(){},addEventListener:(name,fn)=>{(events[name]??=[]).push(fn)},prefs:()=>({sound}),updateExerciseTick(){},
  __AP_STUDENT_CONTEXT:{role:'student',storageId:'fictional',area:{enabled:true}},
  APWorkoutAudio:{prime(){},restFile:async()=>null,play:async kind=>{if(kind==='rest')fallback++}},exStore:()=>structuredClone(data),exSave(next){if(saveOK)data=structuredClone(next);return saveOK}
 };
 host.window=host;host.parent=host;vm.createContext(host);vm.runInContext(source,host);
 return {host,players,blobs,revoked,notices,nodes,media,events,advance:ms=>now+=ms,data:()=>structuredClone(data),fallback:()=>fallback,
  start(seconds=60){const next=structuredClone(data);next.active.workout.restUntil=now+seconds*1000;return host.exSave(next)},
  cancel(){const next=structuredClone(data);next.active.workout.restUntil=0;return host.exSave(next)},tick(){host.APStudentWorkoutAudio.tick()},emit(name){for(const fn of events[name]||[])fn()},setSound(value){sound=value}};
}
let f=fixture();f.start();await flush();
assert.equal(f.players.length,1);assert.equal(f.players[0].plays,1);
const view=new DataView(await f.blobs[0].arrayBuffer());
assert.equal(view.getUint32(24,true),16000);
for(let offset=44;offset<44+60*16000*2;offset+=2)assert.equal(view.getInt16(offset,true),0);
assert.ok([...new Int16Array(view.buffer,44+60*16000*2)].some(value=>value!==0),'the completion sound is already inside the media file');
f.host.document.hidden=true;f.advance(60000);
assert.equal(f.players[0].plays,1,'no JavaScript timer has to start the end sound');
f.tick();await flush();assert.equal(f.data().active.workout.workoutAudioCue.end,true);assert.equal(f.fallback(),0);
f.tick();assert.equal(f.fallback(),0,'never duplicate the scheduled cue');
console.log('PASS: deadline, finite media waveform, JS suspended during interval, single end cue');
f=fixture();f.start();await flush();f.advance(60880);f.players[0].paused=true;f.players[0].ended=true;f.players[0].onended();await flush();assert.equal(f.fallback(),0,'a queued ended event must not replay an already audible cue');

f=fixture();f.start();await flush();f.cancel();await flush();assert.equal(f.players[0].paused,true);assert.equal(f.revoked.length,1);assert.equal(f.notices.filter(n=>!n.closed).length,0);f.advance(70000);f.tick();assert.equal(f.fallback(),0);
f=fixture();f.start();await flush();f.start(40);await flush();assert.equal(f.players.length,2);assert.equal(f.players[0].paused,true);assert.equal(f.players[1].paused,false);
console.log('PASS: cancel, restart and resource cleanup');

f=fixture();f.start();await flush();f.host.document.hidden=true;f.advance(600000);f.host.document.hidden=false;f.emit('visibilitychange');await flush();assert.equal(f.players[0].paused,true);assert.equal(f.fallback(),0);assert.equal(f.data().active.workout.workoutAudioCue.end,true);
f=fixture({denied:true});f.start();await flush();f.advance(60000);f.tick();await flush();assert.equal(f.fallback(),1);f.tick();assert.equal(f.fallback(),1);
f=fixture({denied:true});f.start();await flush();f.advance(65000);f.tick();assert.equal(f.fallback(),0);
console.log('PASS: rejected autoplay, foreground fallback, resumed app never rings an expired rest');

f=fixture({saveOK:false});assert.equal(f.start(),false);assert.equal(f.players.length,0);
f=fixture({sound:false});f.start();await flush();assert.equal(f.players[0].plays,0);
f=fixture();f.start();await flush();f.setSound(false);f.tick();assert.equal(f.players[0].paused,true);
f=fixture();f.start();await flush();f.host.__AP_STUDENT_CONTEXT.storageId='other-fictional';f.emit('ap-account-changed');await flush();assert.equal(f.players[0].paused,true);assert.equal(f.media.metadata,null);
f=fixture();f.start(3600);await flush();assert.equal(f.players.length,0,'long intervals do not allocate unbounded media');
console.log('PASS: failed save, mute preference, account switch and bounded memory');

// Reproduce the regression in the actual old student block supplied explicitly by the caller.
if(process.env.AGENDA_REST_BUNDLE){
 const bundle=JSON.parse(await readFile(process.env.AGENDA_REST_BUNDLE,'utf8'));
 const block=bundle.files['index.html'].match(/<script id="ap-student-workout-audio">([\s\S]*?)<\/script>/)[1];
 let now=100000,plays=[],data={active:{workout:{restUntil:0}}};
 const host={Date:{now:()=>now},__AP_STUDENT_CONTEXT:{role:'student',storageId:'fictional'},APWorkoutAudio:{prime(){},async play(kind){plays.push(kind)}},exStore:()=>structuredClone(data),exSave:next=>(data=structuredClone(next),true),document:{addEventListener(){}},addEventListener(){},setInterval(){}};
 host.window=host;vm.createContext(host);vm.runInContext(block,host);
 host.exSave({active:{workout:{restUntil:now+60000}}});await flush();plays=[];
 now+=600000;assert.deepEqual(plays,[]);host.APStudentWorkoutAudio.tick();await flush();assert.deepEqual(plays,['rest'],'old code rings ten minutes later on resume');
 console.log('PASS: original live 1.12.323 reproduces late alarm when JS resumes');
}

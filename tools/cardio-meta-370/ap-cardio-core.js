(function(global){
 'use strict';
 const MAX=86400;
 // 1.12.370 (Tiago, 16/12/2026): o tempo do cardio é a META. Ao chegar nela o aviso toca uma vez, o exercício conta como feito
 // e o cronômetro continua (tempo extra) até o aluno tocar em Finalizar ou chegar a 1 hora. "Tempo fixo" mantém o comportamento antigo.
 const LIMIT=3600;
 const valid=n=>Number.isInteger(n)&&n>0&&n<=MAX;
 const category=ex=>String(ex?.category||'').trim().toLowerCase()==='cardio';
 const is=ex=>category(ex)&&!ex.pair;
 const mode=ex=>ex?.cardioMode==='fixed'?'fixed':'goal';
 const cap=seconds=>valid(seconds)?Math.max(seconds,LIMIT):0;
 const EXTRA=['extra','extraPaused'];
 function parse(value){
  const s=String(value??'').trim().toLowerCase().replace(/,/g,'.');let m,n=0;
  if((m=s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/))){
   if(Number(m[2])>59||m[3]!==undefined&&Number(m[3])>59)return 0;
   n=m[3]===undefined?Number(m[1])*60+Number(m[2]):Number(m[1])*3600+Number(m[2])*60+Number(m[3]);
  }else if((m=s.match(/^(\d+(?:\.\d+)?)\s*(?:min|minuto|minutos|m)(?:\s+(\d+)\s*(?:s|seg|segundo|segundos))?$/))){n=Number(m[1])*60+Number(m[2]||0)}
  else if((m=s.match(/^(\d+)\s*(?:s|seg|segundo|segundos)$/)))n=Number(m[1]);
  return valid(n)?n:0;
 }
 function duration(ex){return category(ex)?valid(ex.durationSeconds)?ex.durationSeconds:parse(ex.reps||ex.rows?.[0]?.reps):0}
 function format(seconds){
  const n=Math.max(0,Math.ceil(Number(seconds)||0)),s=String(n%60).padStart(2,'0'),m=Math.floor(n/60);
  return m>=60?String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+':'+s:String(m).padStart(2,'0')+':'+s;
 }
 // Tempo já feito, em texto curto: "18 min", "17 min 30 s", "45 s".
 function spoken(seconds){
  const n=Math.max(0,Math.floor(Number(seconds)||0)),h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;
  if(h)return h+' h'+(m?' '+m+' min':'');
  return m?m+' min'+(s?' '+s+' s':''):s+' s';
 }
 function label(ex){const n=duration(ex);return n?(mode(ex)==='goal'&&cap(n)>n?'Meta: ':'Tempo: ')+format(n):'Tempo a definir'}
 function matches(clock,key,seconds){
  if(!clock||clock.key!==key||clock.durationSeconds!==seconds||!valid(seconds))return false;
  if(EXTRA.includes(clock.status))return clock.remainingMs===0&&Number.isFinite(clock.extraMs)&&clock.extraMs>=0&&clock.extraMs<=(cap(seconds)-seconds)*1000&&(clock.status!=='extra'||Number.isFinite(clock.extraFrom)&&clock.extraFrom>0);
  return ['running','paused','completed'].includes(clock.status)&&Number.isFinite(clock.remainingMs)&&clock.remainingMs>=0&&clock.remainingMs<=seconds*1000&&(clock.status!=='running'||Number.isFinite(clock.endAt)&&clock.endAt>0);
 }
 const extraState=clock=>!!clock&&EXTRA.includes(clock.status);
 function remaining(clock,now=Date.now()){
  return clock.status==='completed'||extraState(clock)?0:clock.status==='running'?Math.max(0,Math.min(clock.durationSeconds*1000,clock.endAt-now)):clock.remainingMs;
 }
 function extraMs(clock,now=Date.now()){
  if(!extraState(clock))return 0;
  const limit=(cap(clock.durationSeconds)-clock.durationSeconds)*1000;
  return Math.max(0,Math.min(limit,clock.extraMs+(clock.status==='extra'?Math.max(0,now-clock.extraFrom):0)));
 }
 // Segundos realmente feitos (meta + extra), nunca acima do limite.
 function performed(clock,now=Date.now()){
  if(!clock||!valid(clock.durationSeconds))return 0;
  const seconds=clock.durationSeconds;
  if(clock.status==='completed')return Number.isInteger(clock.performedSeconds)&&clock.performedSeconds>=1&&clock.performedSeconds<=cap(seconds)?clock.performedSeconds:seconds;
  if(extraState(clock))return Math.min(cap(seconds),seconds+Math.floor(extraMs(clock,now)/1000));
  return Math.max(0,Math.min(seconds,Math.floor((seconds*1000-remaining(clock,now))/1000)));
 }
 const atCap=(clock,now=Date.now())=>extraState(clock)&&performed(clock,now)>=cap(clock.durationSeconds);
 function complete(current,now,total,capped){
  const seconds=current.durationSeconds,n=Math.max(seconds,Math.min(cap(seconds),Math.floor(total)));
  return {key:current.key,durationSeconds:seconds,status:'completed',remainingMs:0,endAt:null,completedAt:now,performedSeconds:n,...(n>seconds?{extraSeconds:n-seconds}:{}),...(capped?{capped:true}:{})};
 }
 function transition(clock,action,key,seconds,now=Date.now(),options={}){
  if(!valid(seconds))return null;
  const current=matches(clock,key,seconds)?clock:null;
  if(action==='reset')return {key,durationSeconds:seconds,status:'paused',remainingMs:seconds*1000,endAt:null};
  if(action==='start'){
   if(current?.status==='extraPaused')return atCap(current,now)?null:{...current,status:'extra',extraFrom:now};
   if(current?.status==='running'||current?.status==='completed'||current?.status==='extra')return null;
   const ms=current?remaining(current,now):seconds*1000;if(ms<=0)return null;
   return {key,durationSeconds:seconds,status:'running',remainingMs:ms,endAt:now+ms};
  }
  if(action==='pause'&&current?.status==='extra')return {...current,status:'extraPaused',extraMs:extraMs(current,now),extraFrom:null};
  if(action==='pause'&&current?.status==='running'){
   const ms=remaining(current,now);if(ms<=0)return null;
   return {...current,status:'paused',remainingMs:ms,endAt:null};
  }
  // Chegou na meta: no modo meta segue contando a partir do instante exato da meta (mesmo se a tela dormiu).
  if(action==='reach'&&current?.status==='running'&&remaining(current,now)===0&&cap(seconds)>seconds){
   const next={key,durationSeconds:seconds,status:'extra',remainingMs:0,endAt:null,reachedAt:current.endAt,extraMs:0,extraFrom:current.endAt};
   return atCap(next,now)?hold(next,now):next;
  }
  if(action==='finish'&&current?.status==='running'&&remaining(current,now)===0)return {...current,status:'completed',remainingMs:0,endAt:null,completedAt:now,performedSeconds:seconds};
  if(action==='finish'&&extraState(current)){
   const total=Number.isInteger(options.performed)?options.performed:performed(current,now);
   return complete(current,now,total,options.capped===true||total>=cap(seconds));
  }
  return null;
 }
 // No limite de 1 hora o cronômetro congela em 60:00 (pausado) e espera a confirmação do tempo: nunca grava 1 hora sozinho.
 function hold(clock,now){return {...clock,status:'extraPaused',extraMs:(cap(clock.durationSeconds)-clock.durationSeconds)*1000,extraFrom:null,capped:true}}
 // Passo automático do relógio: chegou na meta (reach), terminou o tempo fixo (finish) ou chegou ao limite de 1 hora (cap).
 function advance(clock,key,seconds,exMode,now=Date.now()){
  if(!matches(clock,key,seconds))return null;
  if(clock.status==='running'&&remaining(clock,now)===0){
   const reach=exMode==='goal'&&cap(seconds)>seconds;
   const next=transition(clock,reach?'reach':'finish',key,seconds,now);
   return next?{event:next.status==='extra'?'reach':next.capped?'cap':'finish',clock:next}:null;
  }
  if(clock.status==='extra'&&atCap(clock,now))return {event:'cap',clock:hold(clock,now)};
  return null;
 }
 // Tempo que merece confirmação: passou da meta em 10 min ou metade dela (o que for maior), ou bateu no limite.
 const suspicious=(total,seconds,capped)=>capped===true||total>=seconds+Math.max(600,Math.round(seconds/2));
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function panel(ex,clock,key,done,interactive,controller){
  const seconds=duration(ex),goal=mode(ex)==='goal'&&cap(seconds)>seconds;
  const markup='<section class="ap-cardio-clock" data-cardio-key="'+escape(key)+'" data-cardio-duration="'+seconds+'" data-cardio-mode="'+(goal?'goal':'fixed')+'" aria-label="'+(goal?'Meta de tempo de ':'Contagem regressiva de ')+escape(ex.name)+'">'+
   '<span class="ap-cardio-caption">'+(goal?'Meta do exercício':'Tempo do exercício')+'</span><div class="ap-cardio-dial"><strong data-cardio-time role="timer" aria-live="off">'+format(seconds)+'</strong><small data-cardio-extra hidden></small></div>'+
   '<p data-cardio-status role="status" aria-live="polite"></p><div class="ap-cardio-actions"><button class="btn primary" type="button" data-cardio-action="start" onclick="'+controller+'.action(this,\'start\')">Iniciar</button><button class="btn" type="button" data-cardio-action="pause" onclick="'+controller+'.action(this,\'pause\')">Pausar</button><button class="btn primary" type="button" data-cardio-action="finish" onclick="'+controller+'.action(this,\'finish\')" hidden>Finalizar</button><button class="btn ghost" type="button" data-cardio-action="reset" onclick="'+controller+'.action(this,\'reset\')">Reiniciar</button></div>'+
   (goal?'<p class="ap-cardio-hint" data-cardio-hint>Ao chegar na meta, o aviso toca e você pode continuar até 1 hora.</p>':'')+'</section>';
  return markup;
 }
 function paint(root,clock,seconds,done,interactive,key){
  if(!root||root.dataset.cardioKey!==key)return;
  const c=matches(clock,key,seconds)?clock:null,ms=c?remaining(c):seconds*1000,extra=extraState(c);
  const completed=c?.status==='completed'||done===true&&!extra,running=c?.status==='running'&&!completed,paused=c?.status==='paused'&&ms<seconds*1000&&!completed;
  const extraRunning=extra&&c.status==='extra',total=c?performed(c):0;
  root.dataset.state=completed?'completed':extra?(extraRunning?'extra':'extra-paused'):running?'running':paused?'paused':'idle';
  root.style.setProperty('--cardio-progress',extra?'100%':seconds?Math.max(0,Math.min(100,100*(1-ms/(seconds*1000))))+'%':'0%');
  const recorded=c?.status==='completed'&&total>0;
  root.querySelector('[data-cardio-time]').textContent=!seconds?'--:--':extra||recorded?format(total):format(completed?0:ms/1000);
  const extraNode=root.querySelector('[data-cardio-extra]');
  if(extraNode){
   const over=extra||recorded?Math.max(0,total-seconds):0,text=over?'+'+format(over)+' além da meta':extra?'Meta cumprida':'';
   extraNode.hidden=!text;if(extraNode.textContent!==text)extraNode.textContent=text;
  }
  const hint=root.querySelector('[data-cardio-hint]');if(hint)hint.hidden=completed||extra;
  const status=root.querySelector('[data-cardio-status]');
  const message=!seconds?'Peça ao professor para definir o tempo.':
   completed?(recorded&&total>seconds?'Concluído: '+spoken(total)+' (meta de '+spoken(seconds)+').'+(c.capped?' Limite de 1 hora.':''):'Tempo concluído.'):
   extra?(extraRunning?'Meta cumprida. Continue se quiser e toque em Finalizar.':atCap(c)?'Limite de 1 hora. Toque em Finalizar e confirme o tempo.':'Pausado depois da meta. Continue ou finalize.'):
   !interactive?'Inicie o treino para usar o cronômetro.':running?'Em andamento':paused?'Pausado':'Toque em Iniciar para começar.';
  if(status.textContent!==message)status.textContent=message;
  for(const b of root.querySelectorAll('[data-cardio-action]')){
   const action=b.dataset.cardioAction;
   b.hidden=action==='start'?running||completed||extraRunning||extra&&atCap(c):action==='pause'?!(running||extraRunning):action==='finish'?!extra:!c&&!completed||extra;
   b.disabled=!interactive||!seconds;
   if(action==='start')b.textContent=paused||extra?'Continuar':'Iniciar';
  }
 }
 // "Você fez mesmo 48 min?" — só aparece quando o tempo passou muito da meta ou bateu no limite. Resolve com os segundos a salvar
 // ou null (voltar ao exercício, o cronômetro segue como estava).
 let asking=null;
 function confirmPerformed({name,total,seconds,capped,cancellable=true}){
  if(!suspicious(total,seconds,capped))return Promise.resolve(total);
  if(asking)return asking;
  const host=document.getElementById('exerciseScreen')&&!document.getElementById('exerciseScreen').hidden?document.getElementById('exerciseScreen'):document.body;
  const box=document.createElement('div');box.className='ap-cardio-confirm';
  const limit=cap(seconds),minutes=Math.round(total/60),max=Math.floor(limit/60),min=Math.ceil(seconds/60);
  box.innerHTML='<div class="ap-cardio-confirm-box" role="dialog" aria-modal="true" aria-labelledby="apCardioConfirmTitle"><h2 id="apCardioConfirmTitle">Você fez mesmo '+escape(spoken(total))+'?</h2>'+
   '<p>'+escape(name||'Cardio')+' · meta de '+escape(spoken(seconds))+'.'+(capped?' O cronômetro parou no limite de 1 hora. Se':' Se o cronômetro')+' ficou ligado sem você treinar, salve o tempo certo.</p>'+
   '<button class="ap-cardio-confirm-main" type="button" data-answer="yes">Sim, salvar '+escape(spoken(total))+'</button>'+
   '<button type="button" data-answer="goal">Salvar só a meta ('+escape(spoken(seconds))+')</button>'+
   '<button type="button" data-answer="other">Informar outro tempo</button>'+
   '<label class="ap-cardio-confirm-other" hidden><span>Minutos feitos</span><input type="number" inputmode="numeric" min="'+min+'" max="'+max+'" step="1" value="'+Math.min(max,Math.max(min,minutes))+'"></label>'+
   '<button class="ap-cardio-confirm-main" type="button" data-answer="save-other" hidden>Salvar este tempo</button>'+
   (cancellable&&!capped?'<button class="ap-cardio-confirm-back" type="button" data-answer="back">Voltar ao exercício</button>':'')+'</div>';
  host.appendChild(box);
  const focusBack=document.activeElement;
  asking=new Promise(resolve=>{
   const done=value=>{box.remove();asking=null;try{focusBack?.focus?.()}catch(_){}resolve(value)};
   box.addEventListener('click',event=>{
    const answer=event.target.closest('[data-answer]')?.dataset.answer;if(!answer)return;
    if(answer==='yes')return done(total);
    if(answer==='goal')return done(seconds);
    if(answer==='back')return done(null);
    const other=box.querySelector('.ap-cardio-confirm-other'),save=box.querySelector('[data-answer="save-other"]'),input=other.querySelector('input');
    if(answer==='other'){other.hidden=false;save.hidden=false;input.focus();input.select?.();return}
    const n=Number(input.value);
    if(!Number.isInteger(n)||n<min||n>max){input.setCustomValidity?.('Informe de '+min+' a '+max+' minutos.');input.reportValidity?.();return}
    done(Math.max(seconds,Math.min(limit,n*60)));
   });
   box.addEventListener('keydown',event=>{if(event.key==='Escape'&&cancellable&&!capped){event.preventDefault();done(null)}});
  });
  setTimeout(()=>box.querySelector('.ap-cardio-confirm-main')?.focus(),0);
  return asking;
 }
 let audio=null;
 function prime(){
  try{const Audio=global.AudioContext||global.webkitAudioContext;if(!Audio)return;audio=audio&&audio.state!=='closed'?audio:new Audio();const p=audio.resume();p?.catch?.(()=>{})}catch(_){}
  try{if(global.APWorkoutAudio?.isStudent())global.APWorkoutAudio.prime();else global.APCardioSound?.prime()}catch(_){}
 }
 function beep(){
  try{
   prime();if(audio&&audio.state!=='closed')for(let i=0;i<3;i++){
    const tone=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+i*.32;tone.frequency.value=880;
    gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.18,at+.015);gain.gain.setValueAtTime(.18,at+.18);gain.gain.linearRampToValueAtTime(0,at+.23);
    tone.connect(gain);gain.connect(audio.destination);tone.start(at);tone.stop(at+.24);tone.onended=()=>{tone.disconnect();gain.disconnect()};
   }
  }catch(_){}
  try{global.navigator?.vibrate?.([180,120,180])}catch(_){}
 }
 function notify(){if(global.APWorkoutAudio?.isStudent())return global.APWorkoutAudio.play('cardio');if(global.APCardioSound?.play)return global.APCardioSound.play(false);beep()}
 global.APCardio=Object.freeze({MAX,LIMIT,valid,category,is,mode,cap,parse,duration,format,spoken,label,matches,extraState,remaining,extraMs,performed,atCap,transition,advance,suspicious,confirmPerformed,escape,panel,paint,prime,beep,notify});
})(globalThis);

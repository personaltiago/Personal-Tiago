// Ponte "servidor do ChatGPT → Firestore" (etapa 1 da saída do ChatGPT, autorizada pelo Tiago em 02/12/2026).
// O app chama https://agenda-personal-distribuicao…chatgpt.site/api/… com o token do Firebase do usuário. Este bloco atende,
// no próprio aparelho, as rotas abaixo lendo e gravando no Firestore com o mesmo token (API REST do Firestore), e devolve as
// respostas no mesmo formato do servidor antigo. As demais rotas (fotos, áudios, publicação) continuam indo ao servidor antigo.
//   POST /api/student-workout    aluno envia um treino finalizado        → usuarios/{uid}/sessoes/{sha256}
//   POST /api/student-workouts   professor lista os treinos de um aluno  ← usuarios/{uid}/sessoes
//   POST /api/student-evolution  aluno lê a própria evolução             ← usuarios/{uid}/evolucao/atual
//   POST /api/feedback-request   professor pede feedback de uma sessão   → usuarios/{uid}/feedback/{id}
//   POST /api/feedback-inbox     aluno ou professor lê os feedbacks      ← usuarios/{uid}/feedback (+ sessoes com comentário)
//   POST /api/feedback-submit    aluno responde o feedback (uma vez)     → usuarios/{uid}/feedback/{id}
//   GET/POST /api/teacher-agenda sincronização da conta do professor     ↔ professor/{uid}/agenda/atual + revisoes/{rev}/partes
// Validações: as mesmas do servidor antigo (copiadas de web-app/worker/index.js, publicação 44); o Firestore confere de novo
// pelas regras (firebase/firestore.rules). Sem dados de alunos no código.
(function(global){
'use strict';
if(global.__AP_SERVIDOR_FIREBASE)return;
const ORIGEM='https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';
const BASE='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
const ROTAS=new Set(['/api/student-workout','/api/student-workouts','/api/student-evolution','/api/feedback-request','/api/feedback-inbox','/api/feedback-submit','/api/teacher-agenda','/api/student-photo','/api/student-photos']);
const FEEDBACK_INTENSITIES=['Muito leve','Leve','Moderada','Pouco intensa','Intensa','Muito intensa','Muito, muito intensa','Exaustão máxima'];
const TEACHER_AGENDA_MAX=8*1024*1024,PARTE=250000;
const original=global.fetch.bind(global);
class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
const resposta=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'}});
async function sha256(texto){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(texto)))].map(b=>b.toString(16).padStart(2,'0')).join('')}
function uuid(){return crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16))}

// ---------- Firestore REST ----------
const timeoutMs=()=>Number(globalThis.__AP_TIMEOUT_MS)||30000;
function campos(obj){const f={};for(const [k,v] of Object.entries(obj)){if(typeof v==='boolean')f[k]={booleanValue:v};else if(Number.isInteger(v))f[k]={integerValue:String(v)};else f[k]={stringValue:String(v)}}return {fields:f}}
function ler(doc){const o={};for(const [k,v] of Object.entries(doc?.fields||{}))o[k]='booleanValue' in v?v.booleanValue:'integerValue' in v?Number(v.integerValue):'stringValue' in v?v.stringValue:'arrayValue' in v?(v.arrayValue.values||[]).map(x=>x?.stringValue??null):null;Object.defineProperty(o,'__updateTime',{value:doc?.updateTime,enumerable:false});return o}
function fs(token){
 const h={Authorization:'Bearer '+token,'Content-Type':'application/json'};
 // Timeout de 30 s por chamada ao Firestore. Gravações NÃO são repetidas aqui: se estourar, a gravação pode ter sido aplicada; o app reenvia com o mesmo mutationId (idempotente).
 async function pedir(url,init){const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),timeoutMs());let r;try{r=await original(url,{...init,headers:h,signal:ctl.signal})}catch(e){if(ctl.signal.aborted)throw new ApiError(504,'O servidor demorou para responder. Confira a conexão e tente novamente.');clearTimeout(t);throw e}if(r.status===404){clearTimeout(t);return {status:404}}let body=null;try{body=await r.json()}catch(_){}clearTimeout(t);
  if(!r.ok){const s=r.status,msg=body?.error?.status||'';return {status:s,erro:msg}}return {status:r.status,body}}
 const caminho=p=>p.split('/').map(encodeURIComponent).join('/');
 return {
  async get(p){const r=await pedir(BASE+'/'+caminho(p),{method:'GET'});if(r.status===404)return null;if(r.status!==200)throw falha(r);return ler(r.body)},
  async criar(colecao,id,obj){const r=await pedir(BASE+'/'+caminho(colecao)+'?documentId='+encodeURIComponent(id),{method:'POST',body:JSON.stringify(campos(obj))});if(r.status===409)return false;if(r.status!==200)throw falha(r);return true},
  async gravar(p,obj,quando){// quando: undefined = sem condição; null = só se não existir; string = só se updateTime igual
   const q=quando===null?'?currentDocument.exists=false':typeof quando==='string'?'?currentDocument.updateTime='+encodeURIComponent(quando):'';
   const r=await pedir(BASE+'/'+caminho(p)+q,{method:'PATCH',body:JSON.stringify(campos(obj))});
   if(r.status===409||r.status===412||(r.status===400&&/FAILED_PRECONDITION/.test(r.erro)))return false;if(r.status!==200)throw falha(r);return true},
  async listar(colecao,pageToken){const r=await pedir(BASE+'/'+caminho(colecao)+'?pageSize=50'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''),{method:'GET'});if(r.status===404)return {docs:[],next:null};if(r.status!==200)throw falha(r);
   return {docs:(r.body.documents||[]).map(d=>({id:d.name.split('/').pop(),...ler(d)})),next:r.body.nextPageToken||null}},
  async apagar(p){const r=await pedir(BASE+'/'+caminho(p),{method:'DELETE'});if(r.status!==200&&r.status!==404)throw falha(r)}
 };
}
function falha(r){if(r.status===401)return new ApiError(401,'Sua sessão expirou. Entre novamente.');if(r.status===403)return new ApiError(403,'Esta conta não tem acesso a esses dados.');return new ApiError(503,'Não foi possível concluir agora. Tente novamente.')}
function uidDoToken(token){try{const p=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return typeof p.user_id==='string'?p.user_id:p.sub}catch(_){return ''}}

// ---------- Mesmas validações do servidor antigo ----------
function normalizedWorkout(record){
 const cardioTime=ex=>Number.isInteger(ex.performedSeconds)&&ex.performedSeconds>0&&ex.performedSeconds<=86400&&Number.isInteger(ex.goalSeconds)&&ex.goalSeconds>0&&ex.goalSeconds<=86400?{performedSeconds:ex.performedSeconds,goalSeconds:ex.goalSeconds}:{};
 const text=(value,max=160)=>String(value??'').trim().slice(0,max);
 const numeric=value=>{if(typeof value!=='number'&&typeof value!=='string'||typeof value==='string'&&!/^\d+(?:[.,]\d+)?$/.test(value.trim()))return null;const number=Number(String(value).replace(',','.'));return Number.isFinite(number)&&number>=0&&number<=1000?number:null};
 const partial=record?.incomplete===true&&record.finishMode==='partial';
 if(!record||record.incomplete!==false&&!partial||!text(record.id)||!Number.isFinite(record.startedAt)||!Number.isFinite(record.finishedAt)||record.startedAt<0||record.finishedAt>Date.now()+300000||record.finishedAt<record.startedAt||record.finishedAt-record.startedAt>31*86400000||!Array.isArray(record.exerciseRecords)||!record.exerciseRecords.length||record.exerciseRecords.length>80)return null;
 const exerciseRecords=[];
 for(const ex of record.exerciseRecords){
  if(!ex||!text(ex.name)||!Array.isArray(ex.done)||!ex.done.length||ex.done.length>30||ex.done.some(value=>typeof value!=='boolean')||!partial&&ex.done.some(value=>value!==true))return null;
  const sets=ex.done.length;
  exerciseRecords.push({exerciseId:text(ex.exerciseId),name:text(ex.name),sets,reps:text(ex.reps,40),targets:Array.from({length:sets},(_,i)=>text(ex.targets?.[i]??ex.reps,40)),loads:Array.from({length:sets},(_,i)=>numeric(ex.loads?.[i])),done:ex.done.slice(),...cardioTime(ex)});
 }
 if(partial&&exerciseRecords.every(ex=>ex.done.every(value=>value===true)))return null;
 return {id:text(record.id),startedAt:record.startedAt,finishedAt:record.finishedAt,durationMs:record.finishedAt-record.startedAt,workoutName:text(record.workoutName||record.workoutSnapshot?.label),intensity:text(record.intensity,60),comment:text(record.comment,1000),incomplete:partial,
  ...(partial?{finishMode:'partial',completedExercises:exerciseRecords.filter(ex=>ex.done.every(Boolean)).length,totalExercises:exerciseRecords.length,completedSets:exerciseRecords.reduce((sum,ex)=>sum+ex.done.filter(Boolean).length,0),totalSets:exerciseRecords.reduce((sum,ex)=>sum+ex.done.length,0)}:{}),exerciseRecords};
}
const feedbackId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(v);
const feedbackText=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const feedbackUid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
function feedbackSession(raw){
 if(!raw||Object.keys(raw).some(k=>!['id','uid','studentId','studentName','planName','dayName','startedAt','finishedAt','teacherEvaluation'].includes(k))||!feedbackId(raw.id)||!feedbackUid(raw.uid)||!feedbackText(raw.studentId,200)||!feedbackText(raw.studentName,160)||!feedbackText(raw.planName,160)||!feedbackText(raw.dayName,160)||!Number.isSafeInteger(raw.startedAt)||!Number.isSafeInteger(raw.finishedAt)||raw.startedAt<=0||raw.finishedAt<raw.startedAt||raw.finishedAt-raw.startedAt>31*86400000||raw.finishedAt>Date.now()+300000)return null;
 const evaluation=raw.teacherEvaluation;
 if(evaluation!=null&&(typeof evaluation!=='object'||Object.keys(evaluation).some(k=>!['note','effort'].includes(k))||typeof evaluation.note!=='string'||evaluation.note.length>4000||evaluation.effort!==null&&(!Number.isFinite(evaluation.effort)||evaluation.effort<1||evaluation.effort>10)))return null;
 return {...raw,...(evaluation?{teacherEvaluation:{note:evaluation.note.trim(),effort:evaluation.effort}}:{}),studentName:raw.studentName.trim(),planName:raw.planName.trim(),dayName:raw.dayName.trim(),durationSeconds:Math.floor((raw.finishedAt-raw.startedAt)/1000)};
}
function validateTeacherSnapshot(snapshot){
 if(!snapshot||Object.keys(snapshot).some(k=>!['agenda','assessments','appearance'].includes(k))||!snapshot.agenda||!Array.isArray(snapshot.agenda.students)||!snapshot.assessments||!Array.isArray(snapshot.assessments.clients))throw new ApiError(422,'A agenda está incompleta. Os dados locais foram mantidos.');
 if(snapshot.appearance){const a=snapshot.appearance,keys=['brand','theme','design','backgrounds','iconFinish','teacherText','mascot','petVisible'];if(a.version!==1||!a.values||Array.isArray(a.values)||keys.some(k=>!Object.hasOwn(a.values,k))||Object.keys(a.values).some(k=>!keys.includes(k))||Object.keys(a).some(k=>!['version','values','profile'].includes(k)))throw new ApiError(422,'O visual enviado está incompleto.');}
 let nodes=0;function walk(value,depth=0){if(++nodes>150000||depth>64)throw new ApiError(422,'A agenda ultrapassa o limite de registros.');if(value&&typeof value==='object')for(const key of Object.keys(value)){if(['__proto__','prototype','constructor'].includes(key))throw new ApiError(422,'A agenda contém um campo incompatível.');walk(value[key],depth+1)}}walk(snapshot);
 for(const list of [snapshot.agenda.students,snapshot.assessments.clients])if(list.some(item=>!item||typeof item.id!=='string'||!item.id||item.id.length>200)||new Set(list.map(item=>item.id)).size!==list.length)throw new ApiError(422,'Há cadastros sem identificação válida. Confira a agenda antes de sincronizar.');
 if(Object.hasOwn(snapshot.agenda,'lessonTimers')||Object.hasOwn(snapshot.agenda,'workoutRest')||Object.hasOwn(snapshot.agenda,'workoutDrafts'))throw new ApiError(422,'Cronômetros deste aparelho não devem ser sincronizados.');
 if(new TextEncoder().encode(JSON.stringify(snapshot)).byteLength>TEACHER_AGENDA_MAX)throw new ApiError(413,'A agenda ultrapassa 8 MB. Seus dados locais foram mantidos.');return snapshot;
}
// Modelo de evolução do app (cópia exata de ap-progress-sync-source do index.html 1.12.333), para o app do professor
// calcular a evolução de cada aluno ao sincronizar. Se a página já tiver o modelo, usa o dela.
!(function(e) {
  "use strict";
  const r = (e2, r2 = 160) => String(e2 ?? "").trim().slice(0, r2), t = (e2, r2 = 1e3) => {
    if ("number" != typeof e2 && "string" != typeof e2) return null;
    const t2 = String(e2).trim().replace(/\s*kg\s*$/i, "");
    if (!/^\d+(?:[.,]\d+)?$/.test(t2)) return null;
    const s2 = Number(t2.replace(",", "."));
    return Number.isFinite(s2) && s2 >= 0 && s2 <= r2 ? s2 : null;
  }, s = (e2, r2 = 100) => /^\d+$/.test(String(e2 ?? "")) && Number(e2) >= 1 && Number(e2) <= r2 ? Number(e2) : null, n = Object.freeze({ fromTeacher: function(e2) {
    if (!e2 || !r(e2.id) || !Array.isArray(e2.exercises) || !e2.exercises.length || e2.exercises.length > 80) return null;
    const n2 = (function(e3) {
      if (e3.date) {
        const r3 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e3.date);
        if (!r3) return null;
        const [t2, s2, n3] = r3.slice(1).map(Number), i2 = Date.UTC(t2, s2 - 1, n3, 16), o2 = new Date(i2);
        return o2.getUTCFullYear() !== t2 || o2.getUTCMonth() !== s2 - 1 || o2.getUTCDate() !== n3 ? null : i2;
      }
      const r2 = Date.parse(e3.finishedAt || e3.recordedAt || "");
      return Number.isFinite(r2) ? r2 : null;
    })(e2);
    if (null === n2 || n2 < 0 || n2 > Date.now() + 864e5) return null;
    let i = t(e2.durationSeconds, 2678400);
    if (null !== i) i = Math.round(1e3 * i);
    else {
      const r2 = Date.parse(e2.startedAt || ""), t2 = Date.parse(e2.finishedAt || e2.recordedAt || "");
      i = Number.isFinite(r2) && Number.isFinite(t2) && t2 >= r2 && t2 - r2 <= 26784e5 ? t2 - r2 : null;
    }
    let o = Number(e2.totalExercises) === e2.exercises.length;
    const u = [];
    for (const n3 of e2.exercises) {
      if (!n3 || !r(n3.name)) continue;
      let e3 = [];
      if (Array.isArray(n3.performedSets) && n3.performedSets.length) {
        const r2 = /* @__PURE__ */ new Set();
        for (const i3 of n3.performedSets.slice().sort((e4, r3) => Number(e4?.round) - Number(r3?.round))) {
          const n4 = s(i3?.round), o2 = "seconds" === i3?.unit, u2 = s(o2 ? i3.seconds ?? i3.reps : i3?.reps, o2 ? 86400 : 999);
          n4 && u2 && !r2.has(n4) && false !== i3.done && (r2.add(n4), e3.push({ round: n4, reps: String(u2), load: t(i3.load), unit: o2 ? "seconds" : "reps" }));
        }
      } else {
        const i3 = s(n3.sets);
        if (!i3) continue;
        e3 = Array.from({ length: i3 }, (e4, s2) => ({ round: s2 + 1, reps: r(n3.reps, 40), load: t(n3.load), unit: "seconds" === n3.unit ? "seconds" : "reps" }));
      }
      if (!e3.length || e3.length > 100) continue;
      const i2 = s(n3.biset?.roundsPlanned ?? (Array.isArray(n3.technique?.rows) && n3.technique.rows.length ? n3.technique.rows.reduce((e4, r2) => e4 + Number(r2.sets), 0) : n3.prescribed?.sets));
      i2 && e3.length !== i2 && (o = false), u.push({ exerciseId: r(n3.exerciseId), name: r(n3.name), muscles: r(n3.muscle, 300), sets: e3.length, reps: e3.every((r2) => r2.reps === e3[0].reps) ? e3[0].reps : "", targets: e3.map((e4) => e4.reps), loads: e3.map((e4) => e4.load), units: e3.map((e4) => e4.unit), rounds: e3.map((e4) => e4.round), done: e3.map(() => true) });
    }
    if (!u.length) return null;
    u.length !== e2.exercises.length && (o = false);
    const d = t(e2.bodyWeight, 500);
    return { source: "teacher", teacherRecordId: r(e2.id), id: r(e2.planId) + "~" + r(e2.dayId), startedAt: Math.max(0, n2 - (i || 0)), finishedAt: n2, durationMs: i || 0, durationKnown: null !== i, workoutName: r(e2.dayName || e2.planName || "Treino registrado"), incomplete: !o, bodyWeight: null !== d && d >= 0.1 ? d : null, exerciseRecords: u };
  }, valid: function(e2) {
    return !!e2 && "teacher" === e2.source && !!r(e2.teacherRecordId) && Number.isSafeInteger(e2.finishedAt) && e2.finishedAt >= 0 && Number.isSafeInteger(e2.startedAt) && e2.startedAt >= 0 && e2.startedAt <= e2.finishedAt && Number.isSafeInteger(e2.durationMs) && e2.durationMs >= 0 && e2.durationMs <= 26784e5 && "boolean" == typeof e2.incomplete && Array.isArray(e2.exerciseRecords) && e2.exerciseRecords.length > 0 && e2.exerciseRecords.length <= 80 && e2.exerciseRecords.every((e3) => e3 && "string" == typeof e3.name && e3.name.length > 0 && e3.name.length <= 160 && Number.isInteger(e3.sets) && e3.sets > 0 && e3.sets <= 100 && ["done", "loads", "targets", "units"].every((r2) => Array.isArray(e3[r2]) && e3[r2].length === e3.sets) && e3.done.every((e4) => true === e4) && e3.loads.every((e4) => null === e4 || "number" == typeof e4 && t(e4) === e4) && e3.targets.every((e4) => "string" == typeof e4 && e4.length <= 40) && e3.units.every((e4) => ["reps", "seconds"].includes(e4)));
  }, number: t });
  e.APTeacherEvolutionModel || (e.APTeacherEvolutionModel = n);
})(globalThis);

// ---------- Rotas ----------
async function corpo(init,limite){const t=typeof init?.body==='string'?init.body:'';if(t.length>limite)throw new ApiError(413,'Os dados ultrapassam o limite permitido.');try{return JSON.parse(t)}catch(_){throw new ApiError(422,'Dados incompletos.')}}
async function alunoAprovado(db,uid){if(uid===TEACHER)throw new ApiError(403,'Entre com a conta do aluno para enviar seus registros.');const p=await db.get('usuarios/'+uid);if(!p||p.perfil!=='aluno'||p.professorId!==TEACHER||p.ativo!==true)throw new ApiError(403,'Seu cadastro precisa estar aprovado por este professor.')}
function soProfessor(uid,msg){if(uid!==TEACHER)throw new ApiError(403,msg||'Somente a conta do professor pode fazer isso.')}

// Etapa 3 (Tiago, 02/12/2026 20:06 "Pode seguir com as fotos"): foto de PERFIL do aluno (só ela; fotos de avaliação nunca saem do
// app do professor). Guardada em usuarios/{uid}/foto/atual, com a mesma validação do servidor antigo (JPEG até 512×512, até 160 mil caracteres).
function validPhoto(photo){
 if(photo==='')return true;
 if(typeof photo!=='string'||photo.length>160000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))return false;
 let bytes;try{bytes=Uint8Array.from(atob(photo.slice(23)),c=>c.charCodeAt(0))}catch(_){return false}
 if(bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)return false;
 for(let p=2;p+9<bytes.length;){if(bytes[p++]!==255)return false;let marker=bytes[p++];while(marker===255)marker=bytes[p++];if(marker===218||marker===217)break;const length=bytes[p]*256+bytes[p+1];if(length<2||p+length>bytes.length)return false;
  if([192,193,194].includes(marker)){const height=bytes[p+3]*256+bytes[p+4],width=bytes[p+5]*256+bytes[p+6];return width>0&&height>0&&width<=512&&height<=512}p+=length}
 return false;
}
async function uploadStudentPhoto(db,uid,init){
 await alunoAprovado(db,uid);const data=await corpo(init,180000);
 if(!data||Object.keys(data).some(k=>!['photo','mutationId'].includes(k))||!validPhoto(data.photo)||!/^[a-zA-Z0-9_-]{16,100}$/.test(data.mutationId||''))throw new ApiError(422,'A foto não é compatível. Escolha a foto novamente.');
 const doc='usuarios/'+uid+'/foto/atual';
 for(let n=0;n<3;n++){
  const old=await db.get(doc);
  if(old?.revision===data.mutationId)return resposta({saved:true,revision:old.revision});
  const ok=await db.gravar(doc,{uid,professorId:TEACHER,photo:data.photo,revision:data.mutationId,updatedAt:new Date().toISOString()},old?old.__updateTime:null);
  if(ok)return resposta({saved:true,revision:data.mutationId},201);
 }throw new ApiError(409,'Outra foto foi recebida. Tente novamente.');
}
async function teacherPhotos(db,uid,init){
 soProfessor(uid);const data=await corpo(init,16000);
 if(!Array.isArray(data?.students)||data.students.length>50||data.students.some(s=>!s||!/^[A-Za-z0-9_-]{1,128}$/.test(s.uid||'')||typeof s.revision!=='string'||s.revision.length>100))throw new ApiError(422,'Lista de alunos inválida.');
 const unicos=[],seen=new Set();for(const s of data.students){if(seen.has(s.uid))continue;seen.add(s.uid);unicos.push(s)}
 // Leituras em lotes de 8 (paralelismo limitado); a ordem original da lista é preservada.
 const photos=[];
 for(let i=0;i<unicos.length;i+=8){
  const lote=await Promise.all(unicos.slice(i,i+8).map(async s=>{let r=null;try{r=await db.get('usuarios/'+s.uid+'/foto/atual')}catch(e){if(e.status===403)return null;throw e}
   return r&&r.uid===s.uid&&r.professorId===TEACHER&&r.revision!==s.revision?{uid:s.uid,photo:r.photo,revision:r.revision,updatedAt:r.updatedAt}:null}));
  for(const p of lote)if(p)photos.push(p);
 }
 return resposta({photos});
}

// Etapa 3, sons do treino (Tiago, 02/12/2026 20:34–20:37 "bora tirar a próxima pendência"): os sons personalizados do professor
// (descanso, pausa, cardio e as opções extras) saem do servidor do ChatGPT e vão para o Firestore. Muda só DE ONDE o som é baixado;
// quando e como ele toca (descanso, alarme, cronômetro) continua no app, sem mudança. Mesmo contrato do servidor antigo.
// Firestore: professor/{T}/audios/{kind} (dados do som) e professor/{T}/audiopartes/{kind}-{revisão}-{i} (o arquivo em pedaços).
const AUDIO_KINDS=['pause','rest','cardio'],AUDIO_MAX=8*1024*1024,AUDIO_PARTE=700000;
const AUDIO_SLOTS=[...AUDIO_KINDS,...['rest','cardio'].flatMap(k=>[2,3,4,5].map(n=>k+'-'+n))];
const audioRevision=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{16,100}$/.test(v);
function audioEntry(d,kind){
 if(!d)return null;const custom=d.mode==='custom';
 if(d.kind!==kind||d.professorId!==TEACHER||!audioRevision(d.revision)||!['custom','default'].includes(d.mode)||!Number.isSafeInteger(d.bytes)||d.bytes<0||d.bytes>AUDIO_MAX)throw new ApiError(503,'Não foi possível ler a configuração de áudio.');
 return {kind,professorId:TEACHER,revision:d.revision,custom,name:custom?d.name:'Sinal padrão',type:custom?d.type:'',bytes:d.bytes,sha256:custom?d.sha256:'',updatedAt:d.updatedAt};
}
async function audioUser(db,uid,soProf){if(uid===TEACHER)return;if(soProf)throw new ApiError(403,'Somente o professor pode alterar os áudios do treino.');await alunoAprovado(db,uid)}
const audioDoc=kind=>'professor/'+TEACHER+'/audios/'+kind,audioParte=(kind,rev,i)=>'professor/'+TEACHER+'/audiopartes/'+kind+'-'+rev+'-'+i;
function b64(bytes){let t='';for(let i=0;i<bytes.length;i+=32768)t+=String.fromCharCode.apply(null,bytes.subarray(i,i+32768));return btoa(t)}
function deB64(t){const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
async function bytesDe(body){if(body==null)return new Uint8Array();if(body instanceof Uint8Array)return body;if(body instanceof ArrayBuffer)return new Uint8Array(body);if(ArrayBuffer.isView(body))return new Uint8Array(body.buffer,body.byteOffset,body.byteLength);if(typeof body.arrayBuffer==='function')return new Uint8Array(await body.arrayBuffer());if(typeof body==='string')return new TextEncoder().encode(body);throw new ApiError(422,'Escolha um arquivo de áudio válido.')}
async function workoutAudioManifest(db,uid,url){
 await audioUser(db,uid,false);const extras=new URL(url).searchParams.get('choices')==='1',slots=extras?AUDIO_SLOTS:AUDIO_KINDS;
 const entries=[];for(const kind of slots)entries.push([kind,audioEntry(await db.get(audioDoc(kind)),kind)]);
 return resposta({version:1,professorId:TEACHER,sounds:Object.fromEntries(entries.slice(0,AUDIO_KINDS.length)),extraSounds:extras?Object.fromEntries(entries.slice(AUDIO_KINDS.length)):undefined});
}
async function workoutAudioDownload(db,uid,url,kind){
 await audioUser(db,uid,false);if(!AUDIO_SLOTS.includes(kind))throw new ApiError(422,'Este tipo de áudio não é compartilhado.');
 const revision=new URL(url).searchParams.get('revision');if(!audioRevision(revision))throw new ApiError(422,'A versão do áudio é inválida.');
 const d=await db.get(audioDoc(kind)),entry=audioEntry(d,kind);
 if(!entry||!entry.custom||entry.revision!==revision)throw new ApiError(409,'O áudio foi alterado. Atualize a configuração para baixar a versão atual.');
 const out=new Uint8Array(entry.bytes);let pos=0;
 for(let i=0;i<d.partes;i++){const p=await db.get(audioParte(kind,revision,i));if(!p)throw new ApiError(409,'O áudio foi alterado. Atualize a configuração para baixar a versão atual.');const u=deB64(p.dado);out.set(u,pos);pos+=u.length}
 if(pos!==entry.bytes||await sha256Bytes(out)!==entry.sha256)throw new ApiError(503,'Não foi possível ler o áudio. Tente novamente.');
 return new Response(out,{status:200,headers:{'Content-Type':entry.type,'Content-Length':String(entry.bytes),'Cache-Control':'private, no-store'}});
}
async function sha256Bytes(u){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',u))].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function apagarPartes(db,kind,rev,partes){for(let i=0;i<(partes||0);i++){try{await db.apagar(audioParte(kind,rev,i))}catch(_){}}}
async function workoutAudioSave(db,uid,url,init,kind,reset){
 await audioUser(db,uid,true);if(!AUDIO_SLOTS.includes(kind))throw new ApiError(422,'Este tipo de áudio não é compartilhado.');
 let mutationId,baseRevision,name='',type='',bytes=new Uint8Array();
 if(reset){const data=await corpo(init,1500);if(!data||Object.keys(data).some(k=>!['mutationId','baseRevision'].includes(k)))throw new ApiError(422,'Solicitação de áudio inválida.');mutationId=data.mutationId;baseRevision=data.baseRevision??null}
 else{const u=new URL(url);mutationId=u.searchParams.get('mutationId');baseRevision=u.searchParams.get('baseRevision')||null;
  name=String(u.searchParams.get('name')||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim();type=String(new Headers(init?.headers||{}).get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  if(!name||name.length>100||!/^audio\/[a-z0-9.+_-]+$/.test(type))throw new ApiError(422,'Escolha um arquivo de áudio válido.');
  bytes=await bytesDe(init?.body);if(bytes.byteLength>AUDIO_MAX)throw new ApiError(413,'O áudio ultrapassa 8 MB.');if(!bytes.byteLength)throw new ApiError(422,'O arquivo de áudio está vazio.')}
 if(!audioRevision(mutationId)||baseRevision!==null&&!audioRevision(baseRevision))throw new ApiError(422,'A identificação do envio de áudio é inválida.');
 const atual=await db.get(audioDoc(kind)),old=audioEntry(atual,kind),sha=reset?'':await sha256Bytes(bytes);
 if(old?.revision===mutationId){if(old.custom===reset||old.sha256!==sha||!reset&&(old.name!==name||old.type!==type))throw new ApiError(409,'Este envio já foi usado para outro áudio.');return resposta({saved:true,entry:old,alreadySaved:true})}
 if((old?.revision||null)!==baseRevision)throw new ApiError(409,'Outro aparelho alterou este áudio. Confira a escolha da conta antes de reenviar.');
 const texto=reset?'':b64(bytes),partes=Math.ceil(texto.length/AUDIO_PARTE);
 for(let i=0;i<partes;i++)await db.gravar(audioParte(kind,mutationId,i),{dado:texto.slice(i*AUDIO_PARTE,(i+1)*AUDIO_PARTE)});
 const updatedAt=new Date().toISOString(),meta={kind,professorId:TEACHER,revision:mutationId,mode:reset?'default':'custom',name,type,bytes:bytes.byteLength,sha256:sha,updatedAt,partes};
 const ok=await db.gravar(audioDoc(kind),meta,atual?atual.__updateTime:null);
 if(!ok){await apagarPartes(db,kind,mutationId,partes);throw new ApiError(409,'Outro áudio foi enviado ao mesmo tempo. Confira a escolha da conta.')}
 if(atual)await apagarPartes(db,kind,atual.revision,atual.partes);
 return resposta({saved:true,entry:audioEntry(meta,kind)},201);
}

async function studentWorkout(db,uid,init){
 await alunoAprovado(db,uid);const data=await corpo(init,500000);
 const workout=data&&Object.keys(data).every(k=>k==='workout')?normalizedWorkout(data.workout):null;if(!workout)throw new ApiError(422,'Envie um treino finalizado com registros válidos.');
 const recordKey=JSON.stringify([workout.id,workout.startedAt,workout.finishedAt]),hash=await sha256(recordKey);
 const criado=await db.criar('usuarios/'+uid+'/sessoes',hash,{uid,professorId:TEACHER,recordKey,receivedAt:new Date().toISOString(),json:JSON.stringify({workout})});
 if(!criado){const old=await db.get('usuarios/'+uid+'/sessoes/'+hash);if(old?.uid!==uid||old.recordKey!==recordKey)throw new ApiError(409,'O registro mudou durante o envio. Tente novamente.')}
 return resposta({saved:true,uid,recordKey},criado?201:200);
}
async function teacherWorkouts(db,uid,init){
 soProfessor(uid);const data=await corpo(init,5000);
 if(!data||Object.keys(data).some(k=>!['uid','cursor'].includes(k))||!/^[A-Za-z0-9_-]{1,128}$/.test(data.uid||'')||data.cursor!==null&&data.cursor!==undefined&&(typeof data.cursor!=='string'||data.cursor.length>2000))throw new ApiError(422,'Escolha um aluno válido.');
 const page=await db.listar('usuarios/'+data.uid+'/sessoes',data.cursor),workouts=[];
 for(const d of page.docs){if(d.uid!==data.uid||d.professorId!==TEACHER)continue;let v=null;try{v=JSON.parse(d.json)}catch(_){}const r=normalizedWorkout(v?.workout);if(r)workouts.push(r)}
 return resposta({uid:data.uid,workouts,cursor:page.next});
}
async function studentEvolution(db,uid,init){
 await alunoAprovado(db,uid);const data=await corpo(init,5000);
 if(!data||Object.keys(data).some(k=>k!=='cursor')||data.cursor!==null&&data.cursor!==undefined&&(typeof data.cursor!=='string'||!/^([a-f0-9-]{36})\.(0|[1-9]\d{0,7})$/.test(data.cursor)))throw new ApiError(422,'Consulta de evolução inválida.');
 const ev=await db.get('usuarios/'+uid+'/evolucao/atual');
 if(!ev)return resposta({uid,available:false,workouts:[],cursor:null});
 if(ev.bloqueio==='vinculo')throw new ApiError(409,'O professor precisa conferir e sincronizar o vínculo da sua conta.');
 if(ev.bloqueio==='inativo')throw new ApiError(403,'O acesso aos treinos precisa ser liberado pelo professor.');
 const cursor=data.cursor?.split('.');if(cursor&&cursor[0]!==ev.revision)throw new ApiError(409,'Os registros mudaram durante a consulta. Atualize novamente.');
 let all=[];try{all=JSON.parse(ev.json)}catch(_){}
 const offset=cursor?Number(cursor[1]):0,end=offset+50;
 return resposta({uid,studentId:ev.studentId,available:true,revision:ev.revision,updatedAt:ev.updatedAt,workouts:all.slice(offset,end),cursor:end<all.length?ev.revision+'.'+end:null});
}
const itemFeedback=d=>{let s={},r=null;try{s=JSON.parse(d.sessao)}catch(_){}try{r=d.resposta?JSON.parse(d.resposta):null}catch(_){}return {...s,professorId:TEACHER,createdAt:d.criadoEm,response:r}};
async function createFeedbackRequest(db,uid,init){
 soProfessor(uid,'Somente o professor pode solicitar o feedback presencial.');
 const data=await corpo(init,32000),session=data&&Object.keys(data).length===1?feedbackSession(data.session):null;if(!session)throw new ApiError(422,'A sessão presencial está incompleta.');
 const aluno=await db.get('usuarios/'+session.uid);if(!aluno||aluno.perfil!=='aluno'||aluno.professorId!==TEACHER||aluno.ativo!==true)throw new ApiError(403,'O aluno precisa ter uma conta ativa vinculada ao professor.');
 const criadoEm=new Date().toISOString();
 const criado=await db.criar('usuarios/'+session.uid+'/feedback',session.id,{uid:session.uid,professorId:TEACHER,sessao:JSON.stringify(session),criadoEm,respondido:false,resposta:''});
 if(!criado){const old=await db.get('usuarios/'+session.uid+'/feedback/'+session.id),item=old&&itemFeedback(old);if(!item||Object.keys(session).some(k=>JSON.stringify(item[k])!==JSON.stringify(session[k])))throw new ApiError(409,'Já existe outro pedido para esta sessão.');return resposta({saved:true,item})}
 return resposta({saved:true,item:{...session,professorId:TEACHER,createdAt:criadoEm,response:null}},201);
}
async function feedbackInbox(db,uid,init){
 const data=await corpo(init,5000),teacher=uid===TEACHER;
 if(!data||Object.keys(data).some(k=>!(teacher?['uid','cursor','includeOnline']:['cursor','includeOnline']).includes(k))||teacher&&!feedbackUid(data.uid)||data.includeOnline!==undefined&&typeof data.includeOnline!=='boolean'||data.cursor!=null&&(typeof data.cursor!=='string'||data.cursor.length>2000))throw new ApiError(422,'Consulta de feedback inválida.');
 if(!teacher)await alunoAprovado(db,uid);
 const alvo=teacher?data.uid:uid;
 if(data.includeOnline===true&&data.cursor?.startsWith('online:')){
  const page=await db.listar('usuarios/'+alvo+'/sessoes',data.cursor.slice(7)||null),items=[];
  for(const d of page.docs){if(!/^[a-f0-9]{64}$/.test(d.id)||d.uid!==alvo||d.professorId!==TEACHER)continue;let v=null;try{v=JSON.parse(d.json)}catch(_){}const r=normalizedWorkout(v?.workout);if(!r||r.startedAt<=0||!r.intensity&&!r.comment)continue;
   const id='online_'+await sha256(alvo+'|'+d.id);
   items.push({id,uid:alvo,studentId:'',studentName:'',source:'online',planName:r.workoutName||'Treino',dayName:r.workoutName||'Treino online',startedAt:r.startedAt,finishedAt:r.finishedAt,durationSeconds:Math.floor(r.durationMs/1000),professorId:TEACHER,createdAt:d.receivedAt,response:{intensity:r.intensity,comment:r.comment,mutationId:id,receivedAt:d.receivedAt,publicationBasis:'contract'}});
  }
  return resposta({uid:alvo,items,cursor:page.next?'online:'+page.next:null});
 }
 const page=await db.listar('usuarios/'+alvo+'/feedback',data.cursor),items=[];
 for(const d of page.docs){if(d.uid===alvo&&d.professorId===TEACHER)items.push(itemFeedback(d))}
 return resposta({uid:alvo,items,cursor:page.next?page.next:data.includeOnline===true?'online:':null});
}
async function submitFeedback(db,uid,init){
 await alunoAprovado(db,uid);const data=await corpo(init,16000);
 if(!data||Object.keys(data).some(k=>!['id','intensity','comment','allowPublish','publicationBasis','mutationId'].includes(k))||!feedbackId(data.id)||!FEEDBACK_INTENSITIES.includes(data.intensity)||typeof data.comment!=='string'||data.comment.length>2000||data.allowPublish!==undefined&&typeof data.allowPublish!=='boolean'||data.publicationBasis!==undefined&&data.publicationBasis!=='contract'||typeof data.allowPublish!=='boolean'&&data.publicationBasis!=='contract'||!feedbackId(data.mutationId))throw new ApiError(422,'Selecione a intensidade e confira seu comentário.');
 const p='usuarios/'+uid+'/feedback/'+data.id;
 for(let n=0;n<3;n++){
  const old=await db.get(p);if(!old||old.uid!==uid||old.professorId!==TEACHER)throw new ApiError(404,'Este pedido de feedback não pertence à sua conta.');
  if(old.respondido)return resposta({saved:true,item:itemFeedback(old)});
  const r={intensity:data.intensity,comment:data.comment.trim(),...(typeof data.allowPublish==='boolean'?{allowPublish:data.allowPublish}:{}),...(data.publicationBasis==='contract'?{publicationBasis:'contract'}:{}),mutationId:data.mutationId,receivedAt:new Date().toISOString()};
  const novo={uid:old.uid,professorId:old.professorId,sessao:old.sessao,criadoEm:old.criadoEm,respondido:true,resposta:JSON.stringify(r)};
  if(await db.gravar(p,novo,old.__updateTime))return resposta({saved:true,item:itemFeedback(novo)},201);
 }throw new ApiError(409,'Seu feedback está sendo recebido. Tente novamente.');
}
// Agenda do professor: ponteiro em professor/{T}/agenda/atual; cada revisão em partes de até 250 mil caracteres.
async function lerRevisao(db,rev,partes){let t='';for(let i=0;i<partes;i++){const d=await db.get('professor/'+TEACHER+'/revisoes/'+rev+'/partes/'+i);if(!d)return null;t+=d.dado}try{return JSON.parse(t)}catch(_){return null}}
// Exclusão definitiva (Tiago, 08/12/2026): nenhum aluno excluído entra nem sai pela cópia da conta. A lista vem dos
// marcadores exclusoes/{uid} (Firestore) e da lista local deste aparelho. Sem o motor, a sincronização não segue.
const EXCLUSOES_LOCAL='agendaPersonalExclusoes_v1',REGRAS_NOVAS='agendaPersonalRegrasExclusao_v1';
// Regras novas já publicadas? Sim se este aparelho já conseguiu ler a lista de exclusões alguma vez, ou se o servidor
// deixa ler um marcador (inexistente) de exclusão: as regras atuais negam qualquer leitura em exclusoes/.
async function regrasNovas(db){
 try{if(global.localStorage?.getItem(REGRAS_NOVAS)==='1')return true}catch(_){}
 try{await db.get('exclusoes/regras-exclusao-sonda');return true}catch(e){if(e instanceof ApiError&&e.status===403)return false;throw e}
}
// Lê o contador de exclusões ANTES da lista: se uma exclusão começar no meio, o contador gravado no ponteiro fica
// velho e as regras recusam a cópia (a sincronização é refeita com a lista nova).
async function excluidos(db){
 const D=global.APStudentDeletion;if(!D?.filterIncoming)throw new ApiError(503,'Atualize o aplicativo para sincronizar a agenda.');
 const ctrl=await db.get('professor/'+TEACHER+'/controle/exclusoes');const n=Number(ctrl?.n)||0;
 // Regras atuais (antes de publicar as novas): ler exclusoes é negado e nenhuma exclusão no servidor pode existir
 // (as regras atuais não deixam criar marcador). Nesse período a sincronização segue sem esse filtro, em vez de parar.
 const marcadores=[];let next=null;for(let k=0;k<40;k++){let r;try{r=await db.listar('exclusoes',next)}catch(e){
  // Só no período de migração (regras novas ainda não publicadas) a recusa vale como "nenhuma exclusão". Depois disso,
  // falha ao ler os marcadores para a sincronização: nunca é tratada como lista vazia.
  if(e instanceof ApiError&&e.status===403&&k===0&&!(await regrasNovas(db)))break;
  if(e instanceof ApiError&&e.status===403)throw new ApiError(503,'Não foi possível conferir os alunos excluídos. A agenda não foi enviada; tente novamente.');throw e}
  if(k===0)try{global.localStorage?.setItem(REGRAS_NOVAS,'1')}catch(_){}for(const d of r.docs)marcadores.push({uid:d.id,studentId:d.studentId,etapa:d.etapa,historicoIds:Array.isArray(d.historicoIds)?d.historicoIds:[]});next=r.next;if(!next)break}
 // Ids da agenda excluídos, com ou sem login (professor/{T}/excluidos).
 const ids=[];next=null;for(let k=0;k<40;k++){const r=await db.listar('professor/'+TEACHER+'/excluidos',next);for(const d of r.docs)ids.push({studentId:d.id});next=r.next;if(!next)break}
 let local=[];try{local=JSON.parse(global.localStorage?.getItem(EXCLUSOES_LOCAL)||'{}').tombstones||[]}catch(_){}
 return {lista:D.mergeTombstones(local,D.tombstonesFromMarkers(marcadores),D.tombstonesFromExcluded(ids)),n};
}
function semExcluidos(snapshot,lista){
 if(!lista.length||!snapshot?.agenda)return snapshot;
 const r=global.APStudentDeletion.filterIncoming({state:snapshot.agenda,assessments:snapshot.assessments||{clients:[]},tombstones:lista});
 if(!r.dropped.length)return snapshot;
 return {...snapshot,agenda:r.state,...(snapshot.assessments?{assessments:r.assessments}:{})};
}
async function teacherAgenda(db,uid,init,url){
 soProfessor(uid,'Somente a conta do professor pode sincronizar a agenda.');
 const ptr=await db.get('professor/'+TEACHER+'/agenda/atual');const {lista,n:exclusoesN}=await excluidos(db);
 if((init?.method||'GET').toUpperCase()==='GET'){
  if(!ptr)return resposta({available:false});const record=await lerRevisao(db,ptr.revision,ptr.partes);if(!record)throw new ApiError(503,'Não foi possível recuperar a agenda da conta. Tente novamente.');
  const outgoing={...semExcluidos(record.snapshot,lista)};if(new URL(url).searchParams.get('format')!=='2')delete outgoing.appearance;
  return resposta({available:true,revision:record.revision,snapshot:outgoing,updatedAt:record.updatedAt});
 }
 const body=await corpo(init,TEACHER_AGENDA_MAX+4096);
 if(!body||Object.keys(body).some(k=>!['version','baseRevision','mutationId','snapshot'].includes(k))||![1,2].includes(body.version)||body.baseRevision!==null&&!/^[a-f0-9-]{36}$/.test(body.baseRevision||'')||!/^[A-Za-z0-9_-]{16,100}$/.test(body.mutationId||''))throw new ApiError(422,'Solicitação de sincronização inválida.');
 const snapshot=semExcluidos(validateTeacherSnapshot(body.snapshot),lista),digest=await sha256(JSON.stringify(snapshot));
 if(ptr?.mutationId===body.mutationId){if(ptr.digest!==digest)throw new ApiError(409,'O identificador de envio já foi usado para outros dados.');return resposta({saved:true,revision:ptr.revision,updatedAt:ptr.updatedAt,alreadySaved:true})}
 // Primeira sincronização no Firestore: aceita a revisão que o aparelho conhecia do servidor antigo.
 if(ptr&&ptr.revision!==body.baseRevision)throw new ApiError(409,'Outro aparelho enviou mudanças. Consulte a agenda antes de reenviar.');
 if(body.version===1&&snapshot.appearance)throw new ApiError(422,'Atualize o aplicativo para sincronizar o visual.');
 if(body.version===1&&ptr){const prev=await lerRevisao(db,ptr.revision,ptr.partes);if(prev?.snapshot?.appearance)snapshot.appearance=prev.snapshot.appearance}
 const revision=uuid(),updatedAt=new Date().toISOString(),texto=JSON.stringify({revision,updatedAt,snapshot}),partes=Math.max(1,Math.ceil(texto.length/PARTE));
 // Documento principal ANTES das partes (08/12/2026): uma gravação interrompida fica visível na listagem das revisões
 // (o app não consegue listar partes sem o principal) e a exclusão definitiva consegue conferir e limpar.
 await db.gravar('professor/'+TEACHER+'/revisoes/'+revision,{updatedAt,partes,exclusoesN});
 for(let i=0;i<partes;i++)await db.gravar('professor/'+TEACHER+'/revisoes/'+revision+'/partes/'+i,{dado:texto.slice(i*PARTE,(i+1)*PARTE)});
 let ok,erro=null;try{ok=await db.gravar('professor/'+TEACHER+'/agenda/atual',{revision,updatedAt,mutationId:body.mutationId,digest,partes,anterior:ptr?.revision||'',partesAnterior:ptr?.partes||0,exclusoesN},ptr?ptr.__updateTime:null)}catch(e){erro=e}
 if(erro||!ok){
  // Antes de apagar a revisão nova, confere no servidor se o ponteiro não passou a apontar para ela (resposta perdida
  // depois de gravar). Se passou, a gravação deu certo. Se não deu para conferir, nada é apagado.
  let atual=null,conferido=false;try{atual=await db.get('professor/'+TEACHER+'/agenda/atual');conferido=true}catch(_){}
  if(conferido&&atual?.revision===revision)ok=true;
  else{
   const recusado=!erro||(erro instanceof ApiError&&(erro.status===403||erro.status===409));
   if(conferido&&recusado)await apagarSeNaoAtual(db,revision,partes).catch(()=>{});
   if(erro instanceof ApiError&&erro.status===403)throw new ApiError(409,'Um aluno foi excluído enquanto a agenda era enviada. Sincronize novamente.');
   if(erro)throw erro;
   throw new ApiError(409,'Outra agenda foi enviada ao mesmo tempo. Sincronize novamente.');
  }
 }
 // Guarda a atual e a anterior; apaga a de antes da anterior.
 if(ptr?.anterior)apagarSeNaoAtual(db,ptr.anterior,ptr.partesAnterior).catch(()=>{});
 // A agenda já foi gravada; a evolução é propagada à parte. Falha nela não é sucesso integral: informa a pendência.
 let evolucaoPendente=0;
 try{evolucaoPendente=(await publicarEvolucao(db,snapshot,revision,updatedAt))?.falhas?.length||0}catch(_){evolucaoPendente=1}
 if(evolucaoPendente)console.error("evolucao pendente de propagacao: "+evolucaoPendente+" aluno(s)");
 return resposta({saved:true,revision,updatedAt,...(evolucaoPendente?{evolucaoPendente}:{})},201);
}
// Nunca apaga a revisão que o ponteiro está usando (relido do servidor na hora).
async function apagarSeNaoAtual(db,rev,partes){const atual=await db.get('professor/'+TEACHER+'/agenda/atual');if(!rev||atual?.revision===rev)return false;await apagarRevisao(db,rev,partes);return true}
async function apagarRevisao(db,rev,partes){for(let i=0;i<partes;i++)await db.apagar('professor/'+TEACHER+'/revisoes/'+rev+'/partes/'+i);await db.apagar('professor/'+TEACHER+'/revisoes/'+rev)}
// Evolução de cada aluno com conta: o mesmo cálculo que o servidor antigo fazia na hora da consulta.
async function publicarEvolucao(db,snapshot,revision,updatedAt){
 const model=global.APTeacherEvolutionModel;if(!model?.fromTeacher)return {falhas:["modelo"]};
 const agenda=snapshot.agenda,porUid=new Map(),falhas=[],porAluno=new Map();
 // Agrupa as execuções por aluno uma única vez (antes: uma varredura completa por aluno).
 for(const raw of Array.isArray(agenda.workoutExecutions)?agenda.workoutExecutions:[]){const k=raw?.studentId;if(typeof k!=='string')continue;if(!porAluno.has(k))porAluno.set(k,[]);porAluno.get(k).push(raw)}
 for(const s of agenda.students){if(typeof s?.firebaseUid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(s.firebaseUid))continue;if(!porUid.has(s.firebaseUid))porUid.set(s.firebaseUid,[]);porUid.get(s.firebaseUid).push(s)}
 for(const [uid,lista] of porUid){
  let doc;
  if(lista.length!==1)doc={revision,updatedAt,studentId:'',bloqueio:'vinculo',json:'[]'};
  else{const student=lista[0];
   if(student.archived===true||student.workoutInactive===true)doc={revision,updatedAt,studentId:student.id,bloqueio:'inativo',json:'[]'};
   else{const unique=new Map();for(const raw of porAluno.get(student.id)||[]){const w=model.fromTeacher(raw);if(w&&!unique.has(w.teacherRecordId))unique.set(w.teacherRecordId,w)}
    let all=[...unique.values()].sort((a,b)=>a.finishedAt-b.finishedAt||a.teacherRecordId.localeCompare(b.teacherRecordId)),json=JSON.stringify(all);
    while(json.length>850000&&all.length){all=all.slice(1);json=JSON.stringify(all)}
    doc={revision,updatedAt,studentId:student.id,bloqueio:'',json}}}
  try{if(!await db.gravar('usuarios/'+uid+'/evolucao/atual',doc))falhas.push(uid)}catch(_){falhas.push(uid)}
 }
 return {falhas};
}

async function atender(url,init){
 const path=new URL(url).pathname,auth=new Headers(init?.headers||{}).get('Authorization')||'';
 const token=auth.match(/^Bearer ([A-Za-z0-9._-]{30,12000})$/)?.[1];
 try{
  if(!token)throw new ApiError(401,'Entre na sua conta.');
  const uid=uidDoToken(token);if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid))throw new ApiError(401,'Sua sessão expirou. Entre novamente.');
  const db=fs(token),m=(init?.method||'GET').toUpperCase();
  if(path==='/api/student-workout'&&m==='POST')return await studentWorkout(db,uid,init);
  if(path==='/api/student-workouts'&&m==='POST')return await teacherWorkouts(db,uid,init);
  if(path==='/api/student-evolution'&&m==='POST')return await studentEvolution(db,uid,init);
  if(path==='/api/feedback-request'&&m==='POST')return await createFeedbackRequest(db,uid,init);
  if(path==='/api/feedback-inbox'&&m==='POST')return await feedbackInbox(db,uid,init);
  if(path==='/api/feedback-submit'&&m==='POST')return await submitFeedback(db,uid,init);
  if(path==='/api/teacher-agenda'&&(m==='GET'||m==='POST'))return await teacherAgenda(db,uid,init,url);
  if(path==='/api/student-photo'&&m==='POST')return await uploadStudentPhoto(db,uid,init);
  if(path==='/api/student-photos'&&m==='POST')return await teacherPhotos(db,uid,init);
  if(path==='/api/workout-audio'&&m==='GET')return await workoutAudioManifest(db,uid,url);
  const audio=path.match(/^\/api\/workout-audio\/([a-z0-9-]+)(\/default)?$/);
  if(audio&&m==='POST')return await workoutAudioSave(db,uid,url,init,audio[1],!!audio[2]);
  if(audio&&!audio[2]&&m==='GET')return await workoutAudioDownload(db,uid,url,audio[1]);
  return resposta({error:'Endereço indisponível.'},404);
 }catch(e){if(e instanceof ApiError)return resposta({error:e.message},e.status);return resposta({error:'Não foi possível concluir agora. Tente novamente.'},503)}
}
global.fetch=function(input,init){
 try{
  let url=typeof input==='string'?input:input instanceof URL?input.href:input?.url;
  // Chamadas relativas (/api/…) do site do aluno também passam por aqui.
  if(typeof url==='string'&&/^\/api\//.test(url))url=ORIGEM+url;
  else if(typeof url==='string'&&global.location&&url.startsWith(global.location.origin+'/api/'))url=ORIGEM+url.slice(global.location.origin.length);
  if(typeof url==='string'&&url.startsWith(ORIGEM+'/api/')){const path=new URL(url).pathname;if(ROTAS.has(path)||/^\/api\/workout-audio(\/[a-z0-9-]+(\/default)?)?$/.test(path)){
   if(typeof input!=='string'&&!(input instanceof URL))return input.arrayBuffer().then(body=>atender(url,{method:input.method,headers:input.headers,body:init?.body??(/workout-audio/.test(url)?body:new TextDecoder().decode(body)),...init}));
   return atender(url,init||{});}}
 }catch(_){}
 return original(input,init);
};
global.__AP_SERVIDOR_FIREBASE=Object.freeze({rotas:[...ROTAS,'/api/workout-audio'],atender});
})(window);

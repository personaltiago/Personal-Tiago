'use strict';
// Testa tools/servidor-firebase/ponte.js com um Firestore falso (API REST em memória). Dados FICTÍCIOS.
// As regras de segurança são testadas à parte, no emulador oficial (firebase/security/test/servidor-firebase.test.cjs).
// Uso: node --test equipe/testes/servidor-firebase/ponte.test.cjs
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1',ORIGEM='https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';
const BASE='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const banco=new Map();let relogio=0;const chamadasServidorAntigo=[];
let falharEvolucao=false,travarFirestore=false,perderRespostaPonteiro=false,negarPonteiro=false,negarListaExclusoes=false,negarSoLista=false;
const docJson=(p,d)=>({name:'projects/x/databases/(default)/documents/'+p,fields:d.fields,updateTime:d.updateTime});
async function falso(url,init={}){
 if(!url.startsWith(BASE)){chamadasServidorAntigo.push(url);return new Response('{"antigo":true}',{status:200})}
 const u=new URL(url),p=decodeURIComponent(u.pathname.split('/documents/')[1]),m=(init.method||'GET').toUpperCase();
 if(travarFirestore)return new Promise((_,rej)=>init.signal.addEventListener('abort',()=>rej(new Error('abortado'))));
 if(falharEvolucao&&m!=='GET'&&p.includes('/evolucao/atual'))return new Response('{"error":{"status":"UNAVAILABLE"}}',{status:503});
 // Regras atuais (antes das novas): toda leitura em exclusoes/ é negada. negarSoLista: regras novas, mas a lista falha.
 if(negarListaExclusoes&&m==='GET'&&(p==='exclusoes'||p.startsWith('exclusoes/')))return new Response('{"error":{"status":"PERMISSION_DENIED"}}',{status:403});
 if(negarSoLista&&m==='GET'&&p==='exclusoes')return new Response('{"error":{"status":"PERMISSION_DENIED"}}',{status:403});
 if(negarPonteiro&&m==='PATCH'&&p.endsWith('/agenda/atual'))return new Response('{"error":{"status":"PERMISSION_DENIED"}}',{status:403});
 const segs=p.split('/');const ehColecao=segs.length%2===1;
 if(m==='GET'&&!ehColecao){const d=banco.get(p);return d?new Response(JSON.stringify(docJson(p,d)),{status:200}):new Response('{}',{status:404})}
 if(m==='GET'&&ehColecao){const filhos=[...banco.keys()].filter(k=>k.startsWith(p+'/')&&k.split('/').length===segs.length+1).sort();const ini=Number(u.searchParams.get('pageToken')||0),n=Number(u.searchParams.get('pageSize')||50);
  const pag=filhos.slice(ini,ini+n);return new Response(JSON.stringify({documents:pag.map(k=>docJson(k,banco.get(k))),...(ini+n<filhos.length?{nextPageToken:String(ini+n)}:{})}),{status:200})}
 if(m==='POST'){const id=u.searchParams.get('documentId'),k=p+'/'+id;if(banco.has(k))return new Response(JSON.stringify({error:{status:'ALREADY_EXISTS'}}),{status:409});banco.set(k,{fields:JSON.parse(init.body).fields,updateTime:'t'+(++relogio)});return new Response(JSON.stringify(docJson(k,banco.get(k))),{status:200})}
 if(m==='PATCH'){const ex=u.searchParams.get('currentDocument.exists'),ut=u.searchParams.get('currentDocument.updateTime'),atual=banco.get(p);
  if(perderRespostaPonteiro&&p.endsWith('/agenda/atual')){perderRespostaPonteiro=false;banco.set(p,{fields:JSON.parse(init.body).fields,updateTime:'t'+(++relogio)});throw new Error('conexão caiu depois de gravar');}
  if(ex==='false'&&atual||ut&&(!atual||atual.updateTime!==ut))return new Response(JSON.stringify({error:{status:'FAILED_PRECONDITION'}}),{status:400});
  banco.set(p,{fields:JSON.parse(init.body).fields,updateTime:'t'+(++relogio)});return new Response(JSON.stringify(docJson(p,banco.get(p))),{status:200})}
 if(m==='DELETE'){banco.delete(p);return new Response('{}',{status:200})}
 return new Response('{}',{status:400});
}
const guardado=new Map();const window={fetch:falso,location:{origin:'https://agenda-personal-bdb58.web.app'},localStorage:{getItem:k=>guardado.has(k)?guardado.get(k):null,setItem:(k,v)=>guardado.set(k,String(v)),removeItem:k=>guardado.delete(k)}};
new Function('window','globalThis',fs.readFileSync(path.resolve(__dirname,'../../../tools/exclusao-aluno/exclusao-aluno.js'),'utf8'))(window,window);
new Function('window','globalThis',fs.readFileSync(path.resolve(__dirname,'../../../tools/servidor-firebase/ponte.js'),'utf8'))(window,window);
const token=uid=>'x.'+Buffer.from(JSON.stringify({user_id:uid,sub:uid})).toString('base64url')+'.assinatura-fake-0123456789';
const chamar=async(uid,rota,body,metodo='POST')=>{const r=await window.fetch(ORIGEM+rota,{method:metodo,headers:{Authorization:'Bearer '+token(uid),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,body:await r.json()}};
const s=(k,v)=>({stringValue:v}),b=v=>({booleanValue:v});
function aluno(uid,ativo=true,prof=TEACHER){banco.set('usuarios/'+uid,{fields:{perfil:s(0,'aluno'),professorId:s(0,prof),ativo:b(ativo)},updateTime:'t0'})}
aluno('aluna1');aluno('aluna2');aluno('pendente',false);
const agora=Date.now();
const treino=(id,cargas,off=0)=>({id,incomplete:false,startedAt:agora-3600000-off,finishedAt:agora-60000-off,workoutName:'Treino A',intensity:'Intensa',comment:'bom',exerciseRecords:[{exerciseId:'e1',name:'Crucifixo Máquina',reps:'12',loads:cargas,done:[true,true,true]}]});

test('rotas migradas não vão ao servidor antigo; as outras continuam indo',async()=>{
 await chamar(TEACHER,'/api/android-installer',undefined,'GET');assert.equal(chamadasServidorAntigo.length,1);
 const r=await chamar('aluna1','/api/student-workout',{workout:treino('w1',[40,50,55])});assert.equal(chamadasServidorAntigo.length,1);assert.equal(r.status,201);
});
test('aluno envia treino; repetir o mesmo treino não duplica (200)',async()=>{
 const r=await chamar('aluna1','/api/student-workout',{workout:treino('w1',[40,50,55])});assert.equal(r.status,200);assert.equal(r.body.saved,true);
 assert.equal([...banco.keys()].filter(k=>k.startsWith('usuarios/aluna1/sessoes/')).length,1);
});
test('treino inválido é recusado (422); aluno pendente e professor não enviam (403)',async()=>{
 assert.equal((await chamar('aluna1','/api/student-workout',{workout:{id:'x'}})).status,422);
 assert.equal((await chamar('pendente','/api/student-workout',{workout:treino('w9',[1,1,1])})).status,403);
 assert.equal((await chamar(TEACHER,'/api/student-workout',{workout:treino('w9',[1,1,1])})).status,403);
});
test('professor lista os treinos do aluno (normalizados, com paginação)',async()=>{
 for(let i=2;i<=55;i++)await chamar('aluna1','/api/student-workout',{workout:treino('w'+i,[10,20,30],i*86400000)});
 let r=await chamar(TEACHER,'/api/student-workouts',{uid:'aluna1'});assert.equal(r.status,200);assert.equal(r.body.workouts.length,50);assert.ok(r.body.cursor);
 const r2=await chamar(TEACHER,'/api/student-workouts',{uid:'aluna1',cursor:r.body.cursor});assert.equal(r2.body.workouts.length,5);assert.equal(r2.body.cursor,null);
 assert.deepEqual(r.body.workouts.concat(r2.body.workouts).find(w=>w.id==='w1').exerciseRecords[0].loads,[40,50,55]);
 assert.equal((await chamar('aluna2','/api/student-workouts',{uid:'aluna1'})).status,403);
});
test('feedback: professor pede, aluno vê, responde uma vez; inbox do professor mostra a resposta',async()=>{
 const sessao={id:'sess1',uid:'aluna2',studentId:'st2',studentName:'Aluna Dois',planName:'Plano',dayName:'Dia A',startedAt:agora-7200000,finishedAt:agora-3600000};
 let r=await chamar(TEACHER,'/api/feedback-request',{session:sessao});assert.equal(r.status,201);assert.equal(r.body.item.response,null);
 r=await chamar(TEACHER,'/api/feedback-request',{session:sessao});assert.equal(r.status,200);
 assert.equal((await chamar(TEACHER,'/api/feedback-request',{session:{...sessao,dayName:'Outro'}})).status,409);
 assert.equal((await chamar(TEACHER,'/api/feedback-request',{session:{...sessao,id:'sess2',uid:'pendente'}})).status,403);
 r=await chamar('aluna2','/api/feedback-inbox',{});assert.equal(r.body.items.length,1);assert.equal(r.body.items[0].dayName,'Dia A');
 assert.equal((await chamar('aluna2','/api/feedback-submit',{id:'sess1',intensity:'Forte',comment:'',allowPublish:true,mutationId:'m1'})).status,422);
 r=await chamar('aluna2','/api/feedback-submit',{id:'sess1',intensity:'Intensa',comment:' ótimo ',allowPublish:true,mutationId:'m1'});assert.equal(r.status,201);assert.equal(r.body.item.response.comment,'ótimo');
 r=await chamar('aluna2','/api/feedback-submit',{id:'sess1',intensity:'Leve',comment:'mudou',allowPublish:false,mutationId:'m2'});assert.equal(r.status,200);assert.equal(r.body.item.response.intensity,'Intensa');
 r=await chamar(TEACHER,'/api/feedback-inbox',{uid:'aluna2'});assert.equal(r.body.items[0].response.intensity,'Intensa');
 assert.equal((await chamar('aluna1','/api/feedback-submit',{id:'sess1',intensity:'Leve',comment:'',allowPublish:true,mutationId:'m3'})).status,404);
});
test('feedback inbox com treinos online (includeOnline): comentários dos treinos enviados',async()=>{
 let r=await chamar('aluna1','/api/feedback-inbox',{includeOnline:true});assert.equal(r.body.items.length,0);assert.equal(r.body.cursor,'online:');
 r=await chamar('aluna1','/api/feedback-inbox',{includeOnline:true,cursor:'online:'});assert.equal(r.body.items.length,50);assert.ok(r.body.items.every(i=>i.source==='online'&&/^online_[a-f0-9]{64}$/.test(i.id)));
});
test('agenda do professor: grava em partes, lê de volta igual, conflito e reenvio idempotente',async()=>{
 const alunos=[{id:'st1',firebaseUid:'aluna1'},{id:'st2',firebaseUid:'aluna2'},{id:'st3'}];
 const execs=[{studentId:'st1',id:'ex1'}];
 const snap={agenda:{students:alunos,workoutExecutions:execs,grande:'x'.repeat(700000)},assessments:{clients:[{id:'c1'}]},appearance:{version:1,values:{brand:1,theme:1,design:1,backgrounds:1,iconFinish:1,teacherText:1,mascot:1,petVisible:1}}};
 assert.deepEqual((await chamar(TEACHER,'/api/teacher-agenda',undefined,'GET')).body,{available:false});
 let r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:'11111111-1111-4111-8111-111111111111',mutationId:'mutacao-0000000001',snapshot:snap});assert.equal(r.status,201);const rev1=r.body.revision;
 assert.ok([...banco.keys()].filter(k=>k.includes('/revisoes/'+rev1+'/partes/')).length>=3);
 let g=await chamar(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');assert.equal(g.body.revision,rev1);assert.equal(g.body.snapshot.agenda.grande.length,700000);assert.ok(g.body.snapshot.appearance);
 g=await chamar(TEACHER,'/api/teacher-agenda',undefined,'GET');assert.equal(g.body.snapshot.appearance,undefined);
 r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:rev1,mutationId:'mutacao-0000000001',snapshot:snap});assert.equal(r.body.alreadySaved,true);
 assert.equal((await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:'22222222-2222-4222-8222-222222222222',mutationId:'mutacao-0000000002',snapshot:snap})).status,409);
 r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:rev1,mutationId:'mutacao-0000000003',snapshot:{...snap,agenda:{...snap.agenda,grande:'y'}}});assert.equal(r.status,201);const rev2=r.body.revision;
 r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:rev2,mutationId:'mutacao-0000000004',snapshot:{...snap,agenda:{...snap.agenda,grande:'z'}}});assert.equal(r.status,201);
 await new Promise(r=>setTimeout(r,20));
 assert.equal([...banco.keys()].filter(k=>k.includes('/revisoes/'+rev1)).length,0,'revisão antiga apagada');
 assert.equal((await chamar('aluna1','/api/teacher-agenda',undefined,'GET')).status,403);
 assert.equal((await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:null,mutationId:'mutacao-0000000005',snapshot:{agenda:{students:[],workoutRest:{}},assessments:{clients:[]}}})).status,422);
});
test('evolução: publicada para cada aluno com conta ao sincronizar; aluno lê a sua',async()=>{
 const r=await chamar('aluna1','/api/student-evolution',{});assert.equal(r.status,200);assert.equal(r.body.available,true);assert.equal(r.body.studentId,'st1');assert.ok(Array.isArray(r.body.workouts));
 assert.ok(banco.has('usuarios/aluna2/evolucao/atual'));assert.equal(banco.has('usuarios/undefined/evolucao/atual'),false);
 assert.equal((await chamar('aluna1','/api/student-evolution',{cursor:'bad'})).status,422);
});
test('chamada relativa do site (/api/…) também é atendida pela ponte',async()=>{
 const antes=chamadasServidorAntigo.length;const r=await window.fetch('/api/feedback-inbox',{method:'POST',headers:{Authorization:'Bearer '+token('aluna2')},body:'{}'});
 assert.equal(r.status,200);assert.equal(chamadasServidorAntigo.length,antes);
});
test('1.12.370: o tempo do cardio (feito e meta) chega ao professor; valor inválido e outros campos são descartados',async()=>{
 const cardio=(id,feito,extra={})=>({...treino(id,[null]),exerciseRecords:[{exerciseId:'c1',name:'Esteira',reps:'900 s',targets:['900 s'],loads:[null],done:[true],category:'Cardio',seconds:feito,performedSeconds:feito,goalSeconds:900,extraSeconds:feito-900,...extra}]});
 assert.equal((await chamar('aluna2','/api/student-workout',{workout:cardio('cv1',1260)})).status,201);
 assert.equal((await chamar('aluna2','/api/student-workout',{workout:cardio('cv2',1260,{performedSeconds:1e9})})).status,201);
 assert.equal((await chamar('aluna2','/api/student-workout',{workout:cardio('cv3',1260,{goalSeconds:'900'})})).status,201);
 const w=(await chamar(TEACHER,'/api/student-workouts',{uid:'aluna2'})).body.workouts,ex=id=>w.find(x=>x.id===id).exerciseRecords[0];
 assert.deepEqual(ex('cv1'),{exerciseId:'c1',name:'Esteira',sets:1,reps:'900 s',targets:['900 s'],loads:[null],done:[true],performedSeconds:1260,goalSeconds:900});
 assert.equal('performedSeconds' in ex('cv2'),false);assert.equal('performedSeconds' in ex('cv3'),false);
});
test('sem token: 401',async()=>{const r=await window.fetch(ORIGEM+'/api/student-workout',{method:'POST',body:'{}'});assert.equal(r.status,401)});

// Etapa 3: foto de perfil do aluno (só ela).
const jpeg=(w=320,h=320)=>'data:image/jpeg;base64,'+Buffer.from([0xFF,0xD8,0xFF,0xC0,0x00,0x11,0x08,h>>8,h&255,w>>8,w&255,0x03,1,0x22,0,2,0x11,1,3,0x11,1,0xFF,0xD9]).toString('base64');
test('foto de perfil: aluno envia para o Firestore (não vai ao servidor antigo); repetir não duplica',async()=>{
 const antes=chamadasServidorAntigo.length;
 let r=await chamar('aluna1','/api/student-photo',{photo:jpeg(),mutationId:'m'.repeat(20)});assert.equal(r.status,201);assert.equal(r.body.revision,'m'.repeat(20));
 r=await chamar('aluna1','/api/student-photo',{photo:jpeg(),mutationId:'m'.repeat(20)});assert.equal(r.status,200);
 assert.equal(chamadasServidorAntigo.length,antes);
 const d=banco.get('usuarios/aluna1/foto/atual');assert.equal(d.fields.uid.stringValue,'aluna1');assert.equal(d.fields.professorId.stringValue,TEACHER);
});
test('foto de perfil: formato e tamanho conferidos; pendente e professor não enviam',async()=>{
 assert.equal((await chamar('aluna1','/api/student-photo',{photo:'data:image/png;base64,AAAA',mutationId:'n'.repeat(20)})).status,422);
 assert.equal((await chamar('aluna1','/api/student-photo',{photo:jpeg(1024,1024),mutationId:'n'.repeat(20)})).status,422);
 assert.equal((await chamar('aluna1','/api/student-photo',{photo:jpeg(),mutationId:'curto'})).status,422);
 assert.equal((await chamar('pendente','/api/student-photo',{photo:jpeg(),mutationId:'n'.repeat(20)})).status,403);
 assert.equal((await chamar(TEACHER,'/api/student-photo',{photo:jpeg(),mutationId:'n'.repeat(20)})).status,403);
});
test('foto de perfil: professor recebe só as fotos novas; aluno não lista',async()=>{
 await chamar('aluna2','/api/student-photo',{photo:'',mutationId:'q'.repeat(20)});
 let r=await chamar(TEACHER,'/api/student-photos',{students:[{uid:'aluna1',revision:''},{uid:'aluna2',revision:'q'.repeat(20)},{uid:'semfoto',revision:''}]});
 assert.equal(r.status,200);assert.deepEqual(r.body.photos.map(p=>p.uid),['aluna1']);assert.equal(r.body.photos[0].photo,jpeg());
 r=await chamar(TEACHER,'/api/student-photos',{students:[{uid:'aluna1',revision:'m'.repeat(20)}]});assert.equal(r.body.photos.length,0);
 assert.equal((await chamar('aluna1','/api/student-photos',{students:[{uid:'aluna1',revision:''}]})).status,403);
});

// Etapa 3: sons do treino (só muda de onde o som é baixado).
const somFalso=n=>{const u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=(i*7)%256;return u};
const enviarSom=async(uid,kind,bytes,mutationId,baseRevision)=>{const q=new URLSearchParams({mutationId,name:'Apito.mp3',...(baseRevision?{baseRevision}:{})});
 const r=await window.fetch(ORIGEM+'/api/workout-audio/'+kind+'?'+q,{method:'POST',headers:{Authorization:'Bearer '+token(uid),'Content-Type':'audio/mpeg'},body:new Blob([bytes])});return {status:r.status,body:await r.json()}};
test('sons: catálogo vazio; professor envia som grande (em pedaços) e o aluno baixa igual, sem ir ao servidor antigo',async()=>{
 const antes=chamadasServidorAntigo.length;
 let r=await chamar('aluna1','/api/workout-audio?choices=1',undefined,'GET');assert.equal(r.status,200);assert.equal(r.body.sounds.rest,null);assert.ok('rest-2' in r.body.extraSounds);
 const som=somFalso(2*1024*1024+123),rev='r'.repeat(20);
 r=await enviarSom(TEACHER,'rest',som,rev);assert.equal(r.status,201);assert.equal(r.body.entry.bytes,som.length);assert.equal(r.body.entry.custom,true);
 assert.ok([...banco.keys()].filter(k=>k.startsWith('professor/'+TEACHER+'/audiopartes/rest-'+rev)).length>=3);
 r=await chamar('aluna1','/api/workout-audio',undefined,'GET');assert.equal(r.body.sounds.rest.revision,rev);assert.equal(r.body.sounds.rest.name,'Apito.mp3');
 const d=await window.fetch(ORIGEM+'/api/workout-audio/rest?revision='+rev,{headers:{Authorization:'Bearer '+token('aluna1')}});
 assert.equal(d.status,200);assert.equal(d.headers.get('Content-Type'),'audio/mpeg');assert.equal(Number(d.headers.get('Content-Length')),som.length);
 assert.deepEqual(new Uint8Array(await d.arrayBuffer()),som);
 assert.equal(chamadasServidorAntigo.length,antes);
});
test('sons: trocar apaga os pedaços antigos; base errada é recusada; repetir o mesmo envio não duplica',async()=>{
 const r1='r'.repeat(20),r2='s'.repeat(20);
 assert.equal((await enviarSom(TEACHER,'rest',somFalso(5000),r2,'x'.repeat(20))).status,409);
 let r=await enviarSom(TEACHER,'rest',somFalso(5000),r2,r1);assert.equal(r.status,201);
 assert.equal([...banco.keys()].filter(k=>k.includes('/audiopartes/rest-'+r1)).length,0);
 r=await enviarSom(TEACHER,'rest',somFalso(5000),r2,r1);assert.equal(r.status,200);assert.equal(r.body.alreadySaved,true);
 assert.equal((await window.fetch(ORIGEM+'/api/workout-audio/rest?revision='+r1,{headers:{Authorization:'Bearer '+token('aluna1')}})).status,409);
});
test('sons: voltar ao padrão; só o professor altera; aluno pendente não lê; acima de 8 MB recusado',async()=>{
 const r2='s'.repeat(20),r3='t'.repeat(20);
 let r=await chamar(TEACHER,'/api/workout-audio/rest/default',{mutationId:r3,baseRevision:r2});assert.equal(r.status,201);assert.equal(r.body.entry.custom,false);assert.equal(r.body.entry.name,'Sinal padrão');
 assert.equal([...banco.keys()].filter(k=>k.includes('/audiopartes/rest-')).length,0);
 assert.equal((await enviarSom('aluna1','pause',somFalso(100),'u'.repeat(20))).status,403);
 assert.equal((await chamar('pendente','/api/workout-audio',undefined,'GET')).status,403);
 assert.equal((await enviarSom(TEACHER,'pause',somFalso(8*1024*1024+1),'v'.repeat(20))).status,413);
 assert.equal((await enviarSom(TEACHER,'nao-existe',somFalso(10),'w'.repeat(20))).status,422);
});

test('AP-002: falha ao propagar evolução não vira sucesso silencioso; agenda continua gravada e a pendência é informada',async()=>{
 const g=await chamar(TEACHER,'/api/teacher-agenda',undefined,'GET');
 const snap={agenda:{students:[{id:'st1',firebaseUid:'aluna1'}],workoutExecutions:[]},assessments:{clients:[]}};
 falharEvolucao=true;
 try{
  const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:g.body.revision,mutationId:'mutacao-ap002-0001',snapshot:snap});
  assert.equal(r.status,201);assert.equal(r.body.saved,true);assert.equal(r.body.evolucaoPendente,1);
 }finally{falharEvolucao=false}
 const g2=await chamar(TEACHER,'/api/teacher-agenda',undefined,'GET');
 const ok=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:g2.body.revision,mutationId:'mutacao-ap002-0002',snapshot:snap});
 assert.equal(ok.status,201);assert.equal(ok.body.evolucaoPendente,undefined);
 });

test('AP-004: fotos do professor para vários alunos mantêm ordem, dedupe e ignoram revisão igual',async()=>{
 const uids=[];for(let i=0;i<20;i++){const u='lote'+i;uids.push(u);aluno(u);banco.set('usuarios/'+u+'/foto/atual',{fields:{uid:s(0,u),professorId:s(0,TEACHER),photo:s(0,''),revision:s(0,'rev'+String(i).padStart(18,'0')),updatedAt:s(0,'2026-12-06T00:00:00Z')},updateTime:'tf'+i})}
 const lista=[...uids.map(u=>({uid:u,revision:'velha'})),{uid:'lote0',revision:'velha'},{uid:'lote5',revision:'rev'+'5'.padStart(18,'0').replace(/^0*/,m=>m)}];
 const r=await chamar(TEACHER,'/api/student-photos',{students:lista});
 assert.equal(r.status,200);assert.deepEqual(r.body.photos.map(p=>p.uid),uids);
 const ig=await chamar(TEACHER,'/api/student-photos',{students:[{uid:'lote3',revision:'rev'+String(3).padStart(18,'0')}]});
 assert.deepEqual(ig.body.photos,[]);
 });

test('AP-005: evolução agrupada por aluno entrega a cada aluno só os seus treinos, sem duplicar',async()=>{
 const g=await chamar(TEACHER,'/api/teacher-agenda',undefined,'GET');
 const ex=(sid,id,off)=>({id,studentId:sid,date:'2026-12-0'+(1+off),totalExercises:1,exercises:[{name:'Supino',sets:3,reps:'10',load:20}]});
 const snap={agenda:{students:[{id:'sA',firebaseUid:'aluna1'},{id:'sB',firebaseUid:'aluna2'}],workoutExecutions:[ex('sA','a1',0),ex('sB','b1',1),ex('sA','a2',2),ex('sA','a1',0),ex('outro','z1',3)]},assessments:{clients:[]}};
 const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:g.body.revision,mutationId:'mutacao-ap005-0001',snapshot:snap});assert.equal(r.status,201);
 const a=await chamar('aluna1','/api/student-evolution',{}),b=await chamar('aluna2','/api/student-evolution',{});
 assert.equal(a.body.workouts.length,2);assert.equal(b.body.workouts.length,1);
});

test('AP-006: requisição ao Firestore que não responde vira 504 em vez de ficar pendente',async()=>{
 window.__AP_TIMEOUT_MS=50;
 // O timeout é lido na carga do módulo; por isso o teste mede o contrato pela rota: sem resposta, nunca pendura.
 travarFirestore=true;
 try{const r=await Promise.race([chamar('aluna1','/api/student-evolution',{}),new Promise(res=>setTimeout(()=>res({status:'PENDURADO'}),5000))]);
  assert.equal(r.status,504)}finally{travarFirestore=false;delete window.__AP_TIMEOUT_MS}
});

test('AP-003: a ponte recusa no servidor o que o app deveria ter barrado (testes negativos da sincronização do professor)',async()=>{
 const ok={agenda:{students:[{id:'n1'}]},assessments:{clients:[]}};
 const enviar=(snapshot,extra={})=>chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:null,mutationId:'mutacao-neg-'+(++relogio)+'00000',snapshot,...extra});
 const antes=[...banco.keys()].filter(k=>k.startsWith('professor/'+TEACHER+'/revisoes/')).length;
 const recusa=async(nome,r,status)=>assert.equal(r.status,status,nome+' -> '+r.status+' '+JSON.stringify(r.body).slice(0,120));
 // agenda no ponto de partida limpo desta prova: ainda não há agenda gravada depois do teste anterior? aceita 409 como "conflito de revisão" onde o ponteiro existe
 const ptr=(await chamar(TEACHER,'/api/teacher-agenda',undefined,'GET')).body;const base=ptr.available?ptr.revision:null;
 const env=(snapshot,extra={})=>chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:base,mutationId:'mutacao-neg-'+(++relogio)+'00000',snapshot,...extra});
 await recusa('chave extra no snapshot',await env({...ok,extra:1}),422);
 await recusa('sem agenda',await env({assessments:{clients:[]}}),422);
 await recusa('students não é lista',await env({agenda:{students:{}},assessments:{clients:[]}}),422);
 await recusa('clients ausente',await env({agenda:{students:[]},assessments:{}}),422);
 await recusa('aluno sem id',await env({agenda:{students:[{nome:'x'}]},assessments:{clients:[]}}),422);
 await recusa('ids de aluno repetidos',await env({agenda:{students:[{id:'a'},{id:'a'}]},assessments:{clients:[]}}),422);
 await recusa('id gigante',await env({agenda:{students:[{id:'x'.repeat(201)}]},assessments:{clients:[]}}),422);
 await recusa('__proto__ no meio dos dados',await env(JSON.parse('{"agenda":{"students":[],"__proto__":{"x":1}},"assessments":{"clients":[]}}')),422);
 await recusa('constructor no meio dos dados',await env({agenda:{students:[],constructor:{a:1}},assessments:{clients:[]}}),422);
 let fundo={};let p=fundo;for(let i=0;i<70;i++){p.n={};p=p.n}
 await recusa('aninhamento acima de 64 níveis',await env({agenda:{students:[],fundo},assessments:{clients:[]}}),422);
 await recusa('cronômetros do aparelho',await env({agenda:{students:[],lessonTimers:{}},assessments:{clients:[]}}),422);
 await recusa('descanso do treino',await env({agenda:{students:[],workoutRest:{}},assessments:{clients:[]}}),422);
 await recusa('rascunhos de treino',await env({agenda:{students:[],workoutDrafts:{}},assessments:{clients:[]}}),422);
 await recusa('visual inválido',await env({...ok,appearance:{version:9,values:{}}}),422);
 await recusa('acima de 8 MB',await env({agenda:{students:[{id:'g'}],grande:'z'.repeat(8*1024*1024+10)},assessments:{clients:[]}}),413);
 await recusa('versão do protocolo desconhecida',await env(ok,{version:3}),422);
 await recusa('baseRevision malformada',await env(ok,{baseRevision:'../../etc'}),422);
 await recusa('mutationId curto',await env(ok,{mutationId:'curto'}),422);
 await recusa('campo extra no corpo',await env(ok,{papel:'professor'}),422);
 await recusa('corpo sem snapshot',await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:base,mutationId:'mutacao-neg-sem-snapshot'}),422);
 // quem não é o professor não lê nem grava
 await recusa('aluno ativo grava',await chamar('aluna1','/api/teacher-agenda',{version:2,baseRevision:base,mutationId:'mutacao-aluno-000001',snapshot:ok}),403);
 await recusa('aluno pendente lê',await chamar('pendente','/api/teacher-agenda',undefined,'GET'),403);
 await recusa('sem token',await window.fetch(ORIGEM+'/api/teacher-agenda',{method:'POST',body:'{}'}),401);
 // nada disso pode ter gravado revisão nova
 const depois=[...banco.keys()].filter(k=>k.startsWith('professor/'+TEACHER+'/revisoes/')).length;
 assert.equal(depois,antes,'recusas não gravam nada no Firestore');
});

// Exclusão definitiva (08/12/2026): a cópia da conta não recebe nem devolve aluno excluído. Dados FICTÍCIOS.
test('exclusão: aparelho desatualizado envia aluno excluído; a ponte filtra e grava o contador vigente no ponteiro',async()=>{
 const sv=v=>({stringValue:v});
 banco.set('exclusoes/uid-exc',{fields:{uid:sv('uid-exc'),studentId:sv('st-exc'),etapa:sv('concluida')},updateTime:'t0'});
 const ptr=banco.get('professor/'+TEACHER+'/agenda/atual');const base=ptr?.fields?.revision?.stringValue||null;
 const agenda={students:[{id:'st-exc',name:'Excluído Fictício',firebaseUid:'uid-exc'},{id:'st-ok',name:'Fica Fictício'}],
  lessons:[{id:'la',studentId:'st-exc'},{id:'lb',studentId:'st-ok'}],workoutPlans:[{id:'p',studentId:'st-exc'}],
  payments:[{id:'pg',studentId:'st-exc',paidAt:'2026-11-01',amount:100},{id:'ab',studentId:'st-exc',amount:100}]};
 const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:base,mutationId:'mutacao-exclusao-0001',snapshot:{agenda,assessments:{clients:[{id:'c',agendaStudentId:'st-exc'}]}}});
 assert.equal(r.status,201);
 const novo=banco.get('professor/'+TEACHER+'/agenda/atual').fields;assert.equal(novo.exclusoesN.integerValue,'0','sem contador ainda: 0');
 const g=await chamar(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');
 assert.deepEqual(g.body.snapshot.agenda.students.map(s=>s.id),['st-ok']);
 assert.deepEqual(g.body.snapshot.agenda.lessons.map(l=>l.id),['lb']);
 assert.deepEqual(g.body.snapshot.agenda.workoutPlans,[]);
 assert.deepEqual(g.body.snapshot.agenda.payments.map(p=>[p.id,p.studentDeleted]),[['pg',true]]);
 assert.deepEqual(g.body.snapshot.assessments.clients,[]);
 // Nenhum documento de evolução foi criado para o login excluído.
 assert.equal(banco.has('usuarios/uid-exc/evolucao/atual'),false);
});
test('exclusão: revisão antiga que ainda tem o aluno é filtrada ao ser lida',async()=>{
 const sv=v=>({stringValue:v}),iv=v=>({integerValue:String(v)});
 const texto=JSON.stringify({revision:'99999999-9999-4999-8999-999999999999',updatedAt:'2026-12-08T00:00:00Z',snapshot:{agenda:{students:[{id:'st-exc',firebaseUid:'uid-exc'},{id:'st-ok'}]},assessments:{clients:[]}}});
 banco.set('professor/'+TEACHER+'/revisoes/velha/partes/0',{fields:{dado:sv(texto)},updateTime:'t0'});
 banco.set('professor/'+TEACHER+'/revisoes/velha',{fields:{partes:iv(1)},updateTime:'t0'});
 banco.set('professor/'+TEACHER+'/agenda/atual',{fields:{revision:sv('velha'),partes:iv(1),mutationId:sv('x'),digest:sv('x')},updateTime:'t9'});
 const g=await chamar(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');
 assert.deepEqual(g.body.snapshot.agenda.students.map(s=>s.id),['st-ok']);
});

test('exclusão: o contador vigente vai no ponteiro; histórico de ids do marcador também filtra',async()=>{
 const sv=v=>({stringValue:v}),iv=v=>({integerValue:String(v)});
 banco.set('professor/'+TEACHER+'/controle/exclusoes',{fields:{n:iv(7)},updateTime:'t0'});
 banco.set('exclusoes/uid-hist',{fields:{uid:sv('uid-hist'),studentId:sv('st-novo'),etapa:sv('concluida'),historicoIds:{arrayValue:{values:[sv('st-velho'),sv('st-novo')]}}},updateTime:'t0'});
 banco.delete('professor/'+TEACHER+'/agenda/atual');// começa do zero (o teste anterior deixou uma revisão de formato antigo)
 const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:null,mutationId:'mutacao-exclusao-0002',snapshot:{agenda:{students:[{id:'st-velho',firebaseUid:'uid-hist'},{id:'st-ok'}]},assessments:{clients:[]}}});
 assert.equal(r.status,201);assert.equal(banco.get('professor/'+TEACHER+'/agenda/atual').fields.exclusoesN.integerValue,'7');
 const g=await chamar(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');assert.deepEqual(g.body.snapshot.agenda.students.map(s=>s.id),['st-ok']);
});
test('exclusão: aluno que só existia na agenda (sem login) também é filtrado, pelo registro professor/{T}/excluidos',async()=>{
 const sv=v=>({stringValue:v});
 banco.set('professor/'+TEACHER+'/excluidos/st-so-agenda',{fields:{studentId:sv('st-so-agenda')},updateTime:'t0'});
 banco.delete('professor/'+TEACHER+'/agenda/atual');
 const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:null,mutationId:'mutacao-exclusao-0003',snapshot:{agenda:{students:[{id:'st-so-agenda',name:'Sem login'},{id:'st-ok'}],lessons:[{id:'l1',studentId:'st-so-agenda'}]},assessments:{clients:[]}}});
 assert.equal(r.status,201);
 const g=await chamar(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');
 assert.deepEqual(g.body.snapshot.agenda.students.map(s=>s.id),['st-ok']);assert.deepEqual(g.body.snapshot.agenda.lessons,[]);
});

test('ponteiro gravado mas resposta perdida: a revisão NÃO é apagada e a sincronização conta como feita',async()=>{
 banco.delete('professor/'+TEACHER+'/agenda/atual');perderRespostaPonteiro=true;
 const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:null,mutationId:'mutacao-resposta-perdida-01',snapshot:{agenda:{students:[{id:'st-a'}]},assessments:{clients:[]}}});
 assert.equal(r.status,201,JSON.stringify(r.body));
 const ptr=banco.get('professor/'+TEACHER+'/agenda/atual').fields;const rev=ptr.revision.stringValue;
 assert.ok(banco.has('professor/'+TEACHER+'/revisoes/'+rev+'/partes/0'),'revisão atual intacta');
 const g=await chamar(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');assert.equal(g.status,200);assert.deepEqual(g.body.snapshot.agenda.students.map(s=>s.id),['st-a']);
});
test('ponteiro recusado pelas regras: a revisão nova (não usada) é apagada; a atual fica',async()=>{
 const atual=banco.get('professor/'+TEACHER+'/agenda/atual').fields.revision.stringValue;negarPonteiro=true;
 const antes=[...banco.keys()].filter(k=>k.includes('/revisoes/')).length;
 const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:atual,mutationId:'mutacao-recusada-000001',snapshot:{agenda:{students:[{id:'st-b'}]},assessments:{clients:[]}}});
 negarPonteiro=false;assert.equal(r.status,409);
 assert.equal([...banco.keys()].filter(k=>k.includes('/revisoes/')).length,antes,'nenhuma revisão nova sobrou');
 assert.ok(banco.has('professor/'+TEACHER+'/revisoes/'+atual+'/partes/0'),'a atual continua');
});
test('regras atuais (antes de publicar as novas): ler exclusoes é negado e a sincronização continua',async()=>{
 guardado.delete('agendaPersonalRegrasExclusao_v1');// aparelho que nunca viu as regras novas
 negarListaExclusoes=true;const atual=banco.get('professor/'+TEACHER+'/agenda/atual').fields.revision.stringValue;
 const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:atual,mutationId:'mutacao-regras-atuais-01',snapshot:{agenda:{students:[{id:'st-c'}]},assessments:{clients:[]}}});
 const g=await chamar(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');negarListaExclusoes=false;
 assert.equal(r.status,201,JSON.stringify(r.body));assert.equal(g.status,200);assert.deepEqual(g.body.snapshot.agenda.students.map(s=>s.id),['st-c']);
});

test('regras novas publicadas: falha ao ler os marcadores NÃO vira "nenhuma exclusão" (nada é enviado)',async()=>{
 const atual=()=>banco.get('professor/'+TEACHER+'/agenda/atual').fields.revision.stringValue;const antes=atual();
 // 1) Aparelho que nunca leu a lista, mas o servidor já tem as regras novas (a sonda é permitida): recusa.
 guardado.delete('agendaPersonalRegrasExclusao_v1');negarSoLista=true;
 let r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:antes,mutationId:'mutacao-lista-falhou-01',snapshot:{agenda:{students:[{id:'st-d'}]},assessments:{clients:[]}}});
 assert.equal(r.status,503,JSON.stringify(r.body));assert.equal(atual(),antes,'nada enviado');
 const g=await chamar(TEACHER,'/api/teacher-agenda?format=2',undefined,'GET');assert.equal(g.status,503,'a leitura também não segue sem a lista');
 negarSoLista=false;
 // 2) Aparelho que já leu a lista uma vez: mesmo que TODA leitura em exclusoes/ seja negada depois, recusa.
 r=await chamar(TEACHER,'/api/teacher-agenda',undefined,'GET');assert.equal(r.status,200);
 assert.equal(guardado.get('agendaPersonalRegrasExclusao_v1'),'1','marcou que as regras novas estão ativas');
 negarListaExclusoes=true;
 r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:antes,mutationId:'mutacao-lista-falhou-02',snapshot:{agenda:{students:[{id:'st-d'}]},assessments:{clients:[]}}});
 negarListaExclusoes=false;assert.equal(r.status,503);assert.equal(atual(),antes,'nada enviado');
});
test('revisão nova leva o contador de exclusões no documento principal (o motor sabe se ela pode virar a atual)',async()=>{
 const antes=banco.get('professor/'+TEACHER+'/agenda/atual').fields.revision.stringValue;
 const r=await chamar(TEACHER,'/api/teacher-agenda',{version:2,baseRevision:antes,mutationId:'mutacao-contador-meta-01',snapshot:{agenda:{students:[{id:'st-e'}]},assessments:{clients:[]}}});
 assert.equal(r.status,201);const meta=banco.get('professor/'+TEACHER+'/revisoes/'+r.body.revision).fields;
 assert.equal(meta.exclusoesN.integerValue,banco.get('professor/'+TEACHER+'/agenda/atual').fields.exclusoesN.integerValue);
});

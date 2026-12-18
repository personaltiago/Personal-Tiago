'use strict';
// Backup e restauração dos dados x cópia da conta, com dados FICTÍCIOS, no emulador oficial (sem projeto real).
// Usa o código da REFERÊNCIA do manifesto, sem alteração: a ponte (ap-servidor-firebase), o motor de exclusão
// (ap-exclusao-aluno) e o modelo de sincronização do professor (APTeacherSyncModel, ap-teacher-sync-core).
// A sincronização do aparelho segue, passo a passo, a função de sincronizar do ap-teacher-sync-core (consulta a conta,
// reúne base/local/conta, envia com baseRevision). Endereços de produção são desviados para o emulador; qualquer outro
// endereço reprova. Proposta: equipe/relatorios/2026-12-17-proposta-teste-backup-dados.md (casos 6, 7, 8, 9 e 12).
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,deleteDoc,getDocs,collection,serverTimestamp}=require('firebase/firestore');
const RAIZ=path.resolve(__dirname,'../../..');
const PROJECT='demo-agenda-personal-security',TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
const PROD='https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
const EMU='http://127.0.0.1:8089/v1/projects/'+PROJECT+'/databases/(default)/documents';
const ORIGEM='https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site';

// ---------- código da referência ----------
// BACKUP_PACOTE=<arquivo.agenda.json> usa um pacote candidato no lugar da referência (ex.: o 1.12.383 em revisão).
function referencia(){
  const L=require(path.join(RAIZ,'equipe/canonico/lib.cjs'));let p;
  if(process.env.BACKUP_PACOTE)p=L.lerJson(path.resolve(RAIZ,process.env.BACKUP_PACOTE));
  else{const M=L.lerJson(path.join(RAIZ,'equipe/canonico/manifesto.json'));
    const fim=M.pacotes.findIndex(x=>x.arquivo===M.referencia.arquivo);let ini=fim;while(M.pacotes[ini].tipo!=='pacote-completo')ini--;
    for(const x of M.pacotes.slice(ini,fim+1))p=x.tipo==='complemento'?L.aplicarCorrecao(p,L.lerJson(path.join(RAIZ,x.arquivo))):L.lerJson(path.join(RAIZ,x.arquivo));}
  const html=p.files['professor.html'];
  const bloco=id=>{const a=html.indexOf('<script id="'+id+'">');assert.ok(a>=0,'bloco ausente: '+id);const i=a+id.length+14;return html.slice(i,html.indexOf('</script>',i));};
  const sync=bloco('ap-teacher-sync-core');
  // Correção do 1.12.383: ao confirmar Sincronizar com a restauração pendente, a base vira o que ela e os dados restaurados têm
  // em comum (apRestComum). Quando o pacote a tem, o teste usa ESSE código, extraído do pacote, no mesmo ponto do fluxo.
  const a=sync.indexOf('const apRestFalta='),b=sync.indexOf('\nfunction apRestPreparar(');
  return {versao:p.version,ponte:bloco('ap-servidor-firebase'),exclusao:bloco('ap-exclusao-aluno'),modelo:sync.slice(0,sync.indexOf('}(globalThis);')+14),
    comum:a>=0&&b>a?sync.slice(a,b):null};
}
const R=referencia();
const externos=[];let derrubar=null;
const guardado=new Map();
const win={location:{origin:'https://agenda-personal-bdb58.web.app'},localStorage:{getItem:k=>guardado.has(k)?guardado.get(k):null,setItem:(k,v)=>guardado.set(k,String(v)),removeItem:k=>guardado.delete(k)},
  // Rede: só o Firestore de produção é aceito, e é desviado para o emulador. Nada sai para a internet.
  fetch:async(url,init)=>{const u=String(url);if(!u.startsWith(PROD)){externos.push(u);throw Error('rede bloqueada no teste: '+u);}
    const alvo=EMU+u.slice(PROD.length);
    if(derrubar&&derrubar(alvo,init,'antes'))throw Error('sem internet (simulado)');
    const r=await fetch(...emulador(alvo,init));
    if(derrubar&&derrubar(alvo,init,'depois'))throw Error('sem internet (simulado)');
    return r;}};
// O emulador 1.22.0 não entende a condição "currentDocument.updateTime" na URL de um PATCH (lê a versão como 0 e recusa
// sempre; o Firestore real aceita, e é assim que o app grava o ponteiro). A mesma gravação condicional vai como :commit com
// currentDocument.updateTime, como o motor de exclusão já faz (mesma semântica: grava só se o ponteiro não mudou).
function emulador(alvo,init){
  const q=alvo.indexOf('?currentDocument.updateTime=');if(q<0||init?.method!=='PATCH')return [alvo,init];
  const nome='projects/'+PROJECT+'/databases/(default)/documents/'+decodeURIComponent(alvo.slice(EMU.length+1,q));
  const write={update:{name:nome,fields:JSON.parse(init.body).fields},currentDocument:{updateTime:decodeURIComponent(alvo.slice(q+28))}};
  return [EMU+':commit',{...init,method:'POST',body:JSON.stringify({writes:[write]})}];
}
for(const src of [R.exclusao,R.modelo,R.ponte])new Function('window','globalThis',src)(win,win);
const M=win.APTeacherSyncModel,D=win.APStudentDeletion;
const COMUM=R.comum?new Function('e',R.comum+'\nreturn apRestComum;')(M):null;
assert.ok(M?.merge&&D?.filterIncoming&&win.__AP_SERVIDOR_FIREBASE,'código da referência não carregou');

// ---------- dados fictícios ----------
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid){const t=Math.floor(Date.now()/1000);return b64({alg:'none',typ:'JWT'})+'.'+b64({iss:'https://securetoken.google.com/'+PROJECT,aud:PROJECT,auth_time:t,user_id:uid,sub:uid,iat:t,exp:t+3600,email:uid+'@example.invalid',email_verified:true,firebase:{identities:{},sign_in_provider:'custom'}})+'.';}
const VAZIA={students:[],lessons:[],payments:[],financeExpenses:[],financeReceiptLedger:[],workoutPlans:[],workoutExecutions:[],history:[],waitlist:[]};
const aluno=(id,extra={})=>({id,name:'Aluno Fictício '+id,phone:'(69) 90000-0000',monthlyFee:150,...extra});
function agenda({pagamentos=[],treinos=[],alunos=['bk-ana','bk-bruno']}={}){
  return {...VAZIA,students:alunos.map(id=>aluno(id,id==='bk-ana'?{firebaseUid:'bk-uid-ana'}:{})),lessons:alunos.map(id=>({id:'aula-'+id,studentId:id,weekday:1,time:'07:00'})),
    payments:[{id:'pg-1',studentId:'bk-ana',amount:150,paidAt:'2026-12-01'},...pagamentos],workoutPlans:alunos.map(id=>({id:'ficha-'+id,studentId:id,name:'Treino A'})),
    workoutExecutions:[{id:'ex-1',studentId:'bk-ana'},...treinos]};}
const avaliacoes=(extra=[])=>({clients:[{id:'cli-ana',agendaStudentId:'bk-ana',evaluations:[{date:'2026-12-01',weight:70}, ...extra]}]});
const NOVO_PG={id:'pg-depois-do-backup',studentId:'bk-ana',amount:150,paidAt:'2026-12-16'},NOVO_TREINO={id:'ex-depois-do-backup',studentId:'bk-ana'},NOVA_AV={date:'2026-12-16',weight:69};

// ---------- aparelho do professor (o fluxo de sincronizar do ap-teacher-sync-core) ----------
let seq=0;const clone=o=>JSON.parse(JSON.stringify(o));
const chamar=async(metodo,corpo)=>{const r=await win.fetch(ORIGEM+'/api/teacher-agenda'+(metodo==='GET'?'?format=2':''),{method:metodo,headers:{Authorization:'Bearer '+token(TEACHER),'Content-Type':'application/json'},...(corpo?{body:JSON.stringify(corpo)}:{})});return {status:r.status,body:await r.json()};};
function aparelho(local){return {local,base:null};} // base = IndexedDB agenda-teacher-sync-{T} / sync / base (fora do backup completo)
async function sincronizar(ap,{semConsultar=null,mutationId,escolha=''}={}){
  const l=semConsultar||(await chamar('GET')).body,d=M.snapshot(ap.local.agenda,ap.local.assessments);let u;
  if(l.available){
    const t=ap.base||M.meaningful(d)?M.merge(ap.base?.snapshot||M.snapshot(VAZIA,{clients:[]}),d,l.snapshot,escolha):{data:l.snapshot,conflicts:[]};
    // Com conflito o app para e pergunta; a escolha ("local" ou "remote") refaz a reunião só para os campos em conflito.
    if(t.conflicts.length&&!escolha)return {conflitos:t.conflicts};
    u=t.data;
    if(M.same(u,l.snapshot)){ap.base={revision:l.revision,snapshot:clone(l.snapshot)};ap.local=clone({agenda:u.agenda,assessments:u.assessments});return {status:200,recebeu:true};}
  }else u=d;
  const r=await chamar('POST',{version:2,baseRevision:l.available?l.revision:null,mutationId:mutationId||('bk-mutacao-'+(++seq)+'-'+Date.now()),snapshot:u});
  if(r.status===201||r.body.alreadySaved){ap.base={revision:r.body.revision,snapshot:clone(u)};ap.local=clone({agenda:u.agenda,assessments:u.assessments});}
  return r;
}
// Backup completo = agenda + avaliações do aparelho (o que o APFullBackupCore leva; ver equipe/testes/backup-dados). Restaurar
// troca a agenda e as avaliações; a base da sincronização (outro banco) fica como estava.
const backup=ap=>JSON.parse(JSON.stringify(ap.local));
const restaurar=(ap,b)=>{ap.local=JSON.parse(JSON.stringify(b));ap.pendente=true;};
// Botão Sincronizar com a restauração pendente (confirmado): no 1.12.383 prepara a base ANTES de consultar a conta.
async function sincronizarRestaurado(ap,op){
  if(ap.pendente&&COMUM&&ap.base)ap.base={revision:ap.base.revision,snapshot:COMUM(ap.base.snapshot,M.snapshot(ap.local.agenda,ap.local.assessments))};
  ap.pendente=false;let r=await sincronizar(ap,op);
  if(r.conflitos)r={...(await sincronizar(ap,{...op,escolha:'remote'})),conflitosAntes:r.conflitos}; // o professor mantém a conta nos campos em conflito
  return r;
}
const conta=async()=>(await chamar('GET')).body;
const temPg=(s,id)=>s.agenda.payments.some(p=>p.id===id),temTreino=(s,id)=>s.agenda.workoutExecutions.some(e=>e.id===id),temAv=(s,date)=>s.assessments.clients.some(c=>c.evaluations?.some(e=>e.date===date));

// ---------- emulador ----------
let env;
async function limparConta(){await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();
  for(const r of (await getDocs(collection(db,'professor',TEACHER,'revisoes'))).docs){for(const p of (await getDocs(collection(db,'professor',TEACHER,'revisoes',r.id,'partes'))).docs)await deleteDoc(p.ref);await deleteDoc(r.ref);}
  await deleteDoc(doc(db,'professor',TEACHER,'agenda','atual'));});}
// Começa cada cenário com a conta tendo a agenda inicial (o aparelho 1 já sincronizado).
async function inicio(){await limparConta();const a1=aparelho({agenda:agenda(),assessments:avaliacoes()});const r=await sincronizar(a1);assert.equal(r.status,201,JSON.stringify(r.body));return a1;}

before(async()=>{
  env=await initializeTestEnvironment({projectId:PROJECT,firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../../firestore.rules'),'utf8'),host:'127.0.0.1',port:8089}});
  await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();
    await setDoc(doc(db,'usuarios',TEACHER),{perfil:'professor',ativo:true});
    // Área do aluno (caso 9) e sons da conta: não podem mudar com backup, restauração ou sincronização.
    await setDoc(doc(db,'usuarios','bk-uid-ana'),{nome:'Aluno fictício',email:'bk-uid-ana@example.invalid',perfil:'aluno',ativo:true,professorId:TEACHER,criadoEm:serverTimestamp()});
    await setDoc(doc(db,'usuarios','bk-uid-ana','treinos','atual'),{version:2,professorId:TEACHER,studentId:'bk-ana',studentUid:'bk-uid-ana',payload:'{}',updatedAt:'x'});
    await setDoc(doc(db,'usuarios','bk-uid-ana','sessoes','c'.repeat(64)),{uid:'bk-uid-ana',professorId:TEACHER,recordKey:'k',receivedAt:'x',json:'{}'});
    await setDoc(doc(db,'usuarios','bk-uid-ana','feedback','f1'),{uid:'bk-uid-ana',professorId:TEACHER,sessao:'{}',criadoEm:'x',respondido:false,resposta:''});
    await setDoc(doc(db,'usuarios','bk-uid-ana','foto','atual'),{uid:'bk-uid-ana',professorId:TEACHER,photo:'',revision:'r'.repeat(16),updatedAt:'x'});
    await setDoc(doc(db,'professor',TEACHER,'audios','rest'),{custom:true,name:'Apito fictício.ogg',revision:'bk-audio-0000000001',partes:1});
  });
});
after(async()=>{
  try{await limparConta();}finally{await env?.cleanup();}
  assert.deepEqual(externos,[],'pedido fora do ambiente isolado');
});

test('referência carregada (ponte, motor de exclusão e modelo de sincronização) e rede isolada',()=>{
  console.log('# código testado: '+R.versao+(COMUM?' (com a preparação da base do 1.12.383)':' (sem a correção do 1.12.383)'));
  assert.match(R.versao,/^1\.12\.\d+$/);assert.deepEqual(externos,[]);
});

test('caso 6 / E1: backup antigo restaurado em aparelho NOVO: a reunião preserva pagamento, treino e avaliação mais novos da conta',async()=>{
  const a1=await inicio();const b=backup(a1);
  a1.local.agenda.payments.push(NOVO_PG);a1.local.agenda.workoutExecutions.push(NOVO_TREINO);a1.local.assessments.clients[0].evaluations.push(NOVA_AV);
  assert.equal((await sincronizar(a1)).status,201);
  const a2=aparelho(null);restaurar(a2,b);const antes=await conta();
  // A avaliação da mesma pessoa mudou dos dois lados: o app não grava nada e pede a escolha ("Nada foi apagado").
  const r=await sincronizar(a2);assert.ok(r.conflitos?.length>0,'esperado: conflito na avaliação');
  assert.equal((await conta()).revision,antes.revision,'com conflito nada pode ser enviado');
  // O professor escolhe "Manter as alterações da conta nos campos em conflito".
  const r2=await sincronizar(a2,{escolha:'remote'});assert.ok([200,201].includes(r2.status),JSON.stringify(r2));
  const c=(await conta()).snapshot;
  assert.ok(temPg(c,NOVO_PG.id)&&temTreino(c,NOVO_TREINO.id)&&temAv(c,NOVA_AV.date),'a conta perdeu dados mais novos que o backup');
  assert.ok(temPg(a2.local,NOVO_PG.id)&&temAv(a2.local,NOVA_AV.date),'o aparelho novo não recebeu os dados mais novos');
});

test('caso 6: aparelho com backup restaurado que envia sem consultar a conta (revisão antiga): 409 e a conta fica intacta',async()=>{
  const a1=await inicio();const velha=await conta();const b=backup(a1);
  a1.local.agenda.payments.push(NOVO_PG);assert.equal((await sincronizar(a1)).status,201);
  const antes=await conta();
  const a2=aparelho(null);restaurar(a2,b);
  a2.local.agenda.lessons.push({id:'aula-nova-no-aparelho-restaurado',studentId:'bk-ana',weekday:3,time:'08:00'});
  const r=await sincronizar(a2,{semConsultar:velha});
  assert.equal(r.status,409);assert.match(r.body.error,/Outro aparelho/);
  const depois=await conta();assert.equal(depois.revision,antes.revision);assert.ok(temPg(depois.snapshot,NOVO_PG.id));
});

// DEFEITO encontrado por este teste (17/12/2026): a base da reunião (IndexedDB agenda-teacher-sync-{T}) não entra no backup e
// não era tratada ao restaurar. No MESMO aparelho, depois de restaurar um backup antigo e tocar em Sincronizar, a reunião via
// "base com o pagamento novo, aparelho sem ele, conta com ele" como exclusão feita no aparelho: sem conflito, enviava e a conta
// perdia o pagamento, o treino e a avaliação feitos depois do backup. Correção: 1.12.383 (PR #323). Enquanto o código testado
// não tiver a correção, o caso fica marcado como DEFEITO PENDENTE (todo), nunca como aprovado.
const PENDENTE=COMUM?false:'DEFEITO PENDENTE (NÃO APROVADO; correção no 1.12.383, PR #323, ainda não mesclada): a sincronização depois de restaurar apaga da conta o que foi feito depois do backup (ver ESTADO 17/12/2026)';
test('caso 6 / E1: backup antigo restaurado no MESMO aparelho e sincronizado: a conta preserva os dados mais novos',{todo:PENDENTE},async()=>{
  const a1=await inicio();const b=backup(a1);
  a1.local.agenda.payments.push(NOVO_PG);a1.local.agenda.workoutExecutions.push(NOVO_TREINO);a1.local.assessments.clients[0].evaluations.push(NOVA_AV);
  assert.equal((await sincronizar(a1)).status,201);
  restaurar(a1,b); // a base continua a da última sincronização
  const r=await sincronizarRestaurado(a1);assert.ok([200,201].includes(r.status),JSON.stringify(r));
  const c=(await conta()).snapshot;
  assert.ok(temPg(c,NOVO_PG.id),'a conta perdeu o pagamento feito depois do backup');
  assert.ok(temTreino(c,NOVO_TREINO.id),'a conta perdeu o treino feito depois do backup');
  assert.ok(temAv(c,NOVA_AV.date),'a conta perdeu a avaliação feita depois do backup');
  assert.ok(temPg(a1.local,NOVO_PG.id)&&temTreino(a1.local,NOVO_TREINO.id),'o aparelho não recebeu a agenda reunida');
});

// Registros apagados de propósito (pedido do Tiago, 17/12): o que estava na conta e no backup e foi apagado na conta DEPOIS da
// última sincronização deste aparelho (por outro aparelho) não volta; um valor editado depois do backup não volta em silêncio.
test('caso 6: restaurado no mesmo aparelho: o apagado na conta depois da última sincronização continua apagado e o valor editado não volta',{todo:PENDENTE},async()=>{
  const a1=await inicio();a1.local.agenda.payments.push({id:'pg-apagar',studentId:'bk-ana',amount:90,paidAt:'2026-12-02'});
  assert.equal((await sincronizar(a1)).status,201);const b=backup(a1);
  a1.local.agenda.payments=a1.local.agenda.payments.map(p=>p.id==='pg-1'?{...p,amount:180}:p);assert.equal((await sincronizar(a1)).status,201);
  // outro aparelho apaga pg-apagar depois da última sincronização deste
  const a3=aparelho({agenda:VAZIA,assessments:{clients:[]}});assert.equal((await sincronizar(a3)).recebeu,true);
  a3.local.agenda.payments=a3.local.agenda.payments.filter(p=>p.id!=='pg-apagar');assert.equal((await sincronizar(a3)).status,201);
  restaurar(a1,b);const r=await sincronizarRestaurado(a1);assert.ok([200,201].includes(r.status),JSON.stringify(r));
  const c=(await conta()).snapshot;
  assert.ok(!temPg(c,'pg-apagar'),'o pagamento apagado na conta voltou com o backup');
  assert.equal(c.agenda.payments.find(p=>p.id==='pg-1').amount,180,'o valor editado depois do backup voltou ao antigo');
  assert.ok(r.conflitosAntes?.some(x=>x.path.at(-1)==='amount'),'a diferença de valor precisa aparecer como escolha');
});

test('caso 7: aparelho novo SEM backup recupera tudo só pela cópia da conta',async()=>{
  const a1=await inicio();a1.local.agenda.payments.push(NOVO_PG);assert.equal((await sincronizar(a1)).status,201);
  const a2=aparelho({agenda:VAZIA,assessments:{clients:[]}});const r=await sincronizar(a2);assert.equal(r.recebeu,true);
  assert.ok(M.same(M.snapshot(a2.local.agenda,a2.local.assessments),M.snapshot(a1.local.agenda,a1.local.assessments)),'o aparelho novo não ficou igual à conta');
});

test('caso 8: aluno excluído não volta pela conta: backup antigo com ele é filtrado no envio e na leitura',async()=>{
  const a1=await inicio();const b=backup(a1);
  // Exclusão definitiva de um aluno sem login (registro remoto imutável), como faz o app.
  const db=D.restAdapter({base:EMU,token:token(TEACHER),fetch});
  assert.equal(await D.recordExcluded({db,teacherUid:TEACHER,studentId:'bk-bruno'}),true);
  const semBruno=D.filterIncoming({state:a1.local.agenda,assessments:a1.local.assessments,tombstones:[{studentId:'bk-bruno'}]});
  a1.local={agenda:semBruno.state,assessments:semBruno.assessments};assert.ok([200,201].includes((await sincronizar(a1)).status));
  // Aparelho novo, sem marca local, restaura o backup antigo (com o aluno) e sincroniza.
  const a2=aparelho(null);restaurar(a2,b);assert.ok(a2.local.agenda.students.some(s=>s.id==='bk-bruno'));
  const r=await sincronizar(a2);assert.ok(!r.conflitos);
  const c=(await conta()).snapshot;
  assert.equal(c.agenda.students.some(s=>s.id==='bk-bruno'),false,'o aluno excluído voltou para a conta');
  assert.equal(c.agenda.workoutPlans.some(w=>w.studentId==='bk-bruno'),false,'a ficha do aluno excluído voltou');
  // Mesmo que um envio direto (sem a reunião) leve o aluno, a ponte o retira antes de gravar.
  const atual=await conta();
  const direto=await chamar('POST',{version:2,baseRevision:atual.revision,mutationId:'bk-mutacao-direta-'+Date.now(),snapshot:M.snapshot(b.agenda,b.assessments)});
  assert.equal(direto.status,201);assert.equal((await conta()).snapshot.agenda.students.some(s=>s.id==='bk-bruno'),false);
});

test('caso 9: restaurar e sincronizar não mexe na área do aluno nem nos sons da conta',async()=>{
  const ler=async()=>{let o={};await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();
    for(const p of [['usuarios','bk-uid-ana','treinos','atual'],['usuarios','bk-uid-ana','sessoes','c'.repeat(64)],['usuarios','bk-uid-ana','feedback','f1'],['usuarios','bk-uid-ana','foto','atual'],['professor',TEACHER,'audios','rest']]){
      const s=await getDoc(doc(db,...p));o[p.join('/')]=s.exists()?JSON.stringify(s.data()):null;}});return o;};
  const antes=await ler();
  const a1=await inicio();const b=backup(a1);a1.local.agenda.payments.push(NOVO_PG);await sincronizar(a1);
  const a2=aparelho(null);restaurar(a2,b);await sincronizar(a2);
  assert.deepEqual(await ler(),antes);
});

test('caso 12: internet cai no envio (antes e depois de gravar o ponteiro): a conta nunca fica corrompida e o reenvio não duplica',async()=>{
  const a1=await inicio();const antes=await conta();
  const ponteiro=(url,init)=>init?.method==='PATCH'&&url.includes('/agenda/atual?currentDocument');
  a1.local.agenda.payments.push(NOVO_PG);
  // 1) cai ANTES de o ponteiro chegar: a conta continua na revisão anterior, inteira e legível.
  derrubar=(url,init,quando)=>quando==='antes'&&ponteiro(url,init);
  const m='bk-mutacao-queda-'+Date.now();
  const r1=await sincronizar(a1,{mutationId:m}).catch(e=>({erro:e.message}));derrubar=null;
  assert.ok(r1.erro||r1.status>=500,'o envio deveria falhar: '+JSON.stringify(r1));
  const meio=await conta();assert.equal(meio.revision,antes.revision);assert.ok(M.same(meio.snapshot,antes.snapshot));
  // 2) cai DEPOIS de o ponteiro ser gravado (resposta perdida): o reenvio com o mesmo identificador é reconhecido.
  derrubar=(url,init,quando)=>quando==='depois'&&ponteiro(url,init);
  const r2=await sincronizar(a1,{mutationId:m}).catch(e=>({erro:e.message}));derrubar=null;
  const gravada=await conta();assert.ok(temPg(gravada.snapshot,NOVO_PG.id),'a gravação com resposta perdida deveria valer: '+JSON.stringify(r2));
  const r3=await chamar('POST',{version:2,baseRevision:antes.revision,mutationId:m,snapshot:M.snapshot(a1.local.agenda,a1.local.assessments)});
  assert.equal(r3.body.alreadySaved,true,JSON.stringify(r3.body));assert.equal((await conta()).revision,gravada.revision);
  let n;await env.withSecurityRulesDisabled(async c=>{n=(await getDocs(collection(c.firestore(),'professor',TEACHER,'revisoes'))).size;});
  assert.ok(n<=3,'revisões acumuladas: '+n);
});

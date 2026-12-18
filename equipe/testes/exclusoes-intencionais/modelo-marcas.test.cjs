'use strict';
// Marcas de exclusão (1.12.386): o que foi apagado de propósito não volta ao restaurar um backup antigo e reunir com a conta.
// DADOS FICTÍCIOS; conta simulada em memória (revisão com baseRevision, como a real); nenhuma rede.
// Roda o código do PACOTE (modelo de reunião + bloco ap-exclusoes-marcas) e, como controle negativo, o do 1.12.383 (sem marcas).
//   node --test equipe/testes/exclusoes-intencionais/modelo-marcas.test.cjs      (usa o pacote 1.12.386 da raiz)
//   MARCAS_PACOTE=<arquivo> MARCAS_CONTROLE=<arquivo> para outros pacotes.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const RAIZ=path.resolve(__dirname,'../../..');
const ach=pre=>fs.readdirSync(RAIZ).find(f=>f.startsWith(pre)&&f.endsWith('.agenda.json'));
// Pacote: MARCAS_PACOTE, senão o 1.12.386, senão o consolidado 1.12.388. Controle (sem marcas): MARCAS_CONTROLE, senão o 1.12.383,
// senão a referência do manifesto.
const PACOTE=path.resolve(RAIZ,process.env.MARCAS_PACOTE||ach('AgendaPersonal-1.12.386-')||ach('AgendaPersonal-1.12.388-'));
const CONTROLE=process.env.MARCAS_CONTROLE?path.resolve(RAIZ,process.env.MARCAS_CONTROLE):ach('AgendaPersonal-1.12.383-')?path.join(RAIZ,ach('AgendaPersonal-1.12.383-')):null;
function bloco(html,id){const a=html.indexOf('<script id="'+id+'">');assert.ok(a>=0,'bloco ausente: '+id);const i=a+id.length+14;return html.slice(i,html.indexOf('</script>',i));}
function lerPacote(arq){if(arq)return JSON.parse(fs.readFileSync(arq,'utf8'));const L=require(path.join(RAIZ,'equipe/canonico/lib.cjs'));return L.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(RAIZ,'equipe/canonico/manifesto.json'),'utf8')));}
function carregar(arq){const p=lerPacote(arq),h=p.files['professor.html'],sync=bloco(h,'ap-teacher-sync-core'),w={};
  new Function('window','globalThis',sync.slice(0,sync.indexOf('}(globalThis);')+14))(w,w);
  const a=sync.indexOf('const apRestFalta='),b=sync.indexOf('\nfunction apRestPreparar(');
  return {versao:p.version,M:w.APTeacherSyncModel,comum:a>=0&&b>a?new Function('e',sync.slice(a,b)+'\nreturn apRestComum;')(w.APTeacherSyncModel):null,bloco:h.includes('<script id="ap-exclusoes-marcas">')?bloco(h,'ap-exclusoes-marcas'):null};}
const N=carregar(PACOTE),V=carregar(CONTROLE);
assert.ok(N.bloco,'o pacote não tem ap-exclusoes-marcas');
const clone=o=>JSON.parse(JSON.stringify(o));

// ---- conta simulada ----
class Conta{constructor(){this.rev=0;this.snap=null;this.falhaDepois=false;}
  ler(){return this.snap?{available:true,revision:'r'+this.rev,snapshot:clone(this.snap)}:{available:false};}
  gravar(baseRevision,snap){if(this.snap&&baseRevision!=='r'+this.rev)return {status:409};this.rev++;this.snap=clone(snap);return {status:201,revision:'r'+this.rev};}}
function aparelho(M,agenda,assessments){return {M,local:{agenda:clone(agenda),assessments:clone(assessments)},base:null,pendente:false};}
// Mesma ordem do ap-teacher-sync-core: consulta, reúne base/aparelho/conta, envia com baseRevision. escolha 'remote' = professor mantém a conta no conflito.
function sincronizar(ap,conta,{derrubarDepoisDeReunir=false}={}){
  const M=ap.M,l=conta.ler(),d=M.snapshot(ap.local.agenda,ap.local.assessments);let t=null;
  if(l.available){t=M.merge(ap.base?.snapshot||M.snapshot({students:[]},{clients:[]}),d,l.snapshot,'');let conflitos=t.conflicts;if(conflitos.length)t=M.merge(ap.base?.snapshot||M.snapshot({students:[]},{clients:[]}),d,l.snapshot,'remote');t.conflitosAntes=conflitos;}
  const u=t?t.data:d;
  if(derrubarDepoisDeReunir)throw Error('sem internet (simulado)');
  if(l.available&&M.same(u,l.snapshot)){ap.base={revision:l.revision,snapshot:clone(l.snapshot)};ap.local=clone({agenda:u.agenda,assessments:u.assessments});return {status:200,conflitos:t?.conflitosAntes||[]};}
  const r=conta.gravar(l.available?l.revision:null,u);
  if(r.status===201){ap.base={revision:r.revision,snapshot:clone(u)};ap.local=clone({agenda:u.agenda,assessments:u.assessments});}
  return {...r,conflitos:t?.conflitosAntes||[]};}
function restaurar(ap,backup,conta,codigo){ap.local=clone(backup);ap.pendente=true;
  if(ap.base&&codigo.comum)ap.base={revision:ap.base.revision,snapshot:codigo.comum(ap.base.snapshot,ap.M.snapshot(ap.local.agenda,ap.local.assessments))};}

// ---- dados fictícios: 2 alunos, fichas, treinos feitos, pagamentos, avaliações ----
const base=()=>({agenda:{students:[{id:'al-1',name:'Aluno Fictício 1'},{id:'al-2',name:'Aluno Fictício 2'}],lessons:[{id:'au-1',studentId:'al-1'}],
  payments:[{id:'pg-1',studentId:'al-1',amount:'150,00',paidAt:'2026-11-01',dueDate:'2026-11-01'},{id:'pg-2',studentId:'al-2',amount:'200,00',paidAt:'2026-11-02',dueDate:'2026-11-02'},{id:'pg-3',studentId:'al-2',amount:'200,00',paidAt:'2026-12-02',dueDate:'2026-12-02'}],
  workoutPlans:[{id:'fi-1',studentId:'al-1',name:'A',days:[{id:'d1',name:'Treino 1'}]},{id:'fi-2',studentId:'al-2',name:'B',days:[]}],
  workoutExecutions:[{id:'ex-1',studentId:'al-1',planId:'fi-1'},{id:'ex-2',studentId:'al-2',planId:'fi-2'},{id:'ex-3',studentId:'al-2',planId:'fi-2'}],history:[]},
  assessments:{clients:[{id:'cl-1',agendaStudentId:'al-1',assessments:[{id:'av-1',date:'2026-10-01',weight:70},{id:'av-2',date:'2026-11-01',weight:69}]},{id:'cl-2',agendaStudentId:'al-2',assessments:[{id:'av-3',date:'2026-11-05',weight:60}]}]}});
const ids=(s,k)=>(k==='assessments'?s.assessments.clients.flatMap(c=>c.assessments.map(a=>a.id)):s.agenda[k].map(x=>x.id)).sort();
const marcar=(ag,kind,idsx)=>{const m=ag.deletedMarks||(ag.deletedMarks={});m[kind]={...(m[kind]||{}),...Object.fromEntries(idsx.map(i=>[i,'2026-12-10T10:00:00.000Z']))};};
// Apagar ficha fi-1 (com ex-1) e avaliação av-2, como os pontos de exclusão do app fazem. Pagamentos não têm exclusão isolada no app.
function apagar(ap){const a=ap.local.agenda;a.workoutPlans=a.workoutPlans.filter(p=>p.id!=='fi-1');a.workoutExecutions=a.workoutExecutions.filter(e=>e.id!=='ex-1');marcar(a,'workoutPlans',['fi-1']);marcar(a,'workoutExecutions',['ex-1']);
  ap.local.assessments.clients[0].assessments=ap.local.assessments.clients[0].assessments.filter(x=>x.id!=='av-2');marcar(a,'assessments',['av-2']);}
const comTudo=(M,codigo)=>{const c=new Conta(),a=aparelho(M,base().agenda,base().assessments);assert.equal(sincronizar(a,c).status,201);return {c,a,backup:clone(a.local),codigo};};

test('controle positivo: o apagado antes da última sincronização NÃO volta ao restaurar o backup antigo; o legítimo fica',()=>{
  const {c,a,backup}=comTudo(N.M,N);apagar(a);assert.equal(sincronizar(a,c).status,201);
  // depois do backup: um pagamento novo e uma avaliação nova (legítimos)
  a.local.agenda.payments.push({id:'pg-novo',studentId:'al-1',amount:'150,00',paidAt:'2026-12-16',dueDate:'2026-12-16'});a.local.assessments.clients[0].assessments.push({id:'av-novo',date:'2026-12-16',weight:68});assert.equal(sincronizar(a,c).status,201);
  restaurar(a,backup,c,N);const r=sincronizar(a,c);assert.ok([200,201].includes(r.status));
  const s=c.snap;
  assert.deepEqual(ids(s,'workoutPlans'),['fi-2']);assert.deepEqual(ids(s,'workoutExecutions'),['ex-2','ex-3']);assert.deepEqual(ids(s,'payments'),['pg-1','pg-2','pg-3','pg-novo'],'pagamentos nunca são tocados');assert.deepEqual(ids(s,'assessments'),['av-1','av-3','av-novo']);
  assert.deepEqual(ids(a.local.agenda&&{agenda:a.local.agenda,assessments:a.local.assessments},'payments'),['pg-1','pg-2','pg-3','pg-novo'],'o aparelho recebe a agenda reunida');
});
test('controle negativo: sem as marcas (1.12.383) o mesmo roteiro traz de volta ficha, treino feito e avaliação apagados',()=>{
  const {c,a,backup}=comTudo(V.M,V);apagar(a);delete a.local.agenda.deletedMarks;assert.equal(sincronizar(a,c).status,201);
  restaurar(a,backup,c,V);sincronizar(a,c);const s=c.snap;
  assert.ok(ids(s,'workoutPlans').includes('fi-1')&&ids(s,'workoutExecutions').includes('ex-1')&&ids(s,'assessments').includes('av-2'),'o controle precisa reprovar: o defeito existe sem as marcas');
});
test('aparelho novo sem base: a conta já tem as marcas e o backup antigo não ressuscita nada',()=>{
  const {c,a,backup}=comTudo(N.M,N);apagar(a);sincronizar(a,c);
  const novo=aparelho(N.M,backup.agenda,backup.assessments);novo.pendente=true;sincronizar(novo,c);
  assert.deepEqual(ids(c.snap,'workoutPlans'),['fi-2']);assert.deepEqual(ids(c.snap,'payments'),['pg-1','pg-2','pg-3']);assert.deepEqual(ids(c.snap,'assessments'),['av-1','av-3']);
});
test('exclusões simultâneas em dois aparelhos: sem conflito, sem duplicar e com a reunião estável (idempotente)',()=>{
  const {c,a,backup}=comTudo(N.M,N);const b=aparelho(N.M,backup.agenda,backup.assessments);b.base=clone(a.base);
  apagar(a);// A apaga ficha, pagamento e avaliação
  b.local.agenda.workoutPlans=b.local.agenda.workoutPlans.filter(p=>p.id!=='fi-1');marcar(b.local.agenda,'workoutPlans',['fi-1']);// B apaga a mesma ficha
  b.local.agenda.workoutPlans=b.local.agenda.workoutPlans.filter(p=>p.id!=='fi-2');marcar(b.local.agenda,'workoutPlans',['fi-2']);// e outra ficha, que só ele apagou
  assert.equal(sincronizar(a,c).status,201);const rb=sincronizar(b,c);assert.deepEqual(rb.conflitos,[],'apagar o mesmo item nos dois não é conflito');
  sincronizar(a,c);assert.deepEqual(ids(c.snap,'payments'),['pg-1','pg-2','pg-3']);assert.deepEqual(ids(c.snap,'workoutPlans'),[],'as duas exclusões valem');
  const antes=JSON.stringify(c.snap);sincronizar(a,c);sincronizar(b,c);assert.equal(JSON.stringify(c.snap),antes,'repetir não muda nada');
});
test('conflito apagar x editar: apagar de propósito vale; editar outro item não é afetado',()=>{
  const {c,a,backup}=comTudo(N.M,N);const b=aparelho(N.M,backup.agenda,backup.assessments);b.base=clone(a.base);
  apagar(a);sincronizar(a,c);
  b.local.agenda.workoutPlans.find(p=>p.id==='fi-1').name='A (editada no outro aparelho)';b.local.agenda.workoutPlans.find(p=>p.id==='fi-2').name='B (editada)';
  const rb=sincronizar(b,c);assert.deepEqual(ids(c.snap,'workoutPlans'),['fi-2']);assert.equal(c.snap.agenda.workoutPlans[0].name,'B (editada)');assert.equal(rb.conflitos.length,0);
});
test('interrupção: a internet cai depois de reunir e antes de enviar; o aparelho não muda e a nova tentativa termina sem ressuscitar nada',()=>{
  const {c,a,backup}=comTudo(N.M,N);apagar(a);sincronizar(a,c);restaurar(a,backup,c,N);
  const antes=JSON.stringify(a.local);assert.throws(()=>sincronizar(a,c,{derrubarDepoisDeReunir:true}),/sem internet/);assert.equal(JSON.stringify(a.local),antes,'nada gravado no aparelho');
  assert.ok(ids(c.snap,'workoutPlans').join()==='fi-2','conta intacta');
  sincronizar(a,c);assert.deepEqual(ids(c.snap,'workoutPlans'),['fi-2']);assert.deepEqual(ids(c.snap,'payments'),['pg-1','pg-2','pg-3']);
});
test('revisão antiga na conta (409): outro aparelho gravou no meio; a nova reunião mantém as marcas e os itens legítimos do outro aparelho',()=>{
  const {c,a,backup}=comTudo(N.M,N);const b=aparelho(N.M,backup.agenda,backup.assessments);b.base=clone(a.base);
  apagar(a);b.local.agenda.payments.push({id:'pg-b',studentId:'al-1',amount:'150,00',paidAt:'2026-12-17',dueDate:'2026-12-17'});
  const l=c.ler();assert.equal(sincronizar(b,c).status,201);// b grava primeiro
  const tentativa=c.gravar(l.revision,N.M.snapshot(a.local.agenda,a.local.assessments));assert.equal(tentativa.status,409);
  assert.equal(sincronizar(a,c).status,201);assert.ok(ids(c.snap,'payments').includes('pg-b'));assert.ok(!ids(c.snap,'workoutPlans').includes('fi-1'));
});
test('compatibilidade: aparelho com a versão anterior (sem marcas), em uso normal, mantém as marcas e não quebra; a versão nova continua filtrando',()=>{
  const {c,a}=comTudo(N.M,N);apagar(a);sincronizar(a,c);
  // aparelho antigo que sincroniza normalmente: recebe a agenda reunida (com deletedMarks, campo desconhecido para ele) e continua usando
  const velho=aparelho(V.M,base().agenda,base().assessments);assert.ok([200,201].includes(sincronizar(velho,c).status));
  assert.ok(velho.local.agenda.deletedMarks?.workoutPlans?.['fi-1'],'a versão anterior guarda o campo sem entendê-lo');
  velho.local.agenda.payments.push({id:'pg-velho',studentId:'al-1',amount:'150,00',paidAt:'2026-12-18',dueDate:'2026-12-18'});
  assert.ok([200,201].includes(sincronizar(velho,c).status));assert.ok(c.snap.agenda.deletedMarks.workoutPlans['fi-1'],'as marcas sobrevivem à reunião da versão anterior');assert.ok(ids(c.snap,'payments').includes('pg-velho'));
  const n=aparelho(N.M,base().agenda,base().assessments);sincronizar(n,c);assert.ok(!ids(c.snap,'workoutPlans').includes('fi-1'),'a versão nova não deixa o apagado voltar');
  const semMarcas=new Conta(),b=aparelho(N.M,base().agenda,base().assessments);assert.equal(sincronizar(b,semMarcas).status,201);assert.equal(semMarcas.snap.agenda.deletedMarks,undefined,'sem exclusões não aparece campo novo');
});
test('LIMITE DOCUMENTADO: aparelho com a versão anterior que restaura um backup apaga as marcas da conta; um aparelho novo as devolve a partir do espelho local',()=>{
  const {c,a,backup}=comTudo(N.M,N);apagar(a);sincronizar(a,c);
  const velho=aparelho(V.M,backup.agenda,backup.assessments);velho.base=clone(a.base);// restaurou o backup antigo na versão anterior (sem marcas no aparelho, base com marcas)
  sincronizar(velho,c);
  assert.equal(c.snap.agenda.deletedMarks?.workoutPlans?.['fi-1'],undefined,'a versão anterior remove as marcas da conta (não conhece o campo): é o limite de misturar versões');
  // o aparelho novo mantém as marcas no espelho local; ao abrir, a agenda volta a tê-las e a próxima sincronização as devolve à conta
  a.local.agenda.deletedMarks=clone(a.base.snapshot.agenda.deletedMarks);sincronizar(a,c);assert.ok(c.snap.agenda.deletedMarks.workoutPlans['fi-1'],'marcas devolvidas à conta');
  assert.ok(!ids(c.snap,'workoutPlans').includes('fi-1'));
});
test('legítimos intactos: valores e mensalidades não mudam; marcas inválidas são ignoradas; chave proibida é recusada como já era',()=>{
  const {c,a,backup}=comTudo(N.M,N);a.local.agenda.deletedMarks={payments:{'pg-1':'2026-12-10T00:00:00Z'},workoutPlans:{'fi-1 ':'x','':'y','fi-2':123,'fi-ok':'2026-12-10T00:00:00Z','a/b':'2026-12-10'},workoutExecutions:'texto',assessments:null};
  sincronizar(a,c);assert.deepEqual(ids(c.snap,'payments'),['pg-1','pg-2','pg-3'],'marca de pagamento (forjada ou futura) é ignorada: pagamentos nunca são tocados');assert.deepEqual(ids(c.snap,'workoutPlans'),['fi-1','fi-2'],'nenhuma marca inválida apaga algo');assert.deepEqual(Object.keys(c.snap.agenda.deletedMarks.workoutPlans),['fi-ok']);
  for(const p of backup.agenda.payments)assert.deepEqual(c.snap.agenda.payments.find(x=>x.id===p.id),p,'pagamento '+p.id+' idêntico');
  assert.deepEqual(c.snap.agenda.students,backup.agenda.students);
  const mau=JSON.parse('{"workoutPlans":{"constructor":"2026-12-10"}}');a.local.agenda.deletedMarks=mau;assert.throws(()=>sincronizar(a,c),/incompatível/,'a proteção que já existia contra chaves proibidas continua valendo');
});

// ---- bloco ap-exclusoes-marcas (estado do aparelho + espelho que sobrevive à restauração) ----
function paginaFalsa(estado,armazenamento,inicial={}){const w={...inicial},ouvintes=[];const ls=armazenamento;
  const sandbox={window:w,globalThis:w,state:estado,DB_KEY:'agendaPersonalTL_v1',localStorage:{getItem:k=>ls.has(k)?ls.get(k):null,setItem:(k,v)=>ls.set(k,String(v)),removeItem:k=>ls.delete(k)},addEventListener:(t,f)=>ouvintes.push([t,f]),renderAll(){}};
  new Function(...Object.keys(sandbox),N.bloco)(...Object.values(sandbox));return {w,ouvintes};}
test('bloco: o espelho local (fora do backup) devolve a exclusão feita depois do backup e ainda não sincronizada',()=>{
  const ls=new Map(),est=clone(base().agenda),p=paginaFalsa(est,ls);
  const u=p.w.APExclusoes.marcar({workoutPlans:['fi-1'],workoutExecutions:['ex-1'],payments:['pg-2']});assert.equal(est.workoutPlans.length,2,'marcar não apaga nada sozinho');
  p.w.APExclusoes.confirmar(u);
  // restauração: a agenda volta a ser a do backup (sem marcas), o espelho fica; a página recarrega e aplica
  const restaurado=clone(base().agenda);const p2=paginaFalsa(restaurado,ls);
  assert.deepEqual(restaurado.workoutPlans.map(x=>x.id),['fi-2']);assert.deepEqual(restaurado.workoutExecutions.map(x=>x.id),['ex-2','ex-3']);assert.deepEqual(restaurado.payments.map(x=>x.id),['pg-1','pg-2','pg-3'],'pagamentos intactos (a marca de pagamento é ignorada)');
  assert.equal(restaurado.deletedMarks.payments,undefined);assert.ok(restaurado.deletedMarks.workoutExecutions['ex-1'],'a marca volta para a agenda e vai à conta no próximo sincronizar');assert.ok(JSON.parse(ls.get('agendaPersonalTL_v1')).deletedMarks.workoutPlans['fi-1'],'gravado no armazenamento');
});
test('bloco: se a gravação da exclusão falhar, nenhuma marca é confirmada e nada some',()=>{
  const ls=new Map(),est=clone(base().agenda),p=paginaFalsa(est,ls);p.w.APExclusoes.marcar({workoutPlans:['fi-1']});// marcou, mas o salvamento do app falhou: não chama confirmar
  const de=clone(base().agenda);paginaFalsa(de,ls);assert.equal(de.workoutPlans.length,2,'sem confirmar, a ficha continua');
});
test('bloco: restauração em andamento não é alterada; aplicar duas vezes não muda mais nada (idempotente)',()=>{
  const ls=new Map([['agenda_marcas_exclusao_v1_R2EmnDVcvMWt7TjPxOP6DjW1VOn1',JSON.stringify({workoutPlans:{'fi-1':'2026-12-10T00:00:00.000Z'}})]]);
  let est=clone(base().agenda),p=paginaFalsa(est,ls,{APBackupRestoring:true});assert.equal(est.workoutPlans.length,2,'durante a restauração nada é mexido');assert.equal(p.w.APExclusoes.aplicar(),false);
  est=clone(base().agenda);p=paginaFalsa(est,ls);assert.equal(est.workoutPlans.length,1);const uma=JSON.stringify(est);assert.equal(p.w.APExclusoes.aplicar(),false);assert.equal(JSON.stringify(est),uma);
});

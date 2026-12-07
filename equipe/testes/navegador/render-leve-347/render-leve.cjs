'use strict';
// 1.12.347: o bloco ap-render-leve não pode deixar nenhuma tela desatualizada. Roda o mesmo roteiro (alunos, aulas, pagamentos fictícios)
// na página do pacote SEM o bloco (referência) e COM ele, e exige o mesmo conteúdo em todas as telas e no selo de mensalidades.
// Uso: CHROME=/usr/bin/google-chrome node equipe/testes/navegador/render-leve-345/render-leve.cjs
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/tmp/pwc/node_modules/playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const pkg=require('../../../../AgendaPersonal-1.12.347-Painel-Leve-Para-Revisar.agenda.json');
const html=pkg.files['professor.html'],ABRE='<script id="ap-render-leve">',a=html.indexOf(ABRE),b=html.indexOf('</script>',a);
assert.ok(a>0&&b>a,'bloco ap-render-leve presente');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leve-'));
const comBloco=path.join(dir,'com.html'),semBloco=path.join(dir,'sem.html');
fs.writeFileSync(comBloco,html);fs.writeFileSync(semBloco,html.slice(0,a)+html.slice(b+'</script>'.length));
const TELAS=['today','week','availability','workouts','finance','students','dashboard','more','history','makeup'];
async function roteiro(file,chrome){
 const br=await chromium.launch({executablePath:chrome,args:['--no-sandbox']});
 try{
  const page=await br.newPage({viewport:{width:390,height:844}}),errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.clock.install({time:new Date('2026-12-07T12:00:00Z')});
  await page.goto('file://'+file);await page.waitForTimeout(2500);
  const r=await page.evaluate(async(TELAS)=>{
   const out={leve:!!window.__AP_RENDER_LEVE,telas:{}},iso=d=>d.toISOString().slice(0,10),hoje=new Date();
   const cenario=n=>{for(let i=0;i<n;i++){const sid='s'+i;
    state.students.push({id:sid,name:'Aluno '+i,studentType:'regular',phone:'65990000'+i,location:'Academia',notes:'',financeEnabled:true,startDate:iso(new Date(hoje-86400000*90)),dueDate:iso(new Date(hoje.getTime()+86400000*((i%9)-4))),monthlyValue:'150',paymentReminderDays:3});
    state.lessons.push({id:'l'+i,studentId:sid,date:iso(hoje),time:String(6+i%12).padStart(2,'0')+':00',duration:60,type:'personal',location:'Academia',lead:30,repeat:'weekly',repeatDays:[hoje.getDay()],notes:''});
    state.payments.push({id:'p'+i,studentId:sid,studentName:'Aluno '+i,paidAt:new Date(hoje-86400000*20).toISOString(),dueDate:iso(new Date(hoje-86400000*20)),amount:150})}};
   const selo=()=>document.getElementById('financeBadge')?.textContent+'|'+document.getElementById('financeAlert')?.className+'|'+document.getElementById('financeAlertTitle')?.textContent;
   const tela=t=>document.getElementById('screen-'+t)?.innerHTML.replace(/\s+/g,' ')||'';
   // 1) alterações feitas fora das telas (no painel): salvar e depois abrir cada tela
   showScreen('dashboard');cenario(25);save();out.seloPainel=selo();
   for(const t of TELAS){showScreen(t);out.telas[t+'@1']=tela(t)}
   // 1b) perfil do professor alterado e aviso dispensado com OUTRA tela aberta: cabeçalho e ponto têm que acompanhar na hora
   const cab=()=>['brandSubtitle','dashboardTitle','headerNotificationDot'].map(i=>{const e=document.getElementById(i);return i+':'+(e?e.textContent+'|'+e.hidden:'-')}).join(';');
   showScreen('week');state.trainerProfile={...(state.trainerProfile||{}),name:'Treinador Teste',subtitle:'Personal',cref:'123456-G/MT'};state.panelPreferences={...(state.panelPreferences||{}),tipDismissed:true};save();out.cabecalho=cab();
   showScreen('finance');state.panelPreferences={...(state.panelPreferences||{}),tipDismissed:false};save();out.cabecalho2=cab();
   // 2) alteração feita com a tela aberta (Financeiro): tem que refletir na hora, sem sair e voltar
   showScreen('finance');state.students.push({id:'novo',name:'Aluno Novo Atrasado',studentType:'regular',phone:'1',location:'',notes:'',financeEnabled:true,startDate:iso(new Date(hoje-86400000*90)),dueDate:iso(new Date(hoje-86400000*3)),monthlyValue:'200',paymentReminderDays:3,paymentOverdue:true});save();
   out.financeAberta=tela('finance');out.seloFinance=selo();
   // 3) outra alteração com a tela Hoje aberta
   showScreen('today');state.lessons.push({id:'lx',studentId:'novo',date:iso(hoje),time:'21:00',duration:60,type:'personal',location:'X',lead:30,repeat:'none',repeatDays:[],notes:''});save();out.hojeAberta=tela('today');
   // 3b) aula cancelada (reposição pendente) marcada com a tela Hoje aberta: ao abrir Reposições e Painel tem que aparecer
   state.occurrenceStatus[occurrenceKey('l3',iso(hoje))]='cancelada';save();
   // 4) a mesma alteração feita no painel e vista depois em todas as telas
   showScreen('dashboard');state.students.push({id:'n2',name:'Aluno Dois',studentType:'regular',phone:'2',location:'',notes:'',financeEnabled:true,startDate:iso(new Date(hoje-86400000*90)),dueDate:iso(new Date(hoje.getTime()+86400000)),monthlyValue:'99',paymentReminderDays:3});save();out.seloFinal=selo();
   for(const t of TELAS){showScreen(t);out.telas[t+'@2']=tela(t)}
   return out},TELAS);
  assert.deepEqual(errs,[],'sem erro de página');return r;
 }finally{await br.close()}
}
(async()=>{
 const chrome=process.env.CHROME||'/usr/bin/google-chrome';
 const ref=await roteiro(semBloco,chrome),leve=await roteiro(comBloco,chrome);
 assert.equal(ref.leve,false);assert.equal(leve.leve,true,'o bloco instalou');
 assert.equal(leve.seloPainel,ref.seloPainel,'selo de mensalidades igual depois de salvar no painel');
 assert.equal(leve.seloFinance,ref.seloFinance,'selo igual com o Financeiro aberto');
 assert.equal(leve.seloFinal,ref.seloFinal,'selo final igual');
 assert.equal(leve.cabecalho,ref.cabecalho,'cabeçalho do professor igual após salvar em outra tela');assert.equal(leve.cabecalho2,ref.cabecalho2,'ponto de notificação igual');
 assert.equal(leve.financeAberta,ref.financeAberta,'Financeiro aberto atualiza na hora');
 assert.equal(leve.hojeAberta,ref.hojeAberta,'Hoje aberta atualiza na hora');
 assert.match(leve.financeAberta,/Aluno Novo Atrasado/);
 for(const k of Object.keys(ref.telas))assert.equal(leve.telas[k],ref.telas[k],'tela igual à da referência: '+k);
 console.log('Aprovado: '+Object.keys(ref.telas).length+' telas idênticas à referência, selo de mensalidades igual, telas abertas atualizam na hora.');
 fs.rmSync(dir,{recursive:true,force:true});
})().catch(e=>{console.error(e);process.exit(1)});

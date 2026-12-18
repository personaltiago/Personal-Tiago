'use strict';
// Uso: node equivalencia-alunos.cjs <original.html> <candidato.html>
// Compara a referência original (1.12.388) com o candidato (renderStudents só enquanto a tela de alunos está aberta).
// Mesmo roteiro nos dois; exige HTML igual das telas de alunos, abas e contadores, depois de mudanças feitas fora delas.
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright');
const [,,ORIG,CAND]=process.argv;
const ROTAS=['students','students-presencial','students-online','students-archived','students-payment-pending','students-unassigned','students-tools','dashboard','today','more'];
async function roteiro(file){
 const br=await chromium.launch({args:['--no-sandbox']});
 try{
  const page=await br.newPage({viewport:{width:390,height:844}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.clock.install({time:new Date('2026-12-07T12:00:00Z')});
  await page.goto('file://'+file);await page.waitForTimeout(2000);
  const r=await page.evaluate(async(ROTAS)=>{
   const hoje=new Date(),iso=d=>d.toISOString().slice(0,10),out={};
   const snap=()=>{const e=document.getElementById('screen-students');return [e?.innerHTML.replace(/\s+/g,' '),document.getElementById('studentsCount')?.textContent,document.getElementById('studentsPresencialCount')?.textContent,document.getElementById('studentsOnlineCount')?.textContent,document.getElementById('studentsArchivedCount')?.textContent,document.getElementById('studentTypeNotice')?.textContent].join('|')};
   const add=(i,tipo,extra={})=>{const sid='e'+i;state.students.push({id:sid,name:'Aluno Eq '+i,studentType:tipo,phone:'6599'+i,location:'',notes:'',financeEnabled:true,startDate:iso(new Date(hoje-86400000*60)),dueDate:iso(new Date(hoje.getTime()+86400000*((i%7)-3))),monthlyValue:'120',paymentReminderDays:3,...extra});
    state.lessons.push({id:'le'+i,studentId:sid,date:iso(hoje),time:'0'+(7+i%9)+':00',duration:60,type:'personal',location:'',lead:30,repeat:'weekly',repeatDays:[hoje.getDay()],notes:''})};
   showScreen('dashboard');
   for(let i=0;i<40;i++)add(i,i%3===0?'online':'presencial');
   add(100,'',{});                  // tipo a definir
   add(101,'presencial',{archived:true,archiveReason:'payment-overdue'});
   save();
   for(const t of ROTAS){showScreen(t);await new Promise(r=>setTimeout(r,20));out[t+'@1']=snap()}
   // mudança com a tela de alunos FORA de vista: arquiva um aluno e muda o tipo de outro pelo painel
   showScreen('dashboard');const a=state.students.find(s=>s.id==='e5');a.archived=true;a.archiveReason='manual';const b=state.students.find(s=>s.id==='e6');b.studentType='online';save();
   for(const t of ROTAS){showScreen(t);await new Promise(r=>setTimeout(r,20));out[t+'@2']=snap()}
   // alterar com a tela de alunos aberta
   showScreen('students');state.students.push({id:'e200',name:'Novo Aberto',studentType:'presencial',phone:'1',location:'',notes:'',financeEnabled:true,startDate:iso(hoje),dueDate:iso(hoje),monthlyValue:'1',paymentReminderDays:3});save();out.abertaApos=snap();
   for(const t of ROTAS){showScreen(t);await new Promise(r=>setTimeout(r,20));out[t+'@3']=snap()}
   return {out,estado:JSON.stringify(state.students.map(s=>[s.id,s.archived===true,s.studentType]))};
  },ROTAS);
  assert_ok(errs.length===0,'erro de página: '+errs.join(';'));
  return r;
 } finally{await br.close()}
}
function assert_ok(c,m){if(!c){throw new Error(m)}}
(async()=>{
 const a=await roteiro(ORIG),b=await roteiro(CAND);
 let difs=[];
 for(const k of Object.keys(a.out)){if(a.out[k]!==b.out[k])difs.push(k)}
 if(a.estado!==b.estado)difs.push('estado');
 const n=Object.keys(a.out).length;
 if(difs.length){console.log('DIFERENÇAS ('+difs.length+'):',difs.join(', '));process.exit(1)}
 console.log('Aprovado: '+n+' instantâneos das telas de alunos e painel idênticos ao original; estado de dados idêntico.');
})().catch(e=>{console.error('REPROVADO:',e.message);process.exit(1)});

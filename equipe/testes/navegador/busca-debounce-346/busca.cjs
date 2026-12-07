'use strict';
// 1.12.346: a pesquisa não pode redesenhar a cada tecla, mas o resultado final tem que ser igual ao da referência (sem o bloco).
// Uso: CHROME=/usr/bin/google-chrome node equipe/testes/navegador/busca-debounce-346/busca.cjs
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/tmp/pwc/node_modules/playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const pkg=require('../../../../AgendaPersonal-1.12.346-Busca-Leve-Para-Revisar.agenda.json');
const html=pkg.files['professor.html'],ABRE='<script id="ap-busca-debounce">',a=html.indexOf(ABRE),b=html.indexOf('</script>',a);
assert.ok(a>0&&b>a);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'busca-')),com=path.join(dir,'com.html'),sem=path.join(dir,'sem.html');
fs.writeFileSync(com,html);fs.writeFileSync(sem,html.slice(0,a)+html.slice(b+'</script>'.length));
async function roda(file){
 const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  const page=await br.newPage({viewport:{width:390,height:844}}),errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.goto('file://'+file);await page.waitForTimeout(2500);
  await page.evaluate(()=>{const iso=d=>d.toISOString().slice(0,10),h=new Date();
   for(let i=0;i<120;i++)state.students.push({id:'s'+i,name:(i%2?'Maria ':'João ')+'Teste '+i,studentType:'regular',phone:'6599'+i,location:'',notes:'',financeEnabled:true,startDate:iso(new Date(h-86400000*90)),dueDate:iso(new Date(h.getTime()+86400000*(i%9-4))),monthlyValue:'150',paymentReminderDays:3});
   save();window.__calls={finance:0,workouts:0};const f=renderFinance,w=renderWorkouts;
   window.renderFinance=function(){__calls.finance++;return f.apply(this,arguments)};window.renderWorkouts=function(){__calls.workouts++;return w.apply(this,arguments)};});
  const out={leve:await page.evaluate(()=>!!window.__AP_BUSCA_DEBOUNCE)};
  await page.evaluate(()=>showScreen('finance'));await page.waitForTimeout(300);
  await page.evaluate(()=>{__calls.finance=0});
  await page.locator('#financeSearch').pressSequentially('maria teste 1',{delay:30});
  out.chamadasDurante=await page.evaluate(()=>__calls.finance);
  await page.waitForTimeout(600);
  out.chamadasTotal=await page.evaluate(()=>__calls.finance);
  out.lista=await page.evaluate(()=>document.getElementById('financeList').innerHTML.replace(/\s+/g,' '));
  out.contagem=await page.evaluate(()=>document.getElementById('financeListCount').textContent);
  await page.evaluate(()=>showScreen('workouts'));await page.waitForTimeout(300);
  await page.locator('#workoutSearch').pressSequentially('joão teste 2',{delay:30});await page.waitForTimeout(600);
  out.treinos=await page.evaluate(()=>document.getElementById('workoutStudentList').innerHTML.replace(/\s+/g,' '));
  // apagar o texto também tem que atualizar
  await page.evaluate(()=>showScreen('finance'));await page.locator('#financeSearch').fill('zzzz');await page.waitForTimeout(500);
  out.vazio=await page.evaluate(()=>document.getElementById('financeListCount').textContent);
  assert.deepEqual(errs,[]);return out;
 }finally{await br.close()}
}
(async()=>{
 const ref=await roda(sem),leve=await roda(com);
 assert.equal(ref.leve,false);assert.equal(leve.leve,true);
 assert.ok(ref.chamadasDurante>=10,'referência redesenha a cada tecla ('+ref.chamadasDurante+')');
 assert.ok(leve.chamadasDurante<=2,'com o bloco, quase nada durante a digitação ('+leve.chamadasDurante+')');
 assert.ok(leve.chamadasTotal<=3,'com o bloco, poucos redesenhos no total ('+leve.chamadasTotal+')');
 assert.equal(leve.lista,ref.lista,'lista do financeiro igual');assert.equal(leve.contagem,ref.contagem);
 assert.equal(leve.treinos,ref.treinos,'lista de treinos igual');assert.equal(leve.vazio,ref.vazio,'busca sem resultado igual');
 console.log('Aprovado: redesenhos durante a digitação '+ref.chamadasDurante+' -> '+leve.chamadasDurante+'; resultados idênticos à referência (financeiro, treinos, sem resultado).');
 fs.rmSync(dir,{recursive:true,force:true});
})().catch(e=>{console.error(e);process.exit(1)});

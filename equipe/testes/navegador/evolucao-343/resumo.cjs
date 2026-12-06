'use strict';
// 1.12.343: anel "Evolução geral" e frase do troféu na tela Resumo (e "% Gordura" sem sobreposição).
// Uso: CHROME=/usr/bin/google-chrome node equipe/testes/navegador/evolucao-343/resumo.cjs [pasta-de-capturas]
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/tmp/pwc/node_modules/playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
const pkg=require('../../../../AgendaPersonal-1.12.343-Resumo-Anel-E-Trofeu-Para-Revisar.agenda.json');
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
 try{
 const page=await br.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url()==='http://app.test/'?r.fulfill({contentType:'text/html',body:pkg.files['index.html']}):r.abort());
 await page.goto('http://app.test/');
 const montar=(second,id)=>page.evaluate(({second,id})=>{
  const base={weight:64,height:160,age:30,equation:'female',folds:{triceps:13,subscapular:10,suprailiac:11,pectoral:12,midaxillary:9,abdominal:15,thigh:14},circumference:{waist:72,hip:90}};
  const list=[{date:'2026-08-01',data:{...base,protocol:'jp7'}}];
  if(second)list.push({date:'2026-09-01',data:{...base,protocol:'jp7',...second}});
  const assessments=APassessmentSync.summarize({assessments:list});
  window.__AP_STUDENT_CONTEXT={role:'student',storageId:id,profile:{gender:'Feminino'},area:{version:2,enabled:true,plans:[],assessments}};
  dispatchEvent(new Event('ap-student-ready'));APstudentUI.repaint();route('history');renderHistory();evChangeTab('medidas');
 },{second,id});
 const svgText=()=>page.evaluate(()=>[...document.querySelectorAll('#assBody .ap341-reference svg text')].map(t=>t.textContent));
 const sel=async()=>{await page.locator('[data-asstab="resumo"]').click();await page.waitForSelector('#assBody .ap341-reference svg text');};
 // A) a gordura sobe: nota negativa, anel vazio, frase de ajuste
 await montar({weight:70,folds:{triceps:30,subscapular:30,suprailiac:30,pectoral:30,midaxillary:30,abdominal:30,thigh:30}},'a');await sel(1);
 let t=await svgText();
 assert.ok(t.some(x=>/^-\d+,\d%$/.test(x)),'anel mostra a nota negativa: '+t.join('|'));
 assert.ok(t.includes('Vamos ajustar o plano? Fale com seu professor.'),'frase de ajuste: '+t.join('|'));
 assert.equal(await page.locator('#assBody .ap341-reference svg path').count(),0,'sem arco quando a nota é negativa');
 // B) melhora: gordura cai e massa magra sobe: nota positiva, arco desenhado
 await montar({weight:66,folds:{triceps:8,subscapular:7,suprailiac:8,pectoral:8,midaxillary:6,abdominal:9,thigh:9}},'b');await sel(1);
 t=await svgText();
 const nota=t.find(x=>/^\+\d+,\d%$/.test(x));assert.ok(nota,'nota positiva no anel: '+t.join('|'));
 assert.ok(t.some(x=>/^(Resultado excelente|Você está evoluindo)/.test(x)),'frase de evolução: '+t.join('|'));
 assert.equal(await page.locator('#assBody .ap341-reference svg path').count(),1,'arco desenhado');
 if(process.argv[2])await page.screenshot({path:path.join(process.argv[2],'07-Resumo-anel-trofeu.png')});
 // D) sem mudança: 0,0% sem sinal
 await montar({weight:70},'d');await sel();t=await svgText();assert.ok(t.includes('0,0%')&&!t.includes('-0,0%'),'zero sem sinal: '+t.join('|'));
 // C) primeira avaliação: sem comparação
 await montar(null,'c');await sel(0);
 t=await svgText();assert.ok(t.includes('Primeira avaliação registrada. Bora evoluir!')&&t.includes('—'),'primeira avaliação: '+t.join('|'));
 // frases cabem na barra do troféu (largura em unidades da arte 982)
 for(const [id,second] of [['a',{weight:70,folds:{triceps:30,subscapular:30,suprailiac:30,pectoral:30,midaxillary:30,abdominal:30,thigh:30}}],['b',{weight:66,folds:{triceps:8,subscapular:7,suprailiac:8,pectoral:8,midaxillary:6,abdominal:9,thigh:9}}]]){
  await montar(second,id);await sel(1);
  const over=await page.evaluate(()=>{const s=document.querySelector('#assBody .ap341-reference svg'),vb=s.viewBox.baseVal.width;return [...s.querySelectorAll('text')].filter(x=>{const b=x.getBBox();return b.x+b.width>vb-60||b.x<0;}).map(x=>x.textContent);});
  assert.deepEqual(over,[],'texto estourando a arte');
 }
 assert.deepEqual(errors,[]);
 console.log('Aprovado: anel e frase do troféu (nota negativa, positiva e primeira avaliação), arco só com nota positiva, textos dentro da arte, sem erro de página.');
 }finally{await br.close();}
})().catch(e=>{console.error(e);process.exit(1);});

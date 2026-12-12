'use strict';
// Página completa, sem Firebase ou dados reais. A versão defeituosa é o controle negativo.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../..');
const {BASE,OUT}=require('../../../tools/gerar-login-1.12.368.cjs');
async function main(){
  const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME?{executablePath:process.env.CHROME}:{})});
  try {
    for(const [file,broken] of [[BASE,true],[OUT,false]]) {
      const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      const page=await context.newPage(), errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const html=JSON.parse(fs.readFileSync(path.join(root,file),'utf8')).files['index.html'];
      await page.route('**/*',route=>route.request().url()==='http://agenda.test/'?route.fulfill({contentType:'text/html',body:html}):route.abort());
      await page.goto('http://agenda.test/',{waitUntil:'domcontentloaded'});
      const activate=await page.evaluate(()=>typeof window.APstudentUI?.activate);
      if(broken){
        assert.equal(activate,'undefined');
        assert(errors.some(e=>/exLoadGoalText is not defined/.test(e)),JSON.stringify(errors));
        console.log('OK controle negativo: 1.12.367 reproduz a falha real de inicialização');
      }else{
        assert.equal(activate,'function');
        assert.deepEqual(errors,[]);
        const result=await page.evaluate(()=>{
          window.__AP_STUDENT_CONTEXT={role:'student',storageId:'simulacao-login-368',profile:{name:'Aluno Simulação',gender:'Feminino'},area:{enabled:true,plans:[{id:'p1',name:'Ficha de teste',organization:'sequence',days:[{id:'d1',name:'Treino A',weekday:1,exercises:[{id:'e1',name:'Exercício teste',rows:[50,60,70].map(load=>({reps:'8-12',load,rest:60}))}]}]}]}};
          window.APstudentUI.activate();
          const home=document.body.dataset.view;
          const workout=workoutsForProfile()[0];
          openExerciseHub(workout.id);
          beginExerciseWorkout();
          const session=exGetSession();
          return {home,markup:exSetRowsMarkup(0,session,true),leaked:typeof window.exLoadGoalText!=='undefined'||typeof window.exSetRowsMarkupBase!=='undefined'};
        });
        assert.equal(result.home,'home');
        assert.equal(result.leaked,false);
        for(const kg of [55,65,75])assert(result.markup.includes('data-meta="'+kg+' kg"'),result.markup);
        assert(result.markup.indexOf('ex-reps')<result.markup.indexOf('ex-weight'));
        assert.deepEqual(errors,[]);
        console.log('OK inicialização, ativação do aluno fictício, treino e metas 55/65/75; auxiliares locais; ordem preservada');
      }
      await context.close();
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

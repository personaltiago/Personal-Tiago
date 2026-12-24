'use strict';
const fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const S='/tmp/claude-0/s/593035210903/scratchpad';
const DIR=process.env.REFDIR||S+'/ref';
const PLANS=[{id:'p1',name:'Ficha fictícia',organization:'week',days:[
 {id:'d1',name:'Peito e tríceps',weekday:1,exercises:[{id:'e1',name:'Supino',muscles:'Peito',rows:[{reps:'10',load:40,rest:60}]}]},
 {id:'d2',name:'Costas',weekday:3,exercises:[{id:'e3',name:'Remada',muscles:'Costas',rows:[{reps:'10',load:30,rest:60}]}]},
 {id:'d3',name:'Pernas',weekday:5,exercises:[{id:'e4',name:'Agachamento',muscles:'Quadríceps',rows:[{reps:'10',load:50,rest:60}]}]}]}];
async function abrir(opts={}){
  const browser=opts.browser||await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
  const ctx=await browser.newContext({viewport:opts.viewport||{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'America/Cuiaba',locale:'pt-BR',deviceScaleFactor:opts.dpr||1});
  const page=await ctx.newPage(),erros=[];
  page.on('pageerror',e=>erros.push(e.message.slice(0,400)+'\n'+String(e.stack).slice(0,600)));
  page.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load/.test(m.text()))erros.push('console: '+m.text().slice(0,300))});
  await page.route('**/*',r=>{const u=new URL(r.request().url());
    if(u.host!=='agenda.test')return r.abort();
    const f=u.pathname==='/'?'index.html':u.pathname.slice(1);
    const p=path.join(DIR,f);
    if(fs.existsSync(p))return r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(p,'utf8')});
    return r.abort();});
  await page.goto('http://agenda.test/',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForTimeout(800);
  const pet=opts.pet===undefined?{schema:1,species:'kitten',name:'Mel',goal:3,xp:900,xpSpent:0,colorShop:1,coins:640,colors:{},poses:{},owned:['home-yard'],food:{fruit:0,bowl:0},equipped:{head:'',body:'',home:'home-yard'},rewards:[],weeks:{},events:[],messageRotation:{},petRevision:1}:opts.pet;
  await page.evaluate(([plans,pet,modo])=>{
    window.__AP_STUDENT_CONTEXT={role:'student',storageId:'pet-teste',profile:{name:'Aluno Fictício',gender:'Feminino'},area:{version:2,enabled:true,plans}};
    try{window.APaccounts={...window.APaccounts,context:()=>({storageId:'pet-teste'})}}catch(_){}
    if(pet)APstudentStorage.setItem('agenda_demo_pet_v1',JSON.stringify(pet));
    if(modo){try{const p=prefs();p.mode=modo;savePrefs?.(p)}catch(_){}}
    window.APstudentUI.activate();
    try{route('home')}catch(_){}
  },[PLANS,pet,opts.modo||null]);
  await page.waitForTimeout(500);
  return {browser,ctx,page,erros};
}
module.exports={abrir,S};

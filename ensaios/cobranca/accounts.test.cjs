'use strict';
const {chromium}=require('../../firebase/security/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const root=path.resolve(__dirname,'../..'),base=JSON.parse(fs.readFileSync(path.join(root,'AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json')));
const source=fs.readFileSync(path.resolve(process.argv[2]||'/tmp/agenda-cobranca-ensaio','index.html'),'utf8');
const block=id=>source.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'))[1];
async function run(){
 const server=http.createServer((req,res)=>res.end('<!doctype html><body></body>'));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
 try{
  for(const role of ['student','teacher']){
   const page=await browser.newPage();
   await page.goto('http://127.0.0.1:'+server.address().port);
   await page.evaluate(role=>{
    const teacher='R2EmnDVcvMWt7TjPxOP6DjW1VOn1',uid=role==='teacher'?teacher:'student-simulation';
    document.body.innerHTML='<form id="form"><input id="email"><input id="password"><button type="submit">Entrar</button></form><p id="apAccountStatus"></p><div id="apTeacherSetup" hidden></div><iframe id="apPreviewTeacher"></iframe><div id="apPreviewOverlay"></div>';
    window.APstartup={begin(){},finish(){},fail(){throw Error('startup')}};
    window.APopenTeacher=()=>{};window.APstudentUI={activate(){},repaint(){},status(){},reset(){}};
    window.route=()=>{};window.toast=()=>{};
    window.__profile={perfil:'aluno',professorId:teacher,ativo:true,nome:'Aluno Simulação',agendaAccess:null};
    window.__commits=[];window.__workoutSubscriptions=0;window.__refreshes=0;window.__fail=false;
    window.__area={version:2,professorId:teacher,studentId:'synthetic',studentUid:'student-simulation',enabled:true,profile:{name:'Aluno Simulação'},plans:[]};
    const auth={currentUser:{uid,email:'simulation@example.invalid'},authStateReady:async()=>{}};
    const snap=()=>({exists:()=>true,data:()=>__profile,metadata:{fromCache:false}});
    const sdk={
     getApps:()=>[],initializeApp:()=>({}),getAuth:()=>auth,getFirestore:()=>({}),
     onAuthStateChanged(auth,callback){queueMicrotask(()=>callback(auth.currentUser));return ()=>{}},
     doc(db,...parts){return parts.join('/')},
     getDoc:async()=>snap(),
     onSnapshot(ref,...args){
      const callback=args.find(a=>typeof a==='function');
      if(ref.endsWith('/treinos/atual')){
       __workoutSubscriptions++;
       queueMicrotask(()=>callback({exists:()=>true,data:()=>({version:2,professorId:teacher,studentId:'synthetic',studentUid:'student-simulation',payload:JSON.stringify(__area)}),metadata:{fromCache:false}}));
      }else{window.__profileListener=callback;queueMicrotask(()=>callback(snap()))}
      return ()=>{};
     },
     serverTimestamp:()=> 'server-time',
     writeBatch(db){
      const writes=[];
      return {update(ref,data){writes.push({ref,data,type:'update'})},set(ref,data){writes.push({ref,data,type:'set'})},async commit(){if(__fail)throw Error('network');__commits.push(writes)}};
     }
    };
    window.APloadFirebase=async()=>[sdk,sdk,sdk];
    window.APStudentAccess={accept:area=>area,refresh(){__refreshes++}};
    window.__fireProfile=data=>{window.__profile={...__profile,agendaAccess:data};__profileListener(snap())};
   },role);
   for(const id of ['ap-billing-model','ap-charge-model','ap-student-model','ap-student-accounts'])await page.addScriptTag({content:block(id)});
   if(role==='student'){
    await page.waitForFunction(()=>window.__AP_STUDENT_CONTEXT?.area);
    assert.equal(await page.evaluate(()=>__workoutSubscriptions),1);
    await page.evaluate(()=>__fireProfile({version:1,blocked:true,reason:'payment-overdue'}));
    assert.equal(await page.evaluate(()=>__AP_STUDENT_CONTEXT.area),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('agenda_student_area_v2_student-simulation')),null);
    assert.equal(await page.evaluate(()=>__AP_STUDENT_CONTEXT.financeAccess.blocked),true);
    await page.evaluate(()=>__fireProfile({version:1,blocked:false,reason:''}));
    await page.waitForFunction(()=>__workoutSubscriptions===2&&__AP_STUDENT_CONTEXT.area);
    assert.equal(await page.evaluate(()=>__AP_STUDENT_CONTEXT.financeAccess.blocked),false);
   }else{
    await page.waitForFunction(()=>APaccounts.isTeacher());
    await page.evaluate(()=>{
     const area={...__area,enabled:false,charge:{version:1,blocked:true,reason:'payment-overdue',studentId:'synthetic',studentName:'Aluno Simulação',dueDate:'2026-01-01',amountCents:12000,receiving:{type:'',key:'',beneficiary:'',whatsapp:''}}};
     __fail=true;APaccounts.stage(area);
    });
    await page.waitForFunction(()=>APaccounts.status('student-simulation').state==='error');
    assert.equal(await page.evaluate(()=>__commits.length),0);
    await page.evaluate(()=>{__fail=false;APaccounts.retry('student-simulation')});
    await page.waitForFunction(()=>APaccounts.status('student-simulation').state==='sent');
    const writes=await page.evaluate(()=>__commits[0]);
    assert.equal(writes.length,2);
    assert.equal(writes[0].data.agendaAccess.blocked,true);
    assert.equal(writes[0].ref,'usuarios/student-simulation');
    assert.equal(writes[1].ref,'usuarios/student-simulation/treinos/atual');
    assert.equal(JSON.parse(writes[1].data.payload).enabled,false);
   }
   await page.close();
  }
  console.log('PASS Chrome/account bridge: atomic profile + workout batch, failed commit retry, profile-only blocked login, cache purge and workout resubscription after teacher release.');
 }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

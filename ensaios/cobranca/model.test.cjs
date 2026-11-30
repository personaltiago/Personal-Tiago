'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const base=JSON.parse(fs.readFileSync('AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json'));
const context=vm.createContext({});
vm.runInContext(base.files['professor.html'].match(/<script id="ap-billing-model">([\s\S]*?)<\/script>/)[1],context);
vm.runInContext(fs.readFileSync(__dirname+'/model.js','utf8'),context);
const M=context.APChargeModel,now=new Date(2026,10,30,12),cfg={type:'celular',key:'(69) 99999-0000',beneficiary:'Professor Simulação',whatsapp:'(69) 99999-0000'};
const student={id:'synthetic',name:'Aluno Simulação',archived:true,archiveReason:'payment-overdue',financeEnabled:true,dueDate:'2026-11-10',monthlyValue:'120,00'};
test('only overdue payment archive produces payment screen',()=>{
 const charge=s=>M.studentCharge({receiving:cfg},{...student,...s},now);
 assert(M.payable(charge({}),now));
 assert(!M.payable(charge({archived:false}),now));
 assert(!M.payable(charge({archiveReason:'manual'}),now));
 assert(!M.payable(charge({archiveReason:'ended'}),now));
 assert(!M.payable(charge({dueDate:'2026-12-01'}),now));
 assert(!M.payable(charge({dueDate:'2026-11-30'}),now));
 assert(!M.payable(charge({financeEnabled:false}),now));
 assert(!M.payable(charge({dueDate:''}),now));
 assert(M.payable(charge({archiveReason:'payment-auto'}),now));
});
test('payment settings persist normalized keys and WhatsApp, with empty-safe defaults',()=>{
 const value=M.validateReceiving(cfg);
 assert.equal(value.key,'+5569999990000');assert.equal(value.whatsapp,'5569999990000');
 assert.throws(()=>M.validateReceiving({...cfg,whatsapp:''}));
 assert.throws(()=>M.validateReceiving({...cfg,key:'javascript:alert(1)'}));
 assert.throws(()=>M.validateReceiving({...cfg,type:'email',key:'invalid'}));
 assert.throws(()=>M.validateReceiving({...cfg,type:'aleatoria',key:'invalid'}));
 assert.equal(M.studentCharge({},student,now).receiving.key,'');
});
test('amounts and messages always come from individual finance',()=>{
 for(const [value,cents]of [['120,00',12000],['150,00',15000],['250,00',25000]]){
  const a=M.studentCharge({receiving:M.validateReceiving(cfg)},{...student,monthlyValue:value},now);
  assert.equal(a.amountCents,cents);
  const url=new URL(M.whatsapp(a));
  assert.equal(url.hostname,'wa.me');assert.equal(url.pathname,'/5569999990000');
  assert(url.searchParams.get('text').includes(student.name));
  assert(url.searchParams.get('text').includes(value));
 }
 const archived=M.studentCharge({receiving:cfg},{...student,archiveReason:'manual'},now);
 assert.equal(archived.amountCents,null);assert.equal(archived.receiving.key,'');
});
test('withdrawal overrides a previously enabled area',()=>{
 const old={enabled:false,charge:{...M.studentCharge({},student,now),blocked:false,reason:''}};
 assert.equal(M.envelope(old).blocked,true);
});

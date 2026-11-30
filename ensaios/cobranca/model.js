(function(global){
 'use strict';
 const text=(value,max=160)=>String(value??'').trim().slice(0,max);
 const paymentReasons=new Set(['payment-overdue','payment-auto']);
 function day(now=new Date()){
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 }
 function receiving(value={}){
  return {type:text(value.type,12),key:text(value.key,140),beneficiary:text(value.beneficiary,120),whatsapp:text(value.whatsapp,15).replace(/\D/g,'')};
 }
 function validateReceiving(value){
  const data=receiving(value);
  if(!['celular','email','cpf','cnpj','aleatoria'].includes(data.type))throw Error('Escolha o tipo de chave Pix.');
  if(!data.key||!data.beneficiary)throw Error('Informe a chave Pix e o nome do beneficiário.');
  if(data.type==='celular'){
   let digits=data.key.replace(/\D/g,'');
   if(digits.length===10||digits.length===11)digits='55'+digits;
   if(!/^55[1-9]\d{9,10}$/.test(digits))throw Error('Confira a chave de celular, com DDD.');
   data.key='+'+digits;
  }
  if(data.type==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.key))throw Error('Confira a chave de e-mail.');
  if(['cpf','cnpj'].includes(data.type)){
   const digits=data.key.replace(/\D/g,''),size=data.type==='cpf'?11:14;
   if(digits.length!==size||/^(\d)\1+$/.test(digits))throw Error('Confira os dígitos da chave Pix.');
   data.key=digits;
  }
  if(data.type==='aleatoria'&&!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.key))throw Error('Confira a chave aleatória Pix.');
  if(data.whatsapp.length===10||data.whatsapp.length===11)data.whatsapp='55'+data.whatsapp;
  if(!/^55[1-9]\d{9,10}$/.test(data.whatsapp))throw Error('Informe o WhatsApp com DDD.');
  return data;
 }
 function isPaymentArchive(student){
  return student?.archived===true&&paymentReasons.has(student.archiveReason);
 }
 function studentCharge(state,student,now=new Date()){
  const due=APBilling.date(student?.dueDate);
  const pending=isPaymentArchive(student)&&student.financeEnabled===true&&!!due&&due<day(now);
  return {version:1,blocked:student.archived===true||student.workoutInactive===true,
   reason:pending?'payment-overdue':student.archived===true?'archived':student.workoutInactive?'inactive':'',
   studentId:text(student.id,160),studentName:text(student.name,120),
   dueDate:pending?due:'',amountCents:pending?APBilling.cents(student.monthlyValue):null,
   receiving:pending?receiving(state.receiving):receiving()};
 }
 function valid(access){
  return access&&access.version===1&&typeof access.blocked==='boolean'
   &&['','payment-overdue','archived','inactive'].includes(access.reason)
   &&typeof access.studentId==='string'&&access.studentId.length<=160
   &&typeof access.studentName==='string'&&access.studentName.length<=120
   &&typeof access.dueDate==='string'&&(!access.dueDate||APBilling.date(access.dueDate)===access.dueDate)
   &&(access.amountCents===null||Number.isSafeInteger(access.amountCents)&&access.amountCents>=0&&access.amountCents<=100000000)
   &&access.receiving&&['type','key','beneficiary','whatsapp'].every(k=>typeof access.receiving[k]==='string');
 }
 function envelope(area){
  if(valid(area.charge)){
   const result=JSON.parse(JSON.stringify(area.charge));
   // Withdrawing a linked prescription must revoke access even if it contains an older charge.
   result.blocked=area.enabled!==true;
   if(!result.blocked)result.reason='';
   return result;
  }
  return {version:1,blocked:area.enabled!==true,reason:area.enabled===true?'':'archived',
   studentId:text(area.studentId,160),studentName:text(area.profile?.name,120),dueDate:'',amountCents:null,receiving:receiving()};
 }
 function payable(access,now=new Date()){
  return valid(access)&&access.blocked===true&&access.reason==='payment-overdue'&&access.dueDate<day(now);
 }
 function whatsapp(access,receipt=true){
  const number=access?.receiving?.whatsapp;
  if(!/^55[1-9]\d{9,10}$/.test(number||''))return '';
  const amount=Number.isSafeInteger(access.amountCents)?(access.amountCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'A confirmar';
  const message=receipt?['Olá, professor! Realizei o pagamento da minha mensalidade.',
   'Aluno: '+access.studentName,'Valor: '+amount,
   'Referência: '+access.dueDate.split('-').reverse().join('/'),
   'Vou anexar o comprovante para confirmação e liberação do meu acesso.'].join('\n'):
   'Olá, professor! Sou '+access.studentName+' e gostaria de falar sobre minha mensalidade.';
  return 'https://wa.me/'+number+'?text='+encodeURIComponent(message);
 }
 global.APChargeModel=Object.freeze({day,receiving,validateReceiving,isPaymentArchive,studentCharge,valid,envelope,payable,whatsapp});
})(globalThis);

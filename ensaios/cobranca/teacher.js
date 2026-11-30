(function(){
 'use strict';
 const model=APChargeModel,el=id=>document.getElementById(id);
 const teacher=()=>window.parent?.APaccounts?.isTeacher()===true&&!window.parent.__AP_STUDENT_CONTEXT;
 const prior=APStudentModel;
 window.APStudentModel=Object.freeze({...prior,makeArea:function(state,student,helpers){
  const area=prior.makeArea.apply(this,arguments);
  area.charge=model.studentCharge(state,student);
  if(state.receiving?.key)area.billing.pixKey=model.receiving(state.receiving).key;
  return area;
 }});
 // One financial commit covers payment, next due date and conditional reactivation.
 const commitBefore=commitFinanceChange;
 commitFinanceChange=function(student,changes,historyText,payment=null,ledger=null){
  const nextDue=APBilling.date(changes?.dueDate);
  const settled=payment&&payment.settlesMonthlyFee!==false&&nextDue&&nextDue!==student.dueDate;
  if(settled&&model.isPaymentArchive(student)&&nextDue>=model.day()){
   changes={...changes,archived:false,archivedAt:'',archiveReason:'',archiveDueDate:'',
    workoutInactive:false,reactivatedAt:new Date().toISOString()};
  }
  const result=commitBefore.call(this,student,changes,historyText,payment,ledger);
  if(result!==null)window.APTeacherSync?.changed();
  return result;
 };
 function open(){
  if(!teacher())return;
  const config=model.receiving(state.receiving);
  const form=el('apReceivingForm');
  form.elements.type.value=config.type||'celular';
  form.elements.key.value=config.key;
  form.elements.beneficiary.value=config.beneficiary||state.trainerProfile?.name||'';
  form.elements.whatsapp.value=config.whatsapp;
  el('apReceivingStatus').textContent='';
  openDialog('apReceivingDialog');
 }
 const dialog=document.createElement('div');
 dialog.id='apReceivingDialog';dialog.className='dialog';
 dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
 dialog.setAttribute('aria-labelledby','apReceivingTitle');
 dialog.innerHTML='<div class="sheet"><div class="sheet-header"><h2 id="apReceivingTitle">Dados para recebimento</h2><button class="close" type="button" aria-label="Fechar">×</button></div>'
  +'<p class="receipt-note">Usados na cobrança dos alunos arquivados por inadimplência, após sincronizar.</p>'
  +'<form id="apReceivingForm"><label class="field"><span>Tipo de chave Pix</span><select name="type"><option value="celular">Celular</option><option value="email">E-mail</option><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="aleatoria">Aleatória</option></select></label>'
  +'<label class="field"><span>Chave Pix</span><input name="key" maxlength="140" required autocomplete="off"></label>'
  +'<label class="field"><span>Nome do beneficiário</span><input name="beneficiary" maxlength="120" required autocomplete="off"></label>'
  +'<label class="field"><span>WhatsApp para comprovantes</span><input name="whatsapp" type="tel" maxlength="25" required placeholder="DDD e número"></label>'
  +'<p id="apReceivingStatus" role="status"></p><button type="submit" class="btn primary full">Salvar configurações</button></form></div>';
 document.body.append(dialog);
 dialog.querySelector('.close').onclick=()=>closeDialog(dialog.id);
 el('apReceivingForm').onsubmit=event=>{
  event.preventDefault();
  if(!teacher()||window.APBackupRestoring)return;
  try{
   const form=event.target;
   const receiving=model.validateReceiving(Object.fromEntries(['type','key','beneficiary','whatsapp'].map(k=>[k,form.elements[k].value])));
   // Reuse the agenda's guarded commit, backup, merge and publication queue.
   if(!commitWorkoutChange({receiving},'Dados de recebimento atualizados',false))throw Error('Não foi possível salvar. Tente novamente.');
   closeDialog(dialog.id);toast('Dados de recebimento salvos. Aguarde a sincronização com os alunos.');
  }catch(error){el('apReceivingStatus').textContent=error.message}
 };
 const button=document.createElement('button');
 button.id='apReceivingOpen';button.type='button';button.className='btn';button.textContent='Configurar Pix e WhatsApp';
 button.onclick=open;
 el('paymentHistory').closest('.payment-history').before(button);
 window.APReceiving=Object.freeze({open});
})();

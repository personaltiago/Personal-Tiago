(function(){
 'use strict';
 if(window.__AP_PUBLIC_REGISTER)return;
 const model=APChargeModel,context=()=>window.__AP_STUDENT_CONTEXT;
 const previous=window.APStudentAccess;
 let wasBlocked=false,last='',layer=null,inertNodes=[];
 function access(){
  const c=context();
  if(!c||!['student','preview'].includes(c.role))return null;
  if(c.role==='preview'&&!APaccounts.isTeacher())return null;
  const candidate=c.role==='preview'?c.area?.charge:c.financeAccess;
  return model.valid(candidate)?candidate:null;
 }
 function blocked(){
  const c=context();
  return !!c&&['student','preview'].includes(c.role)&&(access()?.blocked===true||c.area?.enabled===false);
 }
 const money=value=>value===null?'Valor a confirmar com o professor':(value/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const icons={
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  copy:'<rect x="8" y="7" width="12" height="14" rx="2"/><path d="M16 7V3H4v14h4"/>',
  message:'<path d="M21 11a9 9 0 0 1-9 9H5l-4 3 1-7a9 9 0 1 1 19-5Z"/>',
  send:'<path d="m3 10 18-7-7 18-4-8-7-3Zm7 3L21 3"/>'
 };
 const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
 function node(tag,text,className){
  const n=document.createElement(tag);if(text)n.textContent=text;if(className)n.className=className;return n;
 }
 // Cor escolhida pelo próprio aluno (tema ou cor personalizada) — mesma fonte que o app usa em #genderNext,
 // lida aqui de novo porque esse overlay fica fora daquele elemento e a cor não chega por herança de CSS.
 function accentColor(){
  try{
   const color=typeof prefs==='function'?prefs()?.color:'';
   if(color&&/^#[0-9a-f]{6}$/i.test(color))return color;
  }catch(_){}
  return '#138cff';
 }
 function applyAccent(el){
  const color=accentColor();
  let rgb='19,140,255';
  try{rgb=typeof hexRgb==='function'?hexRgb(color):rgb}catch(_){}
  el.style.setProperty('--accent',color);
  el.style.setProperty('--accent-rgb',rgb);
 }
 function ensure(){
  if(layer){applyAccent(layer);return layer}
  layer=node('section','','ap-charge-overlay');layer.id='apPaymentRequired';
  layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-labelledby','apChargeTitle');
  applyAccent(layer);
  document.body.append(layer);
  return layer;
 }
 function links(card,a){
  const send=model.whatsapp(a,true),talk=model.whatsapp(a,false);
  if(send){
   const link=node('a','Já paguei / Enviar comprovante','ap-charge-send');
   link.href=send;link.target='_blank';link.rel='noopener noreferrer';link.insertAdjacentHTML('afterbegin',icon('send'));card.append(link);
   const contact=node('a','Falar com o professor','ap-charge-contact');
   contact.href=talk;contact.target='_blank';contact.rel='noopener noreferrer';contact.insertAdjacentHTML('afterbegin',icon('message'));card.append(contact);
  }else card.append(node('p','O professor ainda precisa configurar o WhatsApp para receber comprovantes.','ap-charge-note'));
 }
 async function copy(a,button,status){
  const uid=context()?.storageId,key=a.receiving.key;
  try{
   if(navigator.clipboard?.writeText&&isSecureContext)await navigator.clipboard.writeText(key);
   else{
    const input=node('textarea');input.value=key;input.readOnly=true;button.after(input);input.select();
    const copied=document.execCommand('copy');input.remove();if(!copied)throw Error('copy');
   }
   if(context()?.storageId===uid&&model.payable(access()))status.textContent='Chave Pix copiada.';
  }catch(_){if(context()?.storageId===uid)status.textContent='Toque e segure a chave Pix acima para copiar.'}
 }
 function render(){
  const a=access(),payment=model.payable(a),card=node('div','','ap-charge-card');
  const symbol=node('div','','ap-charge-lock');symbol.innerHTML=icon('lock');card.append(symbol);
  const title=node('h1',payment?'Mensalidade pendente':'Acesso aos treinos suspenso');
  title.id='apChargeTitle';title.tabIndex=-1;card.append(title);
  card.append(node('p',payment?'Seu acesso será liberado após a confirmação do pagamento pelo professor.':'Fale com seu professor para reativar o acompanhamento.','ap-charge-intro'));
  if(payment){
   const pix=node('section','','ap-charge-pix');
   pix.append(node('h2','Pagamento via Pix'),node('strong',money(a.amountCents),'ap-charge-amount'));
   pix.append(node('p','Vencimento em '+a.dueDate.split('-').reverse().join('/'),'ap-charge-due'));
   if(a.receiving.beneficiary)pix.append(node('p','Beneficiário · '+a.receiving.beneficiary));
   if(a.receiving.key){
    pix.append(node('p',a.receiving.key,'ap-charge-key'));
    const button=node('button','Copiar chave Pix','ap-charge-copy');button.type='button';button.insertAdjacentHTML('afterbegin',icon('copy'));
    const status=node('p','','ap-charge-copy-status');status.setAttribute('role','status');
    button.onclick=()=>copy(a,button,status);pix.append(button,status);
   }else pix.append(node('p','Chave Pix ainda não disponibilizada pelo professor.'));
   card.append(pix);links(card,a);
   card.append(node('p','No WhatsApp, anexe e envie o comprovante. O acesso aguarda a conferência do professor.','ap-charge-note'));
  }
  const footer=node('div','','ap-charge-footer');
  for(const [label,action]of [['Atualizações',()=>APaccounts.openUpdates()],['Sair da conta',()=>APaccounts.logout()]]){
   const button=node('button',label);button.type='button';button.onclick=action;footer.append(button);
  }
  card.append(footer);ensure().replaceChildren(card);
 }
 function refresh(){
  const c=context(),active=blocked(),a=access(),fingerprint=active?JSON.stringify([c.storageId,a,c.area?.enabled,model.payable(a)]):'';
  const old=document.getElementById('apStudentAccessBlocked');
  if(old){old.hidden=true;old.style.display='none'}
  if(active){
   if(fingerprint!==last){render();last=fingerprint}
   ensure().hidden=false;
   if(!wasBlocked){
    window.clearWorkoutInlineVideo?.();window.APstudentUI?.reset();
    inertNodes=[...document.body.children].filter(n=>n!==layer&&!['SCRIPT','STYLE'].includes(n.tagName)).map(n=>[n,n.inert]);
    inertNodes.forEach(([n])=>n.inert=true);
    document.getElementById('apChargeTitle')?.focus({preventScroll:true});
   }
  }else{
   if(layer){layer.hidden=true;layer.replaceChildren()}
   inertNodes.forEach(([n,value])=>n.inert=value);inertNodes=[];last='';
   if(wasBlocked&&c?.role==='student')route('home');
  }
  wasBlocked=active;
 }
 // Reuse cached revocation protection from the existing access component.
 window.APStudentAccess=Object.freeze({...previous,blocked,refresh});
 for(const name of ['exNewSession','beginExerciseWorkout','openExerciseHub','openExerciseDetail','saveExerciseLoad','toggleExerciseSet','toggleRestTimer','finishExerciseWorkout','confirmExerciseWorkoutFinish']){
  const original=window[name];
  if(typeof original==='function')window[name]=function(){if(blocked()){refresh();return null}return original.apply(this,arguments)};
 }
 addEventListener('ap-student-ready',refresh);addEventListener('ap-account-changed',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 setInterval(()=>{if(!document.hidden&&wasBlocked)refresh()},60000);
 refresh();
})();

;(function(){
 'use strict';
 // 1.12.378 (Tiago, 16/12/2026): aba "Sem mensalidade" no Financeiro. Lista os alunos ativos que ficaram sem mensalidade
 // (financeiro desligado, sem vencimento ou sem valor), para não esquecer ninguém. Em cada aluno: vencimento e valor ali mesmo.
 // Salvar faz o mesmo que o cadastro do aluno (liga o financeiro, início = o já gravado ou hoje, lembretes sincronizados).
 if(window.APFinanceMissing)return;
 const el=id=>document.getElementById(id);
 const tabs=document.querySelector('.finance-tabs');if(!tabs)return;
 const motivo=s=>s.financeEnabled!==true?'Sem mensalidade cadastrada':!APBilling.date(s.dueDate)?'Sem vencimento':APBilling.cents(s.monthlyValue)===null?'Sem valor da mensalidade':'';
 const lista=()=>(state.students||[]).filter(s=>s&&s.archived!==true&&motivo(s)).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt-BR'));
 const tab=document.createElement('button');
 tab.type='button';tab.dataset.financeView='missing';tab.setAttribute('aria-pressed','false');
 tab.innerHTML='<span>Sem mensalidade</span><b id="financeMissingTabCount" class="finance-tab-count">0</b>';
 tab.addEventListener('click',()=>setFinanceView('missing'));
 tabs.appendChild(tab);
 // A aba nova fica no fim da faixa (que rola de lado): o aviso abaixo das abas garante que ninguém passe despercebido.
 const aviso=document.createElement('button');
 aviso.type='button';aviso.className='finance-missing-alert';aviso.hidden=true;
 aviso.addEventListener('click',()=>{setFinanceView('missing');tab.scrollIntoView?.({block:'nearest',inline:'nearest'})});
 tabs.insertAdjacentElement('afterend',aviso);
 let aberto='';
 function cartao(s){
  const valor=APBilling.cents(s.monthlyValue),aqui=aberto===s.id;
  return '<article class="finance-card finance-missing-card" data-student-id="'+hesc(s.id)+'"><div class="finance-head">'+studentAvatarHtml(s)+'<div class="finance-identity"><button class="finance-profile" type="button" data-missing-open>'+hesc(s.name||'Aluno')+'</button><span>'+hesc(studentTypeLabel(s.studentType)||'Tipo não definido')+'</span></div><span class="finance-state">'+uiIcon('alert')+hesc(motivo(s))+'</span></div>'+
   (aqui?'<form class="finance-missing-form" data-missing-form novalidate><label class="field"><span>Próximo vencimento</span><input type="date" name="due" required value="'+hesc(APBilling.date(s.dueDate)||'')+'"></label><label class="field"><span>Valor da mensalidade (R$)</span><input name="value" inputmode="decimal" autocomplete="off" placeholder="0,00" required value="'+hesc(valor===null?'':String(s.monthlyValue??'').trim())+'"></label><p class="finance-missing-error" role="alert" hidden></p><div class="finance-missing-actions"><button class="btn ghost" type="button" data-missing-cancel>Cancelar</button><button class="btn primary" type="submit">Salvar mensalidade</button></div></form>'
    :'<div class="finance-actions compact"><button class="btn primary" type="button" data-missing-open>'+uiIcon('edit')+'Colocar vencimento e valor</button></div>')+'</article>';
 }
 function render(){
  const rows=lista();el('financeMissingTabCount').textContent=rows.length;tab.classList.toggle('has-missing',rows.length>0);
  aviso.hidden=!rows.length||financeView==='missing';
  aviso.innerHTML=uiIcon('alert')+'<span>'+(rows.length===1?'1 aluno sem mensalidade':rows.length+' alunos sem mensalidade')+'</span><b>Ver</b>';
  if(financeView!=='missing')return;
  if(aberto&&!rows.some(s=>s.id===aberto))aberto='';
  const query=uiSearchText(el('financeSearch')?.value||''),visiveis=rows.filter(s=>!query||uiSearchText(s.name).includes(query));
  el('financeListTitle').textContent='Alunos sem mensalidade';
  el('financeListCount').textContent=visiveis.length+' '+(visiveis.length===1?'aluno':'alunos');
  el('financeList').innerHTML=visiveis.length?'<p class="finance-missing-note">Alunos ativos sem vencimento ou sem valor da mensalidade. Complete aqui para que entrem nas listas, na previsão do mês e nos lembretes.</p>'+visiveis.map(cartao).join('')
   :'<div class="empty"><strong>'+(query?'Nenhum aluno encontrado.':'Todos os alunos têm mensalidade.')+'</strong>'+(query?'Tente outro nome para a busca.':'Quando você cadastrar um aluno sem vencimento ou valor, ele aparece aqui.')+'</div>';
  if(aberto)el('financeList').querySelector('[data-missing-form] input')?.focus?.({preventScroll:true});
 }
 function erro(form,texto){const p=form.querySelector('.finance-missing-error');p.textContent=texto;p.hidden=false}
 function salvar(form){
  if(globalThis.APBackupRestoring===true)return toast('Aguarde a recuperação dos dados terminar.');
  const id=form.closest('[data-student-id]').dataset.studentId,idx=state.students.findIndex(x=>x.id===id);
  if(idx<0){aberto='';renderFinance();return toast('Aluno não encontrado.')}
  const due=APBilling.date(form.elements.due.value),texto=String(form.elements.value.value||'').trim(),cents=APBilling.cents(texto);
  if(!due)return erro(form,'Informe a data do próximo vencimento.');
  if(cents===null||cents<=0)return erro(form,'Informe o valor da mensalidade, por exemplo 150 ou 150,00.');
  const previous=state.students[idx];
  const s={...previous,financeEnabled:true,startDate:APBilling.date(previous.startDate)||iso(new Date()),dueDate:due,monthlyValue:texto,paymentReminderDays:Number(previous.paymentReminderDays)||3};
  if(previous.financeEnabled!==true||previous.dueDate!==due){s.paymentOverdue=false;s.overdueDueDate='';s.overdueMarkedAt=''}
  state.students[idx]=s;
  state.history.unshift({id:id_(),at:new Date().toISOString(),text:'Mensalidade cadastrada · '+s.name});
  aberto='';
  const result=save();
  renderFinance();
  alarmFeedback(result,'Mensalidade de '+s.name+' salva: vence '+fmtDate(due)+', '+APFinanceWallet.money(cents)+'. Lembretes sincronizados.','Mensalidade de '+s.name+' salva: vence '+fmtDate(due)+', '+APFinanceWallet.money(cents)+'.');
 }
 const id_=()=>typeof id==='function'?id():Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 el('financeList').addEventListener('click',event=>{
  if(financeView!=='missing')return;
  const card=event.target.closest('.finance-missing-card');if(!card)return;
  if(event.target.closest('[data-missing-open]')){aberto=card.dataset.studentId;render();return}
  if(event.target.closest('[data-missing-cancel]')){aberto='';render()}
 });
 el('financeList').addEventListener('input',event=>{const p=event.target.closest('[data-missing-form]')?.querySelector('.finance-missing-error');if(p)p.hidden=true});
 el('financeList').addEventListener('submit',event=>{const form=event.target.closest('[data-missing-form]');if(!form||financeView!=='missing')return;event.preventDefault();salvar(form)});
 const definir=setFinanceView;
 setFinanceView=function(view){
  if(view!=='missing'){aberto='';return definir.apply(this,arguments)}
  financeView='missing';aberto='';renderFinance();
 };
 const anterior=renderFinance;
 renderFinance=function(){const result=anterior.apply(this,arguments);render();return result};
 window.APFinanceMissing=Object.freeze({lista:()=>lista().map(s=>s.id),motivo});
 render();
})();

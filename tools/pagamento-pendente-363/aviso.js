(function(){
 'use strict';
 // 1.12.363 (Tiago, 09/12/2026): ao abrir o app, uma vez por dia, avisa quem está com a mensalidade vencida. As aulas dessas pessoas
 // já estão em pausa (sem despertador, horário livre); este aviso só mostra e oferece Cobrar e Ver no Financeiro. Não grava dados do aluno.
 const KEY='agendaPagamentoPendenteAviso_v1',ID='apPagamentoPendenteAviso',DELAY=4500;
 let timer=0;
 const today=()=>iso(new Date());
 function studentContext(){try{return !!window.parent?.__AP_STUDENT_CONTEXT}catch(_){return false}}
 // Backup restaurado e ainda não reunido com a conta: os pagamentos mais novos podem não estar aqui.
 function restoredPending(){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('agenda_backup_restored_pending_sync_v1_')&&localStorage.getItem(k)==='true')return true}}catch(_){}return false}
 function paused(){return document.hidden||globalThis.APBackupRestoring===true||studentContext()||restoredPending()}
 function seenToday(){try{return localStorage.getItem(KEY)===today()}catch(_){return false}}
 function markSeen(){try{localStorage.setItem(KEY,today())}catch(_){}}
 function list(){return state.students.filter(s=>paymentPaused(s)).sort((a,b)=>String(a.dueDate).localeCompare(String(b.dueDate))||String(a.name).localeCompare(String(b.name),'pt-BR'))}
 function detail(s){
  const late=-daysUntil(s.dueDate),parts=[late>0?'Venceu em '+fmtDate(s.dueDate)+' · '+late+(late===1?' dia':' dias'):'Atraso marcado'];
  if(state.lessons.some(l=>l.studentId===s.id))parts.push('aulas em pausa');
  return parts.join(' · ');
 }
 function dialog(){
  let d=document.getElementById(ID);if(d)return d;
  d=document.createElement('div');d.id=ID;d.className='dialog';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','apPagamentoPendenteTitulo');
  d.innerHTML='<div class="sheet"><div class="sheet-head"><h3 id="apPagamentoPendenteTitulo"></h3><button class="close" type="button" data-pp="close" aria-label="Fechar">×</button></div>'
   +'<p class="ap-pp-text">Sem pagamento registrado depois do vencimento. As aulas ficam em pausa: sem despertador e com o horário livre na agenda. Quando você registrar o pagamento, o aluno volta para a lista e as aulas voltam.</p>'
   +'<ul class="ap-pp-list" data-pp-list></ul>'
   +'<div class="ap-pp-actions"><button class="btn primary full" type="button" data-pp="close">Entendi</button><button class="btn ghost full" type="button" data-pp="finance">Ver no Financeiro</button></div></div>';
  d.addEventListener('click',event=>{
   const b=event.target.closest('[data-pp]');if(!b)return;const action=b.dataset.pp;
   if(action==='close')closeDialog(ID);
   else if(action==='finance'){closeDialog(ID);showScreen('finance');setFinanceView('overdue')}
   else if(action==='charge')openChargeWhatsFor(b.dataset.studentId);
  });
  document.body.appendChild(d);return d;
 }
 function render(rows){
  const d=dialog();
  d.querySelector('#apPagamentoPendenteTitulo').textContent=rows.length===1?'Mensalidade vencida':rows.length+' mensalidades vencidas';
  d.querySelector('[data-pp-list]').innerHTML=rows.map(s=>'<li><span><strong>'+hesc(s.name||'Aluno')+'</strong><small>'+hesc(detail(s))+'</small></span><button class="btn ghost" type="button" data-pp="charge" data-student-id="'+hesc(s.id)+'">Cobrar</button></li>').join('');
 }
 function run(){
  clearTimeout(timer);timer=0;
  try{
   if(paused()||seenToday())return [];
   const rows=list();if(!rows.length)return [];
   render(rows);openDialog(ID);markSeen();
   return rows.map(s=>s.id);
  }catch(_){return []}
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(run,DELAY)}
 // Ao voltar para o app (e quando a conta do professor é carregada), confere de novo; só aparece uma vez por dia.
 const refreshBefore=refreshAgendaState;
 refreshAgendaState=function(){const result=refreshBefore.apply(this,arguments);schedule();return result};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
 window.APPagamentoPendenteAviso=Object.freeze({run,schedule,list:()=>list().map(s=>s.id)});
 schedule();
})();

(function(){
 'use strict';
 const module={exports:{}};
 (function(module){/* MOTOR */})(module);
 const {copiarFicha,copiarDia}=module.exports;
 const tela=document.getElementById('screen-workouts'),lista=document.getElementById('workoutStudentList'),
       acoes=tela?.querySelector('.workout-actions');
 if(!tela||!lista||!acoes||typeof renderWorkouts!=='function')return;
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
 const botao=(txt,fn,cls='btn')=>{const b=el('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b};

 // Botão da ficha completa: linha própria, largura total, logo abaixo de "Adicionar aluno" / "Importar".
 const copiarTudo=botao('Copiar ficha completa',()=>iniciarFicha(),'btn ap-cp-ficha');copiarTudo.id='apCopyFull';
 acoes.after(copiarTudo);
 // Faixa do modo de seleção (substitui o botão enquanto o professor escolhe).
 const faixa=el('section','ap-cp-faixa');faixa.id='apCopyBanner';faixa.hidden=true;faixa.setAttribute('role','status');faixa.setAttribute('aria-live','polite');
 const faixaTexto=el('div','ap-cp-faixa-texto'),faixaTitulo=el('strong'),faixaSub=el('span');faixaTexto.append(faixaTitulo,faixaSub);
 faixa.append(faixaTexto,botao('Cancelar',()=>sair(),'btn ap-cp-cancelar'));copiarTudo.after(faixa);

 const janela=el('div','dialog ap-cp-dialog');janela.id='apCopyDialog';janela.setAttribute('role','dialog');janela.setAttribute('aria-modal','true');janela.setAttribute('aria-labelledby','apCopyTitle');
 janela.innerHTML='<div class="sheet"><div class="sheet-head"><h3 id="apCopyTitle"></h3><button type="button" class="close" aria-label="Fechar">×</button></div><div class="ap-cp-corpo" id="apCopyBody"></div><div class="ap-cp-rodape" id="apCopyFoot"></div></div>';
 document.body.append(janela);
 const titulo=janela.querySelector('h3'),corpo=janela.querySelector('#apCopyBody'),rodape=janela.querySelector('#apCopyFoot');
 const fecharJanela=()=>{rascunho=null;closeDialog(janela.id)};
 janela.querySelector('.close').addEventListener('click',fecharJanela);

 // modo: null | {tipo:'ficha',etapa:'origem'|'destino',origem,planoId} | {tipo:'dia',etapa:'destino',origem,planoId,diaId}
 let modo=null,rascunho=null;
 const aluno=sid=>state.students.find(s=>s.id===sid&&s.archived!==true);
 const ativas=sid=>state.workoutPlans.filter(p=>p.studentId===sid&&!workoutPlanArchived(p));
 const copiaveis=sid=>ativas(sid).filter(p=>p.days?.some(d=>d.exercises?.length));
 const plano=pid=>state.workoutPlans.find(p=>p.id===pid);
 const dia=(p,did)=>p?.days?.find(d=>d.id===did);
 const nomeAluno=sid=>aluno(sid)?.name||'aluno';
 const qtd=(n,um,varios)=>n+' '+(n===1?um:varios);

 function limparFiltros(){
  const q=document.getElementById('workoutSearch');if(q)q.value='';
  for(const k of ['workoutTypeFilter','workoutStatusFilter']){const s=document.getElementById(k);if(s)s.value=''}
 }
 // Origem ou destino que sumiu (aluno arquivado, ficha apagada, treino excluído) encerra o modo em vez de seguir com dado velho.
 function valido(){
  if(!modo)return true;
  if(modo.etapa==='origem')return true;
  const p=plano(modo.planoId);
  return !!(aluno(modo.origem)&&p&&p.studentId===modo.origem&&!workoutPlanArchived(p)&&(modo.tipo==='ficha'||dia(p,modo.diaId)?.exercises?.length));
 }
 function decorar(){
  if(modo&&!valido()){modo=null;toast('A origem da cópia mudou. Escolha novamente.')}
  copiarTudo.hidden=!!modo;faixa.hidden=!modo;lista.classList.toggle('ap-cp-modo',!!modo);
  if(modo){
   const p=plano(modo.planoId),d=modo.tipo==='dia'?dia(p,modo.diaId):null;
   if(modo.etapa==='origem'){faixaTitulo.textContent='Copiar ficha completa';faixaSub.textContent='Escolha de qual aluno copiar a ficha.'}
   else if(d){faixaTitulo.textContent='Copiar treino “'+(d.name||'Treino')+'”';faixaSub.textContent='De '+nomeAluno(modo.origem)+' · '+qtd(d.exercises.length,'exercício','exercícios')+'. Escolha quem vai receber.'}
   else{faixaTitulo.textContent='Copiar ficha “'+(p?.name||'Ficha')+'”';faixaSub.textContent='De '+nomeAluno(modo.origem)+' · '+qtd(p?.days?.length||0,'treino','treinos')+'. Escolha quem vai receber.'}
  }
  for(const row of lista.querySelectorAll('.workout-roster-row')){
   const b=row.querySelector('.workout-student-choice'),sid=b?.dataset.studentId;if(!sid)continue;
   row.classList.remove('ap-cp-alvo','ap-cp-fora');b.querySelector('.ap-cp-pill')?.remove();b.removeAttribute('aria-disabled');
   if(!modo)continue;
   let rotulo='',pode=false;
   if(modo.etapa==='origem'){pode=copiaveis(sid).length>0;rotulo=pode?'Copiar daqui':'Sem ficha'}
   else if(sid===modo.origem)rotulo='Origem';
   else{pode=true;rotulo='Selecionar'}
   row.classList.add(pode?'ap-cp-alvo':'ap-cp-fora');if(!pode)b.setAttribute('aria-disabled','true');
   b.append(el('span','ap-cp-pill',rotulo));
  }
 }
 const desenhar=renderWorkouts;
 renderWorkouts=function(){const r=desenhar.apply(this,arguments);decorar();return r};
 // Sair da tela de treinos encerra o modo (sem salvar nada).
 if(typeof showScreen==='function'){const mostrar=showScreen;showScreen=function(t){if(modo&&t!=='workouts'){modo=null;rascunho=null}return mostrar.apply(this,arguments)}}
 function aoTopo(){requestAnimationFrame(()=>faixa.scrollIntoView({block:'start',behavior:'smooth'}))}
 function sair(){fecharJanela();modo=null;renderWorkouts()}

 // No modo de seleção, tocar no aluno escolhe (não abre a ficha dele). Captura: roda antes do onclick do botão.
 lista.addEventListener('click',ev=>{
  if(!modo)return;const b=ev.target.closest?.('.workout-student-choice');if(!b||!lista.contains(b))return;
  ev.preventDefault();ev.stopImmediatePropagation();
  const sid=b.dataset.studentId;if(b.getAttribute('aria-disabled')==='true')return;
  if(modo.etapa==='origem')escolherOrigem(sid);else if(sid!==modo.origem)confirmar(sid);
 },true);

 function iniciarFicha(){modo={tipo:'ficha',etapa:'origem'};renderWorkouts();aoTopo()}
 function escolherOrigem(sid){
  const fs=copiaveis(sid);if(!fs.length)return;
  const seguir=pid=>{fecharJanela();modo={tipo:'ficha',etapa:'destino',origem:sid,planoId:pid};limparFiltros();renderWorkouts();aoTopo()};
  if(fs.length===1)return seguir(fs[0].id);
  titulo.textContent='Qual ficha você quer copiar?';corpo.replaceChildren();rodape.replaceChildren(botao('Voltar',fecharJanela));
  const grupo=el('div','ap-cp-escolhas');
  for(const p of fs)grupo.append(botao(p.name+' · '+qtd(p.days.length,'treino','treinos'),()=>seguir(p.id)));
  corpo.append(grupo);openDialog(janela.id);
 }
 // Chamado pelo menu ⋮ do treino, dentro da ficha do aluno.
 function iniciarDia(diaId){
  const p=typeof currentWorkoutPlan==='function'?currentWorkoutPlan():null,d=dia(p,diaId);
  if(!p||!d||workoutPlanArchived(p))return toast('Não foi possível localizar este treino.');
  if(!d.exercises?.length)return toast('Este treino não tem exercícios para copiar.');
  modo={tipo:'dia',etapa:'destino',origem:p.studentId,planoId:p.id,diaId:d.id};limparFiltros();
  if(typeof navigateToScreen==='function')navigateToScreen('workouts');else showScreen('workouts');
  // navigateToScreen pode ter sido recusado (importação de PDF salvando): nesse caso não fica modo pendurado.
  if(currentScreen!=='workouts'){modo=null;return}
  renderWorkouts();aoTopo();
 }

 function ctx(){
  const usados=new Set(state.workoutPlans.flatMap(p=>[p.id,...(p.days||[]).flatMap(d=>[d.id,...(d.exercises||[]).map(e=>e.id),...(d.bisets||[]).map(g=>g.id)])]));
  const novoId=()=>{let x;do{x=id()}while(usados.has(x));usados.add(x);return x};
  const catalogo=[...(Array.isArray(WORKOUT_STARTER_EXERCISES)?WORKOUT_STARTER_EXERCISES:[]),...(Array.isArray(state.exerciseCatalog)?state.exerciseCatalog:[])];
  return {novoId,hoje:iso(new Date()),agora:new Date().toISOString(),catalogo,categorias:WORKOUT_CATEGORIES,musculos:WORKOUT_MUSCLES};
 }
 function linhaExercicio(e,i,d){
  const partes=[];
  if(e.durationSeconds&&String(e.category).toLowerCase()==='cardio')partes.push(e.reps||Math.round(e.durationSeconds/60)+' min');
  else partes.push((e.sets||'—')+' × '+(e.reps||'—'));
  if(e.rest)partes.push('descanso '+e.rest);
  if(d.bisets.some(g=>g.exerciseIds.includes(e.id)))partes.push('bi-set');
  if(e.technique)partes.push(e.technique.name);
  const li=el('li');li.append(el('strong',null,e.name),el('span',null,partes.join(' · ')));return li;
 }
 function regras(){
  const p=el('p','ap-cp-regras');
  p.append(el('strong',null,'Vai junto: '),'exercícios, ordem, séries, repetições, técnicas e descansos. ',el('strong',null,'Fica de fora: '),'cargas, metas, orientações, observações, histórico e feedbacks.');
  return p;
 }
 function cabecalho(de,para){
  const c=el('div','ap-cp-rota');
  for(const [r,v] of [['De',de],['Para',para]]){const x=el('div');x.append(el('small',null,r),el('strong',null,v));c.append(x)}
  return c;
 }
 function confirmar(destino){
  if(!modo||modo.etapa!=='destino'||destino===modo.origem||!aluno(destino))return;
  const fonte=plano(modo.planoId);if(!fonte||!valido())return sair();
  let previa;
  try{previa=modo.tipo==='dia'?copiarDia(fonte,modo.diaId,destino,ctx()):copiarFicha(fonte,destino,ctx())}catch(e){return toast(e.message)}
  rascunho={tipo:modo.tipo,origem:modo.origem,planoId:fonte.id,diaId:modo.diaId,destino,fonte:JSON.stringify(fonte),alvo:'',alvoJson:''};
  corpo.replaceChildren();rodape.replaceChildren();
  const salvar=botao('',salvarCopia,'btn primary');
  if(modo.tipo==='dia'){
   const d=previa.day;titulo.textContent='Copiar treino';
   corpo.append(cabecalho(nomeAluno(modo.origem),nomeAluno(destino)));
   const bloco=el('section','ap-cp-revisao');bloco.append(el('h4',null,d.name),el('p','ap-cp-sub',qtd(d.exercises.length,'exercício','exercícios')+', na mesma ordem'));
   const ol=el('ol','ap-cp-exercicios');d.exercises.forEach((e,i)=>ol.append(linhaExercicio(e,i,d)));bloco.append(ol);corpo.append(bloco);
   // Onde salvar: ficha nova oculta (padrão) ou o fim de uma ficha ativa do destino.
   const onde=el('fieldset','ap-cp-onde');onde.append(el('legend',null,'Onde salvar'));
   const opcao=(valor,tit,sub,marcado,visivel)=>{
    const l=el('label','ap-cp-opcao');const r=el('input');r.type='radio';r.name='apCopyWhere';r.value=valor;r.checked=marcado;r.dataset.visivel=visivel?'1':'';
    const t=el('span');t.append(el('strong',null,tit),el('small',null,sub));l.append(r,t);onde.append(l);
   };
   // Pedido do Tiago (15/12): o treino avulso entra direto na ficha de quem recebe (visíveis primeiro); ficha nova só se ele quiser
   // ou se o aluno não tiver ficha ativa. O dia da semana do treino vai junto.
   const fichas=ativas(destino).sort((x,y)=>Number(workoutPlanVisible(y))-Number(workoutPlanVisible(x)));
   fichas.forEach((p,i)=>{const v=workoutPlanVisible(p);opcao(p.id,'Na ficha “'+p.name+'”',(v?'Ficha visível: o aluno verá este treino assim que você salvar.':'Ficha oculta para o aluno.')+' O treino entra no fim da ficha.',i===0,v)});
   opcao('','Numa ficha nova, oculta','O aluno só vê depois que você mostrar a ficha.',!fichas.length,false);
   const atualizar=()=>{const r=onde.querySelector('input:checked');rascunho.alvo=r?.value||'';rascunho.alvoJson=rascunho.alvo?JSON.stringify(plano(rascunho.alvo)):'';salvar.textContent=r?.dataset.visivel?'Salvar e mostrar ao aluno':'Salvar cópia'};
   onde.addEventListener('change',atualizar);corpo.append(onde);atualizar();
  }else{
   titulo.textContent='Copiar ficha completa';
   corpo.append(cabecalho(nomeAluno(modo.origem)+' · '+fonte.name,nomeAluno(destino)));
   const bloco=el('section','ap-cp-revisao');bloco.append(el('h4',null,qtd(previa.plan.days.length,'treino','treinos')));
   const ol=el('ol','ap-cp-exercicios');for(const d of previa.plan.days){const li=el('li');li.append(el('strong',null,d.name),el('span',null,qtd(d.exercises.length,'exercício','exercícios')));ol.append(li)}
   bloco.append(ol);corpo.append(bloco);
   corpo.append(el('p','ap-cp-aviso','A cópia vira uma ficha nova, oculta para '+nomeAluno(destino)+' até você liberar. As fichas atuais dele não mudam.'));
   salvar.textContent='Criar cópia';
  }
  if(previa.tecnicasRevisar)corpo.append(el('p','ap-cp-aviso',qtd(previa.tecnicasRevisar,'técnica não pôde','técnicas não puderam')+' ser copiadas e ficaram de fora. Confira na ficha depois de salvar.'));
  corpo.append(regras());
  rodape.append(botao('Voltar',fecharJanela),salvar);
  openDialog(janela.id);
 }
 function salvarCopia(){
  const r=rascunho;if(!r||!modo||modo.etapa!=='destino'||!aluno(r.destino)||!aluno(r.origem))return;
  const fonte=plano(r.planoId),alvo=r.alvo?plano(r.alvo):null;
  if(!fonte||JSON.stringify(fonte)!==r.fonte||(r.alvo&&(!alvo||JSON.stringify(alvo)!==r.alvoJson||alvo.studentId!==r.destino||workoutPlanArchived(alvo)))){fecharJanela();return toast('A ficha mudou enquanto você revisava. Confira e selecione novamente.')}
  let res;
  try{res=r.tipo==='dia'?copiarDia(fonte,r.diaId,r.destino,ctx(),alvo):copiarFicha(fonte,r.destino,ctx())}catch(e){fecharJanela();return toast(e.message)}
  const texto=r.tipo==='dia'?'Treino “'+res.day.name+'” copiado sem cargas para '+nomeAluno(r.destino)+'.':'Ficha copiada sem cargas para '+nomeAluno(r.destino)+'.';
  // Direto em commitWorkoutChange: replaceWorkoutPlan só acha fichas do aluno aberto na tela (aqui, a origem). Só acrescenta.
  const ok=commitWorkoutChange({workoutPlans:alvo?state.workoutPlans.map(x=>x.id===alvo.id?res.plan:x):[...state.workoutPlans,res.plan]},texto,false);
  if(!ok)return;
  rascunho=null;closeDialog(janela.id);modo=null;renderWorkouts();
  openWorkoutStudent(r.destino);selectWorkoutPlan(res.plan.id);
  toast(alvo?(workoutPlanVisible(plano(res.plan.id))?'Treino adicionado à ficha. O aluno já pode ver.':'Treino adicionado à ficha oculta. Revise antes de liberar.'):'Cópia criada numa ficha oculta. Revise antes de mostrar ao aluno.',5000);
 }

 // Menu ⋮ de cada treino: "Copiar treino" entre "Orientações do treino" e "Excluir treino". Entra quando o menu abre, então
 // não depende de quem mais embrulha renderWorkoutStudent.
 document.addEventListener('toggle',ev=>{
  const m=ev.target;if(!m?.matches?.('#workoutStudentDialog details.workout-day-menu')||!m.open)return;
  const itens=m.querySelector('.workout-day-menu-items'),excluir=itens?.querySelector('.btn.danger');
  if(!itens||!excluir||itens.querySelector('.ap-cp-dia'))return;
  const b=botao('Copiar treino',()=>{m.open=false;iniciarDia(excluir.dataset.dayId)},'btn ap-cp-dia');b.dataset.dayId=excluir.dataset.dayId||'';
  itens.insertBefore(b,excluir);
 },true);

 // "Importar PDF" do menu Mais/Pro levava à tela de treinos E abria o seletor de arquivos no mesmo toque. Agora leva à tela e
 // indica o botão de importação; o seletor só abre quando o professor toca nele (pedido explícito).
 if(typeof openPanelAction==='function'){
  const acao=openPanelAction;
  openPanelAction=function(a){
   if(a!=='pdf')return acao.apply(this,arguments);
   showScreen('workouts');
   const b=acoes.querySelector('button[onclick^="chooseWorkoutPdfImport"]');if(!b)return;
   b.classList.remove('ap-cp-destaque');void b.offsetWidth;b.classList.add('ap-cp-destaque');
   requestAnimationFrame(()=>{b.scrollIntoView({block:'center',behavior:'smooth'});try{b.focus({preventScroll:true})}catch(_){}});
   setTimeout(()=>b.classList.remove('ap-cp-destaque'),2400);
   toast('Toque em “'+b.textContent.trim()+'” para escolher o arquivo.');
  };
 }
 // "Ficha selecionada": botão Ocultar do aluno / Mostrar ao aluno, com a situação atual. Usa setWorkoutPlanVisibility do app
 // (que guarda se a ficha era "Sempre" ou "Durante o período" e volta para isso ao mostrar). Ficha arquivada não tem o botão.
 const folha=document.getElementById('workoutStudentDialog');
 function botaoVisibilidade(){
  const sec=folha?.querySelector('.workout-plan-selector');if(!sec)return;
  const p=typeof currentWorkoutPlan==='function'?currentWorkoutPlan():null,antigo=sec.querySelector('.ap-cp-visivel');
  if(!p||workoutPlanArchived(p)||typeof setWorkoutPlanVisibility!=='function'){antigo?.remove();return}
  const oculta=p.visibility==='hidden',ve=workoutPlanVisible(p),chave=p.id+'|'+p.visibility+'|'+ve;
  // Com o cartão fechado, o título já diz que a ficha está oculta; aberto, a linha "N treinos · Ativa" também.
  const resumo=sec.querySelector(':scope>details.ap-selected-plan>summary');
  for(const c of sec.querySelectorAll('.ap-cp-chip'))if(!oculta||c.parentElement!==resumo)c.remove();
  if(oculta&&resumo&&!resumo.querySelector(':scope>.ap-cp-chip'))resumo.append(el('span','ap-cp-chip','Oculta'));
  const linha=sec.querySelector('.workout-plan-selected span');
  if(linha&&oculta!==linha.textContent.endsWith(' · Oculta'))linha.textContent=oculta?linha.textContent+' · Oculta':linha.textContent.replace(/ · Oculta$/,'');
  if(antigo?.dataset.chave===chave)return;
  const caixa=el('div','ap-cp-visivel');caixa.dataset.chave=chave;
  const estado=el('p','ap-cp-visivel-estado'+(ve?' is-visivel':''),oculta?'Oculta: o aluno não vê esta ficha.':ve?'Visível para o aluno.':'Fora do período: o aluno não vê esta ficha agora.');
  const b=botao(oculta?'Mostrar ao aluno':'Ocultar do aluno',()=>{setWorkoutPlanVisibility(oculta);toast(oculta?'Ficha visível para o aluno.':'Ficha oculta para o aluno.')},oculta?'btn primary':'btn');
  b.setAttribute('aria-describedby','apCopyVisState');estado.id='apCopyVisState';caixa.append(estado,b);
  if(antigo)antigo.replaceWith(caixa);else{const nome=sec.querySelector('.workout-plan-selected');(nome?.closest('.ap-selected-plan-heading')||nome||sec.lastElementChild).after(caixa)}
 }
 if(folha)new MutationObserver(()=>botaoVisibilidade()).observe(folha,{childList:true,subtree:true});
 window.APCopiarTreino=Object.freeze({iniciarFicha,iniciarDia,sair,modo:()=>modo&&{...modo}});
 decorar();
})();

// Diagnóstico temporário da volta ao app (professor), sobre a 1.12.393 (390 + correções A, B e C). SÓ MEDE: não muda dados, telas,
// alarmes, descansos, cronômetros, notificações, envio das fichas nem Firebase. Os embrulhos repassam argumentos, retorno e erros.
// A cada volta ao app (desbloqueio) abre uma janela de 4 s e anota: quanto tempo cada etapa ocupou o processador (atualizar o banco,
// desenhar as telas, reagendar os alarmes, relógio, montar as fichas dos alunos online), se a ficha do dia estava aberta com treino em
// andamento (é quando a correção C reaproveita as fichas), as travadas (tarefas longas) com a etapa que estava rodando durante cada uma,
// o maior intervalo entre quadros da tela e em que momento o app nativo chamou o reagendamento dos alarmes. Guarda só números e nomes
// de telas na chave separada ap-diag-retorno-v2 (fora do banco e dos backups); "Apagar medições" a remove.
(function(){
 'use strict';
 if(window.APDiagRetorno)return;
 const CHAVE='ap-diag-retorno-v2',MAX=40,JANELA=4000;
 const ETAPAS=[['refresh','atualizar'],['render','desenhar'],['sync','alarmes'],['relogio','relógio'],['area','fichas']];
 let ep=null,timer=0,base=null,jaMediu=false,cInstalada=null;
 const longas=[],instalados=[],pilha=[];
 const agora=()=>performance.now(),arred=n=>Math.round(n*10)/10;
 function ler(){try{const v=JSON.parse(localStorage.getItem(CHAVE)||'{}');return{base:v.base&&typeof v.base==='object'?v.base:null,itens:Array.isArray(v.itens)?v.itens:[]}}catch(_){return{base:null,itens:[]}}}
 function gravar(dados){try{localStorage.setItem(CHAVE,JSON.stringify({base:dados.base,itens:dados.itens.slice(-MAX)}))}catch(_){}}
 function aviso(texto){try{if(typeof toast==='function')toast(texto)}catch(_){}}
 // Mesma regra da correção C (ficha do dia aberta e treino dela em andamento). Só lê; erro conta como "não".
 function emFoco(){
  try{
   const d=document.getElementById('workoutDayDialog');
   if(!d||!d.classList.contains('open'))return false;
   const p=currentWorkoutPlan(),dia=currentWorkoutDay();
   return !!p&&!!dia&&workoutRunning(p,dia)===true;
  }catch(_){return false}
 }
 function contexto(){
  const c={};
  try{c.tela=typeof currentScreen==='string'?currentScreen.slice(0,24):'?'}catch(_){c.tela='?'}
  try{const d=document.getElementById('workoutDayDialog');c.diaAberto=!!d&&d.classList.contains('open')}catch(_){c.diaAberto=false}
  c.foco=emFoco();
  try{c.rascunhos=Object.values(state.workoutDrafts||{}).filter(x=>x&&x.active===true).length}catch(_){}
  return c;
 }
 // Tempo próprio: cada trecho de tempo vai para a etapa mais interna em execução (desenhar dentro de atualizar conta como desenhar).
 function marcar(t){
  const e=ep;if(!e)return;
  const topo=pilha.length?pilha[pilha.length-1]:'';
  if(e.tm<t){if(topo){e.proprio[topo]=(e.proprio[topo]||0)+(t-e.tm);e.fatias.push([e.tm,t,topo])}}
  e.tm=t;
 }
 function abrir(motivo,ev){
  if(ep||document.hidden)return;
  const t=agora();
  ep={t0:t,tm:t,em:Date.now(),motivo,proprio:{},n:{},fatias:[],syncEm:[],areaN:0,areaFocoN:0,
   atrasoEvento:ev&&typeof ev.timeStamp==='number'&&ev.timeStamp>0&&ev.timeStamp<=t?arred(t-ev.timeStamp):null,
   ctx:contexto(),quadros:{ultimo:t,primeiro:null,maior:0,acima100:0}};
  const e=ep,q=e.quadros;
  const quadro=ts=>{
   if(ep!==e)return;
   const t=agora();
   if(q.primeiro===null)q.primeiro=arred(t-e.t0);
   const g=t-q.ultimo;if(g>q.maior)q.maior=g;if(g>100)q.acima100++;q.ultimo=t;
   if(t-e.t0<JANELA-50)requestAnimationFrame(quadro);
  };
  try{requestAnimationFrame(quadro)}catch(_){}
  timer=setTimeout(fechar,JANELA);
 }
 function medir(chave,original,ctx,args,extra){
  if(!ep)return original.apply(ctx,args);
  const e=ep,t=agora();
  if(extra)extra(e,t);
  marcar(t);pilha.push(chave);e.n[chave]=(e.n[chave]||0)+1;
  try{return original.apply(ctx,args)}
  finally{try{marcar(agora())}catch(_){}pilha.pop()}
 }
 function embrulhar(nome,chave,abre,extra){
  const original=window[nome];
  if(typeof original!=='function'||original.__apDiag)return;
  const nova=function(){
   if(abre)abrir('atualizar');
   if(pilha.indexOf(chave)>=0)return original.apply(this,arguments);
   return medir(chave,original,this,arguments,extra);
  };
  nova.__apDiag=true;
  window[nome]=nova;instalados.push(nome);
 }
 // Montagem das fichas online: embrulha por fora, depois da correção C (que instala no DOMContentLoaded). Mede o que a C faz:
 // com foco ela devolve a ficha guardada em ~0 ms; sem foco monta tudo.
 function embrulharArea(){
  const modelo=window.APStudentModel;
  if(!modelo||typeof modelo.makeArea!=='function'||modelo.makeArea.__apDiag)return;
  cInstalada=!!window.__apFocoNoTreino&&modelo.makeArea.__apFocoNoTreino===true;
  const original=modelo.makeArea;
  const makeArea=function(){
   if(pilha.indexOf('area')>=0)return original.apply(this,arguments);
   return medir('area',original,this,arguments,e=>{e.areaN++;if(emFoco())e.areaFocoN++});
  };
  makeArea.__apDiag=true;
  if(original.__apFocoNoTreino)makeArea.__apFocoNoTreino=true;
  window.APStudentModel=Object.freeze({...modelo,makeArea});
  instalados.push('makeArea');
 }
 function medirBanco(){
  const b={em:new Date().toISOString()};
  try{
   const bruto=localStorage.getItem(DB_KEY)||'null';
   b.bancoKB=Math.round(bruto.length/1024);
   const t=agora();JSON.parse(bruto);b.leituraMs=arred(agora()-t);
   let n=0,total=0,i=bruto.indexOf('"data:');
   while(i>=0){const f=bruto.indexOf('"',i+1);if(f<0)break;n++;total+=f-i;i=bruto.indexOf('"data:',f)}
   b.fotosNoBanco=n;b.fotosKB=Math.round(total/1024);
  }catch(_){b.erro='leitura falhou'}
  try{b.alunos=state.students.length;b.fichas=(state.workoutPlans||[]).length;b.treinosFeitos=(state.workoutExecutions||[]).length;b.aulas=state.lessons.length;b.historico=state.history.length}catch(_){}
  return b;
 }
 // Para cada travada, quanto dela cada etapa ocupou; o resto é trabalho não medido (varreduras periódicas, outros blocos, coleta de lixo).
 function travadas(e,fim){
  return longas.filter(x=>x[0]>=e.t0-100&&x[0]<=fim).map(([s,d])=>{
   const f=s+d,r={ms:Math.round(d)};let medido=0;
   for(const [a,b,k] of e.fatias){const o=Math.min(b,f)-Math.max(a,s);if(o>0){r[k]=(r[k]||0)+o;medido+=o}}
   for(const k in r)if(k!=='ms')r[k]=Math.round(r[k]);
   r.fora=Math.max(0,Math.round(d-medido));
   return r;
  });
 }
 function fechar(){
  clearTimeout(timer);const e=ep;if(!e)return;
  marcar(agora());ep=null;
  const fim=e.t0+JANELA,lt=travadas(e,fim);
  const item={em:new Date(e.em).toISOString(),motivo:e.motivo,ctx:e.ctx,atrasoEvento:e.atrasoEvento,
   ms:{},n:e.n,syncEm:e.syncEm,areaN:e.areaN,areaFocoN:e.areaFocoN,
   travadas:lt,travadaTotalMs:lt.reduce((a,b)=>a+b.ms,0),
   primeiroQuadroMs:e.quadros.primeiro,maiorIntervaloQuadroMs:Math.round(e.quadros.maior),quadrosAcima100:e.quadros.acima100};
  for(const [k] of ETAPAS)item.ms[k]=arred(e.proprio[k]||0);
  try{if(performance.memory)item.memoriaJsMB=Math.round(performance.memory.usedJSHeapSize/1048576)}catch(_){}
  const dados=ler();dados.itens.push(item);gravar(dados);
  if(!jaMediu){jaMediu=true;
   const fazer=()=>{base=medirBanco();const d=ler();d.base=base;gravar(d);resumo()};
   if(window.requestIdleCallback)requestIdleCallback(fazer,{timeout:8000});else setTimeout(fazer,2000);
  }
  resumo();
 }
 function mediana(v){v=v.filter(x=>typeof x==='number');if(!v.length)return null;const s=[...v].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:arred((s[m-1]+s[m])/2)}
 function versao(){
  try{const s=JSON.parse((window.Android||window.APWebPlatform)?.getUpdateStatus?.()||'{}');if(/^\d+\.\d+\.\d+$/.test(s.installedVersion||''))return s.installedVersion+'/'+s.installedSequence}catch(_){}
  return '?';
 }
 function linha(x,i){
  const c=x.ctx||{},p=[];
  p.push((i+1)+'. '+String(x.em).replace('T',' ').slice(11,19)+' · '+x.motivo+' · tela '+(c.tela||'?')+(c.diaAberto?' · ficha do dia aberta':'')+(c.foco?' · treino em andamento (C reaproveita)':''));
  p.push('   etapas: '+ETAPAS.map(([k,r])=>r+' '+(x.ms?.[k]??0)+' ms ('+((x.n||{})[k]||0)+'×)').join(' · '));
  p.push('   fichas montadas '+x.areaN+(x.areaN?' (com foco '+x.areaFocoN+')':'')+' · alarmes chamados em +'+(x.syncEm.length?x.syncEm.join(', +')+' ms':'—')+(x.atrasoEvento!==null?' · atraso do evento '+x.atrasoEvento+' ms':''));
  p.push('   tela: 1º quadro +'+(x.primeiroQuadroMs??'?')+' ms · maior intervalo '+x.maiorIntervaloQuadroMs+' ms · intervalos >100 ms: '+x.quadrosAcima100+(x.memoriaJsMB?' · memória JS '+x.memoriaJsMB+' MB':''));
  p.push('   travadas: '+(x.travadas.length?x.travadas.map(t=>t.ms+' ms ['+Object.entries(t).filter(([k,v])=>k!=='ms'&&v>0).map(([k,v])=>((ETAPAS.find(e=>e[0]===k)||[k,k==='fora'?'não medido':k])[1])+' '+v).join(', ')+']').join(' · '):'nenhuma')+' · total '+x.travadaTotalMs+' ms');
  return p.join('\n');
 }
 function relatorio(){
  const d=ler(),b=d.base||base,L=[];
  L.push('Diagnóstico da volta ao app — Agenda Personal (professor) — v2');
  L.push('Gerado: '+new Date().toISOString()+' · versão instalada '+versao());
  L.push('Aparelho: '+((navigator.userAgent.match(/Chrome\/[\d.]+/)||['Chrome ?'])[0])+' · núcleos '+(navigator.hardwareConcurrency||'?')+' · memória '+(navigator.deviceMemory||'?')+' GB');
  L.push('Correção C (foco no treino): '+(cInstalada===null?'não verificada':cInstalada?'instalada':'NÃO encontrada')+' · medidores: '+(instalados.join(', ')||'nenhum')+(window.PerformanceObserver?'':' · sem detecção de travadas'));
  if(b)L.push('Banco: '+b.bancoKB+' KB · leitura '+b.leituraMs+' ms · alunos '+b.alunos+' · fichas '+b.fichas+' · treinos feitos '+b.treinosFeitos+' · aulas '+b.aulas+' · histórico '+b.historico+' · fotos no banco '+b.fotosNoBanco+' ('+b.fotosKB+' KB)');
  else L.push('Banco: ainda não medido (use "Medir o banco agora").');
  L.push('Medições: '+d.itens.length);
  d.itens.forEach((x,i)=>{try{L.push(linha(x,i))}catch(_){L.push((i+1)+'. (medição ilegível)')}});
  const grupos=[['com treino em andamento',d.itens.filter(x=>x.ctx&&x.ctx.foco)],['sem treino em andamento',d.itens.filter(x=>!(x.ctx&&x.ctx.foco))]];
  for(const [nome,v] of grupos)if(v.length)L.push('Mediana '+nome+' ('+v.length+'): '+ETAPAS.map(([k,r])=>r+' '+mediana(v.map(x=>x.ms?.[k]))).join(' · ')+' · total travado '+mediana(v.map(x=>x.travadaTotalMs))+' · maior intervalo de quadro '+mediana(v.map(x=>x.maiorIntervaloQuadroMs))+' ms');
  L.push('Obs.: tempos do JavaScript da página. O trabalho nativo do Android ao voltar (faixa do cronômetro, vídeo, checagem de atualização) não aparece aqui; em "alarmes chamados em", * marca a chamada feita pelo app nativo (fora do atualizar): quanto mais tarde ela vem, mais o nativo trabalhou antes.');
  return L.join('\n');
 }
 function resumo(){
  const el=document.getElementById('apDiagRetornoResumo');if(!el)return;
  const d=ler(),u=d.itens[d.itens.length-1];
  el.textContent=d.itens.length?d.itens.length+' medições. Última: travado '+u.travadaTotalMs+' ms, maior intervalo de quadro '+u.maiorIntervaloQuadroMs+' ms.':'Nenhuma medição ainda. Com o treino do aluno aberto, bloqueie e desbloqueie o aparelho algumas vezes e volte aqui.';
 }
 function copiar(){
  const texto=relatorio(),campo=document.getElementById('apDiagRetornoTexto');
  campo.value=texto;
  const manual=()=>{campo.hidden=false;campo.focus();campo.select();aviso('Selecione e copie o texto abaixo.')};
  try{
   if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(texto).then(()=>aviso('Relatório copiado.'),manual);return}
  }catch(_){}
  try{campo.hidden=false;campo.select();if(document.execCommand('copy')){campo.hidden=true;aviso('Relatório copiado.');return}}catch(_){}
  manual();
 }
 function ui(){
  const menu=document.getElementById('screen-more');
  if(!menu||document.getElementById('apDiagRetorno'))return;
  const s=document.createElement('section');s.id='apDiagRetorno';s.setAttribute('aria-label','Diagnóstico da volta ao app');
  s.style.cssText='box-sizing:border-box;margin:8px 0 24px;padding:14px;border:1px solid var(--ac-line,var(--line,#4b2c58));border-radius:14px;background:var(--ac-surface,transparent);color:var(--ac-text,var(--text,inherit));font-size:.875rem;line-height:1.45';
  const t=document.createElement('strong');t.textContent='Diagnóstico da volta ao app (temporário)';
  const r=document.createElement('p');r.id='apDiagRetornoResumo';r.style.cssText='margin:6px 0 8px;color:var(--ac-muted,inherit)';
  const caixa=document.createElement('div');
  const campo=document.createElement('textarea');campo.id='apDiagRetornoTexto';campo.readOnly=true;campo.hidden=true;campo.rows=8;campo.style.cssText='box-sizing:border-box;width:100%;margin-top:10px;padding:8px;font-size:.75rem;border:1px solid var(--ac-line,var(--line,#4b2c58));border-radius:10px;background:transparent;color:inherit';
  const botao=(texto,acao)=>{const b=document.createElement('button');b.type='button';b.textContent=texto;b.style.cssText='min-height:44px;margin:6px 8px 0 0;padding:8px 14px;border:1px solid var(--ac-accent-border,var(--ac-accent,currentColor));border-radius:12px;background:transparent;color:inherit;font:inherit';b.addEventListener('click',acao);return b};
  caixa.append(
   botao('Copiar relatório',copiar),
   botao('Medir o banco agora',()=>{base=medirBanco();const d=ler();d.base=base;gravar(d);jaMediu=true;aviso('Banco medido: '+base.leituraMs+' ms.')}),
   botao('Apagar medições',()=>{try{localStorage.removeItem(CHAVE)}catch(_){}base=null;campo.hidden=true;resumo();aviso('Medições apagadas.')}));
  s.append(t,r,caixa,campo);menu.append(s);resumo();
 }
 function instalar(){
  embrulhar('refreshAgendaState','refresh',true);
  embrulhar('renderAll','render');
  // Só anota a hora de cada chamada: a 1ª vem do JavaScript (dentro de atualizar), a 2ª do app nativo ao voltar.
  embrulhar('syncNativeAlarms','sync',false,(e,t)=>{if(e.syncEm.length<6)e.syncEm.push(Math.round(t-e.t0)+(pilha.indexOf('refresh')>=0?'':'*'))});
  embrulhar('updateClock','relogio');
  embrulharArea();
  document.addEventListener('visibilitychange',ev=>{if(!document.hidden)abrir('desbloqueio',ev)},true);
  window.addEventListener('pageshow',ev=>{if(ev.persisted)abrir('pageshow',ev)});
  try{new PerformanceObserver(lista=>{for(const x of lista.getEntries())longas.push([x.startTime,x.duration]);if(longas.length>300)longas.splice(0,150)}).observe({entryTypes:['longtask']})}catch(_){}
  ui();
 }
 window.APDiagRetorno=Object.freeze({relatorio,lista:()=>ler().itens,instalados:()=>[...instalados],cInstalada:()=>cInstalada});
 if(document.readyState==='complete')setTimeout(instalar,0);else window.addEventListener('load',()=>setTimeout(instalar,0),{once:true});
})();

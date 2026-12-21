// Diagnóstico temporário do app do professor (substitui o cartão "Diagnóstico da volta ao app"). SÓ MEDE: não muda dados, telas, alarmes,
// descansos, cronômetros, notificações, envio das fichas nem Firebase. Os embrulhos repassam argumentos, retorno e erros.
// - Volta ao app: a mesma medição de antes (janela de 4 s por desbloqueio, chave ap-diag-retorno-v2, que continua valendo).
// - App todo: tempo para abrir cada tela, toques lentos, travadas (com a tela e a etapa) e erros de JavaScript, em qualquer tela.
// - Anotar: o Tiago escreve o que precisa ou o que aconteceu; a anotação guarda junto os últimos passos (telas, botões, tempos).
// - Pausar: nada é medido até retomar; a escolha vale também depois de fechar o app. Anotar continua funcionando.
// Guarda números, nomes de telas e de funções do app, e o texto que o próprio Tiago escrever. Nunca lê texto da tela nem nomes de alunos.
// Tudo fica na chave ap-diag-app-v1, fora do banco e dos backups, e só sai do aparelho por "Copiar relatório".
(function(){
 'use strict';
 if(window.APDiagApp)return;
 const CHAVE='ap-diag-retorno-v2',APP='ap-diag-app-v1',MAX=40,JANELA=4000,LENTO=200,MAXPASSOS=30,MAXNOTAS=30,MAXNOTA=600;
 const ETAPAS=[['refresh','atualizar'],['render','desenhar'],['sync','alarmes'],['relogio','relógio'],['area','fichas']];
 let ep=null,timer=0,base=null,jaMediu=false,cInstalada=null,tm=0,ligado=true,sujo=false,abrindo=false,obsLonga=null,obsToque=null;
 const fatias=[],longas=[],instalados=[],pilha=[],toques=[];
 const agora=()=>performance.now(),arred=n=>Math.round(n*10)/10;
 const objeto=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},lista=v=>Array.isArray(v)?v:[];
 function ler(){try{const v=objeto(JSON.parse(localStorage.getItem(CHAVE)||'{}'));return{base:v.base&&typeof v.base==='object'?v.base:null,itens:lista(v.itens)}}catch(_){return{base:null,itens:[]}}}
 function gravar(dados){try{localStorage.setItem(CHAVE,JSON.stringify({base:dados.base,itens:dados.itens.slice(-MAX)}))}catch(_){}}
 const novo=()=>({pausado:false,desde:new Date().toISOString(),telas:{},toques:0,lentos:{},travas:{},erros:[],passos:[],notas:[]});
 const D=(()=>{
  const d=novo();
  try{const v=objeto(JSON.parse(localStorage.getItem(APP)||'{}'));
   for(const k of ['telas','lentos','travas'])d[k]=objeto(v[k]);
   for(const k of ['erros','passos','notas'])d[k]=lista(v[k]).filter(x=>x&&typeof x==='object');
   d.pausado=v.pausado===true;d.toques=Number(v.toques)||0;if(typeof v.desde==='string')d.desde=v.desde;
  }catch(_){}
  return d;
 })();
 // Grava só quando o app sai da tela, quando o Mais abre, num erro novo ou numa ação do cartão: nunca durante o uso das telas.
 function guardar(){try{localStorage.setItem(APP,JSON.stringify(D));sujo=false;return true}catch(_){return false}}
 function aviso(texto){try{if(typeof toast==='function')toast(texto)}catch(_){}}
 const limpo=v=>typeof v==='string'&&/^[A-Za-z][A-Za-z_.-]{0,47}$/.test(v)?v:'';
 function telaAtual(){try{return limpo(currentScreen)||'?'}catch(_){return'?'}}
 function janela(){try{return limpo(dialogStack.length?dialogStack[dialogStack.length-1].id:'')}catch(_){return''}}
 function passo(tipo,nome,ms){const p={em:Date.now(),t:tipo,n:nome};if(typeof ms==='number')p.ms=Math.round(ms);D.passos.push(p);if(D.passos.length>MAXPASSOS)D.passos.splice(0,D.passos.length-MAXPASSOS);sujo=true;return p}
 function somar(grupo,nome,ms){
  if(!Object.prototype.hasOwnProperty.call(grupo,nome)&&Object.keys(grupo).length>=60)nome='outros';
  const g=grupo[nome]||(grupo[nome]={n:0,soma:0,max:0,lentos:0});
  g.n++;g.soma=arred(g.soma+ms);g.max=Math.max(g.max,Math.round(ms));if(ms>=LENTO)g.lentos++;sujo=true;return g;
 }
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
  const topo=pilha.length?pilha[pilha.length-1]:'';
  if(topo&&tm<t){
   fatias.push([tm,t,topo]);if(fatias.length>600)fatias.splice(0,300);
   if(ep)ep.proprio[topo]=(ep.proprio[topo]||0)+(t-Math.max(tm,ep.t0));
  }
  tm=t;
 }
 function abrir(motivo,ev){
  if(!ligado||ep||document.hidden)return;
  const t=agora();marcar(t);
  ep={t0:t,em:Date.now(),motivo,proprio:{},n:{},syncEm:[],areaN:0,areaFocoN:0,
   atrasoEvento:ev&&typeof ev.timeStamp==='number'&&ev.timeStamp>0&&ev.timeStamp<=t?arred(t-ev.timeStamp):null,
   ctx:contexto(),quadros:{ultimo:t,primeiro:null,maior:0,acima100:0}};
  const e=ep,q=e.quadros;
  const quadro=()=>{
   if(ep!==e)return;
   const t=agora();
   if(q.primeiro===null)q.primeiro=arred(t-e.t0);
   const g=t-q.ultimo;if(g>q.maior)q.maior=g;if(g>100)q.acima100++;q.ultimo=t;
   if(t-e.t0<JANELA-50)requestAnimationFrame(quadro);
  };
  try{requestAnimationFrame(quadro)}catch(_){}
  timer=setTimeout(fechar,JANELA);
  if(motivo!=='atualizar')passo('volta','voltou ao app');
 }
 function medir(chave,original,ctx,args,extra){
  if(!ligado)return original.apply(ctx,args);
  const e=ep,t=agora();
  if(e&&extra)extra(e,t);
  marcar(t);pilha.push(chave);if(e)e.n[chave]=(e.n[chave]||0)+1;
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
 // Abrir uma tela: do pedido até o quadro já desenhado (o que se percebe como espera).
 function embrulharTela(){
  const original=window.showScreen;
  if(typeof original!=='function'||original.__apDiag)return;
  const nova=function(pedido){
   if(!ligado||abrindo)return original.apply(this,arguments);
   const t=agora();abrindo=true;
   try{return original.apply(this,arguments)}
   finally{abrindo=false;try{
    const atual=telaAtual(),nome=typeof pedido==='string'&&pedido.indexOf(atual+'-')===0&&limpo(pedido)||atual,p=passo('tela',nome);
    requestAnimationFrame(()=>setTimeout(()=>{
     const ms=agora()-t;if(!ligado||document.hidden||ms>15000)return;
     p.ms=Math.round(ms);somar(D.telas,nome,ms);
     if(nome==='more'){guardar();resumo()}
    },0));
   }catch(_){}}
  };
  nova.__apDiag=true;window.showScreen=nova;instalados.push('showScreen');
 }
 // Nome do botão tocado: função do app, tela de destino ou id fixo. Nunca o texto do botão (pode ter nome de aluno).
 function nomeToque(alvo){
  const el=alvo&&alvo.closest?alvo.closest('[onclick],[data-screen],[data-close],button,a,input,select,label,summary'):null;
  if(!el)return'área da tela';
  const f=/^\s*(?:return\s+)?([A-Za-z_$][\w$.]{0,47})\s*\(/.exec(el.getAttribute('onclick')||'');
  if(f&&f[1]!=='event.stopPropagation')return f[1];
  const d=el.dataset||{};
  if(limpo(d.screen))return'menu '+d.screen;
  if(limpo(d.close))return'fechar '+d.close;
  return limpo(el.id)||el.tagName.toLowerCase()+' em '+(janela()||telaAtual());
 }
 function aoTocar(ev){
  if(!ligado||!ev.isTrusted)return;
  try{
   if(ev.target&&ev.target.closest&&ev.target.closest('#apDiagApp'))return;
   D.toques++;toques.push([ev.timeStamp,passo('toque',nomeToque(ev.target))]);if(toques.length>20)toques.shift();
  }catch(_){}
 }
 function aoMedirToque(x){
  if(x.name!=='click')return;
  const t=toques.find(y=>Math.abs(y[0]-x.startTime)<1);if(!t||t[1].ms!==undefined)return;
  t[1].ms=Math.round(x.duration);sujo=true;
  if(x.duration>=LENTO)somar(D.lentos,t[1].n,x.duration);
 }
 // Quanto da travada cada etapa ocupou; o resto é trabalho não medido.
 function repartir(s,d){
  const f=s+d,r={ms:Math.round(d)};let medido=0;
  for(const [a,b,k] of fatias){const o=Math.min(b,f)-Math.max(a,s);if(o>0){r[k]=(r[k]||0)+o;medido+=o}}
  for(const k in r)if(k!=='ms')r[k]=Math.round(r[k]);
  r.fora=Math.max(0,Math.round(d-medido));
  return r;
 }
 function aoTravar(x){
  longas.push([x.startTime,x.duration]);if(longas.length>300)longas.splice(0,150);
  const r=repartir(x.startTime,x.duration),j=janela(),g=somar(D.travas,telaAtual()+(j?' > '+j:''),x.duration);
  g.etapas=objeto(g.etapas);
  for(const k in r)if(k!=='ms'&&r[k]>0)g.etapas[k]=(g.etapas[k]||0)+r[k];
  if(x.duration>=LENTO)passo('travada',telaAtual(),x.duration);
 }
 // Só o tipo, o lugar e mensagens do próprio JavaScript; mensagens com dados entre aspas ou escritas pelo app ficam de fora.
 function aoErrar(erro,local){
  if(!ligado)return;
  try{
   const tipo=limpo(erro&&erro.name)||'erro';let msg='';
   if(/^(TypeError|ReferenceError|RangeError)$/.test(tipo)){
    const m=String(erro.message||''),lendo=/\((?:reading|setting) '([\w$]{1,40})'\)/.exec(m);
    msg=m.split(/["'`“‘(]/)[0].trim().slice(0,80)+(lendo?' ('+lendo[1]+')':'');
   }
   if(!local){const m=/:(\d+:\d+)\)?\s*$/m.exec(String(erro&&erro.stack||''));local=m?m[1]:'?'}
   const tela=telaAtual(),igual=D.erros.find(x=>x.tipo===tipo&&x.msg===msg&&x.local===local&&x.tela===tela);
   if(igual){igual.n++;igual.em=Date.now();sujo=true;return}
   D.erros.push({em:Date.now(),tipo,msg,local,tela,n:1});if(D.erros.length>20)D.erros.shift();
   passo('erro',tipo+' '+local);guardar();
  }catch(_){}
 }
 function observar(){
  const criar=(aoVer,opcoes)=>{try{const o=new PerformanceObserver(l=>{if(ligado)for(const x of l.getEntries())try{aoVer(x)}catch(_){}});o.observe(opcoes);return o}catch(_){return null}};
  if(!obsLonga)obsLonga=criar(aoTravar,{type:'longtask'});
  if(!obsToque)obsToque=criar(aoMedirToque,{type:'event',durationThreshold:16});
 }
 function pausar(sim){
  ligado=!sim;D.pausado=sim;
  if(sim){clearTimeout(timer);ep=null;for(const o of [obsLonga,obsToque])if(o)o.disconnect();obsLonga=obsToque=null;fatias.length=longas.length=toques.length=0}
  else{tm=agora();observar()}
  return guardar();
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
 function fechar(){
  clearTimeout(timer);const e=ep;if(!e)return;
  marcar(agora());ep=null;
  const fim=e.t0+JANELA,lt=longas.filter(x=>x[0]>=e.t0-100&&x[0]<=fim).map(([s,d])=>repartir(s,d));
  const item={em:new Date(e.em).toISOString(),motivo:e.motivo,ctx:e.ctx,atrasoEvento:e.atrasoEvento,
   ms:{},n:e.n,syncEm:e.syncEm,areaN:e.areaN,areaFocoN:e.areaFocoN,
   travadas:lt,travadaTotalMs:lt.reduce((a,b)=>a+b.ms,0),
   primeiroQuadroMs:e.quadros.primeiro,maiorIntervaloQuadroMs:Math.round(e.quadros.maior),quadrosAcima100:e.quadros.acima100};
  for(const [k] of ETAPAS)item.ms[k]=arred(e.proprio[k]||0);
  try{if(performance.memory)item.memoriaJsMB=Math.round(performance.memory.usedJSHeapSize/1048576)}catch(_){}
  const dados=ler();dados.itens.push(item);gravar(dados);
  if(!jaMediu){jaMediu=true;
   const fazer=()=>{if(!ligado)return;base=medirBanco();const d=ler();d.base=base;gravar(d);resumo()};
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
  p.push((i+1)+'. '+hora(x.em,true)+' · '+x.motivo+' · tela '+(c.tela||'?')+(c.diaAberto?' · ficha do dia aberta':'')+(c.foco?' · treino em andamento (C reaproveita)':''));
  p.push('   etapas: '+ETAPAS.map(([k,r])=>r+' '+(x.ms?.[k]??0)+' ms ('+((x.n||{})[k]||0)+'×)').join(' · '));
  p.push('   fichas montadas '+x.areaN+(x.areaN?' (com foco '+x.areaFocoN+')':'')+' · alarmes chamados em +'+(x.syncEm.length?x.syncEm.join(', +')+' ms':'—')+(x.atrasoEvento!==null?' · atraso do evento '+x.atrasoEvento+' ms':''));
  p.push('   tela: 1º quadro +'+(x.primeiroQuadroMs??'?')+' ms · maior intervalo '+x.maiorIntervaloQuadroMs+' ms · intervalos >100 ms: '+x.quadrosAcima100+(x.memoriaJsMB?' · memória JS '+x.memoriaJsMB+' MB':''));
  p.push('   travadas: '+(x.travadas.length?x.travadas.map(t=>t.ms+' ms ['+Object.entries(t).filter(([k,v])=>k!=='ms'&&v>0).map(([k,v])=>((ETAPAS.find(e=>e[0]===k)||[k,k==='fora'?'não medido':k])[1])+' '+v).join(', ')+']').join(' · '):'nenhuma')+' · total '+x.travadaTotalMs+' ms');
  return p.join('\n');
 }
 const etapa=k=>(ETAPAS.find(e=>e[0]===k)||[k,k==='fora'?'não medido':k])[1];
 const doisDig=n=>String(n).padStart(2,'0');
 function hora(ms,dia){const d=new Date(ms);return(dia?doisDig(d.getDate())+'/'+doisDig(d.getMonth()+1)+' ':'')+doisDig(d.getHours())+':'+doisDig(d.getMinutes())+(dia?'':':'+doisDig(d.getSeconds()))}
 function tabela(grupo,rotulo,extra){
  return Object.entries(grupo).sort((a,b)=>b[1].max-a[1].max).slice(0,20).map(([k,g])=>'   '+k+': '+g.n+rotulo+' · média '+Math.round(g.soma/g.n)+' ms · pior '+g.max+' ms'+(extra?extra(g):''));
 }
 function textoPasso(p){return hora(p.em)+' '+(p.t==='volta'?'':p.t+' ')+p.n+(p.ms!==undefined?' ('+p.ms+' ms)':'')}
 function relatorio(){
  const d=ler(),b=d.base||base,L=[];
  L.push('Diagnóstico do app — Agenda Personal (professor) — v3');
  L.push('Gerado: '+new Date().toISOString()+' · versão instalada '+versao()+' · medição '+(ligado?'ligada':'PAUSADA')+' · desde '+D.desde);
  L.push('Aparelho: '+((navigator.userAgent.match(/Chrome\/[\d.]+/)||['Chrome ?'])[0])+' · núcleos '+(navigator.hardwareConcurrency||'?')+' · memória '+(navigator.deviceMemory||'?')+' GB');
  L.push('Correção C (foco no treino): '+(cInstalada===null?'não verificada':cInstalada?'instalada':'NÃO encontrada')+' · medidores: '+(instalados.join(', ')||'nenhum')+(ligado&&!obsLonga?' · sem detecção de travadas':'')+(ligado&&!obsToque?' · sem tempo de toque':''));
  if(b)L.push('Banco: '+b.bancoKB+' KB · leitura '+b.leituraMs+' ms · alunos '+b.alunos+' · fichas '+b.fichas+' · treinos feitos '+b.treinosFeitos+' · aulas '+b.aulas+' · histórico '+b.historico+' · fotos no banco '+b.fotosNoBanco+' ('+b.fotosKB+' KB)');
  else L.push('Banco: ainda não medido (use "Medir o banco agora").');
  L.push('','ANOTAÇÕES DO TIAGO: '+D.notas.length);
  D.notas.forEach((n,i)=>{L.push((i+1)+'. '+hora(n.em,true)+' · versão '+n.versao+' · '+n.texto);L.push('   passos antes: '+(lista(n.passos).map(textoPasso).join(' › ')||'nenhum registrado'))});
  L.push('','TELAS (do pedido até aparecer):',...(tabela(D.telas,'×',g=>' · acima de '+LENTO+' ms: '+g.lentos)));
  L.push('TOQUES: '+D.toques+' no total. Lentos (a partir de '+LENTO+' ms):',...tabela(D.lentos,'×'));
  L.push('TRAVADAS por tela (a partir de 50 ms):',...tabela(D.travas,'×',g=>' · '+Object.entries(objeto(g.etapas)).sort((a,b)=>b[1]-a[1]).map(([k,v])=>etapa(k)+' '+v).join(', ')));
  L.push('ERROS: '+(D.erros.length?'':'nenhum'),...D.erros.map(x=>'   '+hora(x.em,true)+' · tela '+x.tela+' · '+x.tipo+(x.msg?': '+x.msg:'')+' · em '+x.local+' · '+x.n+'×'));
  const ult=d.itens.slice(-8);
  L.push('','VOLTAS AO APP: '+d.itens.length+(d.itens.length>ult.length?' (abaixo, as últimas '+ult.length+')':''));
  ult.forEach((x,i)=>{try{L.push(linha(x,d.itens.length-ult.length+i))}catch(_){L.push('(medição ilegível)')}});
  const grupos=[['com treino em andamento',d.itens.filter(x=>x&&x.ctx&&x.ctx.foco)],['sem treino em andamento',d.itens.filter(x=>x&&!(x.ctx&&x.ctx.foco))]];
  for(const [nome,v] of grupos)if(v.length)L.push('Mediana '+nome+' ('+v.length+'): '+ETAPAS.map(([k,r])=>r+' '+mediana(v.map(x=>x.ms?.[k]))).join(' · ')+' · total travado '+mediana(v.map(x=>x.travadaTotalMs))+' · maior intervalo de quadro '+mediana(v.map(x=>x.maiorIntervaloQuadroMs))+' ms');
  L.push('Obs.: só o JavaScript desta página. O trabalho nativo do Android e a tela de avaliações não aparecem. Em "alarmes chamados em", * marca a chamada do app nativo.');
  return L.join('\n');
 }
 const el=id=>document.getElementById(id);
 const NOMES={dashboard:'Início',today:'Hoje',week:'Semana',availability:'Horários livres',waitlist:'Lista de espera',makeup:'Reposições',students:'Alunos','students-presencial':'Alunos presenciais','students-online':'Alunos online',workouts:'Treinos',finance:'Financeiro',followup:'Acompanhamento',history:'Histórico',notices:'Avisos',settings:'Ajustes',more:'Mais'};
 function resumo(){
  if(!el('apDiagAppResumo'))return;
  const v=ler().itens.length,t=Object.values(D.travas).reduce((a,g)=>a+(g.n||0),0),pior=Object.entries(D.telas).sort((a,b)=>b[1].max-a[1].max)[0];
  const n=(q,um,mais)=>q+' '+(q===1?um:mais);
  el('apDiagAppEstado').textContent=ligado?'Medindo o app todo':'Pausado: nada está sendo medido';
  el('apDiagAppPausa').textContent=ligado?'Pausar':'Retomar';
  el('apDiagAppResumo').textContent=n(D.toques,'toque','toques')+' · '+n(t,'travada','travadas')+' · '+n(D.erros.length,'erro','erros')+' · '+n(v,'volta ao app','voltas ao app')+(pior?'. Tela mais demorada: '+(Object.prototype.hasOwnProperty.call(NOMES,pior[0])?NOMES[pior[0]]:pior[0])+', '+pior[1].max+' ms.':'.');
 }
 function copiar(){
  guardar();
  const texto=relatorio(),campo=el('apDiagAppTexto');
  campo.value=texto;
  const manual=()=>{campo.hidden=false;campo.focus();campo.select();aviso('Selecione e copie o texto abaixo.')};
  try{
   if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(texto).then(()=>aviso('Relatório copiado.'),manual);return}
  }catch(_){}
  try{campo.hidden=false;campo.select();if(document.execCommand('copy')){campo.hidden=true;aviso('Relatório copiado.');return}}catch(_){}
  manual();
 }
 function anotar(){
  const campo=el('apDiagAppNota'),texto=campo.value.trim().replace(/\s+/g,' ').slice(0,MAXNOTA);
  if(!texto){aviso('Escreva a anotação primeiro.');campo.focus();return}
  if(D.notas.length>=MAXNOTAS){aviso('Limite de '+MAXNOTAS+' anotações. Copie o relatório e apague as antigas.');return}
  D.notas.push({em:Date.now(),versao:versao(),texto,passos:D.passos.slice(-20).map(p=>({...p}))});
  if(!guardar()){D.notas.pop();aviso('Não foi possível guardar a anotação. Libere espaço no aparelho.');return}
  campo.value='';notas();aviso('Anotação registrada.');
 }
 const BORDA='1px solid var(--ac-line,var(--line,#4b2c58))';
 function botao(texto,acao,id){const b=document.createElement('button');b.type='button';b.textContent=texto;if(id)b.id=id;b.style.cssText='min-height:44px;padding:8px 14px;border:'+BORDA+';border-radius:12px;background:transparent;color:inherit;font:inherit';b.addEventListener('click',acao);return b}
 function notas(){
  const ul=el('apDiagAppNotas');ul.textContent='';ul.hidden=!D.notas.length;
  D.notas.slice().reverse().forEach(n=>{
   const li=document.createElement('li'),p=document.createElement('span'),x=botao('Apagar',()=>{const i=D.notas.indexOf(n);if(i<0)return;D.notas.splice(i,1);guardar();notas();aviso('Anotação apagada.')});
   li.style.cssText='display:flex;align-items:center;gap:12px;padding:8px 0;border-top:'+BORDA;
   p.style.cssText='flex:1;min-width:0;overflow-wrap:anywhere';p.textContent=hora(n.em,true)+' · '+n.texto;
   x.setAttribute('aria-label','Apagar anotação de '+hora(n.em,true));
   li.append(p,x);ul.append(li);
  });
 }
 function ui(){
  const menu=el('screen-more');
  if(!menu||el('apDiagApp'))return;
  const cria=(tag,id,css,texto)=>{const e=document.createElement(tag);if(id)e.id=id;if(css)e.style.cssText=css;if(texto)e.textContent=texto;return e};
  const s=cria('section','apDiagApp','box-sizing:border-box;margin:8px 0 24px;padding:16px;border:'+BORDA+';border-radius:14px;background:var(--ac-surface,transparent);color:var(--ac-text,var(--text,inherit));font-size:.875rem;line-height:1.45');
  s.setAttribute('aria-label','Diagnóstico do app');
  const topo=cria('div','','display:flex;align-items:center;gap:12px'),titulos=cria('div','','flex:1;min-width:0');
  const estado=cria('div','apDiagAppEstado','color:var(--ac-muted,inherit)');estado.setAttribute('role','status');
  titulos.append(cria('strong','','','Diagnóstico do app (temporário)'),estado);
  topo.append(titulos,botao('Pausar',()=>{const sim=ligado,ok=pausar(sim);resumo();aviso(!ok?'A escolha vale só até fechar o app: sem espaço para guardar.':sim?'Medição pausada.':'Medição retomada.')},'apDiagAppPausa'));
  const rotulo=cria('label','','display:block;margin:0 0 6px','O que você precisa ou o que aconteceu');rotulo.htmlFor='apDiagAppNota';
  const caixaTexto='box-sizing:border-box;width:100%;padding:10px;border:'+BORDA+';border-radius:12px;background:transparent;color:inherit;';
  const nota=cria('textarea','apDiagAppNota',caixaTexto+'font:inherit;font-size:1rem;resize:vertical');nota.rows=3;nota.maxLength=MAXNOTA;nota.placeholder='Ex.: travou quando abri a ficha';
  const salvar=botao('Registrar anotação',anotar,'apDiagAppAnotar');salvar.style.marginTop='8px';
  const ul=cria('ul','apDiagAppNotas','list-style:none;margin:12px 0 0;padding:0');
  const acoes=cria('div','','display:flex;flex-wrap:wrap;gap:8px;margin-top:16px');
  const campo=cria('textarea','apDiagAppTexto',caixaTexto+'margin-top:12px;font-size:.75rem');campo.readOnly=true;campo.hidden=true;campo.rows=8;campo.setAttribute('aria-label','Relatório do diagnóstico');
  acoes.append(
   botao('Copiar relatório',copiar),
   botao('Medir o banco agora',()=>{base=medirBanco();const d=ler();d.base=base;gravar(d);jaMediu=true;aviso('Banco medido: '+base.leituraMs+' ms.')}),
   botao('Apagar medições',()=>{
    try{localStorage.removeItem(CHAVE)}catch(_){}
    const {pausado,notas:n}=D;Object.assign(D,novo(),{pausado,notas:n});guardar();
    base=null;campo.hidden=true;campo.value='';resumo();aviso('Medições apagadas. As anotações ficaram.')}));
  s.append(topo,cria('p','apDiagAppResumo','margin:8px 0 16px;color:var(--ac-muted,inherit)'),rotulo,nota,salvar,ul,acoes,campo);
  menu.append(s);resumo();notas();
 }
 function instalar(){
  ligado=!D.pausado;
  embrulhar('refreshAgendaState','refresh',true);
  embrulhar('renderAll','render');
  // Só anota a hora de cada chamada: a 1ª vem do JavaScript (dentro de atualizar), a 2ª do app nativo ao voltar.
  embrulhar('syncNativeAlarms','sync',false,(e,t)=>{if(e.syncEm.length<6)e.syncEm.push(Math.round(t-e.t0)+(pilha.indexOf('refresh')>=0?'':'*'))});
  embrulhar('updateClock','relogio');
  embrulharTela();
  embrulharArea();
  document.addEventListener('visibilitychange',ev=>{if(!document.hidden)abrir('desbloqueio',ev);else if(sujo)guardar()},true);
  window.addEventListener('pageshow',ev=>{if(ev.persisted)abrir('pageshow',ev)});
  window.addEventListener('pagehide',()=>{if(sujo)guardar()});
  document.addEventListener('click',aoTocar,{capture:true,passive:true});
  window.addEventListener('error',ev=>aoErrar(ev.error,ev.lineno?ev.lineno+':'+ev.colno:''));
  window.addEventListener('unhandledrejection',ev=>aoErrar(ev.reason,''));
  if(ligado)observar();
  ui();
 }
 window.APDiagApp=Object.freeze({relatorio,lista:()=>ler().itens,dados:()=>JSON.parse(JSON.stringify(D)),ligado:()=>ligado,instalados:()=>[...instalados],cInstalada:()=>cInstalada});
 if(document.readyState==='complete')setTimeout(instalar,0);else window.addEventListener('load',()=>setTimeout(instalar,0),{once:true});
})();

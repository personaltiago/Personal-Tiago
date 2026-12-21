// Diagnóstico temporário do desbloqueio (professor). SÓ MEDE: não muda dados, telas, alarmes, descansos, cronômetros, notificações nem Firebase.
// Embrulha, sem alterar argumentos, retorno nem erros, as funções que rodam quando o app volta à tela e anota quanto tempo cada uma leva.
// Guarda só números (sem nomes, sem dados de aluno) na chave separada ap-diag-desbloqueio-v1; o botão "Apagar medições" a remove.
(function(){
 'use strict';
 if(window.APDiagDesbloqueio)return;
 const CHAVE='ap-diag-desbloqueio-v1',MAX=40,JANELA=4000;
 let ep=null,timer=0,base=null,jaMediu=false;const longas=[],instalados=[];
 const agora=()=>performance.now(),arred=n=>Math.round(n*10)/10;
 function ler(){try{const v=JSON.parse(localStorage.getItem(CHAVE)||'{}');return{base:v.base&&typeof v.base==='object'?v.base:null,itens:Array.isArray(v.itens)?v.itens:[]}}catch(_){return{base:null,itens:[]}}}
 function gravar(dados){try{localStorage.setItem(CHAVE,JSON.stringify({base:dados.base,itens:dados.itens.slice(-MAX)}))}catch(_){}}
 function aviso(texto){try{if(typeof toast==='function')toast(texto)}catch(_){}}
 function abrir(motivo){
  if(ep||document.hidden)return;
  ep={t0:agora(),em:Date.now(),motivo,refresh:0,refreshN:0,render:0,renderN:0,sync:0,syncN:0,relogio:0,relogioN:0};
  timer=setTimeout(fechar,JANELA);
 }
 function embrulhar(nome,chave,abre){
  const original=window[nome];
  if(typeof original!=='function'||original.__apDiag)return;
  let nivel=0;
  const nova=function(){
   if(abre)abrir('atualizar');
   const e=ep;
   if(!e||nivel>0)return original.apply(this,arguments);
   nivel++;const t=agora();
   try{return original.apply(this,arguments)}
   finally{nivel--;try{e[chave]+=agora()-t;e[chave+'N']++}catch(_){}}
  };
  nova.__apDiag=true;
  window[nome]=nova;instalados.push(nome);
 }
 // Leitura do banco medida UMA vez por abertura do app (ou sob demanda): é a mesma leitura que o app faz ao desbloquear, e fazê-la a cada
 // desbloqueio pioraria o que se quer medir.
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
  try{b.alunos=state.students.length;b.aulas=state.lessons.length;b.historico=state.history.length}catch(_){}
  return b;
 }
 function fechar(){
  clearTimeout(timer);const e=ep;ep=null;if(!e)return;
  const fim=e.t0+JANELA,lt=longas.filter(x=>x[0]>=e.t0-100&&x[0]<=fim).map(x=>Math.round(x[1]));
  const item={em:new Date(e.em).toISOString(),motivo:e.motivo,
   atualizarMs:arred(e.refresh),atualizarN:e.refreshN,desenharMs:arred(e.render),desenharN:e.renderN,
   alarmesMs:arred(e.sync),alarmesN:e.syncN,relogioMs:arred(e.relogio),relogioN:e.relogioN,
   travadas:lt,travadaTotalMs:lt.reduce((a,b)=>a+b,0)};
  try{if(performance.memory)item.memoriaJsMB=Math.round(performance.memory.usedJSHeapSize/1048576)}catch(_){}
  const dados=ler();dados.itens.push(item);
  if(!jaMediu){jaMediu=true;
   const medir=()=>{base=medirBanco();const d=ler();d.base=base;gravar(d);resumo()};
   if(window.requestIdleCallback)requestIdleCallback(medir,{timeout:8000});else setTimeout(medir,2000);
  }
  gravar(dados);resumo();
 }
 function mediana(v){if(!v.length)return null;const s=[...v].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:arred((s[m-1]+s[m])/2)}
 function relatorio(){
  const d=ler(),b=d.base||base,L=[];
  L.push('Diagnóstico do desbloqueio — Agenda Personal (professor)');
  L.push('Gerado: '+new Date().toISOString());
  L.push('Aparelho: '+((navigator.userAgent.match(/Chrome\/[\d.]+/)||['Chrome ?'])[0])+' · núcleos '+(navigator.hardwareConcurrency||'?')+' · memória '+(navigator.deviceMemory||'?')+' GB');
  L.push('Medidores ativos: '+(instalados.join(', ')||'nenhum')+(window.PerformanceObserver?'':' · sem detecção de travadas'));
  if(b)L.push('Banco: '+b.bancoKB+' KB · leitura e conversão '+b.leituraMs+' ms · alunos '+b.alunos+' · aulas '+b.aulas+' · histórico '+b.historico+' · fotos dentro do banco '+b.fotosNoBanco+' ('+b.fotosKB+' KB)');
  else L.push('Banco: ainda não medido (use "Medir o banco agora").');
  L.push('Medições: '+d.itens.length);
  d.itens.forEach((x,i)=>L.push((i+1)+'. '+x.em.replace('T',' ').slice(0,19)+'Z · '+x.motivo+' · atualizar '+x.atualizarMs+' ms ('+x.atualizarN+'×) · desenhar telas '+x.desenharMs+' ms ('+x.desenharN+'×) · alarmes '+x.alarmesMs+' ms ('+x.alarmesN+'×) · relógio '+x.relogioMs+' ms · travadas '+(x.travadas.length?x.travadas.join('+')+' ms':'nenhuma')+' · total travado '+x.travadaTotalMs+' ms'+(x.memoriaJsMB?' · memória JS '+x.memoriaJsMB+' MB':'')));
  if(d.itens.length){
   L.push('Mediana: atualizar '+mediana(d.itens.map(x=>x.atualizarMs))+' ms · desenhar '+mediana(d.itens.map(x=>x.desenharMs))+' ms · alarmes '+mediana(d.itens.map(x=>x.alarmesMs))+' ms · total travado '+mediana(d.itens.map(x=>x.travadaTotalMs))+' ms');
   L.push('Maior total travado: '+Math.max(...d.itens.map(x=>x.travadaTotalMs))+' ms');
  }
  L.push('Obs.: tempos medidos no JavaScript da página. O trabalho nativo do Android ao voltar à tela (faixa do cronômetro, checagem de atualização) não entra aqui.');
  return L.join('\n');
 }
 function resumo(){
  const el=document.getElementById('apDiagResumo');if(!el)return;
  const d=ler(),u=d.itens[d.itens.length-1];
  el.textContent=d.itens.length?d.itens.length+' medições. Última: atualizar '+u.atualizarMs+' ms, travado '+u.travadaTotalMs+' ms.':'Nenhuma medição ainda. Bloqueie e desbloqueie o aparelho algumas vezes e volte aqui.';
 }
 function copiar(){
  const texto=relatorio(),campo=document.getElementById('apDiagTexto');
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
  if(!menu||document.getElementById('apDiagDesbloqueio'))return;
  const s=document.createElement('section');s.id='apDiagDesbloqueio';s.setAttribute('aria-label','Diagnóstico do desbloqueio');
  s.style.cssText='box-sizing:border-box;margin:8px 0 24px;padding:14px;border:1px solid var(--ac-line,var(--line,#4b2c58));border-radius:14px;background:var(--ac-surface,transparent);color:var(--ac-text,var(--text,inherit));font-size:.875rem;line-height:1.45';
  const t=document.createElement('strong');t.textContent='Diagnóstico do desbloqueio (temporário)';
  const r=document.createElement('p');r.id='apDiagResumo';r.style.cssText='margin:6px 0 8px;color:var(--ac-muted,inherit)';
  const caixa=document.createElement('div');
  const campo=document.createElement('textarea');campo.id='apDiagTexto';campo.readOnly=true;campo.hidden=true;campo.rows=8;campo.style.cssText='box-sizing:border-box;width:100%;margin-top:10px;padding:8px;font-size:.75rem;border:1px solid var(--ac-line,var(--line,#4b2c58));border-radius:10px;background:transparent;color:inherit';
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
  embrulhar('syncNativeAlarms','sync');
  embrulhar('updateClock','relogio');
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)abrir('desbloqueio')},true);
  window.addEventListener('pageshow',event=>{if(event.persisted)abrir('pageshow')});
  try{new PerformanceObserver(lista=>{for(const x of lista.getEntries())longas.push([x.startTime,x.duration]);if(longas.length>300)longas.splice(0,150)}).observe({entryTypes:['longtask']})}catch(_){}
  ui();
 }
 window.APDiagDesbloqueio=Object.freeze({relatorio,lista:()=>ler().itens,instalados:()=>[...instalados]});
 if(document.readyState==='complete')setTimeout(instalar,0);else window.addEventListener('load',()=>setTimeout(instalar,0),{once:true});
})();

'use strict';

// Gera o pacote 1.12.327 / 433 (sem assinatura) a partir da referência 1.12.326 / 432.
//
// Pedido (Tiago, chat, 01/12/2026 06:41), sobre o treino em dupla do 1.12.325: em vez de "Aluno 1" e "Aluno 2", poder pôr o
// nome dos dois alunos, que aparece nos botões de intervalo e nas faixas de contagem, "assim é mais fácil de eu não me
// confundir". Os nomes não precisam ficar gravados: a cada treino ele escreve os dois (e pode inverter).
//
// O que muda (professor.html; só os dois blocos da dupla, ap-treino-dupla e ap-treino-dupla-css):
//  - Tocar em "Dupla" abre "Treino em dupla" com dois campos de nome (o primeiro já vem com o primeiro nome do aluno da ficha,
//    que dá para trocar) e "Ativar dupla". Com a dupla ligada, o botão mostra "Dupla: Ana e Bia" e abre a mesma janela para
//    trocar os nomes ou "Desligar dupla". Nome em branco continua "Aluno 1"/"Aluno 2".
//  - Os nomes aparecem nos botões de intervalo ("◷ Ana: 60s"), nas duas faixas de contagem e no aviso do Android do segundo
//    aluno ("Bia · <exercício>").
//  - A dupla e os nomes valem só para o treino em andamento: ao iniciar um treino, a dupla começa desligada e sem nomes
//    (antes, a dupla ligada ficava gravada no aparelho de um treino para o outro).
//  - A faixa de contagem do segundo aluno ganha a mesma alça de arrastar da faixa do primeiro (posição guardada só na sessão).
//  - O aviso do Android do PRIMEIRO aluno continua com o nome do aluno da ficha: ele vem do intervalo de sempre
//    (saveWorkoutRest), que esta versão não toca.
// Não muda o intervalo de sempre, o app do aluno, cronômetros nem notificações de aula.
//
// Uso: node tools/gerar-dupla-com-nomes-1.12.327.cjs [pacote-1.12.326.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.327';
const SEQUENCE = 433;
const TITLE = 'Treino em dupla com os nomes dos alunos';
const SUMMARY = 'No treino em dupla, você escreve o nome dos dois alunos e eles aparecem nos botões de intervalo e nas contagens, no lugar de Aluno 1 e Aluno 2.';
const NOTES = 'Treino em dupla com nomes: ao tocar em "Dupla", escreva o nome dos dois alunos (o primeiro já vem com o nome do aluno da ficha). Os nomes aparecem nos botões de intervalo de cada exercício, nas duas contagens e no aviso do Android do segundo aluno. Para trocar os nomes ou desligar a dupla, toque no botão "Dupla" de novo.\n\n'
  + 'Os nomes valem só para o treino em andamento: ao iniciar outro treino, a dupla começa desligada.\n\n'
  + 'O aviso na tela bloqueada do primeiro aluno continua com o nome do aluno da ficha. Inclui tudo do 1.12.326 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200, 'resumo: ' + SUMMARY.length);
assert.ok(NOTES.length <= 4000, 'notas: ' + NOTES.length);

const JS = `<script id="ap-treino-dupla">(function(){
'use strict';
// Treino em dupla (1.12.325; nomes em 1.12.327). Primeiro aluno = o intervalo de sempre (state.workoutRest, vaga nativa
// "workout-rest"). Segundo aluno = a segunda vaga nativa do APK ("student-workout-rest", Android.startStudentRest).
// A dupla e os nomes valem só para o treino em andamento (zerados ao iniciar um treino).
const DUPLA='ap_treino_dupla_v2',INTERVALO='ap_treino_dupla_rest_v1';
let ativo=false,rest=null,fimEm=0,nomes={1:'',2:''};
try{localStorage.removeItem('ap_treino_dupla_v1')}catch(_){}
try{const d=JSON.parse(localStorage.getItem(DUPLA)||'null');if(d&&d.ativo===true){ativo=true;nomes={1:String(d.nomes?.[1]||'').slice(0,24),2:String(d.nomes?.[2]||'').slice(0,24)}}}catch(_){}
try{const r=JSON.parse(localStorage.getItem(INTERVALO)||'null');if(r&&Number.isFinite(r.endAt)&&r.endAt+60000>Date.now())rest=r}catch(_){}
function rotulo(n){return nomes[n]||'Aluno '+n}
function guardarDupla(){try{ativo?localStorage.setItem(DUPLA,JSON.stringify({ativo:true,nomes})):localStorage.removeItem(DUPLA)}catch(_){}}
function guardar(){try{rest?localStorage.setItem(INTERVALO,JSON.stringify(rest)):localStorage.removeItem(INTERVALO)}catch(_){}}
function android(){try{return window.Android||null}catch(_){return null}}
function nativo(){const a=android();if(!a||typeof a.startStudentRest!=='function')return false;try{return window.APTimerCompatibility?.legacy?.()!==true}catch(_){return false}}
function cancelarNativo(r){if(!r?.native)return;try{android()?.cancelStudentRest?.(r.endAt)}catch(_){}}
const faixa=document.createElement('aside');faixa.id='apDuplaRest';faixa.className='ap-dupla-rest';faixa.hidden=true;faixa.setAttribute('aria-label','Intervalo do segundo aluno');
faixa.innerHTML='<button class="ap-rest-grip" type="button" aria-label="Arrastar a contagem do segundo aluno. Use também as setas do teclado."><svg viewBox="0 0 18 24" aria-hidden="true"><path d="M5 5h.01M12 5h.01M5 12h.01M12 12h.01M5 19h.01M12 19h.01" stroke-width="3.5"/></svg></button><span class="ap-dupla-rest-copy"><small></small><strong></strong></span><span class="ap-dupla-rest-time" role="timer"></span><button type="button" class="ap-dupla-rest-stop" aria-label="Encerrar o intervalo do segundo aluno">×</button>';
document.body.append(faixa);
// Arrastar a faixa do segundo aluno, como a do primeiro (mesma alça; posição guardada só nesta sessão do app).
let posicao=null,arrastando=null;
try{const p=JSON.parse(sessionStorage.getItem('ap_dupla_rest_position_v1')||'null');if(Number.isFinite(p?.x)&&Number.isFinite(p?.y))posicao=p}catch(_){}
function mover(x,y){const box=faixa.getBoundingClientRect(),w=box.width||286,h=box.height||64;posicao={x:Math.max(8,Math.min(x,Math.max(8,innerWidth-w-8))),y:Math.max(8,Math.min(y,Math.max(8,innerHeight-h-8)))};faixa.style.left=posicao.x+'px';faixa.style.top=posicao.y+'px';faixa.style.bottom='auto'}
function guardarPosicao(){try{if(posicao)sessionStorage.setItem('ap_dupla_rest_position_v1',JSON.stringify(posicao))}catch(_){}}
const alca=faixa.querySelector('.ap-rest-grip');
alca.addEventListener('pointerdown',e=>{if(e.button!==0)return;const box=faixa.getBoundingClientRect();arrastando={id:e.pointerId,x:e.clientX,y:e.clientY,left:box.left,top:box.top};alca.setPointerCapture(e.pointerId);e.preventDefault()});
alca.addEventListener('pointermove',e=>{if(!arrastando||e.pointerId!==arrastando.id)return;mover(arrastando.left+e.clientX-arrastando.x,arrastando.top+e.clientY-arrastando.y)});
for(const tipo of ['pointerup','pointercancel','lostpointercapture'])alca.addEventListener(tipo,()=>{arrastando=null;guardarPosicao()});
alca.addEventListener('keydown',e=>{const d={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];if(!d)return;e.preventDefault();const box=faixa.getBoundingClientRect();mover(box.left+d[0],box.top+d[1]);guardarPosicao()});
window.addEventListener('resize',()=>{if(posicao&&!faixa.hidden)mover(posicao.x,posicao.y)});
const quem=faixa.querySelector('small'),nome=faixa.querySelector('strong'),relogio=faixa.querySelector('.ap-dupla-rest-time');
faixa.querySelector('.ap-dupla-rest-stop').onclick=()=>{cancelarNativo(rest);rest=null;guardar();atualizar()};
// Janela "Treino em dupla": nomes dos dois alunos, ativar, salvar ou desligar.
const janela=document.createElement('div');janela.id='apDuplaDialog';janela.className='dialog';janela.setAttribute('role','dialog');janela.setAttribute('aria-modal','true');janela.setAttribute('aria-labelledby','apDuplaTitle');
janela.innerHTML='<div class="sheet workout-sheet"><div class="sheet-head"><h3 id="apDuplaTitle">Treino em dupla</h3><button class="close" type="button" data-dupla-fechar aria-label="Fechar">×</button></div>'
 +'<p class="note">Escreva o nome dos dois alunos. Eles aparecem nos botões de intervalo e nas contagens, e valem só para este treino.</p>'
 +'<form id="apDuplaForm"><label class="field"><span>Primeiro aluno</span><input id="apDuplaNome1" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="Aluno 1"></label>'
 +'<label class="field"><span>Segundo aluno</span><input id="apDuplaNome2" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="Aluno 2"></label>'
 +'<div class="workout-actions workout-form-footer"><button id="apDuplaSalvar" class="btn primary" type="submit">Ativar dupla</button><button id="apDuplaDesligar" class="btn" type="button">Desligar dupla</button></div></form></div>';
document.body.append(janela);
const campo1=janela.querySelector('#apDuplaNome1'),campo2=janela.querySelector('#apDuplaNome2'),salvar=janela.querySelector('#apDuplaSalvar'),desligar=janela.querySelector('#apDuplaDesligar');
function fechar(){try{closeDialog('apDuplaDialog')}catch(_){janela.classList.remove('open')}}
janela.querySelector('[data-dupla-fechar]').onclick=fechar;
function primeiroNomeDaFicha(){try{const p=currentWorkoutPlan();return String(studentById(p?.studentId)?.name||'').trim().split(/\\s+/)[0].slice(0,24)}catch(_){return ''}}
function abrir(){
 campo1.value=nomes[1]||(ativo?'':primeiroNomeDaFicha());campo2.value=nomes[2];
 salvar.textContent=ativo?'Salvar nomes':'Ativar dupla';desligar.hidden=!ativo;
 try{openDialog('apDuplaDialog')}catch(_){janela.classList.add('open')}
 setTimeout(()=>{try{(campo1.value?campo2:campo1).focus()}catch(_){}},60);
}
janela.querySelector('form').onsubmit=e=>{e.preventDefault();const era=ativo;
 nomes={1:campo1.value.trim().replace(/\\s+/g,' ').slice(0,24),2:campo2.value.trim().replace(/\\s+/g,' ').slice(0,24)};
 ativo=true;guardarDupla();fechar();decorar();atualizar();if(!era)toast('Treino em dupla: cada exercício tem o intervalo de '+rotulo(1)+' e de '+rotulo(2)+'.')};
desligar.onclick=()=>{ativo=false;nomes={1:'',2:''};guardarDupla();fechar();decorar();atualizar();toast('Treino em dupla desligado.')};
function som(){try{navigator.vibrate?.([300,150,300])}catch(_){}try{const C=window.AudioContext||window.webkitAudioContext,c=new C();c.resume();const o=c.createOscillator(),g=c.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.3);o.onended=()=>c.close()}catch(_){}}
function iniciar(exId){
 const p=currentWorkoutPlan(),day=currentWorkoutDay(),ex=day?.exercises.find(e=>e.id===exId);
 if(!p||!day||!ex||!workoutRunning(p,day))return toast('Inicie o treino para usar o intervalo.');
 const s=workoutRestDuration(ex.rest),seconds=Number.isInteger(s)&&s>=1&&s<=3600?s:60;
 cancelarNativo(rest);
 const r={endAt:Date.now()+seconds*1000,exercise:ex.name,seconds,native:false,notified:false,nome:rotulo(2)};
 if(nativo()){try{r.native=android().startStudentRest(r.endAt,(r.nome+' · '+ex.name).slice(0,200))===true}catch(_){r.native=false}}
 rest=r;fimEm=0;guardar();atualizar();
 if(!r.native&&window.Android)toast('Intervalo de '+r.nome+' contando no aplicativo. Mantenha-o aberto para ouvir o aviso.',5000);
}
function atualizar(){
 const etiqueta=document.querySelector('#apRestFloating .ap-rest-copy small');if(etiqueta)etiqueta.textContent=ativo?rotulo(1).toUpperCase():'INTERVALO';
 if(!rest){faixa.hidden=true;return}
 quem.textContent=String(rest.nome||rotulo(2)).toUpperCase();faixa.setAttribute('aria-label','Intervalo de '+(rest.nome||rotulo(2)));
 const falta=Math.max(0,Math.ceil((rest.endAt-Date.now())/1000));
 if(faixa.hidden&&posicao){faixa.hidden=false;mover(posicao.x,posicao.y)}
 if(falta>0){faixa.hidden=false;faixa.classList.remove('is-done');nome.textContent=rest.exercise;relogio.textContent=Math.floor(falta/60)+':'+String(falta%60).padStart(2,'0');return}
 if(!rest.notified){rest.notified=true;guardar();if(!rest.native)som()}
 if(!fimEm)fimEm=Date.now();
 if(Date.now()-fimEm>8000){rest=null;fimEm=0;guardar();faixa.hidden=true;return}
 faixa.hidden=false;faixa.classList.add('is-done');nome.textContent='Volta a treinar';relogio.textContent='0:00';
}
function decorar(){
 const root=document.getElementById('workoutDayContent');if(!root)return;
 const alternar=root.querySelector('[onclick="expandWorkoutExercises()"]');
 let botao=root.querySelector('.ap-dupla-toggle');
 if(alternar&&!botao){botao=document.createElement('button');botao.type='button';botao.className='btn ap-dupla-toggle';botao.onclick=abrir;alternar.after(botao)}
 if(botao){botao.textContent=!ativo?'Dupla':nomes[1]||nomes[2]?'Dupla: '+rotulo(1)+' e '+rotulo(2):'Dupla ativada';botao.classList.toggle('primary',ativo);botao.setAttribute('aria-pressed',String(ativo));botao.setAttribute('aria-haspopup','dialog')}
 for(const gatilho of root.querySelectorAll('.workout-rest-trigger[data-exercise-id]')){
  if(!gatilho.dataset.apDuplaRotulo)gatilho.dataset.apDuplaRotulo=gatilho.textContent;
  const original=gatilho.dataset.apDuplaRotulo;let linha=gatilho.parentElement?.classList.contains('ap-dupla-row')?gatilho.parentElement:null;
  if(ativo){
   gatilho.textContent=original.replace('Intervalo',rotulo(1));gatilho.setAttribute('aria-label','Intervalo de '+rotulo(1));
   if(!linha){linha=document.createElement('div');linha.className='ap-dupla-row';gatilho.before(linha);linha.append(gatilho);
    const b=document.createElement('button');b.type='button';b.className='btn ap-dupla-rest-trigger';const id=gatilho.dataset.exerciseId;b.onclick=()=>iniciar(id);linha.append(b)}
   const segundo=linha.querySelector('.ap-dupla-rest-trigger');segundo.textContent=original.replace('Intervalo',rotulo(2));segundo.setAttribute('aria-label','Intervalo de '+rotulo(2));
  }else if(linha){gatilho.textContent=original;gatilho.removeAttribute('aria-label');linha.replaceWith(gatilho)}
 }
}
const desenhar=renderWorkoutDay;renderWorkoutDay=function(...args){const r=desenhar.apply(this,args);decorar();return r};
const concluir=updateWorkoutExerciseCompletion;updateWorkoutExerciseCompletion=function(...args){const r=concluir.apply(this,args);decorar();return r};
// Novo treino: a dupla começa desligada e sem nomes.
const comecar=startWorkoutSession;startWorkoutSession=function(...args){ativo=false;nomes={1:'',2:''};guardarDupla();const r=comecar.apply(this,args);decorar();atualizar();return r};
window.APTreinoDupla=Object.freeze({active:()=>ativo,names:()=>({1:rotulo(1),2:rotulo(2)}),rest:()=>rest?{...rest}:null,start:iniciar,open:abrir});
decorar();atualizar();setInterval(atualizar,500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)atualizar()});
})();
</script>`;

function substituirUnico(texto, de, para, descricao) {
  const ocorrencias = texto.split(de).length - 1;
  if (ocorrencias !== 1) throw new Error(`esperava 1 ocorrência de "${descricao}", achei ${ocorrencias}`);
  return texto.split(de).join(para);
}

function corrigirProfessorHtml(html) {
  const ini = html.indexOf('<script id="ap-treino-dupla">');
  assert.ok(ini > 0 && html.indexOf('<script id="ap-treino-dupla">', ini + 1) < 0, 'bloco ap-treino-dupla único');
  const fim = html.indexOf('</script>', ini) + '</script>'.length;
  html = html.slice(0, ini) + JS + html.slice(fim);
  html = substituirUnico(html, 'gap:8px;padding:6px 6px 6px 40px;border:1px solid',
    'gap:4px;padding:6px;border:1px solid', 'espaço da alça na faixa do segundo aluno');
  html = substituirUnico(html, '.ap-dupla-rest-copy{flex:1;min-width:0}',
    '.ap-dupla-rest .ap-rest-grip{width:28px;min-height:48px;flex:none;margin:0;padding:0;border:0;border-radius:10px;background:0 0;color:inherit;cursor:grab;touch-action:none}.ap-dupla-rest .ap-rest-grip:active{cursor:grabbing}.ap-dupla-rest .ap-rest-grip svg{width:18px;height:22px;display:block;margin:auto;fill:none;stroke:currentColor;stroke-linecap:round}.ap-dupla-rest-copy{flex:1;min-width:0;padding-left:6px}', 'alça na faixa do segundo aluno');
  html = substituirUnico(html, '#workoutDayContent .ap-dupla-toggle{white-space:normal;min-height:44px}',
    '#workoutDayContent .ap-dupla-toggle{white-space:normal;min-height:44px;overflow-wrap:anywhere;line-height:1.3}', 'estilo do botão Dupla');
  return html;
}

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  return {
    ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES,
    update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'professor.html': corrigirProfessorHtml(base.files['professor.html']) },
  };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.326-Descanso-Aluno-Fora-Do-App-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.327-Dupla-Com-Nomes-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}

module.exports = { gerar, VERSION, SEQUENCE, JS };

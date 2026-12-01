'use strict';

// Gera o pacote 1.12.325 / 431 (sem assinatura) a partir da referência 1.12.324 / 430.
//
// Pedido (Tiago, chat, 30/11/2026 23:35): vai dar aula para alunos em dupla.
//  1. "Mostrar instruções" e "Ocultar instruções" viram um botão só, que alterna.
//  2. No professor, o treino sempre começa com as instruções ocultas.
//  3. O espaço que sobra vira o botão "Dupla". Com a dupla ativada, cada exercício tem dois intervalos: o do Aluno 1
//     e o do Aluno 2, iniciados separadamente; quem foi iniciado primeiro termina primeiro.
// Respostas dele (23:37): os dois fazem a mesma ficha; o tempo é o da ficha; o aviso é igual ao de hoje (som,
// vibração e aviso na tela bloqueada).
//
// Como (lido no código, não suposto):
//  - O intervalo de hoje (Aluno 1) continua exatamente como está: state.workoutRest + Android.startWorkoutRest
//    (vaga nativa "workout-rest"). Nada nele muda.
//  - O APK já tem uma segunda vaga nativa de intervalo, independente ("student-workout-rest",
//    Android.startStudentRest(deadline, texto) / cancelStudentRest(deadline)), com o mesmo receptor, som, vibração
//    e notificação "Intervalo encerrado" — e nenhuma página a usava. O Aluno 2 usa essa vaga, com o texto
//    "Aluno 2 · <exercício>". Sem a vaga (APK antigo ou ponte legada), conta no aplicativo com som e vibração.
//  - Na dupla, o intervalo automático ao marcar uma série fica desligado: ele reiniciaria o intervalo do Aluno 1 ao
//    marcar a série do outro aluno.
//
// Blocos de professor.html: ap-workout-instructions (botão único + começa oculto), ap-workout-corrections (sem
// intervalo automático na dupla), novos ap-treino-dupla-css e ap-treino-dupla. index.html não muda.
//
// Uso: node tools/gerar-treino-dupla-1.12.325.cjs [pacote-1.12.324.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.325';
const SEQUENCE = 431;
const TITLE = 'Treino em dupla: dois intervalos';
const SUMMARY = 'Novo botão Dupla no treino do professor: cada exercício ganha o intervalo do Aluno 1 e do Aluno 2, cada um com seu aviso. Instruções num botão só, começando ocultas.';
const NOTES = 'Treino em dupla: no treino do professor, o botão "Dupla" liga um segundo intervalo. Com ele ligado, cada exercício mostra "Aluno 1" e "Aluno 2"; cada um começa quando você toca e usa o tempo de intervalo da ficha. Quem foi iniciado primeiro termina primeiro, com o mesmo aviso de hoje (som, vibração e aviso na tela bloqueada). A contagem do Aluno 2 aparece numa faixa própria, acima da do Aluno 1, com um X para encerrar. Na dupla, marcar uma série não inicia o intervalo sozinho: use o botão do aluno certo.\n\n'
  + '"Mostrar instruções" e "Ocultar instruções" viraram um botão só, que alterna. No treino do professor, as instruções dos exercícios começam ocultas.\n\n'
  + 'O intervalo do Aluno 1 é o mesmo de antes. Não muda o app do aluno, login, Firebase, financeiro nem notificações de aula. Inclui tudo do 1.12.324 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200, 'resumo: ' + SUMMARY.length);
assert.ok(NOTES.length <= 4000, 'notas: ' + NOTES.length);

function substituirUnico(texto, de, para, descricao) {
  const ocorrencias = texto.split(de).length - 1;
  if (ocorrencias !== 1) throw new Error(`esperava 1 ocorrência de "${descricao}", achei ${ocorrencias}`);
  return texto.split(de).join(para);
}

const CSS = `<style id="ap-treino-dupla-css">#workoutDayContent .ap-instruction-bulk[hidden]{display:none!important}#workoutDayContent .ap-dupla-toggle{white-space:normal;min-height:44px}.ap-dupla-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin:0 0 10px}.ap-dupla-row>.workout-rest-trigger,.ap-dupla-row>.ap-dupla-rest-trigger{margin:0!important;width:100%;min-width:0;box-sizing:border-box;white-space:normal;overflow-wrap:anywhere;line-height:1.4}.ap-dupla-rest-trigger{text-align:left;padding:8px 9px;font-size:calc((.76rem) * var(--ap-ts,1));color:var(--ac-accent,#ddbbf3)}.ap-dupla-rest{position:fixed;z-index:2147483100;left:12px;bottom:calc(166px + env(safe-area-inset-bottom,0px));box-sizing:border-box;width:286px;max-width:calc(100vw - 24px);display:flex;align-items:center;gap:8px;padding:6px 6px 6px 40px;border:1px solid var(--ac-accent,var(--purple,#9cc72c));border-radius:18px;background:var(--ac-surface,var(--panel,#191b1e));color:var(--ac-text,var(--text,#f4f5f7));box-shadow:0 5px 18px #0004}.ap-dupla-rest[hidden]{display:none!important}.ap-dupla-rest-copy{flex:1;min-width:0}.ap-dupla-rest-copy small{display:block;font-size:10px;font-weight:700;letter-spacing:.05em;color:var(--ac-accent,var(--purple,#9cc72c))}.ap-dupla-rest-copy strong{display:block;font-size:12px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:500}.ap-dupla-rest-time{flex:none;font:700 24px/1.2 ui-monospace,monospace;font-variant-numeric:tabular-nums;color:var(--ac-accent,var(--purple,#9cc72c))}.ap-dupla-rest-stop{width:44px;min-height:48px;flex:none;border:0;background:0 0;color:inherit;font:inherit;font-size:24px;cursor:pointer}.ap-dupla-rest.is-done{border-width:2px}.ap-dupla-rest button:focus-visible{outline:2px solid var(--ac-accent,var(--purple));outline-offset:1px}@media print{.ap-dupla-rest,.ap-dupla-toggle,.ap-dupla-rest-trigger{display:none!important}}</style>`;

const JS = `<script id="ap-treino-dupla">(function(){
'use strict';
// Treino em dupla (1.12.325). Aluno 1 = o intervalo de sempre (state.workoutRest, vaga nativa "workout-rest").
// Aluno 2 = a segunda vaga nativa do APK ("student-workout-rest", Android.startStudentRest), independente da primeira.
const MODO='ap_treino_dupla_v1',INTERVALO='ap_treino_dupla_rest_v1';
let ativo=false,rest=null,fimEm=0;
try{ativo=localStorage.getItem(MODO)==='1'}catch(_){}
try{const r=JSON.parse(localStorage.getItem(INTERVALO)||'null');if(r&&Number.isFinite(r.endAt)&&r.endAt+60000>Date.now())rest=r}catch(_){}
function guardar(){try{rest?localStorage.setItem(INTERVALO,JSON.stringify(rest)):localStorage.removeItem(INTERVALO)}catch(_){}}
function android(){try{return window.Android||null}catch(_){return null}}
function nativo(){const a=android();if(!a||typeof a.startStudentRest!=='function')return false;try{return window.APTimerCompatibility?.legacy?.()!==true}catch(_){return false}}
function cancelarNativo(r){if(!r?.native)return;try{android()?.cancelStudentRest?.(r.endAt)}catch(_){}}
const faixa=document.createElement('aside');faixa.id='apDuplaRest';faixa.className='ap-dupla-rest';faixa.hidden=true;faixa.setAttribute('aria-label','Intervalo do aluno 2');
faixa.innerHTML='<span class="ap-dupla-rest-copy"><small>ALUNO 2</small><strong></strong></span><span class="ap-dupla-rest-time" role="timer"></span><button type="button" class="ap-dupla-rest-stop" aria-label="Encerrar o intervalo do aluno 2">×</button>';
document.body.append(faixa);
const nome=faixa.querySelector('strong'),relogio=faixa.querySelector('.ap-dupla-rest-time');
faixa.querySelector('button').onclick=()=>{cancelarNativo(rest);rest=null;guardar();atualizar()};
function som(){try{navigator.vibrate?.([300,150,300])}catch(_){}try{const C=window.AudioContext||window.webkitAudioContext,c=new C();c.resume();const o=c.createOscillator(),g=c.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.3);o.onended=()=>c.close()}catch(_){}}
function iniciar(exId){
 const p=currentWorkoutPlan(),day=currentWorkoutDay(),ex=day?.exercises.find(e=>e.id===exId);
 if(!p||!day||!ex||!workoutRunning(p,day))return toast('Inicie o treino para usar o intervalo.');
 const s=workoutRestDuration(ex.rest),seconds=Number.isInteger(s)&&s>=1&&s<=3600?s:60;
 cancelarNativo(rest);
 const r={endAt:Date.now()+seconds*1000,exercise:ex.name,seconds,native:false,notified:false};
 if(nativo()){try{r.native=android().startStudentRest(r.endAt,('Aluno 2 · '+ex.name).slice(0,200))===true}catch(_){r.native=false}}
 rest=r;fimEm=0;guardar();atualizar();
 if(!r.native&&window.Android)toast('Intervalo do aluno 2 contando no aplicativo. Mantenha-o aberto para ouvir o aviso.',5000);
}
function atualizar(){
 const etiqueta=document.querySelector('#apRestFloating .ap-rest-copy small');if(etiqueta)etiqueta.textContent=ativo?'ALUNO 1':'INTERVALO';
 if(!rest){faixa.hidden=true;return}
 const falta=Math.max(0,Math.ceil((rest.endAt-Date.now())/1000));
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
 if(alternar&&!botao){botao=document.createElement('button');botao.type='button';botao.className='btn ap-dupla-toggle';botao.onclick=()=>{ativo=!ativo;try{localStorage.setItem(MODO,ativo?'1':'0')}catch(_){}decorar();atualizar();toast(ativo?'Treino em dupla: cada exercício tem o intervalo do Aluno 1 e do Aluno 2.':'Treino em dupla desligado.')};alternar.after(botao)}
 if(botao){botao.textContent=ativo?'Dupla ativada':'Dupla';botao.classList.toggle('primary',ativo);botao.setAttribute('aria-pressed',String(ativo))}
 for(const gatilho of root.querySelectorAll('.workout-rest-trigger[data-exercise-id]')){
  if(!gatilho.dataset.apDuplaRotulo)gatilho.dataset.apDuplaRotulo=gatilho.textContent;
  const original=gatilho.dataset.apDuplaRotulo,linha=gatilho.parentElement?.classList.contains('ap-dupla-row')?gatilho.parentElement:null;
  if(ativo){
   gatilho.textContent=original.replace('Intervalo','Aluno 1');gatilho.setAttribute('aria-label','Intervalo do aluno 1');
   if(!linha){const nova=document.createElement('div');nova.className='ap-dupla-row';gatilho.before(nova);nova.append(gatilho);
    const b=document.createElement('button');b.type='button';b.className='btn ap-dupla-rest-trigger';b.textContent=original.replace('Intervalo','Aluno 2');b.setAttribute('aria-label','Intervalo do aluno 2');const id=gatilho.dataset.exerciseId;b.onclick=()=>iniciar(id);nova.append(b)}
  }else if(linha){gatilho.textContent=original;gatilho.removeAttribute('aria-label');linha.replaceWith(gatilho)}
 }
}
const desenhar=renderWorkoutDay;renderWorkoutDay=function(...args){const r=desenhar.apply(this,args);decorar();return r};
const concluir=updateWorkoutExerciseCompletion;updateWorkoutExerciseCompletion=function(...args){const r=concluir.apply(this,args);decorar();return r};
window.APTreinoDupla=Object.freeze({active:()=>ativo,rest:()=>rest?{...rest}:null,start:iniciar});
decorar();atualizar();setInterval(atualizar,500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)atualizar()});
})();
</script>`;

function corrigirProfessorHtml(html) {
  // 1 e 2: botão único de instruções, começando oculto (bloco ap-workout-instructions).
  html = substituirUnico(html,
    "function apply(button,box,expanded,key){visibility.set(key,expanded);button.setAttribute('aria-expanded',String(expanded));box.hidden=!expanded;}",
    "function apply(button,box,expanded,key){visibility.set(key,expanded);button.setAttribute('aria-expanded',String(expanded));box.hidden=!expanded;rotular();}\n"
    + "function aberto(){const root=document.getElementById('workoutDayContent');return !!root&&([...root.querySelectorAll('.ap-instruction-toggle')].some(b=>b.getAttribute('aria-expanded')==='true')||[...root.querySelectorAll('.biset-part details.workout-guidance')].some(d=>d.open))}\n"
    + "function rotular(){const root=document.getElementById('workoutDayContent'),button=root?.querySelector('[onclick=\"expandWorkoutExercises()\"]');if(!button)return;const open=aberto();button.textContent=open?'Ocultar instruções':'Mostrar instruções';button.setAttribute('aria-pressed',String(open));button.classList.add('ap-instruction-bulk')}",
    'ap-workout-instructions: apply');
  html = substituirUnico(html,
    "const key=identity(card.dataset.exerciseId);apply(button,box,visibility.get(key)??true,key);",
    "const key=identity(card.dataset.exerciseId);apply(button,box,visibility.get(key)??false,key);",
    'ap-workout-instructions: instruções começam ocultas');
  html = substituirUnico(html,
    "for(const [name,label] of [['expandWorkoutExercises','Mostrar instruções'],['collapseWorkoutExercises','Ocultar instruções']]){const button=root.querySelector('[onclick=\"'+name+'()\"]');if(button){button.textContent=label;button.classList.add('ap-instruction-bulk')}}",
    "rotular();{const button=root.querySelector('[onclick=\"collapseWorkoutExercises()\"]');if(button){button.hidden=true;button.classList.add('ap-instruction-bulk')}}",
    'ap-workout-instructions: botões em massa');
  html = substituirUnico(html,
    'window.expandWorkoutExercises=()=>all(true);window.collapseWorkoutExercises=()=>all(false);',
    'window.expandWorkoutExercises=()=>{all(!aberto());rotular()};window.collapseWorkoutExercises=()=>{all(false);rotular()};\n'
    + 'const startSession=startWorkoutSession;startWorkoutSession=function(...args){visibility.clear();return startSession.apply(this,args)};',
    'ap-workout-instructions: alternar e começar oculto');
  // 3: na dupla, marcar série não inicia o intervalo do Aluno 1 sozinho (bloco ap-workout-corrections).
  html = substituirUnico(html,
    " if(window.APTeacherFeatures?.enabled('autoRest')===false)return;",
    " if(window.APTeacherFeatures?.enabled('autoRest')===false)return;\n  if(window.APTreinoDupla?.active?.()===true)return;",
    'ap-workout-corrections: sem intervalo automático na dupla');
  // 4: blocos novos, no fim da página (depois de todos os outros, para envolver renderWorkoutDay por último).
  html = substituirUnico(html, '</body>', CSS + JS + '\n</body>', 'fim do body');
  return html;
}

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  return {
    ...base,
    version: VERSION,
    sequence: SEQUENCE,
    notes: NOTES,
    update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'professor.html': corrigirProfessorHtml(base.files['professor.html']) },
  };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.324-Treinos-Por-Dia-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.325-Treino-Em-Dupla-Para-Revisar.agenda.json'));
  const pkg = gerar(basePath);
  const json = JSON.stringify(pkg);
  fs.writeFileSync(destino, json);
  const crypto = require('node:crypto');
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'));
  console.log('bytes', json.length);
}

module.exports = { gerar, VERSION, SEQUENCE };

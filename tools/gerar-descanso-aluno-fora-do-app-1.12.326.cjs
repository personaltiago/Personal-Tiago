'use strict';

// Gera o pacote 1.12.326 / 432 (sem assinatura) a partir da referência 1.12.325 / 431.
//
// Pedido: issue #99 (aberta pelo ChatGPT a pedido do Tiago, 01/12/2026): "o som de término [do descanso] não toca ao sair do
// aplicativo e só toca ao voltar"; recuperar o aviso, inclusive com a tela bloqueada. A issue autoriza análise e PR em rascunho
// (não mesclar, assinar nem publicar).
//
// Causa (lida no código, não suposta): no app do aluno o fim do descanso é só JavaScript — ap-student-workout-audio olha o
// restUntil a cada 500 ms e toca o som quando ele passa. Com o app em segundo plano ou a tela bloqueada, o Android congela a
// página: o som só sai quando o aluno volta. Nenhum pacote (conferi todos os .agenda.json da main) jamais chamou o aviso nativo
// do aluno. O APK já tem esse aviso pronto e independente (Android.startStudentRest / cancelStudentRest, vaga
// "student-workout-rest": alarme exato, som de descanso, vibração e notificação "Intervalo encerrado" na tela bloqueada).
//
// O que muda (index.html, um bloco novo ap-student-rest-native, logo depois de ap-student-workout-audio; nada mais muda):
//  - Só no app Android do aluno (papel aluno, ponte com startStudentRest; fora da prévia do professor, que roda em iframe).
//  - Quando o app SAI da frente (tela bloqueada, outro app) com um descanso contando, agenda o aviso nativo para o fim dele e
//    marca o fim como já avisado, para o som do app não tocar atrasado quando o aluno voltar.
//  - Quando o app VOLTA antes do fim, cancela o aviso nativo e devolve o fim ao som do app (que toca normalmente na frente).
//    Assim nunca tocam os dois.
//  - Sem a ponte (APK antigo, iPhone, navegador): nada muda.
// Não muda o som escolhido pelo aluno, o descanso do professor, a dupla, cronômetros nem notificações de aula.
//
// Uso: node tools/gerar-descanso-aluno-fora-do-app-1.12.326.cjs [pacote-1.12.325.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.326';
const SEQUENCE = 432;
const TITLE = 'Descanso do aluno avisa fora do app';
const SUMMARY = 'No app Android do aluno, o fim do descanso agora avisa com o app em segundo plano ou a tela bloqueada (som, vibração e notificação), em vez de só ao voltar.';
const NOTES = 'Descanso do aluno fora do app: no aplicativo Android, se o aluno sair do app ou bloquear a tela durante o descanso, o fim dele agora toca na hora, com som, vibração e o aviso "Intervalo encerrado" na tela bloqueada. Antes, o som só saía quando ele voltava ao app.\n\n'
  + 'Com o app aberto, o fim do descanso continua com o som escolhido pelo aluno, como antes; os dois avisos nunca tocam juntos.\n\n'
  + 'Não muda o descanso do professor, o treino em dupla, cronômetros nem notificações de aula. Inclui tudo do 1.12.325 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200, 'resumo: ' + SUMMARY.length);
assert.ok(NOTES.length <= 4000, 'notas: ' + NOTES.length);

const JS = `<script id="ap-student-rest-native">(function(global){
 'use strict';
 // Descanso do aluno fora do app (1.12.326). O som do app (ap-student-workout-audio) só toca com a página na frente; ao sair
 // dela, quem avisa é o alarme nativo do APK (Android.startStudentRest, vaga "student-workout-rest"). Nunca os dois.
 const CHAVE='ap_student_rest_native_v1';
 function ponte(){try{const a=global.Android;return a&&typeof a.startStudentRest==='function'&&typeof a.cancelStudentRest==='function'?a:null}catch(_){return null}}
 function aluno(){try{return global.top===global&&global.__AP_STUDENT_CONTEXT?.role==='student'&&!!global.__AP_STUDENT_CONTEXT.storageId}catch(_){return false}}
 function lerAgendado(){try{const v=JSON.parse(global.localStorage.getItem(CHAVE)||'null');return v&&Number.isFinite(v.deadline)?v:null}catch(_){return null}}
 function gravarAgendado(v){try{v?global.localStorage.setItem(CHAVE,JSON.stringify(v)):global.localStorage.removeItem(CHAVE)}catch(_){}}
 function nomeDoExercicio(id){try{if(typeof exActiveId!=='undefined'&&id===exActiveId&&typeof exercisesFor==='function'){const e=exercisesFor(id)[exIndex];if(e?.name)return String(e.name).slice(0,120)}}catch(_){}return ''}
 function descansoAtivo(agora){
  let melhor=null;
  try{for(const [id,s] of Object.entries(exStore().active||{})){const fim=Number(s?.restUntil)||0;if(fim>agora+1500&&fim<=agora+3600000&&(!melhor||fim<melhor.fim))melhor={id,fim}}}catch(_){}
  return melhor;
 }
 function marcarFim(fim,avisado){
  // Marca (ou desmarca) o fim deste descanso como já avisado no registro de som do app, para ele não tocar atrasado.
  try{const dados=exStore();let mudou=false;
   for(const s of Object.values(dados.active||{})){if(Number(s?.restUntil)!==fim)continue;const cue=s.workoutAudioCue?.version===1?s.workoutAudioCue:{version:1,until:fim,start:true,end:false};
    if(cue.until===fim&&cue.end!==avisado){s.workoutAudioCue={...cue,until:fim,end:avisado};mudou=true}}
   if(mudou)exSave(dados);
  }catch(_){}
 }
 function sair(){
  const a=ponte();if(!a||!aluno())return;
  const agora=Date.now(),d=descansoAtivo(agora);if(!d)return;
  const anterior=lerAgendado();if(anterior?.deadline===d.fim)return;
  if(anterior)try{a.cancelStudentRest(anterior.deadline)}catch(_){}
  const nome=nomeDoExercicio(d.id),texto=nome?'Volte ao treino · '+nome:'Volte ao treino';
  let ok=false;try{ok=a.startStudentRest(d.fim,texto)===true}catch(_){ok=false}
  if(!ok){gravarAgendado(null);return}
  gravarAgendado({deadline:d.fim});marcarFim(d.fim,true);
 }
 function voltar(){
  const v=lerAgendado();if(!v)return;
  const a=ponte();
  if(v.deadline>Date.now()){try{a?.cancelStudentRest(v.deadline)}catch(_){}marcarFim(v.deadline,false)}
  gravarAgendado(null);
 }
 function mudouVisibilidade(){if(global.document.hidden)sair();else voltar()}
 // Captura na janela: roda antes do som do app (que escuta no document) ao voltar.
 global.addEventListener('visibilitychange',mudouVisibilidade,true);
 global.addEventListener('pagehide',sair);
 if(!global.document.hidden)voltar();
 global.APStudentRestNative=Object.freeze({agendado:()=>lerAgendado()});
})(window);
</script>`;

function substituirUnico(texto, de, para, descricao) {
  const ocorrencias = texto.split(de).length - 1;
  if (ocorrencias !== 1) throw new Error(`esperava 1 ocorrência de "${descricao}", achei ${ocorrencias}`);
  return texto.split(de).join(para);
}

function corrigirIndexHtml(html) {
  const fimAudio = " global.document.addEventListener('visibilitychange',tick);global.addEventListener('ap-student-ready',tick);setInterval(tick,500);\n})(window);\n</script>";
  return substituirUnico(html, fimAudio, fimAudio + JS, 'fim do bloco ap-student-workout-audio');
}

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  return {
    ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES,
    update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': corrigirIndexHtml(base.files['index.html']) },
  };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.325-Treino-Em-Dupla-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.326-Descanso-Aluno-Fora-Do-App-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}

module.exports = { gerar, VERSION, SEQUENCE, JS };

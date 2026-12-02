'use strict';

// Gera o pacote 1.12.331 / 437 (sem assinatura) a partir da referência 1.12.330 / 436.
//
// Pedido (Tiago, chat, 02/12/2026 06:58, aprovado às 06:59): na Evolução do aluno, tirar a parte de Fotos (as fotos vão pelo
// WhatsApp), puxar as medidas sem fotos e tirar "aquele negócio de exemplo" (a prévia com dados fictícios) — só informações reais.
//
// index.html, um bloco novo (ap-evolucao-sem-fotos, depois de ap-contato-professor):
//  - some a aba "Fotos" em Minha evolução e em Avaliações corporais (quem estiver nela volta ao Resumo);
//  - some a prévia visual com dados fictícios e os botões "Ver exemplo visual", na Evolução e nas Avaliações; sem dados, fica a
//    mensagem de que a evolução começa no primeiro treino;
//  - Medidas e Peso continuam abrindo as Avaliações corporais, que já puxam as medidas do professor (1.12.329).
// Não muda treino, descanso, login, financeiro, nem o que é salvo.
//
// Uso: node tools/gerar-evolucao-sem-fotos-1.12.331.cjs [pacote-1.12.330.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.331';
const SEQUENCE = 437;
const TITLE = 'Evolução do aluno sem fotos e sem exemplo';
const SUMMARY = 'A Evolução do aluno não mostra mais a aba Fotos nem a prévia com dados fictícios: só as informações reais.';
const NOTES = 'Na Evolução do aluno saiu a aba Fotos, tanto em Minha evolução quanto em Avaliações corporais. As fotos da avaliação ficam com o professor.\n\n'
  + 'Também saiu a prévia com dados fictícios e o botão "Ver exemplo visual". Agora aparecem só as informações reais do aluno. Sem nenhum treino registrado, aparece só o aviso de que a evolução começa no primeiro treino.\n\n'
  + 'Medidas e Peso continuam mostrando as avaliações que o professor salva. Não muda treino, descanso, login nem financeiro. Inclui tudo do 1.12.330 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);

const BLOCO = `<script id="ap-evolucao-sem-fotos">(function(){
'use strict';
// 1.12.331: Evolução do aluno sem aba Fotos e sem prévia com dados fictícios.
if(window.__AP_PUBLIC_REGISTER)return;
function ready(){
  if(typeof window.renderHistory!=='function'||typeof window.renderAssessments!=='function')return;
  // Prévia/exemplo nunca liga.
  try{evPreview=false}catch(e){}
  try{assDemo=false}catch(e){}
  window.evTogglePreview=function(){try{evPreview=false}catch(e){}};
  window.assToggleDemo=function(){try{assDemo=false}catch(e){};window.renderAssessments()};
  // Aba Fotos: nunca abre.
  const evChange=window.evChangeTab;
  window.evChangeTab=function(tab){if(tab==='fotos')tab='cargas';return evChange.call(this,tab)};
  const baseRender=window.renderAssessments;
  window.renderAssessments=function(...a){try{if(assTab==='fotos')assTab='resumo';assDemo=false}catch(e){}return baseRender.apply(this,a)};
  const baseHistory=window.renderHistory;
  window.renderHistory=function(...a){try{evPreview=false;if(evTab==='fotos')evTab='cargas'}catch(e){}return baseHistory.apply(this,a)};
  if(typeof window.assTabChange==='function'){const t=window.assTabChange;window.assTabChange=function(tab){return t.call(this,tab==='fotos'?'resumo':tab)}}
  const style=document.createElement('style');
  style.textContent='#historyScreen .ev-tabbar{grid-template-columns:1.05fr 1.25fr 1fr .9fr!important}#historyScreen [data-evtab="fotos"],#assessmentsScreen [data-asstab="fotos"],#historyContent [data-ev-preview],#historyContent .ev-sample-bar,#assessmentsScreen .ass-demo-label,#assessmentsScreen .ass-placeholder button[onclick^="assToggleDemo"]{display:none!important}';
  document.head.appendChild(style);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();</script>`;

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  const index = base.files['index.html'];
  const ini = index.indexOf('<script id="ap-contato-professor">');
  assert.ok(ini > 0, 'bloco ap-contato-professor não encontrado');
  const fim = index.indexOf('</script>', ini) + '</script>'.length;
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': index.slice(0, fim) + BLOCO + index.slice(fim) } };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.330-Contato-Professor-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.331-Evolucao-Sem-Fotos-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };

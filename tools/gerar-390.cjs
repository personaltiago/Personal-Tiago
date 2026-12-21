'use strict';
// Apenas o bloco ap-release-center. A lista de áreas do APK não cobre esse bloco.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const trocar = require('./retomada-389/trocar.cjs');
const ARQUIVO = 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const BASE = '2bea3389da7e8b023705927362fca0a1746b4a130fe8c158804a0fccf0d822b3';
function alterar(html) {
  const match = html.match(/<script id="ap-release-center">[\s\S]*?<\/script>/);
  assert(match);
  let bloco = match[0];
  function trecho(inicio,fim,novo) {
    const i=bloco.indexOf(inicio), j=bloco.indexOf(fim,i+inicio.length);
    assert(i>=0 && j>i, inicio);
    bloco=trocar(bloco,bloco.slice(i,j),novo);
  }
  trecho(' function history(uid){','\n',` const historyLimit=5;
 function history(uid){
  try{
   const raw=localStorage.getItem(prefix+uid);
   const list=raw===null?[]:JSON.parse(raw);
   if(!Array.isArray(list))return null;
   return list.filter(x=>x&&Number.isSafeInteger(x.sequence)&&x.sequence>0&&/^\\d+\\.\\d+\\.\\d+$/.test(x.version)&&Number.isFinite(x.recordedAt)&&x.recordedAt>0);
  }catch(_){return null}
 }`);
  trecho('  const entries=history(uid),label=', '\n }',`  const entries=history(uid);
  if(!entries)return; // Não gravar por cima de uma leitura indisponível.
  const label=installedLabel(current);
  const matches=x=>hash&&x.contentSha256?x.contentSha256===hash:sameLabel(x,label);
  const previous=(hash&&entries.find(x=>x.contentSha256===hash))||entries.find(matches);
  const entry={...label,notes:notes||previous?.notes||'',category:installed?.category||previous?.category,recordedAt:previous?.recordedAt||Date.now()};
  const identity=hash||previous?.contentSha256;
  if(identity)entry.contentSha256=identity;
  // A ativa vem primeiro mesmo se já constava no histórico antigo. Uma única
  // gravação substitui a lista. Nenhuma chave é removida antes de gravar.
  const kept=[entry,...entries.filter(x=>!matches(x))].slice(0,historyLimit);
  try{
   const value=JSON.stringify(kept);
   if(teacher()===uid&&value!==JSON.stringify(entries))localStorage.setItem(prefix+uid,value);
  }catch(_){/* A gravação é atômica. A próxima observação tenta novamente. */}`);
  bloco=trocar(bloco,'  const all=history(owner),hash=current.installedContentSha256;', '  const all=history(owner)||[],hash=current.installedContentSha256;');
  trecho("  const toggle=el('apReleaseHistoryToggle');","  el('apReleaseHistory').innerHTML",`  const entries=all.slice(0,historyLimit);
  const active=all.find(isActive);
  if(active&&!entries.includes(active))entries[historyLimit-1]=active;
`);
  trecho('Cada instalação confirmada aparece uma vez aqui.', '<div id="apReleaseHistory"></div>', 'Esta conta guarda até cinco registros neste aparelho, incluindo a versão em uso.');
  trecho("  const toggle=el('apReleaseHistoryToggle');","opener=document.activeElement;observe();","  ");
  assert(!/apReleaseHistoryToggle|apReleaseHistoryControl|Ver histórico completo|Recolher histórico/.test(bloco));
  return trocar(html,match[0],bloco);
}
function referencia(){
  const m=require('../equipe/canonico/manifesto.json');
  const passo=m.pacotes.find(p=>p.sha256===BASE);
  assert(passo);
  return require(path.join(lib.RAIZ,passo.arquivo));
}
function gerar(base){
  assert.equal(base.version,'1.12.389');
  assert.equal(base.sequence,495);
  assert.equal(lib.sha256(JSON.stringify(base)),BASE);
  return {...base,version:'1.12.390',sequence:496,
    files:{...base.files,'index.html':alterar(base.files['index.html'])},
    notes:'A Conferência guarda a versão em uso e até quatro instalações anteriores por conta neste aparelho. Os registros mais antigos são excluídos. A restauração da versão anterior continua disponível.',
    update:{category:'general',title:'Histórico de cinco instalações',summary:'A Conferência mantém até cinco registros por conta, incluindo a versão em uso.'}};
}
if(require.main===module){
  const m=require('../equipe/canonico/manifesto.json');
  assert.equal(m.referencia.sha256,BASE);
  assert.equal(m.referencia.proxima_versao_livre,'1.12.390');
  assert.equal(m.referencia.proxima_sequencia_livre,496);
  const json=JSON.stringify(gerar(lib.referenciaEfetiva(m)));
  fs.writeFileSync(path.join(lib.RAIZ,ARQUIVO),json,{flag:'wx'});
  console.log(ARQUIVO,lib.sha256(json),Buffer.byteLength(json));
}
module.exports={ARQUIVO,referencia,gerar};

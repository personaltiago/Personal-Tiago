'use strict';
// 1.12.367: remove o cartão Técnica e mantém a meta por série (+5 kg por carga).
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const VERSION='1.12.367',SEQUENCE=473;
const BASE_SHA='ca923577762e9f0189d06950b2368fdcb91fff21ec3a552fefe02a3ddd157648';
function gerar(basePath){
 const bruto=fs.readFileSync(basePath);
 assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'),BASE_SHA,'base 1.12.366 divergente');
 const {agendaSignature,...base}=JSON.parse(bruto); assert.equal(base.version,'1.12.366'); assert.equal(base.sequence,472);
 const files={...base.files}; let html=files['index.html'];
 const old='el("exTechniqueCard").hidden=!techniqueTitle;';
 assert.equal(html.split(old).length,2,'controle do cartão Técnica não encontrado uma vez');
 html=html.replace(old,'el("exTechniqueCard").hidden=true;');
 files['index.html']=html;
 return {...base,files,version:VERSION,sequence:SEQUENCE,notes:'Remove o cartão Técnica da execução do aluno. Mantém somente a meta de carga dentro do campo branco, calculada por série: carga atual + 5 kg (51 kg vira 56 kg; em pirâmide, cada série recebe +5 kg).',update:{category:'general',title:'Meta por série sem cartão Técnica',summary:'Remove Técnica e aplica +5 kg por carga registrada.'}};
}
if(require.main===module){const root=path.resolve(__dirname,'..');const base=path.join(root,'AgendaPersonal-1.12.366-Meta-De-Carga-Para-Revisar.agenda.json');const out=path.join(root,'AgendaPersonal-1.12.367-Meta-Por-Serie-Sem-Tecnica-Para-Revisar.agenda.json');fs.writeFileSync(out,JSON.stringify(gerar(base)),{flag:'wx'});console.log(out,crypto.createHash('sha256').update(fs.readFileSync(out)).digest('hex'));}
module.exports={gerar};

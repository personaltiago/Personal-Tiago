'use strict';
// Pedido de Tiago, 05/12/2026. Gera somente o candidato local para revisão.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const source=fs.readFileSync(path.join(root,'AgendaPersonal-1.12.340-Lista-De-Sons-Para-Revisar.agenda.json'));
assert.equal(crypto.createHash('sha256').update(source).digest('hex'),'0640a97499a7fb992eccf860b005c8d6a21a839a24d95d7cb49bd9f2e1148ea1');
const pkg=JSON.parse(source);assert.equal(pkg.sequence,446);
let html=pkg.files['index.html'];
function replace(anchor,value){assert.equal(html.split(anchor).length,2,anchor);html=html.replace(anchor,()=>value);}
replace('function summarize(client){',read('detalhes.js')+'\nfunction summarize(client){');
replace('lean:c?c.lean:null,circumference};','lean:c?c.lean:null,circumference,details:detailsFor(d,client)};');
replace('if(r.weight!==null)rec.weight=r.weight;', 'if(r.details)rec.details=r.details;\n    if(r.weight!==null)rec.weight=r.weight;');
const assets=Object.fromEntries(['relatorio-masculino','relatorio-feminino','botao-masculino','botao-feminino'].map(key=>[key,'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,key+'.webp')).toString('base64')]));
const api=require('../evolucao-compartilhar-revisao/evolucao-compartilhar.cjs');
for(const key of ['relatorio-feminino','botao-feminino'])assets[key]='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'referencias',key+'.png')).toString('base64');
const refs=Object.fromEntries(['resumo','medidas','medidas-jp3','peso','composicao'].map(key=>[key,'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'referencias',key+'.png')).toString('base64')]));
const refUi=read('referencia.js').replace('/* REF_ASSETS */ {}',()=>JSON.stringify(refs));
const ui=read('tela.js').replace('/* REFERENCE */',()=>refUi).replace('/* REPORT */',()=>read('arte.js')).replace('/* FACTORY */ null',()=>api.toString()).replace('/* ARTE */ {}',()=>JSON.stringify(assets));
replace('</body></html>','<style id="ap-evolucao-relatorio-css">'+read('tela.css')+'</style><script id="ap-evolucao-relatorio">'+ui+'</script></body></html>');
pkg.files['index.html']=html;delete pkg.agendaSignature;
Object.assign(pkg,{version:'1.12.341',sequence:447,notes:'A avaliação do aluno inclui as dobras do protocolo utilizado, os perímetros e os indicadores disponíveis. Escolha uma data e compartilhe o relatório em imagem.',update:{category:'general',title:'Evolução física e compartilhamento',summary:'Avaliação por data, protocolo de dobras e relatório em imagem.'}});
fs.writeFileSync(path.join(root,'AgendaPersonal-1.12.341-Evolucao-Fisica-Para-Revisar.agenda.json'),JSON.stringify(pkg));

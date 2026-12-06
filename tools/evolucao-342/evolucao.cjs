'use strict';
// Parte "Evolução física" do 1.12.342: aplica ao index.html do pacote as mudanças do rascunho #163 (ChatGPT, 05/12/2026),
// corrigidas (imagens em WebP e retocadas: ver referencias/retocar.py). Usada por tools/gerar-342.cjs.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
function aplicar(pkg){
let html=pkg.files['index.html'];
function replace(anchor,value){assert.equal(html.split(anchor).length,2,anchor);html=html.replace(anchor,()=>value);}
replace('function summarize(client){',read('detalhes.js')+'\nfunction summarize(client){');
replace('lean:c?c.lean:null,circumference};','lean:c?c.lean:null,circumference,details:detailsFor(d,client)};');
replace('if(r.weight!==null)rec.weight=r.weight;', 'if(r.details)rec.details=r.details;\n    if(r.weight!==null)rec.weight=r.weight;');
const assets=Object.fromEntries(['relatorio-masculino','relatorio-feminino','botao-masculino','botao-feminino'].map(key=>[key,'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,key+'.webp')).toString('base64')]));
const api=require('../evolucao-compartilhar-revisao/evolucao-compartilhar.cjs');
for(const key of ['relatorio-feminino','botao-feminino'])assets[key]='data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'referencias',key+'.webp')).toString('base64');
const refs=Object.fromEntries(['resumo','medidas','medidas-jp3','peso','composicao'].map(key=>[key,'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'referencias',key+'.webp')).toString('base64')]));
const refUi=read('referencia.js').replace('/* REF_ASSETS */ {}',()=>JSON.stringify(refs));
const ui=read('tela.js').replace('/* REFERENCE */',()=>refUi).replace('/* REPORT */',()=>read('arte.js')).replace('/* FACTORY */ null',()=>api.toString()).replace('/* ARTE */ {}',()=>JSON.stringify(assets));
replace('</body></html>','<style id="ap-evolucao-relatorio-css">'+read('tela.css')+'</style><script id="ap-evolucao-relatorio">'+ui+'</script></body></html>');
pkg.files['index.html']=html;
}
module.exports={aplicar};

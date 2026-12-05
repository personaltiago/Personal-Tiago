'use strict';
const assert=require('node:assert/strict');
const api=require('./evolucao-compartilhar.cjs')();
const sample={
  "date": "2025-01-10",
  "protocol": 7,
  "weight": 71.2,
  "fatPercent": 22.4,
  "fatMass": 15.9,
  "leanMass": 55.3,
  "bmi": 24.1,
  "whr": 0.82,
  "foldSum": 104,
  "folds": {
    "tricipital": 14,
    "subescapular": 16,
    "suprailiaca": 17,
    "peitoral": 10,
    "axilarMedia": 12,
    "abdominal": 20,
    "coxa": 15
  },
  "girths": {
    "pescoco": 34,
    "ombro": 105,
    "torax": 92,
    "bracoE": 30,
    "bracoD": 31,
    "cintura": 76,
    "abdomen": 81,
    "quadril": 93,
    "coxaE": 54,
    "coxaD": 55,
    "panturrilhaE": 35,
    "panturrilhaD": 36
  },
  "telefone": "PRIVATE_MARKER",
  "nome": "PRIVATE_MARKER",
  "uid": "PRIVATE_MARKER"
};
(async()=>{
 const m=api.model(sample,{model:'feminino',accent:'#B055CC'});
 assert.equal(m.folds.length,7);assert.equal(m.girths.length,12);
 assert.ok(!JSON.stringify(m).includes('PRIVATE_MARKER'));
 assert.equal(m.accent,'#B055CC');assert.equal(m.female,true);
 assert.equal(api.model({...sample,weight:null,fatPercent:0},{accent:'invalid'}).fatPercent,0);
 assert.equal(api.model({...sample,weight:'71.2'},{}).weight,null);
 assert.equal(api.model({protocol:3,folds:{tricipital:1,coxa:2,subescapular:3}},{}).folds.length,3);
 assert.equal(api.model(null,{}),null);assert.equal(api.fmt(null,'kg'),'—');assert.equal(api.fmt(12.4,'kg'),'12,4 kg');
 let calls=[];const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillText(s){calls.push(s)},drawImage(){}},{get(t,k){return k in t?t[k]:()=>{}}});
 const canvas={getContext:()=>ctx};api.render(canvas,m,{logo:{width:100,height:100},butterfly:{width:100,height:100}});
 assert.equal(canvas.width,1080);assert.equal(canvas.height,1620);assert.ok(calls.includes('Tiago'));assert.ok(!calls.some(s=>/PRIVATE_MARKER|Compartilhar/.test(s)));
 assert.throws(()=>api.render(canvas,m,{logo:{width:1,height:1}}));
 assert.equal(await api.share({}, {canShare:()=>true,share:async()=>{}}),'enviado');
 assert.equal(await api.share({}, {canShare:()=>true,share:async()=>{throw {name:'AbortError'}}}),'cancelado');
 assert.equal(await api.share({}, {canShare:()=>false}),'salvar');
 console.log('Testes isolados de contrato: OK (não substituem Chrome nem regressão oficial).');
})().catch(e=>{console.error(e);process.exitCode=1});

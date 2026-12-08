'use strict';
// Procedimento administrativo de apagar o login (firebase/admin/apagar-conta-aluno.cjs). Só a lógica de decisão;
// não há emulador de Authentication aqui. Dados fictícios.
const test=require('node:test');const assert=require('node:assert/strict');const path=require('node:path');
const {decide,checkProject,TEACHER,PROJECT}=require(path.resolve(__dirname,'../../../firebase/admin/apagar-conta-aluno.cjs'));
const ok={etapa:'concluida',professorId:TEACHER,concluidaEm:'2026-10-01T00:00:00Z'};const uid='uidFicticio123';
test('só libera depois da exclusão concluída e sem cadastro novo',()=>{
  assert.equal(decide({uid,marker:ok,profileExists:false,authUser:{}}).ok,true);
  assert.equal(decide({uid,marker:{...ok,etapa:'apagando-conta'},profileExists:false,authUser:{}}).ok,true,'retomada');
  assert.equal(decide({uid:TEACHER,marker:ok,profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:null,profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:{...ok,etapa:'iniciada'},profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:{...ok,professorId:'outro'},profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:ok,profileExists:true,authUser:{}}).ok,false,'aluno que voltou e se cadastrou de novo');
  assert.equal(decide({uid:'../x',marker:ok,profileExists:false,authUser:{}}).ok,false);
  assert.equal(decide({uid,marker:ok,profileExists:false,authUser:null}).jaApagada,true);
});
test('projeto conferido antes de qualquer operação',()=>{
  assert.equal(checkProject({typed:PROJECT,credentialProject:PROJECT,emulatorHost:''}),'');
  assert.match(checkProject({typed:'',credentialProject:PROJECT,emulatorHost:''}),/--projeto/);
  assert.match(checkProject({typed:'outro-projeto',credentialProject:'outro-projeto',emulatorHost:''}),/--projeto/);
  assert.match(checkProject({typed:PROJECT,credentialProject:'outro-projeto',emulatorHost:''}),/credencial/);
  assert.match(checkProject({typed:PROJECT,credentialProject:PROJECT,emulatorHost:'127.0.0.1:8080'}),/EMULATOR/);
  assert.equal(checkProject({typed:'demo-teste',credentialProject:'',emulatorHost:'127.0.0.1:8080'}),'');
});

test('espera de 30 dias depois de concluída (o aparelho do aluno ainda pode precisar do login)',()=>{
  const agora=Date.parse('2026-12-08T12:00:00Z');
  const recente={etapa:'concluida',professorId:TEACHER,concluidaEm:'2026-12-01T00:00:00Z'};
  assert.match(decide({uid,marker:recente,profileExists:false,authUser:{},agora}).motivo,/Espere 30 dias/);
  assert.equal(decide({uid,marker:recente,profileExists:false,authUser:{},agora,semEspera:true}).ok,true);
  assert.equal(decide({uid,marker:{...recente,concluidaEm:'2026-11-01T00:00:00Z'},profileExists:false,authUser:{},agora}).ok,true);
  assert.equal(decide({uid,marker:{etapa:'concluida',professorId:TEACHER},profileExists:false,authUser:{},agora}).ok,false,'sem data');
});
test('partes órfãs antigas (procedimento administrativo): só sem principal e paradas há mais de 10 minutos',()=>{
  const {candidatas,podeApagar}=require(path.resolve(__dirname,'../../../firebase/admin/limpar-revisoes-orfas.cjs'));
  const agora=Date.parse('2026-12-08T12:00:00Z'),velha=agora-3600000,nova=agora-60000;
  assert.deepEqual(candidatas([{id:'a',principal:false,partes:[{atualizadaEm:velha}]},{id:'b',principal:false,partes:[{atualizadaEm:nova}]},
    {id:'c',principal:true,partes:[{atualizadaEm:velha}]},{id:'d',principal:false,partes:[]}],agora),['a']);
});

test('limpeza das revisões órfãs: ponteiro protegido e segunda conferência antes de apagar',()=>{
  const {candidatas,podeApagar}=require(path.resolve(__dirname,'../../../firebase/admin/limpar-revisoes-orfas.cjs'));
  const agora=Date.parse('2026-12-08T12:00:00Z'),velha=agora-3600000;
  const r={id:'a',principal:false,partes:[{id:'0',atualizadaEm:velha}]};
  assert.deepEqual(candidatas([r],agora,{revision:'a'}),[],'apontada pelo ponteiro: nunca');
  assert.deepEqual(candidatas([r],agora,{anterior:'a'}),[],'anterior do ponteiro: nunca');
  assert.equal(podeApagar(r,{...r},{},agora),true);
  assert.equal(podeApagar(r,{...r,principal:true},{},agora),false,'o principal apareceu');
  assert.equal(podeApagar(r,{...r,partes:[{id:'0',atualizadaEm:velha+1}]},{},agora),false,'uma parte mudou');
  assert.equal(podeApagar(r,{...r,partes:[...r.partes,{id:'1',atualizadaEm:velha}]},{},agora),false,'parte nova');
  assert.equal(podeApagar(r,{...r},{revision:'a'},agora),false,'virou a atual');
});

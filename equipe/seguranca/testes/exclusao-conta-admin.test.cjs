'use strict';
// Procedimento administrativo de apagar o login (firebase/admin/apagar-conta-aluno.cjs). Só a lógica de decisão;
// não há emulador de Authentication aqui. Dados fictícios.
const test=require('node:test');const assert=require('node:assert/strict');const path=require('node:path');
const {decide,checkProject,TEACHER,PROJECT}=require(path.resolve(__dirname,'../../../firebase/admin/apagar-conta-aluno.cjs'));
const ok={etapa:'concluida',professorId:TEACHER};const uid='uidFicticio123';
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

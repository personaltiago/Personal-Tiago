'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {conferir,validar}=require('../conferir-exclusao.cjs');
const {PROJECT,TEACHER}=require('../../../firebase/admin/apagar-conta-aluno.cjs');
const uid='Ficticio123456',inicio='2026-09-10T10:00:00Z',fim='2026-09-10T10:05:00Z';
const marker={uid,professorId:TEACHER,studentId:'s1',etapa:'concluida',geracao:'g1',iniciadaEm:inicio,concluidaEm:fim};
const db={
 async get(p){
  if(p==='exclusoes/'+uid)return marker;
  if(p.startsWith('exclusoesPublicas/'))return {em:fim};
  if(p==='professor/'+TEACHER+'/excluidos/s1')return {studentId:'s1'};
  return null
 },
 async list(){return []}
};
const ausente=async()=>false;
test('protege professor, projeto e mistura de emulador com produção',()=>{
 validar(uid,PROJECT,{});
 assert.throws(()=>validar(TEACHER,PROJECT,{}));
 assert.throws(()=>validar(uid,'outro',{}));
 assert.throws(()=>validar(uid,PROJECT,{FIREBASE_AUTH_EMULATOR_HOST:'localhost'}));
 assert.throws(()=>validar(uid,PROJECT,{GCLOUD_PROJECT:'outro'}));
});
test('sem pendência apenas no escopo lido',async()=>assert.deepEqual(await conferir(uid,db,ausente),[]));
test('não atesta exclusão durante retorno, troca de geração ou consulta incompleta',async()=>{
 for(const alterar of [async p=>p.startsWith('usuarios/')?{}:db.get(p),async()=>null]){
  assert.ok((await conferir(uid,{...db,get:alterar},ausente)).length);
 }
 let n=0;
 assert.match((await conferir(uid,{...db,get:async p=>p==='exclusoes/'+uid&&n++?{...marker,geracao:'g2'}:db.get(p)},ausente))[0],/alterado/);
 await assert.rejects(conferir(uid,db,async()=>{throw Error('offline')}));
});
test('detecta foto, sessão, falha no bloqueio e sinal antigo sem exibir o login',async()=>{
 const pend=await conferir(uid,{list:async()=>['a'],get:async p=>p.startsWith('exclusoesPublicas/')?{em:'2026-01-01'}:p.endsWith('/s1')?null:p.endsWith('/foto/atual')?{}:db.get(p)},ausente);
 assert.equal(pend.length,3);assert.ok(!JSON.stringify(pend).includes(uid));
});
test('distingue prazo de espera e revisão administrativa após 30 dias',async()=>{
 for(const [dias,re] of [[29,/intervalo/],[30,/após/]])assert.match((await conferir(uid,db,async()=>true,Date.parse(fim)+dias*86400000))[0],re);
});

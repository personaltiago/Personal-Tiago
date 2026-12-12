'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {copiarFicha}=require('./copiar-ficha.cjs');
const args=()=>{let i=0;return {novoId:()=> 'novo-'+ ++i,hoje:'2026-12-11',agora:'2026-12-11T17:00:00.000Z',
 catalogo:[{id:'catalogo-1',name:'Agachamento',muscle:'Pernas'}],categorias:['Musculação'],musculos:['Pernas']}};
const source={id:'origem-ficha',studentId:'origem-pessoa',name:'Nome privado',notes:'Texto privado',generalInstructions:'Texto privado',instructions:'Texto privado',weight:'55',visibility:'always',
 days:[{id:'origem-dia',name:'Nome privado',weekday:1,notes:'Texto privado',exercises:[
  {id:'origem-ex1',name:'Agachamento',muscle:'Pernas',category:'Musculação',sets:'2',reps:'8–10',rest:'60 s',load:'51,50',notes:'Texto privado',video:'https://exemplo.com/privado',goalsKg:[55],metaCarga:{inicialKg:55},
   technique:{name:'Pirâmide crescente',rows:[{sets:2,reps:'8-10',load:'55',restSeconds:60}],observations:'Texto privado'}},
  {id:'origem-ex2',name:'Nome privado',load:'999',sets:'2',reps:'6-8'}
 ],bisets:[{id:'origem-biset',exerciseIds:['origem-ex1','origem-ex2'],rounds:2,restSeconds:60,load:'1000',notes:'Texto privado'}]}]};
test('duplica prescrição sem cargas, nomes pessoais, links, metas ou histórico',()=>{
 const before=JSON.stringify(source),{plan,personalizados}=copiarFicha(source,'destino',args()),t=JSON.stringify(plan),d=plan.days[0];
 a.equal(plan.name,'Treino copiado');a.equal(plan.studentId,'destino');a.equal(plan.visibility,'hidden');a.equal(personalizados,1);
 for(const x of ['origem-','Nome privado','Texto privado','51,50','"55"','999','1000','https:','goalsKg','metaCarga'])a.ok(!t.includes(x),x);
 a.equal(d.exercises[0].name,'Agachamento');a.equal(d.exercises[0].reps,'8–10');a.equal(d.exercises[0].rest,'60 s');a.equal(d.exercises[0].sets,'2');
 a.ok(d.exercises.every(e=>e.load===''&&!e.notes&&!e.observations));
 a.equal(d.exercises[0].technique.rows[0].load,'');a.equal(d.exercises[0].technique.name,'Pirâmide crescente');
 a.deepEqual(d.bisets[0].exerciseIds,d.exercises.map(e=>e.id));
 a.equal(JSON.stringify(source),before);
});
test('impede cópia para o mesmo aluno e ficha inválida',()=>{
 a.throws(()=>copiarFicha(source,source.studentId,args()));a.throws(()=>copiarFicha({...source,archived:true},'destino',args()));
 a.throws(()=>copiarFicha({...source,days:[]},'destino',args()));
});
test('links de IDs de um bi-set inválido não são copiados',()=>{
 const x=structuredClone(source);x.days[0].bisets[0].exerciseIds[1]='inexistente';
 a.deepEqual(copiarFicha(x,'destino',args()).plan.days[0].bisets,[]);
});
test('campos de números que contêm texto ou dados de origem são descartados',()=>{
 const x=structuredClone(source);x.days[0].exercises[0].reps='8 para Nome privado';x.days[0].exercises[0].rest='60s para Nome privado';
 const e=copiarFicha(x,'destino',args()).plan.days[0].exercises[0];a.equal(e.reps,'');a.equal(e.rest,'');
});

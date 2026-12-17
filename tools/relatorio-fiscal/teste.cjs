'use strict';
const APFiscal=require('./modelo.js');
const tests=(function runTests(M){
  const tests=[];
  const eq=(name,a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(name+': '+JSON.stringify(a)+' != '+JSON.stringify(b));tests.push(name)};
  const p=(id,amount,paidAt,extra={})=>({id,amount,paidAt,studentId:'sim-1',studentName:'Aluno Simulação',dueDate:'2026-01-01',...extra});
  eq('centavos vírgula',M.cents('12,34'),1234);eq('centavos ponto',M.cents('12.34'),1234);eq('valor inválido',M.cents('12.345'),null);eq('data impossível',M.day('2026-02-30'),null);eq('virada de ano no fuso',M.day('2027-01-01T02:00:00Z'),'2026-12-31');eq('data civil explícita',M.day('2027-01-01T00:00:00Z','date'),'2027-01-01');
  const old=p('old','100','2026-01-10'),newer=p('new','150','2026-02-10',{replaces:['old'],payerType:'PF'}),partial=p('extra','25,50','2026-02-11',{settlesMonthlyFee:false,payerType:'PJ'});
  const data={payments:[old,newer,newer,partial,p('pending','900','2026-02-12',{status:'pending'}),p('next','200','2027-02-10',{replaces:['future-old']}),p('future-old','30','2026-12-01'),p('bad','abc','2026-01-01'),p('no-date','1','')],expenses:[{id:'e1',date:'2026-02-10',amount:'20,50',description:'Despesa fictícia'}],refunds:[{id:'r1',date:'2026-02-12',amount:'10',paymentId:'new'}]};
  const before=JSON.stringify(data);const r=M.build(data,2026);
  eq('recebidos sem duplicados, pendentes ou substituídos',r.totals.received,17550);eq('despesa',r.totals.expenses,2050);eq('devolução',r.totals.refunds,1000);eq('saldo operacional',r.totals.operational,14500);eq('PF',r.months[1].sources.PF,15000);eq('PJ',r.months[1].sources.PJ,2550);eq('sem mutar entrada',JSON.stringify(data),before);eq('ano seguinte',M.build(data,2027).totals.received,20000);
  const conflict=M.build({payments:[p('x','100','2026-03-01'),p('x','200','2026-03-01')]},2026);eq('conflito mesmo id fora da soma',conflict.totals.received,0);
  const repeat=M.build({payments:[p('a','100','2026-03-01'),p('b','200','2026-03-02')]},2026);eq('vencimentos distintos no registro não apagados automaticamente',repeat.totals.received,30000);eq('aviso repetido',repeat.warnings.some(x=>x.code==='vencimento_repetido'),true);
  eq('sem CPF e sem aluno cadastrado',M.build({payments:[p('archive','100','2026-05-01')]},2026).rows.length,1);eq('classificação ausente não inventada',repeat.months[2].sources['Não classificado'],30000);
  const injection=M.build({payments:[p('csv','10','2026-01-01',{studentName:'=2+2'})]},2026);eq('proteção fórmula CSV',M.csv(injection).includes("'=2+2"),true);eq('exportação filtrada',M.csv(r,1).includes('Aluno Simulação'),false);
  return tests;
})(APFiscal);
console.log(tests.length+' verificações aprovadas');
for(const t of tests)console.log('OK '+t);

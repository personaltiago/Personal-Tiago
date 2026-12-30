'use strict';
// Motor de revisão: não escreve dados e não calcula tributos.
const APFiscal = (function fiscalModel() {
  'use strict';
  const tz='America/Porto_Velho';
  const categories=['PF','PJ','Exterior','Não classificado'];
  const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  function day(value,precision){
    if(typeof value!=='string')return null;
    if(validDay(value))return value;
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!validDay(value.slice(0,10))||!Number.isFinite(Date.parse(value)))return null;
    if(precision==='date')return value.slice(0,10);
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
    const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;
  }
  function cents(v){
    const s=String(v??'').trim();
    if(!/^\d{1,10}(?:[.,]\d{1,2})?$/.test(s))return null;
    const [a,b='']=s.split(/[.,]/);const n=Number(a)*100+Number(b.padEnd(2,'0'));
    return Number.isSafeInteger(n)&&n>0?n:null;
  }
  const str=x=>typeof x==='string'?x:'';
  function build(data,year){
    if(!Number.isInteger(year)||year<1900||year>9999)throw Error('Ano inválido');
    const warnings=[], rows=[], months=Array.from({length:12},(_,i)=>({month:i+1,received:0,expenses:0,refunds:0,sources:Object.fromEntries(categories.map(k=>[k,0]))}));
    function warn(code,id){warnings.push({code,id:str(id)});}
    const payments=Array.isArray(data?.payments)?data.payments:[];
    const byId=new Map(),conflicts=new Set();
    for(const p of payments){
      if(!p||!str(p.id).trim()){warn('pagamento_sem_id','');continue;}
      if(byId.has(p.id)){if(JSON.stringify(byId.get(p.id))!==JSON.stringify(p)){conflicts.add(p.id);warn('id_conflitante',p.id);}continue;}
      byId.set(p.id,p);
    }
    const replaced=new Set();
    for(const p of byId.values()){
      if(conflicts.has(p.id))continue;
      for(const id of Array.isArray(p.replaces)?p.replaces:[]){
        if(typeof id!=='string'||id===p.id){warn('substituicao_invalida',p.id);continue;}
        const prior=byId.get(id);
        if(prior&&prior.studentId!==p.studentId){warn('substituicao_outro_aluno',p.id);continue;}
        replaced.add(id);
      }
    }
    const installments=new Map();
    for(const p of byId.values()){
      if(conflicts.has(p.id)||replaced.has(p.id))continue;
      if(['pending','pendente','cancelled','cancelado','unpaid'].includes(str(p.status).toLowerCase()))continue;
      const date=day(p.paidAt,p.paidDatePrecision),value=cents(p.amount);
      if(!date||value===null){warn('recebimento_invalido',p.id);continue;}
      if(Number(date.slice(0,4))!==year)continue;
      const source=categories.includes(p.payerType)?p.payerType:'Não classificado';
      if(source==='Não classificado')warn('fonte_a_conferir',p.id);
      if(p.settlesMonthlyFee!==false&&str(p.studentId)&&validDay(p.dueDate)){
        const key=JSON.stringify([p.studentId,p.dueDate]);if(installments.has(key))warn('vencimento_repetido',p.id);installments.set(key,p.id);
      }
      const m=months[Number(date.slice(5,7))-1];m.received+=value;m.sources[source]+=value;
      rows.push({id:p.id,date,kind:'Recebimento',name:str(p.studentName)||'Nome não informado',source,method:str(p.method)||'Não informado',cents:value,dueDate:str(p.dueDate)});
    }
    // Contrato de revisão: despesas e devoluções precisam de adaptador validado na integração.
    for(const [list,kind,field] of [[data?.expenses,'Despesa','expenses'],[data?.refunds,'Devolução','refunds']]){
      const seen=new Map(),bad=new Set();
      for(const p of Array.isArray(list)?list:[]){
        if(!p||!str(p.id).trim()){warn('movimento_sem_id','');continue;}
        if(seen.has(p.id)){if(JSON.stringify(seen.get(p.id))!==JSON.stringify(p)){bad.add(p.id);warn('movimento_id_conflitante',p.id);}continue;}seen.set(p.id,p);
      }
      for(const p of seen.values()){
        if(bad.has(p.id))continue;
        const date=day(p.date,p.datePrecision),value=cents(p.amount);
        if(!date||value===null){warn('movimento_invalido',p.id);continue;}
        if(Number(date.slice(0,4))!==year)continue;
        if(kind==='Devolução'&&!rows.some(r=>r.id===p.paymentId&&r.kind==='Recebimento'))warn('devolucao_vinculo_a_conferir',p.id);
        months[Number(date.slice(5,7))-1][field]+=value;
        rows.push({id:p.id,date,kind,name:str(p.description)||'Descrição não informada',source:'A conferir',method:str(p.method)||'Não informado',cents:value,dueDate:''});
      }
    }
    rows.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
    const totals=months.reduce((t,m)=>({received:t.received+m.received,expenses:t.expenses+m.expenses,refunds:t.refunds+m.refunds}),{received:0,expenses:0,refunds:0});
    totals.operational=totals.received-totals.expenses-totals.refunds;
    return {year,months,rows,totals,warnings};
  }
  const money=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v/100);
  function csv(report,month=0){
    function cell(v){let s=String(v??'');if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
    const rows=report.rows.filter(r=>!month||Number(r.date.slice(5,7))===month);
    return '\uFEFF'+[['Data','Tipo','Descrição','Fonte','Forma','Vencimento','Valor (BRL)','ID'],...rows.map(r=>[r.date,r.kind,r.name,r.source,r.method,r.dueDate,(r.cents/100).toFixed(2).replace('.',','),r.id])].map(r=>r.map(cell).join(';')).join('\r\n');
  }
  return Object.freeze({build,csv,day,cents,money});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=APFiscal;

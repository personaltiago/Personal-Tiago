'use strict';
// Edições ancoradas no bloco ap-evolucao-primeira-carga (index.html, referência 1.12.376): o cartão de cada exercício na aba
// Cargas ("Média inicial / Média atual / Evolução"). No cardio, passa a "Tempo inicial / Tempo atual / Evolução" em minutos
// (o valor de cada sessão já é o tempo feito, vindo de APEvolutionReport). Exercícios com carga não mudam.
const assert = require('node:assert/strict');
const EDICOES = [
  ["const kg=v=>v===null||v===undefined?'—':fmt(v)+' kg';",
   "const kg=(v,u=' kg')=>v===null||v===undefined?'—':fmt(v)+u;"],
  ["const signed=v=>(v>0?'▲ +':v<0?'▼ −':'')+fmt(Math.abs(v))+' kg';",
   "const signed=(v,u=' kg')=>(v>0?'▲ +':v<0?'▼ −':'')+fmt(Math.abs(v))+u;"],
  ["      const item=byKey.get(row.dataset.evOpen),s=item&&summary(item);\n",
   "      const item=byKey.get(row.dataset.evOpen),s=item&&summary(item);\n" +
   "      // 1.12.377: cardio pelo tempo feito (minutos), do primeiro treino ao mais recente.\n" +
   "      const u=item?.timed?' min':' kg',ini=item?.timed?'Tempo inicial':'Média inicial',atual=item?.timed?'Tempo atual':'Média atual';\n"],
  ["        ?'<span class=\"ev-ex-stat\"><small>Média inicial</small><b>'+kg(s.first)+'</b></span><span class=\"ev-ex-stat\"><small>Média atual</small><b>'+kg(s.current)+'</b></span><span class=\"ev-ex-stat\"><small>'+(s.gain<0?'Regressão':'Evolução')+'</small><b class=\"'+dir(s.gain)+'\">'+signed(s.gain)+'</b></span>'\n" +
   "        :'<span class=\"ev-ex-stat\"><small>Média inicial</small><b>—</b></span><span class=\"ev-ex-stat\"><small>Média atual</small><b>—</b></span>",
   "        ?'<span class=\"ev-ex-stat\"><small>'+ini+'</small><b>'+kg(s.first,u)+'</b></span><span class=\"ev-ex-stat\"><small>'+atual+'</small><b>'+kg(s.current,u)+'</b></span><span class=\"ev-ex-stat\"><small>'+(s.gain<0?'Regressão':'Evolução')+'</small><b class=\"'+dir(s.gain)+'\">'+signed(s.gain,u)+'</b></span>'\n" +
   "        :'<span class=\"ev-ex-stat\"><small>'+ini+'</small><b>—</b></span><span class=\"ev-ex-stat\"><small>'+atual+'</small><b>—</b></span>"],
  ["      if(s)stats.title='Média das séries concluídas. Primeiro treino em '",
   "      if(s)stats.title=(item.timed?'Tempo feito no cardio':'Média das séries concluídas')+'. Primeiro treino em '"],
];
function aplicar(antes) {
  let texto = antes;
  for (const [de, para] of EDICOES) {
    assert.equal(texto.split(de).length, 2, 'âncora precisa aparecer uma vez: ' + de.slice(0, 80));
    texto = texto.replace(de, () => para);
  }
  return texto;
}
module.exports = { aplicar, EDICOES };

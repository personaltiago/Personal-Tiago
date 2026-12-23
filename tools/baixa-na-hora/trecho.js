;(function(){
 'use strict';
 // Baixa na hora. commitFinanceChange grava a baixa, o Pix conferido e a marca de atraso direto no aparelho, sem passar por save(): a
 // sincronização só descobria na consulta de 30 s ou quando o app voltava à tela. Aqui ela é avisada logo depois da gravação, como
 // ap-teacher-sync-core já faz com save() e com commitWorkoutChange. null = nada foi gravado (cancelado, sem espaço, mensalidade mudou).
 const gravar=commitFinanceChange;
 commitFinanceChange=function(){
  const resultado=gravar.apply(this,arguments);
  if(resultado!==null)try{window.APTeacherSync?.changed()}catch(_){}
  return resultado;
 };
})();

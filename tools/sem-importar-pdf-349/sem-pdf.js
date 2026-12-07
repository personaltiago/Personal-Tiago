// 1.12.349: o aluno não importa mais PDF. Some todo botão "Importar PDF / Escolher PDF" da Evolução (Avaliações corporais), a função de escolher arquivo
// vira um "não faz nada", o campo de arquivo é desativado e os textos que sugeriam importar são ajustados. As avaliações continuam chegando pelo professor
// (ap-avaliacao-automatica) e o que o aluno já importou antes continua guardado e visível (nada é apagado). Só afeta o app do aluno.
(function(){
  if(window.__AP_SEM_IMPORTAR_PDF)return;window.__AP_SEM_IMPORTAR_PDF=true;
  const s=document.createElement('style');s.id='apSemImportarPdfCss';
  s.textContent='[onclick*="assChoosePDF"],.ass-pdf-empty:not(:has(.ass-pdf-list)){display:none!important}';
  document.head.appendChild(s);
  window.assChoosePDF=function(){return false};
  const TEXTOS=[[/\s*Se quiser, você também pode importar um PDF\./g,''],[/\s*Também dá para importar um PDF\./g,''],[/\s*Importe PDFs individuais ou comparativos\./g,''],[/\s*Nesta prévia HTML, você já pode importar um PDF individual ou comparativo para consultar\./g,'']];
  function ajustar(){
    try{
      const inp=document.getElementById('assPDFInput');if(inp){inp.removeAttribute('onchange');inp.disabled=true;inp.value=''}
      const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const lista=[];
      while((n=w.nextNode())){if(/importar um PDF|Importe PDFs|Escolher PDF|Importar PDF/i.test(n.nodeValue)&&n.parentElement&&!/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName))lista.push(n)}
      for(const t of lista){let v=t.nodeValue;for(const [re,r] of TEXTOS)v=v.replace(re,r);if(v!==t.nodeValue)t.nodeValue=v}
    }catch(_){}
  }
  let t=0;const agendar=()=>{clearTimeout(t);t=setTimeout(ajustar,60)};
  try{new MutationObserver(agendar).observe(document.body,{childList:true,subtree:true,characterData:true})}catch(_){}
  agendar();
})();

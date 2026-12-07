// 1.12.346 (desempenho): as caixas de pesquisa (alunos, financeiro, treinos, exercícios...) redesenhavam a lista a CADA tecla. Agora esperam
// 200 ms de pausa na digitação e então redesenham uma vez, com o texto final. Só embrulha o oninput que a própria tela já tinha;
// não muda o que a pesquisa encontra nem o visual. Pesquisas ligadas por addEventListener não são tocadas.
(function(){
  if(window.__AP_BUSCA_DEBOUNCE)return;window.__AP_BUSCA_DEBOUNCE=true;
  const ESPERA=200;
  function embrulhar(el){
    if(el.__apDebounce||typeof el.oninput!=='function')return;
    const original=el.oninput;let t=0;el.__apDebounce=true;
    el.oninput=function(ev){clearTimeout(t);t=setTimeout(()=>{t=0;original.call(el,ev)},ESPERA)};
    el.addEventListener('blur',()=>{if(t){clearTimeout(t);t=0;original.call(el,new Event('input'))}});
  }
  const varrer=()=>document.querySelectorAll('input[type=search],input[type=text][id*=Search]').forEach(embrulhar);
  varrer();
  try{new MutationObserver(varrer).observe(document.documentElement,{childList:true,subtree:true})}catch(_){}
})();

// 1.12.344 (AP-002): quando o servidor salva a agenda mas não consegue gravar a evolução de algum aluno (resposta com
// evolucaoPendente), o professor vê um aviso na tela, com "Tentar de novo". Não mexe no bloco da sincronização: só observa
// as respostas de POST /api/teacher-agenda. Some quando uma sincronização seguinte volta sem pendência.
(function(){
  if(window.__AP_AVISO_EVOLUCAO)return;window.__AP_AVISO_EVOLUCAO=true;
  const id='apEvolucaoPendenteAviso',original=window.fetch;
  if(typeof original!=='function')return;
  const remover=()=>document.getElementById(id)?.remove();
  function mostrar(qtd){
    remover();
    const box=document.createElement('div');box.id=id;box.setAttribute('role','alert');
    box.style.cssText='position:fixed;left:10px;right:10px;top:max(10px,env(safe-area-inset-top));z-index:2147483000;background:#3b2a05;color:#ffe9b0;border:1px solid #e0a82e;border-radius:12px;padding:10px 12px;font:600 13px/1.35 system-ui,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 6px 18px #0008';
    const txt=document.createElement('span');txt.style.flex='1';
    txt.textContent='Agenda salva, mas a evolução de '+qtd+(qtd===1?' aluno':' alunos')+' ainda não chegou ao aplicativo deles.';
    const again=document.createElement('button');again.type='button';again.textContent='Tentar de novo';
    again.style.cssText='background:#e0a82e;color:#2a1c00;border:0;border-radius:8px;padding:8px 10px;font:700 12px system-ui,sans-serif';
    again.onclick=()=>{remover();try{window.APTeacherSync?.sync?.()}catch(_){}};
    const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Fechar aviso');
    close.style.cssText='background:0;border:0;color:#ffe9b0;font:700 18px/1 system-ui,sans-serif;padding:4px 6px';close.onclick=remover;
    box.append(txt,again,close);(document.body||document.documentElement).append(box);
  }
  window.fetch=async function(input,init){
    const res=await original.apply(this,arguments);
    try{
      const url=typeof input==='string'?input:input?.url||'',metodo=String(init?.method||input?.method||'GET').toUpperCase();
      if(metodo==='POST'&&/\/api\/teacher-agenda(\?|$)/.test(url)&&res&&res.ok!==false){
        res.clone().json().then(d=>{if(d&&d.saved===true){const q=Number(d.evolucaoPendente)||0;if(q>0)mostrar(q);else remover();}}).catch(()=>{});
      }
    }catch(_){}
    return res;
  };
})();

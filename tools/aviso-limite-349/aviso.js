// 1.12.349 (AP-013): aviso preventivo quando a agenda se aproxima do limite de 8 MB do servidor.
// Só observa o tamanho do que o app envia em POST /api/teacher-agenda; não altera o envio, a resposta nem os dados.
// A partir de 6 MB (75%) mostra uma faixa com o tamanho atual; no máximo uma vez por abertura do app (e de novo se o tamanho crescer 0,5 MB). Fecha no ×.
(function(){
  if(window.__AP_AVISO_LIMITE)return;window.__AP_AVISO_LIMITE=true;
  const LIMITE=8*1024*1024,AVISO=6*1024*1024,id='apLimiteAgendaAviso',original=window.fetch;
  if(typeof original!=='function')return;
  let ultimo=0;
  const mb=n=>(n/1048576).toFixed(1).replace('.',',');
  function mostrar(bytes){
    document.getElementById(id)?.remove();
    const cheio=bytes>=LIMITE*0.95,box=document.createElement('div');box.id=id;box.setAttribute('role','alert');
    box.style.cssText='position:fixed;left:10px;right:10px;bottom:max(12px,env(safe-area-inset-bottom));z-index:2147483000;background:'+(cheio?'#3a1010':'#3b2a05')+';color:'+(cheio?'#ffd3d3':'#ffe9b0')+';border:1px solid '+(cheio?'#e05555':'#e0a82e')+';border-radius:12px;padding:10px 12px;font:600 13px/1.35 system-ui,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 6px 18px #0008';
    const t=document.createElement('span');t.style.flex='1';
    t.textContent='Sua agenda está com '+mb(bytes)+' MB de 8 MB. '+(cheio?'Está quase cheia: novas alterações podem não ser salvas na conta. Seus dados continuam no aparelho.':'Quando chegar a 8 MB, o app deixa de salvar na conta (os dados continuam no aparelho).');
    const x=document.createElement('button');x.type='button';x.textContent='×';x.setAttribute('aria-label','Fechar aviso');
    x.style.cssText='background:0;border:0;color:inherit;font:700 18px/1 system-ui,sans-serif;padding:4px 6px';x.onclick=()=>box.remove();
    box.append(t,x);(document.body||document.documentElement).append(box);
  }
  function medir(corpo){
    try{
      const bytes=typeof corpo==='string'?new TextEncoder().encode(corpo).length:0;
      if(bytes>=AVISO&&bytes>ultimo+524288){ultimo=bytes;mostrar(bytes)}
    }catch(_){}
  }
  window.fetch=function(input,init){
    try{
      const url=typeof input==='string'?input:input?.url||'',metodo=String(init?.method||input?.method||'GET').toUpperCase();
      if(metodo==='POST'&&/\/api\/teacher-agenda(\?|$)/.test(url))medir(init?.body);
    }catch(_){}
    return original.apply(this,arguments);
  };
})();

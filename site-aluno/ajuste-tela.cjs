'use strict';
// Só a cópia HTML do site do aluno. Não altera o pacote assinado.
// 09/12/2026 11h: faixa preta fixa sobre toda a altura reservada (cobre qualquer tela, modal ou foto) e a tela de entrada também desce.
const css="html[data-ap-site-safe-top=\"1\"]{--ap-site-safe-top:48px;--ap-site-safe-top:max(48px,env(safe-area-inset-top,0px));background:#000!important}\nhtml[data-ap-site-safe-top=\"1\"]:before{content:\"\";position:fixed;left:0;right:0;top:0;height:var(--ap-site-safe-top);background:#000;z-index:2147483000;pointer-events:none}\nhtml[data-ap-site-safe-top=\"1\"] body>main.screen{margin-top:var(--ap-site-safe-top)!important;min-height:calc(100svh - var(--ap-site-safe-top))!important}\nhtml[data-ap-site-safe-top=\"1\"] body:is([data-view=\"home\"],[data-view=\"workouts\"],[data-view=\"exercise\"],[data-view=\"history\"],[data-view=\"assessments\"],[data-view=\"agenda\"],[data-view=\"profile\"],[data-view=\"payments\"]){background:#000!important}\nhtml[data-ap-site-safe-top=\"1\"] body :is(#studentHome,#workoutsScreen,#exerciseScreen,#historyScreen,#assessmentsScreen,#agendaScreen,#profileScreen,#paymentsScreen){top:var(--ap-site-safe-top)!important;bottom:0!important;height:auto!important;min-height:0!important;margin-top:0!important;margin-bottom:0!important}\n#apSiteSafeTopToggle .ap-safe-switch{flex:0 0 40px;width:40px;height:24px;border-radius:14px;border:1px solid currentColor;position:relative;opacity:.65}\n#apSiteSafeTopToggle .ap-safe-switch:after{content:\"\";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:currentColor}\n#apSiteSafeTopToggle[aria-pressed=\"true\"] .ap-safe-switch{opacity:1;background:var(--prof-accent,#f52283);border-color:var(--prof-accent,#f52283);color:#fff}\n#apSiteSafeTopToggle[aria-pressed=\"true\"] .ap-safe-switch:after{left:19px}\n#apSiteSafeTopToggle:focus-visible{outline:2px solid var(--prof-accent,#f52283);outline-offset:2px}";
const row="<button id=\"apSiteSafeTopToggle\" type=\"button\" class=\"profile-option\" aria-pressed=\"false\"><span aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" width=\"23\" height=\"23\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\"><rect x=\"6\" y=\"2.5\" width=\"12\" height=\"19\" rx=\"2.5\"/><path d=\"M6 7h12M10 18.5h4\"/></svg></span><div><strong>Tela</strong><small id=\"apSiteSafeTopStatus\">Margem superior: desativada</small></div><span class=\"ap-safe-switch\" aria-hidden=\"true\"></span></button>";
const anchor="<button type=\"button\" class=\"profile-option\" onclick=\"profileSettings()\">";
const initialize=function initialize(doc,storage){
  'use strict';
  const key='ap_site_aluno_margem_superior_v1', attr='data-ap-site-safe-top';
  let on=false;
  try{on=storage.getItem(key)==='1'}catch(_){}
  const root=doc.documentElement, button=doc.getElementById('apSiteSafeTopToggle'), status=doc.getElementById('apSiteSafeTopStatus');
  if(!root||!button||!status)return;
  function paint(){
    if(on)root.setAttribute(attr,'1');else root.removeAttribute(attr);
    button.setAttribute('aria-pressed',String(on));
    status.textContent='Margem superior: '+(on?'ativada':'desativada');
  }
  paint();
  button.addEventListener('click',()=>{on=!on;paint();try{storage.setItem(key,on?'1':'0')}catch(_){}});
};
const script="(function(){var storage;try{storage=window.localStorage}catch(_){};("+initialize.toString()+")(document,storage)})();";
const inject=function inject(source,css,row,script,anchor){
 if(typeof source!=='string')throw Error('index.html inválido');
 if(source.includes('id="apSiteSafeTopToggle"')||source.includes('id="ap-site-aluno-margem-css"'))throw Error('Ajuste já presente');
 if(source.split(anchor).length!==2)throw Error('Âncora Configurações do perfil não encontrada uma única vez');
 const ids=['studentHome','workoutsScreen','exerciseScreen','historyScreen','assessmentsScreen','agendaScreen','profileScreen','paymentsScreen'];
 if(ids.some(id=>!source.includes('id="'+id+'"')))throw Error('Estrutura das telas do aluno mudou');
 const end=source.lastIndexOf('</body></html>');if(end<0||source.slice(end).trim()!=='</body></html>')throw Error('Fim do index.html inesperado');
 const patched=source.replace(anchor,()=>row+anchor);
 const cut=patched.lastIndexOf('</body></html>');
 return patched.slice(0,cut)+'<style id="ap-site-aluno-margem-css">'+css+'</style><script id="ap-site-aluno-margem">'+script+'</script>'+patched.slice(cut);
};
const aplicarMargemSuperior=html=>inject(html,css,row,script,anchor);
module.exports={aplicarMargemSuperior,initialize,css,row,script,anchor};

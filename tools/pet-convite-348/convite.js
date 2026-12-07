// 1.12.348: convite do pet para o aluno. Quem ainda não escolheu um pet vê, no lugar do botão "+" do pet, um cartão com
// "Quero meu pet" / "Agora não". Quero → abre a escolha do pet de sempre. Agora não (ou ×) → tudo volta a ficar como estava, e não pergunta de novo.
// Só para aluno; não mexe na escolha, na arte, no XP nem em nada do pet depois de escolhido. A resposta fica guardada neste aparelho, por aluno.
(function(){
  if(window.__AP_PET_CONVITE)return;window.__AP_PET_CONVITE=true;
  const ID='apPetConvite',CSS_ID='apPetConviteCss';
  const ctx=()=>window.__AP_STUDENT_CONTEXT;
  const chave=()=>{const c=ctx();return c&&c.storageId?'agenda_pet_convite_v1_'+encodeURIComponent(c.storageId):''};
  const lido=()=>{try{return localStorage.getItem(chave())}catch(_){return null}};
  const gravar=v=>{try{localStorage.setItem(chave(),v);return true}catch(_){return false}};
  function escolheu(){try{const s=window.APStudentPet?.read?.(3);return !!(s&&s.species)}catch(_){return true}}
  function deveMostrar(){
    const c=ctx();if(!c||c.role!=='student'||!c.storageId||c.area?.enabled===false)return false;
    if(!chave()||lido())return false;
    if(escolheu())return false;
    return true;
  }
  function estilo(){
    if(document.getElementById(CSS_ID))return;
    const s=document.createElement('style');s.id=CSS_ID;
    s.textContent='#'+ID+'{--pc-a:var(--home-accent,#f52283);--pc-bg:#12171a;--pc-fg:#f2f5ee;--pc-mut:#b8c2bb;--pc-line:#4a534e;--pc-btn-fg:#fff;margin:12px 0 14px;padding:16px;border-radius:22px;background:var(--pc-bg);color:var(--pc-fg);border:2px solid var(--pc-a);box-shadow:0 0 0 1px color-mix(in srgb,var(--pc-a) 18%,transparent),0 10px 26px rgba(0,0,0,.45);position:relative;font-family:inherit}'
    +'.student-home.light #'+ID+'{--pc-bg:#ffffff;--pc-fg:#1c1f24;--pc-mut:#5d6670;--pc-line:#c9ced6;box-shadow:0 0 0 1px color-mix(in srgb,var(--pc-a) 18%,transparent),0 8px 22px rgba(20,30,50,.12)}'
    +'#'+ID+' .pc-row{display:flex;gap:14px;align-items:center}'
    +'#'+ID+' .pc-icon{flex:none;width:84px;height:84px;border-radius:22px;background:radial-gradient(circle at 50% 42%,color-mix(in srgb,var(--pc-a) 28%,transparent),color-mix(in srgb,var(--pc-a) 7%,transparent) 72%);border:1px solid color-mix(in srgb,var(--pc-a) 35%,transparent);display:grid;place-items:center}'
    +'#'+ID+' .pc-icon svg{width:54px;height:54px;stroke:var(--pc-a);filter:drop-shadow(0 0 6px color-mix(in srgb,var(--pc-a) 60%,transparent))}'
    +'#'+ID+' h3{margin:0 24px 6px 0;font-size:19px;line-height:1.2;font-weight:800;color:var(--pc-fg)}'
    +'#'+ID+' p{margin:0;font-size:14px;line-height:1.4;color:var(--pc-mut)}'
    +'#'+ID+' .pc-btns{display:grid;grid-template-columns:1.25fr 1fr;gap:10px;margin-top:14px}'
    +'#'+ID+' button{font:inherit;font-weight:800;font-size:15px;min-height:48px;border-radius:14px;cursor:pointer}'
    +'#'+ID+' .pc-sim{background:var(--pc-a);color:var(--pc-btn-fg);border:0}'
    +'#'+ID+' .pc-nao{background:transparent;color:var(--pc-fg);border:1px solid var(--pc-line)}'
    +'#'+ID+' .pc-x{position:absolute;right:8px;top:6px;min-height:40px;width:40px;border:0;background:transparent;color:var(--pc-mut);font-size:22px;font-weight:400}'
    +'#'+ID+' button:focus-visible{outline:2px solid var(--pc-a);outline-offset:2px}'
    +'.ap-mascot-home[data-ap-convite]{display:none!important}';
    document.head.appendChild(s);
  }
  const PATA='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="21" cy="22" rx="5" ry="7.5"/><ellipse cx="43" cy="22" rx="5" ry="7.5"/><ellipse cx="11" cy="35" rx="4.6" ry="6.4" transform="rotate(-24 11 35)"/><ellipse cx="53" cy="35" rx="4.6" ry="6.4" transform="rotate(24 53 35)"/><path d="M32 30c-8 0-15 8-15 14.5 0 5.2 4.4 8 8.4 8 2.6 0 4.2-1.1 6.6-1.1s4 1.1 6.6 1.1c4 0 8.4-2.8 8.4-8C47 38 40 30 32 30z"/></svg>';
  function montar(){
    const el=document.createElement('section');el.id=ID;el.setAttribute('aria-label','Convite para escolher um pet');
    el.innerHTML='<button type="button" class="pc-x" aria-label="Fechar e escolher depois">×</button>'
      +'<div class="pc-row"><div class="pc-icon">'+PATA+'</div><div><h3>Quer um parceiro de treino?</h3><p>O pet cresce com os seus treinos e fica no painel te acompanhando.</p></div></div>'
      +'<div class="pc-btns"><button type="button" class="pc-sim">Quero meu pet</button><button type="button" class="pc-nao">Agora não</button></div>';
    el.querySelector('.pc-sim').addEventListener('click',aceitar);
    el.querySelector('.pc-nao').addEventListener('click',recusar);
    el.querySelector('.pc-x').addEventListener('click',recusar);
    return el;
  }
  function limpar(){document.getElementById(ID)?.remove();document.getElementById('apMascotHome')?.removeAttribute('data-ap-convite')}
  function recusar(){gravar('nao');limpar()}
  function aceitar(){
    gravar('sim');
    try{const c=ctx();localStorage.setItem('agenda_pet_visible_v1_'+encodeURIComponent(c.storageId),'true')}catch(_){}
    limpar();
    try{window.APstudentUI?.repaint?.()}catch(_){}
    setTimeout(()=>{const b=document.querySelector('#apMascotHome [data-mascot-choose]');if(b&&!b.disabled)b.click()},120);
  }
  function ajustar(){
    const home=document.getElementById('homeScroll'),card=document.getElementById('apMascotHome');
    if(!home||!card||!deveMostrar()){if(document.getElementById(ID)&&!deveMostrar())limpar();return}
    estilo();
    let el=document.getElementById(ID);if(!el){el=montar()}
    if(card.previousElementSibling!==el)card.before(el);
    try{const h=getComputedStyle(document.getElementById('studentHome')||home).getPropertyValue('--home-accent').trim(),m=/^#?([0-9a-f]{6})$/i.exec(h);
      if(m){const n=parseInt(m[1],16),L=(0.299*(n>>16)+0.587*((n>>8)&255)+0.114*(n&255))/255;el.style.setProperty('--pc-btn-fg',L>0.62?'#14161a':'#fff')}}catch(_){}
    card.setAttribute('data-ap-convite','');
  }
  let t=0;const agendar=()=>{clearTimeout(t);t=setTimeout(ajustar,60)};
  ['ap-student-ready','ap-account-changed','visibilitychange','focus'].forEach(e=>window.addEventListener(e,agendar));
  document.addEventListener('visibilitychange',agendar);
  const ligar=()=>{const home=document.getElementById('homeScroll');if(!home)return false;try{new MutationObserver(agendar).observe(home,{childList:true})}catch(_){}agendar();return true};
  if(!ligar())document.addEventListener('DOMContentLoaded',ligar);
})();

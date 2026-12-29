// Tela do jogo do pet: cena em tela cheia, barra de cima (nome, barriguinha, alegria e moedas) e quatro gavetas (comida, brinquedos, roupas, casinha).
// Não lê nem grava nada sozinha. Conversa com o aplicativo pelo objeto `casa`:
//   estado() · aplicar([[ação, item], …]) · catalogo · cuidado() · guardar(obj) · corpo() · chave · fundo · figuras · vitrine · cor · claro · hoje() · fechou()
//   vestiu(): opcional, chamado quando a roupa pode ter mudado; devolve uma promessa enquanto a roupa da tela inicial está sendo preparada
const AP_PET_JOGO = (() => {
  'use strict';
  const COMIDAS = AP_PET_COMIDA.COMIDAS, BOLAS = AP_PET_BRINQUEDO.BOLAS, limita = (v, a, b) => Math.min(b, Math.max(a, v));
  const PRATELEIRA = [['Cabeça', 'head'], ['Rosto', 'face'], ['Pescoço', 'neck'], ['Corpo', 'body'], ['Costas', 'back'], ['Patas', 'feet']], LUGARES = PRATELEIRA.map(p => p[1]); // as peças de cada lugar vêm do catálogo, na ordem dele
  const RACAO = {id: 'racao', name: 'Ração do dia', price: 0, copy: 'Uma porção por dia, sem gastar moedas.'};
  const svg = (d, l = 1.7) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const DES = {
    fecha: svg('<path d="M6 6l12 12M18 6 6 18"/>', 2),
    moeda: svg('<circle cx="12" cy="12" r="9"/><path d="m12 6 2 4 4 2-4 2-2 4-2-4-4-2 4-2z"/>', 1.6),
    comida: svg('<path d="M3 11.500h18c0 4-2.300 6.900-5.300 8H8.300C5.300 18.400 3 15.500 3 11.500ZM9 8c0-1.600 1.300-1.700 1.300-3.300M13.700 8c0-1.600 1.300-1.700 1.300-3.300"/>'),
    brinquedos: svg('<circle cx="12" cy="12" r="9"/><path d="M5.700 5.600c3.300 3.500 3.300 9.300 0 12.800M18.300 5.600c-3.300 3.500-3.300 9.300 0 12.800"/>'),
    casinha: svg('<path d="M3.300 11.400 12 4l8.700 7.400M6 9.300v10.400h12V9.300M9.500 19.700v-4.100a2.500 2.500 0 0 1 5 0v4.100"/>'),
    roupas: svg('<path d="M8.600 3.500 3 6.600l1.800 4.300 2.200-.9v10.500h10V10l2.200.9L21 6.600l-5.600-3.100c-.5 1.700-1.800 2.600-3.400 2.600s-2.900-.9-3.400-2.600Z"/>'),
    tigela: svg('<path d="M3 10h18c0 4.300-2.300 7.400-5.300 8.500H8.300C5.300 17.400 3 14.300 3 10Z"/>', 2.2),
    senta: svg('<path d="M12 5.500v12.500M6.500 12.500 12 18l5.500-5.500"/>', 2.1),
    sol: svg('<path class="disco" d="M7.300 17.500a4.700 4.700 0 0 1 9.400 0z"/><path d="M3.500 17.500h17M12 6v2.600M4.900 9.900l1.900 1.700M19.100 9.900l-1.900 1.700"/>', 2.1),
    som: svg('<path d="M4 9.700v4.600h3.300l4.500 3.700V6L7.300 9.700Z"/><path class="onda" d="M15.300 9.200a4 4 0 0 1 0 5.600M18 6.700a7.500 7.500 0 0 1 0 10.600"/><path class="corta" d="m15.700 9.700 4.600 4.600M20.300 9.700l-4.600 4.600"/>', 2),
    amor: svg('<path d="M12 20S4.300 15.400 4.300 9.700A4.300 4.300 0 0 1 12 7.100a4.300 4.300 0 0 1 7.700 2.600C19.700 15.400 12 20 12 20Z"/>', 2.2)
  };
  const BAIXA = '(max-height:360px) and (min-width:520px)', DE_LADO = '(max-height:560px) and (min-width:640px),(max-height:780px) and (min-width:900px),(max-height:960px) and (min-width:1100px),' + BAIXA; // DE_LADO: celular ou tablet deitado e janela de computador; sobra largura e falta altura, então a gaveta abre à direita. BAIXA: deitado e ainda com a barra do navegador; as chapas encolhem para sobrar gramado
  const CSS = `
.apj{--j-a:#b5ed43;--j-ai:#161d10;--j-b:#b5ed43;--j-ch:rgba(19,23,24,.93);--j-pa:#232a2a;--j-tx:#f2f3ee;--j-mu:#b2bdb7;--j-li:#3d4642;--j-di:rgba(19,23,24,.60);--j-be:rgba(242,243,238,.26);--j-so:#ffc65c;position:fixed;inset:0;z-index:2147483200;overflow:hidden;background:#4f6a49 center/cover no-repeat;color:var(--j-tx);font:400 14px/1.35 Arial,sans-serif;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;overscroll-behavior:none;animation:apj-entra .22s ease-out;transition:opacity .16s ease-in}
.apj.some,.apj.saindo .apj-topo,.apj.saindo .apj-baixo,.apj.saindo .apj-recado,.apj.saindo .apj-balao,.apj.saindo .apj-canto{opacity:0!important;pointer-events:none;transition:opacity .16s ease-in}
.apj.claro{--j-ch:rgba(250,251,247,.96);--j-pa:#e8ece3;--j-tx:#202720;--j-mu:#535f54;--j-li:#cad2c5;--j-di:rgba(250,251,247,.80);--j-be:rgba(32,39,32,.20);--j-so:#a85a00}
.apj *{box-sizing:border-box}
.apj:focus{outline:0}
.apj [hidden]{display:none!important}
.apj button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
.apj button:focus-visible{outline:2px solid var(--j-b);outline-offset:2px}
.apj-cena{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:0;opacity:0;transition:opacity .28s}
.apj.pronto .apj-cena{opacity:1}
.apj .apj-chapa{background:var(--j-ch);border:1px solid var(--j-li);border-radius:16px;box-shadow:0 5px 16px rgba(8,14,10,.20)}
.apj-topo{position:absolute;left:0;right:0;top:0;display:flex;gap:8px;justify-content:center;padding:calc(10px + env(safe-area-inset-top,0px)) calc(12px + env(safe-area-inset-right,0px)) 0 calc(12px + env(safe-area-inset-left,0px));pointer-events:none}
.apj-topo>*{pointer-events:auto;min-height:50px}
.apj .apj-fecha{width:50px;flex:none;display:grid;place-items:center}
.apj-fecha svg{width:20px;height:20px}
.apj-placa{flex:1;min-width:0;max-width:320px;padding:7px 12px 8px;display:flex;flex-direction:column;justify-content:center;gap:5px}
.apj-placa strong{font:700 14px/1.15 Arial,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.apj-meds{display:flex;gap:12px}
.apj-med{display:flex;align-items:center;gap:5px;flex:1;min-width:0;max-width:96px}
.apj-med svg{width:13px;height:13px;flex:none;color:var(--j-mu)}
.apj-med i{flex:1;height:6px;border-radius:3px;background:var(--j-li);overflow:hidden}
.apj-med b{display:block;height:100%;border-radius:3px;background:var(--m);transition:width .6s cubic-bezier(.2,.7,.2,1)}
.apj .apj-moedas{flex:none;display:flex;align-items:center;gap:6px;padding:0 13px 0 11px;font:700 15px/1 Arial,sans-serif;font-variant-numeric:tabular-nums}
.apj-moedas svg{width:19px;height:19px;color:var(--j-b)}
.apj-recado{position:absolute;left:68px;right:68px;top:calc(72px + env(safe-area-inset-top,0px));width:fit-content;margin:0 auto;padding:10px 15px;font:700 13px/1.35 Arial,sans-serif;text-align:center;text-wrap:balance;transform:translateY(-6px);opacity:0;transition:opacity .18s,transform .18s;pointer-events:none}
.apj-recado.ve{opacity:1;transform:none}
.apj-espera{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:10px;padding:13px 18px;font:700 14px/1.3 Arial,sans-serif}
.apj-espera i{width:18px;height:18px;border-radius:50%;border:2.500px solid var(--j-li);border-top-color:var(--j-b);animation:apj-gira .8s linear infinite}
.apj .apj-espera button{min-height:44px;padding:0 16px;border-radius:12px;background:var(--j-a);color:var(--j-ai);font-weight:700}
.apj-baixo{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 calc(12px + env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) calc(12px + env(safe-area-inset-left,0px));pointer-events:none}
.apj .apj-doca{pointer-events:auto;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;width:100%;max-width:400px;padding:5px;border-radius:20px}
.apj .apj-doca button{min-height:54px;border-radius:15px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:700 12px/1.1 Arial,sans-serif;transition:background .15s,color .15s}
.apj-doca svg{width:23px;height:23px}
.apj .apj-doca button[aria-expanded=true]{background:var(--j-a);color:var(--j-ai)}
.apj .apj-gaveta{pointer-events:auto;position:relative;width:100%;max-width:560px;border-radius:20px;overflow:hidden;transition:transform .24s cubic-bezier(.2,.8,.2,1),opacity .18s,height .2s cubic-bezier(.2,.8,.2,1)}
.apj-gaveta.sai{transform:translateY(16px);opacity:0;pointer-events:none}
.apj-gaveta>*{transition:opacity .14s}
.apj-gaveta.leva>*{opacity:0}
.apj .apj-some{position:absolute;right:0;top:0;width:44px;height:44px;display:grid;place-items:center;padding:0 4px 4px 0;color:var(--j-tx);touch-action:manipulation}
.apj-some::before{content:"";position:absolute;right:0;top:0;width:72px;height:34px;background:linear-gradient(90deg,transparent,var(--j-ch) 40%);pointer-events:none}
.apj-some i{position:relative;width:28px;height:28px;border-radius:50%;background:var(--j-pa);display:grid;place-items:center;transition:transform .14s}
.apj-some:active i{transform:scale(.9)}
.apj-some svg{width:15px;height:15px}
.apj .apj-some:focus-visible{outline-offset:-4px;border-radius:16px}
.apj-devolve{position:absolute;inset:0;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:700 14px/1.25 Arial,sans-serif;text-align:center;pointer-events:none;opacity:0}
.apj-devolve small{font:400 12px/1.3 Arial,sans-serif;color:var(--j-mu)}
.apj-gaveta.leva>.apj-devolve{opacity:1}
.apj-lista{display:flex;gap:16px;overflow-x:auto;overscroll-behavior-x:contain;padding:14px 12px 2px;scrollbar-width:none;touch-action:pan-x}
.apj-lista::-webkit-scrollbar{display:none}
.apj-grupo>span{display:block;position:sticky;left:3px;width:max-content;font-size:12px;line-height:1;color:var(--j-mu);margin:0 0 10px 3px}
.apj-grupo{flex:none}
.apj-grupo>div{display:flex;gap:8px}
.apj .apj-carta{flex:0 0 94px;min-height:122px;padding:8px 6px 9px;border-radius:14px;background:var(--j-pa);border:2px solid transparent;display:flex;flex-direction:column;align-items:center;touch-action:pan-x}
.apj .apj-carta[aria-pressed=true]{border-color:var(--j-b)}
.apj-fig{height:58px;width:100%;display:grid;place-items:center;pointer-events:none}
.apj-fig img,.apj-fig canvas{max-width:76px;max-height:58px;display:block}
.apj-carta b{font:700 12px/1.2 Arial,sans-serif;flex:1;display:flex;align-items:center;text-align:center;margin:3px 0 4px}
.apj-preco{display:flex;align-items:center;gap:4px;font:400 12px/1 Arial,sans-serif;color:var(--j-mu);min-height:14px}
.apj-preco svg{width:13px;height:13px}
.apj-preco.meu{color:var(--j-tx);font-weight:700}
.apj-preco.uso::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--j-b)}
.apj-cores{display:flex;overflow-x:auto;overscroll-behavior-x:contain;padding:8px 8px 0;scrollbar-width:none;touch-action:pan-x}
.apj-cores::-webkit-scrollbar{display:none}
.apj .apj-cor{flex:1 0 44px;height:44px;position:relative;touch-action:pan-x}
.apj-cor::before,.apj-cor::after{content:"";position:absolute;left:50%;top:50%;width:32px;height:32px;margin:-16px;border-radius:50%}
.apj-cor::before{background:var(--c);box-shadow:0 0 0 1px var(--j-be),inset 0 -5px 7px -5px rgba(8,12,10,.34),inset 0 4px 6px -5px rgba(255,255,255,.55);transition:box-shadow .15s}
.apj-cor::after{width:24px;height:24px;margin:-12px;border:1px dashed var(--p);opacity:.62}
.apj-cor[aria-pressed=true]::before{box-shadow:0 0 0 2.500px var(--j-ch),0 0 0 5px var(--j-b),inset 0 -5px 7px -5px rgba(8,12,10,.34),inset 0 4px 6px -5px rgba(255,255,255,.55)}
.apj .apj-cor:focus-visible{outline-offset:-3px;border-radius:14px}
.apj-acao{display:flex;align-items:center;gap:12px;padding:10px 12px 12px;min-height:68px}
.apj-acao div{flex:1;min-width:0}
.apj-acao strong{display:block;font:700 14px/1.25 Arial,sans-serif}
.apj-acao small{display:block;font-size:12px;line-height:1.3;color:var(--j-mu)}
.apj .apj-faz{flex:none;min-height:46px;min-width:108px;padding:0 16px;border-radius:14px;background:var(--j-a);color:var(--j-ai);font:700 14px/1.15 Arial,sans-serif}
.apj .apj-faz:disabled{background:var(--j-pa);color:var(--j-mu);cursor:default}
.apj .apj-faz.leve{background:var(--j-pa);color:var(--j-tx)}
.apj-balao{position:absolute;left:0;top:0;width:54px;height:54px;border-radius:50%;background:#faf6f1!important;border:1px solid #e5ded6!important;color:#5b4a3a!important;display:grid;place-items:center;box-shadow:0 3px 9px rgba(20,40,27,.18);opacity:0;pointer-events:none;transition:opacity .2s}
.apj .apj-balao.ve{opacity:1;pointer-events:auto}
.apj-balao svg{width:26px;height:26px}
.apj-balao::before,.apj-balao::after{content:"";position:absolute;border-radius:50%;background:#faf6f1;border:1px solid #e5ded6}
.apj-balao::before{width:13px;height:13px;left:3px;bottom:-8px}
.apj-balao::after{width:7px;height:7px;left:-5px;bottom:-15px}
.apj .apj-canto{position:absolute;display:grid;place-items:center;width:48px;height:48px;padding:4px;border-radius:50%;color:var(--j-tx);transition:opacity .2s,transform .16s,visibility 0s}
.apj:not(.pronto) .apj-canto,.apj.aberta .apj-canto,.apj .apj-canto.cede{opacity:0;visibility:hidden;pointer-events:none;transition:opacity .16s,visibility 0s .16s}
.apj .apj-sol,.apj .apj-senta,.apj .apj-som,.apj .apj-guia{background:var(--j-di) content-box;transition:opacity .2s,transform .16s,background-color .16s,color .16s}
.apj .apj-sol::before,.apj .apj-senta::before,.apj .apj-som::before,.apj .apj-guia::before{content:"";position:absolute;inset:4px;border-radius:50%;box-shadow:inset 0 0 0 1px var(--j-be)}
.apj .apj-sol{left:calc(8px + env(safe-area-inset-left,0px));top:calc(68px + env(safe-area-inset-top,0px))}
.apj .apj-senta{right:calc(8px + env(safe-area-inset-right,0px));top:calc(68px + env(safe-area-inset-top,0px))}
.apj .apj-som{right:calc(8px + env(safe-area-inset-right,0px));top:calc(120px + env(safe-area-inset-top,0px))}
.apj .apj-guia{right:max(calc(22px + env(safe-area-inset-right,0px)),calc(50% - 190px));bottom:calc(86px + env(safe-area-inset-bottom,0px));touch-action:none}
.apj-sol:active,.apj-senta:active,.apj-som:active,.apj-guia:active{transform:scale(.93)}
.apj .apj-senta[aria-pressed=true],.apj .apj-guia[aria-pressed=true]{background-color:var(--j-a);color:var(--j-ai)}
.apj-sol svg{width:21px;height:21px}
.apj-sol .disco{fill:#f5a62300;transition:fill .3s}
.apj .apj-sol[aria-checked=true]{color:var(--j-so)}
.apj-sol[aria-checked=true] .disco{fill:#f5a623}
.apj-senta svg{width:20px;height:20px;transition:transform .22s cubic-bezier(.2,.8,.2,1)}
.apj-senta[aria-pressed=true] svg{transform:rotate(180deg)}
.apj-som svg{width:21px;height:21px}
.apj-som .corta,.apj-som[aria-checked=false] .onda{display:none}
.apj-som[aria-checked=false] .corta{display:inline}
.apj .apj-som[aria-checked=false]{color:var(--j-mu)}
.apj-guia i{width:17px;height:17px;border-radius:50%;border:2.300px solid currentColor;transition:transform .18s}
.apj-guia.foi i{transform:scale(.36)}
.apj .apj-abajur{left:max(calc(8px + env(safe-area-inset-left,0px)),calc(50% - 200px));bottom:calc(78px + env(safe-area-inset-bottom,0px));width:76px;height:92px;padding:0;border-radius:18px;touch-action:manipulation}
.apj .apj-abajur:focus-visible{outline-offset:-3px}
.apj-coracao{position:absolute;left:0;top:0;pointer-events:none}
.apj-leva{position:absolute;left:0;top:0;width:112px;pointer-events:none;z-index:3;filter:drop-shadow(0 8px 7px rgba(10,18,8,.35))}
@keyframes apj-entra{from{opacity:0}}
@keyframes apj-gira{to{transform:rotate(360deg)}}
@media ${DE_LADO}{.apj-baixo{flex-direction:row-reverse;align-items:flex-end}.apj-baixo.apj-troca{flex-direction:row}.apj .apj-doca{margin:0 auto}.apj .apj-doca button{min-width:76px;min-height:46px}.apj .apj-gaveta{max-width:min(520px,54vw)}}
@media (max-height:580px) and (max-width:619px){.apj .apj-abajur{width:62px;height:76px;bottom:calc(70px + env(safe-area-inset-bottom,0px))}.apj .apj-guia{bottom:calc(76px + env(safe-area-inset-bottom,0px))}}
@media (min-width:620px),${BAIXA}{.apj .apj-abajur{left:calc(10px + env(safe-area-inset-left,0px));bottom:0;width:78px;height:98px}.apj .apj-sol,.apj .apj-senta{top:calc(11px + env(safe-area-inset-top,0px))}.apj .apj-som{top:calc(63px + env(safe-area-inset-top,0px))}.apj .apj-guia{right:calc(22px + env(safe-area-inset-right,0px));bottom:calc(17px + env(safe-area-inset-bottom,0px))}.apj-recado{left:20px;right:20px;max-width:420px}}
@media (min-width:620px) and (min-height:640px){.apj .apj-abajur{left:calc(18px + env(safe-area-inset-left,0px));width:112px;height:142px}.apj .apj-sol,.apj .apj-senta,.apj .apj-som,.apj .apj-guia{width:56px;height:56px}.apj .apj-som{top:calc(71px + env(safe-area-inset-top,0px))}.apj .apj-guia{bottom:calc(17px + env(safe-area-inset-bottom,0px))}.apj-sol svg,.apj-som svg{width:24px;height:24px}.apj-senta svg{width:23px;height:23px}.apj-guia i{width:20px;height:20px}}
@media (max-height:580px) and (max-width:639px),${BAIXA}{.apj .apj-doca button{min-height:46px}.apj .apj-carta{min-height:104px;padding:6px 6px 7px}.apj-fig{height:46px}.apj-fig img,.apj-fig canvas{max-height:46px}.apj-lista{padding-top:9px}.apj-grupo>span{margin-bottom:8px}.apj .apj-some{padding-bottom:14px}.apj-some::before{height:29px}.apj-cores{padding-top:4px}.apj .apj-cor{height:40px}.apj-acao{min-height:0;padding:7px 12px 9px}}
@media ${BAIXA}{.apj-topo{padding-top:calc(6px + env(safe-area-inset-top,0px))}.apj-topo>*{min-height:44px}.apj .apj-fecha{width:44px}.apj-placa{max-width:min(320px,44vw);padding:3px 12px 4px;gap:3px}.apj-recado{top:calc(56px + env(safe-area-inset-top,0px))}.apj .apj-sol,.apj .apj-senta{top:calc(4px + env(safe-area-inset-top,0px))}.apj .apj-som{top:calc(54px + env(safe-area-inset-top,0px))}.apj-baixo{padding-bottom:calc(6px + env(safe-area-inset-bottom,0px))}.apj .apj-doca{max-width:330px;padding:3px;border-radius:17px}.apj .apj-doca button{min-height:44px;border-radius:13px;gap:2px}.apj-doca svg{width:20px;height:20px}.apj .apj-abajur{width:70px;height:88px}.apj .apj-guia{bottom:calc(8px + env(safe-area-inset-bottom,0px))}}
@media (prefers-reduced-motion:reduce){.apj,.apj *{animation-duration:.01s!important;transition-duration:.01s!important}}`;

  const escapa = t => String(t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const claridade = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };
  const escurece = (h, k) => { const n = parseInt(h.slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * k).toString(16).padStart(2, '0')).join(''); };
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, webp = b => 'data:image/webp;base64,' + b, imagem = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };

  // cuidados: caem devagar com o tempo e param num piso. Descansar do treino nunca prejudica o bicho
  const PISO = {barriga: 25, alegria: 35}, QUEDA = {barriga: 1.55, alegria: 1.8};
  function cuidadoAgora(c, agora) { const o = {barriga: 58, alegria: 62, racao: '', dica: 0, toca: 0, bola: 'ball', em: agora, ...(c || {})}, h = Math.max(0, (agora - o.em) / 36e5); for (const k of ['barriga', 'alegria']) { const v = limita(Number(o[k]) || 0, 0, 100); o[k] = v <= PISO[k] ? v : Math.max(PISO[k], v - h * QUEDA[k]); } o.em = agora; return o; }

  // coração que sobe da cabeça dele
  function coracao(pai, antes, {x, y, n, k}, calmo) {
    for (let i = 0; i < (calmo ? Math.min(1, n) : n); i++) {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), t = limita(k * .42, 18, 38) * (.8 + Math.random() * .4); s.setAttribute('viewBox', '-36 -37 72 72'); s.setAttribute('width', t); s.setAttribute('height', t); s.setAttribute('class', 'apj-coracao'); s.setAttribute('aria-hidden', 'true');
      s.innerHTML = '<defs><linearGradient id="apjc" x1=".2" y1="0" x2=".75" y2="1"><stop offset="0" stop-color="#ff8d8a"/><stop offset=".5" stop-color="#ef5560"/><stop offset="1" stop-color="#c93550"/></linearGradient></defs><path fill="url(#apjc)" d="M0 33C-13 21-35 7-35-13-35-29-22-36-12-34-5-33-1-28 0-23 1-28 5-33 12-34 22-36 35-29 35-13 35 7 13 21 0 33Z"/><ellipse cx="-17" cy="-20" rx="8" ry="4.6" transform="rotate(-40 -17 -20)" fill="#ffd9d2" opacity=".6"/>'; pai.insertBefore(s, antes);
      const x0 = x - t / 2 + (Math.random() - .5) * k * .9, y0 = y - t, o = (Math.random() - .5) * 26, a = s.animate([{transform: `translate(${x0}px,${y0 + 8}px) scale(.3)`, opacity: 0}, {transform: `translate(${x0 + o * .5}px,${y0 - 18}px) scale(1.06)`, opacity: 1, offset: .22}, {transform: `translate(${x0 + o}px,${y0 - 46}px) scale(1)`, opacity: 1, offset: .62}, {transform: `translate(${x0 + o * 1.3}px,${y0 - 78}px) scale(.92)`, opacity: 0}], {duration: 1300 + Math.random() * 400, delay: i * 70, easing: 'cubic-bezier(.3,.6,.5,1)', fill: 'backwards'}); a.onfinish = () => s.remove();
    }
  }

  let aberto = null;
  function fechar(ja) { return aberto ? (aberto[ja ? 'sai' : 'fecha'](), true) : false; } // ja: sem esperar nem gravar (a conta mudou)
  // voltar do Android / Esc: primeiro recolhe a gaveta, depois sai
  function voltar() { return aberto ? (aberto.volta(), true) : false; }

  function abrir(casa) {
    if (aberto) return aberto;
    const claro = !!casa.claro, figuras = casa.figuras, dados = {pet: null}, casas = {}, calmo = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const item = id => id === 'racao' ? RACAO : casa.catalogo.find(i => i.id === id), nome = () => casa.estado().name || 'Seu pet', chao = () => AP_PET_LUGAR.piso(casa.fundo.id); let cor = '', especie = '';
    if (!document.getElementById('apPetJogoCss')) { const s = document.createElement('style'); s.id = 'apPetJogoCss'; s.textContent = CSS; document.head.append(s); }
    const raiz = document.createElement('section'); raiz.className = 'apj' + (claro ? ' claro' : ''); raiz.id = 'apPetJogo'; raiz.tabIndex = -1; raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', 'Brincar com ' + nome());
    // quem é o pet, onde está e a cor do aplicativo
    function le() { const [e, f, p] = casa.chave.split('/'); especie = e; dados.pet = {corpo: casa.corpo, especie: e, fase: f, pelagem: p}; casas[casa.fundo.id] = casa.fundo.uri; cor = /^#[0-9a-f]{6}$/i.test(casa.cor || '') ? casa.cor : '#b5ed43'; const L = claridade(cor); for (const [k, v] of [['a', cor], ['ai', L > .5 ? '#161d10' : '#ffffff'], ['b', claro && L > .55 ? escurece(cor, .62) : !claro && L < .22 ? '#dfe6dc' : cor]]) raiz.style.setProperty('--j-' + k, v); raiz.style.backgroundImage = casa.fundo.uri ? 'url("' + casa.fundo.uri + '")' : ''; }
    le();
    const med = (id, rot, des, c) => `<span class="apj-med" data-med="${id}" role="meter" aria-label="${rot}" aria-valuemin="0" aria-valuemax="100" style="--m:${c}">${des}<i><b></b></i></span>`;
    raiz.innerHTML = `<canvas class="apj-cena" tabindex="-1" role="img"></canvas>
<header class="apj-topo"><button type="button" class="apj-chapa apj-fecha" aria-label="Sair da brincadeira">${DES.fecha}</button><div class="apj-chapa apj-placa"><strong>${escapa(nome())}</strong><div class="apj-meds">${med('barriga', 'Barriguinha', DES.tigela, '#eaa23a')}${med('alegria', 'Alegria', DES.amor, '#ec6469')}</div></div><button type="button" class="apj-chapa apj-moedas">${DES.moeda}<span></span></button></header>
<p class="apj-chapa apj-recado" role="status" aria-live="polite"></p>
<button type="button" class="apj-balao" aria-label=""></button>
<button type="button" class="apj-canto apj-sol" data-canto="sol" role="switch" aria-checked="false" aria-label="Fim de tarde" hidden>${DES.sol}</button><button type="button" class="apj-canto apj-abajur" data-canto="abajur" role="switch" aria-checked="false"></button><button type="button" class="apj-canto apj-senta" data-canto="senta" aria-pressed="false">${DES.senta}</button><button type="button" class="apj-canto apj-som" data-canto="som" role="switch" aria-checked="true" aria-label="Som">${DES.som}</button><button type="button" class="apj-canto apj-guia" data-canto="guia" aria-pressed="false"><i></i></button>
<div class="apj-baixo"><div class="apj-chapa apj-gaveta sai" hidden><div class="apj-lista"></div><div class="apj-cores" role="group" aria-label="Cor da peça" hidden></div><div class="apj-acao"><div><strong></strong><small></small></div><button type="button" class="apj-faz"></button></div><button type="button" class="apj-some" aria-label="Fechar"><i>${DES.fecha}</i></button><p class="apj-devolve" aria-hidden="true"><span></span><small>ou aqui para desistir</small></p></div>
<nav class="apj-chapa apj-doca" aria-label="Cuidar do pet">${[['comida', 'Comida'], ['brinquedos', 'Brinquedos'], ['roupas', 'Roupas'], ['casinha', 'Casinha']].map(([k, t]) => `<button type="button" data-gaveta="${k}" aria-expanded="false">${DES[k]}<span>${t}</span></button>`).join('')}</nav></div>
<div class="apj-chapa apj-espera"><i></i><span>Chamando ${escapa(nome())}…</span></div>`;
    const $ = s => raiz.querySelector(s); let tela = $('.apj-cena'); const topo = $('.apj-topo'), lista = $('.apj-lista'), coresEl = $('.apj-cores'), gavetaEl = $('.apj-gaveta'), acao = $('.apj-faz'), balao = $('.apj-balao'), recadoEl = $('.apj-recado'), doca = $('.apj-doca');
    let P = null, pronto = false, vivo = true, gaveta = '', escolhido = '', prova = '', tinta = {}, cuidado = cuidadoAgora(casa.cuidado(), Date.now()), recadoT = 0, saindo = false, moedasV = casa.estado().coins, minis = {}, comendo = null, levando_ = false, foco = document.activeElement, salvarT = 0, vez = 0;
    const alma = () => P && P.pet && P.pet.alma;
    function dizChao() { const c = chao().em; tela.setAttribute('aria-label', `Área de brincar. Toque ${c} para chamar, passe o dedo no pet para fazer carinho, segure a bola para jogar.`); $('.apj-devolve span').textContent = `Solte ${c} para servir`; }
    dizChao();

    // ---- cuidados e recados ------------------------------------------------------------------------------------
    function salva() { cuidado.em = Date.now(); clearTimeout(salvarT); salvarT = setTimeout(() => casa.guardar({...cuidado}), 250); }
    function sobe(k, v) { cuidado[k] = limita(cuidado[k] + v, 0, 100); pintaMedidas(); salva(); }
    function pintaMedidas() { for (const k of ['barriga', 'alegria']) { const e = $(`[data-med=${k}]`), v = Math.round(cuidado[k]); e.setAttribute('aria-valuenow', v); e.querySelector('b').style.width = Math.max(4, v) + '%'; } }
    function pintaMoedas() { const alvo = casa.estado().coins, e = $('.apj-moedas span'), de = moedasV, t0 = performance.now(); $('.apj-moedas').setAttribute('aria-label', alvo + ' moedas. Ver como ganhar'); moedasV = alvo; if (de === alvo || calmo) { e.textContent = alvo; return; } const passo = t => { const k = limita((t - t0) / 450, 0, 1); e.textContent = Math.round(de + (alvo - de) * (1 - Math.pow(1 - k, 3))); if (k < 1 && vivo) requestAnimationFrame(passo); }; requestAnimationFrame(passo); }
    function recado(t, seg = 2.8) { clearTimeout(recadoT); recadoEl.textContent = t; recadoEl.classList.add('ve'); recadoT = setTimeout(() => recadoEl.classList.remove('ve'), seg * 1000); }
    function calaRecado() { clearTimeout(recadoT); recadoEl.classList.remove('ve'); }

    // som: ligado de fábrica; a escolha fica guardada. Só toca depois de um toque na tela, como o navegador exige, e se cala com o aplicativo em segundo plano
    const som = AP_PET_SOM.criar({mudo: !!cuidado.mudo}), acordaSom = () => som.acorda(), some_ = () => som.pausa(document.hidden); for (const t of ['pointerdown', 'pointerup', 'click', 'keydown']) raiz.addEventListener(t, acordaSom, true); document.addEventListener('visibilitychange', some_);

    const FAZ = {
      coracao: d => coracao(raiz, topo, d, calmo),
      comeu(d) { const c = COMIDAS[d.id]; if (!comendo) return; comendo = null; sobe('barriga', c.enche); sobe('alegria', c.anima + (d.favorita ? 8 : 0)); recado(d.favorita ? nome() + ' adorou! É a comida preferida.' : nome() + ' comeu tudo.'); },
      trouxe: () => sobe('alegria', 9),
      carinho() { som.voz('carinho'); sobe('alegria', 2.5); if (cuidado.dica < 2) { cuidado.dica = 2; salva(); setTimeout(dicaToca, 5200); } },
      mordeu: () => som.morde('come'), pegou: () => som.morde('pega'), boceja: () => som.voz('boceja'), bravo: () => som.voz('bravo'),
      estado(d) { querT = 0; if (!['LieDown', 'Sleep', 'Stretch', 'Idle'].includes(d.estado)) som.cala(.2, 'boceja'); if (d.estado === 'Petting') som.voz('carinho'); else if (d.estado !== 'Angry') som.cala(.5, 'carinho'); }, bola: () => { if (gaveta === 'brinquedos') pintaLista(); }, nivel(d) { cuidado.nivel = d.nivel; salva(); }, perdeu, voltou
    };

    // balão de pensamento: aparece só quando ele quer algo e nenhuma gaveta está aberta
    let querT = 0, quer = '', chegouEm = 0, teto = 63; // teto: onde acabam as chapas de cima
    function quadro(t) {
      if (!pronto) return; if (!chegouEm) chegouEm = t;
      if (t > querT) { querT = t + .5; const antes = quer, S = alma().S, quieto = ['Idle', 'Walk', 'Turn', 'Sit', 'LieDown', 'LookAround', 'Curious', 'Stretch'].includes(S.estado); quer = gaveta || comendo || levando_ || P.bola.tem || S.noite || S.ouve || !quieto || t - chegouEm < 3 ? '' : cuidado.barriga < 42 ? 'comida' : cuidado.alegria < 48 ? 'brinquedos' : ''; if (quer !== antes) { balao.classList.toggle('ve', !!quer); if (quer) { balao.innerHTML = quer === 'comida' ? DES.comida : DES.brinquedos; balao.setAttribute('aria-label', quer === 'comida' ? nome() + ' está com fome. Abrir comidas' : nome() + ' quer brincar. Abrir brinquedos'); } } }
      if (quer) { const [x, y] = P.topo(), Y = Math.max(teto + 13, y - 52); balao.style.transform = `translate(${limita(x + 26, Y < teto + 62 ? 64 : 8, raiz.clientWidth - (Y < teto + 165 ? 122 : 64))}px,${Y}px)`; /* sem encostar na barra, no sol, na setinha nem no som */ }
      const S = alma().S; som.lugar(casa.fundo.id, S.noite); poe_(abajur, 'aria-checked', S.noite); poe_(seta, 'aria-pressed', S.ouve > 0); poe_(aro, 'aria-pressed', P.est.seguir); aro.classList.toggle('foi', P.guia.on);
      if (t > cedeT) { cedeT = t + .2; let mudou = false; for (const b of [sol, abajur, seta, alto, aro]) { const l = embaixo(b) || (b === sol && S.noite); if (l !== b.classList.contains('cede')) { b.classList.toggle('cede', l); mudou = mudou || b === abajur; } } if (mudou) poeAbajur(); }
    }

    // ---- sol, abajur, setinha, som e círculo: cinco botões sem texto, nos cantos da cena ---------------------------
    // abajur: aceso, anoitece e ele dorme; apagado, ele acorda e se espreguiça · setinha: ele senta e presta atenção; de novo, dispensa · círculo: puxado, ele segue o dedo enquanto o dedo estiver na tela; tocado, todo dedo no gramado o conduz, até tocar de novo
    // quem sabe como o pet está é o motor: a cada quadro os botões só mostram isso. Bola parada embaixo de um deles: ele sai da frente
    // sol: só a luz, o pet nem percebe. Fica como foi deixado, também na próxima vez, e não aparece onde já é noite: no Luar e com o abajur aceso
    const sol = $('.apj-sol'), abajur = $('.apj-abajur'), seta = $('.apj-senta'), alto = $('.apj-som'), aro = $('.apj-guia'), dito = {}, poe_ = (b, k, l) => { if (b.getAttribute(k) !== String(l)) b.setAttribute(k, l); }, ensina = (k, t) => { if (!dito[k]) { dito[k] = 1; ensinou = performance.now(); recado(t, 3.6); } }; let cedeT = 0, puxa = null, ensinou = -1e9;
    const embaixo = b => { const B = P.bola; if (!B.tem || B.mao || B.boca || !B.parada) return false; const [x, y] = P.projeta([B.x, B.y, B.z]), r = b.getBoundingClientRect(), c = tela.getBoundingClientRect(), X = x + c.left, Y = y + c.top; return Math.hypot(Math.max(r.left - X, X - r.right, 0), Math.max(r.top - Y, Y - r.bottom, 0)) < 24; };
    function poeAbajur() { if (!P) return; if (!pronto || gaveta || saindo || abajur.classList.contains('cede')) return P.abajur(null); const r = abajur.getBoundingClientRect(), c = tela.getBoundingClientRect(); P.abajur({x: r.left - c.left + r.width / 2, y: r.bottom - c.top - r.width * .2, w: r.width * .94}); }
    function poeSol(ja) { const l = !!cuidado.tarde; sol.hidden = !P.temTarde(); poe_(sol, 'aria-checked', l); P.tarde(l, ja); }
    function poeSom() { poe_(alto, 'aria-checked', !cuidado.mudo); som.mudo(!!cuidado.mudo); }
    function nomeia() { const n = nome(); abajur.setAttribute('aria-label', 'Abajur: aceso, ' + n + ' dorme; apagado, ' + n + ' acorda'); seta.setAttribute('aria-label', 'Chamar a atenção: ' + n + ' senta e olha para você'); aro.setAttribute('aria-label', n + ' segue o dedo'); }
    function toca(k) {
      if (!pronto || gaveta) return; const S = alma().S, n = nome(); if (k === 'som') { cuidado.mudo = cuidado.mudo ? 0 : 1; salva(); return poeSom(); }
      if (k === 'sol') { if (S.noite || sol.hidden) return; cuidado.tarde = cuidado.tarde ? 0 : 1; salva(); poeSol(); if (cuidado.tarde) ensina(k, 'Fim de tarde. Para voltar ao dia, toque de novo.'); return; }
      if (k !== 'guia') P.seguir(false);
      if (k === 'abajur') { const l = !S.noite; P.dorme(l); if (l && S.noite) ensina(k, 'Boa noite, ' + n + '. Para acordar, apague o abajur.'); }
      else if (k === 'senta') { const l = !S.ouve; P.atento(l); if (l && S.ouve) ensina(k, n + ' está prestando atenção em você.'); }
      else { const l = !P.est.seguir; P.seguir(l); if (l) ensina(k, 'Passe o dedo no gramado: ' + n + ' vai atrás.'); }
    }
    // o círculo fica a mais de 40 pontos da borda da tela: arrastar de mais perto dela é o gesto de voltar do Android
    aro.addEventListener('pointerdown', e => { if (!pronto || puxa) return; puxa = {p: e.pointerId, x: e.clientX, y: e.clientY, foi: false}; try { aro.setPointerCapture(e.pointerId); } catch (_) {} });
    aro.addEventListener('pointermove', e => { if (!puxa || e.pointerId !== puxa.p || !pronto) return; if (!puxa.foi && Math.hypot(e.clientX - puxa.x, e.clientY - puxa.y) < 10) return; puxa.foi = true; const c = tela.getBoundingClientRect(); P.conduz(e.clientX - c.left, e.clientY - c.top); });
    for (const t of ['pointerup', 'pointercancel']) aro.addEventListener(t, e => { if (!puxa || e.pointerId !== puxa.p) return; const foi = puxa.foi; puxa = null; if (!foi) return; if (P) P.conduz(); raiz.dataset.levou = '1'; setTimeout(() => delete raiz.dataset.levou, 60); }); // soltou: o clique que vem junto não liga o círculo

    // ---- guarda-roupa ------------------------------------------------------------------------------------------
    const roupaDe = extra => { const e = casa.estado().equipped || {}, o = {}; for (const l of LUGARES) o[l] = e[l] || ''; if (extra) o[ondeVai(extra)] = extra; return o; };
    const ondeVai = id => (item(id) || {}).kind, daPrateleira = k => casa.catalogo.filter(i => i.kind === k).map(i => i.id);
    // a casinha que está no gramado: a comprada, ou a que ele está olhando na gaveta. `ja` põe sem esperar o pet sair da frente
    const minhaCasinha = () => (casa.estado().equipped || {}).den || '', poeCasinha = (id = minhaCasinha(), ja) => { if (P) P.casinha(id, ja, id && item(id).dye ? rgb(hexDe(id)) : null); };
    let vestindo = '';
    // cor do pano: a guardada com a peça ou, na que ainda não é sua, a que está em prova. Sem escolha, a de fábrica; faixa e camiseta, de fábrica, são da cor do aplicativo
    const FABRICA = AP_PET_TRAJE.TOM, tomDe = id => (meu(id) ? (casa.estado().dyes || {})[id] : tinta[id]) || '', corDe = t => casa.tintas.find(c => c.id === t), hexDe = id => (corDe(tomDe(id)) || {}).hex || FABRICA[id] || cor;
    function vestir(o) { const C = {}; for (const l of LUGARES) if (o[l] && tomDe(o[l])) C[o[l]] = rgb(hexDe(o[l])); const marca = JSON.stringify([o, C]); if (!P || marca === vestindo) return; vestindo = marca; P.veste(o, rgb(cor), C); }
    // a fila de cores da peça escolhida: primeiro a de fábrica, depois as da lista, sem repetir a que é quase igual a ela
    const longe = (a, b) => Math.hypot(...a.map((v, j) => v - b[j])) > .10, coresDe = id => [{id: '', name: FABRICA[id] ? 'Cor original' : 'Cor do seu aplicativo', hex: FABRICA[id] || cor}, ...casa.tintas.filter(t => longe(rgb(t.hex), rgb(FABRICA[id] || cor)))];
    function pintaCores() {
      const id = ['roupas', 'casinha'].includes(gaveta) ? escolhido : '', tem = !!id && !!item(id).dye, t = tem && tomDe(id); if (coresEl.dataset.de !== (tem ? id : '')) { coresEl.dataset.de = tem ? id : ''; coresEl.scrollLeft = 0; if (tem) coresEl.innerHTML = coresDe(id).map(c => `<button type="button" class="apj-cor" data-cor="${c.id}" aria-label="${escapa(c.name)}" style="--c:${c.hex};--p:${claridade(c.hex) > .55 ? '#23282a' : '#f4f2ea'}"></button>`).join(''); }
      coresEl.hidden = !tem; if (!tem) return; const achou = coresEl.querySelector(`[data-cor="${t}"]`); coresEl.querySelectorAll('.apj-cor').forEach(b => b.setAttribute('aria-pressed', String(b === (achou || coresEl.firstElementChild))));
      if (achou && (achou.offsetLeft < coresEl.scrollLeft || achou.offsetLeft + 44 > coresEl.scrollLeft + coresEl.clientWidth)) coresEl.scrollLeft = achou.offsetLeft - coresEl.clientWidth / 2 + 22;
    }
    function colore(t) { const id = escolhido; if (!pronto || !id || t === tomDe(id)) return; if (!meu(id)) tinta[id] = t; else if (!aplica([['dye', id + ':' + t]])) return; if (gaveta === 'casinha') poeCasinha(id, true); else vestir(roupaDe(id)); const f = lista.querySelector(`[data-item="${id}"] .apj-fig`); if (f) mini(id).then(c => { if (f.isConnected) f.replaceChildren(c); }).catch(() => {}); pintaAcao(); }

    // ---- figuras das cartas ------------------------------------------------------------------------------------
    // comida e brinquedo: fotografia do próprio modelo, já pronta. Roupa: a figura da peça, recortada e na cor escolhida
    async function mini(id) {
      const V = casa.vitrine[id], q = V ? casa.vitrine[id + ':m'] && {m: casa.vitrine[id + ':m'], t: FABRICA[id]} : figuras.mascaras[id] && figuras.mascaras[id].f, tom = q && (tomDe(id) || !FABRICA[id]) ? hexDe(id) : '', chave = id + tom; if (minis[chave]) return minis[chave]; if (V && !tom) { const i = await imagem(webp(V)); i.alt = ''; i.draggable = false; i.style.width = (BOLAS[id] ? 52 : 76) + 'px'; return minis[chave] = i; }
      const S = 2, i = await imagem(webp(V || (figuras.avulsas[id] || figuras.pecas[id].f).i)), w = i.width, h = i.height, c = document.createElement('canvas'), g = c.getContext('2d'), t = document.createElement('canvas'); t.width = w; t.height = h; const k = t.getContext('2d', {willReadFrequently: true}); if (tom) { k.drawImage(await imagem(webp(q.m)), 0, 0); } const M = tom && k.getImageData(0, 0, w, h).data; k.clearRect(0, 0, w, h); k.drawImage(i, 0, 0); const D = k.getImageData(0, 0, w, h), d = D.data; if (M) AP_PET_TINTA.figura(d, M, id, q.t, rgb(tom)); if (V) { k.putImageData(D, 0, 0); t.style.width = '76px'; return minis[chave] = t; } let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) { if (d[o + 3] < 240 && Math.max(d[o], d[o + 1], d[o + 2]) < 70) d[o + 3] = 0; if (d[o + 3] > 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
      k.putImageData(D, 0, 0);
      const lw = x1 - x0 + 1, lh = y1 - y0 + 1, e = Math.min(74 * S / lw, 56 * S / lh, 1.6); c.width = Math.round(lw * e); c.height = Math.round(lh * e); g.imageSmoothingQuality = 'high'; g.drawImage(t, x0, y0, lw, lh, 0, 0, c.width, c.height); c.style.width = c.width / S + 'px'; return minis[chave] = c;
    }

    // ---- gavetas -----------------------------------------------------------------------------------------------
    const meu = id => id === 'ball' || id === 'racao' || casa.estado().owned.includes(id), usando = id => (casa.estado().equipped || {})[ondeVai(id)] === id, emJogo = id => !!P && P.bola.tem && P.bola.tipo === id;
    function preco(id) {
      const s = casa.estado(), m = `${DES.moeda}${item(id).price}`;
      if (id === 'racao') return cuidado.racao === casa.hoje() ? 'Servida hoje' : 'Grátis hoje';
      if (COMIDAS[id]) return s.food?.[id] ? `<b class="apj-tem">Tem ${s.food[id]}</b>` : m;
      return id === 'ball' ? 'Grátis' : meu(id) ? 'Já tem' : m;
    }
    function carta(id) { const uso = !COMIDAS[id] && (BOLAS[id] ? emJogo(id) : usando(id)), p = uso ? (BOLAS[id] ? 'Em jogo' : item(id).kind === 'den' ? chao().em.replace('n', 'N') : 'Usando') : preco(id); return `<button type="button" class="apj-carta" data-item="${id}" aria-pressed="${id === escolhido}"><span class="apj-fig"></span><b>${escapa(item(id).name)}</b><span class="apj-preco${uso ? ' uso meu' : p === 'Já tem' ? ' meu' : ''}">${p}</span></button>`; }
    function pintaLista() {
      const rolagem = lista.scrollLeft, G = gaveta === 'comida' ? [['Comidas', Object.keys(COMIDAS)]] : gaveta === 'brinquedos' ? [['Brinquedos', Object.keys(BOLAS)]] : gaveta === 'casinha' ? [['Casinhas', daPrateleira('den')]] : PRATELEIRA.map(p => [p[0], daPrateleira(p[1])]).filter(p => p[1].length);
      lista.innerHTML = G.map(([t, l]) => `<div class="apj-grupo"><span>${t}</span><div>${l.map(carta).join('')}</div></div>`).join('');
      lista.querySelectorAll('.apj-carta').forEach(e => mini(e.dataset.item).then(c => { if (e.isConnected) e.querySelector('.apj-fig').append(c); }).catch(() => {})); lista.scrollLeft = rolagem; pintaAcao();
    }
    function pintaAcao() {
      pintaCores(); const id = escolhido, [t, s] = gavetaEl.querySelectorAll('.apj-acao strong,.apj-acao small'), e = casa.estado(), falta = id ? item(id).price - e.coins : 0; acao.hidden = !id; acao.disabled = false; acao.classList.remove('leve');
      if (!id) { t.textContent = {comida: 'O que ' + nome() + ' vai comer?', brinquedos: 'Escolha o brinquedo', roupas: 'Vista ' + nome(), casinha: 'Uma casinha para ' + nome()}[gaveta]; s.textContent = {comida: `Toque para escolher ou arraste até ${chao().ate}.`, brinquedos: 'Depois é só segurar a bola e jogar.', roupas: 'Toque para provar. Passe o dedo para girar.', casinha: 'Toque para ver no cenário.'}[gaveta]; return; }
      t.textContent = item(id).name; s.textContent = item(id).copy;
      const custa = v => { acao.disabled = falta > 0; acao.textContent = falta > 0 ? (falta === 1 ? 'Falta 1 moeda' : 'Faltam ' + falta + ' moedas') : v; if (falta > 0) s.textContent = 'Cada treino completo rende 100 moedas.'; };
      if (gaveta === 'comida') { if (COMIDAS[id].favorita === especie) s.textContent = 'É a comida preferida de ' + nome() + '.'; if (id === 'racao') { const ja = cuidado.racao === casa.hoje(); acao.disabled = ja; acao.textContent = ja ? 'Volta amanhã' : 'Servir'; } else if (e.food?.[id]) acao.textContent = 'Servir'; else custa('Servir · ' + item(id).price); }
      else if (gaveta === 'brinquedos') { if (emJogo(id)) { acao.textContent = 'Guardar'; acao.classList.add('leve'); s.textContent = `Está ${chao().em}. Segure a bola e jogue.`; } else if (meu(id)) acao.textContent = 'Brincar'; else custa('Comprar · ' + item(id).price); }
      else if (usando(id)) { acao.textContent = 'Tirar'; acao.classList.add('leve'); s.textContent = !item(id).dye ? gaveta === 'casinha' ? 'Toque nela e ' + nome() + ' vai dormir lá dentro.' : nome() + ' está usando.' : tomDe(id) ? 'Cor: ' + corDe(tomDe(id)).name.toLowerCase() + '.' : 'Toque numa cor para trocar.'; }
      else if (gaveta === 'casinha' && !meu(id)) custa('Comprar · ' + item(id).price);
      else if (meu(id)) acao.textContent = 'Usar'; else { custa('Comprar · ' + item(id).price); if (falta <= 0) s.textContent = tomDe(id) ? 'Provando em ' + corDe(tomDe(id)).name.toLowerCase() + '.' : 'Provando. ' + item(id).copy; }
    }
    function abreGaveta(k) {
      if (!pronto || gaveta === k) return fechaGaveta(); calaRecado(); const vinha = gaveta, A = alma(); gaveta = k; escolhido = ''; desfazProva(); gavetaEl.classList.remove('leva'); gavetaEl.style.height = ''; lista.scrollLeft = 0; pintaLista(); gavetaEl.hidden = false; raiz.classList.add('aberta'); P.seguir(false); if (!vinha) requestAnimationFrame(() => gavetaEl.classList.remove('sai'));
      raiz.querySelectorAll('[data-gaveta]').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.gaveta === k))); const dele = k === 'casinha' ? !A.S.noite && !P.toca.id : k !== 'roupas'; /* casinhas: com uma no gramado, a cena é dela e ele fica onde está; sem nenhuma, ele vem para a parte livre. Dormindo com o abajur aceso, continua dormindo */ if (dele && A.S.estado === 'Sleep') A.acorda(); mede(); P.vitrine(k === 'casinha'); P.prova(k === 'roupas'); P.atende(dele); querT = 0;
    }
    function fechaGaveta() { if (!gaveta) return; if (gaveta === 'roupas' && casa.vestiu) setTimeout(() => vivo && !gaveta && casa.vestiu(), 900); gaveta = ''; escolhido = ''; desfazProva(); raiz.classList.remove('aberta'); gavetaEl.classList.add('sai'); setTimeout(() => { if (!gaveta) gavetaEl.hidden = true; }, 240); raiz.querySelectorAll('[data-gaveta]').forEach(b => b.setAttribute('aria-expanded', 'false')); mede(); if (P) { P.vitrine(false); P.prova(false); P.atende(false); } }
    function desfazProva() { tinta = {}; if (!prova) return; const den = item(prova).kind === 'den'; prova = ''; if (den) poeCasinha(); else vestir(roupaDe()); }
    function escolhe(id) {
      escolhido = id; if (gaveta === 'roupas') { prova = meu(id) ? '' : id; if (!usando(id)) setTimeout(() => { if (vivo && P && escolhido === id) { vestir(roupaDe(id)); alma().festeja(false); } }, 20); if (meu(id) && !usando(id)) return usa(id); if (usando(id)) vestir(roupaDe()); } else if (gaveta === 'casinha') { prova = meu(id) ? '' : id; if (meu(id) && !usando(id)) return usa(id); poeCasinha(id); } else if (P) P.prepara(id);
      lista.querySelectorAll('.apj-carta').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.item === id))); pintaAcao(); aVista();
    }
    function aVista() { const c = lista.querySelector('.apj-carta[aria-pressed=true]'); if (!c) return; const a = lista.getBoundingClientRect(), b = c.getBoundingClientRect(), d = b.left < a.left + 12 ? b.left - a.left - 12 : b.right > a.right - 12 ? b.right - a.right + 12 : 0; if (Math.abs(d) > 1) lista.scrollBy({left: d, behavior: calmo ? 'auto' : 'smooth'}); } // a carta tocada aparece inteira
    function aplica(l) { const r = casa.aplicar(l); if (!r.ok) recado(r.error || 'Não foi possível salvar agora.'); else if (r.aviso) setTimeout(() => vivo && recado(r.aviso, 4.5), 40); pintaMoedas(); return r.ok; }
    function usa(id) { if (aplica([['use', id]])) { prova = ''; if (item(id).kind === 'den') { poeCasinha(); return pintaLista(); } vestir(roupaDe()); if (alma()) alma().festeja(true); } pintaLista(); }
    function age() {
      const id = escolhido; if (!id || acao.disabled || !pronto) return;
      if (gaveta === 'comida') return serve(id); if (gaveta === 'brinquedos') { if (emJogo(id)) { P.tiraBola(); return fechaGaveta(); } if (!meu(id)) { if (!aplica([['buy', id]])) return; pintaLista(); } return joga(id); }
      if (usando(id)) { if (aplica([['remove', ondeVai(id)]])) { if (gaveta === 'casinha') poeCasinha(); else vestir(roupaDe()); escolhido = ''; pintaLista(); } return; }
      if (meu(id)) return usa(id); if (aplica([['buy', id], ['use', id], ...(tinta[id] ? [['dye', id + ':' + tinta[id]]] : [])])) { prova = ''; sobe('alegria', 6); if (gaveta === 'casinha') { fechaGaveta(); poeCasinha(); P.visita(); cuidado.toca = 1; salva(); return recado('Toque na casinha: ' + nome() + ' entra e dorme lá dentro.', 4.5); } vestir(roupaDe()); alma().festeja(true); pintaLista(); }
    }
    function serve(id, x, y) {
      if (!pronto) return; if (comendo) return recado(nome() + ' ainda está comendo.'); if (cuidado.barriga >= 95) return recado(nome() + ' está satisfeito. Guarde para depois.');
      if (id === 'racao') { if (cuidado.racao === casa.hoje()) return recado('A ração de hoje já foi servida.'); cuidado.racao = casa.hoje(); salva(); }
      else if (!aplica(casa.estado().food?.[id] ? [['use', id]] : [['buy', id], ['use', id]])) return;
      comendo = id; fechaGaveta(); P.servir(id, x, y);
    }
    function joga(id) { if (!pronto) return; cuidado.bola = id; salva(); fechaGaveta(); P.poeBola(id); recado('Segure a bola com o dedo e jogue.', 3.2); }

    // ---- toque: o gramado e o pet são do palco; aqui, a gaveta e a comida arrastada -----------------------------
    const xy = e => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function ouveCena() { // vem antes do palco: com comida ou brinquedos abertos, tocar na cena só recolhe a gaveta
      tela.addEventListener('pointerdown', e => { if (gaveta && gaveta !== 'roupas') { e.stopImmediatePropagation(); e.preventDefault(); fechaGaveta(); } });
      for (const t of ['pointerup', 'pointercancel']) tela.addEventListener(t, () => { dica(); if (pronto && !cuidado.toca && cuidado.dica > 0) setTimeout(dicaToca, 6400); }); tela.addEventListener('contextmenu', e => e.preventDefault());
    }
    // o aparelho derrubou o gráfico (falta de memória, app em segundo plano): espera voltar; se não voltar, começa de novo em outra tela
    let perdeuT = 0;
    function perdeu() { if (!vivo) return; pronto = false; fechaGaveta(); balao.classList.remove('ve'); quer = ''; raiz.classList.remove('pronto'); chama(); clearTimeout(perdeuT); perdeuT = setTimeout(() => { if (!vivo) return; const velho = P; P = null; comeu(); if (velho) velho.fim(); novaTela(); monta(); }, 4000); }
    function voltou() { if (!vivo) return; clearTimeout(perdeuT); pronto = true; espera.hidden = true; raiz.classList.add('pronto'); poeAbajur(); }
    function novaTela() { const n = tela.cloneNode(false); tela.replaceWith(n); tela = n; ouveCena(); }
    ouveCena();
    let arr = null; lista.addEventListener('pointerdown', e => { const c = e.target.closest('.apj-carta'); arr = c && gaveta === 'comida' ? {id: c.dataset.item, x: e.clientX, y: e.clientY, p: e.pointerId, el: null} : null; });
    // com a comida no dedo, a gaveta de baixo encolhe até onde o gramado acaba: abre o gramado na frente dele, e no que sobra dela se desiste
    const encolhe = () => { if (matchMedia(DE_LADO).matches) return; const r = gavetaEl.getBoundingClientRect(), y = P.borda() + tela.getBoundingClientRect().top; gavetaEl.style.height = Math.round(limita(r.bottom - y, 84, arr.h)) + 'px'; };
    const levando = e => { if (!arr || e.pointerId !== arr.p) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; if (!arr.el) { if (dy > -16 || -dy < Math.abs(dx) * 1.1) return; escolhe(arr.id); if (acao.disabled || comendo || cuidado.barriga >= 95) { arr = null; return; } arr.el = document.createElement('img'); arr.el.className = 'apj-leva'; arr.el.alt = ''; arr.el.src = webp(casa.vitrine[arr.id]); raiz.append(arr.el); arr.h = gavetaEl.offsetHeight; gavetaEl.style.height = arr.h + 'px'; gavetaEl.offsetHeight; gavetaEl.classList.add('leva'); levando_ = true; } arr.foi = Math.max(arr.foi || 0, Math.hypot(dx, dy)); encolhe(); const [x, y] = xy(e); if (alma()) alma().olha(P.noDedo(x, y - 24), .4); arr.el.style.transform = `translate(${x - 56}px,${y - 84}px)`; e.preventDefault(); };
    const largou = e => { if (!arr || e.pointerId !== arr.p) return; const a = arr; arr = null; levando_ = false; if (!a.el) return; const [x, y] = xy(e), sobre = q => { const r = q.getBoundingClientRect(); return e.clientX > r.left - 16 && e.clientX < r.right + 16 && e.clientY > r.top - 6; }, volta = e.type === 'pointercancel' || sobre(gavetaEl) || sobre(doca), perto = a.foi < 36; // tremida do dedo, não arrasto
      a.el.remove(); raiz.dataset.levou = '1'; setTimeout(() => delete raiz.dataset.levou, 60); if (!volta && !perto) serve(a.id, x, y); if (gaveta) { gavetaEl.classList.remove('leva'); gavetaEl.style.height = a.h + 'px'; } /* serviu: fecha como está, sem as cartas voltarem */ setTimeout(() => { if (!arr || !arr.el) { gavetaEl.classList.remove('leva'); gavetaEl.style.height = ''; if (gaveta) mede(); } }, 260); if (perto && e.type !== 'pointercancel') recado('Solte no gramado para servir.'); };
    raiz.addEventListener('pointermove', levando, {passive: false}); raiz.addEventListener('pointerup', largou); raiz.addEventListener('pointercancel', largou);
    raiz.addEventListener('touchmove', e => { if ((arr && arr.el) || !e.target.closest('.apj-lista,.apj-cores')) e.preventDefault(); }, {passive: false}); // a página de trás não rola
    raiz.addEventListener('wheel', e => { e.preventDefault(); const l = e.target.closest('.apj-lista,.apj-cores'); if (l) l.scrollLeft += e.deltaY + e.deltaX; }, {passive: false}); // no computador, a roda desliza a lista
    raiz.addEventListener('click', e => { if (raiz.dataset.levou) return; const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('apj-fecha')) fecha(); else if (b.classList.contains('apj-some')) { const q = doca.querySelector('[data-gaveta="' + gaveta + '"]'); fechaGaveta(); if (q) q.focus({preventScroll: true}); } else if (b.dataset.gaveta) abreGaveta(b.dataset.gaveta); else if (b.dataset.canto) toca(b.dataset.canto); else if (b.dataset.item) escolhe(b.dataset.item); else if ('cor' in b.dataset) colore(b.dataset.cor); else if (b === acao) age(); else if (b === balao) abreGaveta(quer || 'comida'); else if (b.classList.contains('apj-moedas')) recado('Cada treino completo rende 100 moedas.'); else if (b.dataset.tenta) { if (P) { P.fim(); P = null; novaTela(); } monta(); } });
    const teclas = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); volta(); } else if (e.key === 'Tab') { const l = [...raiz.querySelectorAll('button:not(:disabled)')].filter(b => b.getClientRects().length && !(b === balao && !quer)), a = l[0], z = l[l.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === raiz)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && (document.activeElement === z || !raiz.contains(document.activeElement))) { e.preventDefault(); a.focus(); } } }; document.addEventListener('keydown', teclas, true);
    function volta() { if (gaveta) fechaGaveta(); else fecha(); }

    // primeiras visitas: uma dica por vez, depois nunca mais
    // ambiente que já vem com casinha pintada (o Quintal): conta uma vez, a quem já aprendeu o carinho, que ela funciona
    const falando = () => performance.now() - ensinou < 3800; // o recado de um dos cantos está na tela: a dica não passa por cima
    function dicaToca() { if (!vivo || !pronto || gaveta || cuidado.toca || cuidado.dica < 1 || !P.tocas().length || falando()) return; const S = alma().S; if (S.toca || S.noite || S.ouve || P.est.seguir || !P.tocas().some(t => { const q = P.projeta([t.x, 1.5, t.z]); return q[0] > 30 && q[0] < tela.clientWidth - 30; })) return; /* só com ela à vista; senão, fica para outro toque */ cuidado.toca = 1; salva(); recado('Toque na casinha: ' + nome() + ' entra e dorme lá dentro.', 4.5); }
    function dica() { if (pronto && cuidado.dica === 0) { cuidado.dica = 1; setTimeout(() => { if (!vivo || cuidado.dica !== 1) return; const S = pronto && !gaveta && alma().S; if (!S || S.noite || S.ouve || P.est.seguir || falando()) { cuidado.dica = 0; return; } /* ocupado com outra coisa: fica para o próximo toque */ salva(); recado('Passe o dedo nele para fazer carinho.', 4); }, 2600); } }

    // ---- montagem ----------------------------------------------------------------------------------------------
    // o que as chapas cobrem: o pet fica no meio do que sobra
    function mede() { if (!P || !doca.offsetHeight) return; const R = raiz.getBoundingClientRect(), de = e => e.getBoundingClientRect(), deitado = matchMedia(DE_LADO).matches; if (gaveta) doca.parentNode.classList.toggle('apj-troca', deitado && gaveta === 'casinha' && P.tocaADireita()); /* de lado, a gaveta das casinhas abre do lado oposto ao da casinha do ambiente: no Quintal, à esquerda */ const troca = !!gaveta && deitado && doca.parentNode.classList.contains('apj-troca'), d = Math.ceil(R.bottom - de(doca).top) + 4, b = gaveta && !deitado ? d + gavetaEl.offsetHeight + 8 : d; teto = Math.ceil(Math.max(...[...topo.children].map(e => de(e).bottom)) - R.top) + 1; P.margens({topo: teto, doca: d, base: b, opaco: gaveta && !deitado && R.width <= 640 ? b : 0, dir: gaveta && deitado ? Math.ceil(troca ? de(gavetaEl).right - R.left : R.right - de(gavetaEl).left) + 8 : 0, troca}); poeAbajur(); } // medido, e não de cabeça: a faixa do sistema no iPhone, a letra aumentada e a tela baixa mudam as chapas de tamanho e de lugar
    const espera = $('.apj-espera'), chama = () => { espera.hidden = false; espera.innerHTML = `<i></i><span>Chamando ${escapa(nome())}…</span>`; };
    let chegou = false;
    async function monta() {
      const minha = ++vez; chama(); pronto = false; chegouEm = 0;
      try {
        let p = P; if (!p) { try { p = AP_PET_PALCO.criar(tela, {dados, casas, lugar: casa.fundo.id, guarda: !!casa.guarda, calmo, nivel: casa.nivel, comeca: cuidado.nivel ? cuidado.nivel - 1 : 0 /* um degrau acima de onde parou: tenta melhorar sem recomeçar do zero */, avisa: (n, d) => { if (vivo && P === p && FAZ[n]) FAZ[n](d); }, depois: quadro}); } catch (_) { throw Error('webgl'); } P = p; }
        const [a, b] = await Promise.all([p.ambiente(casa.fundo.id), p.escolhe('pet')]); if (!vivo || minha !== vez) return; if (!a || !b) throw Error('troca');
        vestindo = ''; vestir(roupaDe()); poeCasinha(minhaCasinha(), true); poeSol(true); poeSom(); som.pet(...casa.chave.split('/').slice(0, 2)); som.lugar(casa.fundo.id, false); p.seguir(false); mede(); p.enquadra(); pronto = true; espera.hidden = true; raiz.classList.add('pronto'); nomeia(); poeAbajur(); if (!chegou) { chegou = true; chegada(); }
      } catch (e) { if (!vivo || minha !== vez) return; pronto = false; espera.innerHTML = e && e.message === 'webgl' ? '<span>Este aparelho não conseguiu abrir a área de brincar.</span>' : '<span>Não carregou.</span><button type="button" data-tenta="1">Tentar de novo</button>'; if (casa.falhou) casa.falhou(e); }
    }
    function chegada() {
      const e = casa.estado(), treinou = (e.rewards || []).some(r => r.day === casa.hoje());
      if (treinou) setTimeout(() => { if (!vivo || !pronto) return; alma().festeja(true); recado('Treino de hoje feito. ' + nome() + ' veio comemorar.', 3.6); }, 700);
      else if (cuidado.dica === 0) setTimeout(() => vivo && !gaveta && recado(`Toque ${chao().em} para ${nome()} ir até você.`, 4.5), 900);
      else setTimeout(dicaToca, 900);
    }
    window.addEventListener('resize', mede); const obs = window.ResizeObserver ? new ResizeObserver(() => { if (!gavetaEl.style.height) mede(); }) : null; // a gaveta cresce quando a descrição do item ocupa mais linhas; durante o arrasto a altura é fixa
    function comeu() { if (!comendo) return; const c = COMIDAS[comendo]; comendo = null; cuidado.barriga = limita(cuidado.barriga + c.enche, 0, 100); cuidado.alegria = limita(cuidado.alegria + c.anima, 0, 100); pintaMedidas(); } // prato pela metade vale como comido
    function fecha() { // espera a roupa da tela inicial ficar pronta (no máximo 1,2 s) e sai com uma transição curta
      if (!vivo || saindo) return; saindo = true; raiz.classList.add('saindo'); clearTimeout(recadoT); poeAbajur();
      const some = () => { if (!vivo) return; if (calmo) return sai(); raiz.classList.add('some'); setTimeout(sai, 170); };
      setTimeout(() => { if (!vivo) return; const p = casa.vestiu && casa.vestiu(); if (p) Promise.race([p, new Promise(r => setTimeout(r, 1200))]).then(some, some); else some(); }, calmo ? 0 : 40);
    }
    function sai(calado) {
      if (!vivo) return; vivo = false; pronto = false; aberto = null; som.fim(); document.removeEventListener('visibilitychange', some_); clearTimeout(perdeuT); clearTimeout(recadoT); clearTimeout(salvarT);
      if (calado !== true) { comeu(); cuidado.em = Date.now(); casa.guardar({...cuidado}); }
      document.removeEventListener('keydown', teclas, true); window.removeEventListener('resize', mede); if (obs) obs.disconnect(); if (P) P.fim(); raiz.remove(); if (foco && foco.isConnected) foco.focus({preventScroll: true}); if (casa.fechou) casa.fechou();
    }
    document.body.append(raiz); if (obs) { obs.observe(raiz); obs.observe(gavetaEl); for (const e of [topo, doca.parentElement]) obs.observe(e, {box: 'border-box'}); /* a faixa do sistema entra no espaço interno das chapas */ } raiz.focus({preventScroll: true}); pintaMedidas(); pintaMoedas(); monta();
    // outro pet, outra pelagem, outro lugar ou outra cor na mesma tela: quem chama muda os campos de `casa` antes
    function troca() { fechaGaveta(); comendo = null; balao.classList.remove('ve'); quer = ''; raiz.classList.remove('pronto'); minis = {}; cuidado = cuidadoAgora(casa.cuidado(), Date.now()); le(); dizChao(); $('.apj-placa strong').textContent = nome(); pintaMedidas(); pintaMoedas(); return monta(); }
    aberto = {fecha, sai: () => sai(true), volta, troca, moedas: pintaMoedas, palco: () => P, pronto: () => pronto, cuidado: () => cuidado, som, raiz, gaveta: abreGaveta, escolhe, colore, age}; return aberto;
  }
  return {abrir, fechar, voltar, aberto: () => aberto, PRATELEIRA, cuidadoAgora};
})();

// Tela do jogo do pet: cena em tela cheia, barra de cima (nome, barriguinha, alegria e moedas) e três gavetas (comida, brinquedos, roupas).
// Não lê nem grava nada sozinha. Conversa com o aplicativo pelo objeto `casa`:
//   estado() · aplicar([[ação, item], …]) · catalogo · cuidado() · guardar(obj) · imagem() · fundo · cor · claro · hoje() · fechou()
//   vestiu(): opcional, chamado quando a roupa pode ter mudado; devolve uma promessa enquanto a roupa da tela inicial está sendo preparada
const AP_PET_JOGO = (() => {
  'use strict';
  const {limita} = AP_PET_MOTOR, O = AP_PET_OBJETOS, R = AP_PET_ROUPA, K = AP_PET_COSTURA;
  const PRATELEIRA = [['Cabeça', 'head', ['band', 'cap', 'beanie', 'bow', 'crown']], ['Rosto', 'face', ['shades']], ['Pescoço', 'neck', ['bandana', 'bowtie', 'medal']], ['Corpo', 'body', ['shirt', 'hoodie']]];
  const RACAO = {id: 'racao', name: 'Ração do dia', price: 0, copy: 'Uma porção por dia, sem gastar moedas.'};
  const LUGARES = ['neck', 'face', 'head', 'body'];
  const svg = (d, l = 1.7) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const DES = {
    fecha: svg('<path d="M6 6l12 12M18 6 6 18"/>', 2),
    moeda: svg('<circle cx="12" cy="12" r="9"/><path d="m12 6 2 4 4 2-4 2-2 4-2-4-4-2 4-2z"/>', 1.6),
    comida: svg('<path d="M3 11.500h18c0 4-2.300 6.900-5.300 8H8.300C5.300 18.400 3 15.500 3 11.500ZM9 8c0-1.600 1.300-1.700 1.300-3.300M13.700 8c0-1.600 1.300-1.700 1.300-3.300"/>'),
    brinquedos: svg('<circle cx="12" cy="12" r="9"/><path d="M5.700 5.600c3.300 3.500 3.300 9.300 0 12.800M18.300 5.600c-3.300 3.500-3.300 9.300 0 12.800"/>'),
    roupas: svg('<path d="M8.600 3.500 3 6.600l1.800 4.300 2.200-.9v10.500h10V10l2.200.9L21 6.600l-5.600-3.100c-.5 1.700-1.800 2.600-3.400 2.600s-2.900-.9-3.400-2.600Z"/>'),
    tigela: svg('<path d="M3 10h18c0 4.300-2.300 7.400-5.300 8.500H8.300C5.300 17.400 3 14.300 3 10Z"/>', 2.2),
    amor: svg('<path d="M12 20S4.300 15.400 4.300 9.700A4.300 4.300 0 0 1 12 7.100a4.300 4.300 0 0 1 7.700 2.600C19.700 15.400 12 20 12 20Z"/>', 2.2)
  };
  const CSS = `
.apj{--j-a:#b5ed43;--j-ai:#161d10;--j-b:#b5ed43;--j-ch:rgba(19,23,24,.93);--j-pa:#232a2a;--j-tx:#f2f3ee;--j-mu:#b2bdb7;--j-li:#3d4642;position:fixed;inset:0;z-index:2147483200;overflow:hidden;background:#4f6a49 center/cover no-repeat;color:var(--j-tx);font:400 14px/1.35 Arial,sans-serif;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;overscroll-behavior:none;animation:apj-entra .22s ease-out;transition:opacity .16s ease-in}
.apj.some,.apj.saindo .apj-topo,.apj.saindo .apj-baixo,.apj.saindo .apj-recado,.apj.saindo .apj-balao{opacity:0!important;pointer-events:none;transition:opacity .16s ease-in}
.apj.claro{--j-ch:rgba(250,251,247,.96);--j-pa:#e8ece3;--j-tx:#202720;--j-mu:#535f54;--j-li:#cad2c5}
.apj *{box-sizing:border-box}
.apj:focus{outline:0}
.apj [hidden]{display:none!important}
.apj button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
.apj button:focus-visible{outline:2px solid var(--j-b);outline-offset:2px}
.apj-cena{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:0;opacity:0;transition:opacity .28s}
.apj.pronto .apj-cena{opacity:1}
.apj .apj-chapa{background:var(--j-ch);border:1px solid var(--j-li);border-radius:16px;box-shadow:0 5px 16px rgba(8,14,10,.20)}
.apj-topo{position:absolute;left:0;right:0;top:0;display:flex;gap:8px;justify-content:center;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 0;pointer-events:none}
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
.apj-recado{position:absolute;left:50%;top:calc(72px + env(safe-area-inset-top,0px));width:max-content;max-width:min(420px,calc(100% - 40px));margin:0;padding:10px 15px;font:700 13px/1.35 Arial,sans-serif;text-align:center;transform:translate(-50%,-6px);opacity:0;transition:opacity .18s,transform .18s;pointer-events:none}
.apj-recado.ve{opacity:1;transform:translate(-50%,0)}
.apj-espera{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:10px;padding:13px 18px;font:700 14px/1.3 Arial,sans-serif}
.apj-espera i{width:18px;height:18px;border-radius:50%;border:2.500px solid var(--j-li);border-top-color:var(--j-b);animation:apj-gira .8s linear infinite}
.apj .apj-espera button{min-height:44px;padding:0 16px;border-radius:12px;background:var(--j-a);color:var(--j-ai);font-weight:700}
.apj-baixo{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 12px calc(12px + env(safe-area-inset-bottom,0px));pointer-events:none}
.apj .apj-doca{pointer-events:auto;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;width:100%;max-width:400px;padding:5px;border-radius:20px}
.apj .apj-doca button{min-height:54px;border-radius:15px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:700 12px/1.1 Arial,sans-serif;transition:background .15s,color .15s}
.apj-doca svg{width:23px;height:23px}
.apj .apj-doca button[aria-expanded=true]{background:var(--j-a);color:var(--j-ai)}
.apj .apj-gaveta{pointer-events:auto;position:relative;width:100%;max-width:560px;border-radius:20px;overflow:hidden;transition:transform .24s cubic-bezier(.2,.8,.2,1),opacity .18s}
.apj-gaveta.sai{transform:translateY(16px);opacity:0;pointer-events:none}
.apj-gaveta.leva{opacity:.25}
.apj-lista{display:flex;gap:16px;overflow-x:auto;overscroll-behavior-x:contain;padding:12px 12px 2px;scrollbar-width:none;touch-action:pan-x}
.apj-lista::-webkit-scrollbar{display:none}
.apj-grupo>span{display:block;position:sticky;left:3px;width:max-content;font-size:12px;line-height:1;color:var(--j-mu);margin:0 0 8px 3px}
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
.apj-leva{position:absolute;left:0;top:0;width:112px;pointer-events:none;z-index:3;filter:drop-shadow(0 8px 7px rgba(10,18,8,.35))}
@keyframes apj-entra{from{opacity:0}}
@keyframes apj-gira{to{transform:rotate(360deg)}}
@media (max-height:560px) and (min-width:640px){.apj-baixo{flex-direction:row-reverse;align-items:flex-end;justify-content:center}.apj-doca{width:auto;grid-template-columns:none}.apj .apj-doca button{min-width:76px;min-height:46px}.apj .apj-gaveta{max-width:min(520px,54vw)}}
@media (max-height:580px) and (max-width:639px){.apj .apj-doca button{min-height:46px}.apj .apj-carta{min-height:104px;padding:6px 6px 7px}.apj-fig{height:46px}.apj-fig img,.apj-fig canvas{max-height:46px}.apj-lista{padding-top:9px}.apj-acao{min-height:0;padding:7px 12px 9px}}
@media (prefers-reduced-motion:reduce){.apj,.apj *{animation-duration:.01s!important;transition-duration:.01s!important}}`;

  const escapa = t => String(t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const claridade = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };
  const escurece = (h, k) => { const n = parseInt(h.slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * k).toString(16).padStart(2, '0')).join(''); };
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

  // cuidados: caem devagar com o tempo e param num piso. Descansar do treino nunca prejudica o bicho
  const PISO = {barriga: 25, alegria: 35}, QUEDA = {barriga: 1.55, alegria: 1.8};
  function cuidadoAgora(c, agora) { const o = {barriga: 58, alegria: 62, racao: '', dica: 0, bola: 'ball', em: agora, ...(c || {})}, h = Math.max(0, (agora - o.em) / 36e5); for (const k of ['barriga', 'alegria']) { const v = limita(Number(o[k]) || 0, 0, 100); o[k] = v <= PISO[k] ? v : Math.max(PISO[k], v - h * QUEDA[k]); } o.em = agora; return o; }

  let aberto = null;
  function fechar(ja) { return aberto ? (aberto[ja ? 'sai' : 'fecha'](), true) : false; } // ja: sem esperar nem gravar (a conta mudou)
  // voltar do Android / Esc: primeiro recolhe a gaveta, depois sai
  function voltar() { return aberto ? (aberto.volta(), true) : false; }

  function abrir(casa) {
    if (aberto) return aberto;
    const cor = /^#[0-9a-f]{6}$/i.test(casa.cor || '') ? casa.cor : '#b5ed43', claro = !!casa.claro, L = claridade(cor), figuras = casa.figuras, calmo = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const item = id => id === 'racao' ? RACAO : casa.catalogo.find(i => i.id === id), nome = () => casa.estado().name || 'Seu pet';
    if (!document.getElementById('apPetJogoCss')) { const s = document.createElement('style'); s.id = 'apPetJogoCss'; s.textContent = CSS; document.head.append(s); }
    const raiz = document.createElement('section'); raiz.className = 'apj' + (claro ? ' claro' : ''); raiz.id = 'apPetJogo'; raiz.tabIndex = -1; raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', 'Brincar com ' + nome());
    raiz.style.setProperty('--j-a', cor); raiz.style.setProperty('--j-ai', L > .5 ? '#161d10' : '#ffffff'); raiz.style.setProperty('--j-b', claro && L > .55 ? escurece(cor, .62) : !claro && L < .22 ? '#dfe6dc' : cor); if (casa.fundo.uri) raiz.style.backgroundImage = 'url("' + casa.fundo.uri + '")';
    const med = (id, rot, des, c) => `<span class="apj-med" data-med="${id}" role="meter" aria-label="${rot}" aria-valuemin="0" aria-valuemax="100" style="--m:${c}">${des}<i><b></b></i></span>`;
    raiz.innerHTML = `<canvas class="apj-cena" tabindex="-1" role="img" aria-label="Área de brincar. Toque no gramado para chamar, passe o dedo no pet para fazer carinho."></canvas>
<header class="apj-topo"><button type="button" class="apj-chapa apj-fecha" aria-label="Sair da brincadeira">${DES.fecha}</button><div class="apj-chapa apj-placa"><strong>${escapa(nome())}</strong><div class="apj-meds">${med('barriga', 'Barriguinha', DES.tigela, '#eaa23a')}${med('alegria', 'Alegria', DES.amor, '#ec6469')}</div></div><button type="button" class="apj-chapa apj-moedas">${DES.moeda}<span></span></button></header>
<p class="apj-chapa apj-recado" role="status" aria-live="polite"></p>
<button type="button" class="apj-balao" aria-label=""></button>
<div class="apj-baixo"><div class="apj-chapa apj-gaveta sai" hidden><div class="apj-lista"></div><div class="apj-acao"><div><strong></strong><small></small></div><button type="button" class="apj-faz"></button></div></div>
<nav class="apj-chapa apj-doca" aria-label="Cuidar do pet">${[['comida', 'Comida'], ['brinquedos', 'Brinquedos'], ['roupas', 'Roupas']].map(([k, t]) => `<button type="button" data-gaveta="${k}" aria-expanded="false">${DES[k]}<span>${t}</span></button>`).join('')}</nav></div>
<div class="apj-chapa apj-espera"><i></i><span>Chamando ${escapa(nome())}…</span></div>`;
    const $ = s => raiz.querySelector(s); let tela = $('.apj-cena'); const lista = $('.apj-lista'), gavetaEl = $('.apj-gaveta'), acao = $('.apj-faz'), balao = $('.apj-balao'), recadoEl = $('.apj-recado');
    let C = null, img = null, chave = casa.chave, vivo = true, gaveta = '', escolhido = '', prova = '', cuidado = cuidadoAgora(casa.cuidado(), Date.now()), petisco = null, recadoT = 0, moedasV = casa.estado().coins, minis = {}, comidas = {}, atlas = {}, comendo = null, foco = document.activeElement, salvarT = 0;
    const op = {calmo, quieto: false, guarda: !!casa.guarda, petisco: () => petisco, aviso: evento, depois: quadro};

    // ---- cuidados e recados ------------------------------------------------------------------------------------
    function salva() { cuidado.em = Date.now(); clearTimeout(salvarT); salvarT = setTimeout(() => casa.guardar({...cuidado}), 250); }
    function sobe(k, v) { cuidado[k] = limita(cuidado[k] + v, 0, 100); pintaMedidas(); salva(); }
    function pintaMedidas() { for (const k of ['barriga', 'alegria']) { const e = $(`[data-med=${k}]`), v = Math.round(cuidado[k]); e.setAttribute('aria-valuenow', v); e.querySelector('b').style.width = Math.max(4, v) + '%'; } }
    function pintaMoedas() { const alvo = casa.estado().coins, e = $('.apj-moedas span'), de = moedasV, t0 = performance.now(); $('.apj-moedas').setAttribute('aria-label', alvo + ' moedas. Ver como ganhar'); moedasV = alvo; if (de === alvo || calmo) { e.textContent = alvo; return; } const passo = t => { const k = limita((t - t0) / 450, 0, 1); e.textContent = Math.round(de + (alvo - de) * (1 - Math.pow(1 - k, 3))); if (k < 1 && vivo) requestAnimationFrame(passo); }; requestAnimationFrame(passo); }
    function recado(t, seg = 2.8) { clearTimeout(recadoT); recadoEl.textContent = t; recadoEl.classList.add('ve'); recadoT = setTimeout(() => recadoEl.classList.remove('ve'), seg * 1000); }

    function calaRecado() { clearTimeout(recadoT); recadoEl.classList.remove('ve'); }

    function evento(tipo, d) {
      if (tipo === 'comeu') { const c = O.COMIDAS[d.id]; comendo = null; sobe('barriga', c.enche); sobe('alegria', c.anima + (d.favorita ? 8 : 0)); recado(d.favorita ? nome() + ' adorou! É a comida preferida.' : nome() + ' comeu tudo.'); }
      else if (tipo === 'trouxe') sobe('alegria', 9);
      else if (tipo === 'carinho') sobe('alegria', 2.5);
      else if (tipo === 'toque') sobe('alegria', .5);
      if (tipo === 'carinho' && cuidado.dica < 2) { cuidado.dica = 2; salva(); }
    }

    // balão de pensamento: aparece só quando ele quer algo e nenhuma gaveta está aberta
    let querT = 0, quer = '';
    function quadro() {
      const t = C.tempo(); if (t > querT) { querT = t + .5; const antes = quer; quer = gaveta || comendo || petisco || C.itens.length || C.b.faz === 'dorme' || C.b.vel > 1.2 || t < 3 ? '' : cuidado.barriga < 42 ? 'comida' : cuidado.alegria < 48 ? 'brinquedos' : ''; if (quer !== antes) { balao.classList.toggle('ve', !!quer); if (quer) { balao.innerHTML = quer === 'comida' ? DES.comida : DES.brinquedos; balao.setAttribute('aria-label', quer === 'comida' ? nome() + ' está com fome. Abrir comidas' : nome() + ' quer brincar. Abrir brinquedos'); } } }
      if (quer) { const p = C.pontoCabeca(), [x, y] = C.tela(p[0], C.b.v, p[1]); balao.style.transform = `translate(${limita(x + 26, 8, raiz.clientWidth - 64)}px,${Math.max(76, y - 58)}px)`; }
    }

    // ---- guarda-roupa ------------------------------------------------------------------------------------------
    const roupaDe = extra => { const e = casa.estado().equipped || {}, o = {}; for (const l of LUGARES) o[l] = e[l] || ''; if (extra) o[ondeVai(extra)] = extra; return o; };
    const ondeVai = id => (PRATELEIRA.find(p => p[2].includes(id)) || [])[1];
    let vestindo = '';
    async function vestir(o) {
      const marca = JSON.stringify(o); if (!C || marca === vestindo) return; vestindo = marca; const pecas = [], v = R.vista(chave), corpo = C.corpo();
      for (const l of ['neck', 'face', 'head']) { const id = o[l]; if (!id || !figuras.pecas[id]) continue; const f = figuras.pecas[id][v] || figuras.pecas[id].f, i = await figura(f.i); if (vestindo !== marca || !vivo || !C) return; const p = R.encaixa(corpo, chave, id, {img: i, b: f.b}, img); p.cor = rgb(cor); pecas.push(p); }
      let at = null; if (o.body && K.MODELOS[o.body]) at = atlas[o.body] || (atlas[o.body] = K.veste(corpo, img, chave, o.body, cor));
      if (vestindo !== marca || !vivo || !C) return; C.veste(pecas, at);
    }
    const guardadas = new Map(); function figura(b) { if (!guardadas.has(b)) guardadas.set(b, O.carrega(O.webp(b))); return guardadas.get(b); }

    // ---- miniaturas das cartas ---------------------------------------------------------------------------------
    async function mini(id) {
      if (minis[id]) return minis[id]; const c = document.createElement('canvas'), S = 2, g = c.getContext('2d', {willReadFrequently: true}); let f, tinge = false;
      if (O.COMIDAS[id]) { const i = await figura(figuras.comida[id + '-2'].i); c.width = 76 * S; c.height = 58 * S; const h = 76 * S * i.height / i.width; g.drawImage(i, 0, (58 * S - h) / 2 + 2, 76 * S, h); return minis[id] = c; }
      if (O.BOLAS[id]) { c.width = c.height = 52 * S; const q = C.miniatura(52, 52, S, G => G.bola(26, 26, 23, .5, O.BOLAS[id].tipo, [1.04, 1.03, .98, 1])); g.drawImage(q, 0, 0); return minis[id] = c; }
      if (figuras.avulsas[id]) { f = figuras.avulsas[id]; tinge = id === 'shirt'; } else { f = figuras.pecas[id].f; tinge = R.PECA[id].tinge; }
      const i = await figura(f.i), w = i.width, h = i.height, t = document.createElement('canvas'); t.width = w; t.height = h; const k = t.getContext('2d', {willReadFrequently: true}); k.drawImage(i, 0, 0); const D = k.getImageData(0, 0, w, h), d = D.data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) { if (d[o + 3] < 240 && Math.max(d[o], d[o + 1], d[o + 2]) < 70) d[o + 3] = 0; if (d[o + 3] > 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
      k.putImageData(D, 0, 0); if (tinge) { k.globalCompositeOperation = 'multiply'; k.fillStyle = cor; k.fillRect(0, 0, w, h); k.globalCompositeOperation = 'destination-in'; const m = document.createElement('canvas'); m.width = w; m.height = h; m.getContext('2d').putImageData(D, 0, 0); k.drawImage(m, 0, 0); }
      const lw = x1 - x0 + 1, lh = y1 - y0 + 1, e = Math.min(74 * S / lw, 56 * S / lh, 1.6); c.width = Math.round(lw * e); c.height = Math.round(lh * e); g.imageSmoothingQuality = 'high'; g.drawImage(t, x0, y0, lw, lh, 0, 0, c.width, c.height); c.style.width = c.width / S + 'px'; return minis[id] = c;
    }

    // ---- gavetas -----------------------------------------------------------------------------------------------
    const meu = id => id === 'ball' || id === 'racao' || casa.estado().owned.includes(id), usando = id => (casa.estado().equipped || {})[ondeVai(id)] === id;
    function preco(id) {
      const s = casa.estado(), m = `${DES.moeda}${item(id).price}`;
      if (id === 'racao') return cuidado.racao === casa.hoje() ? 'Servida hoje' : 'Grátis hoje';
      if (O.COMIDAS[id]) return s.food?.[id] ? `<b class="apj-tem">Tem ${s.food[id]}</b>` : m;
      return id === 'ball' ? 'Grátis' : meu(id) ? 'Já tem' : m;
    }
    function carta(id) { const uso = !O.COMIDAS[id] && (O.BOLAS[id] ? C.itens.some(i => i.c.id === id) : usando(id)), p = uso ? (O.BOLAS[id] ? 'Em jogo' : 'Usando') : preco(id); return `<button type="button" class="apj-carta" data-item="${id}" aria-pressed="${id === escolhido}"><span class="apj-fig"></span><b>${escapa(item(id).name)}</b><span class="apj-preco${uso ? ' uso meu' : p === 'Já tem' ? ' meu' : ''}">${p}</span></button>`; }
    function pintaLista() {
      const rolagem = lista.scrollLeft, G = gaveta === 'comida' ? [['', Object.keys(O.COMIDAS)]] : gaveta === 'brinquedos' ? [['', Object.keys(O.BOLAS)]] : PRATELEIRA.map(p => [p[0], p[2]]);
      lista.innerHTML = G.map(([t, l]) => `<div class="apj-grupo">${t ? `<span>${t}</span>` : ''}<div>${l.map(carta).join('')}</div></div>`).join('');
      lista.querySelectorAll('.apj-carta').forEach(e => mini(e.dataset.item).then(c => { if (e.isConnected) e.querySelector('.apj-fig').append(c); }).catch(() => {})); lista.scrollLeft = rolagem; pintaAcao();
    }
    function pintaAcao() {
      const id = escolhido, [t, s] = gavetaEl.querySelectorAll('.apj-acao strong,.apj-acao small'), e = casa.estado(), falta = id ? item(id).price - e.coins : 0; acao.hidden = !id; acao.disabled = false; acao.classList.remove('leve');
      if (!id) { t.textContent = {comida: 'O que ' + nome() + ' vai comer?', brinquedos: 'Escolha o brinquedo', roupas: 'Vista ' + nome()}[gaveta]; s.textContent = {comida: 'Toque para escolher ou arraste até o gramado.', brinquedos: 'Depois é só arrastar a bola e soltar.', roupas: 'Toque para provar. Só paga se gostar.'}[gaveta]; return; }
      t.textContent = item(id).name; s.textContent = item(id).copy;
      const custa = v => { acao.disabled = falta > 0; acao.textContent = falta > 0 ? (falta === 1 ? 'Falta 1 moeda' : 'Faltam ' + falta + ' moedas') : v; if (falta > 0) s.textContent = 'Cada treino completo rende 100 moedas.'; };
      if (gaveta === 'comida') { if (O.COMIDAS[id].favorita === chave.split('/')[0]) s.textContent = 'É a comida preferida de ' + nome() + '.'; if (id === 'racao') { const ja = cuidado.racao === casa.hoje(); acao.disabled = ja; acao.textContent = ja ? 'Volta amanhã' : 'Servir'; } else if (e.food?.[id]) acao.textContent = 'Servir'; else custa('Servir · ' + item(id).price); }
      else if (gaveta === 'brinquedos') { if (meu(id)) acao.textContent = 'Brincar'; else custa('Comprar · ' + item(id).price); }
      else if (usando(id)) { acao.textContent = 'Tirar'; acao.classList.add('leve'); s.textContent = nome() + ' está usando.'; }
      else if (meu(id)) acao.textContent = 'Usar'; else { custa('Comprar · ' + item(id).price); if (falta <= 0) s.textContent = 'Provando. ' + item(id).copy; }
    }
    function abreGaveta(k) {
      if (!C || gaveta === k) return fechaGaveta(); calaRecado(); const vinha = gaveta; gaveta = k; escolhido = ''; desfazProva(); lista.scrollLeft = 0; pintaLista(); gavetaEl.hidden = false; if (!vinha) requestAnimationFrame(() => gavetaEl.classList.remove('sai'));
      raiz.querySelectorAll('[data-gaveta]').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.gaveta === k))); op.quieto = k === 'roupas'; C.acorda(); if (k === 'roupas' && !comendo) C.livre(); C.zoom(k === 'roupas' ? 1.42 : 1); mede();
    }
    function fechaGaveta() { if (!gaveta) return; if (gaveta === 'roupas' && casa.vestiu) setTimeout(() => vivo && !gaveta && casa.vestiu(), 900); gaveta = ''; escolhido = ''; desfazProva(); op.quieto = false; gavetaEl.classList.add('sai'); setTimeout(() => { if (!gaveta) gavetaEl.hidden = true; }, 240); raiz.querySelectorAll('[data-gaveta]').forEach(b => b.setAttribute('aria-expanded', 'false')); C?.zoom(1); mede(); }
    function desfazProva() { if (prova) { prova = ''; if (C) vestir(roupaDe()); } }
    function escolhe(id) {
      escolhido = id; if (gaveta === 'roupas') { prova = meu(id) ? '' : id; if (!usando(id)) setTimeout(() => { if (vivo && escolhido === id) vestir(roupaDe(id)).then(() => C?.festeja(false)); }, 20); if (meu(id) && !usando(id)) return usa(id); if (usando(id)) vestir(roupaDe()); }
      lista.querySelectorAll('.apj-carta').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.item === id))); pintaAcao();
    }
    function aplica(l) { const r = casa.aplicar(l); if (!r.ok) recado(r.error || 'Não foi possível salvar agora.'); else if (r.aviso) setTimeout(() => vivo && recado(r.aviso, 4.5), 40); pintaMoedas(); return r.ok; }
    function usa(id) { if (aplica([['use', id]])) { prova = ''; vestir(roupaDe()).then(() => C?.festeja(true)); } pintaLista(); }
    function age() {
      const id = escolhido; if (!id || acao.disabled) return;
      if (gaveta === 'comida') return serve(id); if (gaveta === 'brinquedos') { if (!meu(id)) { if (!aplica([['buy', id]])) return; pintaLista(); } return joga(id); }
      if (usando(id)) { if (aplica([['remove', ondeVai(id)]])) { vestir(roupaDe()); escolhido = ''; pintaLista(); } return; }
      if (meu(id)) return usa(id); if (aplica([['buy', id], ['use', id]])) { prova = ''; vestir(roupaDe()).then(() => C?.festeja(true)); sobe('alegria', 6); recado('Ficou bem em ' + nome() + '.'); pintaLista(); }
    }
    async function serve(id, u, v) {
      if (!C) return; if (comendo) return recado(nome() + ' ainda está comendo.'); if (cuidado.barriga >= 95) return recado(nome() + ' está satisfeito. Guarde para depois.');
      if (id === 'racao') { if (cuidado.racao === casa.hoje()) return recado('A ração de hoje já foi servida.'); cuidado.racao = casa.hoje(); salva(); }
      else if (!aplica(casa.estado().food?.[id] ? [['use', id]] : [['buy', id], ['use', id]])) return;
      comendo = id; const c = await (comidas[id] || (comidas[id] = O.comida(C.G, figuras, id, chave.split('/')[0]))); if (!vivo || !C) return; fechaGaveta(); C.servir(c, u, v);
    }
    function joga(id) { if (!C) return; cuidado.bola = id; salva(); const velha = C.itens.find(i => i.tipo === 'bola'); if (velha) C.tira(velha); fechaGaveta(); C.pousa(O.bola(id)); recado('Arraste a bola e solte para jogar.', 3.2); }

    // ---- toque: gramado, bicho e comida arrastada da gaveta ----------------------------------------------------
    const xy = e => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function ouveCena() {
      tela.addEventListener('pointerdown', e => { if (!C) return; e.preventDefault(); if (gaveta && gaveta !== 'roupas') { fechaGaveta(); return; } try { tela.setPointerCapture(e.pointerId); } catch (_) {} C.desce(...xy(e), e.pointerId); });
      tela.addEventListener('pointermove', e => { if (C) C.move(...xy(e)); });
      for (const t of ['pointerup', 'pointercancel']) tela.addEventListener(t, e => { if (!C) return; C.solto(...xy(e)); dica(); });
      tela.addEventListener('contextmenu', e => e.preventDefault());
      tela.addEventListener('webglcontextlost', perdeu); tela.addEventListener('webglcontextrestored', e => { if (!vivo || e.target !== tela) return; clearTimeout(perdeuT); monta(); });
    }
    // o aparelho derrubou o gráfico (falta de memória, app em segundo plano): espera voltar; se não voltar, começa de novo em outra tela
    let perdeuT = 0;
    function perdeu(e) {
      e.preventDefault(); if (!vivo || e.target !== tela) return; if (C) { fechaGaveta(); C.desliga(); C = null; } comeu(); balao.classList.remove('ve'); quer = ''; raiz.classList.remove('pronto'); chama();
      clearTimeout(perdeuT); perdeuT = setTimeout(() => { if (!vivo) return; const n = tela.cloneNode(false); tela.replaceWith(n); tela = n; ouveCena(); monta(); }, 4000);
    }
    ouveCena();
    let arr = null; lista.addEventListener('pointerdown', e => { const c = e.target.closest('.apj-carta'); arr = c && gaveta === 'comida' ? {id: c.dataset.item, x: e.clientX, y: e.clientY, p: e.pointerId, el: null} : null; });
    const levando = e => { if (!arr || e.pointerId !== arr.p) return; const dx = e.clientX - arr.x, dy = e.clientY - arr.y; if (!arr.el) { if (dy > -16 || -dy < Math.abs(dx) * 1.1) return; escolhe(arr.id); if (acao.disabled || comendo || cuidado.barriga >= 95) { arr = null; return; } arr.el = document.createElement('img'); arr.el.className = 'apj-leva'; arr.el.alt = ''; arr.el.src = O.webp(figuras.comida[arr.id + '-2'].i); raiz.append(arr.el); gavetaEl.classList.add('leva'); } const [x, y] = xy(e); petisco = [x, y - 24]; arr.el.style.transform = `translate(${x - 56}px,${y - 84}px)`; e.preventDefault(); };
    const largou = e => { if (!arr || e.pointerId !== arr.p) return; const a = arr; arr = null; petisco = null; if (!a.el) return; a.el.remove(); gavetaEl.classList.remove('leva'); raiz.dataset.levou = '1'; setTimeout(() => delete raiz.dataset.levou, 60); if (e.type === 'pointercancel') return; const [x, y] = xy(e); if (y > gavetaEl.getBoundingClientRect().top - tela.getBoundingClientRect().top - 6) return; serve(a.id, ...C.mundo(x, y)); };
    raiz.addEventListener('pointermove', levando, {passive: false}); raiz.addEventListener('pointerup', largou); raiz.addEventListener('pointercancel', largou);
    raiz.addEventListener('touchmove', e => { if ((arr && arr.el) || !e.target.closest('.apj-lista')) e.preventDefault(); }, {passive: false}); // a página de trás não rola
    raiz.addEventListener('wheel', e => { e.preventDefault(); const l = e.target.closest('.apj-lista'); if (l) l.scrollLeft += e.deltaY + e.deltaX; }, {passive: false}); // no computador, a roda desliza a lista
    raiz.addEventListener('click', e => { if (raiz.dataset.levou) return; const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('apj-fecha')) fecha(); else if (b.dataset.gaveta) abreGaveta(b.dataset.gaveta); else if (b.dataset.item) escolhe(b.dataset.item); else if (b === acao) age(); else if (b === balao) abreGaveta(quer || 'comida'); else if (b.classList.contains('apj-moedas')) recado('Cada treino completo rende 100 moedas.'); else if (b.dataset.tenta) monta(); });
    const teclas = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); volta(); } else if (e.key === 'Tab') { const l = [...raiz.querySelectorAll('button:not(:disabled)')].filter(b => b.getClientRects().length && !(b === balao && !quer)), a = l[0], z = l[l.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === raiz)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && (document.activeElement === z || !raiz.contains(document.activeElement))) { e.preventDefault(); a.focus(); } } }; document.addEventListener('keydown', teclas, true);
    function volta() { if (gaveta) fechaGaveta(); else fecha(); }

    // primeiras visitas: uma dica por vez, depois nunca mais
    function dica() { if (cuidado.dica === 0) { cuidado.dica = 1; salva(); setTimeout(() => vivo && !gaveta && recado('Passe o dedo nele para fazer carinho.', 4), 2600); } }

    // ---- montagem ----------------------------------------------------------------------------------------------
    function mede() { if (!C) return; const w = raiz.clientWidth, h = raiz.clientHeight, deitado = h <= 560 && w >= 640, b = gaveta && !deitado ? gavetaEl.offsetHeight + $('.apj-doca').offsetHeight + 20 : deitado ? (gaveta ? 72 : 24) : 76; C.tamanho(w, h, 0, 62, b, gaveta && !deitado ? (w > 640 ? b * .45 : b) : 0, gaveta && deitado ? gavetaEl.offsetWidth + 20 : 0); }
    const espera = $('.apj-espera'), chama = () => { espera.hidden = false; espera.innerHTML = `<i></i><span>Chamando ${escapa(nome())}…</span>`; };
    let chegou = false;
    async function monta() {
      chama();
      try {
        const [f, i] = await Promise.all([O.carrega(casa.fundo.uri), O.carrega(await casa.imagem())]); if (!vivo) return; img = i; await new Promise(r => setTimeout(r, 30)); if (!vivo) return;
        const c = AP_PET_CENA.criar(tela, op); if (!c) throw Error('webgl'); c.tamanho(raiz.clientWidth, raiz.clientHeight, Math.min(2, window.devicePixelRatio || 1), 62, 76, 0); c.cenario(casa.fundo.id, f); c.bicho(i, casa.rig, chave, casa.tamanho, casa.cabeca); C = c; vestindo = ''; atlas = {}; comidas = {}; await vestir(roupaDe()); if (!vivo) return;
        C.passa(.016); C.desenha(); espera.hidden = true; raiz.classList.add('pronto'); if (!document.hidden) C.liga(); if (!chegou) { chegou = true; chegada(); }
      } catch (e) { if (!vivo) return; C = null; espera.innerHTML = e && e.message === 'webgl' ? '<span>Este aparelho não conseguiu abrir a área de brincar.</span>' : '<span>Não carregou.</span><button type="button" data-tenta="1">Tentar de novo</button>'; if (casa.falhou) casa.falhou(e); }
    }
    function chegada() {
      const e = casa.estado(), treinou = (e.rewards || []).some(r => r.day === casa.hoje());
      if (treinou) setTimeout(() => { if (!vivo) return; C.festeja(true); C.pula(.9); recado('Treino de hoje feito. ' + nome() + ' veio comemorar.', 3.6); }, 700);
      else if (cuidado.dica === 0) setTimeout(() => vivo && !gaveta && recado('Toque no gramado para ' + nome() + ' ir até você.', 4.5), 900);
    }
    const visivel = () => { if (!C) return; if (document.hidden) C.desliga(); else C.liga(); };
    document.addEventListener('visibilitychange', visivel); window.addEventListener('resize', mede); const obs = window.ResizeObserver ? new ResizeObserver(mede) : null;
    function comeu() { if (!comendo) return; const c = O.COMIDAS[comendo]; comendo = null; cuidado.barriga = limita(cuidado.barriga + c.enche, 0, 100); cuidado.alegria = limita(cuidado.alegria + c.anima, 0, 100); pintaMedidas(); } // prato pela metade vale como comido
    let saindo = false;
    function fecha() { // espera a roupa da tela inicial ficar pronta (no máximo 1,2 s) e sai com uma transição curta
      if (!vivo || saindo) return; saindo = true; raiz.classList.add('saindo'); clearTimeout(recadoT);
      const some = () => { if (!vivo) return; if (calmo) return sai(); raiz.classList.add('some'); setTimeout(sai, 170); };
      setTimeout(() => { if (!vivo) return; const p = casa.vestiu && casa.vestiu(); if (p) Promise.race([p, new Promise(r => setTimeout(r, 1200))]).then(some, some); else some(); }, calmo ? 0 : 40);
    }
    function sai(calado) {
      if (!vivo) return; vivo = false; aberto = null; clearTimeout(perdeuT); clearTimeout(recadoT); clearTimeout(salvarT);
      if (!calado) { comeu(); cuidado.em = Date.now(); casa.guardar({...cuidado}); }
      document.removeEventListener('keydown', teclas, true); document.removeEventListener('visibilitychange', visivel); window.removeEventListener('resize', mede); if (obs) obs.disconnect(); if (C) C.fim(); raiz.remove(); if (foco && foco.isConnected) foco.focus({preventScroll: true}); if (casa.fechou) casa.fechou();
    }
    document.body.append(raiz); if (obs) obs.observe(raiz); raiz.focus({preventScroll: true}); pintaMedidas(); pintaMoedas(); monta();
    aberto = {fecha, sai: () => sai(true), volta, cena: () => C, cuidado: () => cuidado, raiz, gaveta: abreGaveta, escolhe, age}; return aberto;
  }
  return {abrir, fechar, voltar, aberto: () => aberto, PRATELEIRA, cuidadoAgora};
})();

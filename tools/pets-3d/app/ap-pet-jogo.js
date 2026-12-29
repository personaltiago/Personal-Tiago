/* Pet jogável. O botão "Brincar" do cartão do pet abre uma cena em tela cheia, com o pet em 3D. O motor da cena (ap-pet-jogo-runtime) e os
   nove corpos (ap-pet-corpos) ficam comprimidos em cadastro.html, junto da arte do pet, e só são abertos quando precisa. Este bloco liga a
   cena ao que já existe (moedas, compras e aparência do pet do aluno ou do professor) e põe a roupa escolhida por cima da ilustração do
   cartão, sem mudar a ilustração. A pose escolhida fica no cartão; o corpo 3D entra quando ele vai brincar.
   Guarda só neste aparelho: a fome e a alegria do pet, o fim de tarde e o som (ligados ou não), a camada de roupa pronta e a lista de
   compras novas. */
(function (w) {
  'use strict';
  if (w.__AP_PUBLIC_REGISTER) return;
  const M = w.APMascotModel, LUGARES = ['head', 'face', 'neck', 'body', 'back', 'feet'], CUIDADO = 'agenda_pet_brincar_v1_', ROUPA = 'agenda_pet_roupa_v1_', COMPRAS = 'agenda_pet_compras_v1_';
  const NOVOS = M.catalog.filter(i => [...LUGARES, 'toy', 'den'].includes(i.kind) && i.price > 0 || ['home-beach', 'home-snow', 'home-autumn'].includes(i.id)).map(i => i.id);
  const le = (k, id) => { try { return JSON.parse(localStorage.getItem(k + encodeURIComponent(id)) || 'null'); } catch (_) { return null; } };
  const grava = (k, id, v) => { try { localStorage.setItem(k + encodeURIComponent(id), JSON.stringify(v)); } catch (_) {} };

  // a camada de roupa é só um atalho: não ocupa o espaço de que os dados do aplicativo podem precisar (o limite do aparelho é de uns 5 milhões). O Safari só grava PNG,
  // três a quatro vezes mais pesado que o WebP dos outros: com pouco guardado no aparelho, ela pode passar do tamanho de sempre
  const folga = n => { let t = n; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); t += k.length + (localStorage.getItem(k) || '').length; } } catch (_) { return false; } return n < 4e5 && t < 35e5 || n < 7e5 && t < 16e5; };

  // ---- de quem é o pet --------------------------------------------------------------------------------------------
  const aluno = () => w.__AP_STUDENT_CONTEXT?.role === 'student' ? w.__AP_STUDENT_CONTEXT : null;
  const quem = () => w.APteacherMascot?.context?.() || aluno();
  const dono = () => quem()?.storageId || (!w.__AP_STUDENT_CONTEXT && w.APaccounts?.isTeacher?.() === true && w.APaccounts.teacherUid?.() ? 'teacher:' + w.APaccounts.teacherUid() : '');
  const gosto = () => { try { return (aluno() ? w.prefs?.() : w.APteacherMascot?.prefs()) || {}; } catch (_) { return {}; } };
  const cor = () => { const c = gosto().color || (aluno() ? document.getElementById('studentHome')?.style.getPropertyValue('--home-accent').trim() : '') || ''; return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : ''; };
  const tinta = c => { const n = parseInt(c.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255 > .5 ? '#161d10' : '#ffffff'; };

  // ---- motor ------------------------------------------------------------------------------------------------------
  let texto = '', malhas = '', motor = null;
  function hydrate(doc) { texto = doc.getElementById('ap-pet-jogo-runtime')?.textContent || texto; malhas = doc.getElementById('ap-pet-corpos')?.textContent || malhas; }
  const abre = t => new Response(new Blob([w.APMascotAssetCodec.decode(t)]).stream().pipeThrough(new DecompressionStream('gzip')));
  function carrega() {
    return motor || (motor = (async () => {
      if (!w.APMascotArt.ready() && !await w.APMascotArt.load()) throw Error('arte');
      if (!texto) throw Error('motor');
      const s = document.createElement('script');
      s.textContent = await abre(texto).text();
      document.head.append(s); s.remove();
      if (!w.AP_PET_BRINCAR) throw Error('motor');
      texto = ''; return w.AP_PET_BRINCAR;
    })().catch(e => { motor = null; throw e; }));
  }
  // corpo 3D do pet na fase em que ele está ("especie/fase"): só esse é aberto. Por dentro: tamanho da ficha (4 bytes), ficha, malha
  async function corpo(qual) {
    const i = malhas.indexOf('\n' + qual + ' '), a = i + qual.length + 2; if (i < 0) throw Error('corpo');
    const b = await abre(malhas.slice(a, malhas.indexOf('\n', a))).arrayBuffer(), n = new DataView(b).getUint32(0, true);
    return {ficha: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), dados: new Uint8Array(b, 4 + n)};
  }

  // ---- roupa por cima da ilustração parada --------------------------------------------------------------------------
  // Em todas as poses: cada ilustração tem o seu molde. As duas partes (corpo e cabeça) são geradas uma vez por combinação de pet, fase, pelagem, pose e roupa, e ficam guardadas.
  // O lobo e o gato sentados mudam de ilustração por um instante no carinho e no toque: para eles a mesma roupa também é feita nesses dois desenhos (c.g).
  const prontas = new Map(), GESTOS = {afago: 'affection', pata: 'reaction'}, semGestos = new WeakSet(), quentes = new WeakMap(); let fazendo = null, recusada = '', espera = 0, vestindo = null;
  const partes = l => Array.isArray(l) && l.length > 0 && l.every(p => ['corpo', 'cabeca'].includes(p?.parte) && ['x', 'y', 'w', 'h'].every(i => Number.isFinite(p[i]) && Math.abs(p[i]) <= 1.3) && /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(p.uri || ''));
  const inteira = c => !!c && typeof c.k === 'string' && partes(c.l) && (c.g === undefined || Object.keys(GESTOS).every(n => partes(c.g?.[n])));
  const guarda = (id, c) => { for (const v of c.g ? [c, {k: c.k, l: c.l}] : [c]) if (folga(JSON.stringify(v).length)) return grava(ROUPA, id, v); };
  const aquece = c => quentes.has(c) || quentes.set(c, Object.values(c.g).flat().map(p => { const i = new Image(); i.src = p.uri; i.decode?.().catch(() => {}); return i; })); // já abertas, para entrar no mesmo quadro que o desenho
  const tons = e => { const r = {}; for (const l of LUGARES) { const i = e.equipped?.[l], t = i && M.dyes.find(t => t.id === e.dyes?.[i]); if (t) r[i] = t.hex; } return r; }; // peça vestida → cor escolhida para ela
  const comGestos = e => ['wolf', 'kitten'].includes(e.species) && M.pose(e).id === 'sit';
  const molde = e => { const p = M.pose(e).id; return [e.species, M.phase(e.xp).id, M.color(e).id, ...(p === 'default' ? [] : [p])].join('/'); };
  function chave(e) {
    const u = e?.equipped || {}; if (!e?.species || !LUGARES.some(l => u[l])) return '';
    const tom = tons(e); // a cor do aplicativo só entra na chave quando alguma peça a usa
    return ['3', molde(e), ...LUGARES.map(l => u[l] ? u[l] + (tom[u[l]] || '') : '-'), u.head === 'band' && !tom.band || ['shirt', 'hoodie'].includes(u.body) && !tom[u.body] ? cor() || '?' : ''].join('|');
  }
  function camada(e) {
    const id = dono(), k = chave(e); if (!k || !id) return null;
    if (!prontas.has(id)) { const c = le(ROUPA, id); prontas.set(id, inteira(c) ? c : null); }
    const c = prontas.get(id), semCor = s => s.replace(/#[0-9a-f]{6}|\?/g, ''), falta = c?.k !== k || comGestos(e) && !c.g && !semGestos.has(c); if (c?.g) aquece(c);
    if (falta && !k.endsWith('?') && k !== recusada && !espera && w.APMascotArt.ready()) espera = setTimeout(() => { espera = 0; if (dono() === id) prepara(id, e); }, 900);
    return c && semCor(c.k) === semCor(k) ? c : null; // só a cor mudou: fica a de antes até a nova estar pronta
  }
  function prepara(id, e) { // promessa só quando há uma camada para fazer
    const k = chave(e), tem = prontas.get(id); if (!k || k === recusada) return null; if (tem?.k === k) { gestos(id, e, tem); return null; } if (fazendo?.k === k && fazendo.id === id) return fazendo.p;
    const p = (async () => {
      const J = await carrega(), qual = molde(e), img = await J.carrega(w.APMascotArt.portrait(e));
      const c = {k, l: await J.camada.gera({img, rig: J.rigs[qual], chave: qual, usa: e.equipped, cor: cor() || '#b5ed43', cores: tons(e), figuras: J.figuras})}; if (!inteira(c)) throw Error('camada');
      prontas.set(id, c); guarda(id, c); if (dono() === id) atualiza();
    })().catch(() => { recusada = k; }).finally(() => { fazendo = null; });
    fazendo = {k, id, p}; return p;
  }
  // Vêm depois, uma de cada vez e nas folgas do aparelho, com o cartão já vestido e o jogo fechado. Se não der certo, só esse instante fica sem roupa.
  async function gestos(id, e, c) {
    if (vestindo || c.g || semGestos.has(c) || !comGestos(e)) return; vestindo = c;
    try {
      const J = await carrega(), g = {};
      for (const n in GESTOS) {
        await new Promise(r => w.requestIdleCallback ? w.requestIdleCallback(r, {timeout: 1200}) : setTimeout(r, 200));
        if (fazendo || jogo?.aberto() || dono() !== id || prontas.get(id) !== c || chave(e) !== c.k) return; // mudou alguma coisa: o próximo desenho do cartão chama de novo
        const qual = molde(e).replace(/sit$/, n);
        g[n] = await J.camada.gera({img: await J.carrega(w.APMascotArt[GESTOS[n]](e).uri), rig: J.rigs[qual], chave: qual, usa: e.equipped, cor: cor() || '#b5ed43', cores: tons(e), figuras: J.figuras});
      }
      if (!inteira({...c, g})) throw Error('camada'); if (prontas.get(id) !== c) return;
      c.g = g; aquece(c); guarda(id, c);
    } catch (_) { semGestos.add(c); } finally { vestindo = null; }
  }
  const sobe = (raiz, l) => { const topo = Math.min(...l.map(p => p.y)); if (topo < Number(raiz.style.getPropertyValue('--pet-head-top') || 0)) raiz.style.setProperty('--pet-head-top', topo.toFixed(3)); }; // o balão sobe junto com o chapéu
  // raiz: cartão da tela inicial ou palco da janela do pet, logo depois de desenhado
  function cartao(raiz, e) {
    if (!raiz) return; acompanha(); segue(raiz, e); confere(raiz, e);
    const foto = raiz.querySelector('image[data-mascot-photo]'), c = foto ? camada(e) : null, velhas = [...raiz.querySelectorAll('image[data-pet-roupa]')], tom = cor();
    if (!c || velhas.length !== c.l.length || velhas.some(v => v.dataset.petRoupa !== c.k)) {
      velhas.forEach(v => v.remove());
      for (const p of c?.l || []) {
        const n = peca(raiz.ownerDocument, p), t = foto.getAttribute('transform'); if (t) n.setAttribute('transform', t);
        n.setAttribute('data-pet-roupa', c.k); n.setAttribute('data-pet-parte', p.parte); foto.parentNode.append(n);
      }
    }
    if (c) sobe(raiz, c.l);
    if (tom) { raiz.style.setProperty('--pet-play', tom); raiz.style.setProperty('--pet-play-ink', tinta(tom)); }
    const v = raiz.ownerDocument.defaultView; if (v && v !== w && !v.__apPetCores) { v.__apPetCores = true; v.addEventListener('agenda-colors-change', () => w.APteacherMascot?.refreshCard?.()); }
  }
  const cria = (doc, nome, l) => { const n = doc.createElementNS('http://www.w3.org/2000/svg', nome); for (const a in l) n.setAttribute(a, l[a]); return n; };
  const peca = (doc, p) => cria(doc, 'image', {x: p.x * 320, y: p.y * 320, width: p.w * 320, height: p.h * 320, preserveAspectRatio: 'none', href: p.uri});
  // Chamada a cada redesenho do pet (APMascotHomes.decorate). O carinho e o toque são do aplicativo: ele troca a ilustração, balança a cabeça com um filtro e devolve a pose.
  // Aqui a roupa de cada desenho entra e sai com ele, com o mesmo filtro.
  function gesto(raiz) {
    const foto = raiz.querySelector('image[data-mascot-photo]'), svg = foto?.ownerSVGElement; if (!svg) return;
    const naPose = [...svg.querySelectorAll('[data-pet-roupa]')], c = prontas.get(dono()), qual = {petting: 'afago', reaction: 'pata'}[svg.dataset.mascotPose]; if (!c || !naPose.length || naPose[0].dataset.petRoupa !== c.k) return;
    if (!qual) return sobe(raiz, c.l); if (c.g) sobe(raiz, c.g[qual]);
    // Cada ilustração à vista ganha a roupa dela, logo por cima. A roupa copia a opacidade que o desenho tem em cada quadro, na hora de pintar, e sai quando ele sai.
    // Repetir a transição do aplicativo não bastava: o Safari conta o tempo pelo relógio, e a cópia ficava atrás do desenho pelo tempo que o aparelho levasse para montá-la.
    const doc = svg.ownerDocument, v = doc.defaultView, veste = (desenho, nome, l) => {
      if (!desenho || !l || desenho.nextElementSibling?.hasAttribute('data-pet-gesto')) return;
      const n = cria(doc, 'g', {'data-pet-gesto': nome, 'pointer-events': 'none'}), f = desenho.getAttribute('filter'); if (f) n.setAttribute('filter', f); n.append(...l()); desenho.after(n);
      (function copia() { if (!n.isConnected) return; if (!desenho.isConnected) return n.remove(); n.setAttribute('opacity', v.getComputedStyle(desenho).opacity); v.requestAnimationFrame(copia); })();
    };
    veste(foto, qual, c.g && (() => c.g[qual].map(p => peca(doc, p))));
    veste(svg.querySelector('[data-pet-prior]'), 'pose', () => naPose.map(v => { const i = v.cloneNode(false); i.removeAttribute('data-pet-roupa'); i.removeAttribute('data-pet-parte'); return i; })); // a da pose, que some no começo e reaparece no fim
  }
  // A camada da cabeça (chapéu, óculos) que está na tela agora: se a roupa for trocada no meio do movimento, a nova continua de onde a outra estava.
  function daCabeca(svg) {
    let n = null, base = '';
    return {
      gira(a, y, px, py) { if (!n?.isConnected) { n = svg.querySelector('[data-pet-parte=cabeca]'); base = n?.getAttribute('transform') || ''; } n?.setAttribute('transform', `${base} translate(0 ${y.toFixed(3)}) rotate(${(a * 180 / Math.PI).toFixed(3)} ${px.toFixed(2)} ${py.toFixed(2)})`); },
      solta() { if (n) base ? n.setAttribute('transform', base) : n.removeAttribute('transform'); n = null; }
    };
  }
  // Gato e lobo giram a cabeça quando olham para um ponto (APMascotCuriosityMotion). Chapéu e óculos giram junto, com a mesma conta e o mesmo tempo.
  function acompanha() {
    const C = w.APMascotCuriosityMotion; if (!C?.region || C.roupa) return;
    const liga = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, lim = v => Math.max(-1, Math.min(1, v));
    w.APMascotCuriosityMotion = Object.freeze({...C, roupa: true, async start(foto, e, tipo, ponto, calmo) {
      const m = await C.start(foto, e, tipo, ponto, calmo), r = m?.region; if (!r || tipo === 'ear' || !foto.parentNode || !LUGARES.some(l => e?.equipped?.[l])) return m;
      const chapeu = daCabeca(foto.parentNode), nariz = w.APMascotHitAreas.zones(e).find(z => z.part === 'nose'), sinal = (ponto?.x ?? nariz.x) >= r.x ? 1 : -1, dura = {look: 1700, curious: 1320}[tipo] || 960;
      const [px, py] = [320 * r.x, Math.min(320 * (r.y + r.ry), 256)], fim = Math.min(320 * (r.y + .95 * r.ry), 256), peso = Math.min(1, (fim - Math.min(320 * (r.y + .45 * r.ry), fim - 20)) / (288 * r.ry)) * (r.left == null ? 1 : .45), zero = {a: 0, y: 0}; // peso cheio da cabeça na mesma deformação
      const alvo = q => tipo === 'look' ? {a: .075 * lim(((q?.x ?? r.x) - r.x) / .6), y: 2 * lim(((q?.y ?? r.y - .55) - r.y) / .55)} : {a: sinal * (tipo === 'nose' ? .02 : .075), y: -1.6};
      let de = zero, para = alvo(ponto), t0 = performance.now(), quadro = 0;
      const agora = () => { if (calmo) return para; const t = Math.min(1, (performance.now() - t0) / dura), i = liga(0, .28, t), s = 1 - liga(.68, 1, t); return {a: (de.a + (para.a - de.a) * i) * s, y: (de.y + (para.y - de.y) * i) * s}; };
      const poe = () => { const g = agora(); chapeu.gira(g.a * peso, g.y * peso, px, py); if (!calmo && (m.root || foto).isConnected) quadro = requestAnimationFrame(poe); };
      poe();
      return {...m, retarget(q) { de = agora(); para = alvo(q); t0 = performance.now(); if (calmo) poe(); return m.retarget(q); }, dispose() { cancelAnimationFrame(quadro); chapeu.solta(); m.dispose(); }};
    }});
  }
  // Nas outras poses, o lobo gira a cabeça por um caminho fechado do aplicativo. O giro de cada quadro é lido do próprio desenho (as duas medidas que ele manda à placa de vídeo) e vale para o chapéu.
  const seguidos = new WeakMap();
  function segue(raiz, e) {
    if (seguidos.has(raiz)) return void seguidos.set(raiz, e); seguidos.set(raiz, e); let solta = null;
    new MutationObserver(() => {
      gesto(raiz); const g = raiz.querySelector('[data-pet-local-motion]'), p = seguidos.get(raiz); if (solta && !solta.g.isConnected) solta();
      if (!g || solta?.g === g || p?.species !== 'wolf' || w.APWolfFace?.supports?.(p) || g.dataset.petRenderer !== 'webgl') return;
      const r = w.APMascotCuriosityMotion?.region?.(p, g.dataset.petLocalMotion), t = g.querySelector('canvas')?.getContext('webgl'); if (!r || !t || g.dataset.petLocalMotion === 'ear') return;
      const chapeu = daCabeca(g.parentNode), px = 320 * r.x, py = Math.min(320 * (r.y + r.ry), 256), fim = Math.min(320 * (r.y + .95 * r.ry), 256), peso = Math.min(1, (fim - Math.min(320 * (r.y + .45 * r.ry), fim - 20)) / (288 * r.ry)), manda = t.uniform2f;
      t.uniform2f = (l, a, y) => { chapeu.gira(a * peso, y * peso, px, py); manda.call(t, l, a, y); };
      solta = () => { solta = null; chapeu.solta(); }; solta.g = g;
    }).observe(raiz, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-mascot-pose']});
  }
  function atualiza() {
    const cartoes = [document.getElementById('apMascotHome'), document.getElementById('apPreviewTeacher')?.contentDocument?.getElementById('apTeacherMascotOpen')];
    if (cartoes.some(c => c?.dataset.petAffection)) return void setTimeout(atualiza, 600); // no meio de um carinho o cartão é restaurado inteiro ao terminar
    w.APmascot?.refreshHome?.(); w.APteacherMascot?.refreshCard?.();
    const p = document.getElementById('apMascotArt'); if (p && !document.getElementById('apMascot')?.hidden && quem()) cartao(p.closest('.ap-mascot-stage') || p, w.APmascot.state());
  }

  // ---- tela do jogo -----------------------------------------------------------------------------------------------
  let abrindo = false, jogo = null;
  const professor = () => quem()?.role === 'teacher', estado = () => w.APmascot.state();
  const salva = s => professor() ? w.APteacherMascot.save({...w.APteacherMascot.read(), mascot: s}) : w.APStudentPet.save(s);
  // compras que a versão anterior do aplicativo não conhece: se ela voltar por um tempo e gravar o pet, nada do que foi pago se perde
  const pagas = id => { const l = le(COMPRAS, id); return Array.isArray(l) ? l : []; };
  function devolve(id) { const e = estado(), f = pagas(id).filter(i => NOVOS.includes(i) && !e.owned.includes(i)); return f.length > 0 && salva({...e, owned: [...e.owned, ...f]}); }
  function anota(id, e) { const l = pagas(id), f = e.owned.filter(i => NOVOS.includes(i) && !l.includes(i)); if (f.length) grava(COMPRAS, id, [...l, ...f]); }
  // Os ambientes são comprados e aplicados na janela do pet, fora daqui: a lista se atualiza quando ele é desenhado, e a janela, ao abrir, devolve o que faltar e se redesenha.
  // Nunca ao ligar o aplicativo: os dados deste aparelho ainda podem estar para receber os da nuvem, mais novos.
  function confere(raiz, e) { const id = dono(); if (!id) return; if (raiz.classList.contains('ap-mascot-stage') && quem()?.storageId === id && devolve(id)) return void setTimeout(() => w.dispatchEvent(new Event('ap-mascot-homes-ready'))); anota(id, e); }
  function voltar() { // o voltar do Android fecha a gaveta e depois o jogo; o voltar do navegador fecha o jogo
    const antes = w.handleAgendaSystemBack, meu = function (...a) { return jogo?.aberto() ? (jogo.voltar(), true) : typeof antes === 'function' ? antes.apply(this, a) : true; }, sai = () => jogo?.fechar(); w.handleAgendaSystemBack = meu; w.addEventListener('popstate', sai);
    return () => { if (w.handleAgendaSystemBack === meu) w.handleAgendaSystemBack = antes; w.removeEventListener('popstate', sai); };
  }
  async function abrir(raiz) {
    if (abrindo || jogo?.aberto()) return false;
    const q = quem(), ocupa = v => raiz?.querySelector('.ap-habitat-play')?.[v ? 'setAttribute' : 'removeAttribute']('aria-busy', 'true'), larga = () => { if (q?.role === 'teacher') w.APteacherMascot.leave(); };
    if (!q || q.area?.enabled === false || !estado().species) { larga(); return false; }
    abrindo = true; ocupa(true); const id = q.storageId;
    try {
      const J = await carrega(); await w.APMascotHomes.ready(); if (quem()?.storageId !== id) { larga(); return false; } jogo = J.jogo; devolve(id);
      const e = estado(), qual = e.species + '/' + M.phase(e.xp).id, solta = voltar();
      jogo.abrir({
        chave: qual + '/' + M.color(e).id, corpo: () => corpo(qual), figuras: J.figuras, catalogo: M.catalog, tintas: M.dyes, estado, cor: cor() || '#b5ed43', claro: gosto().mode === 'claro',
        fundo: {id: e.equipped.home, uri: w.APMascotHomes.scene(e.equipped.home)}, vitrine: J.vitrine, hoje: () => M.dateKey(Date.now()),
        cuidado: () => le(CUIDADO, id), guardar: c => grava(CUIDADO, id, c),
        aplicar(l) {
          if (quem()?.storageId !== id) return {ok: false, error: 'Sua conta mudou. Abra de novo.'};
          let s = estado(), r = {ok: false}; const t = Date.now(), usa = (a, i) => { r = M.change(s, a, i, t); if (r.ok) s = r.state; return r.ok; };
          for (const [a, i] of l) if (!usa(a, i)) return r;
          if (!salva(s)) return {ok: false, error: 'Não foi possível salvar. Nada foi gasto.'};
          anota(id, s); return {ok: true, state: s};
        },
        vestiu() { const p = prepara(id, estado()); atualiza(); return p; },
        fechou() { solta(); const e = dono() === id ? estado() : null; larga(); atualiza(); if (e) prepara(id, e); if (raiz?.isConnected) raiz.querySelector('.ap-habitat-play')?.focus({preventScroll: true}); }
      });
      return true;
    } catch (_) {
      const f = raiz?.querySelector('.ap-mascot-speech'); if (f) f.textContent = 'Não consegui abrir agora. Toque em Brincar de novo.'; larga(); return false;
    } finally { abrindo = false; ocupa(false); }
  }
  w.addEventListener('ap-account-changed', () => { clearTimeout(espera); espera = 0; prontas.clear(); recusada = ''; jogo?.fechar(true); });
  // o viewBox fora de 24 × 24 também evita que os temas do professor troquem o ícone pelo desenho metálico, que sumiria sobre a cor do botão
  w.APPetJogo = Object.freeze({hydrate, cartao, abrir, icone: '<svg viewBox="3 2 20 20" fill="currentColor" aria-hidden="true"><path d="M7.500 5.300v13.400a1.100 1.100 0 0 0 1.670.940l10.900-6.700a1.100 1.100 0 0 0 0-1.880L9.170 4.360a1.100 1.100 0 0 0-1.670.940Z"/></svg>'});
})(globalThis);

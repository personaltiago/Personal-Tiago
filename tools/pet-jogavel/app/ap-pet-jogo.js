/* Pet jogável. O botão "Brincar" do cartão do pet abre uma cena em tela cheia. O motor da cena fica comprimido em cadastro.html
   (ap-pet-jogo-runtime), junto da arte do pet, e só é aberto quando precisa. Este bloco liga a cena ao que já existe (moedas, compras e
   aparência do pet do aluno ou do professor) e põe a roupa escolhida por cima da ilustração do cartão, sem mudar a ilustração.
   Guarda só neste aparelho: a fome e a alegria do pet, a camada de roupa pronta e a lista de compras novas. */
(function (w) {
  'use strict';
  if (w.__AP_PUBLIC_REGISTER) return;
  const M = w.APMascotModel, LUGARES = ['head', 'face', 'neck', 'body'], CUIDADO = 'agenda_pet_brincar_v1_', ROUPA = 'agenda_pet_roupa_v1_', COMPRAS = 'agenda_pet_compras_v1_';
  const NOVOS = M.catalog.filter(i => (LUGARES.includes(i.kind) || i.kind === 'toy') && i.price > 0).map(i => i.id);
  const le = (k, id) => { try { return JSON.parse(localStorage.getItem(k + encodeURIComponent(id)) || 'null'); } catch (_) { return null; } };
  const grava = (k, id, v) => { try { localStorage.setItem(k + encodeURIComponent(id), JSON.stringify(v)); } catch (_) {} };

  // a camada de roupa é só um atalho: não ocupa o espaço de que os dados do aplicativo podem precisar (o limite do aparelho é de uns 5 milhões)
  const folga = n => { let t = n; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); t += k.length + (localStorage.getItem(k) || '').length; } } catch (_) { return false; } return n < 4e5 && t < 35e5; };

  // ---- de quem é o pet --------------------------------------------------------------------------------------------
  const aluno = () => w.__AP_STUDENT_CONTEXT?.role === 'student' ? w.__AP_STUDENT_CONTEXT : null;
  const quem = () => w.APteacherMascot?.context?.() || aluno();
  const dono = () => quem()?.storageId || (!w.__AP_STUDENT_CONTEXT && w.APaccounts?.isTeacher?.() === true && w.APaccounts.teacherUid?.() ? 'teacher:' + w.APaccounts.teacherUid() : '');
  const gosto = () => { try { return (aluno() ? w.prefs?.() : w.APteacherMascot?.prefs()) || {}; } catch (_) { return {}; } };
  const cor = () => { const c = gosto().color || (aluno() ? document.getElementById('studentHome')?.style.getPropertyValue('--home-accent').trim() : '') || ''; return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : ''; };
  const tinta = c => { const n = parseInt(c.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255 > .5 ? '#161d10' : '#ffffff'; };

  // ---- motor ------------------------------------------------------------------------------------------------------
  let texto = '', motor = null;
  function hydrate(doc) { texto = doc.getElementById('ap-pet-jogo-runtime')?.textContent || texto; }
  function carrega() {
    return motor || (motor = (async () => {
      if (!w.APMascotArt.ready() && !await w.APMascotArt.load()) throw Error('arte');
      if (!texto) throw Error('motor');
      const s = document.createElement('script');
      s.textContent = await new Response(new Blob([w.APMascotAssetCodec.decode(texto)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      document.head.append(s); s.remove();
      if (!w.AP_PET_BRINCAR) throw Error('motor');
      texto = ''; return w.AP_PET_BRINCAR;
    })().catch(e => { motor = null; throw e; }));
  }

  // ---- roupa por cima da ilustração parada --------------------------------------------------------------------------
  // Só na pose original. As duas partes (corpo e cabeça) são geradas uma vez por combinação de pet, fase, pelagem e roupa, e ficam guardadas.
  const prontas = new Map(); let fazendo = null, recusada = '', espera = 0;
  const inteira = c => !!c && typeof c.k === 'string' && Array.isArray(c.l) && c.l.length > 0 && c.l.every(p => ['corpo', 'cabeca'].includes(p?.parte) && ['x', 'y', 'w', 'h'].every(i => Number.isFinite(p[i]) && Math.abs(p[i]) <= 1.3) && /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(p.uri || ''));
  function chave(e) {
    const u = e?.equipped || {}; if (!e?.species || !LUGARES.some(l => u[l]) || M.pose(e).id !== 'default') return '';
    return ['1', e.species, M.phase(e.xp).id, M.color(e).id, ...LUGARES.map(l => u[l] || '-'), u.head === 'band' || u.body ? cor() || '?' : ''].join('|');
  }
  function camada(e) {
    const id = dono(), k = chave(e); if (!k || !id) return null;
    if (!prontas.has(id)) { const c = le(ROUPA, id); prontas.set(id, inteira(c) ? c : null); }
    const c = prontas.get(id), semCor = s => s.slice(0, s.lastIndexOf('|')); if (c?.k === k) return c;
    if (!k.endsWith('?') && k !== recusada && !espera && w.APMascotArt.ready()) espera = setTimeout(() => { espera = 0; if (dono() === id) prepara(id, e); }, 900);
    return c && semCor(c.k) === semCor(k) ? c : null; // só a cor do aplicativo mudou: fica a de antes até a nova estar pronta
  }
  function prepara(id, e) { // promessa só quando há uma camada para fazer
    const k = chave(e); if (!k || k === recusada || prontas.get(id)?.k === k) return null; if (fazendo?.k === k && fazendo.id === id) return fazendo.p;
    const p = (async () => {
      const J = await carrega(), corpo = [e.species, M.phase(e.xp).id, M.color(e).id].join('/'), img = await J.carrega(w.APMascotArt.portrait({...e, poses: {}}));
      const c = {k, l: await J.camada.gera({img, rig: J.rigs[corpo], chave: corpo, usa: e.equipped, cor: cor() || '#b5ed43', figuras: J.figuras})}; if (!inteira(c)) throw Error('camada');
      prontas.set(id, c); if (folga(JSON.stringify(c).length)) grava(ROUPA, id, c); if (dono() === id) atualiza();
    })().catch(() => { recusada = k; }).finally(() => { fazendo = null; });
    fazendo = {k, id, p}; return p;
  }
  // raiz: cartão da tela inicial ou palco da janela do pet, logo depois de desenhado
  function cartao(raiz, e) {
    if (!raiz) return; acompanha();
    const foto = raiz.querySelector('image[data-mascot-photo]'), c = foto ? camada(e) : null, velhas = [...raiz.querySelectorAll('image[data-pet-roupa]')], tom = cor();
    if (!c || velhas.length !== c.l.length || velhas.some(v => v.dataset.petRoupa !== c.k)) {
      velhas.forEach(v => v.remove());
      for (const p of c?.l || []) {
        const n = raiz.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'image'), t = foto.getAttribute('transform'); if (t) n.setAttribute('transform', t);
        for (const [a, v] of [['data-pet-roupa', c.k], ['data-pet-parte', p.parte], ['x', p.x * 320], ['y', p.y * 320], ['width', p.w * 320], ['height', p.h * 320], ['preserveAspectRatio', 'none'], ['href', p.uri]]) n.setAttribute(a, v);
        foto.parentNode.append(n);
      }
    }
    const topo = Math.min(...(c?.l || []).map(p => p.y)); if (topo < Number(raiz.style.getPropertyValue('--pet-head-top') || 0)) raiz.style.setProperty('--pet-head-top', topo.toFixed(3)); // o balão sobe junto com o chapéu
    if (tom) { raiz.style.setProperty('--pet-play', tom); raiz.style.setProperty('--pet-play-ink', tinta(tom)); }
    const v = raiz.ownerDocument.defaultView; if (v && v !== w && !v.__apPetCores) { v.__apPetCores = true; v.addEventListener('agenda-colors-change', () => w.APteacherMascot?.refreshCard?.()); }
  }
  // Gato e lobo giram a cabeça quando olham para um ponto (APMascotCuriosityMotion). Chapéu e óculos giram junto, com a mesma conta e o mesmo tempo.
  function acompanha() {
    const C = w.APMascotCuriosityMotion; if (!C?.region || C.roupa) return;
    const liga = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, lim = v => Math.max(-1, Math.min(1, v));
    w.APMascotCuriosityMotion = Object.freeze({...C, roupa: true, async start(foto, e, tipo, ponto, calmo) {
      const m = await C.start(foto, e, tipo, ponto, calmo), n = m && tipo !== 'ear' && foto.parentNode?.querySelector('[data-pet-parte=cabeca]'), r = m?.region; if (!n) return m;
      const base = n.getAttribute('transform') || '', nariz = w.APMascotHitAreas.zones(e).find(z => z.part === 'nose'), sinal = (ponto?.x ?? nariz.x) >= r.x ? 1 : -1, dura = {look: 1700, curious: 1320}[tipo] || 960;
      const [px, py] = [320 * r.x, Math.min(320 * (r.y + r.ry), 256)], fim = Math.min(320 * (r.y + .95 * r.ry), 256), peso = Math.min(1, (fim - Math.min(320 * (r.y + .45 * r.ry), fim - 20)) / (288 * r.ry)) * (r.left == null ? 1 : .45), zero = {a: 0, y: 0}; // peso cheio da cabeça na mesma deformação
      const alvo = q => tipo === 'look' ? {a: .075 * lim(((q?.x ?? r.x) - r.x) / .6), y: 2 * lim(((q?.y ?? r.y - .55) - r.y) / .55)} : {a: sinal * (tipo === 'nose' ? .02 : .075), y: -1.6};
      let de = zero, para = alvo(ponto), t0 = performance.now(), quadro = 0;
      const agora = () => { if (calmo) return para; const t = Math.min(1, (performance.now() - t0) / dura), i = liga(0, .28, t), s = 1 - liga(.68, 1, t); return {a: (de.a + (para.a - de.a) * i) * s, y: (de.y + (para.y - de.y) * i) * s}; };
      const poe = () => { const g = agora(); n.setAttribute('transform', `${base} translate(0 ${(g.y * peso).toFixed(3)}) rotate(${(g.a * peso * 180 / Math.PI).toFixed(3)} ${px.toFixed(2)} ${py.toFixed(2)})`); if (!calmo && n.isConnected) quadro = requestAnimationFrame(poe); };
      poe();
      return {...m, retarget(q) { de = agora(); para = alvo(q); t0 = performance.now(); if (calmo) poe(); return m.retarget(q); }, dispose() { cancelAnimationFrame(quadro); base ? n.setAttribute('transform', base) : n.removeAttribute('transform'); m.dispose(); }};
    }});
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
  function devolve(id) { const l = le(COMPRAS, id), e = estado(), f = Array.isArray(l) ? l.filter(i => NOVOS.includes(i) && !e.owned.includes(i)) : []; if (f.length) salva({...e, owned: [...e.owned, ...f]}); }
  const anota = (id, e) => grava(COMPRAS, id, e.owned.filter(i => NOVOS.includes(i)));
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
      const J = await carrega(); if (quem()?.storageId !== id) { larga(); return false; } jogo = J.jogo; devolve(id);
      const e = estado(), fase = M.phase(e.xp).id, sentado = e.species === 'capybara' && fase === 'baby', corpo = [e.species, sentado ? 'teen' : fase, M.color(e).id].join('/'), solta = voltar(); // o filhote de capivara é desenhado sentado: para andar, usa o corpo jovem em tamanho menor
      jogo.abrir({
        chave: corpo, rig: J.rigs[corpo], tamanho: sentado ? .72 : undefined, cabeca: sentado ? 1.18 : undefined, figuras: J.figuras, catalogo: M.catalog, estado, cor: cor() || '#b5ed43', claro: gosto().mode === 'claro',
        imagem: async () => w.APMascotArt.portrait({...e, xp: sentado ? 600 : e.xp, poses: {}}), fundo: {id: e.equipped.home, uri: w.APMascotHomes.scene(e.equipped.home)}, hoje: () => M.dateKey(Date.now()),
        cuidado: () => le(CUIDADO, id), guardar: c => grava(CUIDADO, id, c),
        aplicar(l) {
          if (quem()?.storageId !== id) return {ok: false, error: 'Sua conta mudou. Abra de novo.'};
          let s = estado(), r = {ok: false}, aviso = ''; const t = Date.now(), usa = (a, i) => { r = M.change(s, a, i, t); if (r.ok) s = r.state; return r.ok; };
          for (const [a, i] of l) if (!usa(a, i)) return r;
          if (l.some(([a, i]) => a === 'use' && LUGARES.includes(M.catalog.find(c => c.id === i)?.kind)) && M.pose(s).id !== 'default' && usa('pose', 'default')) aviso = 'No início do app ele volta à pose original para mostrar a roupa.';
          if (!salva(s)) return {ok: false, error: 'Não foi possível salvar. Nada foi gasto.'};
          anota(id, s); return {ok: true, state: s, aviso};
        },
        vestiu() { const p = prepara(id, estado()); atualiza(); return p; },
        fechou() { solta(); larga(); atualiza(); if (raiz?.isConnected) raiz.querySelector('.ap-habitat-play')?.focus({preventScroll: true}); }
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

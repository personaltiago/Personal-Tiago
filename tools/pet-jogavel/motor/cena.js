// Cena jogável: gramado, câmera, sombras, comida, bola, partículas e o comportamento do bichinho (corpo 3D de AP_PET_BICHO).
// Não conhece moedas nem loja: recebe imagens prontas e avisa por `aviso(tipo, dados)` o que aconteceu.
// Mundo: u e v em alturas da imagem do cenário (v 0 no topo, 1 embaixo; u vai de 0 a 1,5).
// Espaço do bicho: x para a esquerda dele, y para cima, z para onde ele aponta, em unidades do corpo. `psi` é o rumo: 0 de frente para quem
// olha, crescendo para a esquerda dele. Ele só avança na direção em que aponta (ou recua): por isso faz curva e nunca anda de lado.
const AP_PET_CENA = (() => {
  'use strict';
  const M = AP_PET_MOTOR, {limita, suave, mistura} = M, {sin, cos, abs, atan2, hypot, sqrt, PI} = Math, TAU = PI * 2, volta = a => a - TAU * Math.round(a / TAU);
  const acaso = (a, b) => a + Math.random() * (b - a), sorteia = l => l[Math.floor(Math.random() * l.length)];
  const persegue = (v, alvo, k, dt) => v + (alvo - v) * (1 - Math.exp(-k * dt)); // aproximação suave independente do FPS

  // área onde o bicho pisa em cada cenário: linhas [v, uEsquerda, uDireita]; luz: tinta do ambiente sobre o bicho; chao: rebatida do gramado
  const LUGAR = {
    'home-yard':   {area: [[.60, .16, .72], [.70, .10, .92], [.80, .08, 1.12], [.90, .10, 1.30]], luz: [1.03, 1, .985], chao: [.96, 1, .91], sombra: .62, frente: [.62, .74]},
    'home-bamboo': {area: [[.62, .14, .82], [.72, .10, 1.02], [.82, .10, 1.00], [.90, .12, 1.02]], luz: [.99, 1, .97], chao: [.93, .99, .91], sombra: .56, frente: [.58, .74]},
    'home-forest': {area: [[.58, .12, .72], [.68, .10, .86], [.78, .10, .78], [.88, .20, .74]], luz: [1.03, 1, .97], chao: [.96, 1, .90], sombra: .62, frente: [.50, .72]},
    'home-lake':   {area: [[.60, .12, .56], [.70, .10, .80], [.80, .10, .98], [.90, .12, 1.06]], luz: [1.03, 1, .97], chao: [.96, 1, .90], sombra: .56, frente: [.55, .74]},
    'home-cabin':  {area: [[.66, .14, .84], [.74, .10, 1.10], [.82, .30, 1.20], [.89, .30, 1.10]], luz: [1.04, .98, .95], chao: [.96, .98, .90], sombra: .60, frente: [.70, .77]},
    'home-night':  {area: [[.62, .14, .78], [.70, .10, .92], [.80, .10, .84], [.87, .12, .72]], luz: [.66, .72, .92], chao: [.86, .94, .93], sombra: .70, frente: [.48, .73]}
  };
  function faixa(area, v) {
    if (v <= area[0][0]) return [area[0][1], area[0][2]];
    for (let i = 1; i < area.length; i++) if (v <= area[i][0]) { const t = (v - area[i - 1][0]) / (area[i][0] - area[i - 1][0]); return [mistura(area[i - 1][1], area[i][1], t), mistura(area[i - 1][2], area[i][2], t)]; }
    const f = area[area.length - 1]; return [f[1], f[2]];
  }
  const naArea = (l, u, v, folga = 0) => { const a = l.area; v = limita(v, a[0][0], a[a.length - 1][0]); const f = faixa(a, v); return [limita(u, f[0] + folga, f[1] - folga), v]; };
  // perspectiva: o bicho cresce quando vem para perto
  const fundo = (l, v) => { const a = l.area, t = limita((v - a[0][0]) / (a[a.length - 1][0] - a[0][0]), -.2, 1.2); return mistura(.80, 1.14, t); };

  // tamanho de cada espécie e fase no mundo; uma unidade do corpo vale 1/5,12 da ilustração em que ele foi medido
  const TAMANHO = {kitten: .325, wolf: .335, capybara: .325}, FASE = {baby: .74, teen: .88, adult: 1}, PORTE = {baby: .80, teen: .94, adult: 1.10}, UN = 1 / 5.12;
  // a câmera olha mais de cima quem está mais perto: mesma linha do horizonte que dá o tamanho em `fundo`
  const inclina = v => Math.atan((v + .106) / 2.34);

  // ---- texturas pequenas feitas na hora (sombra, partículas, máscara de capim) -----------------------------------
  function pinta(w, h, f) { const c = M.tela(w, h); f(c.getContext('2d'), w, h); return c; }
  const texSombra = () => pinta(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [t, a] of [[0, 1], [.35, .78], [.6, .38], [.82, .1], [1, 0]]) r.addColorStop(t, `rgba(12,18,6,${a})`); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const texCoracao = () => pinta(128, 128, g => {
    g.translate(64, 66); g.scale(1.42, 1.42); const f = () => { g.beginPath(); g.moveTo(0, 33); g.bezierCurveTo(-13, 21, -35, 7, -35, -13); g.bezierCurveTo(-35, -29, -22, -36, -12, -34); g.bezierCurveTo(-5, -33, -1, -28, 0, -23); g.bezierCurveTo(1, -28, 5, -33, 12, -34); g.bezierCurveTo(22, -36, 35, -29, 35, -13); g.bezierCurveTo(35, 7, 13, 21, 0, 33); g.closePath(); };
    const q = g.createLinearGradient(-20, -36, 16, 34); q.addColorStop(0, '#ff8d8a'); q.addColorStop(.5, '#ef5560'); q.addColorStop(1, '#c93550'); f(); g.fillStyle = q; g.fill();
    g.save(); f(); g.clip(); g.globalAlpha = .55; g.filter = 'blur(3px)'; g.fillStyle = '#ffd9d2'; g.beginPath(); g.ellipse(-17, -20, 9, 5.5, -.7, 0, TAU); g.fill(); g.restore(); });
  const texMigalha = s => pinta(32, 32, g => { let n = s; const r = () => (n = (n * 16807) % 2147483647) / 2147483647; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r() * .5, R = 7 + r() * 6; g.lineTo(16 + Math.cos(a) * R, 16 + Math.sin(a) * R * .8); } g.closePath(); const q = g.createLinearGradient(8, 6, 22, 27); q.addColorStop(0, '#fff'); q.addColorStop(.55, '#d9d9d9'); q.addColorStop(1, '#8f8f8f'); g.fillStyle = q; g.fill(); });
  const texFolha = () => pinta(32, 64, g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(13, 62); g.quadraticCurveTo(8, 28, 20, 2); g.quadraticCurveTo(21, 32, 19, 62); g.closePath(); g.fill(); });
  const texZ = () => pinta(64, 64, g => { g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = 'rgba(20,28,40,.35)'; g.lineWidth = 13; const f = () => { g.beginPath(); g.moveTo(17, 17); g.lineTo(46, 17); g.lineTo(17, 47); g.lineTo(47, 47); g.stroke(); }; f(); g.strokeStyle = '#f4f7ff'; g.lineWidth = 7.5; f(); });
  // capim que cobre a ponta das patas: só o recorte das folhas; a cor vem do próprio cenário no mesmo lugar
  const texCapim = () => pinta(256, 128, (g, w, h) => {
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 74; i++) { const x = 10 + r() * (w - 20), p = 1 - Math.pow(Math.abs(x / w - .5) * 2, 2.2), a = (26 + r() * 74) * p + 8, l = 2.6 + r() * 3.4, t = (r() - .5) * 26; g.globalAlpha = .72 + r() * .28; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - l, h); g.quadraticCurveTo(x - l * .6 + t * .3, h - a * .6, x + t, h - a); g.quadraticCurveTo(x + l * .8 + t * .3, h - a * .55, x + l, h); g.closePath(); g.fill(); }
    g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, h, 0, h - 34); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, '#000'); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(0, 0, w, h); });

  function criar(canvas, op) {
    const G = AP_PET_GL.criar(canvas, op.guarda, true); if (!G) return null;
    const aviso = op.aviso || (() => {}), calmo = !!op.calmo, pet = AP_PET_BICHO.criar(G.g); G.plano();
    const T = {sombra: G.textura(texSombra(), true), coracao: G.textura(texCoracao(), true), mig0: G.textura(texMigalha(11), true), mig1: G.textura(texMigalha(37), true), mig2: G.textura(texMigalha(91), true), folha: G.textura(texFolha(), true), z: G.textura(texZ(), true), capim: G.textura(texCapim(), true)};
    let W = 1, H = 1, dpr = 1, topo = 0, base = 0, lugar = LUGAR['home-yard'], fundoTex = null, rodando = false, quadroId = 0, antes = 0, tempo = 0, porte = 1, tam = .3, camadas = 5, V = {anda: 2, corre: 6};
    const cam = {u: .6, v: .6, z: 1, opaco: 0, dir: 0, alto: 0, altoAlvo: 0, quer: {base: 0, opaco: 0, dir: 0}}, grãos = [], itens = [];
    const b = { // o bichinho; vel e w (giro) em unidades do corpo por segundo, y é a altura do pulo
      u: .6, v: .74, psi: .45, vel: 0, w: 0, corre: 0, y: 0, vy: 0, salto: null, faz: 'parado', ate: 0, fim: null, alvo: null, chegou: null, persegue: null, segura: null, come: null, chamou: 0,
      baixa: 0, deita: 0, senta: 0, piscaT: 2, piscaEm: 0, feliz: 0, felizV: 0, sono: 0, abana: 0, orelhaT: 3, olhaT: 0, olhar: null, mao: null, afago: 0, aconchego: 0, ativo: 0, tremeu: 0, mastiga: 0, mordida: 0, veste: 0, folego: 0, mostra: null};
    const escalaPet = (v = b.v) => tam * fundo(lugar, v), E = () => H * cam.z; // px por unidade de mundo
    const ku = (v = b.v) => escalaPet(v) * UN, chao = (v = b.v) => ku(v) * sin(inclina(v)); // mundo por unidade do corpo: na largura e, para perto, no gramado
    const meioX = () => (W - cam.dir) / 2, meioY = () => topo + (H - base - topo) / 2; // centro da área livre: abaixo da barra, acima (ou ao lado) da gaveta
    const tela = (u, v, alt = 0) => [(u - cam.u) * E() + meioX(), (v - cam.v - alt) * E() + meioY()];
    const mundo = (x, y) => [(x - meioX()) / E() + cam.u, (y - meioY()) / E() + cam.v];
    // mundo → espaço do bicho, e a volta para um ponto do chão
    const local = (u, v, alt = 0) => { const X = (u - b.u) / ku(), Z = (v - b.v) / chao(), c = cos(b.psi), s = sin(b.psi); return [X * c - Z * s, alt / ku(), X * s + Z * c]; };
    const noChao = (x, z) => { const c = cos(b.psi), s = sin(b.psi); return [b.u + (x * c + z * s) * ku(), b.v + (z * c - x * s) * chao()]; };

    // ---- ações -----------------------------------------------------------------------------------------------
    function faz(nome, seg = 1e9, fim) { b.faz = nome; b.ate = tempo + seg; b.fim = fim || null; }
    function livre() { b.alvo = null; b.chegou = null; b.persegue = null; b.baixa = 0; b.deita = 0; b.senta = 0; b.fim = null; faz('parado', acaso(1.6, 4)); }
    // vai até (u, v); psi, se vier, é para onde ele termina apontado
    function vai(u, v, corre, chegou, psi) { [u, v] = naArea(lugar, u, v, .02); b.alvo = {u, v, corre: !!corre, psi}; b.chegou = chegou || null; b.baixa = 0; b.deita = 0; b.senta = 0; faz('vai'); }
    function vira(psi, depois) { b.persegue = null; b.alvo = {u: b.u, v: b.v, corre: false, psi, parou: true}; b.chegou = depois || null; b.baixa = 0; faz('vai'); }
    function acorda() { if (b.faz === 'dorme') { b.orelhaT = 0; b.deita = 0; faz('parado', 1.2); } b.ativo = tempo; }
    function pula(f = 1) { if (b.y > 0 || b.salto) return; const e = pet.mexe.e, deitado = Math.max(e.deita, e.senta) > .3; b.deita = b.senta = 0; b.salto = {f, ini: tempo + (deitado ? .42 : 0), em: tempo + (deitado ? .42 : 0) + (b.corre > .6 ? .02 : .14)}; }
    const paraMim = (max = .55) => { const a = volta(b.psi); return abs(a) < max ? a : max * (a < 0 ? -1 : 1) * acaso(.55, 1); }; // rumo mais próximo que ainda mostra o rosto

    // ---- partículas --------------------------------------------------------------------------------------------
    const LIM = 90;
    function solta(t, u, v, alt, o = {}) { if (grãos.length > LIM) return; grãos.push({t, u, v, alt, vu: o.vu || 0, va: o.va || 0, g: o.g || 0, r: o.r ?? .02, a: o.a || 0, va2: o.gira || 0, vida: o.vida || 1, em: 0, cor: o.cor || [1, 1, 1], ond: o.ond || 0, cresce: o.cresce || 0}); }
    function coracoes(n, forca = 1) { // com a câmera perto, o coração fica do mesmo tamanho na tela e se apaga antes de chegar à barra do alto
      const p = pontoCabeca(), e = E(), k = Math.min(1, H * cam.base * 1.12 / e), livre = (tela(p[0], b.v, p[1])[1] - topo) / e;
      for (let i = 0; i < n; i++) { const vida = acaso(1.1, 1.7), alto = acaso(0, .05) * k, r = acaso(.017, .027) * k; solta('coracao', p[0] + acaso(-.05, .05), b.v + .002, p[1] + alto, {vu: acaso(-.03, .03) * k, va: Math.min(acaso(.10, .17) * forca, Math.max(.02, livre - alto - r) / vida), r, vida, ond: acaso(.6, 1.4), a: acaso(-.2, .2)}); }
    }
    function capim(n, forca = 1) { for (let i = 0; i < n; i++) { const [u, v] = noChao(acaso(-.5, .5), acaso(-1.2, -.5)); solta('folha', u, v, .004, {vu: -sin(b.psi) * acaso(.02, .16) * forca + acaso(-.03, .03), va: acaso(.10, .26) * forca, g: .9, r: acaso(.008, .014), vida: .7, a: acaso(-1, 1), gira: acaso(-7, 7), cor: lugar.capim || [.45, .62, .22]}); } }
    function migalhas(n, cor, p) { p = p || pontoBoca(); for (let i = 0; i < n; i++) solta('mig' + (i % 3), p[0] + acaso(-.01, .01), b.v + .004, p[1] + acaso(-.01, .01), {vu: acaso(-.08, .08), va: acaso(.02, .13), g: .9, r: acaso(.0030, .0062), vida: .75, a: acaso(0, 6), gira: acaso(-8, 8), cor: cor.map(v => v * acaso(.82, 1.12))}); }

    // ponto do bicho na pose de agora → [u, altura] que cai no mesmo lugar da tela, e o quanto está perto da câmera
    const preso = p => { const t = pet.tira(p), k = ku(); return [b.u + t[0] * k, t[1] * k, t[2], t[3]]; };
    const pontoBoca = () => preso(pet.cabeca(pet.m.bocaP)), pontoCabeca = () => preso(pet.cabeca(pet.m.topoP));

    // ---- objetos no chão (comida, bola) ------------------------------------------------------------------------
    // item: {id, tipo:'comida'|'bola', tex, uv(t), w, h (mundo), u, v, alt, vu, vv, va, ang}
    function poe(it) { itens.push(it); return it; }
    function tira(it) { const i = itens.indexOf(it); if (i >= 0) itens.splice(i, 1); if (b.segura === it) b.segura = null; }

    const folga = (u, v) => { const q = naArea(lugar, u, v, .012); return hypot(q[0] - u, q[1] - v); };
    // quanto baixar a cabeça para a boca chegar à altura h (mundo), e a que distância do corpo ela fica
    const alcance = (it, h) => pet.mexe.abaixa(h / ku(it.v), it.tipo === 'comida'); // na comida quem chega é a ponta do focinho; na bola, a boca
    const alturaDe = it => it.tipo === 'comida' ? it.c.w * fundo(lugar, it.v) * mistura(.10, .23, it.resta) : it.alt + it.c.raio * fundo(lugar, it.v);
    // centro do prato no chão: a figura é desenhada a partir da borda da frente
    const centro = it => it.tipo === 'comida' ? it.v - it.c.w * fundo(lugar, it.v) * .31 * sin(inclina(it.v)) : it.v;
    function servir(comida, u, v, nele) { // põe a comida no gramado (de onde o dedo soltou, ou caindo à frente dele) e o bicho vai comer
      if (u !== undefined) { const [x, , z] = local(u, v); if (nele || (abs(x) < 1.7 && z > -2.3 && z < 1.3)) u = v = undefined; } // solta em cima dele: cai à frente, senão ele teria de dar a volta no prato
      const v0 = v; if (u === undefined) { const a = limita(volta(b.psi), -1.45, 1.45), d = 2.9; let m = 1e9; for (let i = -9; i <= 9; i++) { const q = a + i * .17, U = b.u + sin(q) * d * ku(), Y = b.v + cos(q) * d * chao(), n = folga(U, Y) * 40 + abs(i) * .1 + Math.max(0, abs(q) - 1.5) * 3; if (n < m) { m = n; u = U; v = Y; } } }
      [u, v] = naArea(lugar, u, v, .03);
      comida = {...comida, w: comida.w * porte, h: comida.h * porte}; const it = poe({tipo: 'comida', c: comida, u, v, alt: v0 === undefined ? .34 : limita(v - v0 + .04, .04, .5), va: 0, vu: 0, vv: 0, ang: 0, resta: 1, cai: true, nasceu: tempo});
      acorda(); b.persegue = null; b.deita = b.senta = 0; faz('nota', .42, () => irComer(it)); return it;
    }
    // onde parar para alcançar (u, v) a D unidades: vem de onde está, sem terminar de costas para quem olha e sem sair do gramado
    function encosta(u, v, D, lado = 1.25) {
      const k = ku(v), s = chao(v), q = limita(atan2((u - b.u) / k, (v - b.v) / s), -lado, lado); let r = null, m = 1e9;
      for (let i = -14; i <= 14; i++) { const a = q + i * .14; if (abs(a) > lado + .01) continue; const U = u - sin(a) * D * k, Y = v - cos(a) * D * s, n = folga(U, Y) * 60 + abs(i) * .14 + hypot((U - b.u) / k, (Y - b.v) / s) * .12; if (n < m) { m = n; r = [U, Y, a]; } }
      return r;
    }
    function irComer(it) {
      const v = centro(it), [, D] = alcance(it, alturaDe(it)), [u, y, psi] = encosta(it.u, v, D), longe = hypot((u - b.u) / ku(), (y - b.v) / chao());
      b.come = it; vai(u, y, longe > 5.5, () => { faz('come'); b.mordida = tempo + .75; b.mastiga = 0; }, psi);
    }
    function morde() {
      const it = b.come; if (!it) return livre(); it.resta = Math.max(0, it.resta - 1 / (it.c.mordidas || 4)); b.mastiga = tempo + .62; b.mordida = tempo + .78; migalhas(5, it.c.cor || [.8, .6, .4], preso(pet.cabeca(pet.mexe.ponta)));
      if (it.resta <= .01) { b.come = null; const c = it.c; it.some = tempo; b.baixa = 0; b.feliz = tempo + 2.4; b.abana = tempo + 3; faz('contente', 1.9, livre); coracoes(c.favorita ? 7 : 4); if (c.favorita) setTimeout(() => rodando && pula(.9), 420); aviso('comeu', {id: c.id, favorita: !!c.favorita}); }
    }
    function lancar(bola, u, v, alt, vu, vv, va) { let it = itens.find(x => x.tipo === 'bola'); if (!it) it = poe({tipo: 'bola', c: bola, ang: 0}); if (b.segura === it) b.segura = null; Object.assign(it, {u, v, alt, vu, vv, va, parada: false, lancada: tempo}); acorda(); b.deita = b.senta = 0; faz('mira', acaso(.18, .34), () => buscar(it)); return it; }
    function pousa(bola) { const a = limita(volta(b.psi), -1.1, 1.1), [u, v] = naArea(lugar, b.u + sin(a) * 2.6 * ku(), Math.min(b.v + cos(a) * 2.6 * chao(), l1()), .05); const it = poe({tipo: 'bola', c: bola, u, v, alt: .30, vu: 0, vv: 0, va: 0, ang: 0, parada: false, mansa: true}); acorda(); b.alvo = null; b.chegou = null; b.persegue = null; b.baixa = b.deita = b.senta = 0; b.abana = tempo + 5; faz('espera', 14, livre); return it; }
    // corre para a bola mirando um pouco à frente dela, abaixa, pega e traz para perto de quem olha
    function mirada(it) { const D = alcance(it, alturaDe({...it, alt: 0}))[1] + (it.c.empurra ? it.c.raio * fundo(lugar, it.v) / ku(it.v) * .8 : 0), f = it.parada ? 0 : .22, u = it.u + it.vu * f, v = it.v + it.vv * f, k = ku(v), s = chao(v), a = atan2((u - b.u) / k, (v - b.v) / s), [U, Y] = naArea(lugar, u - sin(a) * D * k, v - cos(a) * D * s, .012); return {u: U, v: Y, corre: true, psi: a, D}; }
    function buscar(it) {
      if (b.segura || !itens.includes(it)) return; const a = mirada(it); vai(a.u, a.v, true, () => {
        if (!itens.includes(it)) return livre(); if (!it.parada && hypot(it.vu, it.vv) > .05) return buscar(it);
        faz('pega', 1.6, () => pegou(it)); b.presa = it; b.perto = 0; }, a.psi); b.alvo = {...b.alvo, ...a}; b.persegue = it;
    }
    function pegou(it) {
      b.segura = it; b.presa = null; it.pego = tempo; it.parada = true; b.baixa = it.c.empurra ? .62 : 0; b.abana = tempo + 4; aviso('pegou', {});
      faz('nota', .24, () => { const [fu, fv] = lugar.frente, U = limita(cam.u, fu - .12, fu + .12), d = b.u < U ? 1 : -1; vai(U, fv, true, solteBola, d * .42); if (it.c.empurra) b.baixa = .62; });
    }
    function solteBola() { const it = b.segura; if (!it) return livre(); b.baixa = it.c.empurra ? .7 : .55; faz('solta', .34, () => { const p = pontoBoca(), g = it.c.empurra, r = it.c.raio * fundo(lugar, b.v), v = noChao(0, 2.0)[1]; b.segura = null; Object.assign(it, {u: g ? it.u : p[0], v: g ? it.v : v, alt: g ? 0 : Math.max(.004, v - b.v + p[1] - r), vu: sin(b.psi) * (g ? .16 : .08), vv: .02, va: 0, parada: false}); b.baixa = 0; b.feliz = tempo + 1.4; b.abana = tempo + 5; pula(.7); coracoes(2); aviso('trouxe', {}); faz('espera', 9, livre); }); }

    // ---- comportamento -----------------------------------------------------------------------------------------
    // anda para onde aponta: velocidade e giro mudam aos poucos, e ele freia antes do ponto
    function guia(dt) {
      const a = b.alvo, X = (a.u - b.u) / ku(), Z = (a.v - b.v) / chao(), d = hypot(X, Z), erro = d > .04 ? volta(atan2(X, Z) - b.psi) : 0, topoV = a.corre ? V.corre : V.anda, fim = a.psi === undefined ? 0 : volta(a.psi - b.psi); let va = 0, wa = 0;
      const recua = a.psi !== undefined && d < 1.9 && abs(fim) < .8 && cos(erro) < -.35; if (!a.parou && (d < .11 || (recua && -X * sin(b.psi) - Z * cos(b.psi) < .05))) a.parou = true;
      if (a.parou) { wa = limita(fim * 4.5, -2.9, 2.9); if (abs(b.vel) < .25 && abs(fim) < .07) { b.vel = 0; const f = b.chegou; b.alvo = null; b.chegou = null; b.persegue = null; faz('parado', acaso(1.5, 4)); if (f) f(); return [0, 0]; } }
      else if (recua) { va = -Math.min(V.anda * .55, sqrt(8 * d)); wa = limita(fim * 4, -2, 2); }
      else { const abre = limita(d * .7, .32, 1.2), e = abs(erro); va = topoV * (e > abre ? 0 : 1 - Math.pow(e / abre, 1.7) * .72); va = Math.min(va, sqrt(2 * (a.corre ? 15 : 7) * Math.max(0, d - .06)) + .22); wa = limita(erro * 5.2, -1, 1) * (a.corre ? 3.6 : 2.7) * (.55 + .45 * Math.min(1, e / .5)); }
      return [va, wa];
    }
    // ajuste fino diante do prato ou da bola: passinhos até a boca ficar em cima
    function junto(it, D) { const [x, , z] = local(it.u, centro(it)), d = hypot(x, z), e = atan2(x, z); return [abs(d - D) < .07 || abs(e) > .5 ? 0 : limita((d - D) * 3, -V.anda * .5, V.anda * .5), abs(e) < .05 ? 0 : limita(e * 4, -2.4, 2.4), abs(d - D) < .22 && abs(e) < .16]; }
    function pensa(dt) {
      let va = 0, wa = 0;
      if (b.faz === 'vai' && b.alvo) { if (b.persegue && !b.segura && !b.persegue.parada && !b.persegue.naMao) Object.assign(b.alvo, mirada(b.persegue), {parou: false}); [va, wa] = guia(dt); }
      else {
        if (tempo > b.ate) { const f = b.fim; b.fim = null; if (f) f(); else decide(); }
        if (b.faz === 'come' && b.come) { const [x, D] = alcance(b.come, alturaDe(b.come)), q = junto(b.come, D); [va, wa] = q; b.baixa = x - (b.mastiga > tempo ? .07 : 0); if (!q[2] && b.mordida < tempo + .3) b.mordida = tempo + .3; if (tempo > b.mordida) morde(); }
        else if (b.faz === 'pega' && b.presa) { const it = b.presa, [x, D0] = alcance(it, alturaDe(it)), D = D0 + (it.c.empurra ? it.c.raio * fundo(lugar, it.v) / ku(it.v) * .8 : 0), q = junto(it, D); [va, wa] = q; b.baixa = x; b.perto = q[2] ? b.perto + dt : 0; if (b.perto > .30) { b.fim = null; pegou(it); } }
        else if (b.mostra !== null) wa = limita(volta(b.mostra - b.psi) * 4, -2.6, 2.6); // guarda-roupa: fica de frente para quem escolhe
        else if ((b.faz === 'parado' || b.faz === 'espera' || b.faz === 'contente') && !b.salto && !b.y) { const p = abs(volta(b.psi)); if (p > 1.15 && tempo > b.chamou) b.virando = true; else if (p < .55) b.virando = false; if (b.virando) wa = -Math.sign(volta(b.psi)) * 2.1; } // sem nada para fazer, volta a olhar para você
      }
      if (b.faz !== 'parado' && b.faz !== 'espera' && b.faz !== 'contente') { b.virando = false; b.chamou = tempo + .7; }
      const some = (de, para, k) => { const v = persegue(de, para, k, dt); return para === 0 && abs(v) < .015 ? 0 : v; }; b.vel = some(b.vel, va, abs(va) > abs(b.vel) ? 5.5 : 9); b.w = some(b.w, wa, 11);
      if (b.girando) b.w = 0; b.psi = volta(b.psi + b.w * dt); let u = b.u + sin(b.psi) * b.vel * ku() * dt, v = b.v + cos(b.psi) * b.vel * chao() * dt;
      if (b.vel && folga(u, v) > .03 && folga(u, v) > folga(b.u, b.v)) { u = b.u; v = b.v; b.vel = 0; } b.u = u; b.v = v; // na beira do gramado, para e vira
      b.corre = suave(V.anda * 1.2, V.corre * .82, abs(b.vel)); if (b.corre > .7) { b.folego = Math.min(6, b.folego + dt * 1.6); if (Math.random() < dt * 5) capim(1, .7); } else b.folego = Math.max(0, b.folego - dt);
    }
    function decide() {
      if (op.quieto || b.faz === 'carinho') { faz('parado', 2); return; }
      if (b.atende) { b.deita = b.senta = 0; if (abs(volta(b.psi)) > .62) vira(paraMim(.38), () => faz('parado', 1.6)); else { faz('parado', acaso(1.2, 2.4)); b.abana = tempo + 1.3; } return; } // gaveta de comida ou brinquedo aberta: fica de frente, esperando
      const parado = tempo - b.ativo; if (parado > 26 && !b.segura) { vira(paraMim(.9), () => { b.deita = 1; faz('dorme', acaso(14, 24), livre); }); return; }
      b.deita = b.senta = 0; const s = Math.random();
      if (s < .42) { const v = acaso(l0(), l1()), f = faixa(lugar.area, v), meio = limita(cam.u, f[0], f[1]), larg = W / E() * .44; vai(limita(acaso(meio - larg, meio + larg), f[0], f[1]), v, false); }
      else if (s < .56) { b.baixa = pet.mexe.abaixa(.42)[0]; faz('fareja', acaso(1.4, 2.4), livre); }
      else if (s < .68) { b.olhar = [acaso(-3, 3), acaso(1.5, 4.6), acaso(2, 5)]; faz('olha', acaso(1.4, 2.6), livre); }
      else if (s < .84) vira(paraMim(), () => { b.senta = 1; faz('senta', acaso(4, 8), livre); });
      else if (s < .92) vira(paraMim(.9), () => { b.deita = 1; faz('descansa', acaso(5, 8), livre); });
      else faz('parado', acaso(2, 4));
    }
    const l0 = () => lugar.area[0][0] + .03, l1 = () => lugar.area[lugar.area.length - 1][0] - .02;

    // ---- toque -------------------------------------------------------------------------------------------------
    const dedo = {em: false, id: null, x: 0, y: 0, x0: 0, y0: 0, t0: 0, dist: 0, alvo: null, vx: 0, vy: 0, ult: 0, arrasta: null, cora: 0};
    const acertou = (x, y) => pet.toca(x, y, Math.max(7, 17 - escalaPet() * E() * .03)); // o toque caiu no bicho? 'nariz', 'cabeca', 'corpo' ou null
    function desce(x, y, id) {
      if (dedo.em) return false; Object.assign(dedo, {em: true, id, x, y, x0: x, y0: y, t0: tempo, dist: 0, vx: 0, vy: 0, ult: tempo, arrasta: null}); acorda();
      const bola = itens.find(i => i.tipo === 'bola' && b.segura !== i); if (bola) { const [bx, by] = tela(bola.u, bola.v, bola.alt + bola.c.raio); if (Math.hypot(x - bx, y - by) < Math.max(34, bola.c.raio * E() * 1.6)) { dedo.arrasta = bola; bola.naMao = true; return true; } }
      dedo.regiao = acertou(x, y); dedo.gira = b.mostra !== null;
      if (dedo.regiao && b.faz !== 'come' && !dedo.gira) { b.alvo = null; b.chegou = null; b.persegue = null; b.presa = null; if (b.segura) solteBola(); else { faz('carinho', 1e9); b.deita = b.senta = 0; b.baixa = 0; } }
      return true;
    }
    function move(x, y) {
      if (!dedo.em) return; const dx = x - dedo.x, dy = y - dedo.y, dt = Math.max(.004, tempo - dedo.ult); dedo.vx = mistura(dedo.vx, dx / dt, .5); dedo.vy = mistura(dedo.vy, dy / dt, .5); dedo.ult = tempo; dedo.x = x; dedo.y = y; const d = Math.hypot(dx, dy); dedo.dist += d;
      if (dedo.gira) { if (dedo.dist > 7) { b.girando = true; b.psi = volta(b.psi + dx * .0125); b.mostra = b.psi; cam.altoAlvo = limita(cam.altoAlvo + dy * .0065, -.22, .72); } return; } // guarda-roupa: o dedo gira o bicho e mostra ele por cima
      if (dedo.arrasta) { const it = dedo.arrasta, [u, v] = mundo(x, y); it.u = u; it.v = limita(Math.max(b.v + .012, it.v0 || 0), l0(), l1() + .02); it.alt = Math.max(0, it.v - v - it.c.raio); it.ang += dx / Math.max(6, it.c.raio * E()); it.vu = it.vv = it.va = 0; return; }
      if (dedo.regiao && b.faz === 'carinho') { dedo.cora += d; b.afago = tempo + .5; const h = pet.tela(pet.cranio()[0]), k = pet.V.k; b.mao = [(x - h[0]) / k, (h[1] - y) / k]; if (dedo.cora > 90) { dedo.cora = 0; b.feliz = tempo + 1.1; b.abana = tempo + 1.6; coracoes(calmo ? 1 : 2); aviso('carinho', {regiao: dedo.regiao}); } }
      else if (!dedo.regiao && b.faz !== 'come' && (dedo.dist > 14)) { const [u, v] = mundo(x, y); b.persegue = null; if (b.segura) return; const q = naArea(lugar, u, v, .02); if (Math.hypot(q[0] - b.u, q[1] - b.v) > .04) { b.alvo = {u: q[0], v: q[1], corre: distante(q) > (b.alvo?.corre ? 2.6 : 4.4)}; b.chegou = null; b.baixa = b.deita = b.senta = 0; b.faz = 'vai'; b.ate = 1e9; } }
    }
    function solto(x, y) {
      if (!dedo.em) return; dedo.em = false; b.girando = false; const it = dedo.arrasta, rapido = tempo - dedo.t0 < .32 && dedo.dist < 14;
      if (dedo.gira) { dedo.gira = false; if (rapido && dedo.regiao) { b.feliz = tempo + .9; b.abana = tempo + 1.5; coracoes(1); aviso('toque', {regiao: dedo.regiao}); } dedo.regiao = null; return; }
      if (it) { it.naMao = false; const parado = tempo - dedo.ult > .08; let vx = parado ? 0 : limita(dedo.vx, -1500, 1500) / E(), vy = parado ? 0 : limita(dedo.vy, -1700, 1700) / E(); if (Math.hypot(vx, vy) < .12) { vx = (sin(b.psi) < 0 ? -1 : 1) * acaso(.35, .6); vy = -.45; } lancar(it.c, it.u, it.v, it.alt, vx * .62, vy < 0 ? limita(vy * .10, -.16, 0) : limita(vy * .12, 0, .12), limita(-vy * .85, .12, 1.15)); return; }
      if (dedo.regiao) {
        if (b.faz === 'carinho') { if (rapido) { if (dedo.regiao === 'nariz') { b.tremeu = tempo + .45; b.piscaEm = tempo; b.feliz = tempo + .8; coracoes(1); faz('contente', .8, livre); } else if (tempo - (dedo.ultToque || -9) < .4) { pula(1); capim(5); b.feliz = tempo + 1; faz('contente', .9, livre); } else { b.feliz = tempo + .9; b.abana = tempo + 1.5; coracoes(1); faz('contente', .9, livre); } dedo.ultToque = tempo; aviso('toque', {regiao: dedo.regiao}); } else { faz('contente', .8, livre); } }
        dedo.regiao = null; return;
      }
      if (rapido && b.faz !== 'come') { const [u, v] = mundo(x, y); if (b.segura) vai(u, v, false, solteBola, limita(b.psi, -.7, .7)); else { b.persegue = null; const q = naArea(lugar, u, v, .02); vai(q[0], q[1], distante(q) > 5); marca = {u: q[0], v: q[1], t: tempo}; } }
    }
    let marca = null; const distante = q => hypot((q[0] - b.u) / ku(), (q[1] - b.v) / chao()); // em unidades do corpo

    // ---- física da bola e da comida que cai ----------------------------------------------------------------------
    function fisica(dt) {
      if (b.salto && tempo >= b.salto.em) { b.vy = 10.1 * b.salto.f * sqrt(pet.mexe.e.J.salta); b.y = 1e-3; b.salto = null; capim(2, .5); }
      if (b.y > 0) { b.vy -= 47 * dt; b.y += b.vy * dt; if (b.y <= 0) { b.y = 0; pet.mexe.pouso(-b.vy * .55); b.vy = 0; capim(3, .6); } }
      for (const it of itens) {
        if (it.naMao) continue;
        if (it === b.segura) {
          const r = it.c.raio * fundo(lugar, b.v), u0 = it.u, v0 = it.v; let u, v, alt = 0;
          if (it.c.empurra) { [u, v] = noChao(0, alcance({v: b.v}, r)[1] + r / ku() * .8); it.perto = null; } // grande demais para a boca: vai rolando na frente do focinho
          else { const f = pet.focinho, R = r / ku(), q = preso(pet.cabeca([0, f[1] - R * (pet.m.especie === 'kitten' ? .80 : .48), f[2] + R * .22])); u = q[0]; v = b.v; alt = q[1] - r; it.perto = q[2] + R * .55; } // presa entre os dentes, um terço para dentro
          const k = suave(0, .16, tempo - it.pego); it.u = mistura(it.u, u, k); it.v = mistura(it.v, v, k); it.alt = mistura(it.alt, alt, k); if (it.c.empurra) it.ang += ((it.u - u0) + (it.v - v0) * .4) / r; continue; }
        if (it.tipo === 'bola') {
          if (it.parada) continue; const r = it.c.raio, ar = it.c.ar || 0; it.va -= 2.4 * (1 - ar * .72) * dt; if (ar) { const f = Math.exp(-ar * 1.6 * dt); it.vu *= f; it.vv *= f; it.va *= Math.exp(-ar * 1.2 * dt); } it.alt += it.va * dt; it.u += it.vu * dt; it.v += it.vv * dt; it.ang += it.vu * dt / r;
          if (it.alt <= 0) { it.alt = 0; if (it.va < -.18 && it.c.quica !== 0) { it.va *= -(it.c.quica || .56); it.vu *= .82; it.vv *= .8; it.quica = tempo; } else { it.va = 0; const f = Math.exp(-(it.c.freio || 1.5) * dt); it.vu *= f; it.vv *= f; } }
          const a = lugar.area, v1 = a[a.length - 1][0] + .015; if (it.v < a[0][0]) { it.v = a[0][0]; it.vv = Math.abs(it.vv) * .4; } if (it.v > v1) { it.v = v1; it.vv = -Math.abs(it.vv) * .4; }
          const f = faixa(a, it.v); if (it.u < f[0] - .02) { it.u = f[0] - .02; it.vu = Math.abs(it.vu) * .5; } if (it.u > f[1] + .02) { it.u = f[1] + .02; it.vu = -Math.abs(it.vu) * .5; }
          if (it.alt === 0 && Math.hypot(it.vu, it.vv) < .012) { it.vu = it.vv = 0; it.parada = true; }
        } else if (it.cai) { it.va -= 2.6 * dt; it.alt += it.va * dt; if (it.alt <= 0) { it.alt = 0; if (it.va < -.3) { it.va *= -.28; it.quica = tempo; } else { it.va = 0; it.cai = false; } } }
      }
      for (let i = itens.length - 1; i >= 0; i--) if (itens[i].some && tempo - itens[i].some > .9) itens.splice(i, 1);
      for (let i = grãos.length - 1; i >= 0; i--) { const p = grãos[i]; p.em += dt; if (p.em >= p.vida) { grãos.splice(i, 1); continue; } p.va -= p.g * dt; p.alt += p.va * dt; p.u += (p.vu + (p.ond ? Math.sin(p.em * 3.2 * p.ond + p.a * 9) * .022 : 0)) * dt; p.a += p.va2 * dt; if (p.g && p.alt < 0) { p.alt = 0; p.va = 0; p.vu *= .8; p.va2 = 0; } }
    }

    // ---- pose do quadro ------------------------------------------------------------------------------------------
    function anima(dt) {
      const mx = pet.mexe, quieto = b.vel === 0 && b.w === 0 && !b.y, J = mx.e.J, extra = {cab: [0, 0, 0], orelha: [0, 0], rabo: 0};
      // olhar: a cabeça acompanha o alvo até onde o pescoço alcança; os olhos fazem o resto
      const alvo = olhaPara(), c = {v: b.vel, w: b.w, corre: b.corre, alt: b.y, noAr: b.y > 0, vAlt: b.vy, agacha: b.salto && tempo > b.salto.ini ? suave(0, .13, tempo - b.salto.ini) : 0, deita: b.deita, senta: b.senta, baixa: b.baixa, dorme: b.faz === 'dorme' && mx.e.deita > .5 ? 1 : 0, abana: b.abana > tempo ? 1 : 0, olha: alvo, quantoOlha: b.faz === 'dorme' || b.baixa > .3 ? 0 : .86, boca: 0, extra};
      // carinho: encosta a cabeça na mão, fecha os olhos e abaixa as orelhas
      b.aconchego = persegue(b.aconchego, b.afago > tempo ? 1 : 0, 6, dt); const q = b.aconchego;
      if (q > .01 && b.mao) { const x = limita(b.mao[0], -1.4, 1.4), y = limita(b.mao[1], -1.4, 1.4), s = sin(b.psi), f = cos(b.psi); extra.cab[2] -= x * .20 * f * q; extra.cab[1] += x * .22 * f * q; extra.cab[0] += (-y * .10 + x * .16 * s + sin(tempo * 6.5) * .03) * q; extra.orelha = [.5 * q, .5 * q]; }
      if (tempo > b.orelhaT) { b.orelhaT = tempo + acaso(2.5, 7); b.mexe = [sorteia([0, 1, 2]), tempo]; }
      if (b.mexe && tempo - b.mexe[1] < .36) { const t = (tempo - b.mexe[1]) / .36, z = sin(t * PI * 3) * (1 - t) * .55; if (b.mexe[0] !== 1) extra.orelha[0] += z; if (b.mexe[0] !== 0) extra.orelha[1] += z; }
      if (b.tremeu > tempo) { const t = (b.tremeu - tempo) / .45, z = sin(t * 30) * t; extra.cab[2] += z * .16; extra.orelha[0] += z * .7; extra.orelha[1] -= z * .7; }
      if (b.veste && tempo - b.veste < .62) { const t = (tempo - b.veste) / .62, z = sin(t * PI * 4) * (1 - t); extra.cab[2] += z * .09; extra.cab[0] += z * .05; } // sacode a cabeça ao provar
      if (b.faz === 'nota') extra.orelha = [-.35, -.35];
      // parado e de olho em quem brinca, inclina a cabeça de vez em quando
      if (tempo > (b.tombaT || 0)) { b.tombaT = tempo + acaso(2.4, 5.5); b.tomba = sorteia([-1, 1, 0, -1, 1]) * acaso(.12, .21); } if (quieto && b.baixa < .1 && !c.dorme && q < .1) extra.cab[2] += b.tomba;
      if (b.faz === 'come' && b.mastiga > tempo) { const t = sin((b.mastiga - tempo) * 21); c.boca = 5 + 6 * t; extra.cab[0] += .035 * t; }
      else if (b.faz === 'fareja') { extra.cab[0] += .05 * sin(tempo * 12); extra.cab[1] += .22 * sin(tempo * 1.9); }
      else if (b.segura && !b.segura.c.empurra) c.boca = 9; else if (b.folego > 1.5 && J.arfa) c.boca = 4 * J.arfa * (1 + sin(tempo * 13)); // arfa depois de correr
      if (b.feliz > tempo || q > .2 || b.corre > .5 || b.abana > tempo || b.faz === 'come' || b.segura || b.folego > 1.5) c.riso = c.dorme ? 0 : 1; else if (c.dorme) c.riso = 0;
      mx.passa(dt, c); poeVista(); pet.olha(alvo && b.faz !== 'dorme' ? alvo : mx.cabeca([0, pet.m.olhos[1], pet.m.olhos[2] + 9]), dt);
      // olhos: pisca, sorri e dorme
      if (tempo > b.piscaT) { b.piscaEm = tempo; b.piscaT = tempo + (Math.random() < .18 ? .28 : acaso(2.2, 5.6)); }
      const t = tempo - b.piscaEm, pis = t < .07 ? t / .07 : t < .11 ? 1 : t < .24 ? 1 - (t - .11) / .13 : 0; b.felizV = persegue(b.felizV, b.feliz > tempo || b.afago > tempo ? 1 : 0, 14, dt); b.sono = persegue(b.sono, c.dorme, 9, dt);
      b.pisca = limita(Math.max(pis, b.felizV, b.sono), 0, 1); b.sorri = b.felizV > .1 && !c.dorme ? 1 : 0;
      if (c.dorme && b.sono > .9 && Math.random() < dt * .7) { const h = pontoCabeca(); solta('z', h[0] + .01, b.v + .002, h[1] + .01, {va: .06, vu: .014, r: .013, vida: 2.2, ond: .8, cresce: .6, a: -.1}); }
    }
    // visto mais de cima, o que está mais perto de quem olha desce na tela: o bicho sobe a mesma medida e não entra atrás da gaveta
    function poeVista() { const [x, y] = tela(b.u, b.v), k = ku() * E(), f = inclina(b.v), F = pet.m.fundos, r = F[2][3], beira = abs(cos(b.psi)) * (Math.max(F[0][2], -F[2][2]) + r) + abs(sin(b.psi)) * r; pet.vista(x, y - k * beira * (sin(f + cam.alto) - sin(f)), k, b.psi, f + cam.alto, W, H, dpr); }
    function olhaPara() { // alvo no espaço do bicho, ou null para olhar em frente
      if (b.faz === 'dorme' || b.faz === 'come' || b.faz === 'fareja') return null; const s = pet.m.s;
      const bola = itens.find(i => i.tipo === 'bola' && i !== b.segura && (i.naMao || !i.parada || b.faz === 'espera' || b.faz === 'pega')); if (bola) return local(bola.u, bola.v, bola.alt + bola.c.raio);
      const c = itens.find(i => i.tipo === 'comida' && !i.some); if (c) return local(c.u, c.v, c.alt + c.c.h * .5); if (op.petisco?.()) return apontado(...op.petisco());
      if (dedo.em && !dedo.regiao && !dedo.gira) return apontado(dedo.x, dedo.y);
      if (b.faz === 'olha' && b.olhar) return b.olhar; if (b.faz === 'vai') return b.vel > .3 ? null : pet.V.R ? pet.camera() : null; // andando, olha para onde vai
      if (tempo > b.olhaT) { b.olhaT = tempo + acaso(1.4, 4); b.olhar = Math.random() < .68 || b.mostra !== null ? null : [acaso(-2.4, 2.4) * s, acaso(1.6, 4.4), acaso(3, 5)]; }
      return b.olhar || (pet.V.R ? pet.camera() : null); // no resto do tempo, olha para você
    }
    // ponto da tela tomado na altura da cabeça, um pouco à frente do bicho
    function apontado(x, y) { const V = pet.V, X = (x - V.x) / V.k, alto = (V.y - y) / V.k, Z = 2.4, Y = (alto + Z * V.sf) / V.cf; return [X * V.c - Z * V.s, Math.max(0, Y), X * V.s + Z * V.c]; }

    // ---- câmera ----------------------------------------------------------------------------------------------------
    function camera(dt) {
      const q = cam.quer; base = persegue(base, q.base, 13, dt); cam.dir = persegue(cam.dir, q.dir, 13, dt); cam.alto = persegue(cam.alto, cam.altoAlvo, 11, dt); cam.opaco = persegue(cam.opaco, q.opaco, 13, dt);
      const e = escalaPet(), vao = H - q.base - topo, cabe = Math.min(vao * .90 / 1.08, (W - q.dir) * .93) / (e * H); // de perto, o bicho com chapéu tem de caber no vão
      let z = cam.base * (cam.perto || 1) * (b.afago > tempo ? 1.12 : 1); if (cam.perto) z = Math.min(z, cabe); cam.z = persegue(cam.z, Math.max(zMin(), z), 3.2, dt);
      const cx = meioX(), cy = meioY(); let u = b.u + (b.vel > .3 ? sin(b.psi) * .06 : 0), v = cam.perto ? b.v - e * mistura(.42, .51, suave(.7, 1, cam.z / cabe)) : mistura(b.v - e * .42, .60, .55); // no passeio a câmera quase não sobe e desce
      const bola = itens.find(i => i.tipo === 'bola' && !i.parada && i !== b.segura && !i.naMao); if (bola && !cam.perto) u = mistura(u, bola.u, .35);
      cam.u = persegue(cam.u, u, 3.4, dt); cam.v = persegue(cam.v, v, 3.6, dt); // e nunca mostra além da ilustração
      const l = cx / E(), r = 1.5 - (W - cx) / E(); cam.u = l > r ? (l + r) / 2 : limita(cam.u, l, r); const cima = cy / E(); cam.v = limita(cam.v, cima, Math.max(cima, 1 - (H - cy - cam.opaco) / E()));
    }
    const zMin = () => Math.max((H - cam.opaco) / H, W / H / 1.5);

    // ---- desenho ---------------------------------------------------------------------------------------------------
    function desenha() {
      G.limpa(0, 0, 0, 1); const e = E(), [x0, y0] = tela(0, 0); if (fundoTex) G.cenario(fundoTex, x0, y0, e * 1.5, e, tempo, lugar);
      if (marca && tempo - marca.t < .5 && !calmo) { const k = (tempo - marca.t) / .5, [x, y] = tela(marca.u, marca.v); G.anel(x, y, e * .035 * (1 + k), e * .016 * (1 + k), .55 * (1 - k)); }
      const S = lugar.sombra, sombra = (x, y, w, h, a) => G.figura(T.sombra, x, y, w, h, 0, undefined, [1, 1, 1, a]); poeVista();
      for (const it of itens) if (!it.naMao || it.alt < .3) objeto(it, sombra, S, true); sombraDoPet(S);
      pet.desenha(lugar.luz, lugar.chao, {camadas, pisca: b.pisca || 0, feliz: b.sorri || 0}); G.plano();
      // o que está no gramado confere a profundidade: a pata que está mais perto cobre a tigela, e a tigela cobre o focinho
      const ord = itens.slice().sort((p, q) => p.v - q.v), sf = pet.V.sf, cf = pet.V.cf, prof = it => pet.prof(it.perto != null && it === b.segura ? it.perto : (it.v - b.v) / chao() * cf + (it.tipo === 'bola' ? (it.alt + it.c.raio) / ku() * sf : it.alt / ku() * sf));
      const {PRATO, BORDA} = AP_PET_OBJETOS, boca = it => { const w = it.c.w * fundo(lugar, it.v) / ku(), z = (it.v - b.v) / chao() - .10 * w, y = it.alt / ku(), f = (y + PRATO.alto * w) * sf + (z + (PRATO.boca - PRATO.pe) * w) * cf, t = f - 2 * PRATO.boca * w * cf; return [pet.prof(y * sf + z * cf), pet.prof(f), pet.prof(f + (t - f) * (1 - BORDA) / (PRATO.tras - BORDA))]; };
      const poeItem = it => { const p = it.tipo === 'comida' ? boca(it) : null; G.fundo(p ? p[0] : prof(it)); objeto(it, sombra, S, false, p); G.fundo(null); }; for (const it of ord) if (it.v < b.v && it !== b.segura) poeItem(it); capimNasPatas(); for (const it of ord) if (it.v >= b.v || it === b.segura) poeItem(it);
      for (const p of grãos) { const [x, y] = tela(p.u, p.v, p.alt), k = p.em / p.vida, ent = limita(k * 6, 0, 1), a = p.t[0] === 'm' || p.t === 'folha' ? limita((1 - k) * 4, 0, 1) : limita((1 - k) * 2.2, 0, 1) * ent, r = p.r * e * (p.cresce ? (p.cresce === 1 ? Math.sin(Math.min(1, k * 1.15) * Math.PI) : 1 + k * p.cresce) : .55 + .45 * suave(0, .25, k)), c = p.cor, amb = p.t[0] === 'm' || p.t === 'folha' ? lugar.luz : [1, 1, 1]; G.figura(T[p.t], x, y, r * 2 * (p.t === 'folha' ? .6 : 1), r * 2, p.a, undefined, [c[0] * amb[0], c[1] * amb[1], c[2] * amb[2], a]); }
    }
    function capimEm(x, y, w, h, k) { if (!fundoTex) return; const [x0, y0] = tela(0, 0), e = E(); G.capim(T.capim, fundoTex, x, y, w, h, x0, y0, e * 1.5, e, k === 'NF' || k === 'FH' ? -1 : 1); }
    // sombra no gramado: tronco e cabeça somem quando ele sobe; cada pata escurece o próprio ponto de apoio
    function mancha(x, z, rx, rz, giro, a) { if (a < .01) return; const c = cos(giro), s = sin(giro), p = []; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X = i * rx, Z = j * rz, t = pet.tela([x + X * c + Z * s, 0, z + Z * c - X * s]); p.push(t); } G.quadra(T.sombra, p, [1, 1, 1, a]); }
    function sombraDoPet(S) { // a luz vem da esquerda e de quem olha: quanto mais alta a parte, mais a sombra dela foge para a direita e para trás, e mais macia fica
      const mx = pet.mexe, F = pet.m.fundos, V = pet.V, cai = p => [p[0] + p[1] * (.30 * V.c + .20 * V.s), p[2] + p[1] * (.30 * V.s - .20 * V.c)], A = mx.ponto('peito', F[0].slice(0, 3)), Q = mx.ponto('quadril', F[2].slice(0, 3)), r = Math.max(F[0][3], F[2][3]), alto = Math.min(A[1], Q[1]), some = limita(1.16 - alto / 6.6, .2, 1), a = cai(A), q = cai(Q), dx = a[0] - q[0], dz = a[1] - q[1], L = hypot(dx, dz) / 2 + r * 1.5, x = (a[0] + q[0]) / 2, z = (a[1] + q[1]) / 2, [cc, cr] = pet.cranio(), h = cai(cc);
      mancha((A[0] + Q[0]) / 2, (A[2] + Q[2]) / 2, r * 2.5, L * 1.55, atan2(A[0] - Q[0], A[2] - Q[2]), S * .50 * some); mancha(x, z, r * 1.75, L * 1.2, atan2(dx, dz), S * .92 * some); mancha(h[0], h[1], cr * 1.35, cr * 1.35, 0, S * .70 * limita(1.25 - cc[1] / 6.5, .1, 1));
      for (const p of mx.pernas) if (p.onde) mancha(p.onde[0] + .05 * V.c, p.onde[2] + .10, .50, .62, p.yaw, S * 1.25 * limita(1 - Math.max(0, p.lev) * 1.7, 0, 1));
    }
    function capimNasPatas() { // tufos na frente de cada pata apoiada; a perna que está mais perto passa na frente deles
      const V = pet.V, k = V.k; if (b.y > .02 || cam.alto > .3) return;
      const L = pet.mexe.pernas.filter(p => p.onde && p.lev < .06).map(p => { const f = .66 * abs(V.c) + .40 * abs(V.s), q = pet.tela([p.onde[0] - V.s * f, 0, p.onde[2] + V.c * f]); return [q, p.i]; }).sort((p, q) => q[0][2] - p[0][2]);
      for (const [q, i] of L) { G.fundo(q[2]); capimEm(q[0], q[1] + k * .02, k * 1.15, k * .42, i % 2 ? 'NF' : 'NH'); } G.fundo(null);
    }
    function objeto(it, sombra, S, noChao, pr) { // noChao: só a sombra; pr: profundidades do prato
      const e = E(), c = it.c, f = fundo(lugar, it.v), [x, y] = tela(it.u, it.v), lz = lugar.luz, L = [lz[0], lz[1], lz[2], 1], perto = limita(1 - it.alt * 3.2, .15, 1);
      if (it.tipo === 'bola') { const r = c.raio * f * e; if (noChao) { if (it !== b.segura || c.empurra) sombra(x, y, r * mistura(3.4, 2.7, perto), r * mistura(1.2, .95, perto), S * 1.5 * perto); return; } const [, yy] = tela(it.u, it.v, it.alt); let sy = 1; if (it.quica && tempo - it.quica < .12) sy = .88; c.desenha(G, x, yy - r * sy, r, it.ang, L, sy); if (it !== b.segura && it.alt < .004) capimEm(x, y + r * .10, r * 2.3, r * .55, 'NH'); return; }
      const some = it.some ? limita(1 - (tempo - it.some) / .7, 0, 1) : 1, ent = suave(0, .16, tempo - it.nasceu); L[3] = some; if (noChao) { sombra(x, y - c.h * e * f * .02, c.w * f * e * 1.22 * ent, c.w * f * e * .34 * ent, S * 1.25 * perto * some); return; } const [, yy] = tela(it.u, it.v, it.alt); let sy = 1; if (it.quica && tempo - it.quica < .16) sy = 1 - .08 * Math.sin((tempo - it.quica) / .16 * Math.PI); c.desenha(G, x, yy, c.w * f * e * ent, c.h * f * e * ent * sy, it.resta, L, pr); if (pr) G.fundo(pr[1]); if (it.alt < .004 && some > .9) capimEm(x, y + c.h * f * e * .035, c.w * f * e * 1.1, c.h * f * e * .20, 'NH');
    }

    // ---- laço --------------------------------------------------------------------------------------------------------
    let lento = 0, medidos = 0;
    function passa(dt) { tempo += dt; pensa(dt); anima(dt); fisica(dt); camera(dt); }
    function quadro(agora) {
      if (!rodando) return; quadroId = requestAnimationFrame(quadro); const bruto = (agora - antes) / 1000; antes = agora; if (G.perdido()) return; const dt = Math.min(.05, bruto > 0 ? bruto : .016);
      if (pet.m) { passa(dt); desenha(); op.depois?.(api); }
      // aparelho mais fraco: primeiro tira camadas do pelo, depois baixa a resolução
      if (bruto < .2) { lento = mistura(lento, bruto, .04); if (++medidos > 90 && lento > .027 && (camadas > 3 || dpr > 1.25)) { if (camadas > 3) camadas--; else { dpr = Math.max(1.25, dpr * .8); G.tamanho(W, H, dpr); } medidos = 0; lento = 0; } }
    }
    const api = {
      G, T, cam, b, itens, pet, naArea: (u, v) => naArea(lugar, u, v), mundo, tela, escalaPet, ku, chao, local, pontoBoca, pontoCabeca, preso, coracoes, migalhas, pula, vira, vai, servir, lancar, buscar, acorda, livre, faz, tempo: () => tempo, qualidade: () => ({camadas, dpr}), velocidades: () => V,
      tamanho(w, h, d, t, bs, opaco, dir) { const ja = !cam.pronta || w !== W || h !== H; topo = t || 0; cam.quer = {base: bs || 0, opaco: opaco || 0, dir: dir || 0}; if (ja || calmo) { base = cam.quer.base; cam.opaco = cam.quer.opaco; cam.dir = cam.quer.dir; } if (ja || d) { W = w; H = h; if (d) dpr = d; G.tamanho(w, h, dpr); } cam.base = Math.max(1, (H - cam.quer.opaco) / H, W / H / 1.5); if (!cam.pronta) { cam.z = cam.base; cam.pronta = true; } },
      cenario(id, img) { lugar = LUGAR[id] || LUGAR['home-yard']; if (fundoTex) G.g.deleteTexture(fundoTex); fundoTex = G.textura(img, false); lugar.capim = corDoChao(img); [b.u, b.v] = lugar.frente; b.alvo = null; cam.u = b.u; cam.v = .6; itens.length = 0; b.segura = b.come = b.presa = null; livre(); },
      // corpo: {ficha, dados} de dados/corpos; chave: especie/fase/pelagem
      bicho(corpo, chave) { const [esp, fase] = chave.split('/'); pet.poe(corpo, chave); G.plano(); G.tamanho(W, H, dpr); porte = PORTE[fase]; tam = TAMANHO[esp] * FASE[fase] / .94; const {J, ALTO} = pet.mexe.e, L = sqrt(ALTO * 1.95); V = {anda: J.passo * J.cad * L, corre: J.corre * J.cadC * L}; b.psi = .42; poeVista(); },
      // usa: {head, face, neck, body} com os nomes da loja; cor: a cor do aplicativo, em 0..1
      veste(usa, cor) { pet.veste(usa, cor); G.plano(); G.tamanho(W, H, dpr); },
      festeja(gostou = true) { b.veste = tempo; b.abana = tempo + 2; if (gostou) { b.feliz = tempo + 1.2; coracoes(calmo ? 1 : 3); } }, // no guarda-roupa o bicho fica parado, de três quartos, e o dedo gira
      mostra(liga) { b.mostra = liga ? .42 : null; cam.altoAlvo = 0; b.girando = false; if (liga) { b.senta = b.deita = 0; } }, feliz(s = 1) { b.feliz = tempo + s; b.abana = tempo + s + .5; },
      atende(liga) { b.atende = !!liga; if (!liga || b.segura || b.persegue || b.presa || b.come || itens.some(i => i.tipo === 'comida' && !i.some)) return; b.alvo = null; b.chegou = null; b.baixa = 0; b.fim = null; decide(); },
      regiao: acertou, zoom(v) { cam.perto = v > 1 ? v : null; }, desce, move, solto, passa, desenha, tira, pousa,
      // desenha algo pequeno no mesmo contexto e devolve uma cópia (cartas da loja)
      miniatura(w, h, d, f) { G.tamanho(w, h, d); G.limpa(0, 0, 0, 0); f(G); const c = M.tela(w * d, h * d); c.getContext('2d').drawImage(canvas, 0, 0); G.tamanho(W, H, dpr); if (pet.m) desenha(); return c; },
      liga() { if (rodando) return; rodando = true; antes = performance.now(); quadroId = requestAnimationFrame(quadro); }, desliga() { rodando = false; cancelAnimationFrame(quadroId); },
      fim() { this.desliga(); const p = G.g.getExtension('WEBGL_lose_context'); if (p) p.loseContext(); }
    };
    return api;
  }
  function corDoChao(img) { const c = M.tela(24, 16), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, 24, 16); const d = g.getImageData(4, 11, 10, 3).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return s.map(v => Math.min(1, v / (d.length / 4) / 255 * 1.35)); }
  return {criar, LUGAR, faixa};
})();

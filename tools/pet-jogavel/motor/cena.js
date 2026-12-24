// Cena jogável: gramado, câmera, sombras, comida, bola, partículas e o comportamento do bichinho.
// Não conhece moedas nem loja: recebe imagens prontas e avisa por `aviso(tipo, dados)` o que aconteceu.
// Coordenadas do mundo: u e v em alturas da imagem do cenário (v 0 no topo, 1 embaixo; u vai de 0 a 1,5).
const AP_PET_CENA = (() => {
  'use strict';
  const M = AP_PET_MOTOR, {limita, suave, mistura} = M, TAU = Math.PI * 2;
  const acaso = (a, b) => a + Math.random() * (b - a), sorteia = l => l[Math.floor(Math.random() * l.length)];
  const persegue = (v, alvo, k, dt) => v + (alvo - v) * (1 - Math.exp(-k * dt)); // aproximação suave independente do FPS

  // área onde o bicho pisa em cada cenário: linhas [v, uEsquerda, uDireita]; luz: tinta do ambiente sobre o bicho; chao: rebatida do gramado
  const LUGAR = {
    'home-yard':   {area: [[.60, .16, .72], [.70, .10, .92], [.80, .08, 1.12], [.90, .10, 1.30]], luz: [1.02, 1, .95], chao: [.96, 1, .91], sombra: .62, frente: [.62, .74]},
    'home-bamboo': {area: [[.62, .14, .82], [.72, .10, 1.02], [.82, .10, 1.00], [.90, .12, 1.02]], luz: [.97, 1, .95], chao: [.93, .99, .91], sombra: .56, frente: [.58, .74]},
    'home-forest': {area: [[.58, .12, .72], [.68, .10, .86], [.78, .10, .78], [.88, .20, .74]], luz: [1.02, 1, .93], chao: [.96, 1, .90], sombra: .62, frente: [.50, .72]},
    'home-lake':   {area: [[.60, .12, .56], [.70, .10, .80], [.80, .10, .98], [.90, .12, 1.06]], luz: [1.03, 1, .93], chao: [.96, 1, .90], sombra: .56, frente: [.55, .74]},
    'home-cabin':  {area: [[.66, .14, .84], [.74, .10, 1.10], [.82, .30, 1.20], [.89, .30, 1.10]], luz: [1.03, .97, .92], chao: [.96, .98, .90], sombra: .60, frente: [.70, .77]},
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

  // jeito de cada espécie: passo/velocidade, tamanho no mundo, quanto a cabeça desce para comer
  const JEITO = {
    kitten: {passo: .17, ergue: .055, balanco: .012, salto: .085, ciclo: .92, corre: .50, onda: 1, tamanho: .325, abana: .55},
    wolf: {passo: .19, ergue: .06, balanco: .012, salto: .08, ciclo: .90, corre: .48, onda: 1.35, tamanho: .335, abana: 1},
    capybara: {passo: .135, ergue: .042, balanco: .014, salto: .05, ciclo: 1.02, corre: .56, onda: 0, tamanho: .325, abana: 0}
  };
  const FASE = {baby: .74, teen: .88, adult: 1};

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
    const G = AP_PET_GL.criar(canvas, op.guarda); if (!G) return null;
    const aviso = op.aviso || (() => {}), calmo = !!op.calmo, T = {sombra: G.textura(texSombra(), true), coracao: G.textura(texCoracao(), true), mig0: G.textura(texMigalha(11), true), mig1: G.textura(texMigalha(37), true), mig2: G.textura(texMigalha(91), true), folha: G.textura(texFolha(), true), z: G.textura(texZ(), true), capim: G.textura(texCapim(), true)};
    let W = 1, H = 1, dpr = 1, topo = 0, base = 0, lugar = LUGAR['home-yard'], fundoTex = null, rodando = false, quadroId = 0, antes = 0, tempo = 0, corpo = null, corpoTex = null, roupaTex = null, bebe = 1, porte = 1, jeito = JEITO.kitten, tam = .3;
    const cam = {u: .6, v: .6, z: 1, opaco: 0, dir: 0, quer: {base: 0, opaco: 0, dir: 0}}, grãos = [], itens = [];
    const b = { // o bichinho
      u: .6, v: .74, lado: 1, vel: 0, dir: 1, fase: 0, alt: 0, vAlt: 0, faz: 'parado', ate: 0, alvo: null, chegou: null, giro: 0, giroT: 0, pisca: 0, piscaT: 2, piscaEm: 0, feliz: 0, abana: 0, olhar: [0, 0], olharAlvo: [0, 0], olhaT: 0, cab: 0, cabAlvo: 0, baixa: 0, baixaAlvo: 0, deita: 0, deitaAlvo: 0, orelha: [0, 0], orelhaT: 3, boca: 0, mastiga: 0, ativo: 0, segura: null, balanca: 0, tremeu: 0, foco: null};
    let pose = M.poseNova();
    const escalaPet = () => tam * fundo(lugar, b.v), E = () => H * cam.z; // px por unidade de mundo
    const meioX = () => (W - cam.dir) / 2, meioY = () => topo + (H - base - topo) / 2; // centro da área livre: abaixo da barra, acima (ou ao lado) da gaveta
    const tela = (u, v, alt = 0) => [(u - cam.u) * E() + meioX(), (v - cam.v - alt) * E() + meioY()];
    const mundo = (x, y) => [(x - meioX()) / E() + cam.u, (y - meioY()) / E() + cam.v];

    // ---- ações -----------------------------------------------------------------------------------------------
    function faz(nome, seg = 1e9, fim) { b.faz = nome; b.ate = tempo + seg; b.fim = fim || null; }
    function livre() { b.alvo = null; b.chegou = null; b.baixaAlvo = 0; b.deitaAlvo = 0; b.cabAlvo = 0; b.fim = null; faz('parado', acaso(1.6, 4)); }
    function vai(u, v, corre, chegou) { [u, v] = naArea(lugar, u, v, .02); b.alvo = [u, v, corre ? 1 : 0]; b.chegou = chegou || null; b.baixaAlvo = 0; b.deitaAlvo = 0; b.cabAlvo = 0; faz('vai'); }
    function acorda() { if (b.faz === 'dorme') { b.orelhaT = 0; pula(.4); } b.ativo = tempo; }
    function pula(f = 1) { if (b.alt <= 0) b.vAlt = .62 * f; }
    function vira(l) { if (l !== b.lado && !b.giroT) { b.giroT = 1e-4; b.ladoNovo = l; } }

    // ---- partículas --------------------------------------------------------------------------------------------
    const LIM = 90;
    function solta(t, u, v, alt, o = {}) { if (grãos.length > LIM) return; grãos.push({t, u, v, alt, vu: o.vu || 0, va: o.va || 0, g: o.g || 0, r: o.r ?? .02, a: o.a || 0, va2: o.gira || 0, vida: o.vida || 1, em: 0, cor: o.cor || [1, 1, 1], ond: o.ond || 0, cresce: o.cresce || 0}); }
    function coracoes(n, forca = 1) { // com a câmera perto, o coração fica do mesmo tamanho na tela e se apaga antes de chegar à barra do alto
      const p = pontoCabeca(), e = E(), k = Math.min(1, H * cam.base * 1.12 / e), livre = (tela(p[0], b.v, p[1])[1] - topo) / e;
      for (let i = 0; i < n; i++) { const vida = acaso(1.1, 1.7), alto = acaso(0, .05) * k, r = acaso(.017, .027) * k; solta('coracao', p[0] + acaso(-.05, .05), b.v + .002, p[1] + alto, {vu: acaso(-.03, .03) * k, va: Math.min(acaso(.10, .17) * forca, Math.max(.02, livre - alto - r) / vida), r, vida, ond: acaso(.6, 1.4), a: acaso(-.2, .2)}); }
    }
    function capim(n, forca = 1) { for (let i = 0; i < n; i++) solta('folha', b.u + acaso(-.04, .04) - b.lado * .05, b.v + .002, .004, {vu: -b.lado * acaso(.02, .16) * forca, va: acaso(.10, .26) * forca, g: .9, r: acaso(.008, .014), vida: .7, a: acaso(-1, 1), gira: acaso(-7, 7), cor: lugar.capim || [.45, .62, .22]}); }
    function migalhas(n, cor, p) { p = p || pontoBoca(); for (let i = 0; i < n; i++) solta('mig' + (i % 3), p[0] + acaso(-.01, .01), b.v + .004, p[1] + acaso(-.01, .01), {vu: acaso(-.08, .08), va: acaso(.02, .13), g: .9, r: acaso(.0030, .0062), vida: .75, a: acaso(0, 6), gira: acaso(-8, 8), cor: cor.map(v => v * acaso(.82, 1.12))}); }

    // pontos do bicho no mundo: [u, altura]
    const preso = (x, y, cabeca) => { const a = M.ancora(corpo, pose, x, y, cabeca), e = escalaPet(); return [b.u + a[0] * e * b.lado, a[1] * e, a[2] * b.lado, a[3]]; };
    const pontoBoca = () => preso(corpo.medidas.boca[0], corpo.medidas.boca[1], true), pontoCabeca = () => preso(corpo.medidas.cabeca[0], corpo.medidas.cabeca[1] + corpo.medidas.rc[1], true);

    // ---- objetos no chão (comida, bola) ------------------------------------------------------------------------
    // item: {id, tipo:'comida'|'bola', tex, uv(t), w, h (mundo), u, v, alt, vu, vv, va, ang}
    function poe(it) { itens.push(it); return it; }
    function tira(it) { const i = itens.indexOf(it); if (i >= 0) itens.splice(i, 1); if (b.segura === it) b.segura = null; }

    function servir(comida, u, v) { // põe a comida no gramado (de onde o dedo soltou, ou caindo ao lado) e o bicho vai comer
      const v0 = v; if (u === undefined) { const l = b.lado, d = escalaPet() * .74; u = b.u + l * d; v = Math.min(b.v + .015, lugar.area[lugar.area.length - 1][0]); const f = faixa(lugar.area, v); if (u > f[1] - .02 || u < f[0] + .02) u = b.u - l * d; }
      [u, v] = naArea(lugar, u, v, .03);
      comida = {...comida, w: comida.w * porte, h: comida.h * porte}; const it = poe({tipo: 'comida', c: comida, u, v, alt: v0 === undefined ? .34 : limita(v - v0 + .04, .04, .5), va: 0, vu: 0, vv: 0, ang: 0, resta: 1, cai: true, nasceu: tempo});
      acorda(); b.olhaT = tempo + 1; faz('nota', .28, () => irComer(it)); return it;
    }
    function irComer(it) {
      const e = escalaPet(), m = corpo.medidas, alcance = (m.boca[0] + .10) * tam * fundo(lugar, it.v), l = b.u <= it.u ? 1 : -1; let u = it.u - l * alcance; const f = faixa(lugar.area, it.v); let lado = l;
      if (u < f[0] || u > f[1]) { lado = -l; u = it.u + l * alcance; }
      b.come = it; vai(u, it.v - .006, Math.hypot(u - b.u, it.v - b.v) > .3, () => { vira(lado); faz('come', 1e9); b.baixaAlvo = 1; b.mordida = tempo + .55; b.mastiga = 0; });
    }
    function morde() {
      const it = b.come; if (!it) return livre(); it.resta = Math.max(0, it.resta - 1 / (it.c.mordidas || 4)); b.mastiga = tempo + .62; b.mordida = tempo + .74; migalhas(5, it.c.cor || [.8, .6, .4], [it.u, it.alt + .03]);
      if (it.resta <= .01) { b.come = null; const c = it.c; it.some = tempo; b.baixaAlvo = 0; b.feliz = tempo + 2.4; b.abana = tempo + 3; faz('contente', 1.9, livre); coracoes(c.favorita ? 7 : 4); if (c.favorita) setTimeout(() => rodando && pula(.9), 420); aviso('comeu', {id: c.id, favorita: !!c.favorita}); }
    }
    function lancar(bola, u, v, alt, vu, vv, va) { let it = itens.find(x => x.tipo === 'bola'); if (!it) it = poe({tipo: 'bola', c: bola, ang: 0}); if (b.segura === it) b.segura = null; Object.assign(it, {u, v, alt, vu, vv, va, parada: false, lancada: tempo}); acorda(); b.olhaT = tempo + 3; faz('mira', acaso(.16, .34), () => buscar(it)); return it; }
    function pousa(bola) { const l = b.lado, e = escalaPet(), [u, v] = naArea(lugar, b.u + l * e * .62, Math.min(b.v + .05, l1()), .05); const it = poe({tipo: 'bola', c: bola, u, v, alt: .30, vu: l * .02, vv: 0, va: 0, ang: 0, parada: false, mansa: true}); acorda(); b.alvo = null; b.chegou = null; b.persegue = null; b.baixaAlvo = 0; b.deitaAlvo = 0; b.abana = tempo + 5; faz('espera', 14, livre); return it; }
    function buscar(it) { const f = () => { if (b.segura) return; const e = escalaPet(), l = b.u <= it.u ? 1 : -1, al = corpo.medidas.boca[0] * e; vai(it.u + it.vu * .18 - l * al * .9, it.v - .004, true, () => { vira(b.u <= it.u ? 1 : -1); if (Math.abs(it.u - b.u) > e * .75 || Math.abs(it.v - b.v) > .07) return buscar(it); b.baixaAlvo = 1; faz('pega', .34, () => { b.segura = it; it.pego = tempo; it.parada = true; b.baixaAlvo = it.c.empurra ? .7 : 0; b.abana = tempo + 4; aviso('pegou', {}); faz('nota', .22, () => { const [fu, fv] = lugar.frente, au = limita(cam.u, fu - .12, fu + .12); vai(au + (b.u < au ? -.05 : .05), fv, true, solteBola); }); }); }); b.persegue = it; }; f(); }
    function solteBola() { const it = b.segura; if (!it) return livre(); b.baixaAlvo = it.c.empurra ? .85 : .6; faz('solta', .3, () => { const p = pontoBoca(), g = it.c.empurra; b.segura = null; Object.assign(it, {u: g ? it.u : p[0] + b.lado * .02, v: b.v + .012, alt: g ? 0 : Math.max(.02, p[1]), vu: b.lado * (g ? .16 : .10), vv: .012, va: g ? 0 : .05, parada: false}); b.baixaAlvo = 0; b.feliz = tempo + 1.4; b.abana = tempo + 5; pula(.7); coracoes(2); aviso('trouxe', {}); faz('espera', 9, livre); }); }

    // ---- comportamento -----------------------------------------------------------------------------------------
    function pensa(dt) {
      const l = lugar;
      if (b.faz === 'vai' && b.alvo) {
        if (b.persegue && b.chegou && !b.segura && b.persegue.tipo === 'bola' && b.persegue.vu !== undefined && !b.persegue.parada) { const it = b.persegue, e = escalaPet(), s = b.u <= it.u ? 1 : -1; const q = naArea(l, it.u + it.vu * .16 - s * corpo.medidas.boca[0] * e * .9, it.v - .004, .02); b.alvo[0] = q[0]; b.alvo[1] = q[1]; }
        const [u, v, corre] = b.alvo, du = u - b.u, dv = (v - b.v) / .52, d = Math.hypot(du, dv), e = escalaPet(), V = corre ? 2 : 1; // subir/descer no gramado é mais caro: perspectiva
        const passo = passoDe(V) * e / (corre ? jeito.corre : jeito.ciclo), freia = limita(d / (e * (corre ? .55 : .25)), .28, 1), alvoV = V * (corre ? limita(freia, .55, 1) : freia);
        b.vel = persegue(b.vel, alvoV, 7, dt); const anda = Math.min(d, passoDe(b.vel) * e / mistura(jeito.ciclo, jeito.corre, limita(b.vel - 1, 0, 1)) * dt); void passo;
        if (d > 1e-4) { b.u += du / d * anda; b.v += dv / d * anda * .52; }
        if (Math.abs(du) > e * .12) vira(du > 0 ? 1 : -1);
        if (d < .006) { b.alvo = null; const f = b.chegou; b.chegou = null; b.persegue = f && b.persegue || null; faz('parado', acaso(1.5, 4)); if (f) f(); }
      } else {
        b.vel = persegue(b.vel, 0, 10, dt); if (b.vel < .02) b.vel = 0;
        if (tempo > b.ate) { const f = b.fim; b.fim = null; if (f) f(); else decide(); }
        if (b.faz === 'come' && tempo > b.mordida) morde();
      }
    }
    function passoDe(v) { const a = limita(v, 0, 1), c = limita(v - 1, 0, 1); return jeito.passo * mistura(1, 1.55, c) * a / mistura(.62, .42, c); }
    function decide() {
      if (op.quieto || b.faz === 'segue' || b.faz === 'carinho') { faz('parado', 2); return; }
      const parado = tempo - b.ativo; if (parado > 26 && !b.segura) { b.deitaAlvo = 1; faz('dorme', acaso(14, 24)); return; }
      b.deitaAlvo = 0; const s = Math.random();
      if (s < .46) { const v = acaso(l0(), l1()), f = faixa(lugar.area, v), meio = limita(cam.u, f[0], f[1]), larg = W / E() * .46; vai(limita(acaso(meio - larg, meio + larg), f[0], f[1]), v, false); }
      else if (s < .64) { b.baixaAlvo = .8; faz('fareja', acaso(1.2, 2.2), livre); }
      else if (s < .80) { b.cabAlvo = acaso(-.16, .2); faz('olha', acaso(1.2, 2.4), livre); }
      else if (s < .9) { b.deitaAlvo = .75; faz('descansa', acaso(4, 7), livre); }
      else faz('parado', acaso(2, 4));
    }
    const l0 = () => lugar.area[0][0] + .03, l1 = () => lugar.area[lugar.area.length - 1][0] - .02;

    // ---- toque -------------------------------------------------------------------------------------------------
    const dedo = {em: false, id: null, x: 0, y: 0, x0: 0, y0: 0, t0: 0, dist: 0, alvo: null, vx: 0, vy: 0, ult: 0, arrasta: null, cora: 0};
    const RODA = [[0, 0]]; for (let i = 0; i < 8; i++) RODA.push([Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
    function acertou(x, y) { // o toque caiu no bicho? vale o desenho na pose de agora, com folga para o dedo; devolve a região
      const e = escalaPet() * E(), [px, py] = tela(b.u, b.v, b.alt), X = (x - px) / e * b.lado, Y = (py - y) / e, f = Math.max(9, 21 - e * .04) / e, m = corpo.medidas; if (Y < -.05) return null; // deitado, as pernas dobradas ficam abaixo do chão
      for (const p of corpo.pecas || []) { let x0 = 9, y0 = 9, x1 = -9, y1 = -9; for (let i = 0; i < p.n; i++) { const a = p.sai[i * 4], c = p.sai[i * 4 + 1]; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c); } if (Math.hypot((X - (x0 + x1) / 2) / (x1 - x0), (Y - (y0 + y1) / 2) / (y1 - y0)) < .42) return Y > m.pescoco[1] ? 'cabeca' : 'corpo'; }
      for (const [i, j] of RODA) { const q = M.toca(corpo, X + i * f, Y + j * f); if (!q) continue; if (Math.hypot(q[0] - m.nariz[0], q[1] - m.nariz[1]) < .055) return 'nariz'; return Math.hypot((q[0] - m.cabeca[0]) / (m.rc[0] * 1.15), (q[1] - m.cabeca[1]) / (m.rc[1] * 1.35)) < 1 ? 'cabeca' : 'corpo'; }
      return null;
    }
    function desce(x, y, id) {
      if (dedo.em) return false; Object.assign(dedo, {em: true, id, x, y, x0: x, y0: y, t0: tempo, dist: 0, vx: 0, vy: 0, ult: tempo, arrasta: null}); acorda();
      const bola = itens.find(i => i.tipo === 'bola' && b.segura !== i); if (bola) { const [bx, by] = tela(bola.u, bola.v, bola.alt + bola.c.raio); if (Math.hypot(x - bx, y - by) < Math.max(34, bola.c.raio * E() * 1.6)) { dedo.arrasta = bola; bola.naMao = true; return true; } }
      dedo.regiao = acertou(x, y);
      if (dedo.regiao) { if (b.faz !== 'come') { b.alvo = null; b.chegou = null; b.persegue = null; if (b.segura) solteBola(); else { faz('carinho', 1e9); b.deitaAlvo = 0; b.baixaAlvo = 0; } } }
      return true;
    }
    function move(x, y) {
      if (!dedo.em) return; const dx = x - dedo.x, dy = y - dedo.y, dt = Math.max(.004, tempo - dedo.ult); dedo.vx = mistura(dedo.vx, dx / dt, .5); dedo.vy = mistura(dedo.vy, dy / dt, .5); dedo.ult = tempo; dedo.x = x; dedo.y = y; const d = Math.hypot(dx, dy); dedo.dist += d;
      if (dedo.arrasta) { const it = dedo.arrasta, [u, v] = mundo(x, y); it.u = u; it.v = limita(Math.max(b.v + .012, it.v0 || 0), l0(), l1() + .02); it.alt = Math.max(0, it.v - v - it.c.raio); it.ang += dx / Math.max(6, it.c.raio * E()); it.vu = it.vv = it.va = 0; return; }
      if (dedo.regiao && b.faz === 'carinho') { dedo.cora += d; b.afago = tempo + .5; const m = corpo.medidas, e = escalaPet() * E(), [px, py] = tela(b.u, b.v, 0); b.mao = [(x - px) / e * b.lado, (py - y) / e]; if (dedo.cora > 90) { dedo.cora = 0; b.feliz = tempo + 1.1; b.abana = tempo + 1.6; coracoes(calmo ? 1 : 2); aviso('carinho', {regiao: dedo.regiao}); } }
      else if (!dedo.regiao && b.faz !== 'come' && (dedo.dist > 14)) { const [u, v] = mundo(x, y); b.persegue = null; if (b.segura) return; const q = naArea(lugar, u, v, .02); if (Math.hypot(q[0] - b.u, q[1] - b.v) > .05) { b.alvo = [q[0], q[1], Math.hypot(q[0] - b.u, (q[1] - b.v) * 2) > .3 ? 1 : 0]; b.chegou = null; b.baixaAlvo = 0; b.deitaAlvo = 0; b.faz = 'vai'; b.ate = 1e9; } }
    }
    function solto(x, y) {
      if (!dedo.em) return; dedo.em = false; const it = dedo.arrasta, rapido = tempo - dedo.t0 < .32 && dedo.dist < 14;
      if (it) { it.naMao = false; const parado = tempo - dedo.ult > .08; let vx = parado ? 0 : limita(dedo.vx, -1500, 1500) / E(), vy = parado ? 0 : limita(dedo.vy, -1700, 1700) / E(); if (Math.hypot(vx, vy) < .12) { vx = b.lado * acaso(.35, .6); vy = -.45; } lancar(it.c, it.u, it.v, it.alt, vx * .62, vy < 0 ? limita(vy * .10, -.16, 0) : limita(vy * .12, 0, .12), limita(-vy * .85, .12, 1.15)); return; }
      if (dedo.regiao) {
        if (b.faz === 'carinho') { if (rapido) { if (dedo.regiao === 'nariz') { b.tremeu = tempo + .45; b.piscaEm = tempo; b.feliz = tempo + .8; coracoes(1); faz('contente', .8, livre); } else if (tempo - (dedo.ultToque || -9) < .4) { pula(1); capim(5); b.feliz = tempo + 1; faz('contente', .9, livre); } else { b.feliz = tempo + .9; b.abana = tempo + 1.5; coracoes(1); faz('contente', .9, livre); } dedo.ultToque = tempo; aviso('toque', {regiao: dedo.regiao}); } else { faz('contente', .8, livre); } }
        dedo.regiao = null; return;
      }
      if (rapido && b.faz !== 'come') { const [u, v] = mundo(x, y); if (b.segura) { const it2 = b.segura; vai(u, v, false, solteBola); void it2; } else { b.persegue = null; const q = naArea(lugar, u, v, .02); vai(q[0], q[1], Math.hypot(q[0] - b.u, (q[1] - b.v) * 2) > .34); marca = {u: q[0], v: q[1], t: tempo}; } }
    }
    let marca = null;

    // ---- física da bola e da comida que cai ----------------------------------------------------------------------
    function fisica(dt) {
      if (b.alt > 0 || b.vAlt > 0) { b.vAlt -= 2.9 * dt; b.alt += b.vAlt * dt; if (b.alt <= 0) { b.alt = 0; b.vAlt = 0; b.amassa = tempo; capim(3, .6); } }
      for (const it of itens) {
        if (it.naMao) continue;
        if (it === b.segura) { const r = it.c.raio * fundo(lugar, b.v); if (it.c.empurra) { const e = escalaPet(), u0 = it.u; it.u = persegue(it.u, b.u + b.lado * (corpo.medidas.boca[0] * e + r * .55), 13, dt); it.v = b.v + .010; it.alt = Math.max(0, it.alt - dt); it.ang += (it.u - u0) / r; continue; } const p = pontoBoca(), k = suave(0, .14, tempo - it.pego); it.u = mistura(it.u, p[0] + b.lado * r * .18, k); it.v = b.v + .001; it.alt = mistura(it.alt, p[1] - r * 1.62, k); continue; }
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
      const p = pose = M.poseNova(), m = corpo.medidas; p.ce = bebe; const correndo = limita(b.vel - 1, 0, 1), andando = limita(b.vel, 0, 1);
      if (b.vel > 0) { b.fase += dt / mistura(jeito.ciclo, jeito.corre, correndo) * (b.vel < 1 ? .55 + .45 * b.vel : 1); if (correndo > .7 && Math.random() < dt * 5) capim(1, .7); }
      const quieto = 1 - andando, resp = tempo * (b.faz === 'dorme' ? 1.5 : 2.3);
      p.respira = Math.sin(resp) * quieto; p.sy *= 1 + quieto * .006 * Math.sin(resp); p.y += quieto * .002 * Math.sin(resp);
      AP_PET_MARCHA.andar(p, jeito, b.vel, AP_PET_MARCHA.frac(b.fase));
      // deitar e baixar a cabeça
      b.deita = persegue(b.deita, b.deitaAlvo, 4.5, dt); b.baixa = persegue(b.baixa, b.baixaAlvo, b.baixaAlvo > b.baixa ? 7 : 5.5, dt);
      const d = b.deita, q = b.baixa; if (d > .003) { p.y -= .12 * d * (m.quadril[1] / .3); p.cab += -.10 * d; p.cy += -.03 * d; p.patas.NF[0] += .035 * d; p.patas.FF[0] += .03 * d; p.patas.NH[0] -= .01 * d; }
      if (q > .003) { p.ang -= .16 * q; p.y -= .062 * q; p.cab -= jeitoComer().giro * q; p.cx += jeitoComer().x * q; p.cy += jeitoComer().y * q; p.patas.NF[0] += .012 * q; p.patas.FF[0] += .03 * q; }
      // leva a boca até a tigela (ou a bola): resolve o quanto falta depois de baixar o corpo e a cabeça
      const mira = q > .02 && (b.faz === 'come' || b.faz === 'pega') && (b.come || b.persegue || itens.find(i => i.tipo === 'bola'));
      if (mira && b.segura !== mira) { const e = escalaPet(), f = fundo(lugar, mira.v), alto = mira.tipo === 'comida' ? mira.c.h * f * mistura(.52, .70, mira.resta) : mira.alt + mira.c.raio * f * 1.1, B = M.ancora(corpo, p, m.boca[0], m.boca[1], true), X = (mira.u - b.u) / e * b.lado - (mira.tipo === 'comida' ? .05 : 0), Y = (alto - (mira.v - b.v)) / e; b.ik = [persegue(b.ik?.[0] || 0, limita(X - B[0], -.08, .10), 12, dt), persegue(b.ik?.[1] || 0, limita(Y - B[1], porte > 1 ? -.125 : -.15, .06), 12, dt)]; }
      else if (b.ik) { b.ik = [persegue(b.ik[0], 0, 9, dt), persegue(b.ik[1], 0, 9, dt)]; if (Math.hypot(...b.ik) < .002) b.ik = null; }
      if (b.ik) { p.cx += b.ik[0]; p.cy += b.ik[1]; }
      if (b.faz === 'come' && b.mastiga > tempo) { const k = Math.sin((b.mastiga - tempo) * 24); p.cab += .035 * k; p.cy += .007 * k; p.boca = .5 + .5 * k; }
      if (b.faz === 'fareja') { const k = Math.sin(tempo * 13); p.cy += .004 * k; p.cx += .006 * Math.sin(tempo * 3.1); }
      // cabeça e olhar
      let ox = 0, oy = 0; const alvo = olhaPara(); if (alvo) { const h = preso(m.cabeca[0], m.cabeca[1], true), dx = (alvo[0] - h[0]) * b.lado, dy = alvo[1] - h[1] - (alvo[2] || 0) + 0, n = Math.hypot(dx, dy) || 1; ox = dx / n; oy = dy / n; b.olharAlvo = [ox * .022, oy * .016]; b.cabOlha = limita(oy * .16 * (dx > 0 ? 1 : .5), -.2, .16); } else b.cabOlha = 0;
      for (let i = 0; i < 2; i++) b.olhar[i] = persegue(b.olhar[i], b.olharAlvo[i], 7, dt); b.cab = persegue(b.cab, b.cabAlvo + (b.cabOlha || 0) * (1 - q), 5, dt); p.olhar[0] += b.olhar[0]; p.olhar[1] += b.olhar[1]; p.cab += b.cab;
      // carinho: encosta a cabeça na mão
      const af = b.afago > tempo ? 1 : 0; b.aconchego = persegue(b.aconchego || 0, af, 6, dt); if (b.aconchego > .01 && b.mao) { const h = m.cabeca, dx = limita((b.mao[0] - h[0]) * .5, -.05, .05), dy = limita((b.mao[1] - h[1]) * .3, -.03, .03); p.cx += dx * b.aconchego; p.cy += dy * b.aconchego; p.cab += limita(-(b.mao[0] - h[0]) * .9, -.2, .2) * b.aconchego + Math.sin(tempo * 7) * .018 * b.aconchego; p.y += Math.sin(tempo * 7) * .0025 * b.aconchego; }
      // rabo e orelhas
      const ab = b.abana > tempo ? 1 : 0; b.abanando = persegue(b.abanando || 0, ab, 4, dt); p.onda += .05 + b.abanando * .20 * jeito.abana * jeito.onda; b.rabo = (b.rabo || 0) + dt * mistura(2, jeito.abana > .8 ? 15 : 7, b.abanando) + b.vel * dt * 5; p.fase = b.rabo; if (b.faz === 'dorme') p.onda *= .3; p.cauda += q * .1 * jeito.onda;
      if (tempo > b.orelhaT) { b.orelhaT = tempo + acaso(2.5, 7); b.mexe = [sorteia([0, 1, 2]), tempo]; }
      if (b.mexe && tempo - b.mexe[1] < .36) { const k = Math.sin((tempo - b.mexe[1]) / .36 * Math.PI * 3) * (1 - (tempo - b.mexe[1]) / .36) * .22; if (b.mexe[0] !== 1) p.orelhas[0] += k; if (b.mexe[0] !== 0) p.orelhas[1] += k; }
      p.orelhas[0] += b.aconchego * .10; p.orelhas[1] += b.aconchego * .10;
      if (b.tremeu > tempo) { const t = (b.tremeu - tempo) / .45, k = Math.sin(t * 34) * t; p.cab += k * .10; p.orelhas[0] += k * .35; p.orelhas[1] -= k * .35; }
      // olhos
      if (tempo > b.piscaT) { b.piscaEm = tempo; b.piscaT = tempo + (Math.random() < .18 ? .28 : acaso(2.2, 5.6)); }
      const t = tempo - b.piscaEm, pis = t < .07 ? t / .07 : t < .11 ? 1 : t < .24 ? 1 - (t - .11) / .13 : 0, fel = b.feliz > tempo || b.afago > tempo ? 1 : 0; b.felizV = persegue(b.felizV || 0, fel, 14, dt); b.sono = persegue(b.sono || 0, b.faz === 'dorme' && b.deita > .55 ? 1 : 0, 9, dt);
      p.pisca = limita(Math.max(pis, b.felizV, b.sono), 0, 1); p.feliz = b.felizV > .1 ? 1 : 0; if (b.faz === 'dorme' && b.deita > .9 && Math.random() < dt * .7) { const h = pontoCabeca(); solta('z', h[0] + b.lado * .02, b.v + .002, h[1] + .01, {va: .06, vu: .016 * b.lado, r: .013, vida: 2.2, ond: .8, cresce: .6, a: -.1}); }
      // pulo, pouso e virada
      p.y += b.alt / escalaPet(); if (b.alt > .004) { const k = limita(b.alt / .06, 0, 1); for (const n of ['NF', 'FF']) { p.patas[n][1] += b.alt / escalaPet() + .02 * k; p.patas[n][0] += .02 * k; } for (const n of ['NH', 'FH']) { p.patas[n][1] += b.alt / escalaPet(); p.patas[n][0] -= .02 * k; } p.sy *= 1 + .05 * k; p.sx *= 1 - .03 * k; }
      if (b.amassa && tempo - b.amassa < .3) { const k = Math.sin((tempo - b.amassa) / .3 * Math.PI) * .07; p.sy *= 1 - k; p.sx *= 1 + k * .7; p.y -= k * .2; }
      if (b.giroT) { b.giroT += dt; const D = .17, k = b.giroT / D; if (k >= .5 && b.lado !== b.ladoNovo) b.lado = b.ladoNovo; if (k >= 1) b.giroT = 0; else { const s = Math.sin(k * Math.PI); p.sx *= 1 - .26 * s; p.sy *= 1 + .05 * s; p.y += .035 * s; for (const n of M.PATAS) p.patas[n][1] += .03 * s; } }
      if (b.veste && tempo - b.veste < .5) { const k = Math.sin((tempo - b.veste) / .5 * Math.PI * 2) * (1 - (tempo - b.veste) / .5); p.sy *= 1 + .05 * k; p.sx *= 1 - .04 * k; }
    }
    function jeitoComer() { return op.comer?.[corpo.chave] || {giro: .42, x: .035, y: -.10}; }
    function olhaPara() { // [u, altura]
      if (b.faz === 'dorme' || b.faz === 'carinho') return null;
      const bola = itens.find(i => i.tipo === 'bola' && i !== b.segura && (i.naMao || !i.parada || b.faz === 'espera')); if (bola) return [bola.u, bola.alt - (bola.v - b.v) * .6];
      const c = itens.find(i => i.tipo === 'comida' && !i.some); if (c) return [c.u, c.alt]; if (op.petisco?.()) { const q = op.petisco(), w = mundo(q[0], q[1]); return [w[0], b.v - w[1]]; }
      if (dedo.em && !dedo.regiao) { const w = mundo(dedo.x, dedo.y); return [w[0], b.v - w[1]]; }
      if (tempo > b.olhaT) { b.olhaT = tempo + acaso(1.2, 3.8); b.olharAlvo = Math.random() < .45 ? [0, 0] : [acaso(-.018, .024), acaso(-.008, .012)]; } return null;
    }

    // ---- câmera ----------------------------------------------------------------------------------------------------
    function camera(dt) {
      const q = cam.quer; base = persegue(base, q.base, 13, dt); cam.dir = persegue(cam.dir, q.dir, 13, dt); cam.opaco = persegue(cam.opaco, q.opaco, 13, dt);
      const e = escalaPet(), vao = H - q.base - topo, cabe = Math.min(vao * .90 / 1.08, (W - q.dir) * .93) / (e * H); // de perto, o bicho com chapéu tem de caber no vão
      let z = cam.base * (cam.perto || 1) * (b.afago > tempo ? 1.12 : 1); if (cam.perto) z = Math.min(z, cabe); cam.z = persegue(cam.z, Math.max(zMin(), z), 3.2, dt);
      const cx = meioX(), cy = meioY(); let u = b.u + (b.vel > .3 ? b.lado * .06 : 0), v = cam.perto ? b.v - e * mistura(.42, .51, suave(.7, 1, cam.z / cabe)) : mistura(b.v - e * .42, .60, .55); // no passeio a câmera quase não sobe e desce
      const bola = itens.find(i => i.tipo === 'bola' && !i.parada && i !== b.segura && !i.naMao); if (bola && !cam.perto) u = mistura(u, bola.u, .35);
      cam.u = persegue(cam.u, u, 3.4, dt); cam.v = persegue(cam.v, v, 3.6, dt); // e nunca mostra além da ilustração
      const l = cx / E(), r = 1.5 - (W - cx) / E(); cam.u = l > r ? (l + r) / 2 : limita(cam.u, l, r); const cima = cy / E(); cam.v = limita(cam.v, cima, Math.max(cima, 1 - (H - cy - cam.opaco) / E()));
    }
    const zMin = () => Math.max((H - cam.opaco) / H, W / H / 1.5);

    // ---- desenho ---------------------------------------------------------------------------------------------------
    function desenha() {
      G.limpa(0, 0, 0, 1); const e = E(), [x0, y0] = tela(0, 0); if (fundoTex) G.cenario(fundoTex, x0, y0, e * 1.5, e, tempo, lugar);
      if (marca && tempo - marca.t < .5 && !calmo) { const k = (tempo - marca.t) / .5, [x, y] = tela(marca.u, marca.v); G.anel(x, y, e * .035 * (1 + k), e * .016 * (1 + k), .55 * (1 - k)); }
      const lz = lugar.luz, chao = lugar.chao, S = lugar.sombra, sp = escalaPet() * e, fila = [];
      const sombra = (x, y, w, h, a) => G.figura(T.sombra, x, y, w, h, 0, undefined, [1, 1, 1, a]);
      fila.push([b.v, () => {
        const [x, y] = tela(b.u, b.v), alto = limita(1 - b.alt * 4, .3, 1), m = corpo.medidas; sombra(x + sp * .01 * b.lado, y - sp * .012, sp * m.largura * 1.06, sp * .20, S * .95 * alto * (1 + .2 * b.deita));
        for (const k of M.PATAS) { const d = pose.patas[k], ch = limita(1 - Math.max(0, d[1]) * 11, 0, 1); if (ch > 0) sombra(x + (m.patas[k][0] + d[0]) * pose.sx * sp * b.lado, y - sp * m.sola[k] - sp * .004, sp * .20, sp * .058, S * 1.25 * ch); }
        // as pernas de lá e o capim delas vêm antes do corpo: a pata da frente nunca fica atrás do capim da outra
        const T0 = {x, y, escala: sp, vira: b.lado}, L0 = [lz[0], lz[1], lz[2], 1], ch0 = {y, h: sp, cor: chao}, pes = l => { if (b.alt < .01) for (const k of l) { const d = pose.patas[k]; if (d[1] < .012) capimEm(x + (m.patas[k][0] + d[0]) * pose.sx * sp * b.lado, y - sp * m.sola[k] + sp * .020, sp * .20, sp * .072, k); } };
        G.pet(corpo, roupaTex || corpoTex, T0, pose, L0, k => k[0] === 'F', ch0); pes(['FH', 'FF']); G.pet(corpo, roupaTex || corpoTex, T0, pose, L0, k => k[0] !== 'F', ch0); pes(['NH', 'NF']);
        if (b.deita > .3) for (let i = -1; i <= 1; i++) capimEm(x + sp * i * .2, y + sp * .012, sp * .34, sp * .085, 'NH');
      }]);
      for (const it of itens) fila.push([it.v, () => objeto(it, sombra, S)]);
      fila.sort((p, q) => p[0] - q[0]); for (const f of fila) f[1]();
      for (const p of grãos) { const [x, y] = tela(p.u, p.v, p.alt), k = p.em / p.vida, ent = limita(k * 6, 0, 1), a = p.t[0] === 'm' || p.t === 'folha' ? limita((1 - k) * 4, 0, 1) : limita((1 - k) * 2.2, 0, 1) * ent, r = p.r * e * (p.cresce ? (p.cresce === 1 ? Math.sin(Math.min(1, k * 1.15) * Math.PI) : 1 + k * p.cresce) : .55 + .45 * suave(0, .25, k)), c = p.cor, amb = p.t[0] === 'm' || p.t === 'folha' ? lz : [1, 1, 1]; G.figura(T[p.t], x, y, r * 2 * (p.t === 'folha' ? .6 : 1), r * 2, p.a, undefined, [c[0] * amb[0], c[1] * amb[1], c[2] * amb[2], a]); }
    }
    function capimEm(x, y, w, h, k) { if (!fundoTex) return; const [x0, y0] = tela(0, 0), e = E(); G.capim(T.capim, fundoTex, x, y, w, h, x0, y0, e * 1.5, e, k === 'NF' || k === 'FH' ? -1 : 1); }
    function objeto(it, sombra, S) {
      const e = E(), c = it.c, f = fundo(lugar, it.v), [x, y] = tela(it.u, it.v), lz = lugar.luz, L = [lz[0], lz[1], lz[2], 1], perto = limita(1 - it.alt * 3.2, .15, 1);
      if (it.tipo === 'bola') { const r = c.raio * f * e; if (it !== b.segura) sombra(x, y, r * mistura(3.4, 2.7, perto), r * mistura(1.2, .95, perto), S * 1.5 * perto); const [, yy] = tela(it.u, it.v, it.alt); let sy = 1; if (it.quica && tempo - it.quica < .12) sy = .88; if (it === b.segura && !c.empurra) G.figura(T.sombra, x, yy - r * .72, r * 2.9, r * 2.7, 0, undefined, [1, 1, 1, .42]); else if (it === b.segura) sombra(x, y, r * 2.7, r * .95, S * 1.5); c.desenha(G, x, yy - r * sy, r, it.ang, L, sy); if (it !== b.segura && it.alt < .004) capimEm(x, y + r * .10, r * 2.3, r * .55, 'NH'); return; }
      const some = it.some ? limita(1 - (tempo - it.some) / .7, 0, 1) : 1, ent = suave(0, .16, tempo - it.nasceu); L[3] = some; sombra(x, y - c.h * e * f * .02, c.w * f * e * 1.22 * ent, c.w * f * e * .34 * ent, S * 1.25 * perto * some); const [, yy] = tela(it.u, it.v, it.alt); let sy = 1; if (it.quica && tempo - it.quica < .16) sy = 1 - .08 * Math.sin((tempo - it.quica) / .16 * Math.PI); c.desenha(G, x, yy, c.w * f * e * ent, c.h * f * e * ent * sy, it.resta, L); if (it.alt < .004 && some > .9) capimEm(x, y + c.h * f * e * .035, c.w * f * e * 1.1, c.h * f * e * .20, 'NH');
    }

    // ---- laço --------------------------------------------------------------------------------------------------------
    let lento = 0, medidos = 0;
    function passa(dt) { tempo += dt; pensa(dt); fisica(dt); anima(dt); M.posar(corpo, pose); camera(dt); }
    function quadro(agora) {
      if (!rodando) return; quadroId = requestAnimationFrame(quadro); const bruto = (agora - antes) / 1000; antes = agora; if (G.perdido()) return; const dt = Math.min(.05, bruto > 0 ? bruto : .016);
      if (corpo) { passa(dt); desenha(); op.depois?.(api); }
      if (bruto < .2) { lento = mistura(lento, bruto, .04); if (++medidos > 90 && lento > .027 && dpr > 1.25) { dpr = Math.max(1.25, dpr * .8); medidos = 0; lento = 0; G.tamanho(W, H, dpr); } }
    }
    const api = {
      G, T, cam, b, itens, naArea: (u, v) => naArea(lugar, u, v), mundo, tela, escalaPet, pontoBoca, pontoCabeca, preso, coracoes, migalhas, pula, vira, vai, servir, lancar, acorda, livre, faz, tempo: () => tempo, medidas: () => corpo?.medidas, corpo: () => corpo, pose: () => pose,
      tamanho(w, h, d, t, bs, opaco, dir) { const ja = !cam.pronta || w !== W || h !== H; topo = t || 0; cam.quer = {base: bs || 0, opaco: opaco || 0, dir: dir || 0}; if (ja || calmo) { base = cam.quer.base; cam.opaco = cam.quer.opaco; cam.dir = cam.quer.dir; } if (ja || d) { W = w; H = h; if (d) dpr = d; G.tamanho(w, h, dpr); } cam.base = Math.max(1, (H - cam.quer.opaco) / H, W / H / 1.5); if (!cam.pronta) { cam.z = cam.base; cam.pronta = true; } },
      cenario(id, img) { lugar = LUGAR[id] || LUGAR['home-yard']; if (fundoTex) G.g.deleteTexture(fundoTex); fundoTex = G.textura(img, false); lugar.capim = corDoChao(img); [b.u, b.v] = lugar.frente; b.alvo = null; cam.u = b.u; cam.v = .6; itens.length = 0; b.segura = null; livre(); },
      bicho(img, rig, chave, tamanho, cabeca) { corpo = M.montar(img, rig); corpo.chave = chave; bebe = cabeca || 1; if (roupaTex) { G.g.deleteTexture(roupaTex); roupaTex = null; } const [esp, fase] = chave.split('/'); jeito = JEITO[esp]; porte = {baby: .80, teen: .94, adult: 1.10}[bebe > 1 ? 'baby' : fase]; tam = jeito.tamanho * (tamanho || FASE[fase]) / .94; if (corpoTex) G.g.deleteTexture(corpoTex); corpoTex = G.textura(corpo.atlas, true); pose = M.poseNova(); pose.ce = bebe; M.posar(corpo, pose); },
      // pecas: malhas de AP_PET_ROUPA.encaixa; atlas: tela costurada por AP_PET_COSTURA (ou null para o pelo à mostra)
      veste(pecas, atlas) { for (const p of corpo.pecas || []) if (p.tex) G.g.deleteTexture(p.tex); corpo.pecas = pecas; for (const p of pecas) p.tex = G.textura(p.img, false); if (atlas !== undefined) { if (roupaTex) { G.g.deleteTexture(roupaTex); roupaTex = null; } if (atlas) roupaTex = G.textura(atlas, true); } M.posar(corpo, pose); },
      festeja(gostou = true) { b.veste = tempo; b.abana = tempo + 2; if (gostou) { b.feliz = tempo + 1.2; coracoes(calmo ? 1 : 3); } }, feliz(s = 1) { b.feliz = tempo + s; b.abana = tempo + s + .5; },
      regiao: acertou, zoom(v) { cam.perto = v > 1 ? v : null; }, desce, move, solto, passa, desenha, tira, pousa,
      // desenha algo pequeno no mesmo contexto e devolve uma cópia (cartas da loja)
      miniatura(w, h, d, f) { G.tamanho(w, h, d); G.limpa(0, 0, 0, 0); f(G); const c = M.tela(w * d, h * d); c.getContext('2d').drawImage(canvas, 0, 0); G.tamanho(W, H, dpr); if (corpo) desenha(); return c; },
      liga() { if (rodando) return; rodando = true; antes = performance.now(); quadroId = requestAnimationFrame(quadro); }, desliga() { rodando = false; cancelAnimationFrame(quadroId); },
      fim() { this.desliga(); const p = G.g.getExtension('WEBGL_lose_context'); if (p) p.loseContext(); }
    };
    return api;
  }
  function corDoChao(img) { const c = M.tela(24, 16), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, 24, 16); const d = g.getImageData(4, 11, 10, 3).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return s.map(v => Math.min(1, v / (d.length / 4) / 255 * 1.35)); }
  return {criar, LUGAR, JEITO, faixa};
})();

// Palco: junta corpo, movimento, vontade, lugar e bola num canvas. Câmera, toque, qualidade que se ajusta sozinha e memória contada.
// Dois tipos de lugar: o estúdio, com câmera livre em volta do pet, e os ambientes do aplicativo, onde a ilustração fica como é e a câmera passeia por ela.
const AP_PET_PALCO = (() => {
  'use strict';
  const {sin, cos, min, max, abs, hypot, PI, round} = Math, GR = 180 / PI, lim = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, per = (v, a, k, dt) => v + (a - v) * (1 - Math.exp(-k * dt)), volta = a => a - 360 * round(a / 360), degrau = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TIPO = {'<f4': Float32Array, '|u1': Uint8Array, '<u2': Uint16Array, '<i2': Int16Array, '|i1': Int8Array};
  // do melhor para o mais leve: pontos por pixel, mapa de sombra, atlas do pelo
  const NIVEL = [{dpr: 2, sombra: 1024, tex: 2048}, {dpr: 1.6, sombra: 1024, tex: 2048}, {dpr: 1.3, sombra: 512, tex: 2048}, {dpr: 1, sombra: 512, tex: 1024}, {dpr: .8, sombra: 0, tex: 1024}];
  const VS_PISO = `attribute vec2 p;uniform mat4 VP;uniform vec4 c;varying vec2 q;void main(){q=c.xy+p*c.z;gl_Position=VP*vec4(q.x,0.,q.y,1.);}`;
  const FS_PISO = `precision highp float;varying vec2 q;uniform vec4 c,b;uniform float raio,px;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
void main(){float d=length(q),g=n(q*1.3)*.5+n(q*3.7+9.)*.3+n(q*11.+3.)*.2,dentro=1.-smoothstep(raio-px,raio+px,d);vec3 k=vec3(.462,.522,.672)*(1.+(g-.5)*.10+(n(q*38.)-.5)*.035);k=mix(k*.955,k*1.035,dentro);
float an=abs(d-raio);k=mix(k,vec3(.70,.76,.88),(1.-smoothstep(px*.6,px*2.2,an))*.45);k*=1.-.16*(1.-smoothstep(0.,.35,raio-d))*dentro;
if(b.w>0.){float e=length(q-b.xy)/(b.w*(1.05+b.z*.6));k*=1.-.52*exp(-e*e*1.5)/(1.+b.z*1.4);}
float a=1.-smoothstep(c.z*.20,c.z*.84,length(q-c.xy));gl_FragColor=vec4(k*a,a);}`;
  // sombra da bola na grama: a de uma esfera é uma elipse que foge do sol (e: meio e eixos; d: rumo do sol), com a borda desfeita nas folhas; embaixo dela, o escuro do contato
  const VS_MANCHA = `attribute vec2 p;uniform mat4 VP;uniform vec4 c;varying vec2 q;void main(){q=c.xy+p*c.z;gl_Position=VP*vec4(q.x,0.,q.y,1.);}`;
  const FS_MANCHA = `precision highp float;varying vec2 q;uniform vec4 k,e,t;uniform vec2 d;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
void main(){float g=(n(q*vec2(15.,5.))-.5)*.5+(n(q*vec2(31.,11.)+7.)-.5)*.35;vec2 w=q-e.xy,o=vec2(dot(w,d)/e.z,dot(w,vec2(-d.y,d.x))/e.w);float s=1.-smoothstep(1.-t.x,1.+t.x,length(o)+g*.45),m=length((q-t.zw)*vec2(1.,1.25)),c=t.y*exp(-m*m/(e.w*e.w)*1.5),a=(1.-(1.-s*k.a)*(1.-c))*(1.-.30*(g+.2));gl_FragColor=vec4(k.rgb*a,a);}`;

  async function abre(id, dados) { // só o pet escolhido sai do pacote
    const d = dados[id], s = atob(d.b.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    const cru = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), nj = new DataView(cru).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(cru, 4, nj))), base = 4 + nj + (4 - nj % 4) % 4, m = {...H, campos: {}};
    for (const [k, w] of Object.entries(H.campos)) m.campos[k] = new TIPO[w.t](cru, base + w.o, w.q); m.peso = u.length; m.cru = cru.byteLength; return m;
  }

  // op: {dados: {id: {b, especie, fase, pelagem, rotulo}}, casas: {id: endereço da ilustração}, lugar: id do primeiro lugar, avisa(nome, dados), raio, sorte, nivel}
  function criar(tela, op) {
    const Lz = AP_PET_LUZ, K = AP_PET_CARAS, LG = AP_PET_LUGAR, R = op.raio || 5.2, avisa = op.avisa || (() => {}), sorte = op.sorte || Math.random; let g = null, C = null, quad = null, mascara = null, pet = null, fundo = null, onde = op.lugar || 'estudio', trocando = 0, mudando = 0, morto = false, roda = 0, ultimo = 0, W = 1, H = 1, dpr = 1, nivel = op.nivel ?? ((navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 0), fixo = op.nivel !== undefined, webgl2 = false;
    // estúdio: giro, altura, zoom em volta de `alvo` · ambiente: ponto da ilustração no meio da tela (u, v) e ampliação z; perto: a pinça; solta: até quando fica onde o dedo deixou
    const cam = {giro: -32, altura: 9, zoom: 1, alvo: [0, 1.9, 0], vg: 0, va: 0, trava: null, g2: -32, a2: 9, z2: 1, folga: 1, u: .75, v: .6, z: 1, perto: 1, solta: 0}, med = {fps: 0, pior: 0, ms: [], cpu: 0, trocas: 0}, bola = AP_PET_BOLA.criar(AP_PET_MEXE.BOLA), est = {movimento: true, seguir: false, perdas: 0, suspenso: 0};
    const solEstudio = (() => { const c = Lz.camera({giro: -32, altura: 9, alvo: [0, 0, 0], alto: 6, dist: 22}), v = [-.74, .66, .10], l = hypot(...v); return Lz.vira(c.R, v.map(x => x / l)); })(), sol = () => { const l = casa() && casa().luz; if (!l) return solEstudio; const n = hypot(...l.sol); return l.sol.map(v => v / n); };
    const lugar = () => pet.alma.lugar, casa = () => pet && pet.alma.lugar.casa ? pet.alma.lugar : null;

    function liga() {
      const a = {alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!op.guarda}; g = tela.getContext('webgl2', a); webgl2 = !!g; if (!g) g = tela.getContext('webgl', a); if (!g) throw Error('sem WebGL');
      C = AP_PET_CORPO.criar(g, AP_PET_PINTORES); quad = C.quad; mascara = null; if (fundo) fundo.tex = null;
    }
    const textura = (img, alfa) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!alfa); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const e of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, e, g.LINEAR); for (const e of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, e, g.CLAMP_TO_EDGE); return t; };
    const poePele = () => { const T = min(NIVEL[nivel].tex, g.getParameter(g.MAX_TEXTURE_SIZE)); if (pet.tex) g.deleteTexture(pet.tex); pet.tex = C.pinta(pet.M, pet.m.especie, pet.cara, T); pet.T = T; if (pet.M.oclui) { g.deleteTexture(pet.M.oclui); pet.M.oclui = null; } };
    function larga() { if (!pet) return; if (g && !g.isContextLost()) { C.solta(pet.M); g.deleteTexture(pet.tex); } pet = null; }
    // a vontade própria nasce com o lugar: a área em que ele pode andar depende do tamanho do pet
    function instala() {
      const {d, bi} = pet, L = onde === 'estudio' || !fundo ? LG.estudio(R, AP_PET_ALMA.TEMPER[d.especie].corpo) : LG.casa(onde, d.especie, d.fase), alma = AP_PET_ALMA.criar(bi, {especie: d.especie, lugar: L, sorte: op.sorte, visor}); pet.alma = alma; bi.zera(); Object.assign(bola, {tem: false, mao: false, boca: false}); g0 = null;
      if (L.casa) { const e = L.entrega(); Object.assign(alma.S, {x: e.x, z: e.z, psi: .42}); cam.perto = 1; cam.solta = 0; } alma.livre(est.movimento); alma.passa(.001); Object.assign(cam, {alvo: [0, altura(), 0]}); if (L.casa) segue(9);
    }
    async function escolhe(id) {
      const vez = ++trocando, t0 = performance.now(), d = op.dados[id], m0 = await abre(id, op.dados), m = d.glb ? await AP_PET_GLB.ler(d.glb, m0) : m0; if (vez !== trocando || morto) return false; const t1 = performance.now();
      larga(); const M = C.carrega(m), cara = K.de(d.especie, d.fase, d.pelagem), bi = AP_PET_MEXE.criar(m); pet = {id, m, M, cara, bi, alma: null, tex: null, gz: [0, 0, 0, 0], d}; poePele(); g.finish(); instala(); med.trocas++; med.abrir = round(t1 - t0); med.montar = round(performance.now() - t1); avisa('pet', {id}); avisa('bola', {tem: false}); return true;
    }
    // troca de ambiente: a ilustração é aberta antes, então a tela não pisca
    async function ambiente(id) {
      const vez = ++mudando; if (id === 'estudio') { if (fundo && fundo.tex && !g.isContextLost()) g.deleteTexture(fundo.tex); fundo = null; } else { const img = new Image(); img.src = op.casas[id]; await img.decode(); if (vez !== mudando || morto) return false; const velho = fundo; fundo = {id, img, tex: null}; if (velho && velho.tex && !g.isContextLost()) g.deleteTexture(velho.tex); }
      onde = id; if (pet) instala(); avisa('lugar', {id}); avisa('bola', {tem: false}); return true;
    }
    const altura = () => pet.m.olhos[1] * .56;

    // ---------------- tamanho e qualidade
    function mede() { const r = tela.getBoundingClientRect(); dpr = min(window.devicePixelRatio || 1, NIVEL[nivel].dpr); W = max(1, round(r.width * dpr)); H = max(1, round(r.height * dpr)); if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; if (casa()) segue(9); } }
    let contas = 0, folga = 0, subiu = -1e9; function ajusta(agora) { if (fixo || med.ms.length < 40) return; const v = med.ms.slice(-40).sort((a, b) => a - b), md = v[20]; if (md > 30 && nivel < NIVEL.length - 1) { contas++; folga = 0; } else if (md < 14 && nivel > 0) { folga++; contas = 0; } else contas = folga = 0;
      if (contas > 45) { contas = 0; nivel++; med.ms.length = 0; subiu = agora; mede(); if (pet && NIVEL[nivel].tex !== pet.T) poePele(); avisa('nivel', {nivel}); } else if (folga > 400 && agora - subiu > 20000) { folga = 0; nivel--; med.ms.length = 0; mede(); if (pet && NIVEL[nivel].tex > pet.T) poePele(); avisa('nivel', {nivel}); } }

    // ---------------- câmera e projeção
    const zMin = () => max(1, W / H / 1.5), zPadrao = () => max(zMin(), min(1.30, 1.62 * W / H)), E = () => H * cam.z; // E: altura da ilustração em pontos da tela
    // o recorte nunca mostra além da ilustração
    const cabe = () => { const a = W / E() / 2, b = .5 / cam.z; cam.u = a > .75 ? .75 : lim(cam.u, a, 1.5 - a); cam.v = lim(cam.v, b, 1 - b); };
    function segue(dt) { // ambiente: acompanha o pet de longe; com a bola na mão fica parada, para mirar
      const L = casa(), S = pet.alma.S, [pu, pv] = L.naArte(S.x, S.z), tam = L.ku(pv) * 4.81, z = lim(zPadrao() * cam.perto * (S.estado === 'Petting' ? 1.10 : 1), zMin(), 2.6); cam.z = per(cam.z, z, dt > 1 ? 99 : dedos.size === 2 ? 14 : 3.2, dt); if (bola.mao) return cabe();
      let u = pu + (S.v > .3 ? sin(S.psi) * .06 : 0), v = mix(mix(pv - tam * .42, .60, .55), pv - tam * .46, degrau(1.15, 1.7, cam.z / zPadrao())); if (bola.tem && !bola.parada && !bola.boca) { const f = max(0, W / E() / 2 - tam * .52); u += lim((L.naArte(bola.x, bola.z)[0] - u) * .35, -f, f); } // olha um pouco para o lado da bola, sem cortar o pet
      if (cam.solta > 0) { if (!g0) cam.solta -= dt; } else { cam.u = per(cam.u, u, dt > 1 ? 99 : 3.4, dt); cam.v = per(cam.v, v, dt > 1 ? 99 : 3.6, dt); } cabe();
    }
    const vista = () => { const prop = W / H, L = casa(); if (L) return {giro: 0, altura: L.al * GR, alvo: [0, 0, 0], alto: 1 / (cam.z * L.ku(L.vm)), dist: L.D, prop, desloca: [2 * E() / W * (.75 - cam.u), 2 * (cam.v - L.vm) * cam.z], perto: 16, longe: 18}; return {giro: cam.giro, altura: cam.altura, alvo: cam.alvo, alto: max(6.3, 5.9 / prop) / (cam.zoom * cam.folga), dist: 22, prop}; };
    const corta = (VP, p) => { const v = [0, 1, 2, 3].map(i => VP[i] * p[0] + VP[4 + i] * p[1] + VP[8 + i] * p[2] + VP[12 + i]); return [v[0] / v[3], v[1] / v[3], v[2] / v[3]]; }, projeta = (VP, p) => { const c = corta(VP, p); return [(c[0] * .5 + .5) * W / dpr, (.5 - c[1] * .5) * H / dpr]; };
    const direita = v => { const a = v.giro / GR; return [cos(a), 0, sin(a)]; }, pxPor = p => { const v = vista(), VP = Lz.camera(v).VP, d = direita(v), a = projeta(VP, p), b = projeta(VP, p.map((q, i) => q + d[i])); return hypot(b[0] - a[0], b[1] - a[1]); }; // pontos de toque por unidade do mundo naquele lugar
    function raio(x, y) { const v = vista(), c = Lz.camera(v), k = v.alto / 2 / v.dist, s = v.desloca || [0, 0], X = (x * dpr / W * 2 - 1 - s[0]) * k * v.prop, Y = (1 - y * dpr / H * 2 - s[1]) * k, d = Lz.vira(c.R, [X, Y, -1]); return [c.olho, d, c]; }
    const noPlano = (x, y, h = 0) => { const [o, d] = raio(x, y); if (d[1] > -.02) return null; const t = (h - o[1]) / d[1]; return [o[0] + d[0] * t, h, o[2] + d[2] * t]; }, perto = (x, y, rec = 1.6) => { const [o, d, c] = raio(x, y), h = cabeca(), n = [c.R[2], c.R[6], c.R[10]], q = h.map((v, i) => v + n[i] * rec), t = n.reduce((s, v, i) => s + v * (q[i] - o[i]), 0) / n.reduce((s, v, i) => s + v * d[i], 0); return o.map((v, i) => v + d[i] * t); };
    const cabeca = () => pet.alma.noMundo(pet.bi.ponto('cabeca', pet.m.olhos));
    function acerta(x, y) { if (!pet) return null; const {bi, m, alma} = pet, VP = Lz.camera(vista()).VP, px = pxPor(cabeca()), em = (os, p, r) => { const s = projeta(VP, alma.noMundo(bi.ponto(os, p))); return hypot(x - s[0], y - s[1]) < r * px + 6; }, s = m.s, O = m.olhos, F = m.fundos; if (em('cabeca', [0, O[1] + .02, O[2] - .45 * s], .92 * s) || em('cabeca', [0, O[1] - .5 * s, O[2] + .25 * s], .55 * s)) return 'cabeca'; for (const [o, f] of [['peito', F[0]], ['lombo', F[1]], ['quadril', F[2]]]) if (em(o, f.slice(0, 3), f[3] * 1.05)) return 'corpo'; return null; }
    // de onde a pessoa olha e onde ela espera a bola: na frente do pet, no meio do que a tela mostra
    const visor = () => { const v = vista(), L = lugar(), olho = Lz.camera(v).olho; return {...(L.casa ? L.entrega(cam.u) : L.entrega(v.giro)), olho}; };

    // a hora de cada gesto é a do próprio toque: num aparelho lento, a força do arremesso continua a do dedo
    // ---------------- dedo: na bola, segura e arremessa; no pet, carinho ou toque; fora, câmera; dois dedos aproximam
    const dedos = new Map(); let g0 = null, pinca = 0;
    const loc = e => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const naBola = (x, y) => { if (!bola.tem) return false; const p = [bola.x, bola.y, bola.z], q = projeta(Lz.camera(vista()).VP, p); return hypot(x - q[0], y - q[1]) < max(34, bola.r * 1.6 * pxPor(p)); };
    // no toque a bola fica um pouco acima do dedo, que senão a esconde; com o mouse, embaixo da seta
    // a bola na mão anda num plano de frente para quem olha, um pouco à frente do pet; abaixo do chão, ela corre pelo chão
    function segura(dt) {
      const L = lugar(), v = vista(), a = v.giro / GR, n = [-sin(a), cos(a)], S = pet.alma.S, [o, d] = raio(g0.x, g0.y - (g0.ergue = per(g0.ergue, g0.toque ? 30 : 0, 9, dt))), prof = (x, z) => x * n[0] + z * n[1], olha = cos(S.psi - Math.atan2(n[0], n[1])), quer = prof(S.x, S.z) + max(1.3, pet.bi.focinho[2] * olha + .9); g0.plano = per(g0.plano, max(quer, g0.plano0), 9, dt);
      const em = pl => { const t = (pl - prof(o[0], o[2])) / prof(d[0], d[2]); return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; }; let p = em(g0.plano); const c = {x: p[0], z: p[2], vx: 0, vz: 0, r: bola.r}; L.prende(c); // no alto pode sair um pouco da área; perto do chão, não
      const beira = prof(c.x, c.z), q = degrau(.2, 2.6, p[1]); if (beira < g0.plano) p = em(mix(beira, g0.plano, q)); if (p[1] < bola.r && d[1] < -.02) { const t = (bola.r - o[1]) / d[1]; p = [o[0] + d[0] * t, bola.r, o[2] + d[2] * t]; } const b = {x: p[0], z: p[2], vx: 0, vz: 0, r: bola.r}; L.prende(b); const f = degrau(.5, 0, p[1] - bola.r); bola.leva(mix(p[0], b.x, L.casa ? f : 1), lim(p[1], bola.r, 9), mix(p[2], b.z, L.casa ? f : 1));
    }
    function pega(x, y, t) { const v = vista(), a = v.giro / GR; g0.em = 'bola'; g0.plano0 = g0.plano = bola.x * -sin(a) + bola.z * cos(a); g0.vx = g0.vy = g0.ergue = 0; g0.ult = t; bola.mao = true; bola.boca = false; pet.alma.vigia(bola); avisa('segurou'); }
    function arremessa(q, agora) { // a força vem do dedo: para o lado, para cima e para o fundo
      const v = vista(), a = v.giro / GR, L = lugar(), k = pxPor([bola.x, bola.y, bola.z]), quieto = agora - q.ult > 80; let vx = quieto ? 0 : lim(q.vx, -1500, 1500) / k, vy = quieto ? 0 : lim(q.vy, -1700, 1700) / k; if (hypot(vx, vy) < 1.8) { if (agora - q.t < 340 && q.d < 14) { vx = (sorte() < .5 ? -1 : 1) * mix(5, 8.5, sorte()); vy = -6.6; } else { vx *= .5; vy = max(0, vy) * .2; } } // um toque rápido na bola já joga; soltar parado, só deixa cair
      const f = L.forca, lado = lim(vx * .62, -13, 13) * f, fundo = (vy < 0 ? lim(-vy * .29, 0, 6.8) : -lim(vy * .35, 0, 5)) * f, sobe = vy < 0 ? lim(-vy * .85, 0, 16.5) : 0; bola.solta(cos(a) * lado + sin(a) * fundo, sobe, sin(a) * lado - cos(a) * fundo); pet.alma.brinca(bola); avisa('jogou', {lado, sobe, fundo});
    }
    function desce(e) { if (!pet) return; e.preventDefault(); try { tela.setPointerCapture(e.pointerId); } catch (_) {} const [x, y] = loc(e); if (g0 && g0.em === 'bola') return; dedos.set(e.pointerId, [x, y]); if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = hypot(a[0] - b[0], a[1] - b[1]); if (g0 && g0.em === 'pet') pet.alma.largou(); g0 = null; return; }
      g0 = {x, y, x0: x, y0: y, t: e.timeStamp, desde: performance.now(), toque: e.pointerType !== 'mouse', d: 0, em: ''}; if (naBola(x, y)) pega(x, y, e.timeStamp); else { g0.em = acerta(x, y) ? 'pet' : 'chao'; if (g0.em === 'chao' && est.seguir) { const p = noPlano(x, y); if (p) pet.alma.segue(p); } } avisa('mexeu'); }
    function move(e) { if (!pet) return; const [x, y] = loc(e); if (!dedos.has(e.pointerId)) { if (e.pointerType === 'mouse' && !bola.mao) pet.alma.olha(perto(x, y), 1.2); return; } dedos.set(e.pointerId, [x, y]);
      if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pinca > 10) { if (casa()) cam.perto = lim(cam.perto * d / pinca, .6, 2.4); else cam.z2 = lim(cam.z2 * d / pinca, .62, 2.6); } pinca = d; return; } if (!g0) return; const dx = x - g0.x, dy = y - g0.y; g0.x = x; g0.y = y; g0.d += hypot(dx, dy);
      if (g0.em === 'bola') { const t = e.timeStamp, dt = max(.004, (t - g0.ult) / 1000); g0.vx = mix(g0.vx, dx / dt, .5); g0.vy = mix(g0.vy, dy / dt, .5); g0.ult = t; return; }
      if (g0.em === 'pet') { if (g0.d > 12) { g0.afago = true; pet.alma.carinho(perto(x, y, .6)); } return; }
      if (est.seguir) { const p = noPlano(x, y); if (p) pet.alma.segue(p); return; } if (g0.d > 5) { if (casa()) { cam.u -= dx * dpr / E(); cam.v -= dy * dpr / E(); cam.solta = 2.6; cabe(); } else { cam.trava = null; cam.g2 += dx * .42; cam.a2 = lim(cam.a2 + dy * .30, -3, 78); cam.vg = dx * .42; } } pet.alma.olha(perto(x, y), 1.0); }
    function sobe(e) { if (!dedos.delete(e.pointerId) || !pet) return; const q = g0; if (dedos.size) return; g0 = null; if (!q) return; const rapido = e.timeStamp - q.t < 300 && q.d < 12, al = pet.alma;
      if (q.em === 'bola') { if (bola.mao) arremessa(q, e.timeStamp); } else if (q.em === 'pet') { if (q.afago || !rapido) al.largou(); else al.toque(); } else if (est.seguir) setTimeout(() => { if (!g0 && pet && pet.alma === al) al.segue(null); }, 1400); else if (rapido) { const p = noPlano(q.x, q.y); if (p) al.vaiPara(p[0], p[2]); } }
    const roda_ = e => { e.preventDefault(); const k = Math.exp(-e.deltaY * .0012); if (casa()) cam.perto = lim(cam.perto * k, .6, 2.4); else cam.z2 = lim(cam.z2 * k, .62, 2.6); };
    for (const [n, f] of [['pointerdown', desce], ['pointermove', move], ['pointerup', sobe], ['pointercancel', sobe]]) tela.addEventListener(n, f); tela.addEventListener('wheel', roda_, {passive: false});

    // ---------------- um quadro
    function vive(dt) { const {alma} = pet, S = alma.S, L = casa(); for (let n = max(1, Math.ceil(dt / .021)), i = 0; i < n; i++) { if (g0 && g0.em === 'bola' && bola.mao) segura(dt / n); alma.passa(dt / n); bola.passa(dt / n, alma.lugar, alma.corpo); }
      if (g0 && g0.em === 'pet' && !g0.afago && performance.now() - g0.desde > 380) g0.afago = true; if (g0 && g0.em === 'pet' && g0.afago) alma.carinho(null);
      for (const e of alma.eventos()) { if (e.nome === 'coracao') { const h = alma.noMundo(pet.bi.ponto('cabeca', [0, pet.m.topoP[1], pet.m.topoP[2]])), p = projeta(Lz.camera(vista()).VP, h); avisa('coracao', {x: p[0], y: p[1], n: e.n, k: pxPor(h)}); } else avisa(e.nome, e); }
      if (L) return segue(dt); if (cam.trava !== null) { const q = volta(-S.psi * GR + cam.trava - cam.g2); cam.g2 += q * (1 - Math.exp(-3.2 * dt)); } else if (!g0 && abs(cam.vg) > .01) { cam.g2 += cam.vg * dt * 38; cam.vg *= Math.exp(-6 * dt); }
      cam.giro = per(cam.giro, cam.g2, 14, dt); cam.altura = per(cam.altura, cam.a2, 14, dt); cam.zoom = per(cam.zoom, cam.z2, 12, dt); if (bola.mao) return;
      // atrás da bola, a câmera abre um pouco e mira o meio entre o corpo e a cabeça, para o focinho não sair da tela
      const corre = bola.tem && S.estado === 'Play' && !['espera', 'vigia', 'mira'].includes(alma.jogo.em), f = corre ? .9 : 0, h = altura() * (1 - .22 * max(pet.bi.e.deita, 0)); cam.folga = per(cam.folga, corre ? .84 : 1, 2.4, dt); cam.alvo[0] = per(cam.alvo[0], S.x + sin(S.psi) * f, 2.8, dt); cam.alvo[1] = per(cam.alvo[1], h, 3, dt); cam.alvo[2] = per(cam.alvo[2], S.z + cos(S.psi) * f, 2.8, dt); }
    const recorte = () => [(cam.u - W / E() / 2) / 1.5, cam.v - .5 / cam.z, W / E() / 1.5, 1 / cam.z]; // pedaço da ilustração que a tela mostra
    function cenario(L) { if (!fundo.tex) fundo.tex = textura(fundo.img); const p = C.prog('cena', LG.VS_CENA, LG.FS_CENA, ['p']); g.disable(g.BLEND); g.useProgram(p.p); C.liga([[quad, 2]]); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, fundo.tex); g.uniform1i(p.u.s, 0); g.uniform4f(p.u.luz, 1, 1, 1, 1); g.uniform2f(p.u.px, 960, 640); g.uniform3f(p.u.gr, L.casa.area[0][0] - .05, 0, .34); g.uniform4fv(p.u.r, recorte()); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.enable(g.BLEND); }
    function mancha(VP, alt, s, cor, peso) { const p = C.prog('mancha', VS_MANCHA, FS_MANCHA, ['p']), r = bola.r, f = hypot(s[0], s[2]) || 1, k = (alt + r) / s[1], x = bola.x - s[0] * k, z = bola.z - s[2] * k, mole = lim(.30 + alt * .16, 0, .95); // no alto, mais longe, maior e mais apagada
      g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(p.p); C.liga([[quad, 2]]); g.uniformMatrix4fv(p.u.VP, false, VP); g.uniform4f(p.u.c, (x + bola.x) / 2, (z + bola.z) / 2, r / s[1] * 2.2 + hypot(x - bola.x, z - bola.z) / 2, 0); g.uniform4f(p.u.e, x, z, r / s[1], r); g.uniform2f(p.u.d, s[0] / f, s[2] / f); g.uniform4f(p.u.t, mole, .80 * degrau(.7, 0, alt), bola.x, bola.z + r * .10); g.uniform4f(p.u.k, cor[0], cor[1], cor[2], peso / (1 + alt * .28)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    // tufos na frente do que está apoiado: a folha é um recorte do próprio gramado, e a perna mais perto passa na frente dela
    let tufos = 0; function capim(VP, L_) { if (!L_.length) return; if (!mascara) mascara = textura(LG.tufo(), true); const p = C.prog('capim', LG.VS_CAPIM, LG.FS_CAPIM, ['p']); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(false); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(p.p); C.liga([[quad, 2]]); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, fundo.tex); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, mascara); g.uniform1i(p.u.s, 0); g.uniform1i(p.u.cf, 1); g.uniform4fv(p.u.r, recorte()); g.uniform2f(p.u.tm, W, H);
      for (const [x, z, w, h, vira] of L_.sort((a, b) => a[1] - b[1])) { const c = corta(VP, [x, 0, z]), k = pxPor([x, 0, z]) * dpr; g.uniform4f(p.u.q, c[0], c[1] + (h / 2 - .02) * k * 2 / H, w * k / W, h * k / H); g.uniform1f(p.u.z, c[2]); g.uniform1f(p.u.vira, vira); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); } g.depthMask(true); g.disable(g.DEPTH_TEST); tufos = L_.length; }
    function pinta(dt = .016, soCenario) {
      const N = NIVEL[nivel], {alma, bi, m, M} = pet, S = alma.S, L = casa(), v = vista(), cw = Lz.camera(v), al = alma.noBicho(v.alvo), cp = Lz.camera({...v, giro: v.giro + S.psi * GR, alvo: al}), lz = L ? L.luz : null, luz = Lz.de(cp, lz ? {corSol: lz.corSol, ceu: lz.ceu, chao: lz.chao, corFrente: lz.frente, tom: lz.tom, ...(lz.deOnde ? {frente: lz.deOnde} : {})} : null), sm = sol(); luz.sol.dir = alma.noBicho([sm[0] + S.x, sm[1], sm[2] + S.z]);
      // olhos: o alvo do momento; sem alvo, quem olha a tela, se estiver na frente dele
      const c = {...pet.cara}, hq = bi.ix.cabeca * 12, B = bi.ossos, praCab = p => { const w = [0, 1, 2].map(j => p[j] - B[hq + 3 + j * 4]); return [0, 1, 2].map(j => (B[hq + j] * w[0] + B[hq + 4 + j] * w[1] + B[hq + 8 + j] * w[2] - m.olhos[j]) / m.s); }; let q = praCab(S.cara.mira || cp.olho); if (q[2] < abs(q[0]) * .35) q = [0, 0, 9]; const z = K.mira(m, c, q, .55 + .45 * S.cara.forca); for (let i = 0; i < 4; i++) pet.gz[i] = per(pet.gz[i], z[i], 16, dt); c.mira = pet.gz; c.pisca = lim(c.pisca + (1 - c.pisca) * S.cara.pisca, 0, 1); c.feliz = S.cara.feliz; c.incl += S.cara.bravo * .30 - S.cara.meigo * .16; if (S.cara.meigo > .001) c.ab = [c.ab[0], c.ab[1] * (1 + .16 * S.cara.meigo)];
      const e = {tex: pet.tex, ossos: bi.ossos, VP: cp.VP, olho: cp.olho, labio: bi.e.labio, abre: min(1, max(bi.e.senta, bi.e.deita, bi.e.estica, abs(bi.e.w) * .9, bi.e.baixa * .9, abs(bi.e.cab[1]) * 1.2, abs(bi.e.cab[0]) * .9, min(1, bi.e.v / alma.VC) * .5) * 1.2), canto: (S.cara.riso - 1) * (S.cara.riso < 1 ? .95 : .55), px: v.alto / H * (L ? L.naArte(S.x, S.z)[2] / L.D : 1), luz, cara: c}; e.sombra = N.sombra ? C.sombra(M, e, N.sombra) : null;
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); tufos = 0;
      const pes = bi.pernas.map(q => [q.onde ? q.onde[0] : q.p[0], (q.onde ? q.onde[2] : q.p[2]) + .08, q.lev || 0, .85]), alt = max(0, bola.y - bola.r);
      if (L) {
        cenario(L); if (soCenario) return; { const a = alma.noBicho([S.x, 0, S.z + .13]); for (const q of pes) { q[0] += a[0]; q[1] += a[2] - .04; q[3] = 1.12; } } C.chao(M, e, {pes, corpo: [0, 0, 1], cor: lz.corSombra, forca: lz.escuro, peso: L.casa.sombra, larg: [.34, .42], raio: 8.5, relva: 1, macio: 1.7, giro: S.psi, onde: [S.x, S.z]});
        if (bola.tem) mancha(cw.VP, alt, sm, lz.corSombra, L.casa.sombra * lz.escuro);
      } else {
        const p = C.prog('piso', VS_PISO, FS_PISO, ['p']); g.useProgram(p.p); C.liga([[quad, 2]]); g.uniformMatrix4fv(p.u.VP, false, cw.VP); g.uniform4f(p.u.c, v.alvo[0], v.alvo[2], 17, 0); g.uniform1f(p.u.raio, R); g.uniform1f(p.u.px, v.alto / H * 1.6); g.uniform4f(p.u.b, bola.x, bola.z, alt, bola.tem ? bola.r : 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); C.chao(M, e, {pes, corpo: [0, 0, 1]});
      }
      C.desenha(M, e); if (bola.tem) C.bola(e, {pos: alma.noBicho([bola.x, bola.y, bola.z]), raio: bola.r, G: bola.G, giro: S.psi, noChao: degrau(1.2, 0, alt)});
      if (L) { const f = .66 * abs(cos(S.psi)) + .40 * abs(sin(S.psi)), T = bi.pernas.filter(p => p.onde && (p.lev || 0) < .06).map(p => { const w = alma.noMundo(p.onde); return [w[0], w[2] + f, 1.15, .42, p.i % 2 ? -1 : 1]; }); if (bola.tem && !bola.mao && !bola.boca && alt < .03) T.push([bola.x + .02, bola.z + bola.r * .90, bola.r * 2.7, bola.r * .86, 1]); capim(cw.VP, T); }
    }
    function quadro(agora) { roda = 0; if (morto || est.parado) return; const ms = agora - ultimo; ultimo = agora; pede_(); if (!pet || !pet.alma || !g || g.isContextLost()) return; if (ms > 0 && ms < 1000) { med.ms.push(ms); if (med.ms.length > 120) med.ms.shift(); } const t0 = performance.now(), dt = lim(ms / 1000, .001, .10); vive(dt); pinta(dt); med.cpu = per(med.cpu, performance.now() - t0, 3, dt); ajusta(agora); }
    const pede_ = () => { if (!roda) roda = requestAnimationFrame(quadro); };
    // segundo plano: nenhum quadro é calculado; ao voltar, o tempo não dá salto
    const vis = () => { if (document.hidden) { est.parado = true; est.suspenso++; if (roda) cancelAnimationFrame(roda); roda = 0; } else if (est.parado) { est.parado = false; ultimo = performance.now(); med.ms.length = 0; pede_(); } };
    document.addEventListener('visibilitychange', vis); const ob = new ResizeObserver(() => mede()); ob.observe(tela);
    tela.addEventListener('webglcontextlost', e => { e.preventDefault(); est.perdas++; avisa('perdeu'); }); tela.addEventListener('webglcontextrestored', () => { liga(); mede(); if (pet) { pet.M = C.carrega(pet.m); pet.tex = null; poePele(); } avisa('voltou'); });

    liga(); mede(); ultimo = performance.now(); pede_();
    return {
      escolhe, ambiente, cam, est, bola, med, get pet() { return pet; }, get gl() { return g; }, get nivel() { return nivel; }, get onde() { return onde; }, projeta: p => projeta(Lz.camera(vista()).VP, p), cabeca, vive, pinta, acerta, noPlano, recorte, pxPor,
      ver(q) { cam.trava = q === null ? null : q; if (q !== null) { cam.a2 = 6; cam.vg = 0; } }, movimento(l) { est.movimento = l; if (pet) pet.alma.livre(l); }, seguir(l) { est.seguir = l; if (!l && pet) pet.alma.segue(null); }, pede(e) { if (pet) pet.alma.pede(e); },
      passeia(du, dv) { if (!casa()) return; cam.u += du; cam.v += dv; cam.solta = 2.6; cabe(); },
      // a bola cai entre o pet e quem olha; ele olha para ela e espera
      poeBola() { if (!pet) return; const v = vista(), a = v.giro / GR, S = pet.alma.S, L = lugar(), n = [-sin(a), cos(a)], lado = [cos(a), sin(a)], k = pet.bi.focinho[2] + 1.0, q = (sorte() < .5 ? -1 : 1) * 1.1, c = {x: S.x + n[0] * k + lado[0] * q, z: S.z + n[1] * k + lado[1] * q, vx: 0, vz: 0, r: bola.r}; L.prende(c); if (hypot(c.x - S.x, c.z - S.z) < 2) { c.x = S.x + lado[0] * q * 3.0; c.z = S.z + lado[1] * q * 3.0; L.prende(c); } Object.assign(bola, {tem: true, mao: false, boca: false, x: c.x, y: 2.8, z: c.z}); bola.solta(0, 1.5, 0); pet.alma.recebe(bola); avisa('bola', {tem: true}); }, tiraBola() { Object.assign(bola, {tem: false, mao: false, boca: false}); if (pet) pet.alma.brinca(null); avisa('bola', {tem: false}); },
      numeros() { const a = med.ms, s = a.reduce((x, y) => x + y, 0), N = NIVEL[nivel], c = pet ? C.conta(pet.M) : {triangulos: 0, vertices: 0}, T = pet ? pet.T : 0, tex = T * T * 4 * 4 / 3, som = N.sombra ? N.sombra * N.sombra * (4 + 4) : 0, geo = c.vertices * 72 + c.triangulos * 6, qd = W * H * (4 + 4) * 4 + W * H * 4, arte = fundo ? 960 * 640 * 4 + (mascara ? 256 * 128 * 4 : 0) : 0; return {fps: a.length ? 1000 * a.length / s : 0, pior: a.length ? max(...a) : 0, cpu: med.cpu, triangulos: c.triangulos + (bola.tem ? 832 : 0), vertices: c.vertices, desenhos: (N.sombra ? 5 : 4) + (bola.tem ? (fundo ? 2 : 1) : 0) + tufos, largura: W, altura: H, nivel, webgl2, memoria: tex + som + geo + qd + arte, partes: {pelo: tex, sombra: som, malha: geo, tela: qd, ambiente: arte}, peso: pet ? pet.m.peso : 0, estado: pet ? pet.alma.S.estado : '', abrir: med.abrir, montar: med.montar, perdas: est.perdas, suspenso: est.suspenso}; },
      fim() { morto = true; if (roda) cancelAnimationFrame(roda); document.removeEventListener('visibilitychange', vis); ob.disconnect(); larga(); }
    };
  }
  return {criar, NIVEL, abre};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_PALCO;

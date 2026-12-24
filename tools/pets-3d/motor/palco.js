// Palco: junta corpo, movimento e vontade num canvas. Câmera livre, chão, bola, toque, qualidade que se ajusta sozinha e memória contada.
const AP_PET_PALCO = (() => {
  'use strict';
  const {sin, cos, min, max, abs, hypot, PI, round} = Math, GR = 180 / PI, lim = (v, a, b) => min(b, max(a, v)), per = (v, a, k, dt) => v + (a - v) * (1 - Math.exp(-k * dt)), volta = a => a - 360 * round(a / 360);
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
  const VS_BOLA = `attribute vec3 p;uniform mat4 VP;uniform vec4 b;uniform vec3 G[3];varying vec3 N,O;void main(){O=p;N=G[0]*p.x+G[1]*p.y+G[2]*p.z;gl_Position=VP*vec4(b.xyz+N*b.w,1.);}`;
  const FS_BOLA = `precision highp float;varying vec3 N,O;uniform vec3 Ls,Lf,E;float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 n=normalize(N),o=normalize(O);float f=abs(o.z*.92+o.x*o.x-o.y*o.y)/length(vec3(2.*o.x,2.*o.y,.92)),li=1.-smoothstep(.030,.052,f),fel=h(floor(o*34.));vec3 c=mix(vec3(.60,.70,.10)*(.90+.18*fel),vec3(.88,.88,.82),li);float d=clamp((dot(n,Ls)+.25)/1.25,0.,1.),ao=.55+.45*smoothstep(-1.,.4,n.y),r=pow(1.-max(0.,dot(n,normalize(E))),3.);c=c*(mix(vec3(.33,.275,.255),vec3(.44,.47,.56),.5+.5*n.y)*ao+vec3(.44)*max(0.,dot(n,Lf)*.62+.38)*ao+vec3(1.42,1.13,.76)*d*d)+vec3(.9,.95,.7)*r*.12*(.3+d);c=c*(1.+c*.12)/(1.+c*.50);gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}`;

  async function abre(id, dados) { // só o pet escolhido sai do pacote
    const d = dados[id], s = atob(d.b.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    const cru = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), nj = new DataView(cru).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(cru, 4, nj))), base = 4 + nj + (4 - nj % 4) % 4, m = {...H, campos: {}};
    for (const [k, w] of Object.entries(H.campos)) m.campos[k] = new TIPO[w.t](cru, base + w.o, w.q); m.peso = u.length; m.cru = cru.byteLength; return m;
  }
  function esfera() { const p = [], f = [], A = 22, B = 14; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const y = j / B * PI, x = i / A * 2 * PI; p.push(sin(y) * cos(x), cos(y), sin(y) * sin(x)); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; f.push(a, a + 1, b, a + 1, b + 1, b); } return [new Float32Array(p), new Uint16Array(f)]; }

  // op: {dados: {id: {b, especie, fase, pelagem, rotulo}}, avisa(nome, dados), raio, sorte, nivel}
  function criar(tela, op) {
    const Lz = AP_PET_LUZ, K = AP_PET_CARAS, R = op.raio || 5.2, avisa = op.avisa || (() => {}); let g = null, C = null, bolaG = null, pet = null, trocando = 0, morto = false, roda = 0, ultimo = 0, W = 1, H = 1, dpr = 1, nivel = op.nivel ?? ((navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 0), fixo = op.nivel !== undefined, webgl2 = false;
    const cam = {giro: -32, altura: 9, zoom: 1, alvo: [0, 1.9, 0], vg: 0, va: 0, trava: null, g2: -32, a2: 9, z2: 1}, med = {fps: 0, pior: 0, ms: [], cpu: 0, trocas: 0}, bola = {tem: false, x: 0, y: .34, z: 0, vx: 0, vy: 0, vz: 0, r: .34, G: [1, 0, 0, 0, 1, 0, 0, 0, 1]}, est = {movimento: true, seguir: false, perdas: 0, suspenso: 0};
    const solMundo = (() => { const c = Lz.camera({giro: -32, altura: 9, alvo: [0, 0, 0], alto: 6, dist: 22}), v = [-.74, .66, .10], l = hypot(...v); return Lz.vira(c.R, v.map(x => x / l)); })();

    function liga() {
      const a = {alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!op.guarda}; g = tela.getContext('webgl2', a); webgl2 = !!g; if (!g) g = tela.getContext('webgl', a); if (!g) throw Error('sem WebGL');
      C = AP_PET_CORPO.criar(g, AP_PET_PINTORES); const [p, f] = esfera(), b = (t, d) => { const x = g.createBuffer(); g.bindBuffer(t, x); g.bufferData(t, d, g.STATIC_DRAW); return x; }; bolaG = {p: b(g.ARRAY_BUFFER, p), f: b(g.ELEMENT_ARRAY_BUFFER, f), n: f.length, q: b(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]))};
    }
    const poePele = () => { const T = min(NIVEL[nivel].tex, g.getParameter(g.MAX_TEXTURE_SIZE)); if (pet.tex) g.deleteTexture(pet.tex); pet.tex = C.pinta(pet.M, pet.m.especie, pet.cara, T); pet.T = T; if (pet.M.oclui) { g.deleteTexture(pet.M.oclui); pet.M.oclui = null; } };
    function larga() { if (!pet) return; if (g && !g.isContextLost()) { C.solta(pet.M); g.deleteTexture(pet.tex); } pet = null; }
    async function escolhe(id) {
      const vez = ++trocando, t0 = performance.now(), d = op.dados[id], m0 = await abre(id, op.dados), m = d.glb ? await AP_PET_GLB.ler(d.glb, m0) : m0; if (vez !== trocando || morto) return false; const t1 = performance.now();
      larga(); const M = C.carrega(m), cara = K.de(d.especie, d.fase, d.pelagem), bi = AP_PET_MEXE.criar(m), alma = AP_PET_ALMA.criar(bi, {especie: d.especie, raio: R, sorte: op.sorte}); pet = {id, m, M, cara, bi, alma, tex: null, gz: [0, 0, 0, 0], d}; poePele(); g.finish(); alma.livre(est.movimento); alma.passa(.001); bola.tem = false; Object.assign(cam, {alvo: [0, altura(), 0]}); med.trocas++; med.abrir = round(t1 - t0); med.montar = round(performance.now() - t1); avisa('pet', {id}); return true;
    }
    const altura = () => pet.m.olhos[1] * .56;

    // ---------------- tamanho e qualidade
    function mede() { const r = tela.getBoundingClientRect(); dpr = min(window.devicePixelRatio || 1, NIVEL[nivel].dpr); W = max(1, round(r.width * dpr)); H = max(1, round(r.height * dpr)); if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; } }
    let contas = 0, folga = 0, subiu = -1e9; function ajusta(agora) { if (fixo || med.ms.length < 40) return; const v = med.ms.slice(-40).sort((a, b) => a - b), md = v[20]; if (md > 30 && nivel < NIVEL.length - 1) { contas++; folga = 0; } else if (md < 14 && nivel > 0) { folga++; contas = 0; } else contas = folga = 0;
      if (contas > 45) { contas = 0; nivel++; med.ms.length = 0; subiu = agora; mede(); if (pet && NIVEL[nivel].tex !== pet.T) poePele(); avisa('nivel', {nivel}); } else if (folga > 400 && agora - subiu > 20000) { folga = 0; nivel--; med.ms.length = 0; mede(); if (pet && NIVEL[nivel].tex > pet.T) poePele(); avisa('nivel', {nivel}); } }

    // ---------------- câmera e projeção
    const vista = () => { const prop = W / H, alto = max(6.3, 5.9 / prop) / cam.zoom; return {giro: cam.giro, altura: cam.altura, alvo: cam.alvo, alto, dist: 22, prop}; };
    const projeta = (VP, p) => { const v = [0, 1, 3].map(i => VP[i] * p[0] + VP[4 + i] * p[1] + VP[8 + i] * p[2] + VP[12 + i]); return [(v[0] / v[2] * .5 + .5) * W / dpr, (.5 - v[1] / v[2] * .5) * H / dpr]; };
    function raio(x, y) { const v = vista(), c = Lz.camera(v), k = v.alto / 2 / v.dist, X = (x * dpr / W * 2 - 1) * k * v.prop, Y = (1 - y * dpr / H * 2) * k, d = Lz.vira(c.R, [X, Y, -1]); return [c.olho, d, c]; }
    const noPlano = (x, y, h = 0) => { const [o, d] = raio(x, y); if (d[1] > -.02) return null; const t = (h - o[1]) / d[1]; return [o[0] + d[0] * t, h, o[2] + d[2] * t]; }, perto = (x, y, rec = 1.6) => { const [o, d, c] = raio(x, y), h = cabeca(), n = [c.R[2], c.R[6], c.R[10]], q = h.map((v, i) => v + n[i] * rec), t = n.reduce((s, v, i) => s + v * (q[i] - o[i]), 0) / n.reduce((s, v, i) => s + v * d[i], 0); return o.map((v, i) => v + d[i] * t); };
    const cabeca = () => pet.alma.noMundo(pet.bi.ponto('cabeca', pet.m.olhos));
    function acerta(x, y) { if (!pet) return null; const {bi, m, alma} = pet, v = vista(), VP = Lz.camera(v).VP, px = H / dpr / v.alto, em = (os, p, r) => { const s = projeta(VP, alma.noMundo(bi.ponto(os, p))); return hypot(x - s[0], y - s[1]) < r * px + 6; }, s = m.s, O = m.olhos, F = m.fundos; if (em('cabeca', [0, O[1] + .02, O[2] - .45 * s], .92 * s) || em('cabeca', [0, O[1] - .5 * s, O[2] + .25 * s], .55 * s)) return 'cabeca'; for (const [o, f] of [['peito', F[0]], ['lombo', F[1]], ['quadril', F[2]]]) if (em(o, f.slice(0, 3), f[3] * 1.05)) return 'corpo'; return null; }

    // ---------------- dedo: no pet é carinho ou toque; fora dele gira a câmera; dois dedos aproximam
    const dedos = new Map(); let g0 = null, pinca = 0;
    const loc = e => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function desce(e) { if (!pet) return; e.preventDefault(); try { tela.setPointerCapture(e.pointerId); } catch (_) {} const [x, y] = loc(e); dedos.set(e.pointerId, [x, y]); if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinca = hypot(a[0] - b[0], a[1] - b[1]); if (g0 && g0.em === 'pet') pet.alma.largou(); g0 = null; return; }
      const VP = Lz.camera(vista()).VP, pb = bola.tem ? projeta(VP, [bola.x, bola.y, bola.z]) : null; g0 = {x, y, x0: x, y0: y, t: performance.now(), d: 0, em: pb && hypot(x - pb[0], y - pb[1]) < 34 ? 'bola' : acerta(x, y) ? 'pet' : 'chao'}; if (g0.em === 'chao' && est.seguir) { const p = noPlano(x, y); if (p) pet.alma.segue(p); } avisa('mexeu'); }
    function move(e) { if (!pet) return; const [x, y] = loc(e); if (!dedos.has(e.pointerId)) { if (e.pointerType === 'mouse') pet.alma.olha(perto(x, y), 1.2); return; } dedos.set(e.pointerId, [x, y]);
      if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pinca > 10) cam.z2 = lim(cam.z2 * d / pinca, .62, 2.6); pinca = d; return; } if (!g0) return; const dx = x - g0.x, dy = y - g0.y; g0.x = x; g0.y = y; g0.d += hypot(dx, dy);
      if (g0.em === 'pet') { if (g0.d > 12) { g0.afago = true; pet.alma.carinho(perto(x, y, .6)); } return; } if (g0.em === 'bola') return;
      if (est.seguir) { const p = noPlano(x, y); if (p) pet.alma.segue(p); return; } if (g0.d > 5) { cam.trava = null; cam.g2 += dx * .42; cam.a2 = lim(cam.a2 + dy * .30, -3, 78); cam.vg = dx * .42; } pet.alma.olha(perto(x, y), 1.0); }
    function sobe(e) { if (!dedos.delete(e.pointerId) || !pet) return; const q = g0; if (dedos.size) return; g0 = null; if (!q) return; const rapido = performance.now() - q.t < 300 && q.d < 12, al = pet.alma;
      if (q.em === 'pet') { if (q.afago || !rapido) al.largou(); else al.toque(); } else if (q.em === 'bola') { const v = vista(), G = v.giro / GR; bola.vx += sin(G) * 5; bola.vz -= cos(G) * 5; bola.vy = 3; al.brinca(bola); } else if (est.seguir) setTimeout(() => { if (!g0 && pet && pet.alma === al) al.segue(null); }, 1400); else if (rapido) { const p = noPlano(q.x, q.y); if (p) al.vaiPara(p[0], p[2]); } }
    const roda_ = e => { e.preventDefault(); cam.z2 = lim(cam.z2 * Math.exp(-e.deltaY * .0012), .62, 2.6); };
    for (const [n, f] of [['pointerdown', desce], ['pointermove', move], ['pointerup', sobe], ['pointercancel', sobe]]) tela.addEventListener(n, f); tela.addEventListener('wheel', roda_, {passive: false});

    // ---------------- bola: quica, rola e respeita a mesma borda
    function rola(dt) { const b = bola; if (!b.tem) return; b.vy -= 14 * dt; b.y += b.vy * dt; const f = b.y <= b.r + .01 ? 1.15 : .15; b.vx *= Math.exp(-f * dt); b.vz *= Math.exp(-f * dt); if (b.y < b.r) { b.y = b.r; b.vy = abs(b.vy) > .9 ? -b.vy * .56 : 0; } b.x += b.vx * dt; b.z += b.vz * dt; const d = hypot(b.x, b.z), m = R - b.r - .05; if (d > m) { const nx = b.x / d, nz = b.z / d, k = b.vx * nx + b.vz * nz; b.x = nx * m; b.z = nz * m; if (k > 0) { b.vx -= 1.6 * k * nx; b.vz -= 1.6 * k * nz; } }
      const w = hypot(b.vx, b.vz), a = w * dt / b.r; if (a > 1e-5) { const u = [b.vz / w, 0, -b.vx / w], c = cos(a), s = sin(a), M = b.G, r = []; for (let i = 0; i < 3; i++) { const v = M.slice(i * 3, i * 3 + 3), p = u[0] * v[0] + u[2] * v[2], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; r.push(...v.map((q, j) => q * c + x[j] * s + u[j] * p * (1 - c))); } b.G = r; } }

    // ---------------- um quadro
    function vive(dt) { const {alma} = pet, S = alma.S; for (let n = max(1, Math.ceil(dt / .021)), i = 0; i < n; i++) { alma.passa(dt / n); rola(dt / n); }
      if (g0 && g0.em === 'pet' && !g0.afago && performance.now() - g0.t > 380) g0.afago = true; if (g0 && g0.em === 'pet' && g0.afago) alma.carinho(null);
      for (const e of alma.eventos()) { if (e.nome === 'cansou') bola.sai = 2.5; if (e.nome === 'coracao') { const VP = Lz.camera(vista()).VP, h = pet.bi.ponto('cabeca', [0, pet.m.topoP[1], pet.m.topoP[2]]), p = projeta(VP, alma.noMundo(h)); avisa('coracao', {x: p[0], y: p[1], n: e.n, k: H / dpr / vista().alto}); } else avisa(e.nome, e); } if (bola.sai) { bola.sai -= dt; if (bola.sai <= 0) { bola.sai = 0; bola.tem = false; avisa('bola', {tem: false}); } }
      if (cam.trava !== null) { const q = volta(-S.psi * GR + cam.trava - cam.g2); cam.g2 += q * (1 - Math.exp(-3.2 * dt)); } else if (!g0 && abs(cam.vg) > .01) { cam.g2 += cam.vg * dt * 38; cam.vg *= Math.exp(-6 * dt); }
      cam.giro = per(cam.giro, cam.g2, 14, dt); cam.altura = per(cam.altura, cam.a2, 14, dt); cam.zoom = per(cam.zoom, cam.z2, 12, dt); const h = altura() * (1 - .22 * max(pet.bi.e.deita, 0)); cam.alvo[0] = per(cam.alvo[0], S.x, 2.6, dt); cam.alvo[1] = per(cam.alvo[1], h, 3, dt); cam.alvo[2] = per(cam.alvo[2], S.z, 2.6, dt); }
    function pinta(dt = .016) {
      const N = NIVEL[nivel], {alma, bi, m, M} = pet, S = alma.S, v = vista(), cw = Lz.camera(v), al = alma.noBicho(v.alvo), cp = Lz.camera({...v, giro: v.giro + S.psi * GR, alvo: al}), luz = Lz.de(cp), o = [S.x, 0, S.z], sl = alma.noBicho([solMundo[0] + o[0], solMundo[1], solMundo[2] + o[2]]); luz.sol.dir = sl;
      // olhos: o alvo do momento; sem alvo, quem olha a tela, se estiver na frente dele
      const c = {...pet.cara}, hq = bi.ix.cabeca * 12, B = bi.ossos, praCab = p => { const w = [0, 1, 2].map(j => p[j] - B[hq + 3 + j * 4]); return [0, 1, 2].map(j => (B[hq + j] * w[0] + B[hq + 4 + j] * w[1] + B[hq + 8 + j] * w[2] - m.olhos[j]) / m.s); }; let q = praCab(S.cara.mira || cp.olho); if (q[2] < abs(q[0]) * .35) q = [0, 0, 9]; const z = K.mira(m, c, q, .55 + .45 * S.cara.forca); for (let i = 0; i < 4; i++) pet.gz[i] = per(pet.gz[i], z[i], 16, dt); c.mira = pet.gz; c.pisca = lim(c.pisca + (1 - c.pisca) * S.cara.pisca, 0, 1); c.feliz = S.cara.feliz; c.incl += S.cara.bravo * .30;
      const e = {tex: pet.tex, ossos: bi.ossos, VP: cp.VP, olho: cp.olho, labio: bi.e.labio, abre: min(1, max(bi.e.senta, bi.e.deita, bi.e.estica) * 1.2), canto: (S.cara.riso - 1) * (S.cara.riso < 1 ? .95 : .55), px: v.alto / H * 1.0, luz, cara: c}; e.sombra = N.sombra ? C.sombra(M, e, N.sombra) : null;
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      const p = C.prog('piso', VS_PISO, FS_PISO, ['p']); g.useProgram(p.p); for (let i = 1; i < 8; i++) g.disableVertexAttribArray(i); g.bindBuffer(g.ARRAY_BUFFER, bolaG.q); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.uniformMatrix4fv(p.u.VP, false, cw.VP); g.uniform4f(p.u.c, v.alvo[0], v.alvo[2], 17, 0); g.uniform1f(p.u.raio, R); g.uniform1f(p.u.px, v.alto / H * 1.6); g.uniform4f(p.u.b, bola.x, bola.z, max(0, bola.y - bola.r), bola.tem ? bola.r : 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      C.chao(M, e, {pes: bi.pernas.map(q => [q.onde ? q.onde[0] : q.p[0], (q.onde ? q.onde[2] : q.p[2]) + .08, q.lev || 0, .85]), corpo: [0, 0, 1]}); C.desenha(M, e);
      if (bola.tem) { const b = C.prog('bola', VS_BOLA, FS_BOLA, ['p']), l = Lz.de(cw); g.enable(g.DEPTH_TEST); g.useProgram(b.p); g.bindBuffer(g.ARRAY_BUFFER, bolaG.p); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, bolaG.f); g.uniformMatrix4fv(b.u.VP, false, cw.VP); g.uniform4f(b.u.b, bola.x, bola.y, bola.z, bola.r); g.uniform3fv(b.u.G, bola.G); g.uniform3fv(b.u.Ls, solMundo); g.uniform3fv(b.u.Lf, l.frente.dir); g.uniform3f(b.u.E, cw.R[2], cw.R[6], cw.R[10]); g.drawElements(g.TRIANGLES, bolaG.n, g.UNSIGNED_SHORT, 0); g.disable(g.DEPTH_TEST); }
    }
    function quadro(agora) { roda = 0; if (morto || est.parado) return; const ms = agora - ultimo; ultimo = agora; pede_(); if (!pet || !g || g.isContextLost()) return; if (ms > 0 && ms < 1000) { med.ms.push(ms); if (med.ms.length > 120) med.ms.shift(); } const t0 = performance.now(), dt = lim(ms / 1000, .001, .10); vive(dt); pinta(dt); med.cpu = per(med.cpu, performance.now() - t0, 3, dt); ajusta(agora); }
    const pede_ = () => { if (!roda) roda = requestAnimationFrame(quadro); };
    // segundo plano: nenhum quadro é calculado; ao voltar, o tempo não dá salto
    const vis = () => { if (document.hidden) { est.parado = true; est.suspenso++; if (roda) cancelAnimationFrame(roda); roda = 0; } else if (est.parado) { est.parado = false; ultimo = performance.now(); med.ms.length = 0; pede_(); } };
    document.addEventListener('visibilitychange', vis); const ob = new ResizeObserver(() => mede()); ob.observe(tela);
    tela.addEventListener('webglcontextlost', e => { e.preventDefault(); est.perdas++; avisa('perdeu'); }); tela.addEventListener('webglcontextrestored', () => { liga(); mede(); if (pet) { pet.M = C.carrega(pet.m); pet.tex = null; poePele(); } avisa('voltou'); });

    liga(); mede(); ultimo = performance.now(); pede_();
    return {
      escolhe, cam, est, bola, med, get pet() { return pet; }, get gl() { return g; }, get nivel() { return nivel; }, projeta: p => projeta(Lz.camera(vista()).VP, p), cabeca, vive, pinta, acerta,
      ver(q) { cam.trava = q === null ? null : q; if (q !== null) { cam.a2 = 6; cam.vg = 0; } }, movimento(l) { est.movimento = l; if (pet) pet.alma.livre(l); }, seguir(l) { est.seguir = l; if (!l && pet) pet.alma.segue(null); }, pede(e) { if (pet) pet.alma.pede(e); },
      jogaBola() { if (!pet) return; const G = cam.giro / GR, S = pet.alma.S; Object.assign(bola, {tem: true, sai: 0, x: S.x * .3 - sin(G) * 2.6, y: 2.6, z: S.z * .3 + cos(G) * 2.6, vx: sin(G) * 1.2 + (Math.random() - .5) * 3.4, vy: 1.6, vz: -cos(G) * 1.2 + (Math.random() - .5) * 3.4}); pet.alma.brinca(bola); avisa('bola', {tem: true}); }, tiraBola() { bola.tem = false; if (pet) pet.alma.brinca(null); avisa('bola', {tem: false}); },
      numeros() { const a = med.ms, s = a.reduce((x, y) => x + y, 0), N = NIVEL[nivel], c = pet ? C.conta(pet.M) : {triangulos: 0, vertices: 0}, T = pet ? pet.T : 0, tex = T * T * 4 * 4 / 3, som = N.sombra ? N.sombra * N.sombra * (4 + 4) : 0, geo = c.vertices * 72 + c.triangulos * 6, qd = W * H * (4 + 4) * 4 + W * H * 4; return {fps: a.length ? 1000 * a.length / s : 0, pior: a.length ? max(...a) : 0, cpu: med.cpu, triangulos: c.triangulos + (bola.tem ? bolaG.n / 3 : 0), vertices: c.vertices, desenhos: (N.sombra ? 5 : 4) + (bola.tem ? 1 : 0), largura: W, altura: H, nivel, webgl2, memoria: tex + som + geo + qd, partes: {pelo: tex, sombra: som, malha: geo, tela: qd}, peso: pet ? pet.m.peso : 0, estado: pet ? pet.alma.S.estado : '', abrir: med.abrir, montar: med.montar, perdas: est.perdas, suspenso: est.suspenso}; },
      fim() { morto = true; if (roda) cancelAnimationFrame(roda); document.removeEventListener('visibilitychange', vis); ob.disconnect(); larga(); }
    };
  }
  return {criar, NIVEL, abre};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_PALCO;

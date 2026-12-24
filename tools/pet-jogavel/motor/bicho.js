// O bichinho em 3D dentro da cena: junta corpo, movimento, rosto e roupa, e sabe em que ponto da tela cai cada ponto dele.
// `psi` é o rumo (0 de frente para quem olha, cresce para a esquerda dele); `phi` é o quanto a câmera olha de cima.
const AP_PET_BICHO = (() => {
  'use strict';
  const X = AP_PET_MEXE, {sin, cos, abs, max, min, hypot, PI} = Math, DIST = 22, FOLGA = 8.5; // distância da câmera, em unidades do corpo
  const TIPO = {'<f4': Float32Array, '|u1': Uint8Array, '<u2': Uint16Array, '<i2': Int16Array, '|i1': Int8Array};
  // corpo guardado: {...ficha, dados: base64 do arquivo de malha}
  function abre(c) { const s = atob(c.dados), u = new Uint8Array(s.length), m = {...c.ficha, campos: {}}; for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); for (const k in c.ficha.campos) { const q = c.ficha.campos[k]; m.campos[k] = new TIPO[q.t](u.buffer, q.o, q.q); } return m; }
  const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; };

  // um por contexto de desenho; `poe` troca de bicho
  function criar(g) {
    const C = AP_PET_CORPO.criar(g, AP_PET_PINTORES), V = {x: 0, y: 0, k: 1, W: 1, H: 1, dpr: 1, psi: 0, phi: .35, c: 1, s: 0, cf: 1, sf: 0, VP: null, R: null}; let o = null, m = null, tex = null, base = null, mexe = null, mira = [0, 0, 0, 0], chave = '', focinho = null;
    const api = {
      V, get m() { return m; }, get mexe() { return mexe; }, get chave() { return chave; }, get focinho() { return focinho; }, // ponta do focinho na altura da boca, com o bicho parado
      poe(corpo, qual) { const [esp, fase, pelo] = qual.split('/'); if (tex) g.deleteTexture(tex); m = abre(corpo); o = C.carrega(m); base = AP_PET_CARAS.de(esp, fase, pelo); tex = C.pinta(o, esp, base); mexe = X.criar(m); chave = qual; mira = [0, 0, 0, 0]; const p = o.d.pos, b = m.bocaP; let z = b[2]; for (let i = 0; i < p.length; i += 3) if (abs(p[i]) < .10 * m.s && abs(p[i + 1] - b[1]) < .08 * m.s) z = max(z, p[i + 2]); focinho = [0, b[1], z]; },
      veste(usa, cor) { C.veste(o, usa, cor); },
      // onde ele está na tela: x, y do chão sob o corpo e k = pixels por unidade
      vista(x, y, k, psi, phi, W, H, dpr) {
        const c = cos(psi), s = sin(psi), cf = cos(phi), sf = sin(phi), R = [c, sf * s, -cf * s, 0, 0, cf, sf, 0, s, -sf * c, cf * c, 0, 0, 0, 0, 1], n = DIST - FOLGA, f = DIST + FOLGA, a = 2 * DIST * k;
        const P = [a / W, 0, 0, 0, 0, a / H, 0, 0, 1 - 2 * x / W, 2 * y / H - 1, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]; Object.assign(V, {x, y, k, W, H, dpr, psi, phi, c, s, cf, sf, R, VP: mul(P, mul([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -DIST, 1], R))});
      },
      // ponto do bicho (já na pose) → deslocamento em unidades da tela [direita, acima, para perto], com a perspectiva da câmera
      tira(p) { const Z = p[2] * V.c - p[0] * V.s, perto = p[1] * V.sf + Z * V.cf, q = DIST / (DIST - perto); return [(p[0] * V.c + p[2] * V.s) * q, (p[1] * V.cf - Z * V.sf) * q, perto, q]; },
      tela(p) { const t = api.tira(p); return [V.x + t[0] * V.k, V.y - t[1] * V.k, api.prof(t[2]), t[3]]; },
      prof(perto) { const n = DIST - FOLGA, f = DIST + FOLGA, d = min(f - .01, max(n + .01, DIST - perto)); return (f + n) / (f - n) - 2 * f * n / ((f - n) * d); }, // mesma conta da matriz
      cabeca(p) { return mexe.cabeca(p); },
      // centro e raio da cabeça (sem orelhas), topo dela e ponta do focinho, na pose de agora
      cranio() { const c = m.vest.cc, r = m.vest.cr, s = m.s; return [mexe.cabeca([0, m.olhos[1] + c[1] * s, m.olhos[2] + c[2] * s + .12 * s]), max(r[0], r[1], r[2]) * s * 1.06]; },
      // o toque caiu em que parte? folga em pixels para o dedo
      toca(x, y, folga) {
        if (!V.VP) return null; const perto = (p, r) => { const t = api.tela(p); return hypot(t[0] - x, t[1] - y) - r * V.k * t[3] - folga; }, [cc, cr] = api.cranio(), b = api.cabeca(m.bocaP), nariz = [0, 1, 2].map(i => b[i] + (cc[i] - b[i]) * .02), deFrente = V.cf * (b[2] * V.c - b[0] * V.s - (cc[2] * V.c - cc[0] * V.s)) > .12;
        if (deFrente && perto([nariz[0], nariz[1] + .22 * m.s, nariz[2]], .20 * m.s) < -folga * .45) return 'nariz';
        if (perto(cc, cr) < 0) return 'cabeca'; for (const l of ['orelhaE', 'orelhaD']) { const i = mexe.ix[l], p = m.ossos[i].p, d = m.vest.orelha ? .42 * m.s : .3; if (perto(mexe.ponto(l, [p[0], p[1] + d, p[2]]), .30 * m.s) < 0) return 'cabeca'; }
        const F = m.fundos; if (['peito', 'lombo', 'quadril'].some((n, i) => perto(mexe.ponto(n, F[i].slice(0, 3)), F[i][3] * 1.25) < 0)) return 'corpo';
        for (const p of mexe.pernas) { const S = p.S, D = p.onde || p.p; for (let i = 0; i <= 4; i++) if (perto([S[0] + (D[0] - S[0]) * i / 4, S[1] + (D[1] - S[1]) * i / 4 + .1, S[2] + (D[2] - S[2]) * i / 4], .30) < 0) return 'corpo'; }
        if (mexe.e.J.rabo) for (let i = 1; i < 5; i++) if (perto(mexe.T[mexe.ix['rabo' + i]], .34) < 0) return 'corpo';
        return null;
      },
      // para onde os olhos vão: alvo no espaço dele; a íris corre mais rápido que a cabeça
      olha(alvo, dt) { const h = mexe.ix.cabeca, G = mexe.G[h], T = mexe.T[h], P = m.ossos[h].p, w = [alvo[0] - T[0], alvo[1] - T[1], alvo[2] - T[2]], l = X.tv(G, w).map((v, j) => (v + P[j] - m.olhos[j]) / m.s), q = AP_PET_CARAS.mira(m, base, l); mira = mira.map((v, i) => X.per(v, q[i], 15, dt)); },
      camera: () => [DIST * V.R[2], DIST * V.R[6], DIST * V.R[10]], // no espaço dele
      // luz do lugar: tom (cor do ambiente) e rebatida do chão; op.camadas controla o custo do pelo
      desenha(luz, chao, op) {
        const R = V.R, r3 = v => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[4] * v[0] + R[5] * v[1] + R[6] * v[2], R[8] * v[0] + R[9] * v[1] + R[10] * v[2]];
        C.desenha(o, {tex, ossos: mexe.ossos, VP: V.VP, olho: api.camera(), camadas: op.camadas, cai: [0, -1, 0], px: 1 / (V.k * V.dpr), cara: {...base, pisca: max(op.pisca, 0), feliz: op.feliz, mira},
          luz: {dir: r3([-.46, .62, .64]), tras: r3([-.80, .35, -.48]), sol: [.27, .265, .25], ceu: [.86, .86, .87], chao: [.74 * chao[0], .70 * chao[1], .69 * chao[2]], borda: [1.25, .86, .62], tom: [luz[0], luz[1], luz[2], 1]}});
      }
    };
    return api;
  }
  return {criar, abre, DIST};
})();

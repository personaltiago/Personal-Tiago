// Camada de roupa para a ilustração parada (cartão da tela inicial e janela do pet): a mesma roupa do jogo, sozinha, em fundo transparente e
// alinhada ponto a ponto ao desenho original, que continua por baixo sem nenhuma mudança. Sai em duas partes, corpo e cabeça, porque o gato e o
// lobo giram a cabeça quando olham para um ponto do cenário: chapéu e óculos precisam girar junto, e a camiseta não.
const AP_PET_CAMADA = (() => {
  'use strict';
  const M = AP_PET_MOTOR, R = AP_PET_ROUPA, K = AP_PET_COSTURA, O = AP_PET_OBJETOS, S = 512, T = 96; // T: folga acima da ilustração, para o pompom e a coroa não serem cortados
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  function recorta(c) { // só o retângulo que tem roupa
    const t = M.tela(S, S + T), g = t.getContext('2d', {willReadFrequently: true}); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, S, S + T).data; let x0 = S, y0 = S + T, x1 = -1, y1 = -1;
    for (let y = 0, i = 3; y < S + T; y++) for (let x = 0; x < S; x++, i += 4) if (d[i] > 5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null; const w = x1 - x0 + 1, h = y1 - y0 + 1, s = M.tela(w, h); s.getContext('2d').drawImage(t, -x0, -y0);
    return {uri: s.toDataURL('image/webp', .9), x: x0 / S, y: (y0 - T) / S, w: w / S, h: h / S};
  }
  // p: {img, rig, chave, usa: {neck, face, head, body}, cor, figuras} → [{parte: 'corpo' | 'cabeca', uri, x, y, w, h}], medidas em 0..1 da ilustração (y pode ser negativo)
  async function gera(p) {
    const c = M.tela(S, S + T), G = AP_PET_GL.criar(c, true), partes = []; if (!G) return partes;
    try {
      const corpo = M.montar(p.img, p.rig), pose = M.poseNova(), v = R.vista(p.chave), r = p.rig, tem = !!K.MODELOS[p.usa.body];
      for (const [parte, lugares] of [['corpo', ['neck']], ['cabeca', ['face', 'head']]]) {
        corpo.pecas = []; let pele = corpo.atlas, pano = true;
        for (const l of lugares) { const id = p.usa[l], f = id && p.figuras.pecas[id]; if (!f) continue; const q = f[v] || f.f, a = R.encaixa(corpo, p.chave, id, {img: await O.carrega(O.webp(q.i)), b: q.b}, p.img); a.cor = rgb(p.cor); a.tex = G.textura(a.img, false); corpo.pecas.push(a); }
        if (parte === 'corpo' && tem) { const t = M.tela(pele.width, pele.height); pele = K.veste(corpo, p.img, p.chave, p.usa.body, p.cor, t); pano = G.textura(t, false); } else if (!corpo.pecas.length) continue;
        M.posar(corpo, pose); G.tamanho(S, S + T, 1); G.limpa(0, 0, 0, 0); G.pet(corpo, G.textura(pele, false), {x: r.meio * S, y: r.chao * S + T, escala: S, vira: r.lado}, pose, undefined, null, null, pano);
        const q = recorta(c); if (q) partes.push({parte, ...q});
      }
      return partes;
    } finally { const e = G.g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
  }
  return {gera};
})();

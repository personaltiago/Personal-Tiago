// Camada de roupa para a ilustração parada (cartão da tela inicial e janela do pet): a mesma roupa do jogo, sozinha, em fundo transparente e
// alinhada ponto a ponto ao desenho original, que continua por baixo sem nenhuma mudança. Sai em duas partes, corpo e cabeça, porque o gato e o
// lobo giram a cabeça quando olham para um ponto do cenário: chapéu e óculos precisam girar junto, e a camiseta não.
const AP_PET_CAMADA = (() => {
  'use strict';
  const M = AP_PET_MOTOR, R = AP_PET_ROUPA, K = AP_PET_COSTURA, N = AP_PET_NOVAS, O = AP_PET_OBJETOS, S = 512, T = 96; // T: folga acima da ilustração, para o pompom e a coroa não serem cortados
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  function recorta(c) { // só o retângulo que tem roupa
    const t = M.tela(S, S + T), g = t.getContext('2d', {willReadFrequently: true}); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, S, S + T).data; let x0 = S, y0 = S + T, x1 = -1, y1 = -1;
    for (let y = 0, i = 3; y < S + T; y++) for (let x = 0; x < S; x++, i += 4) if (d[i] > 5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null; const w = x1 - x0 + 1, h = y1 - y0 + 1, s = M.tela(w, h); s.getContext('2d').drawImage(t, -x0, -y0);
    return {uri: s.toDataURL('image/webp', .9), x: x0 / S, y: (y0 - T) / S, w: w / S, h: h / S};
  }
  // nas outras poses, a ponta de lá do que vai no pescoço termina no contorno do peito: adiante dele, rente à gola, só existe bochecha, e o cachecol deixaria uma lasca nela
  function atePeito(c, pet, chave) {
    if (R.vista(chave) === 'p' || pet.r.v.peito) return c; const r = pet.r, al = pet.moldes.alfa, t = M.tela(S, S + T), g = t.getContext('2d', {willReadFrequently: true}); g.drawImage(c, 0, 0); const x0 = Math.ceil((r.g3[0] + .04) * S), w = S - x0, I = g.getImageData(x0, 0, w, S + T), D = I.data;
    for (let x = 0; x < w; x++) { const px = x + x0 + .5, y = M.linha(r.v.gola, px / S) * S; let f = 0; for (let k = 2; k < 6; k++) f += K.le(al, px, y + S * .01 * k) / 4; f = M.suave(.35, .65, f); for (let j = 0, i = x * 4 + 3; j < S + T; j++, i += w * 4) if (D[i]) { const v = (j + .5 - T - y) / S; D[i] *= M.mistura(f, M.suave(.15, .55, K.le(al, px, j + .5 - T)), M.suave(.012, .030, v)) * M.suave(-.045, -.025, v); } }
    g.putImageData(I, x0, 0); return t;
  }
  // figura da peça, na cor escolhida quando ela tem pano
  async function figura(p, id, v) {
    const f = p.figuras.pecas[id], q = f[v] || f.f, img = await O.carrega(O.webp(q.i)), tom = p.cores && p.cores[id], m = tom && p.figuras.mascaras && p.figuras.mascaras[id], k = m && (m[v] || m.f); if (!k || R.PECA[id].tinge) return {img, b: q.b, h: q.h, rosto: p.figuras.oculos[p.chave]};
    const w = img.naturalWidth, h = img.naturalHeight, t = M.tela(w, h), g = t.getContext('2d', {willReadFrequently: true}); g.drawImage(await O.carrega(O.webp(k.m)), 0, 0, w, h); const mk = g.getImageData(0, 0, w, h).data; g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0); const D = g.getImageData(0, 0, w, h); AP_PET_TINTA.figura(D.data, mk, id, k.t, rgb(tom)); g.putImageData(D, 0, 0); return {img: t, b: q.b};
  }
  // p: {img, rig, chave, usa: {neck, face, head, body, back, feet}, cor (a do aplicativo), cores: {peça: cor escolhida}, figuras} → [{parte: 'corpo' | 'cabeca', uri, x, y, w, h}], medidas em 0..1 da ilustração (y pode ser negativo)
  async function gera(p) {
    const c = M.tela(S, S + T), G = AP_PET_GL.criar(c, true), partes = []; if (!G) return partes;
    try {
      const fecha = (c, parte = 'corpo') => { const q = recorta(c); if (q) partes.push({parte, ...q}); }, corpo = M.montar(p.img, p.rig), pose = M.poseNova(), r = p.rig, tem = !!K.MODELOS[p.usa.body], cores = p.cores || {};
      const novas = p.usa.back || p.usa.feet ? M.tela(S, S + T) : null; if (novas) { const g = novas.getContext('2d', {willReadFrequently: true}); if (p.usa.feet && N.PECAS[p.usa.feet]) g.drawImage(N.meias(corpo, cores[p.usa.feet], p.chave.split('/').slice(0, 2).join('/')), 0, T); if (p.usa.back && N.PECAS[p.usa.back]) g.drawImage(N.capa(corpo, p.chave, cores[p.usa.back], !p.usa.neck && p.usa.body !== 'hoodie'), 0, T); }
      const outra = p.usa.neck && p.chave.split('/').length > 3, aparte = novas || outra; // nas outras poses, o que vai no pescoço cai por cima da pata da frente, que senão esconderia a medalha; com a pata erguida, é ela que fica na frente
      let soma = null; for (const [parte, lugares, so] of [['corpo', aparte ? [] : ['neck'], 1], ...(aparte ? [['corpo', ['neck']]] : []), ['cabeca', ['face', 'head']]]) { // a capa fica por cima da camiseta e por baixo do que vai no pescoço
        corpo.pecas = []; let pele = corpo.atlas, pano = true, faixa = null; const vira = parte === 'cabeca' && p.usa.head === 'band' && !!p.usa.face && R.vista(p.chave) !== 'f'; // na capivara, a haste dos óculos entra por baixo da faixa e as lentes passam na frente dela
        const desenha = (pano, some) => { M.posar(corpo, pose); G.tamanho(S, S + T, 1); G.limpa(0, 0, 0, 0); G.pet(corpo, G.textura(pele, false), {x: r.meio * S, y: r.chao * S + T, escala: S, vira: r.lado}, pose, undefined, some, null, pano); };
        for (const l of vira ? ['head', 'face'] : lugares) { const id = p.usa[l]; if (!id || !p.figuras.pecas[id] || !R.PECA[id]) continue; const a = R.encaixa(corpo, p.chave, id, await figura(p, id, R.vista(p.chave, id)), p.img, p.usa.head === 'band', faixa); a.cor = rgb(cores[id] || p.cor); a.tex = G.textura(a.img, false); corpo.pecas.push(a); if (vira && !faixa) { desenha(true); faixa = M.tela(S, S + T); faixa.getContext('2d').drawImage(c, 0, 0); } }
        if (so && tem) { const t = M.tela(pele.width, pele.height); pele = K.veste(corpo, p.img, p.chave, p.usa.body, p.cor, t, cores[p.usa.body], p.usa.body === 'tank' && !!p.usa.neck); pano = G.textura(t, false); } else if (!corpo.pecas.length) { if (so && novas) { soma = novas; if (!p.usa.neck) fecha(soma); } continue; }
        desenha(pano, outra && !so && !r.ombro && parte === 'corpo' ? k => k !== 'NF' : null);
        if (aparte && parte === 'corpo') { const t = M.tela(S, S + T), g = t.getContext('2d', {willReadFrequently: true}); if (soma) g.drawImage(soma, 0, 0); g.drawImage(outra && !so ? atePeito(c, corpo, p.chave) : c, 0, 0); if (so && novas) g.drawImage(novas, 0, 0); soma = t; if (!so || !p.usa.neck) fecha(soma); continue; }
        fecha(c, parte);
      }
      return partes;
    } finally { const e = G.g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
  }
  return {gera};
})();

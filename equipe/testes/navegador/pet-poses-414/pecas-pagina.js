// Roda dentro da página (cena `pecas`): mede a medalha, o halter e o cachecol desenhados num molde de pose. LISO é o mesmo motor com a estampa desligada: a diferença entre os dois é o halter que aparece.
window.pecasNoMolde = async (k, uri) => {
  const J = AP_PET_BRINCAR, n = 512, img = await J.carrega(uri), rig = J.rigs[k], adulta = k.startsWith('capybara/adult'), filhote = k.startsWith('capybara/baby');
  const camada = async (usa, M = J) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', {willReadFrequently: true}); for (const q of await M.camada.gera({img, rig, chave: k, usa, cor: '#b5ed43', cores: {}, figuras: J.figuras})) g.drawImage(await J.carrega(q.uri), q.x * n, q.y * n, q.w * n, q.h * n); return g.getImageData(0, 0, n, n).data; };
  // medalha: pontos dourados sobre a área da medalha inteira, no tamanho do colarinho do molde
  let D = await camada({neck: 'medal'}), ouro = 0; for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 200 && D[i] > 110 && D[i] - D[i + 2] > 60 && D[i] > D[i + 1] * 1.08) ouro++;
  const s = rig.g3[2] * (filhote ? .8 : 1) * n, medalha = +(ouro / (s * s) / .193).toFixed(2);
  // halter: inteiro tem a proporção e o preenchimento do desenho original (19,2 por 13,5; .34 a .38 do quadrado da largura)
  const halter = async body => { const [A, B] = [await camada({body}), await camada({body}, LISO)]; const m = new Uint8Array(n * n); for (let i = 0; i < m.length; i++) m[i] = Math.abs(A[i * 4] - B[i * 4]) + Math.abs(A[i * 4 + 1] - B[i * 4 + 1]) + Math.abs(A[i * 4 + 2] - B[i * 4 + 2]) > 90 ? 1 : 0;
    let a = 0, x0 = n, x1 = 0, y0 = n, y1 = 0; for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; if (!m[i] || m[i - 1] + m[i + 1] + m[i - n] + m[i + n] + m[i - n - 1] + m[i - n + 1] + m[i + n - 1] + m[i + n + 1] < 3) continue; /* ponto solto é ruído da compressão */ a++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (a < 8) return {nada: true}; const w = x1 - x0 + 1, h = y1 - y0 + 1, forma = w / h, cheio = a / (w * w); return {w, h, forma: +forma.toFixed(2), cheio: +cheio.toFixed(3), inteiro: w > 26 && forma > 1.4 && forma < 1.65 && cheio > .333 && cheio < .40}; };
  // cachecol: colunas finas depois do peito são lasca na bochecha; cortado no contorno, ele acaba de uma vez
  D = await camada({neck: 'scarf'}); let lasca = 0; for (let x = Math.ceil((rig.g3[0] + .08) * n); x < n; x++) { let t = 0; for (let y = 0; y < n; y++) if (D[(y * n + x) * 4 + 3] > 70 && D[(y * n + x) * 4 + 1] > 60) t++; if (t && t < 10) lasca++; }
  return {medalha, camiseta: await halter('shirt'), regata: await halter('tank'), lasca};
};

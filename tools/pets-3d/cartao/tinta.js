// Troca a cor do pano numa figura pronta: miniatura da loja e roupa do cartão da tela inicial. A máscara (dados/roupas.json) diz ponto a ponto o que é pano (vermelho) e o que é desenho ou vivo por cima dele (verde); pompom, fio, metal e sombra não têm máscara e ficam como estão.
// O que é desenho segue a regra da roupa em 3D (motor/traje.js e corpo.js): estampa branca escurece no pano claro, vivo escuro clareia no pano escuro, e a marca do boné não some no boné claro.
const AP_PET_TINTA = (() => {
  'use strict';
  const luz = c => c[0] * .30 + c[1] * .59 + c[2] * .11, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), CLARO = [.914, .890, .839], ESCURO = [.169, .176, .188];
  // o que acontece com o desenho de cada peça, conforme a cor: devolve a cor dele, ou nada se ele fica como está
  const RISCO = {
    cap: (c, l) => l > .62 ? ESCURO : c, shirt: (c, l) => l < .30 ? CLARO : null, tank: (c, l) => l < .30 ? CLARO : null,
    cape: (c, l) => l > .70 ? [c[0] * .52, c[1] * .58, c[2] * .70] : null, bandana: (c, l) => l > .70 ? [c[0] * .52, c[1] * .58, c[2] * .70] : null, bowtie: (c, l) => l > .70 ? [c[0] * .52, c[1] * .58, c[2] * .70] : null, beanie: (c, l) => l > .70 ? [c[0] * .70, c[1] * .68, c[2] * .65] : null
  };
  // d: pontos RGBA da figura e m: os da máscara, do mesmo tamanho; de: cor do pano na figura (#hex); para: cor escolhida, de 0 a 1
  function figura(d, m, id, de, para) {
    const t = hex(de), l0 = luz(t), risco = RISCO[id] && RISCO[id](para, luz(para));
    for (let o = 0; o < d.length; o += 4) {
      const g = m[o + 1] / 255, r = Math.max(0, m[o] / 255 - (risco ? g : 0)); if (!d[o + 3] || r + g < .02) continue; const c = [d[o] / 255, d[o + 1] / 255, d[o + 2] / 255], L = luz(c), s = Math.min(1.25, L / l0), k = .80 + .20 * Math.min(1.2, L / .165);
      for (let j = 0; j < 3; j++) { const pano = s * para[j] + .35 * (c[j] - s * t[j]); let v = c[j] + r * (pano - c[j]); if (risco) v += g * (risco[j] * (id === 'cap' ? s : k) - v); d[o + j] = Math.max(0, Math.min(255, Math.round(v * 255))); }
    }
  }
  return {figura, luz, CLARO, ESCURO};
})();
if (typeof module !== 'undefined') module.exports = AP_PET_TINTA;

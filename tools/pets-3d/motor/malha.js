// A malha guardada para viajar: cada número vai como diferença para o do vértice anterior, com os componentes e os bytes separados.
// Comprime 27% melhor que a malha crua e volta igual, byte por byte. Quem guarda é o app/empacota.cjs; quem desfaz é o palco.js.
const AP_PET_MALHA = (() => {
  'use strict';
  // campo: [componentes por vértice, separados?]. O que não está aqui (ossos e pesos) comprime melhor cru
  const MODO = {pos: [3, 1], uv: [2, 0], nor: [3, 1], cb: [3, 1], ext: [4, 1], aux: [4, 1], gpos: [3, 1], gnor: [3, 1], gdir: [3, 0], guv: [2, 1], gpes: [4, 1], gext: [4, 1], gf: [3, 1], f: [1, 0]}, BYTES = {'|u1': 1, '|i1': 1, '<u2': 2, '<i2': 2};
  // campos: os da ficha; de: a malha inteira. guarda = true transforma, false desfaz
  function passa(campos, de, guarda) {
    const r = de.slice(); for (const [k, {t, o, q}] of Object.entries(campos)) { const [c, separa] = MODO[k] || [], b = BYTES[t], n = q / c; if (!c || !b) continue;
      const v = new Uint16Array(q), onde = i => separa ? i % c * n + (i / c | 0) : i;
      if (guarda) for (let i = 0; i < q; i++) { v[i] = b === 2 ? de[o + i * 2] | de[o + i * 2 + 1] << 8 : de[o + i]; const d = v[i] - (i < c ? 0 : v[i - c]), j = onde(i); if (b === 1) r[o + j] = d; else { const s = d << 16 >> 16, z = s << 1 ^ s >> 15; r[o + j] = z; r[o + q + j] = z >> 8; } }
      else for (let i = 0; i < q; i++) { const j = onde(i), z = b === 1 ? de[o + j] : de[o + j] | de[o + q + j] << 8; v[i] = (i < c ? 0 : v[i - c]) + (b === 1 ? z : z >> 1 ^ -(z & 1)); if (b === 1) r[o + i] = v[i]; else { r[o + i * 2] = v[i]; r[o + i * 2 + 1] = v[i] >> 8; } } }
    return r;
  }
  return {guarda: (campos, malha) => passa(campos, malha, true), desfaz: (campos, malha) => passa(campos, malha, false)};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_MALHA;

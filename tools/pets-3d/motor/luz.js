// Câmera e luz. Vetores das matrizes por coluna, como o WebGL espera.
const AP_PET_LUZ = (() => {
  'use strict';
  const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; };
  // giro e altura em graus em volta de `alvo`; `alto` = quanto cabe na vertical na distância do alvo; prop = largura / altura da tela
  // desloca: a lente corre para o lado e para cima (em meias telas), para a mesma câmera servir a qualquer recorte da ilustração; perto e longe: faixa de profundidade em volta do alvo
  function camera({giro, altura, alvo, alto, dist = 16, prop = 1, desloca = [0, 0], perto = 9, longe = 12}) {
    const y = giro * Math.PI / 180, x = altura * Math.PI / 180, cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), R = new Float32Array([cy, sx * sy, -cx * sy, 0, 0, cx, sx, 0, sy, -sx * cy, cx * cy, 0, 0, 0, 0, 1]);
    const V = mul(R, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -alvo[0], -alvo[1], -alvo[2], 1])), n = Math.max(1, dist - perto), f = dist + longe, k = 2 * dist / alto, P = new Float32Array([k / prop, 0, 0, 0, 0, k, 0, 0, -desloca[0], -desloca[1], -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]), T = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -dist, 1]);
    return {R, VP: mul(P, mul(T, V)), olho: [alvo[0] + dist * R[2], alvo[1] + dist * R[6], alvo[2] + dist * R[10]]};
  }
  const vira = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[4] * v[0] + R[5] * v[1] + R[6] * v[2], R[8] * v[0] + R[9] * v[1] + R[10] * v[2]], um = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  // luz do estúdio presa a quem olha: sol quente alto, da esquerda e um pouco atrás; preenchimento frio e macio pela frente
  function de(cam, muda) { const o = {sol: [-.74, .66, .10], corSol: [1.42, 1.13, .76], macio: 3.2, frente: [.30, .22, .93], corFrente: [.44, .43, .43], ceu: [.44, .47, .56], chao: [.33, .275, .255], tom: [1, 1, 1, 1], ...(muda || {})}; return {sol: {dir: vira(cam.R, um(o.sol)), cor: o.corSol, macio: o.macio}, frente: {dir: vira(cam.R, um(o.frente)), cor: o.corFrente}, ceu: o.ceu, chao: o.chao, tom: o.tom}; }
  return {camera, de, mul, vira};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_LUZ;

'use strict';
// Luz das casinhas: para cada ponto da malha, quanto do céu ele enxerga (traçado de raios, feito aqui uma vez). É o que deixa o lado de dentro escuro e assenta uma telha na outra.
// Grava dados/casinhas.json: {id: um caractere por ponto, 0 a 63}. Refazer sempre que motor/casinha.js mudar:  node tools/pets-3d/arte/casinhas.cjs [id ...]
const fs = require('node:fs'), path = require('node:path'), {Worker, isMainThread, parentPort, workerData} = require('node:worker_threads');
const CS = require('../motor/casinha.js'), SAIDA = path.join(__dirname, '../dados/casinhas.json'), LETRAS = CS.LETRAS, RAIOS = 160, LONGE = 7;

// árvore de caixas: cada nó guarda a caixa e, na folha, até quatro triângulos
function arvore(p, f) {
  const n = f.length / 3, c = new Float32Array(n * 3), L = Uint32Array.from({length: n}, (_, i) => i), cx = [], filhos = []; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) c[i * 3 + j] = (p[f[i * 3] * 3 + j] + p[f[i * 3 + 1] * 3 + j] + p[f[i * 3 + 2] * 3 + j]) / 3;
  const faz = (a, b) => { const k = filhos.length; filhos.push(null); const m = [1e9, 1e9, 1e9], M = [-1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (let v = 0; v < 3; v++) for (let j = 0; j < 3; j++) { const x = p[f[L[i] * 3 + v] * 3 + j]; m[j] = Math.min(m[j], x); M[j] = Math.max(M[j], x); } cx.push(m, M); if (b - a <= 4) { filhos[k] = [-1, a, b]; return k; }
    const d = M.map((v, j) => v - m[j]), e = d.indexOf(Math.max(...d)), s = L.slice(a, b).sort((q, r) => c[q * 3 + e] - c[r * 3 + e]); L.set(s, a); const h = (a + b) >> 1, l = faz(a, h), r = faz(h, b); filhos[k] = [l, r, 0]; return k; }; faz(0, n);
  const pilha = new Int32Array(64); return (o, d, longe) => { // true se bate em alguma coisa até `longe`
    let t = 0; pilha[t++] = 0; const i0 = 1 / d[0], i1 = 1 / d[1], i2 = 1 / d[2]; while (t) { const k = pilha[--t], m = cx[k * 2], M = cx[k * 2 + 1]; const ax = (m[0] - o[0]) * i0, bx = (M[0] - o[0]) * i0, ay = (m[1] - o[1]) * i1, by = (M[1] - o[1]) * i1, az = (m[2] - o[2]) * i2, bz = (M[2] - o[2]) * i2, t0 = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), 0), t1 = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz), longe); if (t0 > t1) continue; const q = filhos[k]; if (q[0] >= 0) { pilha[t++] = q[0]; pilha[t++] = q[1]; continue; }
      for (let i = q[1]; i < q[2]; i++) { const a = f[L[i] * 3] * 3, b = f[L[i] * 3 + 1] * 3, g = f[L[i] * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[g] - p[a], vy = p[g + 1] - p[a + 1], vz = p[g + 2] - p[a + 2], hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx, det = ux * hx + uy * hy + uz * hz; if (Math.abs(det) < 1e-10) continue; const iv = 1 / det, sx = o[0] - p[a], sy = o[1] - p[a + 1], sz = o[2] - p[a + 2], w = (sx * hx + sy * hy + sz * hz) * iv; if (w < 0 || w > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, z = (d[0] * qx + d[1] * qy + d[2] * qz) * iv; if (z < 0 || w + z > 1) continue; const r = (vx * qx + vy * qy + vz * qz) * iv; if (r > 1e-4 && r < longe) return true; } } return false; };
}
function assa(id) {
  const m = CS.monta(id), miuda = i => (m.miudas || []).some(([a, b]) => i >= a && i < b), bate = arvore(m.p, m.f.filter((_, i) => !miuda(i))), s = []; const dirs = Array.from({length: RAIOS}, (_, i) => { const r = Math.sqrt((i + .5) / RAIOS), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
  for (let i = 0; i < m.n; i++) { const p = [0, 1, 2].map(j => m.p[i * 3 + j]), n = [0, 1, 2].map(j => m.nor[i * 3 + j]), l = Math.hypot(...n) || 1, N = n.map(v => v / l), u = Math.abs(N[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = [u[1] * N[2] - u[2] * N[1], u[2] * N[0] - u[0] * N[2], u[0] * N[1] - u[1] * N[0]], lx = Math.hypot(...x), X = x.map(v => v / lx), Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]], o = p.map((v, j) => v + N[j] * .022); let c = 0;
    for (const q of dirs) { const d = [0, 1, 2].map(j => X[j] * q[0] + Y[j] * q[1] + N[j] * q[2] || 1e-7); const chao = d[1] < 0 ? -o[1] / d[1] : 1e9; if (bate(o, d, Math.min(LONGE, chao))) continue; c += chao < LONGE ? .75 : 1; } // o gramado devolve um pouco menos de luz do que o céu
    s.push(LETRAS[Math.round(Math.sqrt(c / RAIOS) * 63)]); } // guardado em raiz: mais degraus no escuro, onde o olho nota
  return s.join('');
}
module.exports = {assa, SAIDA};
if (require.main === module || !isMainThread) {
  if (!isMainThread) parentPort.postMessage([workerData, assa(workerData)]);
  else { const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CS.CASINHAS), o = fs.existsSync(SAIDA) ? JSON.parse(fs.readFileSync(SAIDA, 'utf8')) : {}; let falta = ids.length; for (const id of ids) new Worker(__filename, {workerData: id}).on('message', ([id, t]) => { o[id] = t; console.log(id, t.length, 'pontos'); if (!--falta) { const q = {}; for (const k of Object.keys(CS.CASINHAS)) if (o[k]) q[k] = o[k]; fs.writeFileSync(SAIDA, JSON.stringify(q, null, 1) + '\n'); } }).on('error', e => { throw e; }); }
}

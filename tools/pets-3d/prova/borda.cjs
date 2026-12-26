// Beira do gramado, sem navegador: chamado de um lado para o outro, sem tempo de chegar, quanto o meio do corpo passa da linha até onde ele anda.
//   node prova/borda.cjs [corpo] [voltas] [semente]        nove corpos × seis ambientes e o estúdio, com as barras cobrindo pouco, muito e na tela baixa; 9 chamados por volta, metade para fora do gramado
// A linha já deixa sobra: a freada pode passar dela em .25 (no estúdio, .28 do corpo), e é com esse tanto a mais que o encaixe.cjs confere as patas acima da barra. O limite aqui é isso mais .10.
// Para saber se enxerga: sem o freio da beira (lugar.sobra devolvendo sempre 9), passa até 1,8 e reprova.
const fs = require('fs'), path = require('path'); globalThis.AP_PET_MEXE = require('../motor/mexe.js'); const L = globalThis.AP_PET_LUGAR = require('../motor/lugar.js'), A = require('../motor/alma.js'), CM = require('../motor/comida.js'), B = path.join(__dirname, '../dados/corpos');
const [SO = '', VOLTAS = 40, SEM = 1] = process.argv.slice(2), {hypot, max} = Math;
const TY = {'<f4': Float32Array, '|u1': Uint8Array, '<u2': Uint16Array, '<i2': Int16Array, '|i1': Int8Array}, corpo = n => { const H = JSON.parse(fs.readFileSync(path.join(B, n + '.json'))), b = new Uint8Array(fs.readFileSync(path.join(B, n + '.bin'))).buffer, m = {...H, campos: {}}; for (const [k, w] of Object.entries(H.campos)) m.campos[k] = new TY[w.t](b, w.o, w.q); return m; };
const BARRAS = [[.80], [.852], [.872], [.905], [9], [.856, .502], [.878, .391], [.887, .317]]; // até que linha da ilustração a barra de baixo deixa ver e, na tela baixa, quanto cabe entre as barras
let falhas = 0, total = 0, chamados = 0;
for (const n of fs.readdirSync(B).filter(f => /\.json$/.test(f)).map(f => f.slice(0, -5)).filter(n => n.startsWith(SO))) {
  const m = corpo(n), fase = n.split('_')[1], T = A.TEMPER[m.especie], piores = []; let s = +SEM * 7919 + n.length; const sorte = () => ((s = (s * 48271) % 2147483647) / 2147483647), entre = (a, b) => a + (b - a) * sorte();
  for (const id of [null, ...Object.keys(L.CASAS)]) { let pior = [0, ''];
    for (let v = 0; v < +VOLTAS; v++) { const lugar = id ? L.casa(id, m.especie, fase) : L.estudio(5.2, T.corpo), al = A.criar(AP_PET_MEXE.criar(m), {especie: m.especie, lugar, sorte, comidas: CM.COMIDAS}), S = al.S, vb = BARRAS[v % BARRAS.length]; if (id) lugar.vista(...vb); [S.x, S.z] = lugar.ponto(entre); S.psi = entre(-3.1, 3.1); al.arruma();
      const roda = seg => { for (let i = 0; i < seg * 60; i++) { al.passa(1 / 60); al.eventos(); const [x, z] = lugar.dentro(S.x, S.z), d = hypot(x - S.x, z - S.z); if (d > pior[0]) pior = [d, `a ${S.v.toFixed(1)} por segundo, em ${S.estado}, ${[S.x, S.z].map(q => q.toFixed(1))}, barra ${vb}`]; } };
      roda(entre(.2, 3)); for (const p of [[2.2, 1.5], [-2.4, 1.2], [90, 0], ...Array.from({length: 6}, () => [entre(-9, 9), entre(-9, 9)])]) { al.vaiPara(...p); chamados++; roda(entre(.4, 3.5)); } }
    const teto = (id ? .25 : .28 * T.corpo) + .10; total++; if (pior[0] > teto) { falhas++; console.log(`  FALHOU ${n} ${id || 'estudio'}: passou ${pior[0].toFixed(2)} da linha (limite ${teto.toFixed(2)}), ${pior[1]}`); } piores.push([pior[0], id || 'estudio']); }
  const casas = piores.filter(p => p[1] !== 'estudio'); console.log(`${n}: passa da linha até ${max(...casas.map(p => p[0])).toFixed(2)} nos ambientes e ${piores[0][0].toFixed(2)} no estúdio`); }
console.log(`${chamados} chamados · ` + (falhas ? `${falhas} falha(s) em ${total}` : `${total}/${total} certas`)); process.exit(falhas ? 1 : 0);

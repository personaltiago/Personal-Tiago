// Bola parada em todo o gramado, sem navegador: em cada ponto (com as beiras e os cantos), o pet chega, morde ou empurra, traz e entrega, sem ficar encostado na beira?
//   node prova/beira.cjs [corpo ou -] [distância entre pontos, em centésimos da ilustração] [ball,basket,beach,yarn] [saídas por ponto]
// O gramado é medido com as barras cobrindo pouco (celular em pé) e muito (deitado, e deitado com a barra do navegador). Antes da correção, ele travava abaixado em 131 de 57.528 casos.
// No fim, a pessoa toca na beira de baixo com a bola já na boca dele e gira o celular: o lugar combinado sai da área, e ele tem de entregar mesmo assim.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'); globalThis.AP_PET_MEXE = require('../motor/mexe.js');
const L = globalThis.AP_PET_LUGAR = require('../motor/lugar.js'), A = require('../motor/alma.js'), B = require('../motor/bola.js'), BOLAS = require('../motor/brinquedo.js').BOLAS;
const TY = {'<f4': Float32Array, '|u1': Uint8Array, '<u2': Uint16Array, '<i2': Int16Array, '|i1': Int8Array}, corpo = n => { const H = JSON.parse(fs.readFileSync(path.join(R, 'dados/corpos', n + '.json'))), b = new Uint8Array(fs.readFileSync(path.join(R, 'dados/corpos', n + '.bin'))).buffer, m = {...H, campos: {}}; for (const [k, w] of Object.entries(H.campos)) m.campos[k] = new TY[w.t](b, w.o, w.q); return m; };
const [, , SO = '-', PASSO = '3.6', TIPOS = 'ball,basket,beach,yarn', SAIDAS = '4'] = process.argv, BARRA = [[.852], [.872], [.905], [.856, .502], [.887, .317]], DT = 1 / 30, LIMITE = 45; // BARRA: até que linha da ilustração a barra de baixo deixa ver e, na tela baixa, quanto cabe entre as duas (667 × 375, 844 × 390, 390 × 844, 568 × 320 e 800 × 280)
const NOVE = fs.readdirSync(path.join(R, 'dados/corpos')).filter(f => /\.json$/.test(f)).map(f => f.slice(0, -5)).filter(n => SO === '-' || n === SO); let total = 0, presas = 0;

for (const n of NOVE) for (const tipo of TIPOS.split(',')) {
  const m = corpo(n), fase = n.split('_')[1], T = []; let encosta = 0, foi = 0, ruim = 0, s = 7; const sorte = () => ((s = (s * 48271) % 2147483647) / 2147483647), entre = (a, b) => a + (b - a) * sorte();
  for (const id of Object.keys(L.CASAS)) for (const vb of BARRA) {
    const lugar = L.casa(id, m.especie, fase), pontos = [], k = PASSO / 100; lugar.vista(...vb);
    for (let u = .05; u < 1.45; u += k) for (let v = .58; v < .93; v += k) { const [x, z] = lugar.noMundo(u, v), b = {x, z, vx: 0, vz: 0, r: BOLAS[tipo].raio}; lugar.prende(b); if (!pontos.some(p => Math.hypot(p[0] - b.x, p[1] - b.z) < .18)) pontos.push([b.x, b.z]); }
    for (const [bx, bz] of pontos) for (let q = 0; q < +SAIDAS; q++) { // sai de onde entrega, de cima da bola, da beira de baixo e de lugares sorteados
      const bi = AP_PET_MEXE.criar(m), al = A.criar(bi, {especie: m.especie, lugar, sorte}), b = B.criar(), e = lugar.entrega(), p = lugar.dentro(...(q === 0 ? [e.x, e.z] : q === 1 ? [bx + entre(-.75, .75), bz - entre(1, 2)] : q === 2 ? lugar.noMundo(.62, .99) : lugar.ponto(entre))); let t = 0, ok = false, bate = 0, preso = 0, mais = 0;
      b.vira(tipo, BOLAS[tipo]); Object.assign(b, {tem: true, x: bx, z: bz, y: b.r, parada: true}); Object.assign(al.S, {x: p[0], z: p[1], psi: entre(-2.5, 2.5)}); const de = [p[0], p[1], al.S.psi]; al.brinca(b);
      while (t < LIMITE && !ok) { al.passa(DT); b.passa(DT, lugar, al.corpo); t += DT; preso = al.S.bateu > bate && Math.abs(al.S.v) < .05 && Math.abs(al.S.w) < .08 ? preso + DT : 0; bate = al.S.bateu; mais = Math.max(mais, preso); for (const x of al.eventos()) if (x.nome === 'trouxe') ok = true; }
      foi++; encosta = Math.max(encosta, mais); if (ok && mais < 1.5) T.push(t); else if (++ruim < 4) console.log(`  FALHOU ${n}, ${id}, ${tipo}, barra ${vb}: bola em ${bx.toFixed(2)}, ${bz.toFixed(2)}; saiu de ${de.map(v => v.toFixed(2)).join(', ')}; ficou em ${al.S.estado}/${al.jogo.em}, ${al.jogo.vezes} tentativas, ${mais.toFixed(1)} s encostado na beira`); }
  }
  let girou = 0; for (const id of Object.keys(L.CASAS)) for (let q = 0; q < 8; q++) {
    const lugar = L.casa(id, m.especie, fase); lugar.vista(q % 2 ? .852 : .91); const bi = AP_PET_MEXE.criar(m), al = A.criar(bi, {especie: m.especie, lugar, sorte}), b = B.criar(), p = lugar.ponto(entre), o = lugar.ponto(entre); let t = 0, ok = false, fez = false;
    b.vira(tipo, BOLAS[tipo]); Object.assign(al.S, {x: o[0], z: o[1], psi: entre(-2.5, 2.5)}); Object.assign(b, {tem: true, x: p[0], z: p[1], y: b.r, parada: true}); lugar.prende(b); al.brinca(b); const anda = () => { al.passa(DT); b.passa(DT, lugar, al.corpo); t += DT; };
    while (t < 60 && !ok) { anda(); for (const x of al.eventos()) { if (x.nome === 'trouxe') ok = true; if (x.nome === 'jogo' && x.em === 'traz' && !fez) { fez = true; al.vaiPara(...lugar.noMundo(entre(.1, 1.2), .99)); for (let i = 0; i < 12; i++) anda(); lugar.vista(q % 2 ? .91 : .852); al.arruma(); } } }
    foi++; if (ok) girou++; else if (++ruim < 4) console.log(`  FALHOU ${n}, ${id}, ${tipo}: girado trazendo, ficou em ${al.S.estado}/${al.jogo.em}`); }
  T.sort((a, b) => a - b); total += foi; presas += ruim; console.log(`${ruim ? '  FALHOU ' : '  certo  '}${n}, ${tipo}: trouxe ${foi - ruim} de ${foi}  [mediana ${(T[T.length >> 1] || 0).toFixed(1)} s, mais longa ${(T.at(-1) || 0).toFixed(1)} s; girado trazendo ${girou} de 48; encostado na beira no máximo ${encosta.toFixed(1)} s]`);
}
console.log(`beira: ${total - presas} de ${total}`); process.exit(presas ? 1 : 0);

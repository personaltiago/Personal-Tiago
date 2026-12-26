// Cantos para dentro do gramado, sem navegador: o caminho reto até o dedo, a bola ou o lugar tocado sai da grama. Ele contorna, ou fica encostado na beira sem sair do lugar?
//   node prova/quina.cjs [corpo ou -] [vezes por situação] [semente]
// Acha sozinho esses cantos em cada ambiente e sorteia o pet e o destino em volta deles, e também no gramado inteiro, com as barras cobrindo pouco, muito e na tela baixa. Antes da correção, ele ficava até 28 s encostado.
// Prazo para chegar: o tempo de correr a distância, mais 8 s com o dedo e 10 s com o toque (medido: até 6,1 e 7,9). Eram 16 s fixos: folgados num trajeto curto e justos demais na maior travessia do gramado, em que a capivara filhote leva 16,3 s correndo o tempo todo.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'); globalThis.AP_PET_MEXE = require('../motor/mexe.js');
const L = globalThis.AP_PET_LUGAR = require('../motor/lugar.js'), A = require('../motor/alma.js'), B = require('../motor/bola.js'), BOLAS = require('../motor/brinquedo.js').BOLAS;
const TY = {'<f4': Float32Array, '|u1': Uint8Array, '<u2': Uint16Array, '<i2': Int16Array, '|i1': Int8Array}, corpo = n => { const H = JSON.parse(fs.readFileSync(path.join(R, 'dados/corpos', n + '.json'))), b = new Uint8Array(fs.readFileSync(path.join(R, 'dados/corpos', n + '.bin'))).buffer, m = {...H, campos: {}}; for (const [k, w] of Object.entries(H.campos)) m.campos[k] = new TY[w.t](b, w.o, w.q); return m; };
const [, , SO = '-', VEZES = '60', SEMENTE = '1'] = process.argv, BARRA = [[.852], [.872], [.905], [.856, .502], [.887, .317]], DT = 1 / 30, PARADO = 1.5;
// canto para dentro: a beira esquerda anda para dentro do gramado e depois anda menos (ou volta); a direita, o contrário
const QUINAS = []; for (const [id, c] of Object.entries(L.CASAS)) for (const [lado, sinal] of [[1, 1], [2, -1]]) for (let i = 1; i < c.area.length - 1; i++) { const k = (a, b) => sinal * (c.area[b][lado] - c.area[a][lado]) / (c.area[b][0] - c.area[a][0]); if (k(i - 1, i) > k(i, i + 1) + .01) QUINAS.push({id, u: c.area[i][lado], v: c.area[i][0]}); }
const ONDE = [...QUINAS.map(q => ({...q, du: .2, dv: .1})), ...Object.keys(L.CASAS).map(id => ({id, u: .75, v: .75, du: .75, dv: .2}))];
console.log('cantos para dentro:', QUINAS.map(q => `${L.CASAS[q.id].nome} (${q.u.toFixed(2)}, ${q.v.toFixed(2)})`).join(', '));

let total = 0, falhas = 0; const confere = (ok, t) => { total++; if (!ok) { falhas++; if (falhas < 25) console.log('  FALHOU', t); } };
for (const n of fs.readdirSync(path.join(R, 'dados/corpos')).filter(f => /\.json$/.test(f)).map(f => f.slice(0, -5)).filter(n => SO === '-' || n.startsWith(SO))) {
  const m = corpo(n), fase = n.split('_')[1]; let s = SEMENTE * 7919 + n.length * 17; const sorte = () => ((s = (s * 48271) % 2147483647) / 2147483647), entre = (a, b) => a + (b - a) * sorte(), pior = {}, demora = {};
  // com a casinha no meio, o caminho é o que passa pela quina dela, e mais uma parada para virar (4 s); sem ela, a linha reta de sempre
  const corre = (c, v = c.al.VC, p = c.p) => { const l = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), q = c.lugar.quina && c.lugar.quina(.5), reto = l(p, c.dentro), cruza = q && Array.from({length: 19}, (_, i) => (i + 1) / 20).some(k => c.lugar.ocupa(p[0] + (c.dentro[0] - p[0]) * k, p[1] + (c.dentro[1] - p[1]) * k, -.1)); return cruza ? (l(p, q) + l(q, c.dentro)) / v + 4 : reto / v; };
  // cada situação: começa, diz se chegou, e em quanto tempo tem de chegar
  const CASOS = {
    'dedo parado': {faz: c => c.dedo = () => c.d, chegou: c => c.junto(), ate: c => 8 + corre(c)},
    'dedo passeando': {faz: c => { const de = c.sorteia(), v = entre(.9, 2.6), l = Math.hypot(c.d[0] - de[0], c.d[1] - de[1]); c.dedo = t => { const k = Math.min(1, t * v / (l || 1)); return [de[0] + (c.d[0] - de[0]) * k, de[1] + (c.d[1] - de[1]) * k]; }; c.anda = l / v; c.de = c.lugar.dentro(...de); }, chegou: (c, t) => t > c.anda && c.junto(), ate: c => c.anda + 8 + Math.max(corre(c), c.lugar.quina && c.lugar.quina() ? corre(c, c.al.VC, c.de) : 0) /* o dedo pode levá-lo para o outro lado da casinha e passar por trás dela */},
    'toque no gramado': {faz: c => c.al.vaiPara(...c.dentro), chegou: c => Math.hypot(c.al.S.x - c.dentro[0], c.al.S.z - c.dentro[1]) < .7, ate: c => 10 + corre(c)},
    'bola na boca, toque em outro lugar': {faz: c => { c.poe('ball', ...c.p); c.ate(30, () => c.al.jogo.em === 'traz'); c.al.vaiPara(...c.d); c.jogou = c.al.S.trouxe; }, chegou: c => c.al.S.trouxe > c.jogou, ate: c => { const reto = Math.hypot(c.dentro[0] - c.p[0], c.dentro[1] - c.p[1]) / c.al.VB; return 18 + corre(c, c.al.VB) - reto; }},
    ...Object.fromEntries(Object.keys(BOLAS).map(k => ['busca: ' + k, {faz: c => { c.poe(k, ...c.d); c.jogou = 0; }, chegou: c => c.al.S.trouxe > 0, ate: 40}]))
  };
  for (const [nome, C] of Object.entries(CASOS)) { let maior = 0, tempo = 0; for (const o of ONDE) for (let i = 0; i < +VEZES; i++) {
    const lugar = L.casa(o.id, m.especie, fase), s0 = s; lugar.vista(...BARRA[i % 5]); const bi = AP_PET_MEXE.criar(m), al = A.criar(bi, {especie: m.especie, lugar, sorte}), b = B.criar(), sorteia = () => lugar.noMundo(o.u + entre(-o.du, o.du), o.v + entre(-o.dv, o.dv)), p = lugar.dentro(...sorteia()), d = sorteia();
    const c = {al, b, lugar, p, d, dentro: lugar.dentro(...d), sorteia, passa() { al.passa(DT); b.passa(DT, lugar, al.corpo); }, ate(q, f) { for (let t = 0; t < q && !f(); t += DT) c.passa(); }, poe(k, x, z) { b.vira(k, BOLAS[k]); Object.assign(b, {tem: true, x, z, y: BOLAS[k].raio, parada: true}); lugar.prende(b); al.brinca(b); },
      junto: () => !al.S.v && Math.hypot(al.S.x - d[0], al.S.z - d[1]) < al.T.corpo + 1.25 + Math.hypot(c.dentro[0] - d[0], c.dentro[1] - d[1])}; // o dedo pode parar fora do gramado: aí ele vai até onde a grama deixa
    Object.assign(al.S, {x: p[0], z: p[1], psi: entre(-Math.PI, Math.PI)}); al.livre(true); C.faz(c); const ate = typeof C.ate === 'function' ? C.ate(c) : C.ate; let t = 0, bate = al.S.bateu, preso = 0, mais = 0, perto = 0;
    for (; t < ate && !(C.chegou(c, t) && (perto += DT) > .3); t += DT) { if (c.dedo) { const w = c.dedo(t); al.segue([w[0], 0, w[1]]); } c.passa(); preso = al.S.bateu > bate && Math.abs(al.S.v) < .05 && Math.abs(al.S.w) < .08 ? preso + DT : 0; bate = al.S.bateu; mais = Math.max(mais, preso); }
    const onde = `${n}, ${o.id}, ${nome}, barra ${BARRA[i % 5].join('/')}, semente ${s0}: de ${p.map(v => v.toFixed(1))} para ${d.map(v => v.toFixed(1))}`; confere(t < ate, `${onde}: não chegou em ${ate.toFixed(0)} s, ficou em ${al.S.x.toFixed(1)},${al.S.z.toFixed(1)} (${al.S.estado} ${al.jogo.em})`); confere(mais < PARADO, `${onde}: ${mais.toFixed(1)} s encostado na beira`); maior = Math.max(maior, mais); tempo = Math.max(tempo, t); } pior[nome] = maior; demora[nome] = tempo; }
  console.log(`${n}: ${ONDE.length * VEZES} vezes em cada situação · encostado no máximo ${Math.max(...Object.values(pior)).toFixed(1)} s · mais demorado: ${Object.entries(demora).map(([k, v]) => `${k} ${v.toFixed(0)} s`).join(', ')}`);
}
console.log(falhas ? falhas + ' falha(s) em ' + total : total + '/' + total + ' certas'); process.exit(falhas ? 1 : 0);

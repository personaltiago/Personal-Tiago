// A cabeça para a bola, sem navegador. (1) As esferas do motor (crânio, focinho e a nuca da capivara adulta) acompanham a malha de cada corpo; (2) jogando perto dele, a bola quica no rosto e não passa por dentro.
//   node prova/cabeca.cjs [corpo] [jogadas por lugar] [semente] [ball|basket|beach|yarn]        nove corpos × seis ambientes e o estúdio
// Antes a cabeça não segurava a bola: em 18 de cada 100 jogadas perto dele ela passava por dentro do rosto, por até 0,8 s e 1,1 de fundo.
const fs = require('fs'), path = require('path'); globalThis.AP_PET_MEXE = require('../motor/mexe.js'); const L = globalThis.AP_PET_LUGAR = require('../motor/lugar.js'), A = require('../motor/alma.js'), BO = require('../motor/bola.js'), BR = require('../motor/brinquedo.js').BOLAS, B = path.join(__dirname, '../dados/corpos');
const [SO = '', N = 40, SEM = 1, TIPO = 'ball'] = process.argv.slice(2), dt = 1 / 60, {hypot, max, min, abs, sin, cos, sqrt, PI} = Math, FUNDO = .6, FOLGA = [.12, .30]; // FUNDO: do raio da bola, .2 na de tênis; menos que isto é a bola encostada, no quadro em que quica · FOLGA: erro médio e maior das esferas; a bola de tênis tem .34 de raio
const TY = {'<f4': Float32Array, '|u1': Uint8Array, '<u2': Uint16Array, '<i2': Int16Array, '|i1': Int8Array}, corpo = n => { const H = JSON.parse(fs.readFileSync(path.join(B, n + '.json'))), b = new Uint8Array(fs.readFileSync(path.join(B, n + '.bin'))).buffer, m = {...H, campos: {}}; for (const [k, w] of Object.entries(H.campos)) m.campos[k] = new TY[w.t](b, w.o, w.q); return m; };
let falhas = 0, total = 0; const confere = (ok, t) => { total++; if (!ok) { falhas++; console.log('  FALHOU', t); } };

// a bola vem de fora, por todas as direções (a volta inteira e de baixo do queixo até o alto), e para onde encosta: na malha sem as orelhas e nas esferas
function forma(m) {
  const ix = {}; m.ossos.forEach((o, i) => { ix[o.nome] = i; }); const {pos, oss, pes} = m.campos, O = m.olhos, s = m.s, R = BO.criar().r, V = []; // a malha guarda metade do corpo; a outra é o espelho
  for (let i = 0; i < pos.length / 3; i++) { let cabeca = 0, orelha = 0; for (let j = i * 4; j < i * 4 + 4; j++) { if ([ix.cabeca, ix.mandibula].includes(oss[j])) cabeca += pes[j]; if ([ix.orelhaE, ix.orelhaD].includes(oss[j])) orelha += pes[j]; } if (orelha < 30) for (const g of [1, -1]) V.push([g * pos[i * 3] / m.esc, pos[i * 3 + 1] / m.esc, pos[i * 3 + 2] / m.esc, cabeca > 150]); }
  const E = A.CABECA[m.nome].map(([y, z, r]) => [O[1] + y * s, O[2] + z * s, r * s]), C = [0, O[1] - .15 * s, O[2] - .6 * s]; let q = 0, k = 0, pior = 0;
  for (let a = -180; a < 180; a += 20) for (let e = -30; e <= 90; e += 15) { const d = [sin(a * PI / 180) * cos(e * PI / 180), sin(e * PI / 180), cos(a * PI / 180) * cos(e * PI / 180)], ate = f => { let t = 4; for (let i = 0; i < 400 && t > 0; i++) { const g = f(C.map((c, j) => c + d[j] * t)); if (g < .004) break; t -= g; } return t; };
    let ponto = null; const na = ate(c => { let f = 9; for (const v of V) { const g = hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]); if (g < f) { f = g; ponto = v; } } return f - R; }); if (na <= 0 || !ponto[3]) continue; // encostou antes no pescoço ou no peito
    const erro = ate(c => min(...E.map(v => hypot(c[0], c[1] - v[0], c[2] - v[1]) - v[2])) - R) - na; q += erro * erro; k++; if (abs(erro) > abs(pior)) pior = erro; }
  return [sqrt(q / k), pior, k, V.filter(v => v[3]), C];
}

for (const n of fs.readdirSync(B).filter(f => /\.json$/.test(f)).map(f => f.slice(0, -5)).filter(n => n.startsWith(SO))) {
  const m = corpo(n), fase = n.split('_')[1], [medio, pior, k, MALHA, CENTRO] = forma(m); confere(k > 70 && medio < FOLGA[0] && abs(pior) < FOLGA[1], `${n}: as esferas não acompanham a cabeça (erro médio ${medio.toFixed(2)}, maior ${pior.toFixed(2)}, ${k} direções)`);
  let s = +SEM * 104729 + n.length * 7, jogadas = 0, quicou = 0, passou = 0, fundo = 0, dura = 0, onde = ''; const sorte = () => ((s = (s * 48271) % 2147483647) / 2147483647), entre = (a, b) => a + (b - a) * sorte();
  for (const id of [null, ...Object.keys(L.CASAS)]) {
    const lugar = id ? L.casa(id, m.especie, fase) : L.estudio(5.2, A.TEMPER[m.especie].corpo), bi = AP_PET_MEXE.criar(m), al = A.criar(bi, {especie: m.especie, lugar, sorte}), S = al.S, b = BO.criar(), e = lugar.entrega(); b.vira(TIPO, BR[TIPO]); Object.assign(S, {x: e.x, z: e.z, psi: .4}); b.tem = true;
    const i = bi.ix.cabeca, P = m.ossos[i].p, dentro = () => { // quanto a bola entrou na cabeça, medido na própria malha: o vértice mais perto do meio dela, na pose em que o corpo foi desenhado
      const G = bi.G[i], T = bi.T[i], d = al.noBicho([b.x, b.y, b.z]).map((v, j) => v - T[j]), c = [0, 1, 2].map(j => G[j] * d[0] + G[j + 3] * d[1] + G[j + 6] * d[2] + P[j]), n = hypot(c[0] - CENTRO[0], c[1] - CENTRO[1], c[2] - CENTRO[2]); if (n > 3 * m.s + b.r) return -1; let f = 1e9, k; for (const v of MALHA) { const g = (v[0] - c[0]) ** 2 + (v[1] - c[1]) ** 2 + (v[2] - c[2]) ** 2; if (g < f) { f = g; k = v; } } f = sqrt(f); return b.r + (n < hypot(k[0] - CENTRO[0], k[1] - CENTRO[1], k[2] - CENTRO[2]) ? f : -f); };
    const passo = () => { al.passa(dt); al.eventos(); b.passa(dt, lugar, al.corpo); };
    for (let v = 0; v < +N; v++) { // na mão, perto e no alto; solta com força e rumo sorteados
      const a = S.psi + entre(-.8, .8); b.mao = true; b.boca = false; al.vigia(b); for (let t = 0; t < .5; t += dt) { b.leva(S.x + sin(a) * 2.6, 2.4 + t * 5, S.z + cos(a) * 2.6); passo(); }
      b.solta(entre(-8, 8), entre(-2, 10), entre(-7, 5)); al.brinca(b); jogadas++; let seg = 0, foi = false, mais = 0; for (let t = 0; t < 14 && !b.boca; t += dt) { passo(); if (b.boca || ['pega', 'morde'].includes(al.jogo.em)) continue; if (b.toque === 0 && b.y > 2) foi = true; const f = dentro(); if (f > FUNDO * b.r) { seg += dt; mais = max(mais, seg); if (seg > dura) { dura = seg; onde = `${id || 'estudio'}, ele em ${S.estado}/${al.jogo.em}, bola a ${b.y.toFixed(1)} do chão`; } fundo = max(fundo, f); } else seg = 0; } if (foi) quicou++; if (mais >= .05) passou++;
      for (let t = 0; t < 40 && b.boca; t += dt) passo(); } }
  confere(dura < .05, `${n}: a bola ficou ${dura.toFixed(2)} s dentro da cabeça, até ${fundo.toFixed(2)} de fundo · ${onde}`); confere(+N < 20 || quicou > 0, `${n}: a bola nunca quicou nele`);
  console.log(`${n}: esferas a ${medio.toFixed(2)} da malha, em média (maior ${pior.toFixed(2)}) · quicou nele em ${quicou} de ${jogadas} jogadas · passou por dentro em ${passou}, por até ${(dura * 1000).toFixed(0)} ms, ${fundo.toFixed(2)} de fundo`); }
console.log(falhas ? `${falhas} falha(s) em ${total}` : `${total}/${total} certas`); process.exit(falhas ? 1 : 0);

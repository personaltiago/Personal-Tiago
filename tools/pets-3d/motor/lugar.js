// Lugares onde o pet vive: o estúdio redondo, os seis ambientes do aplicativo e três novos (praia, neve e outono), modelados em arte/ambientes, por enquanto só na demonstração.
// A ilustração do ambiente entra como está no aplicativo, sem retoque. Quem se ajusta é a câmera do pet: ela é calculada para o chão 3D cair em cima do chão pintado.
// Ilustração: u e v em alturas da imagem (v 0 no topo, 1 embaixo; u de 0 a 1,5). Mundo: unidades do corpo do pet, x para a direita, z para quem olha, chão em y = 0.
const AP_PET_LUGAR = (() => {
  'use strict';
  const {sin, cos, tan, atan, atan2, min, max, abs, hypot, sqrt, pow, PI} = Math, lim = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  // as medidas do jogo anterior: linhas [v, uEsquerda, uDireita] onde ele pisa, ponto onde entrega a bola e força da sombra
  // luz: sol (direção de onde vem, no mundo), cor do sol, do céu, do chão que rebate e de quem olha
  const CASAS = {
    'home-yard': {nome: 'Quintal', area: [[.60, .16, .72], [.70, .10, .92], [.80, .08, 1.12], [.90, .10, 1.30]], frente: [.62, .74], sombra: .62},
    'home-bamboo': {nome: 'Bambuzal', area: [[.62, .14, .82], [.72, .10, 1.02], [.82, .10, 1.00], [.90, .12, 1.02]], frente: [.58, .74], sombra: .56},
    'home-forest': {nome: 'Floresta', area: [[.58, .12, .72], [.68, .10, .86], [.78, .10, .78], [.88, .20, .74]], frente: [.50, .72], sombra: .62},
    'home-lake': {nome: 'Lago', area: [[.60, .12, .56], [.70, .10, .80], [.80, .10, .98], [.90, .12, 1.06]], frente: [.55, .74], sombra: .56},
    'home-cabin': {nome: 'Cabana', area: [[.66, .14, .84], [.74, .10, 1.10], [.82, .30, 1.20], [.89, .30, 1.10]], frente: [.70, .77], sombra: .60},
    'home-night': {nome: 'Luar', area: [[.62, .14, .78], [.70, .10, .92], [.80, .10, .84], [.87, .12, .72]], frente: [.48, .73], sombra: .70},
    'home-beach': {nome: 'Praia', area: [[.62, .22, 1.12], [.72, .22, 1.20], [.82, .20, 1.24], [.90, .20, 1.24]], frente: [.70, .74], sombra: .60},
    'home-snow': {nome: 'Neve', area: [[.60, .20, 1.10], [.70, .14, 1.20], [.80, .12, 1.24], [.90, .12, 1.24]], frente: [.70, .74], sombra: .60},
    'home-autumn': {nome: 'Outono', area: [[.60, .22, 1.14], [.70, .16, 1.18], [.80, .14, 1.24], [.90, .14, 1.26]], frente: [.70, .74], sombra: .62}
  };
  // sol: de onde vem, no mundo (x para a direita, y para cima, z para quem olha) · corSol, ceu, chao (o que a grama devolve) e frente (preenchimento) · tom: cor geral · corSombra e escuro: sombra no gramado
  // lida em cada ilustração: no quintal, no lago e na cabana o sol está à esquerda; no bambuzal e na floresta, à direita; no jardim, lua à esquerda e lanternas à direita
  const LUZ = {
    'home-yard': {sol: [-.72, .66, .14], corSol: [1.46, 1.14, .72], ceu: [.43, .45, .47], chao: [.33, .33, .17], frente: [.45, .42, .36], tom: [1.01, 1, .97, 1], corSombra: [.045, .066, .022], escuro: .92},
    'home-bamboo': {sol: [.68, .66, .02], corSol: [1.26, 1.12, .78], ceu: [.44, .50, .51], chao: [.26, .33, .17], frente: [.42, .43, .39], tom: [.98, 1, .97, 1], corSombra: [.034, .064, .026], escuro: .92},
    'home-forest': {sol: [.72, .60, .04], corSol: [1.44, 1.11, .69], ceu: [.41, .46, .52], chao: [.29, .32, .16], frente: [.41, .41, .37], tom: [1.01, 1, .97, 1], corSombra: [.040, .062, .020], escuro: .92},
    'home-lake': {sol: [-.74, .60, .02], corSol: [1.42, 1.10, .72], ceu: [.44, .47, .55], chao: [.29, .33, .17], frente: [.42, .41, .39], tom: [1.01, 1, .98, 1], corSombra: [.036, .064, .024], escuro: .92},
    'home-cabin': {sol: [-.80, .52, .10], corSol: [1.42, 1.03, .62], ceu: [.41, .42, .49], chao: [.28, .29, .15], frente: [.41, .38, .35], tom: [1.01, .985, .955, 1], corSombra: [.040, .056, .020], escuro: .92},
    'home-night': {sol: [-.52, .78, .06], corSol: [.37, .49, .82], ceu: [.112, .158, .285], chao: [.045, .072, .072], frente: [.245, .172, .115], deOnde: [.78, .26, .56], tom: [1, 1, 1.01, 1], corSombra: [.006, .014, .020], escuro: .92},
    'home-beach': {sol: [-.76, .62, -.10], corSol: [1.50, 1.12, .70], ceu: [.44, .46, .52], chao: [.50, .37, .23], frente: [.47, .42, .36], tom: [1.01, 1, .97, 1], corSombra: [.300, .200, .150], escuro: .92},
    'home-snow': {sol: [-.78, .62, .02], corSol: [1.44, 1.12, .80], ceu: [.44, .48, .60], chao: [.46, .48, .56], frente: [.46, .44, .43], tom: [1, 1, 1, 1], corSombra: [.330, .400, .580], escuro: .92},
    'home-autumn': {sol: [-.72, .64, -.02], corSol: [1.50, 1.12, .68], ceu: [.44, .43, .43], chao: [.38, .30, .13], frente: [.45, .41, .34], tom: [1.02, 1, .96, 1], corSombra: [.080, .062, .018], escuro: .92}
  };
  // fim de tarde: o sol desce para trás do pet. de: onde ele está na ilustração (u, v) · longe: linha do fundo, onde a névoa junta · chao: onde o gramado começa, quando há água no meio · sol, no mundo: de trás, na altura em que a sombra dele vem inteira para a frente. No Luar já é noite
  const TARDE = {'home-yard': {de: [.60, .150], longe: .42}, 'home-bamboo': {de: [.86, .175], longe: .45, chao: .50}, 'home-forest': {de: [.70, .215], longe: .42}, 'home-lake': {de: [.62, .235], longe: .33, chao: .52}, 'home-cabin': {de: [.58, .225], longe: .46}, 'home-beach': {de: [.70, .215], longe: .36, chao: .585, claro: 1, nevoa: .45, corSombra: [.300, .170, .085]}, 'home-snow': {de: [.72, .120], longe: .40, chao: .54, claro: 1, nevoa: .55, corSombra: [.340, .290, .330]}, 'home-autumn': {de: [.72, .200], longe: .42, chao: .54, nevoa: .55}}, SOL_TARDE = {corSol: [2.15, 1.12, .44], ceu: [.32, .27, .28], chao: [.30, .21, .09], frente: [.46, .37, .28], tom: [1.02, .985, .93, 1], corSombra: [.050, .046, .018]};
  for (const id in TARDE) { const t = TARDE[id], x = (t.de[0] - CASAS[id].frente[0]) * 2.2 + (LUZ[id].sol[0] < 0 ? -.16 : .16); t.sol = [x, .70, -1]; }
  // PATAS: quanto as patas da frente avançam para quem olha, com ele de frente e de pé. RECUO: o que falta quando ele deita ou se espreguiça de frente, para elas nunca ficarem atrás da barra
  // tamanho de cada espécie e fase, em alturas da ilustração; uma unidade do corpo vale 1/5,12 dele
  // PISO: do que é o chão onde não é gramado. tipo 1 areia, 2 neve, 3 grama com folhas secas · monte: na areia e na neve a pata afunda num montinho, não num tufo de capim · desfaz: quanto a borda da sombra se quebra · grao: textura fina que ele ganha de perto · cai: o que cai do céu · em, ate: o nome dele nos recados
  const GRAMA = {tipo: 0, monte: 0, desfaz: 1, grao: 0, cai: 0, em: 'no gramado', ate: 'o gramado'}, PISO = {'home-beach': {tipo: 1, monte: .72, desfaz: .28, grao: .55, cai: 0, em: 'na areia', ate: 'a areia'}, 'home-snow': {tipo: 2, monte: .95, desfaz: .22, grao: .20, cai: 34, em: 'na neve', ate: 'a neve'}, 'home-autumn': {...GRAMA, tipo: 3, grao: .45, cai: 9}}, piso = id => PISO[id] || GRAMA;
  const PATAS = .82, RECUO = {baby: 0, teen: .14, adult: .25}, TAMANHO = {kitten: .325, wolf: .335, capybara: .325}, FASE = {baby: .74, teen: .88, adult: 1}, LONGE = .80, PERTO = 1.14;
  // do centro do corpo até a ponta do focinho: de lado, na beira da ilustração, a cabeça inteira continua na tela (a câmera não passa da borda)
  const FOCINHO = {capybara: {baby: 2.15, teen: 2.12, adult: 2.65}, wolf: {baby: 2.02, teen: 2.05, adult: 2.35}, kitten: {baby: 1.72, teen: 1.70, adult: 1.95}};
  // do centro do corpo até a bola quando ele morde: a bola nunca para mais longe do que isto da beira
  const ALCANCE = {capybara: {baby: 1.52, teen: 1.57, adult: 1.95}, wolf: {baby: 1.81, teen: 1.76, adult: 2.06}, kitten: {baby: 1.58, teen: 1.55, adult: 1.86}};

  // casinhas. PINTADA: a do Quintal já está na ilustração, e daqui só saem as linhas dela (pontos da arte, 960 × 640): a base da fachada, a base da porta, o vão por onde se vê lá dentro e o contorno da frente
  const PINTADA = {'home-yard': {base: [[690, 430], [848, 451]], porta: [[720.5, 434.5], [806, 447.4]], vao: [[728, 422.6], [728, 335], [729, 328], [731, 320], [739, 310], [745, 305], [753, 302], [762, 300.7], [771, 301.7], [780.5, 305.5], [790.5, 312.2], [796.7, 318.3], [801.7, 325.5], [805, 333.3], [806.4, 340.5], [806.5, 431.7]], fora: [[690, 430], [690, 318], [660, 309], [751, 202], [856, 312], [848, 324], [848, 451]]}};
  // SITIO: onde a casinha comprada assenta: no canto do fundo, com o piso inteiro em cima da grama e o fim do gramado atrás dela. Na beira, como era, do meio para trás não havia chão, e ela parecia solta. Meio da porta (u, v) e para que lado ela olha, em graus: virada para o meio do gramado, mostra também a parede do lado, como a do Quintal.
  // FRENTE: a que distância da fachada o gramado dele começa, em unidades dele: cabem o rabo e a volta que ele dá. É uma reta só, a da fachada, então nenhum caminho dentro do gramado passa pela casinha
  // ASSENTA: a câmera do pet olha de mais alto que a da ilustração; o piso da casinha se inclina este tanto para acompanhar o gramado pintado. No Quintal, ver PRUMO
  // No Quintal ela entra no lugar da que está pintada, que sai da ilustração (dados/cenarios.json). DEGRAU: quanto ela vem para a frente e para a direita, para a base ficar em cima da pedra; as compradas são mais largas que a pintada. PRUMO: a pintada foi vista de mais baixo, e a comprada, sem isto, mostrava o telhado de cima e parecia tombar para a frente. O fundo desce [0] e a direita sobe [1] por unidade, e a base fica paralela à pedra do degrau
  const SITIO = {'home-bamboo': [.24, .632, 30], 'home-forest': [.25, .588, 30], 'home-lake': [.25, .605, 30], 'home-cabin': [.27, .680, 30], 'home-night': [.205, .614, 26], 'home-beach': [.30, .650, 30], 'home-snow': [.27, .640, 30], 'home-autumn': [.29, .640, 30]}, FRENTE = 2.86, ASSENTA = .13, DEGRAU = [.40, .24], PRUMO = [.16, .05], MAIS_ARTE = {};
  // dormindo com o rosto para fora: do meio do corpo até a parede da frente. CURVA: quanto cada fase abaixa a cabeça para passar na porta. TRAS: do meio do corpo até a ponta de trás, para saber quando ele sumiu lá dentro
  const ROSTO = {capybara: {baby: .15, teen: .60, adult: 1.10}, wolf: {baby: .32, teen: .52, adult: .64}, kitten: {baby: .28, teen: .50, adult: .72}}, CURVA = {baby: .15, teen: .62, adult: .74}, TRAS = {capybara: {baby: 1.5, teen: 2.0, adult: 2.2}, wolf: {baby: 2.3, teen: 2.7, adult: 2.8}, kitten: {baby: 2.4, teen: 2.8, adult: 3.0}};

  // do meio das patas até a ponta das orelhas, andando, e do meio até a pata mais perto: na tela baixa ele só vai até onde cabe inteiro entre as barras
  const ALTURA = {capybara: {baby: 4.2, teen: 4.75, adult: 4.9}, wolf: {baby: 4.6, teen: 4.8, adult: 5.3}, kitten: {baby: 4.35, teen: 4.6, adult: 5.05}}, SOLA = .64;

  // corpo: distância do centro do pet até a borda. O centro anda até `m` unidades para dentro do limite
  function estudio(R, corpo) {
    const r0 = R - corpo;
    return {
      id: 'estudio', R, alcance: r0, forca: .62, centro: [0, 0],
      dentro(x, z, m = 0) { const d = hypot(x, z), r = r0 - m; return d > r ? [x / d * r, z / d * r] : [x, z]; },
      sobra(x, z, dx, dz) { const l = R - corpo * .72, b = x * dx + z * dz, q = b * b - (x * x + z * z - l * l); return q > 0 ? max(0, sqrt(q) - b) : 0; }, // quanto falta até a borda naquela direção
      ponto(entre) { const a = entre(-PI, PI), d = entre(.35, .95) * R; return [sin(a) * d, cos(a) * d]; },
      prende(b) { const d = hypot(b.x, b.z), m = R - b.r - .05; if (d <= m) return; const nx = b.x / d, nz = b.z / d, k = b.vx * nx + b.vz * nz; b.x = nx * m; b.z = nz * m; if (k > 0) { b.vx -= 1.25 * k * nx; b.vz -= 1.25 * k * nz; } },
      entrega(giro = 0) { const g = giro * PI / 180, d = r0 * .42; return {x: -sin(g) * d, z: cos(g) * d, psi: -g}; }
    };
  }

  function casa(id, especie, fase, den) {
    const c = CASAS[id], a = c.area, v0 = a[0][0], v1 = a[a.length - 1][0], un = TAMANHO[especie] * FASE[fase] / .94 / 5.12, ku = v => un * mix(LONGE, PERTO, (v - v0) / (v1 - v0)); // alturas da ilustração por unidade do corpo, na linha v
    // o pet cresce em linha reta de v0 a v1: isso fixa a linha do horizonte. A inclinação é a do jogo anterior, na linha do meio; dela saem a lente e a distância
    const hz = v0 - LONGE * (v1 - v0) / (PERTO - LONGE), vm = c.frente[1], al = atan((vm + .106) / 2.34), F = (vm - hz) / tan(al), D = F / ku(vm), sa = sin(al), ca = cos(al);
    const naArte = (x, z, y = 0) => { const d = D - y * sa - z * ca; return [.75 + F * x / d, vm - F * (y * ca - z * sa) / d, d]; }, noMundo = (u, v) => { const q = v - vm, z = q * D / (F * sa + q * ca); return [(u - .75) * (D - z * ca) / F, z]; };
    const faixa = v => { if (v <= v0) return [a[0][1], a[0][2]]; for (let i = 1; i < a.length; i++) if (v <= a[i][0]) { const t = (v - a[i - 1][0]) / (a[i][0] - a[i - 1][0]); return [mix(a[i - 1][1], a[i][1], t), mix(a[i - 1][2], a[i][2], t)]; } const f = a[a.length - 1]; return [f[1], f[2]]; };
    let vb = 9, corte = null; const tras = v0; /* corte: a casinha no canto; o gramado dele começa à frente da fachada dela */ const cortado = (u, v, M, vMin, vMax, dir) => { if (!corte) return [u, v]; const {x, z, n} = corte, [X, Z] = noMundo(u, v), falta = M - (X - x) * n[0] - (Z - z) * n[1]; if (falta <= 1e-9) return [u, v]; const naReta = V => { const W = noMundo(.75, V)[1]; return naArte(x + (M - (W - z) * n[1]) / n[0], W)[0]; }; let V = lim(naArte(X + n[0] * falta, Z + n[1] * falta)[1], vMin, vMax); if (dir) while (V < vMax && naReta(V) > dir(V)) V = min(vMax, V + .002); /* onde a reta sairia pela direita, desce até caber */ return [naReta(V), V]; };
    const beira = FOCINHO[especie][fase] + .50, alc = beira - ALCANCE[especie][fase] + .06, preso1 = (u, v, m) => { const du = m * ku(lim(v, v0, v1)), dv = du * sa, V = lim(v, tras + dv, max(tras + .03, min(v1, vb - PATAS * ku(v1))) - dv), [e0, d0] = faixa(V), nariz = beira * ku(V), e = max(e0, nariz), d = min(d0, 1.5 - nariz); return cortado(lim(u, e + du, max(e + du, d - du)), V, FRENTE + m, tras + dv, max(tras + .03, min(v1, vb - PATAS * ku(v1))) - dv, V => min(faixa(V)[1], 1.5 - beira * ku(V)) - du); }, preso = (u, v, m) => { let p = preso1(u, v, m); if (corte) for (let i = 0; i < 6; i++) { const q = preso1(p[0], p[1], m), d = abs(q[0] - p[0]) + abs(q[1] - p[1]); p = q; if (d < 1e-6) break; } return p; }; // no canto entre a casinha e as beiras, uma conta muda a outra: repete até assentar, para o mesmo ponto dar sempre o mesmo lugar
    const tam = TAMANHO.capybara / .94 / 5.12 / un, nariz = FOCINHO[especie][fase], noGramado = (x, z, m) => { const [u, v] = naArte(x, z), [U, V] = preso(u, v, m); return U === u && V === v ? [x, z] : noMundo(U, V); }, dentro = (x, z, m = 0) => noGramado(x, z, m);
    // a bola e o prato: até onde o gramado vale para eles
    const daCoisa = (u, v, r) => { const V = lim(v, tras, max(tras + .04, min(v1 + .015, vb - r * ku(v1) * .75))), [e, d] = faixa(V); return cortado(lim(u, max(e - .02, alc * ku(V)), min(d + .02, 1.5 - alc * ku(V))), V, FRENTE - 1.2 + r, tras, max(tras + .04, min(v1 + .015, vb - r * ku(v1) * .75))); };
    // toca: uma casinha onde ele pode entrar. x, z: meio da porta no chão · psi: para onde ela olha · tam: uma medida da casinha em medidas dele · fora: onde ele se vira para a porta · rosto: a que distância da parede ele deita · fundo: onde já sumiu no escuro
    const toca = (id_, x, z, psi, mais) => ({id: id_, x, z, psi, tam, n: [sin(psi), cos(psi)], r: [cos(psi), -sin(psi)], fora: nariz + .50, rosto: ROSTO[especie][fase], curva: CURVA[fase], fundo: TRAS[especie][fase] + .75, ...mais}), tocas = [];
    { const p = PINTADA[id]; if (p) { const W = q => noMundo(q[0] / 640, q[1] / 640), [A, B] = p.base.map(W), l = hypot(B[0] - A[0], B[1] - A[1]), r = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], n = [-r[1], r[0]], ao = q => { const [x, z] = W(q); return (x - A[0]) * r[0] + (z - A[1]) * r[1]; }, m = (ao(p.porta[0]) + ao(p.porta[1])) / 2, x = A[0] + r[0] * m, z = A[1] + r[1] * m;
      // o ponto da fachada (recuada s) que aparece naquele ponto da ilustração, na medida da casinha: para o lado e para cima
      const no = (q, s) => { const a = (q[0] / 640 - .75) / F, b = (vm - q[1] / 640) / F, d = (s * tam + n[0] * x + n[1] * z - n[1] * ca * D) / (n[0] * a - n[1] * sa * b - n[1] * ca), X = a * d, Y = ca * b * d + sa * (D - d), Z = -sa * b * d + ca * (D - d); return [((X - x) * r[0] + (Z - z) * r[1]) / tam, Y / tam]; }; tocas.push(toca('pintada', x, z, atan2(n[0], n[1]), {pintada: {vao: p.vao.map(q => no(q, -.15)), fora: p.fora.map(q => no(q, 0))}})); } }
    // apruma: longe do meio, a câmera inclinada faria a parede parecer tombada para fora. Cada altura da casinha chega este tanto para o meio, e na tela ela fica no prumo, como as construções da ilustração
    // põe, troca ou tira a casinha comprada. No Quintal, a pintada sai de cena enquanto houver uma comprada no lugar dela
    const daArte = tocas[0] || null, poe = d => { const velha = tocas.find(t => !t.pintada) || null; tocas.length = 0; corte = null; if (!d) { if (daArte) tocas.push(daArte); return null; } let t; if (daArte) { const [f, l] = DEGRAU; t = toca(d, daArte.x + (daArte.n[0] * f + daArte.r[0] * l) * tam, daArte.z + (daArte.n[1] * f + daArte.r[1] * l) * tam, daArte.psi, {assenta: PRUMO[0], nivela: PRUMO[1]}); } else { const [u, v, G] = SITIO[id]; corte = t = toca(d, ...noMundo(u, v), G * PI / 180, {assenta: ASSENTA}); } if (velha && velha.id === d) { const c = corte === t; t = Object.assign(velha, t); if (c) corte = t; } t.apruma = -t.x * sa / naArte(t.x, t.z)[2]; tocas.push(t); return t; };
    // escolhendo a casinha, ele espera no gramado ao lado dela, sem tapar a porta. fora: para que lado fica o meio do gramado
    const aoLado = () => { const t = tocas.find(t => !t.pintada); if (!t) return null; const l = t.x < 0 ? 1 : -1, a = l * (2.4 * tam + nariz + .4); return dentro(t.x + t.r[0] * a + t.n[0] * 2, t.z + t.r[1] * a + t.n[1] * 2, .1); };
    // com uma gaveta aberta: o lugar mais perto de (u, v) à esquerda de c e acima da linha V, que o resto ela cobre
    const vago = (u, v, c, V) => dentro(...noMundo(min(u, c), min(v, V)));
    const [fx, fz] = noMundo(...c.frente); // vb: até que linha da ilustração a barra de baixo deixa ver; as patas da frente e a bola ficam acima dela
    return {
      id, casa: c, luz: LUZ[id], tocas, poe, aoLado, vago, tras: () => tras, noLugar: (x, z) => { const p = dentro(x, z); return hypot(p[0] - x, p[1] - z) < .25; }, tam, un, al, F, D, vm, hz, ku, naArte, noMundo, faixa, dentro, altura: ALTURA[especie][fase], sola: SOLA, alcance: 4.2, forca: 1, mostra: true, centro: noMundo((a[1][1] + a[1][2]) / 2, vm),
      // v: última linha que a barra de baixo deixa ver. livre: quanto da ilustração cabe entre as barras, na altura
      vista(v, livre = 9) { const k = livre / (ALTURA[especie][fase] + SOLA) / un, cabe = v0 + (k - LONGE) / (PERTO - LONGE) * (v1 - v0); v = min(v - RECUO[fase] * ku(v1), cabe + PATAS * ku(v1)); const mudou = abs(v - vb) > .002; vb = v; return mudou; },
      // quanto falta até a borda naquela direção. Quem já está de fora (a tela mudou de tamanho e a área encolheu) pode andar para dentro
      sobra(x, z, dx, dz) { let s = 0; const fora = q => { const X = x + dx * q, Z = z + dz * q, p = dentro(X, Z, -.25); return hypot(p[0] - X, p[1] - Z); }, f0 = fora(0); if (f0) return fora(.1) < f0 ? 5 : 0; while (s < 5 && !fora(s + .35)) s += .35; if (s < 5) for (let p = .175; p > .01; p /= 2) if (!fora(s + p)) s += p; /* afina: em degraus de .35 ele pararia de uma vez */ return s; },
      ponto(entre) { const a = tras + .02, b = max(tras + .03, min(v1, vb - PATAS * ku(v1))) - .01, v = entre(a, b), [e, d] = faixa(v), p = noMundo(...cortado(entre(e + .03, d - .03), v, FRENTE + .1, a, b)); return p; },
      prende(b) { const [u, v] = naArte(b.x, b.z), [U, V] = daCoisa(u, v, b.r); if (U !== u || V !== v) { [b.x, b.z] = noMundo(U, V); if (V > v) b.vz = abs(b.vz) * .25; else if (V < v) b.vz = -abs(b.vz) * .25; if (U > u) b.vx = abs(b.vx) * .22; else if (U < u) b.vx = -abs(b.vx) * .22; }
        const [px, pz] = dentro(b.x, b.z), dx = b.x - px, dz = b.z - pz, q = hypot(dx, dz), m = ALCANCE[especie][fase] + .04; if (q > m) { const nx = dx / q, nz = dz / q, k = b.vx * nx + b.vz * nz; b.x = px + nx * m; b.z = pz + nz * m; if (k > 0) { b.vx -= 1.25 * k * nx; b.vz -= 1.25 * k * nz; } } }, // no canto, longe de duas beiras ao mesmo tempo, a boca também tem de alcançar
      entrega(u) { const [x, z] = dentro(...(u === undefined ? [fx, fz] : noMundo(lim(u, c.frente[0] - .12, c.frente[0] + .12), c.frente[1]))); return {x, z, psi: 0}; } // sempre no gramado à vista: na tela baixa o lugar de costume fica atrás da barra, e ele empurraria a borda sem chegar
    };
  }

  // ------------------------------------------------------------------ desenho do ambiente: o mesmo do jogo anterior
  // com a câmera longe a tela é mais alta que a ilustração. Embaixo continua um gramado feito com o dela (dados/cenarios.json); em cima, o céu e as copas se esticam de leve, quase tudo atrás das barras
  // MAIS: linhas a mais embaixo. ex: [até que linha o alto da ilustração se estica, quanto, altura da ilustração na textura]. CEU: no Luar, só o que está acima da lua
  const LINHAS = 640, MAIS = 192, CEU = {'home-night': .085}, estica = (id, falta) => { const s = CEU[id] || .22; return [s, falta > 0 ? falta / (s * (s + falta)) : 0, LINHAS / (LINHAS + MAIS)]; };
  const NA_TEX = `uniform vec3 ex;vec2 naTex(vec2 v){float t=max(0.,ex.x-v.y);v.y+=t-t/(1.+ex.y*t);return vec2(v.x,v.y*ex.z);}`;
  // a ilustração tem 640 px de altura e a tela até 1.800: amplia com borda firme (Catmull-Rom) e devolve textura fina ao gramado, em perspectiva
  const VS_CENA = `attribute vec2 p;uniform vec4 r;varying vec2 v_;void main(){v_=r.xy+vec2(p.x*.5+.5,.5-p.y*.5)*r.zw;gl_Position=vec4(p,0.,1.);}`;
  // com o abajur aceso a mesma ilustração anoitece (nt: cor da noite e quanto dela) e recebe a luz dele no gramado (fo: onde ele está na ilustração, alcance e força). Apagado, nada muda: a ilustração sai como veio
  const TARDE_ = `uniform vec4 td;uniform vec3 tg;
// td: quanto, sol (na ilustração) e linha da névoa, no fundo · tg: onde o gramado começa, quanto o chão é claro (areia e neve) e quanta névoa. Contas em luz linear, por cima da ilustração
vec3 entardece(vec3 l,vec2 v){float k=td.x,Y=dot(l,vec3(.25,.65,.10)),g=smoothstep(tg.x-.02,tg.x+.42,v.y),chao=smoothstep(tg.x-.01,tg.x+.05,v.y);vec2 p=vec2((v.x-td.y)*1.5,v.y-td.z);float r=length(p),col=exp(-p.x*p.x*5.5);
vec3 q=mix(l,Y*mix(vec3(1.50,.88,.42),mix(vec3(1.62,1.02,.16),vec3(1.34,.90,.62),tg.y),chao),mix(mix(.52,.36,tg.y),mix(.36,.62,tg.y),chao));
q*=mix(vec3(1.04,.90,.74),mix(mix(vec3(1.30,1.02,.66),vec3(1.10,.88,.70),tg.y),mix(vec3(.50,.42,.34),vec3(.52,.42,.40),tg.y),g),chao)*(1.+chao*col*(1.-g)*(.35+1.5*smoothstep(.02,.30,Y)*(1.-.72*tg.y)));
float nev=exp(-pow(max(0.,abs(v.y-td.w+.05)-.02)/.115,2.))*(.30+.70*exp(-p.x*p.x*2.4));q=mix(q,vec3(1.02,.50,.18)*(.40+.42*exp(-r*2.2)),nev*.33*tg.z);
/* céu e água já claros não estouram: a luz do sol entra onde ainda cabe, e de longe ela é mais laranja */ float cabe=1./(1.+2.6*Y*Y*(1.-chao)+.9*Y);q=mix(q,q*vec3(1.,.80,.58),(1.-chao)*smoothstep(.12,.70,r)*.75);q*=1.-(1.-chao)*.24*smoothstep(.25,.85,Y);float ang=atan(p.y,p.x),raio=.5+.5*sin(ang*17.+sin(ang*7.)*2.6)*sin(ang*31.+1.7);q+=cabe*(vec3(1.,.60,.22)*exp(-r*r*34.)*.70+vec3(1.,.46,.14)*exp(-r*4.2)*(.34+.18*raio))*(1.-.55*g)+vec3(1.,.74,.36)*(smoothstep(.040,.014,r)*.85+exp(-r*r*420.)*.35);
return mix(l,q/(1.+max(q-.62,0.)*.55),k);}`;
  const NOITE = TARDE_ + `uniform vec4 nt,fo,fl;vec3 noite(vec3 r,vec2 v){if(nt.w<=0.&&fo.w<=0.&&fl.w<=0.&&td.x<=0.)return r;vec3 l=pow(max(r,0.),vec3(2.2));if(td.x>0.)l=entardece(l,v);vec2 d=vec2((v.x-fo.x)*1.5,(v.y-fo.y)*mix(1.25,2.3,step(fo.y,v.y)))/fo.z;float f=fo.w/(1.+dot(d,d)*6.5)*smoothstep(2.5,.5,length(d));vec2 k=vec2((v.x-fl.x)*1.5,(v.y-fl.y)*2.3)/fl.z;f+=fl.w/(1.+dot(k,k)*6.5)*smoothstep(1.6,.3,length(k));l=mix(l,l*nt.rgb,nt.w)+l*vec3(1.,.60,.27)*f;return pow(l,vec3(1./2.2));}`;
  const FS_CENA = `precision highp float;varying vec2 v_;uniform sampler2D s;uniform vec4 luz;uniform vec2 px;uniform vec3 gr,pi;` + NOITE + NA_TEX + `
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 v=v_,w0=naTex(v_)*px,c=floor(w0-.5)+.5,f=w0-c,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),m=b+d,o=(c+d/m)/px,i=(c-1.)/px,j=(c+2.)/px;
vec3 r=texture2D(s,vec2(o.x,i.y)).rgb*m.x*a.y+texture2D(s,vec2(i.x,o.y)).rgb*a.x*m.y+texture2D(s,o).rgb*m.x*m.y+texture2D(s,vec2(j.x,o.y)).rgb*e.x*m.y+texture2D(s,vec2(o.x,j.y)).rgb*m.x*e.y;
float w=m.x*a.y+a.x*m.y+m.x*m.y+e.x*m.y+m.x*e.y;r=clamp(r/w,0.,1.);
float g=v.y-gr.x;if(g>0.&&gr.z>0.){float z=1./(g+.10),l=dot(r,vec3(.3,.59,.11)),verde=smoothstep(-.02,.10,r.g-max(r.r*.86,r.b*1.05)),x=(v.x-.5)*z;vec2 e0=vec2(x*118.+z*9.,z*21.-x*13.),e1=vec2(x*232.-z*15.,z*37.+x*31.);verde=max(verde,pi.x);float k=n(e0)*.58+n(e1+19.)*.42-.5;r*=1.+k*gr.z*verde*smoothstep(.02,.16,g)*(1.-smoothstep(1.,1.12,v.y))*(.55+.45*smoothstep(.1,.5,l));}
/* no mar, o sol pisca na crista das ondas. pi: grão do chão, tipo e relógio */if(pi.y==1.&&pi.z>0.&&v.y>.385&&v.y<.565&&r.b>r.r*1.01&&!(v.y>.44&&v.x>.54&&v.x<.90)){vec2 q=vec2((v.x-.5)/(v.y-.33)*22.,(1./(v.y-.33))*3.6),i=floor(q),f=abs(fract(q)-.5);float a=h(i),t=pow(.5+.5*sin(pi.z*(.9+a*1.7)+a*40.),18.);r+=vec3(1.,.95,.80)*t*step(.62,h(i+7.3))*smoothstep(.40,.05,f.x)*smoothstep(.30,.04,f.y)*.50*smoothstep(.565,.53,v.y);}
gl_FragColor=vec4(noite(r*luz.rgb,v),1.);}`;
  // tufo de capim na frente da pata: o recorte das folhas; a cor é a do próprio cenário no mesmo ponto da tela
  const VS_CAPIM = `attribute vec2 p;uniform vec4 q;uniform float z,vira;varying vec2 v;void main(){v=vec2(p.x*vira*.5+.5,.5-p.y*.5);gl_Position=vec4(q.xy+p*q.zw,z,1.);}`;
  const FS_CAPIM = `precision highp float;varying vec2 v;uniform sampler2D s,cf;uniform vec4 r;uniform vec2 tm;uniform float mo;` + NOITE + NA_TEX + `void main(){float a=texture2D(s,v).a;vec2 q=r.xy+vec2(gl_FragCoord.x/tm.x,1.-gl_FragCoord.y/tm.y)*r.zw;vec3 c=texture2D(cf,naTex(q)).rgb*(mo>0.?(1.-.24*(mo-1.)):.80+.34*a*(1.-v.y));gl_FragColor=vec4(noite(c,q),1.)*a;}`;
  // folhinha solta (cisco.js): a cor é a da ilustração no ponto de onde ela saiu, com a noite e o abajur como o resto do gramado. Onde a ilustração não é verde (pedra, terra, flor) ela não aparece
  const VS_FOLHA = `attribute vec3 p;attribute vec4 d;attribute vec4 o;uniform mat4 VP;varying vec2 q;varying vec4 k;void main(){q=d.zw;k=o;gl_Position=VP*vec4(p+vec3(d.x,d.y,0.),1.);}`;
  // ti: 1 grão de areia, 2 neve e 3 folha de bordo, com a cor sorteada pelo ponto de onde saiu
  const FS_FOLHA = `precision highp float;varying vec2 q;varying vec4 k;uniform sampler2D cf;uniform float ti;` + NOITE + NA_TEX + `void main(){if(ti>0.){float l=length(q),a;vec3 c;if(ti>2.5){float g=abs(atan(q.x,q.y+.12)),f=max(max(.92*exp(-g*2.3),.88*exp(-abs(g-.92)*2.5)),max(.62*exp(-abs(g-1.85)*2.6),.27));l=length(q+vec2(0.,.12));a=max(1.-smoothstep(f-.05,f+.03,l),(1.-smoothstep(.030,.065,abs(q.x+.10*q.y*q.y)))*step(q.y,-.1)*step(-.92,q.y));float s=fract(k.x*17.3+k.y*9.1);c=s<.3?vec3(.93,.45,.14):s<.55?vec3(.97,.66,.20):s<.75?vec3(.78,.24,.11):vec3(.95,.78,.34);c*=k.z*(.80+.24*q.y+.16*smoothstep(.05,.0,abs(q.x)));}else{a=ti>1.5?exp(-l*l*3.4)*(1.-smoothstep(.75,1.,l)):1.-smoothstep(.55,1.,l);c=texture2D(cf,naTex(k.xy)).rgb*(ti>1.5?1.05:k.z*.92);if(ti>1.5)c=mix(c,vec3(.97,.97,1.),.55);}a*=k.w;if(a<=.01)discard;gl_FragColor=vec4(noite(min(c,1.),ti>2.5?vec2(k.x,.46):k.xy),1.)*a;return;}float x=q.x*.5+.5,w=sqrt(max(0.,x))*pow(max(0.,1.-x),.55)*1.45,y=abs(q.y-.35*sin(x*2.6)+.12)/.62,a=1.-smoothstep(w*.72,w+.10,y);if(a<=.01)discard;vec2 e=vec2(.004,.004);vec3 c=(texture2D(cf,naTex(k.xy)).rgb+texture2D(cf,naTex(k.xy+e)).rgb+texture2D(cf,naTex(k.xy-e)).rgb)/3.;float verde=smoothstep(-.03,.05,c.g-max(c.r*.92,c.b*1.02));float m=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(.80,1.,.42)*m*1.12,.55);/* perto do verde da folha, sem o amarelo do sol estourar */c*=k.z*(1.12-.26*smoothstep(.0,.16,abs(y-.02))*step(y,.18)+.10*x);a*=k.w*verde;gl_FragColor=vec4(noite(min(c,1.),k.xy),1.)*a;}`;
  // véu do sol baixo, somado por cima de tudo: junta o pet e o cenário na mesma contraluz
  const FS_VEU = `precision mediump float;varying vec2 v_;uniform vec4 td;void main(){vec2 p=vec2((v_.x-td.y)*1.5,v_.y-td.z);float r=length(p);gl_FragColor=vec4(vec3(1.,.55,.22)*(exp(-r*3.6)*.17+exp(-r*r*2.6)*.012)*td.x,0.);}`;
  function tufo() { // máscara: 74 folhas, sempre as mesmas
    const w = 256, h = 128, t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 74; i++) { const x = 10 + r() * (w - 20), p = 1 - Math.pow(abs(x / w - .5) * 2, 2.2), a = (26 + r() * 74) * p + 8, l = 2.6 + r() * 3.4, k = (r() - .5) * 26; g.globalAlpha = .72 + r() * .28; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - l, h); g.quadraticCurveTo(x - l * .6 + k * .3, h - a * .6, x + k, h - a); g.quadraticCurveTo(x + l * .8 + k * .3, h - a * .55, x + l, h); g.closePath(); g.fill(); }
    g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, h, 0, h - 34); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, '#000'); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(0, 0, w, h); return t;
  }
  function monte() { // máscara da areia e da neve em volta da pata: um esfumado sem borda, que só enterra a ponta dos dedos
    const w = 128, h = 64, t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d'), d = g.createImageData(w, h); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, o = Array.from({length: 7}, () => [r() * 6.28, r()]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w * 2 - 1, alto = .10 * sin(u * 7 + o[0][0]) + .07 * sin(u * 13 + o[1][0]) + .05 * sin(u * 23 + o[2][0]), v = (y / h - .60 - alto * .5) / .30, a = max(0, 1 - pow(abs(u), 2.4)) * Math.exp(-v * v * (v < 0 ? 2.6 : 1.5)) * lim((h - y) / 10, 0, 1), k = (y * w + x) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; d.data[k + 3] = 255 * a; }
    g.putImageData(d, 0, 0); return t;
  }
  // o que se acrescenta às ilustrações (arte/cenarios.py). baixo: o gramado a mais. troca: o que muda quando a casinha comprada entra no lugar da pintada. folha: em cima, o pedaço sem ela; embaixo, o recorte (branco) das plantas que passam na frente
  const recebe = d => Object.assign(MAIS_ARTE, d);
  const FS_FRENTE = `precision highp float;varying vec2 v_;uniform sampler2D s,mk;uniform vec4 o;uniform float a;` + NOITE + NA_TEX + `void main(){vec2 q=(v_-o.xy)/o.zw;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)discard;float k=smoothstep(.06,.94,texture2D(mk,vec2(q.x,.5+clamp(q.y,.004,.996)*.5)).r)*a;if(k<.004)discard;gl_FragColor=vec4(noite(texture2D(s,naTex(v_)).rgb,v_),1.)*k;}`;
  return {CASAS, LUZ, SITIO, arte: id => MAIS_ARTE[id] || {}, recebe, LINHAS, MAIS, estica, FS_FRENTE, estudio, casa, piso, tufo, monte, VS_CENA, FS_CENA, VS_CAPIM, FS_CAPIM, VS_FOLHA, FS_FOLHA, FS_VEU, TARDE, SOL_TARDE};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_LUGAR;

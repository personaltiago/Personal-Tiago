// Lugares onde o pet vive: o estúdio redondo e os seis ambientes do aplicativo.
// A ilustração do ambiente entra como está no aplicativo, sem retoque. Quem se ajusta é a câmera do pet: ela é calculada para o chão 3D cair em cima do chão pintado.
// Ilustração: u e v em alturas da imagem (v 0 no topo, 1 embaixo; u de 0 a 1,5). Mundo: unidades do corpo do pet, x para a direita, z para quem olha, chão em y = 0.
const AP_PET_LUGAR = (() => {
  'use strict';
  const {sin, cos, tan, atan, min, max, abs, hypot, sqrt, PI} = Math, lim = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  // as medidas do jogo anterior: linhas [v, uEsquerda, uDireita] onde ele pisa, ponto onde entrega a bola e força da sombra
  // luz: sol (direção de onde vem, no mundo), cor do sol, do céu, do chão que rebate e de quem olha
  const CASAS = {
    'home-yard': {nome: 'Quintal', area: [[.60, .16, .72], [.70, .10, .92], [.80, .08, 1.12], [.90, .10, 1.30]], frente: [.62, .74], sombra: .62},
    'home-bamboo': {nome: 'Bambuzal', area: [[.62, .14, .82], [.72, .10, 1.02], [.82, .10, 1.00], [.90, .12, 1.02]], frente: [.58, .74], sombra: .56},
    'home-forest': {nome: 'Floresta', area: [[.58, .12, .72], [.68, .10, .86], [.78, .10, .78], [.88, .20, .74]], frente: [.50, .72], sombra: .62},
    'home-lake': {nome: 'Lago', area: [[.60, .12, .56], [.70, .10, .80], [.80, .10, .98], [.90, .12, 1.06]], frente: [.55, .74], sombra: .56},
    'home-cabin': {nome: 'Cabana', area: [[.66, .14, .84], [.74, .10, 1.10], [.82, .30, 1.20], [.89, .30, 1.10]], frente: [.70, .77], sombra: .60},
    'home-night': {nome: 'Luar', area: [[.62, .14, .78], [.70, .10, .92], [.80, .10, .84], [.87, .12, .72]], frente: [.48, .73], sombra: .70}
  };
  // sol: de onde vem, no mundo (x para a direita, y para cima, z para quem olha) · corSol, ceu, chao (o que a grama devolve) e frente (preenchimento) · tom: cor geral · corSombra e escuro: sombra no gramado
  // lida em cada ilustração: no quintal, no lago e na cabana o sol está à esquerda; no bambuzal e na floresta, à direita; no jardim, lua à esquerda e lanternas à direita
  const LUZ = {
    'home-yard': {sol: [-.72, .66, .14], corSol: [1.46, 1.14, .72], ceu: [.43, .45, .47], chao: [.33, .33, .17], frente: [.45, .42, .36], tom: [1.01, 1, .97, 1], corSombra: [.045, .066, .022], escuro: .92},
    'home-bamboo': {sol: [.68, .66, .02], corSol: [1.26, 1.12, .78], ceu: [.44, .50, .51], chao: [.26, .33, .17], frente: [.42, .43, .39], tom: [.98, 1, .97, 1], corSombra: [.034, .064, .026], escuro: .92},
    'home-forest': {sol: [.72, .60, .04], corSol: [1.44, 1.11, .69], ceu: [.41, .46, .52], chao: [.29, .32, .16], frente: [.41, .41, .37], tom: [1.01, 1, .97, 1], corSombra: [.040, .062, .020], escuro: .92},
    'home-lake': {sol: [-.74, .60, .02], corSol: [1.42, 1.10, .72], ceu: [.44, .47, .55], chao: [.29, .33, .17], frente: [.42, .41, .39], tom: [1.01, 1, .98, 1], corSombra: [.036, .064, .024], escuro: .92},
    'home-cabin': {sol: [-.80, .52, .10], corSol: [1.42, 1.03, .62], ceu: [.41, .42, .49], chao: [.28, .29, .15], frente: [.41, .38, .35], tom: [1.01, .985, .955, 1], corSombra: [.040, .056, .020], escuro: .92},
    'home-night': {sol: [-.52, .78, .06], corSol: [.37, .49, .82], ceu: [.112, .158, .285], chao: [.045, .072, .072], frente: [.245, .172, .115], deOnde: [.78, .26, .56], tom: [1, 1, 1.01, 1], corSombra: [.006, .014, .020], escuro: .92}
  };
  // PATAS: quanto as patas da frente avançam para quem olha, com ele de frente e de pé. RECUO: o que falta quando ele deita ou se espreguiça de frente, para elas nunca ficarem atrás da barra
  // tamanho de cada espécie e fase, em alturas da ilustração; uma unidade do corpo vale 1/5,12 dele
  const PATAS = .82, RECUO = {baby: 0, teen: .14, adult: .25}, TAMANHO = {kitten: .325, wolf: .335, capybara: .325}, FASE = {baby: .74, teen: .88, adult: 1}, LONGE = .80, PERTO = 1.14;
  // do centro do corpo até a ponta do focinho: de lado, na beira da ilustração, a cabeça inteira continua na tela (a câmera não passa da borda)
  const FOCINHO = {capybara: {baby: 2.15, teen: 2.12, adult: 2.65}, wolf: {baby: 2.02, teen: 2.05, adult: 2.35}, kitten: {baby: 1.72, teen: 1.70, adult: 1.95}};
  // do centro do corpo até a bola quando ele morde: a bola nunca para mais longe do que isto da beira
  const ALCANCE = {capybara: {baby: 1.52, teen: 1.57, adult: 1.95}, wolf: {baby: 1.81, teen: 1.76, adult: 2.06}, kitten: {baby: 1.58, teen: 1.55, adult: 1.86}};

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

  function casa(id, especie, fase) {
    const c = CASAS[id], a = c.area, v0 = a[0][0], v1 = a[a.length - 1][0], un = TAMANHO[especie] * FASE[fase] / .94 / 5.12, ku = v => un * mix(LONGE, PERTO, (v - v0) / (v1 - v0)); // alturas da ilustração por unidade do corpo, na linha v
    // o pet cresce em linha reta de v0 a v1: isso fixa a linha do horizonte. A inclinação é a do jogo anterior, na linha do meio; dela saem a lente e a distância
    const hz = v0 - LONGE * (v1 - v0) / (PERTO - LONGE), vm = c.frente[1], al = atan((vm + .106) / 2.34), F = (vm - hz) / tan(al), D = F / ku(vm), sa = sin(al), ca = cos(al);
    const naArte = (x, z, y = 0) => { const d = D - y * sa - z * ca; return [.75 + F * x / d, vm - F * (y * ca - z * sa) / d, d]; }, noMundo = (u, v) => { const q = v - vm, z = q * D / (F * sa + q * ca); return [(u - .75) * (D - z * ca) / F, z]; };
    const faixa = v => { if (v <= v0) return [a[0][1], a[0][2]]; for (let i = 1; i < a.length; i++) if (v <= a[i][0]) { const t = (v - a[i - 1][0]) / (a[i][0] - a[i - 1][0]); return [mix(a[i - 1][1], a[i][1], t), mix(a[i - 1][2], a[i][2], t)]; } const f = a[a.length - 1]; return [f[1], f[2]]; };
    const beira = FOCINHO[especie][fase] + .50, alc = beira - ALCANCE[especie][fase] + .06, prende = (u, v, m) => { const du = m * ku(lim(v, v0, v1)), dv = du * sa, V = lim(v, v0 + dv, max(v0 + .03, min(v1, vb - PATAS * ku(v1))) - dv), [e0, d0] = faixa(V), nariz = beira * ku(V), e = max(e0, nariz), d = min(d0, 1.5 - nariz); return [lim(u, e + du, max(e + du, d - du)), V]; }, dentro = (x, z, m = 0) => { const [u, v] = naArte(x, z), [U, V] = prende(u, v, m); return U === u && V === v ? [x, z] : noMundo(U, V); };
    let vb = 9; const [fx, fz] = noMundo(...c.frente); // vb: até que linha da ilustração a barra de baixo deixa ver; as patas da frente e a bola ficam acima dela
    return {
      id, casa: c, luz: LUZ[id], un, al, F, D, vm, hz, ku, naArte, noMundo, faixa, dentro, altura: ALTURA[especie][fase], sola: SOLA, alcance: 4.2, forca: 1, mostra: true, centro: noMundo((a[1][1] + a[1][2]) / 2, vm),
      // v: última linha que a barra de baixo deixa ver. livre: quanto da ilustração cabe entre as barras, na altura
      vista(v, livre = 9) { const k = livre / (ALTURA[especie][fase] + SOLA) / un, cabe = v0 + (k - LONGE) / (PERTO - LONGE) * (v1 - v0); v = min(v - RECUO[fase] * ku(v1), cabe + PATAS * ku(v1)); const mudou = abs(v - vb) > .002; vb = v; return mudou; },
      // quanto falta até a borda naquela direção. Quem já está de fora (a tela mudou de tamanho e a área encolheu) pode andar para dentro
      sobra(x, z, dx, dz) { let s = 0; const fora = q => { const [u, v] = naArte(x + dx * q, z + dz * q), [U, V] = prende(u, v, -.25); return hypot(U - u, V - v); }, f0 = fora(0); if (f0) return fora(.1) < f0 ? 5 : 0; while (s < 5 && !fora(s + .35)) s += .35; if (s < 5) for (let p = .175; p > .01; p /= 2) if (!fora(s + p)) s += p; /* afina: em degraus de .35 ele pararia de uma vez */ return s; },
      ponto(entre) { const v = entre(v0 + .02, max(v0 + .03, min(v1, vb - PATAS * ku(v1))) - .01), [e, d] = faixa(v); return noMundo(entre(e + .03, d - .03), v); },
      prende(b) { const [u, v] = naArte(b.x, b.z), V = lim(v, v0, max(v0 + .04, min(v1 + .015, vb - b.r * ku(v1) * .75))), [e, d] = faixa(V), U = lim(u, max(e - .02, alc * ku(V)), min(d + .02, 1.5 - alc * ku(V))); if (U !== u || V !== v) { [b.x, b.z] = noMundo(U, V); if (V > v) b.vz = abs(b.vz) * .25; else if (V < v) b.vz = -abs(b.vz) * .25; if (U > u) b.vx = abs(b.vx) * .22; else if (U < u) b.vx = -abs(b.vx) * .22; }
        const [px, pz] = dentro(b.x, b.z), dx = b.x - px, dz = b.z - pz, q = hypot(dx, dz), m = ALCANCE[especie][fase] + .04; if (q > m) { const nx = dx / q, nz = dz / q, k = b.vx * nx + b.vz * nz; b.x = px + nx * m; b.z = pz + nz * m; if (k > 0) { b.vx -= 1.25 * k * nx; b.vz -= 1.25 * k * nz; } } }, // no canto, longe de duas beiras ao mesmo tempo, a boca também tem de alcançar
      entrega(u) { const [x, z] = dentro(...(u === undefined ? [fx, fz] : noMundo(lim(u, c.frente[0] - .12, c.frente[0] + .12), c.frente[1]))); return {x, z, psi: 0}; } // sempre no gramado à vista: na tela baixa o lugar de costume fica atrás da barra, e ele empurraria a borda sem chegar
    };
  }

  // ------------------------------------------------------------------ desenho do ambiente: o mesmo do jogo anterior
  // atrás da gaveta a tela passa um pouco da borda: ali o gramado se repete espelhado, sem emenda
  // a ilustração tem 640 px de altura e a tela até 1.800: amplia com borda firme (Catmull-Rom) e devolve textura fina ao gramado, em perspectiva
  const VS_CENA = `attribute vec2 p;uniform vec4 r;varying vec2 v_;void main(){v_=r.xy+vec2(p.x*.5+.5,.5-p.y*.5)*r.zw;gl_Position=vec4(p,0.,1.);}`;
  // com o abajur aceso a mesma ilustração anoitece (nt: cor da noite e quanto dela) e recebe a luz dele no gramado (fo: onde ele está na ilustração, alcance e força). Apagado, nada muda: a ilustração sai como veio
  const NOITE = `uniform vec4 nt,fo;vec3 noite(vec3 r,vec2 v){if(nt.w<=0.&&fo.w<=0.)return r;vec3 l=pow(max(r,0.),vec3(2.2));vec2 d=vec2((v.x-fo.x)*1.5,(v.y-fo.y)*mix(1.25,2.3,step(fo.y,v.y)))/fo.z;float f=fo.w/(1.+dot(d,d)*6.5)*smoothstep(2.5,.5,length(d));l=mix(l,l*nt.rgb,nt.w)+l*vec3(1.,.60,.27)*f;return pow(l,vec3(1./2.2));}`;
  const FS_CENA = `precision highp float;varying vec2 v_;uniform sampler2D s;uniform vec4 luz;uniform vec2 px;uniform vec3 gr;` + NOITE + `
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 v=1.-abs(1.-v_),w0=v*px,c=floor(w0-.5)+.5,f=w0-c,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),m=b+d,o=(c+d/m)/px,i=(c-1.)/px,j=(c+2.)/px;
vec3 r=texture2D(s,vec2(o.x,i.y)).rgb*m.x*a.y+texture2D(s,vec2(i.x,o.y)).rgb*a.x*m.y+texture2D(s,o).rgb*m.x*m.y+texture2D(s,vec2(j.x,o.y)).rgb*e.x*m.y+texture2D(s,vec2(o.x,j.y)).rgb*m.x*e.y;
float w=m.x*a.y+a.x*m.y+m.x*m.y+e.x*m.y+m.x*e.y;r=clamp(r/w,0.,1.);
float g=v.y-gr.x;if(g>0.&&gr.z>0.){float z=1./(g+.10),l=dot(r,vec3(.3,.59,.11)),verde=smoothstep(-.02,.10,r.g-max(r.r*.86,r.b*1.05)),x=(v.x-.5)*z;vec2 e0=vec2(x*118.+z*9.,z*21.-x*13.),e1=vec2(x*232.-z*15.,z*37.+x*31.);float k=n(e0)*.58+n(e1+19.)*.42-.5;r*=1.+k*gr.z*verde*smoothstep(.02,.16,g)*(.55+.45*smoothstep(.1,.5,l));}
gl_FragColor=vec4(noite(r*luz.rgb,v),1.);}`;
  // tufo de capim na frente da pata: o recorte das folhas; a cor é a do próprio cenário no mesmo ponto da tela
  const VS_CAPIM = `attribute vec2 p;uniform vec4 q;uniform float z,vira;varying vec2 v;void main(){v=vec2(p.x*vira*.5+.5,.5-p.y*.5);gl_Position=vec4(q.xy+p*q.zw,z,1.);}`;
  const FS_CAPIM = `precision highp float;varying vec2 v;uniform sampler2D s,cf;uniform vec4 r;uniform vec2 tm;` + NOITE + `void main(){float a=texture2D(s,v).a;vec2 q=r.xy+vec2(gl_FragCoord.x/tm.x,1.-gl_FragCoord.y/tm.y)*r.zw;vec3 c=texture2D(cf,q).rgb*(.80+.34*a*(1.-v.y));gl_FragColor=vec4(noite(c,q),1.)*a;}`;
  function tufo() { // máscara: 74 folhas, sempre as mesmas
    const w = 256, h = 128, t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 74; i++) { const x = 10 + r() * (w - 20), p = 1 - Math.pow(abs(x / w - .5) * 2, 2.2), a = (26 + r() * 74) * p + 8, l = 2.6 + r() * 3.4, k = (r() - .5) * 26; g.globalAlpha = .72 + r() * .28; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - l, h); g.quadraticCurveTo(x - l * .6 + k * .3, h - a * .6, x + k, h - a); g.quadraticCurveTo(x + l * .8 + k * .3, h - a * .55, x + l, h); g.closePath(); g.fill(); }
    g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, h, 0, h - 34); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, '#000'); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(0, 0, w, h); return t;
  }
  return {CASAS, LUZ, estudio, casa, tufo, VS_CENA, FS_CENA, VS_CAPIM, FS_CAPIM};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_LUGAR;

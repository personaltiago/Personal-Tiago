// Abajur: fica num canto da tela, em cima de um toco, com a mesma luz do pet. Aceso, a noite cai e o pet dorme; apagado, amanhece e ele se espreguiça.
// Modelo próprio, em unidades dele: o toco acaba em y = 0 e a cúpula em y = 1. Quem diz onde e quando ele aparece é palco.js.
const AP_PET_ABAJUR = (() => {
  'use strict';
  const T = typeof AP_PET_TRAJE === 'object' ? AP_PET_TRAJE : require('./traje.js'), {malha, grade, tubo, esfera, hex, mix, lim, pot, sorteio} = T, {sin, cos, PI, max, min, floor, abs} = Math, TAU = PI * 2;
  // materiais, lidos por FS: louça esmaltada, linho por fora e por dentro, latão, casca, madeira cortada e lâmpada. x > 0: parte da cordinha, que desce quando alguém puxa
  const LOUCA = 1, LINHO = 2, AVESSO = 3, LATAO = 4, CASCA = 5, CORTE = 6, LAMPADA = 7;
  const CUPULA = {baixo: .545, alto: .985, r0: .425, r1: .232}, LUZ_Y = .745;
  // torno: gira um perfil [[raio, altura], …] em volta do eixo, com curva suave entre os pontos
  function torno(M, pf, cor, mt = {}, nu = 40, k = 2) { const n = pf.length - 1, L = (v, j) => { const s = lim(v, 0, 1) * n, i = min(n - 1, floor(s)), t = s - i, q = h => pf[lim(h, 0, n)][j]; return .5 * (2 * q(i) + (q(i + 1) - q(i - 1)) * t + (2 * q(i - 1) - 5 * q(i) + 4 * q(i + 1) - q(i + 2)) * t * t + (3 * q(i) - q(i - 1) - 3 * q(i + 1) + q(i + 2)) * t * t * t); }; grade(M, (u, v) => { const a = u * TAU, r = max(0, L(v, 0)); return [r * sin(a), L(v, 1), r * cos(a)]; }, nu, n * k, cor, {fecha: true, vira: true, ...mt}); }
  // a cúpula embaúla um pouco para dentro, como pano esticado entre dois aros
  const parede = v => mix(CUPULA.r0, CUPULA.r1, v) - .020 * sin(PI * v), linho = (M, d, des, vira) => grade(M, (u, v) => { const a = u * TAU, r = parede(v) - d; return [r * sin(a), mix(CUPULA.baixo, CUPULA.alto, v), r * cos(a)]; }, 56, 5, [...hex('#f1e4cb'), 1], {des, fecha: true, vira, q: (u, v) => [u, v]});
  function monta() {
    const M = malha(), r = sorteio(23), louca = [...hex('#4f8f96'), 1], latao = [...hex('#c79a4b'), 1];
    // toco: casca com gomos e o corte de cima um pouco torto
    const raio = a => .40 + .020 * sin(a * 3 + .6) + .012 * sin(a * 5 + 2), alto = a => .012 * sin(a + .8);
    grade(M, (u, v) => { const a = u * TAU, h = -.50 * v, R = raio(a) + .012 * sin(a * 13 + 1.7) * min(1, v * 9) + .09 * pot(v, 3); return [R * sin(a), alto(a) * (1 - v) + h, R * cos(a)]; }, 60, 5, (u, v) => [...hex('#6e5138'), mix(.95, .55, v)], {des: CASCA, fecha: true, vira: true, q: (u, v) => [u, v]});
    grade(M, (u, v) => { const a = u * TAU, R = raio(a) * v; return [R * sin(a), alto(a) * v * v + .004, R * cos(a)]; }, 60, 4, (u, v) => { const d = v * raio(u * TAU); return [...hex('#c9a273'), 1 - .42 * Math.exp(-pot(max(0, d - .16) / .075, 2))]; }, {des: CORTE, fecha: true, eixo: [0, 1, 0], q: (u, v) => [u, v]});
    // corpo de louça, barrigudo, com pé e gargalo
    torno(M, [[0, .006], [.150, .006], [.168, .014], [.166, .034], [.140, .050], [.150, .085], [.196, .155], [.214, .235], [.196, .320], [.140, .395], [.084, .440], [.062, .468], [.064, .488]], (u, v) => [...louca.slice(0, 3), mix(1, .62, lim((v - .62) / .3, 0, 1)) * mix(.62, 1, lim(v / .30, 0, 1))], {des: LOUCA, brilho: .80, q: (u, v) => [u, v]}, 44);
    // latão: gargalo, soquete, aranha da cúpula e pináculo
    torno(M, [[.058, .484], [.066, .490], [.066, .504], [.040, .512], [.036, .560], [.052, .575], [.052, .650], [.030, .662], [0, .664]], latao, {des: LATAO}, 20);
    for (const v of [0, 1]) tubo(M, Array.from({length: 40}, (_, i) => { const a = i / 40 * TAU, R = parede(v) - .002; return [R * sin(a), mix(CUPULA.baixo, CUPULA.alto, v), R * cos(a)]; }), .0095, [...hex(v ? '#d8c39a' : '#d8c39a'), 1], {des: LINHO, anel: true, x: 0, q: () => [0, -1]}, 6);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; tubo(M, [[0, .925, 0], [.10 * sin(a), .935, .10 * cos(a)], [(parede(.94)) * sin(a), .955, (parede(.94)) * cos(a)]], .0065, latao, {des: LATAO}, 5); }
    tubo(M, [[0, .66, 0], [0, 1.0, 0]], .0075, latao, {des: LATAO}, 6); esfera(M, [0, 1.022, 0], .026, latao, {des: LATAO}, 14, 10);
    esfera(M, [0, LUZ_Y, 0], .062, [1, .96, .88, 1], {des: LAMPADA}, 14, 10, [1, 1.25, 1]);
    linho(M, 0, LINHO, true); linho(M, .010, AVESSO, false);
    // cordinha com a bolinha de latão, do lado direito, na frente do corpo
    const cx = .195, cz = .255, y0 = .600, y1 = .335; tubo(M, [[cx, y0, cz], [cx, mix(y0, y1, .5), cz], [cx, y1, cz]], .0068, [...hex('#e8dcc0'), 1], {x: 1}, 5); esfera(M, [cx, y1 - .022, cz], .027, latao, {des: LATAO, x: 1}, 14, 10);
    return {id: 'abajur', p: new Float32Array(M.p), nor: M.n, tan: M.t, cor: M.c, mat: M.m, q: M.q, f: new Uint16Array(M.f)};
  }

  // ac: lâmpada (0 a 1) · mexe: cordinha puxada e balanço da cúpula. A luz da lâmpada sai por baixo e por cima da cúpula; no meio, ela atravessa o pano
  const VS = `attribute vec3 p,n,c;attribute vec4 co,mt;attribute vec2 q_;uniform mat4 VP;uniform vec3 olho;uniform vec2 mexe;varying vec4 K,M_;varying vec2 q;varying vec3 N,T,V_,P;void main(){vec3 r=p;r.y-=mexe.x*step(.5,mt.w);float k=smoothstep(.0,.7,p.y)*mexe.y;r.x+=k*p.y;K=co;M_=mt;q=q_;N=n;T=c;P=p;V_=olho-r;gl_Position=VP*vec4(r,1.);}`;
  const fs = (LUZ, RUIDO) => `precision highp float;varying vec4 K,M_;varying vec2 q;varying vec3 N,T,V_,P;uniform sampler2D s;uniform vec4 tom;uniform float ac,px;` + LUZ + RUIDO + `
const vec3 FOGO=vec3(1.,.60,.27);
void main(){float des=floor(M_.z*255.+.5),bri=M_.x,ao=K.a,pano=0.;vec3 e=normalize(V_),n=normalize(N),b=K.rgb,luzP=vec3(0.);if(dot(n,e)<0.)n=-n;vec3 t=normalize(T-n*dot(n,T)),u=cross(n,t);
if(des==1.){float y=P.y+.004*(n3(vec3(P.xz*22.,1.))-.5),k=smoothstep(.040,.048,y);b*=.94+.12*n3(P*9.);b=mix(vec3(.72,.47,.33)*(.88+.22*n3(P*60.)),b,k);bri*=k;}
else if(des==2.||des==3.){float w=q.x*201.06,k=smoothstep(.016,.006,px),aro=q.y<-.5?1.:max(smoothstep(.070,.060,q.y),smoothstep(.922,.932,q.y));n=normalize(n+t*sin(w)*.26*k*(1.-aro));b*=mix(1.,.95+.05*cos(w),k*(1.-aro));b*=.965+.07*n3(vec3(q.x*150.,q.y*46.,2.));b=mix(b,b*vec3(.80,.72,.60),aro);pano=1.-.55*aro;}
else if(des==5.){float r=n3(vec3(sin(q.x*6.2832)*9.,q.y*3.2,cos(q.x*6.2832)*9.)),f=n3(vec3(sin(q.x*6.2832)*30.,q.y*7.,cos(q.x*6.2832)*30.));b*=.55+.80*r*.6+.46*f;n=normalize(n+(t*(f-.5)*1.3+u*(r-.5)*.5));b=mix(b,vec3(.42,.47,.24),smoothstep(.60,.78,n3(P*7.+3.))*.45);}
else if(des==6.){float a=q.x*6.2832,r=q.y*(1.+.035*sin(a*3.+.6)+.03*sin(a*2.+4.)),z=fract(r*7.5+.35*n3(vec3(cos(a)*2.,sin(a)*2.,r*3.)));b*=mix(.74,1.06,smoothstep(.0,.45,z)*smoothstep(1.,.86,z));b*=.93+.14*n3(vec3(cos(a)*r*24.,sin(a)*r*24.,1.));b=mix(b,vec3(.36,.24,.15),smoothstep(.93,.985,q.y));}
b=lin(b);vec3 L=vec3(0.,${LUZ_Y},0.)-P;float d2=dot(L,L),h=clamp((${CUPULA.baixo}-P.y)/max(.02,${LUZ_Y}-P.y),0.,1.),sai=P.y<${CUPULA.baixo}?1.-smoothstep(.20,.50,length(P.xz)*(1.-h)):0.;vec3 l=normalize(L);
luzP=FOGO*ac*sai*max(0.,dot(n,l)*.85+.15)*.95/(d2+.16);if(des==3.)luzP=FOGO*ac*2.1/(1.+d2*7.);
vec3 c;if(des==4.){vec3 f=reflect(-e,n),E=ceu*.80+fre*.55;float z=f.y;vec3 a=mix(chaoL*.9+E*.12,E*1.6,smoothstep(-.25,.75,z));c=b*(a*1.25*ao+sol*(pow(max(0.,dot(f,Ls)),20.)*3.+.24*max(0.,dot(n,Ls)))+luzP*1.4);}
else if(des==7.){c=mix(b*luz(n,1.,1.)*.8,vec3(3.2,2.5,1.5),ac);}
else{float nv=max(0.,dot(n,e)),f3=1.-nv;f3*=f3*f3;c=b*(luz(n,ao,des==3.?.35:1.)+luzP);c+=(sol*.30*clamp(dot(n,Ls)*.7+.45,0.,1.)+ceu*.10)*(b*.75+.05)*f3*ao*(1.-bri*.4);
if(pano>0.&&des==2.){float a=dot(n,Ls);c+=b*sol*.16*max(0.,-a)*pano;float y=P.y-${LUZ_Y},m=exp(-y*y*15.)*.72+.28;c=mix(c,c*.5+b*mix(FOGO,vec3(1.,.80,.50),m*m)*(2.6*m)*(.50+.50*nv)*pano,ac);}
if(bri>0.){float g=mix(18.,120.,bri),z=pow(max(0.,dot(n,normalize(Lf+e))),g),y=pow(max(0.,dot(n,normalize(Ls+e))),g),w=pow(max(0.,dot(n,normalize(l+e))),g);c+=fre*z*.75*bri+ceu*f3*.45*bri*ao+sol*y*.9*bri+FOGO*ac*sai*w*1.5*bri;}}
gl_FragColor=vec4(tela(c*tom.rgb),1.)*tom.a;}`;
  // clarão em volta da cúpula: soma luz ao que já está na tela
  const VS_CLARAO = `attribute vec2 p;uniform vec4 q;varying vec2 v;void main(){v=p;gl_Position=vec4(q.xy+p*q.zw,0.,1.);}`;
  const FS_CLARAO = `precision mediump float;varying vec2 v;uniform vec3 k;void main(){float d=length(v),a=max(0.,1.-d);gl_FragColor=vec4(k*(a*a*a*.75+.25*exp(-d*d*9.)*a),0.);}`;
  return {monta, VS, fs, VS_CLARAO, FS_CLARAO, AT: ['p', 'n', 'c', 'co', 'mt', 'q_'], CUPULA, LUZ_Y};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_ABAJUR;

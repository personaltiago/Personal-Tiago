// Desenho em WebGL: pet (com piscada no fragmento), figuras soltas, cenário ampliado com nitidez e o capim que cobre as patas.
const AP_PET_GL = (() => {
  'use strict';
  const VS = `attribute vec2 p;attribute vec2 t;uniform vec4 m;uniform vec2 d;uniform vec2 e;uniform float prof;uniform vec2 inc;varying vec2 v;
void main(){v=t;vec2 q=vec2(m.x*p.x-m.y*p.y,m.y*p.x+m.x*p.y)*m.zw+d;gl_Position=vec4(q.x*e.x-1.,1.-q.y*e.y,prof+(t.y-inc.y)*inc.x,1.);}`; // prof: só conta quando o desenho confere a profundidade do bicho 3D; inc: a figura inclina para trás (boca do prato)
  // luz do ambiente + rebatida do gramado, que tinge de leve as patas e a barriga
  const FS_PET = `precision highp float;varying vec2 v;uniform sampler2D s;uniform vec4 luz;uniform vec3 chao;uniform vec2 cy;void main(){vec4 c=texture2D(s,v);float k=1.-smoothstep(0.,.42,(gl_FragCoord.y-cy.x)*cy.y);gl_FragColor=vec4(c.rgb*luz.rgb*mix(vec3(1.),chao,k),c.a)*luz.a;}`;
  // pálpebra: desce de cima (piscada) e, no olho feliz, também sobe de baixo; o traço dos cílios fica na borda
  const FS_OLHO = `precision highp float;varying vec2 v;uniform sampler2D s;uniform vec4 luz,o;uniform vec3 linha;uniform vec2 k;uniform float b,h,px,n;
void main(){vec2 d=v-o.xy;d=vec2(d.x*k.x+d.y*k.y,d.y*k.x-d.x*k.y)/o.zw;float x=d.x/1.04,a=sqrt(max(0.,1.-x*x)),L=mix(.34,-.34,h),w=px*1.2;
float g=x*n*b,c=mix(-1.2,L,b)*max(a,.02)+g,f=mix(1.2,L,max(h*b,smoothstep(.7,1.,b)))*max(a,.02)+g;float cobre=max(1.-smoothstep(c-w,c+w,d.y),smoothstep(f-w,f+w,d.y));cobre*=mix(smoothstep(1.,.78,abs(x)),1.,smoothstep(.6,1.,b));if(abs(x)>=1.)cobre=smoothstep(.75,1.,b);
vec4 q=texture2D(s,v);float e=(.035+.085*a)*mix(.7,1.,b),t=1.-smoothstep(e-w,e+w,abs(d.y-c));t*=smoothstep(1.02,.94,abs(x))*smoothstep(.03,.2,b);
vec4 r=q*cobre;r=mix(r,vec4(linha,1.),t*.94);gl_FragColor=vec4(r.rgb*luz.rgb,r.a)*luz.a;}`;
  const FS_FIG = `precision mediump float;varying vec2 v;uniform sampler2D s;uniform vec4 luz;void main(){vec4 c=texture2D(s,v);gl_FragColor=vec4(c.rgb*luz.rgb,c.a)*luz.a;}`;
  // cenário: a ilustração tem 640 px de altura e a tela até 1.800. Amplia com Catmull-Rom (borda firme) e devolve textura fina ao gramado, em perspectiva
  const FS_CENA = `precision highp float;varying vec2 v;uniform sampler2D s;uniform vec4 luz;uniform vec2 px;uniform vec3 gr;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 w0=v*px,c=floor(w0-.5)+.5,f=w0-c,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),m=b+d,o=(c+d/m)/px,i=(c-1.)/px,j=(c+2.)/px;
vec3 r=texture2D(s,vec2(o.x,i.y)).rgb*m.x*a.y+texture2D(s,vec2(i.x,o.y)).rgb*a.x*m.y+texture2D(s,o).rgb*m.x*m.y+texture2D(s,vec2(j.x,o.y)).rgb*e.x*m.y+texture2D(s,vec2(o.x,j.y)).rgb*m.x*e.y;
float w=m.x*a.y+a.x*m.y+m.x*m.y+e.x*m.y+m.x*e.y;r=clamp(r/w,0.,1.);
float g=v.y-gr.x;if(g>0.&&gr.z>0.){float z=1./(g+.10),l=dot(r,vec3(.3,.59,.11)),verde=smoothstep(-.02,.10,r.g-max(r.r*.86,r.b*1.05)),x=(v.x-.5)*z;vec2 e0=vec2(x*118.+z*9.,z*21.-x*13.),e1=vec2(x*232.-z*15.,z*37.+x*31.);float k=n(e0)*.58+n(e1+19.)*.42-.5;r*=1.+k*gr.z*verde*smoothstep(.02,.16,g)*(.55+.45*smoothstep(.1,.5,l));}
gl_FragColor=vec4(r*luz.rgb,1.);}`;
  const FS_CAPIM = `precision highp float;varying vec2 v;uniform sampler2D s,cf;uniform vec4 luz,cr;uniform vec2 cd;void main(){float a=texture2D(s,v).a;vec2 q=vec2(gl_FragCoord.x*cd.x-cr.x,cd.y-gl_FragCoord.y*cd.x-cr.y)*cr.zw;vec3 c=texture2D(cf,q).rgb*(.80+.34*a*(1.-v.y));gl_FragColor=vec4(c,1.)*a*luz.a;}`;
  const FS_ANEL = `precision highp float;varying vec2 v;uniform vec4 luz;void main(){float r=length(v*2.-1.),a=smoothstep(1.,.93,r)*smoothstep(.72,.82,r);gl_FragColor=vec4(luz.rgb,1.)*a*luz.a;}`;
  // bola: esfera de verdade no fragmento. tipo 0 tênis · 1 basquete · 2 praia · 3 novelo; `gi` gira o desenho, a luz fica parada
  const FS_BOLA = `precision highp float;varying vec2 v;uniform vec4 luz;uniform float tipo,gi,fino;uniform vec3 chao;
float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)*7.);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h(i),h(i+e.yxx),f.x),mix(h(i+e.xyx),h(i+e.yyx),f.x),f.y),mix(mix(h(i+e.xxy),h(i+e.yxy),f.x),mix(h(i+e.xyy),h(i+e.yyy),f.x),f.y),f.z);}
void main(){vec2 p=v*2.-1.;p.y=-p.y;p*=1.06;float r=length(p),z=sqrt(max(0.,1.-r*r));vec3 n=vec3(p,z);float c=cos(gi),s=sin(gi);vec3 q=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z);
q=vec3(q.x,q.y*.825-q.z*.565,q.y*.565+q.z*.825);q=vec3(q.x*.878+q.z*.479,q.y,q.z*.878-q.x*.479);
vec3 cor;float bri=.10,ex=26.,al=1.,rel=0.;
if(tipo<.5){float f=q.z-1.75*q.x*q.y;vec3 gr=vec3(-1.75*q.y,-1.75*q.x,1.);float d=abs(f)/length(gr);float k=n3(q*21.)*.6+n3(q*47.)*.4;cor=vec3(.80,.90,.23)*(.80+.34*k);cor=mix(cor,vec3(.97,.97,.92),smoothstep(.090,.055,d));cor*=1.-.26*smoothstep(.055,0.,abs(d-.095));al=1.;r+=(k-.5)*.10*smoothstep(.8,1.,r);bri=.03;ex=8.;}
else if(tipo<1.5){float k=n3(q*58.);cor=vec3(.86,.43,.15)*(.86+.24*k);float a=abs(q.x),b=abs(q.y),e=abs(length(vec2(abs(q.x)-1.12,q.z))-.78);float l=min(min(a,b),e);cor=mix(cor,vec3(.10,.07,.06),smoothstep(.040,.020,l));bri=.16;ex=16.;}
else if(tipo<2.5){float a=atan(q.y,q.x)/6.2831853*6.+6.,i=mod(floor(a),6.),f=fract(a),lado=min(f,1.-f)*length(q.xy);cor=i<.5?vec3(.90,.24,.24):i<1.5?vec3(.97,.96,.92):i<2.5?vec3(.16,.50,.82):i<3.5?vec3(.97,.96,.92):i<4.5?vec3(.98,.77,.18):vec3(.97,.96,.92);cor*=1.-.20*smoothstep(.030,.0,lado);cor=mix(cor,vec3(.97,.96,.92),smoothstep(.985,.990,abs(q.z)));bri=.55;ex=58.;}
else{vec3 e1=q.x+q.y*.3>.18?normalize(vec3(.8,.5,.33)):q.z>.1?normalize(vec3(-.35,.86,.36)):normalize(vec3(.2,-.35,.9));float t=dot(q,e1),w=t*34.+n3(q*6.)*2.4;float fio=.5+.5*cos(w);vec3 lat=normalize(cross(e1,q)+1e-4);float tor=.5+.5*sin(atan(dot(q,cross(e1,vec3(.3,.7,.2))),dot(q,vec3(.7,-.2,.4)))*46.+w);cor=vec3(.80,.24,.36)*(.46+.58*pow(fio,.55))*(.90+.16*tor);cor*=1.+.0*lat.x;bri=.02;ex=6.;r+=(1.-fio)*.03*smoothstep(.85,1.,r);}
vec3 L=normalize(vec3(-.42,.74,.60));float df=max(0.,dot(n,L)),am=.40+.16*n.y;vec3 o=cor*(am+df*.86);o+=cor*chao*vec3(.30,.40,.12)*max(0.,-n.y)*.55;vec3 hv=normalize(L+vec3(0,0,1));o+=vec3(1.,.98,.92)*pow(max(0.,dot(n,hv)),ex)*bri;o+=vec3(1.,.80,.52)*pow(1.-z,3.)*max(0.,n.x*.6+n.y*.7+.1)*.55*(tipo>1.5&&tipo<2.5?.6:1.);
al=1.-smoothstep(1.-fino,1.+fino*.2,r);gl_FragColor=vec4(o*luz.rgb,1.)*al*luz.a;}`;
  function programa(g, vs, fs) {
    const p = g.createProgram(); for (const [t, f] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const s = g.createShader(t); g.shaderSource(s, f); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(s)); g.attachShader(p, s); }
    g.bindAttribLocation(p, 0, 'p'); g.bindAttribLocation(p, 1, 't'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw Error(g.getProgramInfoLog(p));
    const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i); u[a.name] = g.getUniformLocation(p, a.name); } return {p, u};
  }
  function criar(canvas, guarda, cubo) { // guarda: mantém o quadro para foto (cartão da Home e testes); cubo: a cena tem o bicho em 3D
    const op = {alpha: true, premultipliedAlpha: true, antialias: !!cubo, depth: !!cubo, stencil: false, preserveDrawingBuffer: !!guarda, powerPreference: 'default'};
    const g = canvas.getContext('webgl', op) || canvas.getContext('experimental-webgl', op); if (!g) return null;
    const pet = programa(g, VS, FS_PET), olho = programa(g, VS, FS_OLHO), fig = programa(g, VS, FS_FIG), cena = programa(g, VS, FS_CENA), cap = programa(g, VS, FS_CAPIM), aro = programa(g, VS, FS_ANEL), esf = programa(g, VS, FS_BOLA), vb = g.createBuffer(), ib = g.createBuffer();
    const plano = () => { g.bindFramebuffer(g.FRAMEBUFFER, null); g.activeTexture(g.TEXTURE0); for (let i = 2; i < 8; i++) g.disableVertexAttribArray(i); g.enableVertexAttribArray(0); g.enableVertexAttribArray(1); g.disable(g.CULL_FACE); g.disable(g.DEPTH_TEST); g.depthMask(true); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); }; plano();
    let W = 1, H = 1, prof = 0, alto = null;
    // quadrilátero x,y (canto) w,h com o programa já em uso
    const placa = (u, x, y, w, h, uv, vira) => { const a = vira < 0 ? uv[2] : uv[0], c = vira < 0 ? uv[0] : uv[2], P = [x, y, a, uv[1], x + w, y, c, uv[1], x, y + h, a, uv[3], x + w, y + h, c, uv[3]]; quad.set(P); g.uniform4f(u.m, 1, 0, 1, 1); g.uniform2f(u.d, 0, 0); g.uniform2f(u.e, 2 / W, 2 / H); g.uniform1f(u.prof, prof); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, quad, g.DYNAMIC_DRAW); g.vertexAttribPointer(0, 2, g.FLOAT, false, 16, 0); g.vertexAttribPointer(1, 2, g.FLOAT, false, 16, 8); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, qi, g.DYNAMIC_DRAW); g.drawElements(g.TRIANGLES, 6, g.UNSIGNED_SHORT, 0); };
    const quad = new Float32Array(16), qi = new Uint16Array([0, 1, 2, 1, 3, 2]);
    const api = {
      g, perdido: () => g.isContextLost(),
      tamanho(w, h, dpr) { const cw = Math.round(w * dpr), ch = Math.round(h * dpr); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; } g.viewport(0, 0, cw, ch); W = w; H = h; },
      limpa(r = 0, v = 0, b = 0, a = 0) { g.clearColor(r, v, b, a); g.clear(g.COLOR_BUFFER_BIT | (cubo ? g.DEPTH_BUFFER_BIT : 0)); },
      plano, // depois do 3D, volta ao desenho plano
      // z: profundidade do bicho 3D (de AP_PET_BICHO.prof); o que estiver mais perto que isso cobre o desenho. null desliga
      // `topo`: profundidade na borda de cima da próxima figura, quando ela não é um cartão em pé
      fundo(z, topo = null) { alto = topo; if (z === null) { g.disable(g.DEPTH_TEST); prof = 0; } else { g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); prof = z; } g.depthMask(z === null); },
      // textura num quadrilátero qualquer da tela (sombra deitada no chão): cantos 0,0 · 1,0 · 0,1 · 1,1
      quadra(tex, p, luz) { g.useProgram(fig.p); g.uniform4f(fig.u.m, 1, 0, 1, 1); g.uniform2f(fig.u.d, 0, 0); g.uniform2f(fig.u.e, 2 / W, 2 / H); g.uniform1f(fig.u.prof, prof); g.uniform2f(fig.u.inc, 0, 0); g.uniform4fv(fig.u.luz, luz); g.bindTexture(g.TEXTURE_2D, tex); for (let i = 0; i < 4; i++) { quad[i * 4] = p[i][0]; quad[i * 4 + 1] = p[i][1]; quad[i * 4 + 2] = i & 1; quad[i * 4 + 3] = i >> 1; } g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, quad, g.DYNAMIC_DRAW); g.vertexAttribPointer(0, 2, g.FLOAT, false, 16, 0); g.vertexAttribPointer(1, 2, g.FLOAT, false, 16, 8); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, qi, g.DYNAMIC_DRAW); g.drawElements(g.TRIANGLES, 6, g.UNSIGNED_SHORT, 0); },
      textura(fonte, mip) { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, fonte);
        for (const e of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, e, g.CLAMP_TO_EDGE);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); if (mip) g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); return t; },
      // pet: {camadas}; T = {x, y (tela, px), escala (px por unidade), vira (1/-1)}
      pet(p, tex, T, pose, luz = [1, 1, 1, 1], so, chao, pano) { // pano: textura só com o tecido (ou true, sem tecido); o pelo então apenas recorta o que ficaria atrás dele
        g.useProgram(pet.p); const esc = canvas.width / W; g.uniform3fv(pet.u.chao, chao ? chao.cor : [1, 1, 1]); g.uniform2f(pet.u.cy, chao ? canvas.height - chao.y * esc : 0, chao ? 1 / (chao.h * esc) : 0); g.uniform4f(pet.u.m, 1, 0, T.escala * T.vira, -T.escala); g.uniform2f(pet.u.d, T.x, T.y); g.uniform2f(pet.u.e, 2 / W, 2 / H); g.uniform4fv(pet.u.luz, luz);
        g.bindTexture(g.TEXTURE_2D, tex); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib);
        const desenha = c => { g.bufferData(g.ARRAY_BUFFER, c.sai, g.DYNAMIC_DRAW); g.vertexAttribPointer(0, 2, g.FLOAT, false, 16, 0); g.vertexAttribPointer(1, 2, g.FLOAT, false, 16, 8); g.bufferData(g.ELEMENT_ARRAY_BUFFER, c.idx, g.DYNAMIC_DRAW); g.drawElements(g.TRIANGLES, c.idx.length, g.UNSIGNED_SHORT, 0); };
        const pecas = peito => { let teve = false; for (const q of p.pecas || []) { if (!q.tex || !!q.peito !== peito) continue; teve = true; g.bindTexture(g.TEXTURE_2D, q.tex); g.uniform4fv(pet.u.luz, q.tinge ? [luz[0] * q.cor[0], luz[1] * q.cor[1], luz[2] * q.cor[2], luz[3]] : luz); desenha(q); } if (teve) { g.bindTexture(g.TEXTURE_2D, tex); g.uniform4fv(pet.u.luz, luz); } };
        for (const c of p.camadas) { if (so && !so(c.k)) continue; if (pano) { g.blendFunc(g.ZERO, g.ONE_MINUS_SRC_ALPHA); desenha(c); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); if (pano !== true) { g.blendFunc(g.ONE, g.ONE); g.bindTexture(g.TEXTURE_2D, pano); desenha(c); g.bindTexture(g.TEXTURE_2D, tex); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); } } else desenha(c);
          if (c.k === 'CO') pecas(true); if (c.k !== 'CB') continue;
          if (pose.pisca > .01) { g.useProgram(olho.p); g.uniform4f(olho.u.m, 1, 0, T.escala * T.vira, -T.escala); g.uniform2f(olho.u.d, T.x, T.y); g.uniform2f(olho.u.e, 2 / W, 2 / H); g.uniform4fv(olho.u.luz, luz); g.uniform1f(olho.u.b, pose.pisca); g.uniform1f(olho.u.h, pose.feliz || 0);
            for (const q of p.olhos) { const t = Math.min(1, q.tom / 110); g.uniform4fv(olho.u.o, q.olho); g.uniform2f(olho.u.k, Math.cos(q.giro), Math.sin(q.giro)); g.uniform1f(olho.u.n, q.incl); g.uniform3f(olho.u.linha, .17 * t, .09 * t, .07 * t); g.uniform1f(olho.u.px, 1 / Math.max(2, q.raio * T.escala * (canvas.width / W))); desenha(q); }
            g.useProgram(pet.p); }
          pecas(false); }
      },
      cenario(tex, x, y, w, h, t, lugar) { g.useProgram(cena.p); g.disable(g.BLEND); g.uniform4f(cena.u.luz, 1, 1, 1, 1); g.uniform2f(cena.u.px, 960, 640); g.uniform3f(cena.u.gr, lugar.area[0][0] - .05, 0, lugar.capimFino ?? .34); g.bindTexture(g.TEXTURE_2D, tex); placa(cena.u, x, y, w, h, [0, 0, 1, 1], 1); if (y + h < H - .5) placa(cena.u, x, y + h - .5, w, h * .45, [0, .999, 1, .55], 1); g.enable(g.BLEND); }, // por baixo da gaveta o gramado continua espelhado
      capim(mascara, fundo, x, y, w, h, x0, y0, lw, lh, vira) { g.useProgram(cap.p); const k = W / canvas.width; g.uniform4f(cap.u.luz, 1, 1, 1, 1); g.uniform4f(cap.u.cr, x0, y0, 1 / lw, 1 / lh); g.uniform2f(cap.u.cd, k, H); g.uniform1i(cap.u.s, 0); g.uniform1i(cap.u.cf, 1); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, fundo); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, mascara); placa(cap.u, x - w / 2, y - h, w, h, [0, 0, 1, 1], vira); },
      bola(x, y, r, giro, tipo, luz, sy = 1) { g.useProgram(esf.p); g.uniform4fv(esf.u.luz, luz); g.uniform1f(esf.u.tipo, tipo); g.uniform1f(esf.u.gi, giro); g.uniform3f(esf.u.chao, 1, 1, 1); g.uniform1f(esf.u.fino, Math.min(.2, 2.4 / Math.max(6, r * canvas.width / W))); const R = r * 1.06; placa(esf.u, x - R, y - R * sy, R * 2, R * 2 * sy, [0, 0, 1, 1], 1); },
      anel(x, y, rx, ry, a) { g.useProgram(aro.p); g.uniform4f(aro.u.luz, 1, 1, .92, a); placa(aro.u, x - rx, y - ry, rx * 2, ry * 2, [0, 0, 1, 1], 1); },
      // figura centrada em (x,y) na tela, w×h em px, ângulo, uv [u0,v0,u1,v1]
      figura(tex, x, y, w, h, ang = 0, uv = [0, 0, 1, 1], luz = [1, 1, 1, 1], vira = 1) {
        g.useProgram(fig.p); const c = Math.cos(ang), s = Math.sin(ang), hw = w / 2, hh = h / 2, P = [[-hw, -hh, uv[0], uv[1]], [hw, -hh, uv[2], uv[1]], [-hw, hh, uv[0], uv[3]], [hw, hh, uv[2], uv[3]]];
        for (let i = 0; i < 4; i++) { const q = P[i], X = q[0] * vira; quad[i * 4] = X * c - q[1] * s; quad[i * 4 + 1] = X * s + q[1] * c; quad[i * 4 + 2] = q[2]; quad[i * 4 + 3] = q[3]; }
        g.uniform4f(fig.u.m, 1, 0, 1, 1); g.uniform2f(fig.u.d, x, y); g.uniform2f(fig.u.e, 2 / W, 2 / H); g.uniform1f(fig.u.prof, prof); g.uniform2f(fig.u.inc, alto === null ? 0 : (prof - alto) / (uv[3] - uv[1]), uv[3]); g.uniform4fv(fig.u.luz, luz); g.bindTexture(g.TEXTURE_2D, tex);
        g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, quad, g.DYNAMIC_DRAW); g.vertexAttribPointer(0, 2, g.FLOAT, false, 16, 0); g.vertexAttribPointer(1, 2, g.FLOAT, false, 16, 8); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, qi, g.DYNAMIC_DRAW); g.drawElements(g.TRIANGLES, 6, g.UNSIGNED_SHORT, 0);
      }
    };
    return api;
  }
  return {criar};
})();

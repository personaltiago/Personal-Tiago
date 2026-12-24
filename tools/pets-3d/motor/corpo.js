// Corpo 3D do pet, segunda geração: escultura lisa + gomos de pelo sólidos, pelagem pintada e oclusão assadas na placa de vídeo, sombra de verdade.
// WebGL 1 com a mesma imagem em WebGL 2. Tudo é desenhado no espaço do bicho: x lado esquerdo dele, y para cima, z para a frente.
const AP_PET_CORPO = (() => {
  'use strict';
  const NOSSOS = 26;

  // ------------------------------------------------------------------ pedaços de shader
  const RUIDO = `
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}
float risco(vec3 p,vec3 c,float fr,float comp){float s=0.,w=0.;for(int i=0;i<13;i++){float t=(float(i)-6.)/6.,k=1.-t*t*.8;s+=n3((p+c*t*comp)*fr)*k;w+=k;}return clamp(.5+(s/w-.5)*2.6,0.,1.);}
float fio(vec3 p,vec3 c,float fr,float comp){float s=0.,w=0.;for(int i=0;i<27;i++){float t=(float(i)-13.)/13.,k=1.-t*t*.8;s+=n3((p+c*t*comp)*fr)*k;w+=k;}return clamp(.5+(s/w-.5)*3.4,0.,1.);}
float passo(float a,float b,float v){float t=clamp((v-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}`;
  const CODIGO = `vec4 grava(float z){vec4 e=fract(z*vec4(1.,255.,65025.,16581375.));e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);return e;}`;
  const LEITURA = `float le(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}`;
  const OSSOS = `attribute vec4 o,w;uniform vec4 B[${NOSSOS * 3}];vec4 x_,y_,z_;void ossos(){int a=int(o.x+.5)*3,b=int(o.y+.5)*3,d=int(o.z+.5)*3,e=int(o.w+.5)*3;x_=B[a]*w.x+B[b]*w.y+B[d]*w.z+B[e]*w.w;y_=B[a+1]*w.x+B[b+1]*w.y+B[d+1]*w.z+B[e+1]*w.w;z_=B[a+2]*w.x+B[b+2]*w.y+B[d+2]*w.z+B[e+2]*w.w;}
vec3 lp(vec3 q){vec4 P=vec4(q,1.);return vec3(dot(x_,P),dot(y_,P),dot(z_,P));}vec3 lv(vec3 q){return vec3(dot(x_.xyz,q),dot(y_.xyz,q),dot(z_.xyz,q));}`;

  // Luz: sol quente de lado e por trás, céu frio, chão que devolve cor e um preenchimento macio de quem olha. Contas em luz linear.
  const LUZ = `uniform vec3 Ls,Lf,sol,ceu,chaoL,fre;uniform mat4 SM;uniform sampler2D sm;uniform vec4 sp;` + LEITURA + `
float um(vec2 q,float z){return step(z,le(texture2D(sm,q)));}
float sombra(vec3 p,vec3 n){if(sp.x<=0.)return 1.;float nl=dot(n,Ls);vec4 q=SM*vec4(p+n*(.016+.030*(1.-clamp(nl,0.,1.))),1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float z=min(s.z-.0012,.998),a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832;vec2 r=vec2(cos(a),sin(a))*sp.y,t=vec2(-r.y,r.x);
return (um(s.xy+r,z)+um(s.xy-r,z)+um(s.xy+t,z)+um(s.xy-t,z)+um(s.xy+(r+t)*.45,z)+um(s.xy-(r+t)*.45,z))/6.;}
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 tela(vec3 c){c=c*(1.+c*.12)/(1.+c*.50);return pow(max(c,0.),vec3(1./2.2));}
vec3 luz(vec3 n,float ao,float sb){float d=dot(n,Ls),k=clamp((d+.22)/1.22,0.,1.);vec3 ac=vec3(pow(ao,.70),pow(ao,.90),pow(ao,1.0));return mix(chaoL,ceu,.5+.5*n.y)*ac+fre*max(0.,dot(n,Lf)*.62+.38)*ac+sol*k*k*sb*mix(ao,1.,.55);}`;

  // ------------------------------------------------------------------ pele e gomos
  const VS = `attribute vec3 p,n,c;attribute vec2 t;attribute vec4 k,r;uniform mat4 VP;uniform vec3 olho;uniform float canto;` + OSSOS + `varying vec2 v;varying vec3 N,C,V_,P;varying vec4 K;varying vec2 R_;void main(){R_=r.xy;ossos();vec3 q=lp(p+vec3(0.,canto*k.z*step(k.z,.85)*1.275,0.));N=lv(n);C=lv(c);P=q;v=t;K=k;V_=olho-q;gl_Position=VP*vec4(q,1.);}`;
  const FS = `precision highp float;varying vec2 v;varying vec3 N,C,V_,P;varying vec4 K;varying vec2 R_;uniform sampler2D s;uniform vec4 tom;uniform vec3 fresta;uniform float labio,abre;` + LUZ + `
void main(){if(K.w>.9&&K.w<1.1&&labio>.55)discard;vec4 f=texture2D(s,v,-.7);vec3 e=normalize(V_),n=normalize(N),t=normalize(C);float ao=.20+.80*f.a,gomo=K.y;if(K.w>.1&&K.w<.2)ao=mix(ao,1.,.35+.45*abre);else if(gomo>0.)ao=max(ao,.58*abre);
if(!gl_FrontFacing&&gomo>0.)ao*=.80;ao=mix(max(ao,.86),ao,R_.y)*R_.x;
vec3 b=lin(f.rgb);b=mix(b,lin(fresta),labio*step(.3,K.w)*step(K.w,.7));if(K.z>.9){b=vec3(.88,.84,.80);ao=1.;}
float sb=sombra(P,n),nv=max(0.,dot(n,e));vec3 c=b*luz(n,ao,sb);
float pelo=1.-min(1.,K.x*3.);vec3 h=normalize(Ls+e);float th=dot(t,h),br=pow(max(0.,1.-th*th),14.)*max(0.,dot(n,Ls)*.8+.2);c+=sol*(b*.55+.05)*br*.16*sb*ao*pelo;
float f3=1.-nv;f3*=f3*f3;float atras=clamp(dot(n,Ls)*.7+.45,0.,1.);c+=(sol*sb*.42*atras+ceu*.10)*(b*.75+.07)*f3*mix(.35,1.,ao)*mix(.35,1.,pelo);
if(K.x>.01){float z=pow(max(0.,dot(n,normalize(Lf+e))),mix(20.,90.,K.x));c+=vec3(1.,.97,.94)*(z*.40*K.x+f3*.10*K.x);}
gl_FragColor=vec4(tela(c*tom.rgb),1.)*tom.a;}`;

  // ------------------------------------------------------------------ profundidade vista do sol (sombra) e oclusão assada
  const VS_Z = `attribute vec3 p;uniform mat4 VP;varying float z;` + OSSOS + `void main(){ossos();gl_Position=VP*vec4(lp(p),1.);z=gl_Position.z*.5+.5;}`;
  const FS_Z = `precision highp float;varying float z;` + CODIGO + `void main(){gl_FragColor=grava(clamp(z,0.,.99999));}`;
  // na conta da oclusão as pontas dos gomos sobem um pouco mais (alto): a sombra embaixo delas fica larga e macia, e cada gomo se lê
  const VS_Z0 = `attribute vec3 p,n;attribute vec4 g;uniform mat4 VP;uniform float alto;varying float z;void main(){gl_Position=VP*vec4(p+normalize(n)*alto*g.w*g.x*g.x,1.);z=gl_Position.z*.5+.5;}`;
  const VS_AO = `attribute vec2 t;attribute vec3 p,n;attribute vec4 g;uniform mat4 VP;uniform vec3 d;uniform float alto;varying vec3 q;varying float l;void main(){vec3 m=normalize(n);l=dot(m,d);q=(VP*vec4(p+m*(.020+alto*g.w*g.x*g.x)+d*.006,1.)).xyz*.5+.5;gl_Position=vec4(t*2.-1.,0.,1.);}`;
  const FS_AO = `precision highp float;varying vec3 q;varying float l;uniform sampler2D s;uniform float peso;` + LEITURA + `
void main(){if(l<=.02)discard;float w=floor(l*7.*peso+.5)/255.,z=q.z-.0010,e=.00065;float a=step(z,le(texture2D(s,q.xy+vec2(e,e*.4))))+step(z,le(texture2D(s,q.xy+vec2(-e*.4,e))))+step(z,le(texture2D(s,q.xy-vec2(e,e*.4))))+step(z,le(texture2D(s,q.xy+vec2(e*.4,-e))));gl_FragColor=vec4(floor(w*255.*a*.25+.5)/255.,w,0.,1.);}`;
  const VS_TELA = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  // junta cor e oclusão (com um borrão curto, só entre pontos pintados)
  const FS_JUNTA = `precision highp float;varying vec2 v;uniform sampler2D s,r;uniform vec2 px;void main(){vec4 c=texture2D(s,v);if(c.a<.25){gl_FragColor=vec4(0.);return;}float a=0.,b=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(float(i),float(j))*px*1.3;vec4 q=texture2D(r,v+o);if(texture2D(s,v+o).a>.25){a+=q.r;b+=q.g;}}float k=b>0.?a/b:1.;k=max(k,(1.-c.a)*2.*.94);gl_FragColor=vec4(c.rgb,.02+.98*clamp(k*1.06,0.,1.));}`;
  const FS_COBRE = `precision highp float;varying vec2 v;uniform sampler2D s;uniform vec2 px;void main(){vec4 c=texture2D(s,v);if(c.a<.01){vec4 m=vec4(0.);float n=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;vec4 q=texture2D(s,v+floor(vec2(cos(a),sin(a))*1.42+.5)*px);if(q.a>.01){m+=q;n+=1.;}}if(n>.5)c=m/n;}gl_FragColor=c;}`;

  // ------------------------------------------------------------------ pelagem pintada no espaço do bicho parado
  const VS_PINTA = `attribute vec2 t;attribute vec3 p,c,q;attribute vec4 a,e,g;varying vec3 P,C,Q;varying vec4 A,E,G;void main(){P=p;C=c;Q=q;A=a*.14-.02;E=e*255.;G=g;gl_Position=vec4(t*2.-1.,0.,1.);}`;
  // P ponto · Q meio do gomo (na pele lisa, o próprio ponto) · C direção do pelo · A distância até orelha por dentro, boca e garra · G gomo: ao longo, de lado, sorteio, é gomo
  const PINTA0 = `precision highp float;varying vec3 P,C,Q;varying vec4 A,E,G;uniform vec3 O,tc,tr,oB_,oT_,ex_,nar;uniform vec4 md,mp,ol,bo_;uniform vec2 fl_;uniform float s_,dy;uniform vec3 cor[12];uniform float jeito;float cab,mat,rabo,j,liso=0.,alvo=0.,livre=0.;vec3 c;` + RUIDO;
  const PINTA1 = `
void main(){c=normalize(C);float pm=floor(E.w+.5);cab=floor(pm/16.);mat=pm-cab*16.;rabo=E.z/255.;j=(risco(P,c,9.,.20)-.5)*1.5;vec3 b;
if(mat>.5&&mat<1.5)b=cor[6]*(.80+.26*passo(.0,.42,(P.z-O.z)/s_));else if(mat>1.5&&mat<2.5)b=vec3(.97,.95,.91);else if(mat>3.5&&mat<4.5)b=cor[7];else if(mat>6.5&&mat<7.5)b=cor[1]*(.94+.10*(risco(P,c,60.,.10)-.5)+.08*passo(.2,1.,G.x));else{
if(G.w>.5)j*=.35;b=marca(mix(P,Q,G.w*.80));
float fi=fio(P,c,88.,.105),me=fio(P+9.1,c,38.,.20),la=risco(P+3.7,c,12.,.30),k=1.-liso,kc=cab>.5?.80:1.;
float l=(fi-.5)*.26+((me-.5)*.17+(la-.5)*.07)*kc;b*=1.+l*k;b=mix(b,b*cor[8],clamp((.55-me)*.9,0.,1.)*.40*k*kc);b=mix(b,b*vec3(1.06,1.0,.93),clamp((la-.5)*1.4,0.,1.)*.5*k);
if(G.w>.5){float ao_=G.x,lado=abs(G.y*2.-1.);float sai=passo(.12,.50,ao_);b*=1.+((G.z-.5)*.15+.05*passo(.5,1.,ao_)+.09*passo(.62,.98,lado)*passo(.35,.7,ao_))*sai;b=mix(b,b*vec3(1.05,1.,.93),step(.55,G.z)*sai*.7);b=mix(b,cor[1],bo_.z*passo(.30,1.,ao_)*passo(.25,.75,G.z)*(1.-alvo)*step(rabo*0.,.5));}
if(cab<.5&&G.w<.5)b=mix(b,cor[7],1.-passo(.0,.014,A.z));}
gl_FragColor=vec4(clamp(b,0.,1.),1.-.5*livre);}`;

  // ------------------------------------------------------------------ olho e pálpebra num casco só: abertura, traços, íris e brilhos calculados no fragmento
  const VS_OLHO = `attribute vec3 p,n,c;attribute vec2 t;uniform vec4 M[3];uniform mat4 VP;uniform vec3 olho,ce;uniform vec2 gi;varying vec3 E,N,C,V_,P;varying vec2 v;varying float sd;void main(){sd=p.x<0.?-1.:1.;vec3 d=normalize(p-vec3(ce.x*sd,ce.yz));E=vec3(d.x*gi.x-d.z*gi.y*sd,d.y,d.z*gi.x+d.x*gi.y*sd);v=t;vec4 q0=vec4(p,1.);vec3 q=vec3(dot(M[0],q0),dot(M[1],q0),dot(M[2],q0));N=vec3(dot(M[0].xyz,n),dot(M[1].xyz,n),dot(M[2].xyz,n));C=vec3(dot(M[0].xyz,c),dot(M[1].xyz,c),dot(M[2].xyz,c));V_=olho-q;P=q;gl_Position=VP*vec4(q,1.);}`;
  const FS_OLHO = `precision highp float;varying vec3 E,N,C,V_,P;varying vec2 v;varying float sd;uniform sampler2D s;uniform vec4 ab,pz,gz,tom,fm;uniform vec3 ir0,ir1,ir2,tr;uniform vec2 ir;uniform float px;` + LUZ + `
float arco(float u){float A=sqrt(max(0.,1.-u*u));return mix(A,pow(A,.72),ab.w);}
float topo(float u){return arco(clamp(u-fm.x*(1.-u*u),-1.,1.));}
float cilio(vec2 q,vec2 a,float g,float L,float w){vec2 d=vec2(cos(g),sin(g)),r=q-a;float o=dot(r,d),t=o/L,e=dot(r,vec2(-d.y,d.x))-.30*L*t*t;return (o<-.02||t>1.)?-1.:w*pow(1.-max(t,0.),.9)-abs(e);}
void main(){vec3 e=normalize(E);vec2 q=vec2(e.x*sd,e.y)*pz.z;float ci=cos(ab.z),si=sin(ab.z);q=vec2(q.x*ci+q.y*si,q.y*ci-q.x*si);float w=px*1.1,pi=pz.x,fe=pz.y,u=clamp(q.x/ab.x,-1.,1.),A=arco(u),At=topo(u),fim=max(pi*fe,smoothstep(.55,1.,pi));
float fc=mix(-.42,.30,fe)*ab.y*A+(1.-fe)*.04*u*ab.y,yt=mix(ab.y*At,fc,pi),yb=mix(-ab.y*A*fm.y,fc,fim),dentro=(1.-smoothstep(yt-w,yt+w,q.y))*smoothstep(yb-w,yb+w,q.y)*(1.-smoothstep(1.-w/ab.x,1.,abs(q.x)/ab.x));
vec3 n=normalize(N),V=normalize(V_);float sb=sombra(P,n);vec3 L=luz(n,1.,sb);
vec2 gg=sd>0.?gz.xy:gz.zw,pl=e.xy*pz.z,g=pl-gg;float d=length(g),R=ir.x,pu=ir.y,k=R/.18,h=g.y/R,rr=clamp(d/R,0.,1.),an=atan(g.x,-g.y);
vec3 bl=vec3(.90,.875,.86)*mix(1.,.72,smoothstep(.45,1.05,length(q/ab.xy)));bl=mix(bl,bl*vec3(1.,.80,.74),smoothstep(-.62,-1.02,u)*.8);
float fi=.5+.5*sin(an*23.+sin(an*7.)*1.9);vec3 I=mix(ir1,ir0,smoothstep(-.85,.55,h));I=mix(I,ir1*1.25+.04,smoothstep(.70,.05,length(vec2(g.x*.80,g.y+R*.66))/R)*.75);I*=.88+.22*fi*smoothstep(.40,.85,rr);I=mix(I,ir0*.22,smoothstep(.74,.99,rr)*.92);
vec3 o=mix(bl,I,1.-smoothstep(R-w,R+w,d));vec2 gp=g-vec2(0.,R*.03);o=mix(o,mix(ir2,vec3(.010,.007,.010),smoothstep(-.95,.10,gp.y/pu)),1.-smoothstep(pu-w*1.8,pu+w*1.8,length(gp)));
o*=1.-.62*smoothstep(yt-.105*(ab.y/.17),yt+.004,q.y);vec3 c=lin(o)*mix(vec3(1.05),L,.55);
float hr=R*.21;vec2 hb=vec2(.050,.052)*k;c=mix(c,vec3(1.35),1.-smoothstep(hr-w,hr+w,length((g-hb)*vec2(1.,.92))));c+=vec3(.30,.32,.36)*(1.-smoothstep(hr*.55-w*2.,hr*.55+w*2.,length(g-vec2(-.058,-.066)*k)));
vec3 r=reflect(-V,n);c+=vec3(.55,.60,.68)*(.03+.12*pow(1.-max(0.,dot(n,V)),4.))*smoothstep(-.1,.7,r.y);
vec4 tx=texture2D(s,v,-.7);vec3 pe=lin(tx.rgb);float ao=.20+.80*tx.a;float cr=yt+.070*(1.-pi*.7);pe*=1.-.30*(1.-smoothstep(.0,.020,abs(q.y-cr)))*smoothstep(1.10,.5,abs(q.x)/ab.x)*step(.02,A);vec3 bp=pe,PP=pe*luz(n,ao,sb)*(1.-.30*(1.-smoothstep(.0,.085,q.y-yt))*step(yb,q.y)*smoothstep(.0,.35,A));PP*=1.-.16*(1.-smoothstep(.0,.05,yb-q.y))*step(q.y,yb)*smoothstep(.0,.35,A);{vec3 hh=normalize(Ls+V);float th=dot(normalize(C),hh),br=pow(max(0.,1.-th*th),14.)*max(0.,dot(n,Ls)*.8+.2),f3=1.-max(0.,dot(n,V));f3*=f3*f3;PP+=sol*(bp*.55+.05)*br*.16*sb*ao+(sol*sb*.42*clamp(dot(n,Ls)*.7+.45,0.,1.)+ceu*.10)*(bp*.75+.07)*f3*mix(.35,1.,ao);}
// traço dos cílios: grosso em cima e mais grosso para fora, fininho embaixo
vec2 a2=ab.xy+vec2(.018,.010)*pz.w;float u2=clamp((q.x-.006)/a2.x,-1.,1.),A2=arco(u2),T2=topo(u2),gr=fm.z*pz.w*mix(.45,1.35,smoothstep(-.9,.75,u2)),to=mix(a2.y*T2+gr,fc+gr*.75*A2,pi),ba=mix(-ab.y*A2*fm.y-.008*pz.w*smoothstep(-.6,.6,u2),fc-.012*A2,fim),li=(1.-smoothstep(to-w,to+w,q.y))*smoothstep(ba-w,ba+w,q.y)*(1.-smoothstep(1.-w/a2.x,1.,abs(q.x-.006)/a2.x)),cc=0.;
for(int i=0;i<3;i++){float z=float(i),u0=.97-.135*z,A0=topo(u0),y0=mix(a2.y*A0+fm.z*.6,(mix(-.42,.30,fe)*arco(u0)+(1.-fe)*.04*u0)*ab.y,pi)-.010,a0=(.30+z*.26)*mix(1.,-.5,pi*(1.-fe))-.55*pi*(1.-fe);cc=max(cc,smoothstep(-w,w,cilio(q,vec2(u0*a2.x-.010,y0),a0,fm.w*(1.-.17*z)*pz.w,.030*pz.w)));}
vec3 fora=mix(PP,lin(tr)*mix(vec3(1.),L,.6),clamp(max(li,cc*step(.05,ab.z+pz.w)),0.,1.));c=mix(fora,c,dentro);gl_FragColor=vec4(tela(c*tom.rgb),1.)*tom.a;}`;

  // chão: só a sombra projetada e a de contato (multiplicadas por quem chama, via alfa). relva: na grama a borda da sombra se desfaz nas folhas
  const VS_CHAO = `attribute vec2 p;uniform mat4 VP;uniform float raio;varying vec3 P0;void main(){P0=vec3(p.x*raio,0.,p.y*raio);gl_Position=VP*vec4(P0,1.);}`;
  const FS_CHAO = `precision highp float;varying vec3 P0;uniform vec4 pe[4];uniform vec3 corpoS,corS;uniform float raio,forca,relva,macio,peso;uniform vec2 larg,gi,on;` + LUZ + `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
void main(){vec3 P=P0;float fo=1.;if(relva>0.){vec2 w=vec2(P0.x*gi.x+P0.z*gi.y,P0.z*gi.x-P0.x*gi.y)+on;float a=n2(w*vec2(15.,5.))-.5,b=n2(w*vec2(31.,11.)+7.)-.5;w=vec2(a*.10+b*.06,a*.34+b*.22)*relva;P.xz+=vec2(w.x*gi.x-w.y*gi.y,w.y*gi.x+w.x*gi.y);fo=1.-.30*relva*(a+b+.35);}vec4 q=SM*vec4(P,1.);vec3 s=q.xyz*.5+.5;float z=min(s.z-.0015,.998),l=0.;if(sp.x>0.){float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));for(int i=0;i<12;i++){float f=float(i),r=sqrt((f+.5)/12.)*sp.y*2.6*macio,g=f*2.39996;l+=um(s.xy+R*vec2(cos(g),sin(g))*r,z);}l=1.-l/12.;}
float c=0.;for(int i=0;i<4;i++){vec2 d=(P.xz-pe[i].xy)/larg;c=max(c,exp(-dot(d,d)*1.1)*pe[i].w/(1.+pe[i].z*5.));}vec2 d=(P.xz-corpoS.xy)/vec2(.95,1.75);c=1.-(1.-c*.62)*(1.-.34*exp(-dot(d,d)*1.3)*corpoS.z);
float bo=1.-smoothstep(raio*.62,raio*.98,length(P0.xz)),a=(1.-(1.-l*peso)*(1.-c))*bo*forca*fo;gl_FragColor=vec4(corS*a,a);}`;

  // bola de tênis: mesma luz, mesma câmera e mesma sombra do pet, para as duas coisas estarem no mesmo lugar
  const VS_BOLA = `attribute vec3 p;uniform mat4 VP;uniform vec4 b;uniform vec3 G[3];uniform vec2 gi;varying vec3 N,O,P;void main(){O=p;vec3 w=G[0]*p.x+G[1]*p.y+G[2]*p.z;N=vec3(w.x*gi.x-w.z*gi.y,w.y,w.z*gi.x+w.x*gi.y);P=b.xyz+N*b.w;gl_Position=VP*vec4(P,1.);}`;
  const FS_BOLA = `precision highp float;varying vec3 N,O,P;uniform vec4 tom;uniform vec3 olho;uniform float chaoY;` + LUZ + RUIDO + `
void main(){vec3 n=normalize(N),o=normalize(O),e=normalize(olho-P);float f=abs(o.z*.92+o.x*o.x-o.y*o.y)/length(vec3(2.*o.x,2.*o.y,.92)),li=1.-smoothstep(.028,.050,f),fe=n3(o*24.)*.55+n3(o*57.)*.45,nv=max(0.,dot(n,e));vec3 c=mix(vec3(.60,.70,.10)*(.80+.40*fe),vec3(.86,.86,.80)*(.94+.12*fe),li);
float ao=mix(1.,.50+.50*smoothstep(-1.,.35,n.y),chaoY),sb=sombra(P,n);c*=luz(n,ao,sb);c+=(sol*sb*.30+ceu*.30+fre*.10)*vec3(.80,.88,.50)*pow(1.-nv,3.)*ao*.30;gl_FragColor=vec4(tela(c*tom.rgb),1.)*tom.a;}`;

  // ------------------------------------------------------------------ roupas, acessórios e objetos: malha própria com cor por vértice, na mesma luz e na mesma sombra do pet. O desenho do tecido sai no fragmento
  // co: cor e sombra própria · mt: brilho, metal, desenho, variante · q_: posição no tecido
  const HALTER = `float caixa(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}float halter(vec2 q){q.x=abs(q.x);return min(caixa(q,vec2(.42,.060),.02),min(caixa(q-vec2(.40,0.),vec2(.075,.33),.05),caixa(q-vec2(.60,0.),vec2(.070,.225),.05)));}`;
  const VS_PECA = `attribute vec3 p,n,c;attribute vec4 co,mt;attribute vec2 q_;uniform mat4 VP;uniform vec3 olho;` + OSSOS + `varying vec4 K,M_;varying vec2 q;varying vec3 N,T,V_,P,R;void main(){ossos();vec3 r=lp(p);N=lv(n);T=lv(c);K=co;M_=mt;q=q_;R=p;P=r;V_=olho-r;gl_Position=VP*vec4(r,1.);}`;
  const FS_PECA = `precision highp float;varying vec4 K,M_;varying vec2 q;varying vec3 N,T,V_,P,R;uniform sampler2D s;uniform vec4 tom,logo;uniform float px;` + LUZ + RUIDO + HALTER + `
void main(){float des=floor(M_.z*255.+.5),bri=M_.x,met=M_.y,ao=K.a,fel=1.;vec3 e=normalize(V_),n=normalize(N),b=K.rgb;float verso=step(dot(n,e),0.);if(verso>.5)n=-n;vec3 t=normalize(T-n*dot(n,T)),u=cross(n,t);
if(des==1.){vec2 z=q*5.2;z.x+=.5*mod(floor(z.y),2.);vec2 c=fract(z)-.5;float a=atan(c.y,c.x),l=length(c),f=min(l-.085,abs(l-.235)-.052*smoothstep(-.35,.5,cos(a*8.)));b=mix(vec3(.95,.90,.83),b,smoothstep(-.02,.03,f));}
else if(des==2.){vec2 z=q*17.;z.x+=.5*mod(floor(z.y),2.);b=mix(vec3(.93,.92,.88),b,smoothstep(.17,.24,length(fract(z)-.5)));}
else if(des==3.){float w=q.x*6.2832,s_=sin(w);n=normalize(n+t*s_*.62);b*=mix(.70,1.05,.5+.5*cos(w));b*=.97+.05*cos(q.y*42.+s_*2.);}
else if(des==4.){b=mix(b,vec3(.17,.18,.19),smoothstep(.02,-.02,abs(abs(q.y)-.36)-.10)*.92);float z=n3(vec3(q.x*2.6,q.y*9.,1.));b*=.72+.50*z;n=normalize(n+t*(n3(vec3(q.x*2.6+4.,q.y*9.,7.))-.5)*.7);}
else if(des==5.){b*=.94+.12*n3(R*42.);}
else if(des==6.){float s_=M_.w>.5?min(abs(q.y-.92),min(abs(q.y-.80),abs(q.y-.68)))*.42:min(q.x,1.-q.x)*.5;b*=1.-.35*smoothstep(.014,.004,s_);b*=.96+.08*n3(R*46.);}
else if(des==7.){if(halter(q)>0.)discard;}
else if(des==8.){fel=0.;b=mix(vec3(.30,.20,.17),vec3(.035,.035,.05),smoothstep(-.95,.55,q.y));float z=smoothstep(.02,.0,abs(q.x*.8+q.y-.62)-.13)+.6*smoothstep(.02,.0,abs(q.x*.8+q.y-.25)-.045);b+=vec3(.55,.60,.68)*z*.34;}
else if(des==9.){float z=abs(q.x-.5);b=mix(vec3(.98,.82,.20),vec3(.10,.50,.27),smoothstep(.155,.185,z));b*=.96+.05*cos(q.y*60.);}
else if(des==11.){vec4 d=texture2D(s,vec2(q.x,q.y*2.),-.5);n=normalize(n-(t*(d.r-.5)+u*(d.g-.5))*2.4*(verso>.5?-1.:1.));ao=d.b*mix(.86,1.,d.a);b*=.95+.10*n3(R*44.);if(logo.z>0.&&R.z>logo.w){float h=halter((R.xy-logo.xy)/logo.z);b=mix(b,vec3(.13,.13,.15),1.-smoothstep(-.012,.012,h));}}
else if(des==12.){float w=q.x*6.2832;n=normalize(n+t*0.+normalize(cross(n,t))*0.);b*=mix(.66,1.06,.5+.5*cos(w));b*=.96+.08*n3(R*44.);}
if(verso>.5)ao*=.55;b=lin(b);float sb=sombra(P,n),nv=max(0.,dot(n,e));vec3 c;
if(met>.5){vec3 f=reflect(-e,n),amb=mix(chaoL*.75,ceu*1.7,smoothstep(-.35,.55,f.y))+fre*1.5*smoothstep(.55,.98,dot(f,Lf));vec3 F=b+(1.-b)*pow(1.-nv,5.);c=F*(amb*mix(.30,1.,ao)*1.25+sol*sb*(pow(max(0.,dot(f,Ls)),22.)*3.2+.22*max(0.,dot(n,Ls))));}
else{c=b*luz(n,ao,sb);float f3=1.-nv;f3*=f3*f3;c+=(sol*sb*.34*clamp(dot(n,Ls)*.7+.45,0.,1.)+ceu*.10)*(b*.75+.05)*f3*fel*mix(.35,1.,ao);
if(bri>0.){float g=mix(18.,120.,bri),z=pow(max(0.,dot(n,normalize(Lf+e))),g),y=pow(max(0.,dot(n,normalize(Ls+e))),g);c+=vec3(1.,.98,.95)*(z*.42*bri+f3*.30*bri*ao)+sol*sb*y*.9*bri;}}
gl_FragColor=vec4(tela(c*tom.rgb),1.)*tom.a;}`;
  // dobras do pano, assadas uma vez no atlas da pele: rg inclinação, b quanto o corpo nu enxerga o céu, a altura
  const VS_DOBRA = `attribute vec2 t;attribute vec3 p,c,n;varying vec3 P,C,Nn;varying vec2 v;void main(){P=p;C=c;Nn=n;v=t;gl_Position=vec4(t.x*2.-1.,t.y*4.-1.,0.,1.);}`;
  // leque de pregas que nasce na axila, anéis tortos na manga e um franzido curto junto da barra; o peito e as costas ficam esticados
  const FS_DOBRA = `precision highp float;varying vec3 P,C,Nn;varying vec2 v;uniform sampler2D s;uniform vec4 pl[3];uniform vec3 om;uniform float solto;` + RUIDO + `
float prega(float w){float c=.5+.5*cos(w);return c*c*(2.-c);}
float dob(vec3 p){float a=n3(p*1.15+3.)-.5,b=n3(p*2.3+17.)-.5;vec3 q=vec3(abs(p.x),p.yz)-om;float r=length(q),el=asin(clamp(q.y/max(r,.01),-1.,1.)),az=atan(q.x+.5,q.z);
float le=prega(el*7.5+a*6.+b*1.6+az*.7)*smoothstep(.08,.40,r)*exp(-r*r*.95),my=dot(pl[2],vec4(p,1.)),ma=prega(my*13.+a*7.+q.z*3.4+q.x*2.)*(1.-smoothstep(.14,.52,my))*smoothstep(.62,.30,abs(q.x)),bd=dot(pl[1],vec4(p,1.)),ba=prega(atan(p.x,p.y-om.y-.1)*15.+a*7.)*(1.-smoothstep(.10,.42,bd))*step(-.2,p.y-om.y);
return le*1.05+ma*.55+ba*.30+(a*.5+b*.22+.36)*.55;}
void main(){vec3 n=normalize(Nn),c=normalize(C-n*dot(n,C)),b=cross(n,c);float h=dob(P),e=.02,k=.050*solto/e;vec4 o=texture2D(s,v);float ao=o.g>0.?clamp(o.r/o.g*1.06,0.,1.):1.;gl_FragColor=vec4(.5+(dob(P+c*e)-h)*k,.5+(dob(P+b*e)-h)*k,ao,clamp(.1+.6*h,0.,1.));}`;

  // ------------------------------------------------------------------ utilidades
  const norma = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // câmera de sol: caixa reta de raio r em volta de `alvo`, olhando contra a direção d
  function solar(d, alvo, r, fundo = r) { const z = norma(d), x = norma(cruz(Math.abs(z[1]) > .95 ? [0, 0, 1] : [0, 1, 0], z)), y = cruz(z, x), t = v => -(v[0] * alvo[0] + v[1] * alvo[1] + v[2] * alvo[2]), a = 1 / r, f = -1 / fundo; return new Float32Array([x[0] * a, y[0] * a, z[0] * f, 0, x[1] * a, y[1] * a, z[1] * f, 0, x[2] * a, y[2] * a, z[2] * f, 0, t(x) * a, t(y) * a, t(z) * f, 1]); }
  function programa(g, vs, fs, at) { const p = g.createProgram(); for (const [t, f] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const s = g.createShader(t); g.shaderSource(s, f); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(s) + f.slice(0, 80)); g.attachShader(p, s); }
    at.forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw Error(g.getProgramInfoLog(p)); const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = g.getUniformLocation(p, a.name); } return {p, u}; }

  // canto da boca: quanto cada ponto da cabeça parada acompanha o sorriso (vai em k.z)
  const cantoDe = m => { const [y0, , de, so, zc, ang] = m.labio, Oh = m.olhos, esc = m.s, sv = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }; return p => { const x = p[0] / esc, y = (p[1] - Oh[1]) / esc, z = (p[2] - Oh[2]) / esc, u = Math.atan2(Math.abs(x), Math.max(z - zc, 1e-3)) / (ang * Math.PI / 180), yl = y0 - de * Math.sin(Math.PI * Math.min(1, u / .72)) + so * sv(.30, 1.25, u); return sv(.30, .95, u) * (1 - sv(1.15, 1.75, u)) * Math.exp(-(((y - yl) / .19) ** 2)); }; };

  // do arquivo compacto (meio bicho + gomos inteiros) para os arranjos da placa
  function expande(m) {
    const c = m.campos, n = m.n, E = m.esc, nome = {}, par = [], ng = m.ng; m.ossos.forEach((o, i) => { nome[o.nome] = i; }); m.ossos.forEach((o, i) => { const f = o.nome.slice(-1), b = o.nome.slice(0, -1); par[i] = f === 'E' && nome[b + 'D'] !== undefined ? nome[b + 'D'] : f === 'D' && nome[b + 'E'] !== undefined ? nome[b + 'E'] : i; });
    const big = []; for (const q of m.bigodes || []) for (const sg of [1, -1]) big.push(q.map(p => [p[0] * sg, p[1], p[2]])); const nb = big.reduce((a, q) => a + q.length * 3, 0);
    const N = 2 * n + ng + nb, o = {n: N, base: 2 * n, pos: new Float32Array(N * 3), cen: new Float32Array(N * 3), nor: new Int8Array(N * 4), cb: new Int8Array(N * 4), uv: new Float32Array(N * 2), oss: new Uint8Array(N * 4), pes: new Uint8Array(N * 4), k: new Uint8Array(N * 4), ext: new Uint8Array(N * 4), aux: new Uint8Array(N * 4), g: new Uint8Array(N * 4)};
    const Oh = m.olhos, esc = m.s, cc = m.vest.cc, cr = m.vest.cr, sv = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, lugar = p => [((p[2] - Oh[2]) / esc - cc[2]) / cr[2], ((p[1] - Oh[1]) / esc - cc[1]) / cr[1]];
    const normal = i => { const p = [0, 1, 2].map(j => c.pos[i * 3 + j] / E), nn = [0, 1, 2].map(j => c.nor[i * 3 + j]), cab = c.ext[i * 4 + 3] >= 16; if (p[0] < .22 * esc && c.ext[i * 4 + 3] % 16 === 0 && (!cab || lugar(p)[0] < .6)) nn[0] *= sv(0, .22 * esc, p[0]); return norma(nn); }; // no meio do corpo a superfície é lisa: sem sulco entre as metades
    const naOrelha = i => { let w = 0; for (let j = 0; j < 4; j++) if (c.oss[i * 4 + j] === nome.orelhaE || c.oss[i * 4 + j] === nome.orelhaD) w += c.pes[i * 4 + j] / 255; return w; };
    // o pelo da cabeça sai do nariz para trás; na metade de trás ele desce pela nuca, igual dos dois lados
    const penteia = (p, nn, a, i) => { const l = Math.hypot(nn[1], nn[2]), k = sv(.35, -.30, lugar(p)[0]) * sv(.12, .45, l) * (1 - sv(.05, .45, naOrelha(i))); if (k < .01) return a; const v = [a[0] * (1 - k), a[1] * (1 - k) + nn[2] / l * k, a[2] * (1 - k) - nn[1] / l * k], q = v[0] * nn[0] + v[1] * nn[1] + v[2] * nn[2]; return norma(v.map((x, j) => x - nn[j] * q)); };
    const canto = m.labio && cantoDe(m);
    for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const q = s * n + i, sg = s ? -1 : 1, mat = c.ext[i * 4 + 3] % 16, p = [0, 1, 2].map(j => c.pos[i * 3 + j] / E), nn = normal(i); let cb = [0, 1, 2].map(j => c.cb[i * 3 + j]); if (c.ext[i * 4 + 3] >= 16 && mat === 0) cb = penteia(p, nn, cb.map(v => v / 127), i).map(v => Math.round(v * 127));
      for (let j = 0; j < 3; j++) { const g = j ? 1 : sg; o.cen[q * 3 + j] = o.pos[q * 3 + j] = p[j] * g; o.nor[q * 4 + j] = Math.round(nn[j] * 127) * g; o.cb[q * 4 + j] = cb[j] * g; } o.uv[q * 2] = c.uv[i * 2] / 65535 * .5 + s * .5; o.uv[q * 2 + 1] = c.uv[i * 2 + 1] / 65535 * .5;
      for (let j = 0; j < 4; j++) { o.oss[q * 4 + j] = s ? par[c.oss[i * 4 + j]] : c.oss[i * 4 + j]; o.pes[q * 4 + j] = c.pes[i * 4 + j]; o.ext[q * 4 + j] = c.ext[i * 4 + j]; o.aux[q * 4 + j] = c.aux[i * 4 + j]; }
      o.k[q * 4] = mat === 4 ? 255 : mat === 1 ? 130 : mat === 2 ? 200 : c.ext[i * 4 + 3] < 16 && c.aux[i * 4 + 2] < 60 ? 150 : c.aux[i * 4 + 1] < 56 ? 60 : 0; o.k[q * 4 + 3] = mat === 1 ? 128 : mat === 2 ? 255 : mat === 0 && c.ext[i * 4 + 3] < 16 ? 40 : 0; if (mat === 0 && c.ext[i * 4 + 3] >= 16 && m.labio) o.k[q * 4 + 2] = Math.round(200 * canto(p)); }
    // no meio do corpo os dois lados são o mesmo ponto: levam os mesmos ossos, metade de cada lado, para a emenda não abrir quando ele dobra as pernas
    for (let i = 0; i < n; i++) { if (c.pos[i * 3] / E > .003) continue; const w = {}; for (const q of [i, n + i]) for (let j = 0; j < 4; j++) { const v = o.pes[q * 4 + j]; if (v) w[o.oss[q * 4 + j]] = (w[o.oss[q * 4 + j]] || 0) + v / 510; } const gr = new Map(); for (const [b, v] of Object.entries(w)) { const k = Math.min(+b, par[b]); gr.set(k, (gr.get(k) || 0) + v); } let L = []; for (const [k] of [...gr].sort((a, b) => b[1] - a[1])) { const d = k === par[k] ? [k] : [k, par[k]]; if (L.length + d.length <= 4) L.push(...d); } const t = L.reduce((a, b) => a + (w[b] || 0), 0); let r = 255; for (let j = 0; j < 4; j++) { const v = j < L.length ? (j === L.length - 1 ? r : Math.min(r, Math.round((w[L[j]] || 0) / t * 255))) : 0; r -= v; for (const q of [i, n + i]) { o.oss[q * 4 + j] = j < L.length ? L[j] : 0; o.pes[q * 4 + j] = v; } } }
    // k: x brilho · y gomo · z canto da boca · w pele do corpo (pouco: a sombra assada pesa menos, porque os gomos se abrem quando ele senta), língua (meio) e dente (cheio), escondidos com a boca fechada
    // gomo da cauda do gato: em que altura dela ele nasce, para o risco e a ponta clara continuarem por cima dele
    const RB = [1, 2, 3, 4].map(i => m.ossos[nome['rabo' + i]].p), RQ = [...RB, RB[3].map((v, j) => v + (v - RB[2][j]) * 1.33)], RT = [0, .286, .5, .714, 1], doRabo = i => { let w = 0; for (let j = 0; j < 4; j++) if (c.goss[i * 4 + j] >= nome.rabo1 && c.goss[i * 4 + j] <= nome.rabo4) w += c.gpes[i * 4 + j]; if (w < 128) return 0; const p = [0, 1, 2].map(j => c.gcen[i * 3 + j] / E); let m_ = [1e9, 0]; for (let k = 0; k < 4; k++) { const a = RQ[k], b = RQ[k + 1], ab = b.map((v, j) => v - a[j]), l = ab.reduce((s, v) => s + v * v, 0), t = Math.max(0, Math.min(1, ab.reduce((s, v, j) => s + v * (p[j] - a[j]), 0) / l)), d = Math.hypot(...p.map((v, j) => v - a[j] - ab[j] * t)); if (d < m_[0]) m_ = [d, RT[k] + (RT[k + 1] - RT[k]) * t]; } return Math.max(1, Math.round(m_[1] * 255)); };
    for (let i = 0; i < ng; i++) { const q = 2 * n + i; for (let j = 0; j < 3; j++) { o.pos[q * 3 + j] = c.gpos[i * 3 + j] / E; o.cen[q * 3 + j] = c.gcen[i * 3 + j] / E; o.nor[q * 4 + j] = c.gnor[i * 3 + j]; o.cb[q * 4 + j] = c.gdir[i * 3 + j]; } o.uv[q * 2] = c.guv[i * 2] / 65535; o.uv[q * 2 + 1] = .5 + c.guv[i * 2 + 1] / 65535 * .5; for (let j = 0; j < 4; j++) { o.oss[q * 4 + j] = c.goss[i * 4 + j]; o.pes[q * 4 + j] = c.gpes[i * 4 + j]; o.aux[q * 4 + j] = 255; o.g[q * 4 + j] = j < 3 ? c.gext[i * 4 + j] : 255; } o.ext[q * 4] = 0; o.ext[q * 4 + 1] = 255; o.ext[q * 4 + 2] = m.especie === 'kitten' ? doRabo(i) : 0; o.ext[q * 4 + 3] = c.gext[i * 4 + 3]; o.k[q * 4 + 1] = 255; }
    const G = {pele: [], liso: [], olho: []}; for (let i = 0; i < c.f.length; i += 3) { const a = c.f[i], b = c.f[i + 1], d = c.f[i + 2], mat = c.ext[a * 4 + 3] % 16, L = mat === 0 ? G.pele : mat === 5 ? G.olho : G.liso; L.push(a, b, d, a + n, d + n, b + n); }
    const gf = []; for (let i = 0; i < c.gf.length; i += 3) gf.push(c.gf[i] + 2 * n, c.gf[i + 2] + 2 * n, c.gf[i + 1] + 2 * n);
    // bigodes: fio de três lados que afina até a ponta
    const bf = []; let b0 = 2 * n + ng; for (const q of big) { const L = q.length; q.forEach((p, i) => { const d = norma([0, 1, 2].map(j => q[Math.min(L - 1, i + 1)][j] - q[Math.max(0, i - 1)][j])), u = norma(cruz(d, [0, 0, 1])), v = cruz(d, u), r = .0085 * esc * (1 - i / (L - 1) * .85); for (let a = 0; a < 3; a++) { const x = b0 + i * 3 + a, co = Math.cos(a * 2.0944), si = Math.sin(a * 2.0944); for (let j = 0; j < 3; j++) { const w = u[j] * co + v[j] * si; o.pos[x * 3 + j] = o.cen[x * 3 + j] = p[j] + w * r; o.nor[x * 4 + j] = Math.round(w * 127); o.cb[x * 4 + j] = Math.round(d[j] * 127); } o.uv[x * 2] = .9995; o.uv[x * 2 + 1] = .9995; o.oss[x * 4] = nome.cabeca; o.pes[x * 4] = 255; o.k[x * 4 + 2] = 255; if (i < L - 1) { const y = b0 + i * 3 + (a + 1) % 3; bf.push(x, y, x + 3, y, y + 3, x + 3); } } }); b0 += L * 3; }
    o.f = new Uint16Array([...G.pele, ...gf, ...G.liso, ...bf, ...G.olho]); o.np = G.pele.length; o.ng = gf.length; o.nl = G.liso.length; o.nb = bf.length; o.no = G.olho.length; return o;
  }

  function criar(g, pintores) {
    const an = g.getExtension('EXT_texture_filter_anisotropic'), B = g.BYTE, U = g.UNSIGNED_BYTE, P = {}, pint = {}, prog = (k, vs, fs, at) => P[k] || (P[k] = programa(g, vs, fs, at));
    const buf = (a, t = g.ARRAY_BUFFER) => { const b = g.createBuffer(); g.bindBuffer(t, b); g.bufferData(t, a, g.STATIC_DRAW); return b; }, quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const liga = L => { for (let i = 0; i < 8; i++) { const a = L[i]; if (!a) { g.disableVertexAttribArray(i); continue; } g.bindBuffer(g.ARRAY_BUFFER, a[0]); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, a[1], a[2] || g.FLOAT, !!a[3], a[4] || 0, 0); } };
    const tex0 = (u, t) => { g.activeTexture(g.TEXTURE0 + u); g.bindTexture(g.TEXTURE_2D, t); };
    function alvo(W, H, prof, perto) { const t = g.createTexture(), f = g.createFramebuffer(), r = {t, f, W, H}; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W, H, 0, g.RGBA, U, null); for (const e of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, e, perto ? g.NEAREST : g.LINEAR); for (const e of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, e, g.CLAMP_TO_EDGE); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); if (prof) { r.z = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, r.z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, W, H); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, r.z); } return r; }
    const larga = (a, tex) => { g.deleteFramebuffer(a.f); if (a.z) g.deleteRenderbuffer(a.z); if (tex) g.deleteTexture(a.t); };

    function carrega(m) { const d = m.pronto || expande(m), o = {m, d}; for (const k of ['pos', 'cen', 'nor', 'cb', 'uv', 'oss', 'pes', 'k', 'ext', 'aux', 'g']) o[k] = buf(d[k]); o.f = buf(d.f, g.ELEMENT_ARRAY_BUFFER); o.opaco = d.np + d.ng + d.nl + d.nb; o.semBigode = d.np + d.ng + d.nl; return o; }
    function solta(o) { for (const k of ['pos', 'cen', 'nor', 'cb', 'uv', 'oss', 'pes', 'k', 'ext', 'aux', 'g', 'f']) g.deleteBuffer(o[k]); if (o.oclui) g.deleteTexture(o.oclui); if (o.nu) g.deleteTexture(o.nu); despe(o); o.oclui = o.nu = null; }

    // oclusão: o bicho parado visto de 72 direções; cada ponto do atlas conta de quantas ele enxerga o céu
    function oclui(o, T, nu) { // nu: só a pele, sem os gomos, para o pano que fica por cima dela
      const quantos = nu ? o.d.np : o.semBigode, z = alvo(nu ? 512 : 1024, nu ? 512 : 1024, true, true), A = alvo(T, T, false, true), pz = prog('z0', VS_Z0, FS_Z, ['p', 'n', 'g']), pa = prog('ao', VS_AO, FS_AO, ['t', 'p', 'n', 'g']), n = nu ? 48 : 72, meio = [0, 2.1, .1], R = 4.6, ALTO = .15; g.disable(g.CULL_FACE); g.bindFramebuffer(g.FRAMEBUFFER, A.f); g.viewport(0, 0, T, T); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.f);
      for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 1.62, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [Math.cos(a) * r, y, Math.sin(a) * r], V = solar(d, meio, R); g.bindFramebuffer(g.FRAMEBUFFER, z.f); g.viewport(0, 0, z.W, z.H); g.enable(g.DEPTH_TEST); g.depthMask(true); g.depthFunc(g.LEQUAL); g.disable(g.BLEND); g.clearColor(1, 1, 1, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.useProgram(pz.p); g.uniformMatrix4fv(pz.u.VP, false, V); g.uniform1f(pz.u.alto, ALTO); liga([[o.pos, 3], [o.nor, 3, B, true, 4], [o.g, 4, U, true]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.f); g.drawElements(g.TRIANGLES, quantos, g.UNSIGNED_SHORT, 0);
        g.bindFramebuffer(g.FRAMEBUFFER, A.f); g.viewport(0, 0, T, T); g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); tex0(0, z.t); g.useProgram(pa.p); g.uniform1i(pa.u.s, 0); g.uniformMatrix4fv(pa.u.VP, false, V); g.uniform3fv(pa.u.d, d); g.uniform1f(pa.u.peso, y > -.1 ? 1 : .55); g.uniform1f(pa.u.alto, ALTO); liga([[o.uv, 2], [o.pos, 3], [o.nor, 3, B, true, 4], [o.g, 4, U, true]]); g.drawElements(g.TRIANGLES, quantos, g.UNSIGNED_SHORT, 0); if (!nu) g.drawElements(g.TRIANGLES, o.d.no, g.UNSIGNED_SHORT, o.opaco * 2); }
      g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, null); larga(z, true); larga(A); return A.t;
    }
    // pelagem: pintada uma vez; o alfa leva a oclusão
    function pinta(o, especie, pelagem, T = 2048) {
      if (!o.oclui) o.oclui = oclui(o, T / 2);
      if (o.m.imagem) { const A = alvo(T, T), t = g.createTexture(); tex0(0, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, U, o.m.imagem); for (const e of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, e, g.LINEAR); for (const e of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, e, g.CLAMP_TO_EDGE); const r = acaba(o, A, alvo(T, T), T, t); g.deleteTexture(t); return r; } // cor pintada fora (GLB); a oclusão continua sendo calculada aqui
      const q = pint[especie] || (pint[especie] = programa(g, VS_PINTA, PINTA0 + pintores[especie] + PINTA1, ['t', 'p', 'c', 'a', 'e', 'q', 'g'])), m = o.m; let A = alvo(T, T), D = alvo(T, T); g.bindFramebuffer(g.FRAMEBUFFER, A.f); g.viewport(0, 0, T, T); for (const e of [g.BLEND, g.DEPTH_TEST, g.CULL_FACE]) g.disable(e); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      g.useProgram(q.p); const z = m.olho.c.map(v => v / m.s), U3 = (n, v) => q.u[n] && g.uniform3fv(q.u[n], v), U4 = (n, v) => q.u[n] && g.uniform4fv(q.u[n], v), [n0, ex] = m.vest.eixo; U3('O', m.olhos); U3('cor', pelagem.cor.flat()); U3('tc', m.trufa[0]); U3('tr', m.trufa[1]); U3('oB_', m.oB); U3('oT_', especie === 'capybara' ? [9, 9, 9] : m.vest.orelha.T); U3('ex_', [ex[2] / ex[1], n0[1], n0[2]]); U3('nar', m.nar); U4('md', m.md); U4('mp', m.mp); U4('ol', [z[0], z[1], pelagem.ab[0], pelagem.ab[1]]); U4('bo_', [m.boca, m.fase, {wolf: .42, kitten: .12, capybara: .20}[especie], 0]); if (q.u.fl_) g.uniform2f(q.u.fl_, m.filtro[0], m.filtro[1]); g.uniform1f(q.u.s_, m.s); g.uniform1f(q.u.dy, m.dy); g.uniform1f(q.u.jeito, pelagem.jeito || 0);
      liga([[o.uv, 2], [o.pos, 3], [o.cb, 3, B, true, 4], [o.aux, 4, U, true], [o.ext, 4, U, true], [o.cen, 3], [o.g, 4, U, true]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.f); g.drawElements(g.TRIANGLES, o.semBigode, g.UNSIGNED_SHORT, 0); g.drawElements(g.TRIANGLES, o.d.no, g.UNSIGNED_SHORT, o.opaco * 2);
      return acaba(o, A, D, T);
    }
    // junta cor e oclusão, cobre as beiradas do atlas e gera as versões menores
    function acaba(o, A, D, T, cor) {
      for (const e of [g.BLEND, g.DEPTH_TEST, g.CULL_FACE]) g.disable(e); g.viewport(0, 0, T, T);
      const tela = (p, D, px) => { g.useProgram(p.p); g.uniform2f(p.u.px, px, px); g.uniform1i(p.u.s, 0); if (p.u.r) g.uniform1i(p.u.r, 1); liga([[quad, 2]]); g.bindFramebuffer(g.FRAMEBUFFER, D.f); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); };
      tex0(1, o.oclui); tex0(0, cor || A.t); tela(prog('junta', VS_TELA, FS_JUNTA, ['p']), D, 2 / T); [A, D] = [D, A]; for (const r of [1, 1, 1, 1, 2, 3, 5, 8, 13, 21, 34]) { tex0(0, A.t); tela(prog('cobre', VS_TELA, FS_COBRE, ['p']), D, r / T); // sem vão no atlas: nas versões menores a cor de fora não vira pontinho escuro na emenda
        [A, D] = [D, A]; }
      g.bindFramebuffer(g.FRAMEBUFFER, null); larga(A); larga(D, true); tex0(0, A.t); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return A.t;
    }

    // ---- roupa: R vem de traje.js (malhas prontas, pelo aparado, contato). Só os índices e as posições do pelo mudam; a pelagem pintada continua a mesma
    const i8 = a => { const n = a.length / 3, r = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) r[i * 4 + j] = Math.round(a[i * 3 + j] * 127); return r; }, u8 = a => new Uint8Array(a.map(v => Math.max(0, Math.min(255, Math.round(v * 255)))));
    const manda = (b, a, t = g.ARRAY_BUFFER) => { g.bindBuffer(t, b); g.bufferData(t, a, g.STATIC_DRAW); };
    const peca = x => ({id: x.id, nf: x.f.length, pano: !!x.pano, b: [buf(x.p), buf(i8(x.nor)), buf(i8(x.tan)), buf(u8(x.cor)), buf(u8(x.mat)), buf(new Float32Array(x.q)), x.os && buf(x.os), x.pe && buf(x.pe)], f: buf(x.f, g.ELEMENT_ARRAY_BUFFER)}), largaPeca = x => { x.b.forEach(b => b && g.deleteBuffer(b)); g.deleteBuffer(x.f); };
    function veste(o, R) {
      despe(o); if (!R || !R.pecas.length) return; const d = o.d; o.veste = {pecas: R.pecas.map(peca), P: R.P, con: buf(R.con), dobras: null}; if (R.P) o.veste.dobras = dobra(o, R.P); manda(o.pos, R.pos); manda(o.f, R.f, g.ELEMENT_ARRAY_BUFFER); o.opaco = R.np + R.ng + d.nl + d.nb; o.semBigode = R.np + R.ng + d.nl; // as dobras usam a pele inteira: assadas antes de a malha ser aparada
    }
    function despe(o) { const v = o.veste; if (!v) return; v.pecas.forEach(largaPeca); g.deleteBuffer(v.con); if (v.dobras) g.deleteTexture(v.dobras); o.veste = null; const d = o.d; manda(o.pos, d.pos); manda(o.f, d.f, g.ELEMENT_ARRAY_BUFFER); o.opaco = d.np + d.ng + d.nl + d.nb; o.semBigode = d.np + d.ng + d.nl; }
    function dobra(o, R, W = 1024) {
      if (!o.nu) o.nu = oclui(o, 512, true); const q = prog('dobra', VS_DOBRA, FS_DOBRA, ['t', 'p', 'c', 'n']), H = W / 2; let A = alvo(W, H), D = alvo(W, H); g.bindFramebuffer(g.FRAMEBUFFER, A.f); g.viewport(0, 0, W, H); for (const e of [g.BLEND, g.DEPTH_TEST, g.CULL_FACE]) g.disable(e); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(q.p); tex0(0, o.nu); g.uniform1i(q.u.s, 0); g.uniform4fv(q.u.pl, R.pl.flat()); g.uniform3fv(q.u.om, R.om); g.uniform1f(q.u.solto, R.mo ? 1.15 : 1); liga([[o.uv, 2], [o.pos, 3], [o.cb, 3, B, true, 4], [o.nor, 3, B, true, 4]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.f); g.drawElements(g.TRIANGLES, o.d.np, g.UNSIGNED_SHORT, 0);
      const c = prog('cobre', VS_TELA, FS_COBRE, ['p']); g.useProgram(c.p); g.uniform1i(c.u.s, 0); liga([[quad, 2]]); for (const r of [1, 1, 2, 3, 5, 8]) { tex0(0, A.t); g.uniform2f(c.u.px, r / W, r / H); g.bindFramebuffer(g.FRAMEBUFFER, D.f); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); [A, D] = [D, A]; } g.bindFramebuffer(g.FRAMEBUFFER, null); larga(A); larga(D, true); tex0(0, A.t); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); return A.t;
    }
    // desenha uma lista de peças. B: ossos do pet, ou a posição de um objeto solto no primeiro osso
    function pecas(L, e, ossos, P) { const p = prog('peca', VS_PECA, FS_PECA, ['p', 'n', 'c', 'co', 'mt', 'q_', 'o', 'w']), u = p.u; g.useProgram(p.p); geral(u, e); g.uniform4fv(u.B, ossos); if (u.px) g.uniform1f(u.px, e.px || .01); g.uniform4fv(u.logo, P && P.logo || [0, 0, 0, 0]); for (const x of L) { const b = x.b; liga([[b[0], 3], [b[1], 3, B, true, 4], [b[2], 3, B, true, 4], [b[3], 4, U, true], [b[4], 4, U, true], [b[5], 2], b[6] && [b[6], 4, U], b[7] && [b[7], 4, U, true]]); if (!b[6]) { g.vertexAttrib4f(6, 0, 0, 0, 0); g.vertexAttrib4f(7, 1, 0, 0, 0); } if (x.pano && P) tex0(0, P.dobras); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, x.f); g.drawElements(g.TRIANGLES, x.nf, g.UNSIGNED_SHORT, 0); } }

    // sombra do sol neste quadro
    let sol = null; function sombra(o, e, T = 1024) { if (!sol || sol.W !== T) { if (sol) larga(sol, true); sol = alvo(T, T, true, true); } const p = prog('z', VS_Z, FS_Z, ['p', 'o', 'w']), V = solar(e.luz.sol.dir, e.meio || [0, 2.0, 0], 3.9, 5.2); g.bindFramebuffer(g.FRAMEBUFFER, sol.f); g.viewport(0, 0, T, T); g.enable(g.DEPTH_TEST); g.depthMask(true); g.depthFunc(g.LEQUAL); g.disable(g.BLEND); g.disable(g.CULL_FACE); g.clearColor(1, 1, 1, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.useProgram(p.p); g.uniformMatrix4fv(p.u.VP, false, V); g.uniform4fv(p.u.B, e.ossos); liga([[o.pos, 3], [o.oss, 4, U], [o.pes, 4, U, true]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.f); g.drawElements(g.TRIANGLES, o.semBigode, g.UNSIGNED_SHORT, 0); if (o.veste) for (const x of o.veste.pecas) { liga([[x.b[0], 3], [x.b[6], 4, U], [x.b[7], 4, U, true]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, x.f); g.drawElements(g.TRIANGLES, x.nf, g.UNSIGNED_SHORT, 0); } g.bindFramebuffer(g.FRAMEBUFFER, null); return {V, px: 1 / T}; }

    // e: {tex, ossos, VP, olho (câmera no espaço do bicho), luz, cara, px, sombra: retorno de sombra() ou null}
    function geral(u, e) { const L = e.luz, S = e.sombra; g.uniform3fv(u.Ls, L.sol.dir); g.uniform3fv(u.Lf, L.frente.dir); g.uniform3fv(u.sol, L.sol.cor); g.uniform3fv(u.ceu, L.ceu); g.uniform3fv(u.chaoL, L.chao); g.uniform3fv(u.fre, L.frente.cor); if (u.tom) g.uniform4fv(u.tom, L.tom || [1, 1, 1, 1]); g.uniformMatrix4fv(u.VP, false, e.VP); if (u.olho) g.uniform3fv(u.olho, e.olho); g.uniform1i(u.s, 0); g.uniform1i(u.sm, 1); g.uniform4f(u.sp, S ? 1 : 0, S ? S.px * (L.sol.macio || 1.9) : 0, 0, 0); if (S) g.uniformMatrix4fv(u.SM, false, S.V); if (S) tex0(1, sol.t); tex0(0, e.tex); }
    function desenha(o, e) {
      g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.CULL_FACE); g.disable(g.BLEND);
      const p = prog('pele', VS, FS, ['p', 'n', 'c', 't', 'o', 'w', 'k', 'r']), u = p.u, V = o.veste; g.useProgram(p.p); geral(u, e); g.uniform4fv(u.B, e.ossos); g.uniform1f(u.labio, e.labio || 0); g.uniform1f(u.abre, e.abre || 0); g.uniform1f(u.canto, (e.canto || 0) * o.m.labio[3] * o.m.s); g.uniform3fv(u.fresta, e.cara.cor[5].map((v, i) => v * .42 + [.10, .06, .05][i])); liga([[o.pos, 3], [o.nor, 3, B, true, 4], [o.cb, 3, B, true, 4], [o.uv, 2], [o.oss, 4, U], [o.pes, 4, U, true], [o.k, 4, U, true], V && [V.con, 4, U, true]]); if (!V) g.vertexAttrib4f(7, 1, 1, 1, 1); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.f); g.drawElements(g.TRIANGLES, o.opaco, g.UNSIGNED_SHORT, 0); olhos(o, e); if (V) pecas(V.pecas, e, e.ossos, {logo: V.P && V.P.logo, dobras: V.dobras}); g.disable(g.DEPTH_TEST); for (let i = 1; i < 8; i++) g.disableVertexAttribArray(i);
    }
    function olhos(o, e) { const p = prog('olho', VS_OLHO, FS_OLHO, ['p', 't', 'n', 'c']), u = p.u, c = e.cara, m = o.m, y = m.olho.yaw * Math.PI / 180, C = m.olho.c, h = m.ossos.findIndex(q => q.nome === 'cabeca'), s = m.s, F = c.forma || [.18, .92, .020, .085]; g.useProgram(p.p); geral(u, e); g.uniform4fv(u.M, e.ossos.subarray(h * 12, h * 12 + 12)); g.uniform3f(u.ce, m.olhos[0] + C[0], m.olhos[1] + C[1], m.olhos[2] + C[2]); g.uniform2f(u.gi, Math.cos(y), Math.sin(y)); g.uniform4f(u.ab, c.ab[0], c.ab[1], c.incl, c.quadra === undefined ? .5 : c.quadra); g.uniform4f(u.pz, c.pisca, c.feliz, m.olho.r / s + .008, c.cilios === undefined ? 1 : c.cilios); g.uniform4fv(u.fm, F); g.uniform2fv(u.ir, c.iris); g.uniform3fv(u.ir0, c.cor0); g.uniform3fv(u.ir1, c.cor1); g.uniform3fv(u.ir2, c.cor2); g.uniform3fv(u.tr, c.traco); g.uniform4fv(u.gz, c.mira || [0, 0, 0, 0]); g.uniform1f(u.px, e.px / s); liga([[o.pos, 3], [o.uv, 2], [o.nor, 3, B, true, 4], [o.cb, 3, B, true, 4]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.f); g.drawElements(g.TRIANGLES, o.d.no, g.UNSIGNED_SHORT, o.opaco * 2); }
    // sombra no chão: projetada pelo sol + contato sob cada pata. pes: [[x, z, altura, força] x4], corpo: [x, z, força]
    function chao(o, e, {pes, corpo, cor = [.10, .11, .20], raio = 6, forca = 1, larg = [.30, .36], peso = .46, relva = 0, macio = 1, giro = 0, onde = [0, 0]}) { const p = prog('chao', VS_CHAO, FS_CHAO, ['p']), u = p.u; g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(p.p); geral(u, e); g.uniform1f(u.raio, raio); g.uniform1f(u.forca, forca); g.uniform1f(u.relva, relva); g.uniform1f(u.macio, macio); g.uniform1f(u.peso, peso); g.uniform2f(u.gi, Math.cos(giro), Math.sin(giro)); g.uniform2fv(u.on, onde); g.uniform4fv(u.pe, pes.flat()); g.uniform3fv(u.corpoS, corpo); g.uniform3fv(u.corS, cor); g.uniform2fv(u.larg, larg); liga([[quad, 2]]); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disable(g.BLEND); }
    // bola no espaço do bicho: pos [x, y, z], raio, G: giro da bola no mundo, giro: psi do pet
    let esf = null; function bola(e, {pos, raio, G, giro, noChao}) {
      if (!esf) { const p = [], f = [], A = 26, L = 16; for (let j = 0; j <= L; j++) for (let i = 0; i <= A; i++) { const y = j / L * Math.PI, x = i / A * 2 * Math.PI; p.push(Math.sin(y) * Math.cos(x), Math.cos(y), Math.sin(y) * Math.sin(x)); } for (let j = 0; j < L; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; f.push(a, a + 1, b, a + 1, b + 1, b); } esf = {p: buf(new Float32Array(p)), f: buf(new Uint16Array(f), g.ELEMENT_ARRAY_BUFFER), n: f.length}; }
      const p = prog('bola', VS_BOLA, FS_BOLA, ['p']), u = p.u; g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.BLEND); g.useProgram(p.p); geral(u, e); g.uniform4f(u.b, pos[0], pos[1], pos[2], raio); g.uniform3fv(u.G, G); g.uniform2f(u.gi, Math.cos(giro), Math.sin(giro)); g.uniform1f(u.chaoY, noChao); liga([[esf.p, 3]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, esf.f); g.drawElements(g.TRIANGLES, esf.n, g.UNSIGNED_SHORT, 0); g.disable(g.DEPTH_TEST); return esf.n / 3;
    }
    return {carrega, solta, pinta, veste, despe, pecas, peca, largaPeca, sombra, desenha, chao, bola, quad, liga, prog, conta: o => ({triangulos: (o.opaco + o.d.no) / 3, vertices: o.d.n, desenhos: 2})};
  }
  return {criar, expande, solar, canto: cantoDe, NOSSOS};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_CORPO;

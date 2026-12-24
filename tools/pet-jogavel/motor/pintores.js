// Pelagem pintada por regras no espaço do bicho parado. Cabeça em unidades de cabeça (l), corpo em alturas do próprio bicho (md, mp).
// cor: 0 base · 1 claro · 2 escuro · 3 sobrancelha · 4 pele da orelha · 5 boca · 6 língua · 7 nariz/garras · 8 sombra do pelo · 9 pálpebra · 10 e 11 extras
// md: barra do peito, garganta, eixo do peito em z, linha da barriga · mp: meia da frente, meia de trás, centro da perna em x, divisa frente/trás em z
// ex_: inclinação e um ponto do eixo do pescoço, para o claro do peito não dar a volta na nuca · oT_: ponta da orelha
// ol: centro do olho e abertura · dy: quanto o focinho sobe em relação ao adolescente · jeito: desenho da pelagem
const AP_PET_PINTORES = (() => {
  const COMUM = `
float perto_olho(float x,float y){return 1.-passo(1.15,1.75,length((vec2(x,y)-ol.xy)/(ol.zw+vec2(.05,.06))));}
float traco(float v,float m,float w){return 1.-passo(m-w,m+w,abs(v));}
void cara(inout vec3 b,vec3 l,float x,float y,float z,float yf){float de=(1.-passo(.012,.024,A.x))*(oB_.y>.1&&tr.x>.9?passo(-.02,.05,y-oB_.y-.075+j*.10+(x-oB_.x)*.12):1.);vec3 pele=mix(cor[4]*.82,cor[4]*1.03,passo(.45,1.0,y)*.6+passo(.62,.95,x)*.4);{float zx=oT_.z+(y-oT_.y)*(oT_.z-oB_.z)/(oT_.y-oB_.y),xx=oT_.x+(y-oT_.y)*(oT_.x-oB_.x)/(oT_.y-oB_.y);float dt=distance(vec3(x,y,z),oT_);de*=passo(.05,.11,dt)*(1.-passo(.34,.22,dt)*passo(-.020,-.045,(x-xx)*.28+z-zx));}b=mix(b,pele,de);liso=max(liso,de);float bo=1.-passo(.006,.016,A.y);b=mix(b,cor[5]*.62,bo);liso=max(liso,bo);}
float peitoral(vec3 p,float a0,float a1,float a2){float x=abs(p.x),fi=degrees(atan(x,p.z-max(md.z,ex_.z-.08+(p.y-ex_.y)*ex_.x))),t=(p.y-md.x)/(md.y-md.x),lim=mix(a0,a1,passo(.08,.72,t))+a2*passo(.82,1.12,t);return passo(-7.,7.,lim-fi+j*13.)*passo(md.x-.04,md.x+.26,p.y+j*.10)*step(md.z-.34,p.z);}`;
  return {
  wolf: COMUM + `
vec3 marca(vec3 p){float w=0.;vec3 g=cor[0];
if(cab>.5){vec3 l=(p-O)/s_;float x=abs(l.x),y=l.y,z=l.z,jj=j*.60,top=ol.y+ol.w,yf=y-dy*passo(.05,-.12,y);bool palp=mat>4.5;liso=max(palp?.9:0.,perto_olho(x,y)*.9*step(-.6,z));
 float yb=x<.17?mix(.02,-.055,x/.17):x<.36?mix(-.055,-.130,(x-.17)/.19):x<.60?mix(-.130,-.070,(x-.36)/.24):x<.86?mix(-.070,.045,(x-.60)/.26):.07;
 float baixo=passo(-.035,.035,yb-y+jj*.10)*passo(-.46,-.36,z+jj*.14)*passo(1.02,.94,x+jj*.06),queixo=passo(.0,.10,-.50-yf+jj*.05)*passo(.62,.48,x+jj*.08)*passo(-.55,-.35,z);
 float larg=y<0.?mix(.20,.105,passo(-.12,.02,y)):y<.16?mix(.105,.070,y/.16):y<.42?mix(.070,.118,(y-.16)/.26):y<.56?mix(.118,.105,(y-.42)/.14):mix(.105,.0,(y-.56)/.17),risca=passo(-.022,.022,larg-x+jj*.045)*passo(-.12,.0,z+.75)*step(-.2,y);
 vec2 e=vec2(x,y)-vec2(ol.x+.002,top+.020+ol.w*.36);e=vec2(e.x*.96+e.y*.28,e.y*.96-e.x*.28);float testa=(1.-passo(.80,1.10,length(e/vec2(ol.z*1.10,.028+ol.w*.42))+jj*.20))*step(-.6,z);
 if(bo_.y>1.5){risca*=passo(.02,.16,y+jj*.05);baixo*=1.-(1.-passo(.095,.165,x+jj*.05))*passo(-.40,-.32,y)*step(y,.1);}w=max(max(baixo,queixo),max(risca,testa));float esc=passo(.42,.85,y)*.30+passo(-.3,-1.,z)*.25;g=mix(cor[0],cor[2],clamp(esc+jj*.18,0.,1.));alvo=w;vec3 b=mix(g,cor[1],w);
 if(palp){vec2 q=vec2(x-ol.x,y-ol.y);b=mix(b,cor[9],passo(.02,.10,q.y+q.x*.10)*passo(.30,.20,q.x));}
 float x0=ol.x-.217,t=clamp((x-x0)/.300,0.,1.),yc=top+.088+.112*t-.052*t*t*t,es=.038*(1.-pow(abs(t*2.-1.),3.))*mix(1.10,.78,t)+.004,so=(1.-passo(es-.012,es+.010,abs(y-yc)+jj*.010))*step(x0-.01,x)*step(x,x0+.305)*step(-.5,z);b=mix(b,cor[3],so*.94);
 cara(b,l,x,y,z,yf);float fil=(1.-passo(.006,.014,x))*step(-.47,yf)*step(yf,-.35)*step(.3,z),cx=clamp((x-.17)/.16,0.,1.),yc2=-.432+.115*cx+.050*cx*cx,sor=traco(yf-yc2,mix(.014,.006,cx),.004)*step(.17,x)*(1.-passo(.275,.31,x))*step(.0,z);b=mix(b,cor[5]*.55,max(fil,sor)*.85);return b;}
float x=abs(p.x),y=p.y,z=p.z,peito=peitoral(p,38.,55.,14.);
float barriga=passo(.07,-.07,y-md.w+j*.07+x*.10)*step(-1.2,z-md.z)*step(z,md.z+.13)*step(md.x-.16,y)*passo(.50,.36,x),f=step(mp.w,z),me=f>.5?mp.x+.26*passo(.10,.40,z-md.z)+.16*passo(mp.z,mp.z-.15,x):mp.y+.62*passo(mp.z,mp.z-.16,x),meia=passo(-.05,.05,me-y+j*.22);
float ponta=passo(-.03,.03,rabo-.60+j*.10)*step(.003,rabo);w=max(max(peito,barriga),max(meia*step(rabo,.003),ponta));float esc=passo(.70,1.05,(y-md.x)/(md.y-md.x))*.30*step(z,md.z+.03)+passo(.10,.42,rabo)*.45+passo(.4,.85,(y-md.x)/(md.y-md.x))*.12*step(z,md.z-.2);g=mix(cor[0],cor[2],clamp(esc+j*.08,0.,1.));alvo=w;return mix(g,cor[1],w);}`,
  kitten: COMUM + `
float onda(float v){return passo(.52,.80,.5+.5*sin(v));}
vec3 marca(vec3 p){float w=0.,faixa=0.;vec3 g=cor[0];bool ris=jeito>2.5&&jeito<3.5,cal=jeito>3.5;
if(cab>.5){vec3 l=(p-O)/s_;float x=abs(l.x),y=l.y,z=l.z,jj=j*.60,top=ol.y+ol.w,yf=y-dy*passo(.05,-.12,y);bool palp=mat>4.5;liso=max(palp?.9:0.,perto_olho(x,y)*.9*step(-.6,z));
 float bl=y>.1?mix(.100,.185,passo(.1,.75,y)):mix(.30,.100,passo(-.26,.10,y)),risca=(1.-passo(bl-.022,bl+.030,x+jj*.05))*passo(-.10,.02,z+.80)*step(-.3,y),yb=x<.30?mix(-.12,-.25,x/.30):mix(-.25,-.40,clamp((x-.30)/.55,0.,1.));
 float baixo=passo(-.05,.06,yb-yf+jj*.10)*passo(-.66,-.44,z+jj*.15);w=max(risca,baixo);if(jeito>.5&&jeito<1.5)w=(1.-passo(.75,1.10,length(vec2(x/.21,(yf+.37)/.17))+jj*.2))*step(-.1,z);if(jeito>1.5&&jeito<2.5)w=0.;
 float esc=passo(.42,.85,y)*.35+passo(-.3,-1.,z)*.25;if(cal){float s1=l.x>0.?1.:0.,li=mix(.34,.52,s1)+jj*.16+(y-.2)*.22;g=x<li?cor[10]:cor[11];g=mix(g,cor[10],passo(.12,-.12,y+jj*.1)*passo(.55,.75,x)*s1);}else g=mix(cor[0],cor[2],clamp(esc*(ris?.0:1.)+jj*.16,0.,1.));
 if(ris){float a=traco(x-.27-.10*(y-.3),.030,.022)*step(top+.13,y+jj*.06),b2=traco(x-.43-.16*(y-.3),.026,.022)*step(top+.16,y+jj*.06),c2=onda((yf+(x-.6)*.30)*27.+j*.8)*passo(.58,.72,x)*passo(.42,.30,y);faixa=max(max(a,b2),max(c2,onda(z*17.+j)*passo(-.72,-.9,z)));g=mix(g,cor[2],faixa*.80);}
 g*=mix(vec3(1.),vec3(.82,.72,.67),(1.-passo(1.0,1.62,length((vec2(x,y)-ol.xy-vec2(0.,.03))/(ol.zw+vec2(.03,.03)))))*step(-.7,z)*.30);alvo=w;vec3 b=mix(g,cor[1],w);if(jeito<.1){float r=length((vec2(x,yf)-vec2(.58,-.255))/vec2(.30,.160));b=mix(b,cor[10],passo(1.08,.30,r)*.80*passo(-.80,-.45,z));}
 float x0=ol.x-.080,t=clamp((x-x0)/.190,0.,1.),yc=top+.150+.060*sin(t*2.6)-.030*t,es=.026*(1.-pow(abs(t*2.-1.),2.4))*mix(1.15,.75,t)+.003,so=(1.-passo(es-.010,es+.010,abs(y-yc)+jj*.010))*step(x0-.01,x)*step(x,x0+.195)*step(-.5,z);b=mix(b,cor[3],so*.90);
 cara(b,l,x,y,z,yf);float fil=(1.-passo(.005,.012,x))*step(-.398,yf)*step(yf,-.325)*step(.05,z),cx=max(0.,x-.090),yc2=-.395-.026*passo(.0,.075,x)+2.1*pow(cx,1.55),sor=traco(yf-yc2,.0095,.004)*(1.-passo(.205,.235,x))*step(.0,z);b=mix(b,cor[5]*.60,max(fil,sor)*.85);return b;}
float x=abs(p.x),y=p.y,z=p.z,t=(y-md.x)/(md.y-md.x),peito=peitoral(p,30.,44.,16.),barriga=passo(.06,-.10,y-md.w+j*.07+x*.12)*passo(md.z+.20,md.z+.02,z)*passo(md.x-.20,md.x+.10,y+j*.12)*passo(.44,.28,x),me=(z>mp.w?mp.x:mp.y)+(ris||cal?.06:0.),meia=passo(-.04,.05,me-y+j*.08)*step(rabo,.003),ponta=passo(-.20,.20,rabo-.68+j*.09)*step(.003,rabo);
if(cal){float n=n3(p*vec3(1.25,1.0,1.35)+vec3(3.1,7.7,1.9)),m=n3(p*vec3(1.4,1.1,1.2)+vec3(9.2,1.3,5.5));float alto=passo(-.10,.45,t+j*.10);w=1.;g=cor[1];if(n+j*.10>.50){g=cor[11];w=0.;}else if(m+j*.10>.50){g=cor[10];w=0.;}if(alto<.5&&!(p.x*(z-mp.w)>0.&&y>me+.25&&y<md.x+.4)){w=1.;}if(rabo>.003){g=onda(rabo*21.+j*1.5)>.5?cor[11]:cor[10];w=0.;}w=max(w,max(peito,max(meia,ponta)));return mix(g,cor[1],w);}
w=max(max(peito,barriga*.75),max(meia,ponta*.85));if(jeito>.5&&jeito<2.5)w=0.;float esc=passo(.55,1.0,t)*.35*step(z,md.z+.03)+passo(.05,.42,rabo)*.35;g=mix(cor[0],cor[2],clamp((ris?0.:esc)+j*.07,0.,1.));
if(ris){float perna=passo(md.w-.02,md.w-.22,y),tr=onda(z*18.5+j*1.6+sin(y*3.)*.6)*passo(-.02,.45,t),pr=onda(y*(20.)+j*1.2+z*2.);faixa=rabo>.003?passo(.05,1.,.5+.5*sin(rabo*27.+j*.5))*.46:mix(tr,pr,perna);g=mix(g,cor[2],faixa*.80);}alvo=w;return mix(g,cor[1],w);}`,
  capybara: COMUM + `
vec3 marca(vec3 p){vec3 g=cor[0];
if(cab>.5){vec3 l=(p-O)/s_;float x=abs(l.x),y=l.y,z=l.z,jj=j*.60,top=ol.y+ol.w;bool palp=mat>4.5;liso=max(palp?.9:0.,perto_olho(x,y)*.9*step(-.6,z));float d=min(length((l-tc)/tr),length((vec3(x,y,z)-vec3(.17,tc.y-.10,tc.z))/vec3(tr.x*.68,tr.y*.86,tr.z))),tru=1.-passo(.90,1.05,d+jj*.05);
 float claro=passo(-.10,-.62,y+jj*.10)*passo(-.95,-.35,z)*.95+passo(1.35,1.05,d)*.35;g=mix(cor[0],cor[1],clamp(claro+jj*.16,0.,1.));g=mix(g,cor[2],clamp(passo(.25,.66,y)*.45+passo(-.5,-1.1,z)*.35+jj*.12,0.,1.));
 float ore=passo(.02,.10,dot(vec3(x,y,z)-vec3(oB_.x,oB_.y,oB_.z),vec3(.6,.75,0.)))*step(oB_.y-.02,y);g=mix(g,cor[11]*1.25,ore*.65);
 float r=length((vec2(x,y)-vec2(.80,-.40))/vec2(.24,.20));g=mix(g,cor[10],passo(1.05,.30,r)*.62*step(-.9,z));if(palp)g=mix(g,cor[9],passo(.0,.08,y-ol.y));
 vec3 tb=cor[11]*(1.+.07*(n3(p*34.)-.5)+.08*(n3(p*90.)-.5));tb=mix(tb*.90,tb*1.12,passo(-.5,.35,(y-tc.y)/tr.y));tb=mix(tb,cor[11]*.28,1.-passo(.55,1.15,length((vec3(x,y,z)-nar)/vec3(.085,.105,.16))));vec3 b=mix(g,tb,tru);liso=max(liso,tru);
 float x0=ol.x-.235,t=clamp((x-x0)/.235,0.,1.),yc=top+.105+.075*sin(t*2.4)-.050*t,es=.030*(1.-pow(abs(t*2.-1.),2.4))+.003,so=(1.-passo(es-.010,es+.010,abs(y-yc)+jj*.012))*step(x0-.01,x)*step(x,x0+.24)*step(-.6,z);b=mix(b,cor[3],so*.92);
 cara(b,l,x,y,z,y);float ym=bo_.x,fil=(1.-passo(.007,.016,x))*step(ym,y)*step(y,ym+.34)*step(tc.z,z),yc2=ym-.012+max(0.,x-.10)*.62,sor=traco(y-yc2,.010,.005)*step(.10,x)*(1.-passo(.36,.42,x))*step(.0,z);b=mix(b,cor[5]*.45,max(fil*.75,sor*.85));return b;}
float x=abs(p.x),y=p.y,z=p.z,t=(y-md.x)/(md.y-md.x),peito=peitoral(p,20.,40.,6.)*passo(1.02,.62,t),barriga=passo(.10,-.14,y-md.w+j*.08)*passo(md.x-.22,md.x+.12,y+j*.14)*passo(.62,.40,x),me=z>mp.w?mp.x:mp.y,pe=passo(-.16,.10,me-y+j*.10);
g=mix(cor[0],cor[2],clamp(passo(.45,1.,t)*.40*step(z,md.z+.1)+j*.08,0.,1.));g=mix(g,cor[1],max(peito*.80,barriga*.55));g=mix(g,cor[11],pe);liso=max(liso,pe*.6);return g;}`};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_PINTORES;

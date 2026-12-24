// Pelagem pintada por regras no espaço do bicho parado. Cabeça em unidades de cabeça (l), corpo em alturas do próprio bicho (md, mp).
// cor: 0 base · 1 claro · 2 escuro · 3 sobrancelha · 4 pele da orelha · 5 boca · 6 língua · 7 nariz/garras · 8 sombra do pelo · 9 pálpebra · 10 e 11 extras
// md: barra do peito, garganta, eixo do peito em z, linha da barriga · mp: meia da frente, meia de trás, centro da perna em x, divisa frente/trás em z
// ex_: inclinação e um ponto do eixo do pescoço, para o claro do peito não dar a volta na nuca · oT_: ponta da orelha
// ol: centro do olho e abertura · dy: quanto o focinho sobe em relação ao adolescente · jeito: desenho da pelagem
const AP_PET_PINTORES = (() => {
  const COMUM = `
float perto_olho(float x,float y){return 1.-passo(1.15,1.75,length((vec2(x,y)-ol.xy)/(ol.zw+vec2(.05,.06))));}
float traco(float v,float m,float w){return 1.-passo(m-w,m+w,abs(v));}
void cara(inout vec3 b,vec3 l,float x,float y,float z,float yf){float de=(1.-passo(.012,.024,A.x))*(oB_.y>.1&&tr.x>.9?passo(-.02,.05,y-oB_.y-(bo_.y<.5?.120:.075)+j*.10+(x-oB_.x)*.12):1.);vec3 pele=mix(cor[4]*.82,cor[4]*1.03,passo(.45,1.0,y)*.6+passo(.62,.95,x)*.4);{float zx=oT_.z+(y-oT_.y)*(oT_.z-oB_.z)/(oT_.y-oB_.y),xx=oT_.x+(y-oT_.y)*(oT_.x-oB_.x)/(oT_.y-oB_.y);float dt=distance(vec3(x,y,z),oT_);de*=passo(.05,.11,dt)*(1.-passo(.34,.22,dt)*passo(-.020,-.045,(x-xx)*.28+z-zx));}b=mix(b,pele,de);liso=max(liso,de);float bo=1.-passo(.006,.016,A.y);b=mix(b,cor[5]*.62,bo);liso=max(liso,bo);}
float peitoral(vec3 p,float a0,float a1,float a2){float x=abs(p.x),fi=degrees(atan(x,p.z-max(md.z,ex_.z-.08+(p.y-ex_.y)*ex_.x))),t=(p.y-md.x)/(md.y-md.x),lim=mix(a0,a1,passo(.08,.72,t))+a2*passo(.82,1.12,t);return passo(-7.,7.,lim-fi+j*13.)*passo(md.x-.04,md.x+.26,p.y+j*.10)*step(md.z-.34,p.z);}`;
  return {
  wolf: COMUM + `
vec3 marca(vec3 p){float w=0.;vec3 g=cor[0];
if(cab>.5){vec3 l=(p-O)/s_;float x=abs(l.x),y=l.y,z=l.z,jj=j*.60,top=ol.y+ol.w,po=perto_olho(x,y)*passo(-.86,-.56,z);livre=po;liso=max(liso,po*.55);
 vec2 e=(vec2(x,y)-ol.xy-vec2(-.015,.085))/vec2(ol.z*1.16+.035,ol.w+.150);float anel=(1.-passo(.86,1.14,length(e)+jj*.16))*step(-.6,z);
 float ponte=mix(.080,.150,passo(-.34,.05,y)),baixo=passo(-.045,.045,-.015-.13*passo(.50,.95,x)-y+jj*.12)*max(passo(ponte-.03,ponte+.035,x+jj*.04),passo(-.30,-.38,y)),cara_=passo(-.50,-.32,z+jj*.16);w=max(anel,baixo*cara_);w=max(w,passo(-.52,-.66,y+jj*.05)*passo(-.62,-.38,z));if(G.w>.5)w*=mix(.75,.12,passo(.15,.75,x-.30*passo(-.2,-.7,y)+j*.18));
 float esc=passo(.30,.75,y)*.45+passo(-.3,-1.,z)*.25+(1.-passo(.02,.20,x))*passo(.05,.3,y)*.35;g=mix(cor[0],cor[2],clamp(esc+jj*.18,0.,1.));alvo=w;vec3 b=mix(g,cor[1],w);
 float faixa=length((vec2(x,y)-ol.xy-vec2(.01,-.02))/(ol.zw*vec2(1.18,1.22)+vec2(.020,.028))),so2=(1.-passo(.06,.20,abs(faixa-1.12)))*passo(.02,-.06,y-ol.y)*passo(ol.x-.20,ol.x+.05,x);b=mix(b,mix(cor[0],cor[1],.25),so2*.55);
 float x0=ol.x-.185,t=clamp((x-x0)/.345,0.,1.),yc=top+.060+.115*sin(t*2.35)-.030*t,es=.034*(1.-pow(abs(t*2.-1.),2.6))*mix(1.15,.72,t)+.003,so=(1.-passo(es-.012,es+.010,abs(y-yc)+jj*.010))*step(x0-.01,x)*step(x,x0+.350)*step(-.6,z);b=mix(b,mix(cor[2],cor[3],.75),so*.94);
 cara(b,l,x,y,z,y);b=mix(b,cor[5]*.40,(1.-passo(.007,.018,x))*step(fl_.y,y)*step(y,fl_.x)*step(.2,z)*.9);return b;}
float x=abs(p.x),y=p.y,z=p.z,peito=peitoral(p,30.,44.,6.);
float barriga=passo(.07,-.07,y-md.w+j*.07+x*.10)*step(-1.2,z-md.z)*step(z,md.z+.13)*step(md.x-.16,y)*passo(.50,.36,x),f=step(mp.w,z),me=f>.5?mp.x+.26*passo(.10,.40,z-md.z)+.16*passo(mp.z,mp.z-.15,x):mp.y+.62*passo(mp.z,mp.z-.16,x),meia=passo(-.05,.05,me-y+j*.22);
float ponta=passo(-.20,.16,rabo-.70+j*.16)*step(.003,rabo);w=max(max(peito,barriga),max(meia*step(rabo,.003),ponta));float esc=passo(.70,1.05,(y-md.x)/(md.y-md.x))*.30*step(z,md.z+.03)+passo(.10,.42,rabo)*.45+passo(.4,.85,(y-md.x)/(md.y-md.x))*.12*step(z,md.z-.2);g=mix(cor[0],cor[2],clamp(esc+j*.08,0.,1.));alvo=w;return mix(g,cor[1],w);}`,
  kitten: COMUM + `
float onda(float v){return passo(.52,.80,.5+.5*sin(v));}
vec3 marca(vec3 p){float w=0.,faixa=0.;vec3 g=cor[0];bool ris=jeito>2.5&&jeito<3.5,cal=jeito>3.5;
if(cab>.5){vec3 l=(p-O)/s_;float x=abs(l.x),y=l.y,z=l.z,jj=j*.60,top=ol.y+ol.w,yf=y,po=perto_olho(x,y)*passo(-.86,-.56,z);livre=po;liso=max(liso,po*.55);
 float bl=y>.1?mix(.105,ris?.030:.165,passo(.1,.60,y)):mix(.31,.105,passo(-.26,.10,y))-.055*passo(-.30,-.80,z),risca=(1.-passo(bl-.022,bl+.030,x+jj*.05))*passo(-.10,.02,z+.80)*step(-.3,y),yb=x<.30?mix(-.12,-.25,x/.30):mix(-.25,-.40,clamp((x-.30)/.55,0.,1.));
 float baixo=passo(-.05,.06,yb-yf+jj*.10)*passo(-.66,-.44,z+jj*.15);w=max(risca,baixo);if(jeito>.5&&jeito<1.5)w=(1.-passo(.75,1.10,length(vec2(x/.21,(yf+.37)/.17))+jj*.2))*step(-.1,z);if(jeito>1.5&&jeito<2.5)w=0.;
 float esc=passo(.42,.85,y)*.35+passo(-.3,-1.,z)*.25;if(cal){float s1=l.x>0.?1.:0.,li=mix(.34,.52,s1)+jj*.16+(y-.2)*.22;g=x<li?cor[10]:cor[11];g=mix(g,cor[10],passo(.12,-.12,y+jj*.1)*passo(.55,.75,x)*s1);}else g=mix(cor[0],cor[2],clamp(esc*(ris?.0:1.)+jj*.16,0.,1.));
 if(ris){float a=traco(x-.27-.10*(y-.3),.030,.022)*step(top+.13,y+jj*.06),b2=traco(x-.43-.16*(y-.3),.026,.022)*step(top+.16,y+jj*.06),c2=onda((yf+(x-.6)*.30)*27.+j*.8)*passo(.58,.72,x)*passo(.42,.30,y);float tr_=passo(-.70,-.95,z);faixa=max(max(a,b2)*(1.-tr_),max(c2,onda(x*13.5+j*1.1)*tr_*passo(-.62,.05,y+jj*.2)));g=mix(g,cor[2],faixa*.80);}
 g*=mix(vec3(1.),vec3(.82,.72,.67),(1.-passo(1.0,1.62,length((vec2(x,y)-ol.xy-vec2(0.,.03))/(ol.zw+vec2(.03,.03)))))*step(-.7,z)*.30);alvo=w;vec3 b=mix(g,cor[1],w);if(jeito<.1){float r=length((vec2(x,yf)-vec2(.58,-.255))/vec2(.30,.160));b=mix(b,cor[10],passo(1.08,.30,r)*.80*passo(-.80,-.45,z));}
 float x0=ol.x-.080,t=clamp((x-x0)/.190,0.,1.),yc=top+.150+.060*sin(t*2.6)-.030*t,es=.026*(1.-pow(abs(t*2.-1.),2.4))*mix(1.15,.75,t)+.003,so=(1.-passo(es-.010,es+.010,abs(y-yc)+jj*.010))*step(x0-.01,x)*step(x,x0+.195)*step(-.5,z);b=mix(b,cor[3],so*.90);
 cara(b,l,x,y,z,yf);b=mix(b,cor[5]*.45,(1.-passo(.006,.015,x))*step(fl_.y,y)*step(y,fl_.x)*step(.0,z)*.85);return b;}
float x=abs(p.x),y=p.y,z=p.z,t=(y-md.x)/(md.y-md.x),peito=peitoral(p,30.,44.,16.),barriga=passo(.06,-.10,y-md.w+j*.07+x*.12)*passo(md.z+.20,md.z+.02,z)*passo(md.x-.20,md.x+.10,y+j*.12)*passo(.44,.28,x),me=(z>mp.w?mp.x:mp.y)+(ris||cal?.06:0.),meia=passo(-.04,.05,me-y+j*.08)*step(rabo,.003),ponta=passo(-.20,.20,rabo-.68+j*.09)*step(.003,rabo);
if(cal){float n=n3(p*vec3(1.25,1.0,1.35)+vec3(3.1,7.7,1.9)),m=n3(p*vec3(1.4,1.1,1.2)+vec3(9.2,1.3,5.5));float alto=passo(-.10,.45,t+j*.10);w=1.;g=cor[1];if(n+j*.10>.50){g=cor[11];w=0.;}else if(m+j*.10>.50){g=cor[10];w=0.;}if(alto<.5&&!(p.x*(z-mp.w)>0.&&y>me+.25&&y<md.x+.4)){w=1.;}if(rabo>.003){g=onda(rabo*21.+j*1.5)>.5?cor[11]:cor[10];w=0.;}w=max(w,max(peito,max(meia,ponta)));return mix(g,cor[1],w);}
w=max(max(peito,barriga*.75),max(meia,ris?0.:ponta*.85));if(jeito>.5&&jeito<2.5)w=0.;float esc=passo(.55,1.0,t)*.35*step(z,md.z+.03)+passo(.05,.42,rabo)*.35;g=mix(cor[0],cor[2],clamp((ris?0.:esc)+j*.07,0.,1.));
if(ris){float perna=passo(md.w-.02,md.w-.22,y),tr=onda(z*18.5+j*1.6+sin(y*3.)*.6)*passo(-.02,.45,t),pr=onda(y*(20.)+j*1.2+z*2.);faixa=rabo>.003?passo(.30,.72,.5+.5*sin(rabo*36.+j*.5))*.95:mix(tr,pr,perna);g=mix(g,cor[2],faixa*.80);}alvo=w;return mix(g,cor[1],w);}`,
  capybara: COMUM + `
vec3 marca(vec3 p){vec3 g=cor[0];
if(cab>.5){vec3 l=(p-O)/s_;float x=abs(l.x),y=l.y,z=l.z,jj=j*.60,top=ol.y+ol.w,po=perto_olho(x,y)*passo(-.86,-.56,z);livre=po;liso=max(liso,po*.55);
 float d=length((vec3(x,y,z)-tc)/tr),tru=1.-passo(.84,1.10,d+jj*.16);
 float claro=passo(-.35,-1.20,y+jj*.16)*passo(-.95,-.30,z)*.95+passo(1.45,1.02,d)*.45;claro=max(claro,(1.-passo(.55,1.45,length((vec2(x,y)-ol.xy-vec2(.02,-.03))/(ol.zw+vec2(.14,.15)))+jj*.25))*passo(-.95,-.42,z+jj*.10)*.62);if(G.w>.5)claro*=.45;g=mix(cor[0],cor[1],clamp(claro+jj*.14,0.,1.));g=mix(g,cor[2],clamp((passo(.05,.45,y)*.30+passo(-.4,-1.1,z)*.25)*(1.-claro)+jj*.10,0.,1.));
 float ore=passo(.02,.12,dot(vec3(x,y,z)-vec3(oB_.x,oB_.y,oB_.z),vec3(.42,.90,0.)))*step(oB_.y-.05,y)*passo(oB_.z+.48,oB_.z+.16,z+jj*.10)*passo(oB_.x-.30,oB_.x-.06,x+jj*.06);g=mix(g,mix(cor[2],cor[11],.45),ore*.70);
 float r=length((vec2(x,y)-vec2(.62,-.62))/vec2(.24,.20));g=mix(g,cor[10],passo(1.05,.30,r)*.55*passo(-.66,-.34,z)*(bo_.y>1.5?.0:1.));
 vec3 tb=cor[11]*(1.+.10*(n3(p*34.)-.5)+.12*(risco(p,normalize(c+.4*vec3(n3(p*5.)-.5,n3(p*5.+7.)-.5,0.)),60.,.05)-.5));tb=mix(tb*.86,tb*1.16,passo(-.8,.55,(y-tc.y)/tr.y));tb=mix(tb,cor[11]*.24,1.-passo(.50,1.10,length((vec3(x,y,z)-nar)/vec3(.080,.095,.17))));vec3 b=mix(g,tb,tru);liso=max(liso,tru*.85);
 float x0=ol.x-.165,t=clamp((x-x0)/.250,0.,1.),yc=top+.095+.070*sin(t*2.6)-.045*t,es=.030*(1.-pow(abs(t*2.-1.),2.4))+.003,so=(1.-passo(es-.010,es+.010,abs(y-yc)+jj*.012))*step(x0-.01,x)*step(x,x0+.255)*step(-.75,z);b=mix(b,cor[3],so*.92);
 cara(b,l,x,y,z,y);b=mix(b,cor[5]*.40,(1.-passo(.008,.020,x))*step(fl_.y,y)*step(y,fl_.x)*step(tc.z,z)*.85);return b;}
float x=abs(p.x),y=p.y,z=p.z,t=(y-md.x)/(md.y-md.x),peito=peitoral(p,26.,46.,6.)*passo(1.06,.66,t),barriga=passo(.10,-.14,y-md.w+j*.08)*passo(md.x-.22,md.x+.12,y+j*.14)*passo(.62,.40,x),me=z>mp.w?mp.x:mp.y,pe=passo(-.30,.14,me-y+j*.14);
g=mix(cor[0],cor[2],clamp(passo(.45,1.,t)*.22*step(z,md.z+.1)+j*.08,0.,1.));g=mix(g,cor[1],max(peito*.90,barriga*.60));g=mix(g,cor[11],pe);liso=max(liso,pe*.5);return g;}`};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_PINTORES;

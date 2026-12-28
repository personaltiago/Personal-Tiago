# Óculos da capivara, um desenho por ilustração (três fases, quatro poses). A referência são as três imagens que o Tiago mandou em 27/12: armação preta acetinada que dá a volta no
# rosto, lente comprida, haste larga na lente e fina na orelha, ponte curta apoiada no focinho e a lente de lá atrás dele; no de grau, arame dourado e aro redondo centrado no olho.
# As medidas estão em oculos_medidas.py, em % da ilustração. Aqui a forma vira relevo (distância até a borda), e o relevo vira luz. A figura sai inteira e sem sombra: é o aplicativo
# (cartao/vestir.js, `oculos`) que põe a sombra no pelo e passa o focinho na frente, com o rosto de cada pelagem medido por oculos_rosto.py.
#   python arte/oculos_capivara.py [desenho ...]      (pillow, numpy, scipy)      grava em dados/roupas.json; quem rodar embala.py roda este depois
import base64, io, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQUI)
from oculos_medidas import OCULOS,REFERENCIA
E,K=768,4 # pontos da figura por largura da ilustração (o cartão desenha a 512) e quantas vezes maior se calcula
passo=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mistura=lambda a,b,t: a+(b-a)*t
cor=lambda h: np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.
def une(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return mistura(b,a,h)-k*h*(1-h) # união com filete
def curva(L,n=24): # Catmull-Rom centrípeta simples: os pontos medidos ficam na linha
    P=np.asarray(L,float); P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); s=[]
    for i in range(1,len(P)-2):
        t=np.linspace(0,1,n,endpoint=i==len(P)-3)[:,None]; a,b,c,d=P[i-1:i+3]; s.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    return np.vstack(s)
class Folha: # a janela da figura, em % da ilustração. As distâncias saem numa grade com metade dos pontos e são interpoladas: elas variam devagar
    def __init__(s,x0,y0,x1,y1):
        s.x0,s.y0=np.floor(x0*E/100)*100/E,np.floor(y0*E/100)*100/E; s.w,s.h=int(np.ceil((x1-s.x0)*E/100)),int(np.ceil((y1-s.y0)*E/100)); s.p=100/E/K; s.X,s.Y=np.meshgrid(s.x0+(np.arange(s.w*K)+.5)*s.p,s.y0+(np.arange(s.h*K)+.5)*s.p)
        s.x,s.y=np.meshgrid(s.x0+np.arange(s.w*K//2+2)*2*s.p,s.y0+np.arange(s.h*K//2+2)*2*s.p); s.P=np.c_[s.x.ravel(),s.y.ravel()]; s.onde=[(s.Y-s.y0)/(2*s.p),(s.X-s.x0)/(2*s.p)]
    def cheia(s,d): return nd.map_coordinates(d,s.onde,order=1,mode='nearest')
    def ate(s,L): return cKDTree(np.asarray(L)).query(s.P)[0].reshape(s.x.shape)
    def traco(s,L): # distância até um traço de meia largura variável
        P=curva(L,40); d=np.full(s.x.shape,1e9)
        for x,y,r in P: np.minimum(d,np.hypot(s.x-x,s.y-y)-r,out=d)
        return s.cheia(d)
    def lente(s,q): # superelipse girada: centro, meios eixos, giro (sobe para a direita), quadratura e quanto alarga para o lado do focinho → distância com sinal (dentro é negativo) e a posição dentro dela
        cx,cy,a,b,g,n,f=[*q,2,0,0][:7] if len(q)==5 else [*q,0][:7]; c,z=np.cos(np.radians(g)),np.sin(np.radians(g)); dx,dy=s.x-cx,cy-s.y; u,v=(dx*c+dy*z)/a,(-dx*z+dy*c)/b; w=v/(1+f*np.clip(u,-1.2,1.2)); m=np.abs(u)**n+np.abs(w)**n<1
        t=np.linspace(0,2*np.pi,2600,endpoint=False); ct,st=np.cos(t),np.sin(t); r=(np.abs(ct)**n+np.abs(st)**n)**(-1/n); U,V=ct*r,st*r; V=V*(1+f*U); d=s.ate(np.c_[cx+U*a*c-V*b*z,cy-(U*a*z+V*b*c)]); return s.cheia(np.where(m,-d,d)),s.cheia(u),s.cheia(v)
    def dentro(s,L): # distância com sinal até um contorno fechado
        L=np.asarray(L,float); F=np.vstack([L,L[:1]]); D=np.vstack([np.linspace(a,b,max(2,int(np.hypot(*(b-a))/.02)),endpoint=False) for a,b in zip(F,F[1:])]); h,w=s.x.shape; m=Image.new('L',(w,h)); ImageDraw.Draw(m).polygon([((x-s.x0)/s.p/2,(y-s.y0)/s.p/2) for x,y in L],fill=255); d=s.ate(D); return s.cheia(np.where(np.asarray(m)>127,-d,d))
    def borra(s,a,r): return nd.gaussian_filter(a,r/s.p)
    def desce(s,a): return a.reshape(s.h,K,s.w,K,-1).mean((1,3))
def relevo(fundo,r): u=np.clip(fundo/r,0,1); return r*np.sqrt(1-(1-u)**2)
def normal(F,h): # do relevo para a direção que a superfície olha: x para a direita, y para cima, z para quem vê
    gy,gx=np.gradient(F.borra(h,.045),F.p); n=1/np.sqrt(gx*gx+gy*gy+1); return -gx*n,gy*n,n
def fechada(L,n=8): # a linha fechada que passa pelos pontos
    P=np.asarray(L,float); return np.vstack([.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3) for a,b,c,d in zip(np.roll(P,1,0),P,np.roll(P,-1,0),np.roll(P,-2,0)) for t in np.arange(n)[:,None]/n])
class Traco: # leva a armação traçada na referência para o rosto: a lente de cá e a de lá têm cada uma o seu lugar, a ponte liga as duas e a haste se ajeita até a ponta medida
    def __init__(s,q):
        s.r=REFERENCIA[q['forma']]; s.k=[]
        for n in('perto','longe'): P=np.array(s.r[n]); a,b=P.min(0),P.max(0); cx,cy,w,h,g=q[n]; g=np.radians(g); s.k.append(((a+b)/2,np.array([cx,cy]),np.array([w,h])/(b-a),np.array([[np.cos(g),np.sin(g)],[-np.sin(g),np.cos(g)]])))
        s.x=[np.array(s.r['perto'])[:,0].min(),np.array(s.r['perto'])[:,0].max()+8,np.array(s.r['longe'])[:,0].min()-8]; t=np.array(s.r['fora'][0]); s.t=t; s.d=np.array(q['haste'])-s.leva(t[None],0)[0]
    def leva(s,P,i): c,C,e,R=s.k[i]; return C+((P-c)*e)@R.T
    def volta(s,F,i): c,C,e,R=s.k[i]; return c+(np.dstack([F.X,F.Y])-C)@R/e
    def __call__(s,P): P=np.asarray(P,float); w=passo(s.x[1],s.x[2],P[:,:1]); t=np.clip((s.x[0]-P[:,:1])/(s.x[0]-s.t[0]),0,1)**1.5; return s.leva(P,0)*(1-w)+s.leva(P,1)*w+t*s.d
def rampa(e,L): P=np.array([cor(c) for _,c in L]); x=[a for a,_ in L]; return np.dstack([PchipInterpolator(x,P[:,k])(np.clip(e,x[0],x[-1])) for k in range(3)]) # cor por quanto a face olha para o céu, medida nas armações da referência
SATIM=[(-1,'#120d0a'),(-.45,'#1b1714'),(0,'#252422'),(.32,'#363637'),(.62,'#525357'),(.84,'#808187'),(1,'#8c8d93')]
OURO=[(-1,'#764617'),(-.62,'#99631f'),(-.2,'#a97122'),(.04,'#b98028'),(.28,'#d8a540'),(.52,'#f3cf66'),(.74,'#fdee94'),(1,'#fdf4ac')]
LENTE=[(-1,'#58483d'),(-.75,'#4d3f36'),(-.42,'#3f362d'),(-.12,'#333028'),(.30,'#2e2e25'),(1,'#2a2921')]
# o que a lente reflete. De pé, sentada e deitada, a adulta tem o quintal da referência (oculos_reflexo.png: as quatro lentes, sem a armação); nas outras, a claridade de janela, também da referência
CAIXAS=dict(pe=((0,0,192,97),(194,0,58,78)),sentada=((254,0,199,107),(455,0,79,70)))
def quintal(P,caixa): x,y,w,h=caixa; I=np.asarray(Image.open(os.path.join(AQUI,'oculos_reflexo.png')).convert('RGB').crop((x,y,x+w,y+h))).astype(float)/255; return np.dstack([nd.map_coordinates(I[...,k],[P[...,1]-.5,P[...,0]-.5],order=1,mode='nearest') for k in range(3)])
def janela(u,v,la): # a claridade tem a beira de cá em arco e acaba embaixo numa linha; na lente de lá ela toma a metade de fora e se desfaz para baixo
    if la: t=passo(-.05,.05,u-.02-.45*np.maximum(0,.55-v)**1.4)*passo(-.75,.70,v); return t*.62
    return passo(-.025,.025,u-.639+.317*(v-.037)**2)*passo(-.035,.035,v+.279+.388*(u-.604))*mistura(.62,.86,passo(-.35,.75,v))*mistura(1,.80,passo(.65,1.0,u))
def escuro(F,q):
    r=q.get('forma')
    if r: T=Traco(q); d1,d2,fora=(F.dentro(T(fechada(T.r[n]))) for n in('perto','longe','fora')); t=.56
    else: t,tl=q['aro']; (d1,u1,v1),(d2,u2,v2)=F.lente(q['perto']),F.lente(q['longe']); fora=une(une(d1-t,F.traco(q['haste']),q['filete']),une(d2-tl*(1-.12*passo(.1,1,u2)),F.traco(q['ponte']),.42),.25)
    dl=np.minimum(np.abs(d1),np.abs(d2)); aro=np.maximum(fora,-np.minimum(d1,d2)); fundo=-aro
    labio=t*.20; h=np.where(dl<labio,relevo(np.minimum(dl,labio-dl),labio*.5)*.6,relevo(np.minimum(fundo,dl-labio),t*.62)); N=normal(F,h); e=.95*N[1]-.30*N[0]; dentro=passo(.55,.15,dl/np.maximum(dl-np.minimum(fora,0),1e-6)); e=np.where(e>0,1.35*e*np.where(dl<labio,.55,1-.88*dentro),e); c=rampa(e,SATIM) # a face voltada para a lente recebe menos céu
    som=nd.shift(F.borra(((fora<0)&(aro<0)).astype(float),.18),(.30/F.p,.08/F.p),order=1,mode='nearest'); L=np.zeros_like(c); m1,m2=d1<0,d2<0
    for n,m in enumerate((m1,m2)):
        b=quintal(T.volta(F,n)-T.r['origem'][n],CAIXAS[r][n]) if r else mistura(rampa((v1,v2)[n],LENTE),cor('#7d7b78'),janela(*((u1,v1),(u2,v2))[n],n)[...,None]); L=np.where(m[...,None],b*(1-(.35 if r else .50)*np.clip(som,0,1))[...,None],L)
    A=passo(.5*F.p,-.5*F.p,aro); a=np.maximum(A,((m1|m2)&(aro>-.5*F.p))*.985); return c*A[...,None]+L*(1-A)[...,None],a,np.minimum(fora,np.minimum(d1,d2))
def dourado(F,q):
    w=q['fio']/2; (d1,u1,v1),(d2,u2,v2)=F.lente(q['perto']),F.lente(q['longe']); m1,m2=d1<0,d2<0; C=np.zeros((*d1.shape,3)); a=np.zeros(d1.shape); aro=np.full(d1.shape,9.)
    for d in(np.where((d1<0)|(d2<0),9.,np.minimum(F.traco(q['haste']),F.traco(q['ponte']))),np.minimum(np.abs(d1)-w,np.abs(d2)-w*(1-.12*passo(.2,1,u2)))): # primeiro a haste e a ponte; os aros passam por cima e fecham a emenda
        N=normal(F,relevo(-d,w)); e=.80*N[1]+.50*np.sqrt(np.abs(N[0])*np.maximum(N[1],0))-.24*N[0]; A=passo(.5*F.p,-.5*F.p,d); C=C*(1-A)[...,None]+rampa(np.where(e>0,1.5*e,e),OURO)*A[...,None]; a=a*(1-A)+A; aro=np.minimum(aro,d)
    A=a.copy()
    for m,u,v in((m1,u1,v1),(m2,u2,v2)): # vidro: um véu cinza, a sombra do aro no alto e um clarão macio de través
        r=np.hypot(u,v); faixa=passo(-.20,.20,u*.72+v*.62-.50)*passo(1.0,.70,r); b=passo(.62,1.0,r)*passo(-.2,.8,v); vi=np.where(m,.13+.22*faixa+.16*b,0)*(1-A); C=C+mistura(mistura(cor('#b9b2a8'),cor('#f4f3ee'),faixa[...,None]),cor('#4a3526'),(b*.75)[...,None])*vi[...,None]; a=a+vi
    return C/np.maximum(a,1e-6)[...,None],a,aro
def desenha(chave,tipo):
    q=OCULOS[chave][tipo]
    if 'forma' in q: T=Traco(q); P=T(T.r['fora']); xs,ys=P[:,0],P[:,1]; q={'haste':[(*T([T.t+[14,6]])[0],.5),(*q['haste'],.5)]}
    else: xs=[p[0] for n in('haste','ponte') for p in q[n]]+[q[n][0]+s*q[n][2]*1.1 for n in('perto','longe') for s in(-1,1)]; ys=[p[1] for n in('haste','ponte') for p in q[n]]+[q[n][1]+s*max(q[n][2]*abs(np.sin(np.radians(q[n][4])))+q[n][3],q[n][3]) for n in('perto','longe') for s in(-1,1)]
    F=Folha(min(xs)-2.2,min(ys)-2.2,max(xs)+2.4,max(ys)+3.8); rgb,a,_=(escuro if tipo=='shades' else dourado)(F,OCULOS[chave][tipo]) # a folga em volta é da sombra
    (x1,y1,_),(x,y,r)=q['haste'][-2:]; a=a*(1-passo(.9,-.9*r,((F.X-x)*(x1-x)+(F.Y-y)*(y1-y))/np.hypot(x1-x,y1-y))*passo(2.6,1.5,np.hypot(F.X-x,F.Y-y))) # a haste some no pelo, na base da orelha
    C=F.desce(rgb*a[...,None]); a=F.desce(a)[...,0]; return F,Image.fromarray(np.uint8(np.rint(np.dstack([np.clip(C/np.maximum(a,1e-6)[...,None],0,1),a])*255)),'RGBA')
def webp(im): b=io.BytesIO(); im.save(b,'WEBP',quality=90,alpha_quality=96,method=6); return b.getvalue()
def figura(c): # i: a figura · b: o lugar dela na ilustração · h: até onde vai a haste, antes do aro da lente de cá
    F,im=desenha(*c); d=webp(im); q=OCULOS[c[0]][c[1]]; x,_,a,b,g=q['perto'][:5]; g=np.radians(g); h=Traco(q)(REFERENCIA[q['forma']]['perto'])[:,0].min()-.3 if 'forma' in q else x-np.hypot(a*np.cos(g),b*np.sin(g))-(q['aro'][0] if 'aro' in q else q['fio']/2)
    return c,dict(i=base64.b64encode(d).decode(),b=[round(v/100,5) for v in(F.x0,F.y0,F.x0+F.w*100/E,F.y0+F.h*100/E)],h=round(h/100,4)),len(d)
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    SAI=os.path.join(AQUI,'../dados/roupas.json'); R=json.load(open(SAI)); quais=[c for c in OCULOS if not sys.argv[1:] or c in sys.argv[1:]]; P=R['pecas']; tot=0
    for t in('shades','glasses'):
        for v in('c','p'): P.get(t,{}).pop(v,None) # as figuras antigas da capivara, uma para todas as poses
    with ProcessPoolExecutor(4) as ex:
        for (c,t),f,n in ex.map(figura,[(c,t) for c in quais for t in('shades','glasses')]): P.setdefault(t,{})[c.split('/',1)[1]]=f; tot+=n
    json.dump(R,open(SAI,'w'),separators=(',',':')); print(len(quais)*2,'figuras,',tot,'bytes; roupas.json',os.path.getsize(SAI))

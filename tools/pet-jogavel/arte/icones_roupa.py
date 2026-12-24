# Miniaturas de camiseta e moletom para a loja: mesmo tecido, luz e acabamento da roupa vestida no bicho (altura -> normal -> luz).
import os, json, base64, io, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt
S=768; rng=np.random.default_rng(7)
def curva(p,n=14,fecha=True):
    P=np.array(p,float); m=len(P); o=[]
    for i in range(m if fecha else m-1):
        a,b,c,d=(P[(i+k)%m] if fecha else P[min(max(i+k,0),m-1)] for k in(-1,0,1,2))
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o)
def masc(p): im=Image.new('L',(S*2,S*2),0); ImageDraw.Draw(im).polygon([tuple(q*S*2) for q in np.asarray(p)],fill=255); return np.asarray(im.resize((S,S),Image.LANCZOS),float)/255
def reta(p,n=10): # polígono com cantos levemente arredondados
    P=np.array(p,float); o=[]
    for i in range(len(P)):
        a,b,c=P[i-1],P[i],P[(i+1)%len(P)]; r=.018; u=b+(a-b)/np.linalg.norm(a-b)*min(r,np.linalg.norm(a-b)*.45); v=b+(c-b)/np.linalg.norm(c-b)*min(r,np.linalg.norm(c-b)*.45)
        for t in np.linspace(0,1,n): o.append((1-t)**2*u+2*t*(1-t)*b+t*t*v)
    return np.array(o)
esp=lambda p:[(1-x,y) for x,y in p]
Y,X=np.mgrid[0:S,0:S]/S
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def ruido(f,seed=0): r=np.random.default_rng(seed).normal(size=(S,S)); r=gf(r,f); return r/np.abs(r).max()
def infla(m): return S*(.010*gf(m,S*.008)+.034*gf(m,S*.022)+.070*gf(m,S*.055))
def luz(H,k=1): gy,gx=np.gradient(H); n=1/np.sqrt(gx*gx+gy*gy+1); nx,ny=-gx*n,-gy*n; l=.37+.80*np.maximum(0,nx*-.24+ny*-.62+n*.745); b=(1-n)**1.7; return l*k,b*(.55+.45*np.clip(-ny*1.6,-1,1))*.75
class Peca:
    def __init__(s): s.rgb=np.zeros((S,S,3)); s.a=np.zeros((S,S))
    def poe(s,m,cor,l,q=0,oc=None):
        c=np.asarray(cor,float)*np.ones((S,S,3)); c=c*l[...,None]+np.array([255*.52,180*.5,104*.46])*(q[...,None] if not np.isscalar(q) else q); c=np.clip(c,0,255)
        s.rgb=s.rgb*(1-m[...,None])+c*m[...,None]; s.a=s.a+m*(1-s.a)
    def sombra(s,m,f,dx,dy,r): q=gf(np.roll(np.roll(m,int(dy*S),0),int(dx*S),1),r*S)*f*s.a; s.rgb*= (1-q)[...,None]
    def tinta(s,m,cor,op=.92): s.rgb=s.rgb*(1-(m*op)[...,None])+np.asarray(cor,float)*(m*op)[...,None]*(.55+.45*s.l)[...,None]
    def sai(s,arq): Image.fromarray(np.dstack([s.rgb,s.a*255]).clip(0,255).astype('uint8'),'RGBA').save(arq)
def halter(cx,cy,w):
    m=np.zeros((S,S)); u=w/24
    for x,y,a,b in((8,10.7,8,2.6),(5.2,6.2,3.4,11.6),(15.4,6.2,3.4,11.6),(2.4,8.4,2.3,7.2),(19.3,8.4,2.3,7.2)):
        x0=cx-w/2+x*u; y0=cy-w/2+y*u; m=np.maximum(m,masc(reta([(x0,y0),(x0+a*u,y0),(x0+a*u,y0+b*u),(x0,y0+b*u)]) if False else [(x0,y0),(x0+a*u,y0),(x0+a*u,y0+b*u),(x0,y0+b*u)]))
    return gf(m,1.1)
def faixa(p,larg): # linha grossa
    im=Image.new('L',(S*2,S*2),0); d=ImageDraw.Draw(im); q=[tuple(np.array(k)*S*2) for k in p]; d.line(q,fill=255,width=int(larg*S*2),joint='curve')
    for k in(q[0],q[-1]): r=larg*S; d.ellipse([k[0]-r,k[1]-r,k[0]+r,k[1]+r],fill=255)
    return np.asarray(im.resize((S,S),Image.LANCZOS),float)/255
def camiseta():
    p=Peca(); pano=(246,247,243); vies=(38,44,42)
    D=[(.625,.135),(.79,.185),(.965,.395),(.845,.515),(.765,.435),(.772,.86),(.5,.875)]; corpo=reta(esp(D[:6])[::-1]+[] ) if False else None
    dir_=[(.625,.135),(.79,.185),(.77,.45),(.772,.862)]; tronco=masc(reta([(.375,.135)]+[(.5,.262)]*0+dir_+esp(dir_[1:])[::-1]))
    gola_f=curva([(.375,.128),(.41,.205),(.5,.250),(.59,.205),(.625,.128),(.6,.02),(.4,.02)]); gola_t=curva([(.372,.130),(.43,.155),(.5,.163),(.57,.155),(.628,.130),(.6,.03),(.4,.03)])
    buraco=masc(gola_f); atras=np.clip(masc(gola_f)-masc(gola_t),0,1)
    # avesso da gola de trás
    m=atras*masc([(.36,.10),(.64,.10),(.64,.27),(.36,.27)]); H=infla(m); l,q=luz(H); p.poe(m,(170,172,168),l*(.62-.9*np.clip(Y-.16,0,.1)))
    vt=m*sm(.030,.022,np.abs(edt(1-masc(gola_t)>.5)/S)); p.poe(np.clip(vt,0,1),vies,l*1.05)
    for lado in(0,1): # mangas
        mg=[(.735,.165),(.80,.190),(.968,.392),(.848,.518),(.742,.418)]; mg=esp(mg) if lado==0 else mg; M=masc(reta(mg)); H=infla(M)+3.4*np.sin((X*(1 if lado else -1)*22+Y*34))*sm(.1,.5,M)*.5+4*ruido(9,3+lado)
        l,q=luz(H); p.poe(M,pano,l,q); a,b=np.array(mg[2]),np.array(mg[3]); n=np.array([-(b-a)[1],(b-a)[0]]); n/=np.linalg.norm(n); d=np.abs((X-a[0])*n[0]+(Y-a[1])*n[1]); p.poe(M*sm(.034,.028,d),vies,l*1.02,q*.5); p.poe(M*sm(.0035,.0015,np.abs(d-.047))*(np.sin((X+Y)*S*.55)>-.2)*.22,(60,64,62),l)
    M=np.clip(tronco-buraco,0,1); p.sombra(M,.40,.004,.010,.012)
    dob=3.6*(np.sin((X-.5)*30+np.sin(Y*7)*1.5)*sm(.5,.86,Y)*.55+np.sin(np.arctan2(Y-.40,np.abs(X-.5)-.30)*7+Y*9)*np.exp(-((np.abs(X-.5)-.20)**2+(Y-.47)**2)/.018))+5*ruido(16,11)
    H=infla(M)+dob*sm(.2,.9,gf(M,5)); l,q=luz(H); l=l*(1+rng.normal(size=(S,S))*.022); db=np.clip(.866-Y,0,1); l*=1-.10*np.exp(-np.clip(np.abs(X-.5)-.22,0,1)*0)*0; p.poe(M,pano,l,q); p.l=l
    dg=edt(1-buraco>.5)/S; p.poe(M*sm(.032,.026,dg),vies,l*1.05,q*.4); p.poe(M*sm(.026,.022,db),vies,l*1.02,q*.4)
    for d,e in((dg,.044),(db,.038)): p.poe(M*sm(.0035,.0015,np.abs(d-e))*(np.sin(X*S*.62)>-.2)*.22,(60,64,62),l)
    p.tinta(halter(.5,.475,.235)*M,vies); return p
def moletom():
    p=Peca(); pano=(70,93,122); esc=(56,76,101); forro=(205,213,203); g=1+rng.normal(size=(S,S))*.030+gf(rng.normal(size=(S,S)),(0.6,2.2))*.16
    # capuz: volume atrás, abertura com forro
    cap=curva([(.5,.030),(.655,.075),(.715,.20),(.665,.315),(.5,.355),(.335,.315),(.285,.20),(.345,.075)]); C=masc(cap); H=infla(C)*1.15+5*ruido(12,5); l,q=luz(H); p.poe(C,pano,l*g,q)
    ab=curva([(.5,.090),(.600,.125),(.632,.215),(.580,.300),(.5,.330),(.420,.300),(.368,.215),(.400,.125)]); A=masc(ab); da=edt(1-A>.5)/S; p.poe(C*sm(.030,.024,da)*(1-A),esc,l*1.12*g,q*.6); p.poe(A,forro,(.34+.36*sm(.10,.32,Y))*np.ones((S,S))*(1-.35*np.exp(-edt(A>.5)/S/.016)))
    for lado in(0,1):
        mg=[(.700,.300),(.775,.330),(.870,.520),(.905,.830),(.790,.850),(.745,.560)]; mg=esp(mg) if lado==0 else mg; M=masc(reta(mg)); sx=1 if lado else -1; H=infla(M)+4.4*np.sin(Y*58+X*sx*20+2.2*np.sin(Y*13))*sm(.4,.62,Y)*sm(.1,.8,gf(M,8))+6*ruido(12,20+lado); l,q=luz(H); p.poe(M,pano,l*g*.97,q); pu=sm(.790,.796,Y+(X-.5)*sx*-.05+.02); pu=sm(.770,.775,Y-(np.abs(X-.5)-.34)*-.10); rib=1+.16*np.sin(X*S*.62); p.poe(M*pu,esc,l*g*rib,q*.6); p.sombra(M*0+M*sm(.012,.0,np.abs(Y-.772-(np.abs(X-.5)-.34)*.10)),.0,0,0,.002)
    tr=[(.655,.262),(.765,.320),(.752,.560),(.757,.865)]; M=np.clip(masc(reta([(.345,.262)]+tr+esp(tr[1:])[::-1]))-masc(curva([(.352,.24),(.42,.322),(.5,.350),(.58,.322),(.648,.24),(.6,.15),(.4,.15)])),0,1); p.sombra(M,.45,0,.004,.014)
    H=infla(M)+3.4*(np.sin((X-.5)*26+np.sin(Y*8)*1.6)*sm(.62,.80,Y)*.7)+7*ruido(17,31); l,q=luz(H); hem=sm(.800,.804,Y); rib=1+.16*np.sin(X*S*.62)*hem; oc=1-.30*np.exp(-np.clip(Y-.30-.05*(1-((X-.5)/.15)**2).clip(0,1),0,1)/.02); p.poe(M,pano,l*g*oc,q); p.poe(M*hem,esc,l*g*rib*(1-.30*np.exp(-np.abs(Y-.800)/.006)),q*.6); p.l=l
    bo=reta([(.385,.600),(.615,.600),(.672,.690),(.672,.795),(.328,.795),(.328,.690)]); B=masc(bo); p.sombra(B*M,.34,0,.004,.007); lb,qb=luz(infla(B)*.55+H*.6); p.poe(B*M,pano,lb*g*.99,qb*.7); e=edt(B>.5)/S; p.poe(B*M*sm(.003,.0012,np.abs(e-.012))*(np.sin((X+Y)*S*.6)>-.2)*.45,(38,52,70),lb)
    for sx,c in((-1,.185),(1,.155)): # cordões
        x0=.5+sx*.052; pts=curva([(x0,.336),(x0+sx*.012,.40),(x0+sx*.006,.336+c)],10,False); f=faixa(pts,.0125); p.sombra(f,.55,.004,.006,.004); h=infla(f)*2.2; lf,_=luz(h); p.poe(f,(236,232,222),lf*1.04); y=.336+c; t=faixa([(x0+sx*.006,y),(x0+sx*.005,y+.026)],.0150); p.poe(t,(196,201,206),luz(infla(t)*2.4)[0]*1.05)
    return p
if __name__=='__main__':
    AQUI=os.path.dirname(os.path.abspath(__file__)); D=os.path.join(AQUI,'tmp'); os.makedirs(D,exist_ok=True); out={}
    for n,f in(('shirt',camiseta),('hoodie',moletom)):
        p=f(); p.sai(f'{D}/icone-{n}.png'); im=Image.open(f'{D}/icone-{n}.png'); im=im.crop(im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()); e=168/max(im.size); im=im.resize((round(im.width*e),round(im.height*e)),Image.LANCZOS); b=io.BytesIO(); im.save(b,'WEBP',quality=84,alpha_quality=92,method=6); out[n]={'i':base64.b64encode(b.getvalue()).decode()}; print(n,im.size,len(b.getvalue()))
    A=os.path.join(AQUI,'..','dados','figuras.json'); F=json.load(open(A)); F['avulsas']=out; json.dump(F,open(A,'w'))

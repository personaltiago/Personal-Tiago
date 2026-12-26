# Miniaturas de loja desenhadas com o tecido e a luz da camiseta e do moletom (tools/pet-jogavel/arte/icones_roupa.py), e a máscara do pano das que já existiam.
#   python arte/icones.py        (pillow, numpy, scipy) → arte/tmp/render/icone-*.png e mk-icone-*.png; quem junta é arte/embala.py
import os, sys, numpy as np
from PIL import Image
AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(AQUI,'../../pet-jogavel/arte')); import icones_roupa as I
D=os.path.join(AQUI,'tmp/render'); os.makedirs(D,exist_ok=True)
# mesma peça, pintada só com o que é pano (vermelho) e o que é vivo ou estampa (verde)
class Molde(I.Peca):
    PANO=(); VIVO=()
    def poe(s,m,cor,l,q=0,oc=None):
        c=tuple(cor) if not isinstance(cor,np.ndarray) else (); k=np.array([255.*(c in s.PANO),255.*(c in s.VIVO),0]); s.rgb=s.rgb*(1-m[...,None])+k*m[...,None]; s.a=s.a+m*(1-s.a)
    def sombra(s,*a): pass
    def tinta(s,m,cor,op=1): s.rgb=s.rgb*(1-m[...,None])+np.array([0,255.,0])*m[...,None]
def molde(f,pano,vivo):
    antes=I.Peca; I.Peca=type('M',(Molde,),dict(PANO=pano,VIVO=vivo)); p=f(); I.Peca=antes; return p
from icones_roupa import S,X,Y,sm,ruido,infla,luz,masc,reta,curva,esp,halter,faixa,gf,edt,rng
ESCURO=(38,44,42); CREME=(239,231,216); FIO=(60,64,62)
pesponto=lambda p,M,d,e,l:p.poe(M*sm(.0035,.0015,np.abs(d-e))*(np.sin((X+Y)*S*.5)>-.2)*.22,FIO,l)
LARANJA=(217,103,43)
def regata(): # nadador: alças, cavas fundas, vivo escuro e o mesmo halter
    p=I.Peca(); fora=curva([(.338,.105),(.352,.250),(.318,.375),(.215,.470),(.222,.700),(.215,.885),(.5,.905),(.785,.885),(.778,.700),(.785,.470),(.682,.375),(.648,.250),(.662,.105),(.560,.105),(.560,.105),(.440,.105),(.440,.105)],14)
    gf_=masc(curva([(.428,.09),(.440,.240),(.5,.318),(.560,.240),(.572,.09),(.55,.0),(.45,.0)])); gt=masc(curva([(.425,.09),(.446,.165),(.5,.196),(.554,.165),(.575,.09),(.55,.0),(.45,.0)])); T=masc(fora); av=T*0+masc([(.36,.105),(.64,.105),(.64,.33),(.36,.33)])*np.clip(gf_-gt,0,1)
    H=infla(av); l,q=luz(H); p.poe(av,tuple(v*.62 for v in LARANJA),l*(1-1.2*np.clip(Y-.16,0,.14))); p.poe(np.clip(av*sm(.028,.020,edt(1-gt>.5)/S),0,1),ESCURO,l*1.05)
    M=np.clip(T-gf_,0,1); p.sombra(M,.40,.0,.010,.012); dob=3.4*np.sin((X-.5)*28+np.sin(Y*7)*1.6)*sm(.52,.88,Y)*.6+3.0*np.sin(np.arctan2(Y-.44,np.abs(X-.5)-.34)*8)*np.exp(-((np.abs(X-.5)-.20)**2+(Y-.52)**2)/.016)+5*ruido(16,41)
    H=infla(M)+dob*sm(.2,.9,gf(M,5)); l,q=luz(H); l=l*(1+rng.normal(size=(S,S))*.022); p.poe(M,LARANJA,l,q); p.l=l; dg=edt(1-gf_>.5)/S; db=np.clip(.898-.013*(1-((X-.5)/.285)**2).clip(0,1)*-1-Y,0,1); ca=masc(np.vstack([[(.0,.0)],[(.338,.0)],fora[0:42],[(.0,.470)]])); cd=ca[:,::-1]; dc=edt(1-np.maximum(ca,cd)>.5)/S
    for d,e in((dg,.028),(dc,.024),(db,.024)): p.poe(M*sm(e+.004,e-.002,d),ESCURO,l*1.03,q*.4); pesponto(p,M,d,e+.013,l)
    p.tinta(halter(.5,.540,.225)*M,ESCURO); return p
AZUL=(91,159,208)
def meias(): # o par: tricô, cano com duas listras
    p=I.Peca()
    for cx,cy,k,at in((.335,.445,.86,1),(.640,.545,1.0,0)):
        P=lambda x,y:(cx+x*k,cy+y*k); pe=masc(curva([P(-.150,-.250),P(-.158,-.080),P(-.235,.060),P(-.255,.205),P(-.170,.292),P(0,.305),P(.170,.292),P(.255,.205),P(.235,.060),P(.158,-.080),P(.150,-.250),P(0,-.262)])); p.sombra(pe,.42,-.012,.012,.014)
        u=(X-cx)/k; v=(Y-cy)/k; w=.158+.075*sm(-.10,.10,v); a=np.arcsin(np.clip(u/w,-.98,.98)); col=a*7.2; f=np.abs((col%1)*2-1); lin=v*25-f*.55+.9*u*u*18; tr=np.sqrt(np.clip(1-((lin%1)*2-1)**2,0,1))*(1-f**3); cano=sm(-.095,-.105,v); rib=np.abs(np.cos(a*21)); H=infla(pe)*1.15+(3.0*tr*(1-cano)+3.6*rib*cano)*gf(pe,3)+2*np.exp(-((v+.100)/.010)**2)
        l,q=luz(H); l=l*(1+rng.normal(size=(S,S))*.03)*(1-.16*at); l*=1-.30*np.exp(-np.clip(v+.100,0,1)/.012)*(v>-.100)
        p.poe(pe,AZUL,l,q*.8)
        for e in(-.205,-.155): p.poe(pe*sm(.0155,.0125,np.abs(v-e-.35*u*u)),CREME,l*1.0,q*.5)
        bo=masc(curva([P(-.150,-.250),P(0,-.268),P(.150,-.250),P(0,-.236)])); p.poe(bo,tuple(x*.42 for x in AZUL),np.ones((S,S))*.9)
    p.l=np.ones((S,S)); return p
RUBRO=(179,36,43); VIVO=(128,24,31); OURO=(222,170,58)
def capa(): # aberta, vista de trás: cordão com botão dourado, vivo mais escuro e o halter
    p=I.Peca(); c=faixa(curva([(.355,.225),(.375,.110),(.5,.060),(.625,.110),(.645,.225)],14,False),.0165); lc,_=luz(infla(c)*2.2); p.poe(c,RUBRO,lc*1.0)
    fora=curva([(.352,.205),(.430,.190),(.5,.186),(.570,.190),(.648,.205),(.700,.350),(.765,.580),(.835,.815),(.812,.868),(.735,.878),(.655,.905),(.575,.888),(.5,.912),(.425,.888),(.345,.905),(.265,.878),(.188,.868),(.165,.815),(.235,.580),(.300,.350)]); M=masc(fora); p.sombra(M,.4,0,.008,.010)
    x=(X-.5)/(.15+.24*np.clip((Y-.19)/.62,0,1)); on=sm(.22,.85,Y); H=infla(M)*.8+(19.0*np.cos(x*7.2+.35*np.sin(Y*6))*on+6.0*np.cos(x*15+1+Y*3)*on)+4*ruido(18,51); l,q=luz(H); l=l*(1+rng.normal(size=(S,S))*.02)
    p.poe(M,RUBRO,l,q*.8); p.l=l; d=edt(M>.5)/S; p.poe(M*sm(.029,.023,d),VIVO,l*1.05,q*.5); pesponto(p,M,d,.040,l); p.tinta(halter(.5,.520,.235)*M,CREME)
    b=masc(curva([(.5+.037*np.cos(t),.068+.037*np.sin(t)) for t in np.linspace(0,2*np.pi,24,endpoint=False)])); p.sombra(b,.6,.003,.006,.005); r=np.hypot(X-.5,Y-.068)/.037; lb,_=luz(infla(b)*2.2-3.0*np.exp(-((r-.62)/.14)**2)); p.poe(b,OURO,lb*1.05+.38*np.exp(-(((X-.488)/.011)**2+((Y-.052)/.008)**2))); return p
NOVAS=dict(tank=(regata,[LARANJA,tuple(v*.62 for v in LARANJA)],[ESCURO]),socks=(meias,[AZUL,tuple(x*.42 for x in AZUL)],[]),cape=(capa,[RUBRO,VIVO],[]))
VELHAS=dict(shirt=(I.camiseta,[(246,247,243),(170,172,168)],[(38,44,42)]),hoodie=(I.moletom,[(70,93,122),(56,76,101)],[]))
if __name__=='__main__':
    for n,(f,pano,vivo) in {**VELHAS,**NOVAS}.items(): f().sai(f'{D}/icone-{n}.png'); molde(f,pano,vivo).sai(f'{D}/mk-icone-{n}.png'); print('ok',n)

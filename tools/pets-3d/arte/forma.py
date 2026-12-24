# Escultura por campos de distância: volumes simples fundidos com transição macia. Unidade: 100 px da ilustração de 512.
import numpy as np
from skimage import measure
F=np.float32
def V(*a): return np.array(a,F)
def norm(v): v=np.asarray(v,F); return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def smin(a,b,k):
    if k<=0: return np.minimum(a,b)
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def rot(ex=0,ey=0,ez=0): # graus; x depois y depois z
    a,b,c=np.radians([ex,ey,ez]); X=np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]); Y=np.array([[np.cos(b),0,np.sin(b)],[0,1,0],[-np.sin(b),0,np.cos(b)]]); Z=np.array([[np.cos(c),-np.sin(c),0],[np.sin(c),np.cos(c),0],[0,0,1]]); return (Z@Y@X).astype(F)
def elip(p,c,r,R=None):
    q=p-V(*c); q=q@(R) if R is not None else q; r=V(*r); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/(r*r),axis=-1); return k0*(k0-1)/np.maximum(k1,1e-6)
def caixa(p,c,h,r,R=None): # caixa de cantos redondos: meio c, meias medidas h (com o canto), raio r
    q=p-V(*c); q=q@(R) if R is not None else q; a=np.abs(q)-(V(*h)-r); return np.linalg.norm(np.maximum(a,0),axis=-1)+np.minimum(a.max(-1),0)-r
def esfera(p,c,r): return np.linalg.norm(p-V(*c),axis=-1)-r
def cone(p,a,b,ra,rb): # cone arredondado de a (raio ra) até b (raio rb)
    a,b=V(*a),V(*b); ba=b-a; l2=float(ba@ba); rr=ra-rb; a2=l2-rr*rr; il2=1/l2; pa=p-a; y=pa@ba; z=y-l2; x2=((pa*l2-y[...,None]*ba)**2).sum(-1); y2=y*y*l2; z2=z*z*l2; k=np.sign(rr)*rr*rr*x2
    d=(np.sqrt(np.maximum(x2*a2*il2,0))+y*rr)*il2-ra
    m1=np.sign(z)*a2*z2>k; m2=np.sign(y)*a2*y2<k; d=np.where(m2,np.sqrt(np.maximum(x2+y2,0))*il2-ra,d); d=np.where(m1,np.sqrt(np.maximum(x2+z2,0))*il2-rb,d); return d.astype(F)
def tubo(p,pts,rs,k=.05): # cadeia de cones arredondados
    d=None
    for i in range(len(pts)-1):
        e=cone(p,pts[i],pts[i+1],rs[i],rs[i+1]); d=e if d is None else smin(d,e,k)
    return d
def curva(pts,n): # Catmull-Rom por pontos de controle, n amostras
    P=np.asarray(pts,float); P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); t=np.linspace(0,len(pts)-1-1e-9,n); i=t.astype(int); u=(t-i)[:,None]; a,b,c,d=P[i],P[i+1],P[i+2],P[i+3]
    return .5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u**2+(3*b-a-3*c+d)*u**3)
def grade(cx,passo): # caixa ((x0,y0,z0),(x1,y1,z1))
    a,b=np.array(cx[0]),np.array(cx[1]); n=np.ceil((b-a)/passo).astype(int)+1; ax=[a[i]+np.arange(n[i])*passo for i in range(3)]; return ax,n
def malha(f,cx,passo,lote=400000): # f(p)->distância; devolve vértices e faces
    ax,n=grade(cx,passo); G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3).astype(F); d=np.concatenate([f(G[i:i+lote]) for i in range(0,len(G),lote)]).reshape(n)
    v,t,_,_=measure.marching_cubes(d,0.0,spacing=(passo,)*3); v=v+np.array(cx[0]); return v.astype(F),t[:,::-1].copy()
def grad(f,p,e=.004):
    g=np.stack([f(p+V(e,0,0))-f(p-V(e,0,0)),f(p+V(0,e,0))-f(p-V(0,e,0)),f(p+V(0,0,e))-f(p-V(0,0,e))],-1); return norm(g)
def espelho(p): q=p.copy(); q[...,0]=np.abs(q[...,0]); return q
def suave(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)

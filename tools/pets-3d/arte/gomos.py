# Gomos de pelo: folhas sólidas, grossas no meio e finas na borda, encaixadas como telhas sobre a escultura.
# Cada gomo nasce enterrado na pele, acompanha a superfície no sentido do pelo e só descola na ponta.
import numpy as np
from forma import *
from scipy.spatial import cKDTree
F32=np.float32
T_=np.array([0,.24,.50,.76,1.]); FORMA=np.array([.70,1.,.88,.47,0.])   # posição e meia largura ao longo do gomo
def tang(n,d): d=np.asarray(d,F32); return norm(d-n*(n*d).sum(-1,keepdims=True))
def semeia(v,t,parte,E,sem=7,n0=90000):
    """Escolhe as raízes: longe umas das outras no comprimento e na largura, em fileiras desencontradas."""
    r=np.random.default_rng(sem); a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]]; ar=np.linalg.norm(np.cross(b-a,c-a),axis=1)/2
    k=r.choice(len(t),n0,p=ar/ar.sum()); u=r.random((n0,2)); u=np.where(u.sum(1,keepdims=True)>1,1-u,u); p=(a[k]+(b[k]-a[k])*u[:,:1]+(c[k]-a[k])*u[:,1:]).astype(F32)
    h=parte[t[k,0]]; lado=np.where(r.random(n0)<.5,-1.,1.); p[:,0]*=lado
    M=E.gomo(p,h); ok=(M['W']>0)&(r.random(n0)<=M['dens']); p,h=p[ok],h[ok]; M={k:x[ok] for k,x in M.items()}
    X=E.fileiras()
    n=E.normal(p,h); d=E.sentido(p,n,h); x=np.cross(n,d); pl,pw=M['pl'],M['pw']; T=cKDTree(p); vivo=np.ones(len(p),bool); fica=[]
    ordem=np.argsort(M['ordem']+r.random(len(p))*.35)
    for i in ordem:
        if not vivo[i]: continue
        fica.append(i); q=np.array(T.query_ball_point(p[i],max(pl[i],pw[i]))); D=p[q]-p[i]; vivo[q[((D@d[i])/pl[i])**2+((D@x[i])/pw[i])**2+((D@n[i])/pw[i])**2<1]]=False
    f=np.array(fica,int); S=dict(p=p[f],n=n[f],d=d[f],parte=h[f],**{k:M[k][f] for k in M})
    if X is not None:
        X['n']=E.normal(X['p'],X['parte']); X['d']=E.sentido(X['p'],X['n'],X['parte']); X['gro']=X['W']*.22; S={k:np.concatenate([S[k],X[k]]) for k in('p','n','d','parte','L','W','lev','gro')}
    return S
def alinha(P,DD): # o risco do pelo segue a folha já levantada, não a pele debaixo dela
    c=[q[:,q.shape[1]//2] for q in P]
    for i in range(len(P)): DD[i]=np.repeat(norm(c[min(i+1,len(P)-1)]-c[max(i-1,0)])[:,None],P[i].shape[1],1)
def folhas(S,E,sem=11):
    """Raízes -> malha. Devolve vértices, normais, sentido, centro do gomo, t ao longo, s de lado, sorteio e faces."""
    r=np.random.default_rng(sem); N=len(S['p']); K=len(T_); j=lambda a:1+r.uniform(-a,a,N)
    L=(S['L']*j(.16)).astype(F32); W=(S['W']*j(.14)).astype(F32); lev=S['lev']*j(.25); gro=S['gro']*j(.2); torto=r.normal(0,.10,N); ponta=r.uniform(-.42,.42,N); f=E.pele; h=S['parte']
    c=S['p'].copy(); n=S['n'].copy(); d=S['d'].copy(); d=norm(d*np.cos(torto)[:,None]+np.cross(n,d)*np.sin(torto)[:,None]); C,Nn,Dd=[c],[n],[d]
    for i in range(1,K):
        c=c+d*(L*(T_[i]-T_[i-1]))[:,None]
        for _ in range(3): g=E.grad(c); c=c-g*np.clip(f(c),-.08,.08)[:,None]
        n=E.grad(c); d0=tang(n,d); d=tang(n,d0*.62+E.sentido(c,n,h)*.38); C.append(c); Nn.append(n); Dd.append(d)
    P,NN,DD,TT,SS=[],[],[],[],[]
    alt=lambda t:lev*t**1.35
    for i in range(K):
        t=T_[i]; b=np.cross(Nn[i],Dd[i]); des=ponta*W*(t**1.6); eixo=C[i]+b*des[:,None]; pend=norm(Nn[i]-Dd[i]*(lev/L*.8*max(t,.05)**.35)[:,None]); nasce=suave(.05,.60,t)
        if i==K-1: P.append((eixo+Nn[i]*(alt(1.)+gro*.10+.085*suave(.0,.10,E.cabeca(eixo-E.O)-E.corpo(eixo))*(h==1))[:,None])[:,None]); NN.append(pend[:,None]); DD.append(Dd[i][:,None]); TT.append(np.full((N,1),1.)); SS.append(np.zeros((N,1))); continue
        lin_p,lin_n=[],[]
        for s in(-1.,0.,1.):
            q=eixo+b*(s*W*FORMA[i])[:,None]
            if s:
                for _ in range(2): q=q-E.grad(q)*np.clip(f(q),-.08,.08)[:,None]
            sobe=.085*suave(.0,.10,E.cabeca(q-E.O)-E.corpo(q))*(h==1)*nasce
            h_=sobe+alt(t)-.030*(1-nasce)+(gro*nasce*(1-.35*t) if s==0 else -.004); q=q+(E.grad(q) if s else Nn[i])*np.asarray(h_)[:,None]; lin_p.append(q); lin_n.append(norm(pend+b*(s*.40*nasce)))
        P.append(np.stack(lin_p,1)); NN.append(np.stack(lin_n,1)); DD.append(np.repeat(Dd[i][:,None],3,1)); TT.append(np.full((N,3),t)); SS.append(np.tile([-1.,0.,1.],(N,1)))
    v=np.concatenate(P,1); nv=v.shape[1]; F=[]
    for i in range(K-2):
        a=i*3
        for s in(0,1): F+=[[a+s,a+s+1,a+s+3],[a+s+1,a+s+4,a+s+3]]
    a=(K-2)*3; F+=[[a,a+1,a+3],[a+1,a+2,a+3]]; F=(np.array(F)[None]+np.arange(N)[:,None,None]*nv).reshape(-1,3)
    alinha(P,DD); cen=np.repeat(C[1][:,None],nv,1); raiz=np.repeat(S['p'][:,None],nv,1); R=lambda x:np.concatenate(x,1).reshape(N*nv,*x[0].shape[2:]).astype(F32)
    return dict(v=R(P),n=norm(R(NN)),d=R(DD),t=R(TT),s=R(SS),cen=cen.reshape(-1,3).astype(F32),raiz=raiz.reshape(-1,3).astype(F32),sorte=np.repeat(r.random(N),nv).astype(F32),parte=np.repeat(h,nv),tipo=np.zeros(N*nv,int),L=L,W=W,N=N,nv=nv,f=F)
def soltos(Q,E,sem=5):
    """Gomos postos à mão (dentro da orelha): não acompanham a pele, só curvam. Q: lista de (raiz, normal, sentido, L, W, levanta, tipo)."""
    if not Q: return None
    r=np.random.default_rng(sem); N=len(Q); K=len(T_); p,n,d=(np.array([q[i] for q in Q],F32) for i in range(3)); d=tang(n,d); L,W,lev,tp=(np.array([q[i] for q in Q]) for i in(3,4,5,6)); b=np.cross(n,d); P,NN,DD,TT,SS=[],[],[],[],[]; ponta=r.uniform(-.4,.4,N)
    for i in range(K):
        t=T_[i]; c=p+d*(L*t)[:,None]+n*(lev*t*t+.012)[:,None]+b*(ponta*W*t**1.6)[:,None]; m=norm(n-d*(2*lev*t/L)[:,None]*.6)
        if i==K-1: P.append(c[:,None]); NN.append(m[:,None]); DD.append(d[:,None]); TT.append(np.full((N,1),1.)); SS.append(np.zeros((N,1))); continue
        P.append(np.stack([c+b*(x*W*FORMA[i])[:,None]+n*((0. if x else .22)*W)[:,None] for x in(-1.,0.,1.)],1)); NN.append(np.stack([norm(m+b*x*.45) for x in(-1.,0.,1.)],1)); DD.append(np.repeat(d[:,None],3,1)); TT.append(np.full((N,3),t)); SS.append(np.tile([-1.,0.,1.],(N,1)))
    v=np.concatenate(P,1); nv=v.shape[1]; F=[]
    for i in range(K-2):
        a=i*3
        for x in(0,1): F+=[[a+x,a+x+1,a+x+3],[a+x+1,a+x+4,a+x+3]]
    a=(K-2)*3; F+=[[a,a+1,a+3],[a+1,a+2,a+3]]; F=(np.array(F)[None]+np.arange(N)[:,None,None]*nv).reshape(-1,3); alinha(P,DD); R=lambda x:np.concatenate(x,1).reshape(N*nv,*x[0].shape[2:]).astype(F32); cen=np.repeat((p+d*(L*.3)[:,None])[:,None],nv,1).reshape(-1,3).astype(F32)
    return dict(v=R(P),n=norm(R(NN)),d=R(DD),t=R(TT),s=R(SS),cen=cen,raiz=cen,sorte=np.repeat(r.random(N),nv).astype(F32),parte=np.repeat([q[7] if len(q)>7 else 1 for q in Q],nv),tipo=np.repeat(tp.astype(int),nv),L=L.astype(F32),W=W.astype(F32),N=N,nv=nv,f=F)
def junta(A,B):
    if B is None: return A
    R={k:np.concatenate([A[k],B[k]]) for k in A if k not in('N','nv','f')}; R.update(N=A['N']+B['N'],nv=A['nv'],f=np.concatenate([A['f'],B['f']+len(A['v'])])); return R
def cartela(G,larg,alt,folga=3):
    """Um retângulo do atlas para cada gomo, em prateleiras; devolve uv (0..1) e a densidade usada (px por unidade)."""
    def tenta(k):
        w=np.ceil(G['W']*2*k)+2*folga; h=np.ceil(G['L']*k)+2*folga; o=np.argsort(-h); x=y=fila=0; X=np.zeros(G['N']); Y=np.zeros(G['N'])
        for i in o:
            if x+w[i]>larg: x=0; y+=fila; fila=0
            if fila==0: fila=h[i]
            X[i],Y[i]=x,y; x+=w[i]
        return y+fila<=alt,X,Y,w,h
    a,b=20.,900.
    for _ in range(18): m=(a+b)/2; a,b=(m,b) if tenta(m)[0] else (a,m)
    _,X,Y,w,h=tenta(a); nv=G['nv']; I=np.repeat(np.arange(G['N']),nv); largura=np.interp(G['t'],T_,FORMA)
    u=X[I]+w[I]/2+G['s']*G['W'][I]*largura*a; vv=Y[I]+folga+G['t']*G['L'][I]*a; return np.stack([u/larg,vv/alt],1).astype(F32),a

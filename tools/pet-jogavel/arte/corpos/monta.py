# Monta um bicho: meia malha (o outro lado é espelhado no aparelho), mechas, direção e comprimento do pelo, sombra de contato, ossos e atlas.
import os, sys, json, time, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from forma import *; import pyfqmr, xatlas
from scipy.spatial import cKDTree
F32=np.float32
def meia(f,cx,passo,alvo): # só x>=0
    a,b=cx; v,t=malha(f,((0.,a[1],a[2]),b),passo); v[np.abs(v[:,0])<passo*.02,0]=0
    s=pyfqmr.Simplify(); s.setMesh(v.astype(float),t.astype(np.int32)); s.simplify_mesh(target_count=alvo,aggressiveness=4,preserve_border=True,verbose=False); v,t,_=s.getMesh(); v=v.astype(F32); t=np.asarray(t); borda=np.abs(v[:,0])<1e-4
    for _ in range(3): n=grad(f,v); d=f(v); m=n*d[:,None]; m[borda,0]=0; v=v-np.clip(m,-.02,.02)
    n=grad(f,v); n[borda,0]=0; return v,t,norm(n)
def ate(f,o,d,t0): # primeiro ponto da superfície vindo de fora
    o=np.asarray(o,F32); d=norm(d); t=np.full(len(d),t0,F32)
    for _ in range(80): t=t-np.clip(f(o+d*t[:,None]),-.03,.12)*.9
    p=o+d*t[:,None]; return p,grad(f,p)
def tang(n,d): d=np.asarray(d,F32); return norm(d-n*(n*d).sum(-1,keepdims=True))
def sombra(D,p,n,dist=(.05,.12,.25,.45,.8),forca=.9): # oclusão pelo próprio campo de distância
    o=0;w=0
    for i,t in enumerate(dist): k=.80**i; o=o+k*np.clip((t-D(p+n*t))/t,0,1); w+=k
    return np.clip(1-forca*o/w,0,1)
def bola(c,r,N=10,esc=(1,1,1),R=None):
    a=np.linspace(0,np.pi,N+1); b=np.linspace(0,2*np.pi,2*N+1)[:-1]; m=2*N; q=[(0,0,1)]+[(np.sin(x)*np.cos(y),np.sin(x)*np.sin(y),np.cos(x)) for x in a[1:-1] for y in b]+[(0,0,-1)]; q=np.array(q); t=[[0,1+i,1+(i+1)%m] for i in range(m)]
    for j in range(N-2):
        for i in range(m): p=1+j*m+i; s=1+j*m+(i+1)%m; t+=[[p,p+m,s],[s,p+m,s+m]]
    u=len(q)-1; t+=[[u,u-m+(i+1)%m,u-m+i] for i in range(m)]; e=V(*esc)*r; n=norm(q/e); v=q*e
    if R is not None: v=v@R.T; n=n@R.T
    return (v+V(*c)).astype(F32),n.astype(F32),np.array(t)
def calota(c,r,R,graus=74,N=7,M=22): # pálpebra: calota da esfera do olho virada para o eixo dele
    a=np.radians(np.linspace(0,graus,N+1)); b=np.linspace(0,2*np.pi,M+1)[:-1]; q=[(0,0,1)]+[(np.sin(x)*np.cos(y),np.sin(x)*np.sin(y),np.cos(x)) for x in a[1:] for y in b]; q=np.array(q); t=[[0,1+i,1+(i+1)%M] for i in range(M)]
    for j in range(N-1):
        for i in range(M): p=1+j*M+i; s=1+j*M+(i+1)%M; t+=[[p,p+M,s],[s,p+M,s+M]]
    n=q@R.T; return (n*r+V(*c)).astype(F32),n.astype(F32),np.array(t)
def espalha(v,t,esp,sem=3,n0=60000): # pontos bem distribuídos na superfície; esp(p)->distância desejada (0 = nada)
    r=np.random.default_rng(sem); a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]]; ar=np.linalg.norm(np.cross(b-a,c-a),axis=1)/2; k=r.choice(len(t),n0,p=ar/ar.sum()); u=r.random((n0,2)); u=np.where(u.sum(1,keepdims=True)>1,1-u,u); p=a[k]+(b[k]-a[k])*u[:,:1]+(c[k]-a[k])*u[:,1:]; bc=np.stack([1-u[:,0]-u[:,1],u[:,0],u[:,1]],1)
    e=esp(p); ok=(e>0)&(p[:,0]>.012); p,k,bc,e=p[ok],k[ok],bc[ok],e[ok]; T=cKDTree(p); vivo=np.ones(len(p),bool); fica=[]
    for i in range(len(p)):
        if not vivo[i]: continue
        fica.append(i); vivo[T.query_ball_point(p[i],e[i])]=False
    f=np.array(fica); return p[f].astype(F32),t[k[f]],bc[f].astype(F32)
def q8(a,lo,hi): return np.clip(np.round((a-lo)/(hi-lo)*255),0,255).astype('u1')
def i8(a): return np.clip(np.round(a*127),-127,127).astype('i1')
def grava(saida,B,meta):
    off=0; H=dict(meta); H['campos']={}; bruto=b''
    for k,a in B.items():
        a=np.ascontiguousarray(a); b=a.tobytes(); b+=b'\0'*((4-len(b)%4)%4); H['campos'][k]=dict(o=off,t=a.dtype.str,q=int(a.size)); off+=len(b); bruto+=b
    open(saida+'.bin','wb').write(bruto); json.dump(H,open(saida+'.json','w'),separators=(',',':')); return off
ESC=6500. # posição em inteiros de 16 bits
def monta(E,saida,passo=.022,det=1.0):
    t0=time.time(); O=E.O; ORD=E.ORD; IX={k:i for i,k in enumerate(ORD)}
    hv,ht,hn=meia(E.cabeca,E.CX_CAB,passo*.8,int(E.TRI[0]*det)); cv,ct,cn=meia(E.corpo,E.CX_CORPO,passo,int(E.TRI[1]*det)); dc=E.cabeca(cv-O); ct=ct[(dc[ct]>-.10).any(1)]; usa=np.unique(ct); mp_=-np.ones(len(cv),int); mp_[usa]=np.arange(len(usa)); cv,cn,ct=cv[usa],cn[usa],mp_[ct]; P=[]; vazio=lambda n:np.full((n,4),.12,F32)
    def soma(v,n,t,parte,mat,W,aux=None): P.append(dict(v=v.astype(F32),n=n.astype(F32),t=np.asarray(t),parte=np.full(len(v),parte),mat=np.full(len(v),mat),aux=aux if aux is not None else vazio(len(v)),W=W.astype(F32)))
    a=vazio(len(hv)); d=E.cab_aux(hv); a[:,0]=d['dentro']; a[:,1]=d['boca']; soma(hv+O,hn,ht,1,0,E.pesos_cab(hv),a)
    a=vazio(len(cv)); a[:,2]=E.garras(cv); soma(cv,cn,ct,0,0,E.pesos_corpo(cv),a)
    um=lambda n,k:np.eye(len(ORD),dtype=F32)[np.full(n,IX[k])]
    for nome,v,n,t,mat,osso in E.extras(): soma(v+O,n,t,1,mat,um(len(v),osso))
    J={}; o=0; tt=[]
    for p in P: tt.append(p['t']+o); o+=len(p['v'])
    for k in('v','n','parte','mat','aux','W'): J[k]=np.concatenate([p[k] for p in P]).astype(F32)
    f=np.concatenate(tt).astype(np.uint32); D=lambda p:np.minimum(E.corpo(p),E.cabeca(p-O)); pele=J['mat']==0; hp=pele&(J['parte']==1); po=1-suave(1.05,1.55,E.do_olho((J['v']-O)/E.META['s'])); po=np.where(hp,po,0)[:,None]; co=V(*E.OLHO['c']); ne=norm((J['v']-O)*V(1,1,1)-co*np.where(J['v'][:,:1]<0,V(-1,1,1),V(1,1,1))); J['n']=norm(J['n']*(1-po)+ne*po)
    cb,rabo=E.pente(J['v'],J['n'],J['parte']); ao=np.where(J['mat']==5,1,sombra(D,J['v'],J['n'])); ao=ao*(1-po[:,0])+po[:,0]; cur=np.where(pele,E.curto(J['v'],J['n'],J['parte'],J['aux']),0); dc=E.cabeca(J['v']-O); cur=np.where(J['parte']==0,cur*suave(.0,.08,dc),cur); ao=np.where((J['parte']==1)&(J['aux'][:,0]<.03),.45+.55*ao,ao)
    # mechas: espalhadas só na pele, com o tamanho pedido por região
    fp=f[pele[f[:,0]]]; base_parte=J['parte']
    def esp(p): h=perto(p); e=E.mecha(p,h)['esp']; return np.where((h==0)&(E.cabeca(p-O)<.05),0,e)
    KT=cKDTree(J['v'][pele]); idp=np.where(pele)[0]
    def perto(p): return base_parte[idp[KT.query(p)[1]]]
    mp,mt,mb=espalha(J['v'],fp,esp); ph=base_parte[mt[:,0]]; mn=norm(np.where(ph[:,None]==1,grad(E.cabeca,mp-O),grad(E.corpo,mp))); mc,_=E.pente(mp,mn,ph); M=E.mecha(mp,ph,mn); mc=tang(mn,mc+M['vies'])
    X=E.tufos() # mechas postas à mão: [p,n,a,L,W,sobe,volta,tipo]
    # atlas: a cabeça ganha mais resolução
    esc=np.where(J['parte']==1,E.DENS,1.)[:,None]; Pm=(J['v']*esc).astype(F32); Nm=J['n'].copy(); pp=J['mat']==5; e=((J['v'][pp]-O)/E.META['s']-np.array(E.OLHO['c'],F32)/E.META['s'])@E.EIXO; e=e/np.linalg.norm(e,axis=1,keepdims=True); rr=np.arccos(np.clip(e[:,2],-1,1))/np.maximum(np.hypot(e[:,0],e[:,1]),1e-6); Pm[pp]=np.stack([e[:,0]*rr,e[:,1]*rr,0*rr],1)*E.OLHO['r']*E.DENS+V(9,0,0); Nm[pp]=V(0,0,1); at=xatlas.Atlas(); at.add_mesh(Pm,f,Nm); co=xatlas.ChartOptions(); co.max_iterations=3; co.max_cost=4.; po=xatlas.PackOptions(); po.resolution=1024; po.padding=4; po.bilinear=True; at.generate(co,po); m,fi,uv=at[0]
    inv=np.zeros(len(J['v']),int); inv[m]=np.arange(len(m)) # qualquer cópia serve de raiz
    W=J['W'][m]; ao=np.where(J['mat']==1,np.maximum(ao,.80),ao); W=np.where(W<.02,0,W); i4=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,i4,1); w4=w4/w4.sum(1,keepdims=True); w8=np.round(w4*255); w8[:,0]+=255-w8.sum(1)
    # raiz da mecha no atlas: achar o triângulo já no atlas (mesma ordem de faces)
    chave={tuple(x):i for i,x in enumerate(f.tolist())}; ft=np.array([chave[tuple(x)] for x in mt.tolist()]); muv=(uv[fi[ft]]*mb[:,:,None]).sum(1); mv=fi[ft][np.arange(len(ft)),mb.argmax(1)]
    if len(X['p']):
        xi=KT.query(X['c'])[1]; xv=inv[idp[xi]]; cl=inv[idp[KT.query(E.CLARO)[1]]]; mp=np.concatenate([mp,X['p']]); mn=np.concatenate([mn,X['n']]); mc=np.concatenate([mc,tang(X['n'],X['a'])]); muv=np.concatenate([muv,np.where((X['tipo'][:,None]==1)|(X['tipo'][:,None]==3),uv[cl],uv[xv])]); mv=np.concatenate([mv,xv])
        for k in('L','W','sobe','volta','tipo'): M[k]=np.concatenate([M[k],X[k]])
    q=np.where(M['tipo']==1,1,0); mao=np.where((M['tipo']==2)|(M['tipo']==4),.86,np.where(M['tipo']>0,1,sombra(D,mp+mn*.02,mn)))
    B=dict(pos=np.round(J['v'][m]*ESC).astype('<i2'),uv=np.round(uv*65535).astype('<u2'),nor=i8(J['n'][m]),cb=i8(cb[m]),oss=i4.astype('u1'),pes=w8.astype('u1'),
      ext=np.stack([q8(cur[m],0,.2),q8(ao[m],0,1),q8(np.clip(rabo[m],0,1),0,1),(J['parte'][m]*16+J['mat'][m]).astype('u1')],1),aux=np.stack([q8(J['aux'][m][:,i],-.02,.12) for i in range(4)],1),
      mpos=np.round(mp*ESC).astype('<i2'),muv=np.round(muv*65535).astype('<u2'),mver=mv.astype('<u2'),mnor=i8(mn),mdir=i8(mc),mext=np.stack([q8(M['L'],0,1),q8(M['W'],0,.5),q8(M['sobe'],0,2),q8(M['volta'],0,2),q8(mao,0,1),M['tipo'].astype('u1')],1),f=fi.reshape(-1).astype('<u2'))
    meta=dict(nome=E.NOME,**E.META,n=len(m),nm=len(mp),esc=ESC,ossos=[dict(nome=k,pai=IX[p] if p else -1,p=[round(float(c),4) for c in x]) for k,(p,x) in zip(ORD,E.ossos())],olhos=[float(c) for c in O],olho=E.OLHO); by=grava(saida,B,meta)
    print(E.NOME,'meia malha: vértices',len(m),'triângulos',len(fi),'mechas',len(mp),'atlas',at.width,at.height,'uso %.2f'%at.utilization,'px/un %.0f'%(1024/max(at.width,at.height)*np.sqrt(at.width*at.height*at.utilization/ (np.linalg.norm(np.cross(J['v'][f[:,1]]-J['v'][f[:,0]],J['v'][f[:,2]]-J['v'][f[:,0]]),axis=1).sum()/2))),'bytes',by,'%.1fs'%(time.time()-t0))

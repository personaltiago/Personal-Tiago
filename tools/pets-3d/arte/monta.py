# Monta um bicho: meia malha (o outro lado é espelhado no aparelho), mechas, direção e comprimento do pelo, sombra de contato, ossos e atlas.
import os, sys, json, time, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from forma import *; import pyfqmr, xatlas
from scipy.spatial import cKDTree
from gomos import semeia, folhas, cartela, soltos, junta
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
def q8(a,lo,hi): return np.clip(np.round((a-lo)/(hi-lo)*255),0,255).astype('u1')
def i8(a): return np.clip(np.round(a*127),-127,127).astype('i1')
def grava(saida,B,meta):
    off=0; H=dict(meta); H['campos']={}; bruto=b''
    for k,a in B.items():
        a=np.ascontiguousarray(a); b=a.tobytes(); b+=b'\0'*((4-len(b)%4)%4); H['campos'][k]=dict(o=off,t=a.dtype.str,q=int(a.size)); off+=len(b); bruto+=b
    open(saida+'.bin','wb').write(bruto); json.dump(H,open(saida+'.json','w'),separators=(',',':')); return off
ESC=4900. # posição em inteiros de 16 bits
def monta(E,saida,passo=.022,det=1.0):
    t0=time.time(); O=E.O; ORD=E.ORD; IX={k:i for i,k in enumerate(ORD)}
    E.LARGO=True; hv,ht,hn=meia(E.cabeca,E.CX_CAB,passo*.64,int(E.TRI[0]*det)); hW=E.pesos_cab(hv); ha=E.cab_aux(hv); hv=E.fecha_labio(hv); E.LARGO=False; cv,ct,cn=meia(E.corpo,E.CX_CORPO,passo,int(E.TRI[1]*det)); dc=E.cab_cheia(cv-O); ct=ct[(dc[ct]>-.06).any(1)]; usa=np.unique(ct); mp_=-np.ones(len(cv),int); mp_[usa]=np.arange(len(usa)); cv,cn,ct=cv[usa],cn[usa],mp_[ct]; P=[]; vazio=lambda n:np.full((n,4),.12,F32)
    def soma(v,n,t,parte,mat,W,aux=None): P.append(dict(v=v.astype(F32),n=n.astype(F32),t=np.asarray(t),parte=np.full(len(v),parte),mat=np.full(len(v),mat),aux=aux if aux is not None else vazio(len(v)),W=W.astype(F32)))
    a=vazio(len(hv)); d=ha; a[:,0]=d['dentro']; a[:,1]=d['boca']; soma(hv+O,hn,ht,1,0,hW,a)
    a=vazio(len(cv)); a[:,2]=E.garras(cv); soma(cv,cn,ct,0,0,E.pesos_corpo(cv),a)
    um=lambda n,k:np.eye(len(ORD),dtype=F32)[np.full(n,IX[k])]
    for nome,v,n,t,mat,osso in E.extras(): soma(v+O,n,t,1,mat,um(len(v),osso))
    J={}; o=0; tt=[]
    for p in P: tt.append(p['t']+o); o+=len(p['v'])
    for k in('v','n','parte','mat','aux','W'): J[k]=np.concatenate([p[k] for p in P]).astype(F32)
    f=np.concatenate(tt).astype(np.uint32); D=lambda p:np.minimum(E.corpo(p),E.cabeca(p-O)); pele=J['mat']==0; hp=pele&(J['parte']==1);
    cb,rabo=E.pente(J['v'],J['n'],J['parte'])
    # gomos de pelo dos dois lados (sem espelho: peito e juba não podem sair simétricos)
    fp=f[pele[f[:,0]]]; S=semeia(J['v'],fp,J['parte'],E); G=junta(folhas(S,E),soltos(E.tufos(),E)); guv,dpx=cartela(G,2048,1024); um_=lambda n,k:np.eye(len(ORD),dtype=F32)[np.full(n,IX[k])]
    # a ponta do gomo vai com a raiz (folha firme); no pescoço ela segue a pele debaixo dela, e a nuca não arrepia quando a cabeça abaixa
    r_=E.pesos_corpo(G['cen']); junto=((.65-.50*np.clip((r_[:,IX['pescoco']]+r_[:,IX['cabeca']]+r_[:,IX['mandibula']])*1.6,0,1))*G['t'].clip(0,.5)*2)[:,None].astype(F32)
    gW=np.where((G['parte']==1)[:,None],np.where((G['tipo']==7)[:,None],np.where((G['v'][:,:1]>0),um_(len(G['v']),'orelhaE'),um_(len(G['v']),'orelhaD')),um_(len(G['v']),'cabeca')),E.pesos_corpo(G['cen']*junto+G['v']*(1-junto))); gW=np.where(gW<.02,0,gW); gi=np.argsort(-gW,1)[:,:4]; gw=np.take_along_axis(gW,gi,1); gw=gw/gw.sum(1,keepdims=True); gw8=np.round(gw*255); gw8[:,0]+=255-gw8.sum(1)
    # atlas: a cabeça ganha mais resolução
    esc=np.where(J['parte']==1,E.DENS,1.)[:,None]; Pm=(J['v']*esc).astype(F32); Nm=J['n'].copy(); pp=J['mat']==5; e=((J['v'][pp]-O)/E.META['s']-np.array(E.OLHO['c'],F32)/E.META['s'])@E.EIXO; e=e/np.linalg.norm(e,axis=1,keepdims=True); rr=np.arccos(np.clip(e[:,2],-1,1))/np.maximum(np.hypot(e[:,0],e[:,1]),1e-6); Pm[pp]=np.stack([e[:,0]*rr,e[:,1]*rr,0*rr],1)*E.OLHO['r']*E.DENS+V(9,0,0); Nm[pp]=V(0,0,1); at=xatlas.Atlas(); at.add_mesh(Pm,f,Nm); co=xatlas.ChartOptions(); co.max_iterations=3; co.max_cost=4.; po=xatlas.PackOptions(); po.resolution=1024; po.padding=4; po.bilinear=True; at.generate(co,po); m,fi,uv=at[0]
    inv=np.zeros(len(J['v']),int); inv[m]=np.arange(len(m)) # qualquer cópia serve de raiz
    W=J['W'][m]; W=np.where(W<.02,0,W); i4=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,i4,1); w4=w4/w4.sum(1,keepdims=True); w8=np.round(w4*255); w8[:,0]+=255-w8.sum(1)
    B=dict(pos=np.round(J['v'][m]*ESC).astype('<i2'),uv=np.round(uv*65535).astype('<u2'),nor=i8(J['n'][m]),cb=i8(cb[m]),oss=i4.astype('u1'),pes=w8.astype('u1'),
      ext=np.stack([q8(0*rabo[m],0,1),q8(0*rabo[m],0,1),q8(np.clip(rabo[m],0,1),0,1),(J['parte'][m]*16+J['mat'][m]).astype('u1')],1),aux=np.stack([q8(J['aux'][m][:,i],-.02,.12) for i in range(4)],1),
gpos=np.round(G['v']*ESC).astype('<i2'),gnor=i8(G['n']),gdir=i8(G['d']),gcen=np.round(G['cen']*ESC).astype('<i2'),guv=np.round(guv*65535).astype('<u2'),goss=gi.astype('u1'),gpes=gw8.astype('u1'),gext=np.stack([q8(G['t'],0,1),q8(G['s'],-1,1),q8(G['sorte'],0,1),(G['parte']*16+G['tipo']).astype('u1')],1),gf=G['f'].reshape(-1).astype('<u2'),
      f=fi.reshape(-1).astype('<u2'))
    meta=dict(nome=E.NOME,**E.META,n=len(m),ng=len(G['v']),bigodes=[[[round(float(c),4) for c in q] for q in P_] for P_ in E.bigodes()],esc=ESC,ossos=[dict(nome=k,pai=IX[p] if p else -1,p=[round(float(c),4) for c in x]) for k,(p,x) in zip(ORD,E.ossos())],olhos=[float(c) for c in O],olho=E.OLHO); by=grava(saida,B,meta)
    print(E.NOME,'meia malha: vértices',len(m),'triângulos',len(fi),'gomos',G['N'],'tri',len(G['f']),'px/un gomo %.0f'%dpx,'atlas',at.width,at.height,'uso %.2f'%at.utilization,'px/un %.0f'%(1024/max(at.width,at.height)*np.sqrt(at.width*at.height*at.utilization/ (np.linalg.norm(np.cross(J['v'][f[:,1]]-J['v'][f[:,0]],J['v'][f[:,2]]-J['v'][f[:,0]]),axis=1).sum()/2))),'bytes',by,'%.1fs'%(time.time()-t0))

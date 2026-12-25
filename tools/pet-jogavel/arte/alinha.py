# Para cada pelagem, acha escala+deslocamento que melhor encaixa o contorno dela no da imagem original (mesma espécie/fase).
from PIL import Image
import numpy as np, json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
AQUI=Path(__file__).resolve().parent; P=str(AQUI/'tmp/png')+'/' # node arte/extrai.cjs
N=192
def alfa(f):
    im=Image.open(f).convert('RGBA').getchannel('A').resize((N,N),Image.BOX); return np.asarray(im,dtype=np.float32)/255
def amostra(a,s,tx,ty):
    ys,xs=np.mgrid[0:N,0:N].astype(np.float32); u=(xs+.5)/N; v=(ys+.5)/N
    X=((u-.5)*s+.5+tx)*N-.5; Y=((v-.5)*s+.5+ty)*N-.5
    x0=np.floor(X).astype(int); y0=np.floor(Y).astype(int); fx=X-x0; fy=Y-y0
    def g(yy,xx):
        ok=(xx>=0)&(xx<N)&(yy>=0)&(yy<N); return np.where(ok,a[np.clip(yy,0,N-1),np.clip(xx,0,N-1)],0)
    return (g(y0,x0)*(1-fx)+g(y0,x0+1)*fx)*(1-fy)+(g(y0+1,x0)*(1-fx)+g(y0+1,x0+1)*fx)*fy
def erro(o,c,p):
    d=np.abs(o-amostra(c,*p)); return float(d.sum()/o.sum())
def ajusta(args):
    sp,ph,fr=args; o=alfa(f'{P}image__{sp}__{ph}.webp'); c=alfa(f'{P}coat__{sp}__{fr}__{ph}.webp')
    p=[1.,0.,0.]; e=erro(o,c,p); e0=e; passo=[.04,.03,.03]
    while passo[1]>.0006:
        melhorou=False
        for i in range(3):
            for sg in(1,-1):
                q=list(p); q[i]+=sg*passo[i]; f=erro(o,c,q)
                if f<e-1e-6: p,e,melhorou=q,f,True
        if not melhorou: passo=[k/2 for k in passo]
    return sp,ph,fr,[round(k,4) for k in p],round(e0,3),round(e,3)
if __name__=='__main__':
    T=[(sp,ph,fr) for sp,frs in(('kitten',range(5)),('wolf',(0,1,2,4)),('capybara',range(1,5))) for ph in('baby','teen','adult') for fr in frs]
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(ajusta,T))
    for r in R: print(*r)
    json.dump({f'{a}/{b}/{c}':p for a,b,c,p,_,_ in R},open(AQUI/'alinha.json','w'))

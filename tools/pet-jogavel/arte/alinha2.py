import sys; sys.path.insert(0,'rig')
from alinha import *
def par(args):
    sp,ph,a,b=args; o=alfa(f'{P}coat__{sp}__{a}__{ph}.webp'); c=alfa(f'{P}coat__{sp}__{b}__{ph}.webp')
    p=[1.,0.,0.]; e=erro(o,c,p); e0=e; passo=[.04,.03,.03]
    while passo[1]>.0006:
        m=False
        for i in range(3):
            for sg in(1,-1):
                q=list(p); q[i]+=sg*passo[i]; f=erro(o,c,q)
                if f<e-1e-6: p,e,m=q,f,True
        if not m: passo=[k/2 for k in passo]
    return sp,ph,a,b,[round(k,4) for k in p],round(e0,3),round(e,3)
if __name__=='__main__':
    T=[]
    for sp,frs in(('kitten',(0,1,2,3,4)),('wolf',(0,1,2,4)),('capybara',(1,2,3,4))):
        for ph in('baby','teen','adult'):
            T+=[(sp,ph,frs[0],f) for f in frs[1:]]
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(par,T): print(*r)

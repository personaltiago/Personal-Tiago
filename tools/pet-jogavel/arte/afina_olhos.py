# Ajuste fino da elipse de cada olho nas pelagens: o contorno escuro do olho precisa ficar logo dentro da elipse e o pelo logo fora.
import json, numpy as np, math
from PIL import Image
from pathlib import Path
AQUI=Path(__file__).resolve().parent; P=str(AQUI/'tmp/png')+'/' # node arte/extrai.cjs
COR={'kitten':['black','white','ginger','tabby','calico'],'wolf':['black','white','sand',None,'brown'],'capybara':[None,'chocolate','sand','ash','ivory']}
R=json.load(open(AQUI/'../dados/rigs.json')); out={}
def arq(k):
    s,f,c=k.split('/'); return f'{P}image__{s}__{f}.webp' if c=='original' else f'{P}coat__{s}__{COR[s].index(c)}__{f}.webp'
A=np.linspace(0,2*np.pi,72,endpoint=False)
def pontua(L,o,S):
    cx,cy,rx,ry,g=o; tot=0
    def anel(r):
        ex,ey=np.cos(A)*rx*r*S,np.sin(A)*ry*r*S; X=cx*S+ex*math.cos(g)-ey*math.sin(g); Y=cy*S+ex*math.sin(g)+ey*math.cos(g)
        return L[np.clip(np.round(Y).astype(int),0,S-1),np.clip(np.round(X).astype(int),0,S-1)]
    dentro=(anel(.90)+anel(.95)+anel(1.0))/3; fora=(anel(1.10)+anel(1.17)+anel(1.24))/3
    d=np.clip(fora-dentro,-30,90); return d.mean()+.35*np.percentile(d,25)
for k,r in R.items():
    im=Image.open(arq(k)).convert('RGBA'); a=np.asarray(im,dtype=np.float32); S=a.shape[0]; L=(a[...,:3]@np.array([.3,.59,.11],dtype=np.float32))*(a[...,3]/255)+128*(1-a[...,3]/255)
    O=r['cabeca']['olhos']; novo=[]
    for i in range(0,len(O),5):
        o=O[i:i+5]; b0=pontua(L,o,S); melhor=(b0,o)
        for dx in np.arange(-.24,.241,.04):
            for dy in np.arange(-.24,.241,.04):
                for sc in (.84,.89,.94,1.,1.06,1.12):
                    for ra in (.92,1.,1.08):
                        q=[o[0]+dx*o[2],o[1]+dy*o[3],o[2]*sc*ra,o[3]*sc/ra,o[4]]; p=pontua(L,q,S)-14*(dx*dx+dy*dy)-10*(sc-1)**2-10*(ra-1)**2
                        if p>melhor[0]: melhor=(p,q)
        novo+= [round(float(v),4) for v in melhor[1]]
        if k.split('/')[2]!='original' and abs(melhor[0]-b0)>3: print(k,i//5,round(b0,1),'->',round(melhor[0],1),'dx',round((melhor[1][0]-o[0])/o[2],2),'dy',round((melhor[1][1]-o[1])/o[3],2),'rx',round(melhor[1][2]/o[2],2),'ry',round(melhor[1][3]/o[3],2))
    out[k]=novo
# proposta: os valores em uso (olhos.json) foram conferidos a olho; copie de lá para cá só o que ficar melhor
json.dump(out,open(AQUI/'tmp/olhos-proposta.json','w'))

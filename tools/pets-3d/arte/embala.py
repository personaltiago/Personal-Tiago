# Junta o que roupas.py e icones.py desenharam em dados/roupas.json: a máscara do pano das figuras que já estão no aplicativo (tools/pet-jogavel/dados/figuras.json, que não muda) e as figuras novas, com a máscara delas.
#   python arte/embala.py        (pillow, numpy)
# depois dele, rode arte/oculos_capivara.py: os óculos da capivara são desenhados à parte, um por ilustração, e entram no mesmo dados/roupas.json
# máscara: vermelho = pano · verde = desenho ou vivo por cima do pano. t: a cor do pano onde a luz bate nele, naquela figura; é dela que a troca de cor parte.
import json, os, io, base64, sys, numpy as np
from PIL import Image
AQUI=os.path.dirname(os.path.abspath(__file__)); D=os.path.join(AQUI,'tmp/render')+'/'; SAI=os.path.join(AQUI,'../dados/roupas.json'); F=json.load(open(os.path.join(AQUI,'../../pet-jogavel/dados/figuras.json')))
abre=lambda b:Image.open(io.BytesIO(base64.b64decode(b))).convert('RGBA'); b64=lambda b:base64.b64encode(b).decode()
def webp(im,**k): b=io.BytesIO(); im.save(b,'WEBP',method=6,**k); return b.getvalue()
def preta(im): p=Image.new('RGB',im.size,(0,0,0)); p.paste(im.convert('RGB'),(0,0),im.getchannel('A')); return p
def guarda(m): # 9 degraus bastam para a borda macia; sem perda, porque um vermelho borrado mancharia o que não é pano
    a=np.asarray(m).astype(float); a[...,2]=0; a=np.round(a/255*8)/8*255; return b64(webp(Image.fromarray(a.round().astype('uint8')),lossless=True,quality=100))
def tom(im,m):
    a=np.asarray(im).astype(float); k=np.asarray(m).astype(float); s=(k[...,0]>250)&(k[...,1]<20)&(a[...,3]>250); c=a[s][:,:3]; l=c@np.array([.30,.59,.11]); x=c[(l>=np.percentile(l,60))&(l<=np.percentile(l,88))].mean(0); return '#%02x%02x%02x'%tuple(int(round(v)) for v in x)
def recorta(im,q,caixa): # a mesma janela da figura, em unidades da cabeça
    j=json.load(open(D+q+'.json')); L=j['lar']; z=j['centro'][2]; P=im.width; b=caixa; return im.crop([round(v) for v in ((b[0]+L/2)/L*P,(z+L/2-b[3])/L*P,(b[2]+L/2)/L*P,(z+L/2-b[1])/L*P)])
out={'mascaras':{},'pecas':{},'avulsas':{}}; tam=0
for f in sorted(os.listdir(D)):
    if not f.endswith('.png'): continue
    if f.startswith('mk-icone-'):
        n=f[9:-4]; m=Image.open(D+f).convert('RGBA'); im=Image.open(D+f[3:]).convert('RGBA'); bb=im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox(); velha=F['avulsas'].get(n); e=168/max(bb[2]-bb[0],bb[3]-bb[1]); alvo=(round((bb[2]-bb[0])*e),round((bb[3]-bb[1])*e)); fig=im.crop(bb).resize(alvo,Image.LANCZOS)
        if velha: w=abre(velha['i']); assert w.size==alvo,(n,w.size,alvo); dif=np.abs(np.asarray(preta(w)).astype(float)-np.asarray(preta(fig)).astype(float)).mean(); assert dif<4,(n,'a miniatura do aplicativo não é a que este desenho gera',dif); fig=w
        else: d=webp(fig,quality=84,alpha_quality=92); out['avulsas'][n]={'i':b64(d)}; tam+=len(d); fig=abre(b64(d))
        mk=preta(m.crop(bb).resize(alvo,Image.LANCZOS)); s=guarda(mk); out['mascaras'].setdefault(n,{})['f']={'m':s,'t':tom(fig,mk)}; tam+=len(s)*3//4; print(n,alvo,out['mascaras'][n]['f']['t'],len(s))
    elif f.startswith('mk-'):
        n,v=f[3:-4].split('-'); m=Image.open(D+f).convert('RGBA'); q=F['pecas'].get(n,{}).get(v)
        if not q: # peça nova: a figura sai do render, recortada no que aparece
            im=Image.open(D+f'ac-{n}-{v}.png').convert('RGBA'); j=json.load(open(D+f'ac-{n}-{v}.json')); L=j['lar']; z=j['centro'][2]; W=im.width; bb=im.getchannel('A').point(lambda x:255 if x>30 else 0).getbbox(); bb=(max(0,bb[0]-3),max(0,bb[1]-3),min(W,bb[2]+3),min(im.height,bb[3]+3)); c=im.crop(bb); e=min(1,230/max(c.size)); c=c.resize((round(c.width*e),round(c.height*e)),Image.LANCZOS); d=webp(c,quality=80,alpha_quality=88); tam+=len(d)
            q=out['pecas'].setdefault(n,{})[v]={'i':b64(d),'b':[round(bb[0]/W*L-L/2,4),round(z+L/2-bb[3]/W*L,4),round(bb[2]/W*L-L/2,4),round(z+L/2-bb[1]/W*L,4)]}
        fig=abre(q['i']); mk=preta(recorta(m,f'ac-{n}-{v}',q['b']).resize(fig.size,Image.LANCZOS))
        if np.asarray(mk)[...,0].max()<200: continue # sem pano (óculos)
        s=guarda(mk); out['mascaras'].setdefault(n,{})[v]={'m':s,'t':tom(fig,mk)}; tam+=len(s)*3//4; print(n,v,fig.size,out['mascaras'][n][v]['t'],len(s))
json.dump(out,open(SAI,'w'),separators=(',',':')); print('total',tam)

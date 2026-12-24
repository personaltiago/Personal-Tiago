# Recorta cada render no que é visível, reduz e grava em WebP; guarda a caixa em unidades da cabeça.
import json, os, io, base64
from PIL import Image
AQUI=os.path.dirname(os.path.abspath(__file__)); D=os.path.join(AQUI,'tmp','render')+'/'; SAI=os.path.join(AQUI,'..','dados','figuras.json'); NOME={'faixa':'band','bone':'cap','gorro':'beanie','laco':'bow','coroa':'crown','oculos':'shades','bandana':'bandana','gravata':'bowtie','medalha':'medal'}
out={'pecas':{},'comida':{}}; tam=0
def webp(im,q): b=io.BytesIO(); im.save(b,'WEBP',quality=q,alpha_quality=88,method=6); return b.getvalue()
for f in sorted(os.listdir(D)):
    if f.startswith('ac-') and f.endswith('.png'):
        n,v=f[3:-4].split('-'); im=Image.open(D+f).convert('RGBA'); m=json.load(open(D+f[:-4]+'.json')); a=im.getchannel('A').point(lambda x:255 if x>6 else 0); bb=a.getbbox(); pad=3; bb=(max(0,bb[0]-pad),max(0,bb[1]-pad),min(im.width,bb[2]+pad),min(im.height,bb[3]+pad)); L=m['lar']; z=m['centro'][2]; W=im.width
        box=[round(bb[0]/W*L-L/2,4),round(z+L/2-bb[3]/W*L,4),round(bb[2]/W*L-L/2,4),round(z+L/2-bb[1]/W*L,4)]; c=im.crop(bb); mx=230 if n not in('laco',) else 180; e=min(1,mx/max(c.size)); c=c.resize((round(c.width*e),round(c.height*e)),Image.LANCZOS); d=webp(c,80); tam+=len(d); out['pecas'].setdefault(NOME[n],{})[v]={'i':base64.b64encode(d).decode(),'b':box}; print(NOME[n],v,c.size,len(d),box)
    if f.startswith('comida-') and f.endswith('.png'):
        n=f[7:-4]; im=Image.open(D+f).convert('RGBA'); bb=(int(im.width*.03),int(im.height*.10),int(im.width*.97),int(im.height*.985)); c=im.crop(bb); c=c.resize((224,round(224*c.height/c.width)),Image.LANCZOS); d=webp(c,80); tam+=len(d); out['comida'][n]={'i':base64.b64encode(d).decode(),'p':round(c.height/c.width,4)}; print(n,c.size,len(d))
if os.path.exists(SAI): out['avulsas']=json.load(open(SAI)).get('avulsas',{}) # ícones da camiseta e do moletom: icones_roupa.py
json.dump(out,open(SAI,'w')); print('total',tam)

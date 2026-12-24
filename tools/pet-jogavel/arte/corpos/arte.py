# cabeça da ilustração endireitada (olhos na horizontal), centrada no meio dos olhos, na escala do modelo (1 = 100 px)
import io, json, math, os, subprocess, numpy as np
from PIL import Image
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../')
def ilustra(esp,fase): return io.BytesIO(subprocess.run(['node','-e',"const A=require(process.argv[1]);process.stdout.write(Buffer.from(A.retrato(process.argv[2]).split(',')[1],'base64'))",P+'prova/artes.cjs','%s/%s/original'%(esp,fase)],capture_output=True,check=True).stdout)
R=json.load(open(P+'dados/rigs.json'))
def olhos(k):
    r=R[k+'/original']; ol=r['cabeca']['olhos']; e=[[v*512 if j<4 else v for j,v in enumerate(ol[i:i+5])] for i in range(0,len(ol),5)]; e.sort(key=lambda v:v[0]); return e
def reta(k,lado=420,alto=2.75,centro=(0,.12),arq=None): # devolve RGB lado x lado
    e=olhos(k); esp,fase=k.split('/'); im=Image.open(arq or ilustra(esp,fase)).convert('RGBA'); w=im.size[0]; f=w/512
    if len(e)>1: a=math.atan2(e[1][1]-e[0][1],e[1][0]-e[0][0]); m=((e[0][0]+e[1][0])/2,(e[0][1]+e[1][1])/2)
    else: a=0; m=e[0][:2]
    px=alto*100/lado; ca,sa=math.cos(a)*px*f,math.sin(a)*px*f; cx,cy=lado/2,lado/2; ox,oy=centro[0]*100,-centro[1]*100 # ponto do modelo no centro
    X0=m[0]*f+(ox*math.cos(a)-oy*math.sin(a))*f; Y0=m[1]*f+(ox*math.sin(a)+oy*math.cos(a))*f
    q=im.transform((lado,lado),Image.AFFINE,(ca,-sa,X0-ca*cx+sa*cy,sa,ca,Y0-sa*cx-ca*cy),Image.BICUBIC); bg=Image.new('RGBA',q.size,(214,219,214,255)); bg.alpha_composite(q); return bg.convert('RGB')
def compara(foto,k,saida,lado=420,alto=2.75,centro=(0,.12)): # foto: folha do visor cuja 1ª vista é de frente
    a=reta(k,lado,alto,centro); m=Image.open(foto).convert('RGB').crop((0,0,lado,lado)); W=Image.new('RGB',(lado*3,lado)); W.paste(a,(0,0)); W.paste(m,(lado,0)); W.paste(Image.blend(a,m,.5),(lado*2,0)); W.save(saida)
if __name__=='__main__':
    import sys; compara(sys.argv[1],sys.argv[2],sys.argv[3])

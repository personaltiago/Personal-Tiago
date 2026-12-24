# Recorte ampliado de cada olho com grade fina (coordenadas da caixa) e a elipse atual desenhada.
import json,subprocess,sys,math
from PIL import Image, ImageDraw
R=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require('./jogo/esqueleto.js')))"]))
cel=430; ks=sys.argv[2:] or list(R); S=Image.new('RGB',(cel*4,cel*((len(ks)+1)//2)),(90,90,90)); d=ImageDraw.Draw(S)
for i,k in enumerate(ks):
    r=R[k]; sp,ph=k.split('/'); im=Image.open(f'png/image__{sp}__{ph}.webp').convert('RGBA'); x0,y0,x1,y1=r['caixa']; w,h=x1-x0,y1-y0; o=r['cabeca']['olhos']
    ang=math.atan2((o[5]-o[1])*h,(o[4]-o[0])*w) if len(o)>4 else 0
    for j in range(len(o)//4):
        cx,cy,rx,ry=o[j*4:j*4+4]; X,Y=x0+cx*w,y0+cy*h; m=max(rx*w,ry*h)*1.55; c=Image.new('RGBA',im.size,(120,150,120,255)); c.alpha_composite(im); c=c.crop((int(X-m),int(Y-m),int(X+m),int(Y+m))).convert('RGB'); e=cel/c.width; c=c.resize((cel,cel),Image.LANCZOS)
        ox,oy=(i%2*2+j)*cel,(i//2)*cel; S.paste(c,(ox,oy)); L,T=int(X-m),int(Y-m)
        P=lambda px,py:(ox+(px-L)*e,oy+(py-T)*e)
        q=.01; a=math.floor((L-x0)/w/q)*q
        while x0+a*w<L+2*m:
            g=P(x0+a*w,0)[0]
            if ox<=g<ox+cel: d.line([(g,oy),(g,oy+cel)],fill=(255,255,0) if round(a*100)%5==0 else (120,120,60)); 
            if round(a*100)%5==0 and ox<=g<ox+cel: d.text((g+2,oy+2),f'{a:.2f}',fill=(255,255,0))
            a+=q
        a=math.floor((T-y0)/h/q)*q
        while y0+a*h<T+2*m:
            g=P(0,y0+a*h)[1]
            if oy<=g<oy+cel: d.line([(ox,g),(ox+cel,g)],fill=(0,255,255) if round(a*100)%5==0 else (60,120,120)); 
            if round(a*100)%5==0 and oy<=g<oy+cel: d.text((ox+2,g+2),f'{a:.2f}',fill=(0,255,255))
            a+=q
        pts=[]
        for t in range(73):
            u=t/72*2*math.pi; ex,ey=math.cos(u)*rx*w,math.sin(u)*ry*h; pts.append(P(X+ex*math.cos(ang)-ey*math.sin(ang),Y+ex*math.sin(ang)+ey*math.cos(ang)))
        d.line(pts,fill=(255,0,255),width=2); d.text((ox+4,oy+cel-14),f'{k} olho{j+1}',fill=(255,255,255))
S.save(sys.argv[1])

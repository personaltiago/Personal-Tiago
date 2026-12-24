# Amplia só a metade de baixo (pernas) com grade fina, em coordenadas 0..1 da caixa do bicho.
from PIL import Image, ImageDraw
import sys
sys.path.insert(0,'/tmp/claude-0/s/593035210903/scratchpad/rig')
from grade import bbox
def corte(f,out,y0=.52,y1=1.0,W=1500,passo=.02,bg=(120,140,125)):
    im=Image.open(f).convert('RGBA'); b=bbox(im); c=im.crop(b); w,h=c.size
    c=c.crop((0,round(h*y0),w,round(h*y1))); s=W/w; c=c.resize((W,round(c.height*s)),Image.LANCZOS)
    m=40; S=Image.new('RGB',(c.width+2*m,c.height+2*m),bg); S.paste(c,(m,m),c); d=ImageDraw.Draw(S,'RGBA')
    k=0
    while k<=1.0001:
        x=m+k*c.width; forte=round(k/passo)%5==0
        d.line([(x,m),(x,m+c.height)],fill=(255,255,0,170 if forte else 50))
        if forte: d.text((x-8,m-14),f'{k:.1f}',fill=(255,255,120)); d.text((x-8,m+c.height+3),f'{k:.1f}',fill=(255,255,120))
        k+=passo
    k=y0
    while k<=y1+1e-6:
        y=m+(k-y0)/(y1-y0)*c.height; forte=abs(k*10-round(k*10))<1e-6
        d.line([(m,y),(m+c.width,y)],fill=(0,255,255,170 if forte else 50))
        if forte: d.text((10,y-6),f'{k:.1f}',fill=(120,255,255)); d.text((m+c.width+8,y-6),f'{k:.1f}',fill=(120,255,255))
        k=round(k+passo,4)
    S.save(out)
P='/tmp/claude-0/s/593035210903/scratchpad/png/'
for n in sys.argv[1:]: corte(P+n+'.webp','/tmp/claude-0/s/593035210903/scratchpad/rig/p-'+n+'.png')

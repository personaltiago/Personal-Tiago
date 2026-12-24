# Conferência do ponto do pescoço: desenha a grade em espaço do pet (x para a frente, y para cima) e o contorno provável do colarinho.
import json, sys, math
from PIL import Image, ImageDraw
R=json.load(open('jogo/rigs.json')); CH=['kitten/baby','kitten/teen','kitten/adult','wolf/baby','wolf/teen','wolf/adult','capybara/teen','capybara/adult']
N=json.load(open('rig/pescoco.json')) if len(sys.argv)>1 else {}
S=Image.new('RGB',(4*470,2*470),(90,110,90))
for i,k in enumerate(CH):
    r=R[k+'/original']; sp,f=k.split('/'); im=Image.open(f'png/image__{sp}__{f}.webp').convert('RGBA'); W=im.width
    if r['lado']<0: im=im.transpose(Image.FLIP_LEFT_RIGHT)
    fu=Image.new('RGBA',im.size,(120,150,120,255)); fu.alpha_composite(im); ex=lambda x:(r['meio']+x*r['lado'])*W if r['lado']>0 else W-(r['meio']+x*r['lado'])*W; ey=lambda y:(r['chao']-y)*W
    c=r['cabeca']; qx=(c['pescoco'][0]-r['meio'])*r['lado']; qy=r['chao']-c['pescoco'][1]; h=.24; x0,x1,y0,y1=qx-h+.03,qx+h+.03,qy+h*.72,qy-h*1.28
    z=470/((x1-x0)*W); cr=fu.crop((int(ex(x0)),int(ey(y0)),int(ex(x1)),int(ey(y1)))).resize((470,470),Image.LANCZOS); d=ImageDraw.Draw(cr); X=lambda x:(ex(x)-ex(x0))*z; Y=lambda y:(ey(y)-ey(y0))*z
    for g in range(-40,60):
        v=g*.05
        if x0<v<x1: d.line([X(v),0,X(v),470],fill=(255,255,255,70) if g%2 else (255,255,0,120)); d.text((X(v)+2,2),f'{v:.2f}',fill=(255,255,255,255))
        if y1<v<y0: d.line([0,Y(v),470,Y(v)],fill=(255,255,255,70) if g%2 else (255,255,0,120)); d.text((2,Y(v)+1),f'{v:.2f}',fill=(255,255,255,255))
    d.ellipse([X(qx)-4,Y(qy)-4,X(qx)+4,Y(qy)+4],fill=(255,0,0,255)); d.text((180,452),k,fill=(255,255,0,255))
    if k in N:
        nx,ny,ns,ng=N[k]; pts=[]
        for t in range(41): a=-1.4+2.8*t/40; px=.98*math.sin(a)*ns; py=(.10*(a/1.3)**2*1.6)*ns; pts.append((X(nx+px*math.cos(ng)-py*math.sin(ng)),Y(ny+px*math.sin(ng)+py*math.cos(ng))))
        d.line(pts,fill=(255,0,255,255),width=4); tx,ty=0,-1.02*ns; d.line([pts[0],(X(nx-ty*math.sin(ng)*1),Y(ny+ty*math.cos(ng))),pts[-1]],fill=(255,0,255,255),width=2)
    S.paste(cr.convert('RGB'),((i%4)*470,(i//4)*470))
S.save('fitas/pescoco.png')

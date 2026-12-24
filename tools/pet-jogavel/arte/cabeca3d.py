# Orientação 3D da cabeça de cada boneco: ajusta um elipsoide (guinada, inclinação, giro) aos olhos, nariz, boca e base das orelhas e desenha por cima para conferir.
import json, math, numpy as np
from scipy.optimize import least_squares
from PIL import Image, ImageDraw
from pathlib import Path
AQUI=Path(__file__).resolve().parent; ARTE=str(AQUI/'tmp/png')+'/'; R=json.load(open(AQUI/'../dados/rigs.json')) # ilustrações: node arte/extrai.cjs
CH=['kitten/baby','kitten/teen','kitten/adult','wolf/baby','wolf/teen','wolf/adult','capybara/baby','capybara/teen','capybara/adult']
def rot(yaw,pitch,roll):
    cy,sy=math.cos(yaw),math.sin(yaw); cp,sp=math.cos(pitch),math.sin(pitch); cr,sr=math.cos(roll),math.sin(roll)
    # X direita da imagem, Y para quem olha, Z para cima
    Ry=np.array([[cy,sy,0],[-sy,cy,0],[0,0,1]])        # frente (0,1,0) -> (sy,cy,0)
    Rp=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])        # frente sobe com pitch>0
    Rr=np.array([[cr,0,-sr],[0,1,0],[sr,0,cr]])        # giro no plano da imagem (anti-horário positivo)
    return Rr@Rp@Ry
FORMA={'kitten':dict(rx=1,ry=.86,rz=.80,olho=(.50,.80,.02),nariz=(0,1.02,-.22),boca=(0,.98,-.42),orelha=(.62,-.05,.66)),
       'wolf':dict(rx=1,ry=.95,rz=.86,olho=(.40,.86,.08),nariz=(0,1.45,-.28),boca=(0,1.30,-.50),orelha=(.58,-.05,.72)),
       'capybara':dict(rx=.86,ry=1.0,rz=.80,olho=(.60,.55,.34),nariz=(0,1.35,.02),boca=(0,1.25,-.45),orelha=(.56,-.35,.72))}
def pontos(sp,f): return np.array([[-f['olho'][0],f['olho'][1],f['olho'][2]],[f['olho'][0],f['olho'][1],f['olho'][2]],f['nariz'],f['boca'],[-f['orelha'][0],f['orelha'][1],f['orelha'][2]],[f['orelha'][0],f['orelha'][1],f['orelha'][2]]])
def ajusta(k):
    sp=k.split('/')[0]; f=FORMA[sp]; c=R[k+'/original']['cabeca']; lado=R[k+'/original']['lado']; O=c['olhos']
    X=lambda p:(p[0]*lado,-p[1]) # espelha para o bicho olhar para a direita, y para cima
    olhos=[X(O[i:i+2]) for i in range(0,len(O),5)]; olhos.sort(); ore=c['orelhas']; bases=sorted([X(ore[i+2:i+4]) for i in range(0,len(ore),4)])
    alvo=[None]*6
    if len(olhos)==2: alvo[0],alvo[1]=olhos
    else: alvo[0]=olhos[0] # perfil: só o olho de cá (à esquerda na tela, bicho virado para a direita)
    alvo[2]=X(c['nariz']); alvo[3]=X(c['boca']); 
    if len(bases)==2: alvo[4],alvo[5]=bases
    else: alvo[4]=bases[0]
    P=pontos(sp,f); W=[2,2,1.6,1,1.2,1.2]; cx0,cy0=X(c['c']); r0=c['r'][0]
    def erro(v):
        yaw,pitch,roll,cx,cy,s=v; Q=(rot(yaw,pitch,roll)@P.T).T*s; e=[]
        for i,a in enumerate(alvo):
            if a is not None: e+= [W[i]*(Q[i,0]+cx-a[0])/r0, W[i]*(Q[i,2]+cy-a[1])/r0]
        return e+[.05*(yaw-.3),.12*pitch,.6*(s/r0-1)]
    m=None
    for y0 in (.2,.6,1.0):
        for ro in (-.35,0,.35):
            q=least_squares(erro,[y0,0,ro,cx0,cy0,r0])
            if m is None or q.cost<m.cost: m=q
    return dict(yaw=m.x[0],pitch=m.x[1],roll=m.x[2],cx=m.x[3]*lado,cy=-m.x[4],s=m.x[5],custo=m.cost)
def desenha(k,h,larg=420):
    sp,fa=k.split('/'); f=FORMA[sp]; im=Image.open(f'{ARTE}image__{sp}__{fa}.webp').convert('RGBA'); 
    if R[k+'/original']['lado']<0: im=im.transpose(Image.FLIP_LEFT_RIGHT)
    S=im.width; cx=h['cx']*S if R[k+'/original']['lado']>0 else S-h['cx']*S; cy=h['cy']*S; s=h['s']*S
    fundo=Image.new('RGBA',im.size,(120,150,120,255)); fundo.alpha_composite(im); d=ImageDraw.Draw(fundo); M=rot(h['yaw'],h['pitch'],h['roll'])
    def P(v): q=M@np.array(v); return (cx+q[0]*s,cy-q[2]*s,q[1])
    def curva(L,cor,w=2):
        a=[P(v) for v in L]
        for p,q in zip(a,a[1:]):
            if p[2]>=-.02 or q[2]>=-.02: d.line([p[:2],q[:2]],fill=cor,width=w)
            else: d.line([p[:2],q[:2]],fill=(255,255,255,90),width=1)
    A=np.linspace(0,2*np.pi,60)
    for lat,cor in((0,(255,255,0,255)),(35,(0,255,255,255)),(60,(255,0,255,255))):
        l=math.radians(lat); curva([(f['rx']*math.cos(l)*math.sin(a),f['ry']*math.cos(l)*math.cos(a),f['rz']*math.sin(l)) for a in A],cor)
    curva([(0,f['ry']*math.cos(a),f['rz']*math.sin(a)) for a in np.linspace(-1.2,math.pi+.4,50)],(255,60,60,255))
    for v in pontos(sp,f): p=P(v); d.ellipse([p[0]-4,p[1]-4,p[0]+4,p[1]+4],outline=(255,255,255,255),width=2)
    r=s*1.55; q=fundo.crop((int(cx-r),int(cy-r*1.1),int(cx+r),int(cy+r*.9))).resize((larg,larg),Image.LANCZOS); ImageDraw.Draw(q).text((6,6),f"{k} yaw {math.degrees(h['yaw']):.0f} pitch {math.degrees(h['pitch']):.0f} roll {math.degrees(h['roll']):.0f}",fill=(255,255,255,255)); return q
if __name__=='__main__':
    H={k:ajusta(k) for k in CH}; json.dump(H,open(AQUI/'cabeca3d.json','w'),indent=1)
    S=Image.new('RGB',(5*420,2*420))
    for i,k in enumerate(CH): S.paste(desenha(k,H[k]).convert('RGB'),((i%5)*420,(i//5)*420)); print(k,{a:round(b,3) for a,b in H[k].items()})
    S.save(AQUI/'tmp/cabecas3d.png')

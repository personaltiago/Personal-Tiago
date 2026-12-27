# Óculos da capivara de perfil: a cabeça é larga e os olhos ficam dos lados, então a armação faz a volta na testa em vez de ser uma frente reta.
# A lente de cá fica de frente para quem olha; a de lá aparece estreita, na beira do rosto. python arte/oculos_capivara.py [px] [amostras]  ou  --grava, só para guardar o que já foi desenhado.
# Grava em dados/roupas.json; quem rodar embala.py roda este depois, com --grava.
import os, sys, json
AQUI=os.path.dirname(os.path.abspath(__file__)); VELHA=os.path.join(AQUI,'../../pet-jogavel/arte'); sys.path.insert(0,VELHA)
PX_=int(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1].isdigit() else 448; AM_=int(sys.argv[2]) if len(sys.argv)>2 else 64; SO_GRAVA='--grava' in sys.argv; sys.argv=['x','x','f']
fonte=open(os.path.join(VELHA,'acessorios.py'),encoding='utf8').read(); VELHA_=os.path.join(VELHA,'acessorios.py'); exec(compile(fonte[:fonte.index('F=dict(faixa')].replace('os.path.abspath(__file__)','os.path.abspath(VELHA_)'),VELHA_,'exec'),globals())
import base; base.SAIDA=os.path.join(AQUI,'tmp/render')+'/'; os.makedirs(base.SAIDA,exist_ok=True)
FI=math.radians(34); GUINADA=34; INCLINA=5
def V(s,z,r=1.0): return Vector((r*math.sin(s),-r*math.cos(s),z)) # s: comprimento em volta da testa (raio 1)
def escuro():
    ar=Mat('ar','#17171b',.16,Coat_Weight=1,Coat_Roughness=.04); le=Mat('le','#0f1218',.05,Coat_Weight=1,Coat_Roughness=.02); s=le.nt.nodes.new('ShaderNodeSeparateXYZ'); le.nt.links.new(le.coord('Object'),s.inputs[0]); mr=le.nt.nodes.new('ShaderNodeMapRange'); le.nt.links.new(s.outputs[2],mr.inputs[0]); mr.inputs[1].default_value=-.26; mr.inputs[2].default_value=.24; le.cor(le.rampa(mr.outputs[0],[(0,'#6b4a3a'),(.45,'#2c2222'),(1,'#0b0c10')]))
    L,A=.300,.245
    def cont(t,s,e=1): c,q=math.cos(t),math.sin(t); n=2.9; r=(abs(c)**n+abs(q)**n)**(-1/n); x=c*r*L*e; z=q*r*A*e; x*=1+.10*(z/A); z+=.026*(x*s/L)*(1 if z>0 else .2); return x,z
    for s in(-1,1):
        cx=s*FI; P(tubo([V(cx+x,z) for x,z in(cont(2*math.pi*i/64,s) for i in range(64))],.036,ar,True))
        def f(u,v,s=s,cx=cx): x,z=cont(2*math.pi*u,s,v); return V(cx+x,z,1.005+.03*(1-v*v))
        grade(f,64,8,le,fecha_u=True); q=FI+L*1.03
        P(tubo([V(s*q,.150,1.01),V(s*(q+.07),.158,1.03),V(s*(q+.20),.165,1.02),V(s*(q+.36),.17,1.0)],.029,ar))
    k=FI-L*1.04; P(tubo([V(-k,.085,1.01),V(-k*.55,.118,1.035),V(0,.130,1.045),V(k*.55,.118,1.035),V(k,.085,1.01)],.031,ar))
def redondo():
    o=ouro(); vi=Mat('vi','#ffffff',.02,Coat_Weight=1); vi.b.inputs['Alpha'].default_value=.10; L=.262
    for s in(-1,1):
        cx=s*FI; P(tubo([V(cx+L*math.cos(a),L*math.sin(a)) for a in [2*math.pi*i/64 for i in range(64)]],.024,o,True))
        grade(lambda u,v,cx=cx:V(cx+L*v*math.cos(2*math.pi*u),L*v*math.sin(2*math.pi*u),1.004+.03*(1-v*v)),64,6,vi,fecha_u=True); q=FI+L
        P(tubo([V(s*q,.03,1.01),V(s*(q+.06),.052,1.03),V(s*(q+.20),.06,1.02),V(s*(q+.38),.07,1.0)],.019,o)); P(esfera(V(s*(q+.012),.035,1.02),.031,o))
    k=FI-L; P(tubo([V(-k,.04,1.01),V(-k*.6,.10,1.035),V(0,.122,1.045),V(k*.6,.10,1.035),V(k,.04,1.01)],.021,o))
for q,f in(('shades',escuro),('glasses',redondo)) if not SO_GRAVA else ():
    limpa(); pai=bpy.data.objects.new('pai',None); bpy.context.collection.objects.link(pai); pai.rotation_euler=(math.radians(-INCLINA),0,math.radians(GUINADA)); globals()['pai']=pai
    f(); pr=esfera((0,0,0),1,Mat('x','#b09a84',.9),(.955,.955,.95),seg=64); pr.parent=pai; pr.is_shadow_catcher=True
    luzes((0,0,.2),.92,1.0); camera(2.7,2.7,(0,0,0),0,PX_); base.grava(f'ac-{q}-p',AM_)
    M=pai.matrix_basis; bpy.context.view_layer.update(); pts=[pai.matrix_world@V(s*FI,0) for s in(-1,1)]; json.dump(dict(lar=2.7,centro=(0,0,0),yaw=GUINADA,lentes=[[p.x,p.z] for p in pts]),open(base.SAIDA+f'ac-{q}-p.json','w')); print(q,[[round(p.x,3),round(p.z,3)] for p in pts])

import io, base64
from PIL import Image
SAI=os.path.join(AQUI,'../dados/roupas.json'); R=json.load(open(SAI)); L=2.7
for q in('shades','glasses'):
    im=Image.open(base.SAIDA+f'ac-{q}-p.png').convert('RGBA'); W=im.width; bb=im.getchannel('A').point(lambda x:255 if x>24 else 0).getbbox(); bb=(bb[0]-3,bb[1]-3,bb[2]+3,bb[3]+3); c=im.crop(bb); b=io.BytesIO(); c.save(b,'WEBP',method=6,quality=84,alpha_quality=92)
    R['pecas'].setdefault(q,{})['p']={'i':base64.b64encode(b.getvalue()).decode(),'b':[round(bb[0]/W*L-L/2,4),round(L/2-bb[3]/W*L,4),round(bb[2]/W*L-L/2,4),round(L/2-bb[1]/W*L,4)]}; print(q,c.size,len(b.getvalue()),R['pecas'][q]['p']['b'])
json.dump(R,open(SAI,'w'),separators=(',',':'))

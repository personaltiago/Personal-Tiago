# Miniaturas de loja desenhadas com o tecido e a luz da camiseta e do moletom (tools/pet-jogavel/arte/icones_roupa.py), e a máscara do pano das que já existiam.
#   python arte/icones.py        (pillow, numpy, scipy) → arte/tmp/render/icone-*.png e mk-icone-*.png; quem junta é arte/embala.py
import os, sys, numpy as np
from PIL import Image
AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(AQUI,'../../pet-jogavel/arte')); import icones_roupa as I
D=os.path.join(AQUI,'tmp/render'); os.makedirs(D,exist_ok=True)
# mesma peça, pintada só com o que é pano (vermelho) e o que é vivo ou estampa (verde)
class Molde(I.Peca):
    PANO=(); VIVO=()
    def poe(s,m,cor,l,q=0,oc=None):
        c=tuple(cor) if not isinstance(cor,np.ndarray) else (); k=np.array([255.*(c in s.PANO),255.*(c in s.VIVO),0]); s.rgb=s.rgb*(1-m[...,None])+k*m[...,None]; s.a=s.a+m*(1-s.a)
    def sombra(s,*a): pass
    def tinta(s,m,cor,op=1): s.rgb=s.rgb*(1-m[...,None])+np.array([0,255.,0])*m[...,None]
def molde(f,pano,vivo):
    antes=I.Peca; I.Peca=type('M',(Molde,),dict(PANO=pano,VIVO=vivo)); p=f(); I.Peca=antes; return p
VELHAS=dict(shirt=(I.camiseta,[(246,247,243),(170,172,168)],[(38,44,42)]),hoodie=(I.moletom,[(70,93,122),(56,76,101)],[]))
if __name__=='__main__':
    for n,(f,pano,vivo) in VELHAS.items(): f().sai(f'{D}/icone-{n}.png'); molde(f,pano,vivo).sai(f'{D}/mk-icone-{n}.png'); print('ok',n)

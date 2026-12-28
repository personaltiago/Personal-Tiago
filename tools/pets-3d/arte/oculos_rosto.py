# O rosto da capivara em cada pelagem: onde a figura dos óculos entra e por onde passa o contorno do focinho → dados/oculos.json
#   node arte/extrai-poses.cjs && python arte/poses.py && python arte/oculos_rosto.py      (pillow, numpy, scipy, SimpleITK; uns 40 s com 4 processos)
# Cada pelagem é outro desenho, com o rosto um pouco fora do lugar. O campo do desenho inteiro (registra.py e poses.py) dá o ponto de partida; aqui ele é acertado só no rosto, pelas
# bordas: olhos, narinas e focinho. Os óculos seguem os olhos sem deformar (lugar, tamanho e giro); o contorno do focinho segue o focinho.
# Sai, por ilustração, [x, y, c, s, [contorno]]: o ponto (X, Y) da pelagem original vai para (x + X·c − Y·s, y + X·s + Y·c). Tudo em 0..1 da ilustração virada para a direita.
import gzip, json, os, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from scipy import ndimage as nd
AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQUI)
from oculos_medidas import OCULOS
CORES=[None,'chocolate','sand','ash','ivory']; N=720 # pontos por largura
def imagem(k,cor):
    e,f,*q=k.split('/'); im=Image.open(os.path.join(AQUI,'tmp/poses','__'.join([e,q[0] if q else 'parada',f,cor])+'.webp')).convert('RGBA'); return (im if q or f=='adult' else im.transpose(Image.FLIP_LEFT_RIGHT)).resize((N,N),Image.LANCZOS)
def campo(k,cor): # o mapa do desenho inteiro, original → pelagem, em %
    e,f,*q=k.split('/'); G=np.asarray(np.load(os.path.join(AQUI,'tmp/campo-poses.npz'))[f'{e}__{q[0]}__{f}__{cor}'] if q else json.load(gzip.open(os.path.join(AQUI,'../../pet-jogavel/arte/campo.json.gz')))[f'{e}/{f}/{CORES.index(cor)}']); vira=not q and f!='adult'; n=len(G)-1
    def m(x,y): x=np.asarray(x,float)/100; y=np.asarray(y,float)/100; x=1-x if vira else x; X,Y=(nd.map_coordinates(G[...,i],[np.clip(y,0,1)*n,np.clip(x,0,1)*n],order=1) for i in(0,1)); return 100*(1-X if vira else X),100*Y
    return m
def bordas(im,s): # força da borda, sem depender da cor do pelo
    a=np.asarray(im).astype(float); al=a[...,3:]/255; r=a[...,:3]*al+150*(1-al); g=sum(np.hypot(nd.gaussian_filter(r[...,i],s,order=(0,1)),nd.gaussian_filter(r[...,i],s,order=(1,0))) for i in range(3)); return g/(g+18)
def janela(k): g=OCULOS[k]['glasses']; F=np.array(OCULOS[k]['frente']); (a,b,c,d),(e,f,p,q)=g['perto'][:4],g['longe'][:4]; return min(a-c-1.5,F[:,0].min()),min(b-d,f-q)-2,max(e+p,F[:,0].max())+3,max(b+d,F[:,1].max())+7
def acerta(k,cor):
    import SimpleITK as sitk; sitk.ProcessObject.SetGlobalDefaultNumberOfThreads(1); x0,y0,x1,y1=janela(k); e=N/100; w,h=int((x1-x0)*e),int((y1-y0)*e); X,Y=np.meshgrid(x0+(np.arange(w)+.5)/e,y0+(np.arange(h)+.5)/e); A,B=imagem(k,'original'),imagem(k,cor); MX,MY=campo(k,cor)(X,Y); ig=lambda a,b:((a-a.mean())*(b-b.mean())).mean()/(a.std()*b.std())
    par=lambda s:(nd.map_coordinates(bordas(A,s),[Y*e-.5,X*e-.5],order=1,mode='nearest'),nd.map_coordinates(bordas(B,s),[MY*e-.5,MX*e-.5],order=1,mode='nearest')); antes=ig(*par(2.5))
    for s,malha in((5,None),(3,(3,2)),(2,(4,4))): # primeiro o conjunto, depois cada parte
        F,M=(sitk.GetImageFromArray(a.astype('float32')) for a in par(s)); T=sitk.BSplineTransformInitializer(F,malha,3) if malha else sitk.AffineTransform(2); R=sitk.ImageRegistrationMethod(); R.SetMetricAsCorrelation(); R.SetMetricSamplingStrategy(R.NONE); R.SetInterpolator(sitk.sitkLinear)
        if malha: R.SetOptimizerAsLBFGSB(1e-6,60,8,200)
        else: T.SetCenter((w/2,h/2)); R.SetOptimizerAsRegularStepGradientDescent(1.,1e-3,200,.6); R.SetOptimizerScalesFromPhysicalShift()
        R.SetInitialTransform(T,True); R.Execute(F,M); Q=sitk.GetArrayFromImage(sitk.TransformToDisplacementField(T,sitk.sitkVectorFloat64,F.GetSize())); onde=[np.arange(h)[:,None]+Q[...,1],np.arange(w)[None]+Q[...,0]]; MX,MY=(nd.map_coordinates(m,onde,order=1,mode='nearest') for m in(MX,MY))
    return (lambda x,y:tuple(nd.map_coordinates(m,[(np.asarray(y,float)-y0)*e-.5,(np.asarray(x,float)-x0)*e-.5],order=1,mode='nearest') for m in(MX,MY))),antes,ig(*par(2.5))
def rosto(a):
    k,cor=a; f,antes,depois=(lambda x,y:(np.asarray(x,float),np.asarray(y,float)),1,1) if cor=='original' else acerta(k,cor); t=np.linspace(0,2*np.pi,48,endpoint=False); Z,V,P=[],[],[]
    for n,peso in(('perto',1),('longe',.5)): # o lugar sai dos dois olhos, com mais peso para o de cá
        cx,cy,a,b=OCULOS[k]['glasses'][n][:4]; x,y=cx+a*np.cos(t),cy+b*np.sin(t); u,v=f(x,y); Z.append(x+1j*y); V.append(u+1j*v); P.append(np.full(48,peso))
    Z,V,P=map(np.concatenate,(Z,V,P)); mz,mv=(P*Z).sum()/P.sum(),(P*V).sum()/P.sum(); al=(P*(V-mv)*np.conj(Z-mz)).sum()/(P*abs(Z-mz)**2).sum(); be=(mv-al*mz)/100; C=np.array(OCULOS[k]['frente']); u,v=f(C[:,0],C[:,1]); e,fa,*q=k.split('/')
    return '/'.join([e,fa,cor,*q]),[round(float(n),5) for n in(be.real,be.imag,al.real,al.imag)]+[[round(float(n)/100,4) for p in zip(u,v) for n in p]],antes,depois,float(abs(al)),float(np.degrees(np.angle(al))),float(abs(al*Z+be*100-V)[:48].max())
if __name__=='__main__':
    SAI=os.path.join(AQUI,'../dados/oculos.json'); R={}
    with ProcessPoolExecutor(4) as ex:
        for c,q,a,d,s,g,r in ex.map(rosto,[(k,cor or 'original') for k in OCULOS for cor in CORES]): R[c]=q; print(f'{c}: bordas {a:.2f} → {d:.2f} · tamanho {s:.3f} · giro {g:+.1f}° · aro de cá fora do olho até {r:.2f}%')
    json.dump(R,open(SAI,'w'),separators=(',',':')); print(len(R),'rostos',os.path.getsize(SAI),'bytes')

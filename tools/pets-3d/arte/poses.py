# Medidas das poses (poses_medidas.py) e dos gestos do sentado (gestos_medidas.py) → um esqueleto por ilustração, nas 166 combinações de desenho, fase e pelagem: dados/rigs-poses.json
#   node arte/extrai-poses.cjs && python arte/poses.py [--so-original]      (pillow, numpy, scipy, SimpleITK)
# A direção da cabeça e o registro das pelagens usam as mesmas contas da pose original (tools/pet-jogavel/arte/cabeca3d.py e registra.py).
import json, math, os, sys, numpy as np
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
AQUI=Path(__file__).resolve().parent; VELHA=AQUI/'../../pet-jogavel/arte'; sys.path[:0]=[str(VELHA),str(AQUI)]
from poses_medidas import MEDIDAS,MEIAS,LENTES,FAIXA,CAVA,TESTA,POR_COR
from gestos_medidas import GESTOS,MEIAS_GESTOS,MAO,OMBRO,FOCINHO,FAIXA_GESTOS,LENTES_GESTOS,TESTA_GESTOS,NO_DESENHO
MEDIDAS={**MEDIDAS,**GESTOS}; MEIAS={**MEIAS,**MEIAS_GESTOS}; TESTA={**TESTA,**TESTA_GESTOS}; EXTRAS=dict(lentes={**LENTES,**LENTES_GESTOS},faixa={**FAIXA,**FAIXA_GESTOS},mao=MAO,ombro=OMBRO,focinho=FOCINHO,cava=CAVA)
import cabeca3d as C3
CORES=dict(kitten=['original','black','white','ginger','tabby','calico'],wolf=['original','black','white','sand','brown'],capybara=['original','chocolate','sand','ash','ivory'])
C=lambda a:[v/100 for v in a]
ate=lambda a:[2*a[0]-a[2] if abs(a[0]-a[2])<4 else a[0]-4*(a[2]-a[0])/abs(a[2]-a[0]),a[1]-min(9,max(6,abs(a[3]-a[1]))),*a] # a gola e a barra começam fora do contorno
rabo=lambda p:dict(poli=C(p),base=C(p[:2]),ponta=C(p[2:4]),comp=.3)
def base(k):
    q=MEDIDAS[k]; o=dict(lado=1,pernas={},chao=.94,meio=.5,w=.9,h=.9)
    for n in('FF','NF','FH','NH'):
        p=q[n]; r=dict(corte=C(p['c']),y0=p['y0']/100 if p.get('y0') else min(C(p['c'])[1::2])-.10,pata=C(p['s']))
        if p['p']: r['poli']=C(p['p'])
        else: # pata escondida: o recorte pede uma camada com algum desenho, então fica um pedacinho longe da roupa, sem meia
            x,y=(28,85) if 'cauda' in q else (11,84); r['poli']=C([x,y,x+3,y,x+3,y+3,x,y+3])
            if n[0]=='N': r['corte']=C([x,y-1,x+3,y-1])
        o['pernas'][n]=r
    if 'cauda' in q: o['cauda']=rabo(q['cauda'])
    E=lambda a:[v/100 if i%5<4 else v for i,v in enumerate(a)]
    o['cabeca']=dict(c=C(q['cab'][:2]),r=C(q['cab'][2:]),pescoco=C(q['queixo']),olhos=E(q['olhos']),nariz=C(q['nariz']),boca=C(q['boca']),queixo=C(q['queixo']),orelhas=C(q['orelhas']))
    o['meia']={n:[C(p) for p in v] for n,v in MEIAS[k].items()}
    for m,T in EXTRAS.items():
        if k in T: o[m]=C(T[k])
    o['v']=dict(gola=C(ate(q['gola']) if 'peito' not in q else q['gola']),barra=C(ate(q['barra']) if 'peito' not in q else q['barra']),c=[C(a) for a in q['cs']],m=[C(a) for a in q['ms']])
    if 'peito' in q: o['v']['peito']=C(q['peito'])
    o['capa']=[C(a) for a in q['capa']]; x,y,s,a=q['colar']; o['g3']=[x/100,y/100,s/100,a]
    return o
def cabeca(k,o): # mesma conta da pose original, com a ilustração já olhando para a direita
    sp=k.split('/')[0]; C3.R={'x/original':dict(cabeca=o['cabeca'],lado=1)}; f=C3.FORMA.get(sp); C3.FORMA['x']=f; h=C3.ajusta('x'); return [h['cx'],h['cy'],h['s'],h['roll']],h
# ---- pelagens
def campo(args):
    import SimpleITK as sitk, registra as RG
    k,cor=args; sp,po,fa=k.split('/'); D=str(AQUI/'tmp/poses')+'/'; F=RG.carrega(f'{D}{sp}__{po}__{fa}__original.webp'); M=RG.carrega(f'{D}{sp}__{po}__{fa}__{cor}.webp'); sitk.ProcessObject.SetGlobalDefaultNumberOfThreads(1)
    af=sitk.AffineTransform(2); af.SetCenter((.5,.5)); R=sitk.ImageRegistrationMethod(); R.SetMetricAsMattesMutualInformation(48); R.SetMetricSamplingStrategy(R.NONE); R.SetInterpolator(sitk.sitkLinear)
    R.SetOptimizerAsRegularStepGradientDescent(learningRate=.02,minStep=1e-5,numberOfIterations=120,relaxationFactor=.6); R.SetOptimizerScalesFromPhysicalShift(); R.SetShrinkFactorsPerLevel([4,2]); R.SetSmoothingSigmasPerLevel([2,1]); R.SmoothingSigmasAreSpecifiedInPhysicalUnitsOff(); R.SetInitialTransform(af,True); R.Execute(F,M)
    bs=sitk.BSplineTransformInitializer(F,[7,7],3); Q=sitk.ImageRegistrationMethod(); Q.SetMetricAsMattesMutualInformation(48); Q.SetMetricSamplingStrategy(Q.NONE); Q.SetInterpolator(sitk.sitkLinear); Q.SetMovingInitialTransform(af)
    Q.SetOptimizerAsLBFGSB(gradientConvergenceTolerance=1e-6,numberOfIterations=60,maximumNumberOfCorrections=8,maximumNumberOfFunctionEvaluations=200); Q.SetShrinkFactorsPerLevel([4,2,1]); Q.SetSmoothingSigmasPerLevel([3,1.5,.7]); Q.SmoothingSigmasAreSpecifiedInPhysicalUnitsOff(); Q.SetInitialTransform(bs,True); Q.Execute(F,M)
    T=sitk.CompositeTransform([af,bs]); g=np.linspace(0,1,33); G=np.array([[T.TransformPoint((float(x),float(y))) for x in g] for y in g])
    w=sitk.GetArrayFromImage(sitk.Resample(M,F,T,sitk.sitkLinear,-140.)); f=sitk.GetArrayFromImage(F); d0=np.abs((sitk.GetArrayFromImage(M)>-60).astype(float)-(f>-60)).sum()/(f>-60).sum(); d=np.abs((w>-60).astype(float)-(f>-60)).sum()/(f>-60).sum(); return k,cor,G,float(d0),float(d)
def leva(o,G):
    n=len(G)-1
    def f(x,y):
        a,b=min(max(x,0),1),min(max(y,0),1); i=min(n-1,int(a*n)); j=min(n-1,int(b*n)); u=a*n-i; v=b*n-j; p=(G[j,i]*(1-u)+G[j,i+1]*u)*(1-v)+(G[j+1,i]*(1-u)+G[j+1,i+1]*u)*v; return p[0]+x-a,p[1]+y-b
    P=lambda a:[c for i in range(0,len(a),2) for c in f(a[i],a[i+1])]
    def esc(x,y): e=.03; a,b,c,d=f(x-e,y),f(x+e,y),f(x,y-e),f(x,y+e); return math.hypot(b[0]-a[0],b[1]-a[1])/(2*e),math.hypot(d[0]-c[0],d[1]-c[1])/(2*e),math.atan2(b[1]-a[1],b[0]-a[0])
    def enc(e): # encaixe de acessório: lugar, tamanho e giro
        x,y,s,a=e; d=s*.8; c=f(x,y); q=f(x+math.cos(a)*d,y-math.sin(a)*d); t=f(x-math.cos(a)*d,y+math.sin(a)*d); u=f(x-math.sin(a)*d,y-math.cos(a)*d); w=(q[0]-t[0],-(q[1]-t[1])); return [*c,s*(math.hypot(*w)/(2*d)*.6+math.hypot(u[0]-c[0],u[1]-c[1])/d*.4),math.atan2(w[1],w[0])]
    r=json.loads(json.dumps(o))
    for p in r['pernas'].values():
        if p.get('poli'): p['poli']=P(p['poli']); p['corte']=P(p['corte'])
        p['pata']=P(p['pata'])
    if 'cauda' in r: r['cauda'].update(poli=P(r['cauda']['poli']),base=P(r['cauda']['base']),ponta=P(r['cauda']['ponta']))
    c=r['cabeca']; ol=o['cabeca']['olhos']; c['olhos']=[]
    for i in range(0,len(ol),5): x,y,a,b,g=ol[i:i+5]; ex,ey,eg=esc(x,y); c['olhos']+=[*f(x,y),a*ex,b*ey,g+eg]
    for m in('c','pescoco','nariz','boca','queixo','orelhas'): c[m]=P(c[m])
    v=r['v']; v.update(gola=P(v['gola']),barra=P(v['barra']),c=[P(a) for a in v['c']],m=[P(a) for a in v['m']]); 
    if 'peito' in v: v['peito']=P(v['peito'])
    r['meia']={n:[P(a) for a in v] for n,v in r['meia'].items()}
    for m in EXTRAS:
        if m in r: r[m]=P(r[m])
    r['capa']=[P(a) for a in r['capa']]; r['h3']=enc(r['h3']); r['g3']=enc(r['g3']); return r
arred=lambda o:{k:arred(v) for k,v in o.items()} if isinstance(o,dict) else [arred(v) for v in o] if isinstance(o,(list,tuple)) else round(float(o),4) if isinstance(o,float) else o
if __name__=='__main__':
    B={}; R={}
    for k in MEDIDAS:
        o=base(k); o['h3'],h=cabeca(k,o); dx,dy,*q=TESTA.get(k,(0,0)); s,a=o['h3'][2:]; o['h3'][0]+=s*(dx*math.cos(a)-dy*math.sin(a)); o['h3'][1]-=s*(dx*math.sin(a)+dy*math.cos(a)); o['h3'][2]*=q[0] if q else 1; B[k]=o; sp,po,fa=k.split('/'); R[f'{sp}/{fa}/original/{po}']=o; print(k,'guinada %.0f° inclina %.0f° giro %.0f° tamanho %.3f erro %.3f'%(*(math.degrees(h[n]) for n in('yaw','pitch','roll')),h['s'],h['custo']))
    CAMPO=AQUI/'tmp/campo-poses.npz'
    if '--so-original' not in sys.argv:
        Z=dict(np.load(CAMPO)) if CAMPO.exists() and '--campo' not in sys.argv else {}; falta=[(k,c) for k in MEDIDAS for c in CORES[k.split('/')[0]][1:] if f'{k}/{c}'.replace('/','__') not in Z]
        if falta: # registra só as pelagens que ainda não foram registradas (--campo refaz todas)
            with ProcessPoolExecutor(4) as ex: L=list(ex.map(campo,falta))
            for k,c,G,a,b in L: print(k,c,'contorno fora: antes %.3f, depois %.3f'%(a,b))
            Z.update({f'{k}/{c}'.replace('/','__'):G for k,c,G,_,_ in L}); np.savez_compressed(CAMPO,**Z)
        for k,o in B.items():
            sp,po,fa=k.split('/')
            for c in CORES[sp][1:]:
                r=R[f'{sp}/{fa}/{c}/{po}']=leva(o,Z[f'{k}/{c}'.replace('/','__')])
                if f'{k}/{c}' in POR_COR: r['meia']={n:[C(p) for p in v] for n,v in POR_COR[f'{k}/{c}'].items()}
                q=NO_DESENHO.get(f'{k}/{c}',{}) # pelagem com outro desenho de corpo: vale a medida feita nela
                if 'cauda' in q: r['cauda']=rabo(q['cauda'])
                if 'NH' in q: r['pernas']['NH']['poli']=C(q['NH'])
                if 'barra' in q: r['v']['barra']=C(ate(q['barra']))
                if 'capa' in q: r['capa']=[C(a) for a in q['capa']]
                r['meia'].update({n:[C(p) for p in v] for n,v in q.get('meias',{}).items()})
    json.dump(arred(R),open(AQUI/'../dados/rigs-poses.json','w'),separators=(',',':')); print(len(R),'esqueletos',os.path.getsize(AQUI/'../dados/rigs-poses.json'),'bytes')

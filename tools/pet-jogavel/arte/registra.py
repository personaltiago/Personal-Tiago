# Leva pontos do esqueleto (imagem original) para cada pelagem: registro elástico por informação mútua, que não depende da cor do pelo.
import SimpleITK as sitk, numpy as np, json, gzip, os
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
AQUI=Path(__file__).resolve().parent; P=str(AQUI/'tmp/png')+'/'; N=256 # node arte/extrai.cjs
def carrega(f):
    im=Image.open(f).convert('RGBA').resize((N,N),Image.LANCZOS); a=np.asarray(im,dtype=np.float32); L=a[...,:3]@np.array([.3,.59,.11],dtype=np.float32); A=a[...,3]/255
    v=L*A+(-140)*(1-A); im=sitk.GetImageFromArray(v.astype(np.float32)); im.SetSpacing((1/N,1/N)); im.SetOrigin((.5/N,.5/N)); return im
def registra(args):
    sp,ph,fr=args; F=carrega(f'{P}image__{sp}__{ph}.webp'); M=carrega(f'{P}coat__{sp}__{fr}__{ph}.webp')
    s,tx,ty=json.load(open(AQUI/'alinha.json'))[f'{sp}/{ph}/{fr}']
    af=sitk.AffineTransform(2); af.SetMatrix((s,0,0,s)); af.SetCenter((.5,.5)); af.SetTranslation((tx,ty))
    R=sitk.ImageRegistrationMethod(); R.SetMetricAsMattesMutualInformation(48); R.SetMetricSamplingStrategy(R.NONE); R.SetInterpolator(sitk.sitkLinear)
    R.SetOptimizerAsRegularStepGradientDescent(learningRate=.02,minStep=1e-5,numberOfIterations=120,relaxationFactor=.6); R.SetOptimizerScalesFromPhysicalShift()
    R.SetShrinkFactorsPerLevel([4,2]); R.SetSmoothingSigmasPerLevel([2,1]); R.SmoothingSigmasAreSpecifiedInPhysicalUnitsOff(); R.SetInitialTransform(af,True); R.Execute(F,M)
    bs=sitk.BSplineTransformInitializer(F,[7,7],3)
    R2=sitk.ImageRegistrationMethod(); R2.SetMetricAsMattesMutualInformation(48); R2.SetMetricSamplingStrategy(R2.NONE); R2.SetInterpolator(sitk.sitkLinear); R2.SetMovingInitialTransform(af)
    R2.SetOptimizerAsLBFGSB(gradientConvergenceTolerance=1e-6,numberOfIterations=60,maximumNumberOfCorrections=8,maximumNumberOfFunctionEvaluations=200)
    R2.SetShrinkFactorsPerLevel([4,2,1]); R2.SetSmoothingSigmasPerLevel([3,1.5,.7]); R2.SmoothingSigmasAreSpecifiedInPhysicalUnitsOff(); R2.SetInitialTransform(bs,True)
    R2.Execute(F,M); mi=R2.GetMetricValue()
    T=sitk.CompositeTransform([af,bs])
    g=np.linspace(0,1,33); campo=[[T.TransformPoint((float(x),float(y))) for x in g] for y in g]
    w=sitk.GetArrayFromImage(sitk.Resample(M,F,T,sitk.sitkLinear,-140.)); f=sitk.GetArrayFromImage(F); dif=float((np.abs((w>-60).astype(float)-(f>-60))).sum()/(f>-60).sum())
    # prova visual: pelagem deformada para o original
    os.makedirs(AQUI/'tmp/registro',exist_ok=True); x=np.stack([np.clip(w,0,255),np.clip(f,0,255),np.clip(w,0,255)],-1).astype(np.uint8); Image.fromarray(x).save(AQUI/f'tmp/registro/{sp}-{ph}-{fr}.png')
    return f'{sp}/{ph}/{fr}',[[ [round(p[0],4),round(p[1],4)] for p in l] for l in campo],round(mi,3),round(dif,3)
if __name__=='__main__':
    sitk.ProcessObject.SetGlobalDefaultNumberOfThreads(1)
    T=[(sp,ph,fr) for sp,frs in(('kitten',range(5)),('wolf',(0,1,2,4)),('capybara',range(1,5))) for ph in('baby','teen','adult') for fr in frs]
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(registra,T))
    for k,_,mi,d in R: print(k,mi,d)
    (AQUI/'campo.json.gz').write_bytes(gzip.compress(json.dumps({k:c for k,c,_,_ in R}).encode(),9,mtime=0))

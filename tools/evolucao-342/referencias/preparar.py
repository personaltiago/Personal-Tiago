from PIL import Image
import numpy as np
from pathlib import Path
import sys
src,dst=map(Path,sys.argv[1:3])
def load(n):return np.array(Image.open(src/(n+'.png')).convert('RGB'))
def erase(im,regions):
 for x0,y0,x1,y1 in regions:
  y=slice(y0,y1)
  l=np.median(im[y,x0-7:x0],axis=1)
  r=np.median(im[y,x1:x1+7],axis=1)
  t=np.linspace(0,1,x1-x0)[None,:,None]
  im[y,x0:x1]=np.rint(l[:,None,:]*(1-t)+r[:,None,:]*t).astype('uint8')
def save(im,n,y0,y1):
 Image.fromarray(im[y0:y1]).save(dst/(n+'.png'),compress_level=4)
r=load('resumo')
erase(r,[(746,392,895,429),(128,586,312,637),(505,501,715,534),(780,489,877,522),(507,594,713,629),(779,581,878,617),(502,669,570,700),(785,666,884,701),(228,772,888,835),(672,924,865,956)]+[(x0,y0,x1,y1) for x0,x1 in [(150,434),(553,867)] for y0,y1 in [(1103,1140),(1149,1178),(1183,1224),(1364,1403),(1411,1441),(1446,1489)]])
# The original comparison score is an illustration, not a formula in the app.
# Keep the native ring geometry, removing its highlighted demonstration arc.
Y,X=np.mgrid[:r.shape[0],:r.shape[1]]; dx,dy=X-220,Y-606; radius=np.hypot(dx,dy); angle=np.arctan2(dy,dx)
mask=(radius>=107)&(radius<=142)&(r[:,:,0]>120)&(r[:,:,0]>1.45*r[:,:,2])
for rad in range(107,143):
 idx=mask&(radius>=rad)&(radius<rad+1)
 ref=(radius>=rad)&(radius<rad+1)&(angle<-2.45)&(angle>-2.80)
 if np.any(ref): r[idx]=np.median(r[ref],axis=0)
save(r,'resumo',205,1524)
c=load('composicao')
erase(c,[(53,416,374,548),(704,350,852,402),(704,467,884,532),(74,914,340,1002),(526,916,715,995),(72,1241,240,1322),(527,1227,798,1305),(684,1136,717,1172)])
# Remove the drawn example slice while retaining the existing annulus.
Y,X=np.mgrid[:c.shape[0],:c.shape[1]]; dx,dy=X-516,Y-427; radius=np.hypot(dx,dy); ang=np.arctan2(dy,dx)
for rad in range(59,113):
 sl=(radius>=rad)&(radius<rad+1)&(ang>=-1.58)&(ang<-.65)
 ref=(radius>=rad)&(radius<rad+1)&(ang>.7)&(ang<1.1)
 if np.any(ref): c[sl]=np.median(c[ref],axis=0)
# Sample the empty center below the percentage, not the ring on either side.
c[389:438,464:574]=np.array([27,23,52],dtype='uint8')
save(c,'composicao',218,1497)
m=load('medidas')
ys=[379,424,469,512,557,601,644,688,733,776,819,862]
fs=[1067,1112,1157,1200,1244,1287,1332]
erase(m,[(752,y-17,880,y+17) for y in ys+fs]+[(731,281,871,318),(731,976,870,1009)])
save(m,'medidas',214,1497)
erase(m,[(62,y-17,288,y+17) for y in fs])
save(m,'medidas-jp3',214,1497)
p=load('peso')
erase(p,[(153,507,798,688),(694,377,873,426)])
save(p,'peso',214,1497)
f=load('report-f')
original=f.copy()
erase(f,[(165,312,364,369),(773,254,930,310),(777,362,952,415),(451,281,586,326),(345,1054,466,1085)]
 +[(335,y-14,452,y+15) for y in [665,723,780,836,890,944,998]]
 +[(860,y-13,960,y+14) for y in [629,669,708,747,784,822,860,898,936,974,1011,1049]])
f[491:527,237:267]=np.median(original[488:491,237:267].reshape(-1,3),axis=0).astype('uint8')
Y,X=np.ogrid[:1536,:1024]; R=np.hypot(X-516,Y-329); Q=np.arctan2(X-516,329-Y)*180/np.pi
hit=(R>=78)&(R<=119)&(Q>=-1)&(Q<=64); rr=R[hit]
def sample(t):return original[np.rint(329-rr*np.cos(t)).astype(int),np.rint(516+rr*np.sin(t)).astype(int)]
mix=np.clip((Q[hit]+1)/65,0,1)[:,None]
f[hit]=np.rint(sample(np.deg2rad(-2))*(1-mix)+sample(np.deg2rad(65))*mix).astype('uint8')
clean=np.array(Image.open(dst.parent/'relatorio-feminino.webp').convert('RGB'))
d=np.hypot(X-np.clip(X,170,852),Y-1387); mix=np.clip((92-d)/12,0,1)[...,None]
f=np.rint(f*(1-mix)+clean*mix).astype('uint8')
save(f,'relatorio-feminino',0,1536)
save(original,'botao-feminino',1308,1480)

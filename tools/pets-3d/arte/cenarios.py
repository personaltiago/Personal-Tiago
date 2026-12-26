# O que se acrescenta às ilustrações dos ambientes, que continuam como vieram:
#   baixo  mais gramado abaixo da borda, para a câmera poder se afastar. Sai do próprio gramado de cada uma, em retalhos costurados pelo caminho de menor diferença, e perde o foco para perto de quem olha
#   troca  no Quintal, o pedaço sem a casinha pintada (cerca, canteiro e gramado vêm da própria ilustração) e o recorte das hortênsias, que passam na frente da casinha comprada
# Grava dados/cenarios.json. Uso: python3 cenarios.py <pasta com yard.webp, bamboo.webp…, tiradas do pacote do aplicativo>   (precisa de numpy e opencv-python-headless)
import base64, json, os, sys, cv2, numpy as np
from concurrent.futures import ProcessPoolExecutor
DE = sys.argv[1]; SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dados', 'cenarios.json')
ALT=192; B=72; O=30; PASSO=B-O
# de onde sai o gramado de cada um: colunas sem pedra, água ou folhagem grande (x0, x1), da linha y0 para baixo
FONTE={'yard':(40,740,455),'bamboo':(110,560,430),'forest':(130,500,405),'lake':(90,640,440),'cabin':(210,620,460),'night':(180,440,440)}
def corte(e): # caminho de menor diferença, de cima para baixo
    c=e.copy()
    for i in range(1,len(c)): a=np.pad(c[i-1],1,constant_values=1e9); c[i]+=np.minimum(np.minimum(a[:-2],a[1:-1]),a[2:])
    m=np.zeros_like(c); j=int(c[-1].argmin())
    for i in range(len(c)-1,-1,-1):
        m[i,j:]=1
        if i: l=max(0,j-1); j=l+int(c[i-1,l:j+2].argmin())
    return m
def faz(n):
    im=cv2.imread(os.path.join(DE,n+'.webp')); H,W=im.shape[:2]; x0,x1,y0=FONTE[n]; f=im[y0:H-2,x0:x1]; f=np.hstack([f,f[:,::-1]]); f=cv2.resize(f,None,fx=1.18,fy=1.18,interpolation=cv2.INTER_CUBIC); rng=np.random.default_rng(3); g=f.astype(np.int16); flor=cv2.dilate(((g.min(2)>120)&(g.max(2)-g.min(2)<70)).astype(np.uint8),np.ones((5,5),np.uint8)); soma=cv2.integral(flor); meio=f.shape[1]//2 # no Quintal são poucas flores, e repetidas denunciam a emenda; retalho em cima do espelho sai simétrico. Nos outros, com flor por todo lado, é melhor sem esta regra
    T=np.zeros((O+ALT+B,W+B,3),np.uint8); ok=np.zeros(T.shape[:2],np.uint8); T[:O,:W]=im[H-O:]; T[:O,W:]=im[H-O:,W-B:][:, ::-1]; ok[:O]=1; usados=[]; T0=T.copy().astype(np.float32); masc=np.zeros(T.shape[:2],np.float32)
    for y in range(0,ALT+O,PASSO):
        for x in range(0,W,PASSO):
            h=min(B,T.shape[0]-y); w=min(B,T.shape[1]-x)
            if h<=O or w<=O: continue
            al=T[y:y+h,x:x+w]; mk=ok[y:y+h,x:x+w]
            # nas primeiras linhas o que já existe pode ser pedra ou folha do canto: compara com a luz também borrada
            d=cv2.matchTemplate(f.astype(np.float32),al.astype(np.float32),cv2.TM_SQDIFF,mask=np.repeat(mk[...,None],3,2).astype(np.float32)); d=np.maximum(np.nan_to_num(d,nan=1e9,posinf=1e9),0)
            if n=='yard': A,B_=np.mgrid[0:d.shape[0],0:d.shape[1]]; d[(soma[A+h,B_+w]-soma[A,B_+w]-soma[A+h,B_]+soma[A,B_]>0)|((B_<meio-4)&(B_+w>meio+4))]+=1e12
            for (a,b) in usados[-60:]: d[max(0,a-14):a+15,max(0,b-14):b+15]+=(np.median(d) if n=='yard' else d.mean())*.6
            k=d.min()*1.08+1e3; c=np.argwhere(d<=k); a,b=c[rng.integers(len(c))]; usados.append((a,b)); q=f[a:a+h,b:b+w].astype(np.float32); e=((q-al)**2).sum(2)*mk
            m=np.ones((h,w),np.float32)
            if x>0: m[:,:O]=np.minimum(m[:,:O],corte(e[:,:O]))
            m[:O]=np.minimum(m[:O],corte(e[:O].T).T)
            m=np.where(mk>0,cv2.GaussianBlur(m,(0,0),2.2),1)[...,None]
            T[y:y+h,x:x+w]=(al*(1-m)+q*m).astype(np.uint8); ok[y:y+h,x:x+w]=1; T0[y:y+h,x:x+w]=T0[y:y+h,x:x+w]*(1-m)+q*m; masc[y:y+h,x:x+w]=masc[y:y+h,x:x+w]*(1-m[...,0])+m[...,0]
    # luz: o gramado novo começa com a do trecho da ilustração em que encosta e volta aos poucos à dele
    G=T[:O+ALT,:W].astype(np.float32); verde=lambda q:((q[...,1]>q[...,0]*1.12)&(q[...,1]>=q[...,2]*.92)).astype(np.float32)[...,None]
    media=lambda q:(cv2.GaussianBlur((q*verde(q)).mean(0)[None],(0,0),45,borderType=cv2.BORDER_REPLICATE)+1)/(cv2.GaussianBlur(verde(q).mean(0)[None],(0,0),45,borderType=cv2.BORDER_REPLICATE).reshape(1,W,1)+.02)
    nova=T0[:O+ALT,:W].astype(np.float32); k=np.clip(media(im[H-70:].astype(np.float32))/media(nova[O:O+50]),.6,1.5); y=np.arange(O+ALT)[:,None,None]-O; dec=np.clip(1-y/150,0,1); dec=dec*dec*(3-2*dec); K=1+(k-1)*dec
    M=masc[:O+ALT,:W,None]; G=im_ext(im,O+ALT,H)*(1-M)+nova*K*M
    junto=np.vstack([im[H-O-60:H-O].astype(np.float32),G]); s1,s2,s3=[cv2.GaussianBlur(junto,(0,0),s,borderType=cv2.BORDER_REPLICATE)[60:] for s in (1.2,2.6,4.6)]; t=np.clip(y/ALT,0,1)
    p=lambda a,b:np.clip((t-a)/(b-a),0,1); Q=G*(1-p(0,.2))+s1*p(0,.2); Q=Q*(1-p(.2,.55))+s2*p(.2,.55); Q=Q*(1-p(.55,1))+s3*p(.55,1); Q*=1-.16*t
    return im,np.clip(Q,0,255).astype(np.uint8)
def im_ext(im,h,H):
    r=np.repeat(im[H-1:H],h,0).astype(np.float32); r[:O]=im[H-O:]; return r
def sem_casinha():
    im=cv2.imread(os.path.join(DE,'yard.webp')).astype(np.float32); H,W=im.shape[:2]
    A=lambda *q:np.float32([[x/2.2+300,y/2.2+100] for x,y in q])
    rng=np.random.default_rng(5)
    def ruido(e): # manchas orgânicas para a emenda não ser reta
        n=cv2.resize(rng.random((H//e+2,W//e+2)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC); return n-.5
    def poe(base,cam,m): return base*(1-m[...,None])+cam*m[...,None]
    def nitido(q,s): return q+(q-cv2.GaussianBlur(q,(0,0),1.6))*s
    # 1. cerca: o painel entre os postes 2 e 3, levado para o vão seguinte
    M=cv2.getPerspectiveTransform(A((385,196),(725,150),(725,430),(385,450)),A((725,150),(1290,80),(1290,455),(725,420)))
    cerca=nitido(cv2.warpPerspective(im,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT),.6)
    f=im.copy(); X,Y=np.meshgrid(np.arange(W),np.arange(H))
    casa=np.zeros((H,W),np.uint8)
    P=A((985,212),(1005,212),(1350,252),(1362,285),(1420,345),(1460,370),(1460,800),(1190,800),(1185,778),(850,738),(850,488),(806,488),(786,462),(925,300)); cv2.fillPoly(casa,[P.astype(np.int32)],255); casa[:,:]=np.maximum(casa,cv2.dilate(casa,np.ones((1,9),np.uint8))*(np.arange(H)[:,None]<316))
    # 2. canteiro: rosas, lavanda e pedras do lado esquerdo
    def canteiro(x0,y0,x1,y1,e,dx,base,dy=0):
        q=cv2.resize(im[y0:y1,x0:x1],None,fx=e,fy=e,interpolation=cv2.INTER_CUBIC); c=np.zeros_like(im); h,w=q.shape[:2]; y=int(base-h); a=np.zeros((H,W),np.float32)
        xa,xb=max(0,dx),min(W,dx+w); c[y:y+h,xa:xb]=q[:,xa-dx:xb-dx]; a[y:y+h,xa:xb]=1; return nitido(c,.5),a,(xa,xb,y,y+h)
    def franja(a,cx,t,l,b): # borda macia e irregular
        xa,xb,ya,yb=cx; n=ruido(14)*26+ruido(5)*12; m=np.minimum((Y-ya+n-t*.5)/t,1.); m=np.minimum(m,(yb-Y+n*.35)/b); m=np.minimum(m,(X-xa+n)/l)
        if xb<W: m=np.minimum(m,(xb-X+n)/l)
        return np.clip(m,0,1)*a
    f=poe(f,cerca,cv2.GaussianBlur(casa,(0,0),2).astype(np.float32)/255)
    # gramado atrás
    g=cv2.warpAffine(im,np.float32([[1.25,0,300],[0,1.25,-62]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
    mg=np.clip((Y-388+ruido(9)*10)/9,0,1); f=poe(f,g,mg*(casa>0))
    c,a,cx=canteiro(95,214,338,353,1.34,640,404); f=poe(f,c,franja(a,cx,34,26,7)*(casa>0))
    c,a,cx=canteiro(0,196,120,352,1.2,846,418); f=poe(f,c,franja(a,cx,40,24,7)*(casa>0))
    # o vaso continua para a direita: a metade que se vê, espelhada
    ex=812/2.2+300; esp=cv2.warpAffine(im,np.float32([[-1,0,2*ex],[0,1,0]]),(W,H),flags=cv2.INTER_CUBIC); hs=cv2.cvtColor(np.clip(esp,0,255).astype(np.uint8),cv2.COLOR_BGR2HSV); n_=ruido(6)
    mv=np.clip(np.minimum(np.minimum((X-846/2.2-300)/2,(880/2.2+300-X+14*n_+np.clip((330-abs(Y-352)*0-Y)*0,0,0)+np.where(Y<388,16,0))/3),np.minimum((Y-326+20*n_)/4,(424-Y)/2)),0,1).astype(np.float32); f=poe(f,esp,mv*(casa>0))
    # 3. o que era da casinha sai; o resto da ilustração fica como veio. As hortênsias na frente dela são recortadas pela cor
    hsv=cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_BGR2HSV); h_,s_,v_=[hsv[...,i].astype(int) for i in range(3)]
    zona=np.zeros((H,W),np.uint8); cv2.fillPoly(zona,[A((1200,900),(1200,745),(1225,650),(1240,610),(1330,560),(1375,480),(1460,470),(1460,900)).astype(np.int32)],255)
    planta=((h_>=24)&(h_<=95)&(s_>40))|((s_<95)&(v_>150)&(h_>=18)); planta=(planta&(zona>0)).astype(np.uint8)*255
    planta=cv2.morphologyEx(planta,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); planta=cv2.morphologyEx(planta,cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
    n,l,st,_=cv2.connectedComponentsWithStats(planta); 
    for i in range(1,n):
        if st[i,4]<60: planta[l==i]=0
    planta=cv2.morphologyEx(planta,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8)); cs,_=cv2.findContours(planta,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cv2.drawContours(planta,cs,-1,255,-1)
    alfa=cv2.GaussianBlur(planta,(0,0),.8).astype(np.float32)/255
    mc=cv2.GaussianBlur(cv2.dilate(casa,np.ones((3,3),np.uint8)),(0,0),1.1).astype(np.float32)/255*(1-alfa)
    r=poe(im,f,mc)
    x,y,w,h=640,188,320,276; r8=np.clip(r,0,255).astype(np.uint8)
    folha=np.vstack([r8[y:y+h,x:x+w],np.repeat((alfa[y:y+h,x:x+w]*255).astype(np.uint8)[...,None],3,2)])
    return {'x':x,'y':y,'w':w,'h':h,'folha':uri(folha,84)}
def uri(q,qual):
    return 'data:image/webp;base64,'+base64.b64encode(cv2.imencode('.webp',q,[cv2.IMWRITE_WEBP_QUALITY,qual])[1]).decode()
if __name__=='__main__':
    with ProcessPoolExecutor(4) as p: R=dict(zip(FONTE,p.map(faz,FONTE)))
    D={'home-'+n:{'baixo':uri(q,70)} for n,(_,q) in R.items()}; D['home-yard']['troca']=sem_casinha()
    json.dump(D,open(SAIDA,'w')); print(os.path.getsize(SAIDA),'bytes')

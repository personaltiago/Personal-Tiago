# Ficha de proporções -> bicho 3D. Cabeça medida na ilustração endireitada (origem no meio dos olhos, 1 = 100 px do adolescente);
# a escala da cabeça (s) é a unidade de medida do corpo inteiro. Eixos: x lado esquerdo do bicho, y para cima, z para a frente.
from monta import *
def rz(g): return rot(0,0,g)
ORD=['quadril','lombo','peito','pescoco','cabeca','mandibula','orelhaE','orelhaD','rabo1','rabo2','rabo3','rabo4','bracoE','antebracoE','maoE','bracoD','antebracoD','maoD','coxaE','canelaE','peE','dedosE','coxaD','canelaD','peD','dedosD']; IX={k:i for i,k in enumerate(ORD)}
PAI=dict(quadril=None,lombo='quadril',peito='lombo',pescoco='peito',cabeca='pescoco',mandibula='cabeca',orelha='cabeca',rabo1='quadril',rabo2='rabo1',rabo3='rabo2',rabo4='rabo3',braco='peito',antebraco='braco',mao='antebraco',coxa='quadril',canela='coxa',pe='canela',dedos='pe')
class Bicho: pass
def cria(nome,K):
    E=Bicho(); E.NOME=nome; E.ORD=ORD; s=K['s']; H=K['cab']; C=K['corpo']; O=E.O=V(*K['O']); OL=H['olho']; EO=rot(0,OL['yaw'],0); oc=V(*OL['c']); F=dict(cab=1.,corpo=1.,juba=1.,rabo=1.,halo=1.,perna=1.); F.update(K.get('pelo',{})); capi=K['especie']=='capybara'
    E.TRI=K.get('tri',(3000,2600)); E.DENS=1.45
    # ---------------- cabeça (em unidades de cabeça)
    or_=H['orelha']; oB=V(*or_['B']); oT=V(*or_['T']); oL=np.linalg.norm(oT-oB); oA=norm(oT-oB); oN=norm(V(*or_['N'])-oA*(V(*or_['N'])@oA)); oW=np.cross(oA,oN); oW=oW*np.sign(oW[0])
    def orelha(p):
        q=p-oB; t=q@oA; x=q@oW; z=q@oN; S_=t/oL
        if or_.get('redonda'):
            r=or_['w']; c=oL-r; e=np.sqrt((x/r)**2+((t-c)/r)**2+(z/or_['d'])**2+1e-9); fora=smin((e-1)*min(r,or_['d']),cone(q,oA*-.10,oA*c*.8,r*.62,r*.60),.06); dent=np.sqrt((x/(r*.74))**2+((t-c+.01)/(r*.76))**2+((z-or_['d']*1.05)/(or_['d']*1.05))**2+1e-9); dent=(dent-1)*or_['d']; return smax(fora,-dent,.022),dent
        sc=np.clip(S_,-.5,1.08); m=np.clip(1-sc,0,1); b=np.sqrt(np.clip(1-(np.clip(-sc,0,1)/.52)**2,0,1)); W=(or_['w']*m**or_['pw']*(1-.10*suave(.5,1,sc)))*b+.012; D=(or_['d']*m**.9)*b+.026
        fora=(np.sqrt((x/W)**2+(z/D)**2+1e-9)-1)*np.minimum(W,D); fora=smax(fora,t-oL,.05); fora=smax(fora,-.36-t,.05); dx=.034*m; Wi=np.maximum(W-.090,.004); Di=np.maximum(D-.01,.004); dent=(np.sqrt(((x-dx)/Wi)**2+((z-.115*m**.5-.025)/Di)**2+1e-9)-1)*np.minimum(Wi,Di); dent=smax(dent,t-oL*.90,.04); dent=smax(dent,.11*oL-t,.13); return smax(fora,-dent,.022),dent
    bo=H['boca']
    def boca2d(ax): return bo['y']-bo['bico']*suave(0,.06,ax)+bo['sobe']*np.clip(ax-bo['x0'],0,1)**1.25, bo['yb']+bo['a']*ax**2+bo['b']*np.clip(ax-bo['x1'],0,1)**3
    def prim(q,t):
        if t[0]=='e': return elip(q,t[1],t[2],*( [t[3]] if len(t)>3 else []))
        return cone(q,V(*t[1]),V(*t[2]),t[3],t[4])
    def cab(l,partes=False,orel=True): # l em unidades de cabeça
        q=espelho(l); d=None
        for k,G in H['massas']:
            g=None
            for kk,t in G: v=prim(q,t); g=v if g is None else smin(g,v,kk)
            d=g if d is None else smin(d,g,k)
        d=smin(d,np.linalg.norm(q-oc,axis=-1)-(OL['r']+.004),OL.get('k',.13)); e=(q-oc)@EO; ab_=np.clip(e[...,2]-np.sqrt(OL['r']**2-OL['ab'][0]**2)+.02,0,.4); den=np.where(e[...,0]<0,.030+1.15*ab_,.060+.35*ab_); furo=np.maximum((np.sqrt((e[...,0]/(OL['ab'][0]+.060+den))**2+(e[...,1]/(OL['ab'][1]+.050+.030*(e[...,1]>0)+.30*ab_))**2+1e-9)-1)*.17,-e[...,2]); d=smax(d,-furo,.016)
        ax=np.abs(q[...,0]); y,z=q[...,1],q[...,2]; c,b=boca2d(ax); cav=np.maximum((y-c)*.72,(b-y)*.72); cav=smax(cav,ax-bo['cx'],.015); cav=smax(cav,bo['z0']-z,.10); d=smax(d,-cav,.018)
        for n in H.get('narinas',[]): d=smax(d,-elip(q,n[0],n[1],n[2]),.030)
        if not orel: return d
        o,dent=orelha(q); d=smin(d,o,.09)
        return (d,dict(boca=cav,dentro=dent)) if partes else d
    E.cabeca=lambda p:cab(p/s)*s; E.CX_CAB=tuple(tuple(c*s for c in b) for b in H['caixa'])
    E.cab_aux=lambda p:{k:v*s for k,v in cab(p/s,True)[1].items()}; E.OLHO=dict(c=[float(c*s) for c in oc],r=OL['r']*s,yaw=OL['yaw'])
    # ---------------- corpo
    def pata(q,c,l,a,f,n=4):
        c=V(*c); d=elip(q,c+V(0,a*.96,-.03),(l*.90,a*1.02,f*.86)); g=None; xs=np.linspace(-1,1,n)*l*.70
        for i,x in enumerate(xs):
            fr=f*(.74 if abs(i-(n-1)/2)<1 else .56); d=smin(d,elip(q,c+V(x,a*.66,fr),(l*.285,a*.66,f*.40)),.026)
            e=(elip(q,c+V(x,a*.34,fr+f*.32),(l*.17,a*.30,f*.20)) if capi else cone(q,c+V(x,a*.84,fr+f*.325),c+V(x,a*.26,fr+f*.375),l*.105,l*.060)); g=e if g is None else np.minimum(g,e)
        return smax(d,-(q[...,1]-c[1]),.04),(g if K['especie']!='kitten' else g*0+1.)
    fr=C['frente']; tr=C['tras']; P={k:V(*v) for k,v in dict(ombro=fr['o'],cotovelo=fr['c'],punho=fr['p'],mao=fr['m'],anca=tr['q'],joelho=tr['j'],jarrete=tr['t'],dedo=tr['d'],pe=tr['m']).items()}
    RAB=curva(C['rabo'],60) if C.get('rabo') else None; RN=curva(C['rabo'],15) if C.get('rabo') else None; TG=norm(np.gradient(RAB,axis=0)) if RAB is not None else None
    def corpo(p,partes=False,esp=True):
        q=espelho(p) if esp else p; G={}
        for k in('peito','lombo','quadril'):
            g=None
            for t in C[k]: v=elip(q,*t); g=v if g is None else smin(g,v,.15)
            G[k]=g
        G['pescoco']=cone(q,V(*C['pescoco'][0]),V(*C['pescoco'][1]),*C['pescoco'][2:])
        if RAB is not None:
            r=np.interp(np.linspace(0,1,15),*C['rabo_r']); G['rabo1']=tubo(q,RN[:5],r[:5]); G['rabo2']=tubo(q,RN[4:8],r[4:8]); G['rabo3']=tubo(q,RN[7:11],r[7:11]); G['rabo4']=tubo(q,RN[10:],r[10:])
        a,b,c=fr['r']; G['braco']=cone(q,P['ombro'],P['cotovelo'],a,b); G['antebraco']=cone(q,P['cotovelo'],P['punho'],b*.99,c); m,g1=pata(q,P['mao'],*fr['pata']); G['mao']=m
        a,b,c=tr['r']; G['coxa']=smin(cone(q,P['anca'],P['joelho'],a,b),elip(q,*tr['musc']),.12); G['canela']=cone(q,P['joelho'],P['jarrete'],b*.98,c); G['pe']=cone(q,P['jarrete'],P['dedo'],c,c*1.10); h,g2=pata(q,P['pe'],*tr['pata']); G['dedos']=h
        KS=dict(peito=0,lombo=.30,quadril=.30,pescoco=.30,rabo1=.10,rabo2=.12,rabo3=.12,rabo4=.12,braco=.20,antebraco=.10,mao=.10,coxa=.20,canela=.10,pe=.08,dedos=.08); d=None
        for k,v in G.items(): d=v if d is None else smin(d,v,KS[k])
        gar=np.minimum(g1,g2); d=smin(d,gar,.008); return (d,G,gar) if partes else d
    E.corpo=corpo; E.CX_CORPO=C['caixa']; E.garras=lambda p:corpo(p,True)[2]
    J=dict(quadril=C['junta'][0],lombo=C['junta'][1],peito=C['junta'][2],pescoco=C['junta'][3],cabeca=C['junta'][4],mandibula=O+V(*H['queixo'])*s,braco=fr['o'],antebraco=fr['c'],mao=fr['p'],coxa=tr['q'],canela=tr['j'],pe=tr['t'],dedos=tr['d'])
    if RAB is not None: J.update(rabo1=RN[0],rabo2=RN[4],rabo3=RN[7],rabo4=RN[10])
    else:
        z=C['quadril'][0][0]; J.update({'rabo%d'%i:V(z[0],z[1],z[2]) for i in(1,2,3,4)})
    def ossos():
        L=[]
        for k in ORD:
            lado=k[-1] in 'ED' and k[:-1] in PAI; b=k[:-1] if lado else k; sg=-1 if lado and k[-1]=='D' else 1; pai=PAI[b]; pai=(pai+k[-1]) if (lado and pai and pai+k[-1] in IX) else pai; q=(O+V(oB[0],oB[1]+.04,oB[2])*s) if b=='orelha' else V(*J[b]); L.append((pai,V(q[0]*sg,q[1],q[2])))
        return L
    E.ossos=ossos
    def grupos(p):
        R={}; _,Ge,_=corpo(p,True,False); _,Gd,_=corpo(p*V(-1,1,1),True,False)
        for k in Ge:
            if k in IX: R[k]=Ge[k]
            else: R[k+'E']=Ge[k]; R[k+'D']=Gd[k]
        R['cabeca']=esfera(p,O+V(0,0,-.55)*s,.62*s); return R
    def pesos_corpo(p):
        G1=grupos(p); W=np.zeros((len(p),len(ORD)),F32); m=np.min(np.stack(list(G1.values())),0)
        for k,d in G1.items(): W[:,IX[k]]=np.exp(-np.maximum(d-m,0)/.085)
        return W
    E.pesos_corpo=pesos_corpo
    def orelha_t(l): return ((l*V(0,1,1)+np.abs(l)*V(1,0,0))-oB)@oA/oL
    def pesos_cab(p):
        l=p/s; W=np.zeros((len(p),len(ORD)),F32); x,y,z=np.abs(l[:,0]),l[:,1],l[:,2]; jc=H['corte']; corte=jc[0]+jc[1]*np.clip(x-jc[2],0,.3); j=1-suave(-.07,.03,y-corte); c_,b_=boca2d(np.minimum(x,bo['cx'])); c0,b0=boca2d(np.zeros(1,F32)); gp=np.clip((c_-b_)/(c0-b0),.10,1); gp=np.where(x>bo['cx'],gp*(1-suave(bo['cx'],bo['cx']+.26,x)),gp); fundo=suave(bo['yb']-.02,bo['yb']-.16,y); gp=gp*(1-fundo)+np.maximum(gp,1-suave(.10,.52,x))*fundo; j=j*suave(jc[3],jc[4],z)*gp; W[:,IX['mandibula']]=j; e=suave(-.02,.42,orelha_t(l))*(y>oB[1]-.3)*(1-j)
        for sg,k in((1,'orelhaE'),(-1,'orelhaD')): W[:,IX[k]]=e*(p[:,0]*sg>=0)
        W[:,IX['cabeca']]=np.clip(1-W.sum(1),0,1); return W
    E.pesos_cab=pesos_cab
    # ---------------- peças da cara
    def extras():
        L=[]
        if H.get('nariz'):
            Nz=H['nariz']; c=V(*Nz['c'])
            def nz(l):
                q=espelho(l)-c; d=smin(elip(q,(0,.018*Nz['k'],0),V(.135,.072,.080)*Nz['k']),elip(q,(0,-.045*Nz['k'],.008),V(.075*Nz.get('b',1),.055,.070)*Nz['k']),.06*Nz['k']); return smax(d,-elip(q,V(.062,-.004,.066)*Nz['k'],V(.030,.022,.030)*Nz['k'],rz(25)),.018*Nz['k'])
            k=Nz['k']*.24; v,t,n=meia(nz,((-k,c[1]-k*.75,c[2]-k*.75),(k,c[1]+k*.75,c[2]+k*.75)),.010*Nz['k'],200); L.append(('nariz',v*s,n,t,4,'cabeca'))
        li=H['lingua']; v,n,t=bola(li[0],1,10,li[1],rot(li[2],0,0)); k=v[t][:,:,0].min(1)>=-1e-5; v[:,0]=np.where(np.abs(v[:,0])<1e-5,0,v[:,0]); n[v[:,0]==0,0]=0; L.append(('lingua',v*s,n,t[k],1,'mandibula'))
        for c,r,os in H.get('dentes',[]): v,n,t=bola(c,1,5,r); L.append(('dente',v*s,n,t,2,os))
        v,n,t=calota(oc,OL['r']+.008,EO); L.append(('palpebra',v*s,n,t,5,'cabeca')); return L
    E.extras=extras; E.EIXO=EO
    # ---------------- pelo
    def do_olho(l): e=(np.stack([np.abs(l[:,0]),l[:,1],l[:,2]],1)-oc)@EO; return np.hypot(e[:,0]/(OL['ab'][0]+.05),e[:,1]/(OL['ab'][1]+.06))
    E.do_olho=do_olho
    def rabo_de(p): D=((p[:,None]-RAB[None])**2).sum(-1); return D.argmin(1)
    def regiao(p): # quanto de cada parte do corpo há no ponto
        G=corpo(p,True)[1]; m=np.min(np.stack(list(G.values())),0); w={k:np.exp(-np.maximum(d-m,0)/.07) for k,d in G.items()}; t=sum(w.values()); return {k:v/t for k,v in w.items()}
    foc=V(*H['focinho'])
    def pente(p,n,parte):
        d=np.zeros_like(p); h=parte==1; rab=np.zeros(len(p),F32); m=np.sign(p[:,0]+1e-9)[:,None]
        if h.any():
            l=((p-O)/s)[h]; x=np.abs(l[:,0]); r=norm(l-foc); b=suave(.45,.8,x)*suave(.35,.0,l[:,1]); r=r+V(0,0,-.35)+np.stack([0*b,-.42*b,0*b],1); e=(suave(-.12,.12,orelha_t(l))*suave(oB[1]-.17,oB[1]+.13,l[:,1])*suave(oB[0]-.55,oB[0]-.25,x))[:,None]; mm=m[h]; A=oA*np.concatenate([mm,mm*0+1,mm*0+1],1); d[h]=r*(1-e)+A*e
        b=~h
        if b.any():
            q=p[b]; R=regiao(q); x,y,z=q[:,0],q[:,1],q[:,2]; Z=0*x; nn=n[b]; zc=C['peito'][0][0][2]; cost=np.stack([Z,-.42+Z,-1+Z],1); fre=np.stack([.22*np.sign(x),-1+Z,.05+Z],1); k=suave(-.1,.55,nn[:,2]*(z>zc-.4))[:,None]; tor=cost*(1-k)+fre*k
            per=sum(R[a] for a in('braco','antebraco','coxa','canela','pe'))[:,None]; per=per*suave(-.02,.10,np.abs(x))[:,None]; pes=(R['mao']+R['dedos'])[:,None]; dd=tor*(1-per-pes)+np.stack([Z,-1+Z,-.12+Z],1)*per+np.stack([Z,-.45+Z,1+Z],1)*pes
            if RAB is not None: rb=sum(R['rabo%d'%i] for i in(1,2,3,4)); i=rabo_de(q); pt=suave(.86,1.,i/59.)[:,None]; conv=TG[i]-norm(q-RAB[i])*.45*pt; dd=np.where((rb>.5)[:,None],conv,dd); rab[b]=np.where(rb>.5,np.maximum(i/59.,.004),0)
            d[b]=dd
        return tang(n,d),rab
    E.pente=pente
    def curto(p,n,parte,aux):
        L=np.zeros(len(p),F32); h=parte==1
        if h.any():
            l=((p-O)/s)[h]; x,y,z=np.abs(l[:,0]),l[:,1],l[:,2]; f=.026+.030*suave(.35,1.0,np.hypot(x,(y+.1)*1.1))+.02*suave(-.1,-.7,z); f=f*suave(1.05,1.75,do_olho(l))*suave(.0,.10,aux[h][:,1])*np.where(aux[h][:,0]<.03,.15,1)
            if H.get('nariz'): f=f*suave(.12*H['nariz']['k'],.24*H['nariz']['k'],np.linalg.norm((l-V(*H['nariz']['c']))*V(1,1.25,1),axis=1))
            if capi: f=f*suave(.88,1.12,np.linalg.norm((l-V(*H['trufa'][0]))/V(*H['trufa'][1]),axis=1))
            f=np.where(orelha_t(l)>.15,np.minimum(f,.030),f); L[h]=f*F['cab']
        b=~h
        if b.any(): R=regiao(p[b]); per=R['antebraco']+R['canela']+R['pe']; pes=R['mao']+R['dedos']; rb=sum(R.get('rabo%d'%i,0) for i in(1,2,3,4)); L[b]=(.052*(1-per-pes-rb)+.038*per+.022*pes+.060*rb)*F['corpo']
        return L*np.where(aux[:,2]<.012,0,1)
    E.curto=curto; ya=C['altura']
    def mecha(p,parte,n=None):
        N=len(p); h=parte==1; L=np.zeros(N);W=np.zeros(N);S_=np.zeros(N);E_=np.zeros(N)
        if h.any():
            l=((p-O)/s)[h]; x,y,z=np.abs(l[:,0]),l[:,1],l[:,2]; r3=np.hypot(x,(y+.02)); boch=suave(.55,.92,x)*suave(.42,.15,y); atras=suave(-.40,-.95,z); topo=suave(.45,.80,y)*suave(.45,.2,x); lh=.13+.20*boch*F['juba']+.14*atras+.05*topo; wh=.085+.065*boch+.06*atras; sh=.05+.22*boch*F['juba']+.06*atras+.10*topo; eh=.085+.045*boch+.045*atras
            fc=(z>-.30)&(r3<.74); tira=fc|(do_olho(l)<1.62)|((y<bo['y']+.10)&(z>-.12)&(x<.42))|(cab(l,True)[1]['dentro']<.045); ot=orelha_t(l); el=(ot>.10)&(y>oB[1]-.05); lh=np.where(el,.13-.05*np.clip(ot,0,1),lh); wh=np.where(el,.065,wh); sh=np.where(el,.05,sh); eh=np.where(el,.075,eh); eh=np.where(tira|(ot>.92),0,eh)
            if capi: eh=np.where(np.linalg.norm((l-V(*H['trufa'][0]))/V(*H['trufa'][1]),axis=1)<1.25,0,np.where(el,0,eh))
            L[h],W[h],S_[h],E_[h]=lh*s*F['cab'],wh*s,sh,eh*s
        b=~h
        if b.any():
            q=p[b]; R=regiao(q); x,y,z=np.abs(q[:,0]),q[:,1],q[:,2]; zc,yc=C['peito'][0][0][2],C['peito'][0][0][1]; juba=suave(yc+.10,yc+.60,y)*suave(-1.0,-.30,z-zc); fren=suave(-.22,.12,z-zc)*suave(ya-.10,ya+.32,y)*suave(.66,.38,x*np.where(y>yc+.15,.75,1)); jp=np.maximum(juba,fren)*F['juba']; per=R['antebraco']+R['canela']+.5*R['coxa']+.4*R['braco']
            lc=(.24+.20*jp-.09*per)*F['corpo']; wc=(.112+.10*jp-.035*per)*(.86 if capi else 1); sc=.075+.17*jp-.02*per; ec=.122+.024*jp-.028*per; baixa=(R['mao']+R['dedos']+R['pe'])>.35; ec=np.where(baixa|(R['antebraco']>.45)&(z>P['cotovelo'][2]-.02),0,ec); ec=np.where(y<P['jarrete'][1]*.95,0,ec)
            if RAB is not None:
                rb=sum(R['rabo%d'%i] for i in(1,2,3,4))>.5; i=rabo_de(q)/59.; r=suave(.05,.35,i); pon=suave(.80,.97,i); fr_=F['rabo']; lc=np.where(rb,(.24+.40*r*fr_)*(1-.25*pon),lc); wc=np.where(rb,.13+.09*r*fr_,wc); sc=np.where(rb,(.10+.09*r)*(1-.75*pon),sc); ec=np.where(rb,.105+.03*r,ec)
            L[b],W[b],S_[b],E_[b]=lc,wc,sc,ec
        r=np.random.default_rng(1); j=lambda a:1+r.uniform(-a,a,N); return dict(L=L*j(.18),W=W*j(.15),sobe=S_*j(.3),volta=S_*.75*j(.3),esp=E_,vies=r.normal(0,.13,(N,3)),tipo=np.zeros(N))
    E.mecha=mecha
    def tufos():
        r=np.random.default_rng(4); Q=dict(p=[],n=[],a=[],L=[],W=[],sobe=[],volta=[],tipo=[],c=[]); f=cab
        def poe(p,n,a,L,W,sb,v,t,c=None):
            for i in range(len(p)): Q['p'].append(p[i]);Q['n'].append(n[i]);Q['a'].append(a[i]);Q['L'].append(L*r.uniform(.85,1.15)*s);Q['W'].append(W*r.uniform(.9,1.1)*s);Q['sobe'].append(sb);Q['volta'].append(v);Q['tipo'].append(t);Q['c'].append(p[i] if c is None else c)
        def linha(g0,g1,n,z,L,W,frente,cai,rx=.86,ry=.80,cy=.02):
            a=np.radians(np.linspace(g0,g1,n)+r.uniform(-2,2,n)); d=np.stack([np.cos(a)*rx,np.sin(a)*ry+cy,0*a],1).astype(F32); p,_=ate(f,np.array([(0,0,z)]*n,F32),d,1.7); k=np.linspace(0,1,n)
            for i in range(n): u=norm(d[i]); nn=norm(u*(1-frente)+V(0,0,1)*frente); aa=norm(u*frente-V(0,0,1)*(1-frente)+V(0,cai,0)); aa=norm(aa-nn*(aa@nn)); poe([O+(p[i]-u*.05)*s],[nn],[aa],L*(1-.22*abs(2*k[i]-1)**2),W,.06,.10,2)
        hl=F['halo']
        nh=lambda n:int(round(n/max(hl,.5)**.8)); wl=.215*hl**.8
        if hl>0: linha(8,-74,nh(10),-.84,.50*hl,wl,.62,-.38); linha(4,-72,nh(10),-.70,.50*hl,wl,.66,-.36); linha(0,-70,nh(10),-.57,.48*hl,wl,.70,-.34); linha(-6,-66,nh(9),-.44,.42*hl,wl*.92,.74,-.30)
        if not capi:
            for t_,u,L in[(.10,.385,.24),(.22,.345,.22),(.34,.300,.19),(.46,.245,.16)]: poe([O+(oB+oA*t_*oL+oW*u*or_['w']/.405)*s],[norm(oN+oW*.25)],[norm(oW*.75+V(0,-.35,0)+oA*.15)],L,.12,.05,.06,2)
            for u,t_,gx,L,W in[(-.27,.30,1.5,.27,.13),(-.28,.21,1.25,.33,.15),(-.285,.12,1.15,.36,.16),(-.28,.03,1.0,.36,.16),(-.25,-.05,.75,.34,.15),(-.17,-.10,.45,.31,.14),(-.07,-.12,.20,.27,.13),(.05,-.12,.0,.24,.12)]: poe([O+(oB+oA*t_+oW*u*or_['w']/.405+oN*.10)*s],[norm(oN*.9+oA*.1)],[oA*.55+oW*gx],L,W,.16,.16,1)
        yt=H['topo']
        for x0,z0,dx,L in[(.03,-.27,.02,.27),(.12,-.30,.20,.26),(.21,-.34,.42,.24),(.07,-.38,.10,.30),(.17,-.43,.35,.27),(.27,-.46,.70,.20)]:
            pp,g_=ate(f,[V(x0,.1,z0)],[V(0,1,0)],1.5); a=norm(V(dx,.62,-.62)); n=norm(g_[0]+V(0,.0,.55)); n=norm(n-a*(n@a)); poe(O+(pp-g_*.02)*s,[n],[a],L*yt**.7,.135*yt**.5,.10,.24,4)
        for x0,z0,dx,dz,L in[(.02,-.50,.00,-.20,.36),(.09,-.54,.26,-.32,.30),(.16,-.50,.62,-.30,.25),(.05,-.64,.12,-.45,.38),(.15,-.68,.45,-.50,.30),(.04,-.80,-.05,-.80,.32),(.17,-.82,.40,-.85,.27)]:
            pp,_=ate(f,[V(x0,.1,z0)],[V(0,1,0)],1.5); a=norm(V(dx,1,dz)); n=norm(V(.12,-dz*.9,1)); n=norm(n-a*(n@a)); poe(O+(pp-V(0,.05,0))*s,[n],[a],L*yt,.125*yt**.5,.10,.40,4)
        for b in H.get('bigodes',[]): poe([O+V(*b[0])*s],[norm(V(.2,.3,1))],[V(*b[1])],b[2]*1.15,.019,.10,.26,3)
        return {k:np.array(v,F32) for k,v in Q.items()}
    E.tufos=tufos; yp=C['peito'][0][0][1]; E.CLARO=ate(corpo,[V(0,yp+.05,C['peito'][0][0][2])],[V(.10,0,1)],1.6)[0][0]
    # contornos para vestir: cabeça em volta do centro do crânio (17 azimutes x 16 alturas) e pescoço/peito em volta do eixo do pescoço (17 x 24)
    import base64
    b64=lambda a,k:base64.b64encode(np.clip(np.round(a*k),0,255).astype('u1').tobytes()).decode(); cc=V(*H['massas'][0][1][0][1][1]); az=np.radians(np.linspace(0,180,17)); el=np.radians(np.linspace(-60,90,16)); A_,E_=np.meshgrid(az,el); d=np.stack([np.cos(E_)*np.sin(A_),np.sin(E_),np.cos(E_)*np.cos(A_)],-1).reshape(-1,3).astype(F32); pp,_=ate(lambda q:cab(q,orel=False),np.repeat(cc[None],len(d),0),d,1.9); mapa=np.linalg.norm(pp-cc,axis=1)
    n0,n1=V(*C['pescoco'][0]),V(*C['pescoco'][1]); ex=norm(n1-n0); fr_=V(0,-ex[2],ex[1])*-1; fr_=fr_*np.sign(fr_[2]); hs=np.linspace(-1.5,.8,24); A_,H_=np.meshgrid(az,hs); d=(np.sin(A_)[...,None]*V(1,0,0)+np.cos(A_)[...,None]*fr_).reshape(-1,3).astype(F32); o_=(n0+H_[...,None]*ex).reshape(-1,3).astype(F32); pp,_=ate(corpo,o_,d,1.5); cil=np.linalg.norm(pp-o_,axis=1)
    PLX=dict(cc=[float(c) for c in cc],cr=[float(c) for c in H['massas'][0][1][0][1][2]],mapaCab=b64(mapa,120),eixo=[[float(c) for c in n0],[float(c) for c in ex]],cil=b64(cil,150),orelha=dict(B=[float(c) for c in oB],T=[float(c) for c in oT],w=float(or_['w'])),peito=[float(c) for c in C['peito'][0][0]]+[float(c) for c in C['peito'][0][1]],lombo=[float(c) for c in C['lombo'][0][0]]+[float(c) for c in C['lombo'][0][1]],quadrilC=[float(c) for c in C['quadril'][0][0]]+[float(c) for c in C['quadril'][0][1]])
    E.META=dict(vest=PLX,s=s,especie=K['especie'],md=[float(c) for c in C['md']],mp=[float(c) for c in C['mp']],trufa=[list(map(float,c)) for c in H.get('trufa',((0,0,0),(1,1,1)))],oB=[float(c) for c in oB],pes=dict(frente=[float(c) for c in fr['m']],tras=[float(c) for c in tr['m']],mao=float(fr['pata'][2]),dedo=float(tr['pata'][2])),fundos=[[float(a) for a in C[k][0][0]]+[float(C[k][0][1][1])] for k in('peito','lombo','quadril')],barriga=float(min(t[0][1]-t[1][1] for k in('peito','lombo','quadril') for t in C[k][:1])),fase=dict(baby=0,teen=1,adult=2)[nome.split('/')[1]],pose=K.get('pose',{}),bocaP=[0,float(O[1]+(bo['y']-.02)*s),float(O[2]+(ate(cab,[V(0,bo['y']-.03,0)],[V(0,0,1)],1.4)[0][0][2]-.06)*s)],topoP=[0,float(O[1]+ate(cab,[V(0,.1,-.45)],[V(0,1,0)],1.5)[0][0][1]*s),float(O[2]-.45*s)],boca=float(bo['y']),nar=[float(c) for c in (H['narinas'][0][0] if H.get('narinas') else (9,9,9))],dy=float(bo['y']-dict(wolf=-.455,kitten=-.395,capybara=bo['y'])[K['especie']])); return E

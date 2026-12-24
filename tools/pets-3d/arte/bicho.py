# Ficha de proporções -> bicho 3D. Cabeça medida na ilustração endireitada (origem no meio dos olhos, 1 = 100 px do adolescente);
# a escala da cabeça (s) é a unidade de medida do corpo inteiro. Eixos: x lado esquerdo do bicho, y para cima, z para a frente.
from monta import *
def rz(g): return rot(0,0,g)
ORD=['quadril','lombo','peito','pescoco','cabeca','mandibula','orelhaE','orelhaD','rabo1','rabo2','rabo3','rabo4','bracoE','antebracoE','maoE','bracoD','antebracoD','maoD','coxaE','canelaE','peE','dedosE','coxaD','canelaD','peD','dedosD']; IX={k:i for i,k in enumerate(ORD)}
PAI=dict(quadril=None,lombo='quadril',peito='lombo',pescoco='peito',cabeca='pescoco',mandibula='cabeca',orelha='cabeca',rabo1='quadril',rabo2='rabo1',rabo3='rabo2',rabo4='rabo3',braco='peito',antebraco='braco',mao='antebraco',coxa='quadril',canela='coxa',pe='canela',dedos='pe')
class Bicho: pass
def cria(nome,K):
    E=Bicho(); E.LARGO=False; E.NOME=nome; E.ORD=ORD; s=K['s']; H=K['cab']; C=K['corpo']; O=E.O=V(*K['O']); OL=H['olho']; EO=rot(0,OL['yaw'],0); oc=V(*OL['c']); F=dict(cab=1.,corpo=1.,juba=1.,rabo=1.,halo=1.,perna=1.); F.update(K.get('pelo',{})); capi=K['especie']=='capybara'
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
    def labio(q): # altura da linha da boca e posição ao longo dela (0 no meio, 1 no canto)
        ss=np.arctan2(np.abs(q[...,0]),np.maximum(q[...,2]-bo['zc'],1e-3))/np.radians(bo['ang']); u=np.clip(ss,0,1.6)
        return bo['y']+bo['bico']*(1-suave(0,.20,u))-bo['desce']*np.sin(np.pi*np.clip(u/.72,0,1))+bo['sobe']*suave(.30,1.25,u),ss
    def vao(d,ss): return ((.034 if E.LARGO else bo.get('fio',.011))+.62*np.clip(-d-.022,0,.15))*np.sqrt(np.clip(1-ss*ss,0,1)) # meia abertura: mínima na pele, larga lá dentro
    def prim(q,t):
        if t[0]=='e': return elip(q,t[1],t[2],*( [t[3]] if len(t)>3 else []))
        if t[0]=='b': return caixa(q,*t[1:])
        return cone(q,V(*t[1]),V(*t[2]),t[3],t[4])
    def cab(l,partes=False,orel=True,lisa=False): # l em unidades de cabeça; lisa: sem buraco de olho, boca nem orelha
        q=espelho(l); d=None
        for k,G in H['massas']:
            g=None
            for kk,t in G: v=prim(q,t); g=v if g is None else smin(g,v,kk)
            d=g if d is None else smin(d,g,k)
        d=smin(d,np.linalg.norm(q-oc,axis=-1)-(OL['r']+.004),OL.get('k',.13))
        if lisa: return d
        e=(q-oc)@EO; ab_=np.clip(e[...,2]-np.sqrt(OL['r']**2-OL['ab'][0]**2)+.02,0,.4); ab_=np.minimum(ab_,.12); den=np.where(e[...,0]<0,.012+.25*ab_,.040+.35*ab_); furo=np.maximum((np.sqrt((e[...,0]/(OL['ab'][0]+.040+den))**2+(e[...,1]/(OL['ab'][1]+.040+.030*(e[...,1]>0)+.30*ab_))**2+1e-9)-1)*.17,-e[...,2]); d=smax(d,-furo,.016)
        yl,ss=labio(q); y,z=q[...,1],q[...,2]
        if H.get('filtro'): f0,f1,fp_=H['filtro']; d=smax(d,-np.maximum(np.maximum(np.abs(q[...,0])-.012,np.abs(y-(f0+f1)/2)-abs(f1-f0)/2),-d-fp_),.020)
        ab=vao(d,ss); cav=np.maximum(y-yl,yl-2*ab-y)*.85; cav=smax(cav,(ss-1)*.30,.01); cav=smax(cav,bo['z0']-z,.08); d=smax(d,-cav,.008)
        for n in H.get('narinas',[]): d=smax(d,-elip(q,n[0],n[1],n[2]),.030)
        if not orel: return d
        o,dent=orelha(q); d=smin(d,o,.09)
        return (d,dict(boca=cav,dentro=dent)) if partes else d
    E.cabeca=lambda p:cab(p/s)*s; E.cab_cheia=lambda p:cab(p/s,lisa=True)*s; E.CX_CAB=tuple(tuple(c*s for c in b) for b in H['caixa'])
    E.cab_aux=lambda p:{k:v*s for k,v in cab(p/s,True)[1].items()}; E.OLHO=dict(c=[float(c*s) for c in oc],r=OL['r']*s,yaw=OL['yaw'])
    # ---------------- corpo
    def pata(q,c,l,a,f,n=4):
        c=V(*c); d=elip(q,c+V(0,a*1.02,-.05),(l*.84,a*1.04,f*.80)); g=None; xs=np.linspace(-1,1,n)*l*.735
        for i,x in enumerate(xs):
            fr=f*(.74 if abs(i-(n-1)/2)<1 else .56); d=smin(d,elip(q,c+V(x,a*.74,fr),(l*.300,a*.74,f*.42)),.022)
            e=(elip(q,c+V(x,a*.40,fr+f*.33),(l*.19,a*.36,f*.17)) if capi else cone(q,c+V(x,a*.86,fr+f*.335),c+V(x,a*.24,fr+f*.405),l*.100,l*.066)); g=e if g is None else np.minimum(g,e)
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
        KS=dict(peito=0,lombo=.30,quadril=.30,pescoco=.30,rabo1=.10,rabo2=.12,rabo3=.12,rabo4=.12,braco=.20,antebraco=.10,mao=.10,coxa=.36 if capi else .20,canela=.10,pe=.08,dedos=.08); d=None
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
        # a pele e o pelo encostados na cabeça vão com ela (e, debaixo do queixo, com a mandíbula): a garganta não aparece dentro da boca aberta
        l=p-O; k_=suave(.34,.02,E.cab_cheia(l)/s)[:,None]; Wc=pesos_cab(l)
        for q in('orelhaE','orelhaD'): Wc[:,IX['cabeca']]+=Wc[:,IX[q]]; Wc[:,IX[q]]=0
        return W/W.sum(1,keepdims=True)*(1-k_)+Wc*k_
    E.pesos_corpo=pesos_corpo
    def orelha_t(l): return ((l*V(0,1,1)+np.abs(l)*V(1,0,0))-oB)@oA/oL
    def pesos_cab(p):
        l=p/s; W=np.zeros((len(p),len(ORD)),F32); x,y,z=np.abs(l[:,0]),l[:,1],l[:,2]; yl,ss=labio(l); ab=vao(cab(l,lisa=True),ss); lar=.006+.55*np.clip(ss-.97,0,.6); j=suave(lar,-lar,y-(yl-ab)); jz=H['queixo'][2]; j=j*suave(jz-.05,jz+.42,z); W[:,IX['mandibula']]=j; e=suave(-.02,.42,orelha_t(l))*(y>oB[1]-.3)*(1-j)
        for sg,k in((1,'orelhaE'),(-1,'orelhaD')): W[:,IX[k]]=e*(p[:,0]*sg>=0)
        W[:,IX['cabeca']]=np.clip(1-W.sum(1),0,1); return W
    E.pesos_cab=pesos_cab
    def fecha_labio(v): # a malha nasce com os lábios bem separados (não se fundem) e aqui eles encostam
        l=v/s; yl,ss=labio(l); g=np.sqrt(np.clip(1-ss*ss,0,1)); larg=.034-bo.get('fio',.011); W=pesos_cab(v)[:,IX['mandibula']]; topo=yl-2*.034*g; q=v.copy(); q[:,1]+=2*larg*g*W*np.exp(-np.clip(topo-l[:,1],0,9)/.15)*s; return q
    E.fecha_labio=fecha_labio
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
        ca=OL.get('casca',74); v,n,t=calota(oc,OL['r']+.006,EO,ca); u=norm(v-oc); an=np.degrees(np.arccos(np.clip(u@EO[:,2],-1,1))); r0=OL['r']+.006; rs=np.full(len(v),r0,F32); f=lambda q:cab(q,lisa=True)
        for _ in range(60): rs=rs-np.clip(f(oc+u*rs[:,None]),-.02,.02)
        rs=np.clip(rs,r0*.80,r0*1.9)+.003
        if 'casca' in OL: dg=np.arccos(np.clip(u@u.T,-1,1)); rs=(rs[None]+.60*dg).min(1).astype(F32)
        ai=np.degrees(np.arcsin(min(.95,max(OL['ab'])/OL['r']))); fora=suave(ai*.95,ai*1.45,an); r=r0+(np.maximum(r0,rs)-r0)*fora; r=r+(rs-r)*suave(ca-18,ca-2,an)
        if 'casca' in OL: q0=ai*1.45; me=q0+(ca-q0)*.42; r=np.where(an>q0,rs+.010-(.010+.045)*suave(q0,ca,an)-.004*(an>me),r)
        r=np.where(u[:,0]<-.05,np.minimum(r,(oc[0]-.012)/np.maximum(-u[:,0],.05)),r); v=(oc+u*r[:,None]).astype(F32); g=grad(f,v); k=suave(ai*.95,ai*1.7,an)[:,None]; n=norm(u*(1-k)+g*k); L.append(('palpebra',v*s,n,t,5,'cabeca')); return L
    E.extras=extras; E.EIXO=EO
    # ---------------- pelo
    def do_olho(l): e=(np.stack([np.abs(l[:,0]),l[:,1],l[:,2]],1)-oc)@EO; return np.hypot(e[:,0]/(OL['ab'][0]+.05),e[:,1]/(OL['ab'][1]+.06))
    E.do_olho=do_olho
    CR=float(np.linalg.norm(np.diff(RAB,axis=0),axis=1).sum()) if RAB is not None else 0.
    def rabo_de(p): D=((p[:,None]-RAB[None])**2).sum(-1); return D.argmin(1)
    def regiao(p): # quanto de cada parte do corpo há no ponto
        G=corpo(p,True)[1]; m=np.min(np.stack(list(G.values())),0); w={k:np.exp(-np.maximum(d-m,0)/.07) for k,d in G.items()}; t=sum(w.values()); return {k:v/t for k,v in w.items()}
    GO=dict(cB=0.,zb=.10,cai=.80,juba=1.,jlev=1.,cauda=1.,cL=1.,face=.0,L=.92,W=.150,lev=.050,gro=.030,z0=-.36,cab=1.,peito=1.,rabo=1.,junto=1.); GO.update(K.get('gomo',{}))
    foc=V(*H['focinho']); cc0,cr0=V(*H['massas'][0][1][0][1][1]),V(*H['massas'][0][1][0][1][2])
    def pente(p,n,parte):
        d=np.zeros_like(p); h=parte==1; rab=np.zeros(len(p),F32); m=np.sign(p[:,0]+1e-9)[:,None]
        if h.any():
            l=((p-O)/s)[h]; x=np.abs(l[:,0]); r=norm(l-foc); b=suave(.45,.8,x)*suave(.35,.0,l[:,1]); r=r+V(0,0,-.35)+np.stack([0*b,-.42*b,0*b],1)
            if GO.get('nuca'): kn=suave(.05,-.50,(l[:,2]-cc0[2])/cr0[2])[:,None]; r=norm(r)*(1-kn)+V(0,-1,-.10)*kn
            e=(suave(-.12,.12,orelha_t(l))*suave(oB[1]-.17,oB[1]+.13,l[:,1])*suave(oB[0]-.55,oB[0]-.25,x))[:,None]; mm=m[h]; A=oA*np.concatenate([mm,mm*0+1,mm*0+1],1); d[h]=r*(1-e)+A*e
        b=~h
        if b.any():
            q=p[b]; R=regiao(q); x,y,z=q[:,0],q[:,1],q[:,2]; Z=0*x; nn=n[b]; zc=C['peito'][0][0][2]; cost=np.stack([Z,-GO['cai']+Z,-1+Z],1); fre=np.stack([.22*np.sign(x),-1+Z,.05+Z],1); k=suave(-.1,.55,nn[:,2]*(z>zc-.4))[:,None]; tor=cost*(1-k)+fre*k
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
    # ---------------- gomos de pelo: tamanho, passo e altura por região
    E.pele=lambda p:smin(corpo(p),E.cabeca(p-O),.10); E.grad=lambda p:grad(E.pele,p); E.normal=lambda p,h:E.grad(p); E.sentido=lambda p,n,h:pente(p,n,h)[0]
    def gomo(p,h):
        N=len(p); L=np.zeros(N,F32); W=np.zeros(N,F32); lev=np.zeros(N,F32); gro=np.zeros(N,F32); dens=np.ones(N,F32); a=h==1
        if a.any():
            l=((p-O)/s)[a]; x,y,z=np.abs(l[:,0]),l[:,1],l[:,2]; tr=suave(GO['z0'],GO['z0']-.42,z); boch=suave(.30,-.25,y)*suave(.35,.62,x)
            rn=np.random.default_rng(5).uniform(-1,1,len(l)); gB=GO['cB']*boch; Lh=(.34+.46*tr*(.45+.55*boch)+.30*gB)*s*GO['cab']; Wh=(.070+.082*tr*(.45+.55*boch)+.050*gB)*s*GO['cab']; ot_=orelha_t(l); perto_o=(ot_>-.04)&(np.linalg.norm(np.stack([x,y,z],1)-oB-oA*(np.clip(ot_,0,1)*oL)[:,None],axis=1)<or_['w']*1.10+.06)&(y>oB[1]-.10); fora=(z>GO['z0']+GO['zb']*boch+.07*rn)|perto_o|(do_olho(l)<1.80)|(y<bo['y']-.10)
            if GO.get('fcab') is not None:
                fora=fora|True
                if GO.get('nuca'): # escamas também atrás da cabeça: comprimento, largura, altura da ponta (unidades de cabeça) e onde começam
                    nL,nW,nl,nz=GO['nuca']; fora=(z>nz+.05*rn)|perto_o|(y>cc0[1]+cr0[1]*.93)|(E.corpo(p[a])<.03); Lh=nL*s*(1+0*z); Wh=nW*s*(1+0*z); tr=(nl/.050-.6)*(1+0*z)
            L[a],W[a]=Lh,np.where(fora,0,Wh); lev[a]=(.030+.050*tr)*s; gro[a]=.20*Wh
        b=~a
        if b.any():
            q=p[b]; R=regiao(q); n=grad(corpo,q); x,y,z=np.abs(q[:,0]),q[:,1],q[:,2]; per=R['antebraco']+R['canela']+R['pe']+R['mao']+R['dedos']; coxa=R['coxa']+R['braco']; rb=sum(R.get('rabo%d'%i,0) for i in(1,2,3,4)); zc=C['peito'][0][0][2]
            fren=suave(-.15,.30,n[:,2])*suave(zc-.10,zc+.25,z); baixo=suave(-.25,-.62,n[:,1]); alto=suave(ya+.05,ya+.75,y); k=.78+.22*alto; k=k*(1-.25*coxa); yc=C['peito'][0][0][1]; jb=np.maximum(suave(yc-.10,yc+.45,y)*suave(-.95,-.25,z-zc),fren*suave(ya-.1,ya+.5,y))*(rb<.4)
            Lb=GO['L']*k*(1-.10*fren)*(1+(GO['juba']-1)*jb); Wb=GO['W']*k*(1-.14*fren)*(GO['peito']*fren+1-fren)*(1+(GO['juba']-1)*jb); lb=GO['lev']*(1+.5*fren)*(1+(GO['jlev']-1)*jb); fora=(per>.30)|(baixo>.5)|(y<ya*.80)|(E.cabeca(q-O)<.02)|((coxa>.55)&(x<.30)&(y<ya*1.15))|((coxa>.22)&(coxa<.80)&(y<ya*1.45)&(np.abs(n[:,0])<.75)&(n[:,1]<.1))
            if RAB is not None: i=rabo_de(q)/59.; rr=np.interp(i,*C['rabo_r']); pt=suave(.99,.80,i); r_=(rb>.5); Lb=np.where(r_,GO['L']*GO['cauda']*GO['cL']*(.55+.45*suave(.05,.35,i))*(.55+.45*pt),Lb); Wb=np.where(r_,np.minimum(GO['W']*GO['cauda'],rr*.62)*(.60+.40*pt),Wb); lb=np.where(r_,GO['lev']*GO['cauda']*(1.5*suave(.95,.60,i)+.05),lb); resta=(1-i)*CR+.10; Lb=np.where(r_,np.minimum(Lb,resta),Lb); Wb=np.where(r_,np.minimum(Wb,Lb*.30),Wb); fora=np.where(r_,(i<.04)|(i>.90)|(GO['cauda']<=0),fora)
            if GO.get('fpesc'): e_=E.eixo_pesc; fora=fora|((((q-e_[0])@e_[1])>GO['hmin'])&(rb<.3))
            if GO.get('flanco',1)==0: fora=fora|(rb<.5)
            L[b],W[b],lev[b],gro[b]=Lb,np.where(fora,0,Wb),lb,GO['gro']*Wb/GO['W']
        return dict(L=L,W=W,pl=L*.40/GO['junto'],pw=W*1.50/GO['junto'],lev=lev,gro=gro,dens=dens,ordem=np.zeros(N))
    E.gomo=gomo
    def fileiras(): # raízes escolhidas em anéis: na cabeça em volta do eixo do rosto, no corpo em volta do pescoço
        r=np.random.default_rng(17); Q=[]
        for k,(z0,tomba,a0,a1,n,L_,W_,lv,*m) in enumerate(GO.get('fcab',[])): # ângulos: 90 topo, 0 lado, -90 queixo; meia volta espelhada com sorteio próprio
            yc=m[0] if m else -.10
            for sg in(1,-1):
                for i in range(n):
                    a=np.radians(a0+(a1-a0)*(i+.5*(k%2)*(1 if n>1 else 0)+r.uniform(-.16,.16))/max(n-1,1)); u=V(np.cos(a),np.sin(a),0); u=u/np.linalg.norm(u); z=z0-tomba*np.sin(a)+r.uniform(-.03,.03); g=r.uniform(.88,1.12)
                    if u[0]<0.02 and sg<0: continue
                    q,_=ate(lambda x:cab(x,orel=False),[V(0,yc,z)],[u],1.6); t_=float(orelha_t(q)[0]); perto=t_>-.10 and np.linalg.norm(q[0]-oB-oA*np.clip(t_,0,1)*oL)<or_['w']*1.05+.10
                    if perto: continue
                    Q.append((q[0]*V(sg,1,1)*s+O,1,L_*g*s,W_*r.uniform(.90,1.10)*s,lv*s))
        n0=V(*C['pescoco'][0]); e=norm(V(*C['pescoco'][1])-n0); f_=V(0,-e[2],e[1]); f_=f_*np.sign(f_[2])
        for k,(h_,a0,n,L_,W_,lv) in enumerate(GO.get('fpesc',[])): # ângulos: 0 frente, 180 nuca; a0 = até onde vai para cada lado
            cheio=a0>=180; m_=n
            for i in range(m_):
                a=np.radians((-a0+2*a0*(i+.5*(k%2)+r.uniform(-.14,.14))/(m_ if cheio else m_-1))); u=norm(V(1,0,0)*np.sin(a)+f_*np.cos(a)); q,_=ate(corpo,[n0+e*(h_+r.uniform(-.04,.04))],[u],1.9); g=r.uniform(.88,1.12); Q.append((q[0],0,L_*g,W_*r.uniform(.90,1.10),lv))
        if not Q: return None
        p=np.array([q[0] for q in Q],F32); h=np.array([q[1] for q in Q]); return dict(p=p,parte=h,L=np.array([q[2] for q in Q],F32),W=np.array([q[3] for q in Q],F32),lev=np.array([q[4] for q in Q],F32))
    E.fileiras=fileiras; E.eixo_pesc=(V(*C['pescoco'][0]),norm(V(*C['pescoco'][1])-V(*C['pescoco'][0]))); E.GO=GO
    def tufos():
        Q=orelhudos(); r=np.random.default_rng(31)
        for z,a,L_,W_,ab,*m in GO.get('fora',[]): # tufos soltos do rosto: altura em z, ângulo, tamanho, abertura para fora
            for sg in(1,-1):
                a_=np.radians(a+r.uniform(-4,4)); u=V(np.cos(a_),np.sin(a_),0); q,_=ate(lambda x:cab(x,orel=False),[V(0,m[0] if m else -.10,z+r.uniform(-.02,.02))],[u],1.6); g=grad(lambda x:cab(x,orel=False),q)[0]; d_=u*ab+V(0,-.22 if a<60 else .1,-1+ab*.5); f_=lambda v:v*V(sg,1,1); k=r.uniform(.88,1.12)
                Q.append((O+f_(q[0]-g*.10-norm(d_)*.13)*s,f_(g),f_(d_),(L_+.13)*k*s,W_*s,.02*s,0))
        for x0,z0,L_,W_,ix_,iz_ in GO.get('topete',[]): # posição no alto, tamanho e para onde a ponta cai (x, z)
            q,_=ate(lambda x:cab(x,orel=False),[V(x0,.2,z0)],[V(0,1,0)],1.6); d_=norm(V(ix_,1,iz_)); n_=norm(V(-ix_*.3,.25,1)); Q.append((O+(q[0]-d_*.10)*s,n_,d_,(L_+.10)*s*r.uniform(.94,1.06),W_*s,-.10*s,0))
        if RAB is not None and GO['cauda']>0:
            for i0,n_,L_ in((49,6,.62),(53,5,.46)):
                c=RAB[i0]; t=TG[i0]; rr=float(np.interp(i0/59.,*C['rabo_r'])); a_=norm(np.cross(t,V(1,0,0))); b_=np.cross(t,a_); alvo_=RAB[-1]+TG[-1]*.16
                for k in range(n_): w=2*np.pi*(k+.5*(i0>50))/n_; o_=a_*np.cos(w)+b_*np.sin(w); p_=c+o_*rr*.92; dd_=norm(alvo_-p_); Q.append((p_,norm(o_-dd_*float(o_@dd_)),dd_,float(np.linalg.norm(alvo_-p_))*r.uniform(.92,1.10),rr*.72,.02,0,0))
        return Q
    def orelhudos(): # pelo claro dentro da orelha: nasce na borda de dentro e aponta para cima e para fora
        if or_.get('redonda') or not GO.get('tufo',1): return []
        r=np.random.default_rng(21); Q=[]; w=or_['w']
        for sg in(1,-1):
            for u,t_,gx,L_,W_ in[(-.60,.40,1.15,.30,.062),(-.66,.31,1.05,.38,.074),(-.68,.21,1.00,.44,.080),(-.66,.11,.90,.46,.082),(-.52,.03,.70,.44,.080),(-.34,-.01,.45,.38,.074),(-.14,-.02,.20,.32,.068)]:
                g=r.uniform(-.12,.12); b_=oB+oA*(t_*oL)+oW*(u*w*(1-t_)**.7)+oN*(.075+.02*r.random()); d_=oA*(.62+g)+oW*gx; f_=lambda v:(V(sg,1,1)*v); Q.append((O+f_(b_)*s,norm(f_(oN*.9+oW*.25)),f_(d_),L_*w/.42*s*r.uniform(.88,1.12),W_*w/.42*s,.085*s,7))
        return Q
    E.tufos=tufos
    def bigodes():
        P=[]
        for b in H.get('bigodes',[]):
            a=V(*b[0]); u=norm(V(*b[1])); t=np.linspace(0,1,7)[:,None]; P.append((a+u*b[2]*t+V(0,-.16,-.10)*b[2]*t**2)*s+O)
        return P
    E.bigodes=bigodes; yp=C['peito'][0][0][1]; E.CLARO=ate(corpo,[V(0,yp+.05,C['peito'][0][0][2])],[V(.10,0,1)],1.6)[0][0]
    # contornos para vestir: cabeça em volta do centro do crânio (17 azimutes x 16 alturas) e pescoço/peito em volta do eixo do pescoço (17 x 24)
    import base64
    b64=lambda a,k:base64.b64encode(np.clip(np.round(a*k),0,255).astype('u1').tobytes()).decode(); cc=V(*H['massas'][0][1][0][1][1]); az=np.radians(np.linspace(0,180,17)); el=np.radians(np.linspace(-60,90,16)); A_,E_=np.meshgrid(az,el); d=np.stack([np.cos(E_)*np.sin(A_),np.sin(E_),np.cos(E_)*np.cos(A_)],-1).reshape(-1,3).astype(F32); pp,_=ate(lambda q:cab(q,orel=False),np.repeat(cc[None],len(d),0),d,1.9); mapa=np.linalg.norm(pp-cc,axis=1)
    n0,n1=V(*C['pescoco'][0]),V(*C['pescoco'][1]); ex=norm(n1-n0); fr_=V(0,-ex[2],ex[1])*-1; fr_=fr_*np.sign(fr_[2]); hs=np.linspace(-1.5,.8,24); A_,H_=np.meshgrid(az,hs); d=(np.sin(A_)[...,None]*V(1,0,0)+np.cos(A_)[...,None]*fr_).reshape(-1,3).astype(F32); o_=(n0+H_[...,None]*ex).reshape(-1,3).astype(F32); pp,_=ate(corpo,o_,d,1.5); cil=np.linalg.norm(pp-o_,axis=1)
    PLX=dict(cc=[float(c) for c in cc],cr=[float(c) for c in H['massas'][0][1][0][1][2]],mapaCab=b64(mapa,120),eixo=[[float(c) for c in n0],[float(c) for c in ex]],cil=b64(cil,150),orelha=dict(B=[float(c) for c in oB],T=[float(c) for c in oT],w=float(or_['w'])),peito=[float(c) for c in C['peito'][0][0]]+[float(c) for c in C['peito'][0][1]],lombo=[float(c) for c in C['lombo'][0][0]]+[float(c) for c in C['lombo'][0][1]],quadrilC=[float(c) for c in C['quadril'][0][0]]+[float(c) for c in C['quadril'][0][1]])
    E.META=dict(vest=PLX,s=s,especie=K['especie'],md=[float(c) for c in C['md']],mp=[float(c) for c in C['mp']],trufa=[list(map(float,c)) for c in H.get('trufa',((0,0,0),(1,1,1)))],oB=[float(c) for c in oB],pes=dict(frente=[float(c) for c in fr['m']],tras=[float(c) for c in tr['m']],mao=float(fr['pata'][2]),dedo=float(tr['pata'][2])),fundos=[[float(a) for a in C[k][0][0]]+[float(C[k][0][1][1])] for k in('peito','lombo','quadril')],barriga=float(min(t[0][1]-t[1][1] for k in('peito','lombo','quadril') for t in C[k][:1])),fase=dict(baby=0,teen=1,adult=2)[nome.split('/')[1]],pose=K.get('pose',{}),bocaP=[0,float(O[1]+(bo['y']-.02)*s),float(O[2]+(ate(cab,[V(0,bo['y']-.03,0)],[V(0,0,1)],1.4)[0][0][2]-.06)*s)],topoP=[0,float(O[1]+ate(cab,[V(0,.1,-.45)],[V(0,1,0)],1.5)[0][0][1]*s),float(O[2]-.45*s)],boca=float(bo['y']),labio=[float(bo[k]) for k in('y','bico','desce','sobe','zc','ang')],filtro=[float(v) for v in H.get('filtro',(9,9,0))],nar=[float(c) for c in (H['narinas'][0][0] if H.get('narinas') else (9,9,9))],dy=0.); return E

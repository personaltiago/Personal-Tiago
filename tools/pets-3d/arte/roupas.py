# Figuras das roupas (loja e cartão da tela inicial): as peças novas, no mesmo estilo e na mesma luz das antigas, e a máscara do pano de todas, que é o que deixa trocar a cor sem manchar o resto.
#   python arte/roupas.py mascara band,cap,beanie f,c,p     (Blender: pip install bpy)
#   python arte/roupas.py figura straw,glasses f,c,p 448 64
# Saem em arte/tmp/render; quem junta e grava dados/figuras.json é arte/embala.py. As peças antigas são as de tools/pet-jogavel/arte/acessorios.py, sem cópia: daqui só sai a máscara delas.
import os, sys, json
AQUI=os.path.dirname(os.path.abspath(__file__)); VELHA=os.path.join(AQUI,'../../pet-jogavel/arte'); sys.path.insert(0,VELHA)
modo=sys.argv[1]; QUAIS=sys.argv[2].split(','); VISTAS=sys.argv[3].split(','); PX=int(sys.argv[4]) if len(sys.argv)>4 else 448; AM=int(sys.argv[5]) if len(sys.argv)>5 else 64
fonte=open(os.path.join(VELHA,'acessorios.py'),encoding='utf8').read(); fonte=fonte[:fonte.index('F=dict(faixa')].replace('os.path.abspath(__file__)','os.path.abspath(VELHA_)')
VELHA_=os.path.join(VELHA,'acessorios.py'); sys.argv=['x','x','f']; EU=(PX,AM); exec(compile(fonte,VELHA_,'exec'),globals()); PX,AM=EU
import base; base.SAIDA=os.path.join(AQUI,'tmp/render')+'/'; os.makedirs(base.SAIDA,exist_ok=True)
VELHAS={'band':'faixa','cap':'bone','beanie':'gorro','bow':'laco','bandana':'bandana','bowtie':'gravata'}
def tela(nome,a,cor=True): # figura feita aqui mesmo, para servir de tecido
    import numpy as np
    h,w=a.shape[:2]; im=bpy.data.images.new(nome,w,h,alpha=False,float_buffer=False); im.colorspace_settings.name='sRGB' if cor else 'Non-Color'; q=np.ones((h,w,4),'f'); q[...,:3]=a if a.ndim==3 else a[...,None]; im.pixels.foreach_set(q[::-1].ravel()); im.pack(); return im
def trama(m,im): t=m.nt.nodes.new('ShaderNodeTexImage'); t.image=im; c=m.nt.nodes.new('ShaderNodeUVMap'); m.nt.links.new(c.outputs[0],t.inputs[0]); return t.outputs[0]
def uvg(o,nu,nv,ru,rv): # uv de uma grade: u ao longo, v em volta
    l=o.data.uv_layers.new(name='uv')
    for p in o.data.polygons:
        i,j=divmod(p.index,nv)
        for li,(a,b) in zip(p.loop_indices,((0,0),(1,0),(1,1),(0,1))): l.data[li].uv=((i+a)/nu*ru,(j+b)/nv*rv)
    return o
def palha(): # trança de palha: fileiras de fios deitados, cada uma para um lado
    import numpy as np
    n=256; Y,X=np.mgrid[0:n,0:n]/n; r=np.random.default_rng(3); fila=np.floor(Y*2); v=(Y*2)%1; s=np.where(fila%2==0,1,-1); k=X*4+s*(v-.5)*1.1; f=k%1; i=(np.floor(k)%4+fila*4).astype(int); alto=np.sqrt(np.clip(1-(2*f-1)**2,0,1))*np.clip(1-np.abs(2*v-1)**5,0,1); fio=.5+.5*np.sin(f*21); tom=r.uniform(.86,1.06,8)[i]; c=np.array([.97,.76,.45])*(.64+.40*alto+.04*fio)[...,None]*tom[...,None]; return np.clip(c,0,1),alto*.9+.1*fio
def malhaT(): # ponto de tricô: colunas de "v"
    import numpy as np
    n=128; Y,X=np.mgrid[0:n,0:n]/n; lado=np.abs(2*X-1); k=(Y*2+lado*.62)%1; return np.sqrt(np.clip(1-(2*k-1)**2,0,1))*np.clip(1-np.abs(2*lado-1)**3,0,1)
def tricota(nome,cor,forca=.85): m=Mat(nome,cor,.95,Sheen_Weight=.45,Sheen_Roughness=.5); m.relevo(trama(m,tela(nome,malhaT(),False)),forca,.030); m.relevo(m.ruido(120,2),.15,.006); return m
def chapeu(R): # de palha: copa baixa de topo chato, aba larga com leve onda, fita larga
    cor,alto=palha(); m=Mat('pa','#d9b36a',.72,Sheen_Weight=.15); m.cor(trama(m,tela('pa',cor))); m.relevo(trama(m,tela('pah',alto,False)),.8,.020); rx,ry=.50*R[0],.54*R[1]; z0=R[2]*.93; H=.36
    bruto=[(.05,H+.012),(.55,H+.012),(.80,H-.004),(.93,H-.045),(.985,H-.11),(1.0,H*.55),(1.03,.05),(1.06,.012),(1.14,-.004),(1.50,.004),(1.86,.022),(1.93,.030)]; perfil=[]
    for i in range(len(bruto)-1): # cantos macios
        a,b,c,e=(bruto[min(max(i+k,0),len(bruto)-1)] for k in(-1,0,1,2))
        for t in(0,.25,.5,.75): perfil.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-e[j])*t*t+(3*b[j]-a[j]-3*c[j]+e[j])*t**3) for j in(0,1)))
    perfil.append(bruto[-1]); d=[0]
    for a,b in zip(perfil,perfil[1:]): d.append(d[-1]+math.hypot((b[0]-a[0])*.5,b[1]-a[1]))
    def no(s): # ponto do perfil a uma distância s do centro do topo
        s*=d[-1]; k=next((i for i in range(1,len(d)) if d[i]>=s),len(d)-1); t=(s-d[k-1])/(d[k]-d[k-1]); a,b=perfil[k-1],perfil[k]; return mix(a[0],b[0],t),mix(a[1],b[1],t)
    def f(u,v,e=0):
        az=u*2*math.pi; r,z=no(v); q=max(0,r-1.06); return Vector((rx*(r+e)*math.sin(az),-ry*(r+e)*math.cos(az),z0+z-.045*math.cos(az)*r-q*(.10*math.cos(az)**2+.05*math.cos(az)-.06*math.sin(az)**2)+.018*q*math.sin(az*3+.8)))
    uvg(grade(f,144,72,m,fecha_u=True,espessura=.022),144,72,30,9)
    P(tubo([f(i/96,1) for i in range(96)],.024,m,True)); P(esfera((0,0,z0+H+.004),.045*rx/.5,m,(1,1,.25)))
    fi=tecido('fi','#b3242b','#a01f26',150,.14,.62)
    def g(u,v): az=u*2*math.pi; z=mix(.020,.155,v); r=1.045-.030*v+.012*math.sin(v*math.pi); return Vector((rx*r*math.sin(az),-ry*r*math.cos(az),z0+z-.045*math.cos(az)))
    grade(g,120,8,fi,fecha_u=True,espessura=.012)
    a0=math.radians(52); c=Vector((rx*1.06*math.sin(a0),-ry*1.06*math.cos(a0),z0+.088-.045*math.cos(a0))); t=Vector((math.cos(a0)*rx,math.sin(a0)*ry,0)).normalized(); n=Vector((math.sin(a0),-math.cos(a0),0)) # laço chato, ao lado
    for s in(-1,1):
        def l(u,v,s=s): ab=u; w=mix(.036,.090,ab**.7)*(1-.12*ab**6); q=c+t*(s*(.02+.175*ab))+n*(.018+.030*math.sin(ab*math.pi)+.010*math.cos(v*math.pi*4)*(1-ab)); q.z+=(v-.5)*2*w+.010*s*ab; return q
        grade(l,16,10,fi,sub=1,espessura=.014)
    P(esfera(c+n*.030,.036,fi,(.85,.85,1.15)))
def redondo(R): # óculos redondos de aro fino dourado
    o=ouro(); vi=Mat('vi','#ffffff',.02,Coat_Weight=1); vi.b.inputs['Alpha'].default_value=.10; d=.50 if R[0]>.9 else .52; L=.300 if R[0]>.9 else .268; prof=lambda x:-(R[1]*1.02*math.sqrt(max(0,1-(x/1.32)**2)))-.02
    for s in(-1,1):
        cx=s*d; P(tubo([(cx+L*math.cos(a),prof(cx+L*math.cos(a))-.02,L*math.sin(a)) for a in [2*math.pi*i/64 for i in range(64)]],.026,o,True)); q=Vector((cx,prof(cx)-.02,0))
        grade(lambda u,v,cx=cx:Vector((cx+L*v*math.cos(2*math.pi*u),prof(cx+L*v*math.cos(2*math.pi*u))-.025-.03*(1-v*v),L*v*math.sin(2*math.pi*u))),64,6,vi,fecha_u=True)
        x=d+L*1.0; P(tubo([(s*x,prof(x)-.02,.03),(s*(x+.05),prof(x+.05)+.02,.055),(s*1.06,-.10,.06),(s*1.05,.10,.05)] if VI!='p' else [(s*x,prof(x)-.02,.03),(s*(x+.05),prof(x+.05)+.04,.055),(s*(x+.09),prof(x+.09)+.18,.07)],.020,o)); P(esfera((s*(x+.012),prof(x)-.03,.035),.034,o))
    P(tubo([(-(d-L)-.0,prof(d-L)-.02,.05),(-.10,prof(.10)-.055,.115),(0,prof(0)-.065,.128),(.10,prof(.10)-.055,.115),((d-L),prof(d-L)-.02,.05)],.022,o))
def cachecol(R): # três voltas de tricô e duas pontas com franja
    m=tricota('cl','#1f8f95'); b=tricota('cb','#efe7d8')
    def volta(U,V,i): # um gomo do rolo
        a=mix(-1.52,1.52,U); t=2*math.pi*V; tw=a*1.25+i*2*math.pi/3; r=.155*(1+.05*math.sin(a*5+i*2)); c=Vector((.0,.105*math.cos(tw),.105*math.sin(tw)*1.15)); k=.99+c.y+r*math.cos(t)*.92; y=.64+c.y+r*math.cos(t)*.92; return Vector((k*math.sin(a),-y*math.cos(a)-.02,.32*(a/1.4)**2+c.z+r*math.sin(t)))
    for i in range(3): uvg(grade(lambda u,v,i=i:volta(u,v,i),110,24,m),110,24,34,9)
    for x0,L,gi,fr in((.20,.72,.10,.045),(-.075,.50,-.16,0)): # pontas
        def pt(u,v,e=0): z=-.10-L*u; w=.145*(1+.05*math.sin(u*6)); a=v*2*math.pi; q=math.copysign(abs(math.cos(a))**.5,math.cos(a))*w; h=math.copysign(abs(math.sin(a))**.8,math.sin(a))*.038; return Vector((x0+gi*u+q*math.cos(gi),-.70-fr-.16*min(1,u*L/.22)-h+.018*math.sin(q*16+u*4),z+q*math.sin(gi)))
        n=int(40*L/.72); o=uvg(grade(pt,n,28,m),n,28,14*L/.72,8); o.data.materials.append(b.m)
        for p in o.data.polygons:
            k=(p.index//28+.5)/n*L; f=L-k
            if .060<f<.105 or .150<f<.195: p.material_index=1
        for j in range(9): # franja
            v=.5*(j+.5)/9; p=pt(1,v); w=pt(1,v)-pt(.9,v); w.normalize(); q=p+w*.02+Vector((0,.02,0)); P(tubo([q-w*.05,q+w*.05,q+w*(.125+.012*math.sin(j*2.3))+Vector((.012*math.sin(j*1.7),0,0))],.0155,m,raios=[1,.95,.75]))
F={k:globals()[v] for k,v in VELHAS.items()}; F.update(straw=chapeu,glasses=redondo,scarf=cachecol); PESCOCO={'bandana','bowtie','medal','scarf'}
# na máscara, por nome do material: vermelho = pano, que recebe a cor; verde = desenho ou vivo, que escurece ou clareia para não sumir; preto = fica como está. Estampa: a figura dela diz o que é desenho
PANO={'band':{'t'},'cap':{'az','bo'},'beanie':{'la','lz'},'bow':{'l'},'bandana':{'bd','bd2'},'bowtie':{'gv','gc'},'straw':{'fi'},'scarf':{'cl'}}; RISCO={'cap':{'bo'},'beanie':{'lb','lz'}}; ESTAMPA={'bandana':{'bd','bd2'},'bowtie':{'gv'}}
def mascara(q):
    sc=bpy.context.scene; sc.view_settings.view_transform='Raw'; sc.cycles.use_denoising=False; sc.cycles.samples=24; sc.cycles.max_bounces=0
    for o in list(bpy.data.objects):
        if o.is_shadow_catcher: o.is_shadow_catcher=False; o.is_holdout=True # a cabeça continua na frente do que fica atrás dela
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt=m.node_tree; b=nt.nodes.get('Principled BSDF'); saida=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0]; e=nt.nodes.new('ShaderNodeEmission'); n=m.name.split('.')[0]; p=n in PANO.get(q,()); r=n in RISCO.get(q,())
        cor=nt.nodes.new('ShaderNodeCombineColor')
        if n in ESTAMPA.get(q,()): # figura do tecido: o fundo é o mais escuro; o desenho, o claro
            de=b.inputs['Base Color'].links[0].from_socket; h=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(de,h.inputs[0]); f=nt.nodes.new('ShaderNodeMapRange'); nt.links.new(h.outputs[1],f.inputs[0]); f.inputs[1].default_value=.10; f.inputs[2].default_value=.60; i=nt.nodes.new('ShaderNodeMath'); i.operation='SUBTRACT'; i.inputs[0].default_value=1; nt.links.new(f.outputs[0],i.inputs[1]); nt.links.new(i.outputs[0],cor.inputs[0]); nt.links.new(f.outputs[0],cor.inputs[1])
        elif q=='beanie' and n=='lz': # listras claras dentro do mesmo material: a cor base diz quais são
            de=b.inputs['Base Color'].links[0].from_socket; h=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(de,h.inputs[0]); f=nt.nodes.new('ShaderNodeMapRange'); nt.links.new(h.outputs[2],f.inputs[0]); f.inputs[1].default_value=.10; f.inputs[2].default_value=.50; i=nt.nodes.new('ShaderNodeMath'); i.operation='SUBTRACT'; i.inputs[0].default_value=1; nt.links.new(f.outputs[0],i.inputs[1]); nt.links.new(i.outputs[0],cor.inputs[0]); nt.links.new(f.outputs[0],cor.inputs[1])
        else: cor.inputs[0].default_value=float(p); cor.inputs[1].default_value=float(r and n!='lb')
        nt.links.new(cor.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],saida.inputs['Surface'])
for q in QUAIS:
    for vi in VISTAS:
        limpa(); VI=vi; R=CAB[vi]; yaw,pit=VISTA[vi]
        if q in PESCOCO: yaw=min(yaw,40); pit=0
        pai=bpy.data.objects.new('pai',None); bpy.context.collection.objects.link(pai); pai.rotation_euler=(math.radians(-pit),0,math.radians(yaw) if q!='bow' else 0)
        F[q](R)
        if q in PESCOCO: pr=esfera((0,.22,-.55),1,Mat('x','#b09a84',.9),(.90,.78,1.25)); pr.parent=pai; pr.is_shadow_catcher=True; centro=(0,0,-.40); lar=2.9
        elif q=='bow': pr=esfera((0,.55,-.1),1,Mat('x','#b09a84',.9),(.9,.55,.9)); pr.is_shadow_catcher=True; centro=(0,0,-.1); lar=1.7
        else: pr=esfera((0,0,0),1,Mat('x','#b09a84',.9),R,seg=64); pr.parent=pai; pr.is_shadow_catcher=True; centro=(0,0,.55 if q not in('glasses',) else 0); lar=2.7
        if modo=='mascara': mascara(q)
        else: luzes((0,0,.2),.92,.45 if q=='bow' else 1.0)
        camera(lar,lar,centro,0,PX); base.grava(f'{"mk" if modo=="mascara" else "ac"}-{q}-{vi}',None if modo=='mascara' else AM); json.dump(dict(lar=lar,centro=centro,yaw=yaw),open(base.SAIDA+f'ac-{q}-{vi}.json','w'))

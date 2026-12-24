import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from base import *
quais=sys.argv[1].split(',') if len(sys.argv)>1 else ['racao']; PX=int(sys.argv[2]) if len(sys.argv)>2 else 384; AM=int(sys.argv[3]) if len(sys.argv)>3 else 72
def tigela():
    # cerâmica: fora esmalte creme pingado sobre barro cru no pé; dentro esmalte azul-petróleo suave
    fora=Mat('fora','#efe6d6',.28,Coat_Weight=.35,Coat_Roughness=.15); g=fora.coord('Object'); s=fora.nt.nodes.new('ShaderNodeSeparateXYZ'); fora.nt.links.new(g,s.inputs[0]); z=s.outputs[2]; n=fora.ruido(3.2,2,.5,(1,1,.25)); so=fora.nt.nodes.new('ShaderNodeMath'); so.operation='MULTIPLY_ADD'; fora.nt.links.new(n,so.inputs[0]); so.inputs[1].default_value=.16; fora.nt.links.new(z,so.inputs[2])
    pint=fora.rampa(fora.voronoi(34),[(.0,'#b59a78'),(.10,'#e6dac4'),(.2,'#f1e8d8')]); fora.cor(fora.mistura(fora.rampa(so.outputs[0],[(.235,(0,0,0,1)),(.262,(1,1,1,1))]),'#b9825c',pint)); fora.nt.links.new(fora.rampa(so.outputs[0],[(.235,(.85,.85,.85,1)),(.262,(.26,.26,.26,1))]),fora.b.inputs['Roughness']); fora.relevo(fora.ruido(40,3),.10,.01)
    dentro=Mat('dentro','#5f9aa0',.25,Coat_Weight=.3)
    o=torno([(0,.0),(.50,.0),(.54,.02),(.55,.05),(.66,.12),(.84,.28),(.95,.46),(1.0,.60),(1.0,.635),(.975,.655),(.945,.64)],fora); d=torno([(.945,.64),(.93,.60),(.88,.46),(.76,.28),(.55,.15),(.0,.12)],dentro); return o,d
def espalha(n,faz,altura,raio,base=.50,sem=1):
    random.seed(sem); ps=[]
    for i in range(n*30):
        if len(ps)>=n: break
        r=raio*math.sqrt(random.random()); a=random.random()*6.283; x,y=r*math.cos(a),r*math.sin(a); z=base+altura*(1-(r/raio)**2)+random.uniform(-.02,.02)
        if all((x-p[0])**2+(y-p[1])**2+(z-p[2])**2>p[3]**2 for p in ps): d=faz(x,y,z); ps.append((x,y,z,d))
def racao(nivel):
    tons=['#8a4f26','#a3652f','#74401f','#b5763a']; ms=[]
    for i,t in enumerate(tons): m=Mat('r%d'%i,t,.75); m.relevo(m.ruido(26,5,.7),.6,.03); ms.append(m)
    # três formatos: rodelinha com furo, ossinho e almofadinha
    bpy.ops.mesh.primitive_torus_add(major_radius=.075,minor_radius=.042,major_segments=28,minor_segments=14); t=bpy.context.object; bpy.ops.object.shade_smooth(); some(t)
    bm=bmesh.new()
    for x in(-.08,.08):
        for y in(-.032,.032): bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=10,radius=.046,matrix=Matrix.Translation((x,y,0)))
    bmesh.ops.create_cone(bm,segments=14,radius1=.036,radius2=.036,depth=.16,matrix=Matrix.Rotation(math.pi/2,4,'Y')); me=bpy.data.meshes.new('os'); bm.to_mesh(me); bm.free(); os=bpy.data.objects.new('os',me); bpy.context.collection.objects.link(os); [setattr(p,'use_smooth',True) for p in me.polygons]; r=os.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.012; s=os.modifiers.new('s','SMOOTH'); s.iterations=6; dg=bpy.context.evaluated_depsgraph_get(); me2=bpy.data.meshes.new_from_object(os.evaluated_get(dg)); some(os); [setattr(p,'use_smooth',True) for p in me2.polygons]
    al=esfera((0,0,0),.1,ms[0],(.95,.8,.5),deforma=.12,esc_ruido=2.2); some(al)
    def faz(x,y,z):
        k=random.random(); base=(t.data if k<.42 else me2 if k<.66 else al.data).copy(); base.materials.clear(); base.materials.append(random.choice(ms).m); o=bpy.data.objects.new('k',base); bpy.context.collection.objects.link(o); e=random.uniform(.88,1.12); o.scale=(e*al.scale[0],e*al.scale[1],e*al.scale[2]) if k>=.66 else (e,e,e); o.location=(x,y,z); o.rotation_euler=(random.uniform(-.7,.7),random.uniform(-.7,.7),random.random()*6.28); return .118*e
    esfera((0,0,.50 if nivel>1 else .36),.80 if nivel>1 else .70,ms[2],(1,1,.30 if nivel>1 else .10)); espalha(150 if nivel>1 else 70,faz,.32 if nivel>1 else .04,.77 if nivel>1 else .68,.50 if nivel>1 else .36,4)
def casa(nivel): # arroz, frango, cenoura e ervilha
    arroz=Mat('arroz','#f6efdc',.45,Subsurface_Weight=.25,Subsurface_Scale=.04); cen=Mat('cen','#ef7d22',.38,Subsurface_Weight=.2,Subsurface_Scale=.05); erv=Mat('erv','#5f9e35',.35); fr=Mat('fr','#d99a55',.5,Coat_Weight=.25); fr.cor(fr.rampa(fr.ruido(5,5,.7),[(.3,'#a8602a'),(.55,'#dc9d58'),(.75,'#f0c68a')])); fr.relevo(fr.ruido(14,5,.65),.5,.03)
    alto=nivel>1; h=.26 if alto else .03; r=.84 if alto else .75; b=.52 if alto else .37; esfera((0,0,b-.05),.80 if alto else .70,arroz,(1,1,.26 if alto else .08)); g=esfera((0,0,0),1,arroz,(.020,.020,.052),seg=12); some(g); random.seed(3)
    for i in range(1500 if alto else 900):
        q=r*math.sqrt(random.random()); a=random.random()*6.283; clona(g,(q*math.cos(a),q*math.sin(a),b+h*(1-(q/r)**2)+random.uniform(-.015,.02)),(random.uniform(.9,2.2),random.uniform(-.5,.5),random.random()*6.28),(.021,.021,.055))
    cub=malha('c',[(x,y,z) for x in(-1,1) for y in(-1,1) for z in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],cen,bisel=.22); some(cub)
    def faz(x,y,z):
        k=random.random()
        if k<.42: e=random.uniform(.058,.068); esfera((x,y,z+.045),e,erv,seg=20); return .15
        if k<.72: clona(cub,(x,y,z+.04),(random.uniform(-.6,.6),random.uniform(-.6,.6),random.random()*3),(.06,.06,.052)); return .17
        esfera((x,y,z+.05),random.uniform(.105,.14),fr,(1.25,.85,.62),(random.uniform(-.4,.4),random.uniform(-.4,.4),random.random()*3),deforma=.34,esc_ruido=2.4,semente=random.random()*40); return .26
    espalha(46 if alto else 16,faz,h,r*.94,b,11)
def peixe(nivel):
    pel=Mat('pel','#7fa3b8',.30,Coat_Weight=.4,Coat_Roughness=.12); s=pel.nt.nodes.new('ShaderNodeSeparateXYZ'); pel.nt.links.new(pel.coord('Object'),s.inputs[0]); z=s.outputs[2]; mp=pel.nt.nodes.new('ShaderNodeMapRange'); pel.nt.links.new(z,mp.inputs[0]); mp.inputs[1].default_value=-.9; mp.inputs[2].default_value=.95
    cor=pel.rampa(mp.outputs[0],[(.0,'#f4efe6'),(.40,'#dfe3e2'),(.55,'#a9c3cd'),(.70,'#4d87a6'),(1,'#22506f')]); esc=pel.voronoi(15,(1,1,1.4)); pel.cor(pel.mistura(pel.rampa(esc,[(.25,(0,0,0,1)),(.75,(.34,.34,.34,1))]),cor,'#ffffff')); pel.relevo(esc,.35,.03)
    bar=Mat('bar','#5d8ba3',.45,Subsurface_Weight=.25,Subsurface_Scale=.05); w=bar.ruido(3,2,.5,(1,14,14)); bar.relevo(w,.7,.04); preto=Mat('p','#14100e',.15,Coat_Weight=1); iris=Mat('i','#e2c878',.2,Coat_Weight=.8); br=Mat('b','#f6f1e6',.2,Coat_Weight=.8)
    def um(p,rot,e,sem):
        pai=bpy.data.objects.new('pai',None); bpy.context.collection.objects.link(pai); pai.location=p; pai.rotation_euler=rot; pai.scale=(e,e,e); N=30; K=28; v=[]; f=[]
        for i in range(N+1):
            t=i/N; x=mix(-1,.86,t); r=(math.sin(math.pi*min(1,(1-t)**.80*.93+.045)))**.75*.40; r=max(.055,r*(1 if t<.86 else 1)); c=.03*math.sin(t*3)
            for j in range(K): a=2*math.pi*j/K; v.append((x,r*.56*math.cos(a),r*math.sin(a)+c))
        for i in range(N):
            for j in range(K): f.append((i*K+j,i*K+(j+1)%K,(i+1)*K+(j+1)%K,(i+1)*K+j))
        f.append(tuple(range(K-1,-1,-1))); f.append(tuple(N*K+j for j in range(K))); c=malha('corpo',v,f,pel,sub=1); c.parent=pai
        def nad(pts,esp=.035):
            o=malha('n',[(x,0,z) for x,z in pts],[tuple(range(len(pts)))],bar,espessura=esp,bisel=.012); o.parent=pai; return o
        nad([(.76,.03),(.98,.16),(1.24,.40),(1.20,.17),(1.13,.0),(1.20,-.17),(1.24,-.36),(.98,-.12),(.76,-.03)]); nad([(-.28,.34),(-.10,.54),(.16,.52),(.36,.38),(.42,.22),(.1,.30)]); nad([(.05,-.30),(.18,-.46),(.36,-.42),(.40,-.2)])
        for l in(-1,1):
            q=nad([(-.36,-.05),(-.12,.06),(-.02,-.06),(-.14,-.2)],.025); q.location=(0,l*.215,0); q.rotation_euler=(0,0,-l*.35); q=esfera((-.70,l*.118,.085),.070,iris,(1,.34,1)); q.parent=pai; q=esfera((-.703,l*.132,.085),.044,preto,(1,.34,1)); q.parent=pai; q=esfera((-.72,l*.146,.103),.012,br,(1,.4,1)); q.parent=pai
        bo=tubo([(-.985,-.09,-.03),(-.965,-.10,-.055),(-.90,-.12,-.07)],.012,preto); bo.parent=pai
    mix=lambda a,b,t:a+(b-a)*t; gelo=Mat('fol','#4f8f3c',.55); gelo.relevo(gelo.ruido(10,4),.5,.04)
    esfera((0,0,.50),.80,gelo,(1,1,.15),deforma=.06,esc_ruido=4); random.seed(5)
    for i in range(26): a=i/26*6.283+random.random()*.2; r=random.uniform(.72,.86); folha((r*math.cos(a),r*math.sin(a),.54),a,gelo,random.uniform(.24,.34))
    um((-.02,-.20,.72),(.35,-.10,.10),.92,1)
    if nivel>1: um((.06,.26,.80),(.25,.12,math.pi+.22),.80,2)
def folha(p,a,mat,t):
    v=[];f=[];n=6
    for i in range(n+1):
        k=i/n; w=.42*t*math.sin(math.pi*min(1,k*.92+.08))**.8; z=.22*t*math.sin(k*2.6)
        for s in(-1,0,1): v.append((k*t*1.3,s*w,z+(.10*t*abs(s))+.03*t*math.sin(k*9+s)))
    for i in range(n):
        for s in range(2): f.append((i*3+s,(i+1)*3+s,(i+1)*3+s+1,i*3+s+1))
    o=malha('fo',v,f,mat,sub=2,espessura=.012); o.location=p; o.rotation_euler=(0,-.25,a); return o
def carne(nivel):
    c=Mat('c','#8f4a26',.42,Coat_Weight=.55,Coat_Roughness=.25,Subsurface_Weight=.08,Subsurface_Scale=.05); c.cor(c.rampa(c.ruido(2.6,6,.66),[(.28,'#5f2a14'),(.48,'#94491f'),(.66,'#c07434'),(.82,'#dc9b52')])); c.relevo(c.ruido(9,6,.7),.55,.05); c.relevo(c.ruido(34,3),.2,.015)
    os=Mat('os','#f4ead6',.42,Subsurface_Weight=.2,Subsurface_Scale=.05); gor=Mat('gor','#d9a566',.35,Coat_Weight=.4)
    pai=bpy.data.objects.new('pai',None); bpy.context.collection.objects.link(pai); pai.location=(0,-.04,.80); pai.rotation_euler=(.12,-.13,.16)
    N=36;K=36;v=[];f=[]
    for i in range(N+1):
        t=i/N; x=mix2(-.80,.80,t); r=.47*math.sin(math.pi*min(1,max(0,t*.90+.05)))**.42*(1+.05*math.sin(t*9))
        for j in range(K): a=2*math.pi*j/K; q=1+.10*noise.noise(Vector((x*2.1,math.cos(a)*1.7,math.sin(a)*1.7))); v.append((x,r*math.cos(a)*q,r*math.sin(a)*q*.94))
    for i in range(N):
        for j in range(K): f.append((i*K+j,i*K+(j+1)%K,(i+1)*K+(j+1)%K,(i+1)*K+j))
    f.append(tuple(range(K-1,-1,-1))); f.append(tuple(N*K+j for j in range(K)))
    if nivel>1: o=malha('m',v,f,c,sub=1)
    else: # já mordida: sobra carne de um lado só
        v=[(x,y*(1 if x>-.05 else mix2(1,.36,min(1,(-.05-x)/.30))),z*(1 if x>-.05 else mix2(1,.36,min(1,(-.05-x)/.30)))) for x,y,z in v]; o=malha('m',v,f,c,sub=1)
    o.parent=pai
    b=tubo([(-1.10,0,.0),(-.6,0,0),(.6,0,0),(1.10,0,0)],.105,os); b.parent=pai
    for x in(-1,1):
        for y,z in((.085,.055),(-.085,-.045)): q=esfera((x*1.17,y,z),.135,os,(1.05,1,1),deforma=.06); q.parent=pai
    fo=Mat('fol','#5c9a3e',.55); fo.relevo(fo.ruido(10,4),.5,.04); esfera((0,0,.50),.80,fo,(1,1,.15),deforma=.06,esc_ruido=4); random.seed(8)
    for i in range(24): a=i/24*6.283+random.random()*.2; r=random.uniform(.72,.86); folha((r*math.cos(a),r*math.sin(a),.55),a,fo,random.uniform(.24,.34))
mix2=lambda a,b,t:a+(b-a)*t
def melancia(nivel):
    pol=Mat('pol','#e8434a',.42,Subsurface_Weight=.35,Subsurface_Scale=.10,Subsurface_Radius=(1,.25,.2)); 
    pol.nt.nodes['Principled BSDF']; s=pol.nt.nodes.new('ShaderNodeVectorMath'); s.operation='LENGTH'; sep=pol.nt.nodes.new('ShaderNodeSeparateXYZ'); com=pol.nt.nodes.new('ShaderNodeCombineXYZ'); pol.nt.links.new(pol.coord('Object'),sep.inputs[0]); pol.nt.links.new(sep.outputs[0],com.inputs[0]); pol.nt.links.new(sep.outputs[2],com.inputs[2]); pol.nt.links.new(com.outputs[0],s.inputs[0])
    pol.cor(pol.rampa(s.outputs[1],[(.0,'#f04a4c'),(.70,'#e23c45'),(.835,'#f07a72'),(.872,'#f8e8cf'),(.915,'#e9f0c4'),(.94,'#9cc766')])); pol.relevo(pol.ruido(16,5,.7),.35,.03); pol.relevo(pol.ruido(60,2),.2,.01)
    casca=Mat('casca','#2f6b2c',.32,Coat_Weight=.35); casca.cor(casca.rampa(casca.ruido(2.2,3,.6,(1.2,5.5,1.2)),[(.40,'#1f4d23'),(.50,'#3b7a33'),(.60,'#7fae4e')])); sem=Mat('sem','#1d1512',.25,Coat_Weight=.6)
    def fatia(p,rot,e,sm):
        pai=bpy.data.objects.new('pai',None); bpy.context.collection.objects.link(pai); pai.location=p; pai.rotation_euler=rot; pai.scale=(e,e,e); A=math.radians(66); n=40; esp=.17
        # setor de disco apontando para cima: ponta em cima, casca embaixo
        R=[0,.2,.4,.6,.75,.86,.93]; v=[];f=[]; m=len(R)
        for l in(-1,1):
            for i in range(n+1):
                a=-math.pi/2-A/2+A*i/n
                for r in R: v.append((r*math.cos(a),l*esp*(1-.0*r),r*math.sin(a)))
        q=(n+1)*m
        for i in range(n):
            for j in range(m-1): a=i*m+j; b=(i+1)*m+j; f.append((a,b,b+1,a+1)); f.append((q+a,q+a+1,q+b+1,q+b))
        for i in(0,n):
            for j in range(m-1): a=i*m+j; f.append((a,a+1,q+a+1,q+a) if i==0 else (a,q+a,q+a+1,a+1))
        o=malha('f',v,f,pol,liso=False); o.parent=pai; b=o.modifiers.new('b','BEVEL'); b.width=.018; b.segments=2; b.limit_method='ANGLE'
        v=[];f=[]
        for i in range(n+1):
            a=-math.pi/2-A/2+A*i/n
            for r,y in((.925,-esp),(.985,-esp*.93),(1.0,-esp*.6),(1.0,esp*.6),(.985,esp*.93),(.925,esp)): v.append((r*math.cos(a),y,r*math.sin(a)))
        for i in range(n):
            for j in range(5): a=i*6+j; f.append((a,a+1,a+7,a+6))
        f.append((0,1,2,3,4,5)); f.append(tuple(n*6+k for k in(5,4,3,2,1,0))); o=malha('c',v,f,casca); o.parent=pai
        random.seed(sm)
        for l in(-1,1):
            for r,k in((.38,2),(.56,3),(.72,5)):
                for j in range(k): a=-math.pi/2+(j-(k-1)/2)*A/(k+.35)+random.uniform(-.04,.04); x=esfera((r*math.cos(a),l*(esp+.002),r*math.sin(a)),.034,sem,(.62,.34,1.05),(0,-(a+math.pi/2),0),seg=14); x.parent=pai
    fatia((-.26,-.24,1.36),(-.24,.20,.16),.98,3)
    if nivel>1: fatia((.30,.16,1.42),(-.16,-.24,-.20),1.02,6); fatia((-.05,.42,1.40),(-.05,.02,.05),1.0,9)
def frutas(nivel):
    pal=Mat('pal','#c08a4c',.7); pal.cor(pal.rampa(pal.ruido(7,5,.65),[(.3,'#8f5d2c'),(.55,'#c48f50'),(.75,'#dcb273')])); pal.relevo(pal.ruido(30,4,.6,(1,1,5)),.45,.02); pal2=Mat('pal2','#a06d38',.7); pal2.cor(pal2.rampa(pal2.ruido(9,5,.65),[(.3,'#744a22'),(.6,'#a8733d'),(.8,'#c4935a')])); pal2.relevo(pal2.ruido(30,4,.6,(1,1,5)),.45,.02)
    H=8; S=22
    for k in range(H):
        z=.06+k*.070; r=mix2(.62,.90,(k/(H-1))**.8); pts=[]
        for i in range(S*4): a=2*math.pi*i/(S*4); pts.append(((r+.030*math.cos(a*S/2*2/1+k*math.pi))*math.cos(a),(r+.030*math.cos(a*S/2*2+k*math.pi))*math.sin(a),z))
        tubo(pts,.040,pal if k%2 else pal2,True)
    for i in range(S*2): a=2*math.pi*i/(S*2); tubo([(.60*math.cos(a),.60*math.sin(a),.02),(.80*math.cos(a),.80*math.sin(a),.30),(.91*math.cos(a),.91*math.sin(a),.62)],.022,pal2)
    for s in(0,1): tubo([((.92+.035*math.cos(a*14+s*math.pi))*math.cos(a),(.92+.035*math.cos(a*14+s*math.pi))*math.sin(a),.635+.035*math.sin(a*14+s*math.pi)) for a in [2*math.pi*i/140 for i in range(140)]],.044,pal if s else pal2,True)
    torno([(0,.05),(.60,.05),(.86,.55)],pal2)
    if nivel==0: return
    pan=tecido('pan','#f3ead9','#e4d6bd',70,.3); sx=pan.nt.nodes.new('ShaderNodeSeparateXYZ'); pan.nt.links.new(pan.coord('Object'),sx.inputs[0]); fx=[]
    for i in(0,1):
        k=pan.nt.nodes.new('ShaderNodeMath'); k.operation='PINGPONG'; pan.nt.links.new(sx.outputs[i],k.inputs[0]); k.inputs[1].default_value=.105; g=pan.nt.nodes.new('ShaderNodeMath'); g.operation='GREATER_THAN'; pan.nt.links.new(k.outputs[0],g.inputs[0]); g.inputs[1].default_value=.0525; fx.append(g)
    so=pan.nt.nodes.new('ShaderNodeMath'); so.operation='ADD'; pan.nt.links.new(fx[0].outputs[0],so.inputs[0]); pan.nt.links.new(fx[1].outputs[0],so.inputs[1]); me=pan.nt.nodes.new('ShaderNodeMath'); me.operation='MULTIPLY'; pan.nt.links.new(so.outputs[0],me.inputs[0]); me.inputs[1].default_value=.5; pan.cor(pan.rampa(me.outputs[0],[(0,'#f7efe2'),(.5,'#dd7f74'),(1,'#b8322f')])); esfera((0,0,.50 if nivel>1 else .40),.78 if nivel>1 else .72,pan,(1,1,.22),deforma=.10,esc_ruido=5)
    mac=Mat('mac','#c8261f',.24,Coat_Weight=.5,Coat_Roughness=.1,Subsurface_Weight=.1,Subsurface_Scale=.05); mac.cor(mac.rampa(mac.ruido(3.2,5,.7,(1.6,1.6,.35)),[(.30,'#a81a1c'),(.55,'#cf2c22'),(.72,'#e8803a'),(.85,'#efc45a')])); cabo=Mat('cabo','#5a3a1e',.8); fol=Mat('fol','#4f9a38',.45); fol.relevo(fol.ruido(10,4),.4,.03)
    def maca(p,r,rot):
        pf=[(0,-.80),(.18,-.86),(.45,-.84),(.72,-.62),(.92,-.22),(1.0,.18),(.95,.54),(.74,.80),(.46,.90),(.22,.84),(.08,.70),(0,.62)]; o=torno([(a*r,b*r) for a,b in pf],mac,48,2); o.location=p; o.rotation_euler=rot; c=tubo([(0,0,.62*r),(.03*r,0,.95*r),(.12*r,0,1.18*r)],.045*r,cabo); c.location=p; c.rotation_euler=rot; f=folha((0,0,0),0,fol,.62*r); f.location=Vector(p)+Euler(rot).to_matrix()@Vector((.06*r,0,.95*r)); f.rotation_euler=(rot[0],rot[1]-.35,rot[2]+.4)
    mor=Mat('mor','#d8232a',.30,Coat_Weight=.45,Subsurface_Weight=.25,Subsurface_Scale=.06); sm=Mat('sm','#f0cf6a',.5)
    def morango(p,r,rot,sd):
        M=Matrix.Translation(p)@Euler(rot).to_matrix().to_4x4(); pf=[(0,-1.12),(.12,-1.08),(.34,-.86),(.58,-.46),(.76,.02),(.78,.36),(.62,.60),(.34,.68),(0,.66)]; o=torno([(a*r,b*r) for a,b in pf],mor,40,2); o.matrix_world=M; random.seed(sd)
        for k in range(8):
            z=-.92+k*.19; rr=[c for c in pf]; R0=0
            for (a,b),(c,d) in zip(pf,pf[1:]):
                if b<=z<=d: R0=a+(c-a)*(z-b)/(d-b)
            n=max(3,int(R0*13))
            for i in range(n): a=2*math.pi*(i+.5*(k%2))/n; q=esfera((0,0,0),.036*r*1.0,sm,(.6,.6,1.1),seg=8); q.matrix_world=M@Matrix.Translation((R0*r*1.0*math.cos(a),R0*r*math.sin(a),z*r))@Matrix.Diagonal((.030*r,.030*r,.060*r,1))
        for i in range(7): f=folha((0,0,0),0,fol,.52*r); f.matrix_world=M@Matrix.Translation((0,0,.62*r))@Matrix.Rotation(i/7*6.283,4,'Z')@Matrix.Rotation(.25,4,'Y')
    ban=Mat('ban','#f2c53a',.42); ban.cor(ban.rampa(ban.ruido(5,6,.75),[(.24,'#8a5a22'),(.31,'#e8b92f'),(.7,'#f6d355')])); pont=Mat('pont','#5b4322',.8)
    def banana(p,rot,e):
        ps=[(math.cos(a)*.62,0,math.sin(a)*.62) for a in [math.radians(200+i*140/12) for i in range(13)]]; rs=[.45,.75,.95,1.05,1.1,1.12,1.12,1.1,1.05,.98,.82,.55,.36]; o=tubo(ps,.150,ban,raios=rs,res=3); q=tubo([ps[-1],(ps[-1][0]*1.04,0,ps[-1][2]+.10)],.050,pont)
        for x in(o,q): x.location=p; x.rotation_euler=rot; x.scale=(e,e,e)
    mir=Mat('mir','#33457e',.5); mir.cor(mir.rampa(mir.ruido(6,4),[(.3,'#263463'),(.7,'#5468a0')]))
    if nivel>1:
        maca((-.34,.02,.92),.36,(-.25,-.18,.3)); banana((.20,.34,1.10),(.10,.10,-.25),.92); banana((.26,.18,1.04),(-.18,.06,-.12),.92); morango((.10,-.42,.86),.27,(2.5,.3,.2),1); morango((.46,-.26,.88),.26,(2.2,-.5,.7),2); morango((-.30,-.56,.76),.23,(2.3,.4,-.6),3)
        for i,(x,y,z) in enumerate(((.30,-.62,.72),(.62,-.44,.72),(-.02,-.70,.70),(.66,.02,.82),(-.66,-.30,.72),(-.55,-.50,.70),(.14,-.10,.92))): esfera((x,y,z),.085,mir,(1,1,.92),deforma=.03,semente=i)
    else:
        morango((-.05,-.36,.68),.26,(2.4,.3,.2),1); banana((.10,.24,.92),(.05,.10,-.25),.86); 
        for i,(x,y,z) in enumerate(((.34,-.50,.60),(.52,-.32,.62),(-.42,-.42,.60),(.24,-.20,.66))): esfera((x,y,z),.085,mir,(1,1,.92),deforma=.03,semente=i)
F={'racao':racao,'bowl':casa,'fish':peixe,'meat':carne,'melon':melancia,'fruit':frutas}
for q in quais:
    n,*r=q.split(':'); niveis=[int(x) for x in r[0].split('-')] if r else [2,1]
    for nv in niveis:
        limpa(); luzes((0,0,.5)); camera(2.62,2.36,(0,0,.80),20,PX)
        if n=='vazia': tigela(); grava('comida-vazia',AM); break
        if n!='fruit': tigela()
        F[n](nv); grava(f'comida-{n}-{nv}',AM)

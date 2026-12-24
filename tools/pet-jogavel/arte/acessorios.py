import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from base import *
import json
quais=sys.argv[1].split(',') if len(sys.argv)>1 else ['faixa']; vistas=(sys.argv[2] if len(sys.argv)>2 else 'f').split(','); PX=int(sys.argv[3]) if len(sys.argv)>3 else 384; AM=int(sys.argv[4]) if len(sys.argv)>4 else 40
VISTA={'f':(0,4),'c':(22,-2),'p':(56,3)}; CAB={'f':(1,.88,.81),'c':(.86,1,.80),'p':(.86,1,.80)}
mix=lambda a,b,t:a+(b-a)*t
pai=None
def P(o): o.parent=pai; return o
def elips(az,la,R,fora=0): # ponto na cabeça: az 0 = frente, + para a direita da imagem
    c=math.cos(la); p=Vector((R[0]*c*math.sin(az),-R[1]*c*math.cos(az),R[2]*math.sin(la))); n=Vector((p.x/R[0]**2,p.y/R[1]**2,p.z/R[2]**2)).normalized(); return p+n*fora,n
def grade(fn,nu,nv,mat,fecha_u=False,**k): # superfície paramétrica
    v=[];f=[]
    for i in range(nu+(0 if fecha_u else 1)):
        for j in range(nv+1): v.append(fn(i/nu,j/nv))
    M=nu if fecha_u else nu+1
    for i in range(nu):
        for j in range(nv): a=i*(nv+1)+j; b=((i+1)%M)*(nv+1)+j; f.append((a,b,b+1,a+1))
    return P(malha('g',v,f,mat,**k))
def uv(o,fu): # uv por vértice
    l=o.data.uv_layers.new(name='uv')
    for p in o.data.polygons:
        for li in p.loop_indices: l.data[li].uv=fu(o.data.vertices[o.data.loops[li].vertex_index].co,o.data.loops[li].vertex_index)
def estampa(m,arq):
    t=m.nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),arq)); c=m.nt.nodes.new('ShaderNodeUVMap'); m.nt.links.new(c.outputs[0],t.inputs[0]); m.cor(t.outputs[0])
def ouro(): m=Mat('ouro','#e9b23c',.24,Metallic=1.0,Coat_Weight=.3); m.relevo(m.ruido(18,3),.06,.02); return m
# ---------------------------------------------------------------- cabeça
def faixa(R): # faixa de toalha com duas listras escuras (a cor clara recebe a cor do app)
    m=Mat('t','#ececec',.95,Sheen_Weight=.5,Sheen_Roughness=.4); m.relevo(m.voronoi(34),.9,.026); m.relevo(m.ruido(5,3),.25,.05); e=Mat('e','#2b2d2c',.95,Sheen_Weight=.3); e.relevo(e.voronoi(34),.9,.026)
    la=math.radians(41); larg=.150; esp=.050; arco=lambda az:.17*math.cos(az)-.13
    den=[]
    for i in range(1201): a=2*math.pi*i/1200; c,q=math.cos(a),math.sin(a); den.append((math.copysign(abs(c)**.42,c),math.copysign(abs(q)**.62,q)))
    ac=[0]
    for i in range(1200): ac.append(ac[-1]+math.hypot((den[i+1][0]-den[i][0])*larg,(den[i+1][1]-den[i][1])*esp))
    K=56; sec=[]; k=0
    for j in range(K+1):
        al=ac[-1]*j/K
        while k<1199 and ac[k+1]<al: k+=1
        sec.append(den[k])
    def f(u,v):
        az=mix(-1.98,1.98,u); w,h=sec[round(v*K)]; p,n=elips(az,la+w*larg/R[2]*.95+arco(az),R,h*esp*(1+.10*math.sin(az*9+w*2))+esp*.9+.012); return p
    o=grade(f,150,K,m); o.data.materials.append(e.m)
    for i,q in enumerate(o.data.polygons):
        w,h=sec[i%K]; w2=sec[i%K+1][0]; x=(w+w2)/2
        if h>.5 and .24<abs(x)<.46: q.material_index=1
def cupula(rx,ry,alt,z0,inc,fr=1.0):
    def f(az,la):
        c=math.cos(la)**(.82); return Vector((rx*c*math.sin(az),-ry*c*math.cos(az),z0+alt*math.sin(la)**fr-inc*math.cos(az)*c))
    return f
def bone(R):
    a=tecido('az','#24466f','#1e3b60',95,.28,.85); b=tecido('cr','#efe7d8','#e2d7c2',95,.28,.88); ln=Mat('ln','#d9e2ec',.8); lnb=Mat('lnb','#c5b79c',.8); rx,ry=.60*R[0],.66*R[1]; z0=R[2]*.80; g=cupula(rx,ry,.52,z0,.050)
    # seis gomos; os dois da frente claros
    for k in range(6):
        c=(k+.5)*math.pi/3; m=b if k in(0,5) else a
        def f(u,v,c=c):
            az=c+mix(-math.pi/6,math.pi/6,u); la=v*math.pi/2; p=g(az,la); e=1+.022*math.sin(u*math.pi)**.6*math.cos(la); return Vector((p.x*e,p.y*e,p.z+.008*math.sin(u*math.pi)))
        grade(f,14,22,m,sub=1)
    for k in range(6): az=k*math.pi/3; P(tubo([g(az,la*math.pi/2/14)*1.0+Vector((0,0,.002)) for la in range(15)],.010,lnb if k==0 else ln))
    P(esfera(g(0,math.pi/2)+Vector((0,0,.012)),.045,a,(1,1,.55)))
    # aba curva, com pesponto
    def aba(e):
        def f(u,v):
            t=mix(-1.12,1.12,u); r0=g(t,0); d=Vector((math.sin(t)*.36,-1.0,0)); cresc=.50*math.cos(t*1.02)**.55 if abs(t)<1.5 else 0; q=r0+d*(cresc*v); q.z+=-.20*v**1.2*cresc-.24*(q.x/rx)**2*.42*(.35+.65*v)+e+.02; return q
        return f
    f=aba(0); ab=grade(f,44,14,a,sub=1,espessura=.034,bisel=0); 
    for v in(.93,.80,.66): P(tubo([f(i/44,v)+Vector((0,-.004,.021)) for i in range(2,43)],.0055,ln))
    P(tubo([g(mix(-1.62,1.62,i/40),0)+Vector((0,-.012*math.cos(mix(-1.62,1.62,i/40)),.012)) for i in range(41)],.020,a))
    # halter bordado
    bo=Mat('bo','#24466f',.7,Sheen_Weight=.4); bo.relevo(bo.ruido(60,2,.5,(6,1,1)),.6,.01)
    def pt(x,y): az=x/rx*1.0; la=y; p=g(az,la); return p+Vector((0,-.018,.004))
    P(tubo([pt(-.10,.47),pt(0,.475),pt(.10,.47)],.017,bo,suave=False))
    for s in(-1,1):
        for dx,h in((.105,.115),(.150,.075)): P(tubo([pt(s*dx,.47-h),pt(s*dx,.47),pt(s*dx,.47+h)],.022,bo))
def gorro(R):
    la1=Mat('la','#d79a26',.95,Sheen_Weight=.5,Sheen_Roughness=.5); la2=Mat('lb','#efe3cb',.95,Sheen_Weight=.5,Sheen_Roughness=.5)
    for m in(la1,la2): m.relevo(m.ruido(55,3,.6,(1,1,.5)),.4,.012)
    rx,ry=.585*R[0],.66*R[1]; z0=R[2]*.70; g=cupula(rx,ry,.74,z0,.03,.86); N=40
    def f(u,v):
        az=u*2*math.pi; la=mix(.0,math.pi/2,v**.92); p=g(az,la); r=abs(math.sin(az*N/2))**.55; tr=.5+.5*math.sin(v*70+(0 if int(az*N/math.pi/1)%2 else math.pi)*0+abs(((az*N/2/math.pi)%1)-.5)*7); e=1+(.040*r+.010*tr)*math.cos(la)**.5; return Vector((p.x*e,p.y*e,p.z))
    lz=Mat('lz','#d79a26',.95,Sheen_Weight=.5,Sheen_Roughness=.5); lz.relevo(lz.ruido(55,3,.6,(1,1,.5)),.4,.012); s=lz.nt.nodes.new('ShaderNodeSeparateXYZ'); lz.nt.links.new(lz.coord('Object'),s.inputs[0]); mr=lz.nt.nodes.new('ShaderNodeMapRange'); lz.nt.links.new(s.outputs[2],mr.inputs[0]); mr.inputs[1].default_value=z0; mr.inputs[2].default_value=z0+.74; A,B='#d79a26','#efe3cb'; lz.cor(lz.rampa(mr.outputs[0],[(0,A),(.30,A),(.306,B),(.40,B),(.406,A),(.47,A),(.476,B),(.52,B),(.526,A)]))
    c=grade(f,N*8,60,lz,fecha_u=True)
    def d(u,v): # barra dobrada
        az=u*2*math.pi; a=2*math.pi*v; p=g(az,.02); r=abs(math.sin(az*N/2))**.55; n=Vector((math.sin(az),-math.cos(az),0)); q=.42; h=math.copysign(abs(math.sin(a))**q,math.sin(a))*.105; w=math.copysign(abs(math.cos(a))**q,math.cos(a))*.045+.045+.026*r+.006*math.sin(h*95); return Vector((p.x,p.y,p.z+.055+h))+n*w
    grade(d,N*8,28,la1,fecha_u=True)
    # pompom de fios
    random.seed(4); cu=bpy.data.curves.new('pp','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0085; cu.bevel_resolution=1; C=Vector((0,0,z0+.74+.11))
    for i in range(1500):
        z=random.uniform(-1,1); a=random.random()*6.283; r=math.sqrt(1-z*z); d0=Vector((r*math.cos(a),r*math.sin(a),z)); s=cu.splines.new('POLY'); s.points.add(2); L=.165*random.uniform(.86,1.06); w=Vector((random.uniform(-1,1),random.uniform(-1,1),random.uniform(-1.2,.6)))*.02
        for k,(t,e) in enumerate(((.25,1),(.7,1),(1,.35))): s.points[k].co=(*(C+d0*L*t+w*t*t),1); s.points[k].radius=e
    o=bpy.data.objects.new('pp',cu); bpy.context.collection.objects.link(o); cu.materials.append(la2.m); P(o); P(esfera(C,.10,la2))
def laco(R):
    m=tecido('l','#d8486c','#c93a60',130,.12,.60); m.b.inputs['Sheen Weight'].default_value=.12; C=Vector((0,-.10,0)); k0=.62
    for s in(-1,1):
        def f(u,v,s=s): # alça: fita que sai do nó, abre e volta
            t=u*2*math.pi; ab=math.sin(u*math.pi); x=s*(.05+.50*ab**.75*(1+.05*math.cos(t))); y=-.10-.13*math.sin(t)*ab**.5; w=(.075+.175*ab**.8)*(1-.10*math.cos(v*math.pi*2)*0); z=(v-.5)*2*w+.035*ab; dob=.026*math.sin((v-.5)*13+s*.6)*(1-ab**1.4*.75); return Vector((x,y+dob,z))
        grade(f,46,16,m,sub=1,espessura=.022)
        def r(u,v,s=s): # ponta
            L=.50; x=s*(.03+.23*u+.05*math.sin(u*3)); z=-.05-L*u+(.07*abs(v-.5)*2-.035)*u*(-1 if u>.9 else 0); w=.055+.085*u; return Vector((x+(v-.5)*2*w*.92,-.045-.03*math.sin(u*4+v*2),z+(v-.5)*2*w*.42*s-(.09*(1-abs(v-.5)*2))*(-1)*(u**8)))
        grade(r,20,10,m,sub=1,espessura=.018)
    P(esfera((0,-.13,.0),.105,m,(.92,.72,1.08),deforma=.06))
    for i in(-1,1): P(tubo([(i*.035,-.200,-.085),(i*.030,-.212,0),(i*.035,-.200,.085)],.010,m))
def coroa(R):
    o=ouro(); rx,ry=.46*R[0],.46*R[1]; z0=R[2]*.90; N=7; H=.46
    def alt(az): t=(az*N/(2*math.pi))%1; q=1-abs(t-.5)*2; return .20+H*.62*q**1.25
    def f(u,v): az=u*2*math.pi+math.pi/N; h=alt(az)*v; ab=1+.20*(h/.5)**1.3; return Vector((rx*ab*math.sin(az),-ry*ab*math.cos(az),z0+h-.02*math.cos(az)))
    grade(f,N*20,14,o,fecha_u=True,espessura=.030)
    for z,r in((.0,.030),(.155,.018)): P(tubo([(rx*(1.03+.20*(z/.5)**1.3)*math.sin(a),-ry*(1.03+.20*(z/.5)**1.3)*math.cos(a),z0+z-.02*math.cos(a)) for a in [2*math.pi*i/60 for i in range(60)]],r,o,True))
    rub=Mat('rub','#c3182f',.08,Coat_Weight=1,Transmission_Weight=.25); saf=Mat('saf','#1f58b8',.08,Coat_Weight=1,Transmission_Weight=.25); per=Mat('per','#f3ede2',.18,Coat_Weight=.6)
    for k in range(N):
        az=2*math.pi*(k)/N; h=alt(az+0); 
        a2=2*math.pi*k/N+math.pi/N*0; e=1+.20*(.45/.5)**1.3; t=2*math.pi*(k+.5)/N+math.pi/N*0
        zt=.20+H*.62; ab=1+.20*(zt/.5)**1.3; at=2*math.pi*(k+.5)/N; P(esfera((rx*ab*math.sin(at),-ry*ab*math.cos(at),z0+zt+.02),.042,per))
        ab=1.07; P(esfera((rx*ab*math.sin(at),-ry*ab*math.cos(at),z0+.078-.02*math.cos(at)),.046,rub if k%2 else saf,(1,1,1.15))); 
def oculos(R):
    ar=Mat('ar','#17171b',.16,Coat_Weight=1,Coat_Roughness=.04); le=Mat('le','#0f1218',.05,Coat_Weight=1,Coat_Roughness=.02); s=le.nt.nodes.new('ShaderNodeSeparateXYZ'); le.nt.links.new(le.coord('Object'),s.inputs[0]); mr=le.nt.nodes.new('ShaderNodeMapRange'); le.nt.links.new(s.outputs[2],mr.inputs[0]); mr.inputs[1].default_value=-.30; mr.inputs[2].default_value=.28; le.cor(le.rampa(mr.outputs[0],[(0,'#6b4a3a'),(.45,'#2c2222'),(1,'#0b0c10')]))
    d=.50 if R[0]>.9 else .52; L,A=(.345,.285) if R[0]>.9 else (.305,.262)
    def cont(t,s,e=1): # contorno da lente (wayfarer arredondado)
        c,q=math.cos(t),math.sin(t); n=2.9; r=(abs(c)**n+abs(q)**n)**(-1/n); x=c*r*L*e; z=q*r*A*e; x*=1+.10*(z/A); z+=.030*(x*s/L)*(1 if z>0 else .2); return x,z
    def prof(x): return -(R[1]*1.02*math.sqrt(max(0,1-(x/1.32)**2)))-.02
    for s in(-1,1):
        cx=s*d; pts=[]
        for i in range(64): x,z=cont(2*math.pi*i/64,s); pts.append((cx+x,prof(cx+x)-.02,z))
        P(tubo(pts,.044,ar,True)); 
        def f(u,v,s=s,cx=cx): x,z=cont(2*math.pi*u,s,v); return Vector((cx+x,prof(cx+x)-.025-.035*(1-v*v),z))
        grade(f,64,8,le,fecha_u=True)
        P(tubo([(s*(d+L*1.02),prof(d+L*1.02)-.01,.16),(s*(d+L*1.18),prof(1.0)+.06,.165),(s*1.06,-.10,.16),(s*1.05,.10,.14)] if VI!='p' else [(s*(d+L*1.02),prof(d+L*1.02)-.01,.16),(s*(d+L*1.12),prof(d+L*1.12)+.06,.175),(s*(d+L*1.16),prof(d+L*1.16)+.20,.19)],.034,ar))
    P(tubo([(-.17,prof(.17)-.03,.10),(0,prof(0)-.055,.135),(.17,prof(.17)-.03,.10)],.038,ar))
# ---------------------------------------------------------------- pescoço (peito como apoio)
def bandana(R):
    m=tecido('bd','#b01e22',None,150,.16,.85); estampa(m,'estampa-bandana.png'); L=1.02
    def topo(u): a=u*1.30; return Vector((.98*math.sin(a),-.60*math.cos(a)-.05,0.30*u*u))
    def f(U,v):
        u=U*2-1; t=topo(u); tip=Vector((.02,-.74,-L)); e=v**1.05; p=t*(1-e)+tip*e; b=math.sin(v*math.pi)*(1-abs(u)**1.6); p.y-=.16*b; p.z-=.10*b*(1-abs(u)); p.y+=.040*math.sin(u*9+v*2)*(1-v)*(.4+.6*v)+.018*math.sin(u*17)*(1-v); return p
    o=grade(f,64,40,m,sub=1,espessura=.016); n=41; uv(o,lambda c,i:(c.x*.62+.5,c.z*.62+.5)); 
    r=tecido('bd2','#b01e22',None,150,.16,.85); estampa(r,'estampa-bandana.png')
    def rolo(U,v): # borda enrolada
        u=U*2-1; t=topo(u*1.05); a=2*math.pi*v; e=.085*(1+.13*math.sin(a*2+u*16)+.06*math.sin(u*23)); return Vector((t.x+e*.5*math.cos(a)*math.sin(u*1.3),t.y-e*math.cos(a)*math.cos(u*1.3)-.02,t.z+e*math.sin(a)+.02))
    q=grade(rolo,90,18,r,sub=1); uv(q,lambda c,i:(c.x*.62+.5,c.z*1.2+.5)); fi=Mat('fi','#f1e6d6',.9)
    for k in(.93,): P(tubo([f((s*(1-j/20*1.0)*.5+.5),0)*0+f(.5+s*.5*(1-0),0)*0+Vector((0,0,0)) for s in(1,) for j in range(2)],.0001,fi))
def gravata(R):
    m=tecido('gv','#1c345c',None,140,.14,.6); estampa(m,'estampa-gravata.png'); m.b.inputs['Sheen Weight'].default_value=.3; c=tecido('gc','#1c345c','#182d50',140,.14,.7)
    def tira(U,V): # tira do pescoço: fita achatada, não um cano
        a=mix(-1.46,1.46,U); t=2*math.pi*V; h=math.copysign(abs(math.sin(t))**.45,math.sin(t))*.062; w=math.copysign(abs(math.cos(t))**.6,math.cos(t))*.020; return Vector(((.98+w)*math.sin(a),-(.62+w)*math.cos(a)-.02,.32*(a/1.4)**2+h))
    grade(tira,70,18,c,sub=1)
    for s in(-1,1):
        def f(U,V,s=s):
            a=2*math.pi*V; ab=U; x=s*(.045+.42*ab); h=mix(.085,.225,ab**.75)*(1+.05*math.sin(ab*8)); w=mix(.055,.115,math.sin(min(1,ab*1.05)*math.pi*.5))*(1-ab**7*.62); q=.70; z=math.copysign(abs(math.sin(a))**q,math.sin(a))*h; y=math.copysign(abs(math.cos(a))**.9,math.cos(a))*w; y+=.022*math.sin(z*34)*(1-ab)**1.3; return Vector((x,-.745-y,z-.02))
        o=grade(f,30,40,m,sub=1); uv(o,lambda c,i:(c.x*.9+.5,c.z*.9+.5))
        def t(U,V,s=s): a=2*math.pi*V; h=.225*U; z=math.copysign(abs(math.sin(a))**.7,math.sin(a))*h; y=math.copysign(abs(math.cos(a))**.9,math.cos(a))*.046*U; return Vector((s*(.465+.012*(1-U*U)),-.745-y,z-.02))
        o=grade(t,6,40,m); uv(o,lambda c,i:(c.y*.9+.5,c.z*.9+.5))
    P(esfera((0,-.79,-.02),.098,c,(.82,.80,1.18),deforma=.05))
def medalha(R):
    o=ouro(); vd=tecido('vd','#1f7a45','#1a6a3b',150,.14,.7); am=tecido('am','#f0c53a','#e3b52c',150,.14,.7); az=tecido('az','#234a86','#1d3f73',150,.14,.7)
    for s in(-1,1): # fita em V: três listras
        for k,(m,a,b) in enumerate(((vd,-1,-.34),(am,-.34,.34),(vd,.34,1))):
            def f(U,V,s=s,a=a,b=b):
                t=U; ang=mix(1.36,.05,t**.9); base=Vector((.98*math.sin(ang)*(1-t*.0),-.62*math.cos(ang)-.06,mix(.20,-.60,t**1.25))); w=.098; d=Vector((-.60,0,.80)).lerp(Vector((-.80,0,.60)),t); q=mix(a,b,V)*w; p=Vector((s*(base.x+d.x*q),base.y-.012*(1 if s>0 else 2.2)*t,base.z+d.z*q)); return p
            grade(f,40,5,m,sub=1,espessura=.014)
    C=Vector((0,-.735,-.86)); P(tubo([C+Vector((.075*math.cos(a),-.005,.275+.075*math.sin(a))) for a in [2*math.pi*i/24 for i in range(24)]],.018,o,True))
    pr=[(0,.030),(.185,.030),(.200,.034),(.212,.050),(.232,.058),(.250,.050),(.258,.020),(.258,-.02),(.24,-.035),(0,-.035)]; d=torno(pr,o,96,1); d.location=C; d.rotation_euler=(math.pi/2,0,0); P(d); fo=Mat('fo','#d79a2c',.46,Metallic=1.0); fo.relevo(fo.ruido(90,2),.25,.006); q=torno([(0,.036),(.196,.036),(.198,.030)],fo,64,0); q.location=C; q.rotation_euler=(math.pi/2,0,0); P(q)
    pts=[]; 
    for i in range(10): a=math.pi/2+i*math.pi/5; r=.135 if i%2==0 else .056; pts.append((C.x+r*math.cos(a),C.y-.038,C.z+r*math.sin(a)+.004))
    v=pts+[(C.x,C.y-.082,C.z+.004)]; P(malha('st',v,[(i,(i+1)%10,10) for i in range(10)],o,liso=False))
F=dict(faixa=faixa,bone=bone,gorro=gorro,laco=laco,coroa=coroa,oculos=oculos,bandana=bandana,gravata=gravata,medalha=medalha); PESCOCO=('bandana','gravata','medalha')
for q in quais:
    for vi in vistas:
        limpa(); VI=vi; R=CAB[vi]; yaw,pit=VISTA[vi]
        if q in PESCOCO: yaw=min(yaw,40); pit=0
        pai=bpy.data.objects.new('pai',None); bpy.context.collection.objects.link(pai); pai.rotation_euler=(math.radians(-pit),0,math.radians(yaw) if q!='laco' else 0); 
        F[q](R)
        if q in PESCOCO: pr=esfera((0,.22,-.55),1,Mat('x','#b09a84',.9),(.90,.78,1.25)); pr.parent=pai; pr.is_shadow_catcher=True; centro=(0,0,-.40); lar=2.9
        elif q=='laco': pr=esfera((0,.55,-.1),1,Mat('x','#b09a84',.9),(.9,.55,.9)); pr.is_shadow_catcher=True; centro=(0,0,-.1); lar=1.7
        else: pr=esfera((0,0,0),1,Mat('x','#b09a84',.9),R,seg=64); pr.parent=pai; pr.is_shadow_catcher=True; centro=(0,0,.55 if q!='oculos' else 0); lar=2.7
        luzes((0,0,.2),.92,.45 if q=='laco' else 1.0)
        if q=='medalha':
            for p,tm,en in(((-2.6,-13.5,3.2),6.5,1500),((3.0,-13.5,-2.5),2.5,160)): l=bpy.data.lights.new('c','AREA'); l.energy=en; l.size=tm; l.color=(1,.96,.88); o=bpy.data.objects.new('c',l); o.location=p; bpy.context.collection.objects.link(o); aponta(o,(0,-.7,-.86)); l.diffuse_factor=.12
        camera(lar,lar,centro,0,PX); grava(f'ac-{q}-{vi}',AM); json.dump(dict(lar=lar,centro=centro,yaw=yaw),open(SAIDA+f'ac-{q}-{vi}.json','w'))

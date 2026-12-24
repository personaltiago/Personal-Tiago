# Base das peças 3D: cena, luz igual à das ilustrações (luz difusa de cima/esquerda + contraluz quente), materiais com textura e exportação.
import bpy, bmesh, math, os, random, sys, time
from mathutils import Vector, Matrix, Euler, noise
SAIDA=os.path.join(os.path.dirname(os.path.abspath(__file__)),'tmp','render')+'/'; os.makedirs(SAIDA,exist_ok=True)
def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=72; sc.cycles.use_denoising=True
    try: sc.cycles.denoiser='OPENIMAGEDENOISE'
    except Exception: pass
    sc.cycles.max_bounces=6; sc.cycles.sample_clamp_indirect=6; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.use_persistent_data=True
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; g=nt.nodes.new('ShaderNodeTexGradient'); g.gradient_type='EASING'; m=nt.nodes.new('ShaderNodeMapping'); c=nt.nodes.new('ShaderNodeTexCoord'); r=nt.nodes.new('ShaderNodeValToRGB')
    m.inputs['Rotation'].default_value=(0,math.radians(90),0); m.inputs['Location'].default_value=(.5,0,0); m.inputs['Scale'].default_value=(.5,.5,.5)
    nt.links.new(c.outputs['Generated'],m.inputs['Vector']); nt.links.new(m.outputs['Vector'],g.inputs['Vector']); nt.links.new(g.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],bg.inputs['Color'])
    e=r.color_ramp.elements; e[0].color=(.80,.90,1.0,1); e[1].color=(.42,.50,.26,1); bg.inputs['Strength'].default_value=.62
    return sc
def aponta(o,alvo=(0,0,0)): o.rotation_euler=(Vector(alvo)-o.location).to_track_quat('-Z','Y').to_euler()
def luzes(alvo=(0,0,.4),f=1.0,contra=1.0):
    for loc,en,tam,cor in (((-3.2,-4.2,5.2),420*f,3.2,(1,.965,.90)),((3.6,3.2,3.4),430*f*contra,1.7,(1,.72,.42)),((-3.8,3.0,3.0),150*f*contra,2.0,(1,.80,.58)),((3.5,-4.0,1.6),70*f,3.5,(.86,.93,1))):
        l=bpy.data.lights.new('a','AREA'); l.energy=en; l.size=tam; l.color=cor; o=bpy.data.objects.new('a',l); o.location=loc; bpy.context.collection.objects.link(o); aponta(o,alvo)
def camera(largura,altura,centro=(0,0,.4),graus=20,px=512):
    sc=bpy.context.scene; c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=max(largura,altura); o=bpy.data.objects.new('c',c); a=math.radians(graus); d=Vector((0,-math.cos(a),math.sin(a)))*12; o.location=Vector(centro)+d; bpy.context.collection.objects.link(o); aponta(o,centro); sc.camera=o; sc.render.resolution_x=round(px*largura/max(largura,altura)); sc.render.resolution_y=round(px*altura/max(largura,altura)); return o
def grava(nome,amostras=None):
    sc=bpy.context.scene
    if amostras: sc.cycles.samples=amostras
    sc.render.filepath=SAIDA+nome+'.png'; t=time.time(); bpy.ops.render.render(write_still=True); print('ok',nome,round(time.time()-t,1),'s',flush=True)
def lin(h): # cor #hex sRGB -> linear
    h=h.lstrip('#'); v=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple(((c+.055)/1.055)**2.4 if c>.04045 else c/12.92 for c in v)+(1,)
class Mat:
    def __init__(s,nome,cor,rug=.6,**k):
        s.m=bpy.data.materials.new(nome); s.m.use_nodes=True; s.nt=s.m.node_tree; s.b=s.nt.nodes['Principled BSDF']; s.b.inputs['Base Color'].default_value=lin(cor) if isinstance(cor,str) else cor; s.b.inputs['Roughness'].default_value=rug
        for a,v in k.items(): s.b.inputs[a.replace('_',' ')].default_value=v
        s.tc=None
    def coord(s,tipo='Object'):
        if not s.tc: s.tc=s.nt.nodes.new('ShaderNodeTexCoord')
        return s.tc.outputs[tipo]
    def ruido(s,escala,detalhe=4,rug=.55,estica=(1,1,1),tipo='Object'):
        n=s.nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=escala; n.inputs['Detail'].default_value=detalhe; n.inputs['Roughness'].default_value=rug; mp=s.nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=estica; s.nt.links.new(s.coord(tipo),mp.inputs['Vector']); s.nt.links.new(mp.outputs['Vector'],n.inputs['Vector']); return n.outputs[0]
    def voronoi(s,escala,estica=(1,1,1),saida=0,tipo='Object'):
        n=s.nt.nodes.new('ShaderNodeTexVoronoi'); n.inputs['Scale'].default_value=escala; mp=s.nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=estica; s.nt.links.new(s.coord(tipo),mp.inputs['Vector']); s.nt.links.new(mp.outputs['Vector'],n.inputs['Vector']); return n.outputs[saida]
    def rampa(s,fac,paradas,inter='LINEAR'):
        r=s.nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation=inter; e=r.color_ramp.elements
        while len(e)<len(paradas): e.new(.5)
        for q,(p,c) in zip(e,paradas): q.position=p; q.color=lin(c) if isinstance(c,str) else c
        s.nt.links.new(fac,r.inputs[0]); return r.outputs[0]
    def cor(s,saida): s.nt.links.new(saida,s.b.inputs['Base Color']); return s
    def mistura(s,fac,a,b):
        n=s.nt.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; A=[i for i in n.inputs if i.name=='A' and i.type=='RGBA'][0]; B=[i for i in n.inputs if i.name=='B' and i.type=='RGBA'][0]; F=[i for i in n.inputs if i.name.startswith('Factor') and i.type=='VALUE'][0]
        for q,v in ((A,a),(B,b)):
            if isinstance(v,str): q.default_value=lin(v)
            elif isinstance(v,tuple): q.default_value=v
            else: s.nt.links.new(v,q)
        if isinstance(fac,(int,float)): F.default_value=fac
        else: s.nt.links.new(fac,F)
        return [o for o in n.outputs if o.type=='RGBA'][0]
    def relevo(s,alt,forca=.3,dist=.02):
        n=s.nt.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value=forca; n.inputs['Distance'].default_value=dist; s.nt.links.new(alt,n.inputs['Height'])
        ant=[l for l in s.nt.links if l.to_socket==s.b.inputs['Normal']]
        if ant: s.nt.links.new(ant[0].from_socket,n.inputs['Normal'])
        s.nt.links.new(n.outputs[0],s.b.inputs['Normal']); return s
def tecido(nome,cor,cor2=None,trama=60,relevo=.35,rug=.92):
    m=Mat(nome,cor,rug,Sheen_Weight=.35,Sheen_Roughness=.5); n=m.ruido(9,5,.6); m.cor(m.rampa(n,[(.25,cor2 or cor),(.75,cor)])) if cor2 else None
    m.relevo(m.voronoi(trama),relevo,.012); m.relevo(m.ruido(6,3),.18,.05); return m
def malha(nome,verts,faces,mat=None,liso=True,sub=0,espessura=0,bisel=0):
    me=bpy.data.meshes.new(nome); me.from_pydata([tuple(v) for v in verts],[],faces); me.update(); o=bpy.data.objects.new(nome,me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(mat.m if isinstance(mat,Mat) else mat)
    if liso:
        for p in me.polygons: p.use_smooth=True
    if espessura: s=o.modifiers.new('s','SOLIDIFY'); s.thickness=espessura; s.offset=0
    if bisel: b=o.modifiers.new('b','BEVEL'); b.width=bisel; b.segments=3
    if sub: d=o.modifiers.new('d','SUBSURF'); d.levels=sub; d.render_levels=sub
    return o
def torno(perfil,mat,seg=96,sub=1,nome='torno'): # perfil [(r,z)...]
    v=[];f=[];n=len(perfil)
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,z in perfil: v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(seg):
        for j in range(n-1): a=i*n+j; b=((i+1)%seg)*n+j; f.append((a,b,b+1,a+1))
    return malha(nome,v,f,mat,sub=sub)
def esfera(p,r,mat,esc=(1,1,1),rot=(0,0,0),seg=32,deforma=0,esc_ruido=2,semente=0):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=1)
    if deforma:
        for v in bm.verts: n=noise.noise(v.co*esc_ruido+Vector((semente,semente*1.7,-semente))); v.co*=1+deforma*n
    me=bpy.data.meshes.new('e'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('e',me); bpy.context.collection.objects.link(o); o.location=p; o.scale=(r*esc[0],r*esc[1],r*esc[2]); o.rotation_euler=rot; me.materials.append(mat.m if isinstance(mat,Mat) else mat)
    for q in me.polygons: q.use_smooth=True
    return o
def tubo(pontos,raio,mat,fecha=False,raios=None,res=6,suave=True,nome='tubo'):
    c=bpy.data.curves.new(nome,'CURVE'); c.dimensions='3D'; c.bevel_depth=raio; c.bevel_resolution=res; s=c.splines.new('NURBS' if suave else 'POLY'); s.points.add(len(pontos)-1); s.use_cyclic_u=fecha
    if suave: s.order_u=4; s.use_endpoint_u=not fecha; s.resolution_u=6
    for i,(q,p) in enumerate(zip(s.points,pontos)): q.co=(*p,1); q.radius=raios[i] if raios else 1
    c.use_fill_caps=True; o=bpy.data.objects.new(nome,c); bpy.context.collection.objects.link(o); c.materials.append(mat.m if isinstance(mat,Mat) else mat); return o
def clona(o,p,rot=(0,0,0),esc=1):
    n=bpy.data.objects.new(o.name,o.data); bpy.context.collection.objects.link(n); n.location=p; n.rotation_euler=rot; n.scale=(esc,esc,esc) if isinstance(esc,(int,float)) else esc; return n
def some(o): o.hide_render=True; return o

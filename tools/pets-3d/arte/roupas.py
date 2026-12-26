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
F={k:globals()[v] for k,v in VELHAS.items()}; PESCOCO={'bandana','bowtie','medal','scarf'}
# na máscara, por nome do material: vermelho = pano, que recebe a cor; verde = desenho ou vivo, que escurece ou clareia para não sumir; preto = fica como está. Estampa: a figura dela diz o que é desenho
PANO={'band':{'t'},'cap':{'az','bo'},'beanie':{'la','lz'},'bow':{'l'},'bandana':{'bd','bd2'},'bowtie':{'gv','gc'}}; RISCO={'cap':{'bo'},'beanie':{'lb','lz'}}; ESTAMPA={'bandana':{'bd','bd2'},'bowtie':{'gv'}}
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

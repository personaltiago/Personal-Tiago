# Ida e volta pelo Blender de verdade: abre o molde, confere esqueleto e pesos, estica uma orelha só para provar que a escultura passa, e exporta.
# python prova/blender.py entrada.glb saida.glb [puxa]
import bpy,sys
ent,sai,*r=sys.argv[1:]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=ent)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; ms=[o for o in bpy.data.objects if o.type=='MESH' and o.parent==arm or o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
print('blender',bpy.app.version_string,'ossos',len(arm.data.bones),'malhas',len(ms),'vértices',sum(len(o.data.vertices) for o in ms),'triângulos',sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in ms),'materiais',[m.name for m in bpy.data.materials])
if r and r[0]=='puxa':
    for o in ms:
        g={o.vertex_groups[k].index for k in('orelhaE',) if k in o.vertex_groups}
        for v in o.data.vertices:
            w=sum(x.weight for x in v.groups if x.group in g)
            if w>.01: v.co.z+=.45*w # no Blender, z é para cima
bpy.ops.export_scene.gltf(filepath=sai,export_format='GLB',export_attributes=True,export_animations=False,export_yup=True,export_image_format='AUTO',export_def_bones=False)

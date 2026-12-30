import bpy,sys,json
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/cou/'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='J:/Download/Serveur/Carte Dune OK/DuneMap/cabine/models/CABW_2H_Hark_Rifle_01_Tier_01_Frame_01_7b994e.glb')
o=[x for x in bpy.data.objects if x.type=='MESH'][0];bpy.context.view_layer.objects.active=o
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0006);bpy.ops.object.mode_set(mode='OBJECT')
m=o.modifiers.new('d','DECIMATE');m.ratio=.24;d=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();d.calc_loop_triangles()
v=[[p.co.x,p.co.z,-p.co.y] for p in d.vertices];json.dump(dict(v=v,t=[list(t.vertices) for t in d.loop_triangles]),open(S+'fusil.json','w'));print('FUSIL',len(v),len(d.loop_triangles))

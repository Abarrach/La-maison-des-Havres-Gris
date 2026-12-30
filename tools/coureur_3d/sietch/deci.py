import bpy,json,base64,os
import numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=os.path.abspath('m/SM_Env_Prop_Frem_Glowglobe.glb'))
o=[x for x in bpy.data.objects if x.type=='MESH'][0];bpy.context.view_layer.objects.active=o;o.select_set(True)
m=o.modifiers.new('w','WELD');m.merge_threshold=.0004;d=o.modifiers.new('d','DECIMATE');d.ratio=.42
g=bpy.context.evaluated_depsgraph_get();me=o.evaluated_get(g).to_mesh();me.calc_loop_triangles();v=np.array([list(o.matrix_world@x.co) for x in me.vertices]);v=np.stack([v[:,0],v[:,2]-.33,-v[:,1]],1);t=np.array([list(x.vertices) for x in me.loop_triangles])
print('GLOBE',len(v),len(t),v.min(0),v.max(0));b=lambda a:base64.b64encode(a.tobytes()).decode()
json.dump(dict(v=b(np.round(v*32767).astype('<i2')),t=b(t.astype('<u2'))),open('globe.json','w'))

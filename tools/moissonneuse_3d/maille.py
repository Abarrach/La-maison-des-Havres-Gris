import bpy,math,bmesh,numpy as np
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/moi/'
CIBLE=14500
bpy.ops.wm.open_mainfile(filepath=S+'brut.blend')
o=[x for x in bpy.data.objects if x.type=='MESH'][0]
o.data.transform(o.matrix_world);o.matrix_world.identity()
N=[('chassis',6763),('feuAR',20),('feuAV',18),('cockpit',2695),('feuAV',21),('chenilles',8134),('bec',7234),('cuve',4954),('moteur',2832),('energie',1508),('interieur',4488),('ecran',6),('vitre',64)]
noms=['chassis','cockpit','chenilles','bec','cuve','moteur','energie','vitre','feuAR','feuAV','jette']
idx=np.concatenate([np.full(n,noms.index(k) if k in noms else noms.index('jette')) for k,n in N])
me=o.data;me.materials.clear()
for k in noms: me.materials.append(bpy.data.materials.new(k))
me.polygons.foreach_set('material_index',idx.astype('i4'));me.update()
bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
parts=[x for x in bpy.data.objects if x.type=='MESH'];haut=[]
for x in parts:
  k=x.data.materials[x.data.polygons[0].material_index].name;x.name='H_'+k;m=x.data.materials[k];x.data.materials.clear();x.data.materials.append(m);x.data.polygons.foreach_set('material_index',np.zeros(len(x.data.polygons),'i4'))
  if k=='jette': bpy.data.objects.remove(x);continue
  haut.append(x)
bas=[];tot=sum(len(x.data.polygons) for x in haut)
for x in haut:
  k=x.name[2:]
  b=x.copy();b.data=x.data.copy();b.name='B_'+k;bpy.context.collection.objects.link(b);bas.append(b)
  if b.data.has_custom_normals:
    bpy.context.view_layer.objects.active=b;bpy.ops.object.select_all(action='DESELECT');b.select_set(True);bpy.ops.mesh.customdata_custom_splitnormals_clear()
  bm=bmesh.new();bm.from_mesh(b.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0012);bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=.0005)
  # ilots minuscules : vis invisibles a la vitesse de la course
  vu=set();jete=[]
  for v in bm.verts:
    if v in vu: continue
    pile=[v];il=[];vu.add(v)
    while pile:
      q=pile.pop();il.append(q)
      for e in q.link_edges:
        w=e.other_vert(q)
        if w not in vu: vu.add(w);pile.append(w)
    p=np.array([q.co[:] for q in il]);d=np.linalg.norm(p.max(0)-p.min(0))
    if d<.16 and not k.startswith('feu'): jete+=il
  n0=len(bm.faces);bmesh.ops.delete(bm,geom=jete,context='VERTS')
  # faces du dessous jamais vues
  if k in('chassis','moteur','energie','cuve'):
    sous=[f for f in bm.faces if f.normal.z<-.9 and f.calc_center_median().z<1.05];bmesh.ops.delete(bm,geom=sous,context='FACES')
  bm.to_mesh(b.data);bm.free()
  n1=len(b.data.polygons)
  if not k.startswith('feu') and k!='vitre':
    m=b.modifiers.new('d','DECIMATE');m.decimate_type='COLLAPSE';m.ratio={'cuve':1,'cockpit':.72,'chenilles':.5,'chassis':.5,'bec':.3,'moteur':.25}.get(k,.35);m.use_collapse_triangulate=True
  bpy.context.view_layer.objects.active=b;bpy.ops.object.select_all(action='DESELECT');b.select_set(True)
  bpy.ops.object.convert(target='MESH')
  print('PIECE',k,len(x.data.polygons),'->',n1,'->',len(b.data.polygons))
# une seule maille basse (sans feux) + depliage unique
corps=[b for b in bas if not b.name.startswith('B_feu')]
bpy.ops.object.select_all(action='DESELECT')
for b in corps:b.select_set(True)
bpy.context.view_layer.objects.active=corps[0];bpy.ops.object.join();B=bpy.context.object;B.name='BAS'
for u in list(B.data.uv_layers):B.data.uv_layers.remove(u)
B.data.uv_layers.new(name='atlas')
for p in B.data.polygons:p.use_smooth=True
B.data.use_auto_smooth=True;B.data.auto_smooth_angle=math.radians(38)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.0012,area_weight=.0);bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=.0012,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
print('BAS',len(B.data.polygons),B.dimensions[:])
bpy.ops.wm.save_as_mainfile(filepath=S+'maille.blend')
sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH';sc.display.shading.light='STUDIO';sc.display.shading.show_cavity=True;sc.render.resolution_x=960;sc.render.resolution_y=600
from mathutils import Vector
c=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(c);sc.camera=c;c.data.lens=48
for t in('H','B'):
  for x in bpy.data.objects:
    if x.type=='MESH': x.hide_render=(x.name.startswith('H_')!=(t=='H'))
  for n,p in{'ar':(-22,-10,8),'av':(20,-13,8)}.items():
    c.location=p;c.rotation_euler=(Vector((1 if n=='av' else 0,0,2.8))-c.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=S+f'm_{t}_{n}.png';bpy.ops.render.render(write_still=True)

import bpy,math,bmesh,json,struct,numpy as np
from mathutils import Vector
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/orn/';R='J:/Download/Serveur/Carte Dune OK/DuneMap/'
def js(p): b=open(p,'rb').read();return json.loads(b[20:20+struct.unpack('<I',b[12:16])[0]])
f=R+'models_planner/SM_Composite_AMO_Ornithopter_Medium.glb';j=js(f);j0=js(R+'models/SM_Composite_AMO_Ornithopter_Medium.glb')
P=j['meshes'][0]['primitives'];noms=[j0['materials'][p['material']]['name'].replace('ML_AMO_','').replace('MI_AMO_','') for p in j0['meshes'][0]['primitives']];cpt=[j['accessors'][p['indices']]['count']//3 for p in P]
rel={n:((p.get('extras') or {}).get('masque') or '').replace('_M','_N') for n,p in zip(noms,P)};print('MASQUES',rel);json.dump(rel,open(S+'rel.json','w'))
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f)
o=[x for x in bpy.data.objects if x.type=='MESH'][0];o.data.transform(o.matrix_world);o.parent=None;o.matrix_world.identity();me=o.data
me.materials.clear()
for n in noms: me.materials.append(bpy.data.materials.new(n))
me.polygons.foreach_set('material_index',np.repeat(np.arange(len(noms)),cpt).astype('i4'));me.update()
bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
GARDE={'Body':.75,'Chassis':.45,'Cockpit':.8,'Glass':1,'Inventory':.22,'PSU':.25,'Tails':.33,'DF_Wings':.55,'Membranes':1}
haut=[]
for x in [q for q in bpy.data.objects if q.type=='MESH']:
  k=x.data.materials[x.data.polygons[0].material_index].name;m=x.data.materials[k]
  if k not in GARDE: bpy.data.objects.remove(x);continue
  x.data.materials.clear();x.data.materials.append(m);x.data.polygons.foreach_set('material_index',np.zeros(len(x.data.polygons),'i4'));x.name='H_'+k;haut.append(x)
def ilots(bm):
  vu=set()
  for v in bm.verts:
    if v in vu: continue
    pile=[v];il=[];vu.add(v)
    while pile:
      q=pile.pop();il.append(q)
      for e in q.link_edges:
        w=e.other_vert(q)
        if w not in vu: vu.add(w);pile.append(w)
    p=np.array([q.co[:] for q in il]);yield il,p.min(0),p.max(0)
# une seule aile : cote +y, rangee du milieu
for x in haut:
  if x.name in('H_DF_Wings','H_Membranes'):
    bm=bmesh.new();bm.from_mesh(x.data);w=bm.copy();bmesh.ops.remove_doubles(w,verts=w.verts,dist=.0012)
    bo=[(a,b) for il,a,b in ilots(w) if (a[1]+b[1])/2>0 and -2.6<(a[0]+b[0])/2<-.9];w.free()
    # sur la maille non soudee : garder les sommets d'un ilot retenu
    jete=[]
    for il,a,b in ilots(bm):
      c=(a+b)/2
      if not any((c>=p-.002).all() and (c<=q+.002).all() for p,q in bo) or c[1]<0 or not -2.65<c[0]<-.88: jete+=il
    bmesh.ops.delete(bm,geom=jete,context='VERTS');bm.to_mesh(x.data);bm.free();v=np.array([q.co[:] for q in x.data.vertices]);print('AILE',x.name,len(x.data.polygons),v.min(0),v.max(0))
bas=[]
for x in haut:
  k=x.name[2:];b=x.copy();b.data=x.data.copy();b.name='B_'+k;bpy.context.collection.objects.link(b);bpy.context.view_layer.objects.active=b;bpy.ops.object.select_all(action='DESELECT');b.select_set(True)
  if b.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
  bm=bmesh.new();bm.from_mesh(b.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0012);bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=.0005)
  je=[]
  if k not in('Glass','Membranes'):
    for il,a,c in ilots(bm):
      if np.linalg.norm(c-a)<(.22 if k!='DF_Wings' else .3): je+=il
  bmesh.ops.delete(bm,geom=je,context='VERTS');bm.to_mesh(b.data);bm.free();n1=len(b.data.polygons)
  if GARDE[k]<1: m=b.modifiers.new('d','DECIMATE');m.ratio=GARDE[k];m.use_collapse_triangulate=True
  bpy.ops.object.convert(target='MESH');print('PIECE',k,len(x.data.polygons),n1,len(b.data.polygons));bas.append(b)
bpy.ops.object.select_all(action='DESELECT')
co=[b for b in bas if b.name!='B_Membranes']
for b in co:b.select_set(True)
bpy.context.view_layer.objects.active=co[0];bpy.ops.object.join();B=bpy.context.object;B.name='BAS'
for u in list(B.data.uv_layers):B.data.uv_layers.remove(u)
B.data.uv_layers.new(name='atlas');[setattr(p,'use_smooth',True) for p in B.data.polygons];B.data.use_auto_smooth=True;B.data.auto_smooth_angle=math.radians(35)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.0012);bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=.0012,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
print('BAS',len(B.data.polygons),B.dimensions[:]);bpy.ops.wm.save_as_mainfile(filepath=S+'maille.blend')
sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH';sc.display.shading.light='STUDIO';sc.display.shading.show_cavity=True;sc.render.resolution_x=960;sc.render.resolution_y=600
c=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(c);sc.camera=c;c.data.lens=48
for t in('H','B'):
  for x in bpy.data.objects:
    if x.type=='MESH': x.hide_render=(x.name.startswith('H_')!=(t=='H'))
  for n,p in{'ar':(-32,7,8),'av':(16,-15,8)}.items():
    c.location=p;c.rotation_euler=(Vector((-4,1,3))-c.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=S+f'm_{t}_{n}.png';bpy.ops.render.render(write_still=True)

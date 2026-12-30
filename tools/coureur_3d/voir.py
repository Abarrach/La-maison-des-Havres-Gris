import bpy,sys;sys.path.insert(0,'C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/cou')
from commun import *
import math
bpy.ops.wm.read_factory_settings(use_empty=True)
s=squel();N=s['noms'];B=monde(trs(s['q'],s['p']),s['par']);BI=np.linalg.inv(B)
def pose(an,f):
  a=anim(an);q=np.array(s['q'],float);p=np.array(s['p'],float);d={n:i for i,n in enumerate(a['noms'])}
  for i,n in enumerate(N):
    if n in d and 'cloth' not in n:
      k=a['q'][d[n]]
      if k: q[i]=k[f%len(k)]
      if n=='pelvis' and a['p'][d[n]]: k=a['p'][d[n]];p[i]=k[f%len(k)]
  return P@(monde(trs(q,p),s['par'])@BI)@Pi
def objet(lod,M,x,y,rot):
  for r in pieces(lod):
    if M is None: v=r['v']
    else:
      J=np.array([N.index(n) for n in r['jn']]);A=M[J][r['j']];h=np.c_[r['v'],np.ones(len(r['v']))]
      v=np.einsum('vaij,vj,va->vi',A,h,r['w']/r['w'].sum(1,keepdims=True))[:,:3]
    v=np.stack([v[:,0],-v[:,2],v[:,1]],1);c,q=math.cos(rot),math.sin(rot);v=np.stack([c*v[:,0]-q*v[:,1]+x,q*v[:,0]+c*v[:,1]+y,v[:,2]],1)
    m=bpy.data.meshes.new(r['nom']);m.from_pydata(v.tolist(),[],r['t'].tolist());m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));o=bpy.data.objects.new(r['nom'],m);bpy.context.collection.objects.link(o)
    mt=bpy.data.materials.new('x');mt.diffuse_color={'Cape_Cape':(.55,.42,.28,1),'Cape_Hood':(.6,.47,.32,1),'Suit':(.2,.18,.16,1)}.get(r['nom'],(.12,.1,.09,1));m.materials.append(mt)
objet(1,None,0,0,0)
for i,(a,f) in enumerate((('A_Human_N_Sprint_01_F',0),('A_Human_N_Sprint_01_F',5),('A_Human_N_Sprint_01_F',10),('A_Human_Slide_01_Loop',5),('A_Human_JumpRun_01_Calm_F_Apex',6))): objet(1,pose(a,f),1.4*(i+1),0,math.pi*(.75))
objet(2,pose('A_Human_N_Sprint_01_F',5),1.4*6,0,math.pi*.75)
sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH';sc.display.shading.light='STUDIO';sc.display.shading.color_type='MATERIAL';sc.display.shading.show_cavity=True;sc.display.shading.show_shadows=True
c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=9.9;o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);o.location=(4.2,-10,.95);o.rotation_euler=(math.pi/2,0,0);sc.camera=o
sc.render.resolution_x=1900;sc.render.resolution_y=480;sc.render.filepath=S+'voir.png';bpy.ops.render.render(write_still=True)

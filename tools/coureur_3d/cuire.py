import bpy,sys;sys.path.insert(0,'C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/cou')
from commun import *
W,H=2048,1536;CASE={'Suit':(0,0,1024),'Cape_Cape':(1024,0,1024),'Cape_Hood':(0,1024,512),'Gloves':(512,1024,512),'Boots':(1024,1024,512)}
LOD={'Suit':2,'Cape_Cape':2,'Cape_Hood':1,'Gloves':2,'Boots':2}
R=[r for l in(1,2) for r in pieces(l) if LOD[r['nom']]==l]
bpy.ops.wm.read_factory_settings(use_empty=True)
# --- ombre des creux : cuisson sur la pose de repos
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=24
im=bpy.data.images.new('ao',W//2,H//2,float_buffer=True);im.generated_color=(1,1,1,1)
mt=bpy.data.materials.new('m');mt.use_nodes=True;t=mt.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;mt.node_tree.nodes.active=t
for r in R:
  v=np.stack([r['v'][:,0],-r['v'][:,2],r['v'][:,1]],1);m=bpy.data.meshes.new(r['nom']);m.from_pydata(v.tolist(),[],r['t'].tolist());o=bpy.data.objects.new(r['nom'],m);bpy.context.collection.objects.link(o)
  x,y,s=CASE[r['nom']];uv=r['uv'].copy();uv=np.stack([(x+uv[:,0]*s)/W,1-(y+uv[:,1]*s)/H],1);r['uva']=uv
  l=m.uv_layers.new(name='a');l.data.foreach_set('uv',uv[r['t'].reshape(-1)].astype('f4').reshape(-1));m.materials.append(mt);m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));o.select_set(True);bpy.context.view_layer.objects.active=o
sc.world=bpy.data.worlds.new('w');sc.world.light_settings.distance=.35
bpy.ops.object.bake(type='AO',margin=8);ao=np.array(im.pixels[:],'f4').reshape(H//2,W//2,4)[::-1,:,0].repeat(2,0).repeat(2,1);print('AO',ao.mean())
def charge(n,s):
  try: i=bpy.data.images.load(S+f'tex/T_Char_Clothing_FremenStillsuit_{n}.png')
  except Exception: return None
  i.colorspace_settings.name='Non-Color';i.scale(s,s);return np.array(i.pixels[:],'f4').reshape(s,s,4)[::-1]
C=np.zeros((H,W,3),'f4');Nn=np.zeros((H,W,3),'f4');Nn[...]=(.5,.5,1);O=np.ones((H,W,3),'f4')
mx=lambda a,b,k:a*(1-k)+np.array(b,'f4')*k
rg=lambda v,a,b:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))[...,None]
yy,xx=np.mgrid[0:H,0:W];rng=np.random.default_rng(3);g=rng.random((H//8,W//8)).repeat(8,0).repeat(8,1);fin=rng.random((H,W))
for n,(x,y,s) in CASE.items():
  M=charge(n+'_M',s);N=charge(n+'_N',s);z=(slice(y,y+s),slice(x,x+s));A=ao[z];f=fin[z][...,None]
  if M is None: M=np.zeros((s,s,4),'f4');M[...,1]=.4
  a=np.ones((s,s,3),'f4');r_,g_,al=M[...,0],M[...,1],M[...,3]
  if 'Cape' in n:
    c=a*np.array((.36,.255,.155));c=mx(c,(.24,.16,.092),rg(1-g_,.45,.95)*.75);c=mx(c,(.52,.40,.26),rg(r_,.35,.95)*.45);c=mx(c,(.55,.37,.20),rg(al,.18,.5)*.45);c*=.90+.2*f;ru=.88
    if n=='Cape_Hood': c*=1.06
  else:
    c=a*np.array({'Suit':(.060,.052,.046),'Gloves':(.045,.037,.032),'Boots':(.052,.041,.033)}[n]);c=mx(c,(.105,.088,.072),rg(g_,.25,.8)*.7);c=mx(c,(.30,.235,.165),rg(r_,.45,1.)*.55);c=mx(c,(.42,.27,.14),rg(al,.16,.5)*.38);ru=.58
  c*=(.35+.65*np.clip(A,0,1))[...,None];C[z]=c;O[z]=np.stack([A,np.clip(ru+.25*al,0,1),np.full_like(A,1. if 'Cape' in n else 0.)],-1)
  X=N[...,0]*2-1;Y=N[...,1]*2-1;Z=np.sqrt(np.clip(1-X*X-Y*Y,.04,1));vide=(N[...,0]<.02)&(N[...,1]<.02);X[vide]=Y[vide]=0;Z[vide]=1
  Nn[z]=np.stack([X*.5+.5,-Y*.5+.5,Z*.5+.5],-1)
C=np.where(C<=.0031308,C*12.92,1.055*np.clip(C,1e-6,1)**(1/2.4)-.055)
for k,v in(('c',C),('n',Nn),('o',O)):
  i=bpy.data.images.new(k,W,H);p=np.ones((H,W,4),'f4');p[...,:3]=np.clip(v,0,1)[::-1];i.colorspace_settings.name='Non-Color';i.pixels.foreach_set(p.reshape(-1));i.filepath_raw=S+f'cou_{k}.png';i.file_format='PNG';i.save()
import pickle;pickle.dump(R,open(S+'pieces.pkl','wb'));print('tri',sum(len(r['t']) for r in R))

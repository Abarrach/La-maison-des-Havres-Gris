import bpy,json,numpy as np,base64
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/moi/'
bpy.ops.wm.open_mainfile(filepath=S+'maille.blend');EC=2.1;X0=-7.24
def geo(o,uv=True):
  me=o.data;me.calc_loop_triangles();me.calc_normals_split()
  v=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',v);v=v.reshape(-1,3)
  l=np.empty(len(me.loops),'i4');me.loops.foreach_get('vertex_index',l)
  n=np.empty(len(me.loops)*3,'f4');me.loops.foreach_get('normal',n);n=n.reshape(-1,3)
  t=np.empty(len(me.loop_triangles)*3,'i4');me.loop_triangles.foreach_get('loops',t)
  P=v[l][t];Nn=n[t]
  # blender (x avant, -y droite, z haut) -> jeu (-z avant, y haut) : (x,y,z) -> (-y, z, -x)
  f=lambda a,d=0:np.stack([-a[:,1],a[:,2],-(a[:,0]-d)],1)
  P=f(P,X0)*EC;Nn=f(Nn)
  if uv: u=np.empty(len(me.loops)*2,'f4');me.uv_layers['atlas'].data.foreach_get('uv',u);U=u.reshape(-1,2)[t]
  else: U=np.zeros((len(P),2),'f4')
  return P,Nn,U
P,N,U=geo(bpy.data.objects['BAS']);LIM=40.
pi=np.round(P/LIM*32767).astype('<i2');ni=np.clip(np.round(N*127),-127,127).astype('i1');ui=np.clip(np.round(U*65535),0,65535).astype('<u2')
cle=np.concatenate([pi.astype('i4'),ni.astype('i4'),ui.astype('i4')],1);q,ix,inv=np.unique(cle,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1)
# ordre d'apparition : meilleur pour le cache de sommets
o=np.argsort(ix);r=np.empty_like(o);r[o]=np.arange(len(o));ix=ix[o];inv=r[inv]
b=lambda a:base64.b64encode(a.tobytes()).decode()
pad=lambda a:np.concatenate([a,np.zeros((len(a),1),a.dtype)],1)
feu={}
for k in('B_feuAR','B_feuAV'):
  p,_,_=geo(bpy.data.objects[k],False);feu[k[2:]]=[round(float(x),2) for x in p.reshape(-1)]
assert len(ix)<65536
json.dump({'n':len(ix),'lim':LIM,'p':b(pi[ix]),'q':b(ni[ix]),'u':b(ui[ix]),'i':b(inv.astype('<u2')),**feu},open(S+'moi.json','w'))
print('SORTIE sommets',len(ix),'tri',len(inv)//3,'min',P.min(0),'max',P.max(0),'feux',{k:(np.array(v).reshape(-1,3).min(0).tolist(),np.array(v).reshape(-1,3).max(0).tolist()) for k,v in feu.items()})

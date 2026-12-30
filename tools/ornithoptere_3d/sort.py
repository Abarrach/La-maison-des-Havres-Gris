import bpy,json,numpy as np,base64
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/orn/';bpy.ops.wm.open_mainfile(filepath=S+'maille.blend')
EC=.72;C0=np.array([-4.5,0,3.05]);PIV=np.array([-1.32,2.31,3.65]);LIM=18.
f=lambda a:np.stack([-a[:,1],a[:,2],-a[:,0]],1)
B=bpy.data.objects['BAS'];me=B.data;me.calc_loop_triangles();me.calc_normals_split()
v=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',v);v=v.reshape(-1,3);l=np.empty(len(me.loops),'i4');me.loops.foreach_get('vertex_index',l)
n=np.empty(len(me.loops)*3,'f4');me.loops.foreach_get('normal',n);n=n.reshape(-1,3);u=np.empty(len(me.loops)*2,'f4');me.uv_layers['atlas'].data.foreach_get('uv',u);u=u.reshape(-1,2)
t=np.empty(len(me.loop_triangles)*3,'i4');me.loop_triangles.foreach_get('loops',t);m=np.empty(len(me.loop_triangles),'i4');me.loop_triangles.foreach_get('material_index',m)
ia=[i for i,x in enumerate(me.materials) if x.name.startswith('DF_Wings')];print('MATS',[x.name for x in me.materials])
b=lambda a:base64.b64encode(a.tobytes()).decode();S0={}
for k,g,o in(('corps',~np.isin(m,ia),C0),('aile',np.isin(m,ia),PIV)):
  T=t.reshape(-1,3)[g].reshape(-1);P=f(v[l][T]-o)*EC;P[:,2]*=1.6 if k=='aile' else 1;N=f(n[T]);U=u[T]
  q=np.concatenate([np.round(P/LIM*32767).astype('i4'),np.clip(np.round(N*127),-127,127).astype('i4'),np.clip(np.round(U*65535),0,65535).astype('i4')],1)
  _,ix,inv=np.unique(q,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);o2=np.argsort(ix);r=np.empty_like(o2);r[o2]=np.arange(len(o2));ix=ix[o2];inv=r[inv];q=q[ix]
  S0[k]={'n':len(ix),'p':b(q[:,:3].astype('<i2')),'q':b(q[:,3:6].astype('i1')),'u':b(q[:,6:].astype('<u2')),'i':b(inv.astype('<u2'))};print('SORTIE',k,len(ix),len(inv)//3,P.min(0),P.max(0))
def plat(o,piv):
  M=o.data;M.calc_loop_triangles();q=f(np.array([M.vertices[i].co[:] for t in M.loop_triangles for i in t.vertices])-piv)*EC;q[:,2]*=1.6;return [round(float(x),3) for x in q.reshape(-1)]
S0['mem']=plat(bpy.data.objects['H_Membranes'],PIV);S0['lim']=LIM
S0['att']=[[round(float(x),3) for x in f((PIV+np.array(d)-C0)[None])[0]*EC] for d in((1.35,-.29,.54),(0,0,0),(-1.77,.19,-.25))]
bo=[]
for s in(-1,1):
  q=[(-14.55,s*1.45,3.88),(-14.55,s*3.7,3.88),(-14.55,s*3.7,4.66),(-14.55,s*1.45,4.66)];bo+=[q[i] for i in((0,1,2,0,2,3) if s<0 else (0,2,1,0,3,2))]
S0['feu']=[round(float(x),3) for x in (f(np.array(bo)-C0)*EC).reshape(-1)];print('ATT',S0['att'],S0['mem'][:9]);json.dump(S0,open(S+'orn.json','w'))

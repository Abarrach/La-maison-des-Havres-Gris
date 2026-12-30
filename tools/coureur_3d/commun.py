import json,struct,numpy as np,glob
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/cou/'
def glb(p):
  b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
  T={5126:'f4',5123:'u2',5121:'u1',5125:'u4'};K={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
  def acc(i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];k=K[a['type']];d=np.dtype(T[a['componentType']]);o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0) or d.itemsize*k
    r=np.lib.stride_tricks.as_strided(np.frombuffer(B,d,offset=o,count=((a['count']-1)*st+d.itemsize*k)//d.itemsize),(a['count'],k),(st,d.itemsize)).copy()
    if a.get('normalized'): r=r.astype('f4')/np.iinfo(d).max
    return r
  return j,acc
def pieces(lod):
  R=[]
  for d,m in(('FremenStillsuit','Suit'),('FremenStillsuit_Cape','Cape')):
    j,acc=glb(S+f'out/DuneSandbox/Content/DLC/B1C4/Characters/Clothing/Fremen/{d}/Meshes/SK_Char_Clothing_FremenStillsuit_{m}_Male_LOD{lod}.glb')
    jn=[j['nodes'][i]['name'] for i in j['skins'][0]['joints']]
    for q in j['meshes'][0]['primitives']:
      a=q['attributes'];R.append(dict(nom=j['materials'][q['material']]['name'].split('Stillsuit_')[-1],v=acc(a['POSITION']),n=acc(a['NORMAL']),uv=acc(a['TEXCOORD_0']),uv1=acc(a['TEXCOORD_1']),c=acc(a['COLOR_0']),j=acc(a['JOINTS_0']).astype(int),w=acc(a['WEIGHTS_0']),t=acc(q['indices']).reshape(-1,3).astype(int),jn=jn))
  return R
def qm(q):
  x,y,z,w=[q[...,i] for i in range(4)];m=np.empty(q.shape[:-1]+(3,3))
  m[...,0,0]=1-2*(y*y+z*z);m[...,0,1]=2*(x*y-z*w);m[...,0,2]=2*(x*z+y*w);m[...,1,0]=2*(x*y+z*w);m[...,1,1]=1-2*(x*x+z*z);m[...,1,2]=2*(y*z-x*w);m[...,2,0]=2*(x*z-y*w);m[...,2,1]=2*(y*z+x*w);m[...,2,2]=1-2*(x*x+y*y);return m
def trs(q,p): m=np.zeros((len(q),4,4));m[:,:3,:3]=qm(np.array(q,float));m[:,:3,3]=p;m[:,3,3]=1;return m
def monde(L,par):
  W=np.empty_like(L)
  for i,p in enumerate(par): W[i]=L[i] if p<0 else W[p]@L[i]
  return W
def squel(m='Cape'): return json.load(open(S+f'out/SK_Char_Clothing_FremenStillsuit_{m}_Male.os.json'))
def anim(n): return json.load(open(S+f'out/{n}.anim.json'))
P=np.array([[.01,0,0,0],[0,0,.01,0],[0,.01,0,0],[0,0,0,1.]]);Pi=np.linalg.inv(P)

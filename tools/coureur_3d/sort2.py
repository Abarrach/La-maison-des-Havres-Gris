# Compléments du coureur : attaque, garde, chute ; soldat harkonnen (tenue d'assaut du jeu) ; krys
exec(open('C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/cou/sort_cou.py',encoding='utf-8').read().replace("('chute',","('ruee','A_Human_Melee_Sprint_Atk_01',0),('garde','A_Human_Melee_Idle_01_Ready',1),('mort','A_Human_Melee_Death_Light_01_Straight_Back',0),('vise','A_Human_Rifle_Idle_01_Aim',1),('chute',"))
import glob
def tri(p,q): j,acc=glb(p);a=j['meshes'][0]['primitives'];return j,acc,a
f=S+'out/DuneSandbox/Content/Dune/Environment/Props/Neut/Corpses/CorpseBuilder/SourceAssets/Corpse_HarkAssault/SK_Env_Prop_Hark_Corpse_Assault_Male_LOD2.glb'
j,acc,pr=tri(f,0);so=json.load(open(S+'out/SK_Env_Prop_Hark_Corpse_Assault_Male.os.json'));hn=so['noms'];hp=so['par'];HB=G@monde(trs(so['q'],so['p']),hp)@Gi
nomsG=[N[i] for i in G2]
def mh(i):
  while i>=0 and hn[i] not in nomsG: i=hp[i]
  return nomsG.index(hn[i]) if i>=0 else 0
BH=np.stack([HB[hn.index(n)] if n in hn else np.eye(4) for n in nomsG]);print('manquants',[n for n in nomsG if n not in hn and 'cloth' not in n]);print('écart repos m',max(np.abs(HB[hn.index(n)][:3,3]-Bg[N.index(n)][:3,3]).max() for n in nomsG if n in hn).round(3))
ZN={'Top':(0,0,512),'Bottom':(512,0,512),'Helmet':(0,512,512),'Gloves':(512,512,256),'Shoes':(768,512,256)};jn=[mh(hn.index(j['nodes'][i]['name'])) for i in j['skins'][0]['joints']];jn=np.array(jn)
P_,N_,U_,J_,W_,T_=[],[],[],[],[],[];o=0
for q in pr:
  a=q['attributes'];n=[k for k in ZN if k in j['materials'][q['material']]['name']][0];x,y,s_=ZN[n];v=acc(a['POSITION']);nn=acc(a['NORMAL']);uv=acc(a['TEXCOORD_0']);w=acc(a['WEIGHTS_0']);w=w/w.sum(1,keepdims=True);print(n,len(v),'uv',uv.min(0).round(2),uv.max(0).round(2))
  P_.append(np.stack([-v[:,0],v[:,1],-v[:,2]],1));N_.append(np.stack([-nn[:,0],nn[:,1],-nn[:,2]],1));u=uv%1.0001;U_.append(np.stack([(x+u[:,0]*s_)/1024,1-(y+u[:,1]*s_)/1024],1));J_.append(jn[acc(a['JOINTS_0']).astype(int)]);W_.append(w);T_.append(acc(q['indices']).reshape(-1,3).astype(int)+o);o+=len(v)
P_,N_,U_,J_,W_,T_=map(np.concatenate,(P_,N_,U_,J_,W_,T_));W8=np.floor(W_*255+.5).astype(int);W8[:,0]+=255-W8.sum(1);print('hark',len(P_),'sommets',len(T_),'tri',P_.min(0),P_.max(0))
D['hark']=dict(n=len(P_),inv=b64(np.linalg.inv(BH)[:,:3].astype('<f4')),v=b64(np.round(P_/2*32767).astype('<i2')),no=b64(np.clip(np.round(N_*127),-127,127).astype('i1')),uv=b64(np.round(np.clip(U_,0,1)*65535).astype('<u2')),j=b64(J_.astype('u1')),w=b64(W8.astype('u1')),t=b64(T_.astype('<u2')))
# krys : posé dans la main d'après l'os d'attache du jeu
a=anim('A_Human_Melee_Sprint_Atk_01');an=a['noms'];L=trs(a['rq'],a['rp'])
for i in range(len(an)):
  k=a['q'][i];p=a['p'][i]
  if k: L[i]=trs([k[min(9,len(k)-1)]],[p[min(9,len(p)-1)] if p else a['rp'][i]])[0]
Wm=G@monde(L,a['par'])@Gi;H=Wm[an.index('hand_r')]
j,acc,pr=tri(glob.glob(S+'out/**/SK_Wpn*Crysknife*LOD0.glb',recursive=True)[0],0);q=pr[0];at=q['attributes'];v=acc(at['POSITION']);nn=acc(at['NORMAL']);v=np.stack([-v[:,0],v[:,1],-v[:,2]],1);nn=np.stack([-nn[:,0],nn[:,1],-nn[:,2]],1);t=acc(q['indices']).reshape(-1,3).astype(int)
print('krys',v.min(0).round(3),v.max(0).round(3))
for c in('hand_attachment_base_r','primary_attach_r','wpn_root'): print(c,(np.linalg.inv(H)@Wm[an.index(c)]).round(2).tolist())
M=np.linalg.inv(H)@Wm[an.index('primary_attach_r')];ho=an.index('hand_r');print('os main héros',nomsG.index('hand_r'))
D['krys']=dict(n=len(v),m=M.T.reshape(-1).round(5).tolist(),v=b64(np.round(v/2*32767).astype('<i2')),no=b64(np.clip(np.round(nn*127),-127,127).astype('i1')),t=b64(t.astype('<u2')))
# fusil harkonnen (cabine d'essayage, allégé par deci.py), tenu comme dans la pose de visée du jeu
a=anim('A_Human_Rifle_Idle_01_Aim');an=a['noms'];L=trs(a['rq'],a['rp'])
for i in range(len(an)):
  k=a['q'][i];p=a['p'][i]
  if k: L[i]=trs([k[0]],[p[0] if p else a['rp'][i]])[0]
Wm=G@monde(L,a['par'])@Gi;H=Wm[an.index('hand_r')];F=json.load(open(S+'fusil.json'));v=np.array(F['v']);v=np.stack([-v[:,0],v[:,1],-v[:,2]],1);M=np.linalg.inv(H)@Wm[an.index('primary_attach_r')];q=(Wm[an.index('primary_attach_r')]@np.array([0,0,-1,0]));print('canon vers',q.round(2),'main',H[:3,3].round(2))
D['fusil']=dict(m=M.T.reshape(-1).round(5).tolist(),v=b64(np.round(v/2*32767).astype('<i2')),t=b64(np.array(F['t']).astype('<u2')))
json.dump(D,open(S+'coureur.json','w'),separators=(',',':'));print(os.path.getsize(S+'coureur.json')//1024,'Ko')

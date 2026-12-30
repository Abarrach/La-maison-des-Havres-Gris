from commun import *;import pickle,base64
R=pickle.load(open(S+'pieces.pkl','rb'));s=squel();N=s['noms'];par=s['par'];B=monde(trs(s['q'],s['p']),par)
G=np.array([[-.01,0,0,0],[0,0,.01,0],[0,-.01,0,0],[0,0,0,1.]]);Gi=np.linalg.inv(G);Bg=G@B@Gi
use=np.zeros(len(N))
for r in R:
  J=np.array([N.index(n) for n in r['jn']]);np.add.at(use,J[r['j']].reshape(-1),r['w'].reshape(-1))
coeur='pelvis spine_01 spine_02 spine_03 spine_04 spine_05 neck_01 neck_02 head'.split()+[a+c for a in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball') for c in('_l','_r')]
G2=[i for i,n in enumerate(N) if n in coeur or 'cloth_upper_row' in n or use[i]>=22];pos={i:k for k,i in enumerate(G2)}
def monte(i):
  while i not in pos and i>=0: i=par[i]
  return pos.get(i,0)
rp=[-1 if i==N.index('pelvis') else monte(par[i]) for i in G2];nb=len(G2);print('os',nb,'cape',sum('cloth' in N[i] for i in G2))
def quat(m):
  q=np.empty((len(m),4))
  for i,a in enumerate(m[:,:3,:3]):
    K=np.array([[a[0,0]-a[1,1]-a[2,2],0,0,0],[a[0,1]+a[1,0],a[1,1]-a[0,0]-a[2,2],0,0],[a[0,2]+a[2,0],a[1,2]+a[2,1],a[2,2]-a[0,0]-a[1,1],0],[a[2,1]-a[1,2],a[0,2]-a[2,0],a[1,0]-a[0,1],a[0,0]+a[1,1]+a[2,2]]])
    w,v=np.linalg.eigh(K);q[i]=v[:,-1]*(1 if v[3,-1]>=0 else -1)
  return q
def locaux(Wg):
  W=Wg[G2];L=W.copy()
  for k,p in enumerate(rp):
    if p>=0: L[k]=np.linalg.inv(W[p])@W[k]
  return L
b64=lambda a:base64.b64encode(a.tobytes()).decode();AN={}
for nom,f,boucle in(('sprint','A_Human_N_Sprint_01_F',1),('course','A_Human_N_Run_01_F',1),('saut_a','A_Human_JumpRun_01_Calm_F_In',0),('saut_b','A_Human_JumpRun_01_Calm_F_Apex',0),('gliss_a','A_Human_Slide_01_In',0),('gliss_b','A_Human_Slide_01_Loop',1),('gliss_c','A_Human_Slide_01_Out',0),('attente','A_Human_Idle_01',1),('trebuche','A_Human_Hit_Stumble_01_F_CW',0),('trebuche2','A_Human_Hit_Stumble_01_B_CW',0),('chute','A_Human_Melee_Death_Light_01_Straight_Front',0)):
  a=anim(f);d={n:i for i,n in enumerate(a['noms'])};n=a['n'];pas=8 if nom=='vise' else 2 if n>70 else 1;fr=list(range(0,n,pas));Q=[];Pp=[]
  for x in fr:
    q=np.array(s['q'],float);p=np.array(s['p'],float)
    for i,m in enumerate(N):
      if m in d and 'cloth' not in m and m!='root':
        k=a['q'][d[m]]
        if k: q[i]=k[min(x,len(k)-1)]
        if m=='pelvis' and a['p'][d[m]]: k=a['p'][d[m]];p[i]=k[min(x,len(k)-1)]
    L=locaux(G@monde(trs(q,p),par)@Gi);Q.append(quat(L));Pp.append(L[:,:3,3])
  Q=np.array(Q);Pp=np.array(Pp);var=[k for k in range(nb) if np.ptp(Pp[:,k],0).max()>.002]
  AN[nom]={'n':len(fr),'dur':round(a['duree'],4),'b':boucle,'q':b64(np.round(Q*32767).astype('<i2')),'pv':var,'p':b64(Pp[0].astype('<f4')),'pp':b64(Pp[:,var].astype('<f4'))};r=a['p'][0];r=r[-1][1]-r[0][1] if r else 0;print(nom,len(fr),'mobiles',len(var),'dur',round(a['duree'],2),'avance m',round(r/100,2),'bassin y',Pp[:,0,1].min().round(2),Pp[:,0,1].max().round(2))
L0=locaux(Bg);BIN=np.linalg.inv(Bg[G2])
# la distille s'efface sous le tissu : ce qui est couvert rentre de quelques centimètres et ne perce plus en courant
tis=[r for r in R if 'Cape' in r['nom']];cv=np.concatenate([r['v'] for r in tis])
for r in R:
  if r['nom']!='Suit': continue
  v=r['v'];n=r['n'];d2=((v[:,None]-cv[None])**2).sum(2);pr=np.argsort(d2,1)[:,:6];de=cv[pr]-v[:,None];dd=np.sqrt((de**2).sum(2));av=(de*n[:,None]).sum(2)
  c=((dd<.085)&(av>-.004)).sum(1)>=3;c&=v[:,1]>1.02;print('couverts',c.sum(),'/',len(v));r['v']=v-n*np.where(c,.034,0)[:,None]
P_,N_,U_,J_,W_,T_=[],[],[],[],[],[];o=0
for r in R:
  J=np.array([monte(N.index(n)) for n in r['jn']]);j=J[r['j']];w=r['w']/r['w'].sum(1,keepdims=True);P_.append(np.stack([-r['v'][:,0],r['v'][:,1],-r['v'][:,2]],1));N_.append(np.stack([-r['n'][:,0],r['n'][:,1],-r['n'][:,2]],1))
  U_.append(r['uva']);J_.append(j);W_.append(w);T_.append(r['t']+o);o+=len(j)
P_,N_,U_,J_,W_,T_=map(np.concatenate,(P_,N_,U_,J_,W_,T_));W8=np.floor(W_*255+.5).astype(int);W8[:,0]+=255-W8.sum(1);print(len(P_),'sommets',len(T_),'tri',P_.min(0),P_.max(0))
D=dict(noms=[N[i] for i in G2],par=rp,rep=b64(np.round(quat(L0)*32767).astype('<i2')),rpos=b64(L0[:,:3,3].astype('<f4')),inv=b64(BIN[:,:3].astype('<f4')),anims=AN,n=len(P_),lim=2,v=b64(np.round(P_/2*32767).astype('<i2')),no=b64(np.clip(np.round(N_*127),-127,127).astype('i1')),uv=b64(np.round(np.clip(U_,0,1)*65535).astype('<u2')),j=b64(J_.astype('u1')),w=b64(W8.astype('u1')),t=b64(T_.astype('<u2')))
json.dump(D,open(S+'coureur.json','w'),separators=(',',':'));import os;print(os.path.getsize(S+'coureur.json')//1024,'Ko')

import io,base64,re,sys
from PIL import Image
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/'
s=io.open(r"J:/Download/Serveur/Carte Dune OK/DuneMap/.claude/worktrees/worm-rider-3d-integration-03e96e/jeux/worm_rider_3d.html",encoding='utf-8').read().replace('\r\n','\n')
def bloc(a,b,o=0):
  i=s.index(a,o);return s[i:s.index(b,i)]
def rem(t,*L):
  for a,b in L: assert t.count(a)==1,(t.count(a),a[:90]);t=t.replace(a,b)
  return t
three=bloc('<script>/* Three.js','</script>')+'</script>\n'
def img(f,w,q,h=None):
  im=Image.open(S+'cou/'+f).convert('RGB');im=im.resize((w,h or w*3//4),Image.LANCZOS);b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);print(f,len(b.getvalue())//1024,'Ko');return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
roche=re.search(r'\nroche:"([^"]*)"',s).group(1)
VI=','.join('%s:"%s"'%(k,re.search(r'\n'+k+r':"([^"]*)"',s).group(1)) for k in('peau','peau_relief','peau_lueur','chair'))+',hc:"%s",hn:"%s"'%(img('hk_c.png',1024,82,1024),img('hk_n.png',1024,76,1024))
don='<script>window.SR3D_IMG={'+VI+',roche:"%s",c:"%s",n:"%s",o:"%s",tapis:"%s",relief:"%s"};\nwindow.SR3D_GLOBE=%s;window.SR3D_COUREUR=%s;</script>\n'%(roche,img('cou_c.png',2048,84),img('cou_n.png',2048,82),img('cou_o.png',1024,76),img('sie/tapis.png',1368,80,684),img('sie/relief.png',2048,84,1024),open(S+'cou/sie/globe.json').read(),open(S+'cou/coureur.json').read())
VX=['fracas','cri','plonge','jaillit','tonnerre','epice','epice2','epice3','frole','vent','tempete','gronde','m_nappe','m_perc','m_melo','m_orage']
son='<script>window.WR3D_SONS={'+','.join(re.search(r'\n('+k+r':\[[^\]]*\])',s).group(1) for k in VX)+'};</script>\n'
outils=bloc("function lire(k)","// ---- Uniformes partag").replace("62, 1, .5, 2600","60, 1, .12, 2600")
unif=rem(bloc("// ---- Uniformes partag","const GL_COMMUN"),("uSable: {","uPas: { value: Array.from({ length: 10 }, () => new T.Vector4()) }, uVer: { value: new T.Vector4(0, 0, 1, 0) }, uRim: { value: 0 }, uOnde: { value: new T.Vector4() }, uSil: { value: new T.Vector4(0, 0, 1, 0) }, uCrev: { value: [0, 1, 2].map(() => new T.Vector4(-999, 0, 0, 0)) }, uSable: {"))
commun=bloc("const GL_COMMUN","const GL_SOL")
sol='''const GL_SOL = `
float lissef(float a,float b,float v){ float t=clamp((v-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
uniform vec4 uCrev[3]; uniform vec4 uVer; uniform vec4 uOnde; uniform vec4 uSil; uniform float uRim;
float axe(float d){ return 15.*sin(d*.0105)+5.5*sin(d*.026+1.); }
float cote(float d){ return 2.2*sin(d*.017)+.9*sin(d*.043+2.); }
float hauteur(vec2 p){ float d=-p.y,u=p.x-axe(d); return cote(d)+.05*sin(d*.8+sin(u*.7)*1.3)+lissef(4.,10.,abs(u))*2.4*(.7+.4*sin(d*.07+(u>0.?2.:0.))); }
// 0 = bord, 1 = plein trou ; bords déchiquetés
float crevasse(vec2 p){ float d=-p.y,u=p.x-axe(d),r=0.; for(int i=0;i<3;i++){ vec4 c=uCrev[i]; if(c.w<.5) continue; float j=.20*sin(u*1.7+c.z)+.13*sin(u*4.3+c.z*2.)+.06*sin(u*11.+c.z); float e=abs(d-c.x+j*.6)-c.y-j*.5; r=max(r,1.-lissef(-.42,.0,e)); } return r; }
// un rang de la grille vient se coller sur chaque lèvre : le bord est une ligne nette, pas une dentelure
vec2 colle(vec2 p,float pg){ float d=-p.y,u=p.x-axe(d); for(int i=0;i<3;i++){ vec4 c=uCrev[i]; if(c.w<.5) continue; float j=.20*sin(u*1.7+c.z)+.13*sin(u*4.3+c.z*2.)+.06*sin(u*11.+c.z); float g=d-c.x+j*.6,e=abs(g)-c.y-j*.5; if(abs(e)<=pg*.5) p.y+=sign(g)*e; } return p; }
float remous(vec2 p){ float so=0.; if(uOnde.y>.001){ float d=-p.y,q=d-uOnde.x+.5*sin(p.x*.9)+.25*sin(p.x*2.3+1.); q/=q<0.?.55:1.5; so+=uOnde.y*exp(-q*q); } if(uSil.w>.001){ vec2 v=(p-uSil.xy)/uSil.z; v.y*=v.y<0.?.30:.95; so+=uSil.w*exp(-dot(v,v)*1.2)*(1.+.15*sin(p.y*5.)); } if(uVer.w<.001&&uRim<.001) return so; float l=length(p-uVer.xy)/uVer.z; return so+uVer.w*exp(-l*l*1.3)*(1.+.12*sin(l*9.))+uRim*(.75*exp(-pow((l-1.18)*3.2,2.))-3.*(1.-lissef(.75,1.02,l))); }
float reliefTotal(vec2 p){ return hauteur(p)-9.*crevasse(p)+remous(p); }
float sillage(vec2 p){ return 0.; }
// Empreintes : creux ovale + petit bourrelet
float pas1(vec2 p,vec4 t){ vec2 q=p-t.xy; float c=cos(t.z),s=sin(t.z); q=vec2(c*q.x-s*q.y,s*q.x+c*q.y); float r=length(q/vec2(.085,.17)); return t.w*(-.045*exp(-r*r*r)+.016*exp(-pow((r-1.35)*2.6,2.))); }
`;
'''
hab=bloc("// Greffe la brume maison","// ---- Ambiances")
amb=rem(bloc("// ---- Ambiances","// ---- Ciel ----"),("bas: '#8a3a2a', fa: 1.15","bas: '#8a4a38', fa: 1.7"),("LONG_AMB = 1500, FONDU = 380","LONG_AMB = Moteur.LONG, FONDU = Moteur.FONDU, OMB = 34"),("c.left = -75; c.right = 75; c.top = 75; c.bottom = -75; c.near = 1; c.far = 420; soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .5","c.left = -OMB; c.right = OMB; c.top = OMB; c.bottom = -OMB; c.near = 1; c.far = 330; soleil.shadow.bias = -.0005; soleil.shadow.normalBias = .06"),
 ("const el = mel(a.el, b.el, f) * Math.PI / 180, az = .42;","const el = (mel(a.el, b.el, f) * .8 + 14) * Math.PI / 180, az = .16;"))
ciel=bloc("// ---- Ciel ----","// ---- Sable ----")
sab='const PG = tactile ? .42 : .27;\n'+rem(bloc("function grille()","// ---- Bruit c"),("transformed.y=reliefTotal(pw);","vec2 pc=colle(pw,'+PG.toFixed(2)+'); transformed.z+=pc.y-pw.y; transformed.y=reliefTotal(pc);"),("axe(34, 1.3, 26, 1.145)","axe(tactile ? 24 : 38, PG, 26, 1.16)"),("axe(95, 1.4, 52, 1.075)","axe(tactile ? 70 : 120, PG, 68, 1.055)"),("ar = axe(40, 1.4, 6, 1.5)","ar = axe(tactile ? 16 : 24, PG, 6, 1.5)"),
 ("float gDist; float gRide;","float gDist; float gRide; uniform vec4 uPas[10];"),("vec2 gc=vMonde.xz*15.;","vec2 gc=vMonde.xz*85.;"),("exp(-gDist*.075)*rond","exp(-gDist*.22)*rond*.8"),("float pr=exp(-gDist*.016);","float pr=exp(-gDist*.030);"),("float w1=bruit2(pm*.09)*5.; float ph=pm.x*1.5+pm.y*2.5+w1*1.7;","float w1=bruit2(pm*.20)*5.+bruit2(pm*.8)*.8; float ph=pm.x*4.2+pm.y*9.5+w1*2.2;"),("float pr2=exp(-gDist*.055); nm.xz+=(vec2(bruit2(pm*7.),bruit2(pm*7.+31.))-.5)*.34*pr2;","float pr2=exp(-gDist*.10); nm.xz+=((vec2(bruit2(pm*9.),bruit2(pm*9.+31.))-.5)*.30+(vec2(bruit2(pm*42.),bruit2(pm*42.+31.))-.5)*.34*exp(-gDist*.2))*pr2;"),("float ee=.35+gDist*.006;","float ee=.10+gDist*.006;"),
 ("diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.17,.03),ep*.5);","diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.17,.03),ep*.5);\n     { float cv=crevasse(vMonde.xz); float pf=clamp((hauteur(vMonde.xz)-vMonde.y)/6.,0.,1.); vec3 rc=vec3(.30,.16,.09)*(.6+.8*bruit2(vec2(vMonde.x*1.3,vMonde.y*5.)))*(1.-pf*.96); diffuseColor.rgb=mix(diffuseColor.rgb,rc,smoothstep(.02,.12,cv)); diffuseColor.rgb*=1.-.35*smoothstep(0.,.02,cv)*(1.-smoothstep(.02,.1,cv)); }"),
 ("nm=normalize(nm); normal=","if(gDist<13.){ float a=0.,b=0.,c=0.; for(int i=0;i<10;i++){ vec4 t=uPas[i]; if(t.w<.01) continue; vec2 dq=pm-t.xy; if(dot(dq,dq)>.2) continue; a+=pas1(pm,t); b+=pas1(pm+vec2(.02,0.),t); c+=pas1(pm+vec2(0.,.02),t); } nm.xz+=vec2(a-b,a-c)*38.; }\n     nm=normalize(nm); normal="))
bru=bloc("function h3(x, y, z)","// ====");tx=bloc("function tex(n, couleur","const peauC")
roc=rem(bloc("const FC_ROCHE","const ombre = m"),("exp(-length(vViewPosition)*.012)*.55","exp(-length(vViewPosition)*.012)*.34*smoothstep(4.,24.,length(vViewPosition))"),("diffuseColor.rgb=gPhoto*(.62+.42*ba)","diffuseColor.rgb=pow(gPhoto,vec3(.82))*vec3(1.02,1.05,1.10)*(.72+.42*ba)"))
part=rem(bloc("const N_P = tactile","function explosion(x")," ".join([]) and ("","") or ("if(-m.z<2.) gl_PointSize=0.;","if(-m.z<.9) gl_PointSize=0.;"),("o.p.set(x + R(3), y + Math.random() * 2, z + R(2))","o.p.set(x + R(.6), y + Math.random() * .6, z + R(.3))"),("6 + Math.random() * force * 1.25","1.5 + Math.random() * force"),("o.s.y -= 26 * dt","o.s.y -= 15 * dt"))
wv=rem(bloc('const ANN = 200','// Images peintes')+bloc('const peauC','// ---- Cavalier'),('ANN = 200','ANN = 62'),('RV = Moteur.RV','RV = 3'))
post=bloc("// ---- Sable en suspension","// ============================================================\n//  SON")
sonjs=rem(bloc("const Son = (() => {","// ============================================================\n//  PARTIE"),("lire('wr3d_muet')","lire('sr3d_muet')"),("ecrire('wr3d_muet'","ecrire('sr3d_muet'"),("regle(v, alt, sous, i, tr, or = 0) {","""// un pas dans le sable : souffle bref et sourd, jamais deux fois pareil
        pas(f) { if (!a || muet || a.state !== 'running') return; if (!bruitP) { bruitP = a.createBuffer(1, a.sampleRate * .16, a.sampleRate); const q = bruitP.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 2.6); }
            const s = a.createBufferSource(), g = a.createGain(), l = a.createBiquadFilter(); s.buffer = bruitP; s.playbackRate.value = .75 + Math.random() * .4; l.type = 'lowpass'; l.frequency.value = 900 + Math.random() * 700; g.gain.value = .22 * f; s.connect(l); l.connect(g); g.connect(bus.fx); s.start(); },
        regle(v, alt, sous, i, tr, or = 0, men = 0) {"""),("jeu ? (alt > 3 ? .05 : sous ? .95 : .42 + v * .003) : .16","jeu ? .14 + .8 * men : .1"),("melT = 0;","melT = 0, bruitP = null;"))
J=lambda f: io.open(S+'cou/'+f,encoding='utf-8').read()
js=outils+unif+commun+sol+hab+amb+ciel+sab+bru+tx+wv+roc+part+post+sonjs+J('vue.js')
for x,y in (("function demarre(IMG) {","async function demarre(IMG) {"),("soleil.castShadow = q.omb;",""),("if (a) return;\n","if (a) return promis;\n"),("bus.fx.connect(sortie); charge();","bus.fx.connect(sortie); return promis = charge();"),("attente = [], der = {}","attente = [], promis = null, der = {}"),
 ("uCrev: { value:","uAbri: { value: new T.Vector4() }, uCrev: { value:"),
 ("uniform float uDens,uTemps,uEclair;","uniform float uDens,uTemps,uEclair; uniform vec4 uAbri;"),
 ("vec3 brumeCoul(vec3 v){","""// Sous la roche du sietch : le jour s'éteint, les globes lumineux éclairent (un tous les 9 m, d'un côté puis de l'autre)
float ssAbri(vec3 p){ if(uAbri.w<.5) return 0.; float d=-p.z, u=abs(p.x-15.*sin(d*.0105)-5.5*sin(d*.026+1.)); return smoothstep(uAbri.x-.2,uAbri.x+7.,d)*(1.-smoothstep(uAbri.y-7.,uAbri.y+.2,d))*(1.-smoothstep(7.6,8.4,u)); }
vec3 lampes(vec3 p,vec3 n){ float d=-p.z, i0=floor((d-uAbri.x)/9.); vec3 s=vec3(0.); for(int j=-1;j<2;j++){ float i=i0+float(j), D=uAbri.x+(i+.5)*9.; if(D>uAbri.y||D<uAbri.x) continue; float c=mod(i,2.)>.5?1.:-1.; vec3 l=vec3(15.*sin(D*.0105)+5.5*sin(D*.026+1.)+c*3.5,2.2*sin(D*.017)+.9*sin(D*.043+2.)+3.3,-D)-p; float q=dot(l,l); s+=vec3(1.,.56,.24)*(.25+.75*max(dot(n,l*inversesqrt(q)),0.))*9.5/(1.2+q); } return s+vec3(.055,.060,.085); }
vec3 brumeCoul(vec3 v){"""),
 ("gl_FragColor.rgb=brume(gl_FragColor.rgb,vMonde);","{ float ab=ssAbri(vMonde); if(ab>0.) gl_FragColor.rgb=mix(gl_FragColor.rgb,diffuseColor.rgb*lampes(vMonde,inverseTransformDirection(normal,viewMatrix))+totalEmissiveRadiance*.8,ab*.97); vec3 cb=brume(gl_FragColor.rgb,vMonde); gl_FragColor.rgb=mix(cb,gl_FragColor.rgb,ab*.8); }")):
  assert js.count(x)==1,(js.count(x),x);js=js.replace(x,y)
h=J('tete.html')+three+don+son+'<script>\n'+J('moteur.js')+"</script>\n<script>\n(function () {\n'use strict';\n"+js+'</script>\n</body>\n</html>\n'
io.open(S+'site/jeux/spice_runner_3d.html','w',encoding='utf-8',newline='\n').write(h);io.open(S+'site/jeux/spice_banc.html','w',encoding='utf-8',newline='\n').write(h.replace('<head>','<head><script>window.__BANC=1</script>',1))
io.open(S+'cou/verif.js','w',encoding='utf-8').write("(function () {\n'use strict';\n"+js);print('page',len(h)//1024,'Ko')

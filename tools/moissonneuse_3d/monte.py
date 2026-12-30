# fabrique site/jeux/essai.html (jeu) et essai_banc.html (mesures) ; le fichier du depot n'est pas touche
import io,json,base64
from PIL import Image
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/'
src=r"J:/Download/Serveur/Carte Dune OK/DuneMap/.claude/worktrees/worm-rider-3d-integration-03e96e/jeux/worm_rider_3d.html"
s=io.open(src,encoding='utf-8',newline='').read();nl='\r\n' if '\r\n' in s else '\n';n0=len(s)
def rem(a,b):
  global s
  assert s.count(a)==1,(s.count(a),a[:80]);s=s.replace(a,b.replace('\n',nl))
def img(f,t,q):
  im=Image.open(S+'moi/'+f).convert('RGB')
  if f=='cuit_N.png':   # normales retournees (faces vues par derriere) : on les remet a l'endroit
    from PIL import ImageChops
    m=im.split()[2].point(lambda v:255 if v<128 else 0);im=Image.composite(ImageChops.invert(im),im,m)
  im=im.resize((t,t),Image.LANCZOS);b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);print(f,t,len(b.getvalue())//1024,'Ko');return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
import re
for k in('moisson','flanc'):   # les images peintes de l'ancienne moissonneuse ne servent plus
  s,n=re.subn(r'\r?\n'+k+r':"[^"]*",?','',s);assert n==1,k
rem('window.WR3D_IMG={','window.WR3D_MOI='+open(S+'moi/moi.json').read()+';\nwindow.WR3D_IMG={mcoul:"'+img('cuit_C.png',1536,80)+'",mrel:"'+img('cuit_N.png',1024,78)+'",morm:"'+img('cuit_O.png',768,72)+'",')
a=s.index("    moissonneuse() {");b=s.index("    // Ornithopt",a)
s=s[:a]+"""    moissonneuse() {
        const g = new T.Group(), c = new T.Group(); g.add(c); g.userData.c = c;
        const m = new T.Mesh(MOI.corps, matMoi); m.castShadow = m.receiveShadow = true; c.add(m, new T.Mesh(MOI.feuAR, matFeu), new T.Mesh(MOI.feuAV, matPhare));
        return g;
    },
""".replace('\n',nl)+s[b:]
a=s.index("// Moissonneuse : 17 m de large");b=s.index("// Ornithoptère : carte de 8 m",a)
s=s[:a]+"""// Moissonneuse : modèle du jeu (CHOAM), allégé et retexturé. 22 m de large, 15 m de haut, 36 m de long, l'arrière en z = 0
const matMoi = habille(new T.MeshStandardMaterial({ map: tex('mcoul', true, true), normalMap: tex('mrel', false, true), aoMap: tex('morm', false, true), roughness: 1, metalness: .45 }), {
    fNorm: '{ vec3 vd=normalize(vViewPosition); roughnessFactor=clamp(texture2D(aoMap,vAoMapUv).g,.2,1.); }',
    fLueur: '{ vec3 o=texture2D(aoMap,vAoMapUv).rgb; metalnessFactor*=o.b; vec3 r=reflect(-normalize(cameraPosition-vMonde),inverseTransformDirection(normal,viewMatrix)); totalEmissiveRadiance+=diffuseColor.rgb*o.r*o.b*mix(uSable2,uHorizon,smoothstep(-.3,.4,r.y))*.45; float rl=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); totalEmissiveRadiance+=diffuseColor.rgb*o.r*uHorizon*.20+uCoulSol*rl*o.r*(.05+diffuseColor.rgb*.5)*step(0.,uDirSol.y); }', fTete: 'const vec3 uSable2=vec3(.30,.16,.07);' });
matMoi.normalScale.set(1, 1);
const MOI = (() => {
    const D = window.WR3D_MOI, o = (t, k) => new t(Uint8Array.from(atob(D[k]), c => c.charCodeAt(0)).buffer), g = new T.BufferGeometry(), P = Float32Array.from(o(Int16Array, 'p'), v => v / 32767 * D.lim), N = Float32Array.from(o(Int8Array, 'q'), v => v / 127);
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(o(Uint16Array, 'u'), 2, true)); g.setIndex(new T.BufferAttribute(o(Uint16Array, 'i'), 1));
    const feu = k => { const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(D[k], 3)); return f; };
    return { corps: g, feuAR: feu('feuAR'), feuAV: feu('feuAV') };
})();
""".replace('\n',nl)+s[b:]
rem("            o.userData.r.rotation.x = -t * 2.6;"+nl,"")
rem("poussiere(n.x + 3 + R(.3), y + 16.6, z - 7.5,","poussiere(n.x + 3 + R(.3), y + 11, z - 21.5,")
rem("for (const [k, q] of [[.5, .8], [-15.5, .5]])","for (const [k, q] of [[-4.5, .8], [-19, .5]])");rem("poussiere(n.x + s * 7 + R(1.6), y + .8, z + k + .8,","poussiere(n.x + s * 9.2 + R(1.4), y + .6, z + k + .8,")
rem("poussiere(n.x - 7.4 + R(1.5), y + 1, z - 33,","poussiere(n.x + R(9), y + .8, z - 34,")
rem('o.position.y = y - .7; c.rotation.set(','o.position.y = y - 1.7; c.rotation.set(')
for q in("MOI.flanc","matFlanc","ombMoisson","LM =","MOI.roue"): assert q not in s,q
io.open(S+'site/jeux/essai.html','w',encoding='utf-8',newline='').write(s)
io.open(S+'site/jeux/essai_banc.html','w',encoding='utf-8',newline='').write(s.replace('<head>','<head><script>window.__BANC=1</script>',1))
print('page',n0//1024,'->',len(s)//1024,'Ko')

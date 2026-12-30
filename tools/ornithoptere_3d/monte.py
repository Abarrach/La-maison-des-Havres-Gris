import io,json,base64,re
from PIL import Image,ImageChops
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/'
src=r"J:/Download/Serveur/Carte Dune OK/DuneMap/.claude/worktrees/worm-rider-3d-integration-03e96e/jeux/worm_rider_3d.html"
s=io.open(src,encoding='utf-8',newline='').read();nl='\r\n' if '\r\n' in s else '\n';n0=len(s)
def rem(a,b):
  global s
  assert s.count(a)==1,(s.count(a),a[:80]);s=s.replace(a,b.replace('\n',nl))
def entre(a,b,c):
  global s
  i=s.index(a);j=s.index(b,i);s=s[:i]+c.replace('\n',nl)+s[j:]
def img(f,t,q):
  im=Image.open(S+'orn/'+f).convert('RGB')
  if f=='cuit_N.png': m=im.split()[2].point(lambda v:255 if v<128 else 0);im=Image.composite(ImageChops.invert(im),im,m)
  im=im.resize((t,t),Image.LANCZOS);b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);print(f,t,len(b.getvalue())//1024,'Ko');return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
for k in('orni','aile'): s,n=re.subn(r'\r?\n'+k+r':"[^"]*",?','',s);assert n==1,k
rem('window.WR3D_IMG={','window.WR3D_ORNI='+open(S+'orn/orn.json').read()+';\nwindow.WR3D_IMG={ocoul:"'+img('cuit_C.png',1536,80)+'",orel:"'+img('cuit_N.png',1024,78)+'",oorm:"'+img('cuit_O.png',768,72)+'",')
entre("    // Ornithoptère : fuselage trapu","    tornade(n) {","""    // Ornithoptère : modèle du jeu (Atréides, moyen), une seule aile répétée six fois, deux voiles pour le flou de battement
    orni() {
        const g = new T.Group(), c = new T.Group(); g.add(c); g.userData.c = c; g.userData.a = []; g.userData.inc = [0, 0]; g.userData.xa = null;
        const m = new T.Mesh(ORNI.corps, matOrni); m.castShadow = m.receiveShadow = true; c.add(m, new T.Mesh(ORNI.feu, matTuyere));
        ORNI.att.forEach(([x, y, z], i) => { for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(-s * x, y, z); p.userData = { s, i, l: [] };
            for (let k = 0; k < 3; k++) { const q = new T.Group(), v = new T.Mesh(k ? ORNI.flou : ORNI.mem, matVoiles[k]); v.renderOrder = 3; q.add(v); if (!k) { const a = new T.Mesh(ORNI.aile, matOrni); a.castShadow = true; q.add(a); } q.scale.x = -s; p.add(q); p.userData.l.push(q); }
            c.add(p); g.userData.a.push(p); } });
        const f = new T.Mesh(new T.SphereGeometry(.13, 8, 6), matFeu); f.position.set(0, 1.4, -1.8); c.add(f); g.userData.f = f; return g;
    },
""")
entre("// Ornithoptère : carte de 8 m","const L_AILE","""// Ornithoptère : modèle du jeu allégé et retexturé ; 16 m de long, 31 m d'envergure, centre au milieu du fuselage
const matOrni = habille(new T.MeshStandardMaterial({ map: tex('ocoul', true, true), normalMap: tex('orel', false, true), aoMap: tex('oorm', false, true), roughness: 1, metalness: .5, side: T.DoubleSide }), {
    fNorm: 'roughnessFactor=clamp(texture2D(aoMap,vAoMapUv).g,.2,1.);', fTete: 'const vec3 uSable2=vec3(.30,.16,.07);',
    fLueur: '{ vec3 o=texture2D(aoMap,vAoMapUv).rgb; metalnessFactor*=o.b; vec3 r=reflect(-normalize(cameraPosition-vMonde),inverseTransformDirection(normal,viewMatrix)); vec3 ciel=mix(uSable2*(uHorizon.r+.15),uHorizon,smoothstep(-.3,.4,r.y)); float rl=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); totalEmissiveRadiance+=ciel*(diffuseColor.rgb*(.40+.45*o.b)+.05*(1.-roughnessFactor))*o.r+uCoulSol*rl*o.r*(.06+diffuseColor.rgb*.5); }' });
const matTuyere = new T.MeshBasicMaterial({ color: new T.Color(4.2, 1.15, .28), side: T.DoubleSide });
const matVoiles = [.52, .28, .16].map(k => new T.ShaderMaterial({ uniforms: Object.assign({}, U, { uA: { value: k } }), transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec3 vMonde; void main(){ vec4 p=modelMatrix*vec4(position,1.); vMonde=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: 'varying vec3 vMonde; uniform float uA;' + GL_COMMUN + 'void main(){ vec3 v=normalize(vMonde-cameraPosition); float t=pow(max(dot(v,uDirSol),0.),3.); vec3 l=vec3(.66,.50,.32)*(uHorizon*.75+uCoulSol*(.3+1.8*t)); gl_FragColor=vec4(brume(l,vMonde),uA); }' }));
const ORNI = (() => {
    const D = window.WR3D_ORNI, geo = E => { const o = (t, k) => new t(Uint8Array.from(atob(E[k]), c => c.charCodeAt(0)).buffer), g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(Float32Array.from(o(Int16Array, 'p'), v => v / 32767 * D.lim), 3)); g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(o(Int8Array, 'q'), v => v / 127), 3));
        g.setAttribute('uv', new T.BufferAttribute(o(Uint16Array, 'u'), 2, true)); g.setIndex(new T.BufferAttribute(o(Uint16Array, 'i'), 1)); return g; };
    const nu = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return g; };
    return { corps: geo(D.corps), aile: geo(D.aile), mem: nu(D.mem), feu: nu(D.feu), att: D.att, flou: nu([-3.3, 0, .8, -13.4, 0, .85, -14.1, 0, .3, -3.3, 0, .8, -14.1, 0, .3, -3.3, 0, -.5]) };
})();
""")
entre("const L_AILE","const matEau","")
rem("q.rotateZ(u.s * ([.42, .05, -.30][u.i] + .46 * Math.sin(a))); q.rotateY(u.s * [.30, .02, -.28][u.i]); q.rotateX(-.75 - .38 * Math.cos(a));","q.rotateZ(u.s * ([.20, .06, -.08][u.i] + .36 * Math.sin(a))); q.rotateY(u.s * [.20, .0, -.20][u.i]); q.rotateX(-.22 - .34 * Math.cos(a));")
rem('o.scale.setScalar(1.7); else','o.scale.setScalar(1.35); else')
for q in("geoOrni","matNez","geoNez","ATTACHES","geoAile","matAiles","geoDerive","ombOrni"): assert q not in s,q
io.open(S+'site/jeux/essai.html','w',encoding='utf-8',newline='').write(s)
io.open(S+'site/jeux/essai_banc.html','w',encoding='utf-8',newline='').write(s.replace('<head>','<head><script>window.__BANC=1</script>',1))
print('page',n0//1024,'->',len(s)//1024,'Ko')

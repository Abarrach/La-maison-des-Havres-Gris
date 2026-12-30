import io
def ouvre(f): return io.open(f,encoding='utf-8').read()
def ecrit(f,s): io.open(f,'w',encoding='utf-8',newline='\n').write(s)
b=[ouvre('vue_v4b.js')]
def r(a,c,n=1):
    assert b[0].count(a)==n,(b[0].count(a),a[:100]); b[0]=b[0].replace(a,c)
# =============== SIETCH ===============
i=b[0].index("// Sietch : un boyau de grès"); j=b[0].index("// Passerelle : planches")
b[0]=b[0][:i]+r"""// Sietch : une salle taillée dans le grès — piliers, poutres, bas-reliefs, tapis et globes lumineux repris de Dune Awakening
// uv2d.y : < 50 paroi (assises de blocs), 50-99 piliers, >= 100 façade (portail)
const matSietch = derive('sietch', `{ float y=vCote.y, x=vCote.x; vec3 oc=vec3(.62,.25,.09);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.40,.25)*(.75+.5*gLum),.45);
    if(y<50.){ float ra=y/1.18, li=floor(ra), xx=x/2.36+li*.5+.13*hash2(vec2(li+7.,3.)), jx=abs(fract(xx)-.5)*2.36, jy=abs(fract(ra)-.5)*1.18; float jo=max(smoothstep(1.13,1.165,jx),smoothstep(.545,.575,jy)); diffuseColor.rgb*=.82+.36*hash2(vec2(floor(xx)+31.,li+5.)); diffuseColor.rgb*=1.-.62*jo; diffuseColor.rgb=mix(diffuseColor.rgb,uSable*.8,.5*(1.-smoothstep(.0,.55,y+.3*bruit2(vMonde.xz*3.)))); }
    else if(y<100.){ float q=y-50.; diffuseColor.rgb*=1.12; float ch=step(abs(q-2.35),.42)*step(abs(abs(fract(x*2.5)-.5)-(q-1.93)*.5),.07)+step(abs(abs(q-2.35)-.47),.022); diffuseColor.rgb=mix(diffuseColor.rgb,oc*.75,clamp(ch,0.,1.)*.8*smoothstep(.2,.5,bruit2(vMonde.zy*6.))); }
    else { float q=y-100., b=1.-smoothstep(1.35,1.42,q), pas=abs(fract(x*7.)-.5); diffuseColor.rgb*=mix(1.,.72+.75*step(.05,pas)*step(.10,q)*step(q,1.25),b); } }`, '{ if(vCote.y>99.){ float q=vCote.y-100.; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.52,.22)*(.9*exp(-q*.55)); } }'); matSietch.side = T.DoubleSide;
const PROF = [[5.2, -1.2], [5.2, 0], [5.17, 1.5], [5.1, 3.1], [5.0, 3.9], [4.35, 4.5], [3.5, 5.15], [2.9, 5.6], [1.5, 5.75], [0, 5.8]], N_ARC = 18, PAS_L = 9;
function geoSietch(n) {
    const po = [], uv = [], ix = [], NX = Math.round(n.l / 1.5), L = N_ARC + 1, met = (d, k, evase, br = .16) => { const q = k <= 9 ? PROF[k] : PROF[18 - k], sg = k < 9 ? 1 : k > 9 ? -1 : 0, f = 1 + ((bruit3(d * .5, k * 1.7, n.g) - .5) * br) / 5 + evase; return [Moteur.axe(d) + sg * q[0] * f, Moteur.cote(d) + (q[1] < 0 ? q[1] : q[1] * f), -d]; };
    for (let i = 0; i <= NX; i++) { const d = n.a + i / NX * n.l; let lg = 0; for (let k = 0; k < L; k++) { const p = met(d, k, .02); po.push(...p); uv.push(d - n.a, k <= 4 || k >= 14 ? p[1] - Moteur.cote(d) : 4.6 + Math.min(k, 18 - k) * .4); } }
    for (let i = 0; i < NX; i++) for (let k = 0; k < N_ARC; k++) { const a = i * L + k, b = a + L; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    // façades : la salle s'ouvre dans une falaise qui barre le canyon
    for (const [d, sg] of [[n.a, 1], [n.b, -1]]) { const o = po.length / 3, E = [0, .10, .24, .6, 1.4, 3.2, 6.5]; E.forEach((ev, j) => { for (let k = 0; k < L; k++) { const p = met(d, k, .02 + ev, .1); if (k === 0 || k === N_ARC) p[1] = Moteur.cote(d) - 1.2; const re = j < 3 ? (j === 1 ? .35 : 0) : j * .55 + 1.6 * bruit3(k * .9, j, n.g + sg); p[2] += sg * (j < 3 ? re : -re * .45); po.push(...p); uv.push(k / N_ARC * 3, 100 + ev * 6); } }); for (let j = 0; j < E.length - 1; j++) for (let k = 0; k < N_ARC; k++) { const a = o + j * L + k, b = a + L; sg > 0 ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b); } }
    // tronc de pyramide : (u0,h0) bas, (u1,h1) haut, demi-largeurs en u et en d ; sert aux piliers, poutres et corbeaux
    const tronc = (d, u0, h0, a0, c0, u1, h1, a1, c1, v0) => { const o = po.length / 3; for (const [u, h, a, c] of [[u0, h0, a0, c0], [u1, h1, a1, c1]]) for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = d + k * c; po.push(Moteur.axe(e) + u + i * a, Moteur.cote(d) + h, -e); uv.push(k * c + i * a, v0 + h); } for (const [a, b, c, e] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]) ix.push(o + a, o + b, o + c, o + a, o + c, o + e); };
    for (let d = n.a + .7, i = 0; d < n.b; d += PAS_L, i++) { for (const s of [-1, 1]) { const u = s * 4.75; tronc(d, u, -1, .72, .82, u, .5, .66, .76, 50); tronc(d, u, .5, .5, .56, u, 3.6, .40, .46, 50); tronc(d, u, 3.6, .42, .48, u, 4.0, .72, .74, 50); tronc(d, u, 4.0, .72, .74, u, 4.3, .72, .74, 50); tronc(d, u - s * .3, 4.3, .5, .42, u - s * 1.5, 5.1, .9, .42, 50); } tronc(d, 0, 5.02, 4.9, .40, 0, 5.72, 4.9, .46, 50); }
    // devant le portail : deux pylônes et la dalle qui porte le grand soleil gravé
    for (const s of [-1, 1]) { tronc(n.a - 1.5, s * 7, -1, 1.05, 1, s * 6.75, 6.4, .75, .8, 60); tronc(n.a - 1.5, s * 6.75, 6.4, 1, 1, s * 6.75, 6.9, 1, 1, 60); } tronc(n.a - .9, 0, 6.6, 2.3, .7, 0, 10.9, 2.1, .6, 60);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(po, 3)); g.setAttribute('uv2d', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Bas-reliefs du jeu : huit cartes de normales dans une planche 4 × 2
const matRelief = habille(new T.MeshStandardMaterial({ color: '#8d7054', roughness: .9, normalMap: tex('relief', false, true), normalScale: new T.Vector2(1.7, 1.7) }), { cle: 'relief', fCoul: '{ vec2 g=texture2D(normalMap,vNormalMapUv).xy*2.-1.; float c=length(g-vec2(.004)); diffuseColor.rgb*=(.72+.5*bruit2(vMonde.zy*2.3))*(.85+.3*bruit2(vMonde.zy*23.)); diffuseColor.rgb*=1.-.75*smoothstep(.12,.75,c); }' });
const matSoleil = habille(new T.MeshStandardMaterial({ color: '#b58a5e', roughness: .9, normalMap: tex('relief', false, true), normalScale: new T.Vector2(2.2, 2.2) }), { cle: 'soleil', fLueur: '{ vec2 g=texture2D(normalMap,vNormalMapUv).xy*2.-1.; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.50,.20)*(.30+3.2*smoothstep(.10,.7,length(g))); }' });
const uvCase = (g, c, l, cx, cy) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (cx + .01 + u.getX(i) * .98) / c, 1 - (cy + 1 - (.01 + u.getY(i) * .98)) / l); return g; };
const gRelief = [0, 1, 2, 3, 4, 5, 6, 7].map(i => uvCase(new T.PlaneGeometry(1, 1), 4, 2, i % 4, i >> 2));
// Tentures : motifs des tapis de sietch du jeu, plis verticaux, un léger souffle
const matTapis = habille(new T.MeshStandardMaterial({ map: tex('tapis', true, true), roughness: .97, side: T.DoubleSide }), { cle: 'tapis', vTete: 'uniform float uTemps;', vPos: '{ float b=.5-position.y; transformed.z+=(sin(position.x*19.+position.y*2.)*.035+sin(uTemps*1.3+position.x*4.+modelMatrix[3].z)*.05*b)*(.35+b); }', fCoul: '{ diffuseColor.rgb*=1.25*(.62+.5*bruit2(vMonde.zy*vec2(7.,.7)))*(.85+.3*bruit2(vMonde.zy*60.)); }' });
const gTenture = [0, 1, 2].map(i => uvCase(new T.PlaneGeometry(1, 1, 14, 8), 4, 1, i, 0)), gTringle = new T.CylinderGeometry(.035, .035, 1, 6).rotateZ(Math.PI / 2);
// Tapis au sol, à demi mangé par le sable
const matSol = habille(new T.MeshStandardMaterial({ map: tex('tapis', true, true), roughness: .98, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, transparent: true }), { cle: 'tapisol', fTete: 'uniform vec3 uSable;', fCoul: '{ float s=smoothstep(.42,.70,bruit2(vMonde.xz*.9)*.65+bruit2(vMonde.xz*4.)*.35); diffuseColor.rgb=mix(diffuseColor.rgb*1.15,uSable*.75,s*.8); vec2 q=abs(fract(vMapUv*vec2(4.,1.))-.5); float bo=max(q.x,q.y)+.05*bruit2(vMonde.xz*6.); diffuseColor.a=(1.-smoothstep(.485,.52,bo))*(1.-smoothstep(.75,1.,s)); }' });
function geoTapis(d0, c) { const NX = 4, NZ = 12, po = [], uv = [], ix = []; for (let i = 0; i <= NZ; i++) for (let k = 0; k <= NX; k++) { const d = d0 + i / NZ * 5.2, x = Moteur.axe(d) + (k / NX - .5) * 2.6; po.push(x, Moteur.sol(x, d) + .035, -d); uv.push((c + .01 + k / NX * .98) / 4, .01 + i / NZ * .98); } for (let i = 0; i < NZ; i++) for (let k = 0; k < NX; k++) { const a = i * (NX + 1) + k, b = a + NX + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(po, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
// Globe lumineux fremen (modèle du jeu, allégé) : calotte de métal sombre, tubes incandescents
const gGlobe = (() => { const D = window.SR3D_GLOBE, dec = (s, t) => new t(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(D.v, Int16Array), v => v / 32767), 3)); g.setIndex(new T.BufferAttribute(dec(D.t, Uint16Array), 1)); g.computeVertexNormals(); return g; })();
const mGlobe = habille(new T.MeshStandardMaterial({ color: '#3a2c20', roughness: .45, metalness: .6 }), { cle: 'globe', vTete: 'varying float vH;', vPos: 'vH=position.y;', fTete: 'varying float vH;', fLueur: '{ float t=1.-smoothstep(-.03,.03,vH); diffuseColor.rgb=mix(diffuseColor.rgb*.5,vec3(.4),t); totalEmissiveRadiance+=vec3(4.2,1.9,.62)*t*(.75+.35*dot(normal,normalize(vViewPosition))); }' });
const mHaloG = new T.MeshBasicMaterial({ map: texHalo, side: T.DoubleSide, color: '#ff9a48', transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .42 });
// Bassin : la réserve d'eau du sietch, sous les passerelles
const matEau = habille(new T.MeshStandardMaterial({ color: '#04181a', roughness: .15, side: T.DoubleSide }), { cle: 'bassin', fLueur: '{ vec2 p=vMonde.xz*1.1; float a=bruit2(p+vec2(uTemps*.35,uTemps*.2)), b=bruit2(p*1.9-vec2(uTemps*.3,-uTemps*.4)); float c=pow(1.-abs(a-b),9.); float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); totalEmissiveRadiance+=vec3(.015,.17,.19)*(.5+1.05*c)+vec3(1.,.5,.18)*fr*.35*bruit2(p*vec2(3.,.6)+uTemps*.5); }' });
let fremens = null;
function sietch(n) {
    const g = new T.Group(), m = new T.Mesh(geoSietch(n), matSietch); m.frustumCulled = false; g.add(m); g.userData.jette = [m.geometry]; const al = Moteur.alea(n.g * 91 + 7);
    // pose un objet au mur : s = côté, rentre = écart au mur ; tourné vers l'allée et suivant la courbe du canyon
    const mur = (o, d, s, h, rentre) => { const p = Math.atan(-Moteur.pente(d)); o.position.set(Moteur.axe(d) + s * (5.12 - rentre) * Math.cos(p), Moteur.cote(d) + h, -d); o.rotation.y = p - s * Math.PI / 2; g.add(o); return o; }, trous = e.ents.filter(k => k.type === 'passerelle' || k.type === 'crevasse');
    const globe = (d, u, h, ec) => { const b = new T.Mesh(gGlobe, mGlobe), l = new T.Mesh(gHalo, mHaloG); b.scale.setScalar(1.25 * ec); b.position.set(Moteur.axe(d) + u, Moteur.cote(d) + h, -d); l.position.copy(b.position); l.position.y -= .15; l.position.z += .4; l.scale.setScalar(2.5 * ec); b.userData.sans = l.userData.sans = 1; b.userData.flotte = h; g.add(b, l); };
    const suite = g.userData.suite = []; for (let i = 0; (i + .5) * PAS_L < n.l; i++) suite.push(() => { const d = n.a + (i + .5) * PAS_L, s = i % 2 ? 1 : -1; globe(d, s * 3.5, 3.45, 1);
        // mur éclairé : un grand bas-relief ; en face : deux tentures, et parfois un guetteur
        const dr = d + .7; if (dr > n.b - 3) return; const re = mur(new T.Mesh(gRelief[i % 5 === 4 ? 6 : (n.g + i) % 5], matRelief), dr, s, 2.05, .13); re.scale.set(3.3, 3.3, 1); const ba = mur(new T.Mesh(gRelief[7], matRelief), dr, s, 4.0, .16); ba.scale.set(5.5, 1.1, 1); ba.visible = false;
        const c = (n.g + i) % 3; for (const q of [-1.75, 1.75]) { const t = mur(new T.Mesh(gTenture[(c + (q > 0 ? 1 : 0)) % 3], matTapis), dr + q, -s, 2.3, .24); t.scale.set(1.55, 3.0, 1); const tr = mur(new T.Mesh(gTringle, mCein), dr + q, -s, 3.8, .24); tr.scale.set(1.75, 1, 1); }
        if (fremens && i % 2 === (tactile ? 1 : n.g % 2) && !trous.some(k => Math.abs(k.d - d) < k.l / 2 + 1.5)) { const f = new T.Mesh(fremens, Coureur.mesh.material), q = -s, x = Moteur.axe(d) + q * 3.95; f.position.set(x, Moteur.sol(x, d), -d); f.rotation.y = -q * 1.15 + (al() - .5) * .7; f.scale.setScalar(.95 + al() * .09); g.add(f); } });
    for (let d = n.a + 3, k = n.g; d < n.b - 6; d += 6.4) if (!trous.some(q => d + 5.6 > q.d - q.l / 2 - .9 && d - .4 < q.d + q.l / 2 + .9)) { const c = k++ % 2 ? 3 : k % 3; suite.push(() => { const t = new T.Mesh(geoTapis(d, c), matSol); t.userData.sans = 1; g.add(t); g.userData.jette.push(t.geometry); }); }
    const so = new T.Mesh(gRelief[5], matSoleil); so.position.set(Moteur.axe(n.a - 1.72), Moteur.cote(n.a) + 8.75, -(n.a - 1.72)); so.scale.set(3.7, 3.7, 1); so.rotation.y = Math.atan(-Moteur.pente(n.a)); so.position.z += .08; g.add(so);
    for (const s of [-1, 1]) globe(n.a - 2.9, s * 5.4, 3.9, 1.35);
    return g;
}
"""+b[0][j:]
# bassin sous la passerelle
r("t.scale.set(.5, .5, 1); t.position.set(Moteur.axe(d) + n.u + s,","t.scale.set(.26, .5, 1); t.position.set(Moteur.axe(d) + n.u + s,")
r("m.material.side = T.DoubleSide; g.add(m); g.userData.jette = [q]; return g;","m.material.side = T.DoubleSide; g.add(m); const ea = new T.PlaneGeometry(12.5, n.l + 1.5).rotateX(-Math.PI / 2), w = new T.Mesh(ea, matEau); w.position.set(Moteur.axe(n.d), Moteur.cote(n.d) - 1.55, -n.d); w.rotation.y = Math.atan(-Moteur.pente(n.d)); w.userData.sans = 1; g.add(w); g.userData.jette = [q, ea]; return g;")
r("a.scale.setScalar(1.35); g.add(a, h);","a.scale.setScalar(1.35); g.add(a, h);")
# copie figée du coureur au repos : les habitants du sietch
r("    return { krys, soldat, groupe, mesh, va,","""    function fige() { const P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, p = new Float32Array(n * 3), o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i); for (let k = 0; k < 4; k++) { const q = W.getComponent(i, k); if (!q) continue; const m = J.getComponent(i, k) * 16; for (let r = 0; r < 3; r++) { p[i * 3 + r] += q * (bm[m + r] * x + bm[m + 4 + r] * y + bm[m + 8 + r] * z + bm[m + 12 + r]); o[i * 3 + r] += q * (bm[m + r] * a + bm[m + 4 + r] * b + bm[m + 8 + r] * c); } } }
        const s = new T.BufferGeometry(); s.setAttribute('position', new T.BufferAttribute(p, 3)); s.setAttribute('normal', new T.BufferAttribute(o, 3)); s.setAttribute('uv', g.attributes.uv); s.setIndex(g.index); return s; }
    return { fige, krys, soldat, groupe, mesh, va,""")
r("function commence() { Son.init();","function commence() { if (!fremens && etat === 'menu') fremens = Coureur.fige(); Son.init();")
# =============== VER ===============
r("n.type === 'chasse' || n.type === 'gueule' || n.type === 'seme' || n.type === 'rafale') continue;","n.type === 'chasse' || n.type === 'gueule' || n.type === 'seme' || n.type === 'rafale' || n.type === 'onde' || n.type === 'sillage') continue;")
r("function ver(dt) {","""// Ce qui court sous le sable : l'onde barre tout le canyon, le sillage vise un couloir
function souterrain(dt) {
    const O = U.uOnde.value, S = U.uSil.value; O.y = 0; S.w = 0; if (etat !== 'jeu') return;
    for (const n of e.ents) { if (!n.part || n.d < e.d - 9) continue; n.tv = (n.tv || 0) + dt; const k = lisse(0, .35, n.tv);
        if (n.type === 'onde') { O.set(n.d, 1.3 * k, 0, 0); if (dt) for (let i = 0; i < (tactile ? 4 : 9); i++) { const q = pt(R(6.5), n.d - .3, .75 * k); poussiere(q.x, q.y, q.z, R(1.2), 1.5 + Math.random() * 3, 5 + Math.random() * 4, .35 + Math.random() * .8, .55, .5, null, 0, 7); if (i < 3) eclats(q.x, q.y + .3, q.z, 1, C_EPICE, 1.6, .09, 2.2); } }
        else if (n.type === 'sillage') { const p = pt(n.u, n.d); S.set(p.x, p.z, 1.45, 1.6 * k); if (dt) { for (let i = 0; i < (tactile ? 4 : 8); i++) { const c = Math.random() < .5 ? -1 : 1, q = pt(n.u + c * Math.random() * 1.1, n.d + Math.random() * 3, .5 * k); poussiere(q.x, q.y, q.z, c * (1 + Math.random() * 3), 2 + Math.random() * 4.5, 2 + R(2), .35 + Math.random() * .8, .6, .55, null, 0, 8); if (i < 3) eclats(q.x, q.y + .5, q.z, 1, C_EPICE, 2, .09, 2.2); } if (Math.random() < dt * 10) { const q = pt(n.u, n.d - .8, .9); lanceDebris(q.x, q.y, q.z, 2, 3, 4, .3); } secousse = Math.max(secousse, .22); } } }
}
function ver(dt) { souterrain(dt); if (trouOn && trouV.lengthSq()) trou.lerp(trouV, 1 - Math.exp(-dt * 13));""")
r("const verP = new T.Vector3(), trou = new T.Vector3(),","let verPl = false; const trouV = new T.Vector3(), verP = new T.Vector3(), trou = new T.Vector3(),")
r("gl.set(trou.x, trou.z, 2.35, 1.5 * lisse(0, 1.0, trouT)","gl.set(trou.x, trou.z, trouPl ? 3.7 : 2.35, (trouPl ? 1.9 : 1.5) * lisse(0, 1.0, trouT)")
r("let verPl = false;","let verPl = false, trouPl = false;")
r("ec = .74, ax = Math.sin(t * 6) * .25; U.uRim.value = lisse(0, .2, t); gl.set(verP.x, verP.z, 2.35, 0);","ec = verPl ? .92 : .74, ax = Math.sin(t * 6) * .25; U.uRim.value = lisse(0, .2, t); gl.set(verP.x, verP.z, verPl ? 2.9 : 2.35, 0);")
r("else if (v.n === 'chasse') { verM","else if (v.n === 'chasse') { annonce('Shai-Hulud', v.N === 1 ? 'Un choc te ralentit, le deuxième te tue' : 'Il a faim : chasse n° ' + v.N); verM")
r("trou.copy(pt(v.u, v.d)); trouT = 0; trouOn = true; Son.joue('tonnerre'); if ((vusI.gueule || 0) < 3) {","trou.copy(pt(v.u, v.d)); trouV.copy(trou); trouPl = !!v.plein; trouT = 0; trouOn = true; Son.joue('tonnerre'); if (v.plein) { indT = 1.9; $('indice').textContent = tactile ? 'Il prend tout : glisse au bord, encore, et grimpe !' : 'Il prend toute la largeur : cours sur la paroi !'; $('indice').classList.add('vu'); } else if (!v.feinte && (vusI.gueule || 0) < 3) {")
r("    else if (v.n === 'seme')","""    else if (v.n === 'feinte') { trouV.copy(pt(v.u, v.d)); trouT = Math.min(trouT, .7); Son.joue('gronde'); Son.joue('jaillit', 0, 0, .4); secousse = Math.max(secousse, .5); if ((vusI.feinte || 0) < 3) { vusI.feinte = (vusI.feinte || 0) + 1; indT = 1.1; $('indice').textContent = v.c > 0 ? '← Il change de côté !' : 'Il change de côté ! →'; $('indice').classList.add('vu'); } }
    else if (v.n === 'onde' || v.n === 'sillage') { Son.joue('tonnerre'); Son.joue('jaillit', 0, 0, .45); if ((vusI[v.n] || 0) < 2) { vusI[v.n] = (vusI[v.n] || 0) + 1; indT = 1.4; $('indice').textContent = v.n === 'onde' ? 'Vague de sable : saute !' : 'Il fonce sous le sable : quitte ton couloir !'; $('indice').classList.add('vu'); } }
    else if (v.n === 'devie') { Son.joue('jaillit', 0, 0, .5); secousse = Math.max(secousse, .4); }
    else if (v.n === 'impulsion') { Coureur.va('saut_a', .1, .12); eclats(p.x, p.y + .5, p.z, tactile ? 8 : 18, C_BLEU, 2.6, .09, 3.5); for (let i = 0; i < 8; i++) poussiere(p.x + R(.2), p.y, p.z + R(.2), R(1), -3 - Math.random() * 3, 2, .12 + Math.random() * .25, .35, .35, [.35, .6, .9], 0, 0); Son.joue('epice3', 0, 0, .55); Son.joue('plonge', .2, 0, .3); }
    else if (v.n === 'fremit') { Coureur.va('ruee', .12, .10); Son.joue('epice2', 0, 0, .8); Son.joue('gronde', 0, 0, .5); }
    else if (v.n === 'seme')""")
r("verM = 'gueule'; verT = 0; verP.copy(pt(v.u, v.d)); verC = v.c;","verM = 'gueule'; verPl = !!v.plein; verT = 0; verP.copy(pt(v.plein ? -(e.mur || e.voie || 1) * 1.7 : v.u, v.d)); verC = v.plein ? -(e.mur || e.voie || 1) * 2 : v.c;")
r("uc = uAff * .72, bas","uc = uAff * (.72 + .24 * serre), bas")
r("function camera(dt) {","let serre = 0;\nfunction camera(dt) { serre += ((e.mur && e.ents.some(n => n.plein && n.d > dAff - 6 && n.d < dAff + 26) ? 1 : 0) - serre) * (1 - Math.exp(-dt * 6));")
r("'Suspenseurs : saute, tu planes'","'Suspenseurs : saute, puis relance en plein vol'"); r("vusI.susp < 4) { indT = 2.2;","vusI.susp < 4) { indT = 2.8;")
# =============== BOUCLIER ===============
r("if (o.userData.bou && n.pris) o.userData.bou.visible = false;","""if (o.userData.bou) { const b = o.userData.bou; if (n.pris) b.visible = false; else if (n.perce !== undefined) { const k = Moteur.borne(n.perce / .5, 0, 1), a = .03 + .07 * k; uFre.value = Math.max(uFre.value, .35 + .65 * k); b.scale.set(.78 * (1 + a * Math.sin(t * 95)), 1.12 * (1 + a * .7 * Math.sin(t * 117 + 1)), .78 * (1 + a * Math.sin(t * 83 + 2))); b.position.x = .03 * k * Math.sin(t * 140); b.getWorldPosition(uImp.value); uImp.value.z += .78; uImp.value.y += .12; if (Math.random() < .75) eclats(uImp.value.x + R(.1), uImp.value.y + R(.12), uImp.value.z, 2, C_BLEU, 3.2, .07, 3); secousse = Math.max(secousse, .12 + .3 * k); } else { b.scale.set(.78, 1.12, .78); b.position.x = 0; } }""")
r("const uBou = { value: 0 }, matBou","const uBou = { value: 0 }, uFre = { value: 0 }, uImp = { value: new T.Vector3() }, matBou")
r("uniforms: { uBou }, fTete: 'uniform float uBou;'","uniforms: { uBou, uFre, uImp }, fTete: 'uniform float uBou,uFre; uniform vec3 uImp;'")
r("+uBou*.3,0.,.9); }'","+uBou*.3,0.,.9); if(uFre>.01){ float di=length(vMonde-uImp), on2=.5+.5*sin(di*34.-uTemps*60.); float f=uFre*(pow(on2,4.)*exp(-di*1.1)+1.6*exp(-di*di*26.)); totalEmissiveRadiance+=(vec3(.5,.95,1.6)*f+vec3(1.6,.35,.1)*uFre*uFre*pow(on2,8.)*.8)*1.5; diffuseColor.a=clamp(diffuseColor.a+f*.7+uFre*.1,0.,.95); } }'")
r("uBou.value *= Math.exp(-dt * 5);","uBou.value *= Math.exp(-dt * 5); uFre.value *= Math.exp(-dt * 12);")
r("if (a === 'ruee') { vit = 1.15; if (e.ruee <= 0)","if (a === 'ruee') { vit = e.perce > 0 ? .3 : 1.15; if (e.ruee <= 0 && !(e.perce > 0))")
r("lame: etat === 'jeu' && e.lame });","lame: etat === 'jeu' && (e.lame || e.perce > 0) });")
# suspenseurs : toucher = impulsion quand on est en l'air
r("addEventListener('pointerup', () => { if (g0) agis(","addEventListener('pointerup', v => { if (g0 && !g0.lent && v.pointerType !== 'mouse' && etat === 'jeu' && e.susp > 0 && e.air) agis('saut'); else if (g0) agis(")
# essai : ?voir=ver ou ?voir=sietch
r("viderObjets(); uAff = 0; dAff = e.d; for","{ /* essai : ?voir=ver ou ?voir=sietch y va tout de suite */ const q = new URLSearchParams(location.search).get('voir'); if (q === 'ver' || q === 'sietch') { e.ents = []; e.suite = []; e.seme = 40; e.prochV = q === 'ver' ? 40 : 400; e.prochS = q === 'sietch' ? 40 : 900; } } viderObjets(); uAff = 0; dAff = e.d; for")
r("$('fcause').textContent = e.mort === 'gueule'","$('fdet').textContent += e.nCh > 1 ? ' · ' + (e.nCh - 1) + ' ver' + (e.nCh > 2 ? 's' : '') + ' semé' + (e.nCh > 2 ? 's' : '') : ''; $('fcause').textContent = e.mort === 'gueule'")
# le décor du sietch se monte petit à petit : une travée par image
r("vus.add(n.id); let o = objets.get(n.id);","vus.add(n.id); let o = objets.get(n.id); if (o && o.userData.suite && o.userData.suite.length) { const k = o.children.length; o.userData.suite.shift()(); for (let i = k; i < o.children.length; i++) { const q = o.children[i]; q.receiveShadow = true; q.castShadow = false; } }")
r("if (sur.has(t)) o.position.set(0, 0, 0);","if (o.userData.suite) { while (o.userData.suite.length) o.userData.suite.shift()(); } if (sur.has(t)) o.position.set(0, 0, 0);")
ecrit('vue.js',b[0])
s=ouvre('monte_v4.py')
def q(a,c):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,c)
q("uRim: { value: 0 }, uCrev","uRim: { value: 0 }, uOnde: { value: new T.Vector4() }, uSil: { value: new T.Vector4(0, 0, 1, 0) }, uCrev")
q("uniform vec4 uVer; uniform float uRim;","uniform vec4 uVer; uniform vec4 uOnde; uniform vec4 uSil; uniform float uRim;")
q("float remous(vec2 p){ if(uVer.w<.001&&uRim<.001) return 0.;","float remous(vec2 p){ float so=0.; if(uOnde.y>.001){ float d=-p.y,q=d-uOnde.x+.5*sin(p.x*.9)+.25*sin(p.x*2.3+1.); q/=q<0.?.55:1.5; so+=uOnde.y*exp(-q*q); } if(uSil.w>.001){ vec2 v=(p-uSil.xy)/uSil.z; v.y*=v.y<0.?.30:.95; so+=uSil.w*exp(-dot(v,v)*1.2)*(1.+.15*sin(p.y*5.)); } if(uVer.w<.001&&uRim<.001) return so;")
q("return uVer.w*exp(","return so+uVer.w*exp(")
q("""',o:"%s"};\\nwindow""" if """',o:"%s"};\\nwindow""" in s else ''',o:"%s"};\\nwindow''',''',o:"%s",tapis:"%s",relief:"%s"};\\nwindow.SR3D_GLOBE=%s;window''')
q("img('cou_o.png',1024,76),open(","img('cou_o.png',1024,76),img('sie/tapis.png',1368,80,684),img('sie/relief.png',2048,84,1024),open(S+'cou/sie/globe.json').read(),open(")
ecrit('monte_cou.py',s)
t=ouvre('tete_v4.html')
a='<b>← ou → au bord</b>'; assert t.count(a)==1
t=t.replace(a,'<b>↑ en plein vol</b><span>relancer les suspenseurs, avec la ceinture</span>'+a)
ecrit('tete.html',t)

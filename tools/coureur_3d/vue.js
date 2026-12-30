// ============================================================
//  LE CANYON — parois, crevasses, obstacles
// ============================================================
const objI = new T.Object3D(), G = new T.Object3D(), pt = (u, d, y = 0) => { const x = Moteur.axe(d) + u; return new T.Vector3(x, Moteur.sol(x, d) + y, -d); };
const basePar = (s, d, y) => 8.4 + 2.6 * (bruit3(d * .05, s * 9 + 40, y * .05) - .35) + 1.5 * (bruit3(d * .021 + 9, s * 5 + 20, 3) - .5);
const hautPar = (s, d) => 17 + 17 * bruit3(d * .022, s * 7 + 60, 1.5);
function paroi(s, d, y) { const st = Math.floor(y / 2.4 + bruit3(d * .06, 7, s * 3 + 9) * 1.5); return basePar(s, d, y) + y * .10 + 1.9 * (bruit3(d * .07, st * 3.7 + 50, s * 11 + 30) - .5) + .9 * (bruit3(d * .35, y * .5, s * 3 + 12) - .5); }
const PL = 40, NC = 22, NR = 20, parois = [];
function batParoi(m, k, s) {
    const p = m.geometry.attributes.position; let i = 0; const d0 = k * PL;
    for (let r = 0; r <= NR; r++) for (let c = 0; c <= NC; c++) {
        const d = d0 + c / NC * PL, H = hautPar(s, d); let u, y; if (r <= NR - 3) { y = -1.5 + (H + 1.5) * r / (NR - 3); u = paroi(s, d, Math.max(0, y)); } else { const q = r - NR + 3; y = H + q * 1.3 + 2 * bruit3(d * .1, q, s + 5); u = paroi(s, d, H) + q * q * 5; }
        p.setXYZ(i++, Moteur.axe(d) + s * u, Moteur.cote(d) + y, -d);
    }
    p.needsUpdate = true; m.geometry.computeVertexNormals(); m.userData.k = k;
}
for (let n = 0; n < 18; n++) { const g = new T.BufferGeometry(), ix = [], s = n % 2 ? 1 : -1; g.setAttribute('position', new T.BufferAttribute(new Float32Array((NR + 1) * (NC + 1) * 3), 3)); for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { const a = r * (NC + 1) + c, b = a + NC + 1; s < 0 ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1); } g.setIndex(ix); const m = new T.Mesh(g, matRoche); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); parois.push(m); batParoi(m, (n >> 1) - 1, s); }
function placeParois(d) { const k0 = Math.floor(d / PL) - 1; for (let n = 0; n < 18; n++) { const m = parois[n]; let k = m.userData.k; if (k < k0 || k > k0 + 8) { k = k0 + (((n >> 1) - 1 - k0) % 9 + 9) % 9; batParoi(m, k, n % 2 ? 1 : -1); return; } } }   // une par image : jamais d'à-coup
const N_EB = 150, eboulis = new T.InstancedMesh(GEO_BLOC[2], matRoche, N_EB); eboulis.castShadow = eboulis.receiveShadow = true; eboulis.frustumCulled = false; scene.add(eboulis);
function placeEboulis(d) { const k0 = Math.floor((d - 14) / 1.7); for (let i = 0; i < N_EB; i++) { const k = k0 + ((i - k0) % N_EB + N_EB) % N_EB, a = h3(k, 1, 2), b = h3(k, 5, 3), s = k % 2 ? 1 : -1, r = .18 + 1.25 * b * b * b, D = k * 1.7, u = s * (4.3 + r + a * 3.6); G.position.copy(pt(u, D, r * .15)); G.rotation.set(a * 6, b * 6, a * 9); G.scale.set(r * (1 + a * .5), r * .8, r); G.updateMatrix(); eboulis.setMatrixAt(i, G.matrix); } eboulis.instanceMatrix.needsUpdate = true; }
const arches = [0, 1].map(() => { const m = new T.Mesh(geoArche, matRoche); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; });
function placeArches(d) { const k0 = Math.floor((d + 20) / 165); arches.forEach((m, i) => { const k = k0 + ((i - k0) % 2 + 2) % 2, D = 110 + k * 165; m.position.set(Moteur.axe(D), Moteur.cote(D) - 1, -D); m.scale.set(12.5, 12 + 4 * h3(k, 2, 2), 9); m.rotation.y = Math.atan(-Moteur.pente(D)) + (h3(k, 4, 4) - .5) * .5; const ab = U.uAbri.value; m.visible = !(ab.w && D > ab.x - 12 && D < ab.y + 12); }); }
const loin = []; for (let i = 0; i < 26; i++) { const m = new T.Mesh(GEO_AIG[i % 4], matRoche), a = h3(i, 3, 8), b = h3(i, 7, 1), c = h3(i, 5, 5), s = i % 2 ? 1 : -1; m.userData = { d: i * 60, x: s * (85 + a * 330) }; const r = 26 + b * 60; m.scale.set(r, 60 + c * 130, r); m.rotation.y = a * 6; scene.add(m); loin.push(m); }
function placeLoin(d) { for (const m of loin) { const u = m.userData; while (u.d < d - 90) u.d += 1560; m.position.set(u.x, -8, -u.d); } }

const geoPoutre = (() => { const g = new T.CylinderGeometry(1, 1, 1, 9, 22), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .78 + .5 * fbm3(x * 1.5 + 4, y * 9, z * 1.5); p.setXYZ(i, y + 0, z * k + .25 * bruit3(y * 6, 2, 5), x * k); } g.computeVertexNormals(); return g; })();
const matToile = habille(new T.MeshStandardMaterial({ color: '#a8421c', roughness: .95, side: T.DoubleSide }), { cle: 'toile', vPos: 'float tb=(.5-uv.y); transformed.z+=sin(uTemps*5.+position.x*3.+uv.y*4.)*.10*uv.y; transformed.x+=sin(uTemps*3.+position.y*5.)*.03;', vTete: 'uniform float uTemps;', fCoul: 'diffuseColor.rgb*=.75+.4*bruit2(vMonde.xy*vec2(9.,2.)); diffuseColor.rgb*=1.-.5*step(.82,fract(vMonde.y*2.6));' });
const geoToile = (() => { const g = new T.PlaneGeometry(.62, .62, 3, 6), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); return g.translate(0, -.31, 0); })();
const FAB = {
    pilier(n) { const m = new T.Mesh(GEO_AIG[n.g % 4], matRoche); m.scale.set(1.02, 3.4 + (n.g % 7) * .35, .95); m.rotation.y = n.g; const g = new T.Group(); g.add(m); const b = new T.Mesh(GEO_BLOC[n.g % 3], matRoche); b.scale.set(.5, .36, .45); b.position.set(n.g % 2 ? .75 : -.75, .1, .5); g.add(b); return g; },
    bloc(n) { const g = new T.Group(), m = new T.Mesh(GEO_BLOC[n.g % 3], matRoche); m.scale.set(1.08, .62, .62); m.position.y = .22; m.rotation.y = (n.g % 5 - 2) * .15; g.add(m); return g; },
    poutre(n) { const g = new T.Group(), m = new T.Mesh(geoPoutre, matRoche); m.scale.set(19, .40, .50); m.position.y = 1.92; m.rotation.x = n.g; g.add(m); for (const x of [-3.1, -1.05, 1.05, 3.1]) { const t = new T.Mesh(geoToile, matToile); t.position.set(x + (n.g % 5) * .06, 1.70, .30); g.add(t); } return g; },
    crevasse() { return new T.Group(); }, gouffre() { return new T.Group(); },
    tireur() { const h = Coureur.soldat('vise'), l = lampeHark(); h.groupe.add(l); h.groupe.userData.lampe = l; return h.groupe; },
    bouclier() { const h = Coureur.soldat(), l = lampeHark(), b = new T.Mesh(gBou, matBou); b.scale.set(.78, 1.12, .78); b.position.y = 1; b.userData.sans = 1; h.groupe.add(l, b); h.groupe.userData.lampe = l; h.groupe.userData.bou = b; return h.groupe; },
    trait() { const m = new T.Mesh(gBalle, mBalle), h = new T.Mesh(gHalo, mHalo), g = new T.Group(); m.userData.sans = h.userData.sans = 1; h.scale.setScalar(.8); g.add(m, h); return g; },
    ceinture() { return ceinture(); }, sietch(n) { return sietch(n); }, passerelle(n) { return passerelle(n); },
    soldat() { const h = Coureur.soldat(), l = lampeHark(); h.groupe.add(l); h.groupe.userData.lampe = l; return h.groupe; },
    fissure() { return new T.Mesh(geoBarrage, matFissure); },
    dalle(n) { const m = new T.Mesh(geoDalle(n), matDalle); m.userData.sans = 1; return m; },
    tambour(n) { const m = new T.Mesh(geoTambour(n), matTambour); m.userData.plat = 1; return m; }
};
// Barrage : un mur de grès fendu, l'épice rougeoie dans les fissures
const geoBarrage = (() => { const g = new T.BoxGeometry(13, 2.9, 1.1, 40, 12, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 1.25, z = p.getZ(i), h = 1 + .22 * (bruit3(x * .9, 3, 1) - .5) * 2; p.setXYZ(i, x, y * h, z * (1.15 - y * .16) + .55 * (fbm3(x * .8, y * 1.1, z > 0 ? 4 : 9) - .5)); } g.computeVertexNormals(); return g; })();
const derive = (cle, coul, lueur) => { const m = matRoche.clone(); m.onBeforeCompile = q => { matRoche.onBeforeCompile(q); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCote; attribute vec2 uv2d;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCote=uv2d;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCote;').replace('#include <roughnessmap_fragment>', coul + '\n#include <roughnessmap_fragment>').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + lueur); }; m.customProgramCacheKey = () => cle; return m; };
const cote2 = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) f(a, i, p); g.setAttribute('uv2d', new T.BufferAttribute(a, 2)); return g; };
cote2(geoBarrage, (a, i, p) => { a[i * 2] = p.getX(i); a[i * 2 + 1] = p.getY(i); });
const matFissure = derive('fissure', '', 'float fa=abs(fbm2(vCote*vec2(.85,1.0)+3.)-.5)+.02*bruit2(vCote*9.), fb=abs(bruit2(vCote*2.3+7.)-.5); float fi=smoothstep(.030,.006,fa)+.6*smoothstep(.03,.006,fb)*smoothstep(.12,.02,fa); totalEmissiveRadiance+=vec3(1.5,.42,.07)*fi*(1.1+.35*sin(uTemps*5.)); diffuseColor.rgb*=1.-.6*min(1.,fi);');
// Dalle : pan de roche poli par le vent, balisé de chevrons à la craie par les Fremen
const matDalle = derive('dalle', '{ float by=vCote.y; float ch=abs(fract((vCote.x+abs(by-1.55)*.9)/2.1)-.5); float c1=smoothstep(.10,.07,ch)*smoothstep(.62,.54,abs(by-1.55))*(.35+.65*smoothstep(.25,.55,bruit2(vMonde.zy*6.))); diffuseColor.rgb=mix(diffuseColor.rgb*1.2,vec3(1.,.86,.62),c1*.92); }', '{ float by=vCote.y; float ch=abs(fract((vCote.x+abs(by-1.55)*.9)/2.1)-.5); totalEmissiveRadiance+=vec3(.42,.27,.12)*smoothstep(.10,.07,ch)*smoothstep(.62,.54,abs(by-1.55)); }');
function geoDalle(n) {
    const NX = Math.round(n.l * 1.6), H = [-.8, .2, 1, 1.8, 2.6, 3.4, 4.2, 4.7, 4.9, 4.6], g = new T.BufferGeometry(), po = [], uv = [], ix = [], d0 = n.d - n.l / 2;
    for (let i = 0; i <= NX; i++) for (let j = 0; j < H.length; j++) { const x = i / NX * n.l, bout = Math.max(0, 1 - Math.min(x, n.l - x) / 1.6), y = H[j], fuite = j > 6 ? [.5, 1.7, 5.5][j - 7] : 0, u = Moteur.U_MUR + .06 + Math.max(0, y - 1.3) * .17 + bout * bout * 1.6 + fuite + (j > 4 ? .5 : .16) * (bruit3(x * .5, y * .8, n.g) - .5), d = d0 + x, h = y * (1 - .25 * bout) + (j > 6 ? .8 * (bruit3(x * .45, j, n.g + 4) - .5) : 0); po.push(Moteur.axe(d) + n.s * u, Moteur.cote(d) + h, -d); uv.push(x, y); }
    const m = H.length; for (let i = 0; i < NX; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; n.s < 0 ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new T.Float32BufferAttribute(po, 3)); g.setAttribute('uv2d', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Sable-tambour : une plaque de sable tassé, parcourue d'ondes, posée sur le relief
const sur = new Set(['dalle', 'tambour', 'sietch', 'passerelle']), HARK = new Set(['soldat', 'tireur', 'bouclier']);
const matTambour = habille(new T.MeshStandardMaterial({ color: '#5a3a24', roughness: .8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { cle: 'tambour', vTete: 'varying vec2 vQ;', vPos: 'vQ=uv;', fTete: 'varying vec2 vQ;',
    fCoul: '{ float l=length(vQ), o=.5+.5*sin(l*30.-uTemps*7.), bord=1.-smoothstep(.72,1.,l+.22*(bruit2(vMonde.xz*2.2)-.5)); diffuseColor.rgb*=.75+.55*o*o; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.80,.62),.55*pow(o,8.)); diffuseColor.a=bord*.88; }' });
function geoTambour(n) { const NX = 10, NZ = 22, po = [], uv = [], ix = []; for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NX; j++) { const a = i / NZ * 2 - 1, b = j / NX * 2 - 1, d = n.d + a * n.l / 2, x = Moteur.axe(d) + n.u + b * 1.05; po.push(x, Moteur.sol(x, d) + .05, -d); uv.push(b, a); } for (let i = 0; i < NZ; i++) for (let j = 0; j < NX; j++) { const a = i * (NX + 1) + j, b = a + NX + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(po, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
// Lampe des patrouilles de nuit : le point lumineux, son halo, et la tache au sol
const texHalo = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const mLampe = new T.MeshBasicMaterial({ color: new T.Color(3, 1.5, .5) }), mHalo = new T.MeshBasicMaterial({ map: texHalo, side: T.DoubleSide, color: '#ff9a3c', transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .8 }), mFlaque = new T.MeshBasicMaterial({ map: texHalo, color: '#c8691e', transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), gLampe = new T.SphereGeometry(.055, 8, 6), gHalo = new T.PlaneGeometry(1, 1), gFlaque = new T.PlaneGeometry(5.5, 5.5).rotateX(-Math.PI / 2);
function lampeHark() { const g = new T.Group(), h = new T.Mesh(gHalo, mHalo), f = new T.Mesh(gFlaque, mFlaque); h.scale.setScalar(1.5); g.add(new T.Mesh(gLampe, mLampe), h); g.children.forEach(o => o.position.set(.3, 1.02, .24)); f.position.y = .12; g.add(f); return g; }
// Sietch : une salle taillée dans le grès — piliers, poutres, bas-reliefs, tapis et globes lumineux repris de Dune Awakening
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
// Passerelle : planches de récupération sur deux longerons, et des piquets à fanion
const matBois = habille(new T.MeshStandardMaterial({ color: '#7d5a3a', roughness: .85, flatShading: true }), { cle: 'bois', fCoul: 'diffuseColor.rgb*=.62+.7*bruit2(vMonde.xz*vec2(1.6,7.)); diffuseColor.rgb*=.8+.3*bruit2(vMonde.xz*31.);' });
function passerelle(n) {
    const g = new T.Group(), po = [], ix = [], a0 = n.d - n.l / 2 - 1.1, b0 = n.d + n.l / 2 + 1.1; const boite = (d0, d1, u0, u1, y0, y1) => { const o = po.length / 3; for (const [d, i] of [[d0, 0], [d1, 1]]) for (const [u, y] of [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]) po.push(Moteur.axe(d) + u, Moteur.sol(Moteur.axe(d) + n.u, d) + y, -d); for (const [a, b, c, e] of [[3, 2, 6, 7], [0, 4, 5, 1], [0, 3, 7, 4], [1, 5, 6, 2], [0, 1, 2, 3], [4, 7, 6, 5]]) ix.push(o + a, o + b, o + c, o + a, o + c, o + e); };
    let k = 0; for (let d = a0; d < b0; d += .42, k++) { const j = h3(k, n.g, 1) - .5; boite(d, d + .37, n.u - 1.05 + j * .16, n.u + 1.05 + j * .12, -.03 + j * .03, .05 + j * .03); } for (const s of [-.8, .8]) for (let d = a0; d < b0; d += 1.4) boite(d, Math.min(b0, d + 1.4), n.u + s - .07, n.u + s + .07, -.28, -.03);
    for (const s of [-1.12, 1.12]) for (const d of [a0 + .3, n.d, b0 - .3]) { boite(d, d + .09, n.u + s - .045, n.u + s + .045, -.3, 1.05); const t = new T.Mesh(geoToile, matToile); t.scale.set(.26, .5, 1); t.position.set(Moteur.axe(d) + n.u + s, Moteur.sol(Moteur.axe(d) + n.u, d) + 1.02, -d + .06); g.add(t); }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(po, 3)); q.setIndex(ix); q.computeVertexNormals(); const m = new T.Mesh(q, matBois); m.material.side = T.DoubleSide; g.add(m); const ea = new T.PlaneGeometry(12.5, n.l + 1.5).rotateX(-Math.PI / 2), w = new T.Mesh(ea, matEau); w.position.set(Moteur.axe(n.d), Moteur.cote(n.d) - 1.55, -n.d); w.rotation.y = Math.atan(-Moteur.pente(n.d)); w.userData.sans = 1; g.add(w); g.userData.jette = [q, ea]; return g;
}
// Balle et trait de visée
const mBalle = new T.MeshBasicMaterial({ color: new T.Color(3.2, .9, .35) }), gBalle = new T.CylinderGeometry(.028, .028, .75, 6).rotateX(Math.PI / 2), mVisee = new T.MeshBasicMaterial({ color: new T.Color(3.4, .16, .08), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .5 }), gVisee = new T.BoxGeometry(.045, .045, 1);
const visees = [0, 1, 2].map(() => { const m = new T.Mesh(gVisee, mVisee); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
// Bouclier Holtzman : un voile bleuté, plus dense sur les bords, qui frémit ; il rougit quand la lame rebondit
const uBou = { value: 0 }, uFre = { value: 0 }, uImp = { value: new T.Vector3() }, matBou = habille(new T.MeshStandardMaterial({ color: '#0a1830', roughness: .4, transparent: true, depthWrite: false }), { cle: 'bouclier', uniforms: { uBou, uFre, uImp }, fTete: 'uniform float uBou,uFre; uniform vec3 uImp;', fLueur: '{ float fr=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.2), on=bruit2(vMonde.xy*9.+vec2(uTemps*2.,-uTemps*3.)), hx=smoothstep(.42,.5,abs(fract(vMonde.y*5.+on*.4-uTemps*.8)-.5)); vec3 c=mix(vec3(.18,.50,1.25),vec3(1.7,.25,.08),uBou); totalEmissiveRadiance+=c*(fr*1.3+hx*.22+on*.12)*(1.+uBou*2.); diffuseColor.a=clamp(.10+.62*fr+.12*hx+uBou*.3,0.,.9); if(uFre>.01){ float di=length(vMonde-uImp), on2=.5+.5*sin(di*34.-uTemps*60.); float f=uFre*(pow(on2,4.)*exp(-di*1.1)+1.6*exp(-di*di*26.)); totalEmissiveRadiance+=(vec3(.5,.95,1.6)*f+vec3(1.6,.35,.1)*uFre*uFre*pow(on2,8.)*.8)*1.5; diffuseColor.a=clamp(diffuseColor.a+f*.7+uFre*.1,0.,.95); } }' }), gBou = new T.SphereGeometry(1, 22, 16);
// Ceinture à suspenseurs
const mCein = habille(new T.MeshStandardMaterial({ color: '#2b3038', roughness: .35, metalness: .7 }), { cle: 'ceint' }), mSus = new T.MeshBasicMaterial({ color: new T.Color(.35, 1.3, 2.4) }), gAnn = new T.TorusGeometry(.30, .045, 8, 26).rotateX(Math.PI / 2), gPl = new T.BoxGeometry(.13, .13, .07), mHaloB = new T.MeshBasicMaterial({ map: texHalo, side: T.DoubleSide, color: '#3aa8ff', transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .7 });
function ceinture() { const g = new T.Group(), a = new T.Group(); a.add(new T.Mesh(gAnn, mCein)); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283, p = new T.Mesh(gPl, i % 2 ? mCein : mSus); p.position.set(Math.cos(q) * .33, 0, Math.sin(q) * .33); p.rotation.y = -q + Math.PI / 2; a.add(p); } const h = new T.Mesh(gHalo, mHaloB); h.scale.setScalar(2.1); h.userData.sans = 1; a.scale.setScalar(1.35); g.add(a, h); a.position.y = h.position.y = 1.05; g.userData.tourne = a; return g; }
const objets = new Map(), libresO = {};
const N_EP = 170, epices = new T.InstancedMesh(new T.OctahedronGeometry(.17, 0), habille(new T.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff5a08', emissiveIntensity: 1.25, roughness: .22, flatShading: true }), { cle: 'epice' }), N_EP); epices.frustumCulled = false; scene.add(epices);
const jette = o => { if (o.userData.jette) o.userData.jette.forEach(g => g.dispose()); else o.geometry.dispose(); };
function sync(e, t) {
    const vus = new Set(); let k = 0, c = 0, iv = 0, ab = 0; for (const m of visees) m.visible = false; mVisee.opacity = .7 + .3 * Math.sin(t * 40);
    for (const n of e.ents) {
        if (n.type === 'epice') { if (!n.pris && k < N_EP && n.d > e.d - 3) { G.position.copy(pt(n.u, n.d, n.h + Math.sin(t * 3 + n.d) * .06)); G.rotation.set(0, t * 2.4 + n.d, 0); G.scale.set(1, 1.55, 1); G.updateMatrix(); epices.setMatrixAt(k++, G.matrix); } continue; }
        if (n.type === 'sietch' && !ab) { ab = 1; U.uAbri.value.set(n.a, n.b, 0, 1); }
        if (n.type === 'chasse' || n.type === 'gueule' || n.type === 'seme' || n.type === 'rafale' || n.type === 'onde' || n.type === 'sillage') continue; if ((n.type === 'crevasse' || n.type === 'gouffre' || n.type === 'passerelle') && c < 3 && n.d + n.l / 2 > e.d - 8) U.uCrev.value[c++].set(n.d, n.l / 2, n.g % 50, 1); if (n.casse || (n.type === 'ceinture' && n.pris) || (n.type === 'trait' && (n.touche || n.d < e.d - 6))) continue;
        vus.add(n.id); let o = objets.get(n.id); if (o && o.userData.suite && o.userData.suite.length) { const k = o.children.length; o.userData.suite.shift()(); for (let i = k; i < o.children.length; i++) { const q = o.children[i]; q.receiveShadow = true; q.castShadow = false; } } if (!o) { const L = libresO[n.type]; o = L && L.length ? L.pop() : FAB[n.type](n); o.traverse(q => { ombreDe(q); if (q.isMesh) { q.receiveShadow = true; q.castShadow = !q.userData.plat && !q.userData.sans && q.material !== mFlaque && q.material !== mHalo && q.material !== mLampe; } }); o.userData.type = n.type; o.position.copy(pt(n.u, n.d, 0)); if (n.type === 'poutre') o.position.y = Moteur.cote(n.d); o.rotation.y = Math.atan(-Moteur.pente(n.d)); if (sur.has(n.type)) { o.position.set(0, 0, 0); o.rotation.y = 0; } if (n.type === 'fissure') o.scale.x = n.g % 2 ? 1 : -1; if (HARK.has(n.type)) { o.userData.h.garde(n.g); if (o.userData.bou) o.userData.bou.visible = true; o.rotation.y += Math.PI; } scene.add(o); objets.set(n.id, o); } if (o.userData.lampe) o.userData.lampe.visible = e.zone === 2 && !n.pris && !n.touche; if (o.userData.bou) { const b = o.userData.bou; if (n.pris) b.visible = false; else if (n.perce !== undefined) { const k = Moteur.borne(n.perce / .5, 0, 1), a = .03 + .07 * k; uFre.value = Math.max(uFre.value, .35 + .65 * k); b.scale.set(.78 * (1 + a * Math.sin(t * 95)), 1.12 * (1 + a * .7 * Math.sin(t * 117 + 1)), .78 * (1 + a * Math.sin(t * 83 + 2))); b.position.x = .03 * k * Math.sin(t * 140); b.getWorldPosition(uImp.value); uImp.value.z += .78; uImp.value.y += .12; if (Math.random() < .75) eclats(uImp.value.x + R(.1), uImp.value.y + R(.12), uImp.value.z, 2, C_BLEU, 3.2, .07, 3); secousse = Math.max(secousse, .12 + .3 * k); } else { b.scale.set(.78, 1.12, .78); b.position.x = 0; } } if (o.userData.tourne) { o.userData.tourne.rotation.y = t * 1.8; o.userData.tourne.position.y = 1.05 + Math.sin(t * 2.6) * .08; }
        if (n.type === 'trait') { const av = Moteur.borne((n.d - e.d) / 14, 0, 1); o.position.copy(pt(mel(n.u, n.o, av * .5), n.d, 1.28)); }
        if (n.type === 'tireur' && n.vise && !n.tire && !n.pris && iv < 3) { const m = visees[iv++], a = pt(n.u, n.d, 1.46), b = pt(n.cib * Moteur.COUL, e.d + .6, 1.15); a.z += .75; m.visible = true; m.position.copy(a).lerp(b, .5); m.scale.set(1, 1, a.distanceTo(b)); m.lookAt(b); }
    }
    if (!ab) U.uAbri.value.set(0, 0, 0, 0); for (; c < 3; c++) U.uCrev.value[c].set(-999, 0, 0, 0); epices.count = k; epices.instanceMatrix.needsUpdate = true;
    for (const [id, o] of objets) if (!vus.has(id)) { scene.remove(o); objets.delete(id); if (sur.has(o.userData.type)) { jette(o); continue; } (libresO[o.userData.type] = libresO[o.userData.type] || []).push(o); }
}
// ============================================================
//  LE COUREUR — squelette et animations de Dune Awakening, cape simulée
// ============================================================
const Coureur = (() => {
    const D = window.SR3D_COUREUR, dec = (s, t) => new t(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), nb = D.noms.length, idx = n => D.noms.indexOf(n);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(D.v, Int16Array), v => v / 32767 * D.lim), 3)); g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(dec(D.no, Int8Array), v => v / 127), 3)); g.setAttribute('uv', new T.BufferAttribute(dec(D.uv, Uint16Array), 2, true));
    g.setAttribute('skinIndex', new T.BufferAttribute(dec(D.j, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(dec(D.w, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(dec(D.t, Uint16Array), 1));
    const uOmb = { value: 1 }, mat = habille(new T.MeshStandardMaterial({ map: tex('c', true, true), normalMap: tex('n', false, true), aoMap: tex('o', false, true), roughness: 1, metalness: 0, side: T.DoubleSide }), { cle: 'coureur', uniforms: { uOmb }, fTete: 'uniform float uOmb;',
        fNorm: 'vec3 orm=texture2D(aoMap,vAoMapUv).rgb; roughnessFactor=clamp(orm.g,.25,1.);',
        // tissu à contre-jour : la lumière traverse la cape ; liseré de soleil sur les bords
        fLueur: '{ vec3 vv=normalize(vViewPosition), ls=normalize((viewMatrix*vec4(uDirSol,0.)).xyz); float tr=max(dot(-normal,ls),0.); float rl=pow(1.-clamp(dot(normal,vv),0.,1.),3.); totalEmissiveRadiance+=uCoulSol*uOmb*diffuseColor.rgb*(tr*1.15*orm.b+rl*(.55+.5*orm.b)); totalEmissiveRadiance+=uHorizon*diffuseColor.rgb*.42*orm.r; }' });
    const mesh = new T.Mesh(g, mat); mesh.isSkinnedMesh = true; mesh.bindMode = 'attached'; mesh.bindMatrix = new T.Matrix4(); mesh.bindMatrixInverse = new T.Matrix4(); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    const TT = 20, bm = new Float32Array(TT * TT * 4), bt = new T.DataTexture(bm, TT, TT, T.RGBAFormat, T.FloatType); bt.needsUpdate = true; mesh.skeleton = { boneTexture: bt, boneMatrices: bm, update() { bt.needsUpdate = true; } };
    const groupe = new T.Group(); groupe.add(mesh); scene.add(groupe);
    const inv = dec(D.inv, Float32Array), par = D.par, rq = Float32Array.from(dec(D.rep, Int16Array), v => v / 32767), rp = dec(D.rpos, Float32Array), A = {};
    for (const n in D.anims) { const a = D.anims[n]; A[n] = { n: a.n, dur: a.dur, b: a.b, q: dec(a.q, Int16Array), p: dec(a.p, Float32Array), pv: a.pv, pp: dec(a.pp, Float32Array) }; }
    // pose = quaternions + positions locales de tous les os
    const pose = () => ({ q: new Float32Array(nb * 4), p: new Float32Array(nb * 3) }), P0 = pose(), P1 = pose(), PF = pose();
    function lis(nom, t, o) {
        const a = A[nom], tours = a.b ? a.n - 1 : a.n - 1; let f = t / a.dur * tours; f = a.b ? ((f % tours) + tours) % tours : Moteur.borne(f, 0, tours); const i = Math.min(a.n - 1, Math.floor(f)), j = Math.min(a.n - 1, i + 1), k = f - i, Q = a.q, A0 = i * nb * 4, B0 = j * nb * 4;
        for (let b = 0; b < nb * 4; b += 4) { const s = Q[A0 + b] * Q[B0 + b] + Q[A0 + b + 1] * Q[B0 + b + 1] + Q[A0 + b + 2] * Q[B0 + b + 2] + Q[A0 + b + 3] * Q[B0 + b + 3] < 0 ? -k : k; for (let c = 0; c < 4; c++) o.q[b + c] = (Q[A0 + b + c] * (1 - k) + Q[B0 + b + c] * s) / 32767; }
        o.p.set(a.p); const m = a.pv.length; for (let v = 0; v < m; v++) for (let c = 0; c < 3; c++) o.p[a.pv[v] * 3 + c] = a.pp[(i * m + v) * 3 + c] * (1 - k) + a.pp[(j * m + v) * 3 + c] * k;
    }
    function mele(a, b, k, o) { for (let i = 0; i < nb * 4; i += 4) { const s = a.q[i] * b.q[i] + a.q[i + 1] * b.q[i + 1] + a.q[i + 2] * b.q[i + 2] + a.q[i + 3] * b.q[i + 3] < 0 ? -k : k; for (let c = 0; c < 4; c++) o.q[i + c] = a.q[i + c] * (1 - k) + b.q[i + c] * s; } for (let i = 0; i < nb * 3; i++) o.p[i] = a.p[i] * (1 - k) + b.p[i] * k; }
    const M = Array.from({ length: nb }, () => new T.Matrix4()), L = new T.Matrix4(), I = new T.Matrix4(), S = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), v = new T.Vector3(), un = new T.Vector3(1, 1, 1), eu = new T.Euler();
    // --- pose de repos : sert de référence à la cape
    const M0 = [], fk = (P, dst) => { for (let i = 0; i < nb; i++) { q.set(P.q[i * 4], P.q[i * 4 + 1], P.q[i * 4 + 2], P.q[i * 4 + 3]).normalize(); if (P.sup && P.sup[i]) q.premultiply(P.sup[i]); v.set(P.p[i * 3], P.p[i * 3 + 1], P.p[i * 3 + 2]); L.compose(v, q, un); par[i] < 0 ? dst[i].copy(L) : dst[i].multiplyMatrices(dst[par[i]], L); } };
    for (let i = 0; i < nb; i++) M0.push(new T.Matrix4()); fk({ q: rq, p: rp }, M0);
    const dos = idx('spine_05'), bassin = idx('pelvis'), cuisses = [idx('thigh_l'), idx('thigh_r')], genoux = [idx('calf_l'), idx('calf_r')], tete = idx('head'), coudes = [idx('lowerarm_l'), idx('lowerarm_r')], bras = [idx('upperarm_l'), idx('upperarm_r')], pieds = [idx('ball_l'), idx('ball_r')], os = n => new T.Vector3().setFromMatrixPosition(M[n]);
    const cols = ['12', '01', '02', '03'].map(c => { const l = []; for (let k = 1; k < 10; k++) { const i = idx('cloth_upper_row_' + c + '_0' + k); if (i >= 0) l.push(i); } return l; });
    // nœuds : les deux premiers os de chaque colonne tiennent à l'épaule, le reste flotte ; un bout ajouté prolonge la chaîne
    const nds = [], col = cols.map(l => { const r = l.map(i => ({ i, r0: new T.Vector3().setFromMatrixPosition(M0[i]) })); const z = r[r.length - 1], y = r[r.length - 2]; r.push({ i: -1, r0: z.r0.clone().multiplyScalar(2).sub(y.r0) }); r.forEach((n, k) => { n.k = k; n.fixe = k < 2; n.p = n.r0.clone(); n.o = n.r0.clone(); nds.push(n); }); return r; });
    const liens = []; for (const c of col) for (let k = 1; k < c.length; k++) liens.push([c[k - 1], c[k], c[k - 1].r0.distanceTo(c[k].r0), 1, 1]); for (let c = 0; c < 3; c++) for (let k = 2; k < Math.min(col[c].length, col[c + 1].length); k++) { const d = col[c][k].r0.distanceTo(col[c + 1][k].r0); liens.push([col[c][k], col[c + 1][k], Math.max(.07, d), .55, 1.45]); }
    const qId = new T.Quaternion(), Rb = new T.Matrix4(), i05 = new T.Matrix4().copy(M0[dos]).invert(), qB = new T.Quaternion(), qR = new T.Quaternion(), d0 = new T.Vector3(), d1 = new T.Vector3(), w = new T.Vector3(); let tC = 0;
    const boules = Array.from({ length: 14 }, () => ({ c: new T.Vector3(), r: .15 }));
    function cape(dt, vent, solY) {
        Rb.multiplyMatrices(M[dos], i05); qB.setFromRotationMatrix(Rb); const pose = !dt; dt = Math.min(dt, .034); const pas = 2, h = dt / pas; tC += dt;
        const pb = os(bassin), ps = os(dos); [[ps, .185], [pb.clone().lerp(ps, .5), .175], [pb, .185], [os(cuisses[0]).lerp(os(genoux[0]), .3), .125], [os(cuisses[1]).lerp(os(genoux[1]), .3), .125], [os(cuisses[0]).lerp(os(genoux[0]), .75), .1], [os(cuisses[1]).lerp(os(genoux[1]), .75), .1], [os(genoux[0]), .1], [os(genoux[1]), .1], [os(tete).add(w.set(0, .08, 0)), .15], [os(coudes[0]), .065], [os(coudes[1]), .065], [os(coudes[0]).lerp(os(bras[0]), .5), .07], [os(coudes[1]).lerp(os(bras[1]), .5), .07]].forEach((b, i) => { boules[i].c.copy(b[0]); boules[i].r = b[1] + .035; });
        for (const n of nds) if (n.fixe || pose) { n.p.copy(n.r0).applyMatrix4(Rb); if (pose) n.o.copy(n.p); }
        if (!pose) for (let s = 0; s < pas; s++) {
            for (const n of nds) { if (n.fixe) continue; const vx = (n.p.x - n.o.x) / h, vy = (n.p.y - n.o.y) / h, vz = (n.p.z - n.o.z) / h, tr = vent.length() * .32, a = tC * 7 - n.k * 1.05, f = 2.5; n.o.copy(n.p);
                const wx = vent.x + tr * Math.sin(a + n.r0.x * 5) * .8, wy = vent.y + tr * Math.sin(a * 1.31 + n.r0.x * 9 + 1) * .75, wz = vent.z * (1 + .22 * Math.sin(a * .7));
                n.p.x += vx * h + (wx - vx) * f * h * h; n.p.y += vy * h + ((wy - vy) * f - 9.8) * h * h; n.p.z += vz * h + (wz - vz) * f * h * h; }
            for (let it = 0; it < 7; it++) { for (const [a, b, l, mi, ma] of liens) { w.subVectors(b.p, a.p); const d = w.length() || 1e-5, but = d < l * mi ? l * mi : d > l * ma ? l * ma : d, k = (d - but) / d; if (!k) continue; if (a.fixe && b.fixe) continue; if (a.fixe) b.p.addScaledVector(w, -k); else if (b.fixe) a.p.addScaledVector(w, k); else { a.p.addScaledVector(w, k * .5); b.p.addScaledVector(w, -k * .5); } }
                // le tissu ne passe jamais au-dessus des épaules : il ne peut plus coiffer la tête
                for (const n of nds) { if (n.fixe) continue; const my = ps.y + .20 - n.k * .035; if (n.p.y > my) { n.p.y = my; n.o.y = mel(n.o.y, my, .5); } for (const b of boules) { w.subVectors(n.p, b.c); const d = w.length(); if (d < b.r) n.p.addScaledVector(w, (b.r - d) / (d || 1)); } if (n.p.y < solY + .03) { n.p.y = solY + .03; n.o.x = mel(n.o.x, n.p.x, .3); } } }
        }
        for (const c of col) for (let k = 0; k < c.length - 1; k++) { const n = c[k]; if (n.fixe && k === 0) { M[n.i].multiplyMatrices(Rb, M0[n.i]); continue; } d0.subVectors(c[k + 1].r0, n.r0).applyQuaternion(qB).normalize(); d1.subVectors(c[k + 1].p, n.p).normalize(); qR.setFromUnitVectors(d0, d1); if (k < 4) qR.slerp(qId, [1, 1, .7, .3][k]); qR.multiply(qB); L.makeRotationFromQuaternion(qR); w.copy(n.r0).applyMatrix4(L); L.setPosition(n.p.x - w.x, n.p.y - w.y, n.p.z - w.z); M[n.i].multiplyMatrices(L, M0[n.i]); }
    }
    // visage dans l'ombre de la capuche, avec les yeux bleus de l'Ibad
    const visage = new T.Group(); visage.matrixAutoUpdate = false; { const a = new T.Mesh(new T.SphereGeometry(1, 14, 12), habille(new T.MeshStandardMaterial({ color: '#1d130d', roughness: .8 }), { cle: 'visage' })); a.scale.set(.074, .108, .088); a.position.set(0, 1.735, -.035); visage.add(a); const mo = new T.MeshBasicMaterial({ color: new T.Color(.05, .34, 1.15) }); for (const s of [-1, 1]) { const o = new T.Mesh(new T.SphereGeometry(1, 8, 6), mo); o.scale.set(.0125, .0055, .008); o.position.set(s * .030, 1.752, -.114); visage.add(o); } } groupe.add(visage); const iT = M0[tete].clone().invert();
    const sup = PF.sup = {}; for (const n of ['spine_02', 'spine_03', 'neck_01', 'head']) sup[idx(n)] = new T.Quaternion();
    let act = 'attente', tA = 0, prec = null, tP = 0, fondu = 0, dF = .15; const ordre = { saut_a: 'saut_b', gliss_a: 'gliss_b' };
    function va(n, d = .13, t0 = 0) { if (act === n && A[n].b) return; prec = act; tP = tA; act = n; tA = t0; fondu = dF = d; }
    // penche : torse incliné dans le virage ; vent : air relatif, dans le repère du coureur
    function anime(dt, vit, o) {
        tA += dt * vit; tP += dt; fondu = Math.max(0, fondu - dt); const s = ordre[act]; if (s && tA >= A[act].dur) va(s, .1);
        lis(act, tA, P0); if (fondu > 0 && prec) { lis(prec, tP, P1); mele(P0, P1, lisse(0, 1, fondu / dF), PF); } else { PF.q.set(P0.q); PF.p.set(P0.p); }
        // rotations ajoutées, exprimées autour des axes du monde ramenés à l'os parent
        for (const [n, k] of [['spine_02', .5], ['spine_03', .5], ['neck_01', -.35], ['head', -.35]]) { const i = idx(n); q2.setFromRotationMatrix(M[par[i]]).invert(); w.set(0, 0, 1).applyQuaternion(q2); sup[i].setFromAxisAngle(w, (o.penche || 0) * k); w.set(0, 1, 0).applyQuaternion(q2); q.setFromAxisAngle(w, (o.tourne || 0) * -k * (k < 0 ? 1.6 : .4)); sup[i].premultiply(q); }
        fk(PF, M); visage.matrix.multiplyMatrices(M[tete], iT); visage.matrixWorldNeedsUpdate = true; cape(dt, o.vent, o.solY || 0); if (krys.visible = act === 'ruee' || !!o.lame) krys.matrix.multiplyMatrices(M[main], mK).scale(w.set(1.25, 1.25, 1.25)); 
        for (let i = 0; i < nb; i++) { const e = i * 12; I.set(inv[e], inv[e + 1], inv[e + 2], inv[e + 3], inv[e + 4], inv[e + 5], inv[e + 6], inv[e + 7], inv[e + 8], inv[e + 9], inv[e + 10], inv[e + 11], 0, 0, 0, 1); S.multiplyMatrices(M[i], I).toArray(bm, i * 16); }
    }
    // --- krys, dans la main droite, à l'emplacement prévu par le jeu
    const K = D.krys, gk = new T.BufferGeometry(); gk.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(K.v, Int16Array), v => v / 32767 * 2), 3)); gk.setAttribute('normal', new T.BufferAttribute(Float32Array.from(dec(K.no, Int8Array), v => v / 127), 3)); gk.setIndex(new T.BufferAttribute(dec(K.t, Uint16Array), 1));
    const krys = new T.Mesh(gk, habille(new T.MeshStandardMaterial({ color: '#efe3c4', roughness: .28 }), { cle: 'krys', vTete: 'varying float vLame;', vPos: 'vLame=position.z;', fTete: 'varying float vLame;', fCoul: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.055,.03),smoothstep(-.03,-.02,vLame));', fLueur: 'totalEmissiveRadiance+=uCoulSol*.16*smoothstep(-.02,-.05,vLame);' })), mK = new T.Matrix4().fromArray(K.m), main = idx('hand_r'); krys.matrixAutoUpdate = false; krys.castShadow = true; krys.visible = false; krys.frustumCulled = false; groupe.add(krys);
    // --- soldats harkonnens : mêmes os, mêmes animations, autre peau
    const Hk = D.hark, gh = new T.BufferGeometry(); gh.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(Hk.v, Int16Array), v => v / 32767 * 2), 3)); gh.setAttribute('normal', new T.BufferAttribute(Float32Array.from(dec(Hk.no, Int8Array), v => v / 127), 3)); gh.setAttribute('uv', new T.BufferAttribute(dec(Hk.uv, Uint16Array), 2, true)); gh.setAttribute('skinIndex', new T.BufferAttribute(dec(Hk.j, Uint8Array), 4)); gh.setAttribute('skinWeight', new T.BufferAttribute(dec(Hk.w, Uint8Array), 4, true)); gh.setIndex(new T.BufferAttribute(dec(Hk.t, Uint16Array), 1));
    const iH = dec(Hk.inv, Float32Array), matH = habille(new T.MeshStandardMaterial({ map: tex('hc', true, true), normalMap: tex('hn', false, true), roughness: .52, metalness: .25, side: T.DoubleSide }), { cle: 'hark', fCoul: 'diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.86))*1.25;', fLueur: '{ vec3 vv=normalize(vViewPosition); float rl=pow(1.-clamp(dot(normal,vv),0.,1.),3.); totalEmissiveRadiance+=uCoulSol*.10*rl+uHorizon*diffuseColor.rgb*.35; }' });
    const PH = pose(), MH = Array.from({ length: nb }, () => new T.Matrix4());
    const Fu = D.fusil, gf = new T.BufferGeometry(); gf.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(Fu.v, Int16Array), v => v / 32767 * 2), 3)); gf.setIndex(new T.BufferAttribute(dec(Fu.t, Uint16Array), 1)); gf.computeVertexNormals(); const mF = new T.Matrix4().fromArray(Fu.m), matFu = habille(new T.MeshStandardMaterial({ color: '#23252a', roughness: .42, metalness: .75, flatShading: true }), { cle: 'fusil' });
    function soldat(gen = 'garde') {
        const m = new T.Mesh(gh, matH), b = new Float32Array(TT * TT * 4), t = new T.DataTexture(b, TT, TT, T.RGBAFormat, T.FloatType); m.isSkinnedMesh = true; m.bindMode = 'attached'; m.bindMatrix = new T.Matrix4(); m.bindMatrixInverse = new T.Matrix4(); m.frustumCulled = false; m.skeleton = { boneTexture: t, boneMatrices: b, update() { t.needsUpdate = true; } };
        const lame = gen === 'vise' ? new T.Mesh(gf, matFu) : new T.Mesh(gk, matLameH); lame.frustumCulled = false; lame.matrixAutoUpdate = false; const g = new T.Group(); g.add(m, lame); const h = { groupe: g, mort: false, t: 0, v: new T.Vector3(), garde(gr) { h.mort = false; h.t = gr * .01; g.rotation.set(0, 0, 0); h.pose(gen); }, frappe(vx, vy, vz) { h.mort = true; h.t = .05; h.v.set(vx, vy, vz); },
            pose(n) { lis(n, h.t, PH); fk(PH, MH); for (let i = 0; i < nb; i++) { const e = i * 12; I.set(iH[e], iH[e + 1], iH[e + 2], iH[e + 3], iH[e + 4], iH[e + 5], iH[e + 6], iH[e + 7], iH[e + 8], iH[e + 9], iH[e + 10], iH[e + 11], 0, 0, 0, 1); S.multiplyMatrices(MH[i], I).toArray(b, i * 16); } t.needsUpdate = true; if (gen === 'vise') lame.matrix.multiplyMatrices(MH[main], mF); else lame.matrix.multiplyMatrices(MH[main], mK).scale(w.set(1.5, 1.5, 1.7)); },
            anime(dt) { h.t += dt * (h.mort ? 1.15 : 1); if (h.mort) { const p = g.position, y0 = Moteur.sol(p.x, -p.z); p.addScaledVector(h.v, dt); h.v.y -= 15 * dt; if (p.y < y0) { p.y = y0; h.v.y = 0; h.v.x *= Math.exp(-dt * 5); h.v.z *= Math.exp(-dt * 5); } } h.pose(h.mort ? 'mort' : gen); } };
        g.userData.h = h; return h;
    }
    const matLameH = habille(new T.MeshStandardMaterial({ color: '#8c8f96', roughness: .3, metalness: .8 }), { cle: 'lameh' });
    function fige() { const P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, p = new Float32Array(n * 3), o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i); for (let k = 0; k < 4; k++) { const q = W.getComponent(i, k); if (!q) continue; const m = J.getComponent(i, k) * 16; for (let r = 0; r < 3; r++) { p[i * 3 + r] += q * (bm[m + r] * x + bm[m + 4 + r] * y + bm[m + 8 + r] * z + bm[m + 12 + r]); o[i * 3 + r] += q * (bm[m + r] * a + bm[m + 4 + r] * b + bm[m + 8 + r] * c); } } }
        const s = new T.BufferGeometry(); s.setAttribute('position', new T.BufferAttribute(p, 3)); s.setAttribute('normal', new T.BufferAttribute(o, 3)); s.setAttribute('uv', g.attributes.uv); s.setIndex(g.index); return s; }
    return { fige, krys, soldat, groupe, mesh, va, anime, os, pieds, tete, uOmb, get act() { return act; }, get t() { return tA; }, dur: n => A[n].dur, nds };
})();
// ============================================================
//  PARTIE
// ============================================================
const $ = id => document.getElementById(id);
let etat = 'menu', e = Moteur.creer(7), acc = 0, avant = 0, temps = 0, depuis = 0, secousse = 0, choc = 0, gel = 0, ralenti = 1, fovV = 60, roulis = 0, uAff = 0, yAff = 0, dAff = 0, tangage = 0, iTrace = 0, eclairT = 4, ambVue = -1, record = +(lire('spice_runner_3d_record') || 0), epAff = 0, mortT = 0, ombV = 1, debut = 0, tPause = 0;
const camPos = new T.Vector3(), regard = new T.Vector3(), vise = new T.Vector3(), posV = new T.Vector3(), piedBas = [false, false], vent0 = new T.Vector3();
const agis = a => { if (etat === 'jeu') Moteur.agir(e, a); };
const TOUCHES = { ArrowLeft: 'gauche', KeyA: 'gauche', KeyQ: 'gauche', ArrowRight: 'droite', KeyD: 'droite', ArrowUp: 'saut', KeyW: 'saut', KeyZ: 'saut', Space: 'saut', ArrowDown: 'glisse', KeyS: 'glisse', KeyX: 'ruee', KeyE: 'ruee', ShiftLeft: 'ruee', ShiftRight: 'ruee' };
addEventListener('keydown', v => { if (TOUCHES[v.code]) { v.preventDefault(); if (!v.repeat) { agis(TOUCHES[v.code]); if (TOUCHES[v.code] === 'ruee') agis('lente'); } } else if ((v.code === 'Escape' || v.code === 'KeyP') && !v.repeat) etat === 'jeu' ? pause() : etat === 'pause' && reprend(); else if (v.code === 'Enter' && document.activeElement.tagName !== 'BUTTON' && (etat === 'menu' || etat === 'fin') && depuis > .7 && !document.getElementById('attente')) commence(); });
// Doigt : le geste part dès 26 px, sans attendre qu'on relève
let g0 = null; canvas.addEventListener('pointerdown', v => { const g = g0 = { x: v.clientX, y: v.clientY }; setTimeout(() => { if (g0 === g) { g.lent = true; agis('lente'); } }, 190); }); addEventListener('pointerup', v => { if (g0 && !g0.lent && v.pointerType !== 'mouse' && etat === 'jeu' && e.susp > 0 && e.air) agis('saut'); else if (g0) agis(g0.lent ? 'finlente' : 'ruee'); g0 = null; }); addEventListener('pointercancel', () => { if (g0 && g0.lent) agis('finlente'); g0 = null; });
addEventListener('keyup', v => { if (TOUCHES[v.code] === 'ruee') agis('finlente'); }); addEventListener('blur', () => agis('finlente'));
addEventListener('pointermove', v => { if (!g0) return; const x = v.clientX - g0.x, y = v.clientY - g0.y; if (Math.max(Math.abs(x), Math.abs(y)) < 26) return; agis(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'droite' : 'gauche') : y < 0 ? 'saut' : 'glisse'); if (g0.lent) agis('finlente'); g0 = null; });
function ecran(n) { etat = n; document.body.dataset.etat = n; }
function commence() { if (!fremens && etat === 'menu') fremens = Coureur.fige(); Son.init(); e = Moteur.creer(Date.now() & 0xffffff); { /* banc d'essai seulement : ?zone=1 à 4 démarre dans l'ambiance voulue */ const z = Math.floor(+new URLSearchParams(window.__BANC ? location.search : '').get('zone') || 0); if (z > 0 && z < 5) { const d = z * Moteur.LONG - Moteur.FONDU / 2 + 40; e.d = d; e.ents = []; e.suite = []; e.seme = d + 42; e.prochV = d + 270; } } { /* banc d'essai seulement : ?voir=ver ou ?voir=sietch y va tout de suite */ const q = new URLSearchParams(window.__BANC ? location.search : '').get('voir'); if (q === 'ver' || q === 'sietch') { e.ents = []; e.suite = []; e.seme = 40; e.prochV = q === 'ver' ? 40 : 400; e.prochS = q === 'sietch' ? 40 : 900; } } viderObjets(); uAff = 0; dAff = e.d; for (const t of U.uPas.value) t.w = 0; Coureur.va('sprint', .3); debut = performance.now(); $('fserveur').hidden = true; depuis = 0; ralenti = 1; choc = 0; acc = 0; avant = 0; ambVue = -1; murA = 0; verM = null; verT = 0; montreVer(false); U.uVer.value.w = U.uRim.value = 0; vusI = {}; $('indice').classList.remove('vu'); ecran('jeu'); }
function viderObjets() { for (const [, o] of objets) { scene.remove(o); if (sur.has(o.userData.type)) { jette(o); continue; } (libresO[o.userData.type] = libresO[o.userData.type] || []).push(o); } objets.clear(); }
function pause() { tPause = performance.now(); ecran('pause'); Son.pause(true); } function reprend() { debut += performance.now() - tPause; Son.pause(false); avant = 0; ecran('jeu'); }
function termine() {
    ecran('fin'); depuis = 0; const nv = e.score > record, n = e.nCh - 1; if (nv) { record = e.score; ecrire('spice_runner_3d_record', record); }
    $('fscore').textContent = nf(e.score); $('frecord').textContent = nv ? 'Nouveau record personnel' : 'Ton record : ' + nf(record);
    $('fdet').textContent = nf(Math.floor(e.d)) + ' m · ' + nf(e.epice) + ' épices · ' + e.abattus + ' Harkonnens · combo x' + e.multMax + (n > 0 ? ' · ' + n + (n > 1 ? ' vers semés' : ' ver semé') : '');
    $('fcause').textContent = e.mort === 'gueule' ? 'Avalé par Shai-Hulud' : e.mort === 'crevasse' ? 'Tombé dans la crevasse' : 'Shai-Hulud t’a rattrapé';
    if (!window.__BANC) envoieScore(e.score, Math.round((performance.now() - debut) / 1000));
}

// ---- Scores : même API et même signature que les autres jeux du hub ----
const ID_JEU = 'spice_runner_3d', nf = n => Number(n).toLocaleString('fr-FR'); let secret = null, envoi = 0;
const api = c => fetch('scores_api.php', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) }).then(r => r.json());
async function chercheSecret() { try { const j = await api({ action: 'token', game: ID_JEU }); if (j.ok) secret = j.secret; } catch (_) { } }
// Un score perdu doit se VOIR (deux vrais records ont disparu en silence en septembre 2026).
const REFUS = { no_session: 'ta session a expiré, reconnecte-toi au portail', invalid_score: 'il dépasse le plafond autorisé, préviens un admin', cooldown: 'deux courses trop rapprochées', storage_error: 'le serveur ne peut pas écrire, préviens un admin' };
async function envoieScore(s, dur) {
    if (s <= 0) return;
    const n = ++envoi, refuse = m => { if (n === envoi && etat === 'fin') { $('fserveur').textContent = 'Score non enregistré au classement : ' + m + '.'; $('fserveur').hidden = false; } };
    try {
        if (!secret) await chercheSecret(); if (!secret) return refuse('le serveur ne répond pas');
        const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ID_JEU + s + dur + secret)), hash = Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
        const j = await api({ action: 'submit', game: ID_JEU, score: s, duration: dur, hash }); if (!j.ok) { console.warn('Score refusé :', j.error); refuse(REFUS[j.error] || 'refus du serveur (' + j.error + ')'); } classement();
    } catch (_) { refuse('le serveur ne répond pas'); }
}
async function classement() {
    try {
        const j = await fetch('scores_api.php?action=leaderboard&game=' + ID_JEU + '&limit=5&scope=weekly', { credentials: 'same-origin' }).then(r => r.json()); if (!j.ok || !j.leaderboard.length) return;
        document.querySelectorAll('.lb').forEach(o => { o.hidden = false; const l = o.querySelector('ol'); l.textContent = ''; for (const x of j.leaderboard) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = x.player; b.textContent = nf(x.score); li.append(a, b); l.append(li); } });
    } catch (_) { }
}
$('go').onclick = $('encore').onclick = commence; $('reprendre').onclick = reprend; $('bpause').onclick = pause; document.querySelectorAll('.bson').forEach(b => { b.onclick = () => { const m = Son.bascule(); document.querySelectorAll('.bson').forEach(x => { x.textContent = m ? 'Son coupé' : 'Son'; }); }; }); document.addEventListener('visibilitychange', () => { if (document.hidden && etat === 'jeu') pause(); });

const posH = new T.Vector3(); let sens = 0;
function sable1(x, y, z, n, f, ar) { for (let i = 0; i < n; i++) poussiere(x + R(.12), y + .04, z + R(.12), R(1.1) * f, (.5 + Math.random() * 1.5) * f, ar + R(.8), .22 + Math.random() * .42 * f, .45 + Math.random() * .5, .42, null, 0, 2.2); }
const C_BLEU = [.35, 1.2, 2.4];
function evenement(v) {
    const p = posH;
    if (v.n === 'saut') { Coureur.va('saut_a', .08); Son.joue('frole', 0, 0, .5); sable1(p.x, p.y, p.z, 12, 1, 1.5); }
    else if (v.n === 'glisse') { Coureur.va('gliss_a', .07); Son.joue('plonge', .5, 0, .5); }
    else if (v.n === 'sol') { if (e.glisse <= 0) Coureur.va('sprint', .14, .1); Son.pas(1.5); secousse = Math.max(secousse, .12 + v.f * .012); sable1(p.x, p.y, p.z, 20, 1.3, 1); }
    else if (v.n === 'epice') { const q = pt(v.u, v.d, v.h); Son.joue('epice', v.k); eclats(q.x, q.y, q.z, tactile ? 5 : 9, C_EPICE, 2.6, .14, 4); const m = $('hep'); m.classList.remove('bat'); void m.offsetWidth; m.classList.add('bat'); }
    else if (v.n === 'ruee') { Coureur.va('ruee', .05, .05); Son.joue('plonge', .7, 0, .6); Son.joue('frole', 0, 0, .7); sable1(p.x, p.y, p.z, 26, 1.6, 3); elan = 1; }
    else if (v.n === 'mur') { Coureur.va('sprint', .1, Coureur.t); Son.joue('frole', 0, 0, .6); }
    else if (v.n === 'murfin') Coureur.va('saut_b', .12);
    else if (v.n === 'figure') { const m = $('fig'); m.textContent = v.nom + ' +' + v.pts; m.classList.remove('vu'); void m.offsetWidth; m.classList.add('vu'); if (v.plus) { const c = $('mult'); c.classList.remove('bat'); void c.offsetWidth; c.classList.add('bat'); Son.joue('epice', 6); } }
    else if (v.n === 'brise') { const o = objets.get(v.id), q = pt(v.u, v.d, 1.1); secousse = Math.max(secousse, .7); gel = .045; Son.joue('fracas', 0, 0, v.type === 'soldat' ? .4 : .8);
        if (v.type === 'bouclier') { Coureur.va('ruee', .06, .12); eclats(q.x, q.y, q.z, tactile ? 10 : 24, C_BLEU, 4, .10, 4); Son.joue('epice3', 0, 0, .7); }
        if (HARK.has(v.type)) { if (o) o.userData.h.frappe(R(3) + (v.u - e.u) * 2, 4.2, -e.v * .8 - 2); for (let i = 0; i < 12; i++) poussiere(q.x + R(.3), q.y + R(.5), q.z, R(2.5), R(2), -e.v * .5 + R(2), .15 + Math.random() * .3, .5, .5, null, 0, 3); }
        else { const n = e.ents.find(k => k.id === v.id); if (n) n.casse = true; for (let k = -2; k <= 2; k++) { const z = pt(k * 1.5, v.d, .5 + Math.random() * 1.6); lanceDebris(z.x, z.y, z.z, 9, 6.5, -11, .10); } for (let i = 0; i < 34; i++) { const z = pt(R(5), v.d, Math.random() * 2.4); poussiere(z.x, z.y, z.z, R(3), 1 + Math.random() * 3, -e.v * .55 + R(3), .5 + Math.random() * .8, .6 + Math.random() * .5, .5, C_ROCHE, 0, 5); } eclats(q.x, q.y, q.z, tactile ? 8 : 18, C_EPICE, 5, .12, 5); } }
    else if (v.n === 'chasse') { annonce('Shai-Hulud', v.N === 1 ? 'Un choc te ralentit, le deuxième te tue' : 'Il a faim : chasse n° ' + v.N); verM = 'chasse'; verT = 0; verL = v.l / e.v; Son.joue('jaillit'); Son.joue('cri'); secousse = 1; }
    else if (v.n === 'gronde') { trou.copy(pt(v.u, v.d)); trouV.copy(trou); trouPl = !!v.plein; trouT = 0; trouOn = true; Son.joue('tonnerre'); if (v.plein) { indT = 1.9; $('indice').textContent = tactile ? 'Il prend tout : glisse au bord, encore, et grimpe !' : 'Il prend toute la largeur : cours sur la paroi !'; $('indice').classList.add('vu'); } else if (!v.feinte && (vusI.gueule || 0) < 3) { vusI.gueule = (vusI.gueule || 0) + 1; indT = 1.5; $('indice').textContent = v.c > 0 ? '← Le sable se soulève : à gauche !' : 'Le sable se soulève : à droite ! →'; $('indice').classList.add('vu'); } }
    else if (v.n === 'perce') { verM = 'gueule'; verPl = !!v.plein; verT = 0; verP.copy(pt(v.plein ? -(e.mur || e.voie || 1) * 1.7 : v.u, v.d)); verC = v.plein ? -(e.mur || e.voie || 1) * 2 : v.c; verD = v.d; Son.joue('jaillit'); Son.joue('cri', 0, 0, .6); secousse = Math.max(secousse, .9); for (let i = 0; i < (tactile ? 24 : 46); i++) { const a = Math.random() * 6.28, q = 1 + Math.random() * 1.6; poussiere(verP.x + Math.cos(a) * q, verP.y, verP.z + Math.sin(a) * q, Math.cos(a) * 4, 4 + Math.random() * 11, Math.sin(a) * 4, 1 + Math.random() * 1.6, .8 + Math.random() * .8, .6, null, 0, 11); } lanceDebris(verP.x, verP.y + .5, verP.z, 16, 9, 0, .16); }
    else if (v.n === 'feinte') { trouV.copy(pt(v.u, v.d)); trouT = Math.min(trouT, .7); Son.joue('gronde'); Son.joue('jaillit', 0, 0, .4); secousse = Math.max(secousse, .5); if ((vusI.feinte || 0) < 3) { vusI.feinte = (vusI.feinte || 0) + 1; indT = 1.1; $('indice').textContent = v.c > 0 ? '← Il change de côté !' : 'Il change de côté ! →'; $('indice').classList.add('vu'); } }
    else if (v.n === 'onde' || v.n === 'sillage') { Son.joue('tonnerre'); Son.joue('jaillit', 0, 0, .45); if ((vusI[v.n] || 0) < 2) { vusI[v.n] = (vusI[v.n] || 0) + 1; indT = 1.4; $('indice').textContent = v.n === 'onde' ? 'Vague de sable : saute !' : 'Il fonce sous le sable : quitte ton couloir !'; $('indice').classList.add('vu'); } }
    else if (v.n === 'devie') { Son.joue('jaillit', 0, 0, .5); secousse = Math.max(secousse, .4); }
    else if (v.n === 'impulsion') { Coureur.va('saut_a', .1, .12); eclats(p.x, p.y + .5, p.z, tactile ? 8 : 18, C_BLEU, 2.6, .09, 3.5); for (let i = 0; i < 8; i++) poussiere(p.x + R(.2), p.y, p.z + R(.2), R(1), -3 - Math.random() * 3, 2, .12 + Math.random() * .25, .35, .35, [.35, .6, .9], 0, 0); Son.joue('epice3', 0, 0, .55); Son.joue('plonge', .2, 0, .3); }
    else if (v.n === 'fremit') { Coureur.va('ruee', .12, .10); Son.joue('epice2', 0, 0, .8); Son.joue('gronde', 0, 0, .5); }
    else if (v.n === 'seme') { annonce('Ver semé !'); }
    else if (v.n === 'vise') Son.joue('epice', 0, 0, .5);
    else if (v.n === 'tir') { const q = pt(v.u, v.d, 1.46); Son.joue('fracas', 0, 0, .35); eclats(q.x, q.y, q.z + 1, 8, C_EPICE, 3, .10, 2); }
    else if (v.n === 'repousse') { uBou.value = 1; const q = pt(v.u, v.d, 1.1); eclats(q.x, q.y, q.z + .8, 18, C_BLEU, 5, .10, 4); Son.joue('epice2', 0, 0, .8); }
    else if (v.n === 'ceinture') { const q = pt(v.u, v.d, 1.05); eclats(q.x, q.y, q.z, tactile ? 12 : 28, C_BLEU, 4, .13, 3); Son.joue('epice3'); Son.joue('plonge', .3, 0, .4); vusI.susp = (vusI.susp || 0) + 1; if (vusI.susp < 4) { indT = 2.8; $('indice').textContent = 'Suspenseurs : saute, puis relance en plein vol'; $('indice').classList.add('vu'); } }
    else if (v.n === 'rebond') { Coureur.va('saut_a', .06); eclats(p.x, p.y + .4, p.z, tactile ? 10 : 26, C_BLEU, 4, .11, 5); Son.joue('epice3'); secousse = Math.max(secousse, .5); }
    else if (v.n === 'abri') { annonce('Le sietch', 'Ni ver ni Harkonnens ici'); Son.joue('frole', 0, 0, .6); }
    else if (v.n === 'souffle') { ventS = v.s; ventT = 1.5; Son.joue('jaillit', 0, 0, .45); indT = 1.1; $('indice').textContent = v.s > 0 ? 'Rafale →  glisse !' : '←  Rafale, glisse !'; $('indice').classList.add('vu'); }
    else if (v.n === 'pousse') { secousse = Math.max(secousse, .45); Son.joue('frole', 0, 0, .8); sable1(p.x, p.y, p.z, 18, 1.4, 1); }
    else if (v.n === 'tambour') { secousse = Math.max(secousse, .8); Son.joue('tonnerre'); Son.joue('cri', 0, 0, .35); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; poussiere(p.x + Math.cos(a) * .6, p.y + .05, p.z + Math.sin(a) * .6, Math.cos(a) * 5, 1 + Math.random() * 2, Math.sin(a) * 5 - e.v * .5, .5 + Math.random() * .5, .6, .5, null, 0, 4); } $('alerte').classList.add('vu'); setTimeout(() => $('alerte').classList.remove('vu'), 2200); }
    else if (v.n === 'frole') Son.joue('frole', 0, 0, .45);
    else if (v.n === 'heurt') { const q = pt(v.u, v.d, .6); Coureur.va('trebuche', .06, .05); Son.joue('fracas', 0, 0, .7); Son.joue('cri', 0, 0, .5); secousse = 1; choc = .45; gel = .07; for (let i = 0; i < 26; i++) poussiere(q.x + R(.7), q.y + R(.4), q.z + R(.3), R(4), 1 + Math.random() * 4, -2 + R(3), .3 + Math.random() * .45, .4 + Math.random() * .4, .5, C_ROCHE, 0, 5); lanceDebris(q.x, q.y, q.z, 14, 4.5, -5, .22); if (HARK.has(v.type)) { const o = objets.get(v.id); if (o) o.userData.h.frappe(R(4), 2.5, -3); } else if (v.type !== 'poutre' && v.type !== 'trait') { const n = e.ents.find(k => k.id === v.id); if (n) n.casse = true; } $('alerte').classList.add('vu'); setTimeout(() => $('alerte').classList.remove('vu'), 2200); }
    else if (v.n === 'mort') { secousse = 1.5; choc = .7; if (v.type === 'crevasse') { Coureur.va('saut_b', .2); Son.joue('mort'); } else { Coureur.va('chute', .07); Son.joue('fracas'); Son.joue('jaillit'); verM = 'avale'; verT = 0; verP.copy(posH); } }
}
let serre = 0;
function camera(dt) { serre += ((e.mur && e.ents.some(n => n.plein && n.d > dAff - 6 && n.d < dAff + 26) ? 1 : 0) - serre) * (1 - Math.exp(-dt * 6));
    const port = cam.aspect < 1, k = 1 - Math.exp(-dt * 11); let fov = port ? 76 : 60;
    if (etat === 'menu') { const a = Math.PI + .75 + .5 * Math.sin(temps * .16), r = port ? 4.6 : 3.5; vise.set(posH.x + Math.sin(a) * r, posH.y + 1.15 + .25 * Math.sin(temps * .21), posH.z + Math.cos(a) * r); posV.set(posH.x, posH.y + (port ? .85 : 1.08), posH.z); if (!port) { posV.x -= Math.cos(a) * .95; posV.z += Math.sin(a) * .95; } fov = port ? 56 : 44; camPos.lerp(vise, dt ? 1 - Math.exp(-dt * 2) : 1); regard.lerp(posV, dt ? 1 - Math.exp(-dt * 3) : 1); }
    else {
        const rec = (port ? 4.7 : 3.55) + (etat === 'fin' ? (e.mort === 'crevasse' ? 1.2 : 12) : 0), dc = dAff - rec, uc = uAff * (.72 + .24 * serre), bas = e.glisse > 0 ? -.45 : 0, h = (port ? 2.6 : 2.05) + yAff * .42 + bas; vise.copy(pt(uc, dc)); vise.y = Math.max(vise.y, posH.y - .3) - Math.max(0, yAff - 0) * 0 + h; posV.copy(pt(uAff * .82, dAff + 6.5)); posV.y = mel(posV.y, posH.y - yAff, .5) + 1.12 + yAff * .3;
        if (depuis < 1.1 && etat === 'jeu') { const q = 1 - Math.exp(-dt * (2 + depuis * 9)); camPos.lerp(vise, q); regard.lerp(posV, q); } else { const gob = etat === 'fin' && e.mort !== 'crevasse', l = etat === 'fin' ? 1 - Math.exp(-dt * (gob ? 3.6 : 2)) : 1; if (gob) vise.y += 2.6; camPos.x += (vise.x - camPos.x) * (etat === 'fin' ? l : 1); camPos.z += (vise.z - camPos.z) * (etat === 'fin' ? l : 1); camPos.y += (vise.y - camPos.y) * k; if (etat === 'fin') posV.set(posH.x, posH.y + (gob ? 3.4 : .5), posH.z); regard.x += (posV.x - regard.x) * (etat === 'fin' ? l : 1); regard.z += (posV.z - regard.z) * (etat === 'fin' ? l : 1); regard.y += (posV.y - regard.y) * k; }
        fov += Moteur.borne((e.v - 10) * 1.5, 0, 12); elan *= Math.exp(-dt * 3.5); fov += elan * 9;
        // le ver surgit : la caméra fait le tour du coureur, regarde derrière, puis revient
        const kr = etat === 'jeu' && verM === 'chasse' ? lisse(0, .5, verT) * (1 - lisse(verL - .75, verL - .1, verT)) : 0;
        if (kr > 0) { const f = Math.atan(Moteur.pente(dAff)), a = f + Math.PI * kr, ra = mel(rec, port ? 6.4 : 5.4, kr), sx = Math.sin(a), cz = Math.cos(a); vRet.set(posH.x - sx * ra, posH.y - yAff + mel(h, 1.35, kr), posH.z + cz * ra); regR.set(posH.x + sx * 6.5, posH.y - yAff + mel(1.12, 2.7, kr), posH.z - cz * 6.5); const m = Math.min(1, kr * 6); camR.copy(camPos).lerp(vRet, m); regR2.copy(regard).lerp(regR, m); retourne = true; fov += 6 * kr; } else retourne = false;
    }
    cam.position.copy(retourne && etat === 'jeu' ? camR : camPos); cam.position.y = Math.max(cam.position.y, Moteur.sol(camPos.x, -camPos.z) + .5); if (!calme) { const m = Math.max(e.menace * .035, verM === 'chasse' ? .05 : trouOn ? .03 : 0) * (etat === 'jeu' ? 1 : 0), s = secousse * secousse * .16 + m; cam.position.x += Math.sin(temps * 71) * s; cam.position.y += Math.sin(temps * 83 + 2) * s; } secousse *= Math.exp(-dt * 5);
    cam.lookAt(retourne && etat === 'jeu' ? regR2 : regard); roulis += ((etat === 'jeu' ? (e.mur ? e.mur * .13 : -e.vu * .0045) : 0) - roulis) * k * (e.mur ? .5 : 1); cam.rotateZ(roulis); fovV += (fov - fovV) * (dt ? 1 - Math.exp(-dt * 4) : 1); cam.fov = fovV; cam.updateProjectionMatrix(); uEch.value = hauteurE * .5 / Math.tan(fovV * Math.PI / 360);
}
// ============================================================
//  LE VER — le même que dans Worm Rider 3D, posé sur une courbe écrite à la main
// ============================================================
let verM = null, verT = 0, verL = 3, verC = 1, verD = 0, trouT = 0, trouOn = false, elan = 0, murA = 0, retourne = false, vusI = {}, gueuleV = .2, indT = 0; let verPl = false, trouPl = false; const trouV = new T.Vector3(), verP = new T.Vector3(), trou = new T.Vector3(), vRet = new T.Vector3(), regR = new T.Vector3(), camR = new T.Vector3(), regR2 = new T.Vector3();
const verG = new T.Group(); { const f = new T.Mesh(new T.CircleGeometry(2.6, 24), new T.MeshBasicMaterial({ color: '#050201', side: T.DoubleSide })); f.position.z = 3.6; tete.add(f); } verG.add(corps, tete); scene.add(verG); const montreVer = v => { corps.visible = v; for (const o of tete.children) if (!o.isLight) o.visible = v; if (!v) lueurGorge.intensity = 0; }; montreVer(false);
const axeP = Array.from({ length: ANN }, () => new T.Vector3()), axeR = new Float32Array(ANN), PROFIL = [1.05, 1.075, 1.01, .87], cosR = [], sinR = [], vA = new T.Vector3(), vB = new T.Vector3(), vC = new T.Vector3(), vD = new T.Vector3(), mA = new T.Matrix4(); for (let j = 0; j <= RAD; j++) { cosR.push(Math.cos(j / RAD * Math.PI * 2)); sinR.push(Math.sin(j / RAD * Math.PI * 2)); }
// f(s, out) : point de l'axe à s mètres derrière la tête ; ech : échelle ; ref : direction qui ne croise jamais l'axe
function poseVer(f, ech, ouv, ref, dt) {
    verG.scale.setScalar(ech); for (let k = 0; k < ANN; k++) { f(k * PAS_A * ech, axeP[k]); axeP[k].divideScalar(ech); axeR[k] = 3 * (1 + .035 * Math.sin(k * .32 + temps * 9)) * PROFIL[k & 3]; }
    let n = 0; for (let k = 0; k < ANN; k++) { vA.copy(axeP[Math.max(0, k - 2)]).sub(axeP[Math.min(ANN - 1, k + 2)]).normalize(); vB.crossVectors(vA, ref).normalize(); vC.crossVectors(vB, vA).normalize(); const ra = axeR[k], p = axeP[k], pe = (axeR[Math.min(ANN - 1, k + 1)] - axeR[Math.max(0, k - 1)]) / (2 * PAS_A);
        for (let j = 0; j <= RAD; j++) { const c = cosR[j], q = sinR[j], nx = vC.x * c + vB.x * q, ny = vC.y * c + vB.y * q, nz = vC.z * c + vB.z * q; cPos[n] = p.x + nx * ra; cPos[n + 1] = p.y + ny * ra; cPos[n + 2] = p.z + nz * ra; cNor[n] = nx + vA.x * pe; cNor[n + 1] = ny + vA.y * pe; cNor[n + 2] = nz + vA.z * pe; n += 3; } }
    corpsGeo.attributes.position.needsUpdate = corpsGeo.attributes.normal.needsUpdate = true;
    vA.copy(axeP[0]).sub(axeP[4]).normalize(); tete.position.copy(axeP[0]); vB.crossVectors(vA, ref).normalize(); vC.crossVectors(vB, vA); mA.makeBasis(vB, vC, vD.copy(vA).negate()); tete.quaternion.setFromRotationMatrix(mA);
    gueuleV += (ouv - gueuleV) * (1 - Math.exp(-dt * 9)); animeGueule(gueuleV, temps); lueurGorge.intensity = 40 * gueuleV * ech; montreVer(true);
}
const HAUT = new T.Vector3(0, 1, 0), AVANT = new T.Vector3(1, 0, 0);
// Ce qui court sous le sable : l'onde barre tout le canyon, le sillage vise un couloir
function souterrain(dt) {
    const O = U.uOnde.value, S = U.uSil.value; O.y = 0; S.w = 0; if (etat !== 'jeu') return;
    for (const n of e.ents) { if (!n.part || n.d < e.d - 9) continue; n.tv = (n.tv || 0) + dt; const k = lisse(0, .35, n.tv);
        if (n.type === 'onde') { O.set(n.d, 1.3 * k, 0, 0); if (dt) for (let i = 0; i < (tactile ? 4 : 9); i++) { const q = pt(R(6.5), n.d - .3, .75 * k); poussiere(q.x, q.y, q.z, R(1.2), 1.5 + Math.random() * 3, 5 + Math.random() * 4, .35 + Math.random() * .8, .55, .5, null, 0, 7); if (i < 3) eclats(q.x, q.y + .3, q.z, 1, C_EPICE, 1.6, .09, 2.2); } }
        else if (n.type === 'sillage') { const p = pt(n.u, n.d); S.set(p.x, p.z, 1.45, 1.6 * k); if (dt) { for (let i = 0; i < (tactile ? 4 : 8); i++) { const c = Math.random() < .5 ? -1 : 1, q = pt(n.u + c * Math.random() * 1.1, n.d + Math.random() * 3, .5 * k); poussiere(q.x, q.y, q.z, c * (1 + Math.random() * 3), 2 + Math.random() * 4.5, 2 + R(2), .35 + Math.random() * .8, .6, .55, null, 0, 8); if (i < 3) eclats(q.x, q.y + .5, q.z, 1, C_EPICE, 2, .09, 2.2); } if (Math.random() < dt * 10) { const q = pt(n.u, n.d - .8, .9); lanceDebris(q.x, q.y, q.z, 2, 3, 4, .3); } secousse = Math.max(secousse, .22); } } }
}
function ver(dt) { souterrain(dt); if (trouOn && trouV.lengthSq()) trou.lerp(trouV, 1 - Math.exp(-dt * 13));
    const gl = U.uVer.value; if (trouOn) { trouT += dt; gl.set(trou.x, trou.z, trouPl ? 3.7 : 2.35, (trouPl ? 1.9 : 1.5) * lisse(0, 1.0, trouT) * (verM === 'gueule' ? 1 - lisse(0, .15, verT) : 1)); for (let i = 0; i < (tactile ? 1 : 3); i++) { const a = Math.random() * 6.28, q = Math.random() * 2.4; poussiere(trou.x + Math.cos(a) * q, trou.y + .3, trou.z + Math.sin(a) * q, R(1.5), 2 + Math.random() * 6 * trouT, R(1.5), .4 + Math.random() * .9, .6, .5, null, 0, 6); } }
    if (!verM) { U.uRim.value *= Math.exp(-dt * 2); return; } verT += dt;
    if (verM === 'chasse') {
        const t = verT, ec = 1.5, ecart = mel(34, 14.5, lisse(0, 1.1, t)) + 2.5 * Math.sin(t * 3.2) + 16 * lisse(verL - .7, verL + .2, t), dh = dAff - ecart, haut = mel(-7, 3.6, lisse(.1, .8, t)) - 9 * lisse(verL - .5, verL + .3, t);
        poseVer((z, o) => { const d = dh - z; o.set(Moteur.axe(d) + 1.3 * Math.sin(d * .16 + t), Moteur.cote(d) + haut + 1.5 * Math.sin(d * .20) - z * .035, -d); }, ec, .55 + .45 * Math.sin(t * 5) * Math.sin(t * 2), HAUT, dt);
        for (let i = 0; i < (tactile ? 3 : 7); i++) { const c = Math.random() < .5 ? -1 : 1, q = pt(c * (3 + Math.random() * 3), dh + 2 - Math.random() * 7); poussiere(q.x, q.y + .3, q.z, c * (1 + Math.random() * 4), 3 + Math.random() * 7, -e.v * .7, 1.2 + Math.random() * 2, .9, .5, null, 0, 9); } if (Math.random() < dt * 9) { const q = pt(R(5), dh + 3, .6); lanceDebris(q.x, q.y, q.z, 3, 6, -6, .16); }
        if (t > verL + .3 || etat !== 'jeu') { verM = null; montreVer(false); }
    } else if (verM === 'gueule') {
        const t = verT, H = 11.2 * (1 - Math.pow(1 - Moteur.borne(t / .62, 0, 1), 3)) - 3 - 15 * lisse(1.55, 2.4, t), ec = verPl ? .92 : .74, ax = Math.sin(t * 6) * .25; U.uRim.value = lisse(0, .2, t); gl.set(verP.x, verP.z, verPl ? 2.9 : 2.35, 0); trouOn = false;
        // la gueule monte, se courbe vers le coureur et le regarde passer
        poseVer((z, o) => { const q = H - z, k = Math.max(0, q) / 7.5, b = k * k * k; o.set(verP.x + verC * .3 * k * k + ax * k, verP.y + q - 1.9 * b, verP.z + 4.2 * b); }, ec, 1.0, AVANT, dt);
        if (t < 1.4) for (let i = 0; i < (tactile ? 1 : 3); i++) { const a = Math.random() * 6.28; poussiere(verP.x + Math.cos(a) * 2.2, verP.y + Math.random() * 5, verP.z + Math.sin(a) * 2.2, R(1.5), -1 - Math.random() * 3, R(1.5), .4 + Math.random() * .8, .7, .45, null, 0, 6); }
        if (t > 2.45 || dAff > verD + 16) { verM = null; montreVer(false); U.uRim.value = 0; }
    } else { // avalé : la gueule s'ouvre sous le coureur et se referme
        const t = verT, H = mel(-3, 10, lisse(.25, 1.25, t)) - 26 * lisse(1.7, 3.2, t), ec = 1.02; U.uRim.value = lisse(.2, .6, t); gl.set(verP.x, verP.z, 3.3, 0); trouOn = false; Coureur.groupe.visible = t < .95;
        poseVer((z, o) => { const q = H - z, k = Math.max(0, q) / 10; o.set(verP.x + .8 * k * k, verP.y + q, verP.z + 1.2 * k * k); }, ec, t < 1.05 ? 1 : .15, AVANT, dt);
        if (t < 1.6) for (let i = 0; i < (tactile ? 4 : 9); i++) { const a = Math.random() * 6.28, q = 2.6 + Math.random() * 1.6; poussiere(verP.x + Math.cos(a) * q, verP.y, verP.z + Math.sin(a) * q, Math.cos(a) * 4, 5 + Math.random() * 10, Math.sin(a) * 4, 1.2 + Math.random() * 1.8, 1, .6, null, 0, 11); } if (t > 3.3) { verM = null; montreVer(false); }
    }
}
// Un conseil la première fois qu'un geste nouveau se présente
const CONSIGNE = ['', 'L’épice compte double', 'Patrouilles à la lampe, ruée plus rapide', 'Rafales : glisse pour tenir bon', 'Évite le sable-tambour, il appelle le ver'];
function annonce(nom, regle) { const z = $('zone'); z.textContent = nom; if (regle) { const s = document.createElement('small'); s.textContent = regle; z.append(s); } z.classList.remove('vu'); void z.offsetWidth; z.classList.add('vu'); }
// Ce que l'air transporte selon l'ambiance : braises au couchant, sable couché par le vent dans la tempête
let ventT = 0, ventS = 1;
function air(dt) {
    if (etat !== 'jeu' || !dt) return; if (e.susp > 0) for (let i = 0; i < 2; i++) eclats(posH.x + R(.2), posH.y + .95, posH.z + R(.2), 1, C_BLEU, .5, .055, 1.2);
    if (e.abri) return; const z = e.zone, m = tactile ? .5 : 1;
    if (z === 1 && Math.random() < .55 * m) { const q = pt(R(7), dAff + 4 + Math.random() * 16, .3 + Math.random() * 4); eclats(q.x, q.y, q.z, 1, C_EPICE, .9, .05, 1.6); }
    if (z === 3 || ventT > 0) { ventT -= dt; const n = ventT > 0 ? 7 * m : .5 * m; for (let i = 0; i < n; i++) { if (n < 1 && Math.random() > n) break; const q = pt(-ventS * (2 + Math.random() * 5), dAff + Math.random() * 13, .2 + Math.random() * 2.6); poussiere(q.x, q.y, q.z, ventS * (11 + Math.random() * 8), R(1), R(2), .5 + Math.random() * .9, .5 + Math.random() * .3, .4, null, 0, 1); } }
}
function indices(dt) {
    indT -= dt; if (indT < 0) $('indice').classList.remove('vu'); for (const n of e.ents) { const t = (n.d - (n.l || 0) / 2 * (n.type === 'dalle' ? 1 : 0) - e.d) / e.v, c = n.type === 'gouffre' || n.type === 'dalle' ? 'dalle' : n.type === 'fissure' || HARK.has(n.type) || n.type === 'passerelle' ? n.type : null; if (!c || t > 2 || t < .3 || (vusI[c] || 0) >= 2 || vusI['n' + n.id]) continue; vusI['n' + n.id] = 1; vusI[c] = (vusI[c] || 0) + 1; indT = 2.3;
        const cotN = n.s > 0 ? 'droite' : 'gauche'; $('indice').textContent = c === 'dalle' ? (tactile ? 'Colle-toi à ' + cotN + ' puis glisse encore : cours sur la paroi' : 'À ' + cotN + ', puis encore ' + (n.s > 0 ? '→' : '←') + ' : cours sur la paroi') : (tactile ? 'Tape l’écran : ' : 'X : ') + (c === 'soldat' ? 'fonce, krys en avant' : 'brise le barrage'); if (c === 'tireur') $('indice').textContent = 'Tireur : change de couloir ou glisse sous la balle'; if (c === 'bouclier') $('indice').textContent = (tactile ? 'Bouclier : garde le doigt posé' : 'Bouclier : maintiens X') + ', seule la lame lente passe'; if (c === 'passerelle') $('indice').textContent = n.voie ? 'Passerelle à ' + (n.voie > 0 ? 'droite' : 'gauche') : 'Passerelle au milieu'; $('indice').classList.add('vu'); }
}
function meteo(dt) { U.uEclair.value *= Math.exp(-dt * 7); if (etatAmb.orage < .4) return; eclairT -= dt; if (eclairT > 0) return; eclairT = 1.5 + Math.random() * 3.5; if (!calme) U.uEclair.value = .8; if (etat === 'jeu') Son.joue('tonnerre'); }
function heros(dt, al) {
    dAff = e.d + (etat === 'jeu' ? al * e.v * Moteur.DT : 0); uAff = e.u + (etat === 'jeu' ? al * e.vu * Moteur.DT : 0); yAff = Math.max(0, e.y + (e.air && etat === 'jeu' ? al * e.vy * Moteur.DT : 0));
    if (etat === 'fin' && e.mort === 'crevasse') { mortT += dt; e.y -= 9 * mortT * dt * 2; yAff = e.y; if (depuis < .25) dAff = e.d += e.v * dt; } else if (etat === 'fin') { mortT += dt; e.d += 3.5 * Math.exp(-depuis * 3) * dt; dAff = e.d; }
    else mortT = 0;
    posH.copy(pt(uAff, dAff)); if (!e.mur && e.ents.some(n => (n.type === 'crevasse' || n.type === 'gouffre' || n.type === 'passerelle') && Math.abs(n.d - dAff) < n.l)) posH.y = Moteur.sol(posH.x, dAff); posH.y += yAff; const p = Moteur.pente(dAff), lat = etat === 'jeu' ? e.vu : 0;
    Coureur.groupe.position.copy(posH); Coureur.groupe.visible = true; murA += ((etat === 'jeu' ? e.mur * 1.06 : 0) - murA) * (1 - Math.exp(-dt * 13)); sens += (-(Math.atan(p) + Math.atan2(lat, e.v) * .75) - sens) * (1 - Math.exp(-dt * 16) || 1); Coureur.groupe.rotation.set(0, etat === 'menu' ? 0 : sens, murA, 'YXZ'); for (const [, o] of objets) if (o.userData.h && -o.position.z < dAff + 55 && dt) o.userData.h.anime(dt);
    let vit = 1; if (etat === 'jeu') { const a = Coureur.act; if (a === 'sprint') vit = Math.pow(e.v / 7.9, .72); if (a === 'ruee') { vit = e.perce > 0 ? .3 : 1.15; if (e.ruee <= 0 && !(e.perce > 0)) Coureur.va(e.air ? 'saut_b' : 'sprint', .16); } else if (e.glisse <= 0 && !e.air) { if (a === 'gliss_a' || a === 'gliss_b') Coureur.va('gliss_c', .1, .12); else if (a === 'gliss_c' && Coureur.t > .34) Coureur.va('sprint', .16); else if (a === 'trebuche' && Coureur.t > .62) Coureur.va('sprint', .22); else if (a === 'saut_a' || a === 'saut_b') Coureur.va('sprint', .14); } }
    // au soleil ou à l'ombre des parois ? on remonte le rayon vers le soleil
    { const s = U.uDirSol.value; let o = 1; for (let k = 1; k < 9; k++) { const t = k * k * .8, x = posH.x + s.x * t, y = posH.y + 1 + s.y * t, z = posH.z + s.z * t, d = -z, u = x - Moteur.axe(d), c = u > 0 ? 1 : -1, h = y - Moteur.cote(d); if (h < hautPar(c, d) && Math.abs(u) > paroi(c, d, h)) { o = .12; break; } } ombV += (o - ombV) * (1 - Math.exp(-dt * 9)); Coureur.uOmb.value = ombV; }
    const vr = etat === 'jeu' ? e.v : 0; vent0.set(etat === 'menu' ? 1.6 + Math.sin(temps * .7) : -lat * .9, -e.vy * .55 * (e.air ? 1 : 0), etat === 'menu' ? 1.8 + .8 * Math.sin(temps * .43) : vr * .27 + .7); if (Math.abs(murA) > .02) { vent0.x -= 9.8 * Math.sin(murA) / 2.5; vent0.y += 9.8 * (1 - Math.cos(murA)) / 2.5; }
    if (etat !== 'pause') Coureur.anime(dt, vit, { penche: -lat * .045, tourne: -lat * .05, vent: vent0, solY: e.mur ? 0 : -yAff, lame: etat === 'jeu' && (e.lame || e.perce > 0) });
    if (etat !== 'jeu') return; Coureur.groupe.updateMatrixWorld();
    if (e.mur) { if (Math.random() < .7) { const f = Coureur.os(Coureur.pieds[Math.random() < .5 ? 0 : 1]).applyMatrix4(Coureur.groupe.matrixWorld); poussiere(f.x, f.y, f.z, -e.mur * (.5 + Math.random()), -Math.random() * 1.5, 1 + R(1), .12 + Math.random() * .25, .5, .5, C_ROCHE, 0, 5); } Coureur.pieds.forEach((k, i) => { const b = Coureur.os(k).y < .07; if (b && !piedBas[i]) Son.pas(1.2); piedBas[i] = b; }); }
    else if (e.glisse > 0) { for (let i = 0; i < (tactile ? 2 : 4); i++) { const s = Math.random() < .5 ? -1 : 1; poussiere(posH.x + s * .25 + R(.15), posH.y + .1, posH.z + .2 + R(.4), s * (1 + Math.random() * 2.4), .8 + Math.random() * 1.8, -e.v * .35 + R(1), .22 + Math.random() * .4, .45 + Math.random() * .5, .5, null, 0, 3); } }
    else if (!e.air && Coureur.act !== 'trebuche') Coureur.pieds.forEach((k, i) => { const f = Coureur.os(k), b = f.y < .055; if (b && !piedBas[i]) { f.applyMatrix4(Coureur.groupe.matrixWorld); U.uPas.value[iTrace = (iTrace + 1) % 10].set(f.x, f.z, sens, 1); Son.pas(1); sable1(f.x, posH.y, f.z, tactile ? 3 : 6, .8, 1.2); } piedBas[i] = b; });
}
function image(dt) {
    temps += dt; depuis += dt; U.uTemps.value = temps; ambiance(e.d); if (e.abri) { const k = lisse(e.abri.a - 2, e.abri.a + 10, e.d) * (1 - lisse(e.abri.b - 12, e.abri.b, e.d)); U.uTempete.value *= 1 - k; U.uDens.value = mel(U.uDens.value, .0025, k); etatAmb.orage *= 1 - k; } uBou.value *= Math.exp(-dt * 5); uFre.value *= Math.exp(-dt * 12); const actif = etat !== 'pause';
    if (etat === 'jeu' && etatAmb.i !== ambVue && !e.chasse && !e.abri) { ambVue = etatAmb.i; annonce(AMB[ambVue].nom, CONSIGNE[ambVue]); }
    heros(actif ? dt : 0, acc / Moteur.DT); if (actif) { animeParticules(dt); animeDebris(dt); }
    sync(e, temps); placeParois(dAff); placeEboulis(dAff); placeArches(dAff); placeLoin(dAff); ver(actif ? dt : 0); camera(dt); if (etat === 'jeu') indices(dt); meteo(dt); air(actif ? dt : 0);
    if (e.menace > 0 && etat === 'jeu' && Math.random() < .5) { const q = pt(R(4), dAff - 3 - Math.random() * 3); poussiere(q.x, q.y + .2, q.z, R(3), 2 + Math.random() * 5 * e.menace, -e.v * .7, 1 + Math.random() * 2, 1, .35 * e.menace, null, 0, 5); }
    if (false && depuis < 1.5) for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 2.4; poussiere(posH.x + Math.cos(a) * r, posH.y, posH.z + Math.sin(a) * r, Math.cos(a) * 3, 7 + Math.random() * 13, Math.sin(a) * 3, 1.4 + Math.random() * 2.4, 1.4 + Math.random(), .8, null, 0, 12); if (i === 0 && depuis > .8) e.y -= .05; }
    sable.position.set(Math.round(posH.x / PG) * PG, 0, Math.round(posH.z / PG) * PG); choc *= Math.exp(-dt * 3.2); pFin.uniforms.choc.value = choc; pFin.uniforms.noir.value = etat === 'fin' && e.mort === 'crevasse' ? lisse(.35, 1.1, depuis) * .8 : 0; ondeT += dt; for (const t of U.uPas.value) t.w = Math.max(0, t.w - dt * .25);
    const pas = OMB * 2 / soleil.shadow.mapSize.x * 4, cx = Math.round(posH.x / pas) * pas, cz = Math.round((posH.z - OMB * .72) / pas) * pas; soleil.target.position.set(cx, 0, cz); soleil.position.copy(U.uDirSol.value).multiplyScalar(150).add(soleil.target.position);
    Son.regle(etat === 'jeu' ? e.v * 2 : 12, 0, false, etat === 'jeu' ? Moteur.borne(.35 + (e.v - 10) / 9, 0, 1) : 0, false, etatAmb.orage, e.menace);
    if (etat === 'jeu') { $('score').textContent = e.score; $('hep').textContent = e.epice; $('mult').textContent = 'x' + e.mult; $('mult').dataset.n = e.mult; $('mj').style.transform = 'scaleX(' + (e.mult > 1 ? Math.max(0, 1 - (e.t - e.tC) / Moteur.T_COMBO) : (e.combo % 4) / 4).toFixed(3) + ')'; $('bruee').style.opacity = e.rc > 0 && !e.lame ? .35 : 1; $('bruee').textContent = e.lame ? 'Lame lente' : 'Ruée prête'; $('susp').style.opacity = e.susp > 0 ? 1 : 0; $('js').style.transform = 'scaleX(' + (e.susp / 9).toFixed(3) + ')'; $('jm').style.transform = 'scaleX(' + e.menace.toFixed(3) + ')'; $('menace').style.opacity = e.menace > .02 ? 1 : 0; }
}
let nOmb = 0; function ombre() { const b = qualite === 0; soleil.shadow.autoUpdate = !b; if (b) soleil.shadow.needsUpdate = ++nOmb % 2 === 0; }
function pasJeu() { Moteur.tick(e); for (const v of e.ev) evenement(v); e.ev.length = 0; }
let mesT = 0, mesN = 0, lent = 0;
function boucle(t) {
    requestAnimationFrame(boucle); const brut = avant ? (t - avant) / 1000 : 0; avant = t; const dt = Math.min(.05, brut);
    if (etat === 'jeu') { if (gel > 0) gel -= dt; else { acc += dt; let n = 0; while (acc >= Moteur.DT && n++ < 5) { acc -= Moteur.DT; pasJeu(); if (e.mort) { acc = 0; termine(); break; } } if (acc > Moteur.DT) acc = 0; } }
    image(gel > 0 ? 0.001 : dt); ombre(); dessine();
    if (brut > 0 && brut < .3 && etat !== 'pause') { mesT += brut; if (++mesN === 80) { const m = mesT / mesN; mesT = mesN = 0; if (m > .0235) { if (++lent >= 2) { lent = 0; if (qualite > 0) { qualite--; taille(); } else if (!dprF && (devicePixelRatio || 1) >= .75) { dprF = .7; taille(); } } } else lent = 0; } }
}
const OMBRES = [0, 1, 2].map(() => new T.MeshDepthMaterial({ depthPacking: 3201 })), ombreDe = q => { if (q.isMesh) q.customDepthMaterial = OMBRES[q.isSkinnedMesh ? 2 : q.isInstancedMesh ? 1 : 0]; };
const dodo = ms => new Promise(f => setTimeout(f, ms));
// rend la main au navigateur, le temps qu'il redessine l'écran d'attente (rAF dort dans un onglet caché)
const souffle = () => new Promise(f => { requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 90); });
const gl = rendu.getContext(), PIX = new Uint8Array(4), attendGPU = () => { rendu.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PIX); };
async function prechauffe() {
    const CH = window.SR3D_CH || (() => { }), PHASE = { pilier: 'canyon', soldat: 'hark', trait: 'susp', sietch: 'sietch' }, l = [];
    if (!fremens) fremens = Coureur.fige();
    const TYPES = ['pilier', 'bloc', 'poutre', 'fissure', 'dalle', 'soldat', 'tambour', 'tireur', 'bouclier', 'trait', 'ceinture', 'sietch', 'passerelle'];
    for (const [i, t] of TYPES.entries()) {
        CH(.3 + .2 * i / TYPES.length, PHASE[t]); await souffle();
        const o = FAB[t]({ g: 1, d: 14, l: t === 'sietch' ? 30 : 12, s: 1, u: 0, a: 8, b: 38, voie: 0 }); if (o.userData.h) o.userData.h.garde(1); if (o.userData.suite) while (o.userData.suite.length) o.userData.suite.shift()();
        o.traverse(q => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); if (sur.has(t)) o.position.set(0, 0, 0); else o.position.copy(pt(0, 12)); o.userData.type = t; scene.add(o); l.push(o);
    }
    // tout visible, rien d'écarté par le cadrage : la carte graphique doit avoir tout vu une fois
    const avant = []; poseVer((z, o) => o.set(0, 2, -26 - z), 1, .5, HAUT, 1);
    scene.traverse(q => { ombreDe(q); avant.push([q, q.visible, q.frustumCulled, q.count]); q.visible = true; q.frustumCulled = false; if (q.isInstancedMesh && !q.count) q.count = 1; });
    CH(.52, 'ver'); await souffle(); rendu.setRenderTarget(rtS); rendu.compile(scene, cam); rendu.setRenderTarget(null);
    const P = rendu.info.programs, t0 = performance.now(); for (let n; (n = P.filter(p => !p.isReady()).length) && performance.now() - t0 < 25000;) { CH(.52 + .2 * (1 - n / P.length)); await dodo(40); }
    // une image par famille d'objets : l'envoi des textures et des formes est réparti
    for (const o of l) o.visible = false;
    for (const [i, o] of [null, ...l].entries()) { CH(.72 + .16 * i / l.length, i === 1 ? 'epice' : i === 12 ? 'krys' : ''); await souffle(); if (o) o.visible = true; dessine(); attendGPU(); if (o) o.visible = false; }
    for (const [q, v, f, n] of avant) { q.visible = v; q.frustumCulled = f; if (q.isInstancedMesh) q.count = n; }
    montreVer(false); Coureur.krys.visible = false;
    for (const o of l) { scene.remove(o); if (sur.has(o.userData.type)) { jette(o); continue; } (libresO[o.userData.type] = libresO[o.userData.type] || []).push(o); }
    // l'appareil suit-il ? on règle la finesse maintenant, pas en pleine course
    CH(.9, 'rythme'); for (let k = 0; k < 3 && !window.__BANC; k++) {
        await souffle(); image(.016); dessine(); attendGPU(); let m = 1e9; for (let i = 0; i < 6; i++) { const t = performance.now(); image(.016); dessine(); attendGPU(); m = Math.min(m, performance.now() - t); }
        if (m < 26) break; if (qualite > 0) qualite--; else if (!dprF && (devicePixelRatio || 1) >= .75) dprF = .7; else break; taille();
    }
    image(.016); dessine(); attendGPU();
}
addEventListener('resize', taille); taille(); for (let i = 0; i < 18; i++) placeParois(0); image(0); image(.016); { const sons = Son.prepare(true); await prechauffe(); if (window.SR3D_CH) SR3D_CH(.95, 'son'); await Promise.race([sons, dodo(8000)]); } avant = 0; if (record) $('mrecord').textContent = 'Ton record : ' + nf(record); ecran('menu'); if (!window.__BANC) { chercheSecret(); classement(); }
if (window.__BANC) window.__SR = { T, scene, cam, rendu, Moteur, Coureur, U, image, dessine, pasJeu, commence, termine, taille, agis, camera, get e() { return e; }, get etat() { return etat; }, set acc(v) { acc = v; }, camPos, regard, posH, qual(q) { qualite = q; taille(); } }; else requestAnimationFrame(boucle);
}
(async function () {
    const a = document.getElementById('attente'), CH = window.SR3D_CH || (() => { });
    try {
        const I = {}, L = Object.entries(window.SR3D_IMG); let k = 0;
        await Promise.all(L.map(async v => { const im = new Image(); im.src = v[1]; await im.decode(); I[v[0]] = im; CH(.1 + .12 * ++k / L.length); }));
        CH(.24, 'sable'); await new Promise(f => setTimeout(f, 60)); await demarre(I); CH(1); a.style.opacity = 0; a.style.pointerEvents = 'none'; setTimeout(() => { clearInterval(window.SR3D_CHT); a.remove(); }, 900);
    } catch (err) { console.error(err); clearInterval(window.SR3D_CHT); a.textContent = 'Impossible de lancer la 3D sur cet appareil (WebGL 2 requis).'; }
})();
})();

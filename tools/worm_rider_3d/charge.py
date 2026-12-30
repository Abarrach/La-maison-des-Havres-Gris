# Écran de chargement de Worm Rider 3D : à appliquer UNE fois à une page qui ne l'a pas encore.
#   python tools/worm_rider_3d/charge.py jeux/worm_rider_3d.html jeux/worm_rider_3d_essai.html
import io, sys

def applique(f):
    s = io.open(f, encoding='utf-8', newline='').read()
    crlf = '\r\n' in s; s = s.replace('\r\n', '\n')
    assert 'WR3D_CH' not in s, f + ' : déjà fait'
    def r(a, b):
        nonlocal s
        assert s.count(a) == 1, (f, s.count(a), a[:90]); s = s.replace(a, b)
    # --- page
    i = s.index('#attente{'); j = s.index('}', i) + 1
    s = s[:i] + "#attente{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px;text-align:center;background:radial-gradient(ellipse at 50% 118%,#7a3a12 0%,#2c1206 42%,#0a0402 78%);transition:opacity .8s;z-index:9}#attente b{font:700 clamp(30px,6vw,54px)/1.05 'Cinzel',Georgia,serif;color:#f5deb3}#attente p{margin:0;min-height:3em;max-width:34ch;font-size:clamp(17px,2.2vw,22px);line-height:1.4;color:#e8c890}#attente i{display:block;width:min(320px,70vw);height:4px;border-radius:3px;background:#0009;overflow:hidden}#attente i span{display:block;height:100%;background:#ff9a3c;transform:scaleX(.03);transform-origin:left;transition:transform .5s}" + s[j:]
    r('<div id="attente">Le sable frémit…</div>', """<div id="attente"><b>Worm Rider</b><p id="amsg">Le sable frémit…</p><i><span id="abar"></span></i></div>
<script>
// Écran d'attente : le message suit ce qui se charge vraiment, et reste assez longtemps pour être lu
(function () {
    var M = {
        '': ['On vérifie les joints du distille…', 'On compte l\\'eau de la tribu…', 'Le marteleur bat, bat, bat encore…', 'Ça sent la cannelle : l\\'épice n\\'est pas loin…'],
        sable: ['Le vent sculpte les dunes…', 'Le sable recouvre les traces de la veille…'],
        roche: ['Les rochers percent le sable. Vise entre eux…', 'On repère les arches du désert…'],
        machine: ['Une moissonneuse se pose sur l\\'épice…', 'Les moissonneurs n\\'ont encore rien entendu…'],
        orni: ['Des ornithoptères patrouillent dans le ciel…'],
        tempete: ['Tempête de Coriolis annoncée, accroche-toi…'],
        ver: ['Signe de ver à l\\'horizon…', 'Shai-Hulud répond à l\\'appel…'],
        crochet: ['On affûte les crochets à faiseur…', 'Plante tes crochets et tiens bon…'],
        epice: ['L\\'épice affleure dans le sable…'],
        saut: ['Plus tu plonges, plus tu bondis haut…'],
        son: ['Tends l\\'oreille : le sable gronde…']
    }, f = [], t0 = 0, p = .03, m = document.getElementById('amsg'), b = document.getElementById('abar'), au = function (l) { return l[Math.floor(Math.random() * l.length)]; };
    function montre(x) { t0 = Date.now(); m.textContent = x; }
    window.WR3D_CH = function (v, c) { p = Math.max(p, v); b.style.transform = 'scaleX(' + p.toFixed(3) + ')'; if (c && M[c]) { f = [au(M[c])]; suite(); } };
    function suite() { var d = Date.now() - t0; if (f.length && d > 1100) montre(f.shift()); else if (d > 3200) { var x = au(M['']); if (x !== m.textContent) montre(x); } }
    t0 = Date.now(); window.WR3D_CHT = setInterval(suite, 200);
})();
</script>""")
    # --- moteur d'affichage
    r('function demarre(IMG) {', 'async function demarre(IMG) {')
    r(' soleil.castShadow = q.omb;', '')  # couper l'ombre recompilerait toutes les matières en pleine course
    r('const ombre = m => {', """// un matériau d'ombre par sorte de forme : partagé, three.js le recompilait au gré de l'ordre d'affichage
const OMBRES = [0, 1].map(() => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })), ombreDe = q => { if (q.isMesh && !q.customDepthMaterial) q.customDepthMaterial = OMBRES[q.isInstancedMesh ? 1 : 0]; };
const ombre = m => { m.traverse(ombreDe);""")
    r('if (a) return;\n', 'if (a) return promis;\n'); r('bus.fx.connect(sortie); charge();', 'bus.fx.connect(sortie); return promis = charge();'); r('attente = [], der = {}', 'attente = [], promis = null, der = {}')
    i = s.index('// Préchauffage : la carte graphique'); j = s.index("addEventListener('resize', taille); taille(); accueil();", i)
    s = s[:i] + """// Préchauffage : la carte graphique prépare chaque matière la première fois qu'elle la dessine. On montre donc
// tout une fois derrière l'écran d'attente, par étapes, pour que la page ne se fige pas et que le message avance.
const dodo = ms => new Promise(f => setTimeout(f, ms));
const souffle = () => new Promise(f => { requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 90); }); // rAF dort dans un onglet caché
const gl = rendu.getContext(), PIX = new Uint8Array(4), attendGPU = () => { rendu.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PIX); };
async function prechauffe() {
    const CH = window.WR3D_CH || (() => { }), PHASE = { 0: 'roche', 8: 'machine', 9: 'orni', 12: 'tempete' };
    const h = axeP[0].clone(), faits = [], n0 = { id: 0, d: -h.z + 30, x: h.x, g: 0, r: 5, h: 18, w: 104, alt: 8, t: 1, vx: 0, v: 0, phase: 0 };
    const types = ['roche', 'roche', 'roche', 'roche', 'echine', 'echine', 'arche', 'faisceau', 'moissonneuse', 'orni', 'orni', 'orni', 'tornade', 'tornade', 'bombe', 'eau'];
    for (const [i, type] of types.entries()) {
        CH(.3 + .2 * i / types.length, PHASE[i]); await souffle();
        const o = ombre(FAB[type](Object.assign({}, n0, { g: i % 4 }))); o.userData.type = type; o.position.set(h.x, Moteur.sol(h.x, n0.d) + 3, h.z - 30); scene.add(o); faits.push(o);
    }
    const libres = []; scene.traverse(o => { ombreDe(o); libres.push([o, o.frustumCulled, o.visible]); o.frustumCulled = false; o.visible = true; });
    rendu.initTexture(texCorps); rendu.initTexture(texFace);
    CH(.52, 'ver'); await souffle(); rendu.setRenderTarget(rtS); rendu.compile(scene, cam); rendu.setRenderTarget(null);
    const P = rendu.info.programs, t0 = performance.now(); for (let n; (n = P.filter(p => !p.isReady()).length) && performance.now() - t0 < 25000;) { CH(.52 + .2 * (1 - n / P.length)); await dodo(40); }
    for (const o of faits) o.visible = false;
    for (const [i, o] of [null, ...faits].entries()) { CH(.72 + .16 * i / faits.length, i === 1 ? 'crochet' : i === 9 ? 'epice' : ''); await souffle(); if (o) o.visible = true; dessine(); attendGPU(); if (o) o.visible = false; }
    for (const [o, f, v] of libres) { o.frustumCulled = f; o.visible = v; }
    for (const o of faits) { scene.remove(o); const t = o.userData.type; if (t === 'orni' || t === 'moissonneuse' || t === 'tornade') (stock[t] = stock[t] || []).push(o); }
    // l'appareil suit-il ? on règle la finesse maintenant, pas en pleine course
    CH(.9, 'saut'); for (let k = 0; k < 3 && !window.__BANC; k++) {
        await souffle(); image(.016); dessine(); attendGPU(); let m = 1e9; for (let i = 0; i < 6; i++) { const t = performance.now(); image(.016); dessine(); attendGPU(); m = Math.min(m, performance.now() - t); }
        if (m < 26) break; if (qualite > 0) qualite--; else if (!dprF && (devicePixelRatio || 1) >= .75) dprF = .7; else break; taille();
    }
    image(.016); dessine(); attendGPU();
}
""" + s[j:]
    r("image(0); prechauffe(); setTimeout(() => Son.prepare(true), 300);", "image(0); ecran('attente'); { const sons = Son.prepare(true); await prechauffe(); if (window.WR3D_CH) WR3D_CH(.95, 'son'); await Promise.race([sons, dodo(8000)]); } avant = 0; ecran('menu');")
    # finesse basse : l'ombre reste, refaite une image sur deux
    r('let mesT = 0, mesN = 0, lent = 0;', "let nOmb = 0; function majOmbre() { const b = qualite === 0; soleil.shadow.autoUpdate = !b; if (b) soleil.shadow.needsUpdate = ++nOmb % 2 === 0; }\nlet mesT = 0, mesN = 0, lent = 0;")
    r('image(dt); dessine();\n', 'image(dt); majOmbre(); dessine();\n')
    i = s.index("(async function () {\n    const a = document.getElementById('attente');"); j = s.index('</script>', i)
    s = s[:i] + """(async function () {
    const a = document.getElementById('attente'), CH = window.WR3D_CH || (() => { });
    try {
        const I = {}, L = Object.entries(window.WR3D_IMG); let k = 0;
        await Promise.all(L.map(async v => { const im = new Image(); im.src = v[1]; await im.decode(); I[v[0]] = im; CH(.1 + .12 * ++k / L.length); }));
        CH(.24, 'sable'); await new Promise(f => setTimeout(f, 60)); await demarre(I); CH(1); a.style.opacity = 0; a.style.pointerEvents = 'none'; setTimeout(() => { clearInterval(window.WR3D_CHT); a.remove(); }, 900);
    } catch (err) { console.error(err); clearInterval(window.WR3D_CHT); a.textContent = 'Impossible de lancer la 3D sur cet appareil (WebGL 2 requis).'; }
})();
})();
""" + s[j:]
    io.open(f, 'w', encoding='utf-8', newline='').write(s.replace('\n', '\r\n') if crlf else s); print('ok', f)

for f in sys.argv[1:]: applique(f)

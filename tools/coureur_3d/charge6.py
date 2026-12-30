# Chargement : tout est fabriqué, compilé et dessiné une fois derrière l'écran d'attente. À lancer après vue5.py.
import io,re
def ouvre(f): return io.open(f,encoding='utf-8').read()
def ecrit(f,s): io.open(f,'w',encoding='utf-8',newline='\n').write(s)
s=ouvre('vue.js')
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:90]); s=s.replace(a,b)
# la lampe de la gueule reste allumée (à zéro) : ajouter ou ôter une lampe fait recompiler tous les matériaux
r("verG.visible = false; const montreVer = v => { verG.visible = v; };","const montreVer = v => { corps.visible = v; for (const o of tete.children) if (!o.isLight) o.visible = v; if (!v) lueurGorge.intensity = 0; }; montreVer(false);")
i=s.index("function prechauffe() {"); j=s.index("addEventListener('resize', taille);",i)
s=s[:i]+"""const dodo = ms => new Promise(f => setTimeout(f, ms));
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
    scene.traverse(q => { avant.push([q, q.visible, q.frustumCulled, q.count]); q.visible = true; q.frustumCulled = false; if (q.isInstancedMesh && !q.count) q.count = 1; });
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
"""+s[j:]
r("prechauffe(); setTimeout(() => Son.prepare(true), 300); ecran('menu');","{ const sons = Son.prepare(true); await prechauffe(); if (window.SR3D_CH) SR3D_CH(.95, 'son'); await Promise.race([sons, dodo(8000)]); } avant = 0; ecran('menu');")
i=s.index("(async function () {\n    const a = document.getElementById('attente');")
s=s[:i]+"""(async function () {
    const a = document.getElementById('attente'), CH = window.SR3D_CH || (() => { });
    try {
        const I = {}, L = Object.entries(window.SR3D_IMG); let k = 0;
        await Promise.all(L.map(async v => { const im = new Image(); im.src = v[1]; await im.decode(); I[v[0]] = im; CH(.1 + .12 * ++k / L.length); }));
        CH(.24, 'sable'); await new Promise(f => setTimeout(f, 60)); await demarre(I); CH(1); a.style.opacity = 0; a.style.pointerEvents = 'none'; setTimeout(() => { clearInterval(window.SR3D_CHT); a.remove(); }, 900);
    } catch (err) { console.error(err); clearInterval(window.SR3D_CHT); a.textContent = 'Impossible de lancer la 3D sur cet appareil (WebGL 2 requis).'; }
})();
})();
"""
# finesse basse : l'ombre reste (la couper recompilerait tout en pleine course), refaite une image sur deux
r("function pasJeu() {","let nOmb = 0; function ombre() { const b = qualite === 0; soleil.shadow.autoUpdate = !b; if (b) soleil.shadow.needsUpdate = ++nOmb % 2 === 0; }\nfunction pasJeu() {")
r("image(gel > 0 ? 0.001 : dt); dessine();","image(gel > 0 ? 0.001 : dt); ombre(); dessine();")
# un matériau d'ombre par sorte de forme : partagé, three.js le recompilait au gré de l'ordre d'affichage
r("const dodo = ms","const OMBRES = [0, 1, 2].map(() => new T.MeshDepthMaterial({ depthPacking: 3201 })), ombreDe = q => { if (q.isMesh) q.customDepthMaterial = OMBRES[q.isSkinnedMesh ? 2 : q.isInstancedMesh ? 1 : 0]; };\nconst dodo = ms")
r("scene.traverse(q => { avant.push(","scene.traverse(q => { ombreDe(q); avant.push(")
r("o.traverse(q => { if (q.isMesh) { q.receiveShadow = true;","o.traverse(q => { ombreDe(q); if (q.isMesh) { q.receiveShadow = true;")
ecrit('vue.js',s)
s=ouvre('monte_cou.py')
r('for x,y in (("uCrev: { value:"','for x,y in (("function demarre(IMG) {","async function demarre(IMG) {"),("soleil.castShadow = q.omb;",""),("if (a) return;\\n","if (a) return promis;\\n"),("bus.fx.connect(sortie); charge();","bus.fx.connect(sortie); return promis = charge();"),("attente = [], der = {}","attente = [], promis = null, der = {}"),\n ("uCrev: { value:"')
ecrit('monte_cou.py',s)
s=ouvre('tete.html')
r("#attente{position:fixed;inset:0;display:grid;place-items:center;background:#0a0402;transition:opacity .8s;z-index:9}","#attente{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px;text-align:center;background:radial-gradient(ellipse at 50% 118%,#7a3a12 0%,#2c1206 42%,#0a0402 78%);transition:opacity .8s;z-index:9}#attente b{font:700 clamp(30px,6vw,54px)/1.05 'Cinzel',Georgia,serif;color:#f5deb3}#attente p{margin:0;min-height:3em;max-width:34ch;font-size:clamp(17px,2.2vw,22px);line-height:1.4;color:#e8c890;transition:opacity .25s}#attente i{display:block;width:min(320px,70vw);height:4px;border-radius:3px;background:#0009;overflow:hidden}#attente i span{display:block;height:100%;background:#ff9a3c;transform:scaleX(.03);transform-origin:left;transition:transform .5s}")
r('<div id="attente">Le vent se lève…</div>',"""<div id="attente"><b>Spice Runner</b><p id="amsg">Le vent se lève sur le canyon…</p><i><span id="abar"></span></i></div>
<script>
// Écran d'attente : le message suit ce qui se charge vraiment, et reste assez longtemps pour être lu
(function () {
    var M = {
        '': ['On vérifie les joints du distille…', 'On compte l\\'eau de la tribu…', 'Tempête de Coriolis annoncée, on se dépêche…', 'Ça sent la cannelle : l\\'épice n\\'est pas loin…'],
        sable: ['Le vent sculpte les dunes…', 'Le sable recouvre les traces de la veille…'],
        canyon: ['Les parois du canyon se dressent…', 'On repère les prises dans la roche…'],
        hark: ['Les Harkonnens prennent position…', 'Une patrouille Harkonnen entre dans le canyon…'],
        susp: ['La ceinture à suspenseurs se recharge…'],
        sietch: ['Le sietch entrouvre ses portes…', 'On allume les globes du sietch…'],
        ver: ['Signe de ver à l\\'horizon…', 'Quelque chose de très grand se réveille…'],
        epice: ['L\\'épice affleure dans le sable…'],
        krys: ['On affûte le krys. Souviens-toi : lame lente contre les boucliers…'],
        rythme: ['Marche sans rythme, et tu n\\'attireras pas le ver…'],
        son: ['Tends l\\'oreille : le sable gronde…']
    }, f = [], t0 = 0, p = .03, m = document.getElementById('amsg'), b = document.getElementById('abar'), au = function (l) { return l[Math.floor(Math.random() * l.length)]; };
    function montre(x) { t0 = Date.now(); m.textContent = x; }
    window.SR3D_CH = function (v, c) { p = Math.max(p, v); b.style.transform = 'scaleX(' + p.toFixed(3) + ')'; if (c && M[c]) { f = [au(M[c])]; suite(); } };
    function suite() { var d = Date.now() - t0; if (f.length && d > 1100) montre(f.shift()); else if (d > 3200) { var x = au(M['']); if (x !== m.textContent) montre(x); } }
    t0 = Date.now(); window.SR3D_CHT = setInterval(suite, 200);
})();
</script>""")
ecrit('tete.html',s)

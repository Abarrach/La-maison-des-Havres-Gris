// Worm Rider : les retouches graphiques ne doivent JAMAIS changer la partie (sinon les scores
// ne sont plus comparables d'une semaine à l'autre).
//
// Le jeu calcule la partie dans tick() à 60 pas/s fixes et ne fait que dessiner dans draw().
// Ce test rejoue des parties scriptées (hasard à graine fixe, pilotage et boosts identiques)
// et compare leur empreinte à celle de la version de référence, mesurée AVANT les retouches
// graphiques de décembre 2026. Il vérifie aussi que draw() — avec son propre hasard, à la
// densité d'un écran ×2 — ne décale pas la partie d'un pas.
//
//   node jeux/tests/worm_rider_partie.test.cjs            → vérification
//   node jeux/tests/worm_rider_partie.test.cjs --mesure   → affiche les empreintes du fichier actuel
//
// Si un jour on CHANGE volontairement le gameplay, ce test doit échouer : on remesure alors
// les empreintes (--mesure) et on le signale aux joueurs, les scores n'étant plus comparables.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

// WR_FICHIER permet de mesurer une autre version (ex. extraite de git) sans toucher au dépôt.
const FICHIER = process.env.WR_FICHIER || path.join(__dirname, '..', 'worm_rider.html');
// Empreintes de la version de référence (avant retouches graphiques, 2026-12-04).
const REFERENCE = {
    'normale:1': '22743f1b11a24592', 'normale:7': '9761d1f4740422b0', 'normale:42': 'f3ace7c3fda04bdf', 'normale:2026': '3a97041a65f5c450',
    'longue:1': 'bf2e41543b319e41', 'longue:7': '21ab37d0b561f508', 'longue:42': '2efc214205104b61', 'longue:2026': '0a04b8921e2cf9e1'
};

function mulberry(seed) { let n = seed >>> 0; return () => { n += 0x6D2B79F5; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Bouche-trou universel (toile, contexte 2D, son…) : toute propriété, tout appel le renvoie.
function bouche() {
    const f = function () { return p; };
    const p = new Proxy(f, {
        get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : p,
        set: () => true, apply: () => p, construct: () => p
    });
    return p;
}

function charge(fichier, dpr) {
    const html = fs.readFileSync(fichier, 'utf8');
    const m = html.match(/<script>\s*\(function \(\) \{([\s\S]*)\}\)\(\);\s*<\/script>/);
    if (!m) throw new Error('script du jeu introuvable dans ' + fichier);
    let src = m[1];
    const ancre = 'requestAnimationFrame(loop);';
    const i = src.lastIndexOf(ancre);
    if (i < 0) throw new Error('boucle du jeu introuvable');
    src = src.slice(0, i) + `globalThis.__WR = { tick, draw, handleAction,
        cible(v) { targetY = v; }, boost(v) { boostWanted = v; }, invincible(n) { worm.invincible = n; },
        etat() { return gameState; },
        releve() { return JSON.stringify([gameState, distance, distanceScore, spiceCount, frameCount, gameSpeed, boostMeter, boosting,
            combo, comboTimer, closeCallBonus, milestone, finalScore, worm.invincible, worm.headY, worm.segs.map(s => [s.x, s.y]),
            obstacles.map(o => [o.type, o.x, o.y, o.w, o.h, o.gapY, o.gapSize, o.vy, o.passed, o.closeCalled]),
            spiceItems.map(s => [s.x, s.y, s.collected]), nextObstacle]); } };` + src.slice(i + ancre.length);
    const toile = bouche();
    const bac = {
        console, Math: Object.create(Math), JSON, Date: { now: () => 0 }, Array, Object, String, Number, Promise, Symbol, Proxy,
        document: { getElementById: id => id === 'game' ? toile : bouche(), addEventListener() {}, createElement: () => bouche() },
        window: { addEventListener() {}, devicePixelRatio: dpr, AudioContext: function () { return bouche(); } },
        localStorage: { getItem: () => null, setItem() {} },
        requestAnimationFrame() {}, fetch: () => Promise.reject(new Error('hors ligne')),
        crypto: { subtle: { digest: () => Promise.resolve(new ArrayBuffer(32)) } },
        setTimeout() {}, Image: function () { return {}; }, TextEncoder, Uint8Array
    };
    bac.globalThis = bac;
    vm.createContext(bac);
    bac.Math.random = mulberry(1);
    vm.runInContext('(function () {' + src + '})();', bac, { filename: fichier });
    return bac;
}

// Partie scriptée : pilotage en double sinusoïde, boost maintenu un quart du temps.
function partie(fichier, graine, pas, { longue = false, dessin = false, dpr = 1 } = {}) {
    const bac = charge(fichier, dpr), jeu = mulberry(graine), deco = mulberry(graine ^ 0xABCDEF);
    bac.Math.random = jeu;
    const J = bac.__WR;
    J.handleAction();
    if (longue) J.invincible(1e9);    // traverse tout : thoptères, accélération maximale, crépuscule
    const h = crypto.createHash('sha256'), releves = [];
    for (let t = 0; t < pas; t++) {
        J.cible(200 + Math.sin(t / 47) * 120 + Math.sin(t / 13) * 30);
        J.boost((t % 400) > 300);
        J.tick();
        if (dessin && t % 2 === 0) { bac.Math.random = deco; J.draw(); bac.Math.random = jeu; }
        if (t % 10 === 0) { const r = J.releve(); h.update(r); releves.push(r); }
        if (J.etat() === 'dead') { const r = J.releve(); h.update(r); releves.push(r); break; }
    }
    return { empreinte: h.digest('hex').slice(0, 16), releves, fin: JSON.parse(releves[releves.length - 1]) };
}

const GRAINES = [1, 7, 42, 2026];
const mesure = () => {
    const out = {};
    for (const g of GRAINES) {
        out['normale:' + g] = partie(FICHIER, g, 20000).empreinte;
        out['longue:' + g] = partie(FICHIER, g, 20000, { longue: true }).empreinte;
    }
    return out;
};

if (process.argv.includes('--mesure')) { console.log(JSON.stringify(mesure(), null, 4)); process.exit(0); }

let echecs = 0, n = 0;
const test = (nom, fn) => { n++; try { fn(); console.log('  ✓ ' + nom); } catch (e) { echecs++; console.log('  ✗ ' + nom + '\n    ' + e.message); } };

for (const g of GRAINES) {
    test('graine ' + g + ' : partie normale identique à la référence', () => {
        const p = partie(FICHIER, g, 20000);
        if (p.empreinte !== REFERENCE['normale:' + g]) throw new Error('empreinte ' + p.empreinte + ' ≠ ' + REFERENCE['normale:' + g] + ' (la partie a changé)');
    });
    test('graine ' + g + ' : partie longue (20 000 pas) identique à la référence', () => {
        const p = partie(FICHIER, g, 20000, { longue: true });
        if (p.empreinte !== REFERENCE['longue:' + g]) throw new Error('empreinte ' + p.empreinte + ' ≠ ' + REFERENCE['longue:' + g] + ' (la partie a changé)');
        if (p.fin[1] < 50000) throw new Error('la partie longue n\'est pas allée assez loin (' + Math.round(p.fin[1]) + ')');
    });
    test('graine ' + g + ' : le dessin (écran ×2) ne décale pas la partie d\'un pas', () => {
        const a = partie(FICHIER, g, 6000, { longue: true }), b = partie(FICHIER, g, 6000, { longue: true, dessin: true, dpr: 2 });
        if (a.empreinte !== b.empreinte) {
            const i = a.releves.findIndex((r, k) => r !== b.releves[k]);
            throw new Error('divergence au relevé ' + i + ' (pas ' + i * 10 + ')');
        }
    });
}
console.log(echecs ? echecs + ' échec(s) sur ' + n + '.' : n + ' tests réussis.');
process.exit(echecs ? 1 : 0);

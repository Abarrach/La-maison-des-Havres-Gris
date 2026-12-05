// Dernier Rempart : les retouches graphiques ne doivent JAMAIS changer la partie (sinon les
// scores ne sont plus comparables d'une semaine à l'autre).
//
// La partie vit dans dernier_rempart_engine.js (pas fixe de 1/120 s, hasard à graine propre) ;
// dernier_rempart_view.js ne fait que la lire et la dessiner. Ce test joue des parties
// scriptées par un « tireur » déterministe (il vise devant le missile le plus bas, déclenche
// l'impulsion quand le ciel se charge) et compare leur empreinte à celle de la version de
// référence, mesurée AVANT les retouches graphiques de décembre 2026. Il vérifie aussi que la
// vue — événements, animation, dessin, avec son propre hasard — ne décale pas la partie d'un pas
// et ne modifie jamais l'état du jeu qu'elle lit.
//
//   node jeux/tests/dernier_rempart_partie.test.cjs            → vérification
//   node jeux/tests/dernier_rempart_partie.test.cjs --mesure   → affiche les empreintes actuelles
//
// Si un jour on CHANGE volontairement le gameplay, ce test doit échouer : on remesure alors
// les empreintes (--mesure) et on le signale aux joueurs, les scores n'étant plus comparables.
'use strict';
const path = require('path'), crypto = require('crypto');

// DR_MOTEUR / DR_VUE permettent de mesurer une autre version (ex. extraite de git).
const { Game } = require(process.env.DR_MOTEUR || path.join(__dirname, '..', 'dernier_rempart_engine.js'));
const View = require(process.env.DR_VUE || path.join(__dirname, '..', 'dernier_rempart_view.js'));

// Empreintes de la version de référence (avant retouches graphiques, 2026-12-04).
const REFERENCE = {
    'normale:1': '14bd9d7dc4640302', 'normale:7': '25c8ab6679a9e525', 'normale:42': '83a40d17c9fc919e', 'normale:2026': '4ac325a312f98289', 'normale:31337': '828ed11ca058615c',
    'longue:1': 'dac71b67fb4212e9', 'longue:7': '3ff887bbf38b6488', 'longue:42': '56a7b5e2ab6483e9', 'longue:2026': '557ba0f35620ba33', 'longue:31337': 'a3ae543978567e5b'
};

function mulberry(seed) { let n = seed >>> 0; return () => { n += 0x6D2B79F5; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Bouche-trou universel (contexte 2D, dégradés, toiles annexes) : toute propriété, tout appel le renvoie.
function bouche() {
    const f = function () { return p; };
    const p = new Proxy(f, {
        get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : p,
        set: () => true, apply: () => p, construct: () => p
    });
    return p;
}
const toile = (w, h) => ({ width: w, height: h, getContext: () => bouche(), getBoundingClientRect: () => ({ width: w }) });
// Images « chargées » : on passe dans les branches qui dessinent la plaque et les sprites.
const image = (w, h) => ({ complete: true, width: w, height: h, naturalWidth: w, naturalHeight: h });

// État complet de la partie, tel que le moteur le tient.
function releve(g) {
    const r = v => Math.round(v * 1e6) / 1e6;
    return JSON.stringify([g.state, g.wave, r(g.time), r(g.waveTime), g.score, r(g.energy), r(g.pulse), r(g.heat), g.overheated, r(g.cooldown),
        g.cities.map(c => c.hp),
        g.enemies.map(e => [e.kind, e.hp, r(e.x), r(e.y), r(e.vx), r(e.vy)]),
        g.shots.map(s => [r(s.x), r(s.y), s.tx, s.ty]),
        g.blasts.map(b => [r(b.x), r(b.y), r(b.r), r(b.age)]),
        g.stats]);
}

// Tireur scripté : ne lit que l'état du jeu, jamais la vue.
function tireur(g, pas) {
    if (pas % 9 !== 0 || !g.enemies.length) return;
    let cible = g.enemies[0];
    for (const e of g.enemies) if (e.y > cible.y) cible = e;
    const avance = .55 + (pas % 37) / 100;           // anticipation imparfaite, comme un joueur
    g.fire(cible.x + cible.vx * avance, cible.y + cible.vy * avance);
    if (g.pulse >= 100 && g.enemies.length >= 7) g.emergency();
}

function partie(graine, { vue = false, longue = false, maxPas = longue ? 120 * 300 : 120 * 600 } = {}) {
    const g = new Game(graine), h = crypto.createHash('sha256'), releves = [];
    const hasardDeco = mulberry(graine ^ 0xABCDEF), hasardOrigine = Math.random;
    // Partie longue : bâtiments indestructibles, pour traverser la tempête et les salves de saturation.
    if (longue) for (const c of g.cities) c.hp = 1e9;
    let v = null;
    if (vue) {
        Math.random = hasardDeco;
        v = new View(toile(1920, 1280), image(1536, 1024), image(2172, 724), image(1024, 1024), { makeCanvas: () => toile(240, 160) });
        Math.random = hasardOrigine;
    }
    const evenements = () => { const l = g.drainEvents(); if (v) { Math.random = hasardDeco; v.events(l); Math.random = hasardOrigine; } };
    try {
        for (let pas = 0; pas < maxPas && g.state === 'playing'; pas++) {
            if (v && pas % 23 === 0) v.aim = { x: 100 + (pas * 7) % 760, y: 60 + (pas * 3) % 440 };
            tireur(g, pas); evenements();
            g.step(1 / 120); evenements();
            if (v) {
                Math.random = hasardDeco;
                v.advance(1 / 120);
                if (pas % 2 === 0) {
                    const avant = pas % 240 === 0 ? releve(g) : null;
                    v.draw(g, true);
                    if (avant && releve(g) !== avant) throw new Error('la vue a modifié l\'état du jeu au pas ' + pas);
                }
                Math.random = hasardOrigine;
            }
            if (pas % 60 === 0) { const r = releve(g); h.update(r); releves.push(r); }
        }
    } finally { Math.random = hasardOrigine; }
    const r = releve(g); h.update(r); releves.push(r);
    return { empreinte: h.digest('hex').slice(0, 16), releves, fin: g };
}

const GRAINES = [1, 7, 42, 2026, 31337];
if (process.argv.includes('--mesure')) {
    const out = {};
    for (const s of GRAINES) for (const longue of [false, true]) {
        const p = partie(s, { longue }); out[(longue ? 'longue:' : 'normale:') + s] = p.empreinte;
        console.error((longue ? 'longue ' : 'normale ') + s + ' : vague ' + p.fin.wave + ', score ' + p.fin.score + ', ' + Math.round(p.fin.time) + ' s');
    }
    console.log(JSON.stringify(out, null, 4)); process.exit(0);
}

let echecs = 0, n = 0;
const test = (nom, fn) => { n++; try { fn(); console.log('  ✓ ' + nom); } catch (e) { echecs++; console.log('  ✗ ' + nom + '\n    ' + e.message); } };
for (const s of GRAINES) {
    test('graine ' + s + ' : partie normale identique à la référence', () => {
        const p = partie(s), ref = REFERENCE['normale:' + s];
        if (p.empreinte !== ref) throw new Error('empreinte ' + p.empreinte + ' ≠ ' + ref + ' (la partie a changé)');
        if (p.fin.wave < 4) throw new Error('la partie scriptée est trop courte pour être probante (vague ' + p.fin.wave + ')');
    });
    test('graine ' + s + ' : partie longue (5 min, tempête, saturation) identique à la référence', () => {
        const p = partie(s, { longue: true }), ref = REFERENCE['longue:' + s];
        if (p.empreinte !== ref) throw new Error('empreinte ' + p.empreinte + ' ≠ ' + ref + ' (la partie a changé)');
        if (p.fin.wave < 15) throw new Error('la partie longue n\'est pas allée assez loin (vague ' + p.fin.wave + ')');
    });
    test('graine ' + s + ' : la vue (écran ×2, son propre hasard) ne décale pas la partie d\'un pas', () => {
        const a = partie(s, { longue: true }), b = partie(s, { longue: true, vue: true });
        if (a.empreinte !== b.empreinte) {
            const i = a.releves.findIndex((r, k) => r !== b.releves[k]);
            throw new Error('divergence au relevé ' + i + ' (pas ' + i * 60 + ')');
        }
    });
}
console.log(echecs ? echecs + ' échec(s) sur ' + n + '.' : n + ' tests réussis.');
process.exit(echecs ? 1 : 0);

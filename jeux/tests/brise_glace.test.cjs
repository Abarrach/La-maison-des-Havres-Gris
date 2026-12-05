'use strict';
/* Banc d'essai du moteur de Brise-Glace : physique, bonus, fin de partie, et équilibrage mesuré
 * sur des joueurs simulés. Lancer : node jeux/tests/brise_glace.test.cjs */
const assert = require('node:assert/strict');
const E = require('../brise_glace_engine.js');
const View = require('../brise_glace_view.js');
const DT = 1 / 120;
let passed = 0;
function test(nom, fn) { fn(); passed++; console.log('  ok  ' + nom); }

// Un glacier figé et vide, pour poser exactement les blocs voulus.
function arene(seed = 1) {
    const g = new E.Game(seed);
    g.blocks.clear(); g.capsules = []; g.fragments = []; g.drainEvents();
    return g;
}
function poser(g, k, col, type, loot = null) {
    const b = { id: g.nextId++, k, col, type, hp: E.PV[type], maxHp: E.PV[type], loot, variant: 0 };
    g.blocks.set(k + ':' + col, b); return b;
}
function figer(fn) {
    const sauve = { ...E.GLACIER };
    Object.assign(E.GLACIER, { base: 0, accel: 0, glisse: 1 });
    try { return fn(); } finally { Object.assign(E.GLACIER, sauve); }
}
function lancer(g, x, y, angleDeg) {
    const b = g.balls[0]; g.docked = false;
    const a = angleDeg * Math.PI / 180, s = g.speed;
    b.x = x; b.y = y; b.vx = Math.cos(a) * s; b.vy = -Math.sin(a) * s; return b;
}
function predict(b) {
    if (b.vy <= 0) return null;
    const t = (E.PY - E.BALL_R - b.y) / b.vy; const x = b.x + b.vx * t;
    const span = E.R - E.L - 2 * E.BALL_R; let u = x - E.L - E.BALL_R;
    u = ((u % (2 * span)) + 2 * span) % (2 * span); if (u > span) u = 2 * span - u;
    return E.L + E.BALL_R + u;
}
// Joueurs simulés : du maladroit (réaction lente, imprécis) à l'expert (vise le bas du glacier).
function partie(profil, seed, maxT = 1500, onStep = null) {
    const g = new E.Game(seed), rnd = E.seeded(seed ^ 0x9e37);
    let next = 0, aim = g.paddle.x, offset = 0;
    const delai = { faible: 0.28, moyen: 0.12, bon: 0, expert: 0 }[profil], bruit = { faible: 45, moyen: 22, bon: 6, expert: 6 }[profil];
    while (g.state === 'playing' && g.time < maxT) {
        if (profil !== 'inactif' && g.time >= next) {
            next = g.time + delai;
            if (g.docked) g.launch();
            const down = g.balls.filter(b => b.vy > 0).sort((a, b) => b.y - a.y)[0];
            if (down) {
                const px = predict(down);
                if (px != null) {
                    if (profil === 'expert') {
                        let low = null, ly = -1;
                        for (const b of g.blocks.values()) { const r = g.blockRect(b); if (b.type !== 'roche' && r.y > ly) { ly = r.y; low = r; } }
                        if (low) {
                            const ang = Math.max(-1, Math.min(1, Math.atan2(low.x + low.w / 2 - px, E.PY - ly - low.h)));
                            offset = Math.max(-0.85, Math.min(0.85, ang / E.MAX_ANGLE)) * g.paddle.w / 2;
                        }
                    } else if (Math.abs(down.y - E.PY) > 200 && rnd() < 0.05) offset = (rnd() - 0.5) * 0.7 * g.paddle.w;
                    aim = px - offset + (rnd() - 0.5) * 2 * bruit;
                }
            } else if (profil !== 'faible') {
                const f = [...g.capsules, ...g.fragments].sort((a, b) => b.y - a.y)[0];
                if (f && f.y > 380) aim = f.x;
            }
            g.setTarget(aim);
        }
        g.step(DT); const ev = g.drainEvents();
        if (onStep) onStep(g, ev);
    }
    return g;
}
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];

console.log('Brise-Glace — moteur');

test('déterminisme : même graine, mêmes commandes → même partie', () => {
    const a = partie('bon', 42, 120), b = partie('bon', 42, 120);
    assert.equal(a.score, b.score); assert.equal(a.time, b.time); assert.equal(a.stats.broken, b.stats.broken);
});

test('strates : départ + 10 rangées = strate 1, puis une strate toutes les 10 rangées', () => {
    assert.equal(E.strateOf(0), 1); assert.equal(E.strateOf(E.INIT_ROWS + 9), 1);
    assert.equal(E.strateOf(E.INIT_ROWS + 10), 2); assert.equal(E.strateOf(E.INIT_ROWS + 25), 3);
});

test('aucune traversée : la charge rebondit sur une glace à 3 coups, à toute vitesse et tout angle', () => figer(() => {
    let essais = 0;
    for (const strate of [1, 6]) for (let ang = 20; ang <= 160; ang += 3) for (const dx of [-30, -11, 0, 13, 37]) {
        const g = arene(ang * 7 + dx); g.strate = strate; g.hitsSinceServe = 500;
        const blocs = []; for (let c = 0; c < E.COLS; c++) blocs.push(poser(g, 3, c, 'roche'));
        const r = g.blockRect(blocs[0]);
        const b = lancer(g, 480 + dx, r.y + r.h + 60, ang);
        let monte = true;
        for (let i = 0; i < 240 && g.state === 'playing'; i++) {
            g.step(DT);
            assert.ok(b.y - E.BALL_R >= r.y + r.h - 1.5, `traversée à ${ang}° (strate ${strate}) : y=${b.y.toFixed(1)}`);
            if (b.vy > 0) { monte = false; break; }
        }
        assert.ok(!monte, `pas de rebond à ${ang}°`); essais++;
    }
    assert.ok(essais > 200);
}));

test('la charge reste dans le terrain et n\'est jamais trop rasante (12 parties)', () => {
    for (let s = 1; s <= 12; s++) partie(s % 2 ? 'bon' : 'moyen', s * 131, 400, g => {
        if (g.docked) return;
        for (const b of g.balls) {
            assert.ok(b.x >= E.L + E.BALL_R - 0.01 && b.x <= E.R - E.BALL_R + 0.01, 'sortie latérale x=' + b.x);
            assert.ok(b.y >= E.TOP + E.BALL_R - 0.01, 'au-dessus du plafond y=' + b.y);
            const sp = Math.hypot(b.vx, b.vy);
            assert.ok(Math.abs(sp - g.speed) < 10, 'vitesse incohérente : ' + sp.toFixed(1) + ' au lieu de ' + g.speed.toFixed(1));
            assert.ok(Math.abs(b.vy) >= sp * E.MIN_VERT - 0.01, 'trajectoire trop rasante');
            assert.ok(Number.isFinite(b.x + b.y + b.vx + b.vy));
        }
        assert.ok(Number.isInteger(g.score) && g.score >= 0);
    });
});

test('renvoi du buggy : plus on touche à droite, plus la charge part à droite', () => figer(() => {
    let prev = -Infinity;
    for (let off = -1; off <= 1.001; off += 0.25) {
        const g = arene(3); const p = g.paddle; p.target = p.x;
        const b = lancer(g, p.x + off * (p.w / 2), E.PY - 40, -90);
        for (let i = 0; i < 60 && b.vy > 0; i++) g.step(DT);
        assert.ok(b.vy < 0, 'pas renvoyée');
        assert.ok(b.vx > prev, 'renvoi non monotone à ' + off); prev = b.vx;
        assert.ok(Math.abs(Math.atan2(b.vx, -b.vy)) <= 1.17, 'angle de renvoi trop ouvert');
    }
}));

test('lancement automatique au bout de 3 s, glacier immobile tant que la charge est posée', () => {
    const g = new E.Game(9); const d0 = g.descent;
    for (let i = 0; i < 120 * 2.9; i++) g.step(DT);
    assert.ok(g.docked); assert.equal(g.descent, d0);
    for (let i = 0; i < 30; i++) g.step(DT);
    assert.ok(!g.docked); assert.ok(g.balls[0].vy < 0);
});

test('fin par le glacier quand il atteint la ligne de forage', () => {
    const g = new E.Game(4); g.launch();
    g.descent += E.DANGER_Y - g.lowestBottom() + 1;
    g.step(DT);
    assert.equal(g.state, 'over'); assert.equal(g.cause, 'glacier');
});

test('roche sur la ligne de forage : elle s’éboule, sans points, et ne fait pas perdre', () => figer(() => {
    const g = arene(12); g.launch();
    const roche = poser(g, 0, 3, 'roche'), givre = poser(g, 4, 6, 'givre');
    // Juste au-dessus de la ligne : la roche ne pèse pas sur la jauge d'avancée.
    g.descent += E.DANGER_Y - (g.rowTop(0) + E.RH) - 2;
    assert.equal(g.lowestBottom(), g.rowTop(4) + E.RH, 'la jauge doit ignorer la roche');
    const score = g.score, volee = g.volley;
    g.descent += 3; g.step(DT);
    assert.equal(g.state, 'playing', 'une roche seule ne doit plus faire perdre');
    assert.ok(!g.blocks.has('0:3'), 'la roche doit s’ébouler'); assert.ok(g.blocks.has('4:6'));
    assert.equal(g.score, score); assert.equal(g.volley, volee); assert.equal(g.stats.eboulements, 1);
    assert.ok(g.drainEvents().some(e => e.type === 'eboulement' && e.id === roche.id));
    // La glace, elle, fait toujours perdre.
    g.descent += E.DANGER_Y - (g.rowTop(givre.k) + E.RH) + 1; g.step(DT);
    assert.equal(g.state, 'over'); assert.equal(g.cause, 'glacier');
}));

test('trois charges perdues = fin ; une charge parmi plusieurs ne coûte rien', () => figer(() => {
    const g = arene(5);
    g.applyBonus('multi', g.paddle.x);
    assert.equal(g.balls.length, 3);
    const b = g.balls[0]; b.y = E.H + 40; b.vy = 300; g.step(DT);
    assert.equal(g.lives, 3); assert.equal(g.balls.length, 2);
    for (let vie = 3; vie >= 1; vie--) {
        g.docked = false;
        for (const x of g.balls) { x.y = E.H + 40; x.vy = 300; }
        g.paddle.x = E.L + g.paddle.w / 2;
        for (const x of g.balls) x.x = E.R - 20;
        g.step(DT);
        assert.equal(g.lives, vie - 1);
    }
    assert.equal(g.state, 'over'); assert.equal(g.cause, 'charges');
}));

test('bonus : effets, durées, plafonds', () => figer(() => {
    const g = arene(6); g.launch();
    for (const k of ['chauffe', 'large', 'tailleray', 'froidvif']) { g.applyBonus(k, g.paddle.x); assert.equal(g.fx[k], E.DUREE[k]); }
    const lent = g.speed; g.fx.froidvif = 0; assert.ok(g.speed > lent); g.fx.froidvif = 5;
    for (let i = 0; i < 120 * 2; i++) g.step(DT);
    assert.ok(Math.abs(g.paddle.w - E.PW_LARGE) < 1, 'buggy pas élargi');
    for (let i = 0; i < 4; i++) g.applyBonus('multi', g.paddle.x);
    assert.ok(g.balls.length <= E.MAX_BALLS);
    for (let i = 0; i < 6; i++) g.applyBonus('vie', g.paddle.x);
    assert.equal(g.lives, E.MAX_LIVES);
    g.applyBonus('thermique', g.paddle.x); assert.equal(g.fx.barriere, 1);
    for (let i = 0; i < 120 * 16; i++) { g.step(DT); for (const b of g.balls) if (b.y > 500) b.vy = -Math.abs(b.vy); }
    for (const k of ['chauffe', 'large', 'tailleray', 'froidvif']) assert.equal(g.fx[k], 0, k + ' ne s\'arrête pas');
}));

test('barrière thermique : sauve une seule charge', () => figer(() => {
    const g = arene(7); g.launch(); g.applyBonus('thermique', 100);
    g.paddle.x = E.L + 70; g.paddle.target = g.paddle.x;
    const b = g.balls[0]; b.x = E.R - 40; b.y = E.PY + E.PH + 2; b.vx = 0; b.vy = 400;
    for (let i = 0; i < 20; i++) g.step(DT);
    assert.ok(b.vy < 0); assert.equal(g.fx.barriere, 0); assert.equal(g.stats.saves, 1); assert.equal(g.lives, 3);
}));

test('charge incandescente : traverse la glace, rebondit sur la roche', () => figer(() => {
    const g = arene(8); g.fx.chauffe = 5;
    for (const k of [2, 3, 4]) poser(g, k, 6, 'ancienne');
    poser(g, 6, 6, 'roche');
    const r = g.blockRect(g.blocks.get('2:6'));
    const b = lancer(g, r.x + r.w / 2, r.y + r.h + 40, 90);
    for (let i = 0; i < 240 && b.vy < 0; i++) g.step(DT);
    assert.equal(g.blocks.size, 1, 'la glace n\'a pas été traversée');
    assert.ok(g.blocks.has('6:6')); assert.ok(b.vy > 0);
}));

test('isotopes : explosion en chaîne, la roche voisine saute aussi', () => figer(() => {
    const g = arene(10);
    const a = poser(g, 3, 2, 'isotope'); poser(g, 3, 3, 'isotope'); poser(g, 3, 4, 'isotope');
    poser(g, 4, 5, 'roche'); poser(g, 2, 1, 'givre'); poser(g, 3, 9, 'glace');
    g.hitBlock(a, 1, 'charge');
    assert.ok(!g.blocks.has('4:5'), 'roche intacte'); assert.ok(!g.blocks.has('2:1'), 'voisin intact');
    assert.ok(g.blocks.has('3:9'), 'bloc lointain touché');
    assert.equal(g.stats.explosions, 3);
}));

test('tailleray : touche le bloc le plus bas de la colonne, pas à travers', () => figer(() => {
    const g = arene(11); g.launch(); g.applyBonus('tailleray', 0);
    const col = Math.floor((g.paddle.x + g.paddle.w * 0.34 - E.L) / E.CW);
    const bas = poser(g, 2, col, 'ancienne'), haut = poser(g, 4, col, 'givre');
    Object.assign(g.balls[0], { x: E.L + 20, y: 400, vx: 0, vy: -10 });
    for (let i = 0; i < 60; i++) g.step(DT);
    assert.ok(bas.hp < 3, 'bloc bas non touché'); assert.ok(g.blocks.has('4:' + col), 'tir passé à travers');
    void haut;
}));

test('volée : multiplicateur plafonné à ×3, les tirs ne la font pas monter, le buggy la remet à zéro', () => figer(() => {
    const g = arene(12);
    for (let i = 0; i < 40; i++) g.breakBlock(poser(g, 3, i % 12, 'givre'), 'charge');
    assert.equal(g.volleyMult(), 3);
    const v = g.volley; g.breakBlock(poser(g, 4, 1, 'givre'), 'laser'); assert.equal(g.volley, v);
    const p = g.paddle; const b = lancer(g, p.x, E.PY - 30, -90);
    for (let i = 0; i < 60 && b.vy > 0; i++) g.step(DT);
    assert.equal(g.volley, 0);
}));

test('percée : payée une fois par renvoi, pas à chaque rebond au plafond', () => figer(() => {
    const g = arene(13); g.perceeArmed = true;
    const b = lancer(g, 480, 200, 80);
    let percees = 0;
    for (let i = 0; i < 120 * 3; i++) { g.step(DT); percees += g.drainEvents().filter(e => e.type === 'percee').length; if (b.vy > 0 && b.y > 400) b.vy = -Math.abs(b.vy); }
    assert.equal(percees, 1);
}));

test('anti-boucle : une charge qui ne touche rien d\'utile pendant 8 s est déviée', () => figer(() => {
    const g = arene(14); const b = lancer(g, 480, 300, 90); b.idle = 7.99;
    const vx = b.vx; g.step(DT); g.step(DT);
    assert.notEqual(b.vx.toFixed(3), vx.toFixed(3));
}));

test('débris et bonus attrapés au buggy, ratés s\'ils tombent à côté', () => figer(() => {
    const g = arene(15); g.launch(); g.balls[0].y = 200; g.balls[0].vy = -100;
    const p = g.paddle;
    g.fragments.push({ id: 1, kind: 'chromium', x: p.x, y: E.PY - 30, vx: 0, vy: 100 });
    g.capsules.push({ id: 2, kind: 'vie', x: p.x, y: E.PY - 30, vy: 135 });
    g.fragments.push({ id: 3, kind: 'glace', x: p.x > 480 ? E.L + 20 : E.R - 20, y: E.PY - 30, vx: 0, vy: 100 });
    const s0 = g.score;
    for (let i = 0; i < 120; i++) g.step(DT);
    assert.equal(g.stats.fragments, 1); assert.equal(g.stats.bonus, 1); assert.equal(g.lives, 4);
    assert.ok(g.score > s0 + E.FRAGMENT.chromium);
    assert.equal(g.fragments.length, 0);
}));

test('le glacier fabrique une partie lisible : densité, roche plafonnée, bonus présents', () => {
    const g = new E.Game(99);
    for (let k = 0; k < 120; k++) g.genRow(1000 + k);
    const lignes = {};
    for (const b of g.blocks.values()) { (lignes[b.k] = lignes[b.k] || []).push(b); }
    let bonus = 0;
    for (const k in lignes) {
        assert.ok(lignes[k].filter(b => b.type === 'roche').length <= 2, 'trop de roche');
        bonus += lignes[k].filter(b => b.loot).length;
    }
    assert.ok(bonus > 30, 'trop peu de bonus : ' + bonus);
});

console.log('Brise-Glace — équilibrage (joueurs simulés)');
const resultats = {};
test('profils : l\'adresse se paie en durée ET en score', () => {
    for (const p of ['inactif', 'faible', 'moyen', 'expert']) {
        const parties = []; for (let s = 1; s <= 12; s++) parties.push(partie(p, s * 7919));
        resultats[p] = { temps: med(parties.map(g => g.time)), score: med(parties.map(g => g.score)), max: Math.max(...parties.map(g => g.score)), strate: med(parties.map(g => g.strate)) };
        console.log(`       ${p.padEnd(8)} durée médiane ${Math.round(resultats[p].temps)} s · score médian ${resultats[p].score} · max ${resultats[p].max} · strate ${resultats[p].strate}`);
    }
    assert.ok(resultats.inactif.temps < 40, 'un joueur inactif ne doit pas tenir');
    assert.ok(resultats.faible.temps > 60 && resultats.faible.temps < 240, 'partie de débutant hors cible (1 à 4 min)');
    assert.ok(resultats.expert.temps > resultats.faible.temps * 1.6, 'l\'expert ne tient pas plus longtemps');
    assert.ok(resultats.expert.score > resultats.faible.score * 4, 'l\'expert ne marque pas assez plus');
    assert.ok(resultats.inactif.score < resultats.faible.score && resultats.faible.score < resultats.expert.score);
});

test('plafond serveur : 300 000 reste loin au-dessus du meilleur joueur simulé', () => {
    const max = Math.max(...Object.values(resultats).map(r => r.max));
    assert.ok(max * 3 < 300000, 'plafond trop serré : ' + max);
});

test('performance : 10 minutes de partie simulées en moins de 3 s', () => {
    const t0 = Date.now();
    const sauve = { ...E.GLACIER }; Object.assign(E.GLACIER, { base: 0.2, accel: 0, max: 0.2 });
    try { partie('bon', 77, 600); } finally { Object.assign(E.GLACIER, sauve); }
    assert.ok(Date.now() - t0 < 3000, (Date.now() - t0) + ' ms');
});

console.log('Brise-Glace — rendu (canvas simulé)');
test('le rendu suit une partie complète sans erreur et borne ses particules', () => {
    const gradient = { addColorStop() {} };
    const ctx = new Proxy({}, { get: (o, p) => p in o ? o[p] : (String(p).startsWith('create') ? () => gradient : () => {}), set: (o, p, v) => (o[p] = v, true) });
    const canvas = () => ({ width: 960, height: 640, getContext: () => ctx });
    const v = new View(canvas(), {}, { makeCanvas: canvas, reduced: false });
    let maxP = 0;
    partie('moyen', 5, 300, (g, ev) => { v.events(ev); v.advance(DT, g); maxP = Math.max(maxP, v.particles.length); if (Math.round(g.time * 120) % 12 === 0) v.draw(g, true); });
    assert.ok(maxP <= 720, 'particules non bornées : ' + maxP);
    v.draw(null, false);
});
test('images peintes : buggy en 5 tranches sans trou, fond tiré du fichier, blocs toujours codés', () => {
    const gradient = { addColorStop() {} }, appels = [];
    const ctx = new Proxy({ drawImage: (img, ...a) => appels.push({ img, a }) },
        { get: (o, p) => p in o ? o[p] : (String(p).startsWith('create') ? () => gradient : () => {}), set: (o, p, v) => (o[p] = v, true) });
    const canvas = () => ({ width: 960, height: 640, getContext: () => ctx });
    const image = (n, w, h) => ({ nom: n, complete: true, naturalWidth: w, naturalHeight: h });
    const icons = { buggy: image('buggy', 640, 172), fond: image('fond', 1536, 1024) };
    const v = new View(canvas(), icons, { makeCanvas: canvas, reduced: false });
    const g = arene(3);
    // Un bloc de chaque type, les solides déjà fissurés (fissures dessinées par-dessus la planche).
    ['givre', 'glace', 'ancienne', 'chromium', 'isotope', 'roche'].forEach((t, c) => { const b = poser(g, 4, c, t); if (b.maxHp > 1 && b.maxHp !== Infinity) b.hp = 1; });
    for (const w of [E.PW, E.PW_LARGE]) {
        g.paddle.w = w; appels.length = 0; v.draw(g, true);
        const tr = appels.filter(c => c.img === icons.buggy);
        assert.equal(tr.length, 5, 'le buggy doit être tiré en 5 tranches');
        // Arguments : sx, sy, sw, sh, dx, dy, dw, dh. Les tranches se touchent et couvrent la largeur.
        const g0 = tr[0].a[4] + 0.25, g1 = tr[4].a[4] + tr[4].a[6] - 0.25;
        assert.ok(Math.abs(g0 - (g.paddle.x - w / 2)) < 0.01 && Math.abs(g1 - (g.paddle.x + w / 2)) < 0.01, `largeur ${w} : ${g0}…${g1}`);
        for (let i = 1; i < 5; i++) assert.ok(Math.abs(tr[i].a[4] - (tr[i - 1].a[4] + tr[i - 1].a[6] - 0.5)) < 0.01, 'trou entre tranches ' + i);
        // Chenilles et vitre gardent leurs proportions : la tranche centrale ne s'étire pas.
        assert.ok(Math.abs((tr[2].a[6] - 0.5) / tr[2].a[2] - (tr[0].a[6] - 0.5) / tr[0].a[2]) < 1e-6, 'la vitre s\'est déformée');
        // Haut de la carrosserie posé sur la ligne de renvoi (les pots seuls dépassent).
        const k = tr[0].a[7] / 172; assert.ok(Math.abs(tr[0].a[5] + 24.8 * k - E.PY) < 0.01);
    }
    assert.ok(appels.some(c => c.img === icons.fond) || v.cache.fond, 'fond peint non utilisé');
    // Les blocs restent dessinés par le code (planche peinte écartée le 2026-12-04).
    assert.ok(v.cache.blocks.size > 0, 'blocs non dessinés');
});
test('lueurs : seules les parois renvoient la lumière de la charge, le vide reste lisse', () => {
    const gradient = { addColorStop() {} }, R = View.RELIEF;
    let masque = null, largeur = 0;
    // Décor simulé : 15 % de paroi à gauche (luminosité croissante vers le bas), le reste du vide
    // sombre et bruité (comme les blocs de compression d'une image).
    const ctxDe = canvas => new Proxy({
        getImageData(x0, y0, w, h) {
            const d = new Uint8ClampedArray(w * h * 4);
            for (let p = 0; p < w * h; p++) {
                const px = p % w, py = Math.floor(p / w);
                const l = px < w * 0.15 ? 100 + Math.round(150 * py / h) : 8 + (p % 7);
                d.set([l, l, l, 255], p * 4);
            }
            return { data: d };
        },
        putImageData(img) { masque = img.data; largeur = canvas.width; },
        drawImage(img) { appels.push({ img, op: this.globalCompositeOperation, alpha: this.globalAlpha }); }
    }, { get: (o, p) => p in o ? o[p] : (String(p).startsWith('create') ? () => gradient : () => {}), set: (o, p, v) => (o[p] = v, true) });
    const appels = [];
    const canvas = () => { const c = { width: 960, height: 640 }; const x = ctxDe(c); c.getContext = () => x; return c; };
    const v = new View(canvas(), { fond: { complete: true, naturalWidth: 1536, naturalHeight: 1024 } }, { makeCanvas: canvas, reduced: false });
    const g = arene(4); g.launch();
    v.draw(g, true);
    assert.ok(masque && v.cache.relief, 'masque de relief non construit');
    const alpha = (x, y) => masque[(y * largeur + x) * 4 + 3], h = masque.length / 4 / largeur;
    const xVide = Math.round(largeur * 0.6), xParoi = Math.round(largeur * 0.1), xBord = 1;
    assert.equal(alpha(xVide, 10), Math.round(255 * R.fond), 'le vide doit garder la seule lumière de base');
    assert.equal(alpha(xVide, 10), alpha(xVide + 3, h - 5), 'le bruit du vide ne doit pas passer dans le masque');
    assert.ok(alpha(xParoi + 1, h - 3) > alpha(xParoi + 1, Math.round(h / 3)), 'la paroi éclairée doit renvoyer plus');
    assert.ok(alpha(xParoi + 1, h - 3) > 200, 'paroi claire trop terne : ' + alpha(xParoi + 1, h - 3));
    assert.ok(alpha(xBord, 5) >= 204, 'la bande de paroi du terrain doit toujours accrocher la lumière');
    // Le calque de lumière est ajouté en « lighter », avec la force réglée, sous les blocs.
    const l = appels.find(a => a.img === v.cache.lueur && a.op === 'lighter');
    assert.ok(l && Math.abs(l.alpha - R.force) < 1e-9, 'lueurs non ajoutées');
});

console.log(`\n${passed} tests réussis.`);

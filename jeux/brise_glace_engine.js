/* Brise-Glace : simulation déterministe, indépendante du rendu, du son et du serveur.
 *
 * Casse-briques (famille Breakout / Arkanoid) dans la Fosse Polaire : un buggy de forage, au
 * fond d'une crevasse, renvoie une charge thermique contre un glacier qui DESCEND. On ne vide
 * pas un tableau : le glacier pousse sans fin de nouvelles strates par le haut, et la partie
 * s'arrête quand il atteint le buggy ou quand les trois charges sont perdues.
 *
 * Le glacier qui avance règle le défaut classique du genre (la chasse interminable à la
 * dernière brique) et donne au jeu son rythme : on joue vite parce qu'il le faut.
 *
 * Repère logique 960 × 640, y vers le bas. Pas fixe conseillé : 1/120 s.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.BriseGlace = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const W = 960, H = 640;
    const L = 24, R = 936;                    // parois de la crevasse
    const TOP = 86;                           // dessous de la masse du glacier (plafond)
    const COLS = 12, CW = (R - L) / COLS;     // 76 px
    const RH = 28;                            // hauteur d'une rangée
    const BLOCK_GAP = 2;
    const PY = 596, PH = 18;                  // dessus du buggy, épaisseur
    const PW = 124, PW_LARGE = 186;
    const DANGER_Y = 560;                     // le glacier ne doit pas franchir cette ligne
    const BALL_R = 7.5;
    const INIT_ROWS = 7, ROWS_PER_STRATE = 10;
    const MAX_BALLS = 6, MAX_LIVES = 5;
    const PADDLE_SPEED = 1700, KEY_SPEED = 760;
    const AUTO_LAUNCH = 3;                    // la charge part seule au bout de 3 s
    const MIN_VERT = Math.sin(18 * Math.PI / 180);   // jamais plus rasant que 18°
    const MAX_ANGLE = 62 * Math.PI / 180;            // renvoi le plus incliné du buggy
    const ORIGIN = TOP + (INIT_ROWS - 1) * RH;       // haut de la rangée 0 quand descent = 0
    // Avancée du glacier (px/s) : base + accel × temps, plafonnée. Réglée au banc d'essai
    // (jeux/tests/brise_glace.test.cjs) sur des joueurs simulés, du maladroit à l'expert.
    const GLACIER = { base: 1.8, accel: 0.02, max: 8, glisse: 5 };

    // Barème : ce qui était DIFFICILE, pas ce qui était gros (doctrine du hub, cf. README).
    //  - la valeur suit le nombre de coups demandés : 1 coup = 10, 2 = 30, 3 = 60 ;
    //  - le chromium (2 coups) vaut plus que la glace à 2 coups parce qu'il lâche un débris
    //    qu'il faut aller CHERCHER pendant que la charge vole : le gain est dans la prise ;
    //  - l'isotope ne vaut presque rien seul : il paie par l'explosion qu'il déclenche.
    const VALEUR = { givre: 10, glace: 30, ancienne: 60, chromium: 40, isotope: 20, roche: 25 };
    const PV = { givre: 1, glace: 2, ancienne: 3, chromium: 2, isotope: 1, roche: Infinity };
    const NOMS_BLOC = { givre: 'Givre', glace: 'Glace compacte', ancienne: 'Glace ancienne', chromium: 'Veine de chromium', isotope: "Poche d'isotopes", roche: 'Roche' };
    const STRATES = ['Givre de surface', 'Glace compacte', 'Glace ancienne', 'Veines de chromium', "Poches d'isotopes", 'Cœur du glacier'];

    // Bonus prisonniers de la glace (on VOIT l'objet dans le bloc : viser un bonus est un choix).
    const BONUS = {
        multi:     { nom: 'Carburant à isotopes', effet: 'Charges multiples',    poids: 18 },
        chauffe:   { nom: 'Bobine chauffante',    effet: 'Charge incandescente', poids: 14 },
        large:     { nom: 'Chenilles de buggy',   effet: 'Buggy élargi',         poids: 18 },
        tailleray: { nom: 'Tailleray à glace',    effet: 'Tirs de découpe',      poids: 14 },
        thermique: { nom: 'Couche thermique',     effet: 'Barrière de secours',  poids: 12 },
        froidvif:  { nom: 'Système Froidvif',     effet: 'Charge ralentie',      poids: 14 },
        vie:       { nom: 'Glace traitée',        effet: 'Charge supplémentaire', poids: 4 }
    };
    const DUREE = { chauffe: 8, large: 15, tailleray: 10, froidvif: 10 };
    const FRAGMENT = { glace: 20, chromium: 60 };

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function seeded(seed) {
        let n = seed >>> 0;
        return () => { n += 0x6D2B79F5; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    }
    function pick(random, weights) {
        let total = 0; for (const k in weights) total += weights[k];
        let r = random() * total;
        for (const k in weights) { r -= weights[k]; if (r < 0) return k; }
        return Object.keys(weights)[0];
    }
    // Strate d'une rangée : les rangées de départ et les dix suivantes forment la strate 1.
    const strateOf = k => 1 + Math.floor(Math.max(0, k - INIT_ROWS) / ROWS_PER_STRATE);

    class Game {
        constructor(seed = Date.now()) {
            this.seed = seed >>> 0; this.random = seeded(this.seed);
            this.state = 'playing'; this.cause = '';
            this.time = 0; this.score = 0; this.lives = 3;
            this.descent = 0; this.nextRow = 0; this.strate = 1;
            this.blocks = new Map();            // clé "k:col" → bloc
            this.balls = []; this.capsules = []; this.fragments = []; this.lasers = [];
            this.paddle = { x: (L + R) / 2, w: PW, vx: 0, target: null, dir: 0 };
            this.fx = { chauffe: 0, large: 0, tailleray: 0, froidvif: 0, barriere: 0 };
            this.laserCooldown = 0; this.volley = 0; this.perceeArmed = false;
            this.hitsSinceServe = 0; this.docked = true; this.dockTime = 0; this.dockOffset = 0;
            this.events = []; this.nextId = 1; this.dangerWarned = false;
            this.stats = { broken: 0, bestVolley: 0, percees: 0, fragments: 0, bonus: 0, explosions: 0, lost: 0, saves: 0, clears: 0, eboulements: 0 };
            this.spawnRows();
            this.serve();
        }
        emit(type, data = {}) { this.events.push({ type, ...data }); }
        drainEvents() { return this.events.splice(0); }

        // ---- Géométrie du glacier ----
        rowTop(k) { return ORIGIN + this.descent - k * RH; }
        blockRect(b) { const y = this.rowTop(b.k); return { x: L + b.col * CW + BLOCK_GAP, y: y + BLOCK_GAP, w: CW - 2 * BLOCK_GAP, h: RH - 2 * BLOCK_GAP }; }
        // Bas du glacier, ROCHE EXCLUE : la roche ne se brise que par une explosion voisine, donc
        // une roche isolée était une défaite certaine, quoi que fasse le joueur. Elle ne compte ni
        // pour la ligne de forage, ni pour la jauge d'avancée ; elle s'effondre en l'atteignant.
        lowestBottom() {
            let low = -Infinity;
            for (const b of this.blocks.values()) { if (b.type === 'roche') continue; const y = this.rowTop(b.k) + RH; if (y > low) low = y; }
            return low;
        }
        // Éboulement : sans points, sans volée, sans bonus de glacier dégagé — la roche cesse
        // d'être un piège, elle ne devient pas une récompense.
        eboulerRoches() {
            for (const [key, b] of this.blocks) {
                if (b.type !== 'roche' || this.rowTop(b.k) + RH < DANGER_Y) continue;
                const r = this.blockRect(b);
                this.blocks.delete(key); this.stats.eboulements++;
                this.emit('eboulement', { id: b.id, x: r.x + r.w / 2, y: r.y + r.h / 2 });
            }
        }
        get danger() {
            const low = this.lowestBottom();
            return low === -Infinity ? 0 : clamp((low - (DANGER_Y - 5 * RH)) / (5 * RH), 0, 1);
        }
        spawnRows() {
            while (this.rowTop(this.nextRow) > TOP - RH) this.genRow(this.nextRow++);
            const s = strateOf(this.nextRow - 1);
            if (s > this.strate) { this.strate = s; this.emit('strate', { n: s, nom: STRATES[Math.min(s, STRATES.length) - 1] }); }
        }
        genRow(k) {
            const rnd = this.random, s = strateOf(k);
            // Composition : la glace s'épaissit, puis le chromium, les isotopes et la roche arrivent.
            const poids = {
                givre: Math.max(8, 62 - 11 * s), glace: 30 + 2 * s,
                ancienne: s >= 3 ? 6 * s : (s === 2 ? 6 : 0),
                chromium: s >= 2 ? 3 + 3 * s : 0,
                isotope: s >= 2 ? 3 + 2 * s : 2,
                roche: s >= 4 ? 2 + s : 0
            };
            const densite = clamp(0.58 + 0.035 * s + rnd() * 0.22, 0.5, 0.93);
            const motif = rnd();
            const half = COLS / 2, row = new Array(COLS).fill(null);
            if (motif < 0.12 && k >= INIT_ROWS) {
                // Rangée pleine d'un seul type : une « couche » nette du glacier.
                const t = pick(rnd, { givre: poids.givre, glace: poids.glace, ancienne: poids.ancienne + 1 });
                for (let c = 0; c < COLS; c++) row[c] = t;
            } else if (motif < 0.2 && s >= 4) {
                // Piliers de roche : deux colonnes dures, à contourner.
                for (let c = 0; c < COLS; c++) row[c] = rnd() < densite ? pick(rnd, poids) : null;
                const p = 1 + Math.floor(rnd() * 3); row[p] = 'roche'; row[COLS - 1 - p] = 'roche';
            } else {
                // Miroir gauche/droite : le glacier « se lit », il n'a pas l'air d'un bruit.
                for (let c = 0; c < half; c++) {
                    const t = rnd() < densite ? pick(rnd, poids) : null;
                    row[c] = t; row[COLS - 1 - c] = t;
                }
            }
            // Jamais plus de deux roches par rangée, et jamais deux roches côte à côte au centre.
            let roches = 0;
            for (let c = 0; c < COLS; c++) if (row[c] === 'roche' && ++roches > 2) row[c] = 'ancienne';
            for (let c = 0; c < COLS; c++) {
                const type = row[c]; if (!type) continue;
                let loot = null;
                if (type !== 'roche' && rnd() < 0.075 + (s >= 3 ? 0.01 : 0)) {
                    const p = {}; for (const key in BONUS) p[key] = BONUS[key].poids;
                    if (s < 2) p.vie = 0;
                    loot = pick(rnd, p);
                }
                this.blocks.set(k + ':' + c, { id: this.nextId++, k, col: c, type, hp: PV[type], maxHp: PV[type], loot, variant: Math.floor(rnd() * 4) });
            }
        }

        // ---- Charges ----
        get speed() {
            const base = Math.min(480, 360 + 14 * (this.strate - 1));
            const cap = Math.min(720, 560 + 22 * (this.strate - 1));
            return clamp(base + 3 * this.hitsSinceServe, base, cap) * (this.fx.froidvif > 0 ? 0.65 : 1);
        }
        serve() {
            this.balls = [{ id: this.nextId++, x: this.paddle.x, y: PY - BALL_R - 1, vx: 0, vy: 0, idle: 0 }];
            this.docked = true; this.dockTime = 0; this.dockOffset = 0; this.hitsSinceServe = 0;
            this.volley = 0; this.perceeArmed = false;
            this.emit('serve');
        }
        launch() {
            if (!this.docked || this.state !== 'playing') return;
            const b = this.balls[0];
            // Départ légèrement incliné du côté où le buggy bouge (ou au hasard s'il est immobile).
            const dir = this.paddle.vx > 30 ? 1 : this.paddle.vx < -30 ? -1 : (this.random() < 0.5 ? -1 : 1);
            const ang = dir * (14 + this.random() * 14) * Math.PI / 180;
            b.vx = Math.sin(ang) * this.speed; b.vy = -Math.cos(ang) * this.speed;
            this.docked = false; this.perceeArmed = true;
            this.emit('launch', { x: b.x, y: b.y });
        }
        setTarget(x) { this.paddle.target = x == null ? null : clamp(x, L, R); }
        setDirection(d) { this.paddle.dir = clamp(d, -1, 1); if (d) this.paddle.target = null; }

        // ---- Pas de simulation ----
        step(dt) {
            if (this.state !== 'playing') return;
            this.time += dt;
            for (const k of ['chauffe', 'large', 'tailleray', 'froidvif']) if (this.fx[k] > 0) {
                this.fx[k] = Math.max(0, this.fx[k] - dt);
                if (this.fx[k] === 0) this.emit('fin', { kind: k });
            }
            this.movePaddle(dt);
            if (this.docked) {
                const b = this.balls[0]; b.x = this.paddle.x + this.dockOffset; b.y = PY - BALL_R - 1;
                this.dockTime += dt; if (this.dockTime >= AUTO_LAUNCH) this.launch();
            } else {
                this.advanceGlacier(dt);
                if (this.state !== 'playing') return;
                this.moveBalls(dt);
                if (this.state !== 'playing') return;
            }
            this.moveLasers(dt);
            this.moveFalling(dt);
        }
        movePaddle(dt) {
            const p = this.paddle, prev = p.x;
            const target = this.fx.large > 0 ? PW_LARGE : PW;
            p.w += clamp(target - p.w, -320 * dt, 320 * dt);
            if (p.target != null) p.x += clamp(p.target - p.x, -PADDLE_SPEED * dt, PADDLE_SPEED * dt);
            else if (p.dir) p.x += p.dir * KEY_SPEED * dt;
            p.x = clamp(p.x, L + p.w / 2, R - p.w / 2);
            p.vx = dt > 0 ? (p.x - prev) / dt : 0;
        }
        advanceGlacier(dt) {
            // Vitesse de base qui monte avec le temps ; le glacier GLISSE quand on l'a presque
            // dégagé, pour qu'un mur nettoyé ne laisse jamais le joueur à attendre.
            let v = Math.min(GLACIER.max, GLACIER.base + GLACIER.accel * this.time);
            const low = this.lowestBottom();
            if (low < TOP + 4 * RH) v *= GLACIER.glisse;
            this.descent += v * dt;
            this.spawnRows();
            const d = this.danger;
            if (d > 0.6 && !this.dangerWarned) { this.dangerWarned = true; this.emit('alerte'); }
            if (d < 0.3) this.dangerWarned = false;
            this.eboulerRoches();
            if (this.lowestBottom() >= DANGER_Y) this.over('glacier');
        }
        moveBalls(dt) {
            const speed = this.speed;
            for (const b of [...this.balls]) {
                // La vitesse suit l'état du jeu à chaque pas (fin du ralentissement, coups, strate),
                // pas seulement au prochain rebond.
                this.normalize(b);
                const dist = speed * dt;
                const n = Math.max(1, Math.ceil(dist / (BALL_R * 0.5)));
                for (let i = 0; i < n && this.balls.includes(b); i++) {
                    b.x += b.vx * dt / n; b.y += b.vy * dt / n;
                    this.collideBall(b, speed);
                    if (this.state !== 'playing') return;
                }
                if (!this.balls.includes(b)) continue;
                // Anti-boucle : une charge qui ne touche plus rien d'utile depuis 8 s est déviée.
                b.idle += dt;
                if (b.idle > 8) { this.rotate(b, (this.random() < 0.5 ? -1 : 1) * 0.26); b.idle = 0; }
            }
        }
        rotate(b, a) {
            const c = Math.cos(a), s = Math.sin(a), vx = b.vx * c - b.vy * s, vy = b.vx * s + b.vy * c;
            b.vx = vx; b.vy = vy; this.normalize(b);
        }
        normalize(b) {
            const speed = this.speed, m = Math.hypot(b.vx, b.vy) || 1;
            b.vx = b.vx / m * speed; b.vy = b.vy / m * speed;
            if (Math.abs(b.vy) < speed * MIN_VERT) {
                b.vy = (b.vy < 0 || (b.vy === 0 && b.y > H / 2) ? -1 : 1) * speed * MIN_VERT;
                b.vx = Math.sign(b.vx || 1) * Math.sqrt(speed * speed - b.vy * b.vy);
            }
        }
        collideBall(b, speed) {
            // Parois et plafond
            if (b.x < L + BALL_R) { b.x = L + BALL_R; if (b.vx < 0) { b.vx = -b.vx; this.normalize(b); this.emit('paroi', { x: b.x, y: b.y }); } }
            if (b.x > R - BALL_R) { b.x = R - BALL_R; if (b.vx > 0) { b.vx = -b.vx; this.normalize(b); this.emit('paroi', { x: b.x, y: b.y }); } }
            if (b.y < TOP + BALL_R) {
                b.y = TOP + BALL_R;
                if (b.vy < 0) {
                    b.vy = -b.vy; this.normalize(b);
                    // Percée : la charge a traversé tout le glacier jusqu'à sa masse. C'est LE geste
                    // expert du genre (passer derrière le mur), il est payé une fois par renvoi.
                    if (this.perceeArmed) {
                        this.perceeArmed = false; this.stats.percees++;
                        const pts = Math.round(150 * this.strateMult());
                        this.score += pts; this.emit('percee', { x: b.x, y: b.y, pts });
                    } else this.emit('plafond', { x: b.x, y: b.y });
                }
            }
            // Glacier
            this.collideBlocks(b);
            if (!this.balls.includes(b)) return;
            // Buggy
            const p = this.paddle;
            if (b.vy > 0 && b.y + BALL_R >= PY && b.y - BALL_R <= PY + PH * 0.6 && Math.abs(b.x - p.x) <= p.w / 2 + BALL_R * 0.8) {
                const off = clamp((b.x - p.x) / (p.w / 2 + BALL_R * 0.5), -1, 1);
                const english = clamp(p.vx / 1500, -1, 1) * 8 * Math.PI / 180;
                const ang = clamp(off * MAX_ANGLE + english, -1.16, 1.16);
                b.vx = Math.sin(ang) * speed; b.vy = -Math.cos(ang) * speed; b.y = PY - BALL_R;
                b.idle = 0;
                if (this.volley > this.stats.bestVolley) this.stats.bestVolley = this.volley;
                this.volley = 0; this.perceeArmed = true;
                this.emit('buggy', { x: b.x, y: PY, off });
                return;
            }
            // Barrière thermique : sauve UNE charge qui passe sous le buggy.
            if (b.y > PY + PH + 4 && b.vy > 0 && this.fx.barriere > 0) {
                this.fx.barriere = 0; this.stats.saves++;
                b.vy = -Math.abs(b.vy); b.y = PY + PH + 4; this.normalize(b);
                this.emit('sauvetage', { x: b.x, y: b.y });
                return;
            }
            if (b.y > H + BALL_R * 2) this.loseBall(b);
        }
        collideBlocks(b) {
            // Rangées candidates : la rangée k couvre [rowTop(k), rowTop(k) + RH], donc celle qui
            // contient y est k = ⌈(ORIGIN + descent − y) / RH⌉, et on regarde ses deux voisines.
            // (Un ⌊ ⌋ ici décalait la recherche d'une rangée : la charge entrait de 7 px dans la
            // glace par en dessous avant d'être vue — trouvé par le test anti-traversée.)
            // Jusqu'à trois contacts résolus par sous-pas : à la jointure de deux blocs, ne traiter
            // que le plus proche laissait la charge engagée de quelques dixièmes dans le voisin.
            const pierce = this.fx.chauffe > 0, touches = new Set();
            let frappe = false;
            for (let iter = 0; iter < 3; iter++) {
                const kMid = Math.ceil((ORIGIN + this.descent - b.y) / RH);
                const c0 = Math.max(0, Math.floor((b.x - BALL_R - L) / CW)), c1 = Math.min(COLS - 1, Math.floor((b.x + BALL_R - L) / CW));
                let best = null, bestD = Infinity;
                for (let k = kMid - 1; k <= kMid + 1; k++) for (let c = c0; c <= c1; c++) {
                    const blk = this.blocks.get(k + ':' + c); if (!blk) continue;
                    const r = this.blockRect(blk);
                    const cx = clamp(b.x, r.x, r.x + r.w), cy = clamp(b.y, r.y, r.y + r.h);
                    const d2 = (b.x - cx) ** 2 + (b.y - cy) ** 2;
                    if (d2 > BALL_R * BALL_R - 1e-6) continue;
                    if (pierce && blk.type !== 'roche') { this.hitBlock(blk, 99, 'charge'); b.idle = 0; continue; }
                    if (d2 < bestD) { bestD = d2; best = { blk, r, cx, cy }; }
                }
                if (!best) return;
                const { blk, r } = best;
                let nx = b.x - best.cx, ny = b.y - best.cy;
                const d = Math.hypot(nx, ny);
                if (d < 1e-6) {
                    // Centre dans le bloc (ne devrait pas arriver au pas de 1/120 s) : on sort par la
                    // face la plus proche.
                    const pen = [[b.x - r.x, -1, 0], [r.x + r.w - b.x, 1, 0], [b.y - r.y, 0, -1], [r.y + r.h - b.y, 0, 1]].sort((a, z) => a[0] - z[0])[0];
                    nx = pen[1]; ny = pen[2];
                    if (nx) b.x = (nx < 0 ? r.x : r.x + r.w) + nx * (BALL_R + 0.01);
                    else b.y = (ny < 0 ? r.y : r.y + r.h) + ny * (BALL_R + 0.01);
                } else {
                    nx /= d; ny /= d;
                    b.x = best.cx + nx * (BALL_R + 0.01); b.y = best.cy + ny * (BALL_R + 0.01);
                }
                const dot = b.vx * nx + b.vy * ny;
                if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
                this.normalize(b);
                if (touches.has(blk.id)) continue;
                touches.add(blk.id);
                if (blk.type === 'roche') { this.emit('roche', { x: b.x, y: b.y }); continue; }
                // Un seul bloc endommagé par contact : le second bloc d'une jointure ne fait que
                // repousser la charge (sinon une jointure casserait deux blocs pour un seul coup).
                if (frappe) continue;
                frappe = true; b.idle = 0;
                this.hitsSinceServe++;
                this.hitBlock(blk, 1, 'charge');
            }
        }
        hitBlock(blk, dmg, source) {
            if (!this.blocks.has(blk.k + ':' + blk.col)) return;
            if (blk.type === 'roche' && source !== 'explosion') return;
            const r = this.blockRect(blk);
            blk.hp -= dmg;
            if (blk.hp > 0) { this.emit('coup', { id: blk.id, x: r.x + r.w / 2, y: r.y + r.h / 2, bloc: blk.type, hp: blk.hp, volley: this.volley }); return; }
            this.breakBlock(blk, source);
        }
        strateMult() { return 1 + 0.15 * (this.strate - 1); }
        volleyMult() { return Math.min(3, 1 + 0.1 * this.volley); }
        breakBlock(blk, source) {
            const key = blk.k + ':' + blk.col; if (!this.blocks.has(key)) return;
            this.blocks.delete(key);
            const r = this.blockRect(blk), x = r.x + r.w / 2, y = r.y + r.h / 2;
            // Les tirs de découpe ne font pas monter la volée : ils sont faciles, la volée paie
            // ce que la charge fait seule derrière le mur.
            const mult = source === 'laser' ? 1 : this.volleyMult();
            const pts = Math.round(VALEUR[blk.type] * mult * this.strateMult());
            this.score += pts; this.stats.broken++;
            if (source !== 'laser') { this.volley++; if (this.volley > this.stats.bestVolley) this.stats.bestVolley = this.volley; }
            this.emit('casse', { id: blk.id, x, y, bloc: blk.type, pts, mult, volley: this.volley, variant: blk.variant });
            // Débris à récupérer
            const chance = { givre: 0.1, glace: 0.18, ancienne: 0.3, chromium: 1, isotope: 0, roche: 0 }[blk.type];
            if (this.random() < chance) {
                const kind = blk.type === 'chromium' ? 'chromium' : 'glace';
                this.fragments.push({ id: this.nextId++, kind, x, y, vx: (this.random() - 0.5) * 50, vy: 60 + this.random() * 50 });
            }
            if (blk.loot) { this.capsules.push({ id: this.nextId++, kind: blk.loot, x, y, vy: 135 }); this.emit('libere', { kind: blk.loot, x, y }); }
            if (blk.type === 'isotope') this.explode(blk);
            if (this.blocks.size === 0 && this.state === 'playing') {
                this.stats.clears++;
                const bonus = Math.round(1000 * this.strateMult());
                this.score += bonus; this.emit('degage', { pts: bonus });
            }
        }
        explode(blk) {
            this.stats.explosions++;
            const r = this.blockRect(blk);
            this.emit('explosion', { x: r.x + r.w / 2, y: r.y + r.h / 2 });
            // Rayon d'une case : 2 points de dégâts aux huit voisins, roche comprise. Une autre
            // poche touchée explose à son tour : c'est la réaction en chaîne du jeu.
            for (let dk = -1; dk <= 1; dk++) for (let dc = -1; dc <= 1; dc++) {
                if (!dk && !dc) continue;
                const n = this.blocks.get((blk.k + dk) + ':' + (blk.col + dc));
                if (!n) continue;
                if (n.type === 'roche') this.breakBlock(n, 'explosion');
                else this.hitBlock(n, 2, 'explosion');
            }
        }
        loseBall(b) {
            this.balls.splice(this.balls.indexOf(b), 1);
            if (this.balls.length) { this.emit('perte_partielle', { x: b.x }); return; }
            this.lives--; this.stats.lost++;
            if (this.volley > this.stats.bestVolley) this.stats.bestVolley = this.volley;
            for (const k of ['chauffe', 'large', 'tailleray', 'froidvif']) this.fx[k] = 0;
            this.lasers = [];
            this.emit('perte', { x: b.x, lives: this.lives });
            if (this.lives <= 0) { this.over('charges'); return; }
            this.serve();
        }

        // ---- Tirs, bonus et débris ----
        moveLasers(dt) {
            if (this.fx.tailleray > 0 && !this.docked) {
                this.laserCooldown -= dt;
                if (this.laserCooldown <= 0) {
                    this.laserCooldown = 0.32;
                    const p = this.paddle;
                    for (const s of [-1, 1]) this.lasers.push({ x: p.x + s * p.w * 0.34, y: PY - 6 });
                    this.emit('laser', { x: p.x });
                }
            }
            for (const l of [...this.lasers]) {
                const y0 = l.y; l.y -= 900 * dt;
                let hit = false;
                const col = Math.floor((l.x - L) / CW);
                if (col >= 0 && col < COLS) {
                    // Premier bloc rencontré entre l'ancienne et la nouvelle position (balayage).
                    let cible = null, cibleY = -Infinity;
                    for (const blk of this.blocks.values()) {
                        if (blk.col !== col) continue;
                        const r = this.blockRect(blk);
                        if (l.x < r.x || l.x > r.x + r.w) continue;
                        const bottom = r.y + r.h;
                        if (bottom >= l.y && r.y <= y0 && bottom > cibleY) { cible = blk; cibleY = bottom; }
                    }
                    if (cible) { hit = true; this.hitBlock(cible, 1, 'laser'); this.emit('impact', { x: l.x, y: cibleY, bloc: cible.type }); }
                }
                if (hit || l.y < TOP) this.lasers.splice(this.lasers.indexOf(l), 1);
            }
        }
        catches(x, y, half) {
            const p = this.paddle;
            return y + half >= PY && y - half <= PY + PH && Math.abs(x - p.x) <= p.w / 2 + half;
        }
        moveFalling(dt) {
            for (const c of [...this.capsules]) {
                c.y += c.vy * dt;
                if (this.catches(c.x, c.y, 13)) { this.capsules.splice(this.capsules.indexOf(c), 1); this.applyBonus(c.kind, c.x); }
                else if (c.y > H + 20) this.capsules.splice(this.capsules.indexOf(c), 1);
            }
            for (const f of [...this.fragments]) {
                f.vy += 70 * dt; f.x = clamp(f.x + f.vx * dt, L + 6, R - 6); f.y += f.vy * dt;
                if (this.catches(f.x, f.y, 9)) {
                    this.fragments.splice(this.fragments.indexOf(f), 1);
                    const pts = Math.round(FRAGMENT[f.kind] * this.strateMult());
                    this.score += pts; this.stats.fragments++;
                    this.emit('recolte', { kind: f.kind, x: f.x, y: PY, pts });
                } else if (f.y > H + 20) this.fragments.splice(this.fragments.indexOf(f), 1);
            }
        }
        applyBonus(kind, x) {
            this.stats.bonus++;
            const pts = Math.round(25 * this.strateMult());
            this.score += pts;
            if (kind === 'multi') {
                if (this.docked) this.launch();
                const copies = [];
                for (const b of this.balls) for (const a of [-0.42, 0.42]) {
                    if (this.balls.length + copies.length >= MAX_BALLS) break;
                    const c = { id: this.nextId++, x: b.x, y: b.y, vx: b.vx, vy: b.vy, idle: 0 };
                    this.rotate(c, a); copies.push(c);
                }
                this.balls.push(...copies);
            } else if (kind === 'thermique') this.fx.barriere = 1;
            else if (kind === 'vie') this.lives = Math.min(MAX_LIVES, this.lives + 1);
            else this.fx[kind] = DUREE[kind];
            if (kind === 'froidvif') for (const b of this.balls) this.normalize(b);
            this.emit('bonus', { kind, x, y: PY, nom: BONUS[kind].nom, effet: BONUS[kind].effet, pts });
        }
        over(cause) {
            if (this.state !== 'playing') return;
            this.state = 'over'; this.cause = cause;
            if (this.volley > this.stats.bestVolley) this.stats.bestVolley = this.volley;
            this.emit('over', { cause });
        }
    }

    return {
        Game, clamp, seeded, strateOf, GLACIER,
        W, H, L, R, TOP, COLS, CW, RH, BLOCK_GAP, PY, PH, PW, PW_LARGE, DANGER_Y, BALL_R, INIT_ROWS, ROWS_PER_STRATE,
        MAX_BALLS, MAX_LIVES, AUTO_LAUNCH, MIN_VERT, MAX_ANGLE, VALEUR, PV, BONUS, DUREE, FRAGMENT, STRATES, NOMS_BLOC
    };
});

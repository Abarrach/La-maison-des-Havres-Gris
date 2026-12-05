/* Brise-Glace : rendu canvas. Ne décide de rien : il lit le moteur et réagit à ses événements.
 *
 * Tout est dessiné en procédural (décor, glace, buggy, effets) et mis en cache par échelle :
 * le décor et les sprites de blocs ne sont recalculés qu'au redimensionnement. Les icônes de
 * bonus sont celles du jeu (jeux/img/brise_glace/), avec un repli dessiné si elles manquent.
 *
 * Doctrine du hub (cf. README, Orni Flap) : l'écran ne tremble QUE quand la précision n'a plus
 * d'importance (charge perdue, fin de partie). Tout le reste reçoit un retour qui ne déplace
 * rien : éclat, flash du bloc, particules, texte flottant.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./brise_glace_engine.js'));
    else root.BriseGlaceView = factory(root.BriseGlace);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (E) {
    'use strict';
    const { W, H, L, R, TOP, PY, PH, DANGER_Y, BALL_R, clamp } = E;
    const TAU = Math.PI * 2;
    const ease = t => 1 - (1 - t) * (1 - t);
    const COULEURS = {
        givre: ['#f4fbff', '#d6eefa', '#b8e0f3'], glace: ['#cfeaf7', '#8fc8e6', '#5fa6cf'],
        ancienne: ['#7fb7e0', '#3f7fb8', '#2a5f94'], chromium: ['#e8b860', '#c9a36a', '#8d6a3d', '#6b6f75'],
        isotope: ['#c8fff0', '#4fe0c0', '#e8fff8'], roche: ['#5a5e63', '#3c4046', '#8a8f96']
    };
    const TEINTE_BONUS = { multi: '#7fe0d0', chauffe: '#ff9a4a', large: '#d9dee4', tailleray: '#ff6a48', thermique: '#9fd3ee', froidvif: '#b8a6ff', vie: '#e8f6ff' };
    const LETTRE_BONUS = { multi: '×3', chauffe: '🔥', large: '⟷', tailleray: '⇡', thermique: '▁', froidvif: '◔', vie: '+1' };

    function roundRect(ctx, x, y, w, h, r) {
        r = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }
    const iconeOk = img => !!(img && img.complete && img.naturalWidth);

    // ---- Images peintes (img/brise_glace/) ----
    // Les blocs restent dessinés par le code : une planche peinte a été essayée le 2026-12-04 et
    // écartée (moins nette, moins « Arkanoid » que les tuiles codées).
    // Buggy : 640 × 172, vu de l'arrière. `haut`/`bas` = haut de la carrosserie (sans les pots)
    // et bas des chenilles ; `coupes` = découpe en 5 tranches : chenilles+feux | panneau | vitre
    // et grille | panneau | feux+chenilles. Seuls les deux panneaux s'étirent (bonus Chenilles).
    const BUGGY = { w: 640, h: 172, haut: 24.8, bas: 170.7, coupes: [187.6, 263.5, 375.8, 451.8],
        feux: [152.9, 486.4], feuY: 82.2, vitre: [319.7, 55.8], pots: [200.8, 438.5], chenilles: [[3, 128], [512, 637]], chenilleY: [51, 170] };
    // Lueurs de la charge sur les parois : rayon de la lumière, force globale, part de lumière
    // gardée dans le vide (0 = seulement les parois), courbe du masque (> 1 = relief plus marqué).
    const RELIEF = { rayon: 300, force: 0.9, fond: 0.1, gamma: 0.8 };

    // Fissures : une série par coup encaissé, depuis un même point d'impact (stable pour ce bloc).
    function fissures(ctx, rnd, hp, maxHp, w, h) {
        if (!(hp < maxHp && maxHp !== Infinity)) return;
        const ix = w * (0.3 + rnd() * 0.4), iy = h * (0.3 + rnd() * 0.4);
        const n = (maxHp - hp) * 4;
        for (let i = 0; i < n; i++) {
            let a = (i / n) * TAU + rnd() * 0.6, x = ix, y = iy;
            ctx.beginPath(); ctx.moveTo(x, y);
            const len = 8 + rnd() * (w * 0.4);
            for (let s = 0; s < 4; s++) { a += (rnd() - 0.5) * 0.8; x += Math.cos(a) * len / 4; y += Math.sin(a) * len / 4; ctx.lineTo(x, y); }
            ctx.strokeStyle = 'rgba(0,20,40,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.7; ctx.stroke();
        }
        const sg = ctx.createRadialGradient(ix, iy, 0, ix, iy, 9);
        sg.addColorStop(0, 'rgba(255,255,255,0.7)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg; ctx.fillRect(ix - 9, iy - 9, 18, 18);
    }

    // ---- Sprite d'un bloc (dessiné une fois par type × PV × variante × échelle) ----
    function dessineBloc(ctx, type, hp, maxHp, variant, w, h) {
        const rnd = E.seeded(1000 + variant * 97 + (type.length * 13));
        ctx.save();
        roundRect(ctx, 0.5, 0.5, w - 1, h - 1, 3.5);
        ctx.save(); ctx.clip();
        if (type === 'givre' || type === 'glace' || type === 'ancienne') {
            const pal = {
                givre: ['#f2fbff', '#cfeaf8', '#a9d4ec'],
                glace: ['#c4e5f6', '#78b6dc', '#4a8dbb'],
                ancienne: ['#6fa9d8', '#2f6aa6', '#183f6d']
            }[type];
            const g = ctx.createLinearGradient(0, 0, w * 0.7, h * 1.4);
            g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[1]); g.addColorStop(1, pal[2]);
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
            // Profondeur : cœur plus sombre, lumière qui entre par le haut à gauche.
            const rg = ctx.createRadialGradient(w * 0.25, h * 0.1, 1, w * 0.4, h * 0.4, w * 0.75);
            rg.addColorStop(0, 'rgba(255,255,255,0.45)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.06)'); rg.addColorStop(1, 'rgba(0,20,45,0.18)');
            ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
            // Facettes : plans de clivage, plus nombreux dans la glace ancienne.
            const nf = type === 'ancienne' ? 4 : 3;
            for (let i = 0; i < nf; i++) {
                const x0 = rnd() * w, x1 = x0 + (rnd() - 0.5) * w * 0.9;
                ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x1, h); ctx.lineTo(x1 + 6 + rnd() * 10, h); ctx.closePath();
                ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,30,60,0.10)'; ctx.fill();
                ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x1, h);
                ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 0.7; ctx.stroke();
            }
            // Bulles d'air prisonnières
            const nb = type === 'ancienne' ? 7 : type === 'glace' ? 4 : 2;
            for (let i = 0; i < nb; i++) {
                ctx.beginPath(); ctx.arc(4 + rnd() * (w - 8), 4 + rnd() * (h - 8), 0.6 + rnd() * 1.4, 0, TAU);
                ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.6; ctx.stroke();
            }
            if (type === 'givre') {
                // Givre : congère poudreuse sur le dessus.
                ctx.fillStyle = 'rgba(255,255,255,0.85)';
                ctx.beginPath(); ctx.moveTo(0, 0);
                for (let x = 0; x <= w; x += 6) ctx.lineTo(x, 2.5 + Math.sin(x * 0.7 + variant) * 1.6 + rnd() * 1.5);
                ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
                for (let i = 0; i < 10; i++) { ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + rnd() * 0.4) + ')'; ctx.fillRect(rnd() * w, rnd() * h, 1, 1); }
            }
        } else if (type === 'chromium' || type === 'roche') {
            const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
            g.addColorStop(0, type === 'roche' ? '#4b5057' : '#555a61'); g.addColorStop(1, type === 'roche' ? '#1f2227' : '#2a2d33');
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
            // Facettes anguleuses de la roche
            for (let i = 0; i < 5; i++) {
                ctx.beginPath(); const x = rnd() * w, y = rnd() * h;
                ctx.moveTo(x, y); ctx.lineTo(x + 6 + rnd() * 14, y + (rnd() - 0.5) * 10); ctx.lineTo(x + rnd() * 8, y + 5 + rnd() * 8); ctx.closePath();
                ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.18)'; ctx.fill();
            }
            for (let i = 0; i < 26; i++) { ctx.fillStyle = 'rgba(255,255,255,' + (0.04 + rnd() * 0.1) + ')'; ctx.fillRect(rnd() * w, rnd() * h, 1, 1); }
            if (type === 'chromium') {
                // Veine de chromium : bande métallique dorée, avec son reflet.
                const y0 = h * (0.3 + rnd() * 0.3);
                const vg = ctx.createLinearGradient(0, y0 - 6, 0, y0 + 6);
                vg.addColorStop(0, '#7a5428'); vg.addColorStop(0.45, '#f3cf86'); vg.addColorStop(0.6, '#c88f45'); vg.addColorStop(1, '#5b3d1d');
                ctx.beginPath(); ctx.moveTo(-2, y0 - 2);
                ctx.bezierCurveTo(w * 0.3, y0 - 8, w * 0.6, y0 + 6, w + 2, y0 - 3);
                ctx.lineTo(w + 2, y0 + 4); ctx.bezierCurveTo(w * 0.6, y0 + 12, w * 0.3, y0 - 1, -2, y0 + 5); ctx.closePath();
                ctx.fillStyle = vg; ctx.fill();
                ctx.beginPath(); ctx.moveTo(2, y0); ctx.bezierCurveTo(w * 0.3, y0 - 5.5, w * 0.6, y0 + 7, w - 2, y0 - 0.5);
                ctx.strokeStyle = 'rgba(255,245,210,0.75)'; ctx.lineWidth = 0.9; ctx.stroke();
                for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(255,214,140,0.8)'; ctx.fillRect(rnd() * w, y0 - 8 + rnd() * 16, 1.2, 1.2); }
            }
            // Poudre de givre sur l'arête du dessus
            ctx.fillStyle = 'rgba(225,242,252,0.75)';
            ctx.beginPath(); ctx.moveTo(0, 0); for (let x = 0; x <= w; x += 5) ctx.lineTo(x, 1.5 + rnd() * 2.2); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
        } else if (type === 'isotope') {
            const g = ctx.createLinearGradient(0, 0, 0, h);
            g.addColorStop(0, '#1a3b38'); g.addColorStop(1, '#0a1716');
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
            // Cartouche de carburant à isotopes, vue en coupe à travers la glace
            const cw = w * 0.62, ch = h * 0.52, cx = (w - cw) / 2, cy = (h - ch) / 2;
            const cg = ctx.createLinearGradient(0, cy, 0, cy + ch);
            cg.addColorStop(0, '#e6fff8'); cg.addColorStop(0.35, '#6ff0d0'); cg.addColorStop(1, '#1d8f7a');
            roundRect(ctx, cx, cy, cw, ch, ch / 2); ctx.fillStyle = cg; ctx.fill();
            ctx.strokeStyle = 'rgba(220,255,245,0.7)'; ctx.lineWidth = 0.8; ctx.stroke();
            for (const sx of [cx + cw * 0.22, cx + cw * 0.5, cx + cw * 0.78]) { ctx.beginPath(); ctx.moveTo(sx, cy + 1); ctx.lineTo(sx, cy + ch - 1); ctx.strokeStyle = 'rgba(10,60,50,0.55)'; ctx.stroke(); }
            ctx.fillStyle = '#9aa3a8'; ctx.fillRect(cx - 4, h / 2 - 3, 4, 6); ctx.fillRect(cx + cw, h / 2 - 3, 4, 6);
        }
        ctx.restore();
        // Arêtes : lumière en haut à gauche, ombre en bas à droite.
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(3, 1); ctx.lineTo(w - 3, 1); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(1, 3); ctx.lineTo(1, h - 3); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(3, h - 1); ctx.lineTo(w - 3, h - 1); ctx.strokeStyle = 'rgba(5,20,35,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w - 1, 3); ctx.lineTo(w - 1, h - 3); ctx.strokeStyle = 'rgba(5,20,35,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
        fissures(ctx, rnd, hp, maxHp, w, h);
        ctx.restore();
    }

    class View {
        constructor(canvas, icons = {}, opts = {}) {
            this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.icons = icons || {};
            this.makeCanvas = opts.makeCanvas || (() => document.createElement('canvas'));
            this.reduced = opts.reduced != null ? opts.reduced
                : (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
            this.rnd = E.seeded(0xB1CE);
            this.time = 0; this.particles = []; this.texts = []; this.rings = [];
            this.flash = new Map(); this.trails = new Map();
            this.shake = 0; this.whiteFlash = 0; this.redFlash = 0; this.frostFlash = 0;
            this.banner = null; this.squash = 0; this.ballSquash = 0; this.treadPhase = 0; this.lastPaddleX = null;
            this.cache = { scale: 0, blocks: new Map() };
            this.snow = [];
            for (let i = 0; i < 130; i++) this.snow.push(this.flocon(true, i < 100 ? 0 : 1));
            this.wind = 0; this.steamTimer = 0;
        }
        flocon(initial, depth) {
            const r = this.rnd;
            return { x: r() * W, y: initial ? r() * H : -10, depth, r: depth ? 1.6 + r() * 2.2 : 0.5 + r() * 1.2,
                vy: depth ? 55 + r() * 45 : 14 + r() * 26, ph: r() * TAU, a: depth ? 0.55 + r() * 0.3 : 0.25 + r() * 0.45 };
        }

        // ---- Caches (refaits quand l'échelle change) ----
        ensureCache(scale) {
            const fond = iconeOk(this.icons.fond);
            if (this.cache.scale === scale && this.cache.fond === fond) return;
            this.cache = { scale, fond, blocks: new Map() };
            this.cache.bg = this.buildBackground(scale);
            this.cache.ceiling = this.buildCeiling(scale);
            this.cache.ball = this.buildBallSprite(scale, false);
            this.cache.ballHot = this.buildBallSprite(scale, true);
            this.cache.frost = this.buildFrost(scale);
            // Relief du décor qui accroche la lumière de la charge (null si la plateforme ne permet
            // pas de lire les pixels : les lueurs sont alors simplement absentes).
            this.cache.relief = this.buildRelief(iconeOk(this.icons.fond) ? this.icons.fond : this.cache.bg, this.cache.bg.width / 4, this.cache.bg.height / 4);
            if (this.cache.relief) {
                this.cache.lueur = this.makeCanvas();
                this.cache.lueur.width = this.cache.relief.width; this.cache.lueur.height = this.cache.relief.height;
            }
        }
        layer(scale, w = W, h = H) {
            const c = this.makeCanvas(); c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale));
            const ctx = c.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, 0, 0); return { c, ctx };
        }
        buildBackground(scale) {
            const { c, ctx } = this.layer(scale), rnd = E.seeded(77);
            if (iconeOk(this.icons.fond)) {
                // Fond peint (img/brise_glace/fond.webp, même cadrage 3:2 que la scène). Il est déjà
                // sombre au centre : on ne rajoute que la lumière de l'ouverture, en haut, pour que
                // le glacier se détache, et un liseré de neige sous le buggy.
                ctx.drawImage(this.icons.fond, 0, 0, W, H);
                const ciel = ctx.createRadialGradient(W / 2, TOP - 40, 20, W / 2, TOP, 520);
                ciel.addColorStop(0, 'rgba(150,210,245,0.30)'); ciel.addColorStop(0.5, 'rgba(110,180,225,0.08)'); ciel.addColorStop(1, 'rgba(110,180,225,0)');
                ctx.fillStyle = ciel; ctx.fillRect(0, 0, W, H);
                const sol = PY + PH + 6, sg = ctx.createLinearGradient(0, sol - 6, 0, H);
                sg.addColorStop(0, 'rgba(170,205,225,0)'); sg.addColorStop(0.25, 'rgba(170,205,225,0.16)'); sg.addColorStop(1, 'rgba(170,205,225,0.04)');
                ctx.fillStyle = sg; ctx.fillRect(0, sol - 6, W, H - sol + 6);
            } else {
                // Fond de crevasse : la lumière tombe de l'ouverture, tout en haut ; plus on descend,
                // plus le bleu se fait nuit. Le décor reste SOMBRE pour que la glace à briser ressorte.
                const g = ctx.createLinearGradient(0, 0, 0, H);
                g.addColorStop(0, '#2f6484'); g.addColorStop(0.3, '#143a55'); g.addColorStop(0.7, '#0a2032'); g.addColorStop(1, '#050f19');
                ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
                const ciel = ctx.createRadialGradient(W / 2, TOP - 40, 20, W / 2, TOP, 560);
                ciel.addColorStop(0, 'rgba(185,232,252,0.42)'); ciel.addColorStop(0.45, 'rgba(120,190,225,0.12)'); ciel.addColorStop(1, 'rgba(120,190,225,0)');
                ctx.fillStyle = ciel; ctx.fillRect(0, 0, W, H);
                // Bord dentelé d'une paroi : somme de sinus + bruit, calculé une fois et réutilisé
                // pour le remplissage ET le liseré (sinon les deux ne coïncident pas).
                const bord = (inset, amp, seed) => {
                    const pts = [], r = E.seeded(seed);
                    for (let y = -10; y <= H + 10; y += 10) {
                        const j = Math.sin(y * 0.013 + seed) * amp + Math.sin(y * 0.047 + seed * 2) * amp * 0.45 + (r() - 0.5) * amp * 0.22 + (y / H) * amp * 1.2;
                        pts.push([inset + j, y]);
                    }
                    return pts;
                };
                // Quatre plans de parois, du plus lointain (brume claire) au plus proche (nuit).
                const plans = [
                    { inset: 330, amp: 34, col: '#2a5a78', rim: 0.20, haze: 0.0 },
                    { inset: 250, amp: 40, col: '#1b4563', rim: 0.22, haze: 0.0 },
                    { inset: 160, amp: 46, col: '#11304a', rim: 0.26, haze: 0.0 },
                    { inset: 70, amp: 40, col: '#081b2b', rim: 0.32, haze: 0.0 }
                ];
                plans.forEach((p, i) => {
                    for (const side of [-1, 1]) {
                        const pts = bord(p.inset, p.amp, 11 + i * 7 + (side > 0 ? 3 : 0)).map(([x, y]) => [side < 0 ? x : W - x, y]);
                        ctx.beginPath(); ctx.moveTo(side < 0 ? 0 : W, -10);
                        for (const [x, y] of pts) ctx.lineTo(x, y);
                        ctx.lineTo(side < 0 ? 0 : W, H + 10); ctx.closePath();
                        const lg = ctx.createLinearGradient(0, 0, 0, H);
                        lg.addColorStop(0, shade(p.col, 0.35)); lg.addColorStop(0.5, p.col); lg.addColorStop(1, shade(p.col, -0.45));
                        ctx.fillStyle = lg; ctx.fill();
                        ctx.save(); ctx.clip();
                        // Colonnes de glace verticales
                        for (let k = 0; k < 34; k++) {
                            const x = side < 0 ? rnd() * (p.inset + 60) : W - rnd() * (p.inset + 60);
                            const y0 = rnd() * H * 0.3;
                            const sg = ctx.createLinearGradient(0, y0, 0, H);
                            const clair = rnd() < 0.55;
                            sg.addColorStop(0, clair ? 'rgba(190,235,255,0.10)' : 'rgba(0,10,20,0.22)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
                            ctx.fillStyle = sg; ctx.fillRect(x, y0, 1 + rnd() * 5, H - y0);
                        }
                        // Le haut des parois prend la lumière de l'ouverture
                        const top = ctx.createLinearGradient(0, 0, 0, H * 0.45);
                        top.addColorStop(0, 'rgba(190,235,255,' + (0.22 - i * 0.04) + ')'); top.addColorStop(1, 'rgba(190,235,255,0)');
                        ctx.fillStyle = top; ctx.fillRect(0, 0, W, H * 0.45);
                        ctx.restore();
                        // Liseré lumineux sur l'arête, côté vide
                        ctx.beginPath(); pts.forEach(([x, y], n) => n ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
                        const rg = ctx.createLinearGradient(0, 0, 0, H);
                        rg.addColorStop(0, 'rgba(200,240,255,' + p.rim + ')'); rg.addColorStop(1, 'rgba(200,240,255,' + (p.rim * 0.25) + ')');
                        ctx.strokeStyle = rg; ctx.lineWidth = 1.3; ctx.stroke();
                    }
                    // Brume entre deux plans : la profondeur se lit à la perte de contraste.
                    const brume = ctx.createLinearGradient(0, H * 0.35, 0, H);
                    brume.addColorStop(0, 'rgba(110,170,205,0)'); brume.addColorStop(1, 'rgba(110,170,205,' + (0.05 + 0.015 * (3 - i)) + ')');
                    ctx.fillStyle = brume; ctx.fillRect(0, H * 0.35, W, H * 0.65);
                });
                // Rais de lumière : doux, larges, à peine visibles (une présence, pas des formes).
                ctx.globalCompositeOperation = 'lighter';
                for (let i = 0; i < 5; i++) {
                    const x = 300 + i * 95 + rnd() * 40, w0 = 20 + rnd() * 30, dx = 80 + rnd() * 60;
                    for (const k of [1, 0.6, 0.35]) {
                        const rg = ctx.createLinearGradient(0, TOP, 0, H * 0.8);
                        rg.addColorStop(0, 'rgba(190,235,255,' + (0.035 * k) + ')'); rg.addColorStop(1, 'rgba(190,235,255,0)');
                        ctx.beginPath(); ctx.moveTo(x - w0 * k * 1.5, TOP); ctx.lineTo(x + w0 * k * 1.5, TOP);
                        ctx.lineTo(x + dx + w0 * 3 * k, H * 0.8); ctx.lineTo(x + dx - w0 * 3 * k, H * 0.8); ctx.closePath();
                        ctx.fillStyle = rg; ctx.fill();
                    }
                }
                ctx.globalCompositeOperation = 'source-over';
                // Sol de neige tassée où roule le buggy, avec ses traces de chenilles.
                const sol = PY + PH + 2;
                const pts = [];
                for (let x = -20; x <= W + 20; x += 20) pts.push([x, sol + Math.sin(x * 0.027) * 2.2 + rnd() * 1.5]);
                ctx.beginPath(); ctx.moveTo(-20, H); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(W + 20, H); ctx.closePath();
                const sg = ctx.createLinearGradient(0, sol, 0, H);
                sg.addColorStop(0, '#b7d2e0'); sg.addColorStop(0.25, '#6f93a8'); sg.addColorStop(1, '#233a4b');
                ctx.fillStyle = sg; ctx.fill();
                ctx.beginPath(); pts.forEach(([x, y], n) => n ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
                ctx.strokeStyle = 'rgba(235,250,255,0.75)'; ctx.lineWidth = 1.2; ctx.stroke();
                for (const dy of [11, 24]) {
                    ctx.fillStyle = 'rgba(20,45,65,0.35)'; ctx.fillRect(0, sol + dy - 1.5, W, 3);
                    for (let x = 0; x < W; x += 7) { ctx.fillStyle = 'rgba(20,45,65,0.28)'; ctx.fillRect(x, sol + dy - 3, 2.5, 6); }
                }
                for (let i = 0; i < 140; i++) { ctx.fillStyle = 'rgba(255,255,255,' + (0.15 + rnd() * 0.5) + ')'; ctx.fillRect(rnd() * W, sol + 3 + rnd() * (H - sol), 1, 1); }
            }
            // Parois de la crevasse (bords du terrain de jeu)
            for (const [x0, x1] of [[0, L], [R, W]]) {
                const dedans = x0 === 0;
                const pg = ctx.createLinearGradient(x0, 0, x1, 0);
                pg.addColorStop(dedans ? 0 : 1, '#040c14'); pg.addColorStop(dedans ? 1 : 0, '#244e6a');
                ctx.fillStyle = pg; ctx.fillRect(x0, 0, x1 - x0, H);
                ctx.beginPath(); ctx.moveTo(dedans ? L - 0.5 : R + 0.5, TOP); ctx.lineTo(dedans ? L - 0.5 : R + 0.5, H);
                ctx.strokeStyle = 'rgba(190,235,255,0.45)'; ctx.lineWidth = 1; ctx.stroke();
                for (let i = 0; i < 14; i++) { ctx.fillStyle = 'rgba(200,240,255,0.10)'; ctx.fillRect(x0 + rnd() * (x1 - x0), rnd() * H, 1, 8 + rnd() * 30); }
            }
            // Vignettage
            const v = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.3, W / 2, H * 0.5, W * 0.7);
            v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,6,12,0.6)');
            ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
            return c;
        }
        // Masque de relief, au quart de la résolution (le lissage de l'agrandissement gomme le grain
        // de compression de l'image, que la courbe du masque amplifiait dans le noir) : alpha = luminosité du décor. Les parois de glace
        // (texturées, claires) renverront beaucoup de lumière, le vide noir du centre presque rien —
        // c'est ce qui donne l'impression que la charge se reflète sur les parois, et pas un halo
        // plaqué sur tout l'écran. Calculé sur l'image de la caverne SEULE : sur le décor composé,
        // la lumière de l'ouverture et le vignettage inversaient tout (le vide central sortait plus
        // « réfléchissant » que les parois). Seuil au 99,5e centile : indépendant de l'image fournie.
        buildRelief(src, w0, h0) {
            try {
                const w = Math.max(1, Math.round(w0)), h = Math.max(1, Math.round(h0));
                const c = this.makeCanvas(); c.width = w; c.height = h;
                const x = c.getContext('2d');
                // Léger flou (ignoré sans erreur là où ctx.filter n'existe pas) : adoucit le grain.
                x.filter = 'blur(1.5px)'; x.drawImage(src, 0, 0, w, h); x.filter = 'none';
                const img = x.getImageData(0, 0, w, h), d = img && img.data;
                if (!d || d.length < w * h * 4) return null;
                const lu = i => (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
                const hist = new Uint32Array(256);
                for (let i = 0; i < d.length; i += 4) hist[lu(i)]++;
                // Plancher au 80e centile : le vide (la majorité de l'image) et ses blocs de
                // compression tombent à 0 et ne gardent que la base, lisse ; plafond au 99,5e centile.
                let n = 0, lmin = -1, lmax = 255;
                for (let l = 0; l < 256; l++) {
                    n += hist[l];
                    if (lmin < 0 && n >= w * h * 0.8) lmin = l;
                    if (n >= w * h * 0.995) { lmax = Math.max(lmin + 8, l); break; }
                }
                // Les bandes de paroi du terrain (hors L…R) prennent toujours la lumière : la charge
                // qui rebondit sur un bord l'éclaire franchement.
                const xL = L * w / W, xR = R * w / W;
                for (let i = 0, p = 0; i < d.length; i += 4, p++) {
                    const v = clamp((lu(i) - lmin) / (lmax - lmin), 0, 1), px = p % w;
                    let a = RELIEF.fond + (1 - RELIEF.fond) * Math.pow(v, RELIEF.gamma);
                    if (px < xL || px > xR) a = Math.max(a, 0.8);
                    d[i + 3] = Math.round(255 * a);
                    d[i] = d[i + 1] = d[i + 2] = 255;
                }
                x.putImageData(img, 0, 0);
                return c;
            } catch (e) { return null; }
        }
        buildCeiling(scale) {
            // Masse du glacier au-dessus du terrain : bleu dense, strates, liseré lumineux, stalactites.
            const h = TOP + 30, { c, ctx } = this.layer(scale, W, h), rnd = E.seeded(91);
            const bas = [];
            for (let x = 0; x <= W; x += 8) bas.push([x, TOP + (rnd() - 0.5) * 1.5]);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); for (let i = bas.length - 1; i >= 0; i--) ctx.lineTo(bas[i][0], bas[i][1]); ctx.closePath();
            const g = ctx.createLinearGradient(0, 0, 0, TOP);
            g.addColorStop(0, '#3b6f90'); g.addColorStop(0.55, '#24506f'); g.addColorStop(0.9, '#1a4260'); g.addColorStop(1, '#4f87aa');
            ctx.fillStyle = g; ctx.fill();
            ctx.save(); ctx.clip();
            // Strates de glace, légèrement ondulées
            for (let i = 0; i < 11; i++) {
                const y = 6 + i * 7.5 + rnd() * 3;
                ctx.beginPath(); ctx.moveTo(0, y);
                for (let x = 0; x <= W; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.008 + i * 1.7) * 3.5 + (rnd() - 0.5) * 1.2);
                ctx.strokeStyle = i % 3 === 0 ? 'rgba(200,240,255,0.16)' : 'rgba(5,25,45,0.22)'; ctx.lineWidth = 0.8 + rnd() * 2.2; ctx.stroke();
            }
            // Bulles et graviers pris dans la masse
            for (let i = 0; i < 60; i++) {
                ctx.beginPath(); ctx.arc(rnd() * W, 6 + rnd() * (TOP - 12), 0.5 + rnd() * 1.6, 0, TAU);
                ctx.fillStyle = rnd() < 0.6 ? 'rgba(220,245,255,0.25)' : 'rgba(5,20,35,0.35)'; ctx.fill();
            }
            // Reflets obliques dans la masse
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 7; i++) {
                const x = rnd() * W;
                const rg = ctx.createLinearGradient(x, 0, x + 60, TOP);
                rg.addColorStop(0, 'rgba(200,240,255,0)'); rg.addColorStop(0.5, 'rgba(200,240,255,0.07)'); rg.addColorStop(1, 'rgba(200,240,255,0)');
                ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 90, TOP); ctx.lineTo(x + 60, TOP); ctx.closePath(); ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
            ctx.restore();
            // Liseré inférieur : la tranche du glacier prend la lumière
            ctx.beginPath(); bas.forEach(([x, y], n) => n ? ctx.lineTo(x, y - 1) : ctx.moveTo(x, y - 1));
            ctx.strokeStyle = 'rgba(215,245,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
            // Stalactites de glace
            for (let x = 6; x < W - 6; x += 8 + rnd() * 15) {
                const len = 4 + rnd() * rnd() * 26, wd = 3 + rnd() * 5;
                const sg = ctx.createLinearGradient(0, TOP, 0, TOP + len);
                sg.addColorStop(0, 'rgba(205,238,255,0.95)'); sg.addColorStop(1, 'rgba(120,185,225,0.1)');
                ctx.beginPath(); ctx.moveTo(x - wd / 2, TOP - 1); ctx.lineTo(x + wd / 2, TOP - 1); ctx.lineTo(x + (rnd() - 0.5) * 2, TOP + len); ctx.closePath();
                ctx.fillStyle = sg; ctx.fill();
            }
            return c;
        }
        buildBallSprite(scale, hot) {
            const s = BALL_R * (hot ? 6 : 4.6), { c, ctx } = this.layer(scale, s * 2, s * 2);
            const g = ctx.createRadialGradient(s, s, 0, s, s, s);
            if (hot) { g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.16, 'rgba(255,190,90,0.95)'); g.addColorStop(0.42, 'rgba(255,90,30,0.45)'); g.addColorStop(1, 'rgba(255,50,10,0)'); }
            else { g.addColorStop(0, 'rgba(255,252,240,1)'); g.addColorStop(0.2, 'rgba(255,214,130,0.95)'); g.addColorStop(0.5, 'rgba(255,150,50,0.35)'); g.addColorStop(1, 'rgba(255,120,30,0)'); }
            ctx.fillStyle = g; ctx.fillRect(0, 0, s * 2, s * 2);
            return { c, s };
        }
        buildFrost(scale) {
            // Givre qui envahit les bords de l'écran quand le glacier approche du buggy : voile
            // blanc-bleu sur les bords, poudre scintillante et cristaux à six branches.
            const { c, ctx } = this.layer(scale), rnd = E.seeded(5);
            const g = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.42, W / 2, H * 0.5, W * 0.66);
            g.addColorStop(0, 'rgba(205,238,255,0)'); g.addColorStop(0.6, 'rgba(205,238,255,0.18)'); g.addColorStop(1, 'rgba(225,246,255,0.62)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
            const bas = ctx.createLinearGradient(0, H * 0.72, 0, H);
            bas.addColorStop(0, 'rgba(225,246,255,0)'); bas.addColorStop(1, 'rgba(225,246,255,0.35)');
            ctx.fillStyle = bas; ctx.fillRect(0, H * 0.72, W, H * 0.28);
            // Poudre : densité qui croît vers les bords
            for (let i = 0; i < 1600; i++) {
                const x = rnd() * W, y = rnd() * H;
                const dx = Math.abs(x - W / 2) / (W / 2), dy = Math.abs(y - H * 0.48) / (H / 2);
                const bord = Math.max(dx, dy);
                if (rnd() > bord * bord * 1.1) continue;
                ctx.fillStyle = 'rgba(245,252,255,' + (0.25 + rnd() * 0.5) + ')';
                const s = 0.6 + rnd() * 1.4; ctx.fillRect(x, y, s, s);
            }
            // Cristaux à six branches, seulement près des bords
            ctx.lineCap = 'round';
            for (let i = 0; i < 46; i++) {
                const cote = Math.floor(rnd() * 4);
                const x = cote === 0 ? rnd() * 70 : cote === 1 ? W - rnd() * 70 : rnd() * W;
                const y = cote === 2 ? H - rnd() * 60 : cote === 3 ? rnd() * 50 : rnd() * H;
                const r = 4 + rnd() * 10, a0 = rnd() * TAU;
                ctx.strokeStyle = 'rgba(240,250,255,' + (0.35 + rnd() * 0.35) + ')'; ctx.lineWidth = 0.7 + rnd() * 0.6;
                ctx.beginPath();
                for (let k = 0; k < 6; k++) {
                    const a = a0 + k * Math.PI / 3, ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
                    ctx.moveTo(x, y); ctx.lineTo(ex, ey);
                    for (const f of [0.45, 0.7]) {
                        const bx = x + Math.cos(a) * r * f, by = y + Math.sin(a) * r * f, l = r * 0.28 * (1.1 - f);
                        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + 0.8) * l, by + Math.sin(a + 0.8) * l);
                        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.8) * l, by + Math.sin(a - 0.8) * l);
                    }
                }
                ctx.stroke();
            }
            return c;
        }
        blockSprite(type, hp, maxHp, variant, w, h) {
            const key = type + '|' + (maxHp === Infinity ? 'R' : hp) + '|' + variant;
            let s = this.cache.blocks.get(key);
            if (!s) {
                const { c, ctx } = this.layer(this.cache.scale, w, h);
                dessineBloc(ctx, type, hp, maxHp, variant, w, h);
                s = c; this.cache.blocks.set(key, s);
            }
            return s;
        }

        // ---- Événements du moteur → effets ----
        events(list) {
            for (const e of list) {
                switch (e.type) {
                case 'coup':
                    this.flash.set(e.id, { t: 0.14, shake: 2.6 });
                    this.burst(e.x, e.y, e.bloc, 4, 0.6);
                    break;
                case 'casse':
                    this.flash.delete(e.id);
                    this.burst(e.x, e.y, e.bloc, e.bloc === 'ancienne' ? 18 : 13, 1);
                    this.dust(e.x, e.y, 6, e.bloc === 'chromium' || e.bloc === 'roche' ? 'rgba(120,125,135,' : 'rgba(235,248,255,');
                    if (e.pts >= 10) this.text(e.x, e.y - 4, '+' + e.pts, e.mult >= 1.5 ? '#ffd36a' : '#e8f6ff', e.pts >= 100 ? 17 : 13);
                    if (e.volley > 0 && e.volley % 5 === 0) this.text(e.x, e.y - 22, 'VOLÉE ×' + e.mult.toFixed(1), '#ffd36a', 15);
                    break;
                case 'explosion':
                    this.rings.push({ x: e.x, y: e.y, r: 6, max: 80, t: 0, life: 0.45, color: '127,255,214', w: 6 });
                    this.whiteFlash = Math.max(this.whiteFlash, 0.16);
                    this.sparks(e.x, e.y, 30, ['#c8fff0', '#4fe0c0', '#ffffff'], 340);
                    break;
                case 'buggy':
                    this.squash = 1; this.ballSquash = 1;
                    this.sparks(e.x, PY, 7, ['#ffd27a', '#ff9a4a'], 180, -1);
                    break;
                case 'paroi': case 'plafond':
                    this.dust(e.x, e.y, 3, 'rgba(235,248,255,'); break;
                case 'roche':
                    this.sparks(e.x, e.y, 6, ['#d0d4da', '#8a8f96'], 160); break;
                case 'eboulement':
                    this.flash.delete(e.id);
                    this.burst(e.x, e.y, 'roche', 16, 1);
                    this.dust(e.x, e.y, 12, 'rgba(120,125,135,');
                    this.text(e.x, e.y - 6, 'ÉBOULEMENT', '#aab0b8', 13);
                    break;
                case 'percee':
                    this.rings.push({ x: e.x, y: TOP + 4, r: 4, max: 70, t: 0, life: 0.5, color: '255,211,106', w: 4 });
                    this.text(e.x, TOP + 26, 'PERCÉE ! +' + e.pts, '#ffd36a', 18);
                    this.sparks(e.x, TOP + 6, 18, ['#ffe9b0', '#ffd36a', '#ffffff'], 240, 1);
                    break;
                case 'libere':
                    this.rings.push({ x: e.x, y: e.y, r: 4, max: 34, t: 0, life: 0.35, color: '232,246,255', w: 3 }); break;
                case 'bonus':
                    this.rings.push({ x: e.x, y: PY, r: 10, max: 90, t: 0, life: 0.5, color: hexRgb(TEINTE_BONUS[e.kind]), w: 4 });
                    this.text(clamp(e.x, 120, W - 120), PY - 46, e.effet.toUpperCase(), TEINTE_BONUS[e.kind], 18, 1.4);
                    this.text(clamp(e.x, 120, W - 120), PY - 28, e.nom, '#cfe9f7', 11, 1.4);
                    this.sparks(e.x, PY, 16, [TEINTE_BONUS[e.kind], '#ffffff'], 200, -1);
                    break;
                case 'recolte':
                    this.text(e.x, PY - 18, '+' + e.pts, e.kind === 'chromium' ? '#e8b860' : '#cfeaf7', 13);
                    this.sparks(e.x, PY, 8, e.kind === 'chromium' ? ['#f3cf86', '#ffffff'] : ['#ffffff', '#bfe3f5'], 120, -1);
                    break;
                case 'laser': break;
                case 'impact':
                    this.sparks(e.x, e.y, 5, ['#ffb08a', '#ff6a48', '#ffffff'], 150); break;
                case 'perte':
                    this.redFlash = 0.5; if (!this.reduced) this.shake = Math.max(this.shake, 9);
                    this.text(W / 2, H * 0.55, e.lives > 0 ? 'CHARGE PERDUE' : 'PLUS DE CHARGE', '#ff9b80', 22, 1.3);
                    this.dust(clamp(e.x, L + 20, R - 20), H - 30, 10, 'rgba(255,170,120,');
                    break;
                case 'perte_partielle':
                    this.dust(clamp(e.x, L + 20, R - 20), H - 30, 5, 'rgba(255,170,120,'); break;
                case 'strate':
                    this.banner = { title: 'STRATE ' + e.n, sub: e.nom, t: 0, life: 2.6 }; break;
                case 'sauvetage':
                    this.rings.push({ x: e.x, y: PY + PH + 4, r: 6, max: 120, t: 0, life: 0.5, color: '159,211,238', w: 5 });
                    this.text(e.x, PY - 24, 'BARRIÈRE THERMIQUE', '#9fd3ee', 15, 1.2);
                    break;
                case 'degage':
                    this.banner = { title: 'GLACIER DÉGAGÉ', sub: '+' + e.pts + ' points', t: 0, life: 2.2 }; break;
                case 'alerte':
                    this.text(W / 2, DANGER_Y - 30, 'LE GLACIER APPROCHE', '#bfe9ff', 18, 1.6); this.frostFlash = 0.4; break;
                case 'over':
                    this.frostFlash = e.cause === 'glacier' ? 1 : 0.4;
                    if (!this.reduced) this.shake = Math.max(this.shake, 12);
                    break;
                }
            }
        }
        cap() { const max = this.reduced ? 260 : 720; if (this.particles.length > max) this.particles.splice(0, this.particles.length - max); }
        burst(x, y, type, n, power) {
            if (this.reduced) n = Math.ceil(n / 2);
            const cols = COULEURS[type] || COULEURS.glace, r = this.rnd;
            for (let i = 0; i < n; i++) {
                const a = r() * TAU, s = (60 + r() * 220) * power;
                this.particles.push({ kind: 'shard', x: x + (r() - 0.5) * 30, y: y + (r() - 0.5) * 10, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60 * power,
                    g: 620, life: 0, max: 0.55 + r() * 0.55, size: 2 + r() * 5 * power, rot: r() * TAU, vr: (r() - 0.5) * 14,
                    color: cols[Math.floor(r() * cols.length)], sides: r() < 0.5 ? 3 : 4 });
            }
            this.cap();
        }
        dust(x, y, n, base) {
            const r = this.rnd;
            for (let i = 0; i < n; i++) this.particles.push({ kind: 'dust', x, y, vx: (r() - 0.5) * 90, vy: (r() - 0.5) * 50 - 20, g: -10, life: 0, max: 0.5 + r() * 0.6, size: 4 + r() * 8, base });
            this.cap();
        }
        sparks(x, y, n, cols, speed, up = 0) {
            if (this.reduced) n = Math.ceil(n / 2);
            const r = this.rnd;
            for (let i = 0; i < n; i++) {
                const a = up ? (up < 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - 0.5) * 2.4 : r() * TAU, s = speed * (0.4 + r() * 0.8);
                this.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 280, life: 0, max: 0.25 + r() * 0.35, size: 1 + r() * 1.5, color: cols[Math.floor(r() * cols.length)] });
            }
            this.cap();
        }
        text(x, y, txt, color, size, life = 0.9) { this.texts.push({ x, y, txt, color, size, t: 0, life }); if (this.texts.length > 24) this.texts.shift(); }

        // ---- Animation ----
        advance(dt, game) {
            this.time += dt;
            for (const p of this.particles) { p.life += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt; if (p.kind === 'dust') { p.vx *= 0.96; p.size += 10 * dt; } }
            this.particles = this.particles.filter(p => p.life < p.max && p.y < H + 30);
            for (const t of this.texts) t.t += dt;
            this.texts = this.texts.filter(t => t.t < t.life);
            for (const r of this.rings) r.t += dt;
            this.rings = this.rings.filter(r => r.t < r.life);
            for (const [id, f] of this.flash) { f.t -= dt; f.shake *= Math.pow(0.0005, dt); if (f.t <= 0 && f.shake < 0.1) this.flash.delete(id); }
            this.shake *= Math.pow(0.002, dt); if (this.shake < 0.2) this.shake = 0;
            this.whiteFlash = Math.max(0, this.whiteFlash - dt); this.redFlash = Math.max(0, this.redFlash - dt * 1.2); this.frostFlash = Math.max(0, this.frostFlash - dt * 0.6);
            this.squash = Math.max(0, this.squash - dt * 7); this.ballSquash = Math.max(0, this.ballSquash - dt * 8);
            if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.life) this.banner = null; }
            // Vent polaire : brise lente et rafales
            this.wind = Math.sin(this.time * 0.13) * 22 + Math.sin(this.time * 0.71) * 9 + Math.max(0, Math.sin(this.time * 0.05)) * 30;
            for (const f of this.snow) {
                f.ph += dt * 1.7; f.y += f.vy * dt; f.x += (this.wind * (f.depth ? 1.6 : 0.8) + Math.sin(f.ph) * 8) * dt;
                if (f.y > H + 10 || f.x < -20 || f.x > W + 20) Object.assign(f, this.flocon(false, f.depth), { x: this.rnd() * (W + 40) - 20 });
            }
            if (game) {
                // Traînées des charges
                const ids = new Set();
                for (const b of game.balls) {
                    ids.add(b.id); let tr = this.trails.get(b.id);
                    if (!tr) { tr = []; this.trails.set(b.id, tr); }
                    tr.push(b.x, b.y); if (tr.length > 28) tr.splice(0, 2);
                    if (game.fx.chauffe > 0 && !game.docked && this.rnd() < 0.5) this.particles.push({ kind: 'dust', x: b.x, y: b.y, vx: (this.rnd() - 0.5) * 20, vy: -20, g: -30, life: 0, max: 0.5, size: 3, base: 'rgba(255,240,230,' });
                }
                for (const id of this.trails.keys()) if (!ids.has(id)) this.trails.delete(id);
                // Chenilles qui défilent, vapeur d'échappement
                const px = game.paddle.x;
                if (this.lastPaddleX != null) this.treadPhase += (px - this.lastPaddleX) * 0.35;
                this.lastPaddleX = px;
                this.steamTimer -= dt;
                if (this.steamTimer <= 0 && !this.reduced) {
                    this.steamTimer = 0.12;
                    const pots = iconeOk(this.icons.buggy) ? BUGGY.pots.map(this.buggyGeom(px, game.paddle.w).map) : [px - game.paddle.w / 2 + 18, px + game.paddle.w / 2 - 18];
                    for (const ex of pots) { const s = ex < px ? -1 : 1; this.particles.push({ kind: 'dust', x: ex, y: iconeOk(this.icons.buggy) ? PY - 5 : PY + 2, vx: s * 8 + (this.rnd() - 0.5) * 10, vy: -25 - this.rnd() * 15, g: -12, life: 0, max: 0.9, size: 3, base: 'rgba(230,240,250,' }); }
                }
            }
        }

        // ---- Image ----
        draw(game, active) {
            const ctx = this.ctx, scale = this.canvas.width / W;
            if (!(scale > 0)) return;
            this.ensureCache(scale);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
            const sx = this.shake ? (this.rnd() - 0.5) * this.shake : 0, sy = this.shake ? (this.rnd() - 0.5) * this.shake : 0;
            ctx.setTransform(scale, 0, 0, scale, sx * scale, sy * scale);
            ctx.drawImage(this.cache.bg, 0, 0, W, H);
            this.drawSnow(ctx, 0);
            // Reflets mouvants sur la glace du fond
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 2; i++) {
                const x = W / 2 + Math.sin(this.time * 0.11 + i * 2.4) * 300, y = 260 + Math.cos(this.time * 0.08 + i) * 90;
                const g = ctx.createRadialGradient(x, y, 0, x, y, 180);
                g.addColorStop(0, 'rgba(170,220,250,0.05)'); g.addColorStop(1, 'rgba(170,220,250,0)');
                ctx.fillStyle = g; ctx.fillRect(x - 180, y - 180, 360, 360);
            }
            ctx.globalCompositeOperation = 'source-over';
            if (game) {
                this.drawLueurs(ctx, game);
                this.drawDanger(ctx, game);
                this.drawBlocks(ctx, game);
                ctx.drawImage(this.cache.ceiling, 0, 0, W, TOP + 30);
                this.drawFalling(ctx, game);
                this.drawLasers(ctx, game);
                this.drawBarrier(ctx, game);
                this.drawBuggy(ctx, game);
                this.drawBalls(ctx, game);
            } else ctx.drawImage(this.cache.ceiling, 0, 0, W, TOP + 30);
            this.drawParticles(ctx);
            this.drawRings(ctx);
            this.drawTexts(ctx);
            this.drawSnow(ctx, 1);
            if (game) this.drawEffects(ctx, game, active);
            this.drawOverlays(ctx, game);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
        drawSnow(ctx, depth) {
            ctx.fillStyle = '#ffffff';
            for (const f of this.snow) {
                if (f.depth !== depth) continue;
                ctx.globalAlpha = f.a;
                if (depth) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); }
                else ctx.fillRect(f.x, f.y, f.r, f.r);
            }
            ctx.globalAlpha = 1;
        }
        drawDanger(ctx, game) {
            const d = game.danger, pulse = 0.5 + 0.5 * Math.sin(this.time * (3 + d * 6));
            // Ligne de forage : là où le glacier ne doit pas arriver.
            const col = d > 0.6 ? `rgba(255,${Math.round(150 - 60 * d)},${Math.round(130 - 60 * d)},` : 'rgba(159,211,238,';
            ctx.save();
            ctx.setLineDash([10, 8]); ctx.lineDashOffset = -this.time * 18;
            ctx.strokeStyle = col + (0.25 + 0.5 * d * pulse) + ')'; ctx.lineWidth = 1.5 + d;
            ctx.beginPath(); ctx.moveTo(L, DANGER_Y); ctx.lineTo(R, DANGER_Y); ctx.stroke();
            ctx.setLineDash([]);
            if (d > 0) {
                const g = ctx.createLinearGradient(0, DANGER_Y - 60, 0, DANGER_Y);
                g.addColorStop(0, col + '0)'); g.addColorStop(1, col + (0.12 * d * (0.6 + 0.4 * pulse)) + ')');
                ctx.fillStyle = g; ctx.fillRect(L, DANGER_Y - 60, R - L, 60);
            }
            ctx.font = '600 9px "Segoe UI", sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
            ctx.fillStyle = col + (0.35 + 0.4 * d) + ')'; ctx.fillText('LIGNE DE FORAGE', R - 6, DANGER_Y - 3);
            ctx.restore();
        }
        drawBlocks(ctx, game) {
            const t = this.time;
            for (const b of game.blocks.values()) {
                const r = game.blockRect(b);
                if (r.y + r.h < 0) continue;
                const f = this.flash.get(b.id);
                let ox = 0, oy = 0;
                if (f && f.shake > 0.1) { ox = Math.sin(t * 90 + b.id) * f.shake; oy = Math.cos(t * 70 + b.id) * f.shake * 0.5; }
                // Ombre portée : détache le glacier du décor.
                ctx.fillStyle = 'rgba(0,10,20,0.28)'; ctx.fillRect(r.x + 2 + ox, r.y + 3 + oy, r.w, r.h);
                ctx.drawImage(this.blockSprite(b.type, b.hp, b.maxHp, b.variant, r.w, r.h), r.x + ox, r.y + oy, r.w, r.h);
                if (b.type === 'isotope') {
                    const p = 0.5 + 0.5 * Math.sin(t * 5 + b.id);
                    ctx.globalCompositeOperation = 'lighter';
                    const g = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h / 2, 2, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.6);
                    g.addColorStop(0, `rgba(120,255,215,${0.25 + 0.25 * p})`); g.addColorStop(1, 'rgba(120,255,215,0)');
                    ctx.fillStyle = g; ctx.fillRect(r.x - 10, r.y - 10, r.w + 20, r.h + 20);
                    ctx.globalCompositeOperation = 'source-over';
                }
                if (b.loot) {
                    // L'objet pris dans la glace, visible : on peut décider de le viser. Halo chaud
                    // derrière l'icône pour qu'on le repère d'un coup d'œil au milieu du bleu.
                    const s = 24, cx = r.x + r.w / 2 + ox, cy = r.y + r.h / 2 + oy;
                    const p = 0.5 + 0.5 * Math.sin(t * 3 + b.id);
                    const hg = ctx.createRadialGradient(cx, cy, 1, cx, cy, 22);
                    hg.addColorStop(0, `rgba(255,214,130,${0.35 + 0.2 * p})`); hg.addColorStop(1, 'rgba(255,214,130,0)');
                    ctx.fillStyle = hg; ctx.fillRect(r.x + ox, r.y + oy, r.w, r.h);
                    this.icon(ctx, b.loot, cx - s / 2, cy - s / 2, s);
                    ctx.fillStyle = 'rgba(215,240,255,0.16)'; ctx.fillRect(r.x + ox + 2, r.y + oy + 2, r.w - 4, r.h - 4);
                    ctx.strokeStyle = `rgba(255,236,170,${0.25 + 0.35 * p})`; ctx.lineWidth = 1;
                    roundRect(ctx, r.x + ox + 1.5, r.y + oy + 1.5, r.w - 3, r.h - 3, 3); ctx.stroke();
                }
                if (f && f.t > 0) {
                    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(f.t / 0.14, 0, 1) * 0.8;
                    ctx.fillStyle = '#ffffff'; roundRect(ctx, r.x + ox, r.y + oy, r.w, r.h, 3); ctx.fill();
                    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
                }
            }
        }
        icon(ctx, kind, x, y, s) {
            const img = this.icons[kind];
            if (iconeOk(img)) { ctx.drawImage(img, x, y, s, s); return; }
            ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2, 0, TAU); ctx.fillStyle = TEINTE_BONUS[kind] || '#cfeaf7'; ctx.fill();
            ctx.fillStyle = '#0b1620'; ctx.font = '700 ' + Math.round(s * 0.5) + 'px "Segoe UI", sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(LETTRE_BONUS[kind] || '?', x + s / 2, y + s / 2 + 1);
        }
        drawFalling(ctx, game) {
            const t = this.time;
            for (const c of game.capsules) {
                // Capsule givrée qui tombe : cadre de glace, icône du jeu, halo de sa couleur.
                const col = TEINTE_BONUS[c.kind], bob = Math.sin(t * 6 + c.id) * 1.5;
                ctx.globalCompositeOperation = 'lighter';
                const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 26);
                g.addColorStop(0, hexA(col, 0.35)); g.addColorStop(1, hexA(col, 0));
                ctx.fillStyle = g; ctx.fillRect(c.x - 26, c.y - 26, 52, 52);
                ctx.globalCompositeOperation = 'source-over';
                roundRect(ctx, c.x - 16, c.y - 13 + bob, 32, 26, 7);
                const fg = ctx.createLinearGradient(0, c.y - 13, 0, c.y + 13);
                fg.addColorStop(0, 'rgba(230,248,255,0.95)'); fg.addColorStop(1, 'rgba(120,170,200,0.9)');
                ctx.fillStyle = fg; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
                roundRect(ctx, c.x - 13, c.y - 10 + bob, 26, 20, 5); ctx.fillStyle = '#0f2433'; ctx.fill();
                this.icon(ctx, c.kind, c.x - 10, c.y - 10 + bob, 20);
                ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(c.x - 12, c.y - 11 + bob, 24, 1.5);
            }
            for (const f of game.fragments) {
                const s = f.kind === 'chromium' ? 18 : 16, a = Math.sin(t * 4 + f.id) * 0.35;
                ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(a);
                ctx.globalCompositeOperation = 'lighter';
                const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
                g.addColorStop(0, f.kind === 'chromium' ? 'rgba(255,210,130,0.35)' : 'rgba(220,245,255,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.fillRect(-14, -14, 28, 28);
                ctx.globalCompositeOperation = 'source-over';
                const img = this.icons[f.kind === 'chromium' ? 'chromium' : 'glace'];
                if (iconeOk(img)) ctx.drawImage(img, -s / 2, -s / 2, s, s);
                else { ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 0); ctx.lineTo(0, 7); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fillStyle = f.kind === 'chromium' ? '#e8b860' : '#dff3ff'; ctx.fill(); }
                ctx.restore();
            }
        }
        drawLasers(ctx, game) {
            if (!game.lasers.length) return;
            ctx.globalCompositeOperation = 'lighter';
            for (const l of game.lasers) {
                const g = ctx.createLinearGradient(0, l.y, 0, l.y + 40);
                g.addColorStop(0, 'rgba(255,240,220,1)'); g.addColorStop(0.3, 'rgba(255,110,70,0.8)'); g.addColorStop(1, 'rgba(255,60,30,0)');
                ctx.fillStyle = g; ctx.fillRect(l.x - 2, l.y, 4, 40);
                ctx.fillStyle = 'rgba(255,120,80,0.25)'; ctx.fillRect(l.x - 5, l.y, 10, 26);
            }
            ctx.globalCompositeOperation = 'source-over';
        }
        drawBarrier(ctx, game) {
            if (!(game.fx.barriere > 0)) return;
            const y = PY + PH + 6, p = 0.6 + 0.4 * Math.sin(this.time * 4);
            ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createLinearGradient(0, y - 8, 0, y + 8);
            g.addColorStop(0, 'rgba(159,211,238,0)'); g.addColorStop(0.5, `rgba(190,230,255,${0.5 * p})`); g.addColorStop(1, 'rgba(159,211,238,0)');
            ctx.fillStyle = g; ctx.fillRect(L, y - 8, R - L, 16);
            ctx.fillStyle = `rgba(230,248,255,${0.6 * p})`; ctx.fillRect(L, y - 0.75, R - L, 1.5);
            ctx.globalCompositeOperation = 'source-over';
        }
        drawBuggy(ctx, game) {
            // Buggy de forage vu de l'arrière : deux chenilles, carrosserie en chromium, liseré or,
            // vitre de cabine éclairée, feux arrière, et la tête de découpe qui renvoie la charge.
            // Rien ne dépasse au-dessus de PY (sauf la tête) : la charge rebondit là où on la voit.
            const p = game.paddle, x = p.x, w = p.w;
            const sq = ease(this.squash) * (this.reduced ? 0.3 : 1);
            const top = PY + 2 * sq, bot = PY + PH + 8;
            ctx.save();
            ctx.fillStyle = 'rgba(0,10,20,0.45)'; ctx.beginPath(); ctx.ellipse(x, bot + 2, w / 2 + 8, 5, 0, 0, TAU); ctx.fill();
            // Projecteur de forage vers le glacier
            ctx.globalCompositeOperation = 'lighter';
            const lg = ctx.createLinearGradient(0, PY, 0, PY - 220);
            lg.addColorStop(0, 'rgba(255,215,150,0.11)'); lg.addColorStop(1, 'rgba(255,215,150,0)');
            ctx.beginPath(); ctx.moveTo(x - 12, PY - 4); ctx.lineTo(x + 12, PY - 4); ctx.lineTo(x + 85, PY - 220); ctx.lineTo(x - 85, PY - 220); ctx.closePath();
            ctx.fillStyle = lg; ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            const img = this.icons.buggy, peint = iconeOk(img);
            let canons = [x - w * 0.34, x + w * 0.34];
            if (peint) canons = this.drawBuggySprite(ctx, game, img, x, w, top, bot);
            else {
                // Chenilles
                const tw = Math.min(26, w * 0.2);
                for (const s of [-1, 1]) {
                    const tx = s < 0 ? x - w / 2 : x + w / 2 - tw;
                    roundRect(ctx, tx, top + 1, tw, bot - top - 1, 6);
                    const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0);
                    tg.addColorStop(0, '#101317'); tg.addColorStop(0.5, '#3a4048'); tg.addColorStop(1, '#101317');
                    ctx.fillStyle = tg; ctx.fill();
                    ctx.save(); roundRect(ctx, tx, top + 1, tw, bot - top - 1, 6); ctx.clip();
                    const ph = ((this.treadPhase % 5) + 5) % 5;
                    for (let yy = top - 4 + ph; yy < bot + 2; yy += 5) {
                        ctx.fillStyle = 'rgba(160,170,180,0.55)'; ctx.fillRect(tx + 2, yy, tw - 4, 1.6);
                        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(tx + 2, yy + 1.6, tw - 4, 1);
                    }
                    ctx.restore();
                    // Garde-boue en chromium, liseré or, neige dessus
                    ctx.beginPath(); ctx.moveTo(tx - 2, top + 6); ctx.quadraticCurveTo(tx + tw / 2, top - 3, tx + tw + 2, top + 6);
                    ctx.lineTo(tx + tw + 2, top + 9); ctx.quadraticCurveTo(tx + tw / 2, top + 1, tx - 2, top + 9); ctx.closePath();
                    ctx.fillStyle = '#8f98a2'; ctx.fill(); ctx.strokeStyle = '#cda434'; ctx.lineWidth = 0.9; ctx.stroke();
                    ctx.fillStyle = 'rgba(240,250,255,0.85)'; ctx.fillRect(tx + 3, top - 0.5, tw - 6, 1.6);
                }
                // Caisse centrale
                const bx0 = x - w / 2 + tw - 2, bx1 = x + w / 2 - tw + 2, bw = bx1 - bx0;
                ctx.beginPath();
                ctx.moveTo(bx0, bot - 2); ctx.lineTo(bx0 + 4, top + 3); ctx.lineTo(x - 18, top - 2); ctx.lineTo(x + 18, top - 2); ctx.lineTo(bx1 - 4, top + 3); ctx.lineTo(bx1, bot - 2); ctx.closePath();
                const bg = ctx.createLinearGradient(0, top - 2, 0, bot);
                bg.addColorStop(0, '#f3f6f8'); bg.addColorStop(0.3, '#b3bbc4'); bg.addColorStop(0.7, '#646c76'); bg.addColorStop(1, '#363c43');
                ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = 'rgba(15,20,25,0.8)'; ctx.lineWidth = 1; ctx.stroke();
                // Vitre arrière de la cabine, éclairée de l'intérieur
                const vw = Math.min(46, bw * 0.42), vx = x - vw / 2, vy = top + 4, vh = 7;
                ctx.beginPath(); ctx.moveTo(vx + 3, vy); ctx.lineTo(vx + vw - 3, vy); ctx.lineTo(vx + vw, vy + vh); ctx.lineTo(vx, vy + vh); ctx.closePath();
                const vg = ctx.createLinearGradient(0, vy, 0, vy + vh);
                vg.addColorStop(0, '#2b3d4b'); vg.addColorStop(1, '#7a5a2a');
                ctx.fillStyle = vg; ctx.fill();
                ctx.fillStyle = 'rgba(255,200,120,0.55)'; ctx.fillRect(vx + 4, vy + vh - 2.5, vw - 8, 1.5);
                ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(vx + 5, vy + 1, vw * 0.3, 1);
                // Liseré or, grille d'aération, rivets
                ctx.fillStyle = '#cda434'; ctx.fillRect(bx0 + 3, top + 13, bw - 6, 1.8);
                ctx.fillStyle = 'rgba(20,25,30,0.6)';
                for (let gx = x - 14; gx <= x + 14; gx += 4) ctx.fillRect(gx, top + 17, 2, 6);
                ctx.fillStyle = 'rgba(255,255,255,0.5)';
                for (const rx of [bx0 + 7, bx1 - 7]) for (const ry of [top + 8, bot - 6]) ctx.fillRect(rx - 0.75, ry - 0.75, 1.5, 1.5);
                // Feux arrière
                const feu = game.docked ? 0.6 + 0.4 * Math.sin(this.time * 6) : 0.95;
                for (const s of [-1, 1]) {
                    const fx = s < 0 ? bx0 + 5 : bx1 - 15;
                    ctx.fillStyle = `rgba(255,80,45,${feu})`; ctx.fillRect(fx, bot - 9, 10, 3.5);
                    ctx.globalCompositeOperation = 'lighter';
                    const fg = ctx.createRadialGradient(fx + 5, bot - 7, 0, fx + 5, bot - 7, 16);
                    fg.addColorStop(0, `rgba(255,80,45,${0.5 * feu})`); fg.addColorStop(1, 'rgba(255,80,45,0)');
                    ctx.fillStyle = fg; ctx.fillRect(fx - 11, bot - 23, 32, 32);
                    ctx.globalCompositeOperation = 'source-over';
                }
                // Pots d'échappement
                for (const s of [-1, 1]) {
                    const ex = s < 0 ? bx0 + 10 : bx1 - 13;
                    ctx.fillStyle = '#2a2f35'; ctx.fillRect(ex, top - 1, 3, 6);
                    ctx.fillStyle = '#5d646d'; ctx.fillRect(ex - 0.5, top - 2, 4, 1.5);
                }
            }
            // Canons du tailleray quand le bonus est actif
            if (game.fx.tailleray > 0) for (const cx of canons) {
                ctx.fillStyle = '#2b2f35'; ctx.fillRect(cx - 3.5, top - 10, 7, 11);
                ctx.fillStyle = '#ff6a48'; ctx.fillRect(cx - 2, top - 11, 4, 2);
                ctx.globalCompositeOperation = 'lighter';
                ctx.fillStyle = 'rgba(255,106,72,0.35)'; ctx.beginPath(); ctx.arc(cx, top - 10, 6, 0, TAU); ctx.fill();
                ctx.globalCompositeOperation = 'source-over';
            }
            // Tête de découpe : c'est elle qui renvoie la charge
            const hot = game.fx.chauffe > 0;
            if (!peint) {
                ctx.beginPath(); ctx.ellipse(x, top - 2, 17, 5, 0, Math.PI, TAU); ctx.fillStyle = '#3f454d'; ctx.fill();
                ctx.strokeStyle = '#cda434'; ctx.lineWidth = 0.8; ctx.stroke();
            }
            ctx.globalCompositeOperation = 'lighter';
            const pulse = 0.65 + 0.35 * Math.sin(this.time * 7);
            const eg = ctx.createRadialGradient(x, top - 4, 0, x, top - 4, 28);
            eg.addColorStop(0, hot ? `rgba(255,140,70,${0.85 * pulse})` : `rgba(255,205,120,${0.6 * pulse})`); eg.addColorStop(1, 'rgba(255,140,60,0)');
            ctx.fillStyle = eg; ctx.fillRect(x - 28, top - 32, 56, 40);
            ctx.globalCompositeOperation = 'source-over';
            // Arête de renvoi : posée sur le haut de la carrosserie peinte, flottante sur la tête codée.
            ctx.fillStyle = hot ? '#ffb27a' : '#ffe6b5';
            if (peint) ctx.fillRect(x - 14, top - 0.6, 28, 1.2); else ctx.fillRect(x - 10, top - 3.5, 20, 1.8);
            ctx.restore();
        }
        // Découpe du sprite en 5 tranches : chenilles+feux, vitre et grille gardent leurs
        // proportions ; seuls les deux panneaux gris absorbent l'écart de largeur (buggy élargi).
        // Échelle fixée par la hauteur : la carrosserie occupe exactement la bande PY → PY+PH+8.
        buggyGeom(x, w) {
            const k = (PH + 8) / (BUGGY.bas - BUGGY.haut);
            const [c1, c2, c3, c4] = BUGGY.coupes;
            const fixe = (c1 + (c3 - c2) + (BUGGY.w - c4)) * k, etire = ((c2 - c1) + (c4 - c3)) * k;
            const e = Math.max(0.6, (w - fixe) / etire);
            const src = [0, c1, c2, c3, c4, BUGGY.w], fac = [k, k * e, k, k * e, k];
            const dst = [x - w / 2];
            for (let i = 0; i < 5; i++) dst.push(dst[i] + (src[i + 1] - src[i]) * fac[i]);
            const map = sx => { let i = 0; while (i < 4 && sx > src[i + 1]) i++; return dst[i] + (sx - src[i]) * fac[i]; };
            return { k, src, dst, map };
        }
        drawBuggySprite(ctx, game, img, x, w, top, bot) {
            const g = this.buggyGeom(x, w), ky = (bot - top) / (BUGGY.bas - BUGGY.haut);   // ky < k quand il s'écrase
            const y0 = top - BUGGY.haut * ky, hImg = BUGGY.h * ky;
            const rx = img.naturalWidth / BUGGY.w, ry = img.naturalHeight / BUGGY.h;           // si l'image est remplacée
            for (let i = 0; i < 5; i++) {
                const sw = g.src[i + 1] - g.src[i], dw = g.dst[i + 1] - g.dst[i];
                // 0,25 px de recouvrement de part et d'autre : pas de jointure visible entre tranches.
                ctx.drawImage(img, g.src[i] * rx, 0, sw * rx, BUGGY.h * ry, g.dst[i] - 0.25, y0, dw + 0.5, hImg);
            }
            // Chenilles qui défilent : stries discrètes, cantonnées au caoutchouc.
            ctx.save(); ctx.beginPath();
            const cy0 = y0 + BUGGY.chenilleY[0] * ky, cy1 = y0 + BUGGY.chenilleY[1] * ky;
            for (const [a, b] of BUGGY.chenilles) { const xa = g.map(a); ctx.rect(xa, cy0, g.map(b) - xa, cy1 - cy0); }
            ctx.clip();
            const ph = ((this.treadPhase % 5.5) + 5.5) % 5.5;
            ctx.fillStyle = 'rgba(205,220,235,0.13)';
            for (let yy = cy0 - 6 + ph; yy < cy1; yy += 5.5) ctx.fillRect(g.dst[0], yy, w, 1);
            ctx.restore();
            // Feux arrière qui pulsent tant que la charge est posée ; vitre qui rougeoie en chauffe.
            ctx.globalCompositeOperation = 'lighter';
            const feu = game.docked ? 0.6 + 0.4 * Math.sin(this.time * 6) : 0.75;
            for (const fx of BUGGY.feux) {
                const cx = g.map(fx), cy = y0 + BUGGY.feuY * ky;
                const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 13);
                fg.addColorStop(0, `rgba(255,90,50,${0.45 * feu})`); fg.addColorStop(1, 'rgba(255,90,50,0)');
                ctx.fillStyle = fg; ctx.fillRect(cx - 13, cy - 13, 26, 26);
            }
            const vx = g.map(BUGGY.vitre[0]), vy = y0 + BUGGY.vitre[1] * ky, chaud = game.fx.chauffe > 0;
            const vg = ctx.createRadialGradient(vx, vy, 0, vx, vy, 16);
            vg.addColorStop(0, chaud ? 'rgba(255,130,60,0.55)' : 'rgba(255,200,110,0.16)'); vg.addColorStop(1, 'rgba(255,160,80,0)');
            ctx.fillStyle = vg; ctx.fillRect(vx - 16, vy - 16, 32, 32);
            ctx.globalCompositeOperation = 'source-over';
            return BUGGY.pots.map(g.map);   // les canons du tailleray sortent des pots
        }
        // Lueurs de la charge sur les parois : un calque de lumière chaude (la charge, quelques
        // points de sa traînée, les explosions et impacts en cours) gardé seulement là où le décor
        // a du relief (masque), puis ajouté en « lighter » SOUS les blocs, qui restent nets.
        drawLueurs(ctx, game) {
            const m = this.cache.relief, c = this.cache.lueur;
            if (!m || !c) return;
            const x = c.getContext('2d'), k = c.width / W;
            x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
            x.clearRect(0, 0, c.width, c.height);
            x.setTransform(k, 0, 0, k, 0, 0);
            let n = 0;
            const lum = (px, py, r, rgb, a) => {
                const g = x.createRadialGradient(px, py, 0, px, py, r);
                g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(0.35, 'rgba(' + rgb + ',' + (a * 0.45) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
                x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); n++;
            };
            const rgb = game.fx.chauffe > 0 ? '255,130,60' : '255,200,130';
            game.balls.forEach((b, i) => {
                lum(b.x, b.y, RELIEF.rayon, rgb, 0.85);
                // Lumière large et faible : même au milieu du terrain, les parois captent la charge.
                if (i < 3) lum(b.x, b.y, RELIEF.rayon * 1.9, rgb, 0.28);
                // Le tracé : trois points de la traînée, de plus en plus faibles (3 charges au plus).
                const tr = i < 3 && !game.docked && this.trails.get(b.id);
                if (tr) for (let j = tr.length - 8, q = 1; j >= 0 && q <= 3; j -= 8, q++) lum(tr[j], tr[j + 1], RELIEF.rayon * 0.6, rgb, 0.4 / q);
            });
            for (const r of this.rings) { const f = 1 - r.t / r.life; if (f > 0) lum(r.x, r.y, r.max * 2.6, r.color, 0.7 * f); }
            if (!n) return;
            x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in';
            x.drawImage(m, 0, 0, c.width, c.height);
            x.globalCompositeOperation = 'source-over';
            ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = RELIEF.force;
            ctx.drawImage(c, 0, 0, W, H); ctx.restore();
        }
        drawBalls(ctx, game) {
            const hot = game.fx.chauffe > 0, spr = hot ? this.cache.ballHot : this.cache.ball;
            ctx.globalCompositeOperation = 'lighter';
            for (const b of game.balls) {
                const tr = this.trails.get(b.id);
                if (tr && !game.docked) for (let i = 0; i < tr.length - 2; i += 2) {
                    const k = i / tr.length;
                    ctx.globalAlpha = k * (hot ? 0.55 : 0.35);
                    ctx.beginPath(); ctx.arc(tr[i], tr[i + 1], BALL_R * (0.35 + 0.65 * k) * (hot ? 1.3 : 1), 0, TAU);
                    ctx.fillStyle = hot ? '#ff7a3a' : '#ffc070'; ctx.fill();
                }
                ctx.globalAlpha = 1;
                ctx.drawImage(spr.c, b.x - spr.s, b.y - spr.s, spr.s * 2, spr.s * 2);
            }
            ctx.globalCompositeOperation = 'source-over';
            for (const b of game.balls) {
                // Noyau, étiré dans le sens du mouvement et écrasé au renvoi (squash & stretch).
                const sp = Math.hypot(b.vx, b.vy), a = Math.atan2(b.vy, b.vx);
                const st = game.docked ? 0 : clamp(sp / 900, 0, 0.35), sq = ease(this.ballSquash) * 0.3;
                ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
                ctx.scale(1 + st - sq, 1 - st * 0.5 + sq);
                ctx.beginPath(); ctx.arc(0, 0, BALL_R * 0.82, 0, TAU);
                ctx.fillStyle = hot ? '#fff3e2' : '#fffbef'; ctx.fill();
                ctx.restore();
            }
            if (game.docked) {
                // Compte à rebours du lancement automatique, autour de la charge.
                const b = game.balls[0], f = clamp(game.dockTime / E.AUTO_LAUNCH, 0, 1);
                ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R + 6, -Math.PI / 2, -Math.PI / 2 + f * TAU);
                ctx.strokeStyle = 'rgba(255,214,130,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
            }
        }
        drawParticles(ctx) {
            for (const p of this.particles) {
                const k = 1 - p.life / p.max;
                if (p.kind === 'shard') {
                    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, k * 1.6);
                    ctx.beginPath();
                    if (p.sides === 3) { ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.8, p.size * 0.7); ctx.lineTo(-p.size * 0.7, p.size * 0.5); }
                    else { ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.6, 0); ctx.lineTo(0, p.size * 0.9); ctx.lineTo(-p.size * 0.5, 0); }
                    ctx.closePath(); ctx.fillStyle = p.color; ctx.fill();
                    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.6; ctx.stroke();
                    ctx.restore();
                } else if (p.kind === 'dust') {
                    ctx.globalAlpha = 1;
                    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fillStyle = p.base + (0.22 * k).toFixed(3) + ')'; ctx.fill();
                } else {
                    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k;
                    ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
                    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
                    ctx.globalCompositeOperation = 'source-over';
                }
            }
            ctx.globalAlpha = 1;
        }
        drawRings(ctx) {
            ctx.globalCompositeOperation = 'lighter';
            for (const r of this.rings) {
                const k = r.t / r.life, rad = r.r + (r.max - r.r) * ease(k);
                ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU);
                ctx.strokeStyle = `rgba(${r.color},${(1 - k) * 0.8})`; ctx.lineWidth = r.w * (1 - k) + 0.5; ctx.stroke();
            }
            ctx.globalCompositeOperation = 'source-over';
        }
        drawTexts(ctx) {
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            for (const t of this.texts) {
                const k = t.t / t.life, pop = k < 0.12 ? 1.25 - (k / 0.12) * 0.25 : 1;
                const a = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
                ctx.globalAlpha = a;
                ctx.font = '700 ' + Math.round(t.size * pop) + 'px "Segoe UI", sans-serif';
                ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,15,25,0.75)';
                const y = t.y - ease(Math.min(1, k * 1.4)) * 26;
                ctx.strokeText(t.txt, t.x, y); ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x, y);
            }
            ctx.globalAlpha = 1;
        }
        drawEffects(ctx, game, active) {
            // Les bonus en cours sont affichés dans le bandeau (HTML), pas dans la scène : en bas
            // ils masquaient le buggy quand il roulait contre une paroi.
            if (active && game.docked) {
                const a = 0.55 + 0.45 * Math.sin(this.time * 4);
                ctx.globalAlpha = a; ctx.font = '600 12px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,15,25,0.8)';
                const tx = clamp(game.paddle.x, 140, W - 140);
                ctx.strokeText('CLIC OU ESPACE · LANCER LA CHARGE', tx, PY - 38); ctx.fillStyle = '#ffe1a8'; ctx.fillText('CLIC OU ESPACE · LANCER LA CHARGE', tx, PY - 38);
                ctx.globalAlpha = 1;
            }
        }
        drawOverlays(ctx, game) {
            const d = game ? game.danger : 0, frost = Math.max(d * 0.85, this.frostFlash);
            if (frost > 0.02) { ctx.globalAlpha = Math.min(1, frost); ctx.drawImage(this.cache.frost, 0, 0, W, H); ctx.globalAlpha = 1; }
            if (this.whiteFlash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(200,255,240,${this.whiteFlash * 0.7})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
            if (this.redFlash > 0) {
                const g = ctx.createLinearGradient(0, H * 0.55, 0, H);
                g.addColorStop(0, 'rgba(255,80,50,0)'); g.addColorStop(1, `rgba(255,80,50,${this.redFlash * 0.6})`);
                ctx.fillStyle = g; ctx.fillRect(0, H * 0.55, W, H * 0.45);
            }
            if (this.banner) {
                const b = this.banner, k = b.t / b.life, a = k < 0.15 ? k / 0.15 : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
                ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                const g = ctx.createLinearGradient(W / 2 - 260, 0, W / 2 + 260, 0);
                g.addColorStop(0, 'rgba(8,22,34,0)'); g.addColorStop(0.5, 'rgba(8,22,34,0.75)'); g.addColorStop(1, 'rgba(8,22,34,0)');
                ctx.fillStyle = g; ctx.fillRect(W / 2 - 260, 292, 520, 76);
                ctx.fillStyle = 'rgba(159,211,238,0.6)'; ctx.fillRect(W / 2 - 160, 293, 320, 1); ctx.fillRect(W / 2 - 160, 367, 320, 1);
                ctx.font = '600 30px Cinzel, Georgia, serif';
                ctx.save(); ctx.shadowColor = 'rgba(159,211,238,0.9)'; ctx.shadowBlur = 14;
                ctx.fillStyle = '#eaf7ff'; ctx.fillText(spaced(b.title), W / 2, 320); ctx.restore();
                ctx.font = '500 14px "Segoe UI", sans-serif'; ctx.fillStyle = '#9fd3ee'; ctx.fillText(b.sub, W / 2, 350);
                ctx.globalAlpha = 1;
            }
        }

        // Icône statique d'un type de bloc (carte de démarrage) — mêmes sprites que le jeu.
        static blockIcon(canvas, type) {
            const ctx = canvas.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
            const w = canvas.width - 4, h = Math.round(w * 24 / 72);
            ctx.save(); ctx.translate(2, (canvas.height - h) / 2);
            dessineBloc(ctx, type, PV(type), PV(type), 1, w, h);
            ctx.restore();
        }
    }
    const PV = t => E.PV[t];
    // Éclaircit (k > 0) ou assombrit (k < 0) une couleur #rrggbb.
    function shade(h, k) {
        const n = parseInt(h.slice(1), 16), f = v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
        return 'rgb(' + f((n >> 16) & 255) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
    }
    function spaced(s) { return s.split('').join(' '); }
    function hexRgb(h) { const n = parseInt(h.slice(1), 16); return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255); }
    function hexA(h, a) { return 'rgba(' + hexRgb(h) + ',' + a + ')'; }
    View.TEINTE_BONUS = TEINTE_BONUS;
    View.RELIEF = RELIEF;   // réglage des lueurs (et lecture par les tests)
    return View;
});

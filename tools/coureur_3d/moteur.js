// ============================================================
//  MOTEUR — la course, sans aucune dépendance à l'affichage : 60 pas/s fixes, hasard à graine.
//  Repère : u = travers du canyon, y = hauteur au-dessus du sol, d = distance (z = -d à l'écran).
// ============================================================
const Moteur = (function () {
    'use strict';
    const DT = 1 / 60, COUL = 2.15, SAUT = 6.5, GRAV = 16.5, T_GLISSE = .78, U_MUR = 3.42, H_MUR = 1.3, T_RUEE = .46, R_RUEE = 1.05, T_COMBO = 6.5, T_PERCE = .5, MAXM = 5, V0 = 10, VMAX = 17.5, HORIZON = 230, LONG = 400, FONDU = 140;
    // ambiance : 0 heure dorée, 1 embrasement, 2 nuit, 3 tempête, 4 aube (bascule au milieu du fondu)
    const zone = d => Math.floor((d + FONDU / 2) / LONG) % 5;
    const borne = (v, a, b) => v < a ? a : v > b ? b : v, lisse = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    function alea(g) { let n = g >>> 0; return () => { n += 0x6D2B79F5; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    // Tracé du canyon : les mêmes formules sont recopiées dans le shader du sable (GL_SOL)
    const axe = d => 15 * Math.sin(d * .0105) + 5.5 * Math.sin(d * .026 + 1), pente = d => .1575 * Math.cos(d * .0105) + .143 * Math.cos(d * .026 + 1);
    const cote = d => 2.2 * Math.sin(d * .017) + .9 * Math.sin(d * .043 + 2);
    function sol(x, d) { const u = x - axe(d), a = Math.abs(u); return cote(d) + .05 * Math.sin(d * .8 + Math.sin(u * .7) * 1.3) + lisse(4, 10, a) * 2.4 * (.7 + .4 * Math.sin(d * .07 + (u > 0 ? 2 : 0))); }
    function creer(graine) { const e = { r: alea(graine), t: 0, d: 0, u: 0, vu: 0, voie: 0, y: 0, vy: 0, air: false, glisse: 0, v: V0, ents: [], id: 1, seme: 42, score: 0, pts: 0, epice: 0, menace: 0, invul: 0, freine: 0, mort: null, tampon: null, tT: 0, ev: [], mur: 0, dalle: null, tMur: 0, veutMur: 0, ruee: 0, rc: 0, combo: 0, mult: 1, multMax: 1, tC: 0, tV: -9, vPrec: 0, tS: -9, tG: -9, chasse: false, prochV: 660, prochS: 400, abri: null, lente: false, lenT: 0, susp: 0, cotV: 0, suite: ['bloc', 'poutre', 'soldat', 'crevasse', 'dalle', 'fissure', 'tireur', 'ceinture', 'bouclier'], abattus: 0 }; semer(e); return e; }
    const met = (e, type, d, voie, o) => { const n = Object.assign({ id: e.id++, type, d, voie, u: voie * COUL, g: Math.floor(e.r() * 1000) }, o); e.ents.push(n); return n; };
    function epices(e, d0, d1, voie, haut) { for (let d = d0; d <= d1; d += 1.7) { const k = haut ? Math.sin(borne((d - d0) / (d1 - d0), 0, 1) * Math.PI) * haut : 0; met(e, 'epice', d, voie, { h: .75 + k }); } }
    // --- les motifs : chacun pose ses obstacles autour de d et rend la longueur qu'il occupe en plus
    const MOTIFS = {
        pilier(e, d, v, dur, libre, autres) { for (const k of autres) if (e.r() < .55 + .45 * dur) met(e, 'pilier', d + (e.r() - .5) * 2, k); epices(e, d - 5, d + 5, libre); return 0; },
        poutre(e, d, v, dur, libre) { met(e, 'poutre', d, 0); epices(e, d - 3, d + 3, libre); return 0; },
        crevasse(e, d, v, dur, libre) { met(e, 'crevasse', d, 0, { l: 2.6 + 1.6 * dur }); epices(e, d - v * .39, d + v * .39, libre, 1.15); return 0; },
        bloc(e, d, v, dur, libre, autres) { met(e, 'bloc', d, libre); for (const k of autres) if (e.r() < .4 + .5 * dur) met(e, e.r() < .5 ? 'pilier' : 'bloc', d, k); epices(e, d - v * .39, d + v * .39, libre, 1.15); return 0; },
        // une patrouille : le chemin tranquille contourne, l'épice est derrière la lame
        soldat(e, d, v, dur, libre, autres) { met(e, 'soldat', d, libre); if (e.r() < .25 + .6 * dur) met(e, 'soldat', d + .8, autres[0]); if (e.r() < .25 + .5 * dur) met(e, dur > .45 && e.r() < .55 ? 'bouclier' : 'pilier', d, autres[1]); epices(e, d + 2, d + 9, libre); return 3; },
        // tireur : il vise ton couloir, puis tire ; on change de couloir ou on glisse sous la balle
        tireur(e, d, v, dur, libre, autres) { const x = d + v * .5; met(e, 'tireur', x, libre); if (e.r() < .5 * dur) met(e, 'soldat', x + 1, autres[0]); epices(e, x + 2, x + 9, libre); return v * .5 + 3; },
        // bouclier Holtzman : la ruée rebondit, seule la lame lente traverse
        bouclier(e, d, v, dur, libre, autres) { met(e, 'bouclier', d, libre); if (e.r() < .3 + .5 * dur) met(e, e.r() < .5 ? 'soldat' : 'pilier', d + .6, autres[0]); epices(e, d + 2, d + 11, libre); return 5; },
        // ceinture à suspenseurs : à prendre, puis un gouffre à franchir en planant (ou par les parois)
        ceinture(e, d, v, dur, libre, autres) { met(e, 'ceinture', d, 0); epices(e, d - 6, d - 2, 0); const x = d + v * 1.3; for (let k = 0; k < 16; k++) met(e, 'epice', x + k * 1.7, 0, { h: 1 + 2.7 * Math.sin(Math.PI * Math.min(1, (k + 1) / 15)) }); return v * 1.3 + (() => { const l = MOTIFS.gouffre(e, x, v); /* un ruban d'épice en altitude : il se mérite à coups d'impulsions */ for (let k = 0; k < 18; k++) met(e, 'epice', x + l + 5 + k * 1.7, 0, { h: 3.7 + .8 * Math.sin(k * .55) }); return l; })(); },
        // passerelle du sietch : un seul couloir passe au-dessus du vide
        passerelle(e, d, v, dur, libre) { const l = v * 1.25; met(e, 'passerelle', d + l / 2, libre, { l }); epices(e, d + 1, d + l - 1, libre); return l; },
        // barrage fissuré : toute la largeur, il faut foncer dedans
        fissure(e, d, v, dur, libre) { met(e, 'fissure', d, 0); epices(e, d + 2, d + 9, libre); return 4; },
        // dalle : on court sur la paroi ; le sol, lui, est encombré
        dalle(e, d, v, dur) { const s = e.r() < .5 ? -1 : 1, l = 17 + v * .5, c = d + l / 2; met(e, 'dalle', c, s, { l, s }); for (let x = c - l / 2 + 3; x < c + l / 2 - 1; x += 1.7) met(e, 'epice', x, s, { u: s * 2.75, h: 2.3 }); /* rien de haut près de la paroi : le coureur, penché, passe au-dessus des blocs */ met(e, 'bloc', c + 2, 0); met(e, 'bloc', c + 4, s); if (dur > .3) met(e, e.r() < .5 ? 'pilier' : 'bloc', c - 1 + e.r() * 6, -s); return l; },
        // tempête : une rafale pousse d'un couloir, sauf si on glisse ; l'épice est du côté du vent
        rafale(e, d, v) { const s = e.r() < .5 ? -1 : 1; met(e, 'rafale', d, 0, { s }); epices(e, d + 3, d + 11, -s); return 6; },
        // aube : le sable-tambour résonne sous les pas et rapproche le ver
        tambour(e, d, v, dur, libre, autres) { for (const k of autres) if (e.r() < .6 + .4 * dur) met(e, 'tambour', d, k, { l: 5 }); epices(e, d - 4, d + 4, libre); return 2; },
        // gouffre : trop large pour un saut, une dalle de chaque côté
        gouffre(e, d, v) { const g = 6 + v * .22, l = g + v * 1.35, c = d + l / 2, m = c + l / 2 - g / 2 - v * .12; met(e, 'gouffre', m, 0, { l: g }); for (const s of [-1, 1]) { met(e, 'dalle', c, s, { l, s }); for (let x = m - g / 2; x < m + g / 2; x += 1.7) met(e, 'epice', x, s, { u: s * 2.75, h: 2.3 }); } return l; },
        repos(e, d, v, dur, libre) { epices(e, d - 7, d + 7, libre); return 0; }
    };
    // La chasse : il surgit derrière (rien à éviter), puis varie ses attaques ; la dernière engloutit toute la largeur
    //  perce : la gueule prend deux couloirs sur trois (feinte : elle change de côté) · onde : une vague à sauter · sillage : il file sous le sable vers ton couloir
    const V_ONDE = 11, V_SIL = 13;
    function chasse(e, d, v, dur) {
        const N = e.nCh = (e.nCh || 0) + 1, sp = v * Math.max(1.85, 2.3 - .1 * N), L = N === 1 ? ['perce', 'onde', 'sillage'] : [], r = e.r; met(e, 'chasse', d, 0, { l: v * (N === 1 ? 2.9 : 2.3), N }); epices(e, d + v * .5, d + v * 2.1, 0);
        for (let av = '', n = Math.min(8, 3 + N); N > 1 && L.length < n;) { const q = r(), m = q < .27 ? 'perce' : q < .45 ? 'feinte' : q < .64 ? 'onde' : q < .83 ? 'sillage' : q < .92 ? 'poutre' : 'crevasse'; if (m === av || (av === 'perce' && m === 'feinte')) continue; av = m; L.push(m); }
        let x = d + v * (N === 1 ? 4.6 : 3.9);
        for (const m of L) {
            if (m === 'perce' || m === 'feinte') { let c = r() < .5 ? -1 : 1; if (c === e.cotV && r() < .65) c = -c; e.cotV = c; met(e, 'gueule', x, 0, { c, u: c * 1.2, feinte: m === 'feinte' }); if (m === 'perce') epices(e, x - 3, x + 3, -c); }
            else if (m === 'onde') { met(e, 'onde', x + V_ONDE * 1.8, 0); epices(e, x - v * .36, x + v * .36, 0, 1.15); }
            else if (m === 'sillage') met(e, 'sillage', x + V_SIL * 1.8, 0, { vise: N > 2 ? 2 : 1 });
            else MOTIFS[m](e, x, v, dur, 0); x += sp; }
        // final : seule la roche l'arrête, une dalle de chaque côté
        { const l = v * 2.5, c = x + l * .5; for (const s of [-1, 1]) { met(e, 'dalle', c, s, { l, s }); for (let k = x + v * .5; k < x + l - 3; k += 1.7) met(e, 'epice', k, s, { u: s * 2.75, h: 2.3 }); } met(e, 'gueule', x + v * 1.45, 0, { c: 0, u: 0, plein: true }); x += l; }
        met(e, 'seme', x + v * .2, 0, { N }); for (const k of [-1, 0, 1]) epices(e, x + v * .5, x + v * .5 + 9, k); e.prochV = x + 640 + r() * 240; return x + v * .5 + 14;
    }
    // Le sietch : une centaine de mètres sous la roche, sans Harkonnens ni ver ; des passerelles et des lampes
    function sietch(e, d, v, dur) {
        const a = d + 4; let x = a + v * 1.1, k = 0; for (const m of ['passerelle', e.r() < .5 ? 'poutre' : 'bloc', 'passerelle', 'crevasse', 'passerelle']) { let libre = Math.floor(e.r() * 3) - 1; if (libre === k) libre = libre === 1 ? 0 : libre + 1; k = libre; x += MOTIFS[m](e, x, v, dur * .5, libre, [-1, 0, 1].filter(q => q !== libre)) + v * (1.25 - .2 * dur); }
        const f = x + 2; met(e, 'sietch', (a + f) / 2, 0, { l: f - a, a, b: f }); e.prochS = f + 640 + e.r() * 220; if (e.prochV < f + 60) e.prochV = f + 60; return f + v * .9;
    }
    function semer(e) {
        while (e.seme < e.d + HORIZON) {
            const r = e.r, d = e.seme, dur = lisse(0, 900, d), v = borne(V0 + d * .006, V0, VMAX), libre = Math.floor(r() * 3) - 1, autres = [-1, 0, 1].filter(k => k !== libre);
            if (d >= e.prochS && !e.suite.length) { e.seme = sietch(e, d, v, dur); continue; }
            if (d >= e.prochV && !e.suite.length) { e.seme = chasse(e, d + v * .6, v, dur); continue; }
            let m = e.suite.shift(); if (!m) { const q = r(); m = q < .10 ? 'pilier' : q < .19 ? 'poutre' : q < .27 ? 'crevasse' : q < .36 ? 'bloc' : q < .50 ? 'soldat' : q < .64 ? 'tireur' : q < .74 ? 'bouclier' : q < .82 ? 'fissure' : q < .89 ? 'dalle' : q < .94 ? 'gouffre' : q < .985 ? 'ceinture' : 'repos'; if (m === e.dernier) m = r() < .5 ? 'soldat' : 'bloc'; const z = zone(d), w = r(); if (z === 2 && w < .3) m = w < .1 ? 'tireur' : w < .2 ? 'bouclier' : 'soldat'; else if (z === 3 && w < .36) m = 'rafale'; else if (z === 4 && w < .34) m = 'tambour'; } e.dernier = m;
            e.seme += MOTIFS[m](e, d, v, dur, libre, autres) + v * (1.6 - .5 * dur) + r() * 5;
        }
    }
    const EV = (e, n, o) => e.ev.push(Object.assign({ n }, o));
    // une figure réussie nourrit le combo ; le multiplicateur monte tous les 4 crans et retombe si on n'en fait plus
    function figure(e, nom, pts, n = 1) { e.combo = Math.min(e.combo + n, MAXM * 4 - 1); const m = e.mult; e.mult = Math.min(MAXM, 1 + Math.floor(e.combo / 4)); e.multMax = Math.max(e.multMax, e.mult); e.tC = e.t; const g = pts * e.mult; e.pts += g; EV(e, 'figure', { nom, pts: g, plus: e.mult > m }); }
    const dalleEn = (e, s, d) => e.ents.find(n => n.type === 'dalle' && n.s === s && d > n.d - n.l / 2 && d < n.d + n.l / 2 - 2.5);
    function quitteMur(e, vy) { e.mur = 0; e.dalle = null; e.air = true; e.vy = vy; EV(e, 'murfin'); if (e.tMur > .35) figure(e, 'Paroi', 30, 2); }
    function agir(e, a) {
        if (e.mort) return;
        if (a === 'gauche' || a === 'droite') { const s = a === 'droite' ? 1 : -1;
            if (e.mur) { if (s !== e.mur) quitteMur(e, 3.4); return; }
            const k = e.voie + s; if (Math.abs(k) <= 1) { e.vPrec = e.voie; e.voie = k; e.tV = e.t; EV(e, 'voie'); } else { e.veutMur = .38; e.cotMur = s; } }
        else if (a === 'ruee') { e.tR = .18; } else if (a === 'lente') { e.lente = true; e.lenT = 0; } else if (a === 'finlente') e.lente = false;
        else { e.tampon = a; e.tT = .16; }
    }
    function meurs(e, c, o) { e.mort = c; EV(e, 'mort', Object.assign({ type: c }, o)); }
    function vide(e) { if (e.susp > 0) { e.susp = 1.7; e.rat = true; e.air = true; e.vy = 5; e.y = .07; e.glisse = 0; e.susp0 = e.t; EV(e, 'rebond'); return false; } meurs(e, 'crevasse'); return true; }
    function heurt(e, n) {
        if (e.invul > 0) return; n.touche = true; e.combo = 0; e.mult = 1; e.ruee = 0;
        if (e.menace > .12) { meurs(e, 'ver', { type: n.type }); return; }
        e.menace = 1; e.invul = 1.3; e.freine = 1; EV(e, 'heurt', { type: n.type, u: n.type === 'fissure' ? e.u : n.u, d: n.d, id: n.id });
    }
    function brise(e, n) { n.pris = true; const s = n.type !== 'fissure', bo = n.type === 'bouclier'; if (s) e.abattus++; EV(e, 'brise', { type: n.type, id: n.id, u: s ? n.u : e.u, d: n.d }); figure(e, bo ? 'Bouclier percé' : s ? 'Tranché' : 'Barrage brisé', bo ? 90 : s ? 50 : 40, bo ? 3 : 2); e.rc = Math.min(e.rc, .3); }
    function tick(e) {
        if (e.mort) return; e.t += DT; const v0 = borne(V0 + e.d * .006, V0, VMAX); e.freine = Math.max(0, e.freine - DT / 1.1);
        // ruée : un bond en avant, lame tendue
        e.zone = zone(e.d); e.rc = Math.max(0, e.rc - DT * (e.zone === 2 ? 1.7 : 1)); e.tR = Math.max(0, (e.tR || 0) - DT); if (e.tR > 0 && e.rc <= 0 && !e.mur) { e.ruee = T_RUEE; e.rc = R_RUEE; e.tR = 0; e.glisse = 0; EV(e, 'ruee'); } e.ruee = Math.max(0, e.ruee - DT);
        e.susp = Math.max(0, e.susp - DT); if (e.rat && !e.air) { e.rat = false; e.susp = 0; } e.perce = Math.max(0, (e.perce || 0) - DT); e.kP = (e.kP === undefined ? 1 : e.kP); e.kP += ((e.perce > 0 ? .26 : 1) - e.kP) * Math.min(1, 14 * DT); e.lame = e.lente && e.ruee <= 0 && !e.air && !e.mur && e.lenT < 1.5; if (e.lame) { e.lenT += DT; e.glisse = 0; }
        { const z = e.ents.find(n => n.type === 'sietch' && e.d > n.a && e.d < n.b); if (z && !e.abri) { e.menace = 0; e.susp = 0; EV(e, 'abri'); } else if (!z && e.abri) EV(e, 'dehors'); e.abri = z || null; }
        e.v = v0 * (1 - .42 * e.freine) * (e.lame ? .62 : 1) * e.kP * (1 + .55 * lisse(0, .14, e.ruee)); e.d += e.v * DT; e.pts += e.v * DT * e.mult;
        if (e.mult > 1 && e.t - e.tC > T_COMBO) { e.combo = (e.mult - 2) * 4; e.mult--; e.tC = e.t; }
        // paroi : le geste vers l'extérieur reste en mémoire un instant, pour qui s'y prend un peu tôt
        e.veutMur = Math.max(0, e.veutMur - DT); if (e.veutMur > 0 && !e.mur && e.voie === e.cotMur) { const n = dalleEn(e, e.cotMur, e.d); if (n) { e.mur = e.cotMur; e.dalle = n; e.tMur = 0; e.veutMur = 0; e.air = false; e.vy = 0; e.glisse = 0; e.ruee = 0; e.tT = 0; EV(e, 'mur', { s: e.mur }); } }
        const cap = e.mur ? e.mur * U_MUR : e.voie * COUL, av = e.u; e.u += borne((cap - e.u) * 13, -11, 11) * DT; e.vu = (e.u - av) / DT;
        if (e.mur) { e.tMur += DT; e.y += (H_MUR + .25 * Math.sin(Math.min(1, e.tMur / .9) * Math.PI) - e.y) * 11 * DT; if (e.tT > 0) { const a = e.tampon; e.tT = 0; quitteMur(e, a === 'saut' ? 5.6 : 0); } else if (e.d > e.dalle.d + e.dalle.l / 2 - .9) quitteMur(e, 3.4); }
        else if (e.tT > 0) { e.tT -= DT; if (e.tampon === 'saut' && e.air && e.susp > 0 && e.t - (e.tI || -9) > .15) { e.vy = Math.max(e.vy, 4.8 * borne(1 - (e.y - 1.1) / 4.2, .2, 1)); e.susp = Math.max(.01, e.susp - .3); e.tI = e.t; e.tT = 0; EV(e, 'impulsion'); }
            else if (e.tampon === 'saut' && !e.air) { e.air = true; e.vy = SAUT; e.glisse = 0; e.tT = 0; e.tS = e.t; EV(e, 'saut'); } else if (e.tampon === 'glisse') { if (e.air) e.vy = Math.min(e.vy, -11); else { e.glisse = T_GLISSE; e.tT = 0; e.tG = e.t; EV(e, 'glisse'); } } }
        if (e.air) { e.vy -= GRAV * (e.susp > 0 ? .34 : 1) * DT; e.y += e.vy * DT; if (e.y <= 0) { EV(e, 'sol', { f: -e.vy }); e.y = 0; e.vy = 0; e.air = false; } } else if (e.glisse > 0) e.glisse = Math.max(0, e.glisse - DT);
        if (!e.chasse) e.menace = Math.max(0, e.menace - DT / 9); e.invul = Math.max(0, e.invul - DT); const tete = e.glisse > .06 ? .8 : 1.75;
        for (const n of e.ents) { const dd = n.d - e.d, du = Math.abs(n.u - e.u), ty = n.type; if (n.pris || n.touche) continue;
            if (ty === 'onde' || ty === 'sillage') { const w = ty === 'onde' ? V_ONDE : V_SIL, t = dd / (e.v + w); if (!n.part) { if (t < 1.8) { n.part = true; if (ty === 'sillage') { n.voie = e.voie; n.u = n.voie * COUL; } EV(e, ty, { id: n.id, u: n.u, d: n.d }); } continue; } n.d -= w * DT;
                if (ty === 'sillage') { if (n.vise > 1 && t < 1.0) { n.vise = 1; if (n.voie !== e.voie) { n.voie = e.voie; EV(e, 'devie', { u: n.voie * COUL, d: n.d }); } } n.u += borne((n.voie * COUL - n.u) * 12, -9, 9) * DT; }
                if (!e.mur && Math.abs(dd) < (ty === 'onde' ? .7 : 1.2) && (ty === 'onde' ? e.y < .45 : Math.abs(e.u - n.u) < 1.2 && e.y < 1)) heurt(e, n); else if (dd < -1.3) { n.pris = true; figure(e, ty === 'onde' ? 'Onde franchie' : 'Sillage esquivé', 40, 2); } if (e.mort) return; continue; }
            if (ty === 'gueule') { const t = dd / e.v; if (!n.g1 && t < 2.3) { n.g1 = true; if (n.feinte) { n.c = -n.c; n.u = -n.u; } EV(e, 'gronde', { id: n.id, u: n.u, d: n.d, c: n.c, plein: n.plein, feinte: n.feinte }); } if (n.feinte && t < 1.6) { n.feinte = false; n.c = -n.c; n.u = -n.u; EV(e, 'feinte', { u: n.u, d: n.d, c: n.c }); }
                if (n.plein) { if (!n.g2 && t < 1.0) { n.g2 = true; EV(e, 'perce', { id: n.id, u: 0, d: n.d, c: 0, plein: true }); } if (Math.abs(dd) < 2.1 && !e.mur && e.y < 3) { meurs(e, 'gueule', { u: 0, d: n.d }); return; } if (!n.vu && dd < -2.2) { n.vu = true; figure(e, 'Sous sa gueule', 120, 3); } continue; } if (!n.g2 && t < 1.2) { n.g2 = true; EV(e, 'perce', { id: n.id, u: n.u, d: n.d, c: n.c }); } if (Math.abs(dd) < 1.9 && e.u * n.c > -1.05) { meurs(e, 'gueule', { u: n.u, d: n.d }); return; } if (!n.vu && dd < -2) { n.vu = true; figure(e, 'Esquive', 25, 1); } continue; }
            if (ty === 'chasse') { if (dd < 0) { n.pris = true; e.chasse = true; e.tCh = e.t; e.lCh = n.l / e.v; EV(e, 'chasse', { l: n.l, N: n.N }); } continue; } if (ty === 'seme') { if (dd < 0) { n.pris = true; e.chasse = false; e.menace = 0; EV(e, 'seme'); figure(e, 'Ver semé', 150 + 100 * n.N, 4); } continue; }
            if (ty === 'rafale') { if (!n.g1 && dd / e.v < 1.1) { n.g1 = true; EV(e, 'souffle', { s: n.s }); } if (dd < 0) { n.pris = true; if (e.mur) continue; if (e.glisse > 0) figure(e, 'Ancré', 30, 2); else if (Math.abs(e.voie + n.s) <= 1) { e.voie += n.s; EV(e, 'pousse', { s: n.s }); } } continue; }
            if (ty === 'tireur') { const t = dd / e.v; if (!n.vise && t < 1.95 && t > .7) { n.vise = true; n.cib = e.voie; EV(e, 'vise', { id: n.id }); } if (n.vise && !n.tire && t < 1.25) { n.tire = true; e.tirs = (e.tirs || []); e.tirs.push(n); EV(e, 'tir', { id: n.id, u: n.u, d: n.d }); } }
            if (ty === 'trait') { n.d -= 20 * DT; if (Math.abs(n.d - e.d) < .75 && du < .8 && !e.mur && e.y < 1.2 && e.y + tete > 1.2) heurt(e, n); else if (!n.vu && n.d < e.d - .8) { n.vu = true; if (n.voie === e.voie || e.t - e.tV < 1.3) figure(e, 'Balle esquivée', 25, 1); } if (e.mort) return; continue; }
            if (dd > 6 && ty !== 'passerelle' || dd < -5 && ty !== 'passerelle' || ty === 'dalle' || ty === 'sietch') continue;
            if (ty === 'ceinture') { if (Math.abs(dd) < .9 && du < 1.1) { n.pris = true; e.susp = 9; EV(e, 'ceinture', { u: n.u, d: n.d }); } continue; }
            if (ty === 'passerelle') { if (Math.abs(dd) < n.l / 2 - .5 && e.y < .06 && !e.air && Math.abs(e.u - n.u) > 1.15) { if (vide(e)) return; } continue; }
            if (ty === 'tambour') { if (Math.abs(dd) < n.l / 2 - .3 && du < .95 && e.y < .06 && !e.air && !e.mur) { n.touche = true; e.menace = Math.max(e.menace, .85); EV(e, 'tambour', { u: n.u, d: n.d, id: n.id }); } continue; }
            if (ty === 'epice') { if (Math.abs(dd) < .8 && du < .95 && n.h > e.y - .3 && n.h < e.y + tete + .35) { n.pris = true; e.epice++; e.pts += (e.zone === 1 ? 10 : 5) * e.mult; e.serie = e.t - (e.tE || -9) < .5 ? (e.serie || 0) + 1 : 0; e.tE = e.t; EV(e, 'epice', { u: n.u, d: n.d, h: n.h, k: Math.min(7, e.serie >> 1) }); } continue; }
            if (ty === 'crevasse' || ty === 'gouffre') { if (Math.abs(dd) < n.l / 2 - .45 && e.y < .06 && !e.air && !e.mur) { if (vide(e)) return; } }
            else if (ty === 'poutre') { if (Math.abs(dd) < .5 && e.y + tete > 1.3 && e.y < 2.3) heurt(e, n); }
            else if (ty === 'bouclier') { if (n.perce !== undefined) { n.perce += DT; if (n.perce >= T_PERCE) brise(e, n); } else if (du < 1.15) { if (e.lame && dd < 2.5 && dd > -.5) { n.perce = 0; e.perce = T_PERCE; e.invul = Math.max(e.invul, T_PERCE + .1); EV(e, 'fremit', { id: n.id, u: n.u, d: n.d }); } else if (Math.abs(dd) < .75 && e.y < 1.9) { if (e.ruee > 0) EV(e, 'repousse', { id: n.id, u: n.u, d: n.d }); heurt(e, n); } } }
            else if (ty === 'soldat' || ty === 'tireur' || ty === 'fissure') { const la = ty === 'fissure' || du < 1.15; if (la && e.ruee > 0 && dd < 1.7 && dd > -.5) brise(e, n); else if (la && Math.abs(dd) < .62 && e.y < (ty === 'fissure' ? 2.9 : 1.7)) heurt(e, n); }
            else if (Math.abs(dd) < .62 && du < 1.1 && !e.mur) { if (ty === 'pilier' || e.y < .62) heurt(e, n); else n.saute = true; }
            if (e.mort) return;
            if (!n.vu && dd < -.7 && !n.touche && !n.pris) { n.vu = true; const R = .7 / e.v;
                if (ty === 'pilier' || ty === 'soldat' || ty === 'bouclier' || ty === 'tireur') { if (e.vPrec === n.voie && e.voie !== n.voie && e.t - e.tV < .34 + R) figure(e, 'Juste !', 20, 2); else if (Math.abs(n.voie - e.voie) === 1) EV(e, 'frole'); }
                else if (ty === 'bloc') { if (n.saute) e.t - e.tS < .34 + R ? figure(e, 'Juste !', 20, 2) : figure(e, 'Saut', 10, 1); }
                else if (ty === 'poutre') e.t - e.tG < .30 + R ? figure(e, 'Juste !', 20, 2) : figure(e, 'Glissade', 10, 1);
                else if (ty === 'crevasse' && !e.mur) figure(e, 'Saut', 10, 1); }
        }
        // les balles partent après le tour des obstacles, vers le couloir visé
        if (e.tirs && e.tirs.length) { for (const n of e.tirs) if (!n.pris) met(e, 'trait', n.d - 1, n.cib, { h: 1.2, o: n.u }); e.tirs.length = 0; }
        if (e.ents.length && e.ents[0].d < e.d - 26) e.ents = e.ents.filter(n => n.d + (n.l || 0) / 2 > e.d - 26);
        e.score = Math.floor(e.pts); semer(e);
    }
    // Pilote automatique : regarde l'obstacle suivant et choisit le geste (démonstration et tests)
    function pilote(e, brave) {
        if (e.mur) return;
        { const va = b => { if (b > e.voie) agir(e, 'droite'); else if (b < e.voie) agir(e, 'gauche'); }, o = e.ents.find(n => n.type === 'onde' && n.part && n.d > e.d), s = e.ents.find(n => n.type === 'sillage' && n.part && n.d > e.d), p = e.ents.find(n => n.type === 'gueule' && n.plein && n.d > e.d && n.d < e.d + e.v * 2.2);
          if (o && !e.air && (o.d - e.d) / (e.v + V_ONDE) < .28) agir(e, 'saut'); if (s && (s.d - e.d) / (e.v + V_SIL) < .7 && s.voie === e.voie) { va(e.voie ? 0 : e.r() < .5 ? -1 : 1); return; }
          if (p) { const c = e.voie || 1; if (e.voie !== c) va(c); else if (!e.air && dalleEn(e, c, e.d)) agir(e, c > 0 ? 'droite' : 'gauche'); return; } }
        { const b = e.ents.find(n => n.type === 'trait' && n.d > e.d && n.voie === e.voie && (n.d - e.d) / (e.v + 20) < .3); if (b && !e.air && e.glisse < .2) agir(e, 'glisse'); const h = e.ents.find(n => n.type === 'bouclier' && !n.pris && n.voie === e.voie && n.d > e.d - .5 && n.d < e.d + e.v * .5); if (h && !e.lente) agir(e, 'lente'); else if (!h && e.lente) agir(e, 'finlente'); } const va = b => { if (b > e.voie) agir(e, 'droite'); else if (b < e.voie) agir(e, 'gauche'); };
        const O = { pilier: 1, bloc: 1, poutre: 1, crevasse: 1, soldat: 1, fissure: 1, gouffre: 1, gueule: 1, tambour: 1, tireur: 1, bouclier: 1, passerelle: 1 }, dl = e.voie && !e.air && e.susp < 1.5 && dalleEn(e, e.voie, e.d); if (dl && e.d < dl.d) { agir(e, e.voie > 0 ? 'droite' : 'gauche'); return; } const a = e.ents.filter(n => O[n.type] && !n.pris && n.d + (n.type === 'gueule' ? 2 : (n.l || 0) / 2) > e.d - .5 && n.d < e.d + e.v * (n.type === 'gueule' || n.type === 'gouffre' ? 2 : 1.3)); if (brave && e.susp < 1.5) { const f = e.ents.find(n => n.type === 'dalle' && n.d - n.l / 2 > e.d && n.d - n.l / 2 < e.d + e.v * .9); if (f && !a.some(n => n.d < f.d - f.l / 2)) { va(f.s); return; } }
        if (brave && !a.some(n => n.d < e.d + e.v * .8)) { const c = e.ents.find(n => n.type === 'ceinture' && !n.pris && n.d > e.d && n.d < e.d + e.v * 1.6); if (c && !a.some(n => n.d < c.d)) { va(c.voie); return; } }
        if (!a.length) return;
        a.sort((x, y) => x.d - y.d); const d0 = a[0].d, L = a.filter(n => n.d < d0 + 2.2), t = (d0 - e.d) / e.v, g = L.find(n => n.type === 'gueule'), gf = L.find(n => n.type === 'gouffre');
        if (g) { va(-g.c); return; } { const p = a.find(n => n.type === 'passerelle'); if (p && !L.some(n => n.type !== 'passerelle' && n.d < p.d - p.l / 2)) { va(p.voie); return; } } { const c = brave && e.ents.find(n => n.type === 'ceinture' && !n.pris && n.d > e.d && n.d < a[0].d); if (c) { va(c.voie); return; } }
        if (gf && e.susp > 1) { if (!e.air && (gf.d - gf.l / 2 - e.d) / e.v < .25) agir(e, 'saut'); return; } if (gf) { const s = e.voie || 1; va(s); if (e.voie === s && !e.air && (gf.d - gf.l / 2 - e.d) / e.v < .42) agir(e, s > 0 ? 'droite' : 'gauche'); return; }
        const bouche = k => L.some(n => (n.type === 'pilier' || n.type === 'tambour' || (n.type === 'bouclier' && !brave)) && n.voie === k), arme = k => L.some(n => (n.type === 'soldat' || n.type === 'tireur') && n.voie === k), bas = k => L.some(n => n.type === 'bloc' && n.voie === k), c = [0, -1, 1].map(k => e.voie + k).filter(k => Math.abs(k) <= 1).concat([-1, 0, 1]);
        const cib = brave && (L.find(n => n.type === 'soldat' || n.type === 'tireur') || L.find(n => n.type === 'bouclier')), but = cib ? cib.voie : c.find(k => !bouche(k)) ?? e.voie; va(but); if ((arme(e.voie) || L.some(n => n.type === 'fissure')) && t < .3) agir(e, 'ruee');
        const cr = L.find(n => n.type === 'crevasse'); if (L.some(n => n.type === 'poutre') && t < .28 && !e.air && e.glisse <= 0) agir(e, 'glisse'); if ((cr && (cr.d - cr.l / 2 - e.d) / e.v < .16) || (bas(e.voie) && t < .3)) if (!e.air) agir(e, 'saut');
    }
    return { LONG, FONDU, zone, DT, COUL, HORIZON, U_MUR, T_RUEE, R_RUEE, T_COMBO, borne, lisse, alea, axe, pente, cote, sol, creer, tick, agir, pilote };
})();

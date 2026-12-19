'use strict';
// ============================================================
// planner_blueprints.js — Gabarits (« blueprints ») du constructeur de base (2026-12-19).
//
// Un blueprint n'est PAS une image : c'est une liste de fondations carrées et triangulaires
// (Foundation / Foundation_Wedge du jeu) avec position et rotation en cm. Il s'affiche en fond à
// la bonne taille sans aucun calibrage, et se pose pour de vrai d'un coup.
//
// Géométrie exacte : un sommet de pavage carrés-triangles s'écrit a·u0 + b·u1 + c·u2 + d·u3, où uk
// est le côté (512 cm) tourné de k×30°, avec u4 = u2 − u0, u5 = u3 − u1 et u(k+6) = −uk. Les formes
// sont construites dans ces coordonnées entières puis converties en pièces : aucune approximation,
// les triangles retombent exactement où le jeu les accrocherait (leur pointe s'arrête avant le bord
// de la case voisine, d'où le décalage visible sur la grille carrée).
//
// Trois sources : la géométrie (hexagones, tours rondes, bandes, ci-dessous), « Enregistrer la
// sélection comme blueprint » dans le constructeur, et les planches de la guilde LUES SUR IMAGES par
// tools/lire_blueprints.mjs (planner_blueprints_galerie.js, généré). La lecture trouve l'échelle et
// l'angle, suit les traits de sommet en sommet en coordonnées exactes, puis se contrôle (pas de
// tuiles superposées, pas de trait isolé, part du dessin hors tuiles) ; chaque forme retenue a aussi
// été regardée en superposition sur son image. Sur les planches d'origine (basse définition, traits
// pâles) elle échouait : il faut les PNG agrandis (×4) de la guilde.
//
// Pur, sans Three ni DOM.
// ============================================================

import { FORMES_LUES } from './planner_blueprints_galerie.js?v=lot68planches';

export const COTE_CM = 512;

const BASE = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [-1, 0, 1, 0], [0, -1, 0, 1]];
export function dir(k) {
  k = ((k % 12) + 12) % 12;
  return k < 6 ? BASE[k] : BASE[k - 6].map(v => -v);
}
const plus = (...ps) => ps.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2], s[3] + p[3]], [0, 0, 0, 0]);
const fois = (n, p) => p.map(v => v * n);
const C30 = Math.cos(Math.PI / 6);
/** Point exact → (x, y) en côtés, repère mathématique (y vers le haut). */
export function versXY(p) {
  return { x: p[0] + p[1] * C30 + p[2] * 0.5, y: p[1] * 0.5 + p[2] * C30 + p[3] };
}

// ── Briques ─────────────────────────────────────────────────────────────────────────────
const tri = (...s) => ({ type: 'triangle', sommets: s });
const car = (...s) => ({ type: 'carre', sommets: s });
/** Grand triangle de côté n, sommet O, côtés selon uk et u(k+2) : n² petits triangles. */
function grandTriangle(O, k, n) {
  const a = dir(k), b = dir(k + 2), out = [];
  for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) {
    const P = plus(O, fois(i, a), fois(j, b));
    out.push(tri(P, plus(P, a), plus(P, b)));
    if (i + j < n - 1) out.push(tri(plus(P, a), plus(P, a, b), plus(P, b)));
  }
  return out;
}
/** Bloc de carrés n × m, coin O, côtés selon uk (n) et u(k+3) (m). */
function blocCarres(O, k, n, m = n) {
  const a = dir(k), b = dir(k + 3), out = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const P = plus(O, fois(i, a), fois(j, b));
    out.push(car(P, plus(P, a), plus(P, a, b), plus(P, b)));
  }
  return out;
}
/** Hexagone de côté n (6n² triangles), centre O. */
function hexagone(O, n) {
  const out = [];
  for (let s = 0; s < 6; s++) out.push(...grandTriangle(O, 2 * s, n));
  return out;
}
/**
 * Dodécagone régulier de côté n (« tour ronde ») : hexagone de côté n au centre, un bloc n × n de
 * carrés sur chacun de ses 6 côtés, un grand triangle de côté n dans chacun des 6 creux.
 * 6n² carrés + 12n² triangles.
 */
function dodecagone(O, n) {
  const out = hexagone(O, n);
  for (let s = 0; s < 6; s++) {
    const k = 2 * s;
    const V = plus(O, fois(n, dir(k)));                     // sommet de l'hexagone
    out.push(...blocCarres(V, k + 1, n));                   // vers l'extérieur u(k+1), le long du côté u(k+4)
    out.push(...grandTriangle(V, k - 1, n));                // creux en V, entre les normales k−1 et k+1
  }
  return out;
}
/** Bande de triangles alternés : n pointes d'un côté. */
function bandeTriangles(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const P = fois(i, dir(0));
    out.push(tri(P, plus(P, dir(0)), plus(P, dir(2))));
    if (i < n - 1) out.push(tri(plus(P, dir(0)), plus(P, dir(0), dir(2)), plus(P, dir(2))));
  }
  return out;
}

/** Tuile lue sur une planche : [type 'c'|'t', a, b, c, d, k, clair] → sommets exacts. */
function tuileLue([t, a, b, c, d, k, clair]) {
  const P = [a, b, c, d];
  const s = t === 'c' ? [P, plus(P, dir(k)), plus(P, dir(k), dir(k + 3)), plus(P, dir(k + 3))] : [P, plus(P, dir(k)), plus(P, dir(k + 2))];
  return { type: t === 'c' ? 'carre' : 'triangle', sommets: s, clair: !!clair };
}

/** Galerie de départ. Chaque entrée : { id, nom, groupe, tuiles() }. */
export const GALERIE = [
  // Planches de la guilde (tools/lire_blueprints.mjs) : lues sur les images, contrôlées une par une.
  ...FORMES_LUES.map(f => ({ id: 'planche-' + f.code, nom: f.nom, groupe: f.groupe, tuiles: () => f.tuiles.map(tuileLue) })),
  ...[1, 2, 3, 4].map(n => ({ id: 'hexagone-' + n, nom: n === 1 ? 'Hexagone' : `Hexagone ×${n}`, groupe: 'Hexagones',
    tuiles: () => hexagone([0, 0, 0, 0], n) })),
  ...[1, 2, 3, 4, 5, 6].map(n => ({ id: 'tour-' + n, nom: `Tour ronde ${n}`, groupe: 'Tours rondes (dodécagones)',
    tuiles: () => dodecagone([0, 0, 0, 0], n) })),
  { id: 'bande-4', nom: 'Bande de triangles', groupe: 'Bordures', tuiles: () => bandeTriangles(4) },
  { id: 'bande-8', nom: 'Bande de triangles ×8', groupe: 'Bordures', tuiles: () => bandeTriangles(8) },
];

// ── Tuiles → pièces ─────────────────────────────────────────────────────────────────────
/**
 * Tuiles exactes → pièces du constructeur : { forme: 'carre'|'triangle', x, y (cm), rotation }.
 * Rotation au sens du moteur de sockets (j(x, y, deg) : x' = x cos + y sin, y' = −x sin + y cos) ;
 * un carré est centré sur son origine, un triangle sur son centre de gravité, pointe vers −y à 0°.
 */
export function tuilesEnPieces(tuiles) {
  const brut = [];
  const vus = new Set();
  for (const t of tuiles) {
    const pts = t.sommets.map(versXY).map(v => ({ x: v.x * COTE_CM, y: -v.y * COTE_CM }));
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const cle = Math.round(cx) + ',' + Math.round(cy);
    if (vus.has(cle)) continue;
    vus.add(cle);
    let rot;
    if (t.type === 'carre') {
      const mx = (pts[0].x + pts[1].x) / 2 - cx, my = (pts[0].y + pts[1].y) / 2 - cy;
      rot = Math.atan2(-my, mx) * 180 / Math.PI;
      rot = (((Math.round(rot / 30) * 30) % 90) + 90) % 90;
    } else {
      const vx = pts[0].x - cx, vy = pts[0].y - cy;
      rot = Math.atan2(-vx, -vy) * 180 / Math.PI;
      rot = (((Math.round(rot / 30) * 30) % 120) + 120) % 120;
    }
    brut.push({ forme: t.type, x: cx, y: cy, rotation: rot, ...(t.clair ? { clair: 1 } : {}) });
  }
  return recentrer(brut);
}

/** Recentre un gabarit : son carré droit le plus central sur le centre d'une case, sinon son centre en (0,0). */
export function recentrer(pieces) {
  if (!pieces.length) return [];
  const mx = pieces.reduce((s, p) => s + p.x, 0) / pieces.length, my = pieces.reduce((s, p) => s + p.y, 0) / pieces.length;
  const droits = pieces.filter(p => p.forme === 'carre' && Math.abs(p.rotation % 90) < 1);
  let dx = -mx, dy = -my;
  if (droits.length) {
    const ref = droits.reduce((m, p) => Math.hypot(p.x - mx, p.y - my) < Math.hypot(m.x - mx, m.y - my) ? p : m);
    dx = 256 - ref.x; dy = 256 - ref.y;
  }
  return pieces.map(p => ({ forme: p.forme, x: +(p.x + dx).toFixed(2), y: +(p.y + dy).toFixed(2), rotation: p.rotation, ...(p.clair ? { clair: 1 } : {}) }));
}

/** Rotation d'un gabarit de deg (multiple de 30), au sens du moteur, puis recentrage. */
export function tournerPieces(pieces, deg) {
  const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return recentrer(pieces.map(p => {
    const per = p.forme === 'carre' ? 90 : 120;
    return { forme: p.forme, x: p.x * c + p.y * s, y: -p.x * s + p.y * c,
      rotation: Math.round((((p.rotation + deg) % per) + per) % per), ...(p.clair ? { clair: 1 } : {}) };
  }));
}

/** Pièces d'un gabarit de la galerie (mémorisées). */
const cache = new Map();
export function piecesGalerie(id) {
  if (!cache.has(id)) {
    const g = GALERIE.find(e => e.id === id);
    cache.set(id, g ? tuilesEnPieces(g.tuiles()) : []);
  }
  return cache.get(id);
}

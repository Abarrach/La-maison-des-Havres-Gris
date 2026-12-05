#!/usr/bin/env node
'use strict';
/**
 * build_carte_relief.js — Carte HD d'une région, tirée du relief du jeu (2026-11-27).
 *
 * Le jeu n'a pas d'image de sa carte : la carte plein écran est une scène 3D. Il a en
 * revanche le terrain, en tuiles de paysage (heightmap_xN_yM.umap). DuneExtract --terrain
 * en sort, par tuile, la texture d'élévation (PNG, hauteur 16 bits = R×256 + G) et la
 * disposition de ses composants (JSON). Ce script :
 *   1. recolle les composants (section × 254 quads, 2 sous-sections de 127 dont le bord est
 *      dupliqué dans la texture) en un seul champ de hauteurs ;
 *   2. l'ombre (lumière du nord-ouest, comme les cartes papier) ;
 *   3. le colore par le masque de biomes de la carte du jeu (désert / toundra / calotte),
 *      calé comme les lieux de polarcap.html : u = (X + E) / 2E, v = (Y + E) / 2E ;
 *   4. écrit un PNG (à convertir en JPEG/WebP pour le site).
 *
 * Usage :
 *   node tools/build_carte_relief.js --terrain <dossier DuneExtract --terrain>
 *        --masque <image du masque de biomes, PNG 8 bits> --out <fichier.png>
 *        [--quad-cm 80] [--z-cm 100]
 *
 * Aucune dépendance : lecture/écriture PNG à la main (zlib de Node).
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const DOSSIER = arg('terrain'), MASQUE = arg('masque'), OUT = arg('out');
const QUAD_CM = +arg('quad-cm', 80);   // 406 400 cm de carte / 5 080 quads
const Z_CM = +arg('z-cm', 100);        // échelle Z du paysage : hauteur = (h − 32768) / 128 × Z
if (!DOSSIER || !OUT) { console.error('Usage : node tools/build_carte_relief.js --terrain <dossier> --masque <png> --out <png>'); process.exit(1); }

// ── PNG ──────────────────────────────────────────────────────────────────────
function lirePng(f) {
  const b = fs.readFileSync(f);
  let pos = 8, w, h, type, prof;
  const idat = [];
  while (pos < b.length) {
    const len = b.readUInt32BE(pos), nom = b.toString('ascii', pos + 4, pos + 8), d = b.slice(pos + 8, pos + 8 + len);
    if (nom === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); prof = d[8]; type = d[9]; if (d[12] !== 0) throw new Error('PNG entrelacé : ' + f); }
    else if (nom === 'IDAT') idat.push(d);
    pos += 12 + len;
  }
  if (prof !== 8) throw new Error(`PNG ${prof} bits non géré : ${f}`);
  const can = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  const brut = zlib.inflateSync(Buffer.concat(idat)), ligne = w * can, data = Buffer.alloc(h * ligne);
  for (let y = 0; y < h; y++) {
    const filtre = brut[y * (ligne + 1)], src = brut.subarray(y * (ligne + 1) + 1, (y + 1) * (ligne + 1));
    for (let x = 0; x < ligne; x++) {
      const a = x >= can ? data[y * ligne + x - can] : 0, bb = y ? data[(y - 1) * ligne + x] : 0;
      const c = (x >= can && y) ? data[(y - 1) * ligne + x - can] : 0;
      let v = src[x];
      if (filtre === 1) v += a; else if (filtre === 2) v += bb; else if (filtre === 3) v += (a + bb) >> 1;
      else if (filtre === 4) { const p = a + bb - c, pa = Math.abs(p - a), pb = Math.abs(p - bb), pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? bb : c); }
      data[y * ligne + x] = v & 255;
    }
  }
  return { w, h, can, data };
}
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function ecrirePng(f, w, h, rgb) {
  const brut = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) rgb.copy(brut, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const bloc = (nom, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const t = Buffer.concat([Buffer.from(nom), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(t)); return Buffer.concat([l, t, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', zlib.deflateSync(brut, { level: 6 })), bloc('IEND', Buffer.alloc(0))]));
}

// ── 1. Recollage ─────────────────────────────────────────────────────────────
const composants = [];
for (const f of fs.readdirSync(DOSSIER).filter(f => /^heightmap_x\d+_y\d+\.json$/.test(f))) {
  const tuile = f.slice(0, -5);
  for (const c of JSON.parse(fs.readFileSync(path.join(DOSSIER, f), 'utf8'))) {
    const p = c.Properties || {};
    const tex = String(p.HeightmapTexture?.ObjectName || '').split('.').pop().replace(/'$/, '');
    composants.push({ tuile, tex, bx: p.SectionBaseX || 0, by: p.SectionBaseY || 0, q: p.ComponentSizeQuads,
      sq: p.SubsectionSizeQuads, ns: p.NumSubsections || 1, ox: p.HeightmapScaleBias?.Z || 0, oy: p.HeightmapScaleBias?.W || 0 });
  }
}
if (!composants.length) { console.error('Aucun composant de paysage dans ' + DOSSIER); process.exit(1); }
const minX = Math.min(...composants.map(c => c.bx)), minY = Math.min(...composants.map(c => c.by));
const W = Math.max(...composants.map(c => c.bx + c.q)) - minX + 1, H = Math.max(...composants.map(c => c.by + c.q)) - minY + 1;
const haut = new Float32Array(W * H).fill(NaN);
const textures = new Map();
for (const c of composants) {
  const cle = c.tuile + '__' + c.tex;
  if (!textures.has(cle)) textures.set(cle, lirePng(path.join(DOSSIER, cle + '.png')));
  const t = textures.get(cle), pas = c.sq + 1;          // texels par sous-section (bord dupliqué)
  for (let sy = 0; sy < c.ns; sy++) for (let sx = 0; sx < c.ns; sx++) for (let j = 0; j <= c.sq; j++) for (let i = 0; i <= c.sq; i++) {
    const tx = Math.round(c.ox * t.w) + sx * pas + i, ty = Math.round(c.oy * t.h) + sy * pas + j;
    const o = (ty * t.w + tx) * t.can;
    const h16 = t.data[o] * 256 + t.data[o + 1];
    const x = c.bx - minX + sx * c.sq + i, y = c.by - minY + sy * c.sq + j;
    haut[y * W + x] = (h16 - 32768) / 128 * Z_CM;
  }
}
textures.clear();
let hmin = Infinity, hmax = -Infinity, trous = 0;
for (const v of haut) { if (Number.isNaN(v)) { trous++; continue; } if (v < hmin) hmin = v; if (v > hmax) hmax = v; }
console.log(`${composants.length} composants → ${W} × ${H} points (${(W * QUAD_CM / 100).toFixed(0)} m de côté), altitude ${(hmin / 100).toFixed(0)} à ${(hmax / 100).toFixed(0)} m, ${trous} trou(s)`);
for (let k = 0; k < haut.length; k++) if (Number.isNaN(haut[k])) haut[k] = hmin;

// ── 2. Ombrage + 3. couleur ──────────────────────────────────────────────────
const masque = MASQUE ? (MASQUE.endsWith('.png') ? lirePng(MASQUE) : null) : null;
if (MASQUE && !masque) console.warn('Masque non PNG : ignoré (convertir en PNG d\'abord).');
const couleurMasque = (u, v) => {
  if (!masque) return [200, 190, 170];
  const x = Math.min(masque.w - 1, Math.max(0, u * masque.w - 0.5)), y = Math.min(masque.h - 1, Math.max(0, v * masque.h - 0.5));
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(masque.w - 1, x0 + 1), y1 = Math.min(masque.h - 1, y0 + 1), fx = x - x0, fy = y - y0;
  const px = (a, b, k) => masque.data[(b * masque.w + a) * masque.can + Math.min(k, masque.can - 1)];
  return [0, 1, 2].map(k => (px(x0, y0, k) * (1 - fx) + px(x1, y0, k) * fx) * (1 - fy) + (px(x0, y1, k) * (1 - fx) + px(x1, y1, k) * fx) * fy);
};
// Lumière du nord-ouest (azimut 315°, hauteur 45°), exagération verticale ×2 pour lire les
// dunes et les falaises à cette échelle.
const az = 315 * Math.PI / 180, alt = 45 * Math.PI / 180, EXAG = 2;
const lx = Math.cos(alt) * Math.sin(az), ly = -Math.cos(alt) * Math.cos(az), lz = Math.sin(alt);
const rgb = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const g = (a, b) => haut[Math.min(H - 1, Math.max(0, b)) * W + Math.min(W - 1, Math.max(0, a))];
  const dx = (g(x + 1, y) - g(x - 1, y)) / (2 * QUAD_CM) * EXAG, dy = (g(x, y + 1) - g(x, y - 1)) / (2 * QUAD_CM) * EXAG;
  const n = Math.hypot(dx, dy, 1), ombre = Math.max(0, (-dx * lx - dy * ly + lz) / n);
  const alti = (haut[y * W + x] - hmin) / (hmax - hmin || 1);
  const base = couleurMasque((x + 0.5) / W, (y + 0.5) / H);
  const f = 0.28 + 0.9 * ombre;
  for (let k = 0; k < 3; k++) rgb[(y * W + x) * 3 + k] = Math.max(0, Math.min(255, Math.round(base[k] * f * (0.88 + 0.2 * alti))));
}
ecrirePng(OUT, W, H, rgb);
console.log('→ ' + OUT);

// ── 5. Grille d'élévation pour la vue 3D (--hauteurs <png> [--grille 1025]) ──
// PNG RGB 8 bits : hauteur normalisée sur 16 bits, R = octet fort, G = octet faible (un PNG
// 16 bits serait ramené à 8 bits par le canvas du navigateur). À côté, <png>.json donne
// l'altitude réelle : h = hmin + (R×256 + G) / 65535 × (hmax − hmin), en mètres.
const HAUTEURS = arg('hauteurs');
if (HAUTEURS) {
  const N = +arg('grille', 1025), out = Buffer.alloc(N * N * 3);
  const echant = (fx, fy) => {
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
    return (haut[y0 * W + x0] * (1 - ax) + haut[y0 * W + x1] * ax) * (1 - ay) + (haut[y1 * W + x0] * (1 - ax) + haut[y1 * W + x1] * ax) * ay;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const v = Math.round((echant(i / (N - 1) * (W - 1), j / (N - 1) * (H - 1)) - hmin) / (hmax - hmin || 1) * 65535);
    out[(j * N + i) * 3] = v >> 8; out[(j * N + i) * 3 + 1] = v & 255;
  }
  ecrirePng(HAUTEURS, N, N, out);
  fs.writeFileSync(HAUTEURS + '.json', JSON.stringify({ grille: N, hmin_m: +(hmin / 100).toFixed(2), hmax_m: +(hmax / 100).toFixed(2), cote_m: Math.round((W - 1) * QUAD_CM / 100) }));
  console.log(`→ ${HAUTEURS} (${N} × ${N}) + .json`);
}

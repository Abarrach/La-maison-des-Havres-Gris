#!/usr/bin/env node
'use strict';
/**
 * build_carte_ombrage.js — Ombrage et courbes de niveau d'une carte, depuis la grille
 * d'altitudes écrite par tools/build_carte_relief.js --hauteurs (2026-12-03).
 *
 * Sert au fond de carte « façon jeu » de la Fosse Polaire (tools/build_carte_jeu.py) : le jeu
 * dessine sa carte en temps réel (matériau M_UIMap_Polarcap_Landscape sur le relief) ; on en
 * refait l'éclairage ici, et on ajoute des courbes de niveau, plus lisibles qu'un relief seul.
 *
 * Sorties (PNG 8 bits, même taille que la grille) :
 *   <out>_ombre.png    gris, 128 = neutre ; lumière du nord-ouest, exagération verticale ×3
 *   <out>_courbes.png  gris, opacité des courbes : fines tous les --pas m, appuyées tous les 5 pas
 *
 * Usage : node tools/build_carte_ombrage.js --hauteurs <png> --out <préfixe> [--pas 10]
 */
const fs = require('fs');
const zlib = require('zlib');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const SRC = arg('hauteurs'), OUT = arg('out'), PAS = +arg('pas', 10);
if (!SRC || !OUT) { console.error('Usage : node tools/build_carte_ombrage.js --hauteurs <png> --out <préfixe> [--pas 10]'); process.exit(1); }
const meta = JSON.parse(fs.readFileSync(SRC + '.json', 'utf8'));

function lirePng(f) {
  const b = fs.readFileSync(f);
  let pos = 8, w, h, type;
  const idat = [];
  while (pos < b.length) {
    const len = b.readUInt32BE(pos), nom = b.toString('ascii', pos + 4, pos + 8), d = b.slice(pos + 8, pos + 8 + len);
    if (nom === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; }
    else if (nom === 'IDAT') idat.push(d);
    pos += 12 + len;
  }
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
function ecrirePngGris(f, w, h, px) {
  const brut = Buffer.alloc(h * (w + 1));
  for (let y = 0; y < h; y++) { brut[y * (w + 1)] = 0; px.copy(brut, y * (w + 1) + 1, y * w, (y + 1) * w); }
  const crc = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return b => { let c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();
  const bloc = (nom, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const nd = Buffer.concat([Buffer.from(nom), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(nd)); return Buffer.concat([l, nd, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
  fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', zlib.deflateSync(brut, { level: 6 })), bloc('IEND', Buffer.alloc(0))]));
}

const t = lirePng(SRC), W = t.w, H = t.h;
const haut = new Float32Array(W * H);           // mètres
for (let k = 0; k < W * H; k++) haut[k] = meta.hmin_m + (t.data[k * t.can] * 256 + t.data[k * t.can + 1]) / 65535 * (meta.hmax_m - meta.hmin_m);
const pasM = meta.cote_m / (W - 1);              // mètres par point
const g = (x, y) => haut[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];

// Ombrage : lumière du nord-ouest (azimut 315°, hauteur 40°), exagération ×3, rendu autour de 128.
const az = 315 * Math.PI / 180, alt = 40 * Math.PI / 180, EXAG = 3;
const lx = Math.cos(alt) * Math.sin(az), ly = -Math.cos(alt) * Math.cos(az), lz = Math.sin(alt);
const plat = lz;                                  // éclairement d'un sol plat
const ombre = Buffer.alloc(W * H), courbes = Buffer.alloc(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const dx = (g(x + 1, y) - g(x - 1, y)) / (2 * pasM) * EXAG, dy = (g(x, y + 1) - g(x, y - 1)) / (2 * pasM) * EXAG;
  const e = Math.max(0, (-dx * lx - dy * ly + lz) / Math.hypot(dx, dy, 1));
  ombre[y * W + x] = Math.max(0, Math.min(255, Math.round(128 * e / plat)));
  // Courbe de niveau : le palier change entre ce point et un voisin (droite ou bas).
  const p = Math.floor(g(x, y) / PAS), pd = Math.floor(g(x + 1, y) / PAS), pb = Math.floor(g(x, y + 1) / PAS);
  if (p !== pd || p !== pb) {
    const maitresse = [p, pd, pb].some(v => (Math.max(v, p) % 5) === 0 && v !== p) || (p % 5 === 0 && (pd !== p || pb !== p));
    courbes[y * W + x] = maitresse ? 200 : 110;
  }
}
ecrirePngGris(OUT + '_ombre.png', W, H, ombre);
ecrirePngGris(OUT + '_courbes.png', W, H, courbes);
console.log(`${W} × ${H} (${pasM.toFixed(2)} m/point), altitude ${meta.hmin_m} à ${meta.hmax_m} m, courbes tous les ${PAS} m → ${OUT}_ombre.png, ${OUT}_courbes.png`);

// tools/lire_blueprints.mjs — Lit des images de blueprints (pavages carrés / triangles) et en tire
// la liste EXACTE des fondations, pour la galerie du constructeur (planner_blueprints_galerie.js).
//
// Usage : node tools/lire_blueprints.mjs <dossier des PNG> --sortie <chemin>/res [--apercus <dossier>]
//           [--cote N] [--seuil-sombre 40] [--seuil-clair 125] [--dilate 2]
// Écrit <chemin>/res.json (une entrée par image : tuiles, traits pendants, part d'encre hors
// tuiles, validité) ; tools/assembler_blueprints.cjs en tire ensuite la galerie. Il faut ffmpeg
// dans le PATH (décodage des images en niveaux de gris). Les --apercus (tuiles lues dessinées sur
// l'image) sont À REGARDER : c'est le seul contrôle qu'il manque des tuiles là où le dessin bave.
// Pour les 34 planches de la guilde (PNG agrandis ×4, 2026-12-19) : deux passes par image (réglages
// par défaut, puis --seuil-clair 150 --seuil-sombre 60 --dilate 1), et --cote 46 (74 pour un
// hexagone seul) sur celles où l'échelle se trompait ; l'équerre A06 (5 tuiles) est relevée à la main.
//
// Méthode (une forme par image) :
//  1. encre = traits (clairs sur fond sombre, ou foncés sur fond clair : détecté d'après le fond) ;
//  2. orientation : angle dominant des bords des traits, modulo 30° ;
//  3. sommet de départ : point d'où partent au moins 3 traits non alignés, le plus central ;
//  4. taille d'un côté : balayage, chaque essai suivant le réseau de traits de proche en proche ;
//     la bonne taille est celle qui ferme le plus de faces sans laisser de traits « pendants » ;
//  5. chaque sommet est noté en coordonnées entières exactes (planner_blueprints.js : dir, versXY)
//     et recalé sur l'image (absorbe les petites déformations) ; faces = triangles et carrés.
//  6. complétion : en bordure de ce qui est lu, une tuile dont tous les côtés se voient à 60 % et
//     qui ne chevauche rien est ajoutée (traits pâles ou flous) ;
//  7. teinte : une case nettement plus claire que le fond (cases blanches des planches) est notée.
// Le résultat est contrôlé : pas de tuiles qui se chevauchent (les centres ne peuvent pas être
// plus proches que deux triangles accolés), traits pendants, part de l'encre hors des tuiles lues.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const { dir, versXY } = await import(new URL('../planner_blueprints.js', import.meta.url));

const args = process.argv.slice(2);
const dossier = args.find(a => !a.startsWith('--'));
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const SORTIE = path.resolve(opt('sortie', 'lecture_blueprints'));
const APERCUS = opt('apercus', null);
// Réglages : seuil d'encre (sur fond sombre : plus clair que ; sur fond clair : plus foncé que) et dilatation.
const SEUIL_SOMBRE = +opt('seuil-sombre', 40), SEUIL_CLAIR = +opt('seuil-clair', 125), DILATE = +opt('dilate', 2);
// --cote N : côté approximatif en pixels, quand la recherche d'échelle se trompe (peu de tuiles).
const COTE = opt('cote', null) ? +opt('cote', null) : null;
if (!dossier) { console.error('usage : node tools/lire_blueprints.mjs <dossier des PNG>'); process.exit(1); }

const plus = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2], p[3] + q[3]];
const cle = p => p.join(',');

function lireImage(fichier) {
  const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', fichier])
    .toString().trim().split(',').map(Number);
  const gris = execFileSync('ffmpeg', ['-v', 'error', '-i', fichier, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 28 });
  return { w, h, gris };
}

function tracer({ w, h, gris }) {
  // Fond = valeur la plus fréquente sur le bord de l'image.
  const H = new Array(256).fill(0);
  for (let x = 0; x < w; x++) { H[gris[x]]++; H[gris[(h - 1) * w + x]]++; }
  for (let y = 0; y < h; y++) { H[gris[y * w]]++; H[gris[y * w + w - 1]]++; }
  const fond = H.indexOf(Math.max(...H));
  const sombre = fond < 128;
  const encre = sombre ? (v => v > SEUIL_SOMBRE) : (v => v < SEUIL_CLAIR);
  const E = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) E[i] = encre(gris[i]) ? 1 : 0;
  // Dilatation (rayon 2) : certains traits de la planche sombre sont hachurés ou pointillés ; sans
  // ça leur couverture tombe sous le seuil et les tuiles autour disparaissent.
  for (let passe = 0; passe < DILATE; passe++) {
    const S = E.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!S[i] && (S[i - 1] || S[i + 1] || S[i - w] || S[i + w])) E[i] = 1;
    }
  }
  const en = (x, y) => { const xi = Math.round(x), yi = Math.round(y); return xi >= 0 && yi >= 0 && xi < w && yi < h && E[yi * w + xi] === 1; };

  // Orientation : directions des bords (gradient) modulo 30°, moyenne circulaire.
  let sx = 0, sy = 0;
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    const gx = gris[y * w + x + 1] - gris[y * w + x - 1], gy = gris[(y + 1) * w + x] - gris[(y - 1) * w + x];
    const m = Math.hypot(gx, gy);
    if (m < 40) continue;
    const a = Math.atan2(-gy, gx) * 12;              // ×12 : période 30°
    sx += m * Math.cos(a); sy += m * Math.sin(a);
  }
  const theta = Math.atan2(sy, sx) / 12;            // radians, dans ]−15°, 15°]
  const U = k => { const v = versXY(dir(k)); const c = Math.cos(theta), s = Math.sin(theta);
    return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; };
  const UK = Array.from({ length: 12 }, (_, k) => U(k));

  const couverture = (x0, y0, x1, y1, t0, t1, tol) => {
    const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy);
    if (n < 1) return 0;
    const nx = -dy / n, ny = dx / n;
    let ok = 0, tot = 0;
    for (let t = t0; t <= t1; t += 1 / n) {
      tot++;
      const x = x0 + dx * t, y = y0 + dy * t;
      let v = en(x, y);
      for (let d = 1; !v && d <= tol; d++) v = en(x + nx * d, y + ny * d) || en(x - nx * d, y - ny * d);
      if (v) ok++;
    }
    return tot ? ok / tot : 0;
  };

  // Sommets candidats : sur une grille clairsemée de points encrés, 3 bras non alignés.
  const sonde = Math.max(6, Math.min(w, h) / 60);
  const bras = (x, y) => {
    const d = [];
    for (let k = 0; k < 12; k++) if (couverture(x, y, x + UK[k].x * sonde, y - UK[k].y * sonde, 0.3, 1, 1) >= 0.95) d.push(k);
    return d.length >= 3 && d.some(k => d.some(m => (m - k + 12) % 6 !== 0)) ? d.length : 0;
  };
  const cands = [];
  const pas = Math.max(1, Math.round(Math.min(w, h) / 400));
  for (let y = 0; y < h; y += pas) for (let x = 0; x < w; x += pas) if (E[y * w + x]) { const n = bras(x, y); if (n) cands.push({ x, y, n }); }
  if (!cands.length) return null;
  const grappes = [];
  for (const p of cands) {
    const g = grappes.find(g => Math.hypot(g.x / g.c - p.x, g.y / g.c - p.y) < sonde);
    if (g) { g.x += p.x; g.y += p.y; g.c++; g.n = Math.max(g.n, p.n); } else grappes.push({ x: p.x, y: p.y, c: 1, n: p.n });
  }
  const cx = w / 2, cy = h / 2;
  // Points de départ : carrefours proches du centre. Les traits hachurés font naître de faux
  // carrefours à 3 bras le long des lignes (et les traits doublés à 4 ou plus) : on préfère les
  // carrefours qui ont le plus de bras quand il y en a assez.
  const jonctions = grappes.map(g => ({ x: g.x / g.c, y: g.y / g.c, n: g.n }));
  let forts = jonctions.filter(j => j.n >= 8);
  if (forts.length < 4) forts = jonctions.filter(j => j.n >= 4);
  const centres = (forts.length >= 4 ? forts : jonctions).slice()
    .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)).slice(0, COTE ? 8 : 4);

  function parcourir(org, L, max, partiel) {
    const tol = Math.max(1, Math.round(L * 0.04));
    const fen = Math.max(1, L * 0.08);
    // Recalage : bras longs, tolérance proportionnelle au trait (traits pointillés ou doublés),
    // et centre du plateau des meilleures positions plutôt qu'un maximum isolé.
    const tolR = Math.max(1, Math.round(L * 0.02));
    const recaler = Q => {
      const essais = [];
      const st = Math.max(0.5, fen / 5);
      let max = -1;
      for (let oy = -fen; oy <= fen + 1e-9; oy += st) for (let ox = -fen; ox <= fen + 1e-9; ox += st) {
        const x = Q.x + ox, y = Q.y + oy;
        let s = 0;
        for (let k = 0; k < 12; k++) s += couverture(x, y, x + UK[k].x * L * 0.5, y - UK[k].y * L * 0.5, 0.15, 1, tolR);
        essais.push({ x, y, s }); if (s > max) max = s;
      }
      let sx = 0, sy = 0, n = 0;
      for (const e of essais) if (e.s >= max - 0.08) { sx += e.x; sy += e.y; n++; }
      return { x: sx / n, y: sy / n };
    };
    const pos = new Map([[cle([0, 0, 0, 0]), { x: org.x, y: org.y }]]);
    const sommets = new Map([[cle([0, 0, 0, 0]), [0, 0, 0, 0]]]);
    const aretes = new Map();
    const file = [[0, 0, 0, 0]];
    // Le réseau exact est dense dans le plan : deux chemins qui ne se referment pas (tuile mal lue,
    // dessin approximatif) donnent deux coordonnées exactes pour un même point de l'image. On refuse
    // tout nouveau sommet qui tomberait sur un sommet déjà connu (sinon tuiles en double).
    const casePx = L * 0.5, grille = new Map();
    const caseDe = (x, y) => Math.floor(x / casePx) + ',' + Math.floor(y / casePx);
    const ranger = (R, b) => { const c = caseDe(R.x, R.y); if (!grille.has(c)) grille.set(c, []); grille.get(c).push(R); };
    const occupe = R => {
      const gx = Math.floor(R.x / casePx), gy = Math.floor(R.y / casePx);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
        for (const S of grille.get((gx + dx) + ',' + (gy + dy)) || []) if (Math.hypot(S.x - R.x, S.y - R.y) < L * 0.4) return true;
      return false;
    };
    ranger(org);
    let somme = 0;
    while (file.length) {
      const p = file.shift(), P = pos.get(cle(p));
      for (let k = 0; k < 12; k++) {
        const q = plus(p, dir(k)), b = cle(q);
        const Q = pos.get(b) || { x: P.x + UK[k].x * L, y: P.y - UK[k].y * L };
        const c = couverture(P.x, P.y, Q.x, Q.y, 0.25, 0.75, tol);
        if (c < 0.85) continue;
        if (!sommets.has(b)) {
          const R = recaler(Q);
          if (occupe(R)) continue;
          sommets.set(b, q); pos.set(b, R); ranger(R); file.push(q);
        }
        const a = cle(p), ka = a < b ? a + '|' + b : b + '|' + a;
        if (!aretes.has(ka)) { aretes.set(ka, 0); somme += c; }
      }
      if (sommets.size > max) { if (partiel) break; return null; }
    }
    const arete = (p, q) => { const a = cle(p), b = cle(q); return aretes.has(a < b ? a + '|' + b : b + '|' + a); };
    const marque = (p, q) => { const a = cle(p), b = cle(q), k = a < b ? a + '|' + b : b + '|' + a; aretes.set(k, aretes.get(k) + 1); };
    const vues = new Set(), tuiles = [];
    for (const p of sommets.values()) for (let k = 0; k < 12; k++) {
      const a = plus(p, dir(k));
      if (!arete(p, a)) continue;
      const b2 = plus(p, dir(k + 2));
      if (arete(p, b2) && arete(a, b2)) {
        const id = [p, a, b2].map(cle).sort().join(';');
        if (!vues.has(id)) { vues.add(id); tuiles.push({ t: 'triangle', p, k }); marque(p, a); marque(a, b2); marque(b2, p); }
      }
      const c = plus(p, dir(k + 3)), d = plus(a, dir(k + 3));
      if (arete(p, c) && arete(a, d) && arete(c, d)) {
        const id = [p, a, d, c].map(cle).sort().join(';');
        if (!vues.has(id)) { vues.add(id); tuiles.push({ t: 'carre', p, k }); marque(p, a); marque(a, d); marque(d, c); marque(c, p); }
      }
    }
    // Complétion : une tuile manquée a souvent un trait plus pâle ou flou que les autres. En bordure
    // de ce qui est lu, on ajoute la tuile (carré ou triangle) dont tous les côtés se voient à 60 %
    // au moins et qui ne chevauche rien ; on recommence tant que ça ajoute.
    if (!partiel) {
      const sommetsDe = t => t.t === 'triangle' ? [t.p, plus(t.p, dir(t.k)), plus(t.p, dir(t.k + 2))]
        : [t.p, plus(t.p, dir(t.k)), plus(plus(t.p, dir(t.k)), dir(t.k + 3)), plus(t.p, dir(t.k + 3))];
      const milieu = P => ({ x: P.reduce((s, v) => s + v.x, 0) / P.length, y: P.reduce((s, v) => s + v.y, 0) / P.length });
      const centresT = tuiles.map(t => milieu(sommetsDe(t).map(v => pos.get(cle(v)))));
      const cleA = (a, b) => a < b ? a + '|' + b : b + '|' + a;
      for (let tour = 0, ajout = true; ajout && tour < 30; tour++) {
        ajout = false;
        for (const [ka, n] of [...aretes]) {
          if (n !== 1) continue;
          const [a, b] = ka.split('|'), A = sommets.get(a), B = sommets.get(b);
          let k = 0; while (k < 12 && cle(plus(A, dir(k))) !== b) k++;
          if (k === 12) continue;
          const candidats = [
            { t: 'triangle', p: A, k }, { t: 'triangle', p: B, k: k + 6 },
            { t: 'carre', p: A, k }, { t: 'carre', p: B, k: k + 6 },
          ];
          for (const t of candidats) {
            const S = sommetsDe(t), P = [], neufs = [];
            let ok = true;
            for (let i = 0; i < S.length && ok; i++) {
              const kv = cle(S[i]);
              if (pos.has(kv)) { P.push(pos.get(kv)); continue; }
              // sommet nouveau : prévu depuis le précédent (toujours connu : A ou B ouvre la liste)
              const Pr = P[i - 1], d = S[i].map((v, j) => v - S[i - 1][j]);
              let kd = 0; while (kd < 12 && cle(dir(kd)) !== cle(d)) kd++;
              const R = recaler({ x: Pr.x + UK[kd].x * L, y: Pr.y - UK[kd].y * L });
              if (occupe(R)) ok = false; else { P.push(R); neufs.push([kv, S[i], R]); }
            }
            if (!ok) continue;
            const m = milieu(P);
            if (centresT.some(c => Math.hypot(c.x - m.x, c.y - m.y) < L * 0.5)) continue;
            for (let i = 0; i < S.length && ok; i++) {
              const j = (i + 1) % S.length;
              if (aretes.has(cleA(cle(S[i]), cle(S[j])))) continue;
              if (couverture(P[i].x, P[i].y, P[j].x, P[j].y, 0.25, 0.75, tol) < 0.6) ok = false;
            }
            if (!ok) continue;
            for (const [kv, s, R] of neufs) { sommets.set(kv, s); pos.set(kv, R); ranger(R); }
            for (let i = 0; i < S.length; i++) {
              const kk = cleA(cle(S[i]), cle(S[(i + 1) % S.length]));
              aretes.set(kk, (aretes.get(kk) || 0) + 1);
            }
            tuiles.push({ ...t, k: ((t.k % 12) + 12) % 12 }); centresT.push(m); ajout = true;
            break;
          }
        }
      }
    }
    let pendantes = 0;
    for (const v of aretes.values()) if (!v) pendantes++;
    // Côté réellement mesuré : médiane des arêtes entre sommets recalés.
    const mes = [];
    for (const ka of aretes.keys()) { const [a, b] = ka.split('|'); const A = pos.get(a), B = pos.get(b); if (A && B) mes.push(Math.hypot(A.x - B.x, A.y - B.y)); }
    mes.sort((x, y) => x - y);
    return { tuiles, aretes: aretes.size, pendantes, moyenne: aretes.size ? somme / aretes.size : 0, pos, Lmesure: mes.length ? mes[mes.length >> 1] : L };
  }

  const rapides = [];
  const Lmin = Math.min(w, h) / 30, Lmax = Math.min(w, h) / 1.5;
  if (!COTE) for (const org of centres) for (let L = Lmin; L <= Lmax; L *= 1.03) {
    const r = parcourir(org, L, 30, true);
    if (r && r.tuiles.length) rapides.push({ org, L, n: r.tuiles.length * 10 + r.moyenne - r.pendantes * 3 });
  }
  rapides.sort((a, b) => b.n - a.n);
  if (COTE) { rapides.length = 0; for (const org of centres) rapides.push({ org, L: COTE }); }
  let meilleur = null;
  // Parcours complets : on repart à chaque fois du côté MESURÉ sur le parcours précédent (le
  // balayage ne donne qu'une approximation, et un côté faux de quelques % fait dériver les sommets).
  const essayes = new Set();
  for (const c of rapides.slice(0, 4)) {
    let L = c.L;
    for (let it = 0; it < 4; it++) {
      const cleE = Math.round(c.org.x) + ',' + Math.round(c.org.y) + ',' + L.toFixed(1);
      if (essayes.has(cleE)) break;
      essayes.add(cleE);
      const r = parcourir(c.org, L, 5000, false);
      if (!r || !r.tuiles.length) break;
      const score = r.tuiles.length * 10 - r.pendantes * 25 + r.moyenne;
      if (!meilleur || score > meilleur.score) meilleur = { ...r, score, org: c.org, L };
      if (Math.abs(r.Lmesure - L) < 0.3) break;
      L = r.Lmesure;
    }
  }
  return meilleur && { ...meilleur, theta, sombre, fond, E };
}

// Contrôle : centres des tuiles (en côtés), distance minimale.
function centre(t) {
  const s = t.t === 'carre' ? [t.p, plus(t.p, dir(t.k)), plus(plus(t.p, dir(t.k)), dir(t.k + 3)), plus(t.p, dir(t.k + 3))]
    : [t.p, plus(t.p, dir(t.k)), plus(t.p, dir(t.k + 2))];
  const v = s.map(versXY);
  return { x: v.reduce((a, b) => a + b.x, 0) / v.length, y: v.reduce((a, b) => a + b.y, 0) / v.length, s };
}

const fichiers = fs.readdirSync(dossier).filter(f => /\.png$/i.test(f)).sort();
const sortie = [];
for (const f of fichiers) {
  const img = lireImage(path.join(dossier, f));
  const t0 = Date.now();
  const r = tracer(img);
  const nom = path.basename(f, path.extname(f)).replace(/^Blueprint_/, '');
  if (!r) { console.log(nom, 'ÉCHEC'); continue; }
  const cs = r.tuiles.map(centre);
  let dmin = Infinity;
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) dmin = Math.min(dmin, Math.hypot(cs[i].x - cs[j].x, cs[i].y - cs[j].y));
  // Complétude : part de l'encre qui ne tombe sur aucune tuile lue (tuiles remplies aux positions
  // recalées, élargies d'une marge). Proche de 0 = tout le dessin a été lu.
  const masque = new Uint8Array(img.w * img.h);
  const marge = Math.max(2, r.L * 0.12);
  for (const t of cs) {
    const P = t.s.map(s => r.pos.get(cle(s))).filter(Boolean);
    if (P.length !== t.s.length) continue;
    const m = { x: P.reduce((a, b) => a + b.x, 0) / P.length, y: P.reduce((a, b) => a + b.y, 0) / P.length };
    const Q = P.map(p => { const d = Math.hypot(p.x - m.x, p.y - m.y); return { x: p.x + (p.x - m.x) / d * marge * 1.5, y: p.y + (p.y - m.y) / d * marge * 1.5 }; });
    const x0 = Math.max(0, Math.floor(Math.min(...Q.map(q => q.x)))), x1 = Math.min(img.w - 1, Math.ceil(Math.max(...Q.map(q => q.x))));
    const y0 = Math.max(0, Math.floor(Math.min(...Q.map(q => q.y)))), y1 = Math.min(img.h - 1, Math.ceil(Math.max(...Q.map(q => q.y))));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let dedans = true, sgn = 0;
      for (let a = 0; a < Q.length && dedans; a++) {
        const A = Q[a], B = Q[(a + 1) % Q.length];
        const c = (B.x - A.x) * (y - A.y) - (B.y - A.y) * (x - A.x);
        if (c !== 0) { const s = Math.sign(c); if (sgn && s !== sgn) dedans = false; sgn = s; }
      }
      if (dedans) masque[y * img.w + x] = 1;
    }
  }
  let encreTot = 0, orph = 0;
  for (let i = 0; i < img.w * img.h; i++) if (r.E[i]) { encreTot++; if (!masque[i]) orph++; }
  const orphelin = encreTot ? orph / encreTot : 1;
  const nc = r.tuiles.filter(t => t.t === 'carre').length;
  console.log(nom, `côté ${r.L.toFixed(1)} px, angle ${(r.theta * 180 / Math.PI).toFixed(1)}°, ${nc} carrés + ${r.tuiles.length - nc} triangles,`,
    `${r.aretes} traits dont ${r.pendantes} pendants, écart mini ${dmin.toFixed(3)}, encre hors tuiles ${(orphelin * 100).toFixed(1)} %, ${Date.now() - t0} ms`);
  // Teinte de chaque tuile (planche claire : certaines cases sont blanches, d'autres bleutées) :
  // moyenne autour du centre, comparée au fond.
  const c0 = Math.cos(r.theta), s0 = Math.sin(r.theta);
  const teinte = i => {
    if (r.sombre) return 0;
    const v = cs[i], X = r.org.x + (v.x * c0 - v.y * s0) * r.L, Y = r.org.y - (v.x * s0 + v.y * c0) * r.L;
    let s = 0, n = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const x = Math.round(X + dx), y = Math.round(Y + dy);
      if (x >= 0 && y >= 0 && x < img.w && y < img.h) { s += img.gris[y * img.w + x]; n++; }
    }
    return n && s / n > Math.min(250, r.fond + 25) ? 1 : 0;
  };
  sortie.push({ code: nom, tuiles: r.tuiles.map((t, i) => [t.t === 'carre' ? 'c' : 't', ...t.p, ((t.k % 12) + 12) % 12, teinte(i)]),
    pendants: r.pendantes, orphelin: +orphelin.toFixed(4), ok: dmin > 0.57 });
  if (APERCUS) {
    // Aperçu : image d'origine assombrie, tuiles lues par-dessus (rouge = carré, bleu = triangle).
    const { w, h, gris } = img;
    const rgb = Buffer.alloc(w * h * 3);
    for (let i = 0; i < w * h; i++) rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = gris[i] >> 1;
    const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 3; rgb[i] = c[0]; rgb[i + 1] = c[1]; rgb[i + 2] = c[2]; };
    const c = Math.cos(r.theta), s = Math.sin(r.theta);
    const px = q => { const v = versXY(q); return { x: r.org.x + (v.x * c - v.y * s) * r.L, y: r.org.y - (v.x * s + v.y * c) * r.L }; };
    for (const [i, t] of r.tuiles.entries()) {
      const P = cs[i].s.map(q => r.pos.get(cle(q)) || px(q)), m = { x: P.reduce((a, b) => a + b.x, 0) / P.length, y: P.reduce((a, b) => a + b.y, 0) / P.length };
      const col = t.t === 'carre' ? [255, 70, 70] : [70, 190, 255];
      for (let a = 0; a < P.length; a++) {
        const A = P[a], B = P[(a + 1) % P.length];
        for (let u = 0; u <= 1; u += 0.5 / r.L) for (const e of [0, 1, 2]) {
          const f2 = 0.12 + e * 0.02;
          put(A.x + (B.x - A.x) * u + (m.x - A.x - (B.x - A.x) * u) * f2, A.y + (B.y - A.y) * u + (m.y - A.y - (B.y - A.y) * u) * f2, col);
        }
      }
    }
    for (const P of r.pos.values()) for (let d = -6; d <= 6; d++) { put(P.x + d, P.y, [80, 255, 80]); put(P.x, P.y + d, [80, 255, 80]); }
    fs.mkdirSync(APERCUS, { recursive: true });
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', w + 'x' + h, '-i', '-', path.join(APERCUS, nom + '.png')], { input: rgb });
  }
}
fs.writeFileSync(SORTIE + '.json', JSON.stringify(sortie));
console.log('→', SORTIE + '.json', sortie.length, 'formes');

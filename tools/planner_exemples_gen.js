// Générateur des bases d'exemple de l'accueil du Constructeur de Base (planner_exemples/), à partir
// des planches de blueprints de la guilde (tuilage exact carrés + triangles).
//
// S'exécute DANS base_planner.html (il lui faut le moteur de sockets, window.__bp), servi en local :
//   const G = await import('/tools/planner_exemples_gen.js?' + Date.now());
//   await G.produireTout();     // ou G.produire('croix-harkonnen')
// Chaque base est posée pièce par pièce là où le moteur d'accroche la propose (0 échec attendu), puis
// la stabilité est relue : une base qui n'est pas 100 % verte n'est PAS enregistrée. L'enregistrement
// (plan .json + vignette .jpg 480×300) passe par un PUT sur /planner_exemples/<nom>.(json|jpg) : il faut
// un serveur local qui l'accepte (le site en production ne le fait pas). Penser ensuite à index.json
// (nombre de pièces) et au cache ?v= de planner_ui.js.
//
// Leçons (2026-12-19) : une pièce d'arête (mur, garde-corps) doit avoir son +y local tourné vers
// l'intérieur de la tuile, sinon le plancher du dessus ne s'y accroche pas ; les tours hautes tiennent
// grâce à des piles de colonnes centrales (0 pas de stabilité en hauteur).
const BP = await import('../planner_blueprints.js?v=lot68planches');
const C = 512, L = 384;

const rotPt = (x, y, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return { x: x * c + y * s, y: -x * s + y * c }; };
export function sommets(t) {
  const loc = t.forme === 'carre' ? [[256, 256], [-256, 256], [-256, -256], [256, -256]] : [[256, 147.8], [-256, 147.8], [0, -295.6]];
  return loc.map(([x, y]) => { const r = rotPt(x, y, t.rotation); return { x: t.x + r.x, y: t.y + r.y }; });
}
const ek = (a, b) => Math.round((a.x + b.x) / 10) + ',' + Math.round((a.y + b.y) / 10);
const per = t => t.forme === 'carre' ? 90 : 120;
const memeRot = (a, b, p) => { const d = (((a - b) % p) + p) % p; return d < 1 || d > p - 1; };

/** Tuiles d'un blueprint, déplacées de (dx, dy) cm et tournées de deg. Chaque tuile : id, sommets, arêtes. */
export function tuiles(id, dx = 0, dy = 0, deg = 0) {
  let p = BP.piecesGalerie(id);
  if (deg) p = BP.tournerPieces(p, deg);
  return p.map(q => ({ ...q, x: q.x + dx, y: q.y + dy }));
}
export function indexer(T) {
  T.forEach((t, i) => {
    t.i = i; t.v = sommets(t);
    t.e = t.v.map((a, k) => { const b = t.v[(k + 1) % t.v.length]; return { k: ek(a, b), a, b, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; });
  });
  const parArete = new Map();
  for (const t of T) for (const e of t.e) { if (!parArete.has(e.k)) parArete.set(e.k, []); parArete.get(e.k).push(t.i); }
  for (const t of T) t.voisins = t.e.map(e => (parArete.get(e.k) || []).find(j => j !== t.i) ?? null);
  return T;
}
/** Occurrences d'un motif (ex. tour-1) dans un ensemble de tuiles. */
export function trouverMotif(T, motifId) {
  const cle = (f, x, y) => f + '|' + Math.round(x / 8) + '|' + Math.round(y / 8);
  const idx = new Map(); for (const t of T) idx.set(cle(t.forme, t.x, t.y), t);
  const res = [];
  for (const deg of [0, 30]) {
    const M = BP.tournerPieces(BP.piecesGalerie(motifId), deg), a = M[0];
    for (const t of T) {
      if (t.forme !== a.forme || !memeRot(t.rotation, a.rotation, per(a))) continue;
      const ox = t.x - a.x, oy = t.y - a.y;
      const pris = [];
      for (const m of M) { const u = idx.get(cle(m.forme, m.x + ox, m.y + oy)); if (!u || !memeRot(u.rotation, m.rotation, per(m))) { pris.length = 0; break; } pris.push(u.i); }
      if (!pris.length) continue;
      const cx = pris.reduce((s, i) => s + T[i].x, 0) / pris.length, cy = pris.reduce((s, i) => s + T[i].y, 0) / pris.length;
      if (!res.some(r => Math.hypot(r.cx - cx, r.cy - cy) < 50)) res.push({ cx, cy, ids: pris });
    }
  }
  // sans chevauchement
  const out = [], pris = new Set();
  for (const r of res) { if (r.ids.some(i => pris.has(i))) continue; r.ids.forEach(i => pris.add(i)); out.push(r); }
  return out;
}

/** Pièces d'une faction, par groupe. */
export function kit(fac) {
  const S = window.__bp.state;
  const g = (grp, pref) => { const l = S.canonicals.filter(p => p.group === grp && p.faction_id === fac); return (pref && l.find(p => pref.test(p.id))) || l[0]; };
  const wedgeF = g('Foundation_Wedge') || S.canonicals.find(p => p.group === 'Foundation_Wedge' && p.faction_id === 'choam_shelter');
  const K = {
    found: g('Foundation', /Foundation$|Foundation_?0?1?$/)?.id, wedge: wedgeF?.id,
    floor: g('Floor', /_Floor$|Floor_?0?1$|Floor$/)?.id, floorW: g('Floor_Wedge')?.id,
    wall: g('Wall', /Wall_?0?1$|Wall$/)?.id, window: (g('Wall', /_Window_?0?1$/) || g('Wall', /_Window$/) || g('Wall', /_Window/))?.id,
    door: g('Door_Frame')?.id, arch: g('Passageway')?.id, rail: g('Railing', /Railing$/)?.id, stairs: g('Stairs', /Stairs$/)?.id,
    column: g('Pillar', /Column$/)?.id,
  };
  return K;
}

export function builder(prefix) {
  const E = window.__bp.socketEngine, PB = window.__bp.state.piecesById;
  const placed = [], items = [], fails = []; let seq = 0;
  const same = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180) < 1;
  function add(pid, pos, rot) {
    const id = prefix + '_' + (++seq);
    const z = pos.z === 0 ? 0 : Math.max(0, Math.round(pos.z / L) - 1);
    placed.push({ id, building_type: pid, x: pos.x, y: pos.y, z: pos.z, rotation: rot });
    items.push({ id, piece_id: pid, x: pos.x, y: pos.y, cz: pos.z, z, rotation: rot });
    return id;
  }
  function snap(pid, target, cz, { tol = 30, filtre = null, label = '', noOcc = false, choisir = null } = {}) {
    if (!PB.get(pid)) throw new Error('pièce inconnue ' + pid);
    const near = placed.filter(p => Math.abs(p.x - target.x) < 1300 && Math.abs(p.y - target.y) < 1300 && Math.abs(p.z - cz) < 1600);
    let c = E.snapCandidates(target, pid, near, E.occSet(noOcc ? [] : near), { zHint: cz, zTol: 40 }, 600)
      .filter(c => Math.hypot(c.pos.x - target.x, c.pos.y - target.y) <= tol && Math.abs(c.pos.z - cz) < 40);
    if (filtre) c = c.filter(filtre);
    c.sort((a, b) => Math.hypot(a.pos.x - target.x, a.pos.y - target.y) - Math.hypot(b.pos.x - target.x, b.pos.y - target.y));
    const pick = choisir ? choisir(c) : c[0];
    if (!pick) { fails.push(`${label || pid} @(${Math.round(target.x)},${Math.round(target.y)},${cz})`); return null; }
    return add(pid, pick.pos, pick.rotation);
  }
  return { placed, items, fails, add, snap, same };
}

/**
 * Base décrite par volumes sur un tuilage.
 * spec = { prefix, fac, T (tuiles indexées), sol: [ids] (fondations), vols: [{ids, from, to, toit, fen(n,e,t)→'wall'|'window'|'door'|'arch'|'skip'}],
 *          escaliers: [{ids:[tuile carrée…], from, to}], portes: fn(n, e, t, dedans, dehors) , claim, vext }
 */
// Pièce d'arête : son +y local regarde l'intérieur de la tuile (sinon le plancher du dessus ne s'accroche pas).
const dedans = (t, e) => l => l.find(c => { const r = c.rotation * Math.PI / 180; return Math.sin(r) * (t.x - e.m.x) + Math.cos(r) * (t.y - e.m.y) > 0; }) || l[0];
export function construire(spec) {
  const K = kit(spec.fac), T = spec.T, B = builder(spec.prefix);
  // fondations directes
  for (const i of spec.sol) { const t = T[i]; B.add(t.forme === 'carre' ? K.found : K.wedge, { x: t.x, y: t.y, z: 0 }, t.rotation); }
  const maxN = Math.max(...spec.vols.map(v => v.to + (v.toit === false ? 0 : 1)));
  const stair = []; // [n, tuile, versTuile]
  for (const s of spec.escaliers || []) for (let n = s.from, k = 0; n < s.to; n++, k++) stair.push({ n, t: s.ids[k % s.ids.length], vers: s.vers[k % s.vers.length] });
  const trous = n => new Set(stair.filter(s => s.n === n || s.n === n - 1).map(s => s.t));
  const sols = { 1: new Set(spec.sol) };
  const murs = {};
  for (let n = 1; n <= maxN; n++) {
    const U = new Set(); for (const v of spec.vols) if (v.from <= n && n <= v.to) for (const i of v.ids) U.add(i);
    if (n >= 2) {
      const F = new Set(U);
      for (const v of spec.vols) if (v.to === n - 1 && v.toit !== false) for (const i of v.ids) F.add(i);
      for (const i of trous(n)) F.delete(i);
      sols[n] = F;
      // planchers, par vagues (accroche de proche en proche)
      let todo = [...F];
      for (let pass = 0; pass < 14 && todo.length; pass++) {
        const reste = [];
        for (const i of todo) {
          const t = T[i], pid = t.forme === 'carre' ? K.floor : K.floorW, avant = B.fails.length;
          const ok = B.snap(pid, { x: t.x, y: t.y }, n * L, { tol: 25, filtre: c => memeRot(c.rotation, t.rotation, per(t)), label: `sol N${n} #${i}` });
          if (ok == null) { B.fails.length = avant; reste.push(i); }
        }
        if (reste.length === todo.length) break; todo = reste;
      }
      for (const i of todo) B.fails.push(`sol N${n} #${i} (${T[i].forme})`);
    }
    // murs : arêtes du bord de U
    const mursN = [];
    for (const i of U) { const t = T[i]; t.e.forEach((e, k) => {
      const j = t.voisins[k]; if (j != null && U.has(j)) return;
      let choix = 'wall';
      const v = spec.vols.find(v => v.from <= n && n <= v.to && v.ids.includes(i));
      if (v && v.fen) choix = v.fen(n, e, t, j) || 'wall';
      if (spec.portes) choix = spec.portes(n, e, t, j, choix) || choix;
      if (choix === 'skip') return;
      mursN.push(e.k);
      B.snap(K[choix] || K.wall, e.m, n * L, { tol: 30, label: `${choix} N${n} #${i}`, choisir: dedans(t, e) });
    }); }
    murs[n] = new Set(mursN);
    // garde-corps : bords des planchers à ciel ouvert
    if (n >= 2) for (const i of sols[n]) { if (U.has(i)) continue; const t = T[i]; t.e.forEach((e, k) => {
      const j = t.voisins[k]; if (j != null && (sols[n].has(j) || U.has(j) || trous(n).has(j))) return;
      if (spec.sansRail && spec.sansRail(n, e, t, j)) return;
      B.snap(K.rail, e.m, n * L, { tol: 30, label: `rail N${n} #${i}`, choisir: dedans(t, e) });
    }); }
  }
  // escaliers : montent vers la tuile « vers »
  for (const s of stair) {
    const t = T[s.t], c = T[s.vers], dx = c.x - t.x, dy = c.y - t.y;
    B.snap(K.stairs, { x: t.x, y: t.y }, s.n * L, { tol: 25, label: `escalier N${s.n} #${s.t}`, choisir: l => {
      let best = null, bs = -2;
      for (const cd of l) { const r = cd.rotation * Math.PI / 180, ax = -Math.sin(r), ay = -Math.cos(r);
        const sc = (ax * dx + ay * dy) / Math.hypot(dx, dy); if (sc > bs) { bs = sc; best = cd; } }
      return bs > 0.9 ? best : null; } });
  }
  for (const [i, a, b] of spec.colonnes || []) for (let n = a; n <= b; n++) { const t = T[i]; B.add(K.column, { x: t.x, y: t.y, z: n * L }, t.rotation); }
  const vext = spec.vext ?? 2;
  const floors = [];
  for (let zf = -7 - 4 * vext; zf <= 6 + 6 * vext; zf++) floors.push({ z: zf, name: zf < 0 ? 'S' + (-zf) : zf === 0 ? 'RDC' : 'N' + zf, items: [] });
  for (const it of B.items) floors.find(f => f.z === it.z).items.push({ id: it.id, piece_id: it.piece_id, x: it.x, y: it.y, z: it.z, rotation: it.rotation, half: false, cz: it.cz });
  const plan = { version: 2, claim: { blocks: spec.claim, vertical_extensions: vext }, floors, currentFloor: 0, item_count: B.items.length, floor_count: floors.length };
  return { plan, fails: B.fails, n: B.items.length, K };
}
export function stab() {
  const S = __bp.state.stabilityMap, PBs = __bp.state.piecesById;
  const items = __bp.itemsFlat().filter(i => { const p = PBs.get(i.piece_id); return p && p.sockets && p.sockets.length; });
  const bad = items.filter(i => { const b = S?.get(i.id); return b == null || b < 0; });
  const warn = items.filter(i => { const b = S?.get(i.id); return b != null && b >= 0 && b < 2; });
  const nom = i => i.piece_id.split('_').slice(-2).join('_') + '@' + i.z; const grp = l => l.reduce((m, i) => { const k = nom(i); m[k] = (m[k] || 0) + 1; return m; }, {});
  return { n: items.length, bad: bad.length, warn: warn.length, badList: grp(bad), warnList: grp(warn) };
}

/** Pose un ensemble de tuiles centré sur un point du fief (en cases), aligné sur la grille. */
function centrer(brut, c) {
  if (!c) return brut;
  const bx = brut.map(t => t.x), by = brut.map(t => t.y);
  const dx = Math.round((c[0] * 512 - (Math.min(...bx) + Math.max(...bx)) / 2) / 512) * 512;
  const dy = Math.round((c[1] * 512 - (Math.min(...by) + Math.max(...by)) / 2) / 512) * 512;
  return brut.map(t => ({ ...t, x: t.x + dx, y: t.y + dy }));
}
/**
 * Forteresse : rempart d'une tuile d'épaisseur sur le pourtour, tours aux dodécagones de la planche,
 * lanternes au sommet des tours, donjon dans la cour, autres blueprints posés comme bâtiments.
 */
export function forteresse(o) {
  let brut = centrer(o.T || tuiles(o.bp, 0, 0, o.deg || 0), o.centreCases).map(t => ({ ...t, src: 0 }));
  (o.batiments || []).forEach((b, k) => {
    const add = centrer(tuiles(b.bp, 0, 0, b.deg || 0), b.centreCases)
      .filter(t => !brut.some(u => Math.hypot(u.x - t.x, u.y - t.y) < 200)).map(t => ({ ...t, src: k + 1 }));
    brut = brut.concat(add);
  });
  const T = indexer(brut);
  const main = T.filter(t => t.src === 0);
  const xs = main.map(t => t.x), ys = main.map(t => t.y), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const tours = (o.tours || trouverMotif(T, 'tour-1')).filter(tw => tw.ids.every(i => T[i].src === 0) || o.toursPartout);
  const hR = o.hRing || 2;
  const tourSet = new Set(tours.flatMap(t => t.ids));
  const ring = new Set(main.filter(t => t.voisins.some(v => v == null)).map(t => t.i));
  tours.sort((a, b) => Math.hypot(a.cx - cx, a.cy - cy) - Math.hypot(b.cx - cx, b.cy - cy));
  const vols = [];
  if (!o.sansRempart) vols.push({ ids: [...ring].filter(i => !tourSet.has(i)), from: 1, to: hR, nom: 'ring' });
  const esc = [];
  const front = o.front || { x: cx, y: Math.max(...ys) + 600 };
  // Volume habitable : escalier en va-et-vient entre deux carrés éloignés, porte au plus près de l'entrée
  function habitable(ids, h, nom, centre, porte = true) {
    const set = new Set(ids);
    const v = { ids, from: 1, to: h, nom, set };
    vols.push(v);
    const sq = ids.filter(i => T[i].forme === 'carre' && T[i].voisins.some(j => j != null && set.has(j)));
    if (sq.length >= 2 && h > 1) {
      const a = sq.reduce((m, i) => Math.hypot(T[i].x - centre.x, T[i].y - centre.y) < Math.hypot(T[m].x - centre.x, T[m].y - centre.y) ? i : m, sq[0]);
      const b = sq.filter(i => i !== a).reduce((m, i) => Math.hypot(T[i].x - T[a].x, T[i].y - T[a].y) > Math.hypot(T[m].x - T[a].x, T[m].y - T[a].y) ? i : m);
      // monte de côté (vers la voisine la plus éloignée du centre), pas contre le mur extérieur
      const vers = s2 => T[s2].voisins.filter(j => j != null && set.has(j)).sort((p, q) => Math.hypot(T[q].x - centre.x, T[q].y - centre.y) - Math.hypot(T[p].x - centre.x, T[p].y - centre.y))[0];
      esc.push({ ids: [a, b], vers: [vers(a), vers(b)], from: 1, to: h });
    }
    if (porte) v.porte = ids.flatMap(i => T[i].e.map((e, k) => ({ e, j: T[i].voisins[k] })).filter(x => x.j == null || !set.has(x.j)))
      .sort((a, b) => Math.hypot(a.e.m.x - front.x, a.e.m.y - front.y) - Math.hypot(b.e.m.x - front.x, b.e.m.y - front.y))[0]?.e.k;
    return v;
  }
  // Lanterne : l'hexagone central d'une tour, deux niveaux de plus, vitré
  function lanterne(ids, h, nom, centre, haut = 2) {
    const hex = ids.filter(i => T[i].forme === 'triangle').sort((p, q) => Math.hypot(T[p].x - centre.x, T[p].y - centre.y) - Math.hypot(T[q].x - centre.x, T[q].y - centre.y)).slice(0, 6);
    if (hex.length === 6) vols.push({ ids: hex, from: h + 1, to: h + haut, nom: nom + '-lanterne', set: new Set(hex), lanterne: true });
  }
  tours.forEach((tw, k) => {
    const d = Math.hypot(tw.cx - cx, tw.cy - cy);
    const h = o.hauteur ? o.hauteur(tw, k, d) : (o.hTour || 5);
    habitable(tw.ids, h, 'tour' + k, { x: tw.cx, y: tw.cy }, false);
    if (o.lanternes) lanterne(tw.ids, h, 'tour' + k, { x: tw.cx, y: tw.cy }, typeof o.lanternes === 'number' ? o.lanternes : 2);
  });
  if (o.donjon) {
    const occ = o.donjon.motif ? trouverMotif(T, o.donjon.motif)[0] : null;
    const dc = o.donjon.centre || (occ ? { x: occ.cx, y: occ.cy } : { x: cx, y: cy });
    const ids = occ ? occ.ids.filter(i => !tourSet.has(i)) : main.filter(t => !ring.has(t.i) && !tourSet.has(t.i) && Math.hypot(t.x - dc.x, t.y - dc.y) <= o.donjon.r).map(t => t.i);
    if (ids.length) { habitable(ids, o.donjon.h, 'donjon', dc); if (o.donjon.lanterne) lanterne(ids, o.donjon.h, 'donjon', dc, o.donjon.lanterne); }
  }
  (o.batiments || []).forEach((b, k) => {
    const ids = T.filter(t => t.src === k + 1 && !tourSet.has(t.i)).map(t => t.i);
    const bx = ids.map(i => T[i].x), by = ids.map(i => T[i].y), c = { x: (Math.min(...bx) + Math.max(...bx)) / 2, y: (Math.min(...by) + Math.max(...by)) / 2 };
    habitable(ids, b.h, 'bat' + k, c);
    if (b.lanterne) lanterne(ids, b.h, 'bat' + k, c, b.lanterne);
    // les dodécagones d'un bâtiment montent plus haut que lui
    if (b.tours) for (const tw of trouverMotif(T.filter(t => t.src === k + 1), 'tour-1')) { /* posés via o.toursPartout */ }
  });
  const outer = []; for (const i of ring) T[i].e.forEach((e, k) => { if (T[i].voisins[k] == null) outer.push(e); });
  outer.sort((a, b) => Math.hypot(a.m.x - front.x, a.m.y - front.y) - Math.hypot(b.m.x - front.x, b.m.y - front.y));
  const gate = new Set(o.sansRempart ? [] : outer.slice(0, 2).map(e => e.k));
  function colonnesAuto() {
    const pris = new Set(esc.flatMap(e => e.ids)), out = [];
    for (const v of vols) { if (v.nom === 'ring' || v.lanterne || v.to < (o.colDes ?? 5)) continue;
      const sq = v.ids.filter(i => T[i].forme === 'carre' && !pris.has(i));
      const nb = v.nom.startsWith('tour') ? (o.colTour ?? 2) : Math.max(4, Math.round(v.ids.length / 14));
      const choix = [];
      while (choix.length < nb && choix.length < sq.length) {
        let best = null, bd = -1;
        for (const i of sq) { if (choix.includes(i)) continue; const d = choix.length ? Math.min(...choix.map(j => Math.hypot(T[i].x - T[j].x, T[i].y - T[j].y))) : 0; if (d > bd) { bd = d; best = i; } }
        if (best == null) break; choix.push(best);
      }
      for (const i of choix) out.push([i, 1, v.to]);
    }
    return out;
  }
  const cnt = new Map(); let cour = 0;
  const volDe = (n, i) => { let best = null; for (const v of vols) if (v.from <= n && n <= v.to && v.ids.includes(i)) { if (!best || v.to > best.to) best = v; } return best; };
  const spec = { prefix: o.prefix, fac: o.fac, T, sol: T.map(t => t.i), vols, escaliers: esc, claim: o.claim, vext: o.vext ?? 2,
    colonnes: [...(o.colonnes || []), ...colonnesAuto()],
    portes: (n, e, t, j, choix) => {
      if (n === 1 && gate.has(e.k)) return 'arch';
      const v = volDe(n, t.i);
      if (!v) return choix;
      if (v.lanterne) { if (n === v.from && !cnt.has(v.nom)) { cnt.set(v.nom, 1); return 'door'; } return 'window'; }
      if (v.porte && n === 1 && e.k === v.porte) return 'arch';
      const tour = v.nom.startsWith('tour');
      if (tour && j != null && ring.has(j) && n === hR + 1) { const c = (cnt.get(v.nom) || 0) + 1; cnt.set(v.nom, c); if (c <= 2) return 'door'; }
      if (v.nom === 'ring' && n === 1 && j != null && !ring.has(j) && !tourSet.has(j)) { cour++; if (cour % 7 === 3) return 'door'; }
      if (v.nom !== 'ring' && n >= 2 && (j == null || !ring.has(j))) return (n % 2 === 0) ? 'window' : choix;
      if (v.nom === 'ring' && n === hR && j == null) return (Math.round(e.m.x / 512 + e.m.y / 512) % 2) ? 'window' : choix;
      return choix;
    } };
  const r = construire(spec);
  // contrôle : tout dans le fief
  const blocs = new Set(o.claim.map(b => b.gx + ',' + b.gy));
  const dehors = T.filter(t => t.v.some(p => !blocs.has(Math.floor((p.x - 1e-3 * Math.sign(p.x - t.x)) / 5120) + ',' + Math.floor((p.y - 1e-3 * Math.sign(p.y - t.y)) / 5120)))).length;
  return { ...r, tours: tours.length, T, dehors };
}

/** Enregistre le plan dans planner_exemples/<nom>.json (serveur de test local, PUT). */
export async function enregistrer(nom, plan) {
  const corps = JSON.stringify({ app: 'dunemap-base-planner', format: 1, data: plan });
  return (await fetch('/planner_exemples/' + nom + '.json', { method: 'PUT', body: corps })).text();
}
/** Vignette 480×300 (jpeg) de la vue courante → planner_exemples/<nom>.jpg */
export async function capturer(nom, zoom = 1) {
  const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  window.__bp.renderOnce();
  const W = cv.width, H = cv.height, w = Math.min(W, H * 1.6) / zoom, h = w / 1.6;
  const o = document.createElement('canvas'); o.width = 480; o.height = 300;
  o.getContext('2d').drawImage(cv, (W - w) / 2, (H - h) / 2, w, h, 0, 0, 480, 300);
  const blob = await new Promise(r => o.toBlob(r, 'image/jpeg', 0.86));
  return (await fetch('/planner_exemples/' + nom + '.jpg', { method: 'PUT', body: blob })).text();
}

// ── Les cinq bases de l'accueil ─────────────────────────────────────────────────────────────
const C4 = [{ gx: 0, gy: 0 }, { gx: 1, gy: 0 }, { gx: 0, gy: 1 }, { gx: 1, gy: 1 }];
const C6 = [...C4, { gx: 2, gy: 0 }, { gx: 2, gy: 1 }];
function hauteurArbre() {   // B08 : les tours grandissent vers le fond
  const ys = tuiles('planche-B08').map(t => t.y), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return tw => 4 + Math.round(4 * (1 - (tw.cy - (5120 - (y1 - y0) / 2)) / (y1 - y0)));
}
export const EXEMPLES = {
  'couronne-atreides': { o: { bp: 'planche-B02', centreCases: [10, 10], fac: 'atreides', prefix: 'cr', claim: C4, hauteur: (tw, k) => k % 2 ? 5 : 7, lanternes: 2, colDes: 3,
    batiments: [{ bp: 'planche-B25', centreCases: [10, 10], h: 9, lanterne: 3 }] }, cam: { t: [10, 3.2, 10], p: [-6, 17, 27] }, zoom: 1.15 },
  'croix-harkonnen': { o: { bp: 'planche-B07', centreCases: [15, 10], fac: 'harkonnen', prefix: 'cx', claim: C6, hauteur: (tw, k, d) => d < 1500 ? 10 : (k % 3 === 0 ? 7 : 5), lanternes: 2, colDes: 3 },
    cam: { t: [15, 3.2, 10], p: [0, 20, 33] }, zoom: 1.15 },
  'ovale-sardaukar': { o: { bp: 'planche-B13', centreCases: [10, 10], fac: 'sardaukar', prefix: 'ov', claim: C4, hauteur: (tw, k) => k % 2 ? 6 : 8, lanternes: 2, colDes: 3,
    donjon: { motif: 'planche-B25', h: 9, lanterne: 2 }, hRing: 3 }, cam: { t: [10, 3.5, 10], p: [24, 21, 30] }, zoom: 1.3 },
  'arbre-contrebandiers': { o: () => ({ bp: 'planche-B08', centreCases: [10, 10], fac: 'smugglers', prefix: 'ab', claim: C4, colDes: 3, hauteur: hauteurArbre(), lanternes: 2 }),
    cam: { t: [10, 3, 10], p: [-7, 17, 27] }, zoom: 1.2 },
  'cite-choam': { o: { bp: 'planche-B22', centreCases: [9, 10], fac: 'choam_lvl2', prefix: 'ci', claim: C6, hauteur: () => 9, lanternes: 2, colDes: 3,
    donjon: { motif: 'planche-B25', h: 5 }, batiments: [{ bp: 'planche-B17', centreCases: [23, 10], h: 4, lanterne: 2 },
      { bp: 'planche-B24', centreCases: [18, 3], h: 6, lanterne: 2 }, { bp: 'planche-B24', centreCases: [18, 17], h: 6, lanterne: 2 }] },
    cam: { t: [15, 3, 10], p: [1, 20, 33] }, zoom: 1.15 },
};
const attendre = ms => new Promise(r => setTimeout(r, ms));
/** Génère, contrôle (accroche + stabilité), enregistre et photographie une base. */
export async function produire(nom) {
  const c = EXEMPLES[nom], o = typeof c.o === 'function' ? c.o() : c.o;
  const r = forteresse(o);
  if (r.fails.length || r.dehors) return { nom, erreur: 'accroche', fails: r.fails.slice(0, 20), dehors: r.dehors };
  const bp = window.__bp, btn = document.getElementById('tool-stability');
  document.querySelectorAll('.bp-tool-panel').forEach(p => { p.hidden = true; });
  bp.applyPlan(r.plan); await attendre(1500);
  btn.click(); await attendre(1500); const s = stab(); btn.click();
  if (s.bad || s.warn) return { nom, erreur: 'stabilité', ...s };
  await enregistrer(nom, r.plan);
  for (let i = 0; i < 20; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }));
  bp.orbit.autoRotate = false; bp.orbit.target.set(...c.cam.t); bp.camera.position.set(...c.cam.p); bp.orbit.update();
  await attendre(900);
  await capturer(nom, c.zoom);
  return { nom, pieces: r.n };
}
export async function produireTout() { const out = []; for (const nom of Object.keys(EXEMPLES)) out.push(await produire(nom)); return out; }

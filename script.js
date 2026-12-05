// === CONFIGURATION DES CARTES ===
const mapConfig = {
  hagga: {
    name: "Bassin de Hagga",
    image: "map.jpg",
    maxBases: 1,
    bounds: [[0, 0], [2556, 2556]]
  },
  deep_desert: {
    name: "Deep Desert",
    image: "deep_desert.jpg?v=1",
    maxBases: 2,
    bounds: [[0, 0], [6120, 6144]]
  },
  // Calotte polaire (2026-11-27) : relief du terrain du jeu, tiré du client de test
  // (tools/build_carte_relief.js, 5 081 px pour 4 064 m). 1 unité de carte = 1 m.
  // Même règle que Hagga : une base par joueur, les admins en posent autant qu'ils veulent.
  // Découpée en INSTANCES NUMÉROTÉES : DT_MapsInfo_PolarCap.PolarCap_1 est la seule carte du jeu
  // avec bAllowDimensionSelection ; au voyage, la fenêtre « Choisir une instance » propose
  // « Instance N » (onglets Guilde / Amis / Autres). Confirmé en jeu le 2026-12-01 (numéro, pas
  // un sietch). Leur nombre n'est pas connu : saisie libre d'un numéro.
  polar_cap: {
    name: "Fosse Polaire",
    // 2026-12-03 : fond « façon jeu » (tools/build_carte_jeu.py, 8 192 px, 0,5 m/px) : les quatre
    // sols du matériau de la carte du jeu (mousse, roche, givre, sable) + relief + courbes de niveau.
    image: "polar_cap.jpg?v=jeu20261203",
    maxBases: 1,
    bounds: [[0, 0], [4064, 4064]]
  }
};

const SIETCHS = [
  'Sietch Abbir', 'Sietch al-Mut', 'Sietch Alraab', 'Sietch Barkan', 'Sietch Coanua', 'Sietch Eaqrab',
  'Sietch Fajr', 'Sietch Gara Kulon', 'Sietch Hajar', 'Sietch Jacurutu', 'Sietch Kathib',
  'Sietch Khafash', 'Sietch Legg', 'Sietch Makab', 'Sietch Matar', 'Sietch Nadir', 'Sietch Rajifiri', 'Sietch Ramal',
  'Sietch Rifana', 'Sietch Sandrat', 'Sietch Saajid', 'Sietch Ta\'lab', 'Sietch Tabr', 'Sietch Tharwa',
  'Sietch Thueban', 'Sietch Umbu', 'Sietch Yaracuwan'
];

// Cartes découpées en sietchs (sélecteur, boutons rapides, choix à la pose).
const SIETCH_MAPS = ['hagga'];
const aSietchs = mapId => SIETCH_MAPS.includes(mapId || 'hagga');
// Cartes à instances NUMÉROTÉES (Fosse Polaire) : le numéro est rangé dans le champ `instance`
// de la base (comme PVP/PVE au Désert profond), boutons rapides « Instance N » pour filtrer.
const INSTANCE_NUM_MAPS = ['polar_cap'];
const aInstanceNum = mapId => INSTANCE_NUM_MAPS.includes(mapId || 'hagga');
const numeroInstance = v => { const n = parseInt(String(v || '').trim(), 10); return n > 0 && n < 10000 ? String(n) : ''; };

// === GLOBALES ===
let map, currentLayer;
let currentMapId = 'hagga';
let currentSietch = null;
let currentUser = null;
let isAdmin = false;
let markers = [];
let selectedCoords = null;
let timerInterval = null;

// === DEEP DESERT — OVERLAY DYNAMIQUE ===
// Bounds officielles gaming.tools pour la Deep Desert (source : BoVuGAsD.js) :
//   min:{x:-1270000,y:-1270000}  max:{x:1168400,y:1168400}  transformType:"flipVertical"
// Le monde n'est PAS centré en (0,0) — décalage de -50 800 en x et y.
// Total : 2 438 400 × 2 438 400 = 9 × 271 000 (9 colonnes/lignes exactes).
const DD_WORLD_MIN_X = -1270000;
const DD_WORLD_MAX_X =  1168400;
const DD_WORLD_MIN_Y = -1270000;
const DD_WORLD_MAX_Y =  1168400;
const DD_WORLD_W = DD_WORLD_MAX_X - DD_WORLD_MIN_X; // 2438400
const DD_WORLD_H = DD_WORLD_MAX_Y - DD_WORLD_MIN_Y; // 2438400
const DD_IMG_W   = 6144;
const DD_IMG_H   = 6120;

// Référence compteur hebdo, ALIGNÉE sur un vrai reset (mardi 05:00 Paris = 03:00
// UTC en été). Semaine du 9 juin 2026 = compteur 16 → 16 % 12 = seed 4 (vérifié
// contre la page gaming.tools). Le %12 (cf. currentActorSeed) donne le seed actif.
// ⚠ L'ancienne réf (13 mai) tombait un mercredi → bascule 1 jour trop tard après
// chaque reset du mardi (épice de la semaine précédente pendant ~1 jour).
const DD_REF_SEED = 16;
const DD_REF_DATE = new Date('2026-06-09T03:00:00Z');

function gameToLeaflet(gx, gy) {
  // transformType:"flipVertical" → lat = MAX_Y - gy (Y inversé pour l'affichage)
  const lng = (gx - DD_WORLD_MIN_X) / DD_WORLD_W * DD_IMG_W;
  const lat = (DD_WORLD_MAX_Y - gy) / DD_WORLD_H * DD_IMG_H;
  return L.latLng(lat, lng);
}

function estimateDDSeed() {
  const ms = Date.now() - DD_REF_DATE.getTime();
  const weeks = Math.floor(ms / (7 * 24 * 3600 * 1000));
  return Math.max(1, DD_REF_SEED + weeks);
}

// Seed acteurs de la SEMAINE EN COURS = compteur hebdo modulo 12 (rotation
// gaming.tools sur 12 variantes). Vérifié : estimateDDSeed()=16 → 16%12=4, soit
// exactement le seed annoncé par la page gaming.tools. ⚠ L'ancien bug : le fetch
// essayait seed=0 (une vieille semaine figée) au lieu de est%12.
function currentActorSeed() {
  return ((estimateDDSeed() % 12) + 12) % 12;
}

// Coordonnées monde → cellule A1..I9 (validé contre le gridCell officiel)
function ddCell(x, y) {
  const lng = (x - DD_WORLD_MIN_X) / DD_WORLD_W * DD_IMG_W;
  const lat = (DD_WORLD_MAX_Y - y) / DD_WORLD_H * DD_IMG_H;
  const r = Math.min(8, Math.floor(lat / (DD_IMG_H / 9)));
  const c = Math.min(9, Math.floor(lng / (DD_IMG_W / 9)) + 1);
  return 'ABCDEFGHI'[r] + c;
}

// Regroupe des nœuds (filons) en concentrations (greedy, rayon fixe) →
// centroïdes + count. Le rayon ≈ demi-cellule pour capturer un « champ » entier
// sans le scinder aux bords (mieux qu'une grille fixe).
function ddClusterPts(pts, radius = 150000) {
  const used = new Array(pts.length).fill(false);
  const r2 = radius * radius;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (used[i]) continue;
    const cx = pts[i].x, cy = pts[i].y;
    let sx = 0, sy = 0, n = 0;
    for (let j = i; j < pts.length; j++) {
      if (used[j]) continue;
      const dx = pts[j].x - cx, dy = pts[j].y - cy;
      if (dx * dx + dy * dy <= r2) { used[j] = true; sx += pts[j].x; sy += pts[j].y; n++; }
    }
    const x = sx / n, y = sy / n;
    out.push({ x, y, cell: ddCell(x, y), count: n });
  }
  return out;
}

// Décodeur du format « flatted » de gaming.tools (.d.json : grand tableau plat
// où chaque valeur de champ est un INDEX vers une autre entrée). `skip` = clés
// à ne pas développer (parentMarkers, lourd et inutile ici).
function ddFlatResolve(flat, i, skip, depth = 0) {
  if (depth > 14) return null;
  if (typeof i !== 'number') return i;
  const v = flat[i];
  if (Array.isArray(v)) return v.map(r => ddFlatResolve(flat, r, skip, depth + 1));
  if (v && typeof v === 'object') {
    const o = {};
    for (const k in v) o[k] = skip.includes(k) ? null : ddFlatResolve(flat, v[k], skip, depth + 1);
    return o;
  }
  return v;
}

// Acteurs bruts → couches (zones, épice L/M/S, filons regroupés)
// Les noms d'acteurs ne sont pas ceux des ressources : AzuriteOre = cuivre,
// DolomiteOre = carbone, MagnetiteOre = fer (correspondances de gaming.tools).
// ⚠ Les zones PVP/PVE (BP_SecurityZone_C) ne sont PLUS publiées depuis la variante 7
// (semaine du 22/09/2026, juste après la 1.5.3.0) : 0 sur les variantes 7 à 11, 43 à
// 48 sur les 2 à 6. La légende PVP/PVE se masque donc quand il n'y en a aucune.
const DD_ORES = {
  bauxiteore: 'aluminium', azuriteore: 'copper', magnetiteore: 'iron',
  dolomiterock: 'carbon', erythriteore: 'erythrite',
};
function processActors(seed, actors) {
  const zones = [];
  const spiceL = [], spiceM = [], spiceS = [], tiPts = [], stPts = [], sable = [], tombees = [];
  const ores = Object.fromEntries(Object.values(DD_ORES).map(k => [k, []]));
  for (const a of actors) {
    const mk = a.map_marker_id;
    if (a.type === 'BP_SecurityZone_C') {
      zones.push({ zoneType: a.metadata?.Type ?? 'Unknown', bounds: a.metadata?.Bounds ?? [], cx: a.x, cy: a.y });
    } else if (mk === 'spicefieldlarge')  spiceL.push({ x: a.x, y: a.y, cell: ddCell(a.x, a.y) });
    else if (mk === 'spicefieldmedium')   spiceM.push({ x: a.x, y: a.y, cell: ddCell(a.x, a.y) });
    else if (mk === 'spicefieldsmall')    spiceS.push({ x: a.x, y: a.y, cell: ddCell(a.x, a.y) });
    else if (mk === 'titaniumore')        tiPts.push({ x: a.x, y: a.y });
    else if (mk === 'stravidiumore')      stPts.push({ x: a.x, y: a.y });
    else if (DD_ORES[mk])                 ores[DD_ORES[mk]].push({ x: a.x, y: a.y });
    else if (mk === 'floursand')          sable.push({ x: a.x, y: a.y, cell: ddCell(a.x, a.y) });
    // Épave « tombée » : petite épave semée dans le désert (≈ 110 par variante), même
    // table de butin partout, attachée ensuite depuis le .d.json (cf. fetchDDPois).
    else if (/^BP_SmallShipwreck/.test(a.type)) tombees.push({ x: a.x, y: a.y, cell: ddCell(a.x, a.y) });
  }
  const layers = {
    spice_large: spiceL, spice_medium: spiceM, spice_small: spiceS,
    titanium: ddClusterPts(tiPts), stravidium: ddClusterPts(stPts),
    floursand: sable, fallen: tombees,
    cave: [], ecolab: [], shipwreck: [],
  };
  for (const [k, pts] of Object.entries(ores)) layers[k] = ddClusterPts(pts);
  return { seed, zones, layers };
}

// ── Noms FR des schémas uniques ──────────────────────────────────────────────
// Les coffres du .d.json listent désormais leur butin notable (`notableLoot`)
// avec le NOM et l'ID de l'objet enseigné — on peut donc dire quel schéma unique
// tombe dans quelle grotte. gaming.tools ne publie que l'anglais : on rebranche
// le nom FRANÇAIS via `plans_uniques.json` (registre dataminé du site).
// Best-effort : fichier absent → on garde le nom anglais, jamais de traduction
// inventée.
let _ddPlanNames = null;
async function ddPlanNames() {
  if (_ddPlanNames) return _ddPlanNames;
  _ddPlanNames = {};
  try {
    const r = await fetch('plans_uniques.json');
    if (r.ok) {
      const j = await r.json();
      if (j && j.plans) _ddPlanNames = j.plans;
    }
  } catch { /* pas de registre local : on restera en anglais */ }
  return _ddPlanNames;
}

// L'id du SCHÉMA et celui de l'OBJET enseigné divergent souvent
// (ex. « lightornithopterchoamboostheatefficient2_schematic » enseigne
// « ornithopterlightboost_unique_lessheat_5 »). On essaie les deux, dans les
// deux conventions de suffixe → 135/140 uniques nommés en FR (seed 01).
// La clé trouvée sert d'identifiant stable du schéma dans le relevé envoyé à
// Discord (`/carte plan`) ; c'est aussi celle du registre des plans de la guilde
// (`plans_guilde.json` → `possede`), pas encore en production.
function ddPlanKey(names, itemId, schemId) {
  const cands = [itemId, schemId, (schemId || '').replace(/_schematic$/, ''), 'schematic_' + (itemId || '')];
  for (const c of cands) if (c && names[c] && names[c].n) return c;
  return null;
}
function ddPlanFr(names, itemId, schemId) {
  const k = ddPlanKey(names, itemId, schemId);
  return k ? names[k].n : null;
}

// { id → { nom, pve, pvp } } → liste triée des schémas uniques d'un site.
//   p  = chance PvE (ou commune si le coffre n'a pas de zone) — la référence affichée,
//        et la seule qui vaille sur toute la carte de l'instance PvE ;
//   pp = chance PvP, seulement quand elle diffère ;
//   seulPvp = schéma absent de la table PvE.
function ddUniquesListe(acc) {
  return Object.values(acc).map(r => {
    const u = { id: r.id, pid: r.pid, nom: r.nom, p: r.pve !== null ? r.pve : r.pvp };
    if (r.pve !== null && r.pvp !== null && Math.abs(r.pvp - r.pve) > 1e-9) u.pp = r.pvp;
    if (r.pve === null && r.pvp !== null) u.seulPvp = true;
    return u;
  }).sort((a, b) => Math.max(b.p, b.pp || 0) - Math.max(a.p, a.pp || 0));
}

// Chance(s) d'un schéma, pour une infobulle ou un résultat de recherche.
function ddPctTxt(u) {
  const pct = v => (v >= 0.01 ? Math.round(v * 100) + ' %' : '< 1 %');
  if (u.seulPvp) return pct(u.p) + ' en PvP';
  return pct(u.p) + (u.pp !== undefined ? ` · PvP ${pct(u.pp)}` : '');
}

// POI (grottes/labos/épaves) depuis le .d.json gaming.tools — best-effort
let _ddPoiCache = {};
async function fetchDDPois(nn) {
  if (_ddPoiCache[nn]) return _ddPoiCache[nn];
  const world = 'deepdesert_1_' + String(nn).padStart(2, '0');
  try {
    const r = await fetch(`https://cdn-hosted.gaming.tools/dune/data/en/maps/${world}.d.json`);
    if (!r.ok) return null;
    const flat = await r.json();
    if (!Array.isArray(flat) || !flat[0]) return null;
    const root = ddFlatResolve(flat, 0, []);
    const locs = root.locations || [];
    const planNames = await ddPlanNames();
    const RANK = { Basic: 1, Rare: 2, UltraRare: 3 };
    const out = { cave: [], ecolab: [], shipwreck: [], intel: [], house: [], lootur: [], _fallen: null };
    const sites = {};  // clé « nom|cellule » → site
    const keyOf = (name, gridCell) => (name || '') + '|' + (gridCell || '');

    // 0) Points sans butin : renseignements et représentants des Maisons du Landsraad
    //    (l'icône du représentant porte le nom de la Maison : on la garde par marqueur).
    for (const l of locs) {
      const loc = l.location;
      if (!loc || typeof loc !== 'object') continue;
      if (l.locationType === 'intelPoint') {
        out.intel.push({ x: loc.x, y: loc.y, cell: ddCell(loc.x, loc.y) });
      } else if (l.locationType === 'marker' && /^houserepresentative/.test(l.iconId || '')) {
        out.house.push({ x: loc.x, y: loc.y, cell: ddCell(loc.x, loc.y), icon: l.iconId,
                         name: (l.name || '').replace(/^House (.+?) Representative$/, 'Maison $1').trim() });
      }
    }

    // 1) SITES depuis les marqueurs (dédup nom+cellule : des grottes différentes
    //    partagent le même nom, ex. « Forgotten Cave » → ne PAS fusionner).
    //    `notable` = hasNotableLoot du marqueur = ce qui fait grossir l'icône
    //    chez gaming.tools (vérifié : 6 grottes A1 A5 A8 C3 C7 I5).
    for (const l of locs) {
      if ((l.locationType || '') !== 'marker') continue;
      if (!['cave', 'ecolab', 'shipwreck'].includes(l.iconId)) continue;
      const loc = l.location;
      if (!loc || typeof loc !== 'object') continue;
      const key = keyOf(l.name, l.gridCell);
      let s = sites[key];
      if (!s) {
        s = sites[key] = {
          iconId: l.iconId, x: loc.x, y: loc.y,
          cell: ddCell(loc.x, loc.y), name: (l.name || '').trim(),
          notable: false, tier: 0, unique: false, rarity: 0, _loot: {}, _uniq: {},
        };
      }
      if (l.hasNotableLoot) s.notable = true;
    }

    // 2) LOOT depuis les coffres, rattaché au site parent (nom+cellule)
    //    ⚠ PvE / PvP : un même coffre est listé DEUX fois, une par zone (`zone`), avec
    //    des chances très différentes — épave tombée : 2,7 % en PvE, 19,6 % en PvP ;
    //    labo ultra-rare : 38 uniques en PvE, 24 en PvP. Les fusionner en gardant la
    //    meilleure chance affichait la chance PvP partout (constaté le 2026-10-22).
    //    Et les zones ne sont plus publiées (cf. processActors) : impossible de dire
    //    dans laquelle tombe un site, on garde donc les DEUX chances.
    const tirages = (l) => {
      const out2 = [];
      for (const nl of (l.notableLoot || [])) {
        const e = nl.entity || {};
        if (!e.isSchematic || e.rarity !== 'Unique') continue;
        const t = (e.teachesItems && e.teachesItems[0]) || {};
        const id = t.id || e.id || '';
        out2.push({ id, pid: ddPlanKey(planNames, id, e.id),
                    nom: ddPlanFr(planNames, id, e.id) || t.name || e.name || id, p: nl.probability || 0 });
      }
      return out2;
    };
    // Range une chance dans la bonne colonne : coffre PvE, PvP, ou sans zone (= les deux).
    const ranger = (acc, l) => {
      for (const u of tirages(l)) {
        const r = acc[u.id] || (acc[u.id] = { id: u.id, pid: u.pid, nom: u.nom, pve: null, pvp: null });
        for (const z of (l.zone === 'pve' ? ['pve'] : l.zone === 'pvp' ? ['pvp'] : ['pve', 'pvp'])) {
          if (r[z] === null || u.p > r[z]) r[z] = u.p;
        }
      }
    };
    const fallen = {};
    for (const l of locs) {
      if ((l.locationType || '') !== 'lootContainer') continue;
      const lt = l.lootTable || '';
      const isUnique = /Unique/.test(lt);
      const m = lt.match(/(UltraRare|Rare|Basic)_(Cave|Ecolab|Shipwreck)/);
      const tier = m ? RANK[m[1]] : 0;
      const lbl = isUnique ? 'Schéma unique' : (tier === 3 ? 'Coffre ultra-rare' : null);
      const parents = (l.parentMarkers || []).filter(p => p && p.name);

      // Épaves tombées : la même table pour les ~110 épaves, décrite une fois par zone.
      if (/SmallShipwreck/.test(lt)) { ranger(fallen, l); continue; }
      // Coffre ultra-rare posé dans le désert, hors de tout site : sa propre couche.
      if (!parents.length && (isUnique || tier === 3) && l.location) {
        const acc = {};
        ranger(acc, l);
        out.lootur.push({ x: l.location.x, y: l.location.y, cell: ddCell(l.location.x, l.location.y),
                          rarity: 3, loot: [lbl], uniques: ddUniquesListe(acc) });
        continue;
      }

      for (const p of parents) {
        const s = sites[keyOf(p.name, p.gridCell)];
        if (!s) continue;                      // le parent doit exister comme marqueur
        if (tier > s.tier) s.tier = tier;
        if (isUnique) s.unique = true;
        if (lbl) s._loot[lbl] = true;
        // Un même coffre est listé une fois par marqueur parent : `ranger`
        // dédoublonne par id d'objet et garde la meilleure chance de chaque zone.
        ranger(s._uniq, l);
      }
    }
    out._fallen = ddUniquesListe(fallen);

    // rarity ≥ 3 = ★ pépite (schéma unique listé, coffre Unique OU palier UltraRare)
    for (const s of Object.values(sites)) {
      s.uniques = ddUniquesListe(s._uniq);
      if (s.uniques.length) s.unique = true;
      s.rarity = (s.unique || s.tier >= 3) ? 3 : s.tier;
      s.loot = Object.keys(s._loot);
      delete s._loot;
      delete s._uniq;
      out[s.iconId].push(s);
    }
    _ddPoiCache[nn] = out;
    return out;
  } catch { return null; }
}

// Fetch direct navigateur (NON bloqué par Cloudflare, contrairement au serveur).
// Source principale : le serveur (proxy PHP) est bloqué par Cloudflare en 403,
// donc on récupère tout côté client avec le bon seed (= semaine en cours).
async function fetchActorsDirect() {
  const nn = currentActorSeed();
  let data = null, recolte = false;
  try {
    const r = await fetch(`https://dune-api-v2.gaming.tools/actors?world=deepdesert_1&seed=${nn}`);
    if (r.ok) {
      const actors = await r.json();
      if (Array.isArray(actors) && actors.length > 100) data = processActors(nn, actors);
      else recolte = Array.isArray(actors);
    }
  } catch { /* réseau : on laissera le proxy essayer */ }
  // Semaine pas encore relevée par gaming.tools : juste après le reset, la
  // variante répond avec 0 acteur (épice, filons). On ne montre PAS une autre
  // semaine à la place — l'ancien repli sur seed=0 affichait l'épice d'une autre
  // carte sous l'étiquette de celle-ci. Les POI, eux, sont fixes par variante et
  // restent affichables : la carte s'ouvre avec grottes et labos, sans épice.
  if (!data && recolte) {
    data = { seed: nn, zones: [], enRecolte: true,
             layers: { spice_large: [], spice_medium: [], spice_small: [], titanium: [], stravidium: [] } };
  }
  if (!data) return null;
  // POI (best-effort : n'empêche pas l'affichage de l'épice si indisponible)
  const pois = await fetchDDPois(nn);
  if (pois) {
    const { _fallen, ...couches } = pois;
    Object.assign(data.layers, couches);
    // Les positions des épaves tombées viennent des acteurs, leur butin du .d.json.
    for (const it of (data.layers.fallen || [])) it.uniques = _fallen || [];
  }
  else if (data.enRecolte) return null;
  return data;
}

let ddZoneLayer    = null;
let ddGridLayer    = null;
let ddOverlayShown = false;

const iconSet = {
  guilde: L.icon({ iconUrl: 'icons/guilde.png', iconSize: [48, 48], iconAnchor: [24, 48], popupAnchor: [0, -48] }),
  landsraad: L.icon({ iconUrl: 'icons/landsraad.png', iconSize: [48, 48], iconAnchor: [24, 48], popupAnchor: [0, -48] }),
  joueur: L.icon({ iconUrl: 'icons/joueur.png', iconSize: [48, 48], iconAnchor: [24, 48], popupAnchor: [0, -48] }),
  ressource: L.icon({ iconUrl: 'icons/ressource.png', iconSize: [48, 48], iconAnchor: [24, 48], popupAnchor: [0, -48] })
};

// === INITIALISATION ===
document.addEventListener("DOMContentLoaded", async () => {
  currentUser = localStorage.getItem("user");
  const role = localStorage.getItem("role");
  isAdmin = (role === "admin");

  if (!currentUser) {
    window.location.href = "index.html";
    return;
  }

  const userInfo = document.getElementById("user-info");
  if (userInfo) userInfo.innerText = `[${currentUser}] ${isAdmin ? 'Admin' : ''}`;

  // Lien direct vers la Deep Desert (bouton du message Discord) : map.html?carte=dd
  if (new URLSearchParams(location.search).get('carte') === 'dd') {
    currentMapId = 'deep_desert';
    document.querySelectorAll('.map-switch-btn').forEach(b => b.classList.toggle('active', b.dataset.map === 'deep_desert'));
  }

  await checkDeepDesertWipe();
  setupMapSwitcher();
  initMap();
  startStormTimer();

  if (isAdmin) createAdminPanel();
});

// === MODALES ===
function showCustomConfirm(title, message, onConfirm) {
    const overlay = document.getElementById('custom-modal-overlay');
    const titleEl = document.getElementById('modal-title');
    const msgEl = document.getElementById('modal-message');
    const inputEl = document.getElementById('modal-input');
    const btnConf = document.getElementById('modal-btn-confirm');
    const btnCanc = document.getElementById('modal-btn-cancel');

    titleEl.innerText = title;
    msgEl.innerHTML = message;
    msgEl.style.display = 'block';
    inputEl.style.display = 'none';
    document.getElementById('modal-select').style.display = 'none';
    document.getElementById('modal-form').style.display = 'none';
    overlay.style.display = 'flex';

    const newBtnConf = btnConf.cloneNode(true);
    btnConf.parentNode.replaceChild(newBtnConf, btnConf);
    const newBtnCanc = btnCanc.cloneNode(true);
    btnCanc.parentNode.replaceChild(newBtnCanc, btnCanc);

    newBtnConf.addEventListener('click', () => { overlay.style.display = 'none'; if(onConfirm) onConfirm(); });
    newBtnCanc.addEventListener('click', () => { overlay.style.display = 'none'; });
}

function showCustomPrompt(title, message, existingText, onConfirm) {
    const overlay = document.getElementById('custom-modal-overlay');
    const titleEl = document.getElementById('modal-title');
    const msgEl = document.getElementById('modal-message');
    const inputEl = document.getElementById('modal-input');
    const btnConf = document.getElementById('modal-btn-confirm');
    const btnCanc = document.getElementById('modal-btn-cancel');

    titleEl.innerText = title;
    msgEl.innerText = message;
    msgEl.style.display = 'block';
    inputEl.style.display = 'block';
    document.getElementById('modal-select').style.display = 'none';
    document.getElementById('modal-form').style.display = 'none';
    inputEl.value = existingText || "";
    overlay.style.display = 'flex';
    inputEl.focus(); 

    const newBtnConf = btnConf.cloneNode(true);
    btnConf.parentNode.replaceChild(newBtnConf, btnConf);
    const newBtnCanc = btnCanc.cloneNode(true);
    btnCanc.parentNode.replaceChild(newBtnCanc, btnCanc);

    newBtnConf.addEventListener('click', () => {
        const val = inputEl.value.trim();
        overlay.style.display = 'none';
        if(onConfirm) onConfirm(val);
    });
    newBtnCanc.addEventListener('click', () => { overlay.style.display = 'none'; });
    inputEl.onkeydown = function(e) { if(e.key === 'Enter') newBtnConf.click(); };
}

function showCustomSelect(title, message, options, defaultValue, onConfirm) {
    const overlay = document.getElementById('custom-modal-overlay');
    const titleEl = document.getElementById('modal-title');
    const msgEl = document.getElementById('modal-message');
    const inputEl = document.getElementById('modal-input');
    const selectEl = document.getElementById('modal-select');
    const btnConf = document.getElementById('modal-btn-confirm');
    const btnCanc = document.getElementById('modal-btn-cancel');

    titleEl.innerText = title;
    msgEl.innerText = message;
    msgEl.style.display = 'block';
    inputEl.style.display = 'none';
    selectEl.innerHTML = options.map(o => `<option value="${o}"${o === defaultValue ? ' selected' : ''}>${o}</option>`).join('');
    selectEl.style.display = 'block';
    document.getElementById('modal-form').style.display = 'none';
    overlay.style.display = 'flex';

    const newBtnConf = btnConf.cloneNode(true);
    btnConf.parentNode.replaceChild(newBtnConf, btnConf);
    const newBtnCanc = btnCanc.cloneNode(true);
    btnCanc.parentNode.replaceChild(newBtnCanc, btnCanc);

    newBtnConf.addEventListener('click', () => {
        const val = selectEl.value;
        selectEl.style.display = 'none';
        overlay.style.display = 'none';
        if (onConfirm) onConfirm(val);
    });
    newBtnCanc.addEventListener('click', () => {
        selectEl.style.display = 'none';
        overlay.style.display = 'none';
    });
}

// === LOGIQUE ===
async function checkDeepDesertWipe() {
    try {
        const res = await fetch("save.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "checkWipe" })
        });
        const json = await res.json();
        if (json.ok && json.message.includes("effectué")) console.log("Wipe Deep Desert appliqué.");
    } catch (e) {}
}

function startStormTimer() { updateTimer(); timerInterval = setInterval(updateTimer, 1000); }
function updateTimer() {
    const now = new Date();
    const day = now.getDay(); 
    const hour = now.getHours();
    let target = new Date(now);
    target.setHours(5, 0, 0, 0);
    if (day === 2 && hour < 5) {} 
    else {
        let daysToAdd = (2 - day + 7) % 7;
        if (daysToAdd === 0 && (day !== 2 || hour >= 5)) daysToAdd = 7;
        target.setDate(now.getDate() + daysToAdd);
    }
    const diff = target - now;
    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const s = Math.floor((diff % (1000 * 60)) / 1000);
    const timerText = document.getElementById("timer-text");
    if (timerText) timerText.innerText = "Tempête : " + (d > 0 ? `${d}j ` : "") + `${h}h ${m}m ${s}s`;
}

function initMap() {
  // zoomSnap 0.1 : fitBounds cadre au plus juste. Au zoom entier, une image de 4 064
  // (Fosse Polaire) tombait un cran plus bas que Hagga (2 556) et s'ouvrait plus petite.
  map = L.map("map", { crs: L.CRS.Simple, minZoom: -5, maxZoom: 2, zoomSnap: 0.1, zoomDelta: 1, zoomControl: false, attributionControl: false });
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  loadMapLayer(currentMapId);
  map.on("click", (e) => {
    // Déplacement en cours (bouton 📍 d'une base) : ce clic est la nouvelle position.
    if (baseMoveTarget) {
      const b = baseMoveTarget;
      stopBaseMove();
      showCustomConfirm('DÉPLACEMENT', `Déplacer <b>${ddEsc(b.user)}</b> ici ?`, () => {
        updateBase(b, { newX: e.latlng.lat, newY: e.latlng.lng });
      });
      return;
    }
    selectedCoords = e.latlng;
    if (isAdmin) {
      const d = document.getElementById("coordDisplay");
      if(d) d.innerText = `Coords : ${selectedCoords.lat.toFixed(0)}, ${selectedCoords.lng.toFixed(0)}`;
    } else {
      addOrReplaceOwnBase(selectedCoords.lat, selectedCoords.lng);
    }
  });
}

function setupMapSwitcher() {
  document.querySelectorAll('.map-switch-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.map-switch-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      const newMapId = e.target.dataset.map;
      if (newMapId !== currentMapId) {
        currentMapId = newMapId;
        // Le filtre de sietch ne passe pas d'une carte à l'autre (bases différentes).
        currentSietch = null;
        const sel = document.getElementById('sietch-select');
        if (sel) sel.value = '';
        loadMapLayer(currentMapId);
        if(document.getElementById("player-panel").classList.contains("visible")) togglePlayerPanel();
      }
    });
  });
}

// ── Grille A1-I9 pour la Deep Desert ─────────────────────────────────────────
function createDDGrid() {
  const ROWS  = ['A','B','C','D','E','F','G','H','I']; // 0=A bas, 8=I haut
  const cellW = 6144 / 9;   // ≈ 682.7
  const cellH = 6120 / 9;   // = 680
  const group = L.layerGroup();

  // Lignes horizontales
  for (let r = 0; r <= 9; r++) {
    L.polyline([[r * cellH, 0], [r * cellH, 6144]], {
      color: 'rgba(255,255,255,0.18)', weight: 1, interactive: false
    }).addTo(group);
  }
  // Lignes verticales
  for (let c = 0; c <= 9; c++) {
    L.polyline([[0, c * cellW], [6120, c * cellW]], {
      color: 'rgba(255,255,255,0.18)', weight: 1, interactive: false
    }).addTo(group);
  }
  // Étiquettes — coin supérieur-gauche (à l'écran) de chaque cellule
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      // lat bas = bas écran ; coin bas-gauche de chaque cellule (comme dune.gaming.tools)
      const labelLat = r * cellH + cellH * 0.1;
      const labelLng = c * cellW + cellW * 0.03;
      L.marker([labelLat, labelLng], {
        icon: L.divIcon({
          className: 'dd-grid-label',
          html: `${ROWS[r]}${c + 1}`,
          iconSize:   [30, 14],
          iconAnchor: [0, 14],
        }),
        interactive: false,
        keyboard:    false,
        zIndexOffset: -1000,
      }).addTo(group);
    }
  }
  return group;
}

async function loadMapLayer(mapId) {
  const config = mapConfig[mapId];
  const timerDiv = document.getElementById("storm-timer");
  if (timerDiv) {
      if (mapId === 'deep_desert') timerDiv.classList.add('visible');
      else timerDiv.classList.remove('visible');
  }

  updateSietchUI(mapId);

  if (currentLayer) { map.removeLayer(currentLayer); currentLayer = null; }

  // Fosse Polaire : grille et lieux du jeu, retirés en quittant la carte.
  if (mapId !== 'polar_cap' && polarCalque) { map.removeLayer(polarCalque); polarCalque = null; }
  if (mapId !== 'polar_cap' && polarControle) { map.removeControl(polarControle); polarControle = null; }

  // Retirer l'overlay DD, la grille ET les couches de marqueurs (épice, filons,
  // POI) si on quitte la Deep Desert — sinon ils restent affichés sur Hagga.
  if (mapId !== 'deep_desert') {
    if (ddZoneLayer)  { map.removeLayer(ddZoneLayer);  ddZoneLayer = null; }
    if (ddGridLayer)  { map.removeLayer(ddGridLayer);  ddGridLayer = null; }
    for (const id in ddLayerGroups) {
      if (ddLayerGroups[id]) map.removeLayer(ddLayerGroups[id]);
    }
    ddLayerGroups = {};
    ddSearchClear();
    ddOverlayShown = false;
  }

  if (config.image) {
      // Cache-buster : on utilise le seed DD courant (mis à jour chaque mardi par dd_map_update.php)
      const ddSeed  = window._ddCurrentSeed || estimateDDSeed();
      const imgUrl  = mapId === 'deep_desert'
          ? config.image.replace(/\?.*$/, '') + '?v=' + ddSeed
          : config.image;
      currentLayer = L.imageOverlay(imgUrl, config.bounds, { zIndex: 1 }).addTo(map);
      map.fitBounds(config.bounds);
  }

  markers.forEach(m => map.removeLayer(m.marker));
  markers = [];
  await fetchAndDisplayBases();

  if (mapId === 'polar_cap') await afficherCalquePolaire();

  // Grille A1-I9 et overlay zones PVP/PVE en Deep Desert
  if (mapId === 'deep_desert') {
    if (ddGridLayer) { map.removeLayer(ddGridLayer); ddGridLayer = null; }
    ddGridLayer = createDDGrid().addTo(map);
    buildDDFilterBar();            // barre visible immédiatement (comptes ajoutés au chargement)
    if (!ddOverlayShown) loadDDOverlay();
  }
}

// ── Fosse Polaire : grille A-J × 1-10 et lieux du jeu (2026-12-03) ─────────────────
// Même grille et mêmes lieux que la page polarcap.html (polarcap/lieux.json, écrit par
// tools/build_apercu_polarcap.js) : 61 lieux tirés des niveaux du jeu, avec l'icône de la carte
// du jeu. Repère : x, y de 0 à 1 (y vers le bas) → lat = (1 − y) × côté, lng = x × côté.
let polarCalque = null, polarControle = null, polarLieux = null;
// Types de lieu masqués (filtre « Lieux du jeu »), mémorisés dans ce navigateur.
const polarTypesOff = new Set(JSON.parse(localStorage.getItem('polar_types_off') || '[]'));
const POLAR_TYPES = [['grotte', 'Grottes'], ['base', 'Avant-postes'], ['casse', 'Casses'], ['carriere', 'Carrières de glace'],
  ['epave', 'Épaves'], ['manoir', 'Manoirs'], ['donjon', 'Donjon'], ['gouffre', 'Gouffre'], ['comptoir', 'Comptoir']];
const POLAR_COULEURS = { carriere: '#5fb4f0', base: '#e0533c', casse: '#e89a3c', manoir: '#c06ee8', grotte: '#7fe0d0',
  epave: '#f0e070', donjon: '#7fe07f', gouffre: '#9fd3ee', comptoir: '#ffd36a' };
async function afficherCalquePolaire() {
  const cote = mapConfig.polar_cap.bounds[1][0];
  if (!polarLieux) {
    try { polarLieux = await (await fetch('polarcap/lieux.json?v=jeu20261203')).json(); }
    catch { polarLieux = { lieux: [] }; }
  }
  if (polarCalque) map.removeLayer(polarCalque);
  polarCalque = L.layerGroup();
  // Grille : lignes A-J du haut vers le bas, colonnes 1-10 de gauche à droite.
  const pas = cote / 10;
  for (let k = 0; k <= 10; k++) {
    L.polyline([[k * pas, 0], [k * pas, cote]], { color: 'rgba(159,211,238,0.38)', weight: 1, interactive: false }).addTo(polarCalque);
    L.polyline([[0, k * pas], [cote, k * pas]], { color: 'rgba(159,211,238,0.38)', weight: 1, interactive: false }).addTo(polarCalque);
  }
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
    L.marker([cote - r * pas - pas * 0.06, c * pas + pas * 0.03], { interactive: false, keyboard: false, zIndexOffset: -1000,
      icon: L.divIcon({ className: 'polar-grid-label', html: 'ABCDEFGHIJ'[r] + (c + 1), iconSize: [34, 16], iconAnchor: [0, 0] }) }).addTo(polarCalque);
  }
  for (const l of polarLieux.lieux || []) {
    if (polarTypesOff.has(l.c)) continue;
    const col = POLAR_COULEURS[l.c] || '#ccc';
    const html = l.i
      ? `<div class="polar-lieu" style="border-color:${col}"><img src="polarcap/${ddEsc(l.i)}" alt=""></div>`
      : `<div class="polar-lieu sans-icone" style="background:${col}"></div>`;
    L.marker([(1 - l.y) * cote, l.x * cote], { keyboard: false, zIndexOffset: -500,
      icon: L.divIcon({ className: 'polar-lieu-wrap', html, iconSize: [20, 20], iconAnchor: [10, 10] }) })
      .bindTooltip(`<div>${ddEsc(l.n)}</div><div class="tooltip-subtext">${ddEsc(l.t)} · case ${ddEsc(l.k || '?')}</div>`, { direction: 'top', className: 'polar-tooltip', offset: [0, -9] })   // style « glace » (map.html)
      .addTo(polarCalque);
  }
  polarCalque.addTo(map);
  if (!polarControle) {
    // Filtre par type de lieu : un bouton par type présent (pastille de couleur + nombre),
    // plus « Tout » / « Rien ». Remplace le bouton unique du 2026-12-03.
    polarControle = L.control({ position: 'topleft' });
    polarControle.onAdd = () => {
      const boite = L.DomUtil.create('div', 'polar-filtres');
      L.DomEvent.disableClickPropagation(boite);
      L.DomEvent.disableScrollPropagation(boite);
      const comptes = {};
      for (const l of polarLieux.lieux || []) comptes[l.c] = (comptes[l.c] || 0) + 1;
      const rendre = () => {
        boite.innerHTML = '<div class="polar-filtres-titre">📍 Lieux du jeu</div>'
          + POLAR_TYPES.filter(([k]) => comptes[k]).map(([k, lib]) =>
            `<button type="button" class="polar-filtre${polarTypesOff.has(k) ? '' : ' actif'}" data-type="${k}"><span class="pt" style="background:${POLAR_COULEURS[k]}"></span>${lib}<span class="n">${comptes[k]}</span></button>`).join('')
          + '<div class="polar-filtres-tous"><button type="button" data-tous="1">Tout</button><button type="button" data-tous="0">Rien</button></div>';
      };
      rendre();
      boite.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.type) { const k = b.dataset.type; polarTypesOff.has(k) ? polarTypesOff.delete(k) : polarTypesOff.add(k); }
        else if (b.dataset.tous === '1') polarTypesOff.clear();
        else if (b.dataset.tous === '0') POLAR_TYPES.forEach(([k]) => polarTypesOff.add(k));
        localStorage.setItem('polar_types_off', JSON.stringify([...polarTypesOff]));
        rendre();
        afficherCalquePolaire();
      });
      return boite;
    };
    polarControle.addTo(map);
  }
}

function updateSietchUI(mapId) {
  const sietchContainer = document.getElementById('sietch-selector-container');
  const ddLegend = document.getElementById('dd-legend');
  const ddFilters = document.getElementById('dd-filter-bar');
  if (sietchContainer) sietchContainer.style.display = (aSietchs(mapId) || aInstanceNum(mapId)) ? 'flex' : 'none';
  const sietchSel = document.getElementById('sietch-select');
  if (sietchSel) sietchSel.style.display = aSietchs(mapId) ? '' : 'none';
  if (ddLegend) ddLegend.style.display = (mapId === 'deep_desert') ? 'flex' : 'none';
  if (ddFilters) ddFilters.style.display = (mapId === 'deep_desert') ? 'flex' : 'none';
}

// === COUCHES FILTRABLES (style method.gg) ===================================
// Icônes officielles du jeu (CDN gaming.tools, accessibles depuis les navigateurs)
const CDN_ICONS = 'https://cdn-hosted.gaming.tools/dune/images/map-icons';

// Couches affichables sur la Deep Desert. `on` = visible par défaut à l'ouverture.
// `cluster` = filons regroupés en concentrations ; `threshold` = nombre minimum de
// nœuds pour afficher une concentration, `thresholdStar` = le seuil appliqué quand
// le filtre global ★ est actif. `rare` = grottes/labos/épaves dont les
// rares/ultra-rares sont mis en avant (anneau coloré + ★).
//
// Seuils filons : ★ actif = seulement les très gros champs (≥ 70 nœuds — souvent
// un seul par carte, ex. 103 nœuds au seed 01) ; ★ inactif = tous les champs
// exploitables (≥ 20 nœuds, soit ~15 titane / ~10 stravidium). L'ancien seuil
// unique à 70 ne laissait qu'UN marqueur affiché en permanence.
const DD_CLUSTER_MIN      = 20;
const DD_CLUSTER_MIN_STAR = 70;

// Nombre de schémas uniques détaillés dans une infobulle (le reste est résumé).
const DD_UNIQUES_MAX = 8;

// `group` sépare la barre de filtres en familles (un trait entre deux familles).
// Toutes les couches ajoutées le 2026-10-22 sont DÉCOCHÉES par défaut : la vue par
// défaut est aussi celle de l'image envoyée sur Discord (ddDefaultVue), qui ne doit
// pas changer sans décision.
const DD_LAYERS = [
  { id: 'spice_large',  group: 'epice', label: "Grand champ d'épice",   icon: 'spicefieldlarge',  size: 64, on: true  },
  { id: 'spice_medium', group: 'epice', label: "Champ d'épice moyen",   icon: 'spicefieldmedium', size: 24, on: false },
  { id: 'spice_small',  group: 'epice', label: "Petit champ d'épice",   icon: 'spicefieldsmall',  size: 16, on: false },
  { id: 'titanium',     group: 'filons', label: 'Titane (champ regroupé)',     icon: 'titaniumore',   size: 54, on: true, cluster: true, threshold: DD_CLUSTER_MIN, thresholdStar: DD_CLUSTER_MIN_STAR },
  { id: 'stravidium',   group: 'filons', label: 'Stravidium (champ regroupé)', icon: 'stravidiumore', size: 54, on: true, cluster: true, threshold: DD_CLUSTER_MIN, thresholdStar: DD_CLUSTER_MIN_STAR },
  { id: 'ecolab',       group: 'sites', label: 'Labos (pépites surlignées)', icon: 'ecolab',     size: 52, on: true,  rare: true },
  { id: 'cave',         group: 'sites', label: 'Grottes (pépites surlignées)', icon: 'cave',   size: 52, on: true,  rare: true },
  { id: 'shipwreck',    group: 'sites', label: 'Épaves (pépites surlignées)',  icon: 'shipwreck', size: 54, on: false, rare: true },
  { id: 'lootur',       group: 'sites', label: 'Coffre ultra-rare isolé (hors site)', icon: 'lootcontainer', size: 40, on: false, rare: true },
  // Épaves tombées : ~110 par carte, même butin partout → pas des pépites (★ ne les
  // retient pas), mais leurs chances PvP sont parmi les meilleures du Deep Desert.
  { id: 'fallen',       group: 'sites', label: 'Épaves tombées', icon: 'salvagesteel', size: 30, on: false },
  { id: 'intel',        group: 'sites', label: 'Points de renseignement', icon: 'intel', size: 32, on: false },
  { id: 'house',        group: 'sites', label: 'Représentants des Maisons', icon: 'houserepresentativemaros', size: 40, on: false },
  // Autres ressources. Aluminium et cuivre se comptent en centaines de nœuds : mêmes
  // seuils que le titane. Fer, carbone et érythrite tiennent en un ou deux champs sur
  // toute la carte (relevé de la variante 11) : seuil à 1, ★ ne les cache pas.
  { id: 'aluminium',    group: 'ress', label: "Minerai d'aluminium (champ regroupé)", icon: 'bauxiteore', size: 44, on: false, cluster: true, threshold: DD_CLUSTER_MIN, thresholdStar: DD_CLUSTER_MIN_STAR },
  { id: 'copper',       group: 'ress', label: 'Minerai de cuivre (champ regroupé)',  icon: 'azuriteore',  size: 44, on: false, cluster: true, threshold: DD_CLUSTER_MIN, thresholdStar: DD_CLUSTER_MIN_STAR },
  { id: 'iron',         group: 'ress', label: 'Minerai de fer',      icon: 'magnetiteore',  size: 44, on: false, cluster: true, threshold: 1, thresholdStar: 1 },
  { id: 'carbon',       group: 'ress', label: 'Minerai de carbone',  icon: 'dolomiterock',  size: 44, on: false, cluster: true, threshold: 1, thresholdStar: 1 },
  { id: 'erythrite',    group: 'ress', label: "Cristal d'érythrite", icon: 'erythriteore',  size: 44, on: false, cluster: true, threshold: 1, thresholdStar: 1 },
  { id: 'floursand',    group: 'ress', label: 'Sable farine',        icon: 'floursand',     size: 28, on: false },
];

// Clés d'état versionnées : en changer le numéro REMET TOUT LE MONDE aux
// nouveaux défauts, y compris les joueurs ayant déjà ouvert la carte (leur
// réglage mémorisé serait sinon conservé indéfiniment). V3 = vue par défaut
// « le meilleur » : épice large + titane + stravidium + labos + grottes, ★ ACTIF.
const DD_FILTER_KEY = 'ddFiltersV3';
const DD_STAR_KEY   = 'ddStarredOnlyV3';

let ddLayerGroups  = {};   // id → L.layerGroup
let ddLayerVisible = null;  // id → bool (persisté)
let _ddLastData    = null;  // dernières données rendues (pour re-render filtre global)

// ★ actif par défaut (choix produit) : la carte s'ouvre sur les meilleurs sites
// et les plus grosses concentrations. ⚠ Conséquence assumée : seuls les champs
// de filons de 70 nœuds et plus sont visibles à l'ouverture (souvent un seul par
// carte) — les ~15 autres champs exploitables n'apparaissent qu'en décochant ★,
// d'où le rappel « ★ actif » dans la légende.
let ddStarredOnly = (() => {
  try { const v = localStorage.getItem(DD_STAR_KEY); return v === null ? true : v === '1'; }
  catch { return true; }
})();

function loadDDFilterState() {
  if (ddLayerVisible) return ddLayerVisible;
  ddLayerVisible = {};
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(DD_FILTER_KEY) || '{}'); } catch {}
  for (const L0 of DD_LAYERS) {
    ddLayerVisible[L0.id] = (L0.id in saved) ? !!saved[L0.id] : L0.on;
  }
  return ddLayerVisible;
}
function saveDDFilterState() {
  try { localStorage.setItem(DD_FILTER_KEY, JSON.stringify(ddLayerVisible)); } catch {}
}

// Graduation d'un champ de filons : plus la concentration est grosse, plus
// l'icône est grande et opaque. Même principe que les POI ordinaires estompés —
// avec le seuil descendu à 20 nœuds, la carte porte une quinzaine de champs et
// les gros doivent rester repérables d'un coup d'œil.
// Échelle : au seuil bas → 55 % de la taille et bien estompé ; au seuil ★ (et
// au-delà) → pleine taille et pleine opacité.
function ddClusterScale(layer, count) {
  const lo = layer.threshold     || 1;
  const hi = layer.thresholdStar || (lo * 3);
  const t  = Math.max(0, Math.min(1, (count - lo) / Math.max(1, hi - lo)));
  return { size: Math.round(layer.size * (0.55 + 0.45 * t)), opacity: 0.6 + 0.4 * t };
}

// Icône d'un marqueur : pastille de comptage (concentration de filons),
// anneau doré pour un site notable (★ si coffre Unique/UltraRare) ou icône simple.
function ddMakeIcon(layer, item) {
  const url = `${CDN_ICONS}/${item.icon || layer.icon}.webp`;   // icône propre au marqueur (Maison)
  let   s   = layer.size;
  const count  = item.count  || 1;
  const rarity = item.rarity || 0;
  if (layer.cluster && count > 1) {
    s = ddClusterScale(layer, count).size;
    return L.divIcon({
      className: 'dd-cluster-icon',
      html: `<img src="${url}" width="${s}" height="${s}"><span class="dd-cluster-badge">${count}</span>`,
      iconSize:   [s, s],
      iconAnchor: [s / 2, s / 2],
    });
  }
  if (rarity >= 3) {  // site mis en avant : anneau doré + ★
    const col = '#f3c44f';
    return L.divIcon({
      className: 'dd-rare-icon',
      html: `<span class="dd-rare-ring" style="border-color:${col};box-shadow:0 0 8px ${col}"><img src="${url}" width="${s - 8}" height="${s - 8}"><span class="dd-rare-star">★</span></span>`,
      iconSize:   [s, s],
      iconAnchor: [s / 2, s / 2],
    });
  }
  // POI ordinaire (ni pépite ni notable) : plus petit. Un site `notable`
  // (hasNotableLoot) garde la pleine taille → effet « gros icône » de gaming.tools.
  if (layer.rare && !item.notable) s = Math.round(s * 0.6);
  return L.icon({ iconUrl: url, iconSize: [s, s], iconAnchor: [s / 2, s / 2], popupAnchor: [0, -s / 2] });
}

// Les noms de POI/schémas viennent d'une source externe → échappement avant
// injection dans l'infobulle HTML.
function ddEsc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

const DD_ZONE_STYLES = {
  NullSec:  { color: '#cc2222', fillColor: '#cc2222', fillOpacity: 0.18, weight: 1.5, opacity: 0.7 },
  Security: { color: '#2255cc', fillColor: '#2255cc', fillOpacity: 0.12, weight: 1,   opacity: 0.5 },
};

// Ce qu'une couche montre réellement avec les filtres en cours. Partagé par la
// carte ET par l'image publiée sur Discord : ce qui part sur Discord est
// exactement ce que l'admin voit à l'écran.
// `star` = filtre ★ à appliquer (par défaut celui de l'écran).
function ddFilterList(L0, list, star = ddStarredOnly) {
  // Filons : seuil de regroupement, relevé quand ★ est actif (« que les gros »)
  const minNodes = (star && L0.thresholdStar) ? L0.thresholdStar : L0.threshold;
  if (minNodes) list = list.filter(it => (it.count || 1) >= minNodes);
  // Filtre global « pépites uniquement » : sur les POI, ne garder que les ★
  if (star && L0.rare) list = list.filter(it => (it.rarity || 0) >= 3);
  return list;
}

// Opacité et plan d'un marqueur (même partage carte / image Discord).
function ddItemLook(L0, it) {
  const cnt = it.count  || 1;
  const rar = it.rarity || 0;
  // Opacité : POI ordinaire estompé (ni pépite ★ ni notable « gros »),
  // et champs de filons gradués selon la taille de la concentration.
  const faded   = L0.rare && rar < 3 && !it.notable;
  const opacity = L0.cluster ? ddClusterScale(L0, cnt).opacity : (faded ? 0.78 : 1);
  // Les gros champs passent au-dessus des petits (sinon un 103 nœuds peut se
  // retrouver caché derrière un 21 nœuds voisin).
  const zPlan = L0.cluster ? Math.min(19, Math.round(cnt / 6)) : (rar >= 3 ? 20 : (it.notable ? 15 : 10));
  return { opacity, zPlan };
}

// Rendu zones PVP/PVE + toutes les couches de marqueurs à partir des données proxy
function renderDDData(data) {
  if (ddZoneLayer) map.removeLayer(ddZoneLayer);
  ddZoneLayer = L.layerGroup();

  const ZONE_STYLES = DD_ZONE_STYLES;
  const ZONE_LABELS = { NullSec: '⚔ PVP (NullSec)', Security: '🛡 PVE (Security)' };

  let zoneCount = 0;
  for (const zone of (data.zones || [])) {
    if (!zone.bounds || zone.bounds.length < 2) continue;
    const pts  = zone.bounds.map(b => gameToLeaflet(b.x, b.y));
    const lats = pts.map(p => p.lat);
    const lngs = pts.map(p => p.lng);
    const sw   = L.latLng(Math.min(...lats), Math.min(...lngs));
    const ne   = L.latLng(Math.max(...lats), Math.max(...lngs));
    L.rectangle([sw, ne], ZONE_STYLES[zone.zoneType] || ZONE_STYLES.Security)
      .bindTooltip(ZONE_LABELS[zone.zoneType] || zone.zoneType, { sticky: true, className: 'dd-zone-tooltip' })
      .addTo(ddZoneLayer);
    zoneCount++;
  }
  ddZoneLayer.addTo(map);
  // Plus de zones publiées depuis la semaine du 22/09/2026 : une légende PVP/PVE sans
  // aucune zone dessinée laisserait croire que toute la carte est d'un seul type.
  document.querySelectorAll('.dd-legend-zone').forEach(el => { el.hidden = !zoneCount; });

  // Couches de marqueurs (épice, filons, POI) — rétro-compat : si pas de
  // `layers`, on retombe sur l'ancien `resources` (= grands champs d'épice).
  _ddLastData   = data;
  const visible = loadDDFilterState();
  const layers  = data.layers || { spice_large: (data.resources || []).map(r => ({ x: r.x, y: r.y })) };
  const counts  = {};

  for (const L0 of DD_LAYERS) {
    if (ddLayerGroups[L0.id]) { map.removeLayer(ddLayerGroups[L0.id]); }
    const grp  = L.layerGroup();
    const list = ddFilterList(L0, layers[L0.id] || []);
    counts[L0.id] = list.length;
    for (const it of list) {
      const pos   = gameToLeaflet(it.x, it.y);
      const cell  = it.cell || 'ABCDEFGHI'[Math.min(8, Math.floor(pos.lat / (DD_IMG_H / 9)))] + Math.min(9, Math.floor(pos.lng / (DD_IMG_W / 9)) + 1);
      const cnt   = it.count || 1;
      const rar   = it.rarity || 0;
      const { opacity, zPlan } = ddItemLook(L0, it);
      let label   = L0.label;
      if (L0.cluster && cnt > 1) label += ` — ${cnt} nœuds`;
      if (rar >= 3) label += ' — ★ ' + ((it.loot && it.loot.length) ? it.loot.join(' + ') : 'loot rare');
      else if (it.notable) label += ' — site notable';
      if (it.name) label += ` — ${it.name}`;
      label += ` — cellule ${cell}`;

      // Liste des schémas uniques du site (nom + chance de tirage du coffre).
      // La table d'un coffre compte de 7 à 50 entrées : tout afficher rend
      // l'infobulle illisible, on garde donc les plus probables et on annonce
      // le reste. ⚠ Le contenu des tables ne change PAS d'une semaine à l'autre
      // (vérifié sur les seeds 01/02/05 : mêmes 140 uniques) — c'est le
      // PLACEMENT des coffres qui tourne. Un site à peu d'entrées et forte
      // probabilité vaut donc bien mieux qu'un site à 50 entrées.
      let tip = ddEsc(label);
      if (it.uniques && it.uniques.length) {
        const top  = it.uniques.slice(0, DD_UNIQUES_MAX);   // déjà triés par probabilité
        const rest = it.uniques.length - top.length;
        const der  = top[top.length - 1];
        tip += `<div class="dd-tip-uniques"><b>Schémas uniques (${it.uniques.length})</b>`
             + top.map(u => `<div>• ${ddEsc(u.nom)}${u.p ? ` <span class="dd-tip-pct">${ddPctTxt(u)}</span>` : ''}</div>`).join('')
             + (rest ? `<div class="dd-tip-more">+ ${rest} autre${rest > 1 ? 's' : ''}, ${ddPctTxt({ p: Math.max(der.p, der.pp || 0) })} ou moins</div>` : '')
             + (it.uniques.some(u => u.pp !== undefined || u.seulPvp)
                 ? '<div class="dd-tip-more">Chance PvE, puis PvP quand la table diffère</div>' : '')
             + '</div>';
      }

      L.marker(pos, { icon: ddMakeIcon(L0, it), opacity, zIndexOffset: zPlan })
        .bindTooltip(tip, { sticky: true, className: 'dd-zone-tooltip' })
        .addTo(grp);
    }
    ddLayerGroups[L0.id] = grp;
    // Le filtre ★ ne fait que RESTREINDRE les catégories déjà affichées (il
    // n'en force aucune) : si seules les grottes sont actives, ★ ne montre que
    // les grottes étoilées, pas toutes les catégories.
    if (visible[L0.id]) grp.addTo(map);
  }

  buildDDFilterBar(counts);
  ddBuildSearch(layers);
  ddOverlayShown = true;
  return { zoneCount, counts };
}

// === « OÙ TOMBE CE SCHÉMA ? » ===========================================
// Recherche d'un schéma unique parmi les sites de LA semaine : liste des sites où il
// peut tomber, chance par site (PvE, puis PvP si la table diffère), et anneau doré
// sur la carte. Le contenu des tables ne change pas d'une semaine à l'autre, c'est
// leur PLACEMENT qui tourne (cf. README) : la question utile est donc « où, cette
// semaine », pas « quoi ».
// Les épaves tombées (~110, même table partout) sont résumées en une ligne : un
// anneau sur chacune noierait la carte.
const DD_SITE_TYPES = { cave: 'Grotte', ecolab: 'Labo', shipwreck: 'Épave', lootur: 'Coffre isolé' };
let _ddSearchIndex = null;   // nom FR → [{ id, it, u }]
let _ddSearchLayer = null;

function ddBuildSearch(layers) {
  const idx = new Map();
  const ajout = (id, it, u) => {
    if (!idx.has(u.nom)) idx.set(u.nom, []);
    idx.get(u.nom).push({ id, it, u });
  };
  for (const id of [...Object.keys(DD_SITE_TYPES), 'fallen']) {
    for (const it of (layers[id] || [])) {
      for (const u of (it.uniques || [])) ajout(id, it, u);
      if (id === 'fallen') break;          // même table partout : un exemplaire suffit
    }
  }
  _ddSearchIndex = idx;
  const dl = document.getElementById('dd-search-list');
  if (dl) dl.innerHTML = [...idx.keys()].sort((a, b) => a.localeCompare(b, 'fr'))
    .map(n => `<option value="${ddEsc(n)}"></option>`).join('');
  const box = document.getElementById('dd-search');
  if (box) box.hidden = !idx.size;
  const inp = document.getElementById('dd-search-input');
  if (inp && inp.value) ddSearch(inp.value);   // re-rendu (filtre ★…) : garder la recherche
}

// Le champ propose les noms (datalist) ; on cherche dès qu'un nom exact est choisi.
(function ddSearchInit() {
  const inp = document.getElementById('dd-search-input');
  if (!inp) return;
  inp.addEventListener('input', () => {
    if (!inp.value.trim()) ddSearchClear();
    else if (_ddSearchIndex && _ddSearchIndex.has(inp.value.trim())) ddSearch(inp.value);
  });
  inp.addEventListener('change', () => ddSearch(inp.value));
})();

function ddSearchClear() {
  if (_ddSearchLayer) { map.removeLayer(_ddSearchLayer); _ddSearchLayer = null; }
  const res = document.getElementById('dd-search-res');
  if (res) res.innerHTML = '';
}

function ddSearch(nom) {
  ddSearchClear();
  const res = document.getElementById('dd-search-res');
  const hits = (_ddSearchIndex && _ddSearchIndex.get(nom.trim())) || null;
  if (!res || !nom.trim()) return;
  if (!hits) { res.innerHTML = '<div class="dd-search-vide">Aucun site de cette semaine ne le propose.</div>'; return; }
  const fort = h => Math.max(h.u.p, h.u.pp || 0);
  const sites = hits.filter(h => h.id !== 'fallen').sort((a, b) => fort(b) - fort(a));
  const tombe = hits.find(h => h.id === 'fallen');
  _ddSearchLayer = L.layerGroup().addTo(map);
  const pts = [];
  let h = '';
  for (const [i, s] of sites.entries()) {
    const pos = gameToLeaflet(s.it.x, s.it.y);
    pts.push(pos);
    L.circleMarker(pos, { radius: 22, color: '#f3c44f', weight: 3, fill: false, interactive: false })
      .addTo(_ddSearchLayer);
    h += `<div class="dd-search-site" data-i="${i}">${DD_SITE_TYPES[s.id]} <b>${ddEsc(s.it.cell || '')}</b>`
       + `${s.it.name ? ' · ' + ddEsc(s.it.name) : ''} — ${ddPctTxt(s.u)}</div>`;
  }
  if (tombe) {
    const n = ((_ddLastData && _ddLastData.layers && _ddLastData.layers.fallen) || []).length;
    h += `<div class="dd-search-site dd-search-agg">Épaves tombées (${n} sur la carte) — ${ddPctTxt(tombe.u)}</div>`;
  }
  res.innerHTML = h;
  res.querySelectorAll('.dd-search-site[data-i]').forEach(el => {
    el.addEventListener('click', () => map.setView(pts[+el.dataset.i], Math.max(map.getZoom(), -2)));
  });
  if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.3), { maxZoom: map.getZoom() });
}

// Re-rendu des couches POI sans refetch (bascule du filtre global)
function ddRerender() {
  if (_ddLastData) renderDDData(_ddLastData);
  ddUpdateStatus();
}

// Légende. Le rappel « ★ actif » est important : avec le filtre en place à
// l'ouverture, un joueur ne voit qu'un champ de filons sur une quinzaine, sans
// forcément comprendre pourquoi. La ligne d'état ne parle que quand quelque chose
// ne va pas (chargement, récolte en cours, panne) : seed, nombre de zones et
// source étaient des infos de mise au point, retirées à la demande de l'utilisateur.
function ddUpdateStatus() {
  const hint = document.getElementById('dd-star-hint');
  if (hint) hint.hidden = !ddStarredOnly;
}

function ddSetStatus(txt) {
  const el = document.getElementById('dd-overlay-status');
  if (el) el.textContent = txt || '';
}

// Barre de filtres à icônes (boutons ronds cliquables, façon method.gg)
function buildDDFilterBar(counts) {
  const bar = document.getElementById('dd-filter-bar');
  if (!bar) return;
  bar.innerHTML = '';
  const visible = loadDDFilterState();
  let famille = null;
  for (const L0 of DD_LAYERS) {
    if (famille !== null && L0.group !== famille) {
      const sep = document.createElement('span');
      sep.className = 'dd-filter-sep';
      bar.appendChild(sep);
    }
    famille = L0.group;
    const n   = counts ? (counts[L0.id] || 0) : 0;
    const btn = document.createElement('button');
    btn.className = 'dd-filter-btn' + (visible[L0.id] ? ' active' : '');
    // Pour les filons, le seuil courant dépend du filtre ★ → on l'affiche.
    // `data-tip` = infobulle maison (cf. map.html), pas le `title` natif.
    const minNodes = (ddStarredOnly && L0.thresholdStar) ? L0.thresholdStar : L0.threshold;
    const libelle  = `${L0.label}${minNodes ? ` — ${minNodes} nœuds et plus` : ''}${n ? ' (' + n + ')' : ''}`;
    btn.dataset.tip = libelle;
    btn.setAttribute('aria-label', libelle);
    btn.innerHTML = `<img src="${CDN_ICONS}/${L0.icon}.webp" alt="">`;
    btn.addEventListener('click', () => {
      visible[L0.id] = !visible[L0.id];
      const grp = ddLayerGroups[L0.id];
      if (grp) { visible[L0.id] ? grp.addTo(map) : map.removeLayer(grp); }
      btn.classList.toggle('active', visible[L0.id]);
      saveDDFilterState();
    });
    bar.appendChild(btn);
  }

  // Bouton global « pépites uniquement » (★) : ne laisse que les sites à loot
  // ultra-rare/unique, et relève le seuil des champs de filons aux plus gros.
  const starBtn = document.createElement('button');
  starBtn.className = 'dd-filter-btn dd-filter-star' + (ddStarredOnly ? ' active' : '');
  starBtn.dataset.tip = `Le meilleur uniquement — sites à schéma unique / loot ultra-rare, `
                      + `et champs de filons de ${DD_CLUSTER_MIN_STAR} nœuds et plus `
                      + `(sinon ${DD_CLUSTER_MIN} et plus)`;
  starBtn.setAttribute('aria-label', starBtn.dataset.tip);
  starBtn.innerHTML = '<span style="font-size:22px;line-height:1;color:#f3c44f">★</span>';
  starBtn.addEventListener('click', () => {
    ddStarredOnly = !ddStarredOnly;
    try { localStorage.setItem(DD_STAR_KEY, ddStarredOnly ? '1' : '0'); } catch {}
    starBtn.classList.toggle('active', ddStarredOnly);
    ddRerender();
  });
  bar.appendChild(starBtn);
  ddRenderPublishBtn();

  bar.style.display = 'flex';
}

let _ddRecolteTimer = null;   // revérification pendant la récolte (cf. fin de loadDDOverlay)

async function loadDDOverlay() {
  ddSetStatus('⏳ Chargement de la carte…');
  ddUpdateStatus();

  let data = null;
  let fromProxy = false;

  // ── 1. Fetch direct navigateur (PRINCIPAL) ───────────────────────────────
  // Le serveur (proxy PHP) est bloqué par Cloudflare (403). Le navigateur, lui,
  // passe : on récupère donc tout côté client avec le bon seed (semaine en cours).
  data = await fetchActorsDirect();

  // ── 2. Repli : proxy PHP (sert un cache s'il a pu en constituer un) ───────
  if (!data) {
    ddSetStatus('⏳ Tentative via le serveur…');
    try {
      const r = await fetch('dd_proxy.php');
      if (r.ok) {
        const json = await r.json();
        if (!json.error && (json.layers || json.zones)) { data = json; fromProxy = true; }
      }
    } catch { /* proxy indisponible */ }
  }

  if (!data) {
    ddSetStatus('⚠ Carte de la semaine indisponible');
    console.warn('[DD overlay] Impossible de récupérer les données.');
    return;
  }

  window._ddCurrentSeed = data.seed;
  renderDDData(data);
  // Texte voulu par l'utilisateur (« ça fait plus role play ») pour la fenêtre
  // entre le reset et le relevé de la semaine par gaming.tools.
  ddSetStatus(data.enRecolte ? '⏳ Données en cours de récolte — épice et filons de la semaine arrivent bientôt' : '');
  ddUpdateStatus();
  // Proxy = cache serveur, pas forcément la semaine en cours : pas d'envoi.
  if (fromProxy) data.repli = true;
  ddRefreshPublishState();
  // Semaine en cours de récolte : on revérifie toutes les 5 minutes, pour que la carte se
  // complète et que le bouton Discord s'allume dès que gaming.tools publie l'épice et les
  // filons, sans que la page ouverte ait à être rechargée.
  clearTimeout(_ddRecolteTimer);
  if (data.enRecolte) _ddRecolteTimer = setTimeout(() => { if (currentMapId === 'deep_desert') loadDDOverlay(); }, 5 * 60 * 1000);
}

// === PUBLICATION SUR DISCORD =========================================
// Le serveur ne peut PAS lire les données de la semaine (Cloudflare : 403 sur
// l'API acteurs ET sur le .d.json, revérifié le 2026-10-21 ; seules les tuiles et
// les icônes passent). C'est donc le navigateur du membre qui compose l'image —
// fond de la semaine + marqueurs dans la vue de base, la même pour tous (cf.
// ddDefaultVue) — et qui envoie le relevé de la semaine à `dd_publish.php`.
// Le bot poste ensuite dans le
// salon Deep Desert, et `/carte` relit ce relevé sans rien recalculer.
// Le bouton est ouvert à tous les membres, une fois par semaine (cf. ddPublishBtn).
// ⚠ Pas de préparation d'avance ni de cron possible : l'épice et les filons d'une
// semaine n'existent chez gaming.tools qu'une fois cette semaine commencée (les 2
// variantes à venir y ont 0 acteur, constaté le 2026-10-21), et Chrome sans
// fenêtre est arrêté par le défi Cloudflare. Voir README.
// Tuiles et icônes du CDN portent `Access-Control-Allow-Origin: *` : chargées en
// `crossOrigin`, elles ne « souillent » pas le canevas, qui reste exportable.
const DD_SHOT_W = 1800;   // largeur de l'image publiée (réduite dans le fil, pleine au clic)
const DD_TILES  = 8;      // tuiles z3 : 8 × 8, comme dd_map_update.php

function ddLoadImg(src) {
  return new Promise(res => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload  = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

function ddRoundRect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}


// Paquet .gtpk de la variante, gardé SUR NOTRE SITE (dd_fonds/, déposé à la main :
// le serveur ne peut pas le télécharger, cf. dd_map_update.php et tools/fetch_dd_fonds.sh).
// Même domaine : ni Cloudflare ni CORS. Format GTPK v2 : en-tête de 48 octets (« GTPK »,
// version, nombre de tuiles, …, taille d'une entrée, position de l'index), puis l'index
// (z, x, y en u32, position en u64, longueur en u32), puis les tuiles WebP.
async function ddLirePaquet(world) {
  try {
    const r = await fetch(`dd_fonds/${world}.gtpk`, { cache: 'force-cache' });
    if (!r.ok) return null;
    const buf = await r.arrayBuffer(), dv = new DataView(buf);
    if (buf.byteLength < 48 || String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== 'GTPK') return null;
    const nb = dv.getUint32(8, true), entree = dv.getUint32(32, true), index = dv.getUint32(36, true);
    if (dv.getUint32(4, true) !== 2 || entree !== 24) return null;
    const idx = new Map();
    for (let i = 0; i < nb; i++) {
      const o = index + i * 24;
      const pos = dv.getUint32(o + 12, true) + dv.getUint32(o + 16, true) * 4294967296, len = dv.getUint32(o + 20, true);
      if (pos + len > buf.byteLength) return null;   // paquet tronqué
      idx.set(`${dv.getUint32(o, true)}/${dv.getUint32(o + 4, true)}_${dv.getUint32(o + 8, true)}`, [pos, len]);
    }
    return (z, x, y) => { const e = idx.get(`${z}/${x}_${y}`); return e ? new Uint8Array(buf, e[0], e[1]) : null; };
  } catch { return null; }
}

// Les 64 tuiles du fond (zoom 3, 2048 px : assez pour une image de 1800 px).
// Source : le paquet local, contrôlé par UNE tuile .webp du CDN comparée octet pour
// octet (différente = un patch a changé la carte, le paquet est périmé) ; à défaut,
// les .webp de gaming.tools comme avant. Même logique que dd_map_update.php.
async function ddFondTuiles(world) {
  const cdn = (x, y) => `https://cdn-hosted.gaming.tools/dune/map-tiles/${world}/3/${x}_${y}.webp`;
  const tuile = await ddLirePaquet(world);
  let paquet = !!(tuile && tuile(3, 0, 0));
  if (paquet) {
    try {
      const r = await fetch(cdn(0, 0));
      if (r.ok) {
        const a = new Uint8Array(await r.arrayBuffer()), b = tuile(3, 0, 0);
        if (a.length !== b.length || a.some((v, i) => v !== b[i])) {
          console.warn(`[DD] paquet local ${world} périmé : fond pris sur les tuiles .webp`);
          paquet = false;
        }
      }
    } catch { /* .webp injoignables : le paquet suffit, c'est pour ça qu'on le garde */ }
  }
  const tuiles = [];
  for (let y = 0; y < DD_TILES; y++) for (let x = 0; x < DD_TILES; x++) {
    const charge = paquet
      ? (tuile(3, x, y) ? createImageBitmap(new Blob([tuile(3, x, y)], { type: 'image/webp' })).catch(() => null) : Promise.resolve(null))
      : ddLoadImg(cdn(x, y));
    tuiles.push(charge.then(im => ({ im, x, y })));
  }
  return { tuiles: await Promise.all(tuiles), source: paquet ? 'paquet local' : 'tuiles .webp' };
}

// Compose l'image de la semaine avec une vue donnée. Reprend les règles de la
// carte (ddFilterList, ddItemLook, ddClusterScale, et le dessin des icônes de
// ddMakeIcon + CSS de map.html) pour que l'image ressemble à la carte du site.
async function ddComposeShot(data, vue) {
  const W  = DD_SHOT_W, sc = W / DD_IMG_W, H = Math.round(DD_IMG_H * sc);
  // Les icônes de la carte sont en pixels d'ÉCRAN ; la carte vue en entier tient
  // dans ~1 000 px, d'où ce facteur pour garder les mêmes proportions.
  const k  = W / 1000;
  const px = lng => lng * sc;
  const py = lat => (DD_IMG_H - lat) * sc;   // lat 0 = bas de l'image (rangée A)

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');

  // Fond : les 64 tuiles de la variante (paquet local, sinon .webp — ddFondTuiles),
  // et non deep_desert.jpg — celui-ci n'est recomposé par cron que le mardi à
  // 6 h 30 UTC : une publication faite juste après le reset serait partie sur le
  // fond de la semaine précédente. Étiré comme Leaflet étire deep_desert.jpg.
  const world = 'deepdesert_1_' + String(data.seed).padStart(2, '0');
  const tw = W / DD_TILES, th = H / DD_TILES;
  g.fillStyle = 'rgb(210,175,120)';            // sable neutre si une tuile manque
  g.fillRect(0, 0, W, H);
  const fond = await ddFondTuiles(world);
  let manquantes = 0;
  for (const { im, x, y } of fond.tuiles) {
    if (im) g.drawImage(im, x * tw, y * th, tw, th); else manquantes++;
  }
  if (manquantes > 8) throw new Error(`fond de carte ${world} incomplet (${manquantes} tuiles manquantes, ${fond.source})`);

  // Zones PVP/PVE
  for (const z of (data.zones || [])) {
    if (!z.bounds || z.bounds.length < 2) continue;
    const st   = DD_ZONE_STYLES[z.zoneType] || DD_ZONE_STYLES.Security;
    const pts  = z.bounds.map(b => gameToLeaflet(b.x, b.y));
    const lats = pts.map(p => p.lat), lngs = pts.map(p => p.lng);
    const x0 = px(Math.min(...lngs)), x1 = px(Math.max(...lngs));
    const y0 = py(Math.max(...lats)), y1 = py(Math.min(...lats));
    g.globalAlpha = st.fillOpacity; g.fillStyle = st.fillColor;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.globalAlpha = st.opacity; g.strokeStyle = st.color; g.lineWidth = st.weight * k;
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }
  g.globalAlpha = 1;

  // Grille A1-I9. Les tuiles de gaming.tools portaient autrefois les lignes et le nom
  // de chaque case (la grille avait été retirée d'ici, elle doublait les étiquettes) ;
  // celles d'aujourd'hui, paquet local comme .webp, sont nues (constaté le 2026-10-27 :
  // image publiée sans grille). Mêmes repères que createDDGrid, un peu plus marqués :
  // l'image est vue réduite dans le fil Discord.
  {
    const ROWS = 'ABCDEFGHI', cw = W / 9, ch = H / 9;
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1.5 * k;
    g.beginPath();
    for (let i = 0; i <= 9; i++) {
      g.moveTo(i * cw, 0); g.lineTo(i * cw, H);
      g.moveTo(0, i * ch); g.lineTo(W, i * ch);
    }
    g.stroke();
    // Étiquette au coin bas-gauche de chaque case (rangée A en bas), comme sur le site.
    g.font = `bold ${Math.round(16 * k)}px sans-serif`;
    g.textBaseline = 'bottom';
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.shadowColor = 'rgba(0,0,0,0.95)'; g.shadowBlur = 3 * k;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) g.fillText(ROWS[r] + (c + 1), c * cw + cw * 0.03, H - r * ch - ch * 0.1);
    }
    g.shadowColor = 'transparent'; g.shadowBlur = 0;
    g.textBaseline = 'alphabetic';
  }

  // Marqueurs visibles, dans l'ordre d'empilement de Leaflet (position à l'écran
  // + zIndexOffset) : un gros champ ne doit pas disparaître sous un petit.
  const layers = data.layers || {};
  const shown  = DD_LAYERS.filter(L0 => vue.visible[L0.id]);
  const icons  = {};
  await Promise.all(shown.map(async L0 => { icons[L0.id] = await ddLoadImg(`${CDN_ICONS}/${L0.icon}.webp`); }));
  const items = [];
  for (const L0 of shown) {
    for (const it of ddFilterList(L0, layers[L0.id] || [], vue.star)) {
      const pos = gameToLeaflet(it.x, it.y);
      items.push({ L0, it, x: px(pos.lng), y: py(pos.lat), ...ddItemLook(L0, it) });
    }
  }
  items.sort((a, b) => (a.y / k + a.zPlan) - (b.y / k + b.zPlan));

  for (const m of items) {
    const { L0, it } = m;
    const im = icons[L0.id];
    if (!im) continue;
    const cnt = it.count || 1, rar = it.rarity || 0;
    g.globalAlpha = m.opacity;
    if (L0.cluster && cnt > 1) {
      // Champ de filons + pastille de comptage (.dd-cluster-badge)
      const s = ddClusterScale(L0, cnt).size * k;
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 2 * k; g.shadowOffsetY = k;
      g.drawImage(im, m.x - s / 2, m.y - s / 2, s, s);
      g.restore();
      const txt = String(cnt);
      g.font = `bold ${Math.round(10 * k)}px sans-serif`;
      const bh = 16 * k, bw = Math.max(16 * k, g.measureText(txt).width + 6 * k);
      const bx = m.x + s / 2 + 8 * k - bw, by = m.y - s / 2 - 6 * k;
      ddRoundRect(g, bx, by, bw, bh, 8 * k);
      g.fillStyle = '#cda434'; g.fill();
      g.lineWidth = k; g.strokeStyle = '#1a0505'; g.stroke();
      g.fillStyle = '#1a0505'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, bx + bw / 2, by + bh / 2 + k * 0.5);
      g.textAlign = 'start';
    } else if (rar >= 3) {
      // Pépite : anneau doré lumineux + ★ (.dd-rare-ring / .dd-rare-star)
      const s = L0.size * k, r = s / 2;
      g.save();
      g.beginPath(); g.arc(m.x, m.y, r - k, 0, Math.PI * 2);
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill();
      g.shadowColor = '#f3c44f'; g.shadowBlur = 8 * k;
      g.lineWidth = 2 * k; g.strokeStyle = '#f3c44f'; g.stroke();
      g.restore();
      const si = (L0.size - 8) * k;
      g.drawImage(im, m.x - si / 2, m.y - si / 2, si, si);
      g.save();
      g.font = `${Math.round(13 * k)}px sans-serif`;
      g.textAlign = 'right'; g.textBaseline = 'top';
      g.shadowColor = '#000'; g.shadowBlur = 3 * k;
      g.fillStyle = '#f3c44f';
      g.fillText('★', m.x + r + 7 * k, m.y - r - 9 * k);
      g.restore();
    } else {
      let s = L0.size;
      if (L0.rare && !it.notable) s = Math.round(s * 0.6);
      s *= k;
      g.drawImage(im, m.x - s / 2, m.y - s / 2, s, s);
    }
  }
  g.globalAlpha = 1;

  return await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.86));
}

// Relevé de la semaine envoyé avec l'image :
//  - `affiche` = ce qui est sur l'image (sert au résumé du message) ;
//  - `sites`   = TOUS les sites à schéma unique, filtres ignorés — `/carte plan`
//    ne doit pas dépendre de ce que l'admin avait coché.
function ddShotSnapshot(data, vue) {
  const layers = data.layers || {};
  const pick = (it, avecUniques) => {
    const o = { cell: it.cell || ddCell(it.x, it.y) };
    if ((it.count || 1) > 1)    o.count = it.count;
    if (it.name)                o.name  = it.name;
    if (avecUniques && it.uniques && it.uniques.length) {
      // p = chance PvE, pp = chance PvP quand elle diffère ; un schéma absent de la
      // table PvE part en p = 0 + pp (cf. dd_pct_site côté bot).
      o.uniques = it.uniques.map(u => {
        const r = { nom: u.nom, p: u.seulPvp ? 0 : (u.p || 0), pid: u.pid || null };
        if (u.seulPvp) r.pp = u.p || 0; else if (u.pp !== undefined) r.pp = u.pp;
        return r;
      });
    }
    return o;
  };
  const affiche = {};
  for (const L0 of DD_LAYERS) {
    if (vue.visible[L0.id]) affiche[L0.id] = ddFilterList(L0, layers[L0.id] || [], vue.star).map(it => pick(it, false));
  }
  const sites = [];
  for (const id of ['cave', 'ecolab', 'shipwreck', 'lootur']) {
    for (const it of (layers[id] || [])) {
      if (it.uniques && it.uniques.length) sites.push({ type: id, ...pick(it, true) });
    }
  }
  return { seed: data.seed, affiche, sites };
}

// Compose et envoie à dd_publish.php, qui poste (ou remplace) le message de la semaine.
async function ddSendShot(data, vue) {
  const blob = await ddComposeShot(data, vue);
  if (!blob) throw new Error("l'image n'a pas pu être générée");
  const fd = new FormData();
  fd.append('image', blob, 'carte.jpg');
  fd.append('releve', JSON.stringify(ddShotSnapshot(data, vue)));
  if (ddApercu()) fd.append('apercu', '1');
  const r = await fetch('dd_publish.php', { method: 'POST', body: fd, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({
    ok: false,
    error: r.status === 413 ? "image refusée par le serveur : trop lourde (limite d'envoi nginx/PHP)"
                            : `réponse illisible du serveur (HTTP ${r.status})`,
  }));
  if (!j.ok) throw new Error(j.error || 'échec inconnu');
  return j;
}

// Vue d'ouverture du site (défauts de DD_LAYERS, ★ actif) : c'est TOUJOURS elle qui
// part, admins compris (décision de l'utilisateur, 2026-10-21 : « pour habituer tout
// le monde à avoir la même chose »). Les filtres de l'écran n'y changent rien.
function ddDefaultVue() {
  const visible = {};
  for (const L0 of DD_LAYERS) visible[L0.id] = !!L0.on;
  return { visible, star: true };
}

// Bouton « Envoyer la carte sur Discord », dans la légende Deep Desert, ouvert à
// TOUS les membres (décision de l'utilisateur, 2026-10-21) : « le premier qui passe
// envoie l'info ». Une fois la carte de la semaine postée, il est grisé jusqu'au
// reset ; seul un admin peut alors republier (correction, bug). Le serveur
// (dd_publish.php) refait le même contrôle : le grisé n'est qu'un confort.
let _ddPubEtat = null;   // { publiee, par, admin } renvoyé par le serveur

// « Aperçu joueur » (auth-guard.js) : la session PHP reste admin, il faut donc
// demander au serveur de nous traiter en membre (apercu=1), comme bd/ et les tournois.
function ddApercu() {
  try { return localStorage.getItem('previewPlayer') === '1'; } catch { return false; }
}

// Seules les données de LA semaine, complètes, peuvent partir : ni le cache du
// proxy (`repli`), ni une semaine encore en cours de récolte chez gaming.tools.
function ddEnvoyable() {
  return !!(_ddLastData && !_ddLastData.repli && !_ddLastData.enRecolte);
}

// Bouton rond de la barre de filtres, à droite de ★ (même gabarit : le libellé
// vit dans l'infobulle). buildDDFilterBar vide la barre à chaque rendu, d'où la
// recréation à la demande.
function ddPublishBtn() {
  let btn = document.getElementById('ddPublishBtn');
  if (btn) return btn;
  const bar = document.getElementById('dd-filter-bar');
  if (!bar) return null;
  btn = document.createElement('button');
  btn.id = 'ddPublishBtn';
  btn.className = 'dd-filter-btn dd-filter-discord';
  btn.addEventListener('click', ddPublishDiscord);
  bar.appendChild(btn);
  return btn;
}

// Logo Discord (marque « Clyde », tracé Simple Icons, CC0), en ligne : pas de
// dépendance à un CDN d'icônes, et la couleur suit l'état du bouton (CSS).
const DD_DISCORD_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>';

function ddRenderPublishBtn(occupe) {
  const btn = ddPublishBtn();
  if (!btn) return;
  const e = _ddPubEtat;
  let badge = '', tip = 'Envoyer la carte de la semaine dans le salon Deep Desert du Discord';
  let off = !ddEnvoyable();
  if (occupe) { badge = '⏳'; tip = occupe; off = true; }
  else if (!_ddLastData) tip = 'Envoi sur Discord — chargement de la carte…';
  else if (!ddEnvoyable()) tip = 'Envoi sur Discord — données en cours de récolte, réessaie un peu plus tard';
  else if (e && e.publiee) {
    if (e.admin && !ddApercu()) tip = `Republier la carte (admin) — déjà envoyée${e.par ? ' par ' + e.par : ''}, remplace le message de la semaine`;
    else { badge = '✓'; tip = `Carte de la semaine déjà sur Discord${e.par ? ' (envoyée par ' + e.par + ')' : ''} — revient au prochain reset du mardi`; off = true; }
  }
  // Logo toujours le même ; une pastille dit « en cours » (⏳) ou « déjà envoyée » (✓).
  btn.innerHTML = DD_DISCORD_SVG + (badge ? `<span class="dd-discord-badge">${badge}</span>` : '');
  btn.disabled = off;
  btn.classList.toggle('active', !off);   // allumé = on peut envoyer
  btn.dataset.tip = tip;
  btn.setAttribute('aria-label', tip);
}

async function ddRefreshPublishState() {
  try {
    const r = await fetch('dd_publish.php?action=etat' + (ddApercu() ? '&apercu=1' : ''), { credentials: 'same-origin' });
    const j = await r.json();
    if (j.ok) _ddPubEtat = j;
  } catch { /* hors ligne : le bouton reste utilisable, le serveur tranchera */ }
  ddRenderPublishBtn();
}

async function ddPublishDiscord() {
  if (currentMapId !== 'deep_desert' || !ddEnvoyable()) return;
  const refait = !!(_ddPubEtat && _ddPubEtat.publiee);
  showCustomConfirm('ENVOYER SUR DISCORD',
    "La carte de la semaine part dans le salon Deep Desert, pour toute la guilde, "
    + "dans sa <b>vue de base</b> (la même pour tous, quels que soient tes filtres)."
    + (refait ? ' L’ancien message de la semaine sera <b>supprimé</b> et un nouveau posté à la place.' : ' Une seule fois par semaine : le bouton se grise ensuite.'),
    async () => {
      ddRenderPublishBtn('Composition et envoi de la carte…');
      try {
        const j = await ddSendShot(_ddLastData, ddDefaultVue());
        showCustomConfirm('CARTE ENVOYÉE',
          (j.edite ? 'L’ancien message a été retiré et la nouvelle carte postée' : 'La carte est en ligne') + ' dans le salon Deep Desert. Merci !'
          + (j.lien ? `<br><br><a href="${ddEsc(j.lien)}" target="_blank" rel="noopener" style="color:#f3c44f">Voir le message dans Discord</a>` : ''));
      } catch (e) {
        showCustomConfirm('ENVOI IMPOSSIBLE', ddEsc(e.message || String(e)));
      } finally {
        await ddRefreshPublishState();
      }
    });
}

function reloadBases() {
  markers.forEach(m => map.removeLayer(m.marker));
  markers = [];
  return fetchAndDisplayBases();
}

function createInstanceIcon(type, instance) {
  const baseIcon = iconSet[type] || iconSet.joueur;
  if (!instance) return baseIcon;
  const color = instance === 'pvp' ? '#cc2222' : '#2255cc';
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;width:48px;height:48px;">
             <img src="${baseIcon.options.iconUrl}" width="48" height="48" style="display:block;">
             <div style="position:absolute;top:2px;right:2px;width:13px;height:13px;background:${color};border-radius:50%;border:2px solid #fff;box-shadow:0 0 4px rgba(0,0,0,0.8);"></div>
           </div>`,
    iconSize: [48, 48],
    iconAnchor: [24, 48],
    popupAnchor: [0, -48]
  });
}

function renderSietchQuickBtns(sietchsWithBases, countsBySietch = {}, libelle = s => s.replace('Sietch ', ''), tipTous = 'Afficher tous les sietchs') {
  const container = document.getElementById('sietch-quick-btns');
  if (!container) return;
  container.innerHTML = '';
  // Bouton "Tous"
  const total = Object.values(countsBySietch).reduce((a, b) => a + b, 0);
  const allBtn = document.createElement('button');
  allBtn.className = 'sietch-quick-btn' + (!currentSietch ? ' active' : '');
  allBtn.innerHTML = `Tous <span style="
    display:inline-flex;align-items:center;justify-content:center;
    min-width:18px;height:18px;padding:0 4px;
    background:rgba(0,0,0,0.45);border-radius:9px;
    font-size:10px;font-weight:700;margin-left:4px;
    color:inherit;line-height:1;">${total}</span>`;
  allBtn.dataset.tip = tipTous;
  allBtn.onclick = () => {
    currentSietch = null;
    const sel = document.getElementById('sietch-select');
    if (sel) sel.value = '';
    reloadBases();
  };
  container.appendChild(allBtn);

  sietchsWithBases.forEach(sietch => {
    const btn = document.createElement('button');
    btn.className = 'sietch-quick-btn' + (sietch === currentSietch ? ' active' : '');
    const label = libelle(sietch);
    const count = countsBySietch[sietch] || 0;
    btn.innerHTML = `${label} <span style="
      display:inline-flex;align-items:center;justify-content:center;
      min-width:18px;height:18px;padding:0 4px;
      background:rgba(0,0,0,0.45);border-radius:9px;
      font-size:10px;font-weight:700;margin-left:4px;
      color:inherit;line-height:1;">${count}</span>`;
    btn.dataset.tip = libelle(sietch);
    btn.onclick = () => {
      currentSietch = (currentSietch === sietch) ? null : sietch;
      const sel = document.getElementById('sietch-select');
      if (sel) sel.value = currentSietch || '';
      reloadBases();
    };
    container.appendChild(btn);
  });
}

async function fetchAndDisplayBases() {
  try {
      const response = await fetch("bases.json?ts=" + Date.now());
      const allBases = await response.json();

      let currentMapBases = allBases.filter(b => (b.map || 'hagga') === currentMapId);

      if (aSietchs(currentMapId)) {
        // Boutons rapides : sietchs qui ont au moins une base sur CETTE carte
        const haggaBases = currentMapBases.filter(b => b.sietch);
        const sietchsWithBases = [...new Set(haggaBases.map(b => b.sietch))].sort();
        const countsBySietch = {};
        haggaBases.forEach(b => { countsBySietch[b.sietch] = (countsBySietch[b.sietch] || 0) + 1; });
        renderSietchQuickBtns(sietchsWithBases, countsBySietch);

        // Filtre par sietch sélectionné
        if (currentSietch) {
          currentMapBases = currentMapBases.filter(b => b.sietch === currentSietch);
        }
      } else if (aInstanceNum(currentMapId)) {
        // Fosse Polaire : boutons « Instance N » des instances qui ont au moins une base.
        const avec = currentMapBases.filter(b => numeroInstance(b.instance));
        const nums = [...new Set(avec.map(b => numeroInstance(b.instance)))].sort((a, b) => a - b);
        const comptes = {};
        avec.forEach(b => { const k = numeroInstance(b.instance); comptes[k] = (comptes[k] || 0) + 1; });
        renderSietchQuickBtns(nums, comptes, n => 'Instance ' + n, 'Afficher toutes les instances');
        if (currentSietch) currentMapBases = currentMapBases.filter(b => numeroInstance(b.instance) === currentSietch);
      }

      currentMapBases.forEach(b => addMarker(b.user, b.x, b.y, b.type, b.note, b.sietch || '', b.instance || ''));

      // Auto-focus depuis l'URL
      const urlParams = new URLSearchParams(window.location.search);
      const focusUser = urlParams.get('focus');
      if (focusUser) {
          setTimeout(() => { highlightBase(focusUser); }, 500);
          window.history.replaceState({}, document.title, window.location.pathname);
      }

  } catch (e) { console.error("Erreur chargement bases:", e); }
}
// Fosse Polaire : écusson « glace » (icons/glace/, tools/build_icones_glace.py), halo givré pour
// ressortir devant les lieux du jeu, et numéro d'instance en pastille.
function iconeBaseGlace(type, instance) {
  const t = BASE_TYPES[type] ? type : 'joueur';
  const n = numeroInstance(instance);
  return L.divIcon({
    className: 'base-glace-wrap',
    html: `<div class="base-glace"><img src="icons/glace/${t}.png" width="48" height="48" alt="">${n ? `<span class="base-glace-inst">${n}</span>` : ''}</div>`,
    iconSize: [48, 48], iconAnchor: [24, 48], popupAnchor: [0, -48],
  });
}

function addMarker(user, x, y, type = "joueur", note = "", sietch = "", instance = "") {
  const icon = aInstanceNum(currentMapId)
    ? iconeBaseGlace(type, instance)
    : (currentMapId === 'deep_desert' && instance)
    ? createInstanceIcon(type, instance)
    : (iconSet[type] || iconSet.joueur);
  const isOwner = (user === currentUser);
  const canEdit = isOwner || isAdmin;
  // Les boutons désignent la base par son rang dans `markers` : plus de pseudo ni de
  // note recopiés dans un onclick (une apostrophe dans une note cassait le JavaScript).
  const idx = markers.length;

  let instanceBadge = '';
  const instNum = aInstanceNum(currentMapId) ? numeroInstance(instance) : '';
  if (instNum) {
    instanceBadge = ` <span style="color:#9fd3ee;font-size:11px;font-weight:bold;">[Instance ${instNum}]</span>`;
  } else if (instance && currentMapId === 'deep_desert') {
    const col = instance === 'pvp' ? '#cc2222' : '#2255cc';
    instanceBadge = ` <span style="color:${col};font-size:11px;font-weight:bold;">[${instance.toUpperCase()}]</span>`;
  }
  let popupContent = `<b>${ddEsc(user)}</b>${instanceBadge}`;
  if (sietch) popupContent += `<br><small style="color:#a67c33">${ddEsc(sietch)}</small>`;
  popupContent += `<br><small>${ddEsc(BASE_TYPES[type] || type)}</small>`;

  if (note) {
      const clickAction = canEdit ? `onclick="openBaseEditor(${idx})"` : "";
      const classEditable = canEdit ? "editable-note" : "";
      const tipAttr = canEdit ? `data-tip="Cliquez pour modifier"` : "";
      popupContent += `<br><span class="base-note ${classEditable}" ${clickAction} ${tipAttr}>Note : ${ddEsc(note)}</span>`;
  } else if (canEdit) {
      popupContent += `<br><span class="base-note-add" onclick="openBaseEditor(${idx})">+ Ajouter une note</span>`;
  }
  if (canEdit) {
    popupContent += `<div class="base-actions">`
      + `<button class="edit-btn" onclick="openBaseEditor(${idx})">✏️ Modifier</button>`
      + `<button class="edit-btn secondaire" onclick="startBaseMove(${idx})">📍 Déplacer</button>`
      + `<button class="delete-btn" onclick="removeBasePrompt(${idx})">🗑 Supprimer</button>`
      + `</div>`;
  }

  let tooltipContent = `<div>${ddEsc(user)}</div>`;
  if (sietch) tooltipContent += `<div class="tooltip-subtext">${ddEsc(sietch)}</div>`;
  if (instNum) tooltipContent += `<div class="tooltip-subtext">Instance ${instNum}</div>`;
  else if (instance && currentMapId === 'deep_desert') tooltipContent += `<div class="tooltip-subtext">${instance.toUpperCase()}</div>`;
  if (note && note.trim() !== "") tooltipContent += `<div class="tooltip-subtext">${ddEsc(note)}</div>`;

  const m = L.marker([x, y], { icon }).addTo(map)
    .bindPopup(popupContent, aInstanceNum(currentMapId) ? { className: 'polar-popup' } : {})
    // Fosse Polaire : infobulle et fenêtre « glace » (map.html), comme les lieux du jeu ; dorées ailleurs.
    .bindTooltip(tooltipContent, { permanent: false, direction: 'top', offset: [0, -40],
      className: aInstanceNum(currentMapId) ? 'polar-tooltip' : 'base-tooltip' });

  // L'infobulle de survol restait affichée DERRIÈRE la fenêtre ouverte (double
  // « fantôme » flou du même texte) : on la retire le temps que la fenêtre est ouverte.
  m.on('popupopen', () => {
    const tip = m.getTooltip();
    m.closeTooltip();
    m.unbindTooltip();
    m.once('popupclose', () => { if (tip) m.bindTooltip(tip); });
  });

  attachHoverSound(m);
  markers.push({ user, x, y, type, note, sietch, instance, map: currentMapId, marker: m });
}

const BASE_TYPES = { joueur: 'Joueur', guilde: 'Guilde', landsraad: 'Landsraad', ressource: 'Ressource' };

async function updateBase(base, champs) {
  const payload = { action: 'updateBase', user: base.user, x: base.x, y: base.y, ...champs };
  try {
    const res = await fetch('save.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const json = await res.json();
    if (json.ok) { loadMapLayer(currentMapId); return true; }
    const msg = { not_authorized: "Vous ne pouvez modifier que votre propre base.",
                  not_logged_in: "Session expirée : reconnectez-vous." }[json.error] || json.error || 'inconnue';
    showCustomConfirm('ERREUR', ddEsc(msg));
  } catch (e) { showCustomConfirm('ERREUR', 'Erreur réseau.'); }
  return false;
}

// Fenêtre « Modifier la base » : note pour tous ; sietch (Hagga) ou instance (Deep
// Desert) ; nom et type pour les admins seulement (le serveur refait le contrôle).
window.openBaseEditor = function(idx) {
  const b = markers[idx];
  if (!b) return;
  map.closePopup();
  const overlay = document.getElementById('custom-modal-overlay');
  const form = document.getElementById('modal-form');
  document.getElementById('modal-title').innerText = 'MODIFIER LA BASE';
  document.getElementById('modal-message').style.display = 'none';
  document.getElementById('modal-input').style.display = 'none';
  document.getElementById('modal-select').style.display = 'none';
  const opts = (liste, val) => liste.map(([v, t]) => `<option value="${ddEsc(v)}"${v === val ? ' selected' : ''}>${ddEsc(t)}</option>`).join('');
  let h = '';
  if (isAdmin) {
    h += `<label for="be-name">Nom</label><input id="be-name" class="modal-input-field" maxlength="60" value="${ddEsc(b.user)}">`;
    h += `<label for="be-type">Type</label><select id="be-type" class="modal-input-field">${opts(Object.entries(BASE_TYPES), b.type)}</select>`;
  }
  if (aSietchs(b.map)) {
    const liste = SIETCHS.includes(b.sietch) || !b.sietch ? SIETCHS : [b.sietch, ...SIETCHS];
    h += `<label for="be-sietch">Sietch</label><select id="be-sietch" class="modal-input-field">${opts(liste.map(s => [s, s]), b.sietch || SIETCHS[0])}</select>`;
  } else if (b.map === 'deep_desert') {
    h += `<label for="be-instance">Instance</label><select id="be-instance" class="modal-input-field">${opts([['pvp', 'PVP'], ['pve', 'PVE']], b.instance || 'pvp')}</select>`;
  } else if (aInstanceNum(b.map)) {
    h += `<label for="be-instance">Numéro d'instance (fenêtre de voyage)</label><input id="be-instance" class="modal-input-field" type="number" min="1" max="9999" step="1" value="${ddEsc(numeroInstance(b.instance))}">`;
  }
  h += `<label for="be-note">Note</label><textarea id="be-note" class="modal-input-field" maxlength="500">${ddEsc(b.note || '')}</textarea>`;
  form.innerHTML = h;
  form.style.display = 'block';
  overlay.style.display = 'flex';

  const oldConf = document.getElementById('modal-btn-confirm'), oldCanc = document.getElementById('modal-btn-cancel');
  const conf = oldConf.cloneNode(true), canc = oldCanc.cloneNode(true);
  oldConf.parentNode.replaceChild(conf, oldConf);
  oldCanc.parentNode.replaceChild(canc, oldCanc);
  conf.textContent = 'Enregistrer';
  const fermer = () => { form.style.display = 'none'; form.innerHTML = ''; overlay.style.display = 'none'; conf.textContent = 'Confirmer'; };
  canc.addEventListener('click', fermer);
  conf.addEventListener('click', () => {
    const val = id => { const el = document.getElementById(id); return el ? el.value : undefined; };
    const champs = { note: val('be-note').trim() };
    if (aSietchs(b.map)) champs.sietch = val('be-sietch');
    if (b.map === 'deep_desert') champs.instance = val('be-instance');
    if (aInstanceNum(b.map)) champs.instance = numeroInstance(val('be-instance'));
    if (isAdmin) { champs.name = val('be-name').trim(); champs.type = val('be-type'); }
    fermer();
    updateBase(b, champs);
  });
  const note = document.getElementById('be-note');
  if (note) note.focus();
};

// Déplacer une base : le prochain clic sur la carte donne le nouvel emplacement.
// Évite le « supprimer puis reposer », qui faisait perdre note et sietch.
let baseMoveTarget = null;
window.startBaseMove = function(idx) {
  const b = markers[idx];
  if (!b) return;
  map.closePopup();
  baseMoveTarget = b;
  document.getElementById('map').classList.add('map-moving');
  let ban = document.getElementById('base-move-banner');
  if (!ban) { ban = document.createElement('div'); ban.id = 'base-move-banner'; document.body.appendChild(ban); }
  ban.innerHTML = `📍 Cliquez sur le nouvel emplacement de <b>${ddEsc(b.user)}</b>`
    + `<button class="edit-btn secondaire" onclick="stopBaseMove()">Annuler</button>`;
  ban.hidden = false;
};
window.stopBaseMove = function() {
  baseMoveTarget = null;
  document.getElementById('map').classList.remove('map-moving');
  const ban = document.getElementById('base-move-banner');
  if (ban) ban.hidden = true;
};
document.addEventListener('keydown', e => { if (e.key === 'Escape' && baseMoveTarget) stopBaseMove(); });

async function addOrReplaceOwnBase(x, y) {
  if (aSietchs(currentMapId)) {
    await addOrReplaceHaggaBase(x, y);
  } else if (currentMapId === 'deep_desert') {
    await addOrReplaceDeepDesertBase(x, y);
  } else if (aInstanceNum(currentMapId)) {
    await addOrReplaceInstanceBase(x, y);
  } else if (mapConfig[currentMapId]) {
    await addOrReplaceSimpleBase(x, y);
  }
}

// Demande le numéro d'instance (Fosse Polaire), puis `then(numero)`. Valeur proposée : le filtre
// en cours, sinon la dernière saisie de ce navigateur.
function demanderInstance(then) {
  const defaut = currentSietch || localStorage.getItem('derniere_instance_' + currentMapId) || '';
  showCustomPrompt("INSTANCE", `Numéro de l'instance de la ${ddEsc(mapConfig[currentMapId].name)} (affiché dans la fenêtre de voyage : « Instance N ») :`, defaut, (v) => {
    const n = numeroInstance(v);
    if (!n) { showCustomConfirm("INSTANCE", "Indiquez un numéro d'instance (1, 2, 3…).", null); return; }
    localStorage.setItem('derniere_instance_' + currentMapId, n);
    then(n);
  });
}

// Carte à instances numérotées (Fosse Polaire) : une base par joueur ET par carte.
async function addOrReplaceInstanceBase(x, y) {
  const res = await fetch("bases.json?ts=" + Date.now());
  const all = await res.json();
  const myBases = all.filter(b => b.user === currentUser && (b.map || 'hagga') === currentMapId);
  const nomCarte = mapConfig[currentMapId].name;
  const doPlace = (n) => {
    showCustomPrompt("NOTE", "Ajouter une note ? (Optionnel)", "", (note) => {
      saveBase(currentUser, x, y, "joueur", note, '', n);
    });
  };
  if (myBases.length >= 1) {
    showCustomConfirm("DÉPLACEMENT", `Vous avez déjà une base sur ${ddEsc(nomCarte)}.<br>Voulez-vous la déplacer ici ?`, async () => {
      await removeBase(currentUser, myBases[0].x, myBases[0].y);
      demanderInstance(doPlace);
    });
  } else {
    showCustomConfirm("NOUVELLE BASE", `Placer votre base sur ${ddEsc(nomCarte)} ici ?`, () => demanderInstance(doPlace));
  }
}

// Carte sans sietch ni instance (aucune aujourd'hui) : une base par joueur, déplaçable, avec note.
async function addOrReplaceSimpleBase(x, y) {
  const res = await fetch("bases.json?ts=" + Date.now());
  const all = await res.json();
  const myBases = all.filter(b => b.user === currentUser && (b.map || 'hagga') === currentMapId);
  const nomCarte = mapConfig[currentMapId].name;
  const doPlace = () => {
    showCustomPrompt("NOTE", "Ajouter une note ? (Optionnel)", "", (note) => {
      saveBase(currentUser, x, y, "joueur", note, '', '');
    });
  };
  if (myBases.length >= 1) {
    showCustomConfirm("DÉPLACEMENT", `Vous avez déjà une base sur ${ddEsc(nomCarte)}.<br>Voulez-vous la déplacer ici ?`, async () => {
      await removeBase(currentUser, myBases[0].x, myBases[0].y);
      doPlace();
    });
  } else {
    showCustomConfirm("NOUVELLE BASE", `Placer votre base sur ${ddEsc(nomCarte)} ici ?`, doPlace);
  }
}

// Carte à sietchs (Hagga) : une base par joueur ET par carte.
async function addOrReplaceHaggaBase(x, y) {
  const res = await fetch("bases.json?ts=" + Date.now());
  const all = await res.json();
  const myBases = all.filter(b => b.user === currentUser && (b.map || 'hagga') === currentMapId);

  const doPlace = (sietch) => {
    showCustomPrompt("NOTE", "Ajouter une note ? (Optionnel)", "", (note) => {
      saveBase(currentUser, x, y, "joueur", note, sietch, '');
    });
  };

  const askSietch = (then) => {
    showCustomSelect("SIETCH", "Dans quel sietch vous installez-vous ?", SIETCHS, currentSietch || SIETCHS[0], then);
  };

  if (myBases.length >= 1) {
    showCustomConfirm("DÉPLACEMENT", "Vous avez déjà une base.<br>Voulez-vous la déplacer ici ?", async () => {
      await removeBase(currentUser, myBases[0].x, myBases[0].y);
      askSietch(doPlace);
    });
  } else {
    showCustomConfirm("NOUVELLE BASE", "Placer votre base ici ?", () => {
      askSietch(doPlace);
    });
  }
}

async function addOrReplaceDeepDesertBase(x, y) {
  showCustomSelect("INSTANCE", "Dans quelle instance du Deep Desert ?", ["PVP", "PVE"], "PVP", async (instanceLabel) => {
    const instance = instanceLabel.toLowerCase();
    const res = await fetch("bases.json?ts=" + Date.now());
    const all = await res.json();
    const myBases = all.filter(b =>
      b.user === currentUser && (b.map || 'hagga') === 'deep_desert' && (b.instance || '') === instance
    );

    const doPlace = () => {
      showCustomPrompt("NOTE", "Ajouter une note ? (Optionnel)", "", (note) => {
        saveBase(currentUser, x, y, "joueur", note, '', instance);
      });
    };

    if (myBases.length >= 1) {
      showCustomConfirm("DÉPLACEMENT", `Vous avez déjà une base en ${instanceLabel}.<br>Voulez-vous la déplacer ici ?`, async () => {
        await removeBase(currentUser, myBases[0].x, myBases[0].y);
        doPlace();
      });
    } else {
      showCustomConfirm("NOUVELLE BASE", `Placer votre base en ${instanceLabel} ici ?`, doPlace);
    }
  });
}

async function saveBase(user, x, y, type, note = "", sietch = "", instance = "") {
  const payload = { action: "add", user, x, y, type, mapId: currentMapId, note, sietch, instance };
  const res = await fetch("save.php", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(payload) });
  const json = await res.json();
  if(json.ok) loadMapLayer(currentMapId);
  else alert("Erreur: " + json.error);
}

function removeBasePrompt(idx) {
  const b = markers[idx];
  if (!b) return;
  showCustomConfirm("SUPPRESSION", "Voulez-vous vraiment supprimer cette base ?", () => { removeBase(b.user, b.x, b.y); });
}
async function removeBase(u, x, y) {
  await fetch("save.php", { method: "POST", body: JSON.stringify({ action: "remove", user: u, x, y }) });
  loadMapLayer(currentMapId);
}

// === ADMIN PANEL ===
function createAdminPanel() {
  const toggleBtn = document.getElementById("admin-toggle");
  if(toggleBtn) {
      toggleBtn.style.display = "flex";
      toggleBtn.onclick = () => {
          const panel = document.querySelector(".admin-panel");
          if(panel) panel.classList.toggle("visible");
      };
  }

  const p = document.createElement("div");
  p.className = "admin-panel"; 
  p.innerHTML = `
    <h3>Gestion Admin</h3>
    <div class="admin-row"><input type="text" id="baseName" placeholder="Nom (Joueur/POI)"></div>
    <div class="admin-row">
      <select id="baseType">
        <option value="joueur">🏠 Joueur</option>
        <option value="guilde">🏯 Guilde</option>
        <option value="landsraad">🏛 Landsraad</option>
        <option value="ressource">💧 Ressource</option>
      </select>
    </div>
    <div class="admin-row"><input type="text" id="baseNote" placeholder="Note (ex: Petit gisement)"></div>

    <button id="addBaseBtn">Ajouter Base</button>
    <p id="coordDisplay" style="margin-top:10px;font-size:11px;color:#d3b46f;text-align:center;">Cliquez sur la carte...</p>
  `;
  document.body.appendChild(p);

  document.getElementById("addBaseBtn").onclick = () => {
    if(!selectedCoords) return alert("Cliquez sur la carte !");
    const n = document.getElementById("baseName").value.trim();
    const type = document.getElementById("baseType").value;
    const note = document.getElementById("baseNote").value.trim();
    if(!n) return;

    if (currentMapId === 'deep_desert') {
      showCustomSelect("INSTANCE", "Dans quelle instance du Deep Desert ?", ["PVP", "PVE"], "PVP", (instanceLabel) => {
        saveBase(n, selectedCoords.lat, selectedCoords.lng, type, note, '', instanceLabel.toLowerCase());
      });
    } else if (aSietchs(currentMapId)) {
      showCustomSelect("SIETCH", "Dans quel sietch ?", SIETCHS, currentSietch || SIETCHS[0], (sietch) => {
        saveBase(n, selectedCoords.lat, selectedCoords.lng, type, note, sietch, '');
      });
    } else if (aInstanceNum(currentMapId)) {
      const c = selectedCoords;
      demanderInstance(num => saveBase(n, c.lat, c.lng, type, note, '', num));
    } else {
      saveBase(n, selectedCoords.lat, selectedCoords.lng, type, note);
    }
  };
}

// === LISTE JOUEURS ===
async function togglePlayerPanel() {
  const p = document.getElementById("player-panel");
  if(p.classList.contains("visible")) { p.classList.remove("visible"); return; }
  const res = await fetch("bases.json?ts=" + Date.now());
  const allBases = await res.json();
  const mapBases = allBases.filter(b => (b.map || 'hagga') === currentMapId);
  const list = document.getElementById("player-list");
  list.innerHTML = "";
  if (mapBases.length === 0) {
      list.innerHTML = "<div style='font-style:italic; padding:5px;'>Aucune base...</div>";
      p.classList.add("visible");
      return;
  }
  const categories = [ { id: 'guilde', label: 'Bases Guilde' }, { id: 'landsraad', label: 'Bases Landsraad' }, { id: 'joueur', label: 'Bases Joueurs' }, { id: 'ressource', label: 'Ressources' } ];
  categories.forEach(cat => {
      const items = mapBases.filter(b => b.type === cat.id);
      if (items.length > 0) {
          const header = document.createElement("div");
          header.className = "category-header";
          header.innerText = cat.label;
          list.appendChild(header);
          const uniqueNames = [...new Set(items.map(b => b.user))];
          uniqueNames.sort((a, b) => a.localeCompare(b));
          uniqueNames.forEach(name => {
              const playerBase = items.find(b => b.user === name);
              const playerSietch = playerBase ? (aInstanceNum(currentMapId) ? numeroInstance(playerBase.instance) : (playerBase.sietch || '')) : '';
              const filtrable = aSietchs(currentMapId) || aInstanceNum(currentMapId);
              const d = document.createElement("div");
              d.className = "player-item";
              // Affiche le sietch (Hagga) ou l'instance (Fosse Polaire) en sous-titre
              if (filtrable && playerSietch) {
                const sous = aInstanceNum(currentMapId) ? 'Instance ' + playerSietch : playerSietch.replace('Sietch ', '');
                d.innerHTML = `<span>${name}</span><br><small style="color:#a67c33;font-size:10px;">${sous}</small>`;
              } else {
                d.innerText = name;
              }
              d.onclick = async () => {
                if (filtrable && playerSietch && playerSietch !== currentSietch) {
                  currentSietch = playerSietch;
                  const sel = document.getElementById('sietch-select');
                  if (sel) sel.value = currentSietch;
                  await reloadBases();
                }
                highlightBase(name);
              };
              list.appendChild(d);
          });
      }
  });
  p.classList.add("visible");
}

function highlightBase(user) {
  const entry = markers.find(m => m.user === user);
  if (entry) {
    map.flyTo(entry.marker.getLatLng(), map.getZoom(), { duration: 0.5 });
    setTimeout(() => entry.marker.openPopup(), 600);
  } else {
      showCustomConfirm("INFO", "Ce joueur n'a pas de base visible sur cette carte.", null);
  }
}

document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("toggle-players");
    if(btn) btn.addEventListener("click", togglePlayerPanel);

    // Sélecteur de sietch Hagga
    const sietchSelect = document.getElementById('sietch-select');
    if (sietchSelect) {
        SIETCHS.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s;
            opt.textContent = s;
            sietchSelect.appendChild(opt);
        });
        sietchSelect.addEventListener('change', () => {
            currentSietch = sietchSelect.value || null;
            reloadBases();
        });
    }
});

let audioUnlocked = false;
const hoverSound = new Audio("sounds/sand_hover.mp3"); hoverSound.volume = 0.5;
window.addEventListener("pointerdown", () => { if(!audioUnlocked) { hoverSound.muted=true; hoverSound.play().catch(()=>{}); audioUnlocked=true; } }, {once:true});
function attachHoverSound(marker) {
  let cd = false;
  marker.on("mouseover", () => { if(audioUnlocked && !cd) { cd=true; hoverSound.currentTime=0; hoverSound.muted=false; hoverSound.play().catch(()=>{}); setTimeout(()=>cd=false,180); } });
}
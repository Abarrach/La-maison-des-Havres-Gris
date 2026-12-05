#!/usr/bin/env node
/**
 * build_apercu_polarcap.js — données de la page polarcap.html (aperçu du patch Polar Cap).
 *
 * Lit DEUX exports DuneExtract (client de test PTC et jeu live), ne garde que ce qui est
 * NOUVEAU côté test, et écrit :
 *   polarcap/data.json      sections → groupes → fiches (nom FR, description du jeu, stats,
 *                           recette, déblocage, où l'obtenir), + la carte (lieux positionnés)
 *   polarcap/textures.txt   chemins moteur des images à décoder (rendus d'objets, icônes)
 *   polarcap/meshes.txt     chemins moteur des modèles 3D candidats (pièces, machines, véhicules)
 *
 * Les exports se font avec tools/extract/extract.config.json ET tools/extract/apercu.config.json
 * (même dossier de sortie, à part de celui du site). Les images et modèles viennent ensuite
 * (voir README, « Page d'aperçu Polar Cap »).
 *
 * Principe : jamais de donnée inventée. Un texte encore provisoire chez Funcom (PH_… NAME) est
 * signalé comme tel (`provisoire: true`), pas maquillé.
 *
 * Usage : node tools/build_apercu_polarcap.js --ptc <Exports test> --live <Exports live>
 *           [--out polarcap] [--build-ptc 26941537] [--build-live 26592269]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const PTC = arg('ptc'), LIVE = arg('live');
const OUT = path.resolve(arg('out') || path.join(__dirname, '..', 'polarcap'));
if (!PTC || !LIVE) { console.error('Usage : node tools/build_apercu_polarcap.js --ptc <Exports test> --live <Exports live> [--out polarcap]'); process.exit(1); }
const C = 'DuneSandbox/Content/';

// ── Lecture ──────────────────────────────────────────────────────────────────
const cache = new Map();
function lire(racine, rel) {
  const k = racine + '|' + rel;
  if (!cache.has(k)) {
    const p = path.join(racine, C, rel);
    cache.set(k, fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null);
  }
  return cache.get(k);
}
function rows(racine, rel) {
  const j = lire(racine, rel);
  const t = Array.isArray(j) ? j.find(o => o && o.Rows) : null;
  return t ? t.Rows : {};
}
function lister(racine, relDir) {
  const base = path.join(racine, C, relDir), res = [];
  if (!fs.existsSync(base)) return res;
  (function m(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) m(p); else if (e.name.endsWith('.json')) res.push(path.relative(path.join(racine, C), p).split(path.sep).join('/'));
    }
  })(base);
  return res;
}
const nouveaux = (rel) => { const a = rows(LIVE, rel), b = rows(PTC, rel); return Object.keys(b).filter(k => !(k in a)); };

// ── Textes ───────────────────────────────────────────────────────────────────
// Balises de texte riche du jeu : <Unique>unique</>, <Bold>…</> → on garde le texte, et on
// marque « unique » pour le styler côté page.
function txt(v) {
  if (!v || typeof v !== 'object') return null;
  let s = v.LocalizedString || v.SourceString || v.CultureInvariantString;
  if (typeof s !== 'string' || !s.trim()) return null;
  s = s.replace(/<([A-Za-z]+)>(.*?)<\/>/g, (_, b, t) => /unique/i.test(b) ? '⟦' + t + '⟧' : t).replace(/\r/g, '').trim();
  return s;
}
const provisoire = s => !s || /^PH_|\bNAME$|\bDESC$|^TBD|^TODO/i.test(s);
const tagVal = (tags, pref) => { const t = (tags || []).find(x => x.startsWith(pref)); return t ? t.slice(pref.length) : null; };
const RARETE = { Common: 'Commun', Uncommon: 'Peu commun', Rare: 'Rare', Epic: 'Épique', Legendary: 'Légendaire', Unique: 'Unique' };

// ── Index globaux (côté test) ────────────────────────────────────────────────
const B = rows(PTC, 'Dune/Systems/Items/CDT_BaseItems.json');
const BL = rows(LIVE, 'Dune/Systems/Items/CDT_BaseItems.json');
const nomObjet = id => { const r = B[id] || B[Object.keys(B).find(k => k.toLowerCase() === String(id).toLowerCase())]; return r ? txt(r.StaticData?.Name) : null; };

const RECETTES = rows(PTC, 'Dune/Systems/Crafting/DT_ItemsCraftingRecipes.json');
const recetteDe = new Map();   // objet → [id recette]
for (const [rid, r] of Object.entries(RECETTES)) {
  const o = r?.Recipe?.Outcome?.[0]?.Key?.Name;
  if (o) { if (!recetteDe.has(o)) recetteDe.set(o, []); recetteDe.get(o).push(rid); }
}
// Stations : identifiant interne → nom FR (pas de table de correspondance dans le jeu, on
// passe par l'objet « fabricateur » quand il existe, sinon un libellé lisible).
const STATIONS = {
  AdvancedSurvivalFabricator: 'Fabricateur de survie avancé', SurvivalFabricator: 'Fabricateur de survie',
  AdvancedWeaponsFabricator: "Fabricateur d'armes avancé", WeaponsFabricator: "Fabricateur d'armes",
  AdvancedGarmentFabricator: 'Fabricateur de vêtements avancé', GarmentFabricator: 'Fabricateur de vêtements',
  AdvancedVehicleFabricator: 'Fabricateur de véhicules avancé', VehicleFabricator: 'Fabricateur de véhicules',
  AugmentFabricator: "Fabricateur d'augments", PersonalCrafting: 'Fabrication personnelle',
  Refinery: 'Raffinerie', MediumRefinery: 'Raffinerie moyenne', LargeRefinery: 'Grande raffinerie',
  ChemicalRefinery: 'Raffinerie chimique', MediumChemicalRefinery: 'Raffinerie chimique moyenne',
  Recycler: 'Recycleur', SpiceRefinery: "Raffinerie d'épice", WaterProcessor: "Traitement de l'eau",
};
// Nom FR d'une station : d'abord le nom que le jeu donne à la machine posable (« PolarFabricator »
// → PolarFabricator_Placeable = « Fabricateur polaire »), sinon la table ci-dessus.
const POSABLES = rows(PTC, 'Dune/Systems/Building/Data/CDT_PlaceableData.json');
STATIONS.Personal = 'Fabrication personnelle';
const station = n => txt(POSABLES[n + '_Placeable']?.m_DisplayName) || STATIONS[n] || n.replace(/([a-z])([A-Z])/g, '$1 $2');
function recette(id) {
  const ids = recetteDe.get(id); if (!ids) return null;
  const r = RECETTES[ids[0]];
  // Qualités sans recette réelle : Funcom y met 9999 de chaque ingrédient (augments de palier 6 :
  // qualités 0 à 3). On prend la première qualité aux quantités réelles, et on la nomme.
  const qs = r.Recipe?.IngredientsPerQuality || [];
  const iq = Math.max(0, qs.findIndex(q => !(q.Ingredients || []).some(i => i.Value?.Amount === 9999)));
  const q = qs[iq] || {};
  return {
    ...(iq > 0 ? { qualite: iq } : {}),
    station: (r.RequiredProductionTypes || []).map(p => station(p.Name)),
    temps: r.Recipe?.CraftingTimeInSec || null,
    eau: q.m_WaterIngredientAmount || 0,
    ingredients: (q.Ingredients || []).map(i => [nomObjet(i.Key.Name) || i.Key.Name, i.Value.Amount]),
  };
}

// Arbre technologique : recette → coût en points d'intel (et catégorie).
const intelDe = new Map();
for (const rel of lister(PTC, 'Dune/Systems/TechKnowledge/Data/TechTreeNodes')) {
  const j = lire(PTC, rel); if (!Array.isArray(j)) continue;
  for (const o of j) {
    const p = o.Properties || {}; const rid = p.m_RecipeID?.Name;
    if (rid) intelDe.set(rid, { intel: p.m_IntelPointsCost ?? null, branche: rel.split('/')[6] });
  }
}
const deblocage = id => { for (const rid of recetteDe.get(id) || []) if (intelDe.has(rid)) return intelDe.get(rid); return null; };
// Objets « dormants » : présents dans les fichiers du live mais sans nœud pour les débloquer
// (les pièces de véhicule chromium, palier 7, au 27/11). Un nœud NOUVEAU les rend accessibles :
// pour les joueurs, ils arrivent avec la mise à jour.
const debloquesParLaMaj = new Set();
for (const rel of lister(PTC, 'Dune/Systems/TechKnowledge/Data/TechTreeNodes')) {
  if (lire(LIVE, rel)) continue;
  for (const o of lire(PTC, rel) || []) {
    const rid = o.Properties?.m_RecipeID?.Name; if (!rid || !RECETTES[rid]) continue;
    const sortie = RECETTES[rid].Recipe?.Outcome?.[0]?.Key?.Name; if (sortie) debloquesParLaMaj.add(sortie);
  }
}

// Butin : objet → tables (nouvelles ou non) qui le contiennent, libellé lisible.
const butinDe = new Map();
function libelleTable(rel) {
  const f = path.basename(rel, '.json').replace(/^DT_LootTable_/, '');
  const d = rel.split('/');
  if (/TheFacility/i.test(rel)) return 'Donjon « The Facility »';
  if (/ThePit/i.test(rel)) return 'Gouffre « La Crevasse » (The Pit)';
  const boss = rel.match(/EliteBoss_([A-Za-z]+)/); if (boss) return 'Boss élite ' + boss[1];
  if (/BurriedTreasure|BuriedTreasure/i.test(rel)) return 'Trésors enfouis';
  if (/WaterCrisis/i.test(rel)) return 'PNJ (crise de l\'eau)';
  if (/PolarCap/i.test(rel)) return 'Calotte polaire';
  if (/Recycler/i.test(rel)) return 'Recyclage';
  return d[d.length - 2] + ' / ' + f;
}
for (const rel of lister(PTC, 'Dune/Systems/LootTables')) {
  const t = rows(PTC, rel);
  for (const r of Object.values(t)) {
    const id = r?.ItemTemplateId?.Name; if (!id || id === 'None') continue;
    const base = id.replace(/_Schematic$/, '');
    for (const k of [id, base]) { if (!butinDe.has(k)) butinDe.set(k, new Set()); butinDe.get(k).add(libelleTable(rel)); }
  }
}

// ── Images ───────────────────────────────────────────────────────────────────
const TEXTURES = new Set();
function image(row) {
  const p = row?.RenderedIcon?.AssetPathName || row?.Icon?.AssetPathName || row?.SimpleIcon?.AssetPathName;
  if (!p) return null;
  TEXTURES.add(p);
  return 'img/' + p.split('.').pop() + '.webp';
}
const MESHES = new Map();   // chemin moteur → nom de fichier
// Recettes d'assemblage (armes, tenues, posables à plusieurs meshes) → polarcap/composites.json.
const COMPOSITES = {};
function mesh(row) {
  const s = JSON.stringify(row || {});
  const m = s.match(/"(\/Game\/[^"]+\/(SM_[^".\/]+)\.\2)"/);
  if (!m) return null;
  MESHES.set(m[1], m[2]);
  return 'models/' + m[2] + '.glb';
}

// Place qu'occupe un posable : la boîte de contrôle de pose du jeu (m_PlacementCheckBox,
// demi-étendues en cm, tournée de 90° si son quaternion le dit), comptée en blocs avec la
// règle du Constructeur de base (tools/build_planner_pieces.js) : fondation 5,12 m (marge
// 0,15), niveau 3,84 m. Contrôle : grande raffinerie de minerai 2 × 3 = 6 cases, raffinerie
// d'épice moyenne 1 × 2, comme en jeu. l ≤ L (la pose se tourne).
function emprise(r) {
  const b = r.m_PlaceableBoxesData?.m_PlacementCheckBox;
  if (!b?.m_Extent) return null;
  const q = b.m_LocalRotation || {}, yaw = 2 * Math.atan2(q.Z || 0, q.W ?? 1);
  let x = b.m_Extent.X * 2 / 100, y = b.m_Extent.Y * 2 / 100;
  const z = b.m_Extent.Z * 2 / 100;
  if (Math.abs(Math.sin(yaw)) > 0.7) [x, y] = [y, x];
  if (!(x > 0 && y > 0 && z > 0)) return null;
  const [l, L] = [x, y].sort((a, c) => a - c);
  const cases = m => Math.max(1, Math.ceil(m / 5.12 - 0.15)), niveaux = m => Math.max(1, Math.ceil(m / 3.84));
  return { blocs: [cases(l), cases(L), niveaux(z)], m: [l, L, z] };
}

// Modèle d'un posable. `m_StaticMesh` de CDT_PlaceableData n'est pas toujours l'objet posé :
// le buste de Lingar Bewt y pointe sur le bloc de glace « récompense ». Le blueprint de
// l'objet (`m_Placeable`) porte le vrai mesh : on le préfère quand il est exporté et qu'il
// ne contient pas le mesh de la table. Les blueprints à exporter sont listés dans
// polarcap/blueprints.config.json (DuneExtract --config …, puis relancer ce script).
const BLUEPRINTS = new Map();
// Ce que fait une machine, d'après le jeu (2026-11-28, demande de la guilde : « rendement ? ») :
//   recettes dont RequiredProductionTypes = la machine (entrée, sortie, durée, eau, débit/h),
//   comparées pour la raffinerie rapide aux autres raffineries qui sortent le même produit ;
//   combustible (m_SupportedFuelTypes du blueprint × DT_ItemTableSolidFuel.BurnTime) ;
//   effet de zone (m_RefiningSpeedBoost + m_AffectedRefineryGroups du refroidisseur).
const FUELS = rows(PTC, 'Dune/Systems/Items/DT_ItemTableSolidFuel.json');
const GROUPES_RAFF = { ChemicalRefinery: 'chimiques', FastRefinery: 'rapides', IceRefinery: 'de glace', OreRefinery: 'de minerai', SpiceRefinery: "d'épice" };
function productionDe(k, r) {
  const st = k.replace(/_Placeable$/, '');
  const qte = l => l.map(x => [nomObjet(x.Key?.Name) || x.Key?.Name, x.Value?.Amount]).filter(([n]) => n && n !== 'None');
  const recettes = Object.values(RECETTES).filter(x => (x.RequiredProductionTypes || []).some(t => t.Name === st));
  const out = {};
  if (recettes.length) {
    const lignes = recettes.map(x => {
      const ing = x.Recipe?.IngredientsPerQuality?.[0] || {};
      const t = x.Recipe?.CraftingTimeInSec || 0;
      const sortie = qte(x.Recipe?.Outcome || []);
      const l = { entree: qte(ing.Ingredients || []), sortie, t };
      if (ing.m_WaterIngredientAmount) l.eau = ing.m_WaterIngredientAmount;
      if (x.Recipe?.WaterOutcome) l.eauSortie = x.Recipe.WaterOutcome;
      if (t && sortie[0]) l.parHeure = Math.round(3600 / t * sortie[0][1]);
      else if (t && l.eauSortie) l.eauParHeure = Math.round(3600 / t * l.eauSortie);
      // Même produit ailleurs (raffineries classiques) : la plus rapide, pour comparer.
      const idSortie = x.Recipe?.Outcome?.[0]?.Key?.Name;
      if (idSortie && /Refinery/.test(st)) {
        const autres = Object.values(RECETTES).filter(y => y !== x && y.Recipe?.Outcome?.[0]?.Key?.Name === idSortie
          && !(y.RequiredProductionTypes || []).some(t2 => t2.Name === st) && y.Recipe.CraftingTimeInSec);
        // La plus rapide par unité produite ; à égalité, celle qui consomme le moins.
        const conso = y => (y.Recipe.IngredientsPerQuality?.[0]?.Ingredients || []).reduce((t, g) => t + (g.Value?.Amount || 0), 0) / y.Recipe.Outcome[0].Value.Amount;
        const meilleur = autres.sort((a, b) => (a.Recipe.CraftingTimeInSec / a.Recipe.Outcome[0].Value.Amount - b.Recipe.CraftingTimeInSec / b.Recipe.Outcome[0].Value.Amount) || (conso(a) - conso(b)))[0];
        if (meilleur) l.compare = { station: station(meilleur.RequiredProductionTypes[0].Name), t: meilleur.Recipe.CraftingTimeInSec,
          sortie: meilleur.Recipe.Outcome[0].Value.Amount, entree: qte(meilleur.Recipe.IngredientsPerQuality?.[0]?.Ingredients || []) };
      }
      return l;
    });
    if (lignes.length <= 30) out.recettes = lignes;
    else {
      // Fabricateur : trop de recettes pour les lister — résumé par rubrique de la page.
      const parType = {};
      for (const x of recettes) {
        const o = x.Recipe?.Outcome?.[0]?.Key?.Name; const tags = (B[o]?.StaticData?.ItemTags || []).join(' ');
        const type = /Vehicle/i.test(tags + o) ? 'Pièces de véhicule' : /Clothes|Armor/i.test(tags) ? 'Armures & tenues' : /Weapon/i.test(tags) ? 'Armes' : /Augment/i.test(tags + o) ? 'Augments' : 'Autres';
        parType[type] = (parType[type] || 0) + 1;
      }
      out.resume = { total: recettes.length, parType };
    }
  }
  const bpRel = r.m_Placeable?.AssetPathName?.split('.')[0]?.slice(6);
  const bp = bpRel ? (lire(PTC, bpRel + '.json') || []).find(o => /^Default__/.test(o.Name))?.Properties || {} : {};
  const fuels = (bp.m_SupportedFuelTypes || []).map(f => f.Name).filter(f => FUELS[f]?.SolidFuelStats?.BurnTime);
  if (fuels.length) out.combustible = fuels.map(f => ({ nom: nomObjet(f) || f, duree: FUELS[f].SolidFuelStats.BurnTime }));
  if (bp.m_RefiningSpeedBoost) out.boost = { pct: Math.round(bp.m_RefiningSpeedBoost * 100), cibles: (bp.m_AffectedRefineryGroups || []).map(g => GROUPES_RAFF[g.Name] || g.Name) };
  return Object.keys(out).length ? out : null;
}

// Posables à plusieurs meshes (2026-11-30, retour joueur « je n'ai jamais les feuillages ») : le
// blueprint pose plusieurs StaticMeshComponent (le jardin solido = un bac + un HOLOGRAMME de
// végétation ; la peinture murale = toile + cadre décalé et tourné). Tous sont gardés, chacun à sa
// transformation (repère Unreal, cm), dans une recette « pose ». Un hologramme de plantes garde la
// texture de feuillage de son matériau (Mesh Mask (Diffuse), découpée par transparence) : elle est
// ajoutée APRÈS la coloration par tools/build_apercu_composites.js --feuillages.
// Matériaux d'hologramme lus le 2026-11-30 (MI_VFX_Hologram_MTX_Kaitan_* → texture, teinte).
const HOLOGRAMMES = {
  MI_VFX_Hologram_MTX_Kaitan_Plants: { texture: 'DuneSandbox/Content/DLC/MTX/Environment/Props/Neut/KaitanKit/Textures/T_MTX_Env_Props_KaitanVeg2_Holograms_D' },
  MI_VFX_Hologram_MTX_Kaitan_Flowers: { texture: 'DuneSandbox/Content/DLC/MTX/Environment/Props/Neut/KaitanKit/Textures/T_MTX_Env_Props_KaitanVeg2_Holograms_D' },
};
function poseMultiple(j) {
  // Hiérarchie du blueprint (SimpleConstructionScript) : un composant enfant hérite de la
  // transformation de son parent (la toile de la peinture murale est enfant du cadre tourné).
  const noeuds = j.filter(o => o.Type === 'SCS_Node');
  const varDe = new Map(noeuds.map(n => [n.Name, n.Properties?.InternalVariableName]));
  const parentDe = new Map();
  for (const n of noeuds) for (const ch of n.Properties?.ChildNodes || []) {
    const m = /\.(SCS_Node_\d+)'?$/.exec(ch?.ObjectName || ''); if (m) parentDe.set(varDe.get(m[1]), n.Properties?.InternalVariableName);
  }
  const parTemplate = new Map(j.filter(o => /Component$/.test(o.Type || '')).map(o => [o.Name, o]));
  const transfo = p => {
    const L = p?.RelativeLocation, R = p?.RelativeRotation, S = p?.RelativeScale3D;
    return (L || R || S) ? { l: L ? [L.X, L.Y, L.Z] : [0, 0, 0], r: R ? [R.Pitch, R.Yaw, R.Roll] : [0, 0, 0], s: S ? [S.X, S.Y, S.Z] : [1, 1, 1] } : null;
  };
  // Chaîne de transformations : la sienne, puis celles de ses parents (de l'enfant vers la racine).
  const chaine = nomTemplate => {
    const out = []; let v = nomTemplate.replace(/_GEN_VARIABLE$/, ''), garde = 0;
    while (v && garde++ < 10) {
      const t = transfo(parTemplate.get(v + '_GEN_VARIABLE')?.Properties); if (t) out.push(t);
      v = parentDe.get(v);
    }
    return out;
  };
  const comps = j.filter(o => o.Type === 'StaticMeshComponent' && o.Properties?.StaticMesh?.ObjectPath)
    .map(o => ({ p: o.Properties, nom: o.Name, chemin: o.Properties.StaticMesh.ObjectPath.split('.')[0] }))
    .filter(c => !/\/SM_VFX_|CollisionBox|_Glass\d*$|Pentashield|Proxy/i.test(c.chemin));
  if (comps.length < 2) return null;
  const pieces = comps.map(({ p, nom, chemin }) => {
    const n = chemin.split('/').pop(); MESHES.set(chemin + '.' + n, n);
    const pc = { glb: n };
    const ch = chaine(nom); if (ch.length) pc.ue = ch;
    const mats = (p.OverrideMaterials || []).map(m => (m?.ObjectPath || '').split('/').pop().split('.')[0]);
    const holo = mats.map(m => HOLOGRAMMES[m]).find(Boolean);
    if (holo) pc.feuillage = holo.texture;
    return pc;
  });
  const nom = 'CMP_Pose_' + pieces.map(x => x.glb.replace(/^SM_(MTX_)?(Env_)?(Prop_|Player_Prop_)?/, '')).join('__').replace(/[^\w]+/g, '_').slice(0, 70);
  COMPOSITES[nom] = { type: 'pose', pieces };
  return 'models/' + nom + '.glb';
}
function meshPosable(r) {
  const bp = r.m_Placeable?.AssetPathName?.split('.')[0];
  if (bp && bp.startsWith('/Game/')) {
    const rel = bp.slice(6);
    BLUEPRINTS.set(rel, 'Content/' + rel);
    const j = lire(PTC, rel + '.json');
    if (j) {
      const multiple = poseMultiple(j);
      if (multiple) return multiple;
      // Hors boîtes de collision, vitres et boucliers pentashield (la porte Prudence porte
      // aussi son champ de force) : on veut l'objet lui-même.
      const dansBp = [...new Set((JSON.stringify(j).match(/\/Game\/[^"]+\/SM_[^".\/]+/g) || []))]
        .filter(p => !/CollisionBox|_Glass\d*$|Pentashield|Proxy/i.test(p));
      const table = r.m_StaticMesh?.AssetPathName?.split('.')[0];
      if (dansBp.length && !dansBp.includes(table)) {
        const p = dansBp[0], n = p.split('/').pop();
        return mesh({ m: p + '.' + n });
      }
    }
  }
  return mesh({ m: r.m_StaticMesh });
}

// ── Fiche générique d'objet ──────────────────────────────────────────────────
// Caractéristiques d'arme (carcasse, CDT_WeaponsAndMods ligne <id>_Frame) et d'armure
// (DT_ArmorItemTable, DT_ClothingHydrationItemTable) : calculées pour TOUTE fiche, pour qu'un
// objet montré comme butin d'un donjon ou d'un boss garde ses stats (avant, seules les
// rubriques Armes et Armures les avaient).
// Libellés de l'infobulle du jeu (2026-11-30 : « Froid » se confondait avec la protection contre le froid).
const MIT = { Cold: 'Réduction des dégâts cryogéniques', Physical: 'Réduction des dégâts commotionnants', Dart: 'Réduction des dégâts des petites aiguilles',
  HeavyDart: 'Réduction des dégâts des grosses aiguilles', Energy: 'Réduction des dégâts d\'énergie', Explosive: 'Réduction des dégâts explosifs',
  Heat: 'Réduction des dégâts de feu', Melee: 'Réduction des dégâts des lames', Poison: 'Réduction des dégâts de poison',
  Radiation: 'Réduction des dégâts de radiations', Coriolis: 'Réduction des dégâts de Coriolis', SandstormLevel1: 'Réduction (tempête 1)',
  SandstormLevel2: 'Réduction (tempête 2)', SandstormLevel3: 'Réduction (tempête 3)' };
// Protection contre la chaleur : la valeur affichée par le jeu n'est dans aucune table du client (la
// capture d'humidité × 6 en donne une approximation, pas la règle) : reprise de gaming.tools 1.6
// (stuff_data.json du site), qui colle à l'infobulle du jeu (bottes d'éclaireur : 0,7).
const CHALEUR_GT = (() => {
  try { const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'stuff_data.json'), 'utf8'));
    const m = {}; for (const it of d.items || []) { const h = (it.stats || []).find(x => x.k === 'heatProtection'); if (h) m[String(it.id).toLowerCase()] = h.v; } return m;
  } catch { return {}; }
})();
function statsObjet(id) {
  const stats = [];
  // Outils de minage : leur « carcasse » d'arme (1 dégât, cadence) ne veut rien dire pour un joueur.
  const fr = /Mining|Tool/i.test(id) ? null : rows(PTC, 'Dune/Weapons/CDT_WeaponsAndMods.json')[id + '_Frame']?.StaticWeaponData;
  if (fr) {
    if (fr.m_DamageValue) stats.push(['Dégâts', num(fr.m_DamageValue, 1)]);
    if (fr.m_ShieldDamageValue) stats.push(['Dégâts au bouclier', num(fr.m_ShieldDamageValue, 1)]);
    if (fr.m_FireRate) stats.push(['Cadence', num(60 / fr.m_FireRate) + ' coups/min']);
    if (fr.m_MaxAmmoInWeapon) stats.push(['Chargeur', num(fr.m_MaxAmmoInWeapon)]);
    if (fr.m_ReloadTime) stats.push(['Rechargement', num(fr.m_ReloadTime, 1) + ' s']);
    if (fr.m_EffectiveRange) stats.push(['Portée efficace', num(fr.m_EffectiveRange / 100) + ' m']);
    if (fr.m_CritDamage) stats.push(['Bonus critique', pct(fr.m_CritDamage)]);
    if (fr.m_bDealsRadialDamage && fr.m_RadialDamageConfig?.OuterRadius) stats.push(['Rayon d\'explosion', num(fr.m_RadialDamageConfig.OuterRadius / 100, 2) + ' m']);
  }
  const st = rows(PTC, 'Dune/Systems/Items/DT_ArmorItemTable.json')[id]?.ArmorStats;
  // Même ordre que l'infobulle du jeu : armure, effets d'équipement (ruée…), réductions de dégâts,
  // protections chaleur puis froid (retour joueur 2026-11-30 : ruée et protections manquaient).
  if (st && st.ArmorValue) stats.push(["Valeur d'armure", num(st.ArmorValue)]);
  // Effets d'équipement : GameplayEffectOnEquip (CDT_Items_Wearables) → GE_ApparelStamina_* →
  // modificateur multiplicatif d'un attribut (0,97 sur DashStaminaCost = −3 % sur la ruée).
  const ATTR_EQUIP = { DashStaminaCost: 'Coût en endurance de la Ruée', ClimbingStaminaScalar: "Coût en endurance de l'escalade",
    SprintStaminaCost: 'Coût en endurance du sprint', StaminaRegenRate: "Régénération d'endurance" };
  for (const ge of rows(PTC, 'Dune/Systems/Items/CDT_Items_Wearables.json')[id]?.EquipableStats?.GameplayEffectOnEquip || []) {
    const rel = ge?.ObjectPath && ge.ObjectPath.startsWith('/Game/') ? ge.ObjectPath.slice(6).split('.')[0] + '.json' : null;
    const props = rel && (lire(PTC, rel) || []).find(o => /^Default__/.test(o.Name || ''))?.Properties;
    for (const mod of props?.Modifiers || []) {
      const attr = mod.Attribute?.AttributeName, op = mod.ModifierOp, v = mod.ModifierMagnitude?.ScalableFloatMagnitude?.Value;
      if (!ATTR_EQUIP[attr] || typeof v !== 'number') continue;
      if (/Multipl/.test(op) && v !== 1) stats.push([ATTR_EQUIP[attr], pct(v - 1)]);
      else if (/Additive/.test(op) && v) stats.push([ATTR_EQUIP[attr], (v > 0 ? '+' : '') + num(v, 2)]);
    }
  }
  if (st) for (const [k, v] of Object.entries(st)) {
    const m = k.match(/^(.*)DamageMitigation(Level\d)?Armor$/); if (!m || !v) continue;
    stats.push([(MIT[m[1] + (m[2] || '')] || m[1]), pct(v)]);
  }
  const chaleur = CHALEUR_GT[String(id).toLowerCase()];
  if (chaleur) stats.push(['Protection contre la chaleur', num(chaleur, 1)]);
  // Protection contre le froid : table du système du froid de la 1.6 (DLC/B1C4/Systems/Coldness).
  const froid = rows(PTC, 'DLC/B1C4/Systems/Coldness/DT_ClothingColdnessItemTable.json')[id]?.ClothingColdnessStats?.ColdProtectionValue;
  if (froid) stats.push(['Protection contre le froid', num(froid, 1)]);
  const h = rows(PTC, 'Dune/Systems/Items/DT_ClothingHydrationItemTable.json')[id];
  if (h) for (const [k, v] of Object.entries(h)) if (typeof v === 'number' && v) stats.push([k.replace(/^m_/, '').replace(/([a-z])([A-Z])/g, '$1 $2'), num(v, 3)]);
  return stats;
}

// Effets chiffrés d'un augment (même lecture que tools/build_augments_from_datamine.js, libellés de
// l'Optimiseur) : DT_ItemTable_Augments → DA_AUGMENT_* (StatsData) → courbe de fourchette par
// qualité (composante 0 = min, 1 = max). Multiply = facteur, Add = delta.
const AUG_STAT_FR = {Damage:'Dégâts',AoEBaseDamage:'Dégâts de zone',AoEMinimumDamage:'Dégâts de zone (min)',ShotsPerSecond:'Cadence',ShieldDamage:'Dégâts bouclier',AoEBaseShieldDamage:'Dég. bouclier (zone)',AoEMinimumShieldDamage:'Dég. bouclier zone (min)',CritDamage:'Dégâts critiques',MaxAmmo:'Chargeur',ReloadTime:'Recharge',EffectiveRange:'Portée efficace',MaxRange:'Portée max',PowerConsumptionPerShot:'Conso énergie/tir',RecoilPitchScalar:'Recul vertical',RecoilYawScalar:'Recul latéral',ADSBaseAccuracyOffset:'Précision (visée)',ADSMaxAccuracyOffset:'Précision visée (max)',HipFireBaseAccuracyOffset:'Précision (hanche)',HipFireMaxAccuracyOffset:'Précision hanche (max)',ScattergunOffsetDistance:'Dispersion',AttackStaminaBaseCost:'Coût end. attaque',BlockStaminaCost:'Coût end. blocage',FireDoT:'Feu (DoT)',PoisonDamage:'Dégâts poison',Volume:'Volume',ArmorValue:'Armure',ColdProtectionValue:'Protection froid',ColdDamageMitigation:'Réduc. froid',PhysicalDamageMitigation:'Réduc. physique',EnergyDamageMitigation:'Réduc. énergie',HeatDamageMitigation:'Réduc. feu',RadiationDamageMitigation:'Réduc. radiations',PoisonDamageMitigation:'Réduc. poison',DartDamageMitigation:'Réduc. petites aiguilles',HeavyDartDamageMitigation:'Réduc. grosses aiguilles',MeleeDamageMitigation:'Réduc. lames',DashStaminaCost:'Coût end. esquive',DehydrationCaptureModifier:'Hydratation',DefeatDurabilityLoss:'Perte durabilité (KO)'};
const AUG_INVERSES = new Set(['Volume', 'PowerConsumptionPerShot','ReloadTime','RecoilPitchScalar','RecoilYawScalar','ADSBaseAccuracyOffset','ADSMaxAccuracyOffset','HipFireBaseAccuracyOffset','HipFireMaxAccuracyOffset','ScattergunOffsetDistance','AttackStaminaBaseCost','BlockStaminaCost','DashStaminaCost','ClimbingStaminaScalar','DehydrationCaptureModifier','DefeatDurabilityLoss']);
function statsAugment(id, qRecette) {
  const row = rows(PTC, 'Dune/Systems/Items/DT_ItemTable_Augments.json')[id];
  const daRef = row?.AugmentStaticStats?.AugmentData?.ObjectPath;
  if (!daRef) return null;
  const da = (lire(PTC, daRef.replace('/Game/', '').replace(/\.\d+$/, '') + '.json') || [])[0]?.Properties;
  if (!da) return null;
  const qMin = da.MinQualityLevel ?? 0;
  const effets = [];
  for (const sd of da.StatsData || []) {
    let stats = [...(sd.WeaponStats || []), ...(sd.ArmorStats || []), ...(sd.ItemStats || []), ...(sd.VehicleStats || []), ...(sd.PowerPackStats || []), ...(sd.ShieldStats || [])].map(x => x.Name);
    // Bruit co-listé (règles de l'Optimiseur) : ArmorValue accompagne d'autres stats, Damage accompagne Volume.
    stats = stats.filter(x => x && x !== 'None' && !(x === 'ArmorValue' && stats.length > 1) && !(x === 'Damage' && stats.includes('Volume')));
    // « Volume » co-listé sur la courbe d'une autre stat (protection froid…) = bruit ; il n'est réel que
    // sur sa propre courbe (CV_Global_VolumePenalty).
    if (stats.length > 1 && !/Volume/i.test(sd.RangeCurve?.ObjectName || '')) stats = stats.filter(x => x !== 'Volume');
    const courbe = sd.RangeCurve?.ObjectPath && (lire(PTC, sd.RangeCurve.ObjectPath.replace('/Game/', '').replace(/\.\d+$/, '') + '.json') || [])[0]?.Properties;
    // Batteries et boucliers : la stat n'est pas lisible dans cette build (tableau vide ou nul),
    // mais la courbe la nomme (…PowerpackRegen_Bonus…) et dit si c'est un bonus ou un malus.
    const nomCourbe = (sd.RangeCurve?.ObjectName || '').split("'")[1] || '';
    const COURBES = [[/PowerpackRegen/, 'Régénération de la batterie'], [/PowerpackPool/, 'Capacité de la batterie'],
      [/ShieldMitigationFactor/, 'Dégâts subis sous bouclier'], [/ShieldRestoreTime/, 'Délai de rétablissement du bouclier']];
    const parCourbe = !stats.length && COURBES.find(([re]) => re.test(nomCourbe));
    if (!courbe || (!stats.length && !parCourbe)) continue;
    const comps = Object.keys(courbe).filter(k => /^FloatCurves(\[\d+\])?$/.test(k)).map(k => courbe[k].Keys || []);
    const val = (c, t) => (c.find(k => k.Time === t) || {}).Value;
    const qMax = Math.max(...(comps[0] || []).map(k => k.Time), qMin);
    // Qualité minimale absente : la première où l'effet n'est pas nul.
    // Qualité de départ : la première fabricable (recette aux quantités réelles), sinon la qualité
    // minimale de l'augment, sinon la première où l'effet n'est pas nul.
    const qBas = Math.min(qMax, Math.max(qMin, qRecette || 0, da.MinQualityLevel != null ? 0 : Math.min(...(comps[0] || []).filter(k => Math.abs(k.Value) > 1e-9 && k.Value !== 1).map(k => k.Time), qMax)));
    const fourchette = t => [val(comps[0] || [], t), val(comps[1] || comps[0] || [], t)];
    const op = /Multiply/.test(sd.Operation) ? 'mul' : 'add';
    const enPct = v => op === 'mul' ? (v - 1) * 100 : Math.abs(v) <= 1 ? v * 100 : v;
    const unite = op === 'add' && Math.abs(fourchette(qMax)[1] ?? 0) > 1 ? '' : ' %';   // un Add > 1 est une valeur brute (chargeur…)
    const f = t => { const [a, b] = fourchette(t); if (a == null) return null; const pa = enPct(a), pb = enPct(b ?? a); return { min: +pa.toFixed(2), max: +pb.toFixed(2) }; };
    const haut = f(qMax), bas = f(qBas);
    if (!haut) continue;
    const signe = (haut.min + haut.max) / 2;
    const malus = parCourbe ? /Penalty/i.test(nomCourbe) : AUG_INVERSES.has(stats[0]) ? signe > 0 : signe < 0;
    // Variantes « de zone » d'une même stat : un seul libellé (« Dégâts bouclier, y compris de zone »).
    const base = stats.filter(x => !/^AoE/.test(x)), zone = stats.length > base.length && base.length;
    const libelle = parCourbe ? parCourbe[1]
      : (base.length ? base : stats).map(x => AUG_STAT_FR[x] || x).filter((v, i, t) => t.indexOf(v) === i).join(', ') + (zone ? ', y compris de zone' : '');
    effets.push({ stat: libelle, unite, malus, qMin: qBas, qMax, bas, haut });
  }
  const tags = (da.ApplicableItems?.TagDictionary || []).map(t => t.TagName);
  const cibles = tags.map(t => t.split('.').slice(-1)[0]);
  // Famille d'objets visée, d'après les étiquettes du jeu (rangement de la rubrique Augments).
  const tout = tags.join(' ');
  const famille = /MeleeWeapons/.test(tout) ? 'Mêlée' : /RangedWeapons/.test(tout) ? 'Armes à distance' : /Vehicle/i.test(tout) ? 'Véhicules'
    : /Shield|PowerPack/i.test(tout) ? 'Boucliers & batteries' : /Armor|Stillsuit|Clothes/i.test(tout) ? 'Armures & distilles' : null;
  return effets.length ? { effets, cibles, ...(famille ? { famille } : {}) } : null;
}

function fiche(id, extra = {}) {
  const r = B[id]; const sd = r?.StaticData || {};
  const nom = txt(sd.Name) || extra.nom || id;
  const f = {
    id, nom,
    court: txt(sd.ShortDesc), desc: txt(sd.LongDesc),
    rarete: RARETE[tagVal(sd.ItemTags, 'Rarity.')] || null,
    palier: tagVal(sd.ItemTags, 'LootTier.'),
    img: r ? image(r) : null,
    // Sous 100 Solaris, c'est un prix symbolique (brevets, posables) : sans intérêt.
    prix: sd.BaseBuyFromVendorPrice >= 100 ? sd.BaseBuyFromVendorPrice : null,
    recette: recette(id), deblocage: deblocage(id),
    // Clé de l'atelier (panier de craft) : l'objet dont la recette est lue (un schéma pointe vers son objet).
    fab: recetteDe.has(id) ? id : recetteDe.has(id.replace(/_Schematic$/, '')) ? id.replace(/_Schematic$/, '') : null,
    butin: [...(butinDe.get(id) || [])].slice(0, 6),
    plan: B[id + '_Schematic'] ? true : null,
    ...(/_Schematic$/.test(id) ? { recette: recette(id) || recette(id.replace(/_Schematic$/, '')), deblocage: deblocage(id) || deblocage(id.replace(/_Schematic$/, '')) } : {}),
    augment: statsAugment(id.replace(/_Schematic$/, ''), (recette(id) || recette(id.replace(/_Schematic$/, '')))?.qualite),
    stats: statsObjet(id),
    ...extra,
  };
  if (provisoire(f.nom) || provisoire(f.desc)) f.provisoire = true;
  if (provisoire(f.court)) f.provisoire = true;
  // Nom encore en clé brute : on montre l'identifiant sans le préfixe de chapitre (« B1C6_Unique_ »).
  if (f.nom && /^PH_/.test(f.nom)) f.nom = id.replace(/^B\d+C\d+_(Unique_)?/i, '').replace(/_/g, ' ') + ' (nom à venir)';
  if (f.desc && /^PH_/.test(f.desc)) f.desc = null;
  if (f.court && /^PH_/.test(f.court)) f.court = null;
  for (const k of Object.keys(f)) if (f[k] == null || (Array.isArray(f[k]) && !f[k].length)) delete f[k];
  return f;
}
const pct = v => (v > 0 ? '+' : '') + num(Math.round(v * 1000) / 10, 1) + ' %';   // virgule française
const num = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
// Écartés : objets coupés par Funcom (« XX_ »), armes de PNJ, textes encore en clé brute.
// Objets présents dans les fichiers mais qui n'existeront pas en jeu (erreur de Funcom, confirmée
// par un joueur du serveur de test le 2026-11-30) : écartés de la page.
const RETIRES = new Set(['OrnithopterTransportHullFront_Insulated_6']);
const ecarte = id => { const n = txt(B[id]?.StaticData?.Name) || ''; return RETIRES.has(id) || /^XX_/i.test(n) || /^[A-Z0-9_]+_NAME$/.test(n) || /NPC|Bruiser/i.test(id); };
const nouvObjets = Object.keys(B).filter(k => (!(k in BL) || debloquesParLaMaj.has(k)) && !ecarte(k));
const deja = new Set();   // objets déjà rangés dans une section
const prendre = ids => ids.filter(id => !deja.has(id) && deja.add(id));

// ══ Sections ═════════════════════════════════════════════════════════════════
const sections = [];

// ── Talents de métiers ───────────────────────────────────────────────────────
{
  const PISTES = { Combat: 'Combat', Sabotage: 'Sabotage', Exploration: 'Exploration', Gathering: 'Récolte', Crafting: 'Fabrication' };   // ordre et noms de la page Métiers
  const groupes = [];
  for (const [cle, fr] of Object.entries(PISTES)) {
    const rel = `Dune/Systems/Specialization/DA_${cle}Track.json`;
    const entrees = j => { const t = (lire(j, rel) || []).find(o => o.Type === 'CharacterSpecializationTrack'); return JSON.stringify(t?.Properties || {}).match(/\{"m_UniqueIdentifier":"[^"]+","m_Level":\d+,"m_Cost":\d+,"m_Keystone":\{"ObjectName":"[^"]+","ObjectPath":"[^"]+"\}\}/g) || []; };
    const avant = new Set(entrees(LIVE).map(s => JSON.parse(s).m_UniqueIdentifier));
    const items = []; const parTalent = new Map();
    for (const s of entrees(PTC)) {
      const e = JSON.parse(s);
      if (avant.has(e.m_UniqueIdentifier)) continue;
      // Un même talent revient à plusieurs niveaux de la piste : ce sont des RANGS, cumulables.
      if (parTalent.has(e.m_Keystone.ObjectPath)) { const t = parTalent.get(e.m_Keystone.ObjectPath); t.rangs.push([e.m_Level, e.m_Cost]); continue; }
      const da = e.m_Keystone.ObjectPath.replace('/Game/', '').replace(/\.\d+$/, '');
      const ks = (lire(PTC, da + '.json') || []).find(o => /Keystone/.test(o.Type))?.Properties || {};
      const guiP = ks.m_GUIData?.AssetPathName?.replace('/Game/', '').split('.')[0];
      const gui = guiP ? lire(PTC, guiP + '.json') || [] : [];
      const g = gui.find(o => /KeystoneGUIData$/.test(o.Type))?.Properties || {};
      const attrs = gui.find(o => /AttributeModGUIData$/.test(o.Type))?.Properties?.m_Attributes || [];
      // Autant d'attributs affichés que de libellés : au-delà, ce sont des modificateurs
      // internes (le jeu n'en montre pas plus dans son infobulle).
      const mods = (ks.Modifiers || []).slice(0, Math.max(attrs.length, 1));
      const stats = mods.map((m, i) => {
        const a = attrs[i] || attrs[0] || {};
        const v = m.Value * (a.m_bInvertSign ? -1 : 1) - (a.m_bShouldSubtractOne ? 1 : 0);
        return [txt(a.m_Name) || m.Attribute?.AttributeName, a.m_bIsPercentage ? pct(v) : num(v, 2)];
      });
      const icone = g.m_Icon?.AssetPathName || g.m_IconTexture?.AssetPathName;
      if (icone) TEXTURES.add(icone);
      const t = {
        id: e.m_UniqueIdentifier, nom: txt(g.m_Name) || path.basename(da), desc: txt(g.m_Description),
        niveau: e.m_Level, cout: e.m_Cost, stats, rangs: [[e.m_Level, e.m_Cost]],
        img: icone ? 'img/' + icone.split('.').pop() + '.webp' : undefined,
      };
      parTalent.set(e.m_Keystone.ObjectPath, t); items.push(t);
    }
    for (const t of items) if (t.rangs.length < 2) delete t.rangs;
    items.sort((a, b) => a.niveau - b.niveau);
    if (items.length) groupes.push({ titre: fr, items });
  }
  sections.push({ id: 'talents', titre: 'Talents de métiers', intro: 'Nouveaux talents des cinq pistes de spécialisation (page Métiers), avec le niveau de piste requis et leur coût en épice. L\'arbre montre où ils s\'insèrent parmi les talents actuels.', groupes, extra: { arbre: arbreTalents(groupes) } });
}

// Arbre de progression : TOUS les paliers de chaque piste côté test, les nouveaux marqués,
// pour voir où ils s'insèrent (même présentation que la page Métiers, mêmes noms de pistes).
// Valeur affichée calculée comme tools/build_metiers_from_datamine.js (ce que montre le jeu).
function arbreTalents(groupes) {
  const ficheDe = new Map();   // « piste@niveau » de chaque rang → id de la fiche
  for (const g of groupes) for (const t of g.items) for (const [niv] of (t.rangs || [[t.niveau]])) ficheDe.set(g.titre + '@' + niv, t.id);
  const ORDRE = [['Combat', 'Combat'], ['Sabotage', 'Sabotage'], ['Exploration', 'Exploration'], ['Gathering', 'Récolte'], ['Crafting', 'Fabrication']];
  const affiche = (v, f = {}) => {
    if (typeof v !== 'number') return null;
    if (f.m_bShouldSubtractOne) v -= 1;
    v *= (f.m_ValueMultiplier ?? 1);
    if (f.m_bIsPercentage) v *= 100;
    if (f.m_bInvertSign) v = -v;
    v = Math.round(v * 100) / 100;
    return (v > 0 ? '+' : '') + num(v, 2) + (f.m_bIsPercentage ? ' %' : '');
  };
  const pistes = [];
  for (const [cle, fr] of ORDRE) {
    const piste = r => ((lire(r, `Dune/Systems/Specialization/DA_${cle}Track.json`) || []).find(o => o.Type === 'CharacterSpecializationTrack')?.Properties?.m_Keystones || []);
    const live = piste(LIVE), test = piste(PTC);
    const avant = new Set(live.map(k => k.m_UniqueIdentifier));
    const paliers = test.slice().sort((a, b) => a.m_Level - b.m_Level).map(k => {
      const da = (k.m_Keystone?.ObjectPath || '').replace('/Game/', '').replace(/\.\d+$/, '');
      const ksObj = (lire(PTC, da + '.json') || []).find(o => /Keystone/.test(o.Type)) || {};
      const ks = ksObj.Properties || {};
      const gp = ks.m_GUIData?.AssetPathName?.replace('/Game/', '').split('.')[0];
      const gui = gp ? lire(PTC, gp + '.json') || [] : [];
      const g = gui.find(o => /KeystoneGUIData$/.test(o.Type))?.Properties || {};
      const ext = gui.find(o => /AttributeModGUIData|GenericValueListGUIData/.test(o.Type));
      let val = null;
      if (ksObj.Type === 'CharacterSpecializationAddSkillPointsKeystone') val = '+' + ks.m_PointsToAdd + ' pt' + (ks.m_PointsToAdd > 1 ? 's' : '') + ' de compétence';
      else if (ext && /GenericValueList/.test(ext.Type)) { const vd = (ext.Properties?.m_ValuesData || [])[0]; if (vd?.m_bUseCustomValue) val = affiche(vd.m_Value, { m_bIsPercentage: vd.m_bIsPercentage }); }
      else if (ksObj.Type === 'CharacterSpecializationAttributeModKeystone') val = affiche(ks.Modifiers?.[0]?.Value, ext?.Properties?.m_Attributes?.[0]);
      const nouveau = !avant.has(k.m_UniqueIdentifier);
      const p = { niv: k.m_Level, cout: k.m_Cost, nom: txt(g.m_Name) || path.basename(da), desc: txt(g.m_Description) || '' };
      if (val) p.val = val;
      if (nouveau) { p.nouveau = true; const f = ficheDe.get(fr + '@' + k.m_Level); if (f) p.fiche = f; }
      return p;
    });
    const somme = l => l.reduce((n, k) => n + (k.m_Cost || 0), 0);
    pistes.push({ nom: fr, avant: { n: live.length, cout: somme(live) }, apres: { n: test.length, cout: somme(test) }, paliers });
  }
  // XP de piste rapportée par une mission du Landsraad (bonus quotidien), live → test.
  const xpMission = r => {
    const out = {};
    for (const [id, row] of Object.entries(rows(r, 'Dune/Systems/Landsraad/DT_LandsraadContractsDailyBonus.json'))) {
      const m = /^Combat(Bonus\w+)$/.exec(id); const a = row?.m_DedicatedServerBonusRewardData?.m_SpecializationXP?.[0]?.Amount;
      if (m && a != null) out[m[1]] = a;
    }
    return out;
  };
  return { pistes, xpMission: { avant: xpMission(LIVE), apres: xpMission(PTC) } };
}

// ── Véhicules ────────────────────────────────────────────────────────────────
{
  const MODELES = [
    [/^Buggy/i, 'Buggy'], [/^Sandbike/i, 'Moto des sables'], [/^OrnithopterLight/i, 'Ornithoptère éclaireur'],
    [/^OrnithopterMedium/i, "Ornithoptère d'assaut"], [/^OrnithopterTransport/i, 'Ornithoptère de transport'],
    [/^Treadwheel/i, 'Roue tout-terrain'], [/^Sandcrawler/i, 'Moissonneuse'], [/WaterContainer/i, 'Conteneur d\'eau'],
    [/Augment_Vehicle/i, 'Augments de véhicule'],
  ];
  const modules = {};
  for (const rel of lister(PTC, 'Dune/Systems/Vehicles/Modules')) Object.assign(modules, rows(PTC, rel));
  const power = rows(PTC, 'Dune/Systems/Vehicles/DT_VehiclePowerModules.json');
  // Les réservoirs d'eau des véhicules sont rangés par le jeu dans sa table d'ARMES (module à
  // équiper) : on les attrape ici par leur nom, avant la section Armes.
  const ids = prendre(nouvObjets.filter(id => /Items\.Holsters\.Deployables\.VehicleBase|Augment_Vehicle|WaterContainer|WaterStorage/i.test((B[id]?.StaticData?.ItemTags || []).join(' ') + ' ' + id)));
  const parModele = new Map();
  for (const id of ids) {
    const m = (MODELES.find(([re]) => re.test(id)) || [null, 'Autres'])[1];
    const mod = modules[id] || {};
    const sd = mod.m_StaticData || {};
    const stats = [];
    if (mod.m_DurabilityStats?.MaxDurability) stats.push(['Durabilité', num(mod.m_DurabilityStats.MaxDurability)]);
    if (sd.m_AssemblyHitpoints && sd.m_AssemblyHitpoints !== 100) stats.push(['Points de structure', num(sd.m_AssemblyHitpoints)]);
    if (sd.NumInventorySlots) stats.push(['Emplacements', sd.NumInventorySlots]);
    if (sd.m_MaxInventoryVolume && sd.m_MaxInventoryVolume !== 100) stats.push(['Volume', num(sd.m_MaxInventoryVolume)]);
    if (sd.m_WaterCapacity) stats.push(["Capacité d'eau", num(sd.m_WaterCapacity)]);
    const p = power[id];
    if (p) for (const [k, v] of Object.entries(p)) if (typeof v === 'number' && v) stats.push([k.replace(/^m_/, '').replace(/([a-z])([A-Z])/g, '$1 $2'), num(v, 2)]);
    const f = fiche(id, { stats });
    const mp = mod.m_SkeletalMesh?.AssetPathName || mod.m_StaticMesh?.AssetPathName;
    if (mp && /\/SM_/.test(mp)) { const n = mp.split('.').pop(); MESHES.set(mp.split('.')[0] + '.' + n, n); f.modele = 'models/' + n + '.glb'; }
    if (!parModele.has(m)) parModele.set(m, []);
    parModele.get(m).push(f);
  }
  const groupes = [...parModele].map(([titre, items]) => ({ titre, items: items.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')) }));
  sections.push({ id: 'vehicules', titre: 'Véhicules', intro: 'Pièces de palier 7 en chromium, générateurs « démarrage à froid » pour le froid polaire, carrosseries isolées, réservoirs d\'eau et augments de véhicule.', groupes });
}

// ── Armes ────────────────────────────────────────────────────────────────────
{
  const W = rows(PTC, 'Dune/Systems/Items/DT_ItemTableWeapons.json');
  const WL = rows(LIVE, 'Dune/Systems/Items/DT_ItemTableWeapons.json');
  const ids = prendre(Object.keys(W).filter(k => !(k in WL) && !/_NPC|NPC_|Generator|Mining|Vehicle/i.test(k)));
  const melee = [], dist = [];
  for (const id of ids) {
    const f = fiche(id);   // stats d'arme : statsObjet()
    const tags = (B[id]?.StaticData?.ItemTags || []).join(' ');
    (/Melee/i.test(tags) ? melee : dist).push(f);
  }
  const outils = prendre(nouvObjets.filter(id => /Items\.Holsters\.Tools|MiningTool/i.test((B[id]?.StaticData?.ItemTags || []).join(' ') + ' ' + id))).map(id => fiche(id));
  sections.push({ id: 'armes', titre: 'Armes & outils', intro: 'Armes uniques de la Fosse Polaire et nouveaux outils. Stats de base de la carcasse, hors augments et qualité.', groupes: [
    { titre: 'Armes à distance', items: dist }, { titre: 'Armes de mêlée', items: melee }, { titre: 'Outils', items: outils },
  ].filter(g => g.items.length) });
}

// ── Armures & tenues ─────────────────────────────────────────────────────────
{
  const A = rows(PTC, 'Dune/Systems/Items/DT_ArmorItemTable.json');
  const H = rows(PTC, 'Dune/Systems/Items/DT_ClothingHydrationItemTable.json');
  const ids = prendre(nouvObjets.filter(id => A[id] || H[id] || /Items\.Clothes/.test((B[id]?.StaticData?.ItemTags || []).join(' '))));
  const sets = new Map();
  for (const id of ids) {
    const set = id.replace(/_(Top|Bottom|Boots|Shoes|Gloves|Helmet|Mask|Shell|Top\d|Helmet\d)$/i, '').replace(/\d$/, '');
    if (!sets.has(set)) sets.set(set, []);
    sets.get(set).push(fiche(id));   // stats d'armure : statsObjet()
  }
  const groupes = [...sets].map(([k, items]) => {
    const n = items[0].nom; const titre = items.length > 1 ? (items.find(i => /Top|Torse|Haut/i.test(i.id))?.nom || n) : n;
    return { titre: titre.replace(/^(Haut|Torse|Bottes|Gants|Casque|Masque) d[e'u]s? ?/i, ''), cle: k, items };
  });
  sections.push({ id: 'armures', titre: 'Armures & tenues', intro: 'Tenues isolées et cryogéniques pour résister au froid, distilles adaptés, armures uniques. La résistance au froid est la nouveauté clé.', groupes });
}

// ── Augments ─────────────────────────────────────────────────────────────────
{
  const AU = rows(PTC, 'Dune/Systems/Items/DT_ItemTable_Augments.json');
  const ids = prendre(nouvObjets.filter(id => AU[id] || /Augment/i.test(id)));
  const g = new Map();
  for (const id of ids) {
    const f = fiche(id);
    const t = f.augment?.famille || (/Vehicle/i.test(id) ? 'Véhicules' : /Melee/i.test(id) ? 'Mêlée' : /Armor|Clothing/i.test(id) ? 'Armures & distilles' : /Utility|Tool/i.test(id) ? 'Utilitaires' : 'Armes à distance');
    if (!g.has(t)) g.set(t, []);
    g.get(t).push(f);
  }
  sections.push({ id: 'augments', titre: 'Augments', intro: 'Nouveaux augments de palier 6, dont la première série pour véhicules.', groupes: [...g].map(([titre, items]) => ({ titre, items })) });
}

// ── Construction & machines ──────────────────────────────────────────────────
{
  const groupes = [];
  const P = rows(PTC, 'Dune/Systems/Building/Data/CDT_PlaceableData.json');
  const machines = [], deco = [], dlc = [];
  for (const k of nouveaux('Dune/Systems/Building/Data/CDT_PlaceableData.json')) {
    const r = P[k];
    // Modules de véhicule posables (générateurs, réservoirs) : déjà dans la section Véhicules.
    if (/Generator_?PolarCap|WaterStorage|Locomotion|Vehicle/i.test(k)) continue;
    const racine = k.replace(/_?Placeable$/, '');
    const id = [racine + '_Patent', racine].find(x => B[x]) || k;
    prendre([id, racine, racine + '_Patent']);
    const stats = [];
    if (r.m_PowerProduction) stats.push(['Énergie produite', num(r.m_PowerProduction)]);
    if (r.m_PowerConsumption) stats.push(['Énergie consommée', num(r.m_PowerConsumption)]);
    if (r.m_WaterGenerationAmountPerUpdate && r.m_WaterGenerationRateInSecs) stats.push(['Eau / h', num(r.m_WaterGenerationAmountPerUpdate * 3600 / r.m_WaterGenerationRateInSecs)]);
    if (r.m_bCanStoreWater && r.m_WaterCapacity > 0) stats.push(["Capacité d'eau", num(r.m_WaterCapacity) + ' ml']);
    if (r.m_InventoryMaxItemVolume > 0) stats.push(['Volume de stockage', num(r.m_InventoryMaxItemVolume)]);
    // Classement AVANT d'ajouter l'emprise (sinon tout posable passerait pour une machine) ;
    // l'emprise ne vaut que pour les machines et rangements (demande de la guilde).
    const machine = !/^MTX_/i.test(k) && (r.m_PowerProduction > 0 || r.m_PowerConsumption > 0 || (r.m_WaterGenerationAmountPerUpdate > 0 && r.m_WaterGenerationRateInSecs > 0) || (r.m_bCanStoreWater && r.m_WaterCapacity > 0) || /Refinery|Fabricator|Generator|Cooler|Tower|Heater|Heatsource/i.test(k));
    const rangement = !machine && !/^MTX_/i.test(k) && (r.m_InventoryMaxItemVolume > 0 || /Container/i.test(k));
    const emp = machine || rangement ? emprise(r) : null;
    if (emp) stats.unshift(['Place au sol (l × L × H)', `${emp.blocs.join(' × ')} bloc${emp.blocs.some(n => n > 1) ? 's' : ''}`], ['Dimensions réelles', emp.m.map(v => num(v, 1)).join(' × ') + ' m']);
    const f = fiche(id, { stats, modele: meshPosable(r) });
    f.id = k;
    const prod = machine ? productionDe(k, r) : null;
    if (prod) f.production = prod;
    if (emp) f.emprise = emp.blocs.join('×');
    f.nom = txt(r.m_DisplayName) || f.nom;
    const d = txt(r.m_Description) || txt(r.m_LongDescription); if (d) f.desc = d;
    const ic = r.m_BuildableIcon?.AssetPathName; if (ic && !/WIPBadge/i.test(ic)) { TEXTURES.add(ic); f.img = 'img/' + ic.split('.').pop() + '.webp'; }
    if (!f.modele) delete f.modele;
    if (provisoire(f.nom) || /^NA_/.test(f.nom)) { f.provisoire = true; f.nom = /^NA_/.test(f.nom) ? f.nom.slice(3) : racine.replace(/^MTX_/, '').replace(/_/g, ' '); }
    (/^MTX_/i.test(k) ? dlc : machine ? machines : deco).push(f);
  }
  if (machines.length) groupes.push({ titre: 'Machines & utilitaires', items: machines });
  if (deco.length) groupes.push({ titre: 'Rangements & objets posables', items: deco });
  if (dlc.length) groupes.push({ titre: 'Décorations cosmétiques (boutique)', items: dlc });
  // Pièces de construction : par set.
  const sets = new Map();
  for (const rel of lister(PTC, 'Dune/Systems/Building/Data/BuildingData')) {
    const avant = rows(LIVE, rel), apres = rows(PTC, rel);
    for (const [k, r] of Object.entries(apres)) {
      if (k in avant) continue;
      const set = path.basename(rel, '.json').replace('DT_BuildingData_', '');
      const nm = txt(r.m_DisplayName || r.DisplayName || r.m_Name || r.Name) || nomObjet(k);
      const f = { id: k, nom: nm || k.replace(/^MTX_Env_PB_|^MTX_/, '').replace(/_/g, ' '), modele: mesh(r) };
      if (!nm) f.provisoire = true;
      // Icône des pièces : m_BuildableIcon (sauf le badge « WIP » de Funcom, pas une icône).
      const ic = r.m_BuildableIcon?.AssetPathName || r.m_Icon?.AssetPathName || r.Icon?.AssetPathName; if (ic && !/WIPBadge/i.test(ic)) { TEXTURES.add(ic); f.img = 'img/' + ic.split('.').pop() + '.webp'; }
      for (const x of Object.keys(f)) if (f[x] == null) delete f[x];
      if (!sets.has(set)) sets.set(set, []);
      sets.get(set).push(f);
    }
  }
  const SETS = { Harkonnen: 'Forteresse Harkonnen', MiniSets: 'Mini-sets', Atreides: 'Atréides', Choam: 'CHOAM' };
  for (const [s, items] of sets) groupes.push({ titre: 'Pièces — ' + (SETS[s] || s), items });
  const kits = prendre(nouvObjets.filter(id => /BuildingSet|Items\.BuildingSets/i.test(id + ' ' + (B[id]?.StaticData?.ItemTags || []).join(' ')))).map(id => fiche(id));
  if (kits.length) groupes.push({ titre: 'Kits de construction', items: kits });
  sections.push({ id: 'construction', titre: 'Construction & machines', intro: 'Machines du froid (générateur isotopique, super-refroidisseur…), pièces et décorations nouvelles. Les modèles 3D sont ceux du jeu, texturés par la même chaîne que le Constructeur de base.', groupes });
}

// ── Ressources & composants ──────────────────────────────────────────────────
{
  const ids = prendre(nouvObjets.filter(id => /Items\.(Resources|Components|Crafting|Refined)|Resource|Component|Bar$|Ingot/i.test((B[id]?.StaticData?.ItemTags || []).join(' ') + ' ' + id) && !/Schematic|Customization|Augment/i.test(id)));
  const items = ids.map(id => fiche(id));
  const RT = rows(PTC, 'DLC/B1C4/Systems/GlobalDistribution/DT_ResourceTypes_PolarCap.json');
  const presentes = Object.keys(RT).map(k => nomObjet(k) || k.replace(/([a-z])([A-Z])/g, '$1 $2'));
  sections.push({ id: 'ressources', titre: 'Ressources & composants', intro: 'Nouveaux matériaux et composants (fourrure de baleine bjondax, mousse cryo-isolante, graisse résistante au froid…).', groupes: [{ titre: 'Nouveaux objets', items }], extra: { presentes: [...new Set(presentes)].sort((a, b) => a.localeCompare(b, 'fr')) } });
}

// ── Landsraad & contrats ─────────────────────────────────────────────────────
{
  const D = rows(PTC, 'Dune/Systems/Landsraad/DT_LandsraadDecrees.json');
  const decrets = nouveaux('Dune/Systems/Landsraad/DT_LandsraadDecrees.json').map(k => {
    const r = D[k];
    const f = { id: k, nom: txt(r.Name || r.m_Name) || k, desc: txt(r.NarrativeText), stats: [] };
    const eff = txt(r.EffectText); if (eff) f.stats.push(['Effet', eff]);
    if (!f.stats.length) delete f.stats;
    return f;
  });
  const contrats = [];
  for (const rel of lister(PTC, 'Dune/Systems/Contracts/Collection/PolarCap')) {
    const j = lire(PTC, rel) || [];
    // Les champs du contrat sont imbriqués (structure de données du contrat) : recherche en profondeur.
    const prof = (o, k, n = 0) => { if (!o || typeof o !== 'object' || n > 6) return null; if (o[k] && typeof o[k] === 'object' && 'Key' in o[k]) return o[k]; for (const v of Object.values(o)) { const r = prof(v, k, n + 1); if (r) return r; } return null; };
    const cp = j.find(o => o.Type === 'ContractDataAsset')?.Properties || {};
    const c = { Title: prof(cp, 'Title'), Description: prof(cp, 'Description'), ShortDescription: prof(cp, 'ShortDescription') };
    // Objectifs : les sous-objets portent eux aussi un « Title » (« Aller au manoir Cairn… »).
    const etapes = j.filter(o => o.Type !== 'ContractDataAsset').map(o => txt(o.Properties?.Title)).filter(Boolean);
    const f = { id: path.basename(rel, '.json'), nom: txt(c.Title) || path.basename(rel, '.json'), desc: txt(c.Description) };
    const donneur = txt(c.ShortDescription); if (donneur) f.court = 'Donneur : ' + donneur;
    if (etapes.length) f.etapes = [...new Set(etapes)].slice(0, 8);
    contrats.push(f);
  }
  const objetsContrat = prendre(nouvObjets.filter(id => /^Contract_/i.test(id) && !/Schematic|Recipe/.test(id))).map(id => fiche(id));
  sections.push({ id: 'landsraad', titre: 'Landsraad & contrats', intro: 'Nouveaux décrets du Landsraad et contrats propres à la Fosse Polaire.', groupes: [
    { titre: 'Décrets', items: decrets }, { titre: 'Contrats de la Fosse Polaire', items: contrats }, { titre: 'Objets de contrat', items: objetsContrat },
  ].filter(g => g.items.length) });
}

// ── Donjons & butin ──────────────────────────────────────────────────────────
{
  const groupes = [];
  const parLieu = new Map();
  for (const rel of lister(PTC, 'Dune/Systems/LootTables')) {
    if (lire(LIVE, rel)) continue;   // tables nouvelles seulement
    const lieu = libelleTable(rel);
    if (!/Donjon|Gouffre|Boss|Trésors/.test(lieu)) continue;
    if (!parLieu.has(lieu)) parLieu.set(lieu, new Set());
    for (const r of Object.values(rows(PTC, rel))) { const id = r?.ItemTemplateId?.Name; if (id && id !== 'None') parLieu.get(lieu).add(id); }
  }
  for (const [lieu, ids] of parLieu) {
    const items = [...ids].map(id => { const base = id.replace(/_Schematic$/, ''); const f = fiche(base); if (id !== base) f.plan = true; f.butin = undefined; delete f.butin; return f; })
      .filter(f => f.nom && f.nom !== f.id).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    if (items.length) groupes.push({ titre: lieu, items: items.slice(0, 80) });
  }
  sections.push({ id: 'donjons', titre: 'Donjons & butin', intro: 'Ce que lâchent le donjon The Facility, le gouffre de La Crevasse (The Pit, une zone ouverte et non un donjon), le boss élite Emersyn et les trésors enfouis de la Fosse Polaire. Un objet marqué « plan » se trouve sous forme de schéma.', groupes });
}

// ── Divers (le reste des objets nouveaux, hors personnalisations) ────────────
{
  const reste = nouvObjets.filter(id => !deja.has(id) && !/_Schematic$|Customization|Dye|Swatch|Emote|_MTX|Skin/i.test(id) && txt(B[id]?.StaticData?.Name));
  const items = prendre(reste).map(id => fiche(id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  sections.push({ id: 'divers', titre: 'Consommables & divers', intro: 'Tous les autres objets nouveaux : consommables, équipement, objets de quête.', groupes: [{ titre: 'Objets', items }] });
}

// ══ Marchands (2026-11-29) ════════════════════════════════════════════════════
// PNJ marchand → table de vente. Le lien n'est pas dans la config du PNJ (il passe par son
// dialogue), on le tient donc ici : le PNJ « Chingo » (CDT_NPCConfigs vp7ek, posé par
// BP_AiSpawnLocation_Chingo_IceVendor à Port-Glace) s'appelle Xingow dans ses dialogues
// (DIALOGUE/CHAT_NAME_PWNEV, animations chingo_pwnev) ; son nom de PNJ n'a pas de traduction.
// Prix : pour une monnaie-objet (« Ice » = glace traitée, DT_Currencies), le chiffre de
// PercentToApplyOnBaseItemPrice est la quantité demandée ; pour les Solaris c'est un multiple du
// prix de base (non utilisé ici). Stock 0 = sans limite affichée.
const MARCHANDS = [{ pnj: 'vp7ek', nom: 'Xingow', table: 'B1C4_PolarCap_Ice_Vendor' }];
const marchands = (() => {
  const V = rows(PTC, 'Dune/Systems/Trading/DT_VendorTable.json'), MON = rows(PTC, 'Dune/Systems/Currency/DT_Currencies.json');
  const monnaieDe = n => { const it = MON[n]?.ItemCurrency?.Name; return it && it !== 'None' && B[it] ? { id: it, nom: nomObjet(it) } : { id: null, nom: n }; };
  const out = [];
  for (const m of MARCHANDS) {
    const t = V[m.table]; if (!t) continue;
    const articles = [];
    for (const x of t.SpecificItemsThatPlayerCanBuy || []) for (const q of x.Value?.DataPerQualityLevel || []) {
      const mo = monnaieDe(q.Value?.Currency?.Name);
      if (!mo.id) continue;                           // Solaris : multiple d'un prix de base, pas un prix
      articles.push({ id: x.Key.Name, nom: nomObjet(x.Key.Name) || x.Key.Name, q: +q.Key || undefined, prix: q.Value.PercentToApplyOnBaseItemPrice, monnaie: mo.id, stock: q.Value.StockAmount || undefined });
    }
    if (articles.length) out.push({ nom: m.nom, articles });
  }
  return out;
})();

// ══ Carte ════════════════════════════════════════════════════════════════════
const ILLUSTRATIONS = new Set();
const carte = (() => {
  const fs_ = lire(PTC, 'Dune/Maps/Arrakis/PolarCap_1/DataTables/DA_PolarCap_1_FullscreenMapData.json') || [];
  const w = fs_.find(o => o.Properties?.m_MapWorldLevelData)?.Properties.m_MapWorldLevelData;
  if (!w) return null;
  const E = Math.abs(w.Extents.Y - w.Extents.X) / 2, cx = w.Center.X, cy = w.Center.Y;
  // Acteurs-marqueurs de tous les niveaux extraits, indexés par GUID.
  const acteurs = new Map();
  // Zones où le jeu interdit de construire (DuneBlockBuildablesVolume, 2026-11-28) : une console
  // ni une extension de zone ne peut les toucher (« Too close to a No Building Zone »). Volume =
  // brosse (BodySetup, cube ±100 en général) × RelativeScale3D, tourné du lacet, posé à
  // RelativeLocation ; on garde son emprise au sol (enveloppe convexe), en coordonnées de carte 0-1.
  const zonesInterdites = [];
  const enveloppe = pts => {
    pts = [...new Map(pts.map(p => [p.join(), p])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const croix = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const bas = [], haut = [];
    for (const p of pts) { while (bas.length > 1 && croix(bas.at(-2), bas.at(-1), p) <= 0) bas.pop(); bas.push(p); }
    for (const p of pts.slice().reverse()) { while (haut.length > 1 && croix(haut.at(-2), haut.at(-1), p) <= 0) haut.pop(); haut.push(p); }
    return bas.slice(0, -1).concat(haut.slice(0, -1));
  };
  // Sources de chaleur (2026-11-29) : `HeatSourceVolume` = zone où le froid ne mord pas (surtout
  // des intérieurs : manoir de Bewt, bases des convoyeurs, grottes), même emprise que ci-dessus ;
  // feux = acteurs `BP_FireZone_*` (feux de camp, braseros), position de leur composant racine.
  const abrisChauds = [], feux = [], comptoirs = [], pnjPoses = new Map();
  const norm2 = (X, Y) => [+((X - cx + E) / (2 * E)).toFixed(4), +((Y - cy + E) / (2 * E)).toFixed(4)];
  for (const rel of lister(PTC, 'Dune/Maps/Arrakis/PolarCap_1/SubLevels')) {
    const L = lire(PTC, rel); if (!Array.isArray(L)) continue;
    const objs = new Map(L.map(o => [o.Name, o]));
    // Les noms de composant (BrushComponent0, DefaultSceneRoot) se répètent d'un acteur à l'autre :
    // on prend celui dont le parent est CET acteur.
    const racine = v => {
      const cn = v.Properties?.RootComponent?.ObjectName?.split("'")[1]?.split('.').pop();
      return { cn, comp: L.find(o => o.Name === cn && String(o.Outer?.ObjectName || '').endsWith('.' + v.Name + "'")) };
    };
    for (const v of L) {
      if (/^BP_FireZone_/.test(v.Type)) {
        const loc = racine(v).comp?.Properties?.RelativeLocation;
        if (loc) feux.push(norm2(loc.X, loc.Y));
        continue;
      }
      if (v.Type !== 'DuneBlockBuildablesVolume' && v.Type !== 'HeatSourceVolume') continue;
      const { cn, comp } = racine(v);
      const cp = comp?.Properties; if (!cp) continue;
      const loc = cp.RelativeLocation || { X: 0, Y: 0 }, sc = cp.RelativeScale3D || { X: 1, Y: 1 };
      const lacet = (cp.RelativeRotation?.Yaw || 0) * Math.PI / 180, c = Math.cos(lacet), s = Math.sin(lacet);
      const corps = L.find(o => o.Type === 'BodySetup' && String(o.Outer?.ObjectName || '').endsWith('.' + v.Name + '.' + cn + "'"));
      let sommets = (corps?.Properties?.AggGeom?.ConvexElems || []).flatMap(e => e.VertexData || []);
      if (!sommets.length) sommets = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([X, Y]) => ({ X: X * 100, Y: Y * 100 }));
      const poly = enveloppe(sommets.map(q => {
        const x = q.X * sc.X, y = q.Y * sc.Y;
        return norm2(loc.X + x * c - y * s, loc.Y + x * s + y * c);
      }));
      if (poly.length >= 3) (v.Type === 'HeatSourceVolume' ? abrisChauds : zonesInterdites).push(poly);
    }
    for (const o of L) {
      const p = o.Properties || {};
      // Comptoir commercial (« Port-Glace ») : marqueur sans GUID, absent de DT_StaticLocationData.
      if (o.Type === 'DuneStaticMarkerActor' && /TadingPost|TradingPost/.test(p.m_ConfigurationAsset?.AssetPathName || '')) {
        const loc = racine(o).comp?.Properties?.RelativeLocation;
        if (loc) comptoirs.push({ nom: txt(p.m_DisplayName), loc, config: p.m_ConfigurationAsset.AssetPathName });
        continue;
      }
      if (o.Type === 'BP_AiSpawnLocation_C' && p.NPCType?.RowName) {
        const loc = racine(o).comp?.Properties?.RelativeLocation;
        if (loc) pnjPoses.set(p.NPCType.RowName, loc);
        continue;
      }
      if (o.Type !== 'DuneStaticMarkerActor' || !p.m_Guid) continue;
      const rc = p.RootComponent?.ObjectName?.split("'")[1]?.split('.').pop();
      const loc = rc && objs.get(rc)?.Properties?.RelativeLocation;
      acteurs.set(String(p.m_Guid).replace(/-/g, ''), { nom: txt(p.m_DisplayName), loc, config: p.m_ConfigurationAsset?.AssetPathName });
    }
  }
  const TYPES = {
    Cave: ['Grotte', 'grotte'], Base: ['Avant-poste', 'base'], ScrapYard: ['Casse', 'casse'], IceQuarry: ['Carrière de glace', 'carriere'],
    WatershipperMansion: ['Manoir des convoyeurs d\'eau', 'manoir'], BewtMansion: ['Manoir Bewt', 'manoir'], Shipwreck: ['Épave', 'epave'],
    TheFacility: ['Donjon « The Facility »', 'donjon'], ThePit: ['Gouffre « La Crevasse » (The Pit)', 'gouffre'],
  };
  const S = rows(PTC, 'Dune/Systems/FullscreenMap/Datatables/DT_StaticLocationData_PolarCap.json');
  // Icône de carte du jeu : acteur → sa configuration (StaticMarkers/…) → type de marqueur
  // affiché → CDT_FullscreenMapMarkers.m_IconTexture (la même icône qu'en jeu).
  const MARQUEURS = rows(PTC, 'Dune/Systems/FullscreenMap/Datatables/FullscreenMapMarkers/CDT_FullscreenMapMarkers.json');
  const iconeDe = config => {
    const rel = config && config.startsWith('/Game/') ? config.slice(6).split('.')[0] + '.json' : null;
    const type = rel && (lire(PTC, rel) || [])[0]?.Properties?.m_MarkerTypeDisplayed?.Name;
    const tex = type && MARQUEURS[type]?.m_IconTexture?.AssetPathName;
    if (!tex) return null;
    TEXTURES.add(tex);
    return 'img/' + tex.split('.').pop() + '.webp';
  };
  // Illustrations de lieu que le jeu possède (nouvelles avec Polar Cap) et butin déjà listé
  // dans la rubrique Donjons & butin (titre du groupe).
  const IMAGES = {
    TheFacility: '/Game/Dune/GUI/Textures/Menus/Gameplay/Map/MapLocationThumbnails/T_UI_OverlandImage_TheFacility_D.T_UI_OverlandImage_TheFacility_D',
  };
  const BUTIN = { TheFacility: 'Donjon « The Facility »', ThePit: 'Gouffre « La Crevasse » (The Pit)' };
  const BANNIERE = '/Game/DLC/B1C6/GUI/Textures/Icons/Gameplay/Map/MapLocationThumbnails/T_UI_OverlandImage_Polar_Cap_D.T_UI_OverlandImage_Polar_Cap_D';
  for (const t of [...Object.values(IMAGES), BANNIERE]) ILLUSTRATIONS.add(t);
  const lieux = []; const vus = new Set();
  for (const [gid, r] of Object.entries(S)) {
    const a = acteurs.get(gid); if (!a?.loc) continue;
    const t = (r.m_StaticLocationTags?.[0] || '').split('.').pop();
    const [typeFR, cat] = TYPES[t] || ['Lieu', 'base'];
    const x = (a.loc.X - cx + E) / (2 * E), y = (a.loc.Y - cy + E) / (2 * E);
    const cle = (a.nom || t) + '@' + Math.round(x * 1000) + ',' + Math.round(y * 1000);
    if (vus.has(cle)) continue; vus.add(cle);
    // Case de la grille du site : colonnes 1-10 d'ouest en est, lignes A-J du haut en bas.
    const kase = 'ABCDEFGHIJ'[Math.min(9, Math.floor(y * 10))] + (Math.min(9, Math.floor(x * 10)) + 1);
    const l = { nom: a.nom || typeFR, type: typeFR, cat, x: +x.toFixed(4), y: +y.toFixed(4), z: Math.round(a.loc.Z / 100), case: kase };
    const ic = iconeDe(a.config); if (ic) l.icone = ic;
    if (IMAGES[t]) l.image = 'img/' + IMAGES[t].split('.').pop() + '.webp';
    if (BUTIN[t]) l.butin = BUTIN[t];
    lieux.push(l);
  }
  for (const a of comptoirs) {
    const x = (a.loc.X - cx + E) / (2 * E), y = (a.loc.Y - cy + E) / (2 * E);
    const l = { nom: a.nom || 'Comptoir commercial', type: 'Comptoir commercial', cat: 'comptoir', x: +x.toFixed(4), y: +y.toFixed(4), z: Math.round(a.loc.Z / 100),
      case: 'ABCDEFGHIJ'[Math.min(9, Math.floor(y * 10))] + (Math.min(9, Math.floor(x * 10)) + 1) };
    const ic = iconeDe(a.config); if (ic) l.icone = ic;
    // Marchands postés à moins de 60 m du marqueur (MARCHANDS : PNJ → table de vente).
    const ici = MARCHANDS.filter(m => { const q = pnjPoses.get(m.pnj); return q && Math.hypot(q.X - a.loc.X, q.Y - a.loc.Y) < 6000; }).map(m => m.nom);
    if (ici.length) l.marchands = ici;
    lieux.push(l);
  }
  // Part de la carte couverte (grille de 400 × 400 points, test point-dans-polygone convexe).
  const dedans = (p, x, y) => p.every((a, i) => { const b = p[(i + 1) % p.length]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });
  let couverts = 0;
  for (let i = 0; i < 400; i++) for (let j = 0; j < 400; j++) { const x = (i + 0.5) / 400, y = (j + 0.5) / 400; if (zonesInterdites.some(p => dedans(p, x, y))) couverts++; }
  // Fond : rendu « façon jeu » (tools/build_carte_jeu.py, 2026-12-03), 4 096 px ; l'ancien relief
  // coloré par le seul masque de biomes était img/carte.jpg (2 048 px).
  return { cote_m: Math.round(E * 2 / 100), fond: 'img/carte_jeu.jpg', lieux,
    zones_interdites: zonesInterdites, part_interdite: Math.round(couverts / 1600), chaleur: { abris: abrisChauds, feux }, banniere: 'img/' + BANNIERE.split('.').pop() + '.webp',
    note: 'Fond : la carte du jeu recomposée (ses quatre sols : mousse, roche, givre, sable), éclairée par le relief du terrain, avec des courbes de niveau tous les 10 m (4 km de côté, 1 m par pixel). Orientation calée sur les lieux ; le nord du jeu reste à confirmer en jeu.' };   // img/carte.jpg : tools/build_carte_relief.js
})();

// ══ Cartes de densité (2026-11-29) ═══════════════════════════════════════════
// Le client n'a pas la position des gisements (le serveur les tire au démarrage du monde), mais il a
// la carte de densité de chaque ressource sur Polar Cap (`HeatmapTool/Baking/PolarCap_1_*`,
// `HeatMapData` 1024², même cadrage que la carte : vérifié en superposant le froid au bord de la
// calotte) et une carte du FROID. Format : palette (`m_PaletteColors`, valeur 0-255) + indices de
// `m_PaletteBitDepth` bits rangés par mots de 32 bits (32 / profondeur indices par mot, bits de
// poids faible d'abord). Une carte vide (titane, stravidium, jasmium, carbone) n'a pas d'indices ;
// fer et aluminium en ont mais tout à zéro : ressources absentes de la carte.
// Sortie : img/densite/<clé>.png 512², une couleur, opacité = densité.
const DENSITES = [
  ['Coldness', 'froid', 'Froid', null, [120, 190, 255]],
  ['Copper', 'cuivre', null, 'AzuriteOre', [70, 150, 240]], ['Stone', 'granit', null, 'Stone', [200, 200, 200]],
  ['Basalt', 'basalte', null, 'Basalt', [150, 150, 170]], ['Erythrite', 'erythrite', null, 'ErythriteCrystal', [240, 90, 160]],
  ['Scrap', 'ferraille', null, 'ScrapMetal', [190, 170, 120]], ['Fuel', 'carburant', null, 'Oil', [250, 200, 60]],
  ['SalvagedPlastic', 'plastique', null, 'SalvagedPlastic', [90, 220, 220]], ['CoreFragment', 'chromium', null, 'ChromiumMass', [160, 120, 255]],
  ['Fiber', 'fibre', 'Fibre végétale (buissons)', 'PlantFiber', [110, 220, 90]], ['Cistanche', 'rosee', 'Rosée (plantes)', 'Dew', [90, 160, 255]],
  ['BuriedTreasure', 'tresors', 'Trésors enfouis', null, [255, 215, 90]],
];
function pngRGBA(w, h, rgba) {
  const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = b => { let x = 0xffffffff; for (const v of b) x = T[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const bloc = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const brut = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) rgba.copy(brut, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', zlib.deflateSync(brut, { level: 9 })), bloc('IEND', Buffer.alloc(0))]);
}
const densites = (() => {
  const out = [];
  fs.mkdirSync(path.join(OUT, 'img', 'densite'), { recursive: true });
  for (const [nomHm, cle, libelle, objet, [r, g, b]] of DENSITES) {
    const P = (lire(PTC, `Dune/Tools/HeatmapTool/Baking/PolarCap_1_${nomHm}/BP_PolarCap_1_${nomHm}_HeatMap.json`) || [])[0]?.Properties;
    const pk = P?.m_PackedColorIndices; if (!pk?.length) continue;
    const W = P.m_SizeX, H = P.m_SizeY, bd = P.m_PaletteBitDepth, pal = P.m_PaletteColors || [];
    const parMot = Math.floor(32 / bd), masque = (1 << bd) - 1;
    const val = i => pal[((pk[Math.floor(i / parMot)] >>> 0) >>> ((i % parMot) * bd)) & masque] || 0;
    const w = W / 2, h = H / 2, v = new Uint8Array(w * h); let max = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {   // réduction 2× par le maximum (on ne perd pas un petit filon)
      const m = Math.max(val(2 * y * W + 2 * x), val(2 * y * W + 2 * x + 1), val((2 * y + 1) * W + 2 * x), val((2 * y + 1) * W + 2 * x + 1));
      v[y * w + x] = m; if (m > max) max = m;
    }
    if (!max) continue;   // tout à zéro : absente de la carte
    const rgba = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const t = v[i] / max;
      rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b;
      rgba[i * 4 + 3] = cle === 'froid' ? Math.round(30 + 190 * t) : (v[i] ? Math.round(45 + 145 * t) : 0);
    }
    const img = `img/densite/${cle}.png`;
    fs.writeFileSync(path.join(OUT, img), pngRGBA(w, h, rgba));
    out.push({ cle, nom: libelle || nomObjet(objet) || cle, img, objet: objet || undefined, couleur: `rgb(${r},${g},${b})` });
  }
  return out;
})();
if (carte) carte.densites = densites;

// ══ Filière du froid ═════════════════════════════════════════════════════════
// Graphe « d'où ça vient → en quoi ça se transforme → à quoi ça sert » des ressources propres
// à Polar Cap, tiré des données du jeu :
//   lieux        : tables de butin (butinDe) ramenées à des types de lieux de la carte ;
//                  glace brute = gisements du monde (BP_GlacialIce_*_Spawner) ;
//   transformation : recettes (raffineries) et recyclage (Recycling_Weighted_<débris>) ;
//   usage        : recettes qui consomment ces ressources, regroupées par rubrique de la page,
//                  et machines qui les brûlent (blueprints de posables qui les citent).
const filiere = (() => {
  const GRAINES = ['GlacialIce', 'Deuterium', 'ProcessedIce', 'IsotopeFuel', 'ChromiumScraps', 'ChromiumMass', 'ChromiumIngot',
    ...Array.from({ length: 9 }, (_, i) => 'PolarCapComponent' + (i + 1)), 'PolarCap_ChemicalPrecursor'].filter(id => B[id]);
  const graines = new Set(GRAINES);
  const noeuds = new Map(), liens = new Map();
  const noeud = (id, n) => { if (!noeuds.has(id)) noeuds.set(id, { id, ...n }); return noeuds.get(id); };
  // `via` : toutes les stations qui font cette transformation (le lingot de chromium sort de quatre
  // raffineries ; n'en garder qu'une laissait croire qu'il n'y en avait qu'une).
  const lien = (de, vers, via, n = 1) => {
    const k = de + '>' + vers; const l = liens.get(k) || liens.set(k, { de, vers, n: 0 }).get(k); l.n += n;
    for (const v of String(via || '').split(' / ').filter(Boolean)) { l.via = l.via || []; if (!l.via.includes(v)) l.via.push(v); }
  };
  for (const id of GRAINES) {
    const r = B[id]; noeud(id, { nom: nomObjet(id) || id, type: 'ressource', img: image(r) || undefined, fiche: id });
  }
  // Lieux : préfixe de la table de butin → type de lieu (même catégories que la carte).
  const LIEUX = [
    [/^Caves \//, 'grotte', 'Grottes'], [/^Shipwreck \//, 'epave', 'Épaves'], [/^IceQuarry \//, 'carriere', 'Carrières de glace'],
    [/^Base \//, 'base', 'Avant-postes'], [/^ScrapYard \//, 'casse', 'Casses'], [/^BewtManor \//, 'manoir', 'Manoir Bewt'],
    [/PolarGuard/, null, 'Garde polaire (ennemis)'], [/^Trésors enfouis$/, null, 'Trésors enfouis'],
    [/^Donjon « The Facility »$/, 'donjon', 'Donjon « The Facility »'], [/^Gouffre « La Crevasse » \(The Pit\)$/, 'gouffre', 'Gouffre « La Crevasse » (The Pit)'],
  ];
  for (const id of GRAINES) for (const lab of butinDe.get(id) || []) {
    const rec = /Recycling_Weighted_(\w+)/.exec(lab);
    if (rec && graines.has(rec[1])) { lien(rec[1], id, 'Recycleur'); continue; }
    const m = LIEUX.find(([re]) => re.test(lab));
    if (!m) continue;
    const lid = 'lieu:' + m[2];
    noeud(lid, { nom: m[2], type: 'lieu', cat: m[1] || undefined });
    lien(lid, id);
  }
  if (graines.has('GlacialIce') && lister(PTC, 'Dune/Systems/GlobalDistribution/Chapter4').some(f => /GlacialIce|PoorIce/.test(f))) {
    noeud('lieu:gisements', { nom: 'Gisements de glace', type: 'lieu', note: 'Blocs et murs de glace du monde, à récolter (buggy à tailleray)' });
    lien('lieu:gisements', 'GlacialIce');
  }
  // Recettes : transformation (sortie = ressource de la filière) ou usage (sortie = objet final).
  const rubriqueDe = new Map();
  for (const sct of sections) for (const g of sct.groupes) for (const f of g.items) if (!rubriqueDe.has(f.id)) rubriqueDe.set(f.id, sct);
  const usages = new Map();   // rubrique → Set(objets)
  for (const r of Object.values(RECETTES)) {
    const ings = (r?.Recipe?.IngredientsPerQuality?.[0]?.Ingredients || []).map(g => g.Key?.Name).filter(x => graines.has(x));
    if (!ings.length) continue;
    const via = (r.RequiredProductionTypes || []).map(x => station(x.Name)).join(' / ');
    for (const o of (r.Recipe.Outcome || []).map(x => x.Key?.Name)) {
      if (graines.has(o)) {
        for (const i of ings) if (i !== o) lien(i, o, via);
        // Ingrédients déjà connus du jeu (cellule de carburant…) : notés sur la ressource produite.
        const avec = (r.Recipe.IngredientsPerQuality[0].Ingredients || []).map(g => g.Key?.Name).filter(x => x && x !== 'None' && !graines.has(x)).map(x => nomObjet(x) || x);
        if (avec.length) { const n = noeuds.get(o); n.avec = [...new Set([...(n.avec || []), ...avec])]; }
        continue;
      }
      if (ecarte(o)) continue;   // objets coupés par Funcom (XX_CUT)
      // Rubrique d'usage : celle de l'objet sur la page, sauf les armes uniques lâchées en
      // donjon (rangées dans « Donjons & butin ») qu'on remet avec les armes.
      let sct = rubriqueDe.get(o) || rubriqueDe.get(o + '_Patent') || rubriqueDe.get(o + '_Placeable');
      if (/Items\.Holsters\.(Melee|Ranged)Weapons/.test((B[o]?.StaticData?.ItemTags || []).join(' '))) sct = sections.find(x => x.id === 'armes') || sct;
      const cle = 'usage:' + (sct ? sct.id : 'autres');
      noeud(cle, { nom: sct ? sct.titre : 'Autres objets', type: 'usage', rubrique: sct ? sct.id : undefined, objets: [] });
      if (!usages.has(cle)) usages.set(cle, new Set());
      usages.get(cle).add(o);
      for (const i of ings) lien(i, cle);
    }
  }
  for (const [cle, set] of usages) noeuds.get(cle).objets = [...set].map(id => rubriqueDe.has(id) ? id : rubriqueDe.has(id + '_Placeable') ? id + '_Placeable' : null).filter(Boolean).sort();
  // Machines qui consomment une ressource de la filière (carburant, liquide de refroidissement).
  for (const rel of lister(PTC, 'Dune/Systems/Building/Pieces')) {
    const txtBp = JSON.stringify(lire(PTC, rel) || '');
    const nomBp = path.basename(rel, '.json').replace(/^BP_/, '');
    const pos = POSABLES[nomBp];
    for (const id of GRAINES) if (txtBp.includes('"' + id + '"') && pos) {
      const cle = 'machine:' + nomBp;
      noeud(cle, { nom: txt(pos.m_DisplayName) || nomBp, type: 'machine', fiche: nomBp, img: pos.m_BuildableIcon?.AssetPathName ? 'img/' + pos.m_BuildableIcon.AssetPathName.split('.').pop() + '.webp' : undefined });
      lien(id, cle, 'combustible');
    }
  }
  // Ne garder que ce qui est relié.
  const relies = new Set([...liens.values()].flatMap(l => [l.de, l.vers]));
  return { noeuds: [...noeuds.values()].filter(n => relies.has(n.id)), liens: [...liens.values()] };
})();

// ══ Atelier : de quoi fabriquer chaque objet de la page, jusqu'aux ressources brutes ══════════
// Demande de la guilde (2026-11-28, « panier de craft ») : la page additionne ce qu'il faut pour
// une liste d'objets. On exporte donc la recette de chaque objet de la page ET de tous ses
// intermédiaires (lingots, composants…), live compris. Un matériau raffiné a une recette par
// taille de raffinerie, aux rendements très différents (Mélange : 100 sable → 1 en petite,
// 10 000 → 200 en grande) : toutes sont gardées, la page laisse choisir.
const TAILLE = st => /^Fast/.test(st) ? 'rapide' : /^Large/.test(st) ? 'grande' : /^Medium/.test(st) ? 'moyenne' : /^Small|Refinery$/.test(st) ? 'petite' : null;
const imageSiPresente = id => { const p = image(B[id]); return p && fs.existsSync(path.join(OUT, p)) ? p : null; };
const atelier = {};
function versAtelier(id) {
  if (!id || id === 'None' || atelier[id] || !B[id]) return;
  const o = atelier[id] = { n: nomObjet(id) || id };
  const img = imageSiPresente(id); if (img) o.img = img;
  const v = [];
  for (const rid of recetteDe.get(id) || []) {
    const r = RECETTES[rid];
    const qs = r.Recipe?.IngredientsPerQuality || [];
    const q = qs.find(x => !(x.Ingredients || []).some(i => i.Value?.Amount === 9999));
    const sortie = (r.Recipe?.Outcome || []).find(x => x.Key?.Name === id)?.Value?.Amount;
    if (!q || !sortie || /MISSING/.test(rid)) continue;
    const ing = (q.Ingredients || []).map(i => [i.Key?.Name, i.Value?.Amount]).filter(([k, n]) => k && k !== 'None' && n > 0);
    if (!ing.length) continue;
    const st = (r.RequiredProductionTypes || []).map(p => p.Name);
    const x = { st: st.map(station).join(' / '), q: sortie, ing };
    const t = r.Recipe?.CraftingTimeInSec; if (t) x.t = t;
    if (q.m_WaterIngredientAmount) x.eau = q.m_WaterIngredientAmount;
    const taille = st.map(TAILLE).find(Boolean); if (taille) x.taille = taille;
    v.push(x);
  }
  if (v.length) { o.v = v; for (const x of v) for (const [k] of x.ing) versAtelier(k); }
}
for (const s of sections) for (const g of s.groupes) for (const f of g.items) if (f.fab) versAtelier(f.fab);
// Posables (machines, rangements…) : pas de recette d'objet, mais un coût de pose fixé par le
// couple groupe × palier (CDT_PlaceableData → CDT_BuildableGroupData.m_PlacementCosts, comme
// tools/build_costs_from_datamine.js pour le planner). Ajouté à l'atelier pour pouvoir partir
// d'une machine (« quoi farmer pour poser un générateur isotopique ? ») et la mettre dans la liste.
{
  const GROUPES = rows(PTC, 'Dune/Systems/Building/Data/CDT_BuildableGroupData.json');
  for (const s of sections) for (const g of s.groupes) for (const f of g.items) {
    const p = POSABLES[f.id]; if (f.fab || !p) continue;
    const grp = p.m_BuildableGroupType?.Name, pal = p.m_BuildableTier?.Name;
    const tier = (GROUPES[grp]?.m_BuildableTierData || []).find(e => e.Key?.Name === pal)?.Value;
    const ing = (tier?.m_PlacementCosts || []).map(c => [c.Key?.Name, c.Value]).filter(([k, n]) => k && B[k] && n > 0);
    if (!ing.length || atelier[f.id]) continue;
    atelier[f.id] = { n: f.nom, v: [{ st: 'Outil de construction', q: 1, ing }] };
    if (f.img && fs.existsSync(path.join(OUT, f.img))) atelier[f.id].img = f.img;
    f.fab = f.id;
    for (const [k] of ing) versAtelier(k);
  }
}
for (const s of sections) for (const g of s.groupes) for (const f of g.items) if (f.fab && !atelier[f.fab]?.v) delete f.fab;

// ══ Sources : où trouver chaque matériau (demande de la guilde, 2026-11-29 : « savoir ce qu'il faut farmer ») ══
// Pour chaque objet de l'atelier, trois origines, toutes lues dans le client :
//   g : gisements de Polar Cap par zone (DT_CachedResourceDensities_PolarCap_1, nombre de points) ;
//   b : butin des lieux de Polar Cap (tables B1C4 résolues récursivement, sous-tables comprises) ;
//   r : objets dont le recyclage le donne (DA_CraftingItemRecycleCostData : étiquette → table) ;
//   a : gisements des autres cartes (Hagga, Désert profond), pour ce qui manque sur la calotte.
const OU_TOMBE = {};   // id → { lieu: rareté 1 basique / 2 rare / 3 ultra-rare } (encart « Où tombe »)
const sources = (() => {
  const S = {};
  const src = id => S[id] || (S[id] = {});
  const ajoute = (id, k, v) => { const s = src(id); s[k] = s[k] || []; if (!s[k].includes(v)) s[k].push(v); };
  // Marqueur de gisement → objet récolté. Les noms de marqueur ne suffisent pas : « Débris de
  // chromium » (IrradiatedParts) donne de la MASSE de chromium (BP_CoreFragment_*_Component,
  // m_ResourceIdentifier), et « XX_Fuel Cell » n'a pas de nom. Vérifié dans Harvesting/Node_*.
  const MARQUEUR = { GlacialIce: 'GlacialIce', AzuriteOre: 'AzuriteOre', RhyoliteOre: 'Stone', ErythriteOre: 'ErythriteCrystal',
    BasaltOre: 'Basalt', ScrapMetalWreckage: 'ScrapMetal', FuelCellPart: 'Oil', SalvagedPlastic: 'SalvagedPlastic',
    IrradiatedParts: 'ChromiumMass', TitaniumOre: 'T6ResourceA', StravidiumOre: 'T6ResourceB', BauxiteOre: 'BauxiteOre',
    MagnetiteOre: 'MagnetiteOre', DolomiteRock: 'DolomiteRock', JasmiumOre: 'JasmiumCrystal', FlourSand: 'FlourSand' };
  // Noms de zone en français : chaînes WORLD_REGION_NAMES_POLAR_CAP_* (traduites dans DA_SQ_PolarCap).
  const ZONE = { 'Ice Cap': 'Calotte polaire', 'Polar Tundra': 'Toundra polaire', "Shakkad's Concession": 'Concession de Shakkad' };
  const comptes = (carte, f) => {
    for (const z of Object.values(rows(PTC, 'Dune/Systems/GlobalDistribution/CachedResourceDensities/DT_CachedResourceDensities_' + carte + '.json')))
      for (const m of z.MarkerTypeCounts || []) { const id = MARQUEUR[m.Key?.Name]; if (id && B[id] && m.Value > 0) f(id, z.MapAreaName, m.Value); }
  };
  comptes('PolarCap_1', (id, zone, n) => { const s = src(id); s.g = s.g || []; s.g.push([ZONE[zone] || zone, n]); });
  const ailleurs = { Survival_1: 'Bassin de Hagga', DeepDesert_1: 'Désert profond' };
  for (const [c, nom] of Object.entries(ailleurs)) {
    const tot = new Map(); comptes(c, (id, _, n) => tot.set(id, (tot.get(id) || 0) + n));
    for (const [id, n] of tot) { const s = src(id); s.a = s.a || []; s.a.push([nom, n]); }
  }
  // Butin : tout ce qu'une table donne, en suivant ses sous-tables (LootTable / LootWeightedTable).
  const relDe = ap => ap.replace(/^\/Game\//, '').split('.')[0] + '.json';
  const contenu = (rel, vus = new Set()) => {
    const out = new Set(); if (vus.has(rel)) return out; vus.add(rel);
    for (const r of Object.values(rows(PTC, rel))) {
      const id = r?.ItemTemplateId?.Name; if (id && id !== 'None') out.add(id);
      for (const k of ['LootTable', 'LootWeightedTable']) { const ap = r?.[k]?.AssetPathName; if (ap) for (const x of contenu(relDe(ap), vus)) out.add(x); }
    }
    return out;
  };
  const LT = 'Dune/Systems/LootTables/';
  // Type de lieu de Polar Cap ← dossier ou nom de table (Loot_Experience/B1C4 = la calotte).
  // « The Pit » n'est PAS un donjon (retour d'un joueur du serveur de test, 2026-11-30) : une zone
  // ouverte façon Ville sentinelle, en bien plus petit, un gouffre nommé (La Crevasse sur la carte).
  // Il s'affiche « L'ancienne carrière » (DT_MapsInfo, PitDungeon) : ses tables
  // sont rangées sous ThePit ET TheOldQuarry.
  const LIEU_TABLE = [
    [/Loot_Experience\/B1C4\/Caves\/.*Main/, 'Grottes'], [/Loot_Experience\/B1C4\/Shipwreck\/.*Main/, 'Épaves'],
    [/Loot_Experience\/B1C4\/IceQuarry\/.*Main/, 'Carrières de glace'], [/Loot_Experience\/B1C4\/Base\/.*Main/, 'Avant-postes'],
    [/Loot_Experience\/B1C4\/ScrapYard\/.*Main/, 'Casses'], [/Loot_Experience\/B1C4\/BewtManor\/.*Main/, 'Manoir Bewt'],
    [/Loot_Experience\/B1C4\/Mansions\/.*Main/, 'Manoirs'], [/Loot_Experience\/B1C4\/Plantation\/.*Main/, 'Plantations'],
    [/Loot_Experience\/B1C4\/Unique\//, 'Coffres uniques'], [/Loot_Experience\/B1C4\/DT_LootTable_SmallWreck_PolarCap_Main/, 'Petites épaves'],
    [/B1C4_Dungeon_TheFacility\/.*Main/, 'Donjon « The Facility »'], [/B1C4_Dungeon_(ThePit|TheOldQuarry)\/.*Main/, 'Gouffre « La Crevasse » (The Pit)'],
    [/Loot_Misc\/B1C4\/.*PolarGuard/, 'Garde polaire (ennemis)'], [/Loot_Misc\/B1C4\/.*WaterShipper/, 'Convoyeurs d\'eau (ennemis)'],
    [/Loot_Misc\/B1C4\/.*Blackfinger/, 'Blackfinger (ennemis)'], [/Loot_Misc\/B1C4\/.*EliteBoss_(\w+?)_/, null],
  ];
  for (const rel of lister(PTC, LT.slice(0, -1))) {
    const m = LIEU_TABLE.find(([re]) => re.test(rel)); if (!m) continue;
    const lieu = m[1] || 'Boss élite ' + /EliteBoss_(\w+?)_/.exec(rel)[1];
    for (const id of contenu(rel)) ajoute(id, 'b', lieu);
    // « Où tombe » (2026-11-30, encart de la carte façon Désert profond) : même parcours, en notant
    // la rareté du coffre traversé (nom de sous-table …_UltraRare_… / …_Rare_…, sinon basique).
    const parcours = (r, rar, vus) => {
      if (vus.has(r)) return; vus.add(r);
      const rr = /UltraRare/i.test(r) ? 3 : /_Rare_/i.test(r) ? 2 : rar;
      for (const row of Object.values(rows(PTC, r))) {
        const id = row?.ItemTemplateId?.Name;
        if (id && id !== 'None') { const t = OU_TOMBE[id] = OU_TOMBE[id] || {}; t[lieu] = Math.max(t[lieu] || 0, rr); }
        for (const k of ['LootTable', 'LootWeightedTable']) { const ap = row?.[k]?.AssetPathName; if (ap) parcours(relDe(ap), rr, vus); }
      }
    };
    parcours(rel, 1, new Set());
  }
  // Trésors enfouis : tables partagées avec le live, on ne garde que les objets de la calotte
  // (sinon tout le butin des trésors de Hagga passerait pour du butin de Polar Cap).
  for (const rel of lister(PTC, LT + 'Loot_Experience/Buried_Treasure').concat(lister(PTC, LT + 'Loot_Experience/T6Components').filter(r => /PolarCap/.test(r))))
    for (const id of contenu(rel)) if (/^PolarCap|^Chromium/.test(id)) ajoute(id, 'b', 'Trésors enfouis');
  // Trésors enfouis pour « Où tombe » : les tables propres à la calotte (B1C4), en entier.
  for (const rel of lister(PTC, LT + 'Loot_Experience/Buried_Treasure').filter(r => /B1C4|PolarCap/i.test(r)))
    for (const id of contenu(rel)) { const t = OU_TOMBE[id] = OU_TOMBE[id] || {}; t['Trésors enfouis'] = Math.max(t['Trésors enfouis'] || 0, 1); }
  // Recyclage : étiquette Items.Recyclables.N → table ; objets porteurs de l'étiquette.
  const rec = lire(PTC, 'Dune/Systems/Crafting/DA_CraftingItemRecycleCostData.json');
  const parTag = [];
  JSON.stringify(rec || '').replace(/"TagName":"(Items\.Recyclables\.\d+)"[^]*?"LootTable":\{"AssetPathName":"([^"]+)"/g, (_, t, ap) => { parTag.push([t, ap]); return _; });
  for (const [tag, ap] of parTag) {
    const porteurs = Object.keys(B).filter(k => (B[k]?.StaticData?.ItemTags || []).includes(tag) && !ecarte(k));
    if (!porteurs.length) continue;
    for (const id of contenu(relDe(ap))) for (const p of porteurs) if (p !== id) ajoute(id, 'r', p);
  }
  // On ne garde que les objets de l'atelier, et les recyclables qui y mènent (avec leur nom).
  const garde = {};
  for (const id of Object.keys(atelier)) if (S[id]) garde[id] = S[id];
  for (const s of Object.values(garde)) for (const p of s.r || []) {
    if (!atelier[p]) { atelier[p] = { n: nomObjet(p) || p }; const img = imageSiPresente(p); if (img) atelier[p].img = img; }
    if (S[p] && !garde[p]) garde[p] = S[p];
  }
  for (const s of Object.values(garde)) { if (s.g) s.g.sort((a, b) => b[1] - a[1]); if (s.a) s.a.sort((a, b) => b[1] - a[1]); }
  // Vendu par un marchand : `m` = [marchand, prix, id de la monnaie, stock]. Un brevet ou un schéma
  // compte pour l'objet qu'il permet de fabriquer (SuperCooler_Patent → SuperCooler_Placeable).
  for (const mc of marchands) for (const a of mc.articles) if (!atelier[a.monnaie]) versAtelier(a.monnaie);   // nom + image de la monnaie
  for (const mc of marchands) for (const a of mc.articles) {
    const cible = [a.id, a.id.replace(/_Patent$/, '_Placeable'), a.id.replace(/_Schematic$/, '')].find(k => atelier[k]);
    if (!cible) continue;
    const s = garde[cible] = garde[cible] || {}; s.m = s.m || [];
    if (!s.m.some(x => x[0] === mc.nom && x[1] === a.prix)) s.m.push([mc.nom, a.prix, a.monnaie, a.stock || 0, a.id !== cible ? 1 : 0]);
  }
  // Carte de densité de la ressource (calque de la carte) : `d` = sa clé. Une plante (fibre, rosée)
  // n'a pas de marqueur de carte, donc pas de compte par zone : la densité est sa seule trace.
  for (const d of densites) if (d.objet && atelier[d.objet]) (garde[d.objet] = garde[d.objet] || {}).d = d.cle;
  return garde;
})();

// ══ Modèles 3D des fiches qui n'en ont pas (2026-11-30) ═════════════════════════
// Demande de la guilde : « tout en 3D », armes, tenues et décorations comprises. Quatre cas :
//  · pièce de véhicule : son mesh à squelette (SK_…), exporté dans sa pose de repos ;
//  · brevet de décoration (MTX_…_Patent) : ses posables (DT_BuildableUnlockableSetsData),
//    un modèle par posable dans `f.modeles` ;
//  · arme : carcasse (SK) + modules (canon, chargeur, viseur…) posés sur leurs os
//    `wpn_mod_<module>` → recette d'assemblage dans `composites.json` ;
//  · tenue : le jeu n'a qu'un mesh « corps entier » par set (MutableRowName → set), découpé
//    par matériau (haut, bas, gants, bottes, casque) → recette dans `composites.json`.
// Les recettes sont assemblées par tools/build_apercu_composites.js, puis colorées comme le reste
// (tools/build_colored_models.js --surcharges). Une teinture d'objet unique (DyePack) n'est
// pas rendue : l'unique a le modèle de sa version de base.
{
  const W = rows(PTC, 'Dune/Systems/Items/DT_ItemTableWeapons.json');
  const MODS = rows(PTC, 'Dune/Weapons/CDT_WeaponsAndMods.json');
  const WEAR = rows(PTC, 'Dune/Systems/Items/CDT_Items_Wearables.json');
  const SETS_DEB = rows(PTC, 'Dune/Systems/Building/Data/DT_BuildableUnlockableSetsData.json');
  const PL = rows(PTC, 'Dune/Systems/Building/Data/CDT_PlaceableData.json');
  const BDALL = {}; for (const rel of lister(PTC, 'Dune/Systems/Building/Data/BuildingData')) Object.assign(BDALL, rows(PTC, rel));
  const VMODS = {}; for (const rel of lister(PTC, 'Dune/Systems/Vehicles/Modules')) Object.assign(VMODS, rows(PTC, rel));
  const chemins = o => [...new Set((JSON.stringify(o || {}).match(/\/Game\/[^"]+?\/(?:SM|SK)_[^".\/]+/g) || []))];
  // Collision : « _COL_ » APRÈS le code du véhicule (SM_CCB_COL_Body_01). SK_COL_Cockpit n'en est pas
  // une : COL y est le code de l'ornithoptère léger (CHOAM Ornithopter Light).
  const parasite = p => /Wreck|Broken|Glass|VFX|Proxy|Collision/i.test(p) || /_COL_/.test(p.split('/').pop().replace(/^S[KM]_/, ''));
  const garder = p => { const n = p.split('/').pop(); MESHES.set(p + '.' + n, n); return n; };
  // Tenues : set de la ligne Mutable → mesh « corps entier » (homme). Le lien n'est pas lisible
  // dans le client (compilé par Mutable) : choisi en comparant aux icônes du jeu (2026-11-30).
  const TENUES = {
    WaterS_HeavyArmour: '/Game/DLC/B1C4/Characters/Clothing/WaterS/Heavy/Meshes/SK_Char_Clothing_Watershipper_Heavy_Male_mb',
    WaterS_RusherArmour: '/Game/DLC/B1C4/Characters/Clothing/WaterS/Rusher/Meshes/SK_Char_Clothing_WaterS_Rusher_Male',
    WaterS_Warmsuit: '/Game/DLC/B1C4/Characters/Clothing/WaterS/Stillsuit/Meshes/SK_Char_Clothing_WaterS_StillSuit_Male',
  };
  const PIECE = { Top: '_(Top|Suit|Cape|Backpack|Torso|Jacket)$', Bottom: '_(Bottom|Bot|Pants)$', Hands: '_Gloves$',
    Feet: '_(Boots|Shoes)$', Helmet: '_(Head|Helmet|Headwear|Visor|Mask)$' };
  let n = { vehicule: 0, pack: 0, arme: 0, tenue: 0 };
  const vues = new Set();
  for (const s of sections) for (const g of s.groupes) for (const f of g.items) {
    if (f.modele || f.modeles || vues.has(f)) continue;
    vues.add(f);
    const id = f.id;
    // Pièce de véhicule (cherchée AVANT les armes : réservoirs et modules ont une ligne d'arme factice).
    const vm = VMODS[id];
    if (vm) {
      const ps = chemins({ a: vm.m_SkeletalMesh, b: vm.m_StaticMesh }).filter(p => !parasite(p));
      const p = ps.find(x => /\/SK_/.test(x)) || ps[0];
      if (p) { f.modele = 'models/' + garder(p) + '.glb'; n.vehicule++; }
      continue;
    }
    // Brevet de décoration : un modèle par posable.
    // Brevets dont la ligne de set manque : rapprochés par le nom (Autel votif noir = Xbox,
    // Temple blanc = PS5, vu sur les icônes ; packs de flèches = sculptures des 3 factions).
    const ALIAS = {
      Console_Placeable_Xbox_Patent: ['MTX_Xbox_Placeable'], Console_Placeable_Playstation_Patent: ['MTX_PS5_Placeable'],
      MTX_Roof_Spire_Pack_1_Patent: ['Atreides', 'CHOAM', 'Harkonnen'].map(x => `MTX_Item_Deco_RoofSpirePack_${x}_001`),
      MTX_Roof_Spire_Pack_2_Patent: ['Atreides', 'CHOAM', 'Harkonnen'].map(x => `MTX_Item_Deco_RoofSpirePack_${x}_002`),
    };
    const posables = SETS_DEB[id]?.m_Buildables?.map(b => b.Name)
      || (ALIAS[id] || []).flatMap(k => SETS_DEB[k] ? SETS_DEB[k].m_Buildables.map(b => b.Name) : [k]);
    if (posables.length) {
      const liste = [];
      for (const b of posables) {
        const r = PL[b] || BDALL[b]; if (!r) continue;
        const m = PL[b] ? meshPosable(r) : mesh(r);
        if (!m || liste.some(x => x.modele === m)) continue;
        const nom = txt(r.m_DisplayName || r.DisplayName || r.m_Name) || b.replace(/^MTX_|_Placeable$/g, '').replace(/_/g, ' ');
        liste.push({ nom, modele: m });
      }
      if (liste.length) { f.modele = liste[0].modele; if (liste.length > 1) f.modeles = liste; n.pack++; }
      continue;
    }
    // Arme : carcasse + modules.
    const bp = W[id]?.WeaponStats?.HandheldRef?.ObjectPath?.split('.')[0];
    if (bp && bp.startsWith('/Game/')) {
      const rel = bp.slice(6);
      BLUEPRINTS.set(rel, 'Content/' + rel);
      const j = lire(PTC, rel + '.json');
      const props = (Array.isArray(j) ? j.find(o => /^Default__/.test(o.Name || '')) : null)?.Properties || {};
      const mods = Object.entries(props).filter(([k]) => /^m_DefaultModID_/.test(k)).map(([k, v]) => [k.slice('m_DefaultModID_'.length).toLowerCase(), v]);
      const frame = mods.find(([k]) => k === 'frame');
      const pf = frame && chemins(MODS[frame[1]]).find(p => /\/SK_/.test(p));
      if (!pf) continue;
      const pieces = [{ glb: garder(pf) }];
      for (const [k, v] of mods) {
        if (k === 'frame') continue;
        const pm = chemins(MODS[v]).find(p => !parasite(p));
        if (pm) pieces.push({ glb: garder(pm), os: 'wpn_mod_' + k });
      }
      if (pieces.length === 1) { f.modele = 'models/' + pieces[0].glb + '.glb'; n.arme++; continue; }
      const nom = 'CMP_' + pieces.map(p => p.glb.replace(/^S[KM]_(Wpn_)?/, '')).join('__').replace(/[^\w]+/g, '_').slice(0, 60)
        + '_' + require('crypto').createHash('md5').update(JSON.stringify(pieces)).digest('hex').slice(0, 6);
      COMPOSITES[nom] = { type: 'arme', pieces };
      f.modele = 'models/' + nom + '.glb'; n.arme++;
      continue;
    }
    // Tenue : pièce découpée dans le mesh du set.
    const row = WEAR[id]?.EquipableStats?.MutableRowName;
    const mm = row && /^(Top|Bottom|Hands|Feet|Helmet)_[A-Za-z]+_(.+)_[A-Za-z]+$/.exec(row);
    if (mm && TENUES[mm[2]]) {
      const nom = `CMP_Tenue_${mm[2]}_${mm[1]}`;
      COMPOSITES[nom] = { type: 'tenue', pieces: [{ glb: garder(TENUES[mm[2]]), materiaux: PIECE[mm[1]] }] };
      f.modele = 'models/' + nom + '.glb'; n.tenue++;
    }
  }
  console.log(`3D ajoutée : ${n.vehicule} pièce(s) de véhicule, ${n.pack} brevet(s) de décoration, ${n.arme} arme(s), ${n.tenue} pièce(s) de tenue · ${Object.keys(COMPOSITES).length} assemblage(s)`);
}

// ══ Icônes provisoires (2026-11-30) ═══════════════════════════════════════════════
// Funcom met une icône bouche-trou quand la vraie n'est pas faite : le losange « TMP »
// (T_UI_Crafting_Icon_Modifier_Default_D), T_UI_PlaceholderIcon_D, le badge WIP, et l'icône de la
// petite citerne sur des brevets de décoration (trône de Paul, plafonnier…). Écartée : la page
// affiche une vignette rendue depuis le modèle 3D, ou le losange du site.
{
  const BOUCHE_TROU = /T_UI_Crafting_Icon_Modifier_Default_D|T_UI_PlaceholderIcon_D|WIPBadge/i;
  const citerne = (id, img) => /WatercisternSmall/i.test(img) && /^(MTX_|Event_|Console_)/.test(id);
  let n = 0;
  for (const s of sections) for (const g of s.groupes) for (const f of g.items)
    if (f.img && (BOUCHE_TROU.test(f.img) || citerne(f.id, f.img))) { delete f.img; n++; }
  for (const [id, a] of Object.entries(atelier)) if (a.img && (BOUCHE_TROU.test(a.img) || citerne(id, a.img))) delete a.img;
  console.log(`Icônes provisoires écartées : ${n}`);
}

// ══ Sortie ═══════════════════════════════════════════════════════════════════
for (const s of sections) s.total = s.groupes.reduce((n, g) => n + g.items.length, 0);
// « Où tombe » : pour chaque objet des fiches, [lieu, rareté, plan?] trié du plus rare au plus courant.
const ouTombe = (() => {
  const ids = new Set(); for (const s of sections) for (const g of s.groupes) for (const f of g.items) ids.add(f.id);
  const out = {};
  for (const [id, lieux] of Object.entries(OU_TOMBE)) {
    const base = id.replace(/_Schematic$/, ''), plan = base !== id;
    if (!ids.has(base) || ecarte(base)) continue;
    const l = out[base] = out[base] || [];
    for (const [lieu, rar] of Object.entries(lieux)) {
      const x = l.find(e => e[0] === lieu && !!e[2] === plan);
      if (x) x[1] = Math.max(x[1], rar); else l.push(plan ? [lieu, rar, 1] : [lieu, rar]);
    }
  }
  for (const l of Object.values(out)) l.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
  return out;
})();
console.log(`Où tombe : ${Object.keys(ouTombe).length} objet(s) avec un lieu de butin connu`);
const data = {
  titre: 'Fosse Polaire (Polar Cap) — aperçu dataminé',
  build_test: arg('build-ptc') || null, build_live: arg('build-live') || null,
  genere: new Date().toISOString().slice(0, 10),
  chiffres: {
    objets: nouvObjets.length, recettes: nouveaux('Dune/Systems/Crafting/DT_ItemsCraftingRecipes.json').length,
    lieux: carte ? carte.lieux.length : 0,
    talents: sections.find(s => s.id === 'talents').total,
  },
  carte, filiere, atelier, sources, marchands, ouTombe, sections,
};
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'data.json'), JSON.stringify(data));
fs.writeFileSync(path.join(OUT, 'textures.txt'), [...TEXTURES].join('\n'));
// Illustrations de lieux : à décoder comme les autres images, mais converties en grand (1280 px).
fs.writeFileSync(path.join(OUT, 'illustrations.txt'), [...ILLUSTRATIONS].join('\n'));
fs.writeFileSync(path.join(OUT, 'blueprints.config.json'), JSON.stringify({
  _note: 'Blueprints des posables nouveaux (vrai mesh posé). Généré par tools/build_apercu_polarcap.js : DuneExtract --config ce fichier --paks <paks PTC> --out <export PTC>, puis relancer le script.',
  mapstructtypes: path.join(__dirname, 'mapstructtypes.json').split(path.sep).join('/'), locale: 'fr',
  targets: [...BLUEPRINTS.values()].map((p, i) => ({ id: 'bp' + i, path: p, mode: 'file' })) }, null, 1));
fs.writeFileSync(path.join(OUT, 'meshes.txt'), [...MESHES].map(([p, n]) => p + '\t' + n).join('\n'));
// Recettes d'assemblage (armes, tenues) : liste de travail pour tools/build_apercu_composites.js.
fs.writeFileSync(path.join(OUT, 'composites.json'), JSON.stringify(COMPOSITES, null, 1));
// Lieux pour la carte des bases (map.html, onglet Fosse Polaire) : un fichier léger plutôt que
// data.json entier. x, y = position 0-1 (y vers le bas), k = case de la grille A-J × 1-10.
if (carte) fs.writeFileSync(path.join(OUT, 'lieux.json'), JSON.stringify({ cote_m: carte.cote_m,
  lieux: carte.lieux.map(l => ({ n: l.nom, t: l.type, c: l.cat, x: l.x, y: l.y, k: l.case, i: l.icone })) }));
console.log(`Sections :`); for (const s of sections) console.log(`  ${s.titre.padEnd(28)} ${String(s.total).padStart(4)} fiche(s)  ${s.groupes.map(g => g.titre + ' ' + g.items.length).join(' · ')}`);
console.log(`Carte : ${carte ? carte.lieux.length + ' lieux' : 'absente'}   Images : ${TEXTURES.size}   Modèles 3D candidats : ${MESHES.size}`);
console.log(`→ ${path.join(OUT, 'data.json')}`);

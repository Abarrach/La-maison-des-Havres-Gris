#!/usr/bin/env node
/**
 * build_cabine.js — Données de la cabine d'essayage de l'Optimiseur (2026-12-14).
 *
 *   node tools/build_cabine.js            → écrit optimiseur_cabine.json
 *   node tools/build_cabine.js --check    → n'écrit rien, affiche le bilan
 *
 * Sources :
 *   - tools/cabine_modeles.json (tools/build_cabine_modeles.js) : TOUTES les tenues et armes du jeu
 *     en 3D (DLC compris), leurs teintures par défaut, et les teintures du jeu ;
 *   - polarcap/data.json (page Fosse Polaire) : recettes, plans, lieux de butin et points de la
 *     carte des objets de la Fosse Polaire.
 * On n'y ajoute rien à la main. Relancer après chaque régénération de l'une ou l'autre.
 *
 * Lien objet de l'optimiseur ↔ fiche : l'identifiant du jeu, en minuscules (stuff_data.json
 * vient de gaming.tools, qui met les identifiants en minuscules).
 *
 * Modèles : tenues et armes dans cabine/models/ (gitignoré, à déployer avec la page) ; les
 * silhouettes fantômes viennent de polarcap/models/.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..');
const SOURCE = path.join(RACINE, 'polarcap', 'data.json');
const SORTIE = path.join(RACINE, 'optimiseur_cabine.json');
const CHECK = process.argv.includes('--check');

const data = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
const stuff = JSON.parse(fs.readFileSync(path.join(RACINE, 'stuff_data.json'), 'utf8'));
const idsOptim = new Map(stuff.items.map(i => [i.id.toLowerCase(), i]));
const CM = JSON.parse(fs.readFileSync(path.join(__dirname, 'cabine_modeles.json'), 'utf8'));
const MODELES_TENUES = '/cabine/models/';

// Type de lieu (libellé du butin) → lieux de la carte. Même table que LIEU_CARTE de polarcap.html :
// les autres libellés (ennemis, coffres uniques, trésors enfouis, plantations) n'ont pas de point.
const LIEU_CARTE = {
  'Grottes': l => l.cat === 'grotte', 'Épaves': l => l.cat === 'epave', 'Carrières de glace': l => l.cat === 'carriere',
  'Avant-postes': l => l.cat === 'base', 'Casses': l => l.cat === 'casse', 'Manoir Bewt': l => l.type === 'Manoir Bewt',
  'Manoirs': l => l.type === 'Manoir des convoyeurs d\'eau',
  'Donjon « The Facility »': l => l.type === 'Donjon « The Facility »',
  'Gouffre « La Crevasse » (The Pit)': l => l.type === 'Gouffre « La Crevasse » (The Pit)',
};

const r4 = x => Math.round(x * 10000) / 10000;

const objets = {}, sets = [], typesVus = new Set(), extrasTenue = {};
let sansOptim = [];

// Infos de la page Fosse Polaire (prix, recette, plan, butin) des armes et pièces de tenue qu'elle
// décrit ; leur modèle vient des passes « toutes les tenues » et « toutes les armes » ci-dessous.
for (const s of data.sections) {
  if (s.id !== 'armes' && s.id !== 'armures') continue;
  for (const g of s.groupes) for (const f of g.items) {
    const idOpt = f.id.toLowerCase();
    if (!idsOptim.has(idOpt)) { sansOptim.push(f.id); continue; }
    // Outils (découpeur laser « Spécialiste »…) : pas un emplacement d'arme de l'optimiseur.
    if (s.id === 'armes' && idsOptim.get(idOpt).group !== 'weapons') { sansOptim.push(f.id + ' (outil, pas une arme)'); continue; }
    extrasTenue[idOpt] = { prix: f.prix || null, fiche: f.id, fab: f.recette ? { st: f.recette.station || [], ing: f.recette.ingredients || [], eau: f.recette.eau || 0, t: f.recette.temps || 0 } : null,
      plan: !!f.plan, debl: f.deblocage || null, butin: (data.ouTombe || {})[f.id] || [], region: f.butin || [] };
    ((data.ouTombe || {})[f.id] || []).forEach(([lieu]) => typesVus.add(lieu));
  }
}

// ── Toutes les tenues du jeu ─────────────────────────────────────────────────────────────────
// Emplacement : fin de la catégorie de l'objet (garment/heavyarmor/head → head) ; tenues utilitaires
// (combinaison antiradiations) = torse, comme dans l'optimiseur.
const empDe = it => it.cat === 'garment/utilitywearables' ? 'chest' : (it.cat || '').split('/').pop();
// Set Mutable : ligne Mutable sans son préfixe d'emplacement ni son suffixe de pièce
// (Helmet_Combat_WaterS_HeavyArmour_Headwear → Combat_WaterS_HeavyArmour). Certaines lignes SONT
// le set (Stillsuit_Nati_01_Mask, Feet_…_Footwear) : la forme sans préfixe est essayée d'abord.
const setMutable = (mr, slot) => {
  const s = mr.replace(/^(Top|Hands|Helmet|Bottom|Feet)_/, '');
  return [s, s.replace(/_[^_]+$/, '')].find(k => CM.tenues[k] && CM.tenues[k].pieces[slot]) || s.replace(/_[^_]+$/, '');
};
const BIT_EMPL = { head: 1, chest: 2, legs: 4, hands: 8, feet: 16 };   // EquipLocation du jeu (masque de bits)
const sansModele = {}, packsUtiles = new Set();
for (const it of stuff.items) {
  if (it.group !== 'garment') continue;
  const id = it.id.toLowerCase(), mr = CM.objets[id], slot = empDe(it);
  if (!['head', 'chest', 'hands', 'legs', 'feet'].includes(slot)) continue;
  const t = mr && CM.tenues[setMutable(mr, slot)], m = t && t.pieces[slot];
  if (!m) { const k = mr ? setMutable(mr, slot) : '(pas de ligne Mutable)'; (sansModele[k] = sansModele[k] || []).push(it.id); continue; }
  const o = { m, b: MODELES_TENUES, slot, nom: it.name, rar: it.rarity || null, palier: it.tier || null, sil: t.sil };
  // Autres emplacements occupés en jeu (combinaison de distille : les jambes ; antiradiations : tout).
  const loc = (CM.emplacements || {})[id];
  if (loc) { const c = Object.entries(BIT_EMPL).filter(([k, b]) => k !== slot && (loc & b)).map(([k]) => k); if (c.length) o.couvre = c; }
  // Teinture par défaut de l'objet (son aspect en jeu sans nuancier appliqué) : un nom de pack.
  if (CM.teinteDefaut[id] && CM.packs[CM.teinteDefaut[id]]) { o.tz = CM.teinteDefaut[id]; packsUtiles.add(o.tz); }
  const x = extrasTenue[id];
  if (x) {
    o.fiche = x.fiche; if (x.prix) o.prix = x.prix; if (x.fab) o.fab = x.fab; if (x.plan) o.plan = true; if (x.debl) o.debl = x.debl;
    if (x.butin.length) o.butin = x.butin; if (x.region.length) o.region = x.region;
  }
  objets[id] = o;
}

// ── Toutes les armes du jeu ──────────────────────────────────────────────────────────────────
// Sans modèle dans le jeu (une arme de contrat sans blueprint) : fantôme d'une arme de sa catégorie.
const modeleDeCat = {};
for (const it of stuff.items) if (it.group === 'weapons' && CM.armes[it.id.toLowerCase()] && !modeleDeCat[it.cat]) modeleDeCat[it.cat] = CM.armes[it.id.toLowerCase()];
const armesFantomes = [];
for (const it of stuff.items) {
  if (it.group !== 'weapons' || /ammunition/.test(it.cat || '')) continue;
  const id = it.id.toLowerCase(), m = CM.armes[id] || null;
  const o = { m, b: MODELES_TENUES, slot: 'arme', nom: it.name, rar: it.rarity || null, palier: it.tier || null };
  if (!m) { if (!modeleDeCat[it.cat]) continue; o.fm = modeleDeCat[it.cat]; armesFantomes.push(it.id); }
  if (CM.teinteDefaut[id] && CM.packs[CM.teinteDefaut[id]]) { o.tz = CM.teinteDefaut[id]; packsUtiles.add(o.tz); }
  const x = extrasTenue[id];
  if (x) {
    o.fiche = x.fiche; if (x.prix) o.prix = x.prix; if (x.fab) o.fab = x.fab; if (x.plan) o.plan = true; if (x.debl) o.debl = x.debl;
    if (x.butin.length) o.butin = x.butin; if (x.region.length) o.region = x.region;
  }
  objets[id] = o;
}

// Sets affichés : les familles d'objets du jeu (identifiant sans le suffixe de pièce :
// combat_choam_heavy06_gloves → combat_choam_heavy06), d'au moins 3 pièces en 3D. Nom = la fin
// commune des noms des pièces (« Gantelets lourds du CHOM » / « Casque lourd du CHOM » → « CHOM »).
const familles = new Map();
for (const [id, o] of Object.entries(objets)) {
  if (o.slot === 'arme') continue;
  const k = id.replace(/_[^_]+$/, '');
  if (!familles.has(k)) familles.set(k, {});
  const fam = familles.get(k);
  if (!fam[o.slot]) fam[o.slot] = id;              // une pièce par emplacement (la première)
}
function finCommune(noms) {
  const mots = noms.map(n => n.split(/\s+/));
  const res = [];
  for (let i = 1; ; i++) {
    const w = mots[0][mots[0].length - i];
    if (!w || mots.some(m => m[m.length - i] !== w)) break;
    res.unshift(w);
  }
  // « du CHOM », « des Sœurs », « d'homme des dunes » → sans l'article de tête.
  return res.join(' ').replace(/^(du|des|de la|de|d')\s*/i, '').replace(/^d'/i, '').replace(/^de l'/i, '');
}
const ORDRE_SIL = { lourde: 0, eclaireur: 1, distille: 2 };
for (const [cle, pieces] of familles) {
  const ids = Object.values(pieces);
  if (ids.length < 3) continue;
  const its = ids.map(i => idsOptim.get(i));
  const torse = objets[pieces.chest || ids[0]];
  let nom = finCommune(its.map(i => i.name));
  if (nom.length < 3) nom = torse.nom;
  nom = nom.charAt(0).toUpperCase() + nom.slice(1);
  sets.push({ cle, nom, pieces, sil: torse.sil, palier: Math.max(...its.map(i => i.tier || 0)), rarete: torse.rar });
}
sets.sort((a, b) => (ORDRE_SIL[a.sil] - ORDRE_SIL[b.sil]) || (b.palier - a.palier) || a.nom.localeCompare(b.nom, 'fr'));

// Points de la carte par type de lieu (seulement ceux qu'un objet de la cabine cite).
const lieux = {};
for (const t of typesVus) {
  const f = LIEU_CARTE[t]; if (!f) continue;
  lieux[t] = data.carte.lieux.filter(f).map(l => [r4(l.x), r4(l.y), l.nom, l.case || '']);
}

const sortie = {
  _note: 'Généré par tools/build_cabine.js depuis polarcap/data.json — ne pas éditer à la main.',
  genere: new Date().toISOString().slice(0, 10),
  source: { page: 'polarcap.html', build_live: data.build_live, build_test: data.build_test },
  // Chemins ABSOLUS : la page tourne aussi en /v2/, où il n'y a pas de dossier polarcap/ (modèles et carte
  // ne sont déployés qu'à la racine). Un chemin relatif y donnait des 404 et une cabine vide.
  modeles: '/polarcap/models/',
  packs: Object.fromEntries([...packsUtiles].sort().map(p => [p, CM.packs[p]])),
  teintures: CM.teintures.map(t => ({ id: t.id, nom: t.nom, maison: t.maison, hex: t.hex, d: t.dyes })),
  carte: { fond: '/polarcap/' + data.carte.fond, nom: 'Fosse Polaire' },
  silhouettes: { lourde: 'Armure lourde', eclaireur: 'Armure légère', distille: 'Distille' },
  sets, objets, lieux,
};

const nArmes = Object.values(objets).filter(o => o.slot === 'arme' && o.m).length;
if (armesFantomes.length) console.log('Armes sans modèle dans le jeu (fantôme de leur catégorie) : ' + armesFantomes.join(', '));
console.log(`${Object.keys(objets).length} objets en 3D (${nArmes} armes, ${Object.keys(objets).length - nArmes} pièces), ${sets.length} sets, ${Object.keys(lieux).length} types de lieux sur la carte.`);
if (sansOptim.length) console.log('Absents de l\'optimiseur (ignorés) : ' + sansOptim.join(', '));
const nSans = Object.values(sansModele).reduce((n, v) => n + v.length, 0);
if (nSans) console.log(`Vêtements sans modèle 3D (${nSans}, silhouette à la place) : ` + Object.entries(sansModele).map(([k, v]) => `${k} (${v.length})`).join(', '));
if (!CHECK) {
  fs.writeFileSync(SORTIE, JSON.stringify(sortie));
  console.log('→ ' + path.relative(RACINE, SORTIE) + ' (' + Math.round(fs.statSync(SORTIE).size / 1024) + ' Ko)');
}

#!/usr/bin/env node
/**
 * build_cabine.js — Données de la cabine d'essayage de l'Optimiseur (2026-12-14).
 *
 *   node tools/build_cabine.js            → écrit optimiseur_cabine.json
 *   node tools/build_cabine.js --check    → n'écrit rien, affiche le bilan
 *
 * Source unique : polarcap/data.json (page Fosse Polaire, régénérée par build_apercu_polarcap.js).
 * On n'y ajoute rien à la main : modèle 3D, recette, plan, lieux de butin et points de la carte
 * viennent tous de là. Relancer ce script après chaque régénération de la page Fosse Polaire.
 *
 * Lien objet de l'optimiseur ↔ fiche : l'identifiant du jeu, en minuscules (stuff_data.json
 * vient de gaming.tools, qui met les identifiants en minuscules).
 *
 * Les modèles restent dans polarcap/models/ (déjà en production) : la cabine ne copie aucun .glb.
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

// Pièce de tenue : suffixe du modèle → emplacement de l'optimiseur.
const PIECE = { Helmet: 'head', Top: 'chest', Hands: 'hands', Bottom: 'legs', Feet: 'feet' };
// Silhouette (le mesh du set) → libellé. Les uniques partagent le mesh de leur set de base : sans
// teintures, ils ont le même rendu (les teintures, c'est la suite du chantier).
const SILHOUETTE = { HeavyArmour: 'lourde', RusherArmour: 'eclaireur', Warmsuit: 'distille' };

// Type de lieu (libellé du butin) → lieux de la carte. Même table que LIEU_CARTE de polarcap.html :
// les autres libellés (ennemis, coffres uniques, trésors enfouis, plantations) n'ont pas de point.
const LIEU_CARTE = {
  'Grottes': l => l.cat === 'grotte', 'Épaves': l => l.cat === 'epave', 'Carrières de glace': l => l.cat === 'carriere',
  'Avant-postes': l => l.cat === 'base', 'Casses': l => l.cat === 'casse', 'Manoir Bewt': l => l.type === 'Manoir Bewt',
  'Manoirs': l => l.type === 'Manoir des convoyeurs d\'eau',
  'Donjon « The Facility »': l => l.type === 'Donjon « The Facility »',
  'Gouffre « La Crevasse » (The Pit)': l => l.type === 'Gouffre « La Crevasse » (The Pit)',
};

const sansMarques = s => String(s || '').replace(/⟦|⟧/g, '');
const r4 = x => Math.round(x * 10000) / 10000;

const objets = {}, sets = [], typesVus = new Set();
let sansOptim = [];

for (const s of data.sections) {
  if (s.id !== 'armes' && s.id !== 'armures') continue;
  for (const g of s.groupes) {
    const set = s.id === 'armures' ? { cle: g.cle || g.titre, nom: g.titre, pieces: {} } : null;
    for (const f of g.items) {
      if (!f.modele) continue;
      const m = path.basename(f.modele, '.glb');
      const idOpt = f.id.toLowerCase();
      if (!idsOptim.has(idOpt)) { sansOptim.push(f.id); continue; }
      let slot, sil = null;
      if (set) {
        const t = /^CMP_Tenue_WaterS_([A-Za-z]+)_([A-Za-z]+)$/.exec(m);
        if (!t || !PIECE[t[2]]) { sansOptim.push(f.id + ' (pièce inconnue)'); continue; }
        slot = PIECE[t[2]]; sil = SILHOUETTE[t[1]] || null;
        set.pieces[slot] = idOpt; set.sil = sil;
        if (f.rarete) set.rarete = f.rarete;
      } else {
        // Outils (découpeur laser « Spécialiste »…) : pas un emplacement d'arme de l'optimiseur.
        if (idsOptim.get(idOpt).group !== 'weapons') { sansOptim.push(f.id + ' (outil, pas une arme)'); continue; }
        slot = 'arme';
      }
      const butin = (data.ouTombe || {})[f.id] || [];
      butin.forEach(([lieu]) => typesVus.add(lieu));
      const o = {
        m, slot, nom: sansMarques(f.nom), img: f.img || null,
        rar: f.rarete || null, palier: f.palier ? Number(f.palier) : null, prix: f.prix || null,
        fiche: f.id,
      };
      if (sil) o.sil = sil;
      if (set) o.set = set.cle;
      if (f.recette) o.fab = { st: f.recette.station || [], ing: f.recette.ingredients || [], eau: f.recette.eau || 0, t: f.recette.temps || 0 };
      if (f.plan) o.plan = true;
      if (f.deblocage) o.debl = f.deblocage;
      if (butin.length) o.butin = butin;
      if (f.butin && f.butin.length) o.region = f.butin;
      objets[idOpt] = o;
    }
    if (set && Object.keys(set.pieces).length) sets.push(set);
  }
}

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
  carte: { fond: '/polarcap/' + data.carte.fond, nom: 'Fosse Polaire' },
  silhouettes: { lourde: 'Armure lourde', eclaireur: 'Armure légère', distille: 'Distille isolé' },
  sets, objets, lieux,
};

const nArmes = Object.values(objets).filter(o => o.slot === 'arme').length;
console.log(`${Object.keys(objets).length} objets en 3D (${nArmes} armes, ${Object.keys(objets).length - nArmes} pièces), ${sets.length} sets, ${Object.keys(lieux).length} types de lieux sur la carte.`);
if (sansOptim.length) console.log('Absents de l\'optimiseur (ignorés) : ' + sansOptim.join(', '));
if (!CHECK) {
  fs.writeFileSync(SORTIE, JSON.stringify(sortie));
  console.log('→ ' + path.relative(RACINE, SORTIE) + ' (' + Math.round(fs.statSync(SORTIE).size / 1024) + ' Ko)');
}

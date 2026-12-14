#!/usr/bin/env node
/**
 * build_cabine_modeles.js — Modèles 3D de TOUTES les tenues pour la cabine d'essayage (2026-12-14).
 *
 *   node tools/build_cabine_modeles.js [--brut=<dossier des .glb bruts>] [--paks=<dossier de paks>] [--lod=1]
 *
 * --lod=N : niveau de détail simplifié des meshes (défaut 1 : moitié moins de sommets que le LOD0,
 * invisible à la taille de la cabine ; le LOD0 faisait ~4 Mo par tenue).
 *
 * Trois étapes, toutes rejouables (rien n'est refait inutilement) :
 *   1. export des meshes « corps entier » listés par tools/cabine_tenues.json
 *      (DuneExtract --meshes --mesh-liste), dans le dossier brut, hors dépôt ;
 *   2. découpage par matériau en une pièce par emplacement (tools/build_apercu_composites.js) :
 *      CAB_<set>_<emplacement>.glb ;
 *   3. coloration à couches (tools/build_colored_models.js --surcharges), avec la CATÉGORIE DE
 *      TEINTURE de chaque couche (LayerCategories des matériaux) : la cabine teint en direct.
 *
 * Avant tout : export de la table des vêtements (CDT_Items_Wearables : objet → ligne Mutable, donc
 * → set), de la teinture par défaut de chaque objet (CDT_BaseItems.DefaultCustomization.DyePack :
 * c'est elle qui donne leur couleur aux uniques en jeu) et des données de personnalisation (Systems/Customization : packs de teinture, nuanciers
 * par maison et leurs noms en jeu). Tout part des fichiers du jeu, rien n'est saisi à la main.
 *
 * Sortie : cabine/models/ (gitignoré comme tout dossier models/, à envoyer sur le serveur), avec
 * ses textures de couches (couches/ + couches.json). La table objet → modèle est ensuite écrite
 * par tools/build_cabine.js.
 *
 * Le jeu ne relie pas lisiblement un objet à son mesh : le lien est compilé dans le programme
 * Mutable (CharacterCustomizer_RigUpdate), que CUE4Parse ne décode pas pour cette version du
 * moteur. D'où la table tools/cabine_tenues.json, choisie par le nom et vérifiée à l'œil.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const RACINE = path.resolve(__dirname, '..');
const ARGS = process.argv.slice(2);
const opt = n => { const a = ARGS.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const BRUT = path.resolve(opt('brut') || 'J:/Download/dune_extract/cabine/brut');
const SORTIE = path.join(RACINE, 'cabine', 'models');
const EXTRACT = path.join(RACINE, 'tools', 'extract');
const EXE = path.join(EXTRACT, 'bin/Release/net10.0/DuneExtract.exe');
const TRAVAIL = path.join(os.tmpdir(), 'dunemap_cabine');
const LOD = opt('lod') || '1';

const T = JSON.parse(fs.readFileSync(path.join(__dirname, 'cabine_tenues.json'), 'utf8'));

// Une entrée « meme » reprend le mesh (et la silhouette) d'une autre ; ses pièces lui sont propres.
function resoudre(cle) {
  const t = T.tenues[cle];
  if (!t) return null;
  if (!t.meme) return { racine: cle, mesh: t.mesh, sil: t.sil, pieces: t.pieces };
  const m = resoudre(t.meme);
  return { racine: m.racine, mesh: m.mesh, sil: m.sil, pieces: t.pieces || m.pieces };
}
const nomMesh = p => p.split('/').pop();
// Nom du modèle d'une pièce : CAB_<set racine>_<emplacement>, partagé par les entrées « meme » qui
// découpent la même chose (l'entrée « _Footwear » d'un set ne refait pas les cinq pièces).
// Deux découpes différentes du même emplacement (paliers d'une tenue) : suffixe de l'entrée.
const nomsPris = new Map();
function nomModele(r, cle, emp) {
  const motif = r.pieces[emp], base = `CAB_${r.racine}_${emp}`;
  if (!nomsPris.has(base)) { nomsPris.set(base, motif); return base; }
  return nomsPris.get(base) === motif ? base : `CAB_${cle}_${emp}`;
}

fs.mkdirSync(BRUT, { recursive: true });
fs.mkdirSync(SORTIE, { recursive: true });
fs.mkdirSync(TRAVAIL, { recursive: true });

// ── 0. Table des vêtements + teintures ─────────────────────────────────────────
const EXPORT = path.join(TRAVAIL, 'export');
const cfgDonnees = path.join(TRAVAIL, 'donnees.config.json');
const cfgBase = JSON.parse(fs.readFileSync(path.join(EXTRACT, 'extract.config.json'), 'utf8'));
fs.writeFileSync(cfgDonnees, JSON.stringify({
  mapstructtypes: path.resolve(EXTRACT, cfgBase.mapstructtypes), locale: 'fr',
  targets: [
    { id: 'vetements', path: 'Systems/Items/CDT_Items_Wearables', mode: 'file' },
    { id: 'objets', path: 'Systems/Items/CDT_BaseItems', mode: 'file' },
    { id: 'personnalisation', path: 'Systems/Customization/', mode: 'dir' },
  ],
}));
if (!fs.existsSync(EXE)) { console.error(`DuneExtract absent (${EXE}) : dotnet build tools/extract -c Release`); process.exit(1); }
console.log('▶ export de la table des vêtements et des teintures…');
execFileSync(EXE, ['--config', cfgDonnees, '--out', EXPORT, ...(opt('paks') ? ['--paks', opt('paks')] : [])], { cwd: EXTRACT, stdio: ['ignore', 'ignore', 'inherit'] });
const tousJson = {};
(function parcourir(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) parcourir(p);
    else if (p.endsWith('.json')) for (const o of JSON.parse(fs.readFileSync(p, 'utf8'))) if (o && o.Name) tousJson[o.Name] = o;
  }
})(EXPORT);
const vetements = (Object.values(tousJson).find(o => o.Name === 'CDT_Items_Wearables') || {}).Rows || {};
// objet (identifiant en minuscules, comme stuff_data.json) → ligne Mutable
const objets = {};
for (const [id, r] of Object.entries(vetements)) {
  const mr = r.EquipableStats && r.EquipableStats.MutableRowName;
  if (mr && mr !== 'None') objets[id.toLowerCase()] = mr;
}
// Teinture par défaut de chaque vêtement (null pour les objets « de base » : couleurs du matériau).
const nomObjet = p => p && String(p.ObjectName || '').split("'")[1];
const teinteDefaut = {}, packs = {};
const baseItems = (Object.values(tousJson).find(o => o.Name === 'CDT_BaseItems') || {}).Rows || {};
for (const [id, r] of Object.entries(baseItems)) {
  const dp = r.DefaultCustomization && nomObjet(r.DefaultCustomization.DyePack);
  if (dp && objets[id.toLowerCase()]) teinteDefaut[id.toLowerCase()] = dp;
}
// Tous les packs de teinture du jeu (ceux par défaut des objets ne sont pas tous en vente).
for (const o of Object.values(tousJson)) if (o.Type === 'CustomizationDyePackData' && o.Properties && o.Properties.m_Dyes)
  packs[o.Name] = o.Properties.m_Dyes.map(d => [+d.R.toFixed(4), +d.G.toFixed(4), +d.B.toFixed(4)]);
// Nuanciers de vêtements : DA_Swatch_* dont les catégories couvrent les vêtements, dédupliqués par
// pack de teinture (le jeu a un nuancier par classe d'armure, mais le même pack pour les trois).
const teintures = [], packsVus = new Set();
for (const s of Object.values(tousJson).filter(o => o.Type === 'CustomizationSwatchData')) {
  const P = s.Properties || {}, tags = (P.m_CategoryTags || []).join(',');
  if (!/Items\.Clothes/.test(tags)) continue;
  const pack = tousJson[nomObjet(P.m_DyePack)], gui = tousJson[nomObjet(P.m_GUIData)];
  const nom = gui && gui.Properties && gui.Properties.m_Name && gui.Properties.m_Name.LocalizedString;
  if (!pack || !nom || packsVus.has(pack.Name) || /Debug|Placeholder|Universal_0[0-9]$/i.test(pack.Name)) continue;
  const dyes = (pack.Properties.m_Dyes || []).map(d => [+d.R.toFixed(4), +d.G.toFixed(4), +d.B.toFixed(4)]);
  if (dyes.length < 4) continue;
  packsVus.add(pack.Name);
  const maison = /^DA_Swatch_Cloth_/.test(s.Name);
  teintures.push({ id: pack.Name.replace(/^DA_DyePack_/, ''), nom: nom.replace(/^Skin (de la |du |des |de l'|d'|de )?/i, '').replace(/^./, c => c.toUpperCase()),
    maison, hex: (pack.Properties.m_Dyes || []).map(d => d.Hex), dyes });
}
teintures.sort((a, b) => (b.maison - a.maison) || a.nom.localeCompare(b.nom, 'fr'));
// Même nom qu'une teinture de faction (« CHOM ») : on le dit, sinon deux pastilles identiques.
for (const t of teintures) if (!t.maison && teintures.some(u => u.maison && u.nom === t.nom)) t.nom += ' (variante)';
console.log(`  ${Object.keys(teinteDefaut).length} teintures par défaut,`);
console.log(`  ${Object.keys(objets).length} vêtements reliés à Mutable, ${teintures.length} teintures (${teintures.filter(t => t.maison).length} de maison)`);

// ── 1. Export des meshes absents ─────────────────────────────────────────────────
const meshes = [...new Set(Object.keys(T.tenues).map(k => resoudre(k).mesh))];
const absents = meshes.filter(m => !fs.existsSync(path.join(BRUT, nomMesh(m) + '.glb')));
if (absents.length) {
  const liste = path.join(TRAVAIL, 'meshes.txt');
  fs.writeFileSync(liste, absents.join('\n'));
  console.log(`▶ export de ${absents.length} mesh(es)…`);
  try {
    execFileSync(EXE, ['--config', path.join(EXTRACT, 'extract.config.json'), '--meshes', '--mesh-liste', liste,
      '--models', BRUT, '--only', 'aucune', '--lod', LOD, ...(opt('paks') ? ['--paks', opt('paks')] : [])], { cwd: EXTRACT, stdio: 'inherit' });
  } catch { /* les échecs sont listés par DuneExtract ; on continue avec ce qui est là */ }
}
const manquants = meshes.filter(m => !fs.existsSync(path.join(BRUT, nomMesh(m) + '.glb')));
if (manquants.length) console.warn(`⚠ ${manquants.length} mesh(es) toujours absent(s) : ${manquants.map(nomMesh).join(', ')}`);

// ── 2. Découpage en pièces ──────────────────────────────────────────────────────
const recettes = {}, index = {};
for (const cle of Object.keys(T.tenues)) {
  const r = resoudre(cle);
  if (!fs.existsSync(path.join(BRUT, nomMesh(r.mesh) + '.glb'))) continue;
  // Une entrée « meme » sans pièces propres ne sert qu'à relier ses objets : rien à découper.
  if (T.tenues[cle].meme && !T.tenues[cle].pieces) continue;
  for (const [emp, motif] of Object.entries(r.pieces)) {
    const nom = nomModele(r, cle, emp);
    recettes[nom] = { type: 'tenue', pieces: [{ glb: nomMesh(r.mesh), materiaux: motif }] };
  }
}
// Index set → emplacement → modèle (entrées « meme » comprises), lu par tools/build_cabine.js.
for (const cle of Object.keys(T.tenues)) {
  const r = resoudre(cle);
  if (!fs.existsSync(path.join(BRUT, nomMesh(r.mesh) + '.glb'))) continue;
  index[cle] = { sil: r.sil, mesh: nomMesh(r.mesh), pieces: {} };
  for (const emp of Object.keys(r.pieces)) index[cle].pieces[emp] = nomModele(r, cle, emp);
}
const fRecettes = path.join(TRAVAIL, 'recettes.json');
fs.writeFileSync(fRecettes, JSON.stringify(recettes, null, 1));
console.log(`▶ découpage : ${Object.keys(recettes).length} pièce(s)…`);
execFileSync(process.execPath, [path.join(__dirname, 'build_apercu_composites.js'), '--recettes=' + fRecettes, '--brut=' + BRUT], { stdio: 'inherit' });

// ── 3. Coloration à couches (+ catégories de teinture) ──────────────────────────
const fListe = path.join(TRAVAIL, 'liste.txt');
fs.writeFileSync(fListe, Object.keys(recettes).filter(n => fs.existsSync(path.join(BRUT, n + '.glb'))).join('\n'));
console.log('▶ coloration…');
execFileSync(process.execPath, [path.join(__dirname, 'build_colored_models.js'), '--source=' + BRUT, '--sortie=' + SORTIE,
  '--liste=' + fListe, '--surcharges', '--travail=' + path.join(TRAVAIL, 'materiaux'), ...(opt('paks') ? ['--paks=' + opt('paks')] : [])], { stdio: 'inherit' });

const faits = Object.keys(recettes).filter(n => fs.existsSync(path.join(SORTIE, n + '.glb')));
fs.writeFileSync(path.join(RACINE, 'tools', 'cabine_modeles.json'), JSON.stringify({
  _note: 'Écrit par tools/build_cabine_modeles.js : set Mutable → modèle de chaque emplacement (cabine/models/). Ne pas éditer.',
  lod: +LOD, tenues: index, objets, teinteDefaut, packs, teintures }, null, 1));
console.log(`\n${faits.length}/${Object.keys(recettes).length} pièce(s) dans ${path.relative(RACINE, SORTIE)}`);

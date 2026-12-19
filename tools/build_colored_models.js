#!/usr/bin/env node
/**
 * build_colored_models.js — Modèles du planner EN COULEURS et allégés (2026-10-24).
 *
 *   node tools/build_colored_models.js              → <base>/../models_planner/*.glb
 *   node tools/build_colored_models.js --extraire   (refait l'extraction des matériaux)
 *   node tools/build_colored_models.js --seul=SM_Truc,SM_Machin   (essai sur quelques modèles)
 *
 * Autre jeu de modèles (2026-11-27, aperçu Polar Cap tiré du client de test) — tout est
 * surchargeable, rien ne touche alors la base ni models_planner/ :
 *   --source=<dossier des .glb bruts> --sortie=<dossier> --liste=<fichier, un nom par ligne>
 *   --paks=<dossier de paks> --travail=<dossier de cache des matériaux>
 *   --surcharges  peinture par défaut « Layer Override - ColorTint » sur tous les matériaux
 *                 (sinon véhicules seulement)
 *   --teinte-brute  (cabine d'essayage, 2026-12-14) la surcharge et la teinture REMPLACENT la teinte
 *                 de la couche, sans division par la luminance de la texture : texture × couleur,
 *                 la même règle que pour les couches non teintes. Mesuré contre les icônes du jeu.
 *   --reliefs     (cabine, 2026-12-14) relief propre de chaque pièce : la carte « Mesh Normal » du
 *                 matériau (T_SK_…_N, plis, biseaux, coutures, occlusion ambiante en alpha) sort en
 *                 JPEG dans <sortie>/reliefs/ (DuneExtract --reliefs : R/V = relief, B = occlusion),
 *                 la primitive garde ses UV de pièce en TEXCOORD_1 et le nom de sa carte (extras.relief).
 *   --sans-bords  (constructeur de base, 2026-12-19) avec --reliefs : grain de surface des couches
 *                 (« Layer Normal ») seulement, jamais « Surface Edge - Normal ». Le jeu ne pose ce
 *                 relief de bords usés que sur les arêtes des bâtiments (masque de la pièce) ; étalé
 *                 sur tout un mur, il le changeait en béton concassé.
 *   --masques     (constructeur, 2026-12-19) masque propre de chaque modèle (« Mesh Mask (Non VT) »,
 *                 T_…_M, déplié sur les UV de la pièce) : la primitive garde ses UV de pièce en
 *                 TEXCOORD_1 et le nom du masque (extras.masque). JPEG 256 px dans <sortie>/masques/
 *                 (DuneExtract --masques) : R = arêtes saillantes, V = faces du dessus (sable),
 *                 B = occlusion ambiante. Le planner en tire l'ombre des creux et l'usure des bords.
 *
 * Méthode mise au point sur le tank (2026-10-24), appliquée à tous les modèles que
 * planner_pieces.json référence : le jeu n'a pas de texture « couleur » d'une pièce, son
 * matériau superpose 12 couches de la bibliothèque du jeu, et chaque morceau choisit sa
 * couche par son 2e jeu de coordonnées (TEXCOORD_1), qui pointe dans une case de la grille
 * du matériau (OpaqueLayerIndexMap). Chaque sommet prend la couleur moyenne de la texture
 * de sa couche × la teinte de la couche (« Layer ColorTint », matériau puis parents).
 * Approximation : pas d'usure, de saleté ni de motif ; la peinture personnalisable garde
 * sa couleur de base.
 *
 * TEXTURES (2026-10-24, 2e passe) : en plus de la couleur moyenne, chaque sommet garde le
 * numéro de sa couche (alpha de COLOR_0, local à la primitive) et ses coordonnées de couche
 * (TEXCOORD_0 = UV2 du jeu × « Layer Tiling »). La primitive porte dans ses extras la table
 * de ses couches { t: texture, c: teinte }. Les textures (JPEG 256 px) sont partagées par
 * toutes les pièces : models_planner/couches/*.jpg + couches.json. Le planner les applique ;
 * sans elles, il retombe sur la couleur moyenne.
 *
 * Sortie ALLÉGÉE : POSITION, NORMAL, COLOR_0 (octets normalisés), TEXCOORD_0 et indices seulement. Les
 * modèles source (base locale, tools/models_dir.js) portent 8 jeux de coordonnées, des
 * tangentes et des couleurs que le planner n'utilise pas : 545 Mo → ~150 Mo. La base source
 * reste INTACTE (c'est d'elle qu'on recalcule les couleurs) ; models_planner/ est ce qu'on
 * envoie au serveur, dans /srv/dune-map/models/, sous les mêmes noms.
 *
 * Tourne en priorité basse : l'extraction (lecture des paks) peut se faire pendant qu'on joue.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* sans effet hors Windows/Linux */ }

const RACINE = path.resolve(__dirname, '..');
const EXTRACT = path.join(RACINE, 'tools/extract');
const EXE = path.join(EXTRACT, 'bin/Release/net10.0/DuneExtract.exe');
const ARGS = process.argv.slice(2);
const opt = n => { const a = ARGS.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const SOURCE = opt('source') ? path.resolve(opt('source')) : require('./models_dir')();
const SORTIE = opt('sortie') ? path.resolve(opt('sortie')) : path.join(path.dirname(SOURCE), 'models_planner');
const TRAVAIL = opt('travail') ? path.resolve(opt('travail')) : path.join(os.tmpdir(), 'dunemap_couleurs');
const PAKS = opt('paks');
const SEUL = (ARGS.find(a => a.startsWith('--seul=')) || '').slice(7).split(',').filter(Boolean);
const SURCHARGES = ARGS.includes('--surcharges');
const BRUTE = ARGS.includes('--teinte-brute');
const RELIEFS = ARGS.includes('--reliefs');
const SANS_BORDS = ARGS.includes('--sans-bords');
const MASQUES = ARGS.includes('--masques');
const GENERATEUR = 'DuneMap tools/build_colored_models.js';
const ARGILE = [0.62, 0.56, 0.46];          // repli : matériau illisible (linéaire)
const VITRE = [0.12, 0.16, 0.2];

// ── 1. Modèles et matériaux à traiter ──────────────────────────────────────────
const pieces = JSON.parse(fs.readFileSync(path.join(RACINE, 'planner_pieces.json'), 'utf8')).pieces;
// Maquettes de véhicules (SM_ProxyMesh, gris « blockout ») restées faute de pièces dans cette
// pose : elles prennent la peinture principale du véhicule recomposé (couche la plus étendue,
// sa teinte, son grain), projetée sur la maquette. Une seule couleur, mais plus d'argile.
const PROXY_LIVREE = {
  SM_ProxyMesh_Choam_Ornithopter_Light: 'SM_Composite_AOL_Ornithopter_Light',
  SM_ProxyMesh_Atreides_Ornithopter_Medium_Folded: 'SM_Composite_AMO_Ornithopter_Medium',
  SM_ProxyMesh_Choam_Ornithopter_Transport_Folded: 'SM_Composite_CTO_Ornithopter_Transport',
};
let modeles = opt('liste')
  ? fs.readFileSync(opt('liste'), 'utf8').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  : [...new Set(pieces.map(p => p.mesh).filter(Boolean))];
if (SEUL.length) modeles = modeles.filter(m => SEUL.includes(m) || Object.entries(PROXY_LIVREE).some(([px, c]) => c === m && SEUL.includes(px)));
modeles.sort((a, b) => (Object.values(PROXY_LIVREE).includes(b) ? 1 : 0) - (Object.values(PROXY_LIVREE).includes(a) ? 1 : 0));
const lireGlb = f => {
  const b = fs.readFileSync(f), len = b.readUInt32LE(12);
  return { json: JSON.parse(b.slice(20, 20 + len).toString()), bin: b.slice(20 + len + 8) };
};
const nomsMateriaux = new Set();
// Posables de la 1.6 (planner_utilities.json, champ `since`) : leur peinture par défaut est dans
// « Layer Override - ColorTint », comme les véhicules. Sans cette règle, le pipeline du planner
// (sans --surcharges) les ressortait gris/blancs à chaque passage (vécu le 2026-11-30 sur /v2,
// puis recréé par l'étape `couleurs` le 2026-12-01). Leurs matériaux prennent donc la surcharge.
const MODELES_SURCHARGE = new Set();
try {
  const u = JSON.parse(fs.readFileSync(path.join(RACINE, 'planner_utilities.json'), 'utf8'));
  const liste = Array.isArray(u) ? u : (u.utilities || u.items || Object.values(u).find(Array.isArray) || []);
  for (const x of liste) if (x && x.since && x.mesh) MODELES_SURCHARGE.add(x.mesh);
} catch { /* sans planner_utilities.json : pas de surcharge supplémentaire */ }
// Toutes les machines et tous les utilitaires du constructeur (2026-12-19) : citernes, générateurs,
// fabricateurs, raffineries… tiennent eux aussi leur peinture de « Layer Override - ColorTint »
// (parent ML_Env_Prop_Choam_Machinery_0Parent : crème FFEBC4 et brun rouille A66A3F sur des couches
// « Painted_01_Tintable » dont la teinte simple est BLANCHE). Limité aux posables avant : ils
// sortaient blancs, seuls les masques (creux, arêtes) leur donnaient du relief. Les structures
// (murs, sols, fondations) gardent leur règle : pas de surcharge.
for (const p of pieces) if (p.mesh && (p.is_utility || p.is_machine)) MODELES_SURCHARGE.add(p.mesh);
const MATS_SURCHARGE = new Set();
for (const m of modeles) {
  const f = path.join(SOURCE, m + '.glb');
  if (!fs.existsSync(f)) continue;
  const g = lireGlb(f);
  if ((g.json.asset.generator || '').startsWith('DuneMap')) continue;   // déjà produit par nous (tank)
  for (const mat of g.json.materials || []) if (mat.name) {
    nomsMateriaux.add(mat.name);
    if (MODELES_SURCHARGE.has(m)) MATS_SURCHARGE.add(mat.name);
  }
}
fs.mkdirSync(TRAVAIL, { recursive: true });
const listeMat = path.join(TRAVAIL, 'materiaux.txt');
const dejaListe = fs.existsSync(listeMat) ? new Set(fs.readFileSync(listeMat, 'utf8').split('\n')) : new Set();
const manquants = [...nomsMateriaux].filter(n => !dejaListe.has(n));
if (ARGS.includes('--extraire') || manquants.length) {
  fs.writeFileSync(listeMat, [...new Set([...dejaListe, ...nomsMateriaux])].filter(Boolean).join('\n'));
  console.log(`▶ extraction de ${nomsMateriaux.size} matériaux et des textures de leurs couches (priorité basse)…`);
  execFileSync(EXE, ['--config', path.join(EXTRACT, 'extract.config.json'), '--materiaux', listeMat, '--models', TRAVAIL, ...(PAKS ? ['--paks', PAKS] : [])],
    { cwd: EXTRACT, stdio: ['ignore', 'inherit', 'inherit'] });
} else console.log(`(extraction en cache : ${TRAVAIL})`);

// ── 2. Matériaux : couches, teintes, grille ──────────────────────────────────────
const jsonParNom = {};
(function indexer(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) indexer(p);
    else if (e.name.endsWith('.json')) jsonParNom[e.name.slice(0, -5)] = p;
  }
})(path.join(TRAVAIL, 'json'));
const lireMat = nom => jsonParNom[nom] ? JSON.parse(fs.readFileSync(jsonParNom[nom], 'utf8')) : null;
const nomDepuisChemin = p => String(p || '').replace(/\.\d+$/, '').replace(/\.[^/.]+$/, '').split('/').pop();

const infos = {};
function infoMateriau(nom) {
  if (nom in infos) return infos[nom];
  const chaine = [];
  for (let doc = lireMat(nom), n = 0; doc && n < 8; n++) {
    const ex = Array.isArray(doc) ? doc : [doc];
    const principal = ex.find(e => /Material/.test(e.Type || '')) || ex[0];
    chaine.push({ ex, props: principal.Properties || {} });
    const parent = principal.Properties && principal.Properties.Parent;   // peut être null (référence vide)
    doc = parent && parent.ObjectPath ? lireMat(nomDepuisChemin(parent.ObjectPath)) : null;
  }
  let textures = null, grille = null, couleurPlate = null, categories = null, relief = null, normales = null, bords = null, masque = null;
  const teintes = {}, repetitions = {}, surcharges = {}, forceN = {}, forceBord = {}, presets = {};
  // Tableau de textures d'un paramètre (« Layer Normal », « Surface Edge - Normal »…) : chemins moteur.
  const tableau = (ex, props, nomParam) => {
    const ref = (props.TextureParameterValues || []).find(t => t.ParameterInfo.Name === nomParam && t.ParameterInfo.Association === 'GlobalParameter');
    const nomRef = ref && ref.ParameterValue && String(ref.ParameterValue.ObjectName).split(':').pop().replace(/'$/, '');
    const tab = nomRef && ex.find(e => e.Type === 'Texture2DRefArray' && e.Name === nomRef);
    return tab ? tab.Properties.Textures.map(t => (t && t.ObjectPath) || null) : null;
  };
  // Véhicules : leur peinture est personnalisable, la texture de base est blanche et la couleur
  // par défaut (celle du pack de teintes de la faction) est dans « Layer Override - ColorTint ».
  // --surcharges : la même règle pour TOUS les matériaux (aperçu Polar Cap : les nouveaux
  // posables, raffinerie rapide, refroidisseur…, tiennent aussi leur peinture par défaut de
  // « Layer Override - ColorTint », alpha 1 = actif). Sans l'option, véhicules seulement.
  const vehicule = SURCHARGES || MATS_SURCHARGE.has(nom) || chaine.some(({ ex }) => ex.some(e => /^MI?_DuneMaster_(LayeredMaterial_)?Vehicles?$/.test(e.Name || '')));
  for (const { ex, props } of chaine) {
    if (!grille && props.OpaqueLayerIndexMap && props.OpaqueLayerIndexMap.ObjectPath) grille = nomDepuisChemin(props.OpaqueLayerIndexMap.ObjectPath);
    // Catégorie de teinture de chaque couche (2026-12-14, cabine d'essayage) : 0 = pas de teinture,
    // 1..4 = TransmogLayer1..4 (enum ETransmogPerLayerCategory). La couleur n du pack de teinture
    // va sur les couches de catégorie n. Le matériau le plus proche fait foi.
    const sl = props.StaticParametersRuntime && props.StaticParametersRuntime.StaticLayerData;
    if (!categories && sl && sl[0] && Array.isArray(sl[0].LayerCategories) && sl[0].LayerCategories.some(Boolean)) categories = sl[0].LayerCategories;
    // Relief des matières (--reliefs) : « Layer Normal » par couche, et « Surface Edge - Normal » là où le
    // matériau lui donne une force (matelassage du pantalon des Convoyeurs d'eau). Couches de VERRE
    // (préréglage MLP_Glass_*, visières) repérées par leur préréglage. Le plus proche fait foi.
    if (!normales) normales = tableau(ex, props, 'Layer Normal');
    if (!bords) bords = tableau(ex, props, 'Surface Edge - Normal');
    const ol = props.StaticParametersRuntime && props.StaticParametersRuntime.StaticLayerData && props.StaticParametersRuntime.StaticLayerData[0] && props.StaticParametersRuntime.StaticLayerData[0].OpaqueLayers;
    if (Array.isArray(ol)) ol.forEach((x, i) => { if (x && x.ObjectName && !(i in presets)) presets[i] = String(x.ObjectName); });
    for (const v of props.ScalarParameterValues || []) {
      const i = v.ParameterInfo.Index;
      if (v.ParameterInfo.Name === 'Layer Normal Strength' && !(i in forceN)) forceN[i] = v.ParameterValue;
      if (v.ParameterInfo.Name === 'Surface Edge - NormalStrength' && !(i in forceBord)) forceBord[i] = v.ParameterValue;
    }
    // Relief propre de la pièce (« Mesh Normal », paramètre global) : le matériau le plus proche fait foi.
    for (const v of props.TextureParameterValues || []) {
      if (!relief && v.ParameterInfo.Name === 'Mesh Normal' && v.ParameterValue && v.ParameterValue.ObjectPath
        && !/FlatNormal|_Dev_|MaterialPreview/i.test(v.ParameterValue.ObjectPath)) relief = v.ParameterValue.ObjectPath;
      if (!masque && v.ParameterInfo.Name === 'Mesh Mask (Non VT)' && v.ParameterInfo.Association === 'GlobalParameter'
        && v.ParameterValue && v.ParameterValue.ObjectPath && /\/T_[^/]*_M\.\d+$/.test(v.ParameterValue.ObjectPath)) masque = v.ParameterValue.ObjectPath;
    }
    for (const v of props.ScalarParameterValues || []) {
      if (v.ParameterInfo.Name === 'Layer Tiling' && !(v.ParameterInfo.Index in repetitions)) repetitions[v.ParameterInfo.Index] = v.ParameterValue;
    }
    for (const v of props.VectorParameterValues || []) {
      const nm = v.ParameterInfo.Name, c = v.ParameterValue;
      if (nm === 'Layer ColorTint' && !(v.ParameterInfo.Index in teintes)) teintes[v.ParameterInfo.Index] = [c.R, c.G, c.B];
      if (vehicule && nm === 'Layer Override - ColorTint' && c.A > 0 && !(v.ParameterInfo.Index in surcharges)) surcharges[v.ParameterInfo.Index] = [c.R, c.G, c.B];
      if (!couleurPlate && /^(Base ?Color|Color|Tint|Albedo)$/i.test(nm)) couleurPlate = [c.R, c.G, c.B];
    }
    if (!textures) {
      const ref = (props.TextureParameterValues || []).find(t => t.ParameterInfo.Name === 'Layer BaseColor');
      const nomRef = ref && ref.ParameterValue && String(ref.ParameterValue.ObjectName).split(':').pop().replace(/'$/, '');
      const tab = nomRef && ex.find(e => e.Type === 'Texture2DRefArray' && e.Name === nomRef);
      if (tab) textures = tab.Properties.Textures.map(t => nomDepuisChemin(t && t.ObjectPath));
    }
  }
  return (infos[nom] = chaine.length ? { textures, teintes, repetitions, surcharges, grille, couleurPlate, categories, relief, normales, bords, forceN, forceBord, presets, masque } : null);
}

// ── 3. PNG (8 bits, non entrelacé) et couleurs moyennes ────────────────────────────
function lirePng(f) {
  const b = fs.readFileSync(f);
  let pos = 8, w, h, type;
  const idat = [];
  while (pos < b.length) {
    const len = b.readUInt32BE(pos), nom = b.toString('ascii', pos + 4, pos + 8), d = b.slice(pos + 8, pos + 8 + len);
    if (nom === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12] !== 0) throw new Error(`PNG non géré : ${f}`); type = d[9]; }
    else if (nom === 'IDAT') idat.push(d);
    pos += 12 + len;
  }
  const canaux = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  const brut = zlib.inflateSync(Buffer.concat(idat)), ligne = w * canaux, data = Buffer.alloc(h * ligne);
  for (let y = 0; y < h; y++) {
    const f0 = brut[y * (ligne + 1)], src = brut.subarray(y * (ligne + 1) + 1, (y + 1) * (ligne + 1));
    for (let x = 0; x < ligne; x++) {
      const a = x >= canaux ? data[y * ligne + x - canaux] : 0, bb = y ? data[(y - 1) * ligne + x] : 0;
      const c = (x >= canaux && y) ? data[(y - 1) * ligne + x - canaux] : 0;
      let v = src[x];
      if (f0 === 1) v += a; else if (f0 === 2) v += bb; else if (f0 === 3) v += (a + bb) >> 1;
      else if (f0 === 4) { const p = a + bb - c, pa = Math.abs(p - a), pb = Math.abs(p - bb), pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? bb : c); }
      data[y * ligne + x] = v & 255;
    }
  }
  return { w, h, canaux, data };
}
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const cacheTex = {};
function texture(nom) {
  if (nom in cacheTex) return cacheTex[nom];
  const f = path.join(TRAVAIL, 'textures', nom + '.png');
  return (cacheTex[nom] = fs.existsSync(f) ? lirePng(f) : null);
}
const moyennes = {};
function moyenne(nom) {
  if (nom in moyennes) return moyennes[nom];
  const t = texture(nom);
  if (!t) return (moyennes[nom] = null);
  const s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < t.w * t.h; i += 3) { for (let k = 0; k < 3; k++) s[k] += lin(t.data[i * t.canaux + Math.min(k, t.canaux - 1)]); n++; }
  return (moyennes[nom] = s.map(v => v / n));
}

// ── 4. Un modèle : couleurs par sommet, fichier allégé ───────────────────────────
const lire = (g, id, comps) => {
  const a = g.json.accessors[id], bv = g.json.bufferViews[a.bufferView];
  const base = (bv.byteOffset || 0) + (a.byteOffset || 0), pas = bv.byteStride || comps * 4, out = new Float32Array(a.count * comps);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < comps; k++) out[i * comps + k] = g.bin.readFloatLE(base + i * pas + k * 4);
  return out;
};
const lireIdx = (g, id) => {
  const a = g.json.accessors[id], bv = g.json.bufferViews[a.bufferView], base = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const t = { 5121: 1, 5123: 2, 5125: 4 }[a.componentType], out = new Uint32Array(a.count);
  for (let i = 0; i < a.count; i++) out[i] = t === 4 ? g.bin.readUInt32LE(base + i * 4) : t === 2 ? g.bin.readUInt16LE(base + i * 2) : g.bin[base + i];
  return out;
};
const texturesUtilisees = new Set();
const reliefsTenues = new Set(), reliefsArmes = new Set();     // chemins moteur des cartes « Mesh Normal »
const normalesCouches = new Set();                             // chemins moteur des reliefs de matière
const masquesPieces = new Set();                               // chemins moteur des masques de bâtiment (--masques)
// « Surface Edge - Normal » d'une couche : seulement si le matériau lui donne une force et une vraie texture.
const forceBordValide = (info, couche) => !SANS_BORDS && info.forceBord[couche] > 0 && info.bords && info.bords[couche] && !/_Dev_/i.test(info.bords[couche]);
// Teinte d'une couche. Couleur de surcharge (véhicules) : elle REMPLACE la couleur de la couche ;
// divisée par la luminance moyenne de la texture, pour que texture × teinte retombe en moyenne
// sur elle tout en gardant le grain de la texture.
// --teinte-brute (cabine, 2026-12-14) : PAS de division. Divisée, une couche teinte sortait 4 à 6 fois
// plus claire que ses voisines non teintes (textures « Neut » de luminance 0,17 à 0,46) : bleus
// délavés, rouges qui viraient à l'orange une fois éclairés. Brute, les moyennes de couleur des
// torses retombent sur celles des icônes du jeu (Convoyeurs 115,114,120 contre 112,114,121).
function teinteCouche(info, couche) {
  const s = info.surcharges && info.surcharges[couche];
  if (!s) return info.teintes[couche] || [1, 1, 1];
  if (BRUTE) return s;
  const m = info.textures && moyenne(info.textures[couche]);
  const lum = m ? Math.max(0.05, 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) : 1;
  return s.map(v => v / lum);
}
// Peinture dominante de chaque véhicule recomposé : « matériau|couche » → sommets + densité
// des coordonnées de couche (unités d'UV par mètre, pour garder l'échelle du grain).
const dominantes = {};
function noterDominante(nomModele, nomMat, couche) {
  const d = dominantes[nomModele] || (dominantes[nomModele] = new Map());
  const cle = nomMat + '|' + couche, e = d.get(cle) || { n: 0, nomMat, couche, du: 0, dp: 0 };
  e.n++;
  d.set(cle, e);
  return e;
}
function densite(e, pos, uv2, a, b) {
  const dp = Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
  if (dp < 0.05) return;
  e.dp += dp; e.du += Math.hypot(uv2[a * 2] - uv2[b * 2], uv2[a * 2 + 1] - uv2[b * 2 + 1]);
}
const stats = { modeles: 0, avant: 0, apres: 0, sommets: 0, couches: 0, plats: 0, repli: 0, sansTexture: new Set(), sansMat: new Set() };

function colorer(nomModele) {
  const src = path.join(SOURCE, nomModele + '.glb'), dst = path.join(SORTIE, nomModele + '.glb');
  if (!fs.existsSync(src)) return;
  const g = lireGlb(src);
  stats.avant += fs.statSync(src).size;
  const estRecompose = Object.values(PROXY_LIVREE).includes(nomModele);
  if ((g.json.asset.generator || '').startsWith('DuneMap')) {        // déjà allégé et coloré (tank)
    fs.copyFileSync(src, dst); stats.apres += fs.statSync(dst).size; stats.modeles++; return;
  }
  const meshesSortie = [];
  // Maquette : la peinture dominante de son véhicule, partout.
  const ref = PROXY_LIVREE[nomModele] && dominantes[PROXY_LIVREE[nomModele]];
  // La couche 0 d'abord : la peinture principale, celle que le joueur personnalise (vert sur
  // l'orni moyen Atréides, crème sur le transport CHOAM) ; parmi elles, la plus étendue. Sur
  // les véhicules TOUTES les couches ont une couleur de faction : l'étendue seule choisissait
  // le métal des ailes, qui couvre plus de sommets que la caisse.
  const livree = ref && [...ref.values()].sort((a, b) => (a.couche === 0 ? 0 : 1) - (b.couche === 0 ? 0 : 1) || b.n - a.n)[0];
  for (const m of g.json.meshes || []) {
    const prims = [];
    for (const p of m.primitives) {
      const nomMat = (g.json.materials && g.json.materials[p.material] || {}).name || '';
      if (livree) { prims.push(peindreMaquette(g, p, livree)); continue; }
      if (/Decal|_DM$/i.test(nomMat)) continue;                        // décalcomanies : rien à voir de loin
      const info = infoMateriau(nomMat);
      if (!info) stats.sansMat.add(nomMat);
      const pos = lire(g, p.attributes.POSITION, 3);
      const nor = p.attributes.NORMAL != null ? lire(g, p.attributes.NORMAL, 3) : null;
      const n = pos.length / 3, col = new Uint8Array(n * 4);
      const grille = info && info.textures && info.grille ? texture(info.grille) : null;
      const uv = grille && p.attributes.TEXCOORD_1 != null ? lire(g, p.attributes.TEXCOORD_1, 2) : null;
      // UV2 du jeu : coordonnées répétées des couches (UV0 = dépliage unique de la pièce).
      const uv2 = uv && p.attributes.TEXCOORD_2 != null ? lire(g, p.attributes.TEXCOORD_2, 2) : null;
      const uvc = uv2 ? new Float32Array(n * 2) : null;
      const locales = new Map(), table = [];             // couche du matériau → n° local
      const localeDe = couche => {
        if (!locales.has(couche)) {
          const tex = info.textures[couche] || null, tn = teinteCouche(info, couche);
          if (tex) texturesUtilisees.add(tex);
          locales.set(couche, table.length);
          const entree = { t: tex, c: tn.map(v => +Math.min(4, Math.max(0, v)).toFixed(4)) };
          // Couche teignable : sa catégorie (k) et, hors --teinte-brute, la luminance moyenne de sa
          // texture (l), pour qu'une teinture remplace la couleur en gardant le grain (même règle que
          // les surcharges). En teinte brute, pas de l : la teinture s'applique telle quelle.
          const k = info.categories && info.categories[couche];
          if (k > 0) {
            entree.k = k;
            if (!BRUTE) {
              const m = tex && moyenne(tex);
              entree.l = +(m ? Math.max(0.05, 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) : 1).toFixed(4);
            }
          }
          if (RELIEFS) {
            const bord = forceBordValide(info, couche);
            const np = bord ? info.bords[couche] : (info.normales && info.normales[couche]);
            if (np && !/FlatNormal|_Dev_/i.test(np)) {
              entree.n = nomDepuisChemin(np);
              const f = bord ? info.forceBord[couche] : (info.forceN[couche] ?? 1);
              if (f !== 1) entree.ns = +Math.min(2, f).toFixed(3);
              normalesCouches.add(np);
            }
            if (/Glass/i.test(info.presets[couche] || '')) entree.v = 1;
          }
          table.push(entree);
        }
        return locales.get(couche);
      };
      let plate = null;
      if (!uv) {
        plate = /glass|glas|vitre|window/i.test(nomMat) ? VITRE
          : (info && info.couleurPlate) ? info.couleurPlate
          : (info && info.textures && moyenne(info.textures[0])) ? info.textures.length && moyenne(info.textures[0]).map((v, k) => v * ((info.teintes[0] || [1, 1, 1])[k]))
          : ARGILE;
        if (plate === ARGILE) stats.repli += n; else stats.plats += n;
      } else stats.couches += n;
      for (let i = 0; i < n; i++) {
        let c = plate;
        if (!c) {
          const fu = uv[i * 2] - Math.floor(uv[i * 2]), fv = uv[i * 2 + 1] - Math.floor(uv[i * 2 + 1]);   // la grille se répète
          const x = Math.min(grille.w - 1, Math.floor(fu * grille.w)), y = Math.min(grille.h - 1, Math.floor(fv * grille.h));
          const couche = Math.min(info.textures.length - 1, grille.data[(y * grille.w + x) * grille.canaux]);
          const base = moyenne(info.textures[couche]);
          if (!base) stats.sansTexture.add(info.textures[couche]);
          const t = teinteCouche(info, couche);
          c = (base || ARGILE).map((v, k) => v * t[k]);
          if (uvc) {
            col[i * 4 + 3] = localeDe(couche);
            if (estRecompose) noterDominante(nomModele, nomMat, couche);
            const rep = info.repetitions[couche] ?? 1;
            uvc[i * 2] = uv2[i * 2] * rep; uvc[i * 2 + 1] = uv2[i * 2 + 1] * rep;
          } else col[i * 4 + 3] = 255;
        } else col[i * 4 + 3] = 255;                                    // 255 = pas de texture
        for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.round(255 * Math.min(1, Math.max(0, c[k])));
      }
      const idx = p.indices != null ? lireIdx(g, p.indices) : Uint32Array.from({ length: n }, (_, i) => i);
      if (estRecompose && uvc) {                     // densité des UV de couche, sur les arêtes
        const d = dominantes[nomModele];
        for (let k = 0; k + 2 < idx.length && k < 30000; k += 3) {
          const a = idx[k], b = idx[k + 1];
          if (col[a * 4 + 3] !== col[b * 4 + 3]) continue;
          const couche = [...locales.entries()].find(([, l]) => l === col[a * 4 + 3]);
          const e = couche && d && d.get(nomMat + '|' + couche[0]);
          if (e) densite(e, pos, uv2, a, b);
        }
      }
      // Relief de la pièce (--reliefs) : ses UV propres (UV0 du jeu) et le nom de sa carte.
      let uvp = null, relief = null;
      if (RELIEFS && table.length && uvc && info && info.relief && p.attributes.TEXCOORD_0 != null) {
        uvp = lire(g, p.attributes.TEXCOORD_0, 2);
        relief = info.relief.slice(info.relief.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '');
        (/^CABW_/.test(nomModele) ? reliefsArmes : reliefsTenues).add(info.relief);
      }
      let masque = null;
      if (MASQUES && table.length && uvc && info && info.masque && p.attributes.TEXCOORD_0 != null) {
        if (!uvp) uvp = lire(g, p.attributes.TEXCOORD_0, 2);
        masque = nomDepuisChemin(info.masque);
        masquesPieces.add(info.masque);
      }
      prims.push({ pos, nor, col, uvc: table.length ? uvc : null, uvp, relief, masque, couches: table, idx: n <= 65535 ? Uint16Array.from(idx) : idx });
      stats.sommets += n;
    }
    meshesSortie.push({ name: m.name, prims });
  }
  // Nœuds : on garde ceux qui portent un mesh, avec leur transformation (hiérarchie à plat).
  const noeuds = (g.json.nodes || []).filter(nd => nd.mesh != null).map(nd => {
    const o = { mesh: nd.mesh, name: nd.name };
    for (const k of ['matrix', 'translation', 'rotation', 'scale']) if (nd[k]) o[k] = nd[k];
    return o;
  });
  ecrireGlb(dst, meshesSortie, noeuds);
  stats.apres += fs.statSync(dst).size;
  stats.modeles++;
}

// Maquette repeinte : une couche (texture + teinte de la peinture dominante), coordonnées
// projetées depuis la position selon la face (axe dominant de la normale), à la densité du
// véhicule recomposé.
function peindreMaquette(g, p, livree) {
  const info = infoMateriau(livree.nomMat), couche = livree.couche;
  const pos = lire(g, p.attributes.POSITION, 3);
  const nor = p.attributes.NORMAL != null ? lire(g, p.attributes.NORMAL, 3) : null;
  const n = pos.length / 3, col = new Uint8Array(n * 4), uvc = new Float32Array(n * 2);
  const tex = info.textures[couche] || null, tn = teinteCouche(info, couche);
  if (tex) texturesUtilisees.add(tex);
  const base = (tex && moyenne(tex)) || ARGILE, c = base.map((v, k) => v * tn[k]);
  const d = (livree.dp ? livree.du / livree.dp : 1) * (info.repetitions[couche] ?? 1);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.round(255 * Math.min(1, Math.max(0, c[k])));
    col[i * 4 + 3] = 0;
    const ax = nor ? Math.abs(nor[i * 3]) : 0, ay = nor ? Math.abs(nor[i * 3 + 1]) : 1, az = nor ? Math.abs(nor[i * 3 + 2]) : 0;
    const [u, v] = ay >= ax && ay >= az ? [pos[i * 3], pos[i * 3 + 2]] : ax >= az ? [pos[i * 3 + 2], pos[i * 3 + 1]] : [pos[i * 3], pos[i * 3 + 1]];
    uvc[i * 2] = u * d; uvc[i * 2 + 1] = v * d;
  }
  const idx = p.indices != null ? lireIdx(g, p.indices) : Uint32Array.from({ length: n }, (_, i) => i);
  stats.couches += n; stats.sommets += n;
  return { pos, nor, col, uvc, couches: [{ t: tex, c: tn.map(v => +Math.min(4, Math.max(0, v)).toFixed(4)) }],
    idx: n <= 65535 ? Uint16Array.from(idx) : idx };
}

function ecrireGlb(f, meshes, noeuds) {
  const morceaux = [], vues = [], acces = [];
  let dec = 0;
  const ajouter = (t, cible) => {
    const buf = Buffer.from(t.buffer, t.byteOffset, t.byteLength);
    morceaux.push(buf); vues.push({ buffer: 0, byteOffset: dec, byteLength: buf.length, ...(cible ? { target: cible } : {}) });
    dec += buf.length; while (dec % 4) { morceaux.push(Buffer.alloc(1)); dec++; }
    return vues.length - 1;
  };
  const gltfMeshes = meshes.map(m => ({ name: m.name, primitives: m.prims.map(p => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.pos.length; i++) { mn[i % 3] = Math.min(mn[i % 3], p.pos[i]); mx[i % 3] = Math.max(mx[i % 3], p.pos[i]); }
    const n = p.pos.length / 3, attr = {};
    acces.push({ bufferView: ajouter(p.pos, 34962), componentType: 5126, count: n, type: 'VEC3', min: mn, max: mx }); attr.POSITION = acces.length - 1;
    if (p.nor) { acces.push({ bufferView: ajouter(p.nor, 34962), componentType: 5126, count: n, type: 'VEC3' }); attr.NORMAL = acces.length - 1; }
    acces.push({ bufferView: ajouter(p.col, 34962), componentType: 5121, normalized: true, count: n, type: 'VEC4' }); attr.COLOR_0 = acces.length - 1;
    if (p.uvc) { acces.push({ bufferView: ajouter(p.uvc, 34962), componentType: 5126, count: n, type: 'VEC2' }); attr.TEXCOORD_0 = acces.length - 1; }
    // UV de pièce (reliefs, masques) : en entiers 16 bits normalisés quand elles tiennent dans [0, 1]
    // (glTF le permet sans extension ; −22 Mo sur le catalogue, 2026-12-19), en flottants sinon.
    if (p.uvp) {
      const dansUn = p.uvp.every(v => v >= -1e-4 && v <= 1 + 1e-4);
      const uv = dansUn ? Uint16Array.from(p.uvp, v => Math.round(Math.min(1, Math.max(0, v)) * 65535)) : p.uvp;
      acces.push({ bufferView: ajouter(uv, 34962), componentType: dansUn ? 5123 : 5126, ...(dansUn ? { normalized: true } : {}), count: n, type: 'VEC2' });
      attr.TEXCOORD_1 = acces.length - 1;
    }
    acces.push({ bufferView: ajouter(p.idx, 34963), componentType: p.idx instanceof Uint16Array ? 5123 : 5125, count: p.idx.length, type: 'SCALAR' });
    return { attributes: attr, indices: acces.length - 1, material: 0, ...(p.uvc ? { extras: { couches: p.couches, ...(p.relief ? { relief: p.relief } : {}), ...(p.masque ? { masque: p.masque } : {}) } } : {}) };
  }) }));
  const gltf = {
    asset: { version: '2.0', generator: GENERATEUR },
    scene: 0, scenes: [{ nodes: noeuds.map((_, i) => i) }], nodes: noeuds, meshes: gltfMeshes,
    materials: [{ name: 'couleurs_des_couches', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.1, roughnessFactor: 0.85 }, doubleSided: true }],
    accessors: acces, bufferViews: vues, buffers: [{ byteLength: dec }],
  };
  let js = Buffer.from(JSON.stringify(gltf));
  while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]);
  const bin = Buffer.concat(morceaux);
  const tete = Buffer.alloc(12); tete.write('glTF', 0); tete.writeUInt32LE(2, 4); tete.writeUInt32LE(28 + js.length + bin.length, 8);
  const bj = Buffer.alloc(8); bj.writeUInt32LE(js.length, 0); bj.write('JSON', 4);
  const bb = Buffer.alloc(8); bb.writeUInt32LE(bin.length, 0); bb.write('BIN\0', 4);
  fs.writeFileSync(f, Buffer.concat([tete, bj, js, bb, bin]));
}

// ── 5. Tous les modèles ─────────────────────────────────────────────────────────────
fs.mkdirSync(SORTIE, { recursive: true });
console.log(`▶ ${modeles.length} modèle(s) → ${SORTIE}`);
for (const m of modeles) {
  try { colorer(m); } catch (e) { console.warn(`  ✘ ${m} : ${e.message}`); }
}
// Textures des couches, partagées par toutes les pièces : JPEG copiés tels quels + leur liste.
const DOSSIER_COUCHES = path.join(SORTIE, 'couches');
fs.mkdirSync(DOSSIER_COUCHES, { recursive: true });
// --seul ou --liste : les autres modèles du dossier gardent leurs textures, la liste se complète au lieu
// d'être refaite (2026-11-30 : un --liste de 64 modèles avait réduit couches.json à leurs 41 textures).
const ancienneListe = path.join(SORTIE, 'couches.json');
// Reliefs de matière déjà listés : gardés aussi (2026-12-19 : un --seul les effaçait, la liste réécrite
// ci-dessous n'ayant plus que les textures quand l'étape des reliefs relisait « normales »).
let anciennesNormales = [];
if ((SEUL.length || opt('liste')) && fs.existsSync(ancienneListe)) {
  const ancien = JSON.parse(fs.readFileSync(ancienneListe, 'utf8'));
  for (const nom of ancien.textures || []) texturesUtilisees.add(nom);
  anciennesNormales = ancien.normales || [];
}
const listeCouches = [...texturesUtilisees].sort().filter(nom => {
  const src = path.join(TRAVAIL, 'textures', nom + '.jpg'), dst = path.join(DOSSIER_COUCHES, nom + '.jpg');
  // Texture d'une passe précédente (autre dossier de travail) : déjà dans la sortie, on la garde.
  if (!fs.existsSync(src)) return fs.existsSync(dst);
  fs.copyFileSync(src, dst);
  return true;
});
const poidsCouches = listeCouches.reduce((s, nom) => s + fs.statSync(path.join(DOSSIER_COUCHES, nom + '.jpg')).size, 0);
fs.writeFileSync(path.join(SORTIE, 'couches.json'), JSON.stringify({
  _note: 'Écrit par tools/build_colored_models.js : textures de couches appliquées par le planner (couches/<nom>.jpg).',
  textures: listeCouches, ...(anciennesNormales.length ? { normales: anciennesNormales } : {}) }) + '\n');
// Reliefs (--reliefs) : JPEG déjà faits gardés (DuneExtract les saute). Tenues en 1024 px (grandes à
// l'écran), armes en 512 px.
if (RELIEFS) {
  const dossierR = path.join(SORTIE, 'reliefs');
  fs.mkdirSync(dossierR, { recursive: true });
  for (const [liste, taille] of [[reliefsTenues, 1024], [reliefsArmes, 512]]) {
    if (!liste.size) continue;
    const f = path.join(TRAVAIL, `reliefs_${taille}.txt`);
    fs.writeFileSync(f, [...liste].join('\n'));
    console.log(`▶ ${liste.size} relief(s) en ${taille} px…`);
    execFileSync(EXE, ['--config', path.join(EXTRACT, 'extract.config.json'), '--reliefs', '@' + f, '--models', dossierR, '--taille', String(taille),
      ...(PAKS ? ['--paks', PAKS] : [])], { cwd: EXTRACT, stdio: ['ignore', 'inherit', 'inherit'] });
  }
  const poids = fs.readdirSync(dossierR).reduce((s, n) => s + fs.statSync(path.join(dossierR, n)).size, 0);
  console.log(`  reliefs : ${fs.readdirSync(dossierR).length} carte(s), ${(poids / 1048576).toFixed(1)} Mo → ${dossierR}`);
  // Reliefs de matière : 256 px comme les couleurs de couche, listés dans couches.json (« normales »).
  const dossierN = path.join(SORTIE, 'couches_n');
  fs.mkdirSync(dossierN, { recursive: true });
  if (normalesCouches.size) {
    const f = path.join(TRAVAIL, 'normales_couches.txt');
    fs.writeFileSync(f, [...normalesCouches].join('\n'));
    execFileSync(EXE, ['--config', path.join(EXTRACT, 'extract.config.json'), '--reliefs', '@' + f, '--models', dossierN, '--taille', '256',
      ...(PAKS ? ['--paks', PAKS] : [])], { cwd: EXTRACT, stdio: ['ignore', 'inherit', 'inherit'] });
  }
  const fc = path.join(SORTIE, 'couches.json'), cj = JSON.parse(fs.readFileSync(fc, 'utf8'));
  const deja = (SEUL.length || opt('liste')) ? (cj.normales || []) : [];
  cj.normales = [...new Set([...deja, ...[...normalesCouches].map(nomDepuisChemin)])].sort()
    .filter(n => fs.existsSync(path.join(dossierN, n + '.jpg')));
  fs.writeFileSync(fc, JSON.stringify(cj) + '\n');
  console.log(`  reliefs de matière : ${cj.normales.length} → ${dossierN}`);
}
if (MASQUES && masquesPieces.size) {
  const dossierM = path.join(SORTIE, 'masques');
  fs.mkdirSync(dossierM, { recursive: true });
  const f = path.join(TRAVAIL, 'masques_pieces.txt');
  fs.writeFileSync(f, [...masquesPieces].join('\n'));
  console.log(`▶ ${masquesPieces.size} masque(s) en 256 px…`);
  execFileSync(EXE, ['--config', path.join(EXTRACT, 'extract.config.json'), '--masques', '@' + f, '--models', dossierM, '--taille', '256',
    ...(PAKS ? ['--paks', PAKS] : [])], { cwd: EXTRACT, stdio: ['ignore', 'inherit', 'inherit'] });
  const poids = fs.readdirSync(dossierM).reduce((s, n) => s + fs.statSync(path.join(dossierM, n)).size, 0);
  console.log(`  masques : ${fs.readdirSync(dossierM).length} fichier(s), ${(poids / 1048576).toFixed(1)} Mo → ${dossierM}`);
}
const pc = v => Math.round(100 * v / Math.max(1, stats.sommets));
console.log(`✔ ${stats.modeles} modèle(s) — ${(stats.avant / 1048576).toFixed(0)} Mo → ${(stats.apres / 1048576).toFixed(0)} Mo`);
console.log(`  sommets : ${stats.sommets} — par couches ${pc(stats.couches)} %, couleur unie ${pc(stats.plats)} %, repli argile ${pc(stats.repli)} %`);
console.log(`  textures de couches : ${listeCouches.length}/${texturesUtilisees.size} (${(poidsCouches / 1048576).toFixed(1)} Mo) → ${DOSSIER_COUCHES}`);
if (stats.sansMat.size) console.log(`  matériaux introuvables (${stats.sansMat.size}) : ${[...stats.sansMat].slice(0, 8).join(', ')}${stats.sansMat.size > 8 ? '…' : ''}`);
if (stats.sansTexture.size) console.log(`  textures de couche manquantes (${stats.sansTexture.size}) : ${[...stats.sansTexture].slice(0, 6).join(', ')}`);

#!/usr/bin/env node
/**
 * build_planner_standalone.js — Génère planner-standalone/, le constructeur de base en
 * version AUTONOME (site statique : sans compte, sans PHP, sans base de données), à partir
 * du planner du site tel qu'il est aujourd'hui.
 *
 *   node tools/build_planner_standalone.js            # page + scripts + données
 *   node tools/build_planner_standalone.js --models   # + copie de models/ (~357 Mo)
 *   node tools/build_planner_standalone.js --models=<dossier>   # modèles pris ailleurs
 *   (models/ n'est pas versionné : la copie complète est sur le serveur, /srv/dune-map/models/)
 *
 * Pourquoi un générateur : la première version (juin 2026) était une COPIE faite à la main
 * de base_planner.html / .js ; vingt lots plus tard, elle était à des kilomètres du site.
 * Ici, la page autonome est DÉDUITE de base_planner.html par quelques transformations,
 * chacune sur un repère précis : si le site change un repère, le script s'arrête en le
 * nommant, au lieu de produire une page à moitié cassée.
 *
 * Transformations : pas d'auth-guard / page-guard ni d'en-tête du portail (compte, Menu) ;
 * « Sauvegarder » devient « Partager le lien » et le menu ⋯ perd « Mes plans / Partager »
 * (sauvegarde serveur) au profit d'« Exporter / Importer » : le plan voyage dans l'URL
 * (#p=…, gzip + base64url) ou dans un fichier .json. S'appuie sur window.bpSerializePlanData /
 * bpApplyPlanData, exposés par base_planner.js. L'accueil (planner_ui.js) repère seul
 * l'édition publique (pas de #btn-my-plans) : ni « Mes plans » ni galerie de la guilde ;
 * les bases d'exemple (planner_exemples/) sont recopiées.
 *
 * Sortie : planner-standalone/ — seuls README.md et nginx.conf y sont suivis par git, le
 * reste est régénéré (cf. .gitignore).
 */
const fs = require('fs');
const path = require('path');

const RACINE = path.resolve(__dirname, '..');
const SORTIE = path.join(RACINE, 'planner-standalone');
const OPT_MODELES = process.argv.find(a => a === '--models' || a.startsWith('--models='));

function remplacer(src, motif, par, nom, attendu = 1) {
  const n = typeof motif === 'string' ? src.split(motif).length - 1 : (src.match(motif) || []).length;
  if (n !== attendu) {
    throw new Error(`repère « ${nom} » trouvé ${n} fois dans base_planner.html (attendu : ${attendu}) — `
      + 'la page du site a changé, adapter tools/build_planner_standalone.js');
  }
  return typeof motif === 'string' ? src.split(motif).join(par) : src.replace(motif, par);
}

// ── Page ────────────────────────────────────────────────────────────────────────
let html = fs.readFileSync(path.join(RACINE, 'base_planner.html'), 'utf8').replace(/\r\n/g, '\n');

html = remplacer(html, /<title>Constructeur de Base[^<]*<\/title>/,
  '<title>Constructeur de Base (édition publique) — Havres Gris</title>', 'title');
html = remplacer(html, /<script src="(?:auth|page)-guard\.js"[^>]*><\/script>\n?/g,
  '', 'auth-guard / page-guard', 2);
// En-tête : celui du portail (hg-header.js : fil d'Ariane, menu des pages, Compte) mènerait
// vers des pages absentes ici. On garde un en-tête simple, avec le sélecteur de thème
// (les boutons data-set-theme sont pris en charge par hg-design.js).
html = remplacer(html, /<script src="hg-header\.js"[^>]*><\/script>\n?/, '', 'script hg-header.js');
html = remplacer(html, '<div class="title">Constructeur de Base</div>',
  '<div class="title"><b>Havres Gris</b><span>Constructeur de base · édition publique</span></div>',
  'titre de l\'en-tête');
html = remplacer(html, /<a href="account\.html" class="user-account-widget"[\s\S]*?<a href="menu\.html" class="disconnect">Menu<\/a>/,
  '<div class="hg-theme-switch" role="group" aria-label="Thème">'
  + '<button type="button" data-set-theme="sable" aria-label="Thème Sable">Sable</button>'
  + '<button type="button" data-set-theme="givre" aria-label="Thème Givre">Givre</button>'
  + '<button type="button" data-set-theme="cendre" aria-label="Thème Cendre">Cendre</button></div>',
  'compte + Menu');
html = remplacer(html, '</head>', `<style>
  /* En-tête de l'édition publique (généré : tools/build_planner_standalone.js) */
  header[data-hg-header] { display: flex; align-items: center; justify-content: space-between; gap: 16px;
    min-height: 56px; padding: 0 clamp(12px, 2.4vw, 32px); border-bottom: 1px solid var(--hg-line);
    background: color-mix(in srgb, var(--hg-bg-0) 70%, transparent); backdrop-filter: blur(16px); }
  header[data-hg-header] .title { display: flex; flex-direction: column; line-height: 1.25; }
  header[data-hg-header] .title b { font-family: var(--hg-font-display); font-size: .78rem; letter-spacing: .34em; text-transform: uppercase; color: var(--hg-text); }
  header[data-hg-header] .title span { font-size: .66rem; letter-spacing: .2em; text-transform: uppercase; color: var(--hg-text-3); }
</style>
</head>`, 'fin du <head>');
html = remplacer(html, /<script>\(function\(\)\{var u=localStorage\.getItem\("user"\)[^\n]*<\/script>\n?/,
  '', 'script du pseudo');
// Barre du plan (refonte 2026-12) : « Sauvegarder » devient « Partager le lien », et le menu ⋯
// perd Mes plans / Partager (serveur) au profit d'Exporter / Importer (fichier).
html = remplacer(html, /<button class="bp-action-btn primary" id="btn-save-plan"[^>]*>[^<]*<\/button>/,
  '<button class="bp-action-btn primary" id="btn-share-link" data-tip="Copier un lien qui contient tout le plan">🔗 Partager le lien</button>',
  'bouton Sauvegarder');
html = remplacer(html, /[ \t]*<button class="bp-menu-item" id="btn-my-plans">[\s\S]*?<input type="file" id="file-import-input"[^>]*>/,
  `          <button class="bp-menu-item" id="btn-export-plan" data-tip="Télécharger ce plan en fichier .json"><span class="bp-menu-glyphe">↓</span><span>Exporter (.json)</span></button>
          <button class="bp-menu-item" id="btn-import-plan" data-tip="Charger un plan depuis un fichier .json"><span class="bp-menu-glyphe">↑</span><span>Importer (.json)</span></button>
          <input type="file" id="import-file-input" accept="application/json,.json" hidden>`,
  'menu du plan (Mes plans / Partager / Exporter / Importer)');
html = remplacer(html, /[ \t]*\/\/ Boutons modales — passe par bpOpen\*Modal[\s\S]*?(?=[ \t]*\/\/ Bouton Aide)/,
  fs.readFileSync(path.join(__dirname, 'planner_standalone_partage.js'), 'utf8').replace(/\r\n/g, '\n'),
  'écouteurs des boutons de sauvegarde');

// ── Fichiers à recopier : ceux que la page et les modules chargent ───────────────
const js = fs.readFileSync(path.join(RACINE, 'base_planner.js'), 'utf8');
if (!/window\.bpSerializePlanData\s*=/.test(js) || !/window\.bpApplyPlanData\s*=/.test(js)) {
  throw new Error('base_planner.js n\'expose plus window.bpSerializePlanData / bpApplyPlanData');
}
const fichiers = new Set();
for (const m of html.matchAll(/(?:src|href)="([A-Za-z0-9_.\/-]+\.(?:js|css))(?:\?[^"]*)?"/g)) fichiers.add(m[1]);
const modules = ['base_planner.js'];
for (let i = 0; i < modules.length; i++) {
  const code = fs.readFileSync(path.join(RACINE, modules[i]), 'utf8');
  for (const m of code.matchAll(/from\s+['"]\.\/([A-Za-z0-9_.-]+\.js)(?:\?[^'"]*)?['"]/g)) {
    if (!modules.includes(m[1])) modules.push(m[1]);
  }
  for (const m of code.matchAll(/['"`]([A-Za-z0-9_-]+\.json)(?:\?[^'"`]*)?['"`]/g)) fichiers.add(m[1]);
}
modules.forEach(f => fichiers.add(f));
// couches.json est lu dans models/ (modelsBase + 'couches.json', planner_mesh.js) : il voyage avec --models.
fichiers.delete('couches.json');

fs.mkdirSync(SORTIE, { recursive: true });
fs.writeFileSync(path.join(SORTIE, 'index.html'), html);
let total = 0;
for (const f of [...fichiers].sort()) {
  const src = path.join(RACINE, f);
  if (!fs.existsSync(src)) throw new Error(`fichier chargé par le planner introuvable : ${f}`);
  fs.copyFileSync(src, path.join(SORTIE, f));
  total += fs.statSync(src).size;
  console.log(`  ${f}`);
}
// Polices du thème (hg-design.css : url(fonts/…)) et filigrane de style.css
fs.cpSync(path.join(RACINE, 'fonts'), path.join(SORTIE, 'fonts'), { recursive: true });
fs.mkdirSync(path.join(SORTIE, 'images'), { recursive: true });
fs.copyFileSync(path.join(RACINE, 'images', 'logoguilde.png'), path.join(SORTIE, 'images', 'logoguilde.png'));
console.log('  fonts/ + images/logoguilde.png');

// Bases d'exemple de l'accueil (chargées par planner_ui.js, hors du scan ci-dessus)
const EXEMPLES = path.join(RACINE, 'planner_exemples');
if (!fs.existsSync(path.join(EXEMPLES, 'index.json'))) throw new Error('planner_exemples/index.json introuvable');
fs.cpSync(EXEMPLES, path.join(SORTIE, 'planner_exemples'), { recursive: true });
for (const f of fs.readdirSync(EXEMPLES)) total += fs.statSync(path.join(EXEMPLES, f)).size;
console.log(`  planner_exemples/ (${fs.readdirSync(EXEMPLES).length} fichiers)`);
console.log(`✔ planner-standalone/index.html + ${fichiers.size} fichiers (${(total / 1048576).toFixed(1)} Mo)`);

// ── Modèles 3D (gros : seulement sur demande) ─────────────────────────────────────
// Par défaut : les modèles colorés et texturés (models_planner/, tools/build_colored_models.js,
// avec couches/ et couches.json), sinon la base locale brute (tools/models_dir.js).
const BASE_BRUTE = require('./models_dir')(), COLORES = path.join(path.dirname(BASE_BRUTE), 'models_planner');
const modeles = OPT_MODELES && OPT_MODELES.includes('=') ? path.resolve(OPT_MODELES.split('=')[1])
  : (fs.existsSync(COLORES) ? COLORES : BASE_BRUTE);
if (OPT_MODELES) {
  if (!fs.existsSync(modeles)) throw new Error(`${modeles} introuvable : récupérer models/ depuis le serveur (/srv/dune-map/models/)`);
  fs.cpSync(modeles, path.join(SORTIE, 'models'), { recursive: true });
  console.log(`✔ models/ copié (${fs.readdirSync(modeles).length} fichiers)`);
} else if (!fs.existsSync(path.join(SORTIE, 'models'))) {
  console.log('⚠ models/ non copié : relancer avec --models, ou le déposer à côté de index.html (cf. README).');
}

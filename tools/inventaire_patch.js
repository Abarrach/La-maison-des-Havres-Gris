#!/usr/bin/env node
/**
 * inventaire_patch.js — « qu'est-ce que ce patch apporte ? », en français, depuis deux exports.
 *
 * Compare deux arborescences d'export DuneExtract/FModel (…/Exports) — typiquement le jeu live
 * et le client de test (PTC), ou deux builds successives — et écrit un rapport Markdown :
 *   1. chaque DataTable (tout JSON portant `Rows`) : lignes ajoutées / retirées / modifiées,
 *      avec le NOM FRANÇAIS du jeu quand on le trouve ;
 *   2. chaque asset nouveau ou retiré hors DataTables (talents, nœuds d'arbre technologique,
 *      marqueurs de carte, pièces…), regroupés par dossier, avec leur libellé FR.
 *
 * Pourquoi un outil générique plutôt qu'un script par domaine : un gros patch touche des
 * dossiers qu'aucune étape du pipeline ne lit encore (nouvelle carte, contrats, arbre techno).
 * Les repérer exige de tout balayer ; les intégrer au site vient après, domaine par domaine.
 *
 * Bruit écarté exprès dans les « modifications » : les clés de localisation (`Key`, `TableId`)
 * et les GUID de `Location`, que Funcom régénère en masse à chaque build (3 500 objets
 * « modifiés » au patch Polar Cap, dont 99 % pour cette seule raison).
 *
 * Usage :
 *   node tools/inventaire_patch.js --avant <racine Exports> --apres <racine Exports> \
 *        --out rapport.md [--json rapport.json] [--titre "Polar Cap (PTC 26941537)"]
 * Les racines sont celles qui contiennent DuneSandbox/ (paramètre --out de DuneExtract).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const AVANT = arg('avant'), APRES = arg('apres'), OUT = arg('out'), OUT_JSON = arg('json');
const TITRE = arg('titre') || 'Inventaire de patch';
if (!AVANT || !APRES || !OUT) {
  console.error('Usage : node tools/inventaire_patch.js --avant <Exports> --apres <Exports> --out rapport.md [--json r.json] [--titre "…"]');
  process.exit(1);
}
const SOUS = 'DuneSandbox/Content';

function lister(racine) {
  const base = path.join(racine, SOUS), res = new Map();
  (function marche(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) marche(p);
      else if (e.name.endsWith('.json')) res.set(path.relative(base, p).split(path.sep).join('/'), p);
    }
  })(base);
  return res;
}
const lire = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
const tableDe = j => Array.isArray(j) ? j.find(o => o && o.Rows && typeof o.Rows === 'object') : null;

// ── Libellé FR d'un morceau d'export ─────────────────────────────────────────
// Priorité aux champs « nom » ; à défaut, la première chaîne localisée rencontrée.
const CHAMPS_NOM = ['Name', 'm_Name', 'm_DisplayName', 'DisplayName', 'm_Title', 'Title', 'm_NameText', 'ItemName'];
function texte(v) {
  if (!v || typeof v !== 'object') return null;
  const s = v.LocalizedString || v.SourceString || v.CultureInvariantString;
  return typeof s === 'string' && s.trim() ? s.trim() : null;
}
function libelle(o, prof = 0) {
  if (!o || typeof o !== 'object' || prof > 8) return null;
  for (const c of CHAMPS_NOM) { const t = texte(o[c]); if (t) return t; }
  if (o.StaticData) { const t = texte(o.StaticData.Name); if (t) return t; }
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v && typeof v === 'object') { const t = CHAMPS_NOM.includes(k) ? texte(v) : null; if (t) return t; }
  }
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v && typeof v === 'object') { const t = libelle(v, prof + 1); if (t) return t; }
  }
  return null;
}
function premierTexte(o, prof = 0) {
  if (!o || typeof o !== 'object' || prof > 10) return null;
  const t = texte(o); if (t && o.LocalizedString) return t;
  for (const v of Object.values(o)) { const r = premierTexte(v, prof + 1); if (r) return r; }
  return null;
}

// ── Résolution objet → nom, recette → objet ──────────────────────────────────
function indexNoms(fichiers) {
  const noms = new Map();
  for (const [rel, p] of fichiers) {
    if (!/Systems\/Items\/CDT_BaseItems\.json$/.test(rel)) continue;
    const t = tableDe(lire(p)); if (!t) continue;
    for (const [id, r] of Object.entries(t.Rows)) { const n = texte(r?.StaticData?.Name); if (n) noms.set(id.toLowerCase(), n); }
  }
  const recettes = new Map();
  for (const [rel, p] of fichiers) {
    if (!/Systems\/Crafting\/DT_ItemsCraftingRecipes\.json$/.test(rel)) continue;
    const t = tableDe(lire(p)); if (!t) continue;
    for (const [id, r] of Object.entries(t.Rows)) {
      const sortie = r?.Recipe?.Outcome?.[0]?.Key?.Name; if (sortie) recettes.set(id.toLowerCase(), sortie);
    }
  }
  return { noms, recettes };
}
function nomDe(id, o, idx) {
  const l = libelle(o);
  if (l) return l;
  const k = String(id).toLowerCase();
  if (idx.noms.has(k)) return idx.noms.get(k);
  const sortie = idx.recettes.get(k) || idx.recettes.get(k.replace(/_recipe$/i, '') + '_recipe');
  if (sortie && idx.noms.has(sortie.toLowerCase())) return idx.noms.get(sortie.toLowerCase());
  // Nœud d'arbre technologique : il pointe une recette ou un objet.
  const rec = chercherCle(o, 'm_RecipeID');
  if (rec) { const s = idx.recettes.get(String(rec).toLowerCase()); if (s && idx.noms.has(s.toLowerCase())) return idx.noms.get(s.toLowerCase()); }
  const it = chercherCle(o, 'm_ItemID') || chercherCle(o, 'ItemId');
  if (it && idx.noms.has(String(it).toLowerCase())) return idx.noms.get(String(it).toLowerCase());
  return premierTexte(o);
}
function chercherCle(o, cle, prof = 0) {
  if (!o || typeof o !== 'object' || prof > 8) return null;
  if (cle in o) { const v = o[cle]; return v && typeof v === 'object' ? (v.Name || v.RowName || null) : v; }
  for (const v of Object.values(o)) { const r = chercherCle(v, cle, prof + 1); if (r) return r; }
  return null;
}

// ── Différence d'une ligne, sans le bruit de localisation ────────────────────
function aplatir(o, p = '', r = {}) {
  if (o && typeof o === 'object') { for (const k of Object.keys(o)) aplatir(o[k], p ? p + '.' + k : k, r); }
  else r[p] = o;
  return r;
}
const BRUIT = /(^|\.)(Key|TableId)$|\.Location\./;
function champsModifies(a, b) {
  const fa = aplatir(a), fb = aplatir(b), res = new Set();
  for (const k of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
    if (BRUIT.test(k) || fa[k] === fb[k]) continue;
    res.add(k.replace(/\.\d+(?=\.|$)/g, '[]'));
  }
  return [...res];
}

// ── Comparaison ──────────────────────────────────────────────────────────────
console.log('Lecture des exports…');
const fa = lister(AVANT), fb = lister(APRES);
const idxB = indexNoms(fb), idxA = indexNoms(fa);
console.log(`  avant : ${fa.size} fichiers   après : ${fb.size} fichiers`);

const tables = [];
const assetsNouveaux = [], assetsRetires = [];
for (const [rel, pb] of fb) {
  const jb = lire(pb), tb = tableDe(jb);
  if (!fa.has(rel)) {
    if (tb) tables.push({ rel, nouvelle: true, ajouts: Object.keys(tb.Rows).map(id => ({ id, nom: nomDe(id, tb.Rows[id], idxB) })), retraits: [], modifs: [] });
    else assetsNouveaux.push({ rel, nom: nomDe(path.basename(rel, '.json'), jb, idxB) });
    continue;
  }
  if (!tb) continue;
  const ta = tableDe(lire(fa.get(rel))); if (!ta) continue;
  const A = ta.Rows, B = tb.Rows;
  const ajouts = Object.keys(B).filter(k => !(k in A)).map(id => ({ id, nom: nomDe(id, B[id], idxB) }));
  const retraits = Object.keys(A).filter(k => !(k in B)).map(id => ({ id, nom: nomDe(id, A[id], idxA) }));
  const modifs = [];
  for (const k of Object.keys(B)) {
    if (!(k in A)) continue;
    const ch = champsModifies(A[k], B[k]);
    if (ch.length) modifs.push({ id: k, nom: nomDe(k, B[k], idxB), champs: ch });
  }
  if (ajouts.length || retraits.length || modifs.length) tables.push({ rel, ajouts, retraits, modifs });
}
for (const [rel, pa] of fa) if (!fb.has(rel)) assetsRetires.push({ rel, nom: nomDe(path.basename(rel, '.json'), lire(pa), idxA) });

// ── Rapport ──────────────────────────────────────────────────────────────────
const L = [];
const esc = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const dossier = rel => rel.split('/').slice(0, -1).join('/');
L.push(`# ${TITRE}`, '');
L.push(`Généré le ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC par \`tools/inventaire_patch.js\`.`, '');
L.push(`- **Avant** : \`${AVANT}\` (${fa.size} assets exportés)`, `- **Après** : \`${APRES}\` (${fb.size} assets exportés)`, '');
L.push('Les « modifications » ignorent les clés de localisation et GUID régénérés à chaque build.', '');

L.push('## Synthèse des DataTables', '', '| Table | + | − | ~ |', '|---|--:|--:|--:|');
const tri = [...tables].sort((x, y) => (y.ajouts.length + y.modifs.length) - (x.ajouts.length + x.modifs.length));
for (const t of tri) L.push(`| ${t.nouvelle ? '🆕 ' : ''}\`${t.rel}\` | ${t.ajouts.length} | ${t.retraits.length} | ${t.modifs.length} |`);
L.push('');

L.push('## Assets nouveaux hors DataTables (par dossier)', '');
const parDossier = new Map();
for (const a of assetsNouveaux) { const d = dossier(a.rel); if (!parDossier.has(d)) parDossier.set(d, []); parDossier.get(d).push(a); }
for (const [d, l] of [...parDossier].sort((x, y) => y[1].length - x[1].length)) {
  L.push(`<details><summary><b>${esc(d)}</b> — ${l.length}</summary>`, '');
  for (const a of l.sort((x, y) => x.rel.localeCompare(y.rel))) L.push(`- \`${path.basename(a.rel, '.json')}\`${a.nom ? ' — ' + esc(a.nom) : ''}`);
  L.push('', '</details>', '');
}

L.push('## Détail des DataTables', '');
for (const t of tri) {
  L.push(`### ${t.nouvelle ? '🆕 ' : ''}${esc(t.rel)}`, '');
  if (t.ajouts.length) {
    L.push(`<details><summary>${t.ajouts.length} ajout(s)</summary>`, '');
    for (const r of t.ajouts) L.push(`- \`${r.id}\`${r.nom ? ' — ' + esc(r.nom) : ''}`);
    L.push('', '</details>', '');
  }
  if (t.retraits.length) {
    L.push(`<details><summary>${t.retraits.length} retrait(s)</summary>`, '');
    for (const r of t.retraits) L.push(`- \`${r.id}\`${r.nom ? ' — ' + esc(r.nom) : ''}`);
    L.push('', '</details>', '');
  }
  if (t.modifs.length) {
    const freq = {};
    for (const m of t.modifs) for (const c of m.champs) freq[c] = (freq[c] || 0) + 1;
    L.push(`<details><summary>${t.modifs.length} modification(s)</summary>`, '');
    L.push('Champs les plus touchés : ' + Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c, n]) => `\`${c}\` (${n})`).join(', '), '');
    for (const m of t.modifs.slice(0, 400)) L.push(`- \`${m.id}\`${m.nom ? ' — ' + esc(m.nom) : ''} : ${m.champs.slice(0, 6).map(c => '`' + c + '`').join(', ')}${m.champs.length > 6 ? ' …' : ''}`);
    if (t.modifs.length > 400) L.push(`- … (+${t.modifs.length - 400})`);
    L.push('', '</details>', '');
  }
}

if (assetsRetires.length) {
  L.push('## Assets retirés', '', `<details><summary>${assetsRetires.length}</summary>`, '');
  for (const a of assetsRetires) L.push(`- \`${a.rel}\`${a.nom ? ' — ' + esc(a.nom) : ''}`);
  L.push('', '</details>', '');
}

fs.writeFileSync(OUT, L.join('\n'));
if (OUT_JSON) fs.writeFileSync(OUT_JSON, JSON.stringify({ titre: TITRE, avant: AVANT, apres: APRES, tables, assetsNouveaux, assetsRetires }, null, 1));
const s = (f) => tables.reduce((n, t) => n + t[f].length, 0);
console.log(`Tables touchées : ${tables.length} (+${s('ajouts')} −${s('retraits')} ~${s('modifs')} lignes)`);
console.log(`Assets nouveaux : ${assetsNouveaux.length}   retirés : ${assetsRetires.length}`);
console.log(`→ ${OUT}${OUT_JSON ? ' + ' + OUT_JSON : ''}`);

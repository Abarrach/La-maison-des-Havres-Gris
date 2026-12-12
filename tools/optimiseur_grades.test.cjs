#!/usr/bin/env node
/**
 * optimiseur_grades.test.cjs — Verrouille ce que l'Optimiseur fait des GRADES (qualité 0 → 5).
 *
 *   node tools/optimiseur_grades.test.cjs
 *
 * On ne recopie AUCUNE formule : les fonctions sont extraites telles quelles de optimiseur.html
 * et exécutées dans un bac à sable, avec les vraies données (stuff_data.json, stuff_augments.json,
 * stuff_recipes.json). Trois blocs :
 *
 * 1. Courbes de qualité : Q_ARMOR, Q_DAMAGE, Q_SHIELD doivent être EXACTEMENT les courbes
 *    CF_*PerQuality du datamine (si l'export est présent sur la machine, sinon bloc sauté).
 *
 * 2. Valeur d'armure contre des CAPTURES EN JEU (2026-12-12, joueur Abarrach). Question posée :
 *    G5 + augments donnait ×1,84 à ×2,16 la base, au lieu de Q_ARMOR[5] = 1,6857. Réponse :
 *    la courbe est juste, l'écart vient des augments, que l'Optimiseur compte déjà.
 *    - Chaque pièce porte un « Calicot anti-aiguilles » (t6_augment_armor12) : aiguilles
 *      +4,25…5,5 % ET armure ×1,085…1,10 au même jet. Le jet se lit sur la mitigation affichée,
 *      et rend l'armure à l'unité près (jambières, gantelets) : un seul jet par augment.
 *    - Casque et harnais portent en plus un « Renfort pour vêtement » (t6_augment_armor6,
 *      armure ×1,17…1,20) dont le jet ne se voit nulle part : on vérifie que la valeur en jeu
 *      tombe dans la fourchette de l'Optimiseur (jet 0 → 1).
 *    Les ×2,16 ne sont donc PAS une courbe G5 différente par type de pièce.
 *
 * 3. Recettes par grade : le set Auditeur en G5 redonne les totaux de dune.gaming.tools réglé en
 *    grade 5, un grade non fabricable rend null, et la sentinelle 9999 du jeu n'apparaît jamais.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const QUALITY_DIR = 'J:/Download/Fmodel/Output/Exports/DuneSandbox/Content/Dune/Systems/Items/Quality';

let fails = 0, oks = 0;
const ok = (cond, msg) => { if (cond) { oks++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } };
const readJson = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

// ── Extraction des fonctions/constantes de optimiseur.html ──────────────────────
const html = fs.readFileSync(path.join(ROOT, 'optimiseur.html'), 'utf8');
// Fin d'un bloc qui commence à `start` : appariement des accolades/crochets en sautant les chaînes
// et les gabarits `…${…}…` (les fonctions de l'optimiseur en sont pleines).
function blockEnd(src, start, endOnSemicolon) {
  let depth = 0, i = start, seenOpen = false;
  const stack = []; // contextes de gabarit
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") { const q = c; i++; while (i < src.length && src[i] !== q) { if (src[i] === '\\') i++; i++; } i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '`') {
      i++;
      while (i < src.length && src[i] !== '`') {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === '$' && src[i + 1] === '{') { // sous-expression : on la parcourt récursivement
          const e = blockEnd(src, i + 1, false); i = e; continue;
        }
        i++;
      }
      i++; continue;
    }
    if (c === '{' || c === '[' || c === '(') { depth++; seenOpen = true; }
    else if (c === '}' || c === ']' || c === ')') {
      depth--;
      if (depth === 0 && !endOnSemicolon && seenOpen) return i + 1;
    } else if (c === ';' && depth === 0 && endOnSemicolon) return i + 1;
    i++;
  }
  throw new Error('bloc non terminé à ' + start);
}
function extractFunction(name) {
  const m = new RegExp('^(async )?function ' + name + '\\(', 'm').exec(html);
  if (!m) throw new Error('fonction introuvable dans optimiseur.html : ' + name);
  const bodyStart = html.indexOf('{', html.indexOf(')', m.index));
  return html.slice(m.index, blockEnd(html, bodyStart, false));
}
function extractConst(name) {
  const m = new RegExp('^const ' + name + '\\s*=', 'm').exec(html);
  if (!m) throw new Error('constante introuvable dans optimiseur.html : ' + name);
  return html.slice(m.index, blockEnd(html, m.index, true));
}

const FUNCS = ['hasOffense', 'isWeapon', 'statVal', 'itemById', 'gradable', 'maxGrade', 'getGrade', 'wStat',
  'augEntry', 'augData', 'augQuality', 'augRoll', 'augEffectAt', 'isArmorValueBoost', 'armorDR',
  'computeDefenseTotals', 'recipeAt'];
const CONSTS = ['OFFENSE_KEYS', 'Q_DAMAGE', 'Q_SHIELD', 'Q_ARMOR', 'DMG_STATS', 'SHD_STATS', 'MITIG',
  'ARMOR_SLOTS', 'AUG_MIT_TO_KEY'];
const sd = readJson('stuff_data.json');
const ctx = {
  DB: sd.items || sd,
  AUGMENTS: (() => { const a = readJson('stuff_augments.json').augments; return Array.isArray(a) ? Object.fromEntries(a.map(x => [x.id, x])) : a; })(),
  BUILD: {},
};
vm.createContext(ctx);
vm.runInContext(CONSTS.map(extractConst).join('\n') + '\n'
  + 'const SLOTS=ARMOR_SLOTS.map(k=>({key:k,label:k}));\n'   // seul .label sert ici
  + FUNCS.map(extractFunction).join('\n')
  + '\nthis.__api={Q_ARMOR,Q_DAMAGE,Q_SHIELD,wStat,computeDefenseTotals,recipeAt,itemById};', ctx);
const api = ctx.__api;

// ── 1. Courbes de qualité = datamine ────────────────────────────────────────────
console.log('1. Courbes de qualité (CF_*PerQuality)');
const CURVES = { Q_ARMOR: 'CF_ArmorBoostPerQuality', Q_DAMAGE: 'CF_WeaponsDamageBoostPerQuality', Q_SHIELD: 'CF_WeaponsShieldDamageBoostPerQuality' };
if (!fs.existsSync(QUALITY_DIR)) console.log('  (export datamine absent : bloc sauté)');
else for (const k in CURVES) {
  const j = JSON.parse(fs.readFileSync(path.join(QUALITY_DIR, CURVES[k] + '.json'), 'utf8'));
  const keys = j[0].Properties.FloatCurve.Keys.map(x => x.Value);
  ok(JSON.stringify(keys) === JSON.stringify(Array.from(api[k])), `${k} = ${CURVES[k]} [${keys.join(', ')}]`);
}

// ── 2. Captures en jeu ──────────────────────────────────────────────────────────
console.log('2. Valeur d\'armure contre les captures en jeu');
const CALICOT = 't6_augment_armor12', RENFORT = 't6_augment_armor6';
// Jet du Calicot lu sur la mitigation aux aiguilles affichée (au grade 5 : 4,25 % → 5,5 %).
const calicotRoll = (shown, base) => ((shown - base) / 100 - 0.0425) / (0.055 - 0.0425);
function armorWith(slot, id, grade, augs) {
  ctx.BUILD = { [slot]: id, grades: { [slot]: grade }, augments: { [slot]: augs } };
  const t = api.computeDefenseTotals();
  return t.pieces[0].armor;
}
const CAPTURES = [
  // [emplacement, id, grade, valeur en jeu, aiguilles affichées, aiguilles de base, Renfort ?]
  ['feet', 'combat_hark_medunique02_boots', 4, 218, null, null, false],              // Bottes de la Forge, sans augment
  ['legs', 'combat_light_unique_stamina_bottom_06', 5, 357, 4.7, 0, false],          // Jambières de dépassement de soi
  ['hands', 'combat_heavy_unique_powerefficient_gloves_06', 5, 483, 7.6, 3, false],  // Gantelets d'impédance
  ['head', 'combat_hark_medunique02_helmet', 5, 418, 4.7, 0, true],                  // Casque de la Forge
  ['chest', 'combat_heavy_unique_powerincrease_top_06', 5, 1138, 11.1, 6, true],     // Harnais de puissance
];
for (const [slot, id, g, shown, dart, dartBase, renfort] of CAPTURES) {
  const it = api.itemById(id);
  const base = it.stats.find(s => s.k === 'armorValue').v;
  const nom = `${it.name} G${g} (base ${base})`;
  if (dart == null) {
    const v = armorWith(slot, id, g, []);
    ok(Math.round(v) === shown, `${nom} sans augment : ${v.toFixed(1)} → ${Math.round(v)} = ${shown} en jeu (Q_ARMOR[${g}])`);
    continue;
  }
  const r = calicotRoll(dart, dartBase);
  ok(r >= 0 && r <= 1, `${nom} : jet du Calicot lu sur les aiguilles (${dart} %) = ${(r * 100).toFixed(0)} %`);
  const calicot = { id: CALICOT, q: 5, r: { 1: r, 2: r } }; // même jet sur ses deux effets
  if (!renfort) {
    const v = armorWith(slot, id, g, [calicot]);
    ok(Math.abs(v - shown) <= 1, `${nom} + Calicot : ${v.toFixed(1)} ≈ ${shown} en jeu`);
  } else {
    const lo = armorWith(slot, id, g, [calicot, { id: RENFORT, q: 5, r: { 0: 0 } }]);
    const hi = armorWith(slot, id, g, [calicot, { id: RENFORT, q: 5, r: { 0: 1 } }]);
    ok(shown >= Math.floor(lo) && shown <= Math.ceil(hi), `${nom} + Calicot + Renfort : ${shown} en jeu ∈ [${lo.toFixed(0)} ; ${hi.toFixed(0)}] (jet du Renfort inconnu)`);
  }
  ok(Math.round(base * api.Q_ARMOR[g]) < shown, `${nom} : sans ses augments, Q_ARMOR seul (${Math.round(base * api.Q_ARMOR[g])}) reste sous la valeur en jeu`);
}

// ── 3. Recettes par grade ───────────────────────────────────────────────────────
console.log('3. Recettes par grade (stuff_recipes.json)');
const REC = readJson('stuff_recipes.json');
const tot = {};
for (const p of ['top', 'bottom', 'helmet', 'boots', 'gloves']) {
  const R = api.recipeAt(REC['insulated_combat_choam_heavy06_unique_' + p], 5);
  for (const i of R.ings) tot[i.id] = (tot[i.id] || 0) + i.qty;
}
// Totaux affichés par dune.gaming.tools pour le set Auditeur réglé en grade 5.
const ATTENDU = { deuterium: 174, polarcapcomponent3: 158, t6refinedresourcea: 380, t6uniquecomponent: 140,
  t6armorplating: 106, t6landsraadcraftedcomponent: 92, melangespice: 485, water: 12000 };
for (const k in ATTENDU) ok(tot[k] === ATTENDU[k], `Auditeur G5, ${k} : ${tot[k]} = ${ATTENDU[k]}`);
const g0 = api.recipeAt(REC.insulated_combat_choam_heavy06_unique_top, 0).ings.map(i => i.id);
ok(g0.includes('polarcapcomponent4') && !g0.includes('deuterium'), 'Plastron d\'auditeur G0 : mousse cryo-isolée, pas de Deutérium (la recette change de nature)');
const aug = REC[CALICOT];
ok(aug.minGrade === 3 && api.recipeAt(aug, 2).ings === null && api.recipeAt(aug, 3).ings.length > 0, 'Calicot anti-aiguilles : pas fabricable sous le grade 3 (null), fabricable au 3');
ok(!/"qty":9999[,}]/.test(JSON.stringify(REC)), 'aucune quantité sentinelle 9999 dans le fichier');
const plain = REC.aluminiumbar;
ok(!plain.grades && api.recipeAt(plain, 5).ings === plain.recipes[0].ingredients, 'objet non gradé : même recette à tout grade');

console.log(`\n${oks} OK, ${fails} échec(s).`);
process.exit(fails ? 1 : 0);

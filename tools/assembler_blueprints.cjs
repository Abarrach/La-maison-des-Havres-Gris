'use strict';
// tools/assembler_blueprints.cjs — assemble les lectures de tools/lire_blueprints.mjs en
// planner_blueprints_galerie.js (galerie « Planches » du constructeur de base).
//
//   node tools/assembler_blueprints.cjs <racine> [<racine>…] [--exclure A03,B11]
//
// Chaque <racine> contient des sous-dossiers, chacun avec un res.json (une lecture : on lance en
// général deux réglages par image, et parfois un --cote quand l'échelle se trompe). Pour chaque
// planche on garde la meilleure lecture valide (voir plus bas). Les noms et groupes des 34
// planches de la guilde sont dans NOMS.
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2);
const iEx = args.indexOf('--exclure');
const exclus = new Set(iEx >= 0 ? args.splice(iEx, 2)[1].split(',') : []);
const RACINES = args;
const SORTIE = path.join(__dirname, '..', 'planner_blueprints_galerie.js');
if (!RACINES.length) { console.error('usage : node tools/assembler_blueprints.cjs <racine>… [--exclure A03,B11]'); process.exit(1); }
const NOMS = {
  A01: ['Bastion arrondi', 'Formes libres'], A02: ['Ovale', 'Formes libres'], A03: ['Rond à pans', 'Formes libres'],
  A04: ['Dalle en biais', 'Formes libres'], A05: ['Grand hexagone', 'Formes libres'], A06: ['Équerre', 'Formes libres'],
  A07: ['Grand cercle à rosaces', 'Formes libres'], A08: ['Hexagone', 'Formes libres'], A09: ['Bande de triangles', 'Formes libres'],
  B01: ['Donjon et tour', 'Forts et tours'], B02: ['Couronne de six tours', 'Forts et tours'], B03: ['Fort à quatre tours', 'Forts et tours'],
  B04: ['Coussin', 'Rosaces'], B05: ['Hexagone allongé', 'Rosaces'], B06: ['Fleur de sept tours', 'Forts et tours'],
  B07: ['Forteresse en croix', 'Forts et tours'], B08: ['Arbre de tours', 'Forts et tours'], B09: ['Quatre tours serrées', 'Forts et tours'],
  B10: ['Quatre tours, chemin blanc', 'Forts et tours'], B11: ["Carré à tours d'angle, chemin blanc", 'Forts et tours'],
  B12: ['Tour et escalier', 'Forts et tours'], B13: ['Grand ovale', 'Rosaces'], B14: ['Fort à quatre tours et cour', 'Forts et tours'],
  B15: ['Fort à quatre tours, chemin de ronde', 'Forts et tours'], B16: ["Carré à tours d'angle", 'Forts et tours'],
  B17: ['Étoile à six branches', 'Rosaces'], B18: ['Étoile de carrés', 'Rosaces'], B19: ['Dodécagone de côté 2', 'Rosaces'], B20: ['Dodécagone irrégulier', 'Rosaces'],
  B21: ['Dodécagone de côté 3', 'Rosaces'], B22: ['Grand dodécagone', 'Rosaces'], B23: ['Hexagone', 'Rosaces'], B24: ['Dodécagone de côté 1', 'Rosaces'], B25: ['Rosace étoilée', 'Rosaces'],
};
const formes = [];
// Meilleure des deux lectures (réglages A et B) : valide (pas de tuiles superposées, ≤ 4 traits
// pendants), puis le moins d'encre hors tuiles, puis le plus de tuiles.
const parCode = {};
for (const [racine, d] of RACINES.flatMap(R => fs.existsSync(R) ? fs.readdirSync(R).map(d => [R, d]) : [])) {
  const f = path.join(racine, d, 'res.json');
  if (!fs.existsSync(f)) continue;
  for (const r of JSON.parse(fs.readFileSync(f, 'utf8'))) {
    if (!r.ok || r.pendants > 4 || r.orphelin > 0.16) continue;
    r.run = path.basename(racine) + '/' + d;
    const note = x => x.orphelin + x.pendants * 0.01;
    const b = parCode[r.code];
    if (!b || note(r) < note(b) - 0.02 || (Math.abs(note(r) - note(b)) <= 0.02 && r.tuiles.length > b.tuiles.length)) parCode[r.code] = r;
  }
}
// Équerre A06 : 5 tuiles, trop peu de carrefours pour la lecture automatique ; relevée à la main sur l'image.
if (!parCode.A06) parCode.A06 = { code: 'A06', tuiles: [['t',0,0,0,0,1,0],['t',0,0,0,0,3,0],['t',0,0,0,0,11,0],['c',0,0,0,0,5,0],['c',0,0,0,0,8,0]], orphelin: 0, run: 'main' };
for (const r of Object.values(parCode)) {
  if (exclus.has(r.code) || !NOMS[r.code]) continue;
  console.log(r.code, r.run, r.tuiles.length, 'tuiles', (r.orphelin * 100).toFixed(1) + ' %');
  formes.push({ code: r.code, nom: NOMS[r.code][0], groupe: 'Planches — ' + NOMS[r.code][1], tuiles: r.tuiles });
}
formes.sort((a, b) => a.code.localeCompare(b.code));
const lignes = formes.map(f => `  { code: '${f.code}', nom: ${JSON.stringify(f.code + ' · ' + f.nom)}, groupe: ${JSON.stringify(f.groupe)},\n    tuiles: ${JSON.stringify(f.tuiles)} },`);
fs.writeFileSync(SORTIE, `// planner_blueprints_galerie.js — GÉNÉRÉ par tools/lire_blueprints.mjs (+ assemblage), ne pas éditer à la main.
// Formes lues sur les planches de blueprints de la guilde (34 images, 2026-12-19). Une tuile :
// [type 'c' carré | 't' triangle, a, b, c, d (sommet exact, voir planner_blueprints.js), k (direction ×30°), clair (case blanche)].
export const FORMES_LUES = [
${lignes.join('\n')}
];
`);
console.log(formes.length, 'formes,', fs.statSync(SORTIE).size, 'octets');

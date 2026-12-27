// Worm Rider 3D : banc d'essai du moteur (sans affichage).
//   node jeux/tests/worm_rider_3d.test.cjs
// Le moteur vit dans jeux/worm_rider_3d.html, dans la balise <script> qui commence par « MOTEUR ».
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'worm_rider_3d.html'), 'utf8');
const m = html.match(/const Moteur = \(function \(\) \{[\s\S]*?\n\}\)\(\);/);
assert(m, 'moteur introuvable'); const M = new Function(m[0] + ';return Moteur;')();
let n = 0; const ok = (nom, f) => { f(); n++; console.log('ok  ' + nom); };
const joue = (graine, max) => { const e = M.creer(graine), c = {}; while (!e.mort && e.t < max) { M.pilote(e, c); M.tick(e, c); e.evts = []; } return e; };
const nue = () => { const e = M.creer(1); e.ents = []; e.prochain = 1e9; return e; };
const va = (e, c, k) => { for (let i = 0; i < k; i++) M.tick(e, c); };

ok('même graine, même partie', () => { const a = joue(42, 120), b = joue(42, 120); assert.deepStrictEqual([a.score, a.d, a.x], [b.score, b.d, b.x]); });
ok('sans toucher à rien, on perd avant 2 km', () => { for (let g = 1; g <= 20; g++) { const e = M.creer(g); while (!e.mort && e.t < 200) M.tick(e, { dir: 0, bas: false }); assert(e.mort && e.d < 2000, 'graine ' + g + ' : ' + e.d); } });
ok('le parcours reste jouable : médiane du robot au-delà de 5 km', () => { const r = []; for (let g = 1; g <= 40; g++) r.push(joue(g * 77, 900).d); r.sort((a, b) => a - b); assert(r[20] > 5000, r[20]); });
ok('le ver reste sur la piste', () => { const e = nue(); va(e, { dir: 1 }, 600); assert(e.x <= M.LARG); });
ok('plonger consomme le souffle, puis fait bondir tout seul', () => { const e = nue(); va(e, { bas: true }, 60 * 4); assert(e.bonds >= 1); });
ok('plus on plonge, plus on bondit haut', () => { const h = k => { const e = nue(); va(e, {}, 60); va(e, { bas: true }, k); let x = 0; for (let i = 0; i < 150; i++) { M.tick(e, {}); x = Math.max(x, e.altitude); } return x; }; assert(h(55) > h(12) + 4); });
ok('faisceau : mortel en surface, inoffensif dessous', () => { const f = bas => { const e = nue(); va(e, {}, 60); va(e, { bas }, 40); e.ents = [{ id: 1, type: 'faisceau', d: e.d + 4, x: 0, w: 112 }]; va(e, { bas }, 20); return e.vies; }; assert.strictEqual(f(false), 2); assert.strictEqual(f(true), 3); });
ok('bombe : s\'enterrer ne protège pas, s\'écarter oui', () => { const f = (bas, dx) => { const e = nue(); va(e, {}, 60); va(e, { bas }, 50); if (bas) assert(e.altitude < -4, 'pas enterré'); e.ents = [{ id: 1, type: 'bombe', d: e.d + 2, x: e.x + dx, t: .02, r: 8.5 }]; va(e, { bas }, 4); return e.vies; }; assert.strictEqual(f(true, 0), 2); assert.strictEqual(f(false, 0), 2); assert.strictEqual(f(true, 12), 3); });
ok('transe : les roches volent en éclats sans blesser', () => { const e = nue(); va(e, {}, 60); e.transe = 5; e.ents = [{ id: 1, type: 'roche', d: e.d + 5, x: e.x, r: 5, h: 20 }]; va(e, {}, 20); assert.strictEqual(e.vies, 3); assert(e.evts.some(v => v.t === 'brise')); });
ok('scores du robot sous le plancher anti-triche', () => { const max = +fs.readFileSync(path.join(__dirname, '..', 'games_catalog.php'), 'utf8').match(/'worm_rider_3d'[\s\S]*?'max_score' => (\d+)/)[1]; for (let g = 1; g <= 40; g++) assert(joue(g * 77, 900).score < max); });
console.log(n + ' tests passés');

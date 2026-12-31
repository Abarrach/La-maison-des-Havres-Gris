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
ok('eau de vie : jamais plus de 3 crochets', () => { const f = v => { const e = nue(); va(e, {}, 60); e.vies = v; e.ents = [{ id: 1, type: 'eau', d: e.d + 2, x: e.x, alt: 0 }]; va(e, {}, 2); return [e.vies, e.evts.find(k => k.t === 'eau').soin]; }; assert.deepStrictEqual(f(3), [3, false]); assert.deepStrictEqual(f(1), [2, true]); });
ok('eau de vie : de plus en plus rare', () => { for (let g = 1; g <= 20; g++) { const e = M.creer(g), eaux = new Map(); while (e.d < 20000) { e.vies = 3; e.invul = 9; M.tick(e, { dir: 0, bas: false }); e.evts = []; for (const n of e.ents) if (n.type === 'eau') eaux.set(n.id, n.d); } const d = [...eaux.values()]; assert(d.length >= 4 && d.length <= 6, d.length); assert(d[0] < 2400, d[0]); for (let i = 2; i < d.length; i++) assert(d[i] - d[i - 1] > d[i - 1] - d[i - 2], d); } });
ok('transe : les roches volent en éclats sans blesser', () => { const e = nue(); va(e, {}, 60); e.transe = 5; e.ents = [{ id: 1, type: 'roche', d: e.d + 5, x: e.x, r: 5, h: 20 }]; va(e, {}, 20); assert.strictEqual(e.vies, 3); assert(e.evts.some(v => v.t === 'brise')); });
ok('scores du robot sous le plancher anti-triche', () => { const max = +fs.readFileSync(path.join(__dirname, '..', 'games_catalog.php'), 'utf8').match(/'worm_rider_3d'[\s\S]*?'max_score' => (\d+)/)[1]; for (let g = 1; g <= 40; g++) assert(joue(g * 77, 900).score < max); });
// Gestes de souris : [image de début, image de fin, déplacement en mètres] ; rend la trajectoire du ver
const geste = (l, saut) => { const e = nue(), t = []; va(e, {}, 60); let cap = e.x; for (let i = 0; i < 240; i++) { for (const [a, b, dx] of l) if (i >= a && i < b) cap = M.deplaceCap(e, cap, dx / (b - a)); if (saut) { e.etat = 'bond'; e.y = 60; e.vy = 0; } M.tick(e, { dir: M.suitCap(e, cap) }); t.push([e.x, e.vx]); } return t; };
ok('souris : un grand geste ne fait pas glisser le ver plus de 0,7 s', () => { for (const saut of [false, true]) for (const dx of [5, 15, 43, -43]) { const t = geste([[0, 9, dx]], saut), f = t[239][0]; assert(Math.abs(f) > 4); assert(Math.abs(t[9 + 42][0] - f) < .6, dx + ' ' + saut); assert(Math.max(...t.map(q => Math.abs(q[0]))) < Math.abs(f) + .3, 'dépasse'); } });
ok('souris : revenir en arrière fait demi-tour en moins de 0,3 s', () => { for (const saut of [false, true]) { const t = geste([[0, 12, 43], [12, 21, -9.3]], saut); assert(t.slice(12, 30).some(q => q[1] < 0), saut); } });
ok('souris : on traverse toute la piste en continuant le geste', () => { const t = geste([[0, 120, 100]]); assert(t[239][0] > 43, t[239][0]); });
// ---- Fantômes ----
// Décor posé au fil d'une course, relevé au moment où il apparaît (les bombes visent le joueur : elles sont à part)
const decor = (graine, conduite) => { const e = M.creer(graine), l = [], vus = new Set(), releve = () => { for (const q of e.ents) if (!vus.has(q)) { vus.add(q); if (q.type !== 'bombe') l.push([q.type, q.d, q.x, q.r, q.w, q.alt].join()); } }, c = {}; releve(); while (e.d < 9000) { conduite(e, c); M.tick(e, c); e.vies = 3; e.evts = []; releve(); } return l; };
ok('même graine, même parcours, quelle que soit la façon de jouer', () => { for (let g = 1; g <= 12; g++) { const a = decor(g * 31, (e, c) => M.pilote(e, c)), b = decor(g * 31, (e, c) => { c.dir = Math.sin(e.t); c.bas = e.t % 3 < 1; }), k = Math.min(a.length, b.length); assert(k > 300 && a.some(q => q.startsWith('bombardier'))); assert.deepStrictEqual(a.slice(0, k), b.slice(0, k), 'graine ' + g); } });
const cours = (graine, max) => { const e = M.creer(graine), c = {}, tr = M.trace(), vrai = []; while (!e.mort && e.t < max) { M.note(tr, e); vrai.push([e.t, e.d, e.x, e.y - M.sol(e.x, e.d), e.score]); M.pilote(e, c); M.tick(e, c); e.evts = []; } return { e, vrai, b64: M.finTrace(tr, e) }; };
ok('fantôme : il repasse où la course est passée, à moins de 1,5 m (un choc ou un bond entre deux points)', () => { for (const g of [77, 154, 231]) { const { e, vrai, b64 } = cours(g, 300), r = M.lisTrace(b64); let ex = 0, ed = 0, ea = 0; for (const [t, d, x, a] of vrai) { const f = M.fantome(r, t); ex = Math.max(ex, Math.abs(f.x - x)); ed = Math.max(ed, Math.abs(f.d - d)); ea = Math.max(ea, Math.abs(f.a - a)); } assert(ex < .8 && ed < 1.5 && ea < 1.5, [ex, ed, ea].join()); assert.strictEqual(r.p[r.n - 1], e.score); } });
ok('fantôme : il s\'arrête à la fin, au score exact', () => { const { e, b64 } = cours(77, 900), r = M.lisTrace(b64), f = M.fantome(r, 1e6); assert(e.mort && f.fini); assert.strictEqual(f.p, e.score); assert(Math.abs(f.d - e.d) < .1); });
ok('fantôme : moins de 5 Ko par minute de course, et rien au-delà de 30 min', () => { const { e, b64 } = cours(77, 900); assert(b64.length / e.t * 60 < 5000, b64.length / e.t * 60); const q = nue(), tr = M.trace(); for (let i = 0; i < 60 * 1801; i++) { M.note(tr, q); q.d += .5; } assert.strictEqual(M.finTrace(tr, q), null); });
ok('la version du parcours est la même dans la page et au catalogue', () => { const a = html.match(/const PARCOURS = (\d+)/)[1], b = fs.readFileSync(path.join(__dirname, '..', 'games_catalog.php'), 'utf8').match(/'worm_rider_3d'[\s\S]*?'parcours'\s*=> (\d+)/)[1]; assert.strictEqual(a, b); });
console.log(n + ' tests passés');

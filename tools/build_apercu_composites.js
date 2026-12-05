#!/usr/bin/env node
/**
 * build_apercu_composites.js — Armes et pièces de tenue assemblées pour la page polarcap.html
 * (2026-11-30, demande de la guilde : « tout en 3D »).
 *
 *   node tools/build_apercu_composites.js --recettes=polarcap/composites.json --brut=<dossier des .glb bruts>
 *
 * Les recettes sont écrites par tools/build_apercu_polarcap.js (composites.json) :
 *   · arme  : la carcasse (mesh à squelette) + ses modules (canon, chargeur, viseur…), chacun
 *             modélisé dans le repère de son os `wpn_mod_<module>` : on le pose à la matrice
 *             de cet os (inverse de sa matrice de liaison). Contrôle (fusil Harkonnen) : le
 *             bout du canon tombe sur l'os `wpn_muzzle` (0,69 m pour 0,70 m).
 *   · tenue : le jeu n'a qu'un mesh « corps entier » par set ; on garde les morceaux dont
 *             le NOM de matériau dit la pièce (…_Top, …_Gloves…).
 *   · pose  : posable à plusieurs meshes (jardin solido, peinture murale…), chacun à la
 *             transformation de son composant dans le blueprint (`ue` : position en cm, rotation
 *             Pitch/Yaw/Roll en degrés, échelle — repère Unreal ; l'export glTF de CUE4Parse fait
 *             glTF = (X, Z, Y) × 0,01 d'Unreal, on repasse donc dans le repère Unreal pour l'appliquer).
 *             Une pièce `feuillage` (hologramme de plantes) est laissée hors de l'assemblage : son
 *             matériau n'est pas « à couches », la coloration en ferait un bloc gris. Elle est
 *             ajoutée APRÈS la coloration, texturée et découpée par transparence :
 *
 *   node tools/build_apercu_composites.js --feuillages --recettes=… --brut=… --sortie=polarcap/models --textures=<dossier des PNG>
 *
 *             (PNG = texture « Mesh Mask (Diffuse) » du matériau d'hologramme, DuneExtract --textures,
 *             réduite à 512 px ; copiée à côté des modèles, référencée par le .glb, partagée.)
 * Les décalcomanies (matériaux …Decal…, …_DM) sont laissées de côté, comme pour les véhicules.
 * Sortie : <brut>/<nom de la recette>.glb, même format que tools/build_vehicle_models.js
 * (POSITION, NORMAL, TEXCOORD_0..2 et le NOM des matériaux), à colorer ensuite par
 * tools/build_colored_models.js --surcharges comme n'importe quel modèle.
 */
const fs = require('fs');
const path = require('path');

const opt = n => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const RECETTES = path.resolve(opt('recettes') || path.join(__dirname, '..', 'polarcap', 'composites.json'));
const BRUT = opt('brut') && path.resolve(opt('brut'));
if (!BRUT) { console.error('Usage : node tools/build_apercu_composites.js --recettes=polarcap/composites.json --brut=<dossier des .glb bruts>'); process.exit(1); }
const GENERATEUR = 'Assemblage tools/build_apercu_composites.js';   // pas « DuneMap… » : à colorer ensuite

const lireGlb = f => {
  const b = fs.readFileSync(f), len = b.readUInt32LE(12);
  return { json: JSON.parse(b.slice(20, 20 + len).toString()), bin: b.slice(20 + len + 8) };
};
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

function ecrireGlb(f, prims, nomsMat, nom) {
  const morceaux = [], vues = [], acces = [];
  let dec = 0;
  const ajouter = (t, cible) => {
    const buf = Buffer.from(t.buffer, t.byteOffset, t.byteLength);
    morceaux.push(buf); vues.push({ buffer: 0, byteOffset: dec, byteLength: buf.length, ...(cible ? { target: cible } : {}) });
    dec += buf.length; while (dec % 4) { morceaux.push(Buffer.alloc(1)); dec++; }
    return vues.length - 1;
  };
  const primitives = prims.map(p => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.pos.length; i++) { mn[i % 3] = Math.min(mn[i % 3], p.pos[i]); mx[i % 3] = Math.max(mx[i % 3], p.pos[i]); }
    const n = p.pos.length / 3, attr = {};
    acces.push({ bufferView: ajouter(p.pos, 34962), componentType: 5126, count: n, type: 'VEC3', min: mn, max: mx }); attr.POSITION = acces.length - 1;
    if (p.nor) { acces.push({ bufferView: ajouter(p.nor, 34962), componentType: 5126, count: n, type: 'VEC3' }); attr.NORMAL = acces.length - 1; }
    p.uvs.forEach((uv, k) => { if (uv) { acces.push({ bufferView: ajouter(uv, 34962), componentType: 5126, count: n, type: 'VEC2' }); attr['TEXCOORD_' + k] = acces.length - 1; } });
    acces.push({ bufferView: ajouter(p.idx, 34963), componentType: p.idx instanceof Uint16Array ? 5123 : 5125, count: p.idx.length, type: 'SCALAR' });
    return { attributes: attr, indices: acces.length - 1, material: p.mat };
  });
  const gltf = {
    asset: { version: '2.0', generator: GENERATEUR },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: nom }],
    meshes: [{ name: nom, primitives }],
    materials: nomsMat.map(name => ({ name })),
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

/** Chaîne de transformations (composant, puis ses parents), appliquée dans cet ordre. */
function matriceUE(ue) {
  const liste = (Array.isArray(ue) ? ue : [ue]).map(matriceUE1);
  return {
    R: (x, y, z) => liste.reduce((v, m) => m.R(...v), [x, y, z]),
    point: (x, y, z) => liste.reduce((v, m) => m.point(...v), [x, y, z]),
  };
}
/** Transformation d'un composant de blueprint (repère Unreal), appliquée à des coordonnées glTF. */
function matriceUE1(ue) {
  const rad = Math.PI / 180, [P, Y, R] = ue.r.map(v => v * rad);
  const SP = Math.sin(P), CP = Math.cos(P), SY = Math.sin(Y), CY = Math.cos(Y), SR = Math.sin(R), CR = Math.cos(R);
  // FRotationMatrix d'Unreal (vecteur ligne : v' = v.x·M0 + v.y·M1 + v.z·M2).
  const M = [[CP * CY, CP * SY, SP], [SR * SP * CY - CR * SY, SR * SP * SY + CR * CY, -SR * CP], [-(CR * SP * CY + SR * SY), CY * SR - CR * SP * SY, CR * CP]];
  const rot = u => [0, 1, 2].map(k => u[0] * M[0][k] + u[1] * M[1][k] + u[2] * M[2][k]);
  return {
    // glTF → Unreal (x, z, y) → échelle, rotation, translation (cm → m) → glTF.
    R: (x, y, z) => { const u = rot([x, z, y]); return [u[0], u[2], u[1]]; },
    point: (x, y, z) => { const u = rot([x * ue.s[0], z * ue.s[1], y * ue.s[2]]); return [u[0] + ue.l[0] / 100, u[2] + ue.l[2] / 100, u[1] + ue.l[1] / 100]; },
  };
}

/** Matrice de l'os (repère du maillage), inverse de sa matrice de liaison : { R(p), t }. */
function matriceOs(g, nom) {
  const s = g.json.skins && g.json.skins[0];
  if (!s) return null;
  const k = s.joints.findIndex(n => (g.json.nodes[n].name || '').toLowerCase() === nom.toLowerCase());
  if (k < 0) return null;
  const a = g.json.accessors[s.inverseBindMatrices], bv = g.json.bufferViews[a.bufferView];
  const o = (bv.byteOffset || 0) + (a.byteOffset || 0) + k * 64, m = [];
  for (let i = 0; i < 16; i++) m.push(g.bin.readFloatLE(o + i * 4));
  // Inverse d'une matrice rigide en colonnes : R = Rᵢᵦₘᵀ, t = −Rᵢᵦₘᵀ·tᵢᵦₘ.
  const R = (x, y, z) => [0, 1, 2].map(r => m[r * 4] * x + m[r * 4 + 1] * y + m[r * 4 + 2] * z);
  const t = [0, 1, 2].map(r => -(m[r * 4] * m[12] + m[r * 4 + 1] * m[13] + m[r * 4 + 2] * m[14]));
  return { R, t };
}

const recettes = JSON.parse(fs.readFileSync(RECETTES, 'utf8'));
let faits = 0;
if (process.argv.includes('--feuillages')) { ajouterFeuillages(); process.exit(0); }
for (const [nom, rec] of Object.entries(recettes)) {
  const prims = [], nomsMat = [];
  const base = lireGlb(path.join(BRUT, rec.pieces[0].glb + '.glb'));
  let manque = false;
  for (const pc of rec.pieces) {
    const f = path.join(BRUT, pc.glb + '.glb');
    if (!fs.existsSync(f)) { console.warn(`  ✘ ${nom} : ${pc.glb} introuvable`); manque = true; continue; }
    if (pc.feuillage) continue;   // ajouté après la coloration (--feuillages)
    const g = pc === rec.pieces[0] ? base : lireGlb(f);
    const os = pc.os ? matriceOs(base, pc.os) : pc.ue ? matriceUE(pc.ue) : null;
    if (pc.os && !os) console.warn(`  ⚠ ${nom} : os ${pc.os} absent de la carcasse, ${pc.glb} laissé à l'origine`);
    const filtre = pc.materiaux ? new RegExp(pc.materiaux, 'i') : null;
    for (const m of g.json.meshes || []) for (const p of m.primitives) {
      const nomMat = (g.json.materials && g.json.materials[p.material] || {}).name || '';
      if (/Decal|_DM$|_DM_/i.test(nomMat)) continue;
      if (filtre && !filtre.test(nomMat)) continue;
      const pos = lire(g, p.attributes.POSITION, 3);
      const nor = p.attributes.NORMAL != null ? lire(g, p.attributes.NORMAL, 3) : null;
      if (os) for (let i = 0; i < pos.length; i += 3) {
        const q = os.point ? os.point(pos[i], pos[i + 1], pos[i + 2]) : os.R(pos[i], pos[i + 1], pos[i + 2]).map((v, k) => v + os.t[k]);
        pos[i] = q[0]; pos[i + 1] = q[1]; pos[i + 2] = q[2];
        if (nor) { const r = os.R(nor[i], nor[i + 1], nor[i + 2]); nor[i] = r[0]; nor[i + 1] = r[1]; nor[i + 2] = r[2]; }
      }
      const uvs = [0, 1, 2].map(k => p.attributes['TEXCOORD_' + k] != null ? lire(g, p.attributes['TEXCOORD_' + k], 2) : null);
      const n = pos.length / 3;
      const idx = p.indices != null ? lireIdx(g, p.indices) : Uint32Array.from({ length: n }, (_, i) => i);
      if (!nomsMat.includes(nomMat)) nomsMat.push(nomMat);
      prims.push({ pos, nor, uvs, idx: n <= 65535 ? Uint16Array.from(idx) : idx, mat: nomsMat.indexOf(nomMat) });
    }
  }
  if (!prims.length) { console.warn(`  ✘ ${nom} : aucun morceau retenu${rec.pieces[0].materiaux ? ' (matériaux ' + rec.pieces[0].materiaux + ')' : ''}`); continue; }
  const dst = path.join(BRUT, nom + '.glb');
  ecrireGlb(dst, prims, nomsMat, nom);
  faits++;
  console.log(`✔ ${nom} — ${prims.length} morceau(x), ${nomsMat.length} matériau(x)${manque ? ' (incomplet)' : ''}`);
}
console.log(`${faits}/${Object.keys(recettes).length} assemblage(s) écrit(s) dans ${BRUT}`);

/**
 * --feuillages : ajoute aux modèles DÉJÀ colorés (dans --sortie) les pièces `feuillage` de leur
 * recette : positions, normales, UV0 et indices du mesh brut, matériau glTF standard texturé
 * (baseColorTexture = PNG externe partagé, alphaMode MASK, double face). Le générateur reste
 * « DuneMap… » : la visionneuse garde les couleurs de sommets des autres morceaux et laisse
 * celui-ci avec sa texture (planner_mesh.js : un matériau avec `map` n'est pas repeint).
 */
function ajouterFeuillages() {
  const SORTIE = opt('sortie') && path.resolve(opt('sortie'));
  const TEX = opt('textures') && path.resolve(opt('textures'));
  if (!SORTIE || !TEX) { console.error('--feuillages demande --sortie=<modèles colorés> et --textures=<dossier des PNG>'); process.exit(1); }
  let n = 0;
  for (const [nom, rec] of Object.entries(recettes)) {
    const avecFeuillage = rec.pieces.filter(p => p.feuillage);
    if (!avecFeuillage.length) continue;
    const dst = path.join(SORTIE, nom + '.glb');
    if (!fs.existsSync(dst)) { console.warn(`  ✘ ${nom} : modèle coloré absent`); continue; }
    const g = lireGlb(dst);
    if ((g.json.meshes || []).some(m => m.name === 'feuillage')) { console.log(`  = ${nom} : feuillage déjà présent`); continue; }
    const morceaux = [g.bin.slice(0, g.json.buffers[0].byteLength)];
    let dec = g.json.buffers[0].byteLength; while (dec % 4) { morceaux.push(Buffer.alloc(1)); dec++; }
    const ajouter = (t, cible) => {
      const buf = Buffer.from(t.buffer, t.byteOffset, t.byteLength);
      morceaux.push(buf); g.json.bufferViews.push({ buffer: 0, byteOffset: dec, byteLength: buf.length, ...(cible ? { target: cible } : {}) });
      dec += buf.length; while (dec % 4) { morceaux.push(Buffer.alloc(1)); dec++; }
      return g.json.bufferViews.length - 1;
    };
    const acc = o => { g.json.accessors.push(o); return g.json.accessors.length - 1; };
    for (const pc of avecFeuillage) {
      const nomTex = pc.feuillage.split('/').pop();
      const png = path.join(TEX, nomTex + '.png');
      if (!fs.existsSync(png)) { console.warn(`  ✘ ${nom} : texture ${nomTex}.png absente de ${TEX}`); continue; }
      fs.copyFileSync(png, path.join(SORTIE, nomTex + '.png'));
      const src = lireGlb(path.join(BRUT, pc.glb + '.glb'));
      const tf = pc.ue ? matriceUE(pc.ue) : null;
      g.json.images = g.json.images || []; g.json.textures = g.json.textures || []; g.json.samplers = g.json.samplers || [];
      let img = g.json.images.findIndex(i => i.uri === nomTex + '.png');
      if (img < 0) { g.json.images.push({ uri: nomTex + '.png', mimeType: 'image/png' }); img = g.json.images.length - 1; }
      if (!g.json.samplers.length) g.json.samplers.push({ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 });
      g.json.textures.push({ source: img, sampler: 0 });
      g.json.materials.push({ name: 'feuillage', alphaMode: 'MASK', alphaCutoff: 0.5, doubleSided: true,
        pbrMetallicRoughness: { baseColorTexture: { index: g.json.textures.length - 1 }, metallicFactor: 0, roughnessFactor: 0.9 } });
      const mat = g.json.materials.length - 1;
      const prims = [];
      for (const m of src.json.meshes || []) for (const p of m.primitives) {
        const pos = lire(src, p.attributes.POSITION, 3), nor = p.attributes.NORMAL != null ? lire(src, p.attributes.NORMAL, 3) : null;
        const uv = p.attributes.TEXCOORD_0 != null ? lire(src, p.attributes.TEXCOORD_0, 2) : null;
        if (!uv) continue;
        if (tf) for (let i = 0; i < pos.length; i += 3) {
          const q = tf.point(pos[i], pos[i + 1], pos[i + 2]); pos[i] = q[0]; pos[i + 1] = q[1]; pos[i + 2] = q[2];
          if (nor) { const r = tf.R(nor[i], nor[i + 1], nor[i + 2]); nor[i] = r[0]; nor[i + 1] = r[1]; nor[i + 2] = r[2]; }
        }
        const nb = pos.length / 3, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < pos.length; i++) { mn[i % 3] = Math.min(mn[i % 3], pos[i]); mx[i % 3] = Math.max(mx[i % 3], pos[i]); }
        const idx = p.indices != null ? lireIdx(src, p.indices) : Uint32Array.from({ length: nb }, (_, i) => i);
        const attr = { POSITION: acc({ bufferView: ajouter(pos, 34962), componentType: 5126, count: nb, type: 'VEC3', min: mn, max: mx }) };
        if (nor) attr.NORMAL = acc({ bufferView: ajouter(nor, 34962), componentType: 5126, count: nb, type: 'VEC3' });
        attr.TEXCOORD_0 = acc({ bufferView: ajouter(uv, 34962), componentType: 5126, count: nb, type: 'VEC2' });
        const ix = nb <= 65535 ? Uint16Array.from(idx) : idx;
        prims.push({ attributes: attr, indices: acc({ bufferView: ajouter(ix, 34963), componentType: ix instanceof Uint16Array ? 5123 : 5125, count: ix.length, type: 'SCALAR' }), material: mat });
      }
      g.json.meshes.push({ name: 'feuillage', primitives: prims });
      g.json.nodes.push({ mesh: g.json.meshes.length - 1, name: 'feuillage' });
      g.json.scenes[g.json.scene || 0].nodes.push(g.json.nodes.length - 1);
    }
    g.json.buffers[0].byteLength = dec;
    let js = Buffer.from(JSON.stringify(g.json));
    while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]);
    const bin = Buffer.concat(morceaux);
    const tete = Buffer.alloc(12); tete.write('glTF', 0); tete.writeUInt32LE(2, 4); tete.writeUInt32LE(28 + js.length + bin.length, 8);
    const bj = Buffer.alloc(8); bj.writeUInt32LE(js.length, 0); bj.write('JSON', 4);
    const bb = Buffer.alloc(8); bb.writeUInt32LE(bin.length, 0); bb.write('BIN\0', 4);
    fs.writeFileSync(dst, Buffer.concat([tete, bj, js, bb, bin]));
    n++; console.log(`✔ ${nom} — feuillage ajouté`);
  }
  console.log(`${n} modèle(s) complété(s) d'un feuillage`);
}

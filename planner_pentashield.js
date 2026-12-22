'use strict';
// ============================================================
// planner_pentashield.js — Pentashields du constructeur de base (2026-12-19).
//
// En jeu, un pentashield se tire d'un coin à l'autre et couvre toute une ouverture. Ici il se
// pose CASE PAR CASE (une case = un mur ou un plancher) et les cases voisines d'un même plan
// sont fusionnées en un seul champ, comme le jeu le dessinerait, découpé à sa taille maximale
// (DefaultGame.ini : m_PentashieldSurfaceMaxWidth 7424 cm, m_PentashieldSurfaceMaxHeight 5568 cm,
// soit 14 cases de large et 14 étages de haut ; pour le champ horizontal, 14 × 10 cases).
//
// Aspect repris du matériau des bases de joueurs (MI_VFX_Pentashield_PlayersBase, parent
// M_VFX_Pentashield_PlayersBase) : non éclairé, translucide, vu des deux côtés, presque
// transparent de face (OpacityFinalMul 0,126) et lumineux de biais (fresnel, puissance 8), deux
// bruits en cellules qui défilent vers le haut (T_VFX_Noise_Cellar_02/03, vitesses 0,104 et 0,27),
// bords renforcés (T_VFX_ShieldFrame_Square, Frame Power 2). La couleur est celle que le jeu donne
// au champ d'un joueur qui a l'accès (m_PentashieldAccessAllowedColor : bleu). Les bruits sont
// calculés une fois au chargement (bruit de Worley, texture 128 px qui se répète) : rien à
// télécharger. Le premier essai les recalculait dans le shader, pour chaque point et à chaque
// image (2 × 9 cellules) : trop lourd sur une petite carte graphique avec de grands champs
// superposés à l'écran. Une lecture de texture coûte une fraction de ça.
// Aux 4 coins, les bras du jeu (SM_Env_Prop_Neut_PentashieldWall, en miroir comme dans
// BP_CHOAM_PentashieldSurfaceVertical / Horizontal).
// ============================================================

const CASE = 512, NIVEAU = 384;
export const PENTA_MAX = {
  vertical:   { l: Math.floor(7424 / CASE), h: Math.floor(5568 / NIVEAU) },   // 14 × 14
  horizontal: { l: Math.floor(7424 / CASE), h: Math.floor(5568 / CASE) },     // 14 × 10
};
export const MODELE_BRAS = 'SM_Env_Prop_Neut_PentashieldWall';

/**
 * Regroupe les cases de pentashield en champs rectangulaires (pur, sans Three).
 * @param {Array<{id,x,y,cz,rotation,piece}>} cases  piece.pentashield.orientation = 'vertical'|'horizontal'
 * @returns {Array<{orientation, ids, l, h, axe, plan, a0, a1, b0, b1}>}
 *   vertical   : axe 'x'|'y' (direction du mur), plan = coordonnée fixe, a = long de l'axe (cm), b = hauteur cz
 *   horizontal : a = x, b = y (cm), plan = cz
 */
export function champsPentashield(cases) {
  const groupes = new Map();
  for (const c of cases) {
    const o = c.piece?.pentashield?.orientation;
    if (!o) continue;
    let cle, u, v, axe = null;
    if (o === 'vertical') {
      const r = (((c.rotation || 0) % 360) + 360) % 360 * Math.PI / 180;
      const cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r));
      if (Math.abs(cs - 1) < 0.02) axe = 'x'; else if (Math.abs(sn - 1) < 0.02) axe = 'y';
      if (!axe) { cle = 'seul|' + c.id; u = 0; v = 0; }   // mur en biais : champ à lui seul
      else {
        const le_long = axe === 'x' ? c.x : c.y, plan = axe === 'x' ? c.y : c.x;
        cle = `V|${axe}|${Math.round(plan)}`;
        u = Math.round((le_long - CASE / 2) / CASE); v = Math.round(c.cz / NIVEAU);
      }
    } else {
      cle = `H|${Math.round(c.cz)}`;
      u = Math.round((c.x - CASE / 2) / CASE); v = Math.round((c.y - CASE / 2) / CASE);
    }
    if (!groupes.has(cle)) groupes.set(cle, { o, axe, cases: new Map() });
    groupes.get(cle).cases.set(u + ',' + v, { u, v, c });
  }
  const champs = [];
  for (const [cle, g] of groupes) {
    const max = PENTA_MAX[g.o];
    const libres = new Map(g.cases);
    const ordre = [...g.cases.values()].sort((p, q) => p.v - q.v || p.u - q.u);
    for (const d of ordre) {
      if (!libres.has(d.u + ',' + d.v)) continue;
      let l = 1;
      while (l < max.l && libres.has((d.u + l) + ',' + d.v)) l++;
      let h = 1;
      while (h < max.h) {
        let ok = true;
        for (let i = 0; i < l && ok; i++) ok = libres.has((d.u + i) + ',' + (d.v + h));
        if (!ok) break;
        h++;
      }
      const membres = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) {
        const k = (d.u + i) + ',' + (d.v + j);
        membres.push(libres.get(k).c); libres.delete(k);
      }
      champs.push(boite(g, cle, membres, l, h));
    }
  }
  return champs;
}
function boite(g, cle, membres, l, h) {
  const ids = membres.map(m => m.id);
  if (g.o === 'horizontal') {
    const xs = membres.map(m => m.x), ys = membres.map(m => m.y);
    return { orientation: 'horizontal', ids, l, h, plan: membres[0].cz,
      a0: Math.min(...xs) - CASE / 2, a1: Math.max(...xs) + CASE / 2,
      b0: Math.min(...ys) - CASE / 2, b1: Math.max(...ys) + CASE / 2 };
  }
  if (!g.axe) {   // mur en biais : sa propre case
    const m = membres[0];
    return { orientation: 'vertical', ids, l: 1, h: 1, axe: null, rotation: m.rotation || 0, x: m.x, y: m.y,
      a0: -CASE / 2, a1: CASE / 2, b0: m.cz, b1: m.cz + NIVEAU };
  }
  const le = membres.map(m => g.axe === 'x' ? m.x : m.y), zs = membres.map(m => m.cz);
  return { orientation: 'vertical', ids, l, h, axe: g.axe, plan: +cle.split('|')[2],
    a0: Math.min(...le) - CASE / 2, a1: Math.max(...le) + CASE / 2,
    b0: Math.min(...zs), b1: Math.max(...zs) + NIVEAU };
}

// ── Shader du champ ──────────────────────────────────────────────────────────────
const VERTEX = /* glsl */`
  varying vec2 vM;          // position sur le champ, en mètres
  varying vec3 vN, vV;
  uniform vec2 uTaille;
  void main() {
    vM = uv * uTaille;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const CELLULES = 8;           // cellules par côté de la texture de bruit
const FRAGMENT = /* glsl */`
  varying vec2 vM;
  varying vec3 vN, vV;
  uniform vec2 uTaille;
  uniform float uTemps, uOpacite, uSel;
  uniform vec3 uCouleur;
  uniform sampler2D uBruit;   // r, g : deux bruits en cellules (Worley) de ${CELLULES} cellules par tuile
  void main() {
    float t = uTemps;
    // Deux bruits qui montent, à des vitesses et des échelles différentes (Noise 1 / Noise 2),
    // chacun mêlé à une seconde lecture décalée pour que les cellules se transforment en montant.
    vec2 p1 = vM * 0.45 / ${CELLULES}.0, p2 = vM * 1.1 / ${CELLULES}.0;
    float n1 = 1.0 - mix(texture2D(uBruit, p1 + vec2(0.0, -t * 0.028)).r, texture2D(uBruit, p1 * 1.07 + vec2(0.37, -t * 0.02)).g, 0.5 + 0.5 * sin(t * 0.3));
    float n2 = 1.0 - mix(texture2D(uBruit, p2 + vec2(t * 0.019, -t * 0.008)).g, texture2D(uBruit, p2 * 0.93 + vec2(0.61, -t * 0.012)).r, 0.5 + 0.5 * sin(t * 0.23 + 1.7));
    float bruit = smoothstep(0.5, 1.0, n1 * 0.6 + n2 * 0.45);
    // Vagues de lumière : bandes fines qui montent, à peine ondulées par le bruit.
    float phase = vM.y * 0.3 - t * 0.4 + n1 * 0.18 + sin(vM.x * 0.25 + t * 0.2) * 0.12;
    float vague = pow(0.5 + 0.5 * sin(phase * 6.2831), 14.0);
    // Cadre : liseré vif sur les bords, halo plus large.
    vec2 d2 = min(vM, uTaille - vM);
    float dm = min(d2.x, d2.y);
    float bord = exp(-dm / 0.12) * 0.9 + 0.35 * exp(-dm / 0.6);
    // Fresnel : presque transparent de face, plus dense de biais.
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 4.0);
    float a = 0.03 + 0.08 * bruit + 0.20 * vague * (0.6 + bruit) + 0.5 * bord + 0.22 * fres;
    vec3 c = uCouleur * (0.6 + 0.55 * bruit + 0.8 * vague) + vec3(0.35, 0.6, 1.0) * (0.5 * bord + 0.3 * vague * bruit);
    c = mix(c, vec3(1.0, 0.82, 0.38), uSel * 0.55);
    gl_FragColor = vec4(c, clamp(a, 0.0, 0.8) * uOpacite);
  }`;

// Texture de bruit : deux bruits en cellules (Worley) indépendants dans r et g, qui se répètent
// sans couture (cellules prises modulo la tuile). Distance au point le plus proche, ramenée à 0..1.
function textureBruit(THREE, taille = 128) {
  const n = CELLULES, data = new Uint8Array(taille * taille * 4);
  let graine = 1234567;
  const alea = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
  const points = [0, 1].map(() => Array.from({ length: n * n }, () => [alea(), alea()]));
  for (let py = 0; py < taille; py++) for (let px = 0; px < taille; px++) {
    const fx = px / taille * n, fy = py / taille * n, ix = Math.floor(fx), iy = Math.floor(fy);
    for (let canal = 0; canal < 2; canal++) {
      let d = 9;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cy = iy + dy;
        const p = points[canal][((cy % n + n) % n) * n + ((cx % n + n) % n)];
        d = Math.min(d, Math.hypot(cx + p[0] - fx, cy + p[1] - fy));
      }
      data[(py * taille + px) * 4 + canal] = Math.round(Math.min(1, d) * 255);
    }
    data[(py * taille + px) * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, taille, taille, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/**
 * Calque des champs fusionnés.
 * @param {object} o  { THREE, meshFactory, echelle (cm → unités monde) }
 */
export function creerCalquePentashield({ THREE, meshFactory, echelle }) {
  const groupe = new THREE.Group();
  groupe.name = 'pentashields';
  const couleur = new THREE.Color(0.1, 0.36, 1.0);
  const bruit = textureBruit(THREE);
  let champs = [];            // { obj, mat, ids, champ }
  let modeleBras = null;      // Object3D chargé une fois
  meshFactory.loadModel(MODELE_BRAS).then(m => { modeleBras = m; if (champs.length) reconstruireBras(); });

  function vider() {
    for (const ch of champs) {
      groupe.remove(ch.obj);
      ch.obj.traverse(o => { if (o.userData.propre) { o.geometry?.dispose(); o.material?.dispose(); } });
    }
    champs = [];
  }

  function bras(champ, coins) {
    const g = new THREE.Group();
    if (!modeleBras) return g;
    for (const [px, py, pz, sx, sy] of coins) {
      const b = modeleBras.clone(true);
      if (modeleBras.userData.couleurs) meshFactory.couleursDesSommets(b, 1);
      b.scale.set(sx, sy, 1).multiplyScalar(100 * echelle);
      const p = new THREE.Group();
      p.position.set(px, py, pz);
      p.add(b);
      g.add(p);
    }
    return g;
  }

  function construire(champ) {
    const E = echelle;
    const lM = (champ.a1 - champ.a0) / 100, hM = (champ.b1 - champ.b0) / 100;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { uTaille: { value: new THREE.Vector2(lM, hM) }, uTemps: { value: 0 },
                  uOpacite: { value: 1 }, uSel: { value: 0 }, uCouleur: { value: couleur }, uBruit: { value: bruit } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const geo = new THREE.PlaneGeometry((champ.a1 - champ.a0) * E, (champ.b1 - champ.b0) * E);
    geo.translate((champ.a1 - champ.a0) * E / 2, (champ.b1 - champ.b0) * E / 2, 0);   // origine au coin (a0, b0)
    const plan = new THREE.Mesh(geo, mat);
    plan.userData.propre = true;
    plan.renderOrder = 5;
    const obj = new THREE.Group();
    obj.add(plan);
    const W = (champ.a1 - champ.a0) * E, H = (champ.b1 - champ.b0) * E;
    // Coins des bras, dans le repère du champ (x = largeur, y = hauteur) ; le modèle va du coin
    // vers l'intérieur, retourné en miroir pour les autres coins.
    const coins = [[0, 0, 0, 1, 1], [W, 0, 0, -1, 1], [0, H, 0, 1, -1], [W, H, 0, -1, -1]];
    const groupeBras = bras(champ, coins);
    obj.add(groupeBras);
    if (champ.orientation === 'vertical') {
      if (champ.axe === 'x') obj.position.set(champ.a0 * E, champ.b0 * E, champ.plan * E);
      else if (champ.axe === 'y') { obj.position.set(champ.plan * E, champ.b0 * E, champ.a0 * E); obj.rotation.y = -Math.PI / 2; }
      else {    // mur en biais : posé comme la pièce (origine au centre du bas)
        obj.position.set(champ.x * E, champ.b0 * E, champ.y * E);
        obj.rotation.y = THREE.MathUtils.degToRad(champ.rotation || 0);
        plan.position.x = champ.a0 * E; groupeBras.position.x = champ.a0 * E;
      }
    } else {
      // Plan couché : x = monde x, y du plan = monde z ; un peu sous le dessus du plancher (le
      // jeu le pose 32 cm sous son origine).
      obj.position.set(champ.a0 * E, (champ.plan - 20) * E, champ.b0 * E);
      obj.rotation.x = Math.PI / 2;
    }
    return { obj, mat, groupeBras, ids: champ.ids, champ };
  }

  function reconstruireBras() {
    for (const ch of champs) {
      ch.obj.remove(ch.groupeBras);
      const E = echelle, W = (ch.champ.a1 - ch.champ.a0) * E, H = (ch.champ.b1 - ch.champ.b0) * E;
      ch.groupeBras = bras(ch.champ, [[0, 0, 0, 1, 1], [W, 0, 0, -1, 1], [0, H, 0, 1, -1], [W, H, 0, -1, -1]]);
      if (!ch.champ.axe && ch.champ.orientation === 'vertical') ch.groupeBras.position.x = ch.champ.a0 * E;
      ch.obj.add(ch.groupeBras);
    }
  }

  return {
    groupe,
    get champs() { return champs; },
    /** Refait les champs à partir des cases posées. */
    reconstruire(cases) {
      vider();
      for (const champ of champsPentashield(cases)) {
        const ch = construire(champ);
        groupe.add(ch.obj);
        champs.push(ch);
      }
    },
    /** Chaque image : temps, et pour chaque champ visibilité / opacité / sélection (fonctions d'appel). */
    animer(temps, etatCase) {
      for (const ch of champs) {
        let vis = false, op = 1, sel = 0;
        for (const id of ch.ids) {
          const e = etatCase(id);
          if (!e) continue;
          if (e.visible) vis = true;
          op = Math.min(op, e.opacite);
          if (e.selection) sel = 1;
        }
        ch.obj.visible = vis;
        ch.mat.uniforms.uTemps.value = temps;
        ch.mat.uniforms.uOpacite.value = op;
        ch.mat.uniforms.uSel.value = sel;
      }
    },
  };
}

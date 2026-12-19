'use strict';
// ============================================================
// planner_mesh.js — Rendu d'une pièce en Three.js : vrai mesh .glb (matériau "argile")
// avec fallback boîte dérivée des sockets. Réutilisable par le proto et base_planner.
//
// Les meshes FModel sont déjà en MÈTRES, Y-up, même repère que nos sockets
// (UE.x→x, UE.z→y, UE.y→z) → scale 1.0, aucune rotation.
// Les boîtes fallback sont construites en cm × SCALE pour coexister dans le même groupe.
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MESH_TUNE = { scale: 1.0, rotX: 0, rotY: 0, rotZ: 0 };

// Boîte englobante (cm) dérivée des sockets, avec épaisseurs minimales.
export function pieceBox(sockets) {
  let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity, mnz = Infinity, mxz = -Infinity;
  for (const k of (sockets || [])) {
    mnx = Math.min(mnx, k.lx); mxx = Math.max(mxx, k.lx);
    mny = Math.min(mny, k.ly); mxy = Math.max(mxy, k.ly);
    mnz = Math.min(mnz, k.lz); mxz = Math.max(mxz, k.lz);
  }
  if (!isFinite(mnx)) { mnx = mny = mnz = -128; mxx = mxy = mxz = 128; }
  if (mnz < 0) mnz = 0;
  const ex = Math.max(mxx - mnx, 40), ey = Math.max(mxy - mny, 40), ez = Math.max(mxz - mnz, 30);
  return { ex, ey, ez, cx: (mnx + mxx) / 2, cy: (mny + mxy) / 2, cz: (mnz + mxz) / 2 };
}

/**
 * Fabrique de meshes liée à un catalogue.
 * @param {object} opts
 * @param {(type:string)=>object} opts.getPiece  pièce (avec .sockets, .mesh)
 * @param {string} [opts.modelsBase='models/']   préfixe d'URL des .glb
 * @param {number} [opts.scale=0.01]             cm→unités monde (pour les boîtes fallback)
 */
// Masque des modèles (2026-12-19), commun à toutes les fabriques : voir texMasque.
// MASQUE_VUE : 0 = effet, 1–3 = canal seul (arêtes, dessus, occlusion), -1 = masque ignoré.
// MASQUE_FORCES : x = ombre des creux, y = arêtes éclaircies, z = voile de sable sur le dessus.
// Réglage choisi sur l'essai du 2026-12-19 : ombre à 0,55 (à 1, le canal du jeu fait des taches de
// salissure sur les murs CHOAM et Porteurs d'eau), sable au-delà de 0,1 = tout vire au beige/kaki.
export const MASQUE_VUE = { value: 0 };
export const MASQUE_FORCES = { value: new THREE.Vector3(0.55, 0.35, 0.1) };
// Couches de MÉTAL nu (aluminium, or… : texture « _Metal_ » qui n'est pas une peinture) : rendues en
// métal (x = metalness, y = rugosité max), plus en peinture mate (option metal de la fabrique). Le jeu les rend métalliques ; en mat,
// un aluminium gris clair sortait blanc et le char d'assaut n'était qu'un bloc crème (2026-12-19).
export const METAL_COUCHES = { value: new THREE.Vector2(0.8, 0.45) };
const estMetal = t => !!t && /_Metal_/.test(t) && !/Painted/i.test(t);

// modelesVersion (2026-12-19) : ajouté en ?v= aux .glb et à couches.json, pour que les navigateurs
// reprennent les modèles quand on les refabrique (masques) ; à changer seulement après un envoi de models/.
// metal : rendu métallique des couches de métal nu (constructeur de base, qui a un éclairage
// d'environnement). Désactivé ailleurs : la cabine d'essayage a ses couleurs calées sur les icônes.
export function createMeshFactory({ getPiece, modelsBase = 'models/', scale = 0.01, modelesVersion = '', metal = false }) {
  const V = modelesVersion ? '?v=' + encodeURIComponent(modelesVersion) : '';
  const SCALE = scale;
  const loader = new GLTFLoader();
  const cache = new Map();                       // basename -> Promise<Object3D|null>
  let useReal = true;

  // ── Textures des couches (2026-10-24) ─────────────────────────────────────────
  // Toutes les pièces puisent dans la même bibliothèque d'une centaine de textures (béton,
  // métaux, bronze…) : une seule texture-tableau 256 px, chargée une fois. Chaque sommet porte
  // le n° de sa couche dans l'alpha de COLOR_0 (local à la primitive, table dans les extras) et
  // ses coordonnées de couche dans TEXCOORD_0. Sans couches.json : couleurs moyennes.
  const TAILLE_COUCHE = 256;
  let couchesP = null;
  function chargerCouches() {
    if (couchesP) return couchesP;
    // Une texture-tableau par liste de JPEG (couleurs des couches ; reliefs de matière, cabine 2026-12-14).
    const tableau = async (noms, dossier) => {
      if (!noms.length) return null;
      const n = noms.length, data = new Uint8Array(TAILLE_COUCHE * TAILLE_COUCHE * 4 * n);
      const toile = document.createElement('canvas');
      toile.width = toile.height = TAILLE_COUCHE;
      const ctx = toile.getContext('2d', { willReadFrequently: true });
      const index = new Map();
      await Promise.all(noms.map((nom, i) => new Promise(res => {
        const img = new Image();
        img.onload = () => {
          // Séquentiel sur la toile : chaque image est dessinée puis lue dans la même tâche.
          ctx.clearRect(0, 0, TAILLE_COUCHE, TAILLE_COUCHE);
          ctx.drawImage(img, 0, 0, TAILLE_COUCHE, TAILLE_COUCHE);      // 64/128 px agrandies
          data.set(ctx.getImageData(0, 0, TAILLE_COUCHE, TAILLE_COUCHE).data, i * TAILLE_COUCHE * TAILLE_COUCHE * 4);
          index.set(nom, i);
          res();
        };
        img.onerror = () => res();
        img.src = modelsBase + dossier + '/' + nom + '.jpg';
      })));
      if (!index.size) return null;
      const tex = new THREE.DataArrayTexture(data, TAILLE_COUCHE, TAILLE_COUCHE, n);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.colorSpace = THREE.NoColorSpace;     // sRGB décodé dans le shader (couleurs) ; reliefs : données
      tex.needsUpdate = true;
      return { tex, index };
    };
    couchesP = fetch(modelsBase + 'couches.json' + V).then(r => r.ok ? r.json() : null).then(async liste => {
      const c = await tableau((liste && liste.textures) || [], 'couches');
      if (!c) return null;
      const n = await tableau((liste && liste.normales) || [], 'couches_n');
      return { tex: c.tex, index: c.index, ntex: n ? n.tex : null, nindex: n ? n.index : new Map() };
    }).catch(() => null);
    return couchesP;
  }
  let couches = null;                           // { tex, index } une fois chargées

  // Prépare une géométrie à couches : le n° de couche part dans son propre attribut, et la
  // couleur moyenne retrouve un alpha plein (sinon l'estompage des étages, qui rend les
  // matériaux transparents, multiplierait l'opacité par n°/255).
  function preparerCouches(geo) {
    if (!geo.userData.couches || geo.attributes.couleurCouche || !geo.attributes.color) return;
    const src = geo.attributes.color;
    geo.setAttribute('couleurCouche', src);
    const plein = new THREE.BufferAttribute(new Uint8Array(src.array), src.itemSize, src.normalized);
    for (let i = 3; i < plein.array.length; i += 4) plein.array[i] = 255;
    geo.setAttribute('color', plein);
    if (geo.attributes.uv) geo.setAttribute('uvCouche', geo.attributes.uv);
  }

  function loadModel(basename) {
    if (!basename) return Promise.resolve(null);
    if (cache.has(basename)) return cache.get(basename);
    const modele = new Promise(res => loader.load(
      modelsBase + basename + '.glb' + V,
      g => {
        // Modèle coloré par tools/build_colored_models.js (ou le tank) : couleurs de sommets
        // à afficher telles quelles. Les anciens modèles ont aussi un COLOR_0 (celui du jeu,
        // sans rapport avec la couleur) : c'est le générateur qui fait foi, pas l'attribut.
        g.scene.userData.couleurs = /^DuneMap/.test((g.asset && g.asset.generator) || '');
        const attente = [];
        if (g.scene.userData.couleurs) g.scene.traverse(o => {
          if (!o.isMesh) return;
          preparerCouches(o.geometry);
          if (o.geometry.userData.masque && o.geometry.attributes.uv1) attente.push(masquePret(o.geometry.userData.masque));
        });
        Promise.all(attente).then(() => res(g.scene));
      },
      undefined,
      () => res(null)));
    // Les textures arrivent avec le premier modèle : les pièces naissent texturées.
    const p = Promise.all([modele, chargerCouches()]).then(([scene, c]) => { if (c) couches = c; return scene; });
    cache.set(basename, p);
    return p;
  }

  function clayMaterial(color, opacity) {
    return new THREE.MeshStandardMaterial({
      color, metalness: 0.0, roughness: 0.9, side: THREE.DoubleSide,
      transparent: opacity < 1, opacity, forceSinglePass: true,
    });
  }
  // Matériaux PARTAGÉS des modèles colorés (la couleur est dans les sommets), un par opacité :
  // l'estompage des étages inférieurs ne doit pas estomper toutes les pièces colorées.
  const materiauxCouleurs = new Map();
  function materiauCouleurs(opacity) {
    if (!materiauxCouleurs.has(opacity)) materiauxCouleurs.set(opacity, new THREE.MeshStandardMaterial({
      vertexColors: true, metalness: 0.1, roughness: 0.85, side: THREE.DoubleSide,
      // Quasi invisible (coupe de pose du constructeur) : n'écrit pas la profondeur, sinon un étage
      // estompé cacherait encore le fantôme posé derrière lui.
      // Une seule passe même translucide : three dessine sinon un objet translucide double face en
      // DEUX passes (dos puis face) — 7 000 pièces estompées en vue verre = 4 × plus lent (2026-12-19).
      transparent: opacity < 1, opacity, depthWrite: opacity >= 0.2, forceSinglePass: true }));
    return materiauxCouleurs.get(opacity);
  }
  // Matériau texturé d'une primitive : sa table de couches (texture + teinte) en uniforms,
  // partagé par toutes les copies de la pièce (rangé sur la géométrie, qui l'est aussi).
  // propre = true : matériau à soi (teintes indépendantes), pour la cabine d'essayage où deux copies
  // du même modèle peuvent porter deux teintures (deux armes identiques, essai et pièce portée).
  const MAX_COUCHES = 16;
  // Relief propre d'une pièce (cabine d'essayage, 2026-12-14) : carte « Mesh Normal » du jeu, JPEG de
  // reliefs/ (tools/build_colored_models.js --reliefs). R/V = relief (Z reconstruit dans le shader),
  // B = occlusion ambiante. Lue sur les UV propres de la pièce (TEXCOORD_1 → uv1). Une texture par
  // carte, partagée par toutes les copies.
  const reliefs = new Map();
  const chargeurTex = new THREE.TextureLoader();
  function texRelief(nom) {
    if (!reliefs.has(nom)) {
      const t = chargeurTex.load(modelsBase + 'reliefs/' + nom + '.jpg');
      t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.channel = 1; t.anisotropy = 4;
      reliefs.set(nom, t);
    }
    return reliefs.get(nom);
  }
  // Masque propre d'un modèle (constructeur, 2026-12-19) : « Mesh Mask (Non VT) » du jeu, déplié sur
  // les UV de la pièce (uv1), JPEG de masques/ (build_colored_models.js --masques) : R = arêtes
  // saillantes, V = faces du dessus, B = occlusion ambiante. Une texture par masque, partagée.
  const masques = new Map();
  // Un masque pas encore arrivé se lit comme du noir, donc comme une ombre totale : loadModel attend
  // les masques de son modèle (masquePret) avant de le rendre, et un masque introuvable est ignoré
  // (vignettes de la palette noires sinon, dessinées une seule fois).
  function masquePret(nom) {
    if (!masques.has(nom)) {
      const e = { tex: null, pret: null };
      e.pret = new Promise(fin => {
        const t = chargeurTex.load(modelsBase + 'masques/' + nom + '.jpg' + V, () => { e.tex = t; fin(); }, undefined, () => fin());
        t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.channel = 1; t.anisotropy = 4;
      });
      masques.set(nom, e);
    }
    return masques.get(nom).pret;
  }
  const texMasque = nom => (masques.get(nom) || {}).tex || null;
  const MASQUE_COULEUR = `
vec3 mq = vec3( 0.0, 0.0, 1.0 );
if ( uMasqueVue >= 0 ) {
  mq = texture2D( aoMap, vAoMapUv ).rgb;
  if ( uMasqueVue >= 1 ) { float v = uMasqueVue == 1 ? mq.r : uMasqueVue == 2 ? mq.g : mq.b; diffuseColor.rgb = vec3( v * v ); }
  else {
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.45 + 0.03, mq.r * uMasqueForces.y );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.40, 0.22 ), mq.g * uMasqueForces.z );
  }
}`;
  // Occlusion (déjà ramenée à 0–1 par DuneExtract --masques) : lumière ambiante surtout, un peu la directe.
  const MASQUE_OCCLUSION = `
if ( uMasqueVue == 0 ) {
  float occ = mix( 1.0, mq.b, uMasqueForces.x );
  reflectedLight.indirectDiffuse *= occ;
  reflectedLight.directDiffuse *= mix( 1.0, occ, 0.4 );
}`;
  const RELIEF_NORMALE = THREE.ShaderChunk.normal_fragment_maps.replace(
    'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
    'vec3 mapN = vec3( texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.0 );\n\tmapN.z = sqrt( max( 0.0, 1.0 - dot( mapN.xy, mapN.xy ) ) );') + '\n// fin relief piece';
  const RELIEF_OCCLUSION = THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'texture2D( aoMap, vAoMapUv ).b');
  // Relief de matière (grain du cuir, tissage, matelassage) : couche par couche, sur les coordonnées
  // répétées des couches, repère tangent tiré des dérivées (pas de tangentes dans les modèles).
  // Couches de VERRE (visières) : sombres et lisses, comme le verre teinté du jeu.
  const RELIEF_COUCHE = `
if ( vNormCouche >= 0.0 ) {
  vec3 qx = dFdx( - vViewPosition ), qy = dFdy( - vViewPosition );
  vec2 sx = dFdx( vUvCouche ), sy = dFdy( vUvCouche );
  vec3 qyp = cross( qy, normal ), qxp = cross( normal, qx );
  vec3 Tc = qyp * sx.x + qxp * sy.x, Bc = qyp * sx.y + qxp * sy.y;
  float dc = max( dot( Tc, Tc ), dot( Bc, Bc ) );
  if ( dc > 0.0 ) {
    vec3 nc = vec3( texture( uNormales, vec3( vUvCouche, vNormCouche ) ).xy * 2.0 - 1.0, 0.0 );
    nc.z = sqrt( max( 0.0, 1.0 - dot( nc.xy, nc.xy ) ) );
    nc.xy *= vec2( 1.0, -1.0 ) * vForceN;
    float sc = inversesqrt( dc );
    normal = normalize( mat3( Tc * sc, Bc * sc, normal ) * nc );
  }
}`;
  function materiauCouches(geo, opacity, propre) {
    const mats = geo.userData.materiaux || (geo.userData.materiaux = new Map());
    if (!propre && mats.has(opacity)) return mats.get(opacity);
    const texs = new Float32Array(MAX_COUCHES).fill(-1), teintes = [];
    const norms = new Float32Array(MAX_COUCHES).fill(-1), forces = new Float32Array(MAX_COUCHES).fill(1), verres = new Float32Array(MAX_COUCHES);
    geo.userData.couches.forEach((c, i) => {
      if (i >= MAX_COUCHES) return;
      texs[i] = c.t && couches.index.has(c.t) ? couches.index.get(c.t) : -1;
      if (couches.ntex && c.n && couches.nindex.has(c.n)) { norms[i] = couches.nindex.get(c.n); forces[i] = c.ns ?? 1; }
      if (c.v) verres[i] = 1;
    });
    const avecNormales = norms.some(v => v >= 0), avecVerre = verres.some(Boolean);
    const metaux = new Float32Array(MAX_COUCHES);
    if (metal) geo.userData.couches.forEach((c, i) => { if (i < MAX_COUCHES && estMetal(c.t)) metaux[i] = 1; });
    const avecMetal = metaux.some(Boolean);
    for (let i = 0; i < MAX_COUCHES; i++) {
      const c = geo.userData.couches[i];
      teintes.push(new THREE.Vector3(...((c && c.c) || [1, 1, 1])));
    }
    const m = new THREE.MeshStandardMaterial({ metalness: 0.1, roughness: 0.85, side: THREE.DoubleSide,
      transparent: opacity < 1, opacity, depthWrite: opacity >= 0.2, forceSinglePass: true });
    // Table des couches et teintes VIVANTES (mêmes Vector3 que l'uniform) : la cabine d'essayage
    // de l'optimiseur y applique les teintures de maison sans recompiler (couche.k = catégorie).
    m.userData.couches = geo.userData.couches; m.userData.teintes = teintes;
    const relief = geo.userData.relief && geo.attributes.uv1 ? texRelief(geo.userData.relief) : null;
    if (relief) { m.normalMap = relief; m.aoMap = relief; m.normalScale.set(1, -1); }
    const masque = !relief && geo.userData.masque && geo.attributes.uv1 ? texMasque(geo.userData.masque) : null;
    if (masque) m.aoMap = masque;
    m.onBeforeCompile = sh => {
      if (masque) {
        sh.uniforms.uMasqueVue = MASQUE_VUE; sh.uniforms.uMasqueForces = MASQUE_FORCES;
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform int uMasqueVue;\nuniform vec3 uMasqueForces;')
          .replace('#include <aomap_fragment>', MASQUE_OCCLUSION);
      }
      if (relief) sh.fragmentShader = sh.fragmentShader
        .replace('#include <normal_fragment_maps>', RELIEF_NORMALE)
        .replace('#include <aomap_fragment>', RELIEF_OCCLUSION);
      if (avecNormales || avecVerre) {
        sh.uniforms.uNormC = { value: norms }; sh.uniforms.uForceN = { value: forces }; sh.uniforms.uVerre = { value: verres };
        sh.uniforms.uNormales = { value: couches.ntex || couches.tex };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>
uniform float uNormC[${MAX_COUCHES}];
uniform float uForceN[${MAX_COUCHES}];
uniform float uVerre[${MAX_COUCHES}];
flat varying float vNormCouche;
flat varying float vForceN;
flat varying float vVerre;`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
{ int nk = int(couleurCouche.a * 255.0 + 0.5);
  vNormCouche = -1.0; vForceN = 1.0; vVerre = 0.0;
  if (nk < ${MAX_COUCHES}) { vNormCouche = uNormC[nk]; vForceN = uForceN[nk]; vVerre = uVerre[nk]; } }`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
uniform highp sampler2DArray uNormales;
flat varying float vNormCouche;
flat varying float vForceN;
flat varying float vVerre;`)
          .replace(relief ? '// fin relief piece' : '#include <normal_fragment_maps>', (relief ? '// fin relief piece' : '#include <normal_fragment_maps>') + RELIEF_COUCHE)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif ( vVerre > 0.5 ) roughnessFactor = 0.06;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nif ( vVerre > 0.5 ) diffuseColor.rgb = vTeinteCouche * 0.08;');   // après la couleur de couche (insérée juste après l'include)
      }
      sh.uniforms.uCouches = { value: couches.tex };
      sh.uniforms.uTexCouche = { value: texs };
      sh.uniforms.uTeinte = { value: teintes };
      if (avecMetal) {
        sh.uniforms.uMetal = { value: metaux }; sh.uniforms.uMetalF = METAL_COUCHES;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>
uniform float uMetal[${MAX_COUCHES}];
flat varying float vMetal;`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
{ int nm = int(couleurCouche.a * 255.0 + 0.5); vMetal = nm < ${MAX_COUCHES} ? uMetal[nm] : 0.0; }`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
uniform vec2 uMetalF;
flat varying float vMetal;`)
          .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if ( vMetal > 0.5 ) { metalnessFactor = uMetalF.x; roughnessFactor = min( roughnessFactor, uMetalF.y ); }`);
      }
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec2 uvCouche;
attribute vec4 couleurCouche;
uniform float uTexCouche[${MAX_COUCHES}];
uniform vec3 uTeinte[${MAX_COUCHES}];
varying vec2 vUvCouche;
flat varying float vTexCouche;
varying vec3 vTeinteCouche;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
int nc = int(couleurCouche.a * 255.0 + 0.5);
vUvCouche = uvCouche;
vTexCouche = -1.0;
vTeinteCouche = couleurCouche.rgb;              // pas de couche : couleur moyenne/unie
if (nc < ${MAX_COUCHES}) {
  vTexCouche = uTexCouche[nc];
  if (vTexCouche >= 0.0) vTeinteCouche = uTeinte[nc];
}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform highp sampler2DArray uCouches;
varying vec2 vUvCouche;
flat varying float vTexCouche;
varying vec3 vTeinteCouche;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 couleurCouche = vTeinteCouche;
if (vTexCouche >= 0.0) {
  vec3 s = texture(uCouches, vec3(vUvCouche, vTexCouche)).rgb;
  s = mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));   // sRGB → linéaire
  couleurCouche *= s;
}
diffuseColor.rgb *= couleurCouche;` + (masque ? MASQUE_COULEUR : ''));
    };
    m.customProgramCacheKey = () => 'couches_' + MAX_COUCHES + (relief ? '_relief' : '') + (avecNormales || avecVerre ? '_matiere' : '') + (masque ? '_masque' : '') + (avecMetal ? '_metal' : '');
    if (!propre) mats.set(opacity, m);
    return m;
  }
  // Couleurs propres de la pièce : textures des couches si elles sont chargées, sinon couleur
  // moyenne par sommet. (Nom historique : appelé partout où la pièce quitte l'argile.)
  function couleursDesSommets(obj, opacity = 1, propre = false) {
    obj.traverse(o => {
      if (!o.isMesh) return;
      // Une pièce estompée (vue verre, étages du dessous) ne projette plus d'ombre ; elle la retrouve opaque.
      if (o.userData.ombre) o.castShadow = opacity >= 1;
      // Morceau texturé par son propre matériau glTF (feuillage d'hologramme des jardins de
      // Kaitain, aperçu Fosse Polaire 2026-11-30) : il garde sa texture et sa transparence.
      if (o.userData.texturePropre || (o.material && o.material.map)) { o.userData.texturePropre = true; return; }
      o.material = (couches && o.geometry.userData.couches && o.geometry.attributes.uvCouche)
        ? materiauCouches(o.geometry, opacity, propre) : materiauCouleurs(opacity);
    });
  }
  function tint(obj, color, opacity) {
    obj.traverse(o => { if (o.isMesh) o.material = clayMaterial(color, opacity); });
  }

  // Boîte fallback (visible immédiatement)
  function makeBox(piece, color, opacity) {
    const { ex, ey, ez, cx, cy, cz } = pieceBox(piece.sockets);
    const geo = new THREE.BoxGeometry(ex * SCALE, ez * SCALE, ey * SCALE);
    const mat = new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, metalness: 0.1, roughness: 0.85 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx * SCALE, cz * SCALE, cy * SCALE);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: opacity < 1 ? 0.4 : 0.22 }));
    edges.position.copy(mesh.position);
    const g = new THREE.Group(); g.add(mesh); g.add(edges);
    return g;
  }

  /**
   * Construit l'objet d'une pièce : boîte immédiate, remplacée async par le vrai mesh.
   * @param {string} type  templateId
   * @param {object} opts  { color, opacity, role }  role='ghost'|'placed'
   * @returns {THREE.Group}
   */
  // rayonX : silhouette vue À TRAVERS la géométrie (pas de test de profondeur), dessinée en dernier.
  // Doublure du fantôme du constructeur : posé derrière un mur, il restait sinon invisible.
  function rayonX(obj) {
    obj.traverse(o => {
      if (!o.material) return;
      o.material.depthTest = false; o.material.depthWrite = false; o.renderOrder = 999;
    });
  }
  // Case de pentashield posée (2026-12-19) : invisible. Le champ est dessiné par le calque des
  // pentashields (planner_pentashield.js), qui fusionne les cases voisines ; la case reste là pour la
  // visée, la sélection (elle s'allume alors) et l'historique. Le fantôme, lui, est une boîte teintée.
  function casePentashield(piece) {
    const { ex, ey, ez, cx, cy, cz } = pieceBox(piece.sockets);
    const mat = new THREE.MeshStandardMaterial({ color: 0x4f8dff, emissive: 0x000000, transparent: true,
      opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(ex * SCALE, Math.max(ez, 40) * SCALE, ey * SCALE), mat);
    mesh.position.set(cx * SCALE, cz * SCALE, cy * SCALE);
    const g = new THREE.Group(); g.add(mesh);
    g.userData.casePentashield = mesh;
    return g;
  }
  function buildObject(type, { color = 0xcfc6b4, opacity = 1, rayonX: aTravers = false } = {}) {
    const piece = getPiece(type);
    if (piece && piece.is_pentashield && opacity === 1 && !aTravers) return casePentashield(piece);
    const g = makeBox(piece || { sockets: [] }, color, opacity);
    if (aTravers) rayonX(g);
    if (useReal && piece && piece.mesh) {
      loadModel(piece.mesh).then(scene => {
        if (!scene || g.userData.swapped || g.userData.disposed) return;
        g.userData.swapped = true;
        while (g.children.length) g.remove(g.children[0]);
        const m = scene.clone(true);
        // Le mesh FModel est en MÈTRES ; le monde est en cm×SCALE.
        // 1 m = 100 cm = 100×SCALE unités monde → échelle mesh = 100×SCALE.
        m.scale.setScalar(100 * SCALE * MESH_TUNE.scale);
        m.rotation.set(MESH_TUNE.rotX, MESH_TUNE.rotY, MESH_TUNE.rotZ);
        // Véhicules : leur modèle n'est pas centré sur son origine (ornis décalés de 2 à 8 m
        // vers l'arrière) alors que l'emprise l'est → on recentre (centre en mètres, mesuré
        // par tools/build_planner_pieces.js). Enfant du groupe : suit la rotation de la pièce.
        if (piece.mesh_center_m) {
          m.position.x -= piece.mesh_center_m.x * 100 * SCALE;
          m.position.y -= (piece.mesh_center_m.y || 0) * 100 * SCALE;   // point le plus bas au sol
          m.position.z -= piece.mesh_center_m.z * 100 * SCALE;
        }
        // Pièce posée → argile clair ; ghost → couleur demandée (doré/vert/rouge).
        // Si une teinte de stabilité est active sur le groupe, elle prime (sinon le
        // swap async écraserait le vert/jaune/rouge par l'argile).
        const body = (g.userData.stabilityTint != null) ? g.userData.stabilityTint
                   : (opacity < 1 ? color : 0xcfc6b4);
        // Modèle coloré (tank recomposé) : ses couleurs de sommets, sauf en fantôme ou en vue
        // stabilité, où la teinte porte l'information.
        // Retenu sur le groupe : la vue stabilité doit savoir rendre ses couleurs à la pièce.
        g.userData.couleurs = !!scene.userData.couleurs && opacity === 1;
        if (g.userData.couleurs && g.userData.stabilityTint == null) couleursDesSommets(m);
        else tint(m, body, opacity);
        // Ombres portées et reçues : c'est ce qui donne le relief (murs sur le sol, débords).
        // Pas pour le fantôme : une pièce pas encore posée ne doit pas assombrir le plan.
        if (opacity === 1) m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.ombre = true; } });
        if (aTravers) rayonX(m);
        g.add(m);
      });
    }
    return g;
  }

  return {
    buildObject, loadModel, pieceBox, clayMaterial, couleursDesSommets,
    metalCouches: METAL_COUCHES,
    setUseReal(v) { useReal = v; },
    masqueVue: MASQUE_VUE,
    get SCALE() { return SCALE; },
  };
}

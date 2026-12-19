// optimiseur-cabine.js — Cabine d'essayage 3D de l'Optimiseur (2026-12-14).
//
// Scène seule : la page (optimiseur.html) décide QUOI montrer et appelle window.Cabine.
//   Cabine.monter(conteneur, { surClic(slot), surSurvol(slot) })
//   Cabine.equiper({ head: entree, chest: …, weapon1: … })   ← le build enregistré
//   Cabine.essayer({ chest: entree } | null)                  ← essai au survol (façon Pawn)
//   Cabine.option('rotation' | 'etiquettes', bool), Cabine.recentrer(), Cabine.photo(info)
// entree = { id, nom, m (modèle .glb sans extension, ou null), b (dossier du modèle, défaut : celui de
//            monter()), d (teinture à appliquer, [[r,g,b] ×5] : choix du joueur pour cet emplacement,
//            sinon la teinture par défaut de l'objet ; null = couleurs du matériau), fm (modèle
//            fantôme d'une arme sans modèle : une arme de sa classe), sil ('lourde'|'eclaireur'|'distille'),
//            col (couleur de rareté), icone (url), ligne, couvre (autres emplacements que la pièce
//            occupe en jeu : ['legs'] pour une combinaison de distille, les quatre autres pour une antiradiations) }
// Un emplacement couvert par une autre pièce n'a pas de modèle : sa carte dit par quelle pièce.
// Changer la teinture = rappeler equiper()/essayer() avec un autre d : la pièce n'est pas rechargée.
//
// Teintures (2026-12-14) : chaque couche de matériau d'une tenue porte sa catégorie k (1..4, lue dans
// les LayerCategories des matériaux du jeu) ; la couleur k du pack de teinture remplace sa teinte,
// divisée par la luminance moyenne de sa texture (l) pour garder le grain. Les armes aussi (mêmes packs,
// nuanciers DA_Swatch_Wpn_*). Chaque pièce affichée a ses propres matériaux : une teinture par pièce.
//
// Les pièces de tenue sont extraites du mesh « corps entier » de leur set : même squelette, même
// pose, même origine (pieds en 0, face vers +Z, mètres). Elles s'assemblent donc telles quelles.
// Les armes ont le canon sur +Z, la crosse vers -Y : on les dresse canon en l'air sur un socle.
// Sans modèle : la silhouette fantôme de sa classe, teintée de sa rareté.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMeshFactory } from './planner_mesh.js?v=lot61accueil';

const ARMURE = ['head', 'chest', 'hands', 'legs', 'feet'];
const ARMES = ['weapon1', 'weapon2'];
const MESH_SIL = { lourde: 'HeavyArmour', eclaireur: 'RusherArmour', distille: 'Warmsuit' };
const MESH_PIECE = { head: 'Helmet', chest: 'Top', hands: 'Hands', legs: 'Bottom', feet: 'Feet' };
const ARME_FANTOME = 'CMP_2H_Hark_Rifle_01_Tier_06_Frame_05__2H_Hark_Rifle_01_Barrel_P_eec56f';
// Points d'accroche des étiquettes (repère du mannequin) : main DROITE du personnage = -X.
const ANCRE = {
  head: [0, 1.72, 0.06], chest: [0, 1.38, 0.13], hands: [-0.55, 1.15, 0.16],
  legs: [0.11, 0.78, 0.09], feet: [0.12, 0.14, 0.14],
};
// Armes posées au bord du socle, le long des jambes (les étiquettes occupent les côtés de la scène).
const SOCLE_X = { weapon1: 0.68, weapon2: -0.68 }, SOCLE_Z = -0.14, ARME_Y = 0.68;
const LIBELLE = { head: 'Tête', chest: 'Torse', hands: 'Mains', legs: 'Jambes', feet: 'Pieds', weapon1: 'Arme principale', weapon2: 'Arme secondaire' };

function modeleFantome(sil, slot) {
  if (ARMES.includes(slot)) return ARME_FANTOME;
  return `CMP_Tenue_WaterS_${MESH_SIL[sil] || MESH_SIL.eclaireur}_${MESH_PIECE[slot]}`;
}

// ── Matériau « hologramme » : bord lumineux (Fresnel) + lignes de balayage ────────────────────
function materiauHolo(couleur, force = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uCouleur: { value: new THREE.Color(couleur) }, uForce: { value: force }, uTemps: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz); vY = (modelMatrix * vec4(position, 1.0)).y; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCouleur; uniform float uForce; uniform float uTemps; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float lignes = 0.72 + 0.28 * step(0.5, fract(vY * 46.0 - uTemps * 0.6));
        float vague = smoothstep(0.0, 0.12, 0.12 - abs(fract(vY * 0.42 - uTemps * 0.22) - 0.5) + 0.06);
        float a = (0.05 + f * 0.85 + vague * 0.25) * uForce * lignes;
        gl_FragColor = vec4(uCouleur * (0.55 + f * 1.1 + vague), a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
  });
}

function toileRonde(taille, dessin) {
  const c = document.createElement('canvas'); c.width = c.height = taille;
  dessin(c.getContext('2d'), taille);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const S = {
  pret: false, rendu: null, scene: null, camera: null, ctrl: null, conteneur: null, toile: null,
  fabrique: null, racine: null, decor: null, socles: {}, particules: null, anneau: null, colonne: null,
  base: {}, essai: null, affiche: {}, jetons: {}, effets: [], survol: null, horloge: new THREE.Clock(),
  options: { rotation: true, etiquettes: true }, visible: true, anim: 0, vue: null,
  cb: { surClic: null, surSurvol: null }, etiq: null, svg: null, astuce: null, chargement: null,
  couleurs: { accent: '#eba443', signal: '#4fb4ff' },
  fabriques: new Map(),
};

// Une fabrique par dossier de modèles : chacune a ses textures de couches (couches.json).
function fabriquePour(base) {
  base = base || S.modeles;
  if (!S.fabriques.has(base)) S.fabriques.set(base, createMeshFactory({ getPiece: () => null, modelsBase: base }));
  return S.fabriques.get(base);
}

// Applique sa teinture aux matériaux à couches d'une pièce (matériaux propres à la pièce).
function teindre(o, e) {
  const d = (e && e.d) || null;
  o.traverse(x => {
    const m = x.isMesh && x.material, c = m && m.userData && m.userData.couches, t = m && m.userData.teintes;
    if (!c || !t) return;
    for (let i = 0; i < c.length && i < t.length; i++) {
      const k = c[i].k, dye = d && k > 0 && d[k - 1];
      // Teinture brute (2026-12-14) : texture × couleur, comme le jeu. Ancienne division par la
      // luminance de la texture (l) gardée pour d'anciens modèles qui la portent encore.
      if (dye) t[i].set(...dye.map(v => Math.min(4, v / (c[i].l || 1))));
      else t[i].set(...(c[i].c || [1, 1, 1]));
    }
  });
}

function lireCouleurs() {
  const st = getComputedStyle(document.body);
  const v = k => (st.getPropertyValue(k) || '').trim();
  S.couleurs.accent = v('--hg-accent') || '#eba443';
  S.couleurs.signal = v('--hg-signal') || '#4fb4ff';
  if (!S.decor) return;
  S.anneau.material.color.set(S.couleurs.accent);
  S.halo.material.color.set(S.couleurs.accent);
  S.colonne.material.uniforms.uCouleur.value.set(S.couleurs.signal);
  for (const k of ARMES) { S.socles[k].anneau.material.color.set(S.couleurs.accent); }
  const pc = S.particules.geometry.attributes.color, a = new THREE.Color(S.couleurs.accent), b = new THREE.Color(S.couleurs.signal);
  for (let i = 0; i < pc.count; i++) { const c = i % 3 ? a : b; pc.setXYZ(i, c.r, c.g, c.b); }
  pc.needsUpdate = true;
}

// ── Décor : socle à runes, halo, colonne de lumière, poussière en suspension, socles d'armes ──
function construireDecor() {
  const d = new THREE.Group(); S.decor = d;
  const metal = new THREE.MeshStandardMaterial({ color: 0x1a130c, metalness: 0.75, roughness: 0.38 });
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.95, 0.12, 72), metal);
  socle.position.y = -0.06; socle.receiveShadow = true; d.add(socle);
  const dessus = new THREE.Mesh(new THREE.CircleGeometry(0.86, 72), new THREE.MeshStandardMaterial({ color: 0x231a10, metalness: 0.5, roughness: 0.55 }));
  dessus.rotation.x = -Math.PI / 2; dessus.position.y = 0.001; dessus.receiveShadow = true; d.add(dessus);
  // Anneau gradué qui tourne lentement (texture dessinée : graduations + arcs).
  const texAnneau = toileRonde(1024, (g, n) => {
    const c = n / 2; g.translate(c, c); g.strokeStyle = '#fff'; g.fillStyle = '#fff';
    g.lineWidth = 6; g.beginPath(); g.arc(0, 0, c * 0.97, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.arc(0, 0, c * 0.86, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 120; i++) {
      const a = i / 120 * Math.PI * 2, long = i % 10 === 0 ? 0.08 : i % 5 === 0 ? 0.05 : 0.025;
      g.lineWidth = i % 10 === 0 ? 5 : 2; g.beginPath();
      g.moveTo(Math.cos(a) * c * 0.95, Math.sin(a) * c * 0.95); g.lineTo(Math.cos(a) * c * (0.95 - long), Math.sin(a) * c * (0.95 - long)); g.stroke();
    }
    g.lineWidth = 10;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(0, 0, c * 0.80, i * Math.PI / 3 + 0.12, i * Math.PI / 3 + 0.78); g.stroke(); }
  });
  S.anneau = new THREE.Mesh(new THREE.CircleGeometry(0.9, 96), new THREE.MeshBasicMaterial({
    map: texAnneau, color: S.couleurs.accent, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  S.anneau.rotation.x = -Math.PI / 2; S.anneau.position.y = 0.004; d.add(S.anneau);
  const texHalo = toileRonde(256, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(255,255,255,0.55)'); r.addColorStop(0.45, 'rgba(255,255,255,0.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  S.halo = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({
    map: texHalo, color: S.couleurs.accent, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  S.halo.rotation.x = -Math.PI / 2; S.halo.position.y = -0.11; d.add(S.halo);
  // Colonne de lumière : cylindre ouvert, fondu vers le haut.
  S.colonne = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.86, 2.5, 64, 1, true), new THREE.ShaderMaterial({
    uniforms: { uCouleur: { value: new THREE.Color(S.couleurs.signal) }, uTemps: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uCouleur; uniform float uTemps; varying vec2 vUv;
      void main(){ float a = pow(1.0 - vUv.y, 2.6) * 0.16; a *= 0.75 + 0.25 * sin(vUv.x * 62.83 + uTemps * 0.8);
        gl_FragColor = vec4(uCouleur, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  S.colonne.position.y = 1.25; d.add(S.colonne);
  // Poussière / givre en suspension.
  const N = 260, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vit = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.35 + Math.random() * 1.6;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 2.8; pos[i * 3 + 2] = Math.sin(a) * r;
    vit[i] = 0.04 + Math.random() * 0.12;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.userData.vit = vit;
  const texPoint = toileRonde(64, (g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  S.particules = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.035, map: texPoint, vertexColors: true,
    transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  d.add(S.particules);
  // Socles des armes (principale à droite de l'écran, secondaire à gauche).
  for (const k of ARMES) {
    const g = new THREE.Group(); g.position.set(SOCLE_X[k], 0, SOCLE_Z);
    const anneau = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.19, 48), new THREE.MeshBasicMaterial({
      color: S.couleurs.accent, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    anneau.rotation.x = -Math.PI / 2; anneau.position.y = 0.006; g.add(anneau);
    const faisceau = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 1.3, 32, 1, true), S.colonne.material);
    faisceau.position.y = 0.66; g.add(faisceau);
    const porte = new THREE.Group(); porte.position.y = ARME_Y; g.add(porte);
    d.add(g);
    S.socles[k] = { g, anneau, porte, faisceau };
  }
  S.scene.add(d);
}

function monter(conteneur, cb = {}) {
  if (S.pret) return;
  S.conteneur = conteneur; Object.assign(S.cb, cb);
  S.toile = document.createElement('canvas'); S.toile.className = 'cab-toile';
  conteneur.appendChild(S.toile);
  S.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); S.svg.setAttribute('class', 'cab-traits');
  conteneur.appendChild(S.svg);
  S.etiq = document.createElement('div'); S.etiq.className = 'cab-etiquettes'; conteneur.appendChild(S.etiq);
  S.chargement = document.createElement('div'); S.chargement.className = 'cab-charge'; S.chargement.textContent = 'Chargement des modèles…';
  conteneur.appendChild(S.chargement);

  S.rendu = new THREE.WebGLRenderer({ canvas: S.toile, antialias: true, alpha: true });
  S.rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  // Fidélité des couleurs (2026-12-14) : tone mapping NEUTRE (Khronos PBR Neutral), qui garde la teinte
  // des couleurs de base. L'ACES filmique les décalait (rouges vers l'orange, bleus délavés) et les
  // éclaircissait (gain interne ×1,67). Lumières BLANCHES pour la même raison : les anciennes, ambrées
  // devant et cyan derrière, teintaient les tenues. Intensités calées pour que les moyennes de couleur
  // des torses retombent sur celles des icônes du jeu (README, « Couleurs fidèles au jeu »).
  S.rendu.toneMapping = THREE.NeutralToneMapping; S.rendu.toneMappingExposure = 1.0;
  S.rendu.outputColorSpace = THREE.SRGBColorSpace;
  S.rendu.shadowMap.enabled = true; S.rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  S.scene = new THREE.Scene();
  S.scene.environment = new THREE.PMREMGenerator(S.rendu).fromScene(new RoomEnvironment(), 0.04).texture;
  S.scene.environmentIntensity = 1.25;
  const cle = new THREE.DirectionalLight(0xffffff, 5.3); cle.position.set(1.6, 4.2, 3.2);
  cle.castShadow = true; cle.shadow.mapSize.set(1024, 1024); cle.shadow.radius = 5; cle.shadow.bias = -0.0004;
  Object.assign(cle.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -0.4, near: 0.5, far: 9 });
  S.scene.add(cle);
  const contre = new THREE.DirectionalLight(0xffffff, 2.3); contre.position.set(-2.5, 2.8, -3.2); S.scene.add(contre);
  const lateral = new THREE.DirectionalLight(0xffffff, 1.15); lateral.position.set(-3, 1.2, 1.5); S.scene.add(lateral);
  S.scene.add(new THREE.HemisphereLight(0xffffff, 0x505050, 1.6));
  S.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  S.ctrl = new OrbitControls(S.camera, S.toile);
  Object.assign(S.ctrl, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 1.3, maxDistance: 7.5,
    minPolarAngle: 0.3, maxPolarAngle: 1.68, autoRotateSpeed: 0.9, rotateSpeed: 0.7 });
  S.racine = new THREE.Group(); S.scene.add(S.racine);
  S.modeles = cb.modeles || '/polarcap/models/';
  S.fabrique = fabriquePour(S.modeles);
  lireCouleurs();
  construireDecor();
  lireCouleurs();
  recentrer(true);

  // Thème Sable / Givre : les couleurs suivent.
  new MutationObserver(lireCouleurs).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  new MutationObserver(lireCouleurs).observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  new ResizeObserver(taille).observe(conteneur);
  new IntersectionObserver(e => { S.visible = e[0].isIntersecting; if (S.visible) demarrer(); }).observe(conteneur);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) demarrer(); });
  brancherSouris();
  taille();
  S.pret = true;
  demarrer();
  majAffichage();
}

function taille() {
  if (!S.rendu) return;
  const w = S.conteneur.clientWidth, h = S.conteneur.clientHeight;
  if (!w || !h) return;
  S.rendu.setSize(w, h, false);
  S.camera.aspect = w / h;
  // Écran étroit : on recule pour garder les deux socles d'armes dans le cadre.
  S.camera.fov = w / h < 1 ? 38 : 30;
  S.camera.updateProjectionMatrix();
  S.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
}

// ── Caméra ─────────────────────────────────────────────────────────────────────────────────────
function viser(cible, distance, immediat) {
  const dir = S.camera.position.clone().sub(S.ctrl.target);
  if (dir.lengthSq() < 1e-6) dir.set(0.35, 0.18, 1);
  dir.normalize();
  const fin = { cible: new THREE.Vector3(...cible), pos: new THREE.Vector3(...cible).addScaledVector(dir, distance) };
  if (immediat) { S.ctrl.target.copy(fin.cible); S.camera.position.copy(fin.pos); S.ctrl.update(); S.vue = null; return; }
  S.vue = { t: 0, de: { cible: S.ctrl.target.clone(), pos: S.camera.position.clone() }, fin };
}
function recentrer(immediat) {
  const etroit = S.conteneur && S.conteneur.clientWidth / Math.max(1, S.conteneur.clientHeight) < 1;
  let d = etroit ? 7.2 : 5.75;
  // Plein écran (option « plein ») : cadrage serré, le personnage et son socle remplissent la hauteur ;
  // on ne recule que si la largeur ne suffit plus pour les deux socles d'armes.
  if (S.options.plein && S.camera) {
    const t = Math.tan(S.camera.fov * Math.PI / 360);
    d = Math.min(d, Math.max(1.12 / t, 1.25 / (t * S.camera.aspect)));
  }
  if (immediat) { S.camera.position.set(0.9 * d / 5.6, 1.45, d * 0.98); S.ctrl.target.set(0, 0.95, 0); S.ctrl.update(); S.vue = null; return; }
  const dir = new THREE.Vector3(0.16, 0.08, 1).normalize();
  S.vue = { t: 0, de: { cible: S.ctrl.target.clone(), pos: S.camera.position.clone() },
    fin: { cible: new THREE.Vector3(0, 0.95, 0), pos: new THREE.Vector3(0, 0.95, 0).addScaledVector(dir, d) } };
}
function zoomSur(slot) {
  if (ARMES.includes(slot)) return viser([SOCLE_X[slot], ARME_Y, SOCLE_Z], 2.0);
  const a = ANCRE[slot]; if (!a) return;
  viser([slot === 'hands' ? 0 : a[0] * 0.5, a[1], 0], slot === 'head' ? 1.5 : slot === 'feet' ? 1.8 : 2.3);
}

// ── Souris : survol = surbrillance, clic = choisir l'emplacement, double-clic = recentrer ──────
function brancherSouris() {
  const ray = new THREE.Raycaster(), p = new THREE.Vector2();
  let bas = null;
  const viseSlot = e => {
    const r = S.toile.getBoundingClientRect();
    p.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    S.racine.updateMatrixWorld(true);
    ray.setFromCamera(p, S.camera);
    const objets = Object.values(S.affiche).map(a => a && a.obj).filter(Boolean);
    const hit = ray.intersectObjects(objets, true)[0];
    let o = hit && hit.object;
    while (o && !o.userData.slot) o = o.parent;
    return o ? o.userData.slot : null;
  };
  S.toile.addEventListener('pointerdown', e => { bas = [e.clientX, e.clientY]; });
  S.toile.addEventListener('pointermove', e => {
    if (e.buttons) return;
    const s = viseSlot(e);
    if (s !== S.survol) { S.survol = s; S.toile.style.cursor = s ? 'pointer' : 'grab'; if (S.cb.surSurvol) S.cb.surSurvol(s); }
  });
  S.toile.addEventListener('pointerleave', () => { if (S.survol) { S.survol = null; if (S.cb.surSurvol) S.cb.surSurvol(null); } });
  S.toile.addEventListener('pointerup', e => {
    if (!bas || Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) > 5) { bas = null; return; }
    bas = null;
    const s = viseSlot(e);
    if (s) { zoomSur(s); if (S.cb.surClic) S.cb.surClic(s); }
  });
  S.toile.addEventListener('dblclick', () => recentrer());
  // Un glissé lâché hors de la fenêtre (cf. AGENTS.md : OrbitControls n'a pas de garde sur pointerup).
  window.addEventListener('blur', () => { bas = null; });
}

// ── Affichage des emplacements ────────────────────────────────────────────────────────────────
function cleAffichage(slot, e, fantomeSil) {
  return e ? `${e.id}|${e.b || ''}${e.m || ''}|${e.col || ''}|${e.essai ? 1 : 0}` : `vide|${fantomeSil}`;
}
// Ce qui est montré : le build, recouvert par l'essai en cours. Puis les emplacements occupés par une
// autre pièce (EquipLocation du jeu) : vides, avec le nom de la pièce qui les couvre dans v.couvert.
// Une pièce essayée l'emporte sur celle du build qui la chevaucherait, comme en jeu où la dernière équipée reste.
function voulu() {
  const v = {}, couvert = {};
  for (const k of [...ARMURE, ...ARMES]) v[k] = (S.essai && k in S.essai) ? S.essai[k] : (S.base[k] || null);
  const couvre = e => (e && e.couvre) || [];
  for (const k of ARMURE) if (v[k] && !v[k].essai && couvre(v[k]).some(c => v[c] && v[c].essai)) v[k] = null;
  for (const k of ARMURE) for (const c of couvre(v[k])) { couvert[c] = v[k].nom; v[c] = null; }
  v.couvert = couvert;
  return v;
}

async function objetPour(slot, e) {
  // Modèle réel ?
  if (e && e.m) {
    const fab = fabriquePour(e.b);
    const m = await fab.loadModel(e.m);
    if (m) {
      const o = m.clone(true);
      if (m.userData.couleurs) fab.couleursDesSommets(o, 1, true);
      teindre(o, e);
      o.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
      return { obj: o, reel: true };
    }
  }
  // Sinon silhouette fantôme : pièce vide = givre pâle, objet sans modèle = couleur de sa rareté.
  const sil = (e && e.sil) || S.silFantome;
  const m = (e && e.fm) ? await fabriquePour(e.b).loadModel(e.fm) : await S.fabrique.loadModel(modeleFantome(sil, slot));
  if (!m) return null;
  const o = m.clone(true);
  const mat = materiauHolo(e ? (e.col || S.couleurs.accent) : S.couleurs.signal, e ? 0.95 : 0.4);
  o.traverse(x => { if (x.isMesh) { x.material = mat; x.castShadow = false; } });
  o.userData.holo = mat;
  return { obj: o, reel: false };
}

function placerArme(slot, o) {
  // Canon (+Z) vers le haut, flanc (X) face caméra, crosse (-Y) vers le mannequin.
  const s = slot === 'weapon1' ? 1 : -1;
  // makeBasis : X→a, Y→b, Z→c. Le déterminant DOIT valoir +1 (sinon c'est un miroir et le quaternion
  // tiré de la matrice est faux : les armes sortaient couchées). Avec b = (s,0,0), la crosse (-Y) va
  // vers -s·X, donc vers le mannequin des deux côtés, et le flanc (X) regarde la caméra (±Z).
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, s), new THREE.Vector3(s, 0, 0), new THREE.Vector3(0, 1, 0));
  const inner = new THREE.Group(); inner.add(o);
  o.quaternion.setFromRotationMatrix(m);
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3());
  o.position.sub(c);
  return inner;
}

let majEnCours = false, majRedemandee = false;
async function majAffichage() {
  if (!S.pret) return;
  if (majEnCours) { majRedemandee = true; return; }
  majEnCours = true;
  try {
    const v = voulu();
    // Silhouette des fantômes : celle du torse montré (sinon légère), pour que les vides épousent la tenue.
    S.silFantome = (v.chest && v.chest.sil) || 'eclaireur';
    const travaux = [];
    for (const slot of [...ARMURE, ...ARMES]) {
      let e = v[slot];
      const cle = v.couvert[slot] ? 'masque' : cleAffichage(slot, e, S.silFantome);
      const cur = S.affiche[slot];
      if (cur && cur.cle === cle) {
        // Même objet : seule la teinture a pu changer.
        if (e && cur.obj && cur.reel && JSON.stringify(e.d || null) !== JSON.stringify((cur.e && cur.e.d) || null)) { cur.e = e; teindre(cur.obj, e); }
        continue;
      }
      const jeton = (S.jetons[slot] || 0) + 1; S.jetons[slot] = jeton;
      travaux.push((async () => {
        // Emplacement couvert (combinaison de distille sur les jambes…) : rien, pas même un fantôme.
        // Arme vide : socle seul, pas de fusil fantôme.
        const res = (cle === 'masque' || (ARMES.includes(slot) && !e)) ? null : await objetPour(slot, e);
        if (S.jetons[slot] !== jeton) return;               // un autre essai est passé entre-temps
        const ancien = S.affiche[slot];
        if (ancien && ancien.obj) ancien.obj.parent.remove(ancien.obj);
        if (!res) { S.affiche[slot] = { cle, obj: null, e }; return; }
        let obj = res.obj;
        if (ARMES.includes(slot)) { obj = placerArme(slot, obj); S.socles[slot].porte.add(obj); }
        else S.racine.add(obj);
        obj.userData.slot = slot;
        S.affiche[slot] = { cle, obj, e, reel: res.reel, holo: res.obj.userData.holo || null };
        if (e && ancien && ancien.cle !== cle) materialiser(slot, obj, res.reel);
      })());
    }
    await Promise.all(travaux);
    // Rien d'affichable alors qu'on attendait des pièces : les .glb ne répondent pas (mauvais chemin, dossier
    // non déployé). Le dire plutôt que laisser un socle vide sans explication.
    const rien = [...ARMURE, ...ARMES].every(k => !S.affiche[k] || !S.affiche[k].obj);
    if (rien && travaux.length) {
      S.chargement.textContent = `Modèles 3D introuvables (${S.modeles}) : le dossier des modèles n'est pas joignable depuis cette page.`;
      S.chargement.hidden = false;
    } else S.chargement.hidden = true;
  } finally {
    majEnCours = false;
    if (majRedemandee) { majRedemandee = false; majAffichage(); }
  }
}

// Effet d'arrivée d'une pièce : enveloppe lumineuse qui s'éteint + anneau qui balaie la pièce.
function materialiser(slot, obj, reel) {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj);
  if (b.isEmpty()) return;
  const mat = materiauHolo(S.couleurs.accent, reel ? 1.6 : 0.8);
  const enveloppe = obj.clone(true);
  enveloppe.traverse(x => { if (x.isMesh) { x.material = mat; x.castShadow = false; } });
  enveloppe.userData = {};
  obj.parent.add(enveloppe);
  enveloppe.position.copy(obj.position); enveloppe.quaternion.copy(obj.quaternion); enveloppe.scale.copy(obj.scale).multiplyScalar(1.005);
  const r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 0.62 + 0.05;
  const balai = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 64), new THREE.MeshBasicMaterial({
    color: S.couleurs.accent, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  balai.rotation.x = -Math.PI / 2;
  const c = b.getCenter(new THREE.Vector3());
  balai.position.set(c.x, b.min.y, c.z);
  S.scene.add(balai);
  S.effets.push({ t: 0, duree: 0.75, maj: k => {
    mat.uniforms.uForce.value = (reel ? 1.6 : 0.8) * (1 - k) * (1 - k);
    balai.position.y = b.min.y + (b.max.y - b.min.y) * Math.min(1, k * 1.25);
    balai.material.opacity = 0.9 * (1 - k);
  }, fin: () => { enveloppe.parent && enveloppe.parent.remove(enveloppe); S.scene.remove(balai); balai.geometry.dispose(); } });
}

// ── Étiquettes : une carte par pièce, reliée à la pièce par un trait, rangées en colonnes ──────
const _v = new THREE.Vector3();
function ancreMonde(slot, out) {
  // Hauteur FIXE du support, pas celle de l'arme qui flotte : sinon l'étiquette suit le flottement (±2 px)
  // et pousse ses voisines de colonne → tremblement permanent.
  if (ARMES.includes(slot)) return out.set(SOCLE_X[slot], ARME_Y + 0.18, SOCLE_Z);
  const a = ANCRE[slot]; return out.set(a[0], a[1], a[2]);
}
// Placement mémorisé d'une image à l'autre : côté, rang dans la colonne, position affichée.
// Recalculer tout à neuf à chaque image faisait trembler les cartes (retour de la guilde, 2026-12-14) :
// une ancre pile au milieu de l'écran (tête, torse) basculait de colonne à chaque image pendant un zoom,
// et deux ancres à la même hauteur échangeaient leurs places en boucle quand les cartes se chevauchaient.
const PLACE = {};
function majEtiquettes(dt = 0) {
  const w = S.conteneur.clientWidth, h = S.conteneur.clientHeight;
  const v = voulu();
  const montrer = S.options.etiquettes;
  const vues = new Set();
  const items = [];
  for (const slot of [...ARMURE, ...ARMES]) {
    // Emplacement couvert par une autre pièce : une carte qui le dit, sans objet.
    const e = v[slot] || (v.couvert[slot] ? { couvert: v.couvert[slot] } : null); if (!e || !montrer) continue;
    ancreMonde(slot, _v).project(S.camera);
    if (_v.z > 1) continue;
    items.push({ slot, e, ax: (_v.x + 1) / 2 * w, ay: (1 - _v.y) / 2 * h });
  }
  const compact = w < 620;
  const largeur = compact ? 44 : 178, hauteur = compact ? 44 : 50, marge = 10, haut = 52;   // haut : place du bandeau d'essai
  // 1) Côté, avec hystérésis : une carte ne change de colonne que si son ancre a franchement passé le
  //    milieu. Une ancre nouvelle dans la zone neutre va dans la colonne la moins remplie.
  const seuil = Math.max(40, w * 0.08), nb = { g: 0, d: 0 }, neutres = [];
  for (const i of items) {
    const d = i.ax - w / 2, p = PLACE[i.slot];
    if (p) i.cote = p.cote === 'g' ? (d > seuil ? 'd' : 'g') : (d < -seuil ? 'g' : 'd');
    else if (Math.abs(d) > seuil) i.cote = d < 0 ? 'g' : 'd';
    else { neutres.push(i); continue; }
    nb[i.cote]++;
  }
  for (const i of neutres) { i.cote = nb.g < nb.d ? 'g' : nb.d < nb.g ? 'd' : (i.ax < w / 2 ? 'g' : 'd'); nb[i.cote]++; }
  // Rééquilibrage : après un demi-tour, les ancres du milieu restent d'un côté et une colonne déborde.
  // Une carte de la zone neutre passe dans l'autre colonne si l'écart atteint 3 (il retombe à 1 : pas de va-et-vient).
  for (const i of items) {
    const autre = i.cote === 'g' ? 'd' : 'g';
    if (Math.abs(i.ax - w / 2) <= seuil && nb[i.cote] - nb[autre] >= 3) { nb[i.cote]--; nb[autre]++; i.cote = autre; }
  }
  for (const cote of ['g', 'd']) {
    // 2) Rang : l'ordre de l'image précédente, corrigé seulement si deux voisines sont nettement inversées.
    const col = items.filter(i => i.cote === cote)
      .sort((a, b) => ((PLACE[a.slot] || {}).rang ?? 99) - ((PLACE[b.slot] || {}).rang ?? 99) || a.ay - b.ay);
    for (let passe = 0, change = true; change && passe < 8; passe++) {
      change = false;
      for (let k = 0; k + 1 < col.length; k++) if (col[k].ay > col[k + 1].ay + 14) { [col[k], col[k + 1]] = [col[k + 1], col[k]]; change = true; }
    }
    // 3) Répartition verticale sans chevauchement (descente puis remontée si on dépasse le bas).
    let y = haut;
    for (const i of col) { i.y = Math.max(y, i.ay - hauteur / 2); y = i.y + hauteur + 6; }
    let bas = h - marge;
    for (let k = col.length - 1; k >= 0; k--) { const i = col[k]; if (i.y + hauteur > bas) i.y = bas - hauteur; bas = i.y - 6; }
    col.forEach((i, k) => { i.rang = k; i.x = cote === 'g' ? marge : w - marge - largeur; });
  }
  // 4) Position affichée : glisse vers la cible (≈ 70 ms) au lieu de sauter, et s'y pose net.
  const lisse = dt > 0 ? 1 - Math.exp(-dt / 0.07) : 1;
  for (const i of items) {
    let p = PLACE[i.slot];
    if (!p) p = PLACE[i.slot] = { x: i.x, y: i.y };
    p.x += (i.x - p.x) * lisse; p.y += (i.y - p.y) * lisse;
    if (Math.abs(i.x - p.x) < 0.5) p.x = i.x;
    if (Math.abs(i.y - p.y) < 0.5) p.y = i.y;
    p.cote = i.cote; p.rang = i.rang;
    i.x = p.x; i.y = p.y;
  }
  for (const k of Object.keys(PLACE)) if (!items.some(i => i.slot === k)) delete PLACE[k];
  let traits = '';
  for (const i of items) {
    vues.add(i.slot);
    let el = S.etiq.querySelector(`[data-slot="${i.slot}"]`);
    const sig = i.e.couvert ? `couvert|${i.e.couvert}|${compact ? 1 : 0}` : `${i.e.id}|${i.e.essai ? 1 : 0}|${i.e.ligne || ''}|${i.e.m ? 1 : 0}|${compact ? 1 : 0}`;
    if (!el) { el = document.createElement('button'); el.type = 'button'; el.className = 'cab-et'; el.dataset.slot = i.slot; S.etiq.appendChild(el);
      el.addEventListener('click', () => { zoomSur(i.slot); if (S.cb.surClic) S.cb.surClic(el.dataset.slot); });
      el.addEventListener('mouseenter', () => { S.survol = el.dataset.slot; });
      el.addEventListener('mouseleave', () => { S.survol = null; }); }
    if (el.dataset.sig !== sig) {
      el.dataset.sig = sig;
      el.style.setProperty('--rc', i.e.col || 'var(--hg-accent)');
      el.classList.toggle('essai', !!i.e.essai); el.classList.toggle('compact', compact); el.classList.toggle('sans3d', !i.e.m && !i.e.couvert);
      el.classList.toggle('couvert', !!i.e.couvert);
      if (i.e.couvert) {
        delete el.dataset.item;
        el.innerHTML = `<span class="ic">—</span>` + (compact ? '' :
          `<span class="tx"><span class="sl">${LIBELLE[i.slot]} · <i>couvert par</i></span><span class="nm">${esc(i.e.couvert)}</span></span>`);
        el.dataset.tip = `${LIBELLE[i.slot]} : emplacement occupé par ${i.e.couvert}, comme en jeu`;
      } else {
      delete el.dataset.tip;
      el.dataset.item = i.e.id;
      el.innerHTML = `<span class="ic">${i.e.icone ? `<img src="${i.e.icone}" alt="" onerror="this.remove()">` : ''}</span>` + (compact ? '' :
        `<span class="tx"><span class="sl">${i.e.essai ? '<b>ESSAI</b> · ' : ''}${LIBELLE[i.slot]}${i.e.m ? '' : ' · <i>sans 3D</i>'}</span><span class="nm">${esc(i.e.nom)}</span>${i.e.ligne ? `<span class="li">${esc(i.e.ligne)}</span>` : ''}</span>`);
      }
    }
    el.style.transform = `translate(${Math.round(i.x)}px, ${Math.round(i.y)}px)`;
    el.classList.toggle('vise', S.survol === i.slot);
    const g = i.cote === 'g', bx = g ? i.x + largeur : i.x, by = i.y + hauteur / 2;
    const mx = bx + (g ? 18 : -18);
    traits += `<path d="M${bx},${by} L${mx},${by} L${i.ax},${i.ay}" class="${S.survol === i.slot ? 'vise' : ''}${i.e.essai ? ' essai' : ''}" style="--rc:${i.e.col || ''}"/><circle cx="${i.ax}" cy="${i.ay}" r="3.2" class="${i.e.essai ? 'essai' : ''}" style="--rc:${i.e.col || ''}"/>`;
  }
  for (const el of [...S.etiq.children]) if (!vues.has(el.dataset.slot)) el.remove();
  S.svg.innerHTML = traits;
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── Boucle ────────────────────────────────────────────────────────────────────────────────────
function demarrer() {
  if (S.anim || !S.pret) return;
  S.horloge.getDelta();
  const pas = () => {
    if (!S.visible || document.hidden) { S.anim = 0; return; }
    S.anim = requestAnimationFrame(pas);
    image(Math.min(0.05, S.horloge.getDelta()));
  };
  S.anim = requestAnimationFrame(pas);
}
function image(dt) {
  const t = S.horloge.elapsedTime;
  if (S.vue) {
    S.vue.t = Math.min(1, S.vue.t + dt / 0.6);
    const k = 1 - Math.pow(1 - S.vue.t, 3);
    S.ctrl.target.lerpVectors(S.vue.de.cible, S.vue.fin.cible, k);
    S.camera.position.lerpVectors(S.vue.de.pos, S.vue.fin.pos, k);
    if (S.vue.t >= 1) S.vue = null;
  }
  S.ctrl.autoRotate = S.options.rotation && !S.survol && !S.vue;
  S.ctrl.update();
  S.anneau.rotation.z = t * 0.12;
  S.colonne.material.uniforms.uTemps.value = t;
  const pos = S.particules.geometry.attributes.position, vit = S.particules.geometry.userData.vit;
  for (let i = 0; i < pos.count; i++) {
    let y = pos.getY(i) + vit[i] * dt;
    if (y > 2.8) y = 0;
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  for (const k of ARMES) {
    const s = S.socles[k], ph = k === 'weapon1' ? 0 : 2.1;
    s.porte.position.y = ARME_Y + Math.sin(t * 1.3 + ph) * 0.02;
    s.porte.rotation.y = Math.sin(t * 0.45 + ph) * 0.35;
  }
  for (const [slot, a] of Object.entries(S.affiche)) {
    if (!a || !a.holo) continue;
    a.holo.uniforms.uTemps.value = t;
    const f = a.e ? 0.95 : 0.4;
    a.holo.uniforms.uForce.value = S.survol === slot ? f * 1.7 : f;
  }
  for (let i = S.effets.length - 1; i >= 0; i--) {
    const fx = S.effets[i]; fx.t += dt;
    const k = Math.min(1, fx.t / fx.duree);
    fx.maj(k);
    if (k >= 1) { fx.fin(); S.effets.splice(i, 1); }
  }
  S.rendu.render(S.scene, S.camera);
  majEtiquettes(dt);
}

// ── Photo (image à partager sur Discord) : la scène + les cartes redessinées sur une toile 2D ──
async function photo(info = {}) {
  if (!S.pret) return null;
  const w = S.conteneur.clientWidth, h = S.conteneur.clientHeight, ech = 2;
  S.rendu.setPixelRatio(ech); taille();
  S.rendu.render(S.scene, S.camera);
  const c = document.createElement('canvas'); c.width = w * ech; c.height = (h + 70) * ech;
  const g = c.getContext('2d'); g.scale(ech, ech);
  const fond = g.createRadialGradient(w / 2, h * 0.45, 20, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  const st = getComputedStyle(S.conteneur);
  fond.addColorStop(0, st.getPropertyValue('--cab-fond-1').trim() || '#2a1a0c');
  fond.addColorStop(1, st.getPropertyValue('--cab-fond-2').trim() || '#070403');
  g.fillStyle = fond; g.fillRect(0, 0, w, h + 70);
  g.drawImage(S.toile, 0, 0, w, h);
  // Traits et cartes (sans les icônes : elles viennent d'un autre domaine et « saliraient » la toile).
  const box = S.conteneur.getBoundingClientRect();
  g.lineWidth = 1.2;
  for (const p of S.svg.querySelectorAll('path')) {
    g.strokeStyle = p.style.getPropertyValue('--rc') || S.couleurs.accent; g.globalAlpha = 0.8;
    g.stroke(new Path2D(p.getAttribute('d')));
  }
  g.globalAlpha = 1;
  for (const el of S.etiq.children) {
    const r = el.getBoundingClientRect(), x = r.left - box.left, y = r.top - box.top;
    const col = el.style.getPropertyValue('--rc') || S.couleurs.accent;
    g.fillStyle = 'rgba(10,7,4,.82)'; g.strokeStyle = col; g.lineWidth = 1.2;
    g.beginPath(); g.roundRect(x, y, r.width, r.height, 7); g.fill(); g.stroke();
    g.fillStyle = col; g.fillRect(x, y + 6, 3, r.height - 12);
    const sl = el.querySelector('.sl'), nm = el.querySelector('.nm'), li = el.querySelector('.li');
    g.textBaseline = 'top';
    if (sl) { g.fillStyle = '#c4ab84'; g.font = '600 9px Inter, Segoe UI, sans-serif'; g.fillText(sl.textContent.toUpperCase(), x + 10, y + 7); }
    if (nm) { g.fillStyle = '#f4e7cf'; g.font = '600 12px Inter, Segoe UI, sans-serif'; g.fillText(couper(g, nm.textContent, r.width - 16), x + 10, y + 19); }
    if (li) { g.fillStyle = col; g.font = '500 10px Inter, Segoe UI, sans-serif'; g.fillText(couper(g, li.textContent, r.width - 16), x + 10, y + 34); }
  }
  // Bandeau du bas : titre + bilan.
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, h, w, 70);
  g.fillStyle = S.couleurs.accent; g.fillRect(0, h, w, 2);
  g.textBaseline = 'middle';
  g.fillStyle = '#f4e7cf'; g.font = '700 15px Syncopate, Segoe UI, sans-serif';
  g.fillText(info.titre || 'Cabine d\'essayage', 16, h + 24);
  g.fillStyle = '#c4ab84'; g.font = '500 12px Inter, Segoe UI, sans-serif';
  g.fillText(info.ligne || '', 16, h + 50);
  g.textAlign = 'right'; g.fillStyle = S.couleurs.accent; g.font = '600 11px Inter, Segoe UI, sans-serif';
  g.fillText(info.signature || 'Havres Gris · Optimiseur', w - 16, h + 50);
  S.rendu.setPixelRatio(Math.min(devicePixelRatio, 2)); taille();
  return c.toDataURL('image/png');
}
function couper(g, t, max) { t = String(t); if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; }

window.Cabine = {
  monter,
  equiper(loadout) { S.base = loadout || {}; majAffichage(); },
  essayer(e) { S.essai = e && Object.keys(e).length ? e : null; majAffichage(); },
  option(k, v) { S.options[k] = v; if (k === 'etiquettes' && S.etiq) S.etiq.hidden = S.svg.hidden = !v; if (k === 'plein' && S.camera) { taille(); recentrer(); } demarrer(); },
  recentrer: () => recentrer(),
  zoomSur,
  photo,
  survoler(slot) { S.survol = slot; },
  _etat: S,                              // débogage (console) : état de la scène
};
window.dispatchEvent(new Event('cabine:prete'));

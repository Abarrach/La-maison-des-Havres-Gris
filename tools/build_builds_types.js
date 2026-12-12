#!/usr/bin/env node
'use strict';
/**
 * build_builds_types.js — Builds types de la guilde pour l'Optimiseur.
 *
 * Source : les conseils postés sur le Discord de la guilde (fil « Équipements et builds »,
 * conseils de Galatea) et les deux tier lists PvP de l'Académie (Fenros). On les écrit ici
 * par leur NOM tel qu'il apparaît dans le jeu, et ce script les relie aux identifiants de
 * la base (stuff_data.json, stuff_skills.json) : un nom qui ne correspond à rien, ou à
 * plusieurs objets, arrête le script. Rien n'est deviné.
 *
 * Mise à jour quand la méta change : modifier les listes ci-dessous puis
 *   node tools/build_builds_types.js
 * → réécrit optimiseur_builds.json (lu par optimiseur.html).
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const ITEMS = JSON.parse(fs.readFileSync(path.join(ROOT, 'stuff_data.json'), 'utf8')).items;
const SKILLS = JSON.parse(fs.readFileSync(path.join(ROOT, 'stuff_skills.json'), 'utf8')).skills;

const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
const erreurs = [];
function objet(nom, group) {
  const m = ITEMS.filter(i => norm(i.name) === norm(nom) && (!group || i.group === group));
  if (m.length !== 1) { erreurs.push(`objet « ${nom} » : ${m.length} correspondance(s)`); return null; }
  return m[0].id;
}
const arme = n => objet(n, 'weapons');
const piece = n => objet(n, 'garment');
const aug = n => objet(n, 'augment');
function capa(nom, { premier = false } = {}) {
  const m = SKILLS.filter(s => norm(s.name) === norm(nom));
  if (m.length === 1 || (premier && m.length > 1)) return m[0].id;
  erreurs.push(`capacité « ${nom} » : ${m.length} correspondance(s)`); return null;
}

// ── Armes avec leurs augments (« préréglages ») ─────────────────────────────────────────────
// augments = ceux conseillés ; optionnels = ceux marqués « (-) » dans le message (à ajouter si
// l'arme a plus d'emplacements d'augment).
const P = {};
function preset(cle, nomArme, augs, optionnels = [], note = '') {
  P[cle] = { arme: arme(nomArme), augments: augs.map(aug), optionnels: optionnels.map(aug), note };
}
const GROS = 'Amélioration de gros calibre';
preset('perforateur', 'Perforateur', [GROS, 'Amplificateur pour GRDA 44', 'Carnageur pour fusil à dispersion'], ['Chargeur rallongé pour GRDA 44', 'Gâchette sensible']);
preset('regis', 'Fusil à répétition de Regis', [GROS, 'Amplificateur pour fusil lance-aiguilles JABAL', 'Chargeur rallongé pour fusil lance-aiguilles JABAL']);
preset('fureur', 'Fureur aveugle', [GROS, 'Amplificateur pour fusil lance-aiguilles JABAL', 'Décupleur tactique']);
preset('impulsion', "Réplique d'épée à impulsion", ['Affûteur de lame', 'Ajusteur alourdissant', 'Revêtement de lame en métal lourd'], ['Optimisateur de tranchant']);
preset('quietus', 'Quietus', ['Affûteur de lame', 'Ajusteur alourdissant', 'Revêtement de lame en métal lourd'], ['Optimisateur de tranchant']);
preset('crotale', 'Crotale', [GROS, 'Pressurisateur pour Karpov-38', 'Kit de précision pour Karpov-38']);
preset('grda', 'GRDA 44 de Regis', [GROS, 'Amplificateur pour GRDA 44', 'Carnageur pour fusil à dispersion'], [], 'Augments repris du Perforateur, même famille de fusil à dispersion.');
// PvP
preset('longueveille', 'Longueveille', ['Amplificateur de toxicité pour fusil lance-aiguilles JABAL', 'Chargeur rallongé pour fusil lance-aiguilles JABAL', 'Ajusteur de portée pour fusil lance-aiguilles JABAL']);
preset('ambition', 'Ambition', [GROS, 'Optimisateur pour Perforeur FK7', 'Carnageur pour fusil à dispersion']);
preset('perfoauto', 'Perforeur automatique de Regis', [GROS, 'Optimisateur pour Perforeur FK7', 'Carnageur pour fusil à dispersion']);
preset('infernal', 'Pistolet infernal', [GROS, 'Gros calibre pour pistolet à canon court Rafiq', 'Chargeur rallongé pour pistolet à canon court Rafiq']);
preset('vaporisateur', 'Vaporisateur', [GROS, 'Amplificateur pour lance-flammes', 'Superchauffeur pour lance-flammes']);
preset('pyroquette', 'Pyroquette en plastanium', [GROS, 'Superchargeur pour Pyroquette', 'Chargeur rapide pour Pyroquette']);
preset('lames', 'Lames brûlantes', ['Affûteur de lame', 'Ajusteur alourdissant', 'Revêtement de lame en métal lourd'], ['Optimisateur de tranchant']);
preset('croc', 'Croc du serpent', ['Affûteur de lame', 'Ajusteur alourdissant', 'Revêtement de lame en métal lourd'], ['Optimisateur de tranchant']);
preset('eclateur', 'Éclateur', [GROS, 'Amplificateur pour GRDA 44', 'Carnageur pour fusil à dispersion'], [], 'Augments repris du Perforateur, même famille de fusil à dispersion.');
preset('foudre', 'Fusil à foudre expérimental', ['Pressurisateur pour Karpov-38', 'Revêtement disrupteur', 'Kit de précision pour Karpov-38']);
preset('foudredegats', 'Fusil à foudre expérimental', [GROS, 'Pressurisateur pour Karpov-38', 'Kit de précision pour Karpov-38'], [], 'Version « full dégâts » du conseil PvP distance ; augments repris du Crotale (même famille Karpov).');
preset('disrupteur', 'Pistolet disrupteur de Regis', ['Revêtement disrupteur pour pistolet à canon court Rafiq', 'Revêtement disrupteur', 'Chargeur rallongé pour pistolet à canon court Rafiq']);
preset('infernalbouclier', 'Pistolet infernal', ['Revêtement disrupteur pour pistolet à canon court Rafiq', 'Revêtement disrupteur', 'Chargeur rallongé pour pistolet à canon court Rafiq'], [], 'Réglage anti-bouclier du Pistolet infernal.');

// ── Armures ─────────────────────────────────────────────────────────────────────────────────
const FORGE = { head: piece('Casque de la Forge'), chest: piece('Plastron de la Forge'), hands: piece('Gants de la Forge'), legs: piece('Pantalon de la Forge'), feet: piece('Bottes de la Forge') };
const PELOTE = { head: piece("Casque de pelote d'épingles"), chest: piece("Plastron de pelote d'épingles"), hands: piece("Gantelets de pelote d'épingles"), legs: piece("Pantalon de pelote d'épingles"), feet: piece("Bottes de pelote d'épingles") };
const LABO = { head: FORGE.head, chest: piece('Harnais de puissance'), hands: piece("Gantelets d'impédance"), legs: piece('Jambières de dépassement de soi'), feet: FORGE.feet };
const EXO = piece("Plastron d'exosquelette de combat");
const ANTIRAD = piece('Combinaison antiradiations tactique');
const JAMBIERES = LABO.legs;
const A = {
  renfortCalicot: ['Renfort pour vêtement', 'Calicot anti-aiguilles'].map(aug),
  tisseLames: ['Renfort tissé', 'Broché résistant aux lames'].map(aug),
  calicotPerfo: ['Calicot anti-aiguilles', 'Renfort antiperforation'].map(aug),
  renfortFeu: ['Renfort pour vêtement', 'Tissu ignifugé'].map(aug),
};

// ── Builds ──────────────────────────────────────────────────────────────────────────────────
// variantes : ce qu'on peut changer en un clic pour comparer (types arme, piece, set,
// augsArmure, capacite). La première option de chaque variante est celle du build de départ.
const GAL = 'Galatea';
const builds = [
  {
    id: 'debutant-200', cat: 'debuter', titre: 'Premiers pas — 200 points', pvp: false,
    accroche: 'Le socle conseillé pour un personnage autour de 200 points : une épée, un fusil à dispersion, un plastron lourd.',
    credit: GAL, date: '2026-11-28',
    equip: { weapon1: 'impulsion', weapon2: 'grda', chest: EXO },
    armorAugs: A.renfortCalicot,
    skills: [],
    variantes: [
      { type: 'arme', slot: 'weapon2', label: 'Arme à distance', options: ['grda', 'perforateur', 'regis', 'fureur'] },
      { type: 'piece', slot: 'chest', label: 'Plastron lourd', options: [EXO, LABO.chest] },
    ],
    conseils: [
      'Plastron lourd et le reste en léger, avec une ceinture à suspension complète.',
      'Épée et GRDA 44 ou Perforateur pour les labos et donjons ; Fusil à répétition de Regis ou Fureur aveugle en complément.',
      'En option : Perforeur ou Pénétrateur (Hagga et quêtes du Landsraad), fusil lance-aiguilles JABAL ou fusil cinq doigts (Hagga).',
      'Monter les classes de base à tous les niveaux : Bene Gesserit, Mentat, Soldat, Maître d’armes, Planétologue.',
      'Monter Atréides 5 pour accéder au Landsraad, puis Explorateur 20.',
      'Farmer ressources et composants.',
    ],
  },
  {
    id: 'pve-labos', cat: 'pve', titre: 'Labos & donjons', pvp: false,
    accroche: 'Une arme de corps à corps et une arme à distance. Un équipement de niveau 3 ou 4 suffit jusqu’au labo 19.',
    credit: GAL, date: '2026-08-14',
    equip: Object.assign({ weapon1: 'impulsion', weapon2: 'perforateur' }, LABO),
    armorAugs: A.renfortCalicot,
    skills: [],
    variantes: [
      { type: 'arme', slot: 'weapon1', label: 'Corps à corps', options: ['impulsion', 'quietus'] },
      { type: 'arme', slot: 'weapon2', label: 'Distance', options: ['perforateur', 'regis', 'fureur', 'crotale'] },
      { type: 'piece', slot: 'chest', label: 'Torse', options: [LABO.chest, EXO, ANTIRAD] },
      { type: 'piece', slot: 'hands', label: 'Mains', options: [LABO.hands, FORGE.hands] },
      { type: 'set', label: 'Labo feu', options: [{ label: 'Tenue labo', pieces: LABO }, { label: 'Forge (anti-feu)', pieces: FORGE }] },
      { type: 'augsArmure', label: 'Augments de tenue', options: [{ label: 'Renfort + anti-aiguilles', augs: A.renfortCalicot }, { label: 'Renfort + ignifugé', augs: A.renfortFeu }] },
    ],
    conseils: [
      'Casque et bottes de la Forge : renfort pour vêtement et/ou anti-aiguilles.',
      'Labo feu : la Forge, pour la résistance au feu.',
      'Combinaison antiradiations (anti-aiguilles + anti-énergie), avec un revêtement protecteur niveau 5.',
      'Doubles dagues possibles au corps à corps, avec les mêmes augments que l’épée.',
    ],
  },
  {
    id: 'pvp-cac', cat: 'pvp', titre: 'PvP — Corps à corps', pvp: true,
    accroche: 'Lames au contact, Perforateur pour punir : on colle l’adversaire et on le déséquilibre.',
    credit: GAL, date: '2026-10-19',
    equip: Object.assign({ weapon1: 'lames', weapon2: 'perforateur' }, PELOTE),
    armorAugs: A.tisseLames,
    skills: ['Subterfuge', 'Attaque handicapante', 'Griffe à shigavrille', 'Fente téméraire', 'Ruée en suspension', "Manipulation de l'instabilité"],
    variantes: [
      { type: 'arme', slot: 'weapon1', label: 'Lames', options: ['lames', 'croc'] },
      { type: 'arme', slot: 'weapon2', label: 'Distance', options: ['perforateur', 'eclateur'] },
      { type: 'set', label: 'Armure', options: [{ label: 'Pelote d’épingles', pieces: PELOTE }, { label: 'Forge', pieces: FORGE }] },
      { type: 'piece', slot: 'legs', label: 'Jambes', options: [PELOTE.legs, JAMBIERES] },
      { type: 'augsArmure', label: 'Augments de tenue', options: [{ label: 'Renfort tissé + lames', augs: A.tisseLames }, { label: 'Anti-aiguilles + antiperforation', augs: A.calicotPerfo }] },
      { type: 'capacite', label: '3e capacité', options: ['Griffe à shigavrille', 'Charge percutante'] },
      { type: 'capacite', label: '3e technique', options: ["Manipulation de l'instabilité", 'Respiration disciplinée'] },
    ],
    conseils: ['Skin Sardaukar.', 'Avec la Forge, les Jambières de dépassement de soi sont en option.'],
  },
  {
    id: 'pvp-distance', cat: 'pvp', titre: 'PvP — Distance', pvp: true,
    accroche: 'Une arme anti-bouclier et une arme au choix selon la portée, plus des lames pour le contact.',
    credit: GAL, date: '2026-10-19',
    equip: Object.assign({ weapon1: 'foudre', weapon2: 'ambition' }, FORGE),
    armorAugs: A.calicotPerfo,
    skills: ['Mine gravitationnelle', 'Contrainte', 'Griffe à shigavrille', 'Fente téméraire', "Centre d'inertie", 'Ruée en suspension'],
    variantes: [
      { type: 'arme', slot: 'weapon1', label: 'Anti-bouclier', options: ['foudre', 'disrupteur', 'infernalbouclier'] },
      { type: 'arme', slot: 'weapon2', label: 'Au choix', options: ['ambition', 'longueveille', 'fureur', 'infernal', 'foudredegats', 'perforateur', 'eclateur'] },
      { type: 'capacite', label: 'Gravité', options: ['Mine gravitationnelle', 'Champ gravitationnel'] },
      { type: 'capacite', label: '3e technique', options: ['Ruée en suspension', 'Respiration disciplinée'] },
    ],
    conseils: [
      'L’optimiseur compte deux armes : les Lames brûlantes ou le Croc du serpent complètent ce build au corps à corps.',
      'Grande distance : Ambition, Longueveille ou Fureur aveugle. Moyenne : Pistolet infernal, Fusil à foudre expérimental « full dégâts ». Courte : Perforateur ou Éclateur.',
      'Skin Sardaukar.',
    ],
  },
];
for (const b of builds) {
  b.skills = b.skills.map(n => capa(n));
  for (const v of b.variantes) if (v.type === 'capacite') v.options = v.options.map(n => capa(n));
  for (const [slot, val] of Object.entries(b.equip)) if (/^weapon/.test(slot) && !P[val]) erreurs.push(`build ${b.id} : préréglage « ${val} » inconnu`);
  for (const v of b.variantes) if (v.type === 'arme') for (const o of v.options) if (!P[o]) erreurs.push(`build ${b.id} : préréglage « ${o} » inconnu`);
}

// ── Armes PvP par portée (message du 14/08) ─────────────────────────────────────────────────
const armesPvp = [
  { label: 'Grande portée', presets: ['longueveille', 'regis', 'fureur', 'ambition', 'perfoauto'] },
  { label: 'Moyenne portée', presets: ['infernal', 'vaporisateur', 'pyroquette'] },
  { label: 'Courte portée', presets: ['perforateur'] },
  { label: 'Corps à corps', presets: ['lames', 'croc'] },
  { label: 'Anti-bouclier', presets: ['foudre', 'disrupteur', 'infernalbouclier'] },
];
const orni = [
  'Laser : gros calibre, amplificateur laser ou canon long laser, concentrateur laser.',
  'Antan : gros calibre, canon long ou chargeur rallongé parfait, décupleur de charge explosive pour lance-missiles.',
];

// ── Donjons pour s'équiper (ce qu'on y récupère) ────────────────────────────────────────────
const VET_STD = ['Renfort pour vêtement', 'Calicot anti-aiguilles', 'Broché résistant aux lames'];
const CAC = ['Affûteur de lame', 'Optimisateur de tranchant', 'Ajusteur alourdissant'];
const donjons = [
  { nom: 'Donjon Poison', code: '195', type: 'poison', mods: 'Mods JABAL', vetements: 'toutes les mods' },
  { nom: 'Donjon Radiation', code: '89', type: 'radiation', mods: 'Mods GRDA 44', cac: CAC, vetements: 'toutes les mods' },
  { nom: 'Donjon Électrique', code: '152', type: 'energie', mods: 'Mods RAFIQ', cac: CAC, vetements: VET_STD.concat(['Molletonnage à dispersion d\'énergie', 'Broché résistant à l\'énergie']) },
  { nom: 'Donjon Feu', code: '136', type: 'feu', mods: 'Mods Perforeur FK7 et Disrupteur M11', vetements: VET_STD.concat(['Tissu ignifugé']) },
  { nom: 'Donjon Ténèbres', code: '24', type: 'tenebres', mods: 'Mods KARPOV', vetements: VET_STD.concat(['Broché du désert']), autres: ["Réplique d'épée à impulsion"] },
  { nom: 'Donjon Ancienne Carrière', code: '', type: 'carriere', mods: 'Armes distance et corps à corps feu et poison', cac: ['Revêtement de lame en métal lourd', 'Affûteur de lame'], vetements: ['Renfort pour vêtement', 'Broché résistant aux lames', 'Calicot anti-aiguilles'] },
];
for (const d of donjons) {
  if (d.cac) d.cac = d.cac.map(aug);
  if (Array.isArray(d.vetements)) d.vetements = d.vetements.map(aug);
  if (d.autres) d.autres = d.autres.map(arme);
}

// ── Tier lists PvP de l'Académie (Fenros) ───────────────────────────────────────────────────
// Un nom sans équivalent exact dans la base (« Dégâts (toutes les armes) », « Maître des airs »)
// reste affiché en texte, sans lien : on ne l'attribue pas à un objet au hasard.
const SANS_LIEN = new Set(['Dégâts (toutes les armes)', 'Maître des airs']);
const ALIAS = { 'Frappe du prana-bindu': 'Frappes du prana-bindu', 'Source de puissances': 'Source de puissance', 'Médecin de terrain': 'Médecine de terrain' };
function rangs(liste, resoudre) {
  return liste.map(([rang, noms]) => ({ rang, items: noms.map(n => {
    const [nom, note] = Array.isArray(n) ? n : [n, ''];
    const id = SANS_LIEN.has(nom) ? null : resoudre(ALIAS[nom] || nom);
    return note ? { nom, id, note } : { nom, id };
  }) }));
}
const tiers = {
  credit: 'Fenros', source: 'Académie PvP des Havres Gris',
  avertissement: 'Classement basé sur notre expérience PvP, sujet à évolution. Ce sont des suggestions : elles dépendent surtout de votre ressenti.',
  armes: { titre: 'Armes à distance', note: 'Évaluation basée sur la punition, les effets nocifs, la portée de tir et la destruction de bouclier.', rangs: rangs([
    ['GOD', [['Perforateur', 'Punition dévastatrice · saignement · déstabilisation']]],
    ['S', [['Ambition', 'Portée et pression · perce les défenses'], ['Pistolet disrupteur de Regis', 'Brise-bouclier · tir chargé déstabilisant · difficile à maîtriser'], ['Longueveille', 'Précision et harcèlement · poison']]],
    ['A', [['Fusil à foudre expérimental', 'Anti-bouclier, ou anti-vie en build dégâts · facile à prendre en main'], ['Pistolet infernal', 'Destructeur de bouclier · brûlure · portée'], ['Pyroquette en plastanium', 'Zone de brûlure · perce les défenses']]],
    ['B', [['Vaporisateur', 'Brûlure · perce les défenses · vulnérable à la punition'], ['Fureur aveugle', 'Punition · longue portée · situationnel']]],
    ['C', [['Disrupteur M11 de Regis', 'Pression anti-bouclier · courte portée'], ['Perforeur automatique de Regis', 'Double balle · perce les défenses · tir chargé'], ['Canon à plasma', 'Brise-bouclier · recul · peu maniable']]],
    ['F', [['Fusil à répétition de Regis', 'Punition · portée nulle · situationnel · recul']]],
  ], arme) },
  capacites: { titre: 'Compétences actives', sous: '3 équipables', rangs: rangs([
    ['GOD', ['Attaque handicapante']],
    ['S', ['Griffe à shigavrille', 'Décharge de suspenseur', 'Mine gravitationnelle', 'Champ gravitationnel', 'Charge percutante', 'Subterfuge', 'Sprint du bindu']],
    ['A', ['Contrainte', 'Frappe du prana-bindu', "Champ d'attraction", 'Champ antigravitationnel']],
    ['B', ['Riposte', 'Stop', 'Indifférence']],
    ['C', ['Inspiration', 'Contre handicapant', 'Litanie contre la peur', 'Source de puissances', 'Mine antigravitationnelle', 'Étourdisseur', 'Leurre solido', 'Parade de projectiles']],
    ['D', ['Bloc à suspenseur', 'Capsule de poison', 'Mine à nuage de poison', 'Sentinelle', "Chercheur d'assaut", 'Grenade explosive', "Grenade d'implosion", 'Chercheur-tueur', 'Œil de la tempête', 'Capsule énergisante']],
  ], n => capa(n)) },
  techniques: { titre: 'Techniques équipables', sous: '3 équipables', rangs: rangs([
    ['GOD', ['Fente téméraire']],
    ['S', ['Goût du danger', "Manipulation de l'instabilité", 'Expérience du combat']],
    ['A', ["Centre d'inertie", 'Ruée en suspension']],
    ['B', ['Respiration disciplinée', 'Stabilité du prana-bindu', 'Récupération post-traumatique']],
    ['C', ['Évaluation rapide', 'Volonté de fer', "Tireur d'élite", 'Maître des airs', 'Maniement des armes lourdes']],
    ['D', ['Danse des lames', "Conservation de l'énergie"]],
    ['F', ['Dent remplie de poison', 'Exploitation de point faible', 'Métabolisation du poison']],
  ], n => capa(n)) },
  passifs: { titre: 'Passifs permanents', sous: 'sans emplacement', rangs: rangs([
    ['GOD', ['Surcharge', "Conservation d'énergie", 'Vitalité', 'Entraînement physique', 'Hydratation optimisée']],
    ['S', ['Dégâts (toutes les armes)', 'Surcharge du bouclier', 'Réparation de véhicules', 'Autoguérison', 'Confiance', 'Récupération']],
    ['A', ['Entretien sur le terrain', 'Reprisage', 'Armurier', 'Confection', 'Dégâts de tir à la tête', 'Posture stable']],
    ['B', ['Efficacité des suspenseurs', "Tir d'assassin", 'Hurlement', 'Entraînement de la voix', 'Parade parfaite précise', 'Attaque presciente', 'Médecin de terrain']],
    ['C', ['Recharge réflexe', 'Esquive du bindu', 'Tolérance au poison']],
    ['D', ['Tolérance au saignement']],
    ['F', ['Tolérance au soleil', 'Entraînement au désert']],
  ], n => capa(n, { premier: true })) },
};

if (erreurs.length) { console.error('Noms introuvables ou ambigus :\n  ' + erreurs.join('\n  ')); process.exit(1); }

const sortie = {
  _source: 'Généré par tools/build_builds_types.js — ne pas modifier à la main.',
  maj: new Date().toISOString().slice(0, 10),
  credits: { builds: GAL, tiers: 'Fenros' },
  categories: [
    { id: 'debuter', label: 'Débuter' },
    { id: 'pve', label: 'PvE' },
    { id: 'pvp', label: 'PvP' },
    { id: 'armes', label: 'Armes PvP' },
    { id: 'donjons', label: 'Donjons' },
    { id: 'tiers', label: 'Tier lists' },
  ],
  presets: P, builds, armesPvp, orni, donjons, tiers,
};
const out = path.join(ROOT, 'optimiseur_builds.json');
fs.writeFileSync(out, JSON.stringify(sortie, null, 1) + '\n');
console.log(`optimiseur_builds.json : ${builds.length} builds, ${Object.keys(P).length} armes réglées, ${donjons.length} donjons.`);

// Activité Discord — vue « Sortie » : une sortie existante, ouverte par le bouton
// « Ouvrir » de son encart.
//
//  - les inscrits, avec leurs avatars, par poste ;
//  - sa propre réponse (présent à un poste, créneaux d'un rally, peut-être, absent) ;
//  - pour l'épice, la COMPOSITION : la même que la page Débrief du site (même fichier,
//    même format), mais par glisser-déposer. L'organisateur et les admins la modifient,
//    les autres la lisent. Chaque enregistrement réécrit l'encart du salon.
//
// La proposition automatique et les groupes en jeu viennent des modules du site
// (epice/raid-auto.js, epice/raid-groups.js), relayés par sortie_api.php : une seule
// source, la proposition faite ici est celle que ferait le site.

import { api } from './discord.js?v=20';

const $ = (sel, racine = document) => racine.querySelector(sel);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const cle = (n) => String(n || '').trim().toLocaleLowerCase('fr');

let racine = null;
let ctx = null;
let sortieId = '';
let D = null;              // réponse de « voir »
let compos = {};           // créneau → compo (épice)
let cren = 0;              // créneau affiché
const sales = new Set();   // créneaux modifiés, pas encore enregistrés
let choix = null;          // sélection en cours : { nom, slot } (slot = chemin d'origine, ou null pour la réserve)
let brouillon = { poste: '', creneaux: null, chef: false };
let modules = null;
let apercu = '';           // '' = édition ; 'membre' ou 'chef' : l'organisateur regarde la page comme eux
let apercuRole = 'cs';     // aperçu « chef » : quel poste du commandement

// Un chef règle les couleurs de SON groupe, rien d'autre (ni rôles, ni consignes). Le chef
// de sortie dirige toute la sortie : toutes les couleurs, Récolte comprise (elle n'a pas de
// chef à elle). Même table côté serveur (API_CHEF_GROUPES de sortie_api.php).
const CHEF_GROUPES = { cs: ['recolte', 'defense', 'patrouille', 'base'], cdr: ['defense'], cp: ['patrouille'], cb: ['base'] };
const CHEFS = [['cs', 'Chef de sortie'], ['cdr', 'Chef défense'], ['cp', 'Chef patrouille'], ['cb', 'Chef de base']];
const NOM_GROUPE = { recolte: 'Récolte', defense: 'Défense rapprochée', patrouille: 'Patrouille', base: 'Base avancée' };
let paletteOuverte = null;  // équipage dont on choisit la couleur (éditeur)
const paramsTouches = new Set();  // créneaux dont les couleurs ou les consignes ont été modifiées ici

// confirm() est bloqué dans le cadre de Discord : petite fenêtre maison.
function confirmer(texte, oui = 'Continuer') {
  return new Promise((ok) => {
    const fond = el('div', 'f-modal');
    const boite = el('div', 'f-modal-boite');
    const non = el('button', 's-chip', 'Annuler'); non.type = 'button';
    const go = el('button', 's-publier', oui); go.type = 'button';
    const fin = (v) => { fond.remove(); ok(v); };
    non.onclick = () => fin(false); go.onclick = () => fin(true);
    fond.onclick = (e) => { if (e.target === fond) fin(false); };
    const act = el('div', 'f-actions'); act.append(non, go);
    boite.append(el('p', null, texte), act);
    fond.append(boite);
    document.body.append(fond);
    go.focus();
  });
}

// ---------------------------------------------------------------- Compo : forme du site
const DIRS = [['nord', 'Nord'], ['sud', 'Sud'], ['est', 'Est'], ['ouest', 'Ouest']];
const cardinal = () => ({ nom: '', faucon: false, passager: '', cac: false });
const escouade = () => ({ nord: cardinal(), sud: cardinal(), est: cardinal(), ouest: cardinal(), assauts: [] });
function compoVide() {
  return {
    tactical_version: 2,
    commandement: { cs: '', cdr: '', cp: '', cb: '' },
    base_avancee: { active: false, constructeur: '', buggy: '', sous_fief: false, patrouilleurs: ['', ''] },
    briefing_notes: '',
    recolte: [{ transporteur: '', moissonneur: '' }],
    defense: [escouade()],
    distance: { pilotes: [{ nom: '', faucon: false, passager: '', cac: false }] },
    recon: { scouts: [] },
    ingame: [],
  };
}
// Reprise de normalizeCompo() de debrief.html, pour les champs que cette vue touche.
function normaliser(c) {
  const v = compoVide();
  c = (c && typeof c === 'object') ? JSON.parse(JSON.stringify(c)) : {};
  c.tactical_version = c.tactical_version || 2;
  c.commandement = Object.assign(v.commandement, c.commandement || {});
  c.base_avancee = Object.assign(v.base_avancee, c.base_avancee || {});
  const pa = Array.isArray(c.base_avancee.patrouilleurs) ? c.base_avancee.patrouilleurs : [];
  c.base_avancee.patrouilleurs = [pa[0] || '', pa[1] || ''];
  c.briefing_notes = typeof c.briefing_notes === 'string' ? c.briefing_notes : '';
  c.recolte = (Array.isArray(c.recolte) && c.recolte.length) ? c.recolte : v.recolte;
  if (!Array.isArray(c.defense)) c.defense = (c.defense && typeof c.defense === 'object') ? [c.defense] : [];
  c.defense = c.defense.map(sq => {
    sq = (sq && typeof sq === 'object') ? sq : {};
    const o = {};
    DIRS.forEach(([k]) => {
      const x = sq[k];
      o[k] = typeof x === 'string' ? Object.assign(cardinal(), { nom: x })
        : Object.assign(cardinal(), (x && typeof x === 'object') ? x : {});
    });
    o.assauts = Array.isArray(sq.assauts) ? sq.assauts.map(p => typeof p === 'string' ? { nom: p } : { nom: (p && p.nom) || '' }) : [];
    return o;
  });
  if (!c.defense.length) c.defense = [escouade()];
  c.recon = (c.recon && Array.isArray(c.recon.scouts)) ? c.recon : { scouts: [] };
  c.recon.scouts = c.recon.scouts.map(p => typeof p === 'string' ? { nom: p } : { nom: (p && p.nom) || '' });
  c.distance = (c.distance && Array.isArray(c.distance.pilotes)) ? c.distance : v.distance;
  if (!c.distance.pilotes.length) c.distance.pilotes = v.distance.pilotes;
  if (!Array.isArray(c.ingame)) c.ingame = [];
  return c;
}

// Accès par chemin « distance.pilotes.2.nom ».
function lire(c, chemin) { return chemin.split('.').reduce((o, k) => (o == null ? o : o[k]), c); }
function ecrire(c, chemin, val) {
  const p = chemin.split('.'), der = p.pop();
  const o = p.reduce((x, k) => x[k], c);
  o[der] = val;
}
const commandement = (chemin) => chemin.startsWith('commandement.');

// ---------------------------------------------------------------- Textes d'aide (infobulles)
// Repris du site (debrief.html, raid-groups.js, manuel de la base avancée) et du bot :
// rien d'inventé sur le jeu, seulement ce que la guilde a déjà écrit.
const AIDE_ROLE = {
  'Chef de sortie': 'CS — dirige la sortie.\nIl garde aussi son rôle : le même nom peut tenir une case ailleurs.',
  'Chef défense': 'CDR — commande la Défense rapprochée : les quatre cardinaux et les assauts.',
  'Chef patrouille': 'CP — commande la patrouille aérienne.',
  'Chef de base': 'CB — conduit la base avancée.\nDoit faire partie du groupe Base avancée.',
  'Transporteur': 'Pilote le transporteur qui ramène l\'épice.\nGroupé en jeu avec le moissonneur, un scout et un assaut cardinal.',
  'Moissonneur': 'Conduit la moissonneuse sur le champ.\nGroupé en jeu avec le transporteur.',
  'Nord': 'Défenseur cardinal : un des quatre ornis postés autour du champ.',
  'Sud': 'Défenseur cardinal : un des quatre ornis postés autour du champ.',
  'Est': 'Défenseur cardinal : un des quatre ornis postés autour du champ.',
  'Ouest': 'Défenseur cardinal : un des quatre ornis postés autour du champ.',
  'Assaut': 'Pilote d\'assaut de défense du transporteur, sous les ordres du CDR.\nRôle de confiance, attribué par l\'organisateur.',
  'Pilote': 'Pilote de la patrouille aérienne, à ≈ 3000 m du champ : éloigne les ornis ennemis de la récolte.',
  'Scout': 'Repérage, à ≈ 5000 m du champ : pousse plus loin que la patrouille pour trouver ou tromper l\'ennemi.\nLe premier scout est groupé avec le transporteur.',
  'Constructeur / pilote': 'Construit le point d\'appui près du champ (sous-fief disponible requis), pilote un buggy roquettes et démonte en fin d\'opération.',
  '2e pilote buggy': 'Second pilote de buggy roquettes de la base avancée.',
  'Patrouilleur': 'Un des deux pilotes de la patrouille groupés avec la base : ils gardent leur mission aérienne et attirent les ornis ennemis vers l\'appui des buggys.',
};
const aideRole = (lib) => AIDE_ROLE[lib] || AIDE_ROLE[String(lib).replace(/\s+\d+$/, '')] || '';
const AIDE_GROUPE = {
  'Commandement': 'Les chefs gardent leur rôle : un nom posé ici est COPIÉ, il ne quitte pas sa case.',
  'Récolte': 'Transporteur + moissonneur.\nDeux groupes récolte débloquent une seconde escouade de défense.',
  'Défense rapprochée': 'Quatre ornis cardinaux autour du champ, sous les ordres du CDR.\nAu moins un cardinal en 🛡 Assaut.',
  'Patrouille': 'Pilotes d\'ornithoptère en patrouille aérienne autour de la récolte, à ≈ 3000 m du champ.\n⚔ = pilote qui combat aussi au corps à corps.',
  'Repérage': 'Scouts, à ≈ 5000 m du champ : ils poussent plus loin que la patrouille.',
  'Base avancée': 'Optionnelle, sous la conduite du Chef de base : point d\'appui près du champ, stock intermédiaire, appui des buggys roquettes.\nGroupe en jeu : les deux équipiers de base + deux patrouilleurs.',
};
const AIDE_POSTE = {
  base_avancee: '1 constructeur pilote de buggy + 1 pilote de buggy (buggys roquettes à fournir).\nSous-fief disponible requis pour le constructeur.',
  pilote_orni_cac: 'Pilote d\'ornithoptère qui combat aussi au corps à corps (CaC).',
  orni_scout: 'Repérage : pousse plus loin que la patrouille pour trouver ou tromper l\'ennemi.',
  present: 'Tu viens sans poste précis : l\'organisateur te place.',
};

// ---------------------------------------------------------------- Montage
export async function demarrerFiche(conteneur, contexte, id) {
  racine = conteneur;
  ctx = contexte;
  // Remontée sur une autre sortie (tuile de l'accueil) : rien de la précédente ne reste.
  if ((id || '') !== sortieId) {
    D = null; compos = {}; cren = 0; sales.clear(); choix = null; paletteOuverte = null; paramsTouches.clear();
    apercu = '';
  }
  sortieId = id || '';
  await charger();
}

async function charger(garderCompo) {
  if (!ctx || !ctx.jeton) {
    racine.replaceChildren(el('div', 'attente', ctx && ctx.erreur ? 'Identification Discord impossible : ' + ctx.erreur : 'Ouvre cette vue depuis le bouton « Ouvrir » d\'un encart de sortie, dans Discord.'));
    return;
  }
  if (!D) racine.replaceChildren(el('div', 'attente', 'Chargement de la sortie…'));
  const r = await api('voir', ctx.jeton, { id: sortieId });
  if (r.error) { racine.replaceChildren(el('div', 'attente', r.error)); return; }
  D = r;
  sortieId = D.sortie.id;
  const moi = D.signups.find(s => s.id === D.moi.id);
  brouillon = { poste: moi && moi.statut === 'present' ? moi.poste : '', creneaux: moi && moi.creneaux ? moi.creneaux.slice() : null, chef: !!(moi && moi.chef) };
  if (D.sortie.site && !garderCompo) {
    compos = {};
    for (const [k, v] of Object.entries(D.compos || {})) compos[k] = normaliser(v);
    if (!compos[0]) compos[0] = normaliser(null);
    sales.clear();
  }
  if (D.peut_composer && !modules) modules = await chargerModules();
  dessiner();
}

// Les deux modules du site posent window.RaidAuto / window.RaidGroups.
async function chargerModules() {
  const un = (m) => new Promise((ok) => {
    const s = document.createElement('script');
    s.src = 'sortie_api.php?action=module&m=' + m;
    s.onload = () => ok(true); s.onerror = () => ok(false);
    document.head.append(s);
  });
  const [a, g] = await Promise.all([un('raid-auto'), un('raid-groups')]);
  return { auto: a && window.RaidAuto, groupes: g && window.RaidGroups };
}

// ---------------------------------------------------------------- Rendu général
// La page est redessinée à chaque changement : on garde la position de défilement (page
// et réserve), sinon chaque nom posé renverrait en haut.
function dessiner() {
  const avant = $('.f-page', racine), res = $('.f-reserve', racine);
  const haut = avant ? avant.scrollTop : 0, resH = res ? res.scrollTop : 0, resG = res ? res.scrollLeft : 0;
  const page = el('div', 'f-page');
  if (apercu) {
    const ban = el('div', 'f-apercu');
    ban.append(el('span', null, apercu === 'chef'
      ? '🎖️ Aperçu : la page telle qu\'un chef la voit (la couleur de son groupe, rien d\'autre).'
      : '👁 Aperçu : la page telle qu\'un membre la voit (sans les outils de composition).'));
    if (apercu === 'chef') {
      const roles = el('div', 'f-puces');
      CHEFS.forEach(([k, lib]) => {
        const x = el('button', 's-chip', lib); x.type = 'button';
        x.setAttribute('aria-pressed', apercuRole === k);
        x.onclick = () => { apercuRole = k; paletteOuverte = null; dessiner(); };
        roles.append(x);
      });
      ban.append(roles);
    }
    const ret = el('button', 's-chip', 'Revenir à l\'édition'); ret.type = 'button';
    ret.onclick = () => { apercu = ''; dessiner(); };
    ban.append(ret);
    page.append(ban);
  }
  page.append(entete(), reponse(), inscrits());
  if (D.sortie.site) page.append(D.peut_composer && !apercu ? editeur() : organisationLue());
  racine.replaceChildren(page);
  page.scrollTop = haut;
  const r2 = $('.f-reserve', racine);
  if (r2) { r2.scrollTop = resH; r2.scrollLeft = resG; }
}

const fmtJour = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [a, m, j] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(Date.UTC(a, m - 1, j)));
};

function entete() {
  const s = D.sortie;
  const h = el('header', 'f-entete');
  if (s.image) h.style.setProperty('--img', `url("${s.image}")`);
  const t = el('div', 'f-entete-txt');
  t.append(el('div', 'f-type', s.icon + ' ' + s.label), el('h2', null, s.titre));
  const infos = [fmtJour(s.date) + (s.heure ? ' · ' + s.heure : '')];
  if (s.duree) infos.push('⏱️ ' + s.duree);
  if (s.zone) infos.push('📍 ' + s.zone);
  t.append(el('p', 'f-infos', infos.join('   ')));
  if (s.description) t.append(el('p', 'f-desc', s.description));
  const actu = el('button', 'f-actu', '↻');
  actu.type = 'button'; actu.dataset.tip = 'Actualiser les inscrits';
  actu.onclick = async () => { if (sales.size && !(await confirmer('Des modifications de la composition ne sont pas enregistrées. Actualiser quand même ?', 'Actualiser'))) return; charger(); };
  h.append(t, actu);
  if (s.statut !== 'ouverte') h.append(el('div', 'f-close', 'Activité close'));
  return h;
}

// ---------------------------------------------------------------- Ma réponse
function reponse() {
  const b = el('section', 'f-bloc f-reponse');
  b.append(el('h3', null, 'Ma réponse'));
  const moi = D.signups.find(s => s.id === D.moi.id);
  const postes = D.postes.filter(p => p.choix);
  const msg = el('p', 'f-msg');
  const envoyer = async (statut) => {
    msg.textContent = 'Envoi…'; msg.className = 'f-msg';
    const r = await api('inscrire', ctx.jeton, { id: sortieId, statut, poste: brouillon.poste, creneaux: brouillon.creneaux || [], chef: brouillon.chef });
    if (r.error) { msg.textContent = r.error; msg.className = 'f-msg f-err'; return; }
    await charger(true);
    const m2 = $('.f-reponse .f-msg', racine);
    if (m2) m2.textContent = r.encart ? 'Enregistré, l\'encart du salon est à jour.' : 'Enregistré (l\'encart se mettra à jour au prochain clic).';
  };
  if (D.sortie.statut !== 'ouverte') { b.append(el('p', 'f-aide', 'L\'activité est close, les inscriptions aussi.')); return b; }

  if (postes.length) {
    b.append(el('div', 'f-etiq', 'Mon poste'));
    const ligne = el('div', 'f-puces');
    for (const p of postes) {
      const x = el('button', 's-chip', p.icon + ' ' + p.label);
      x.type = 'button';
      if (AIDE_POSTE[p.id]) x.dataset.tip = AIDE_POSTE[p.id];
      x.setAttribute('aria-pressed', brouillon.poste === p.id);
      x.onclick = () => { brouillon.poste = p.id; ligne.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', y === x)); };
      ligne.append(x);
    }
    b.append(ligne);
    if (D.creneaux.length) {
      b.append(el('div', 'f-etiq', 'Mes créneaux (rally) — coche ceux où tu es là'));
      const cr = el('div', 'f-puces');
      if (!brouillon.creneaux) brouillon.creneaux = [];
      for (const c of D.creneaux) {
        const x = el('button', 's-chip', c.label);
        x.type = 'button';
        x.setAttribute('aria-pressed', brouillon.creneaux.includes(c.i));
        x.onclick = () => {
          const i = brouillon.creneaux.indexOf(c.i);
          if (i >= 0) brouillon.creneaux.splice(i, 1); else brouillon.creneaux.push(c.i);
          x.setAttribute('aria-pressed', i < 0);
        };
        cr.append(x);
      }
      b.append(cr);
    }
    if (D.sortie.site) {
      const lab = el('label', 'f-case');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = brouillon.chef;
      cb.onchange = () => { brouillon.chef = cb.checked; };
      lab.append(cb, document.createTextNode(' 🎖️ Je candidate comme Chef de section'));
      b.append(lab);
    }
  }
  const act = el('div', 'f-actions');
  const bouton = (txt, cls, statut, actif) => {
    const x = el('button', cls, txt); x.type = 'button';
    if (actif) x.setAttribute('aria-pressed', 'true');
    x.onclick = () => envoyer(statut);
    act.append(x);
  };
  const st = moi ? moi.statut : '';
  bouton(postes.length ? (st === 'present' ? '✅ Mettre à jour' : '✅ M\'inscrire') : '✅ Présent', 's-publier f-oui', 'present', st === 'present');
  bouton('❓ Peut-être', 's-chip', 'maybe', st === 'maybe');
  bouton('✖️ Absent', 's-chip', 'absent', st === 'absent');
  if (moi) bouton('Me désinscrire', 's-chip f-discret', 'retirer', false);
  b.append(act, msg);
  return b;
}

// ---------------------------------------------------------------- Inscrits
function avatar(nom, id) {
  const url = id && D.avatars[id];
  if (url) { const i = el('img', 'f-av'); i.src = url; i.alt = ''; return i; }
  return el('span', 'f-av', (String(nom || '?').trim().charAt(0) || '?').toUpperCase());
}
const parNom = () => { const m = new Map(); D.signups.forEach(s => m.set(cle(s.name), s)); return m; };
const plage = (su) => {
  if (!D.creneaux.length || !su.creneaux) return '';
  return su.creneaux.map(i => (D.creneaux.find(c => c.i === i) || {}).court).filter(Boolean).join(', ');
};

function fichePersonne(su, n) {
  const poste = D.postes.find(p => p.id === su.poste);
  const l = [su.name];
  if (poste) l.push('Poste : ' + poste.label);
  if (su.statut === 'maybe') l.push('Peut-être');
  if (su.chef) l.push('🎖️ candidat Chef de section');
  const pl = plage(su);
  if (pl) l.push('Créneaux : ' + pl);
  if (n) l.push('Placé dans ' + n + ' rôle' + (n > 1 ? 's' : ''));
  return l.join('\n');
}

function personne(su, extra) {
  const p = el('span', 'f-pers');
  p.dataset.tip = fichePersonne(su);
  p.append(avatar(su.name, su.id), el('span', 'f-nom', su.name + (su.chef ? ' 🎖️' : '')));
  const pl = plage(su);
  if (pl) p.append(el('small', null, pl));
  if (extra) p.append(extra);
  return p;
}

function inscrits() {
  const b = el('section', 'f-bloc');
  const pres = D.signups.filter(s => s.statut === 'present');
  b.append(el('h3', null, `Inscrits — ${pres.length} présent${pres.length > 1 ? 's' : ''}`));
  const grille = el('div', 'f-colonnes');
  const colonne = (titre, liste) => {
    const c = el('div', 'f-col');
    c.append(el('div', 'f-col-titre', `${titre} (${liste.length})`));
    if (!liste.length) c.append(el('div', 'f-vide', '—'));
    liste.forEach(su => c.append(personne(su)));
    grille.append(c);
  };
  if (D.postes.length) {
    for (const p of D.postes) {
      const l = pres.filter(s => (D.postes.some(x => x.id === s.poste) ? s.poste : 'present') === p.id);
      if (!l.length && !p.choix) continue;
      colonne(p.icon + ' ' + p.label, l);
    }
  } else colonne('✅ Présents', pres);
  colonne('❓ Peut-être', D.signups.filter(s => s.statut === 'maybe'));
  colonne('✖️ Absents', D.signups.filter(s => s.statut === 'absent'));
  b.append(grille);
  return b;
}

// ---------------------------------------------------------------- Organisation (lecture)
// ---------------------------------------------------------------- Schéma du dispositif
// Le champ au centre, la défense rapprochée en croix tout près (comme la boussole du site),
// la patrouille sur l'anneau des ≈ 3000 m, les scouts sur celui des ≈ 5000 m.
// Anneaux à l'échelle entre eux ; la défense, collée au champ, est agrandie pour être lisible.
const SVGNS = 'http://www.w3.org/2000/svg';
function svg(nom, attrs, texte) {
  const n = document.createElementNS(SVGNS, nom);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (texte != null) n.textContent = texte;
  return n;
}
const court = (s, n = 14) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const TEINTE = { recolte: '#e8b44a', defense: '#5aa9e6', patrouille: '#e0604a', reperage: '#b9a6e0' };

// Couleurs de groupe par équipage (compo.couleurs, champ que le site conserve tel quel) :
// { recolte: [..par groupe récolte], defense: [..par escouade], patrouille: '', base: '' }.
const COULEURS = [['jaune', 'Jaune', '#f2c230'], ['orange', 'Orange', '#f08a24'], ['rouge', 'Rouge', '#e0483a'],
  ['rose', 'Rose', '#e86aa6'], ['violet', 'Violet', '#9a6ee0'], ['bleu', 'Bleu', '#3d8fe0'], ['cyan', 'Cyan', '#38c6d9'],
  ['vert', 'Vert', '#4cb85c'], ['blanc', 'Blanc', '#eef2f6']];
const couleur = (id) => COULEURS.find(x => x[0] === id);
// Une couleur seule, sans commentaire, s'écrit 'jaune' ; sinon un objet (deux couleurs,
// souvent une par partie de l'orni, et/ou un commentaire, ex. la teinte de maison) :
// { premiere: 'jaune', seconde: 'bleu', note: 'bleu sur les ailes' }.
// (Clés sans chiffre : le serveur n'accepte que [a-z_].)
function lireCoul(c, cle) {
  const [t, i] = cle.split('.'); const v0 = (c.couleurs || {})[t];
  const v = i == null ? v0 : Array.isArray(v0) ? v0[+i] : '';
  if (v && typeof v === 'object') return { premiere: String(v.premiere || ''), seconde: String(v.seconde || ''), note: String(v.note || '') };
  return { premiere: String(v || ''), seconde: '', note: '' };
}
function ecrireCoul(c, cle, x) {
  let { premiere = '', seconde = '', note = '' } = x;
  if (!premiere && seconde) { premiere = seconde; seconde = ''; }
  if (premiere === seconde) seconde = '';
  if (!premiere) note = '';
  note = note.slice(0, 120);
  const v = (seconde || note.trim()) ? { premiere, seconde, note } : premiere;
  const [t, i] = cle.split('.');
  if (!c.couleurs || typeof c.couleurs !== 'object') c.couleurs = {};
  if (i == null) c.couleurs[t] = v;
  else { if (!Array.isArray(c.couleurs[t])) c.couleurs[t] = []; while (c.couleurs[t].length <= +i) c.couleurs[t].push(''); c.couleurs[t][+i] = v; }
}
const teinte = (c, cle, defaut) => { const k = couleur(lireCoul(c, cle).premiere); return k ? k[2] : defaut; };
const teinte2 = (c, cle) => { const k = couleur(lireCoul(c, cle).seconde); return k ? k[2] : null; };
// Point du schéma : 1re couleur au centre, 2e en anneau autour.
const point = (c, cle, defaut, cx, cy, rr) => {
  const t2 = teinte2(c, cle);
  return svg('circle', Object.assign({ cx, cy, r: rr, fill: teinte(c, cle, defaut) }, t2 ? { stroke: t2, 'stroke-width': 3.5 } : {}));
};
const qui = (l) => l.map(x => String(x || '').trim()).filter(Boolean).join(', ');
function equipages(c) {
  const l = [];
  c.recolte.forEach((r, i) => l.push({ cle: 'recolte.' + i, lib: 'Récolte' + (c.recolte.length > 1 ? ' ' + (i + 1) : ''), qui: qui([r.transporteur, r.moissonneur]) }));
  c.defense.forEach((sq, si) => l.push({ cle: 'defense.' + si, lib: 'Défense rapprochée' + (c.defense.length > 1 ? ' ' + (si + 1) : ''), qui: qui(DIRS.map(([k]) => sq[k] && sq[k].nom)) }));
  l.push({ cle: 'patrouille', lib: 'Patrouille', qui: qui(c.distance.pilotes.map(p => p.nom)) });
  if (c.base_avancee.active) l.push({ cle: 'base', lib: 'Base avancée', qui: qui([c.base_avancee.constructeur, c.base_avancee.buggy]) });
  return l;
}

// Le panneau à côté du schéma : couleurs de groupe + consignes du soir, bien visibles.
// edition : true (organisateur : tout), false (lecture), ou la liste des groupes qu'un chef
// règle (['defense']…) : ses lignes seules sont modifiables, pas les consignes.
function panneauConsignes(c, edition) {
  const p = el('aside', 'f-legende');
  const peut = (e) => edition === true || (Array.isArray(edition) && edition.includes(e.cle.split('.')[0]));
  const eqs = equipages(c).filter(e => peut(e) || lireCoul(c, e.cle).premiere);
  if (eqs.length) {
    const t = el('div', 'f-legende-titre', '🎨 Couleurs de groupe');
    t.dataset.tip = edition ? 'Une ou deux couleurs par équipage. Touche une ligne pour les choisir.\nLe commentaire dessous précise la teinte (couleur de maison) ou où va chacune des deux.' : 'La couleur de chaque équipage en jeu.';
    p.append(t);
  }
  eqs.forEach(e => {
    const v = lireCoul(c, e.cle), k1 = couleur(v.premiere), k2 = couleur(v.seconde);
    const ed = peut(e);
    const ligne = el(ed ? 'button' : 'div', 'f-coul');
    const pastilles = el('span', 'f-pastilles');
    const pastille = el('span', 'f-pastille' + (k1 ? '' : ' vide'));
    if (k1) pastille.style.background = k1[2];
    pastilles.append(pastille);
    if (k2) { const p2 = el('span', 'f-pastille'); p2.style.background = k2[2]; pastilles.append(p2); }
    ligne.append(pastilles, el('span', 'f-coul-lib', e.lib), el('span', 'f-coul-nom', k1 ? k1[1] + (k2 ? ' / ' + k2[1] : '') : 'choisir'));
    if (e.qui) ligne.dataset.tip = e.qui;
    if (ed) {
      ligne.type = 'button';
      ligne.setAttribute('aria-expanded', paletteOuverte === e.cle);
      ligne.onclick = () => { paletteOuverte = paletteOuverte === e.cle ? null : e.cle; dessiner(); };
    }
    p.append(ligne);
    if (ed && paletteOuverte === e.cle) {
      // Deux rangées : 1re couleur, 2e couleur (facultative). Le panneau reste ouvert.
      const choisir = (champ, cid) => { const w = lireCoul(c, e.cle); w[champ] = cid; ecrireCoul(c, e.cle, w); marquerParams(); dessiner(); };
      [['premiere', '1re'], ['seconde', '2e']].forEach(([champ, lib]) => {
        if (champ === 'seconde' && !v.premiere) return;
        const pal = el('div', 'f-palette');
        pal.append(el('span', 'f-palette-lib', lib));
        COULEURS.forEach(([cid, nom, hex]) => {
          const bt = el('button', 'f-pastille' + (cid === v[champ] ? ' choisie' : ''));
          bt.type = 'button'; bt.style.background = hex; bt.dataset.tip = nom; bt.setAttribute('aria-label', lib + ' couleur : ' + nom);
          bt.onclick = () => choisir(champ, cid);
          pal.append(bt);
        });
        if (v[champ]) { const x = el('button', 'f-mini', '✕'); x.type = 'button'; x.dataset.tip = champ === 'premiere' ? 'Retirer cette couleur' : 'Une seule couleur'; x.onclick = () => choisir(champ, ''); pal.append(x); }
        p.append(pal);
      });
    }
    // Dès qu'il y a une couleur : un petit commentaire dessous (teinte de maison, où va chacune).
    if (k1) {
      if (ed) {
        const n = el('input', 's-zone f-coul-note');
        n.type = 'text'; n.maxLength = 120; n.value = v.note;
        n.placeholder = k2 ? 'Ex. : ' + k1[1].toLowerCase() + ' sur le nez, ' + k2[1].toLowerCase() + ' sur les ailes'
          : 'Ex. : quelle couleur de maison';
        n.oninput = () => { const w = lireCoul(c, e.cle); w.note = n.value; ecrireCoul(c, e.cle, w); marquerParams(); majEnregistrer(); };
        p.append(n);
      } else if (v.note.trim()) p.append(el('div', 'f-coul-com', v.note));
    }
  });
  if (edition === true) {
    const t = el('div', 'f-legende-titre', '📣 Consignes du soir');
    const notes = el('textarea', 's-zone f-notes');
    notes.placeholder = 'Point de rendez-vous, consignes… Affichées aussi sur le site.';
    notes.value = c.briefing_notes;
    notes.oninput = () => { c.briefing_notes = notes.value; marquerParams(); majEnregistrer(); };
    p.append(t, notes);
  } else if (String(c.briefing_notes || '').trim()) {
    p.append(el('div', 'f-legende-titre', '📣 Consignes du soir'), el('div', 'f-consignes', c.briefing_notes));
  }
  return p.childNodes.length ? p : null;
}

function dispositif(c) {
  const W = 820, H = 700, cx = W / 2, cy = H / 2, R5 = 310, R3 = Math.round(R5 * 3 / 5), RD = 78;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'f-dispo-svg', role: 'img', 'aria-label': 'Schéma du dispositif' });
  const anneau = (r, tt, tiret) => s.append(svg('circle', { cx, cy, r, fill: 'none', stroke: tt, 'stroke-opacity': .55, 'stroke-width': 2, 'stroke-dasharray': tiret }));
  const texte = (x, y, t, o = {}) => { const n = svg('text', Object.assign({ x, y, 'text-anchor': 'middle', 'dominant-baseline': 'middle', class: 'f-dispo-t', fill: '#e9eef5' }, o), t); s.append(n); return n; };
  const tPat = teinte(c, 'patrouille', TEINTE.patrouille);
  anneau(R5, TEINTE.reperage, '3 9'); anneau(R3, tPat, '10 8'); anneau(RD, teinte(c, 'defense.0', TEINTE.defense), '');
  texte(cx, cy - R5 - 18, '👁️ Repérage ≈ 5000 m', { class: 'f-dispo-anneau', fill: TEINTE.reperage });
  texte(cx, cy - R3 - 18, '🦅 Patrouille ≈ 3000 m', { class: 'f-dispo-anneau', fill: tPat });
  // Personnes sur un anneau, réparties en évitant le haut (où est le titre de l'anneau).
  const surAnneau = (noms, r, teinte, decal) => noms.forEach((n, i) => {
    const a = (-90 + (i + .5) * 360 / noms.length + decal) * Math.PI / 180, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    s.append(svg('circle', { cx: x, cy: y, r: 6, fill: teinte }));
    const co = Math.cos(a);
    texte(x + (co > .3 ? 12 : co < -.3 ? -12 : 0), y + (Math.abs(co) <= .3 ? (Math.sin(a) > 0 ? 20 : -20) : 0), court(n),
      { 'text-anchor': co > .3 ? 'start' : co < -.3 ? 'end' : 'middle' });
  });
  const noms = (l) => l.map(x => String((x && x.nom) || '').trim()).filter(Boolean);
  // La patrouille vole ensemble : points serrés sur son anneau, noms en colonne à côté.
  const pil = c.distance.pilotes.filter(p => String(p.nom || '').trim()).map(p => court(p.nom) + (p.cac ? ' ⚔' : ''));
  if (pil.length) {
    const A = 30, pas = 6, a0 = A - pas * (pil.length - 1) / 2, rad = (d) => d * Math.PI / 180;
    if (pil.length > 1) {
      const x1 = cx + R3 * Math.cos(rad(a0)), y1 = cy + R3 * Math.sin(rad(a0)), a1 = a0 + pas * (pil.length - 1);
      s.append(svg('path', { d: `M${x1} ${y1} A${R3} ${R3} 0 0 1 ${cx + R3 * Math.cos(rad(a1))} ${cy + R3 * Math.sin(rad(a1))}`,
        fill: 'none', stroke: tPat, 'stroke-width': 12, 'stroke-linecap': 'round', 'stroke-opacity': .3 }));
    }
    pil.forEach((_, i) => { const a = rad(a0 + i * pas); s.append(point(c, 'patrouille', TEINTE.patrouille, cx + R3 * Math.cos(a), cy + R3 * Math.sin(a), 6)); });
    const xa = cx + R3 * Math.cos(rad(A)) + 16, ya = cy + R3 * Math.sin(rad(A)), h = 21;
    pil.forEach((n, i) => texte(xa, ya + (i - (pil.length - 1) / 2) * h, n, { 'text-anchor': 'start' }));
  }
  // Scouts répartis sur leur anneau, en tournant jusqu'à laisser de la place à la patrouille.
  const sc = noms(c.recon.scouts);
  let dec = 24;
  // Zones à laisser libres : la patrouille (30°), le titre de l'anneau (en haut), la base (en bas).
  const libres = [[30, pil.length ? 40 : 0], [270, 22], [90, c.base_avancee.active ? 22 : 0]];
  // Note d'un décalage = la plus petite marge restante ; on garde le meilleur (le premier libre si possible).
  const note = (d) => Math.min(...sc.map((_, i) => { const a = ((-90 + (i + .5) * 360 / sc.length + d) % 360 + 360) % 360;
    return Math.min(...libres.map(([z, m]) => Math.min(Math.abs(a - z), 360 - Math.abs(a - z)) - m)); }));
  for (let d = 24, best = -Infinity; d < 24 + 360 / Math.max(sc.length, 1); d += 5) { const n = note(d); if (n > best) { best = n; dec = d; } if (n >= 0) break; }
  surAnneau(sc, R5, TEINTE.reperage, dec);
  // Défense en croix ; une 2e escouade se place sur les diagonales.
  const POS = { nord: [0, -1, 'middle'], sud: [0, 1, 'middle'], est: [1, 0, 'start'], ouest: [-1, 0, 'end'] };
  c.defense.forEach((sq, si) => DIRS.forEach(([k]) => {
    const d = sq[k] || {}; const [dx, dy, ancre] = POS[k];
    const a = Math.atan2(dy, dx) + (si ? Math.PI / 4 : 0), x = cx + RD * Math.cos(a), y = cy + RD * Math.sin(a);
    s.append(point(c, 'defense.' + si, TEINTE.defense, x, y, 7));
    const nom = String(d.nom || '').trim();
    const L = { nord: 'N', sud: 'S', est: 'E', ouest: 'O' }[k] + (c.defense.length > 1 ? si + 1 : '');
    const reste = (nom ? ' ' + court(nom, 12) : '') + (d.assaut ? ' 🛡' : '') + (d.cac ? ' ⚔' : '');
    const co = Math.cos(a), so = Math.sin(a);
    // La lettre (N, S, E, O) dans la couleur de l'accent, le nom en clair : on la repère d'un coup d'œil.
    const n = texte(x + (co > .3 ? 12 : co < -.3 ? -12 : 0), y + (Math.abs(co) <= .3 ? (so > 0 ? 20 : -20) : (si ? (so > 0 ? 14 : -14) : 0)), null,
      { 'text-anchor': co > .3 ? 'start' : co < -.3 ? 'end' : ancre, fill: nom ? '#e9eef5' : '#7d8a99' });
    n.append(svg('tspan', { class: 'f-dispo-lettre' }, L), svg('tspan', {}, reste));
  }));
  // Le champ et la récolte au centre.
  s.append(svg('circle', { cx, cy, r: 26, fill: 'rgba(232,180,74,.18)', stroke: TEINTE.recolte, 'stroke-width': 2 }));
  texte(cx, cy + 1, '🌀', { class: 'f-dispo-champ' });
  c.recolte.forEach((r, i) => {
    const n = qui([r.transporteur, r.moissonneur]);
    if (n) texte(cx, cy + 46 + i * 20, court(n.replace(', ', ' · '), 30), { fill: teinte(c, 'recolte.' + i, TEINTE.recolte), class: 'f-dispo-t f-dispo-rec' });
  });
  const ba = c.base_avancee;
  if (ba.active) texte(cx, H - 14, '🏗️ Base avancée près du champ' + ([ba.constructeur, ba.buggy].filter(x => String(x || '').trim()).length ? ' : ' + [ba.constructeur, ba.buggy].filter(x => String(x || '').trim()).map(x => court(x, 12)).join(', ') : ''), { fill: teinte(c, 'base', '#f0a24a'), class: 'f-dispo-t f-dispo-pied' });
  return s;
}

function blocDispositif(c, edition) {
  const b = el('div', 'f-dispo');
  const t = el('div', 'f-sous-titre', '🗺️ Dispositif');
  t.dataset.tip = 'Le champ au centre, la Défense rapprochée en croix autour (N, S, E, O), la patrouille groupée à ≈ 3000 m (elle vole ensemble), les scouts à ≈ 5000 m.\nLes anneaux sont à l\'échelle ; la défense, collée au champ, est agrandie.\n🛡 Assaut · ⚔ CaC';
  const corps = el('div', 'f-dispo-corps');
  const pan = panneauConsignes(c, edition);
  corps.append(dispositif(c));
  if (pan) corps.append(pan); else corps.classList.add('seul');
  b.append(t, corps);
  return b;
}

function organisationLue() {
  const b = el('section', 'f-bloc');
  const c = compos[cren] || compos[0];
  // Groupes dont on règle la couleur : ceux du poste choisi en aperçu, ou ceux dont on est
  // vraiment chef sur ce créneau (déjà composé).
  const chef = apercu === 'chef' ? CHEF_GROUPES[apercuRole]
    : (!D.peut_composer && D.compos && D.compos[String(cren)] && (D.chef_de || {})[String(cren)]) || null;
  if (chef && chef.length) {
    const tete = el('div', 'f-compo-tete');
    const enr = el('button', 's-publier f-enr', sales.size ? '💾 Enregistrer' : '✓ Enregistré');
    enr.type = 'button'; enr.disabled = !sales.size; enr.onclick = enregistrer;
    const outils = el('div', 'f-actions'); outils.append(enr);
    tete.append(el('h3', null, '🧭 Organisation'), outils);
    const note = el('p', 'f-msg'); note.id = 'f-note';
    b.append(tete, note, el('p', 'f-aide', '🎖️ Tu es chef sur cette sortie : à côté du schéma, tu règles la couleur de ' + (chef.length > 1 ? 'chaque groupe' : 'ton groupe') + ' (' + chef.map(g => NOM_GROUPE[g]).join(', ') + '). Les rôles et les consignes restent ceux de l\'organisateur.'));
  } else b.append(el('h3', null, '🧭 Organisation'));
  const groupes = (c.ingame || []).filter(g => (g.membres || []).some(m => String(m || '').trim()));
  const cmd = [['cs', 'Chef de sortie'], ['cdr', 'Chef défense'], ['cp', 'Chef patrouille'], ['cb', 'Chef de base']]
    .filter(([k]) => String(c.commandement[k] || '').trim());
  if (D.creneaux.length) b.append(selecteurCreneau(false));
  if (!groupes.length && !cmd.length) { b.append(el('p', 'f-aide', 'La composition n\'est pas encore faite. L\'organisateur la prépare ici ou sur le site.')); return b; }
  const m = parNom();
  if (cmd.length) {
    const l = el('div', 'f-cmd');
    cmd.forEach(([k, lib]) => { const n = c.commandement[k]; const su = m.get(cle(n)); const x = el('span', 'f-pers'); x.append(avatar(n, su && su.id), el('span', 'f-nom', n), el('small', null, lib)); l.append(x); });
    b.append(l);
  }
  b.append(blocDispositif(c, chef && chef.length ? chef : false));
  const g = el('div', 'f-groupes');
  groupes.forEach((gr, i) => {
    const carte = el('div', 'f-groupe');
    carte.append(el('div', 'f-groupe-titre', (gr.label || 'Groupe ' + (i + 1)).split(' · ')[0]));
    (gr.membres || []).filter(n => String(n || '').trim()).forEach(n => { const su = m.get(cle(n)); const x = el('span', 'f-pers'); x.append(avatar(n, su && su.id), el('span', 'f-nom', n)); carte.append(x); });
    g.append(carte);
  });
  b.append(g);
  return b;
}

function selecteurCreneau(edition) {
  const l = el('div', 'f-puces f-creneaux');
  const tous = [{ i: 0, court: D.creneaux.length ? D.creneaux[0].court : 'Compo' }].concat(D.creneaux.slice(1));
  for (const c of tous) {
    const x = el('button', 's-chip', c.court + (sales.has(String(c.i)) ? ' •' : ''));
    x.type = 'button';
    x.setAttribute('aria-pressed', cren === c.i);
    x.onclick = () => {
      cren = c.i;
      if (!compos[cren]) compos[cren] = edition ? normaliser(JSON.parse(JSON.stringify(compos[0]))) : normaliser(null);
      choix = null;
      dessiner();
    };
    l.append(x);
  }
  return l;
}

// ---------------------------------------------------------------- Organisation (édition)
let compo = null;

function candidats() {
  return D.signups
    .filter(s => s.statut !== 'absent')
    .filter(s => !D.creneaux.length || !s.creneaux || s.creneaux.includes(cren))
    .sort((a, b) => (a.statut === b.statut ? 0 : a.statut === 'present' ? -1 : 1) || a.name.localeCompare(b.name, 'fr'));
}

// Combien de fois chaque nom est placé (rôles tactiques, hors commandement et groupes en jeu).
function placements() {
  const n = new Map();
  const add = (v) => { const k = cle(v); if (k) n.set(k, (n.get(k) || 0) + 1); };
  compo.recolte.forEach(r => { add(r.transporteur); add(r.moissonneur); });
  compo.defense.forEach(sq => { DIRS.forEach(([k]) => add(sq[k].nom)); sq.assauts.forEach(a => add(a.nom)); });
  compo.distance.pilotes.forEach(p => add(p.nom));
  compo.recon.scouts.forEach(p => add(p.nom));
  if (compo.base_avancee.active) { add(compo.base_avancee.constructeur); add(compo.base_avancee.buggy); }
  return n;
}

function marquer() { sales.add(String(cren)); }
function marquerParams() { marquer(); paramsTouches.add(String(cren)); }

function editeur() {
  compo = compos[cren] = compos[cren] || normaliser(null);
  const b = el('section', 'f-bloc f-compo');
  const tete = el('div', 'f-compo-tete');
  tete.append(el('h3', null, '🧭 Composition'));
  const outils = el('div', 'f-actions');
  const bt = (txt, cls, fn, tip) => { const x = el('button', cls, txt); x.type = 'button'; x.onclick = fn; if (tip) x.dataset.tip = tip; outils.append(x); return x; };
  if (modules && modules.auto && modules.groupes) bt('✨ Proposer', 's-chip', proposer, 'Place les inscrits selon le poste choisi (créneaux compris). Rien n\'est enregistré avant « Enregistrer ».');
  if (modules && modules.groupes) bt('👥 Former les groupes', 's-chip', () => { compo.ingame = modules.groupes.build(compo); marquer(); dessiner(); }, 'Regroupe par quatre à partir des rôles : Récolte, Base, Défense, Patrouille…');
  bt('Vider', 's-chip f-discret', async () => { if (!(await confirmer('Vider les rôles et groupes de ce créneau ?', 'Vider'))) return; const n = compo.briefing_notes, co = compo.couleurs; compos[cren] = normaliser(null); compos[cren].briefing_notes = n; if (co) compos[cren].couleurs = co; marquer(); dessiner(); });
  bt('👁 Voir comme un membre', 's-chip', () => { apercu = 'membre'; dessiner(); $('.f-page', racine).scrollTop = 0; },
    'Affiche la page telle qu\'un membre la voit, avec la composition en cours (même non enregistrée).');
  bt('🎖️ Voir comme un chef', 's-chip', () => { apercu = 'chef'; paletteOuverte = null; dessiner(); $('.f-page', racine).scrollTop = 0; },
    'Affiche la page telle qu\'un chef la voit : il règle la couleur de son groupe (CDR la Défense, CP la Patrouille, CB la Base ; CS toutes), ni rôles ni consignes.');
  const enr = bt(sales.size ? '💾 Enregistrer' : '✓ Enregistré', 's-publier f-enr', enregistrer);
  enr.disabled = !sales.size;
  tete.append(outils);
  b.append(tete);
  const note = el('p', 'f-msg'); note.id = 'f-note';
  b.append(note);
  if (D.creneaux.length) b.append(selecteurCreneau(true));
  b.append(el('p', 'f-aide', 'Glisse un nom (ou touche-le puis touche une case) depuis la réserve vers un rôle. D\'une case à une autre, il se déplace ; sur une case occupée, les deux s\'échangent. ✕ vide la case.'));

  if (modules && modules.groupes) {
    const alertes = modules.groupes.issues(compo, true);
    if (alertes.length) { const u = el('ul', 'f-alertes'); alertes.forEach(a => u.append(el('li', null, a))); b.append(u); }
  }

  const corps = el('div', 'f-compo-corps');
  corps.append(reserve(), plateau());
  b.append(corps);
  return b;
}

function reserve() {
  const r = el('aside', 'f-reserve');
  r.dataset.reserve = '1';
  const pl = placements();
  const liste = candidats();
  r.append(el('div', 'f-col-titre', `Réserve (${liste.length})`));
  const postes = new Map(D.postes.map(p => [p.id, p.icon]));
  liste.forEach(su => {
    const x = el('button', 'f-jeton');
    x.type = 'button';
    x.dataset.nom = su.name;
    const n = pl.get(cle(su.name)) || 0;
    if (n) x.classList.add('place');
    if (su.statut === 'maybe') x.classList.add('peutetre');
    if (choix && !choix.slot && cle(choix.nom) === cle(su.name)) x.classList.add('choisi');
    x.append(avatar(su.name, su.id), el('span', 'f-nom', su.name));
    x.dataset.tip = fichePersonne(su, n);
    const info = (postes.get(su.poste) || '') + (su.statut === 'maybe' ? '❓' : '') + (n ? ' ×' + n : '');
    if (info.trim()) x.append(el('small', null, info.trim()));
    activer(x, su.name, null);
    r.append(x);
  });
  if (!liste.length) r.append(el('div', 'f-vide', 'Personne d\'inscrit sur ce créneau.'));
  return r;
}

// Une case de rôle. `chemin` pointe sur la chaîne du nom dans la compo.
function caseRole(lib, chemin, opts = {}) {
  const v = String(lire(compo, chemin) || '');
  const c = el('div', 'f-case-role');
  c.dataset.slot = chemin;
  if (lib) { const l = el('span', 'f-lib', lib); const a = aideRole(lib); if (a) l.dataset.tip = a; c.append(l); }
  const contenu = el('button', 'f-place' + (v ? ' pleine' : ''));
  contenu.type = 'button';
  if (v) {
    const su = parNom().get(cle(v));
    contenu.append(avatar(v, su && su.id), el('span', 'f-nom', v));
    if (choix && choix.slot === chemin) contenu.classList.add('choisi');
    activer(contenu, v, chemin);
  } else {
    contenu.append(el('span', 'f-vide', choix ? 'Placer ici' : '—'));
    contenu.onclick = () => { if (choix) poser(chemin); };
  }
  c.append(contenu);
  if (opts.extra) opts.extra.forEach(e => c.append(e));
  if (v) {
    const x = el('button', 'f-x', '✕'); x.type = 'button'; x.dataset.tip = 'Vider la case';
    x.onclick = (e) => { e.stopPropagation(); ecrire(compo, chemin, ''); marquer(); choix = null; dessiner(); };
    c.append(x);
  }
  return c;
}

function bascule(lib, obj, cleBool, tip) {
  const x = el('button', 'f-bascule', lib); x.type = 'button';
  x.setAttribute('aria-pressed', !!obj[cleBool]);
  if (tip) x.dataset.tip = tip;
  x.onclick = () => { obj[cleBool] = !obj[cleBool]; marquer(); dessiner(); };
  return x;
}

function groupe(titre, contenu, actions, aide) {
  const g = el('div', 'f-groupe f-groupe-ed');
  const t = el('div', 'f-groupe-titre');
  const lib = el('span', null, titre);
  const nu = titre.split(' · ')[0].replace(/^\S+\s/, '').replace(/\s+\d+$/, '');
  if (aide || AIDE_GROUPE[nu]) lib.dataset.tip = aide || AIDE_GROUPE[nu];
  t.append(lib);
  if (actions) actions.forEach(a => t.append(a));
  g.append(t, ...contenu);
  return g;
}
const petit = (txt, fn, tip) => { const x = el('button', 'f-mini', txt); x.type = 'button'; x.onclick = () => { fn(); marquer(); dessiner(); }; if (tip) x.dataset.tip = tip; return x; };

function plateau() {
  const p = el('div', 'f-plateau');
  const c = compo;
  // Commandement : le même nom tient AUSSI un rôle, on y COPIE (pas de déplacement).
  const cmd = [caseRole('Chef de sortie', 'commandement.cs'), caseRole('Chef défense', 'commandement.cdr'), caseRole('Chef patrouille', 'commandement.cp')];
  if (c.base_avancee.active) cmd.push(caseRole('Chef de base', 'commandement.cb'));
  p.append(groupe('⭐ Commandement', cmd));

  c.recolte.forEach((r, i) => p.append(groupe('🟡 Récolte' + (c.recolte.length > 1 ? ' ' + (i + 1) : ''), [
    caseRole('Transporteur', `recolte.${i}.transporteur`), caseRole('Moissonneur', `recolte.${i}.moissonneur`),
  ], [
    ...(i === c.recolte.length - 1 ? [petit('+ Groupe', () => c.recolte.push({ transporteur: '', moissonneur: '' }), 'Ajouter un groupe récolte')] : []),
    ...(c.recolte.length > 1 ? [petit('✕', () => c.recolte.splice(i, 1), 'Retirer ce groupe')] : []),
  ])));

  c.defense.forEach((sq, si) => {
    const cases = DIRS.map(([k, lib]) => caseRole(lib, `defense.${si}.${k}.nom`, { extra: [
      bascule('🛡', sq[k], 'assaut', '🛡 Assaut : au repli après une attaque, s\'interpose entre les tirs et le transporteur.\nAu moins un cardinal en Assaut ; cumulable avec CaC.'),
      bascule('⚔', sq[k], 'cac', '⚔ CaC : pilote d\'ornithoptère qui combat aussi au corps à corps.'),
    ] }));
    // En croix, comme la boussole du site : N en haut, O et E sur les côtés, S en bas.
    const croix = el('div', 'f-boussole');
    cases.forEach((x, i) => { x.classList.add('f-cmp-' + DIRS[i][0]); croix.append(x); });
    const centre = el('div', 'f-cmp-c', '🌀'); centre.dataset.tip = 'Le champ d\'épice : la récolte est au centre.';
    croix.append(centre);
    const assauts = sq.assauts.map((a, ai) => caseRole('Assaut ' + (ai + 1), `defense.${si}.assauts.${ai}.nom`, { extra: [petit('−', () => sq.assauts.splice(ai, 1), 'Retirer')] }));
    const gd = groupe('🔵 Défense rapprochée' + (c.defense.length > 1 ? ' ' + (si + 1) : ''), [croix, ...assauts], [
      petit('+ Assaut', () => sq.assauts.push({ nom: '' }), 'Pilote d\'assaut de défense du transporteur'),
      ...(si === c.defense.length - 1 && c.defense.length < 2 && c.recolte.length >= 2 ? [petit('+ Escouade', () => c.defense.push(escouade()), 'Seconde escouade : possible dès deux groupes récolte')] : []),
      ...(c.defense.length > 1 ? [petit('✕', () => c.defense.splice(si, 1), 'Retirer l\'escouade')] : []),
    ]);
    gd.classList.add('f-def');
    p.append(gd);
  });

  p.append(groupe('🦅 Patrouille · ≈ 3000 m', c.distance.pilotes.map((pi, i) => caseRole('Pilote ' + (i + 1), `distance.pilotes.${i}.nom`, { extra: [
    bascule('⚔', pi, 'cac', 'Pilote ornithoptère + CaC'),
    ...(c.distance.pilotes.length > 1 ? [petit('−', () => c.distance.pilotes.splice(i, 1), 'Retirer')] : []),
  ] })), [petit('+ Pilote', () => c.distance.pilotes.push({ nom: '', faucon: false, passager: '', cac: false }))]));

  p.append(groupe('👁️ Repérage · ≈ 5000 m', c.recon.scouts.length ? c.recon.scouts.map((s, i) => caseRole('Scout ' + (i + 1), `recon.scouts.${i}.nom`, { extra: [petit('−', () => c.recon.scouts.splice(i, 1), 'Retirer')] })) : [el('div', 'f-vide', 'Aucun scout.')],
    [petit('+ Scout', () => c.recon.scouts.push({ nom: '' }))]));

  const ba = c.base_avancee;
  const actif = bascule(ba.active ? 'Prévue' : 'Non prévue', ba, 'active', 'Base avancée ce soir ?');
  const baseCases = ba.active ? [
    caseRole('Constructeur / pilote', 'base_avancee.constructeur'), caseRole('2e pilote buggy', 'base_avancee.buggy'),
    caseRole('Patrouilleur 1', 'base_avancee.patrouilleurs.0'), caseRole('Patrouilleur 2', 'base_avancee.patrouilleurs.1'),
    (() => { const l = el('label', 'f-case'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!ba.sous_fief; cb.onchange = () => { ba.sous_fief = cb.checked; marquer(); dessiner(); }; l.append(cb, document.createTextNode(' Sous-fief disponible confirmé')); return l; })(),
  ] : [];
  p.append(groupe('🏗️ Base avancée', baseCases, [actif]));

  // Groupes en jeu : par quatre, ce que chacun voit dans le jeu.
  const gj = c.ingame.map((g, gi) => {
    while ((g.membres || (g.membres = [])).length < 4) g.membres.push('');
    const lab = String(g.label || 'Groupe ' + (gi + 1));
    return groupe(lab.split(' · ')[0], g.membres.slice(0, 4).map((_, mi) => caseRole('', `ingame.${gi}.membres.${mi}`)),
      [petit('✕', () => c.ingame.splice(gi, 1), 'Retirer ce groupe')], lab.includes(' · ') ? 'Doit réunir : ' + lab.split(' · ')[1] : '');
  });
  p.append(blocDispositif(c, true));
  const ig = el('div', 'f-ingame');
  const tig = el('div', 'f-sous-titre', '👥 Groupes en jeu (par 4)');
  tig.dataset.tip = 'Les groupes tels qu\'ils seront formés dans le jeu, quatre joueurs au plus.\n« Former les groupes » les déduit des rôles ; ajustables à la main.';
  ig.append(tig);
  const gg = el('div', 'f-groupes'); gj.forEach(x => gg.append(x));
  ig.append(gg, petit('+ Groupe', () => c.ingame.push({ label: 'Groupe ' + (c.ingame.length + 1), membres: ['', '', '', ''] })));
  p.append(ig);

  return p;
}

function majEnregistrer() {
  const b = $('.f-enr', racine);
  if (b) { b.disabled = !sales.size; b.textContent = sales.size ? '💾 Enregistrer' : '✓ Enregistré'; }
}

// ---------------------------------------------------------------- Placer : toucher ou glisser
function poser(cible) {
  if (!choix) return;
  const nom = choix.nom, src = choix.slot;
  if (src === cible) { choix = null; dessiner(); return; }
  const avant = String(lire(compo, cible) || '');
  ecrire(compo, cible, nom);
  // D'une case à une autre : déplacement (échange si la cible était occupée). Le
  // commandement fait exception : on y copie, la personne garde son rôle.
  if (src && !commandement(src) && !commandement(cible)) ecrire(compo, src, avant);
  choix = null;
  marquer();
  dessiner();
}

function vers_reserve() {
  if (choix && choix.slot) { ecrire(compo, choix.slot, ''); marquer(); }
  choix = null;
  dessiner();
}

function activer(elt, nom, slot) {
  elt.onclick = () => {
    if (choix && slot && choix.slot !== slot) { poser(slot); return; }
    if (choix && cle(choix.nom) === cle(nom) && choix.slot === slot) { choix = null; dessiner(); return; }
    choix = { nom, slot };
    dessiner();
  };
  // Glisser à la souris seulement : au doigt, le geste sert à faire défiler.
  elt.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    let fantome = null;
    const bouge = (m) => {
      if (!fantome && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
      if (!fantome) {
        fantome = el('div', 'f-fantome', nom);
        document.body.append(fantome);
        document.body.classList.add('f-glisse');
      }
      fantome.style.left = m.clientX + 12 + 'px';
      fantome.style.top = m.clientY + 12 + 'px';
      racine.querySelectorAll('.survol').forEach(z => z.classList.remove('survol'));
      const sous = document.elementFromPoint(m.clientX, m.clientY);
      const z = sous && (sous.closest('[data-slot]') || sous.closest('[data-reserve]'));
      if (z) z.classList.add('survol');
    };
    const fin = (u) => {
      document.removeEventListener('pointermove', bouge);
      document.removeEventListener('pointerup', fin);
      if (!fantome) return;
      fantome.remove();
      document.body.classList.remove('f-glisse');
      const sous = document.elementFromPoint(u.clientX, u.clientY);
      const z = sous && sous.closest('[data-slot]');
      choix = { nom, slot };
      if (z) poser(z.dataset.slot);
      else if (sous && sous.closest('[data-reserve]')) vers_reserve();
      else { choix = null; dessiner(); }
      // Le clic qui suit le relâchement ne doit pas resélectionner.
      elt.addEventListener('click', (c) => c.stopImmediatePropagation(), { capture: true, once: true });
    };
    document.addEventListener('pointermove', bouge);
    document.addEventListener('pointerup', fin);
  });
}

// ---------------------------------------------------------------- Proposer / enregistrer
async function proposer() {
  if (!(await confirmer('Proposer une organisation' + (D.creneaux.length ? ' pour tous les créneaux' : '') + ' ? Les rôles saisis seront remplacés ; rien n\'est enregistré avant « Enregistrer ».', 'Proposer'))) return;
  const cibles = D.creneaux.length ? D.creneaux.map(c => c.i) : [0];
  const bilan = [];
  for (const i of cibles) {
    const cands = D.signups.filter(s => s.statut !== 'absent')
      .filter(s => !D.creneaux.length || !s.creneaux || s.creneaux.includes(i))
      .map(s => ({ name: s.name, poste: s.poste || '', statut: s.statut || 'present' }));
    const { compo: c, journal } = modules.auto.proposer(compoVide(), cands, {});
    c.ingame = modules.groupes.build(c);
    c.briefing_notes = (compos[i] && compos[i].briefing_notes) || '';
    if (compos[i] && compos[i].couleurs) c.couleurs = compos[i].couleurs;
    compos[i] = normaliser(c);
    sales.add(String(i));
    const nom = D.creneaux.length ? D.creneaux.find(x => x.i === i).court : 'Compo';
    bilan.push(nom + (journal.manque.length ? ' ⚠ manque ' + journal.manque.join(', ') : ' ✓'));
  }
  dessiner();
  const n = $('#f-note', racine);
  if (n) n.textContent = '✨ ' + bilan.join(' · ') + ' — relis, corrige, puis enregistre.';
}

async function enregistrer() {
  const n = $('#f-note', racine);
  let encartRate = false;
  for (const k of [...sales]) {
    if (n) { n.textContent = 'Enregistrement…'; n.className = 'f-msg'; }
    // L'organisateur envoie la compo entière ; s'il n'a touché ni aux couleurs ni aux
    // consignes, le serveur garde celles enregistrées (un chef a pu les régler entre-temps).
    // Un chef n'envoie que les couleurs et les consignes.
    const r = D.peut_composer
      ? await api('compo', ctx.jeton, { id: sortieId, creneau: Number(k), assignation: compos[k], garder_parametres: !paramsTouches.has(k) })
      : await api('parametres', ctx.jeton, { id: sortieId, creneau: Number(k), couleurs: compos[k].couleurs || {}, briefing_notes: compos[k].briefing_notes || '' });
    if (r.error) { if (n) { n.textContent = r.error; n.className = 'f-msg f-err'; } return; }
    sales.delete(k);
    paramsTouches.delete(k);
    if (!r.encart) encartRate = true;
  }
  // Relire ce qui est enregistré : les réglages d'un chef (ou de l'organisateur) faits
  // pendant ce temps apparaissent. Le brouillon d'inscription n'est pas touché.
  const r = await api('voir', ctx.jeton, { id: sortieId });
  if (!r.error) {
    D = r;
    compos = {};
    for (const [k, v] of Object.entries(D.compos || {})) compos[k] = normaliser(v);
    if (!compos[0]) compos[0] = normaliser(null);
  }
  dessiner();
  const quoi = D.peut_composer ? 'Composition enregistrée' : 'Couleurs et consignes enregistrées';
  const n2 = $('#f-note', racine);
  if (n2) n2.textContent = encartRate
    ? quoi + ' (le site est à jour), mais l\'encart du salon n\'a pas pu être réécrit : il se mettra à jour au prochain clic dessus.'
    : quoi + ' : l\'encart du salon et le site sont à jour.';
}

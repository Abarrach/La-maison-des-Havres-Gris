// Activité Discord — vue « Farm », PARCOURS GUIDÉ : une question par écran, des présents à la publication.
//
// Deuxième affichage des mêmes partages que farm.js (tout sur une page), qui reste en place :
// index.html choisit l'un ou l'autre (FARM_PAGE). Même serveur, mêmes données : on passe de l'un à
// l'autre sans rien convertir. Le jour où l'un des deux est retenu, supprimer l'autre.
//
//   en préparation   cinq étapes ; on revient sur toute étape déjà vue
//   publié           le suivi des parts, avec un accès direct à chaque étape pour corriger
//   joueur, archive  lecture seule
//
// Tout le calcul vient du serveur (farm_api.php → epice/farm_partage.php) : ici on saisit et on affiche.

import { api } from './discord.js?v=20';

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const API = 'farm_api.php';
const nb = (n) => Number(n || 0).toLocaleString('fr-FR');
const pluriel = (n, mot) => `${nb(n)} ${mot}${n > 1 ? 's' : ''}`;
const simple = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();      // recherche sans accents
const quand = (iso) => { const d = new Date(iso); return `${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`; };
const jour = (iso) => iso.split('-').reverse().join('/');

let racine = null, ctx = null;
let D = null;            // catalogue et liste (action « liste »)
let P = null;            // partage ouvert
let M = null;            // membres du Discord
let attente = {};        // modifications pas encore envoyées
let minuterie = 0, envoi = null;
let etat = null;

export function demarrerFarm(conteneur, contexte, id = '') {
  racine = conteneur; ctx = contexte;
  if (!ctx || !ctx.jeton) {
    racine.replaceChildren(page(el('div', 's-vide', ctx && ctx.erreur ? 'Identification Discord impossible : ' + ctx.erreur
      : 'Ouverte dans Discord, cette page partage la récolte d\'un farm entre ceux qui étaient là.')));
    return;
  }
  liste(id || (P && P.id) || '');
}

const appel = async (action, corps = {}) => {
  try { return await api(action, ctx.jeton, corps, API); } catch (e) { return { error: 'Serveur injoignable.' }; }
};

function toast(msg, type = 'ok') {
  let t = document.getElementById('c-toast');      // bandeau commun (commandes.css)
  if (!t) { t = el('div'); t.id = 'c-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.dataset.type = type; t.classList.add('visible');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('visible'), 3600);
}

// confirm() est bloqué dans le cadre de Discord.
function confirmer(texte, oui) {
  return new Promise((ok) => {
    const fond = el('div', 'f-modal'), boite = el('div', 'f-modal-boite'), act = el('div', 'f-actions');
    const fin = (v) => { fond.remove(); ok(v); };
    const go = bouton(oui, () => fin(true), 's-publier');
    fond.onclick = (e) => { if (e.target === fond) fin(false); };
    act.append(bouton('Annuler', () => fin(false)), go);
    boite.append(el('p', null, texte), act); fond.append(boite); document.body.append(fond); go.focus();
  });
}

function page(...blocs) { const p = el('div', 'p-page'); p.append(...blocs); return p; }
function bloc(titre, ...contenu) { const b = el('section', 'p-bloc'); b.append(el('h3', null, titre), ...contenu); return b; }
function replie(titre, ...contenu) {
  const d = el('details', 'p-bloc p-replie'), c = el('div', 'p-corps');
  c.append(...contenu); d.append(el('summary', null, titre), c);
  return d;
}
function bouton(txt, action, cls = 's-chip') { const b = el('button', cls, txt); b.type = 'button'; b.onclick = action; return b; }
function champ(nom, entree) { const l = el('label', 'p-champ'); l.append(el('span', 's-label', nom), entree); return l; }
function entree(valeur, surSaisie, attrs = {}) {
  const i = Object.assign(el('input', 's-input'), { value: valeur ?? '', ...attrs });
  i.oninput = () => surSaisie(i.value);
  return i;
}
// Quantité : clavier numérique sur téléphone, espaces acceptées (« 12 500 »).
function quantite(valeur, surSaisie) {
  const i = entree(valeur ? nb(valeur) : '', (v) => surSaisie(Number(v.replace(/\D/g, '') || 0)), { inputMode: 'numeric', placeholder: '0' });
  i.onblur = () => { const n = Number(i.value.replace(/\D/g, '') || 0); i.value = n ? nb(n) : ''; };
  return i;
}
function liste_deroulante(options, valeur, surChoix) {
  const s = el('select', 's-input');
  for (const [v, t] of options) { const o = el('option', null, t); o.value = v; o.selected = v === valeur; s.append(o); }
  s.onchange = () => surChoix(s.value);
  return s;
}

// ---------------------------------------------------------------- Liste et création
async function liste(ouvrir = '') {
  await vider();
  if (!D) racine.replaceChildren(page(el('div', 's-vide', 'Chargement…')));
  const r = await appel('liste');
  if (r.error) { racine.replaceChildren(page(el('div', 's-vide', r.error), bouton('Réessayer', () => liste(ouvrir)))); return; }
  D = r;
  if (ouvrir && await charger(ouvrir)) return;
  P = null; ecran = null; coller = null;

  const tete = el('div', 's-entete');
  tete.append(el('h2', null, 'Partage de farm'),
    el('p', null, 'Pour les farms ponctuels. Tous les présents ont la même part, quel que soit le temps passé.'));

  let type = Object.keys(D.types)[0];
  const types = el('div', 'g-cartes');
  for (const [k, t] of Object.entries(D.types)) {
    const bruts = t.filieres.flatMap(f => D.types[f].champs);
    const b = carte(bruts, t.nom, CE_QUE_C_EST[k], () => { type = k; types.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    b.setAttribute('aria-pressed', k === type); types.append(b);
  }
  const titre = Object.assign(el('input', 's-input'), { maxLength: 80, placeholder: 'Facultatif' });
  const d = new Date();
  const date = Object.assign(el('input', 's-input'), { type: 'date', value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` });
  const champs = el('div', 'p-champs'); champs.append(champ('Titre', titre), champ('Date', date));
  const go = bouton('Commencer ›', async () => {
    go.disabled = true;
    const c = await appel('creer', { type, titre: titre.value, date: date.value });
    go.disabled = false;
    if (c.error) { toast(c.error, 'warn'); return; }
    ouvrirPartage(c.partage);
  }, 's-publier');
  const act = el('div', 'p-actions'); act.append(go);

  const tuile = (x) => {
    const t = el('button', 's-tuile'); t.type = 'button';
    const haut = el('div', 's-tuile-haut'), bas = el('div', 's-tuile-bas');
    haut.append(el('span', 's-ico', x.icone), el('span', 's-badge', x.noms != null ? 'Archivé' : x.publie ? 'Publié' : 'En cours'));
    bas.append(el('span', 's-nom', x.titre), el('span', 's-desc', `${jour(x.date)} · ${pluriel(x.gens, 'participant')} · ${x.resp}`));
    t.append(haut, bas); t.onclick = () => charger(x.id); return t;
  };
  const tuiles = el('div', 's-tuiles'); tuiles.append(...D.partages.map(tuile));
  const blocs = [];
  if (D.archives.length) {
    const vues = el('div', 's-tuiles'), cherche = Object.assign(el('input', 's-input p-cherche'), { placeholder: 'Chercher un titre, un participant, une date…', type: 'search' });
    cherche.setAttribute('aria-label', 'Chercher dans les archives');
    const montrer = () => {
      const q = simple(cherche.value.trim()), l = D.archives.filter(x => simple([x.titre, x.noms, x.resp, jour(x.date)].join(' ')).includes(q));
      vues.replaceChildren(...(l.length ? l.slice(0, 60).map(tuile) : [el('div', 's-vide', 'Rien ne correspond.')]));
    };
    cherche.oninput = montrer; montrer();
    blocs.push(replie(`Archives (${D.archives.length})`, el('p', 'p-aide', `Les partages publiés, gardés tels quels. Ils arrivent ici ${D.archive_jours} jours après leur publication, ou quand leur créateur les archive. Tous les membres peuvent les consulter.`), cherche, vues));
  }
  racine.replaceChildren(page(tete, bloc('Qu\'avez-vous farmé ?', types, champs, act),
    bloc('Mes partages', D.partages.length ? tuiles : el('div', 's-vide', 'Aucun pour le moment. Tu verras ici ceux que tu crées et ceux où tu es participant.')), ...blocs, blocNote()));
}

async function charger(id) {
  const r = await appel('voir', { id });
  if (r.error) { toast(r.error, 'warn'); return false; }
  ouvrirPartage(r.partage);
  return true;
}

// ---------------------------------------------------------------- Enregistrement
// Chaque saisie part toute seule après une courte pause ; un envoi à la fois.
// Une correction d'un partage publié attend « Mettre à jour » : on le rappelle dans le suivi.
const noter = () => { if (P && P.publie) aRepublier.add(P.id); };
function modifier(corps, vite = false) {
  if (Object.keys(corps).some(k => k !== 'recupere' && k !== 'delegues')) noter();
  for (const [k, v] of Object.entries(corps)) attente[k] = ['stock', 'raff', 'cases', 'corr', 'recupere'].includes(k) ? { ...attente[k], ...v } : v;
  if (etat) etat.textContent = 'Modification en cours…';
  clearTimeout(minuterie);
  minuterie = setTimeout(vider, vite ? 0 : 600);
}

// Attend que tout soit enregistré. Faux si un envoi a échoué.
async function vider() {
  clearTimeout(minuterie);
  if (envoi) await envoi;
  if (!P || !Object.keys(attente).length) return true;
  const corps = attente, id = P.id; attente = {};
  envoi = appel('enregistrer', { ...corps, id, rev: P.rev });
  const r = await envoi; envoi = null;
  if (!P || P.id !== id) return false;
  if (r.error) {
    toast(r.error, 'warn');
    if (etat) etat.textContent = 'Non enregistré';
    // Modifié ailleurs : on repart de la version du serveur. Sinon la saisie est gardée pour le prochain envoi.
    if (/modifié ailleurs/.test(r.error)) { attente = {}; await charger(id); } else attente = { ...corps, ...attente };
    return false;
  }
  P = r.partage;
  if (r.avis) toast(r.avis, 'warn');
  if (etat) etat.textContent = 'Enregistré';
  rafraichir();
  return Object.keys(attente).length ? vider() : true;
}

async function action(nom, corps = {}) {
  if (!await vider()) return false;
  const r = await appel(nom, { ...corps, id: P.id });
  if (r.error) { toast(r.error, 'warn'); return false; }
  if (r.message) toast(r.message);
  if (r.partage) { P = r.partage; rafraichir(); }
  return true;
}

// ---------------------------------------------------------------- Un partage
const CE_QUE_C_EST = {
  epice: 'Du sable, partagé tel quel ou en mélange.',
  plasta: 'L\'un ou les deux : bruts, en fibres ou en lingots.',
  mixte: 'Les deux dans la même sortie. Chacun choisit pour l\'un et pour l\'autre.',
};
const ETAPES = [['👥', 'Présents'], ['🧺', 'Récolte'], ['⚗️', 'Raffinage'], ['⚖️', 'Parts'], ['📣', 'Publier']];
const PRESENTS = 0, RECOLTE = 1, RAFFINAGE = 2, PARTS = 3, PUBLIER = 4;

let etape = -1;          // étape affichée ; -1 : le suivi, ou la page d'un joueur
let vu = 0;              // étape la plus loin atteinte
let S = null;            // saisie de la récolte : { vrac, cont, cuve }, commune à deux étapes
let ecran = null;        // { titre, barre, avant, rail, apres, resume, scene }
let maj = () => {};      // rafraîchit l'écran affiché, sans toucher aux champs en cours de saisie
let coller = null;       // reçoit une image collée, à l'étape Publier
let enMarche = false;
const ouJenEtais = new Map();   // partage → étape, le temps de la session
const aRepublier = new Set();   // corrigés depuis leur publication

const image = (k, cls = '') => { const i = el('img', cls); i.src = `img/farm/${k}.webp?v=2`; i.alt = ''; i.loading = 'lazy'; return i; };
const fils = () => D.types[P.type].filieres.map(f => ({ cle: f, ...D.types[f] }));
const produit = () => P.calcul.filieres.some(f => Object.keys(f.produit).length > 0);
const personnes = (n) => pluriel(n, 'joueur');

// Grosse carte à toucher : images du jeu, nom, une phrase.
function carte(images, nom, texte, action) {
  const b = bouton('', action, 'g-carte'), v = el('span', 'g-images');
  v.append(...images.map(k => (k.length > 2 ? image(k) : el('span', 'g-emoji', k))));
  b.append(v, el('b', null, nom)); if (texte) b.append(el('small', null, texte));
  return b;
}

function ouvrirPartage(p) {
  P = p; attente = {}; coller = null;
  S = { vrac: { ...P.stock, ...P.vrac }, cont: {}, cuve: P.cuve };
  for (const f of fils()) for (const k of f.champs) S.cont[k] = { ...P.contenants[k] };
  const c = P.calcul, pret = c.saisi && c.lignes.length > 1;
  if (!P.gere || P.publie) etape = -1;
  else etape = ouJenEtais.get(P.id) ?? (pret ? PARTS : c.lignes.length > 1 ? RECOLTE : PRESENTS);
  vu = P.publie || pret ? PUBLIER : Math.max(0, etape);

  const haut = el('div', 'p-haut'), titre = el('h2'), reglages = el('div', 'g-reglages'); reglages.hidden = true;
  etat = el('span', 'p-etat', P.archive ? 'Archivé' : '');
  haut.append(bouton('‹ Mes partages', () => liste()), titre, etat);
  if (P.gere) {
    const b = bouton('⚙️ Titre, date, délégués', () => {
      reglages.hidden = !reglages.hidden; b.setAttribute('aria-expanded', !reglages.hidden);
      if (!reglages.hidden && !reglages.firstChild) reglages.append(blocReglages());
    });
    b.setAttribute('aria-expanded', 'false'); haut.append(b);
  }
  // Toute la navigation au même endroit, en haut : retour, étapes, suite.
  ecran = { titre, barre: el('div', 'g-barre'), avant: el('div', 'g-avant'), rail: el('ol', 'g-rail'), apres: el('div', 'g-apres'), resume: el('p', 'g-resume'), scene: el('div', 'g-scene') };
  ecran.barre.append(ecran.avant, ecran.rail, ecran.apres);
  ecran.rail.setAttribute('aria-label', 'Étapes du partage');
  racine.replaceChildren(page(haut, reglages, ecran.barre, ecran.resume, ecran.scene));
  montrer(0);
}

// Change d'étape. Ce qui vient d'être saisi part d'abord : l'étape suivante en dépend.
async function aller(i, sansRappel = false) {
  if (enMarche || i === etape) return;
  enMarche = true;
  const p = P.id, ok = await vider(); enMarche = false;
  if (!ok || !P || P.id !== p) return;
  const r = !sansRappel && !P.publie && i > etape && RAPPELS[i];
  if (r && r.utile() && !dejaVu(r.cle)) {
    enMarche = true; const rep = await rappeler(r); enMarche = false;
    if (!rep || !P || P.id !== p) return;
    if (rep === 'modifier') {
      if (etape !== r.etape) { await aller(r.etape, true); if (etape !== r.etape) return; }
      const x = ecran.scene.querySelector(r.ou); if (x) { if (x.tagName === 'DETAILS') x.open = true; x.scrollIntoView({ block: 'center' }); }
      return;
    }
  }
  const sens = i > etape ? 1 : -1;
  etape = i; vu = Math.max(vu, i);
  if (!P.publie) ouJenEtais.set(P.id, i);
  montrer(sens);
}

// Rappels avant une étape, tant qu'on n'a pas coché « Ne plus afficher » : [étape où l'on va] → ce qu'il faut avoir réglé.
const NOMS_CUVES = { normale: 'Normale', grande: 'Grande' };
const nomCuve = (c) => `${NOMS_CUVES[c] || maj1(c)}, ${nb(D.cuves[c].sable)} sable`;
const nomsRaffineries = () => {
  const T = D.types[P.type].filieres, r = T.map(f => (f === 'epice' ? 'épice ' : 'minerai ') + D.raffineries[f][(P.raff || {})[f] || 'grande'].toLowerCase());
  if (T.includes('plasta')) r.push('chimique ' + D.chimie[P.chimie || 'moyenne'].toLowerCase());
  return r.join(', ');
};
const bonus = () => Object.entries(D.cases).filter(([k, x]) => (P.cases || {})[k] && (!x[2] || D.types[P.type].filieres.includes(x[2]))).map(([, x]) => x[0]);
const RAPPELS = {
  // Sans moissonneuse, la cuve ne change rien à la récolte : pas de question.
  [RAFFINAGE]: { cle: 'farm_rappel_cuve', etape: RECOLTE, ou: '.g-cuve', titre: 'La taille de la cuve est bien réglée ?',
    utile: () => Object.values(S.cont).some(x => x.moisso > 0), lignes: () => [['Cuve', nomCuve(S.cuve)]] },
  [PARTS]: { cle: 'farm_rappel_raffinage', etape: RAFFINAGE, ou: 'details', titre: 'Les raffineries et les bonus sont bien réglés ?',
    utile: () => true, lignes: () => [['Raffinerie', nomsRaffineries()], ['Bonus', bonus().join(', ') || 'aucun']] },
};
const dejaVu = (cle) => { try { return localStorage.getItem(cle) === '1'; } catch (e) { return false; } };

// Rend 'oui', 'modifier', ou '' si on referme sans répondre.
function rappeler(r) {
  return new Promise((ok) => {
    const fond = el('div', 'f-modal'), boite = el('div', 'f-modal-boite g-rappel'), act = el('div', 'f-actions'), avant = document.activeElement;
    const l = el('label', 'p-case'), i = Object.assign(el('input'), { type: 'checkbox' });
    l.append(i, el('span', null, 'Ne plus afficher ce message'));
    const fin = (v) => {
      if (v && i.checked) { try { localStorage.setItem(r.cle, '1'); } catch (e) { /* stockage refusé */ } }
      document.removeEventListener('keydown', touche); fond.remove(); if (!v && avant) avant.focus(); ok(v);
    };
    const touche = (e) => { if (e.key === 'Escape') fin(''); };
    const go = bouton('Oui, continuer', () => fin('oui'), 's-publier');
    fond.onclick = (e) => { if (e.target === fond) fin(''); };
    document.addEventListener('keydown', touche);
    boite.setAttribute('role', 'dialog'); boite.setAttribute('aria-modal', 'true'); boite.setAttribute('aria-label', r.titre);
    act.append(bouton('Modifier', () => fin('modifier')), go);
    boite.append(el('p', 'g-rappel-titre', r.titre), ...r.lignes().map(([nom, t]) => { const p = el('p'); p.append(nom + ' : ', el('b', null, t)); return p; }), l, act);
    fond.append(boite); document.body.append(fond); go.focus();
  });
}

function montrer(sens) {
  coller = null; maj = () => {};
  const e = !P.gere ? vueJoueur() : etape < 0 ? vueSuivi() : [etapePresents, etapeRecolte, etapeRaffinage, etapeParts, etapePublier][etape]();
  e.classList.add('g-etape'); if (sens) e.classList.add(sens > 0 ? 'g-avance' : 'g-recule');
  ecran.scene.replaceChildren(e);
  rafraichir();
  if (!sens) return;
  // Le clavier et le lecteur d'écran suivent.
  const t = e.querySelector('h3'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  racine.firstChild.scrollTo({ top: 0 });
}

// Après chaque enregistrement. La liste refaite garde le champ où l'on était.
function rafraichir() {
  if (!P || !ecran) return;
  ecran.titre.textContent = `${D.types[P.type].icone} ${P.titre}`;
  const cle = document.activeElement && document.activeElement.dataset.cle;
  maj();
  if (cle && !document.activeElement.dataset.cle) { const x = ecran.scene.querySelector(`[data-cle="${CSS.escape(cle)}"]`); if (x) x.focus({ preventScroll: true }); }
  dessinerRail(); dessinerBoutons();
}

function dessinerRail() {
  ecran.barre.hidden = ecran.rail.hidden = ecran.resume.hidden = etape < 0;
  if (etape < 0) return;
  const c = P.calcul, faite = [c.lignes.length > 1, c.saisi, vu > RAFFINAGE, vu > PARTS, !!P.publie];
  ecran.rail.replaceChildren(...ETAPES.map(([ico, nom], i) => {
    const l = el('li', i === etape ? 'ici' : i <= vu ? 'passee' : ''), b = bouton('', () => aller(i), 'g-pas'), ok = i !== etape && i <= vu && faite[i];
    b.disabled = i > vu; b.dataset.cle = 'pas' + i;
    if (i === etape) b.setAttribute('aria-current', 'step');
    b.append(el('span', 'g-rond', ok ? '✓' : ico), el('span', 'g-nom', nom));
    if (ok) b.append(el('span', 'p-lu', ' (fait)'));
    l.append(b); return l;
  }));
}

function dessinerBoutons() {
  if (etape < 0) return;
  const c = P.calcul, resume = [c.filieres.map(f => quantites(Object.keys(f.produit).length ? Object.fromEntries(D.types[f.cle].prod.map(k => [k, f.produit[k] || 0])) : f.recolte)).filter(Boolean).join(' + '), pluriel(c.lignes.length, 'présent')].filter(Boolean).join(' · ');
  const retour = bouton('‹', () => aller(P.publie ? -1 : etape - 1)); retour.append(el('span', null, P.publie ? ' Suivi des parts' : ' Retour'));
  retour.style.visibility = etape || P.publie ? '' : 'hidden';
  const suite = etape === PUBLIER || P.publie ? boutonPublier() : bouton('Continuer ›', () => aller(etape + 1), 's-publier');
  retour.dataset.cle = 'retour'; suite.dataset.cle = 'suite';
  // Le bouton en cours d'envoi n'est pas remplacé sous la souris.
  const vieux = ecran.apres.querySelector('[data-cle="suite"]'), garde = vieux && vieux === document.activeElement && vieux.textContent === suite.textContent && !vieux.disabled && !suite.disabled;
  ecran.avant.replaceChildren(retour); ecran.resume.textContent = resume;
  if (!garde) ecran.apres.replaceChildren(suite);
}

function boutonPublier() {
  const go = bouton(P.publie ? 'Mettre à jour le message Discord' : 'Publier le partage', async () => {
    if (!P.publie && !await confirmer('Publier le partage dans le salon ?' + (P.sondage ? ' Le sondage sera retiré.' : ''), 'Publier')) return;
    go.disabled = true;
    const id = P.id;
    if (!await action('publier', { channel_id: salon() })) { go.disabled = false; return; }
    aRepublier.delete(id); ouJenEtais.delete(id);
    if (P && P.id === id) { etape = -1; vu = PUBLIER; montrer(1); }
  }, 's-publier');
  go.disabled = !P.calcul.parts || !P.calcul.saisi;
  return go;
}

/** Une étape : la question, une phrase d'aide, le contenu. */
function question(titre, aide, ...contenu) {
  const s = el('section'); s.append(el('h3', 'g-question', titre));
  if (aide) s.append(el('p', 'g-aide', aide));
  s.append(...contenu); return s;
}

const pilules = (nom, options, valeur, surChoix) => {
  const d = el('div', 'p-choix'), l = el('div', 'p-types');
  for (const [k, t] of Object.entries(options)) {
    const b = bouton(t, () => { l.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); surChoix(k); });
    b.setAttribute('aria-pressed', k === valeur); l.append(b);
  }
  d.append(el('div', 's-label', nom), l); return d;
};
const envoyerStock = (vite) => modifier({ stock: { ...S.vrac }, contenants: S.cont, cuve: S.cuve }, vite);

// Quantité avec − et +, et autant de petites images que de contenants.
function compteur(k, nom, valeur, surChange) {
  const d = el('div', 'g-compteur'), l = el('div', 'g-plusmoins'), pile = el('div', 'g-pile');
  let n = valeur || 0;
  const montrerPile = () => { pile.replaceChildren(...[...Array(Math.min(n, 8))].map(() => image(k)), ...(n > 8 ? [el('span', null, '+' + nb(n - 8))] : [])); };
  const i = quantite(n, (v) => { n = Math.min(200, v); montrerPile(); surChange(n); });
  i.setAttribute('aria-label', nom);
  i.addEventListener('blur', () => { i.value = n ? nb(n) : ''; });
  const pas = (x) => { n = Math.max(0, Math.min(200, n + x)); i.value = n ? nb(n) : ''; montrerPile(); surChange(n); };
  const moins = bouton('−', () => pas(-1), 'g-pm'), plus = bouton('+', () => pas(1), 'g-pm');
  moins.setAttribute('aria-label', 'Un de moins : ' + nom); plus.setAttribute('aria-label', 'Un de plus : ' + nom);
  l.append(moins, i, plus); d.append(el('div', 'g-compteur-nom', nom), l, pile); montrerPile();
  return d;
}

// ---------------------------------------------------------------- 2. Récolte
function etapeRecolte() {
  const bruts = fils().flatMap(f => f.champs), totaux = {}, contenances = [], g = el('div', 'g-ressources');
  const cuves = el('div', 'g-cuve');
  const relire = () => { contenances.forEach(f => f()); cuves.hidden = !bruts.some(k => S.cont[k].moisso > 0); };
  for (const k of bruts) {
    const d = el('div', 'g-ressource'), t = el('div', 'g-ressource-nom'), l = el('div', 'g-compteurs'), aide = el('p', 'p-sous');
    totaux[k] = el('b'); t.append(image(k), el('span', null, maj1(D.ressources[k])), totaux[k]);
    for (const [c, x] of Object.entries(D.contenants))
      l.append(compteur(c, maj1(x.noms) + ' ' + x.plein_mot + 's', S.cont[k][c], (v) => { S.cont[k][c] = v; relire(); envoyerStock(); }));
    const v = el('div', 'g-compteur'), q = quantite(S.vrac[k], (n) => { S.vrac[k] = n; envoyerStock(); });
    q.setAttribute('aria-label', 'En vrac, ' + D.ressources[k]);
    v.append(el('div', 'g-compteur-nom', 'En plus, en vrac'), q); l.append(v);
    contenances.push(() => { aide.textContent = maj1(Object.entries(D.contenants).map(([c, x]) => `${x.nom} ${x.plein_mot} : ${nb(c === 'moisso' ? D.cuves[S.cuve][k] : x.plein[k])}`).join(', ')) + '.'; });
    d.setAttribute('role', 'group'); d.setAttribute('aria-label', maj1(D.ressources[k]));
    d.append(t, l, aide); g.append(d);
  }
  cuves.append(pilules('Cuve de la moissonneuse', Object.fromEntries(Object.keys(D.cuves).map(c => [c, nomCuve(c)])), S.cuve, (c) => { S.cuve = c; relire(); envoyerStock(true); }));
  relire();
  maj = () => { for (const k of bruts) totaux[k].textContent = P.stock[k] > 0 ? nb(P.stock[k]) : ''; };
  return question('Qu\'avez-vous rapporté ?', 'Compte ce qui est plein, puis ajoute le reste en vrac. Tout est déjà raffiné et tu ne connais pas la récolte ? Continue, tu saisiras la production plus loin.', g, cuves);
}

// ---------------------------------------------------------------- 1. Présents
function etapePresents() {
  const noms = el('div', 'g-gens'), trouves = el('div', 'p-trouves'), seul = el('p', 'g-note');
  const cherche = Object.assign(el('input', 's-input g-cherche'), { placeholder: 'Tape le début d\'un nom…', autocomplete: 'off' });
  cherche.setAttribute('aria-label', 'Chercher un membre du Discord');
  let gens = P.calcul.lignes.map(l => ({ id: l.id, nom: l.nom }));
  const change = () => { dessiner(); modifier({ gens }, true); };
  const ajouter = (m) => {
    if (gens.length >= D.gens_max) { toast(`${D.gens_max} participants au plus.`, 'warn'); return; }
    gens = [...gens, m]; cherche.value = ''; trouves.replaceChildren(); change(); cherche.focus();
  };
  const dessiner = () => {
    noms.replaceChildren(...gens.map(x => {
      const s = el('div', 'g-personne'), b = bouton('✕', () => { gens = gens.filter(y => y.id !== x.id); change(); }, null);
      b.setAttribute('aria-label', 'Retirer ' + x.nom);
      s.append(rond(x.nom), el('span', null, x.nom), b); return s;
    }));
    seul.textContent = gens.length > 1 ? `${personnes(gens.length)}, ${gens.length} parts égales.` : gens.length ? 'Une seule personne pour l\'instant : ajoute les autres.' : 'Personne pour l\'instant.';
  };
  cherche.oninput = async () => {
    const q = simple(cherche.value.trim());
    if (!q) { trouves.replaceChildren(); return; }
    await membres();
    if (simple(cherche.value.trim()) !== q) return;      // la saisie a continué pendant le chargement
    const pris = new Set(gens.map(x => x.id));
    const l = M.membres.filter(m => !pris.has(m.id) && (simple(m.nom).includes(q) || simple(m.pseudo).includes(q))).slice(0, 12);
    const b = l.map(m => { const x = bouton('', () => ajouter({ id: m.id, nom: m.nom }), null); x.append(el('span', null, m.nom), el('small', null, m.pseudo)); return x; });
    const nom = cherche.value.trim().slice(0, 40);
    b.push(bouton(`Ajouter « ${nom} » hors Discord`, () => ajouter({ id: 'libre_' + Date.now().toString(36), nom }), null));
    if (M.raison) b.unshift(el('p', 'p-aide', 'Liste des membres incomplète : ' + M.raison + '.'));
    trouves.replaceChildren(...b);
  };
  // Entrée ajoute le premier trouvé : on enchaîne les noms sans quitter le clavier.
  cherche.onkeydown = (e) => { if (e.key === 'Enter') { const b = trouves.querySelector('button'); if (b) b.click(); } };
  dessiner();
  maj = () => { if (!attente.gens) { gens = P.calcul.lignes.map(l => ({ id: l.id, nom: l.nom })); dessiner(); } };
  return question('Qui était là ?', 'Tous les présents ont la même part, quel que soit le temps passé.', cherche, trouves, noms, seul);
}
const rond = (nom) => el('span', 'g-initiale', [...nom.trim()][0]?.toUpperCase() || '?');

// ---------------------------------------------------------------- 3. Raffinage
function etapeRaffinage() {
  const prods = fils().flatMap(f => f.prod), T = D.types[P.type].filieres, garde = {};
  let deja = prods.some(k => S.vrac[k] > 0);
  const choix = el('div', 'g-cartes deux'), saisie = el('div', 'g-production'), alerte = el('div');
  const champs = {};
  for (const k of prods) {
    const d = el('label', 'g-obtenu');
    champs[k] = quantite(S.vrac[k], (n) => { S.vrac[k] = n; envoyerStock(); });
    d.append(image(k), el('span', null, maj1(D.ressources[k])), champs[k]); saisie.append(d);
  }
  const passer = (oui) => {
    if (oui === deja) return;
    deja = oui;
    // « Pas encore » vide la production ; y revenir la remet.
    for (const k of prods) { if (!oui) garde[k] = S.vrac[k]; S.vrac[k] = oui ? garde[k] || 0 : 0; champs[k].value = S.vrac[k] ? nb(S.vrac[k]) : ''; }
    dessiner(); envoyerStock(true);
    if (oui) champs[prods[0]].focus();
  };
  const non = carte(['⏳'], 'Pas encore', 'Chacun pourra prendre sa part brute ou raffinée.', () => passer(false));
  const oui = carte(['✅'], 'Oui, tout est raffiné', 'Tu saisis ce que vous avez obtenu. Le reste de la récolte est calculé.', () => passer(true));
  choix.append(non, oui);
  const dessiner = () => { non.setAttribute('aria-pressed', !deja); oui.setAttribute('aria-pressed', deja); saisie.hidden = !deja; };
  dessiner();

  // Raffineries et bonus : repliés, avec ce qui est retenu dans le titre.
  const cases = el('div');
  for (const [k, [nom, effet, fil]] of Object.entries(D.cases)) {
    if (fil && !T.includes(fil)) continue;
    const l = el('label', 'p-case'), i = Object.assign(el('input'), { type: 'checkbox', checked: !!(P.cases || {})[k] }), t = el('span', null, nom);
    i.onchange = () => modifier({ cases: { [k]: i.checked } }, true);
    t.append(el('small', null, typeof effet === 'string' ? effet : T.map(f => effet[f]).join(' ; '))); l.append(i, t); cases.append(l);
  }
  const raff = (nom, f) => pilules(nom, D.raffineries[f], (P.raff || {})[f] || 'grande', (k) => modifier({ raff: { [f]: k } }, true));
  const plus = replie('', ...(T.includes('epice') ? [raff('Raffinerie d\'épice', 'epice')] : []),
    ...(T.includes('plasta') ? [pilules('Raffinerie chimique (fibres)', D.chimie, P.chimie || 'moyenne', (k) => modifier({ chimie: k }, true)), raff('Raffinerie de minerai (lingots)', 'plasta')] : []), cases);
  maj = () => {
    const n = bonus().length;
    plus.firstChild.textContent = `Raffinerie ${nomsRaffineries()} · ${n ? nb(n) : 'aucun'} bonus`;
    alerte.replaceChildren(...alertes());
  };
  return question('Est-ce déjà raffiné ?', 'Dans le doute, garde les réglages du bas : ce sont les plus courants.', choix, saisie, alerte, plus);
}

const alertes = () => P.calcul.filieres.filter(f => f.trop).map(f => el('p', 'g-note p-alerte', `⚠️ Avec cette récolte, on obtient au plus ${nb(f.trop[1])} ${D.ressources[f.trop[0]]}. Vérifie la saisie, la raffinerie et les bonus.`));

// ---------------------------------------------------------------- 4. Parts
function etapeParts() {
  const fait = produit();
  let main = false;                       // réglage personne par personne ouvert
  const corps = el('div');
  maj = () => {
    const c = P.calcul;
    if (!c.saisi || !c.parts) {
      const v = el('div', 'g-manque');
      v.append(el('p', null, !c.saisi ? 'Il manque la récolte pour calculer les parts.' : 'Personne à qui donner une part.'),
        bouton(!c.saisi ? 'Saisir la récolte' : c.lignes.length ? 'Régler les choix' : 'Ajouter les présents', () => { if (c.saisi && c.lignes.length) { main = true; maj(); } else aller(!c.saisi ? RECOLTE : PRESENTS); }, 's-publier'));
      corps.replaceChildren(v, ...(main ? [listeChoix()] : [])); return;
    }
    const blocs = c.filieres.map(f => blocOptions(f, fait));
    const votes = c.lignes.filter(x => Object.values(x.vote).some(Boolean)).length;
    if (!fait || P.sondage) {
      const l = el('div', 'g-cartes deux');
      const s = carte(['💬'], P.sondage ? `Sondage en cours : ${pluriel(votes, 'réponse')} sur ${c.lignes.length}` : 'Demander à chacun',
        P.sondage ? 'Les réponses arrivent ici toutes seules. Clique pour remettre le message à jour après une correction.' : 'Un sondage part dans le salon, les présents sont mentionnés.', async () => {
          if (!P.sondage && !await confirmer('Poster le sondage dans le salon ? Les participants seront mentionnés.', 'Poster')) return;
          s.disabled = true; await action('sondage', { channel_id: salon() }); s.disabled = false;
        });
      s.dataset.cle = 'sondage'; s.setAttribute('aria-pressed', P.sondage);
      const m = carte(['✍️'], 'Régler personne par personne', 'Si tu sais déjà ce que chacun veut.', () => { main = !main; maj(); });
      m.dataset.cle = 'main'; m.setAttribute('aria-pressed', main || P.sondage);
      l.append(s, m); blocs.push(l);
    }
    if (main || P.sondage || fait || c.lignes.some(x => Object.values(x.choix).some(k => k !== 'brut'))) blocs.push(listeChoix());
    blocs.push(blocNote());
    corps.replaceChildren(...blocs);
  };
  return question(fait ? 'Voici les parts' : 'Que veut chacun ?', fait ? 'Tout est raffiné : la même chose pour tout le monde. On peut seulement donner sa part.' : 'Sans choix, la part est brute. Tu peux aussi continuer directement.', corps);
}

// Ce que donne chaque choix, en images ; « Pour tous » l'applique d'un coup.
function blocOptions(f, fait) {
  const c = P.calcul, d = el('div', 'g-options'), b = el('div', 'g-filiere');
  if (c.filieres.length > 1) b.append(el('h4', null, `${f.icone} ${f.nom}`));
  for (const o of f.options) {
    const n = c.lignes.filter(x => x.choix[f.cle] === o.choix).length, nom = fait ? 'Production et reste' : f.possibles[o.choix][1];
    const x = el('div', 'g-option' + (n ? ' prise' : ''));
    x.append(el('div', 'g-option-nom', nom), part(o.part));
    if (o.transport.conseil) x.append(el('p', 'p-sous', '🚁 ' + maj1(o.transport.conseil)));
    const bas = el('div', 'g-option-bas'); bas.append(el('span', 's-badge', n ? personnes(n) : 'personne'));
    if (f.options.length > 1) {
      const t = bouton('Pour tous', async () => {
        if (c.lignes.some(y => y.vote[f.cle]) && !await confirmer(`Mettre « ${nom} » pour tous ? Les réponses au sondage sont remplacées.`, 'Mettre pour tous')) return;
        modifier({ corr: Object.fromEntries(c.lignes.filter(y => y.choix[f.cle] !== 'don').map(y => [`${f.cle}:${y.id}`, o.choix])) }, true);
      });
      t.dataset.cle = `tous:${f.cle}:${o.choix}`; t.setAttribute('aria-label', `${nom} pour tous`); bas.append(t);
    }
    x.append(bas); d.append(x);
  }
  b.append(d);
  if (f.manque && f.manque[1] > 0) b.append(el('p', 'g-note', `Pour passer tout le ${f.manque[2]} en lingots, il manque ${nb(f.manque[1])} ${D.ressources[f.manque[0]]}.`));
  return b;
}

function listeChoix() {
  const c = P.calcul, l = bloc('Qui prend quoi');
  for (const x of c.lignes) {
    const d = el('div', 'g-ligne'), nom = el('div', 'p-nom', x.nom), choix = el('div', 'p-selects');
    nom.append(el('small', null, quantites(x.part) || 'Donne sa part'));
    for (const f of c.filieres) {
      const s = liste_deroulante(Object.entries(f.possibles).map(([k, n]) => [k, n[1]]), x.choix[f.cle], (v) => modifier({ corr: { [`${f.cle}:${x.id}`]: v } }, true));
      s.dataset.cle = `choix:${f.cle}:${x.id}`; s.setAttribute('aria-label', `Part de ${x.nom}, ${f.nom}`);
      choix.append(s);
      if (P.sondage) choix.append(el('small', 'g-vote', f.possibles[x.vote[f.cle]] ? '💬 a répondu : ' + f.possibles[x.vote[f.cle]][1] : 'pas encore répondu'));
    }
    d.append(rond(x.nom), nom, choix); l.append(d);
  }
  return l;
}

// ---------------------------------------------------------------- 5. Publier
function etapePublier() {
  const prec = Object.assign(el('textarea', 's-input'), { value: P.precisions || '', maxLength: 400, placeholder: 'Ex. : coffre à gauche de l\'entrée, base de la guilde, jusqu\'à dimanche' });
  prec.oninput = () => modifier({ precisions: prec.value });
  prec.setAttribute('aria-label', 'Où et quand récupérer sa part');
  const recap = el('div', 'g-recap');
  maj = () => {
    const c = P.calcul, tuile = (i, titre, ...l) => {
      const d = el('div', 'g-tuile'), h = el('div', 'g-tuile-haut'), b = bouton('Modifier', () => aller(i));
      b.setAttribute('aria-label', 'Modifier : ' + titre); b.dataset.cle = 'modifier' + i;
      h.append(el('b', null, titre), b); d.append(h, ...l.filter(Boolean).map(x => (typeof x === 'string' ? el('p', null, x) : x))); return d;
    };
    const brut = c.filieres.map(f => quantites(f.recolte) + (f.detail ? ` (${f.detail})` : '')).filter(Boolean), prod = c.filieres.map(f => quantites(f.produit)).filter(Boolean);
    const parts = c.filieres.flatMap(f => f.groupes.map(g => {
      const p = el('p'); p.append(el('b', null, g.choix === 'don' ? '🎁 Part donnée' : quantites(g.part) + ' chacun'), el('br'), g.noms.join(', ')); return p;
    }));
    recap.replaceChildren(
      tuile(PRESENTS, pluriel(c.lignes.length, 'présent'), c.lignes.map(x => x.nom).join(', ')),
      tuile(RECOLTE, 'La récolte', ...(brut.length ? brut : [prod.length ? 'Non saisie.' : '⚠️ Rien n\'est saisi.'])),
      ...(prod.length ? [tuile(RAFFINAGE, 'La production', ...prod, ...alertes())] : []),
      tuile(PARTS, 'Les parts', ...(c.saisi && c.parts ? parts : ['⚠️ Aucune part à donner.']),
        P.sondage && c.lignes.some(x => !Object.values(x.vote).some(Boolean)) ? '💬 Tout le monde n\'a pas répondu au sondage.' : '',
        quantites(c.reste) ? el('p', 'p-sous', `Reste de l'arrondi, pour l'organisation : ${quantites(c.reste)}.`) : ''));
    if (c.cout.eau) recap.append(tuile(RAFFINAGE, 'L\'eau', eau(c)));
  };
  return question('Où récupérer sa part ?', 'Facultatif, mais ça évite les questions. Une capture d\'écran aide bien.', prec, blocImages(), el('h4', 'g-sous-titre', P.publie ? 'Ce qui sera mis à jour' : 'Ce qui sera publié'), recap);
}
const eau = (c) => `💧 ${litres(c.cout.eau)}, soit ${pluriel(c.cout.corps, 'cadavre')} en distille de mort élaboré, ou ${nb(c.cout.corps_simple)} en distille simple.`;

function blocImages() {
  const images = el('div', 'p-actions');
  let enCours = false;
  const ajouterImage = async (fichier) => {
    if (enCours) return;
    if (P.images.length >= 2) { toast('2 images au plus. Retires-en une d\'abord.', 'warn'); return; }
    enCours = true;
    try {
      let b64; try { b64 = await reduire(fichier); } catch (e) { toast('Image illisible.', 'warn'); return; }
      if (await action('image', { image: b64 })) { noter(); dessiner(); }
    } finally { enCours = false; }
  };
  const dessiner = () => {
    const f = Object.assign(el('input'), { type: 'file', accept: 'image/*', hidden: true });
    f.onchange = () => { if (f.files[0]) ajouterImage(f.files[0]); };
    const vues = P.images.map((x, i) => {
      const fig = el('figure', 'c-vignette'), img = el('img'); img.src = adresseImage(x); img.alt = 'Image ' + (i + 1);
      const b = bouton('×', async () => { if (await action('image_retirer', { image: x })) { noter(); dessiner(); } }, null); b.setAttribute('aria-label', 'Retirer l\'image ' + (i + 1));
      fig.append(img, b); return fig;
    });
    images.replaceChildren(...vues, f, ...(P.images.length < 2 ? [bouton('Ajouter une image', () => f.click()), el('span', 'p-sous', 'ou colle-la ici avec Ctrl+V')] : []));
  };
  dessiner(); coller = ajouterImage;
  return images;
}
// Ctrl+V d'une capture, où que soit le curseur. Un texte copié se colle comme d'habitude.
document.addEventListener('paste', (e) => {
  if (!coller || !ecran || !ecran.scene.isConnected || !ecran.scene.offsetParent) return;
  const x = [...(e.clipboardData ? e.clipboardData.items : [])], i = x.find(y => y.kind === 'file' && y.type.startsWith('image/'));
  if (!i || x.some(y => y.type === 'text/plain')) return;
  e.preventDefault(); coller(i.getAsFile());
});

// ---------------------------------------------------------------- Titre, date, délégués
function blocReglages() {
  const infos = el('div', 'p-champs');
  infos.append(champ('Titre', entree(P.titre, (v) => modifier({ titre: v }), { maxLength: 80 })),
    champ('Date', entree(P.date, (v) => { if (v) modifier({ date: v }); }, { type: 'date' })));
  // Délégués : ils font tout ce que fait le créateur, sauf choisir les délégués et supprimer.
  const resp = el('div');
  const dessinerDelegues = () => {
    const moi = D.moi === P.createur.id, noms = el('div', 'p-gens');
    const envoyer = (l) => { P.delegues = l; modifier({ delegues: l.map(x => x.id) }, true); dessinerDelegues(); };
    noms.append(...P.delegues.map(x => {
      const s = el('span', 'p-gen' + (moi ? '' : ' fixe'), x.nom);
      if (moi) { const b = bouton('✕', () => envoyer(P.delegues.filter(y => y.id !== x.id)), null); b.setAttribute('aria-label', 'Retirer le délégué ' + x.nom); s.append(b); }
      return s;
    }));
    resp.replaceChildren(el('div', 's-label', `Créé par ${P.createur.nom}` + (P.delegues.length ? ', délégué à' : '')), noms);
    if (!moi) return;
    if (P.delegues.length < D.delegues_max) {
      const plus = bouton('Déléguer à quelqu\'un…', async () => {
        plus.disabled = true; await membres();
        const pris = new Set([P.createur.id, ...P.delegues.map(x => x.id)]), l = M.membres.filter(m => !pris.has(m.id));
        if (!l.length) { plus.disabled = false; toast('Liste des membres indisponible' + (M.raison ? ' : ' + M.raison : '') + '.', 'warn'); return; }
        const s = liste_deroulante([['', 'Choisir un membre'], ...l.map(m => [m.id, m.nom])], '', (v) => { const m = l.find(x => x.id === v); if (m) envoyer([...P.delegues, { id: m.id, nom: m.nom }]); });
        s.setAttribute('aria-label', 'Choisir un délégué'); plus.replaceWith(s); s.focus();
      });
      resp.append(plus);
    }
    resp.append(el('p', 'p-aide p-apres', 'Un délégué peut corriger, publier et archiver ce partage.'));
  };
  dessinerDelegues();
  const b = el('div', 'p-bloc'); b.append(infos, resp);
  if (P.supprimer) { const a = el('div', 'p-actions'); a.append(bouton('Supprimer ce partage', supprimer)); b.append(a); }
  return b;
}

// ---------------------------------------------------------------- Suivi, une fois publié
const attendus = () => P.calcul.lignes.filter(x => quantites(x.part));

function avancement() {
  const l = attendus(), n = l.filter(x => x.recupere).length, d = el('div', 'g-avancement'), r = el('div', 'g-cercle'), t = el('div');
  r.style.setProperty('--p', l.length ? n / l.length : 1); r.append(el('b', null, `${n}/${l.length}`));
  t.append(el('b', null, n === l.length ? 'Toutes les parts sont récupérées 🎉' : `${pluriel(n, 'part')} ${n > 1 ? 'récupérées' : 'récupérée'} sur ${l.length}`),
    el('p', 'p-sous', 'Publié le ' + quand(P.publie) + (P.publie_par ? ' par ' + P.publie_par : '') + '.'));
  d.append(r, t); return d;
}

function vueSuivi() {
  const corps = el('div');
  maj = () => {
    const l = el('div', 'g-suivi');
    for (const x of P.calcul.lignes) {
      const a = quantites(x.part), d = el(a ? 'label' : 'div', 'g-servi' + (x.recupere ? ' oui' : '')), nom = el('span', 'p-nom', x.nom);
      nom.append(el('small', null, a || 'A donné sa part'));
      if (x.recupere) nom.append(el('small', 'p-ok', noteRecup(x)));
      d.append(rond(x.nom), nom);
      if (a) {
        const i = Object.assign(el('input'), { type: 'checkbox', checked: x.recupere }); i.dataset.cle = 'recup:' + x.id;
        i.setAttribute('aria-label', `${x.nom} a récupéré sa part`);
        i.onchange = () => modifier({ recupere: { [x.id]: i.checked } }, true); d.append(i);
      }
      l.append(d);
    }
    const blocs = [avancement()];
    if (aRepublier.has(P.id)) {
      const a = el('div', 'g-manque'); a.append(el('p', null, 'Tu as corrigé ce partage. Le message Discord montre encore l\'ancienne version.'), boutonPublier()); blocs.push(a);
    }
    blocs.push(l);
    const cor = bloc('Une erreur ?', el('p', 'p-aide', 'Va droit à ce qui est faux, puis mets le message Discord à jour.')), c = el('div', 'p-types');
    c.append(...ETAPES.map(([ico, nom], i) => { const b = bouton(`${ico} ${i === PUBLIER ? 'Lieu et images' : nom}`, () => aller(i)); b.dataset.cle = 'corriger' + i; return b; }));
    cor.append(c);
    if (P.archivable) { const a = el('div', 'p-actions'); a.append(bouton('Archiver', () => archiver(true)), el('span', 'p-sous', `Sinon, il s'archive tout seul ${D.archive_jours} jours après la publication.`)); cor.append(a); }
    blocs.push(cor, blocNote());
    corps.replaceChildren(...blocs);
  };
  return question('Qui s\'est servi ?', 'Chacun clique sur « J\'ai récupéré ma part » sous le message Discord, et ça s\'affiche ici. Coche pour ceux qui oublient.', corps);
}

// ---------------------------------------------------------------- Joueur, admin de passage, archive
function vueJoueur() {
  const s = el('section');
  maj = () => {
    const c = P.calcul, moi = c.lignes.find(x => x.id === D.moi), blocs = [];
    if (moi && !P.archive) {
      const h = el('div', 'g-mapart'), a = quantites(moi.part), vote = Object.values(moi.vote).some(Boolean);
      h.append(el('h3', 'g-question', !a && c.saisi && Object.values(moi.choix).every(k => k === 'don') ? 'Tu as donné ta part, merci !' : 'Ta part'));
      if (a) h.append(part(moi.part)); else if (!c.saisi) h.append(el('p', 'g-aide', 'La récolte n\'est pas encore saisie.'));
      const etatPart = moi.recupere ? '✅ ' + noteRecup(moi) + '.'
        : !P.publie ? (P.sondage ? (vote ? '💬 Tu as répondu au sondage. Tu peux changer d\'avis jusqu\'à la publication.' : '💬 Réponds au sondage dans le salon Discord pour choisir ta part.') : `⏳ ${P.createur.nom} prépare le partage. Les chiffres peuvent encore changer.`)
          : a ? '📦 Va la chercher, puis clique sur « J\'ai récupéré ma part » sous le message Discord.' : '';
      if (etatPart) h.append(el('p', 'g-etatpart', etatPart));
      blocs.push(h);
    }
    if (P.publie && attendus().length) blocs.push(avancement());
    if (c.saisi) {
      const l = bloc('Qui prend quoi');
      for (const x of c.lignes) {
        const d = el('div', 'g-ligne'), nom = el('div', 'p-nom', x.nom);
        nom.append(el('small', null, quantites(x.part) || 'Donne sa part')); if (x.recupere) nom.append(el('small', 'p-ok', '✅ ' + noteRecup(x)));
        d.append(rond(x.nom), nom, el('span', 'p-sous', c.filieres.map(f => f.possibles[x.choix[f.cle]][1]).join(' · '))); l.append(d);
      }
      if (c.cout.eau) l.append(el('p', 'p-aide p-apres', 'Eau pour le raffinage : ' + eau(c)));
      blocs.push(l);
    }
    blocs.push(details(D.types[P.type]), blocNote());
    s.replaceChildren(...blocs);
  };
  return s;
}

// Votes et parts cochées depuis Discord : la page suit toute seule.
setInterval(async () => {
  const p = P, dehors = () => P !== p || enMarche || envoi || Object.keys(attente).length || document.hidden || !ecran || !ecran.scene.offsetParent || (document.activeElement && document.activeElement.tagName === 'SELECT') || document.querySelector('.f-modal');
  if (!p || p.archive || !(p.publie || p.sondage) || dehors()) return;
  const r = await appel('voir', { id: p.id });
  if (r.error || dehors()) return;
  // La publication change toute la page d'un joueur.
  if (!!r.partage.publie !== !!p.publie) { if (!p.gere) ouvrirPartage(r.partage); return; }
  // Côté créateur, une version modifiée par un délégué n'est pas prise en route : l'enregistrement le signalera.
  if ((p.gere && r.partage.rev !== p.rev) || JSON.stringify(r.partage.calcul) === JSON.stringify(p.calcul)) return;
  P = r.partage; rafraichir();
}, 15000);

// Range le partage publié, ou le rouvre.
async function archiver(oui) {
  if (oui && !await confirmer('Archiver ce partage ? Il devient consultable par tous les membres, tel que publié la dernière fois.', 'Archiver')) return;
  if (!await vider()) return;
  const r = await appel('archiver', { id: P.id, archive: oui });
  if (r.error) { toast(r.error, 'warn'); return; }
  toast(r.message); ouvrirPartage(r.partage);
}

async function supprimer() {
  if (!await confirmer('Supprimer ce partage ? ' + (P.publie ? 'Il disparaît aussi des archives. Le message Discord reste dans le salon.' : 'Il n\'est pas récupérable.'), 'Supprimer')) return;
  attente = {};
  const r = await appel('supprimer', { id: P.id });
  if (r.error) { toast(r.error, 'warn'); return; }
  P = null; toast('Partage supprimé.'); liste();
}

const adresseImage = (x) => `${API}?action=image&f=${encodeURIComponent(x.split('/').pop())}`;

// En lecture : ce qui a été récolté, et dans quelles conditions c'est calculé.
function details(T) {
  const l = el('div', 'p-details'), c = P.calcul, ligne = (nom, txt) => { if (txt) { const p = el('p'); p.append(el('b', null, nom + ' : '), txt); l.append(p); } };
  for (const f of c.filieres) {
    ligne(c.filieres.length > 1 ? 'Récolte, ' + f.nom.toLowerCase() : 'Récolte', quantites(f.recolte) + (f.detail ? ` (${f.detail})` : ''));
    ligne('Production à partager', quantites(f.produit));
  }
  const r = T.filieres.map(f => (f === 'epice' ? 'épice ' : 'minerai ') + D.raffineries[f][(P.raff || {})[f] || 'grande'].toLowerCase());
  if (T.filieres.includes('plasta')) r.push('chimique ' + D.chimie[P.chimie || 'moyenne'].toLowerCase());
  ligne('Raffineries', r.join(', '));
  ligne('Cases cochées', Object.entries(D.cases).filter(([k]) => (P.cases || {})[k]).map(([, x]) => x[0]).join(', '));
  ligne('Présents', c.lignes.map(x => x.nom).join(', '));
  ligne('Créé par', P.createur.nom);
  ligne('Délégué à', P.delegues.map(x => x.nom).join(', '));
  if (P.publie) ligne('Publié', 'le ' + quand(P.publie) + (P.publie_par ? ' par ' + P.publie_par : ''));
  ligne('Pour récupérer sa part', P.precisions);
  for (const x of P.images) { const i = el('img', 'p-image'); i.src = adresseImage(x); i.alt = 'Image du partage'; l.append(i); }
  const b = bloc(P.archive ? 'Ce qui a été publié' : 'Le partage', l), a = el('div', 'p-actions');
  if (P.archive && P.archivable) a.append(bouton('Rouvrir pour corriger', () => archiver(false)));
  if (P.supprimer) a.append(bouton('Supprimer ce partage', supprimer));
  if (a.childNodes.length) b.append(a);
  return b;
}

// Les règles du calcul, les mêmes pour tous les partages (farm_note, côté serveur).
function blocNote() {
  const l = el('div', 'p-details');
  for (const [nom, texte] of D.note) { const p = el('p'); p.append(el('b', null, nom + ' : '), texte); l.append(p); }
  return replie('🧮 Comment c\'est calculé', l);
}

const maj1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const quantites = (o) => Object.entries(o).filter(([, q]) => q > 0).map(([k, q]) => `${nb(q)} ${D.ressources[k]}`).join(' + ');
const litres = (ml) => (ml >= 100000 ? nb(Math.ceil(ml / 1000)) : nb(Math.ceil(ml / 100) / 10)) + ' L';

async function membres() {
  if (M && M.membres.length) return;
  const r = await appel('membres');
  M = r.error ? { membres: [], raison: r.error } : r;
}

function reduire(fichier, max = 1280) {
  return new Promise((ok, ko) => {
    const u = URL.createObjectURL(fichier), img = new Image();
    img.onload = () => {
      const f = Math.min(1, max / Math.max(img.width, img.height));
      const cv = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * f), height: Math.round(img.height * f) });
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(u); ok(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(u); ko(); };
    img.src = u;
  });
}

// Une ressource par ligne, image et nombre d'abord : se lit en colonne.
function part(o) {
  const d = el('div', 'g-quantites');
  for (const [k, q] of Object.entries(o)) if (q > 0) { const l = el('div'), t = el('span'); t.append(el('b', null, nb(q)), ' ' + D.ressources[k]); l.append(k === 'residu' ? el('span', 'g-emoji', '🟤') : image(k), t); d.append(l); }
  return d;
}

const noteRecup = (x) => 'Récupéré' + (x.recupere_info ? ` le ${quand(x.recupere_info.le)}, noté par ${x.recupere_info.par}` : '');

// Le salon où l'interface est ouverte ; à défaut, celui de la commande qui l'a lancée.
const salon = () => ctx.channelId || (ctx.salon && ctx.salon.id) || '';

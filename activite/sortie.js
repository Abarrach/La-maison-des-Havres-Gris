// Activité Discord — vue « Nouvelle activité » : créer une sortie de guilde.
//
// Remplace, dans Discord, le sélecteur à trois écrans et le formulaire à 5 champs du
// bot : tout le catalogue d'un coup d'œil, en tuiles illustrées et cliquables (ce que
// les messages Discord ne permettent pas), calendrier, heure à la minute, durée, zone
// (absente du formulaire du bot faute de place), consignes, et l'aperçu de l'encart.
// La création passe par sortie_api.php, qui réutilise le bot : même stockage, même
// encart posté dans le salon, inscriptions par les boutons habituels.

import { api } from './discord.js?v=11';

const $ = (sel, racine = document) => racine.querySelector(sel);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const sansAccent = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

let C = null;           // catalogue (sortie_api.php?action=catalogue)
let ctx = null;         // { jeton, user, channelId, salon, sdk } — null hors Discord
let racine = null;
let famille = '';       // filtre de famille ('' = toutes)
let recherche = '';
const F = { type: '', titre: '', titreAuto: '', jour: '', heure: '', duree: '', zone: '', desc: '' };

// ---------------------------------------------------------------- Dates (fuseau Paris, donné par le serveur)
const enDate = (iso) => { const [a, m, j] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j)); };
const versIso = (d) => d.toISOString().slice(0, 10);
const plusJours = (iso, n) => { const d = enDate(iso); d.setUTCDate(d.getUTCDate() + n); return versIso(d); };
const fmt = (iso, opt) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...opt }).format(enDate(iso));
const jourLong = (iso) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' });
const jjmmaaaa = (iso) => iso.split('-').reverse().join('-');   // format de l'encart (fmt_date_fr)

// ---------------------------------------------------------------- Montage
export async function demarrerSortie(conteneur, contexte) {
  racine = conteneur;
  ctx = contexte;
  racine.replaceChildren(el('div', 'attente', 'Chargement du catalogue…'));
  try {
    C = await (await fetch('sortie_api.php?action=catalogue')).json();
  } catch (e) { C = null; }
  if (!C || !C.types) { racine.replaceChildren(el('div', 'attente', 'Catalogue des activités injoignable.')); return; }
  F.jour = C.aujourdhui;
  dessinerPage();
}

/** Contexte Discord arrivé après coup (identification plus lente que le catalogue). */
export function majContexte(contexte) {
  ctx = contexte;
  if (C && racine) majPublier();
}

function dessinerPage() {
  const page = el('div', 's-page');
  const cat = el('section', 's-catalogue');
  const form = el('section', 's-form');
  form.id = 's-form';

  const entete = el('div', 's-entete');
  entete.append(el('h2', null, 'Nouvelle activité'),
    el('p', null, 'Choisis ce que tu organises : l\'encart sera posté dans le salon, les inscriptions se font comme d\'habitude.'));

  const familles = el('div', 's-familles');
  const puce = (id, txt) => {
    const b = el('button', 's-puce', txt);
    b.setAttribute('aria-pressed', famille === id);
    b.onclick = () => { famille = id; familles.querySelectorAll('.s-puce').forEach(x => x.setAttribute('aria-pressed', x === b)); dessinerGrille(); };
    return b;
  };
  familles.append(puce('', 'Toutes'));
  for (const f of C.familles) familles.append(puce(f.id, f.icon + ' ' + f.label));

  const champ = el('input', 's-recherche');
  champ.type = 'search'; champ.placeholder = 'Chercher une activité (ex. : course, épice, quizz)…';
  champ.oninput = () => { recherche = champ.value; dessinerGrille(); };

  const grille = el('div', 's-grille');
  grille.id = 's-grille';
  cat.append(entete, familles, champ, grille);
  page.append(cat, form);
  racine.replaceChildren(page);
  dessinerGrille();
  dessinerForm();
}

// ---------------------------------------------------------------- Catalogue en tuiles
// Catégories repliées par défaut, « (n) » = nombre d'activités. Ouvertes d'office pendant une
// recherche et pour celle de l'activité choisie ; celles qu'on ouvre restent ouvertes.
const ouvertes = new Set();

function dessinerGrille() {
  const grille = $('#s-grille', racine);
  grille.replaceChildren();
  const q = sansAccent(recherche.trim());
  let total = 0;
  for (const sc of C.sous) {
    if (famille && sc.cat !== famille) continue;
    const types = C.types.filter(t => t.sub === sc.id && (!q || sansAccent(t.label + ' ' + t.desc + ' ' + sc.label).includes(q)));
    if (!types.length) continue;
    total += types.length;
    const bloc = el('details', 's-bloc');
    bloc.open = !!q || ouvertes.has(sc.id) || types.some(t => t.id === F.type);
    bloc.ontoggle = () => { if (q) return; if (bloc.open) ouvertes.add(sc.id); else ouvertes.delete(sc.id); };
    const h = el('summary', null);
    h.append(el('span', 's-bloc-nom', sc.icon + ' ' + sc.label + ' (' + types.length + ')'), el('small', null, sc.desc));
    const tuiles = el('div', 's-tuiles');
    for (const t of types) tuiles.append(tuile(t));
    bloc.append(h, tuiles);
    grille.append(bloc);
  }
  if (!total) grille.append(el('p', 's-vide', 'Aucune activité ne correspond. Dans le doute : « Activité Guilde », famille Autre.'));
}

function tuile(t) {
  const b = el('button', 's-tuile');
  b.type = 'button';
  b.dataset.type = t.id;
  if (t.id === F.type) b.classList.add('choisie');
  if (t.image) b.style.setProperty('--img', `url("${t.image}")`);
  const haut = el('span', 's-tuile-haut');
  haut.append(el('span', 's-ico', t.icon));
  if (t.postes) { const x = el('span', 's-badge', 'Postes'); x.dataset.tip = 'Inscription par poste : chacun choisit son rôle sur l\'encart.'; haut.append(x); }
  if (t.site) { const x = el('span', 's-badge s-badge-site', 'Lié au site'); x.dataset.tip = 'Suivie aussi sur le site : composition, retours des joueurs.\nDevient la sortie « vedette » du site.'; haut.append(x); }
  const bas = el('span', 's-tuile-bas');
  bas.append(el('span', 's-nom', t.label), el('span', 's-desc', t.desc));
  b.append(haut, bas);
  b.onclick = () => choisir(t.id);
  return b;
}

function choisir(id) {
  const t = C.types.find(x => x.id === id);
  if (!t) return;
  F.type = id;
  // Titre proposé = le nom de l'activité, tant qu'on ne l'a pas réécrit soi-même.
  if (!F.titre || F.titre === F.titreAuto) { F.titre = t.label; F.titreAuto = t.label; }
  racine.querySelectorAll('.s-tuile').forEach(x => x.classList.toggle('choisie', x.dataset.type === id));
  $('.s-page', racine).classList.add('s-page--form');
  dessinerForm();
  $('#s-form', racine).scrollTop = 0;
}

// ---------------------------------------------------------------- Formulaire
function dessinerForm() {
  const form = $('#s-form', racine);
  form.replaceChildren();
  const t = C.types.find(x => x.id === F.type);
  if (!t) {
    const v = el('div', 's-invite');
    v.append(el('div', 's-invite-ico', '🏜️'), el('p', null, 'Choisis une activité dans le catalogue pour la préparer ici.'));
    form.append(v);
    return;
  }

  // En-tête : l'activité choisie, sur sa bannière
  const choix = el('div', 's-choix');
  if (t.image) choix.style.setProperty('--img', `url("${t.image}")`);
  const retour = el('button', 's-retour', '← Activités');
  retour.type = 'button';
  retour.onclick = () => $('.s-page', racine).classList.remove('s-page--form');
  const titreChoix = el('div', 's-choix-txt');
  titreChoix.append(el('span', 's-choix-nom', t.icon + ' ' + t.label), el('span', 's-choix-desc', t.desc));
  choix.append(retour, titreChoix);
  form.append(choix);

  const corps = el('div', 's-corps');
  form.append(corps);

  // Titre
  corps.append(champ('Titre', 'Ce que verront les inscrits dans le salon', () => {
    const i = el('input', 's-input');
    i.maxLength = 100; i.value = F.titre; i.placeholder = 'Run épice Sud — gros déstockage';
    i.oninput = () => { F.titre = i.value; apercu(); };
    i.dataset.champ = 'titre';
    return i;
  }));

  // Jour : les deux semaines à venir en pastilles, et un calendrier pour aller plus loin.
  corps.append(champ('Jour', '', () => {
    const box = el('div');
    const bande = el('div', 's-jours');
    const autre = el('input', 's-input s-date');
    autre.type = 'date'; autre.min = C.aujourdhui; autre.max = plusJours(C.aujourdhui, C.jours_max);
    autre.dataset.champ = 'jour';
    const marquer = () => {
      bande.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.jour === F.jour));
      autre.value = F.jour;
    };
    for (let n = 0; n < 14; n++) {
      const iso = plusJours(C.aujourdhui, n);
      const b = el('button', 's-jour');
      b.type = 'button'; b.dataset.jour = iso;
      b.append(el('span', 's-jour-j', n === 0 ? 'Auj.' : n === 1 ? 'Dem.' : fmt(iso, { weekday: 'short' }).replace('.', '')),
               el('span', 's-jour-n', fmt(iso, { day: 'numeric' })),
               el('span', 's-jour-m', fmt(iso, { month: 'short' }).replace('.', '')));
      b.onclick = () => { F.jour = iso; marquer(); apercu(); };
      bande.append(b);
    }
    autre.onchange = () => { if (autre.value) { F.jour = autre.value; marquer(); apercu(); } };
    const ligne = el('div', 's-autre');
    ligne.append(el('span', null, 'Plus loin :'), autre);
    box.append(bande, ligne);
    marquer();
    return box;
  }));

  // Heure : les créneaux du soir en un clic, n'importe quelle heure au quart près.
  corps.append(champ('Heure de début', 'Heure de Paris', () => {
    const box = el('div', 's-heures');
    const saisie = el('input', 's-input s-heure');
    saisie.type = 'time'; saisie.step = 900; saisie.value = F.heure;
    saisie.dataset.champ = 'heure';
    const vite = ['19:00', '20:00', '20:30', '21:00', '21:30', '22:00'];
    const marquer = () => box.querySelectorAll('.s-chip').forEach(b => b.setAttribute('aria-pressed', b.textContent === F.heure));
    for (const h of vite) {
      const b = el('button', 's-chip', h);
      b.type = 'button';
      b.onclick = () => { F.heure = h; saisie.value = h; marquer(); apercu(); };
      box.append(b);
    }
    saisie.oninput = () => { F.heure = saisie.value; marquer(); apercu(); };
    box.append(saisie);
    marquer();
    return box;
  }));

  // Durée
  corps.append(champ('Durée prévue', 'Encart retiré du salon 1 h après la fin (4 h si non précisée)', () => {
    const box = el('div', 's-durees');
    const note = el('p', 's-aide');
    const majNote = () => {
      const h = parseFloat(String(F.duree).replace('h30', '.5')) || 0;
      note.textContent = h >= C.rally_h ? 'Sortie longue : l\'encart proposera des créneaux de 2 h, chacun choisit les siens.' : '';
    };
    for (const d of C.durees) {
      const b = el('button', 's-chip', d.label);
      b.type = 'button';
      b.setAttribute('aria-pressed', F.duree === d.v);
      b.onclick = () => {
        F.duree = F.duree === d.v ? '' : d.v;   // second clic = non précisée
        box.querySelectorAll('.s-chip').forEach(x => x.setAttribute('aria-pressed', x === b && F.duree === d.v));
        majNote(); apercu();
      };
      box.append(b);
    }
    const w = el('div');
    w.append(box, note);
    majNote();
    return w;
  }));

  // Zone
  corps.append(champ('Zone', 'Facultatif : où se retrouver ou où ça se passe', () => {
    const i = el('input', 's-input');
    i.maxLength = 100; i.value = F.zone; i.placeholder = 'Deep Desert E5, Hagga Sud, base de guilde…';
    i.oninput = () => { F.zone = i.value; apercu(); };
    return i;
  }));

  // Consignes
  corps.append(champ('Consignes', 'Packtage, point de rendez-vous, objectif', () => {
    const w = el('div', 's-zone-texte');
    const t2 = el('textarea', 's-input');
    t2.maxLength = 600; t2.rows = 4; t2.value = F.desc; t2.placeholder = 'Objectif, packtage requis…';
    const cpt = el('span', 's-compteur');
    const maj = () => { cpt.textContent = t2.value.length + ' / 600'; };
    t2.oninput = () => { F.desc = t2.value; maj(); apercu(); };
    maj();
    w.append(t2, cpt);
    return w;
  }));

  // Aperçu de l'encart
  const ap = el('div', 's-apercu-bloc');
  ap.append(el('div', 's-label', 'Aperçu de l\'encart'), el('div', 's-embed'));
  corps.append(ap);

  // Publication
  const pied = el('div', 's-pied');
  const erreur = el('p', 's-erreur'); erreur.id = 's-erreur';
  const bouton = el('button', 's-publier'); bouton.id = 's-publier'; bouton.type = 'button';
  bouton.onclick = publier;
  pied.append(erreur, bouton);
  form.append(pied);

  apercu();
  majPublier();
}

function champ(label, aide, fabrique) {
  const c = el('div', 's-champ');
  const l = el('div', 's-label', label);
  if (aide) l.append(el('small', null, aide));
  c.append(l, fabrique());
  return c;
}

// Même composition que build_sortie_message() du bot.
function apercu() {
  const box = $('.s-embed', racine);
  if (!box) return;
  const t = C.types.find(x => x.id === F.type);
  box.replaceChildren();
  box.append(el('div', 's-embed-auteur', t.icon + ' ' + t.label));
  box.append(el('div', 's-embed-titre', t.icon + ' ' + (F.titre.trim() || 'Sortie')));
  const d = el('div', 's-embed-desc');
  if (F.desc.trim()) d.append(el('p', null, F.desc.trim()));
  const quand = [F.jour ? jjmmaaaa(F.jour) : '', F.heure].filter(Boolean).join(' · ');
  if (quand) { const p = el('p'); p.append('📅 ', el('b', null, quand)); d.append(p); }
  const du = C.durees.find(x => x.v === F.duree);
  if (du) d.append(el('p', null, '⏱️ Durée : ' + (/^\d+$/.test(du.v) ? du.v + 'h' : du.v)));
  if (F.zone.trim()) d.append(el('p', null, '📍 ' + F.zone.trim()));
  box.append(d);
  box.append(el('div', 's-embed-pied', (t.postes ? 'Inscription par poste' : 'Présent · Peut-être · Absent') + (F.jour ? ' — ' + jourLong(F.jour) : '')));
  if (t.image) { const i = el('img', 's-embed-img'); i.src = t.image; i.alt = ''; box.append(i); }
  majPublier();
}

function majPublier() {
  const b = $('#s-publier', racine);
  if (!b) return;
  if (!ctx) { b.disabled = true; b.textContent = 'Publication possible depuis Discord seulement'; return; }
  if (!ctx.jeton) {
    b.disabled = true;
    b.textContent = ctx.erreur ? 'Identification Discord impossible' : 'Identification Discord en cours…';
    const err = $('#s-erreur', racine);
    if (err && ctx.erreur) err.textContent = 'Identification : ' + ctx.erreur;
    return;
  }
  const salon = ctx.salon && ctx.salon.nom ? ' dans #' + ctx.salon.nom : '';
  b.disabled = !(F.type && F.titre.trim() && F.jour && F.heure);
  b.textContent = 'Publier' + salon;
}

// ---------------------------------------------------------------- Envoi
async function publier() {
  const b = $('#s-publier', racine), err = $('#s-erreur', racine);
  err.textContent = '';
  racine.querySelectorAll('.s-invalide').forEach(x => x.classList.remove('s-invalide'));
  if (F.jour === C.aujourdhui && F.heure && F.heure < C.maintenant) {
    err.textContent = 'Cette heure est déjà passée aujourd\'hui.';
    return;
  }
  b.disabled = true; b.textContent = 'Publication…';
  const r = await api('creer', ctx.jeton, {
    type: F.type, titre: F.titre, jour: F.jour, heure: F.heure, duree: F.duree,
    zone: F.zone, desc: F.desc, channel_id: ctx.channelId,
  });
  if (!r.ok) {
    err.textContent = r.error || 'La publication a échoué.';
    if (r.champ) { const c = racine.querySelector(`[data-champ="${r.champ}"]`); if (c) c.classList.add('s-invalide'); }
    majPublier();
    return;
  }
  reussite(r);
}

function reussite(r) {
  const t = C.types.find(x => x.id === F.type);
  const form = $('#s-form', racine);
  form.replaceChildren();
  const ok = el('div', 's-reussite');
  ok.append(el('div', 's-reussite-ico', '✅'),
    el('h3', null, 'Activité publiée'),
    el('p', null, t.icon + ' ' + F.titre.trim() + ' — ' + jourLong(F.jour) + ' à ' + F.heure),
    el('p', 's-aide', 'L\'encart est dans #' + (r.salon && r.salon.nom || 'le salon') + ' : les inscriptions sont ouvertes.'));
  const actions = el('div', 's-actions');
  const autre = el('button', 's-chip', 'Créer une autre activité');
  autre.onclick = () => {
    Object.assign(F, { type: '', titre: '', titreAuto: '', heure: '', duree: '', zone: '', desc: '' });
    racine.querySelectorAll('.s-tuile').forEach(x => x.classList.remove('choisie'));
    $('.s-page', racine).classList.remove('s-page--form');
    dessinerForm();
  };
  actions.append(autre);
  ok.append(actions);
  form.append(ok);
  // Dans Discord : l'interface se ferme seule après un court compte à rebours (le temps de
  // lire la confirmation). « Créer une autre activité » ou « Rester ouvert » l'annulent.
  if (ctx && ctx.sdk) {
    const fermer = () => ctx.sdk.close(1000, 'Activité publiée');
    const compte = el('p', 's-aide s-compte');
    const rester = el('button', 's-chip', 'Rester ouvert');
    const maintenant = el('button', 's-publier', 'Fermer maintenant');
    let n = 4;
    const tic = () => { compte.textContent = 'Fermeture automatique dans ' + n + ' s…'; };
    tic();
    const minuterie = setInterval(() => { n -= 1; if (n <= 0) { clearInterval(minuterie); fermer(); } else tic(); }, 1000);
    const annuler = () => { clearInterval(minuterie); compte.remove(); rester.remove(); };
    rester.onclick = annuler;
    maintenant.onclick = () => { clearInterval(minuterie); fermer(); };
    autre.addEventListener('click', () => clearInterval(minuterie));
    actions.append(rester, maintenant);
    ok.insertBefore(compte, actions);
  }
}
